class Player {
    constructor(socketId, username, avatar) {
        this.id = socketId;
        this.username = username || 'Player';
        this.avatar = avatar || {
            color: '#6366f1',
            face: 0,
            accessory: 0
        };
        this.score = 0;
        this.hasGuessed = false;
        this.isDrawing = false;
        this.isHost = false;
        this.guessTime = null;
    }

    // Add points to player's score
    addScore(points) {
        this.score += points;
    }

    // Reset for new round
    resetForRound() {
        this.hasGuessed = false;
        this.isDrawing = false;
        this.guessTime = null;
    }

    // Reset for new game
    resetForGame() {
        this.score = 0;
        this.resetForRound();
    }

    // Get public player data (safe to send to clients)
    toPublic() {
        return {
            id: this.id,
            username: this.username,
            avatar: this.avatar,
            score: this.score,
            hasGuessed: this.hasGuessed,
            isDrawing: this.isDrawing,
            isHost: this.isHost
        };
    }
}

module.exports = Player;
