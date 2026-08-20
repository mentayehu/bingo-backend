const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const rooms = {
    "stake_10": { stake: 10, players: [], calledNumbers: [], interval: null, active: false },
    "stake_20": { stake: 20, players: [], calledNumbers: [], interval: null, active: false },
    "stake_50": { stake: 50, players: [], calledNumbers: [], interval: null, active: false },
    "stake_100": { stake: 100, players: [], calledNumbers: [], interval: null, active: false }
};

let totalHouseEarnings = 0;

io.on('connection', (socket) => {
    socket.on('join_room', ({ stake, cartelaId, userId }) => {
        const roomId = `stake_${stake}`;
        const room = rooms[roomId];
        if (!room) return;

        socket.join(roomId);
        room.players.push({ socketId: socket.id, userId, cartelaId });

        io.to(roomId).emit('room_update', { totalPlayers: room.players.length, stake: room.stake });

        if (room.players.length >= 2 && !room.active) {
            startGame(roomId);
        }
    });

    socket.on('claim_bingo', ({ stake, cartelaId }) => {
        const roomId = `stake_${stake}`;
        const room = rooms[roomId];

        if (room && room.active) {
            clearInterval(room.interval);
            room.active = false;

            const totalPool = room.players.length * room.stake;
            const houseCommission = totalPool * 0.30; // 30% የቤቱ ኮሚሽን
            const winnerPrize = totalPool * 0.70;     // 70% ለአሸናፊው

            totalHouseEarnings += houseCommission;

            io.to(roomId).emit('game_over', {
                winnerSocketId: socket.id,
                cartelaId: cartelaId,
                prize: winnerPrize,
                message: `🎉 ካርቴላ #${cartelaId} አሸንፏል! ሽልማት፦ ${winnerPrize} ETB`
            });

            resetRoom(roomId);
        }
    });

    socket.on('disconnect', () => {
        for (const roomId in rooms) {
            const room = rooms[roomId];
            room.players = room.players.filter(p => p.socketId !== socket.id);
            io.to(roomId).emit('room_update', { totalPlayers: room.players.length, stake: room.stake });
        }
    });
});

function startGame(roomId) {
    const room = rooms[roomId];
    room.active = true;
    room.calledNumbers = [];

    io.to(roomId).emit('game_started', { message: 'ጨዋታው ተጀምሯል!' });

    room.interval = setInterval(() => {
        if (room.calledNumbers.length >= 75) {
            clearInterval(room.interval);
            io.to(roomId).emit('game_over', { message: 'ሁሉም ቁጥሮች ተጠርተዋል! አሸናፊ የለም።' });
            resetRoom(roomId);
            return;
        }

        let num;
        do { num = Math.floor(Math.random() * 75) + 1; } while (room.calledNumbers.includes(num));

        room.calledNumbers.push(num);
        io.to(roomId).emit('new_number', { number: num, history: room.calledNumbers });
    }, 3500);
}

function resetRoom(roomId) {
    const room = rooms[roomId];
    room.players = [];
    room.calledNumbers = [];
    room.active = false;
    room.interval = null;
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server listening on port ${PORT}`));