import prisma from './prisma';
import bcrypt from 'bcryptjs';

async function fix() {
    const email = "admin@resq.com";
    const password = "Admin12345";
    const hashed = await bcrypt.hash(password, 10);

    try {
        await prisma.user.upsert({
            where: { email },
            update: { password: hashed },
            create: {
                fullName: "Super Admin",
                email,
                password: hashed,
                phone: "0000000000",
                role: "SUPER_ADMIN",
            }
        });
        console.log("✅ User admin@resq.com set to password: Admin12345");
    } catch (e) { console.log("Error:", e); }
}
fix();
