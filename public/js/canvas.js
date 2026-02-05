// Canvas drawing module - Simplified and robust
const Canvas = {
    canvas: null,
    ctx: null,
    isDrawing: false,
    canDraw: false, // Whether this user is allowed to draw
    currentTool: 'brush',
    currentColor: '#000000',
    currentSize: 8,
    lastX: 0,
    lastY: 0,

    init() {
        this.canvas = document.getElementById('drawing-canvas');
        if (!this.canvas) {
            console.error('Canvas element not found!');
            return;
        }
        this.ctx = this.canvas.getContext('2d');

        // Initial resize
        this.resize();

        // Bind mouse/touch events
        this.bindEvents();

        // Setup tool buttons
        this.setupTools();

        // Resize on window resize
        window.addEventListener('resize', () => this.resize());

        console.log('Canvas initialized');
    },

    resize() {
        if (!this.canvas) return;

        const container = this.canvas.parentElement;
        if (!container) return;

        const rect = container.getBoundingClientRect();

        // Get tools height if visible
        const toolsEl = document.getElementById('drawing-tools');
        const toolsHeight = toolsEl && toolsEl.classList.contains('active') ? toolsEl.offsetHeight : 0;

        // Set canvas size
        this.canvas.width = rect.width;
        this.canvas.height = rect.height - toolsHeight;

        // Reset canvas styles after resize
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';

        // Fill with white
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    },

    bindEvents() {
        // Mouse events
        this.canvas.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.handleStart(e.clientX, e.clientY);
        });

        this.canvas.addEventListener('mousemove', (e) => {
            e.preventDefault();
            this.handleMove(e.clientX, e.clientY);
        });

        this.canvas.addEventListener('mouseup', () => this.handleEnd());
        this.canvas.addEventListener('mouseleave', () => this.handleEnd());

        // Touch events
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleStart(touch.clientX, touch.clientY);
        }, { passive: false });

        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleMove(touch.clientX, touch.clientY);
        }, { passive: false });

        this.canvas.addEventListener('touchend', () => this.handleEnd());
    },

    handleStart(clientX, clientY) {
        if (!this.canDraw) {
            console.log('Cannot draw - not enabled');
            return;
        }

        const rect = this.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        if (this.currentTool === 'fill') {
            this.floodFill(Math.floor(x), Math.floor(y));
            return;
        }

        this.isDrawing = true;
        this.lastX = x;
        this.lastY = y;

        // Draw a dot at the start point
        const color = this.currentTool === 'eraser' ? '#ffffff' : this.currentColor;
        this.ctx.beginPath();
        this.ctx.arc(x, y, this.currentSize / 2, 0, Math.PI * 2);
        this.ctx.fillStyle = color;
        this.ctx.fill();

        // Emit to server (NORMALIZED COORDINATES 0-1)
        if (App.socket) {
            App.socket.emit('draw', {
                type: 'start',
                x: x / this.canvas.width,
                y: y / this.canvas.height,
                color: color,
                size: this.currentSize / this.canvas.width // Navbar relative size? No, keep size absolute or relative? Better relative for stroke width scaling.
                // Keeping size absolute for now might be safer unless canvas size differs drastically.
                // Actually size should probably scale too.
                // Let's stick to simple XY normalization first.
            });
        }
    },

    handleMove(clientX, clientY) {
        if (!this.isDrawing || !this.canDraw) return;

        const rect = this.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        const color = this.currentTool === 'eraser' ? '#ffffff' : this.currentColor;

        // Draw line locally
        this.ctx.beginPath();
        this.ctx.moveTo(this.lastX, this.lastY);
        this.ctx.lineTo(x, y);
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = this.currentSize;
        this.ctx.stroke();

        // Emit to server (NORMALIZED)
        if (App.socket) {
            App.socket.emit('draw', {
                type: 'draw',
                x: x / this.canvas.width,
                y: y / this.canvas.height,
                lastX: this.lastX / this.canvas.width,
                lastY: this.lastY / this.canvas.height,
                color: color,
                size: this.currentSize
            });
        }

        this.lastX = x;
        this.lastY = y;
    },

    handleEnd() {
        if (this.isDrawing) {
            this.isDrawing = false;
            if (App.socket) {
                App.socket.emit('draw', { type: 'end' });
            }
        }
    },

    setupTools() {
        // Color swatches
        document.querySelectorAll('.color-swatch').forEach(el => {
            el.addEventListener('click', () => {
                document.querySelectorAll('.color-swatch').forEach(c => c.classList.remove('active'));
                el.classList.add('active');
                this.currentColor = el.dataset.color;
                if (this.currentTool === 'eraser') {
                    this.setTool('brush');
                }
            });
        });

        // Tool buttons
        document.querySelectorAll('.tool-btn[data-tool]').forEach(el => {
            el.addEventListener('click', () => {
                this.setTool(el.dataset.tool);
            });
        });

        // Size buttons
        document.querySelectorAll('.size-btn').forEach(el => {
            el.addEventListener('click', () => {
                document.querySelectorAll('.size-btn').forEach(s => s.classList.remove('active'));
                el.classList.add('active');
                this.currentSize = parseInt(el.dataset.size);
            });
        });

        // Undo button
        document.getElementById('undo-btn')?.addEventListener('click', () => {
            if (this.canDraw && App.socket) {
                App.socket.emit('undo');
            }
        });

        // Clear button
        document.getElementById('clear-btn')?.addEventListener('click', () => {
            if (this.canDraw && App.socket) {
                this.clear();
                App.socket.emit('clearCanvas');
            }
        });

        // Set initial active states
        document.querySelector('.color-swatch')?.classList.add('active');
    },

    setTool(tool) {
        this.currentTool = tool;
        document.querySelectorAll('.tool-btn[data-tool]').forEach(el => {
            el.classList.toggle('active', el.dataset.tool === tool);
        });
    },

    // Remote drawing functions (DENORMALIZE)
    remoteStart(data) {
        const x = data.x * this.canvas.width;
        const y = data.y * this.canvas.height;

        this.ctx.beginPath();
        this.ctx.arc(x, y, data.size / 2, 0, Math.PI * 2);
        this.ctx.fillStyle = data.color;
        this.ctx.fill();
    },

    remoteDraw(data) {
        const x = data.x * this.canvas.width;
        const y = data.y * this.canvas.height;
        const lastX = data.lastX * this.canvas.width;
        const lastY = data.lastY * this.canvas.height;

        this.ctx.beginPath();
        this.ctx.moveTo(lastX, lastY);
        this.ctx.lineTo(x, y);
        this.ctx.strokeStyle = data.color;
        this.ctx.lineWidth = data.size; // Keep size absolute
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.stroke();
    },

    remoteFill(data) {
        const x = data.x * this.canvas.width;
        const y = data.y * this.canvas.height;
        this.floodFill(Math.floor(x), Math.floor(y), data.color);
    },

    floodFill(startX, startY, fillColorHex) {
        const color = fillColorHex || this.currentColor;
        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const data = imageData.data;
        const width = this.canvas.width;
        const height = this.canvas.height;

        const getPixel = (x, y) => {
            const i = (y * width + x) * 4;
            return [data[i], data[i + 1], data[i + 2], data[i + 3]];
        };

        const setPixel = (x, y, r, g, b) => {
            const i = (y * width + x) * 4;
            data[i] = r;
            data[i + 1] = g;
            data[i + 2] = b;
            data[i + 3] = 255;
        };

        const hexToRgb = (hex) => {
            const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
            return result ? [
                parseInt(result[1], 16),
                parseInt(result[2], 16),
                parseInt(result[3], 16)
            ] : [0, 0, 0];
        };

        const colorsMatch = (c1, c2) => {
            return Math.abs(c1[0] - c2[0]) < 10 &&
                Math.abs(c1[1] - c2[1]) < 10 &&
                Math.abs(c1[2] - c2[2]) < 10;
        };

        const targetColor = getPixel(startX, startY);
        const fillColor = hexToRgb(color);

        if (colorsMatch(targetColor, fillColor)) return;

        const stack = [[startX, startY]];
        const visited = new Set();

        while (stack.length > 0) {
            const [x, y] = stack.pop();
            const key = `${x},${y}`;

            if (visited.has(key)) continue;
            if (x < 0 || x >= width || y < 0 || y >= height) continue;

            const currentColor = getPixel(x, y);
            if (!colorsMatch(currentColor, targetColor)) continue;

            visited.add(key);
            setPixel(x, y, fillColor[0], fillColor[1], fillColor[2]);

            stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }

        this.ctx.putImageData(imageData, 0, 0);

        // Emit fill event
        if (App.socket && !fillColorHex) {
            App.socket.emit('draw', {
                type: 'fill',
                x: startX,
                y: startY,
                color: color
            });
        }
    },

    clear() {
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    },

    redraw(history) {
        this.clear();
        history.forEach(action => {
            switch (action.type) {
                case 'start':
                    this.remoteStart(action);
                    break;
                case 'draw':
                    this.remoteDraw(action);
                    break;
                case 'fill':
                    this.remoteFill(action);
                    break;
            }
        });
    },

    enable() {
        console.log('Canvas.enable() - Drawing enabled');
        this.canDraw = true;
        document.getElementById('drawing-tools')?.classList.add('active');
        this.canvas.style.cursor = 'crosshair';
        setTimeout(() => this.resize(), 50); // Resize after tools appear
    },

    disable() {
        console.log('Canvas.disable() - Drawing disabled');
        this.canDraw = false;
        this.isDrawing = false;
        document.getElementById('drawing-tools')?.classList.remove('active');
        this.canvas.style.cursor = 'default';
        setTimeout(() => this.resize(), 50);
    }
};
