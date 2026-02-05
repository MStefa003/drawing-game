const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const GameRoom = require('./game/GameRoom');
const Player = require('./game/Player');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Store all game rooms
const rooms = new Map();

// Generate short room ID
function generateRoomId() {
    return uuidv4().substring(0, 6).toUpperCase();
}

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log(`Player connected: ${socket.id}`);

    let currentRoom = null;
    let currentPlayer = null;

    // Create a new room
    socket.on('createRoom', ({ username, avatar, settings }) => {
        // Validate username on server-side
        const trimmedUsername = username?.trim();
        if (!trimmedUsername || trimmedUsername.length < 2) {
            socket.emit('error', { message: 'Username must be at least 2 characters' });
            return;
        }
        if (trimmedUsername.length > 20) {
            socket.emit('error', { message: 'Username must be 20 characters or less' });
            return;
        }

        const roomId = generateRoomId();
        const player = new Player(socket.id, trimmedUsername, avatar);
        const room = new GameRoom(roomId, player, settings || {});

        rooms.set(roomId, room);
        currentRoom = room;
        currentPlayer = player;

        socket.join(roomId);

        socket.emit('roomCreated', {
            roomId,
            player: player.toPublic(),
            state: room.getState()
        });

        console.log(`Room ${roomId} created by ${trimmedUsername} with settings:`, room.settings);
    });

    // Update room settings (host only)
    socket.on('updateSettings', (newSettings) => {
        if (!currentRoom || !currentPlayer) return;
        if (!currentPlayer.isHost) {
            socket.emit('error', { message: 'Only the host can change settings' });
            return;
        }

        const result = currentRoom.updateSettings(newSettings);
        if (result.success) {
            // Notify all players about settings change
            io.to(currentRoom.id).emit('settingsUpdated', {
                settings: result.settings
            });
        } else {
            socket.emit('error', { message: result.error });
        }
    });

    // Join existing room
    socket.on('joinRoom', ({ roomId, username, avatar }) => {
        // Validate username on server-side
        const trimmedUsername = username?.trim();
        if (!trimmedUsername || trimmedUsername.length < 2) {
            socket.emit('error', { message: 'Username must be at least 2 characters' });
            return;
        }
        if (trimmedUsername.length > 20) {
            socket.emit('error', { message: 'Username must be 20 characters or less' });
            return;
        }

        const room = rooms.get(roomId.toUpperCase());

        if (!room) {
            socket.emit('error', { message: 'Room not found' });
            return;
        }

        const player = new Player(socket.id, trimmedUsername, avatar);
        const result = room.addPlayer(player);

        if (!result.success) {
            socket.emit('error', { message: result.error });
            return;
        }

        currentRoom = room;
        currentPlayer = player;

        socket.join(roomId);

        // Notify the joining player
        socket.emit('roomJoined', {
            roomId,
            player: player.toPublic(),
            state: room.getState()
        });

        // Notify other players
        socket.to(roomId).emit('playerJoined', {
            player: player.toPublic(),
            players: room.getPublicPlayerList()
        });

        console.log(`${trimmedUsername} joined room ${roomId}`);
    });

    // Start the game (host only)
    socket.on('startGame', () => {
        if (!currentRoom || !currentPlayer) return;
        if (!currentPlayer.isHost) {
            socket.emit('error', { message: 'Only the host can start the game' });
            return;
        }

        const result = currentRoom.startGame();
        if (!result.success) {
            socket.emit('error', { message: result.error });
            return;
        }

        io.to(currentRoom.id).emit('gameStarted', {
            state: currentRoom.getState()
        });

        // Start first round
        startChoosingPhase(currentRoom);
    });

    // Word selected by drawer
    socket.on('selectWord', ({ wordIndex }) => {
        console.log('selectWord received:', wordIndex, 'from', socket.id);
        console.log('currentRoom:', currentRoom?.id, 'currentPlayer:', currentPlayer?.username, 'isDrawing:', currentPlayer?.isDrawing);

        if (!currentRoom || !currentPlayer) {
            console.log('No room or player');
            return;
        }
        if (!currentPlayer.isDrawing) {
            console.log('Player is not the drawer');
            return;
        }

        const result = currentRoom.selectWord(wordIndex);
        if (!result.success) {
            socket.emit('error', { message: result.error });
            return;
        }

        // Send word to drawer only
        socket.emit('wordSelected', {
            word: currentRoom.currentWord
        });

        // Send hint to everyone else
        io.to(currentRoom.id).emit('roundStart', {
            drawerId: currentPlayer.id,
            drawerName: currentPlayer.username,
            hint: result.hint,
            wordLength: result.wordLength,
            timeRemaining: currentRoom.roundTime
        });

        // Start the round timer
        startRoundTimer(currentRoom);
    });

    // Drawing events
    socket.on('draw', (data) => {
        if (!currentRoom || !currentPlayer) return;
        if (!currentPlayer.isDrawing) return;

        // Add to history
        currentRoom.addDrawingAction(data);

        // Broadcast to other players
        socket.to(currentRoom.id).emit('draw', data);
    });

    // Clear canvas
    socket.on('clearCanvas', () => {
        if (!currentRoom || !currentPlayer) return;
        if (!currentPlayer.isDrawing) return;

        currentRoom.clearDrawingHistory();
        io.to(currentRoom.id).emit('clearCanvas');
    });

    // Undo last drawing action
    socket.on('undo', () => {
        if (!currentRoom || !currentPlayer) return;
        if (!currentPlayer.isDrawing) return;

        // Remove last stroke from history
        const history = currentRoom.drawingHistory;
        let lastStrokeStart = history.length - 1;

        // Find the start of the last stroke
        for (let i = history.length - 1; i >= 0; i--) {
            if (history[i].type === 'start') {
                lastStrokeStart = i;
                break;
            }
        }

        // Remove from lastStrokeStart to end
        currentRoom.drawingHistory = history.slice(0, lastStrokeStart);

        // Tell all clients to redraw
        io.to(currentRoom.id).emit('redraw', {
            history: currentRoom.drawingHistory
        });
    });

    // Chat/Guess message
    socket.on('guess', ({ message }) => {
        if (!currentRoom || !currentPlayer) return;
        if (currentRoom.state !== 'playing') return;

        const trimmedMessage = message.trim();
        if (!trimmedMessage) return;

        // Check if it's a correct guess
        const result = currentRoom.checkGuess(socket.id, trimmedMessage);

        if (result.correct) {
            // Notify everyone about correct guess
            io.to(currentRoom.id).emit('correctGuess', {
                playerId: currentPlayer.id,
                playerName: currentPlayer.username,
                points: result.points,
                players: currentRoom.getPublicPlayerList()
            });

            // Check if all guessed
            if (result.allGuessed) {
                endRound(currentRoom);
            }
        } else if (result.alreadyGuessed) {
            // Player already guessed, just show as chat
            io.to(currentRoom.id).emit('chat', {
                playerId: currentPlayer.id,
                playerName: currentPlayer.username,
                message: trimmedMessage,
                type: 'chat'
            });
        } else if (result.isClose) {
            // Close guess - tell only the guesser
            socket.emit('closeGuess', { message: trimmedMessage });

            // Show censored message to others
            socket.to(currentRoom.id).emit('chat', {
                playerId: currentPlayer.id,
                playerName: currentPlayer.username,
                message: trimmedMessage,
                type: 'guess'
            });
        } else {
            // Wrong guess - show to everyone
            io.to(currentRoom.id).emit('chat', {
                playerId: currentPlayer.id,
                playerName: currentPlayer.username,
                message: trimmedMessage,
                type: 'guess'
            });
        }
    });

    // Regular chat message (for players who already guessed)
    socket.on('chat', ({ message }) => {
        if (!currentRoom || !currentPlayer) return;

        const trimmedMessage = message.trim();
        if (!trimmedMessage) return;

        io.to(currentRoom.id).emit('chat', {
            playerId: currentPlayer.id,
            playerName: currentPlayer.username,
            message: trimmedMessage,
            type: 'chat'
        });
    });

    // Disconnect handling
    socket.on('disconnect', () => {
        console.log(`Player disconnected: ${socket.id}`);

        if (currentRoom && currentPlayer) {
            const removedPlayer = currentRoom.removePlayer(socket.id);

            if (removedPlayer) {
                io.to(currentRoom.id).emit('playerLeft', {
                    playerId: socket.id,
                    playerName: removedPlayer.username,
                    players: currentRoom.getPublicPlayerList(),
                    newHostId: currentRoom.hostId
                });

                // If drawer left during a round, end the round
                if (removedPlayer.isDrawing && currentRoom.state === 'playing') {
                    endRound(currentRoom);
                }

                // If room is empty, delete it
                if (currentRoom.players.size === 0) {
                    currentRoom.stopTimers();
                    rooms.delete(currentRoom.id);
                    console.log(`Room ${currentRoom.id} deleted (empty)`);
                }
            }
        }
    });
});

// Helper functions for game flow
function startChoosingPhase(room) {
    console.log('Starting choosing phase for room:', room.id);
    console.log('Players in room:', room.getPlayersArray().map(p => ({ id: p.id, username: p.username })));

    const choosingData = room.startChoosing();
    console.log('Choosing data:', choosingData);

    // Safety check - make sure we have a drawer
    if (!choosingData.drawerId) {
        console.log('No drawer available, cannot start choosing phase');
        return;
    }

    // Send words only to drawer
    const drawerSocket = io.sockets.sockets.get(choosingData.drawerId);
    console.log('Drawer socket found:', !!drawerSocket);

    if (drawerSocket) {
        console.log('Sending chooseWord event to drawer:', choosingData.drawerId);
        drawerSocket.emit('chooseWord', {
            words: choosingData.words,
            timeToChoose: 15
        });
    }

    // Tell others someone is choosing
    io.to(room.id).emit('drawerChoosing', {
        drawerId: choosingData.drawerId,
        drawerName: room.getPlayer(choosingData.drawerId)?.username
    });

    // Auto-select word after timeout
    room.chooseWordTimeout = setTimeout(() => {
        if (room.state === 'choosing') {
            const randomIndex = Math.floor(Math.random() * 3);

            // Simulate drawer selecting
            const result = room.selectWord(randomIndex);
            if (result.success) {
                const drawer = room.getCurrentDrawer();

                // Safety check - drawer might be null if player left
                if (!drawer) {
                    console.log('Drawer left during word selection');
                    return;
                }

                if (drawerSocket) {
                    drawerSocket.emit('wordSelected', {
                        word: room.currentWord
                    });
                }

                io.to(room.id).emit('roundStart', {
                    drawerId: drawer.id,
                    drawerName: drawer.username,
                    hint: result.hint,
                    wordLength: result.wordLength,
                    timeRemaining: room.roundTime,
                    currentRound: room.currentRound,
                    totalRounds: room.totalRounds
                });

                startRoundTimer(room);
            }
        }
    }, 15000);
}

function startRoundTimer(room) {
    room.stopTimers();

    // Main timer
    room.timer = setInterval(() => {
        room.timeRemaining--;

        io.to(room.id).emit('timerUpdate', {
            timeRemaining: room.timeRemaining
        });

        if (room.timeRemaining <= 0) {
            endRound(room);
        }
    }, 1000);

    // Hint timer - reveal hints at 60%, 40%, 20% time remaining
    const hintTimes = [
        Math.floor(room.roundTime * 0.4),
        Math.floor(room.roundTime * 0.6),
        Math.floor(room.roundTime * 0.8)
    ];

    room.hintTimer = setInterval(() => {
        const elapsed = room.roundTime - room.timeRemaining;
        const timeRatio = elapsed / room.roundTime;

        if (room.hintsRevealed < hintTimes.length) {
            const nextHintTime = hintTimes[room.hintsRevealed];
            if (room.timeRemaining <= room.roundTime - (room.roundTime * (0.4 + room.hintsRevealed * 0.2))) {
                const newHint = room.revealHint();
                if (newHint) {
                    io.to(room.id).emit('hint', { hint: newHint });
                }
            }
        }
    }, 1000);
}

function endRound(room) {
    const results = room.endRound();

    io.to(room.id).emit('roundEnd', {
        word: results.word,
        scores: results.scores
    });

    // Wait before next turn
    room.roundEndTimeout = setTimeout(() => {
        // Check if room still exists (players might have left)
        if (!rooms.has(room.id)) {
            console.log('Room no longer exists, skipping next turn');
            return;
        }

        const nextResult = room.nextTurn();

        if (nextResult.gameOver) {
            io.to(room.id).emit('gameEnd', {
                rankings: nextResult.rankings
            });

            // Reset room state after a delay
            setTimeout(() => {
                // Check again if room still exists
                if (!rooms.has(room.id)) {
                    return;
                }

                room.state = 'waiting';
                room.currentRound = 0;
                room.players.forEach(p => p.resetForGame());

                io.to(room.id).emit('backToLobby', {
                    state: room.getState()
                });
            }, 10000);
        } else {
            startChoosingPhase(room);
        }
    }, 5000);
}

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🎨 Skribbl Clone server running on http://localhost:${PORT}`);
});
