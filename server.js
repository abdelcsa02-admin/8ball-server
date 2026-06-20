// =================================================================
// 🧠 ARAM PROTOCOL: CENTRAL COMMAND SERVER (Railway Edition)
// =================================================================
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);

// ⚡ HIGH-SPEED SOCKET CONFIGURATION
const io = new Server(server, {
    cors: {
        origin: "*", // Allow connections from ANY Netlify URL
        methods: ["GET", "POST"]
    },
    pingTimeout: 60000, // Keep connection alive for 60s without ping
    transports: ['websocket', 'polling'] // Force fast Websockets
});

// STATE TRACKER: Who is in which room?
let rooms = {};

console.log("ARAM SYSTEM INITIALIZING...");

io.on('connection', (socket) => {
    console.log(`> OPERATOR CONNECTED: ${socket.id}`);

    // 1. JOINING A ROOM (The Handshake)
    socket.on('join_room', (roomId) => {
        // CLEANUP: If user was in another room, leave it
        socket.rooms.forEach(r => { if(r !== socket.id) socket.leave(r); });

        if (!rooms[roomId]) {
            // CASE A: Room is Empty -> You are HOST (Player 1)
            rooms[roomId] = { p1: socket.id, p2: null };
            socket.join(roomId);
            socket.emit('player_assignment', 'p1'); 
            console.log(`[ROOM ${roomId}] Created by Host (P1)`);
        } 
        else if (!rooms[roomId].p2) {
            // CASE B: Room has Host -> You are CHALLENGER (Player 2)
            rooms[roomId].p2 = socket.id;
            socket.join(roomId);
            socket.emit('player_assignment', 'p2'); 
            
            // NOTIFY BOTH: WAR IS DECLARED
            io.to(roomId).emit('match_ready', { opponentFound: true });
            console.log(`[ROOM ${roomId}] Challenger (P2) Joined. Match Started.`);
        } 
        else {
            // CASE C: Room Full
            socket.emit('error_msg', 'ROOM_FULL');
        }
    });

    // 2. THE SHOT RELAY (The Speed of Light)
    // When Nairobi shoots, we broadcast the vectors to Kisumu immediately
    socket.on('player_shoot', (data) => {
        // data = { roomId, angle, power, manualOffset }
        // We use broadcast.to() so the sender doesn't receive their own echo
        socket.to(data.roomId).emit('opponent_shot', data);
        console.log(`[ROOM ${data.roomId}] Shot Fired. Relaying Vectors...`);
    });

    // 3. TABLE SYNC (Anti-Cheat)
    // After balls stop, P1 sends final positions to ensure screens match
    socket.on('sync_table', (data) => {
        socket.to(data.roomId).emit('update_table_state', data);
    });

    // 4. DISCONNECT (Rage Quit or Network Fail)
    socket.on('disconnect', () => {
        console.log(`< OPERATOR LOST: ${socket.id}`);
        // In a V2, we would handle auto-forfeit here
    });
});

// RAILWAY PORT ASSIGNMENT
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`✅ ARAM SERVER ONLINE ON PORT ${PORT}`);
});
