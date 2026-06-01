import { Request, Response } from 'express';
import * as userService from '../services/userService';

export const addUserToInstitution = async (req: Request, res: Response) => {
    try {
        const user = await userService.createUserInInstitution(req.body);
        res.status(201).json({ message: "User added to institution successfully", user });
    } catch (error: any) {
        res.status(400).json({ error: error.message });
    }
};

export const getResponders = async (req: Request, res: Response) => {
    try {
        // We force the type to string by using 'as string' 
        // This tells TypeScript: "Trust me, this is a single string ID"
        const institutionId = req.params.institutionId as string;
        
        const responders = await userService.getRespondersByInstitution(institutionId);
        res.json(responders);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
};
