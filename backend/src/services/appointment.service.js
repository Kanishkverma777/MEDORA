const { StatusCodes } = require('http-status-codes');
const { DoctorRepository, AvailabilityRepository, AppointmentRepository } = require('../repositories');
const db = require('../models');
const AppError = require('../utils/errors/app.error');
const { USER_ROLES, APPOINTMENT_STATUS } = require('../utils/common/enum');
const { getClinicDateTime } = require('../utils/helpers/dateTime.helper');
const { generateAvailableSlots, isSlotOccupied } = require('../utils/helpers/availability.helper');

const doctorRepository = new DoctorRepository();
const availabilityRepository = new AvailabilityRepository();
const appointmentRepository = new AppointmentRepository();

const MAX_DEADLOCK_RETRIES = 2;

async function runAppointmentTransaction(action, work, options = {}) {
    for (let attempt = 0; ; attempt++) {
        let transaction;
        try {
            transaction = await db.sequelize.transaction(options);
            const result = await work(transaction);
            await transaction.commit();
            console.log(`Appointment ${action} (${transaction.id}): COMMIT;`);
            return result;
        } catch (error) {
            // Sequelize's MySQL driver already rolls back a deadlock victim.
            if (transaction && !transaction.finished) await transaction.rollback();
            const rolledBack = transaction?.finished === 'rollback';
            if (rolledBack) console.log(`Appointment ${action} (${transaction.id}): ROLLBACK;`);

            const code = error.parent?.code;
            if (code === 'ER_LOCK_DEADLOCK' && rolledBack && attempt < MAX_DEADLOCK_RETRIES) {
                continue;
            }
            if (error instanceof AppError) throw error;
            if (error.name === 'SequelizeUniqueConstraintError') {
                throw new AppError('This slot is already booked', StatusCodes.CONFLICT);
            }
            if (code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') {
                throw new AppError(
                    'The appointment is being updated. Please try again',
                    StatusCodes.CONFLICT
                );
            }
            const message = action === 'booking' ? 'Cannot create appointment' : 'Cannot update appointment';
            throw new AppError(message, StatusCodes.INTERNAL_SERVER_ERROR);
        }
    }
}

async function createAppointment(data) {
    const options = { isolationLevel: db.Sequelize.Transaction.ISOLATION_LEVELS.SERIALIZABLE };
    return runAppointmentTransaction(
        'booking',
        async (transaction) => {
            // Schedule updates lock this doctor first too.
            const doctor = await doctorRepository.lockDoctor(data.doctorId, transaction);
            if (!doctor.isActive) {
                throw new AppError('The doctor you requested is not available', StatusCodes.NOT_FOUND);
            }

            const dayOfWeek = new Date(data.appointmentDate).getUTCDay();
            const shifts = await availabilityRepository.getWorkingHours(doctor.id, dayOfWeek, transaction);
            const occupied = await appointmentRepository.getOccupiedSlots(
                doctor.id,
                data.appointmentDate,
                transaction
            );
            const slots = generateAvailableSlots(data.appointmentDate, shifts, []);
            const slot = slots.find((item) => item.startTime === data.startTime);
            if (!slot) {
                throw new AppError(
                    'Select a future slot within the doctor’s working hours',
                    StatusCodes.BAD_REQUEST
                );
            }
            if (isSlotOccupied(occupied, slot.startTime, slot.endTime)) {
                throw new AppError('This slot is already booked', StatusCodes.CONFLICT);
            }

            const appointmentPayload = {
                doctorId: doctor.id,
                patientId: data.patientId,
                appointmentDate: data.appointmentDate,
                startTime: slot.startTime,
                endTime: slot.endTime
            };
            return appointmentRepository.createAppointment(appointmentPayload, transaction);
        },
        options
    );
}

async function getAppointmentOwner(user, transaction) {
    if (user.role === USER_ROLES.PATIENT) return { patientId: user.id };
    if (user.role !== USER_ROLES.DOCTOR) {
        throw new AppError('Cannot access appointments', StatusCodes.FORBIDDEN);
    }
    const doctor = await doctorRepository.getByUserId(user.id, transaction);
    if (!doctor) throw new AppError('Doctor profile not found', StatusCodes.NOT_FOUND);
    return { doctorId: doctor.id };
}

async function getAppointments(user, query = {}) {
    try {
        const owner = await getAppointmentOwner(user);
        return await appointmentRepository.getAppointments(owner, query, getClinicDateTime());
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('Cannot fetch appointments', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function updateAppointmentStatus(id, user, status) {
    const cancelling = status === APPOINTMENT_STATUS.CANCELLED;
    const action = cancelling ? 'cancellation' : 'completion';
    const requiredRole = cancelling ? USER_ROLES.PATIENT : USER_ROLES.DOCTOR;
    if (user.role !== requiredRole) {
        throw new AppError('You cannot change this appointment', StatusCodes.FORBIDDEN);
    }
    return runAppointmentTransaction(action, async (transaction) => {
        const owner = await getAppointmentOwner(user, transaction);
        const appointment = await appointmentRepository.getAppointmentForUpdate(id, owner, transaction);
        if (!appointment) {
            throw new AppError('Appointment not found', StatusCodes.NOT_FOUND);
        }
        if (appointment.status !== APPOINTMENT_STATUS.BOOKED) {
            throw new AppError('Only booked appointments can be changed', StatusCodes.CONFLICT);
        }

        const { date, time } = getClinicDateTime();
        const started =
            appointment.appointmentDate < date ||
            (appointment.appointmentDate === date && appointment.startTime <= time);
        if (cancelling && started) {
            throw new AppError('Cannot cancel an appointment after it starts', StatusCodes.CONFLICT);
        }
        if (!cancelling && !started) {
            throw new AppError('Cannot complete an appointment before it starts', StatusCodes.CONFLICT);
        }

        return appointmentRepository.updateAppointmentStatus(appointment, status, transaction);
    });
}

function cancelAppointment(id, user) {
    return updateAppointmentStatus(id, user, APPOINTMENT_STATUS.CANCELLED);
}

function completeAppointment(id, user) {
    return updateAppointmentStatus(id, user, APPOINTMENT_STATUS.COMPLETED);
}

module.exports = {
    createAppointment,
    getAppointments,
    cancelAppointment,
    completeAppointment
};
