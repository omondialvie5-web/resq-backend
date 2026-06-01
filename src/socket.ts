import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';

let io: Server;

export const initSocket = (server: HttpServer) => {
    io = new Server(server, {
        cors: {
            origin: "*", // Allows the app and website to connect from any domain
        },
    });

    io.on('connection', (socket) => {
        console.log('⚡ A user connected to the RESQ live pipe:', socket.id);

        // Responders will "join" a room based on their Institution ID
        socket.on('join-institution', (institutionId: string) => {
            socket.join(institutionId);
            console.log(`Responder ${socket.id} joined the room for institution: ${institutionId}`);
        });

        socket.on('disconnect', () => {
            console.log('🔌 User disconnected from RESQ live pipe');
        });
    });

    return io;
};

export const getIO = () => {
    if (!io) {
        throw new Error('Socket.io not initialized!');
    }
    return io;
};
