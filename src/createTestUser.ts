import prisma from './prisma';
import bcrypt from 'bcryptjs';

async function create() {
    const email = "user@resq.com";
    const password = "user123";
    const hashedPassword = await bcrypt.hash(password, 10);

    try {
        await prisma.user.upsert({
            where: { email },
            update: { password: hashedPassword },
            create: {
                fullName: "Test Victim",
                email: email,
                password: hashedPassword,
                phone: "1112223333",
                role: "GENERAL_USER",
                institutionId: "77603558-8ff6-4464-9727-b6ce7db7c87e", // Link to your hospital
            }
        });
        console.log("✅ Test User created! Login with: user@resq.com / user123");
    } catch (e) { console.log("Error:", e); }
}

create();
