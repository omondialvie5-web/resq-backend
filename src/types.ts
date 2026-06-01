import { Request as ExpressRequest } from 'express';

export interface RequestUser extends ExpressRequest {
    user?: {
        id: string;
        role: string;
    };
}
