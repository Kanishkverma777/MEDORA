const { DoctorRepository, AvailabilityRepository } = require('../repositories');
const { StatusCodes } = require('http-status-codes');
const AppError = require('../utils/errors/app.error');
const { validateWorkingHours } = require('../utils/helpers/availability.helper');

const doctorRepository = new DoctorRepository();
const availabilityRepository = new AvailabilityRepository();

async function getAvailability(userId) {
    try {
        const doctor = await doctorRepository.getByUserId(userId);
        if (!doctor) {
            throw new AppError('Doctor profile not found', StatusCodes.NOT_FOUND);
        }

        const availability = await availabilityRepository.getAvailability(doctor.id);
        return availability;
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('Cannot fetch working hours', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function updateAvailability(userId, availability) {
    try {
        validateWorkingHours(availability);
        return await availabilityRepository.replaceAvailability(userId, availability);
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('Cannot update working hours', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

module.exports = {
    getAvailability,
    updateAvailability
};
