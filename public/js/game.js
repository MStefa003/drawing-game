// Game logic module - Simplified
const Game = {
    state: 'waiting',
    currentRound: 0,
    totalRounds: 3,
    timeRemaining: 80,
    maxTime: 80,
    amIDrawing: false,
    hasGuessed: false,
    currentDrawerId: null,
    players: [],
    wordTimerInterval: null,

    // DOM elements
    elements: {},

    init() {
        // Cache DOM elements
        this.elements = {
            wordHint: document.getElementById('word-hint'),
            timerText: document.getElementById('timer-text'),
            timerProgress: document.getElementById('timer-progress'),
            currentRound: document.getElementById('current-round'),
            totalRounds: document.getElementById('total-rounds'),
            playersContainer: document.getElementById('game-players'),
            wordModal: document.getElementById('word-modal'),
            wordOptions: document.getElementById('word-options'),
            wordTimer: document.getElementById('word-timer-text'),
            roundEndModal: document.getElementById('round-end-modal'),
            revealedWord: document.getElementById('revealed-word'),
            roundScores: document.getElementById('round-scores'),
            gameEndModal: document.getElementById('game-end-modal'),
            podium: document.getElementById('podium'),
            finalRankings: document.getElementById('final-rankings'),
            choosingOverlay: document.getElementById('choosing-overlay'),
            choosingPlayerName: document.getElementById('choosing-player-name')
        };

        // Play again button
        document.getElementById('play-again-btn')?.addEventListener('click', () => {
            this.hideAllModals();
        });

        console.log('Game module initialized');
    },

    updatePlayers(players) {
        this.players = players;
        this.renderPlayers();
    },

    renderPlayers() {
        const container = this.elements.playersContainer;
        if (!container) return;

        container.innerHTML = this.players.map(player => `
            <div class="player-card ${player.isDrawing ? 'drawing' : ''} ${player.hasGuessed ? 'guessed' : ''} ${player.isHost ? 'host' : ''}" data-id="${player.id}">
                <div class="player-avatar" style="background: ${player.avatar?.color || '#6366f1'}">
                    ${Avatar.faces[player.avatar?.face || 0]}
                </div>
                <div class="player-info">
                    <div class="player-name">${this.escapeHtml(player.username)}</div>
                    <div class="player-score">${player.score} pts</div>
                </div>
            </div>
        `).join('');
    },

    // Show the "Player is choosing a word" overlay
    showChoosingOverlay(playerName) {
        if (this.elements.choosingPlayerName) {
            this.elements.choosingPlayerName.textContent = playerName;
        }
        if (this.elements.choosingOverlay) {
            this.elements.choosingOverlay.classList.remove('hidden');
        }
    },

    // Hide the choosing overlay
    hideChoosingOverlay() {
        if (this.elements.choosingOverlay) {
            this.elements.choosingOverlay.classList.add('hidden');
        }
    },

    // Called when I receive the word choices (means I am the drawer!)
    showWordSelection(words, timeToChoose) {
        console.log('I am the drawer! Showing word selection.');
        this.state = 'choosing';
        this.amIDrawing = true; // I received word choices, so I am definitely the drawer

        const container = this.elements.wordOptions;
        container.innerHTML = words.map((word, index) => `
            <button class="word-option" data-index="${index}">${word}</button>
        `).join('');

        // Bind click events
        container.querySelectorAll('.word-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const wordIndex = parseInt(btn.dataset.index);
                console.log('Selected word index:', wordIndex);
                App.socket.emit('selectWord', { wordIndex: wordIndex });
                this.hideWordModal();

                // Enable drawing immediately after selecting
                Canvas.enable();
                Chat.setDrawerMode();
            });
        });

        // Start countdown
        let remaining = timeToChoose;
        this.elements.wordTimer.textContent = remaining;

        if (this.wordTimerInterval) {
            clearInterval(this.wordTimerInterval);
        }

        this.wordTimerInterval = setInterval(() => {
            remaining--;
            this.elements.wordTimer.textContent = remaining;
            if (remaining <= 0) {
                clearInterval(this.wordTimerInterval);
            }
        }, 1000);

        this.elements.wordModal.classList.add('active');
    },

    hideWordModal() {
        this.elements.wordModal.classList.remove('active');
        if (this.wordTimerInterval) {
            clearInterval(this.wordTimerInterval);
            this.wordTimerInterval = null;
        }
    },

    // Called when round actually starts (after word is selected)
    startRound(data) {
        console.log('Round started:', data);

        this.state = 'playing';
        this.hasGuessed = false;
        this.currentDrawerId = data.drawerId;
        this.currentDrawerId = data.drawerId;
        this.maxTime = data.timeRemaining;
        this.timeRemaining = data.timeRemaining;

        // Update round info
        if (data.currentRound && data.totalRounds) {
            this.setRoundInfo(data.currentRound, data.totalRounds);
        }

        // Determine if I'm the drawer
        // If I already set amIDrawing = true from showWordSelection, keep it
        // Otherwise check by ID
        if (!this.amIDrawing) {
            this.amIDrawing = (data.drawerId === App.playerId);
        }

        console.log('Am I the drawer?', this.amIDrawing);

        // Update hint display
        // For the drawer, the word hint is already set to the full word via wordSelected event
        // For guessers, show the hint with underscores
        if (this.elements.wordHint && !this.amIDrawing) {
            this.elements.wordHint.textContent = data.hint;
        }

        // Update timer
        this.updateTimer(data.timeRemaining);

        // Clear canvas for everyone
        Canvas.clear();

        // Enable/disable drawing based on role
        if (this.amIDrawing) {
            console.log('Enabling drawing for me');
            Canvas.enable();
            Chat.setDrawerMode();
        } else {
            console.log('I am guessing');
            Canvas.disable();
            Chat.enable();
        }

        // Add system message
        Chat.addSystemMessage(`${data.drawerName} is now drawing!`);

        // Update player list
        this.updateDrawingPlayer(data.drawerId);
    },

    updateDrawingPlayer(drawerId) {
        document.querySelectorAll('#game-players .player-card').forEach(card => {
            card.classList.remove('drawing');
            if (card.dataset.id === drawerId) {
                card.classList.add('drawing');
            }
        });
    },

    updateTimer(time) {
        this.timeRemaining = time;
        if (this.elements.timerText) {
            this.elements.timerText.textContent = time;
        }

        // Update progress circle
        if (this.elements.timerProgress) {
            const percentage = (time / this.maxTime) * 100;
            const offset = 100 - percentage;
            this.elements.timerProgress.style.strokeDashoffset = offset;

            // Change color based on time
            this.elements.timerProgress.classList.remove('warning', 'danger');
            if (time <= 10) {
                this.elements.timerProgress.classList.add('danger');
            } else if (time <= 30) {
                this.elements.timerProgress.classList.add('warning');
            }
        }
    },

    updateHint(hint) {
        if (this.elements.wordHint) {
            this.elements.wordHint.textContent = hint;
        }
    },

    onCorrectGuess(data) {
        Chat.addCorrectGuess(data.playerName);

        // Update player in list
        const playerCard = document.querySelector(`#game-players .player-card[data-id="${data.playerId}"]`);
        if (playerCard) {
            playerCard.classList.add('guessed');
            const scoreEl = playerCard.querySelector('.player-score');
            if (scoreEl) {
                const player = data.players.find(p => p.id === data.playerId);
                if (player) {
                    scoreEl.textContent = `${player.score} pts`;
                }
            }
        }

        // If this player guessed
        if (data.playerId === App.playerId) {
            this.hasGuessed = true;
            Chat.setGuessedMode();
        }

        this.updatePlayers(data.players);
    },

    showRoundEnd(data) {
        console.log('Round ended:', data);
        this.state = 'roundEnd';
        this.amIDrawing = false; // Reset for next round
        Canvas.disable();

        if (this.elements.revealedWord) {
            this.elements.revealedWord.textContent = data.word;
        }

        // Show scores
        if (this.elements.roundScores) {
            this.elements.roundScores.innerHTML = data.scores.map((player, index) => `
                <div class="score-row">
                    <div class="score-rank ${index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : ''}">
                        ${index + 1}
                    </div>
                    <div class="score-name">${this.escapeHtml(player.username)}</div>
                    <div class="score-points">${player.score} pts</div>
                </div>
            `).join('');
        }

        this.elements.roundEndModal?.classList.add('active');

        // Auto-hide after 4.5 seconds
        setTimeout(() => {
            this.elements.roundEndModal?.classList.remove('active');
        }, 4500);
    },

    showGameEnd(rankings) {
        console.log('Game ended:', rankings);
        this.state = 'gameEnd';
        this.amIDrawing = false;
        Canvas.disable();

        // Build podium (top 3)
        if (this.elements.podium) {
            const podiumHTML = [];

            // Second place (left)
            if (rankings[1]) {
                podiumHTML.push(this.buildPodiumPlace(rankings[1], 'second', 2));
            }

            // First place (center)
            if (rankings[0]) {
                podiumHTML.push(this.buildPodiumPlace(rankings[0], 'first', 1));
            }

            // Third place (right)
            if (rankings[2]) {
                podiumHTML.push(this.buildPodiumPlace(rankings[2], 'third', 3));
            }

            this.elements.podium.innerHTML = podiumHTML.join('');
        }

        // Other rankings
        if (this.elements.finalRankings && rankings.length > 3) {
            this.elements.finalRankings.innerHTML = rankings.slice(3).map((player, index) => `
                <div class="score-row">
                    <div class="score-rank">${index + 4}</div>
                    <div class="score-name">${this.escapeHtml(player.username)}</div>
                    <div class="score-points">${player.score} pts</div>
                </div>
            `).join('');
        }

        this.elements.gameEndModal?.classList.add('active');
        this.startConfetti();
    },

    startConfetti() {
        // Create 50 confetti pieces
        for (let i = 0; i < 50; i++) {
            const confetti = document.createElement('div');
            confetti.classList.add('confetti-piece');

            // Random properties
            confetti.style.left = Math.random() * 100 + 'vw';
            confetti.style.backgroundColor = ['#ff6b6b', '#feca57', '#48dbfb', '#1dd1a1', '#ff9ff3'][Math.floor(Math.random() * 5)];
            confetti.style.animationDuration = (Math.random() * 3 + 2) + 's';
            confetti.style.animationDelay = (Math.random() * 2) + 's';

            document.body.appendChild(confetti);

            // Cleanup
            setTimeout(() => confetti.remove(), 5000);
        }
    },

    buildPodiumPlace(player, place, rank) {
        return `
            <div class="podium-place ${place}">
                <div class="podium-avatar" style="background: ${player.avatar?.color || '#6366f1'}">
                    ${Avatar.faces[player.avatar?.face || 0]}
                </div>
                <div class="podium-name">${this.escapeHtml(player.username)}</div>
                <div class="podium-score">${player.score} pts</div>
                <div class="podium-stand">${rank}</div>
            </div>
        `;
    },

    hideAllModals() {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
    },

    setRoundInfo(current, total) {
        this.currentRound = current;
        this.totalRounds = total;
        if (this.elements.currentRound) {
            this.elements.currentRound.textContent = current;
        }
        if (this.elements.totalRounds) {
            this.elements.totalRounds.textContent = total;
        }
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    reset() {
        this.state = 'waiting';
        this.amIDrawing = false;
        this.hasGuessed = false;
        this.currentDrawerId = null;
        Canvas.clear();
        Canvas.disable();
        Chat.clear();
        this.hideAllModals();
        this.hideChoosingOverlay();
    }
};
