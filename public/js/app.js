// Main application controller
const App = {
    socket: null,
    playerId: null,
    roomId: null,
    username: '',
    isHost: false,

    // Current room settings
    settings: {
        language: 'english',
        difficulty: 'all',
        roundTime: 80,
        totalRounds: 3
    },

    // Page elements
    pages: {
        landing: null,
        lobby: null,
        game: null
    },

    init() {
        // Initialize modules
        Avatar.init();
        Canvas.init();
        Chat.init();
        Game.init();

        // Cache page elements
        this.pages.landing = document.getElementById('landing-page');
        this.pages.lobby = document.getElementById('lobby-page');
        this.pages.game = document.getElementById('game-page');

        // Connect to server
        this.connectSocket();

        // Bind UI events
        this.bindEvents();

        // Bind settings events
        this.bindSettingsEvents();

        // Check for room code in URL
        this.checkUrlRoomCode();
    },

    connectSocket() {
        this.socket = io();

        // Connection events
        this.socket.on('connect', () => {
            console.log('Connected to server');
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.showError('Connection lost. Please refresh the page.');
        });

        this.socket.on('error', (data) => {
            this.showError(data.message);
            // Reset button states on error
            this.resetLoadingStates();
        });

        // Room events
        this.socket.on('roomCreated', (data) => {
            this.playerId = data.player.id;
            this.roomId = data.roomId;
            this.isHost = true;
            this.resetLoadingStates();
            this.showLobby(data);
        });

        this.socket.on('roomJoined', (data) => {
            this.playerId = data.player.id;
            this.roomId = data.roomId;
            this.isHost = false;
            this.resetLoadingStates();
            this.showLobby(data);

            // If game is already playing, switch to game view immediately
            if (data.state.state !== 'waiting') {
                console.log('Joined game in progress, switching to game view');
                this.showGamePage();

                // Initialize game state with data from server
                Game.setRoundInfo(data.state.currentRound, data.state.totalRounds);
                Game.updatePlayers(data.state.players);

                if (data.state.timeRemaining) {
                    Game.updateTimer(data.state.timeRemaining);
                }

                if (data.state.currentDrawerId) {
                    const drawer = data.state.players.find(p => p.id === data.state.currentDrawerId);
                    Game.startRound({
                        drawerId: data.state.currentDrawerId,
                        drawerName: drawer ? drawer.username : 'Unknown',
                        hint: data.state.hint || '', // Hint might be null depending on state
                        timeRemaining: data.state.timeRemaining,
                        currentRound: data.state.currentRound,
                        totalRounds: data.state.totalRounds
                    });
                }

                // Replay drawing history
                if (data.state.drawingHistory && data.state.drawingHistory.length > 0) {
                    Canvas.redraw(data.state.drawingHistory);
                }
            }
        });

        this.socket.on('playerJoined', (data) => {
            this.updateLobbyPlayers(data.players);
            Chat.addSystemMessage(`${data.player.username} joined the room`);
        });

        this.socket.on('playerLeft', (data) => {
            this.updateLobbyPlayers(data.players);
            Game.updatePlayers(data.players);
            Chat.addSystemMessage(`${data.playerName} left the room`);

            // Check if we became host
            if (data.newHostId === this.playerId) {
                this.isHost = true;
                this.updateSettingsVisibility();
            }
        });

        // Settings updated
        this.socket.on('settingsUpdated', (data) => {
            this.settings = data.settings;
            this.updateSettingsDisplay();
        });

        // Game events
        this.socket.on('gameStarted', (data) => {
            this.showGamePage();
            Game.setRoundInfo(data.state.currentRound, data.state.totalRounds);
            Game.updatePlayers(data.state.players);
        });

        this.socket.on('drawerChoosing', (data) => {
            Chat.addSystemMessage(`${data.drawerName} is choosing a word...`);
            // Show overlay for non-drawers (drawer will see word selection modal instead)
            if (data.drawerId !== this.playerId) {
                Game.showChoosingOverlay(data.drawerName);
            }
        });

        this.socket.on('chooseWord', (data) => {
            // I'm the drawer - hide the overlay if visible
            Game.hideChoosingOverlay();
            Game.showWordSelection(data.words, data.timeToChoose);
        });

        this.socket.on('wordSelected', (data) => {
            // Only drawer receives this - show the full word
            Game.hideWordModal();
            document.getElementById('word-hint').textContent = data.word;
        });

        this.socket.on('roundStart', (data) => {
            console.log('roundStart event received:', data);
            // Hide the choosing overlay for everyone
            Game.hideChoosingOverlay();
            Game.startRound(data);
        });

        // Drawing events
        this.socket.on('draw', (data) => {
            switch (data.type) {
                case 'start':
                    Canvas.remoteStart(data);
                    break;
                case 'draw':
                    Canvas.remoteDraw(data);
                    break;
                case 'fill':
                    Canvas.remoteFill(data);
                    break;
            }
        });

        this.socket.on('clearCanvas', () => {
            Canvas.clear();
        });

        this.socket.on('redraw', (data) => {
            Canvas.redraw(data.history);
        });

        // Chat/Guess events
        this.socket.on('chat', (data) => {
            Chat.addMessage(data);
        });

        this.socket.on('correctGuess', (data) => {
            Game.onCorrectGuess(data);
        });

        this.socket.on('closeGuess', (data) => {
            // Show close guess notification to the guesser
            Chat.addCloseGuess('You', data.message);
        });

        // Timer and hints
        this.socket.on('timerUpdate', (data) => {
            Game.updateTimer(data.timeRemaining);
        });

        this.socket.on('hint', (data) => {
            Game.updateHint(data.hint);
        });

        // Round/Game end
        this.socket.on('roundEnd', (data) => {
            Game.showRoundEnd(data);
        });

        this.socket.on('gameEnd', (data) => {
            Game.showGameEnd(data.rankings);
        });

        this.socket.on('backToLobby', (data) => {
            Game.reset();
            this.showLobby({ roomId: this.roomId, state: data.state });
        });
    },

    bindEvents() {
        // Play button (quick play - creates room)
        document.getElementById('play-btn')?.addEventListener('click', () => {
            this.createRoom();
        });

        // Create private room
        document.getElementById('create-room-btn')?.addEventListener('click', () => {
            this.createRoom();
        });

        // Join room
        document.getElementById('join-room-btn')?.addEventListener('click', () => {
            const roomCode = document.getElementById('room-code-input').value.trim();
            if (roomCode) {
                this.joinRoom(roomCode);
            }
        });

        // Enter on room code input
        document.getElementById('room-code-input')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const roomCode = e.target.value.trim();
                if (roomCode) {
                    this.joinRoom(roomCode);
                }
            }
        });

        // Start game
        document.getElementById('start-game-btn')?.addEventListener('click', () => {
            this.socket.emit('startGame');
        });

        // Leave room
        document.getElementById('leave-room-btn')?.addEventListener('click', () => {
            location.reload();
        });

        // Copy room code
        document.getElementById('copy-code-btn')?.addEventListener('click', async () => {
            const code = document.getElementById('display-room-code').textContent;
            const success = await this.copyToClipboard(code);
            if (success) {
                this.showToast('✓ Room code copied!', 'success');
            } else {
                this.showToast('Failed to copy room code', 'error');
            }
        });

        // Copy invite link
        document.getElementById('copy-link-btn')?.addEventListener('click', async () => {
            const link = document.getElementById('invite-link').value;
            const success = await this.copyToClipboard(link);
            if (success) {
                this.showToast('✓ Invite link copied!', 'success');
            } else {
                this.showToast('Failed to copy link', 'error');
            }
        });

        // In-game invite button
        document.getElementById('in-game-invite-btn')?.addEventListener('click', async () => {
            const link = document.getElementById('invite-link').value;
            const success = await this.copyToClipboard(link);
            if (success) {
                this.showToast('✓ Invite link copied!', 'success');
            } else {
                this.showToast('Failed to copy link', 'error');
            }
        });
    },

    bindSettingsEvents() {
        // Language options
        document.querySelectorAll('#language-options .setting-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!this.isHost) return;

                document.querySelectorAll('#language-options .setting-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                this.settings.language = btn.dataset.value;
                this.sendSettingsUpdate();
            });
        });

        // Difficulty options
        document.querySelectorAll('#difficulty-options .setting-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!this.isHost) return;

                document.querySelectorAll('#difficulty-options .setting-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                this.settings.difficulty = btn.dataset.value;
                this.sendSettingsUpdate();
            });
        });

        // Round time slider
        const roundTimeSlider = document.getElementById('round-time-slider');
        const roundTimeDisplay = document.getElementById('round-time-display');

        roundTimeSlider?.addEventListener('input', (e) => {
            if (!this.isHost) return;

            this.settings.roundTime = parseInt(e.target.value);
            roundTimeDisplay.textContent = this.settings.roundTime;
        });

        roundTimeSlider?.addEventListener('change', () => {
            if (this.isHost) {
                this.sendSettingsUpdate();
            }
        });

        // Rounds slider
        const roundsSlider = document.getElementById('rounds-slider');
        const roundsDisplay = document.getElementById('rounds-display');

        roundsSlider?.addEventListener('input', (e) => {
            if (!this.isHost) return;

            this.settings.totalRounds = parseInt(e.target.value);
            roundsDisplay.textContent = this.settings.totalRounds;
        });

        roundsSlider?.addEventListener('change', () => {
            if (this.isHost) {
                this.sendSettingsUpdate();
            }
        });
    },

    sendSettingsUpdate() {
        this.socket.emit('updateSettings', this.settings);
    },

    updateSettingsVisibility() {
        const settingsPanel = document.getElementById('room-settings');
        const settingsDisplay = document.getElementById('settings-display');

        if (this.isHost) {
            settingsPanel?.classList.remove('hidden');
            settingsDisplay?.classList.add('hidden');
        } else {
            settingsPanel?.classList.add('hidden');
            settingsDisplay?.classList.remove('hidden');
        }
    },

    updateSettingsDisplay() {
        // Update host settings UI
        const roundTimeSlider = document.getElementById('round-time-slider');
        const roundTimeDisplay = document.getElementById('round-time-display');
        const roundsSlider = document.getElementById('rounds-slider');
        const roundsDisplay = document.getElementById('rounds-display');

        if (roundTimeSlider) roundTimeSlider.value = this.settings.roundTime;
        if (roundTimeDisplay) roundTimeDisplay.textContent = this.settings.roundTime;
        if (roundsSlider) roundsSlider.value = this.settings.totalRounds;
        if (roundsDisplay) roundsDisplay.textContent = this.settings.totalRounds;

        // Update language buttons
        document.querySelectorAll('#language-options .setting-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.value === this.settings.language);
        });

        // Update difficulty buttons
        document.querySelectorAll('#difficulty-options .setting-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.value === this.settings.difficulty);
        });

        // Update display for non-hosts
        const languageLabels = { english: '🇬🇧 English', greek: '🇬🇷 Greek', both: '🌍 Both' };
        const difficultyLabels = { easy: 'Easy', medium: 'Medium', hard: 'Hard', all: 'All' };

        const displayLanguage = document.getElementById('display-language');
        const displayDifficulty = document.getElementById('display-difficulty');
        const displayRoundtime = document.getElementById('display-roundtime');
        const displayRounds = document.getElementById('display-rounds');

        if (displayLanguage) displayLanguage.textContent = languageLabels[this.settings.language] || 'English';
        if (displayDifficulty) displayDifficulty.textContent = difficultyLabels[this.settings.difficulty] || 'All';
        if (displayRoundtime) displayRoundtime.textContent = this.settings.roundTime;
        if (displayRounds) displayRounds.textContent = this.settings.totalRounds;
    },

    checkUrlRoomCode() {
        const params = new URLSearchParams(window.location.search);
        const roomCode = params.get('room');
        if (roomCode) {
            document.getElementById('room-code-input').value = roomCode;
        }
    },

    createRoom() {
        const input = document.getElementById('username-input');
        const username = input.value.trim();

        // Validate username
        if (!username || username.length < 2) {
            this.showError('Username must be at least 2 characters');
            input.focus();
            return;
        }

        if (username.length > 20) {
            this.showError('Username must be 20 characters or less');
            input.focus();
            return;
        }

        this.username = username;
        const avatar = Avatar.getConfig();

        // Show loading state
        const playBtn = document.getElementById('play-btn');
        const createBtn = document.getElementById('create-room-btn');
        playBtn.disabled = true;
        createBtn.disabled = true;
        playBtn.textContent = 'Creating...';
        createBtn.textContent = 'Creating...';

        this.socket.emit('createRoom', {
            username: this.username,
            avatar: avatar,
            settings: this.settings
        });
    },

    joinRoom(roomCode) {
        const input = document.getElementById('username-input');
        const username = input.value.trim();

        // Validate username
        if (!username || username.length < 2) {
            this.showError('Username must be at least 2 characters');
            input.focus();
            return;
        }

        if (username.length > 20) {
            this.showError('Username must be 20 characters or less');
            input.focus();
            return;
        }

        this.username = username;
        const avatar = Avatar.getConfig();

        // Show loading state
        const joinBtn = document.getElementById('join-room-btn');
        joinBtn.disabled = true;
        joinBtn.textContent = 'Joining...';

        this.socket.emit('joinRoom', {
            roomId: roomCode,
            username: this.username,
            avatar: avatar
        });
    },

    showLobby(data) {
        this.switchPage('lobby');

        // Update room code display
        document.getElementById('display-room-code').textContent = data.roomId;

        // Update invite link
        const inviteLink = `${window.location.origin}${window.location.pathname}?room=${data.roomId}`;
        document.getElementById('invite-link').value = inviteLink;

        // Update settings from room state
        if (data.state.settings) {
            this.settings = data.state.settings;
        }

        // Check if we are host
        const myPlayer = data.state.players.find(p => p.id === this.playerId);
        this.isHost = myPlayer?.isHost || false;

        // Update settings visibility and display
        this.updateSettingsVisibility();
        this.updateSettingsDisplay();

        // Update players
        this.updateLobbyPlayers(data.state.players);
    },

    updateLobbyPlayers(players) {
        const container = document.getElementById('lobby-players');
        container.innerHTML = players.map(player => `
            <div class="lobby-player-card ${player.isHost ? 'host' : ''}">
                <div class="lobby-player-avatar" style="background: ${player.avatar?.color || '#6366f1'}">
                    ${Avatar.faces[player.avatar?.face || 0]}
                </div>
                <div class="lobby-player-name">${this.escapeHtml(player.username)}</div>
            </div>
        `).join('');

        // Update start button
        const startBtn = document.getElementById('start-game-btn');
        const isHost = players.find(p => p.id === this.playerId)?.isHost;
        const canStart = players.length >= 2;

        startBtn.disabled = !isHost || !canStart;

        if (!isHost) {
            startBtn.innerHTML = 'Waiting for host to start...';
        } else if (!canStart) {
            startBtn.innerHTML = 'Start Game <span class="player-count">(Need 2+ players)</span>';
        } else {
            startBtn.innerHTML = 'Start Game';
        }
    },

    showGamePage() {
        this.switchPage('game');
        Canvas.resize();
    },

    switchPage(pageName) {
        Object.values(this.pages).forEach(page => {
            page.classList.remove('active');
        });
        this.pages[pageName]?.classList.add('active');
    },

    showError(message) {
        this.showToast(message, 'error');
    },

    showToast(message, type = 'success') {
        // Enhanced toast notification with types
        const colors = {
            success: '#10b981',
            error: '#ef4444',
            info: '#3b82f6'
        };

        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: ${colors[type] || colors.success};
            color: white;
            padding: 12px 24px;
            border-radius: 8px;
            font-weight: 600;
            z-index: 9999;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            animation: slideUp 0.3s ease;
        `;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    },

    async copyToClipboard(text) {
        // Try modern clipboard API first
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (err) {
                console.warn('Clipboard API failed, trying fallback:', err);
            }
        }

        // Fallback for older browsers or non-HTTPS
        try {
            const textArea = document.createElement('textarea');
            textArea.value = text;
            textArea.style.position = 'fixed';
            textArea.style.left = '-999999px';
            textArea.style.top = '-999999px';
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();

            const successful = document.execCommand('copy');
            document.body.removeChild(textArea);
            return successful;
        } catch (err) {
            console.error('Fallback copy failed:', err);
            return false;
        }
    },

    resetLoadingStates() {
        // Reset create/join button states
        const playBtn = document.getElementById('play-btn');
        const createBtn = document.getElementById('create-room-btn');
        const joinBtn = document.getElementById('join-room-btn');

        if (playBtn) {
            playBtn.disabled = false;
            playBtn.textContent = 'Play!';
        }
        if (createBtn) {
            createBtn.disabled = false;
            createBtn.textContent = 'Create Private Room';
        }
        if (joinBtn) {
            joinBtn.disabled = false;
            joinBtn.textContent = 'Join';
        }
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    /**
     * Add ripple effect to button on click
     * @param {Event} event - Click event
     */
    createRipple(event) {
        const button = event.currentTarget;

        // Remove old ripples
        const oldRipple = button.querySelector('.ripple');
        if (oldRipple) {
            oldRipple.remove();
        }

        const circle = document.createElement('span');
        const diameter = Math.max(button.clientWidth, button.clientHeight);
        const radius = diameter / 2;

        circle.style.width = circle.style.height = `${diameter}px`;
        circle.style.left = `${event.clientX - button.getBoundingClientRect().left - radius}px`;
        circle.style.top = `${event.clientY - button.getBoundingClientRect().top - radius}px`;
        circle.classList.add('ripple');

        button.style.position = 'relative';
        button.style.overflow = 'hidden';
        button.appendChild(circle);

        setTimeout(() => circle.remove(), 600);
    },

    /**
     * Initialize ripple effects on all buttons
     */
    initRipples() {
        document.querySelectorAll('.btn').forEach(button => {
            button.addEventListener('click', (e) => this.createRipple(e));
        });
    }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();
    App.initRipples();
});
