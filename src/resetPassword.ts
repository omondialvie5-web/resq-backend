import prisma from './prisma';
import bcrypt from 'bcryptjs';

async function reset() {
    const email = "admin@resq.com";
    const newPassword = "Admin12345"; // This is your new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    try {
        await prisma.user.update({
            where: { email: email },
            data: { password: hashedPassword }
        });
        console.log(`✅ SUCCESS! Password for ${email} is now: ${newPassword}`);
    } catch (e) {
        console.log("❌ User not found. Creating them now...");
        await prisma.user.create({
            data: {
                fullName: "Super Admin",
                email: email,
                password: hashedPassword,
                phone: "0000000000",
                role: "SUPER_ADMIN",
            }
        });
        console.log(`✅ SUCCESS! User created with password: ${newPassword}`);
    }
}

reset();
