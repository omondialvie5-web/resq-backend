import prisma from './prisma';
import * as authService from './services/authService';

export const seedAdmin = async () => {
    try {
        // Check if a Super Admin already exists
        const admin = await prisma.user.findFirst({
            where: { role: 'SUPER_ADMIN' }
        });

        if (!admin) {
            console.log('Creating initial Super Admin account...');
            const hashedPassword = await authService.hashPassword('Admin12345');
            
            await prisma.user.create({
                data: {
                    fullName: 'Super Admin',
                    email: 'admin@resq.com',
                    password: hashedPassword,
                    phone: '0000000000',
                    role: 'SUPER_ADMIN',
                }
            });
            console.log('✅ Super Admin created successfully!');
            console.log('Email: admin@resq.com');
            console.log('Password: Admin12345');
        } else {
            console.log('ℹ️ Super Admin already exists. Skipping seed.');
        }
    } catch (error) {
        console.error('❌ Error seeding admin:', error);
    }
};
