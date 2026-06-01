import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import OpenAI from 'openai';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

dotenv.config();
const prisma = new PrismaClient();
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || 'EMPTY' });
const JWT_SECRET = process.env.JWT_SECRET || 'RESQ_SUPER_SECRET_KEY_12345';

app.use(cors());
app.use(express.json());

// --- AUTH MIDDLEWARE ---
const authenticate = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (e) { res.status(401).json({ error: 'Invalid token' }); }
};

const authorize = (allowedRoles: string[]) => (req: any, res: any, next: any) => {
    const userRole = req.user?.role;
    if (!userRole || !allowedRoles.includes(userRole)) {
        return res.status(403).json({ error: 'Forbidden' });
    }
    next();
};

// --- LOGIN ROUTE (With Loud Logging) ---
app.post('/auth/login', async (req, res) => {
    const { email, password } = req.body;
    console.log(`🔑 Login Attempt: ${email}`);

    try {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            console.log("❌ Login Failed: User not found in database");
            return res.status(401).json({ error: "Invalid login credentials" });
        }

        console.log("✅ User found. Checking password...");
        const isMatch = await bcrypt.compare(password, user.password);
        
        if (!isMatch) {
            console.log("❌ Login Failed: Password does not match hash");
            return res.status(401).json({ error: "Invalid login credentials" });
        }

        console.log("🎉 Login Successful!");
        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
        res.json({ token, user });
    } catch (e) {
        console.error("Critical Login Error:", e);
        res.status(500).json({ error: "Internal server error" });
    }
});

// --- SOS ROUTE ---
app.post('/sos/trigger', authenticate, async (req: any, res: any) => {
    const { description, latitude, longitude, institutionId } = req.body;
    const userId = req.user.id;
    try {
        // AI Advice
        let advice = "Stay calm, help is on the way.";
        try {
            const aiRes = await openai.chat.completions.create({
                model: "gpt-3.5-turbo",
                messages: [{ role: "system", content: "Emergency AI: 2 short steps." }, { role: "user", content: description }]
            });
            advice = aiRes.choices[0].message.content;
        } catch (e) { console.log("AI Quota empty, using fallback."); }

        const emergency = await prisma.emergency.create({
            data: { description, latitude, longitude, userId, institutionId, status: 'PENDING' }
        });

        const user = await prisma.user.findUnique({ where: { id: userId } });

        console.log(`📢 SIREN: Sending to Institution ${institutionId}`);

        // 1. Find only responders who are currently ON-SHIFT
        const now = new Date();
        const activeShifts = await prisma.timetable.findMany({
            where: {
                institutionId: institutionId,
                isActive: true,
                shiftStart: { lte: now }, // Shift started before now
                shiftEnd: { gte: now },   // Shift ends after now
            },
            include: { responder: true }
        });

        // 2. Send the siren to the institution room (Responders will receive it)
        // Also include the specific on-duty responder IDs so clients can decide who reacts
        io.to(institutionId).emit('emergency-siren', {
            message: '🚨 EMERGENCY!',
            emergencyId: emergency.id,
            location: { lat: latitude, lng: longitude },
            description,
            aiAdvice: advice,
            activeResponderIds: activeShifts.map(s => s.responderId)
        });
        res.status(201).json({ emergency, aiInstructions: advice });
    } catch (e) { res.status(400).json({ error: "Trigger failed" }); }
});

// --- SOCKET LOGIC ---
io.on('connection', (socket) => {
    // 1. Join Institution Room (For Sirens)
    socket.on('join-institution', (instId) => {
        socket.join(instId);
        console.log(`📡 Responder joined institution: ${instId}`);
    });

    // 2. Join Specific Emergency Room (For Chat)
    socket.on('join-emergency', (emergencyId) => {
        socket.join(`emergency_${emergencyId}`);
        console.log(`💬 User/Responder joined emergency chat: ${emergencyId}`);
    });

    // 3. Handle Chat Messages
    socket.on('send-message', async (data) => {
        const { emergencyId, senderId, message, institutionId } = data;
        
        try {
            await prisma.chatMessage.create({
                data: { emergencyId, senderId, message }
            });

            // FIX: Use 'socket.to().emit' instead of 'io.to().emit'
            // 'socket.to' sends to everyone EXCEPT the sender.
            socket.to(`emergency_${emergencyId}`).emit('receive-message', {
                emergencyId,
                senderId,
                message,
                createdAt: new Date()
            });
        } catch (e) { console.log("Chat Error:", e); }
    });
});

// --- CLAIM EMERGENCY ROUTE ---
app.post('/emergency/claim', authenticate, async (req, res) => {
    try {
        const { emergencyId } = req.body;
        const responderId = req.user.id;

        const emergency = await prisma.emergency.update({
            where: { id: emergencyId },
            data: { responderId: responderId, status: 'RESPONDING' }
        });

        // Notify everyone that this specific emergency is now claimed
        io.emit('emergency-claimed', { emergencyId, responderId });
        res.json({ message: "Claimed successfully!", emergency });
    } catch (e) {
        res.status(400).json({ error: "Could not claim emergency" });
    }
});

// --- ADMIN: ADD RESPONDER ---
app.post('/admin/users', authenticate, authorize(['SUPER_ADMIN', 'INSTITUTION_ADMIN']), async (req, res) => {
    try {
        const { fullName, email, password, phone, role, institutionId } = req.body;
        
        // Check if user already exists
        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: "A user with this email already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: { 
                fullName, 
                email, 
                password: hashedPassword, 
                phone, 
                role: role || 'RESPONDER', 
                institutionId 
            }
        });
        res.status(201).json({ message: "Responder added successfully!", user });
    } catch (e) {
        console.error("Admin User Error:", e);
        res.status(500).json({ error: "Internal server error creating user" });
    }
});

// --- ADMIN: GET ALL RESPONDERS FOR INSTITUTION ---
app.get('/admin/responders/:instId', authenticate, authorize(['SUPER_ADMIN', 'INSTITUTION_ADMIN']), async (req, res) => {
    const { instId } = req.params;
    try {
        const responders = await prisma.user.findMany({
            where: { institutionId: instId, role: 'RESPONDER' }
        });
        res.json(responders);
    } catch (e) {
        res.status(500).json({ error: "Could not fetch responders" });
    }
});

// --- ADMIN: SET RESPONDER SHIFT ---
app.post('/admin/timetable', authenticate, authorize(['SUPER_ADMIN', 'INSTITUTION_ADMIN']), async (req, res) => {
    const { responderId, institutionId, shiftStart, shiftEnd } = req.body;
    try {
        const shift = await prisma.timetable.create({
            data: {
                responderId,
                institutionId,
                shiftStart: new Date(shiftStart),
                shiftEnd: new Date(shiftEnd),
                isActive: true,
            }
        });
        res.status(201).json({ message: "Shift scheduled successfully!", shift });
    } catch (e) {
        res.status(400).json({ error: "Failed to set shift" });
    }
});

// --- ADMIN: GET TIMETABLE ---
app.get('/admin/timetable/:instId', authenticate, authorize(['SUPER_ADMIN', 'INSTITUTION_ADMIN']), async (req, res) => {
    const { instId } = req.params;
    try {
        const shifts = await prisma.timetable.findMany({
            where: { institutionId: instId },
            include: { responder: true }
        });
        res.json(shifts);
    } catch (e) {
        res.status(500).json({ error: "Could not fetch timetable" });
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log(`🚀 RESQ Master Server running on port ${PORT}`));
