const { getRandomWords, generateHint } = require('./words');

class GameRoom {
    constructor(id, hostPlayer, settings = {}) {
        this.id = id;
        this.players = new Map();
        this.hostId = hostPlayer.id;

        // Game settings (customizable by host)
        this.settings = {
            language: settings.language || 'english',     // 'english', 'greek', 'both'
            difficulty: settings.difficulty || 'all',     // 'easy', 'medium', 'hard', 'all'
            roundTime: settings.roundTime || 80,          // seconds per round (30-180)
            totalRounds: settings.totalRounds || 3        // number of rounds
        };

        this.maxPlayers = 12;
        this.roundTime = this.settings.roundTime;
        this.totalRounds = this.settings.totalRounds;
        this.hintsCount = 3;

        // Game state
        this.state = 'waiting'; // waiting, choosing, playing, roundEnd, gameEnd
        this.currentRound = 0;
        this.currentDrawerIndex = 0;
        this.currentWord = null;
        this.currentHint = null;
        this.hintsRevealed = 0;
        this.timeRemaining = 0;
        this.timer = null;
        this.hintTimer = null;
        this.roundEndTimeout = null;
        this.chooseWordTimeout = null;

        // Drawing history for late joiners
        this.drawingHistory = [];

        // Word choices for current drawer
        this.wordChoices = [];

        // Round tracking
        this.drawersThisRound = new Set();

        // Add host
        hostPlayer.isHost = true;
        this.addPlayer(hostPlayer);
    }

    // Update room settings (host only, before game starts)
    updateSettings(newSettings) {
        if (this.state !== 'waiting') {
            return { success: false, error: 'Cannot change settings during game' };
        }

        if (newSettings.language) {
            this.settings.language = newSettings.language;
        }
        if (newSettings.difficulty) {
            this.settings.difficulty = newSettings.difficulty;
        }
        if (newSettings.roundTime) {
            // Clamp between 30 and 180 seconds
            this.settings.roundTime = Math.max(30, Math.min(180, newSettings.roundTime));
            this.roundTime = this.settings.roundTime;
        }
        if (newSettings.totalRounds) {
            // Clamp between 1 and 10 rounds
            this.settings.totalRounds = Math.max(1, Math.min(10, newSettings.totalRounds));
            this.totalRounds = this.settings.totalRounds;
        }

        return { success: true, settings: this.settings };
    }

    // Add a player to the room
    addPlayer(player) {
        if (this.players.size >= this.maxPlayers) {
            return { success: false, error: 'Room is full' };
        }
        this.players.set(player.id, player);
        return { success: true };
    }

    // Remove a player from the room
    removePlayer(playerId) {
        const player = this.players.get(playerId);
        if (!player) return null;

        this.players.delete(playerId);

        // If host left, assign new host
        if (player.isHost && this.players.size > 0) {
            const newHost = this.players.values().next().value;
            newHost.isHost = true;
            this.hostId = newHost.id;
        }

        return player;
    }

    // Get player by ID
    getPlayer(playerId) {
        return this.players.get(playerId);
    }

    // Get all players as array
    getPlayersArray() {
        return Array.from(this.players.values());
    }

    // Get public player list
    getPublicPlayerList() {
        return this.getPlayersArray().map(p => p.toPublic());
    }

    // Get current drawer
    getCurrentDrawer() {
        const players = this.getPlayersArray();
        if (players.length === 0) return null;
        return players[this.currentDrawerIndex % players.length];
    }

    // Start the game
    startGame() {
        if (this.players.size < 2) {
            return { success: false, error: 'Need at least 2 players' };
        }

        this.currentRound = 1;
        this.currentDrawerIndex = 0;
        this.drawersThisRound = new Set();

        // Reset all players
        this.players.forEach(player => player.resetForGame());

        return { success: true };
    }

    // Start choosing phase (drawer picks a word)
    startChoosing() {
        this.state = 'choosing';
        // Use room settings for word selection
        this.wordChoices = getRandomWords(3, this.settings.language, this.settings.difficulty);
        this.drawingHistory = [];

        const drawer = this.getCurrentDrawer();
        if (drawer) {
            drawer.isDrawing = true;
        }

        return {
            drawerId: drawer?.id,
            words: this.wordChoices
        };
    }

    // Word selected by drawer
    selectWord(wordIndex) {
        if (wordIndex < 0 || wordIndex >= this.wordChoices.length) {
            return { success: false, error: 'Invalid word index' };
        }

        this.currentWord = this.wordChoices[wordIndex];
        this.currentHint = generateHint(this.currentWord, 0);
        this.hintsRevealed = 0;
        this.timeRemaining = this.roundTime;
        this.state = 'playing';

        // Mark drawer in this round
        const drawer = this.getCurrentDrawer();
        if (drawer) {
            this.drawersThisRound.add(drawer.id);
        }

        return {
            success: true,
            wordLength: this.currentWord.length,
            hint: this.currentHint
        };
    }

    // Check a guess
    checkGuess(playerId, guess) {
        const player = this.getPlayer(playerId);
        if (!player || player.hasGuessed || player.isDrawing) {
            return { correct: false, alreadyGuessed: player?.hasGuessed };
        }

        const normalizedGuess = guess.toLowerCase().trim();
        const normalizedWord = this.currentWord.toLowerCase().trim();

        if (normalizedGuess === normalizedWord) {
            player.hasGuessed = true;
            player.guessTime = this.roundTime - this.timeRemaining;

            // Calculate points based on time (faster = more points)
            const timeRatio = this.timeRemaining / this.roundTime;
            const points = Math.floor(100 + (400 * timeRatio)); // 100-500 points
            player.addScore(points);

            // Drawer gets points too
            const drawer = this.getCurrentDrawer();
            if (drawer) {
                drawer.addScore(Math.floor(points / 4));
            }

            // Check if all guessed
            const allGuessed = this.checkAllGuessed();

            return { correct: true, points, allGuessed };
        }

        // Check if guess is close (within 1-2 characters for partial hint)
        const isClose = this.isGuessClose(normalizedGuess, normalizedWord);

        return { correct: false, isClose };
    }

    // Check if guess is close to the answer
    isGuessClose(guess, word) {
        if (Math.abs(guess.length - word.length) > 2) return false;

        let differences = 0;
        const maxLen = Math.max(guess.length, word.length);

        for (let i = 0; i < maxLen; i++) {
            if (guess[i] !== word[i]) differences++;
        }

        return differences <= 2 && differences > 0;
    }

    // Check if all players have guessed
    checkAllGuessed() {
        const nonDrawers = this.getPlayersArray().filter(p => !p.isDrawing);
        return nonDrawers.every(p => p.hasGuessed);
    }

    // Reveal a hint
    revealHint() {
        if (this.hintsRevealed >= this.hintsCount) return null;

        this.hintsRevealed++;
        this.currentHint = generateHint(this.currentWord, this.hintsRevealed);

        return this.currentHint;
    }

    // Add drawing action to history
    addDrawingAction(action) {
        this.drawingHistory.push(action);
    }

    // Clear drawing history
    clearDrawingHistory() {
        this.drawingHistory = [];
    }

    // End current round
    endRound() {
        this.state = 'roundEnd';
        this.stopTimers();

        // Reset player states for next round
        const roundResults = {
            word: this.currentWord,
            scores: this.getPublicPlayerList().sort((a, b) => b.score - a.score)
        };

        return roundResults;
    }

    // Move to next drawer or round
    nextTurn() {
        // Reset players for new turn
        this.players.forEach(player => player.resetForRound());

        this.currentDrawerIndex++;
        const players = this.getPlayersArray();

        // Check if we've gone through all players this round
        if (this.currentDrawerIndex >= players.length) {
            this.currentDrawerIndex = 0;
            this.currentRound++;
            this.drawersThisRound = new Set();

            // Check if game is over
            if (this.currentRound > this.totalRounds) {
                return this.endGame();
            }
        }

        return { nextRound: false, gameOver: false };
    }

    // End the game
    endGame() {
        this.state = 'gameEnd';
        this.stopTimers();

        const rankings = this.getPublicPlayerList()
            .sort((a, b) => b.score - a.score)
            .map((player, index) => ({
                ...player,
                rank: index + 1
            }));

        return { gameOver: true, rankings };
    }

    // Stop all timers and timeouts
    stopTimers() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        if (this.hintTimer) {
            clearInterval(this.hintTimer);
            this.hintTimer = null;
        }
        if (this.roundEndTimeout) {
            clearTimeout(this.roundEndTimeout);
            this.roundEndTimeout = null;
        }
        if (this.chooseWordTimeout) {
            clearTimeout(this.chooseWordTimeout);
            this.chooseWordTimeout = null;
        }
    }

    // Get room state for clients
    getState() {
        return {
            id: this.id,
            state: this.state,
            players: this.getPublicPlayerList(),
            currentRound: this.currentRound,
            totalRounds: this.totalRounds,
            currentDrawerId: this.getCurrentDrawer()?.id,
            timeRemaining: this.timeRemaining,
            hint: this.state === 'playing' ? this.currentHint : null,
            drawingHistory: this.drawingHistory,
            settings: this.settings
        };
    }
}

module.exports = GameRoom;
