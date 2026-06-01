import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'RESQ_SUPER_SECRET_KEY_12345';

export const hashPassword = async (password: string) => {
    return await bcrypt.hash(password, 10);
};

export const comparePassword = async (password: string, hash: string) => {
    return await bcrypt.compare(password, hash);
};

export const generateToken = (userId: string, role: string) => {
    return jwt.sign({ id: userId, role: role }, JWT_SECRET, { expiresIn: '7d' });
};

export const registerUser = async (userData: any) => {
    const hashedPassword = await hashPassword(userData.password);
    
    return await prisma.user.create({
        data: {
            ...userData,
            password: hashedPassword,
        },
    });
};

export const loginUser = async (email: string, pass: string) => {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new Error('User not found');

    const isMatch = await comparePassword(pass, user.password);
    if (!isMatch) throw new Error('Incorrect password');

    const token = generateToken(user.id, user.role);
    return { user, token };
};
