// Chat module
const Chat = {
    container: null,
    input: null,
    sendBtn: null,

    init() {
        this.container = document.getElementById('chat-messages');
        this.input = document.getElementById('chat-input');
        this.sendBtn = document.getElementById('send-btn');

        this.bindEvents();
    },

    bindEvents() {
        // Send on button click
        this.sendBtn?.addEventListener('click', () => this.send());

        // Send on Enter
        this.input?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.send();
            }
        });
    },

    send() {
        const message = this.input.value.trim();
        if (!message) return;

        // Emit guess or chat based on game state
        if (Game.state === 'playing' && !Game.amIDrawing && !Game.hasGuessed) {
            App.socket.emit('guess', { message });
        } else {
            App.socket.emit('chat', { message });
        }

        this.input.value = '';
    },

    addMessage(data) {
        const msgEl = document.createElement('div');
        msgEl.className = 'chat-message';

        switch (data.type) {
            case 'system':
                msgEl.classList.add('system');
                msgEl.textContent = data.message;
                break;

            case 'correct':
                msgEl.classList.add('correct');
                msgEl.textContent = `🎉 ${data.playerName} guessed the word!`;
                break;

            case 'close':
                msgEl.classList.add('close-guess');
                msgEl.innerHTML = `🔥 <strong>You're close!</strong> "${data.message}" is almost right!`;
                break;

            default:
                // Add avatar if available
                if (data.playerAvatar) {
                    const avatarEl = document.createElement('div');
                    avatarEl.className = 'chat-avatar';
                    avatarEl.style.background = data.playerAvatar.color || '#6366f1';
                    avatarEl.textContent = Avatar.faces[data.playerAvatar.face] || '😊';
                    msgEl.appendChild(avatarEl);
                }

                const contentEl = document.createElement('div');
                contentEl.className = 'chat-content';
                contentEl.innerHTML = `<span class="sender">${data.playerName}:</span> ${data.message}`;
                msgEl.appendChild(contentEl);
        }

        this.container.appendChild(msgEl);
        this.scrollToBottom();
    },

    addSystemMessage(message) {
        this.addMessage({ type: 'system', message });
    },

    addCorrectGuess(playerName) {
        this.addMessage({ type: 'correct', playerName });
    },

    addCloseGuess(playerName, message) {
        this.addMessage({ type: 'close', playerName, message });
    },

    scrollToBottom() {
        this.container.scrollTop = this.container.scrollHeight;
    },

    clear() {
        this.container.innerHTML = '';
    },

    enable() {
        this.input.disabled = false;
        this.input.placeholder = 'Type your guess here...';
    },

    disable() {
        this.input.disabled = true;
        this.input.placeholder = 'Waiting...';
    },

    setDrawerMode() {
        this.input.disabled = true;
        this.input.placeholder = "You're drawing! Chat disabled.";
    },

    setGuessedMode() {
        this.input.disabled = false;
        this.input.placeholder = "You guessed! Chat with others...";
    }
};
