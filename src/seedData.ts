import prisma from './prisma';
import * as authService from './services/authService';

export const buildWorld = async () => {
    console.log("🌍 Building the RESQ world with sample data...");

    try {
        // 1. Create a Hospital Institution
        const hospital = await prisma.institution.create({
            data: {
                name: "City General Hospital",
                address: "123 Medical Lane, Health City",
                contactEmail: "contact@cityhospital.com",
            }
        });

        // 2. Create a Police Institution
        const police = await prisma.institution.create({
            data: {
                name: "Metro Police Department",
                address: "456 Justice Ave, Law City",
                contactEmail: "info@metropolice.gov",
            }
        });

        // 3. Create a Responder for the Hospital
        const resp1 = await prisma.user.create({
            data: {
                fullName: "Dr. Sarah Smith",
                email: "sarah@cityhospital.com",
                password: await authService.hashPassword("password123"),
                phone: "+12345678901",
                role: "RESPONDER",
                institutionId: hospital.id
            }
        });

        // 4. Create a Responder for the Police
        const resp2 = await prisma.user.create({
            data: {
                fullName: "Officer Mike Johnson",
                email: "mike@metropolice.gov",
                password: await authService.hashPassword("password123"),
                phone: "+12345678902",
                role: "RESPONDER",
                institutionId: police.id
            }
        });

        // 5. Create an ACTIVE SHIFT for both (So they receive the Siren now)
        const now = new Date();
        const shiftEnd = new Date();
        shiftEnd.setHours(now.getHours() + 12); // Shift ends 12 hours from now

        await prisma.timetable.create({
            data: {
                responderId: resp1.id,
                institutionId: hospital.id,
                shiftStart: now,
                shiftEnd: shiftEnd,
                isActive: true
            }
        });

        await prisma.timetable.create({
            data: {
                responderId: resp2.id,
                institutionId: police.id,
                shiftStart: now,
                shiftEnd: shiftEnd,
                isActive: true
            }
        });

        console.log("✅ World built successfully! 2 Institutions and 2 Active Responders added.");
    } catch (error: any) {
        console.log("ℹ️ Sample data already exists or encountered an error. Skipping...");
    }
};
