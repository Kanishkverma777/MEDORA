const { DoctorRepository, AvailabilityRepository, AppointmentRepository } = require('../repositories');
const AppError = require('../utils/errors/app.error');
const { StatusCodes } = require('http-status-codes');
const { generateAvailableSlots } = require('../utils/helpers/availability.helper');

const doctorRepository = new DoctorRepository();
const availabilityRepository = new AvailabilityRepository();
const appointmentRepository = new AppointmentRepository();

async function getAllDoctors(query) {
    try {
        const specialization = query.specialization?.trim();
        const doctors = await doctorRepository.getAllDoctors(specialization);
        return doctors;
    } catch (error) {
        throw new AppError('Cannot fetch doctors', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function getDoctor(id) {
    try {
        const doctor = await doctorRepository.getDoctor(id);
        if (!doctor) {
            throw new AppError('The doctor you requested is not available', StatusCodes.NOT_FOUND);
        }
        return doctor;
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('Cannot fetch the doctor', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function getDoctorSlots(id, date) {
    try {
        const doctor = await getDoctor(id);
        const dayOfWeek = new Date(date).getUTCDay();
        const shifts = await availabilityRepository.getWorkingHours(doctor.id, dayOfWeek);
        if (!shifts.length) return [];

        const occupied = await appointmentRepository.getOccupiedSlots(doctor.id, date);
        return generateAvailableSlots(date, shifts, occupied);
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('Cannot fetch available slots', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

module.exports = {
    getAllDoctors,
    getDoctor,
    getDoctorSlots
};
