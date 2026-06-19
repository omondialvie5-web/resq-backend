import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import OpenAI from 'openai';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { RequestUser } from './types';

dotenv.config();
const prisma = new PrismaClient();
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || 'EMPTY' });
const JWT_SECRET = process.env.JWT_SECRET || 'RESQ_SUPER_SECRET_KEY_12345';

app.use(cors());
app.use(express.json());

// --- MIDDLEWARE ---
const authenticate = (req: RequestUser, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { id: string; role: string };
        req.user = decoded;
        next();
    } catch (e) { res.status(401).json({ error: 'Invalid token' }); }
};

const authorize = (roles: string[]) => (req: RequestUser, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });
    next();
};

// --- AUTH ROUTES ---
app.post('/auth/register', async (req: Request, res: Response) => {
    const { fullName, email, password, phone } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: { fullName, email, password: hashedPassword, phone, role: 'USER' }
        });
        res.status(201).json({ message: "User registered!", user });
    } catch (e) { res.status(400).json({ error: "Email already exists" }); }
});

app.post('/auth/login', async (req: Request, res: Response) => {
    const { email, password } = req.body;
    try {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ error: "Invalid credentials" });
        }
        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
        res.json({ token, user: { id: user.id, role: user.role, fullName: user.fullName, institutionId: user.institutionId }});
    } catch (e) { res.status(500).json({ error: "Server error" }); }
});

// --- SOS & SIREN ---
app.post('/sos/trigger', authenticate, async (req: RequestUser, res: Response) => {
    const { description, latitude, longitude, institutionId } = req.body;
    try {
        let advice = "Stay calm, help is on the way.";
        try {
            const ai = await openai.chat.completions.create({
                model: "gpt-3.5-turbo",
                messages: [{ role: "system", content: "Emergency AI: 2 short steps." }, { role: "user", content: description }]
            });
            advice = ai.choices[0].message.content;
        } catch (e) {}

        const emergency = await prisma.emergency.create({
            data: { description, latitude, longitude, userId: req.user!.id, institutionId, status: 'PENDING' }
        });

        const now = new Date();
        const activeResponders = await prisma.timetable.findMany({
            where: { institutionId, isActive: true, shiftStart: { lte: now }, shiftEnd: { gte: now } },
            include: { responder: true }
        });

        io.to(institutionId).emit('emergency-siren', {
            message: '🚨 EMERGENCY!',
            emergencyId: emergency.id,
            location: { lat: latitude, lng: longitude },
            description,
            aiAdvice: advice,
            activeResponderIds: activeResponders.map(s => s.responderId)
        });
        res.status(201).json({ emergency, aiInstructions: advice });
    } catch (e) { res.status(400).json({ error: "Trigger failed" }); }
});

// --- ADMIN & TIMETABLE ---
app.post('/admin/users', authenticate, authorize(['SUPER_ADMIN', 'INST_ADMIN']), async (req: RequestUser, res: Response) => {
    const { fullName, email, password, phone, role, institutionId } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({ data: { fullName, email, password: hashedPassword, phone, role, institutionId } });
        res.status(201).json({ user });
    } catch (e) { res.status(400).json({ error: "User exists" }); }
});

app.get('/admin/responders/:instId', authenticate, authorize(['SUPER_ADMIN', 'INST_ADMIN']), async (req: RequestUser, res: Response) => {
    const resps = await prisma.user.findMany({ where: { institutionId: req.params.instId as string, role: 'RESPONDER' }});
    res.json(resps);
});

app.post('/admin/timetable', authenticate, authorize(['SUPER_ADMIN', 'INST_ADMIN']), async (req: RequestUser, res: Response) => {
    const { responderId, institutionId, shiftStart, shiftEnd } = req.body;
    try {
        await prisma.timetable.create({ data: { responderId, institutionId, shiftStart: new Date(shiftStart), shiftEnd: new Date(shiftEnd), isActive: true }});
        res.json({ success: true });
    } catch (e) { res.status(400).json({ error: "Error" }); }
});

// --- SOCKETS ---
io.on('connection', (socket) => {
    console.log(`✅ Socket connected: ${socket.id}`);
    
    socket.on('join-institution', (id) => {
        socket.join(id);
        console.log(`📢 Joined institution: ${id}`);
    });
    
    socket.on('join-emergency', (id) => {
        socket.join(`emergency_${id}`);
        console.log(`🚨 Joined emergency: ${id}`);
    });
    
    socket.on('send-message', async (data) => {
        try {
            if (!data.emergencyId || !data.senderId || !data.message) {
                socket.emit('error', { error: 'Missing required fields: emergencyId, senderId, message' });
                return;
            }
            
            await prisma.chatMessage.create({ 
                data: { 
                    emergencyId: data.emergencyId, 
                    senderId: data.senderId, 
                    message: data.message 
                }
            });
            
            socket.to(`emergency_${data.emergencyId}`).emit('receive-message', {
                senderId: data.senderId,
                message: data.message,
                timestamp: new Date()
            });
            console.log(`💬 Message sent in emergency: ${data.emergencyId}`);
        } catch (e) {
            console.error('❌ Chat error:', e);
            socket.emit('error', { error: 'Failed to send message' });
        }
    });
    
    socket.on('disconnect', () => {
        console.log(`❌ Socket disconnected: ${socket.id}`);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🚀 RESQ Master Server running on port ${PORT}`));
