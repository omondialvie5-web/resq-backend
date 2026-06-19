import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('🚀 Starting secure seed...');
    
    // 1. Clear existing data
    await prisma.user.deleteMany();
    await prisma.institution.deleteMany();
    console.log('🗑️ Database cleared.');

    // 2. Create the institution first
    const institution = await prisma.institution.create({
        data: {
            id: '77603558-8ff6-4464-9727-b6ce7db7c87e',
            name: 'RESQ Emergency Services',
            address: '123 Emergency St, Safety City',
            contactEmail: 'contact@resq.com',
        },
    });
    console.log(`✅ Created Institution: ${institution.name}`);

    // 3. Hash the common password
    const password = "password123";
    const hashedPassword = await bcrypt.hash(password, 10);

    // 4. Create the 4 critical accounts
    await prisma.user.create({
        data: {
            email: 'super@resq.com',
            password: hashedPassword,
            fullName: 'Super Admin',
            role: 'SUPER_ADMIN',
            phone: '1234567890',
        },
    });
    console.log(`✅ Created: super@resq.com (SUPER_ADMIN)`);

    await prisma.user.create({
        data: {
            email: 'admin@resq.com',
            password: hashedPassword,
            fullName: 'Institution Admin',
            role: 'INST_ADMIN',
            institutionId: '77603558-8ff6-4464-9727-b6ce7db7c87e',
            phone: '1234567891',
        },
    });
    console.log(`✅ Created: admin@resq.com (INST_ADMIN)`);

    await prisma.user.create({
        data: {
            email: 'responder@resq.com',
            password: hashedPassword,
            fullName: 'Emergency Responder',
            role: 'RESPONDER',
            phone: '1234567892',
        },
    });
    console.log(`✅ Created: responder@resq.com (RESPONDER)`);

    await prisma.user.create({
        data: {
            email: 'user@resq.com',
            password: hashedPassword,
            fullName: 'Normal User',
            role: 'USER',
            institutionId: '77603558-8ff6-4464-9727-b6ce7db7c87e',
            phone: '1234567893',
        },
    });
    console.log(`✅ Created: user@resq.com (USER)`);

    console.log('\n🎉 SUCCESS: All accounts created with hashed passwords!');
    console.log('Login with: password123');
}

main()
    .catch((e) => {
        console.error('❌ Seed Error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
