import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { RequestUser } from '../types';

const JWT_SECRET = process.env.JWT_SECRET || 'RESQ_SUPER_SECRET_KEY_12345';

export const authenticate = (req: RequestUser, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { id: string; role: string };
        req.user = decoded; 
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid or expired token.' });
    }
};

export const authorize = (roles: string[]) => {
    return (req: RequestUser, res: Response, next: NextFunction) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'You do not have permission to perform this action.' });
        }
        next();
    };
};
