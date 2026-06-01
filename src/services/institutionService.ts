import prisma from '../prisma';

export const createInstitution = async (data: any) => {
    return await prisma.institution.create({
        data: {
            name: data.name,
            address: data.address,
            contactEmail: data.contactEmail,
        }
    });
};

export const getAllInstitutions = async () => {
    return await prisma.institution.findMany();
};
