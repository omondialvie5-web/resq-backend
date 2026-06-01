import prisma from '../prisma';

export const createShift = async (data: any) => {
    return await prisma.timetable.create({
        data: {
            responderId: data.responderId,
            institutionId: data.institutionId,
            shiftStart: new Date(data.shiftStart),
            shiftEnd: new Date(data.shiftEnd),
            isActive: true,
        }
    });
};

export const getInstitutionTimetable = async (institutionId: string) => {
    return await prisma.timetable.findMany({
        where: { 
            institutionId: institutionId 
        },
        include: { 
            responder: true 
        }
    });
};
