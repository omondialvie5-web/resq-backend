import { Request, Response } from 'express';
import * as institutionService from '../services/institutionService';

export const create = async (req: Request, res: Response) => {
    try {
        const institution = await institutionService.createInstitution(req.body);
        res.status(201).json({ message: "Institution created successfully", institution });
    } catch (error: any) {
        res.status(400).json({ error: error.message });
    }
};

export const list = async (req: Request, res: Response) => {
    try {
        const institutions = await institutionService.getAllInstitutions();
        res.json(institutions);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
};
