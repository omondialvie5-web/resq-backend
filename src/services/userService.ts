import prisma from '../prisma';
import * as authService from './authService';

export const createUserInInstitution = async (data: any) => {
    const hashedPassword = await authService.hashPassword(data.password);
    
    return await prisma.user.create({
        data: {
            fullName: data.fullName,
            email: data.email,
            password: hashedPassword,
            phone: data.phone,
            role: data.role, // e.g., 'INSTITUTION_ADMIN' or 'RESPONDER'
            institutionId: data.institutionId, // Linking the user to the org
        },
    });
};

export const getRespondersByInstitution = async (institutionId: string) => {
    return await prisma.user.findMany({
        where: {
            institutionId: institutionId,
            role: 'RESPONDER'
        }
    });
};
