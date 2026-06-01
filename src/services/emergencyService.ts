import prisma from '../prisma';
import { getIO } from '../socket';
import * as aiService from './aiService';
import * as notificationService from './notificationService';

export const triggerSOS = async (data: any) => {
    const aiInstructions = await aiService.getEmergencyInstructions(data.description);

    const emergency = await prisma.emergency.create({
        data: {
            description: data.description,
            latitude: data.latitude,
            longitude: data.longitude,
            userId: data.userId,
            institutionId: data.institutionId,
            status: 'PENDING',
        },
    });

    const now = new Date();
    const activeResponders = await prisma.timetable.findMany({
        where: {
            institutionId: data.institutionId,
            isActive: true,
            shiftStart: { lte: now },
            shiftEnd: { gte: now },
        },
        include: { responder: true }
    });

    const io = getIO();
    io.to(data.institutionId).emit('emergency-siren', {
        message: '🚨 EMERGENCY TRIGGERED!',
        emergencyId: emergency.id,
        location: { lat: data.latitude, lng: data.longitude },
        description: data.description,
        aiAdvice: aiInstructions,
        activeResponderCount: activeResponders.length
    });

    activeResponders.forEach(async (shift: any) => {
        const phone = shift.responder?.phone; 
        if (phone) {
            const alertMsg = `🚨 RESQ SOS! Emergency: ${data.description}. Check app immediately!`;
            await notificationService.sendEmergencyAlert(phone, alertMsg);
            await notificationService.makeEmergencyCall(phone, alertMsg);
        }
    });

    return { emergency, aiInstructions };
};
