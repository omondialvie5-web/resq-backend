import { Request, Response } from 'express';
import * as emergencyService from '../services/emergencyService';

export const trigger = async (req: Request, res: Response) => {
    try {
        const { emergency, aiInstructions } = await emergencyService.triggerSOS(req.body);
        res.status(201).json({ 
            message: "SOS Triggered! Responders are being notified.", 
            emergency,
            aiInstructions // This is what the user sees on their screen immediately
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message });
    }
};
