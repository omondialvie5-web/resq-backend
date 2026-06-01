import { Request, Response } from 'express';
import * as timetableService from '../services/timetableService';

export const setShift = async (req: Request, res: Response) => {
    try {
        const shift = await timetableService.createShift(req.body);
        res.status(201).json({ message: "Shift scheduled successfully", shift });
    } catch (error: any) {
        res.status(400).json({ error: error.message });
    }
};

export const viewTimetable = async (req: Request, res: Response) => {
    try {
        const { institutionId } = req.params;
        const timetable = await timetableService.getInstitutionTimetable(institutionId);
        res.json(timetable);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
};
