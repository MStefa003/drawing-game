// Avatar customization module
const Avatar = {
    faces: ['😊', '😎', '🤓', '😜', '🥳', '🤠'],

    config: {
        color: '#6366f1',
        face: 0
    },

    init() {
        this.bindEvents();
        this.render();
    },

    bindEvents() {
        // Color selection
        document.querySelectorAll('.avatar-color').forEach(el => {
            el.addEventListener('click', () => {
                document.querySelectorAll('.avatar-color').forEach(c => c.classList.remove('active'));
                el.classList.add('active');
                this.config.color = el.dataset.color;
                this.render();
            });
        });

        // Face selection
        document.querySelectorAll('.face-btn').forEach(el => {
            el.addEventListener('click', () => {
                document.querySelectorAll('.face-btn').forEach(f => f.classList.remove('active'));
                el.classList.add('active');
                this.config.face = parseInt(el.dataset.face);
                this.render();
            });
        });

        // Set initial active states
        document.querySelector('.avatar-color')?.classList.add('active');
        document.querySelector('.face-btn')?.classList.add('active');
    },

    render() {
        const preview = document.getElementById('avatar-preview');
        if (preview) {
            preview.style.background = this.config.color;
            preview.innerHTML = this.faces[this.config.face];
        }
    },

    getConfig() {
        return { ...this.config };
    },

    // Render avatar for a player
    renderPlayer(container, avatar) {
        if (!container) return;
        container.style.background = avatar.color || '#6366f1';
        container.innerHTML = this.faces[avatar.face || 0];
    }
};
