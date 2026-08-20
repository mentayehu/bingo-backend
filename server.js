const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

// የዳታ ማከማቻ (In-Memory Database)
let users = {}; // { username: { password, balance, role } }
let games = { 10: { players: [], state: 'waiting' }, 20: { players: [], state: 'waiting' } };

// አድሚን አካውንት (መንታ)
users['minta'] = { password: '123', balance: 10000, role: 'admin' };

io.on('connection', (socket) => {

    // 1. ምዝገባ (Register)
    socket.on('register', ({ username, password }, callback) => {
        if (users[username]) {
            return callback({ success: false, message: "ይህ Username አስቀድሞ ተይዟል!" });
        }
        users[username] = { password, balance: 0, role: 'player' };
        callback({ success: true, user: { username, balance: 0, role: 'player' } });
        io.emit('admin_user_list', users); // ለአድሚን ማሳወቅ
    });

    // 2. መግቢያ (Login)
    socket.on('login', ({ username, password }, callback) => {
        const user = users[username];
        if (!user || user.password !== password) {
            return callback({ success: false, message: "የተሳሳተ Username ወይም Password!" });
        }
        callback({ success: true, user: { username, balance: user.balance, role: user.role } });
    });

    // 3. አድሚን ብር ሲጨምር (Deposit)
    socket.on('admin_add_balance', ({ username, amount }) => {
        if (users[username]) {
            users[username].balance += parseFloat(amount);
            io.emit('balance_updated', { username, newBalance: users[username].balance });
            io.emit('admin_user_list', users);
        }
    });

    // 4. የተጫዋቾች ዝርዝር ለአድሚን መላክ
    socket.on('get_all_users', (callback) => {
        callback(users);
    });

    // 5. የጨዋታ ውርርድ (Stake)
    socket.on('join_game', ({ username, stake }, callback) => {
        const user = users[username];
        if (!user || user.balance < stake) {
            return callback({ success: false, message: "በቂ ብር የለዎትም! እባክዎን ዲፖዚት ያድርጉ።" });
        }
        user.balance -= stake; // ብር መቀነስ
        callback({ success: true, newBalance: user.balance });
        io.emit('balance_updated', { username, newBalance: user.balance });
    });
});

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));