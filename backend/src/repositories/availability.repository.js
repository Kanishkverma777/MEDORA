const CrudRepository = require('./crud.repository');
const DoctorRepository = require('./doctor.repository');
const AppointmentRepository = require('./appointment.repository');
const { DoctorAvailability, sequelize } = require('../models');
const { StatusCodes } = require('http-status-codes');
const AppError = require('../utils/errors/app.error');
const { getClinicDateTime } = require('../utils/helpers/dateTime.helper');
const { validateWorkingHours, validateBookingCoverage } = require('../utils/helpers/availability.helper');

const doctors = new DoctorRepository();
const appointments = new AppointmentRepository();

class AvailabilityRepository extends CrudRepository {
    constructor() {
        super(DoctorAvailability);
    }

    getAvailability(doctorId, transaction) {
        return DoctorAvailability.findAll({
            attributes: ['dayOfWeek', 'startTime', 'endTime'],
            where: { doctorId },
            order: [
                ['dayOfWeek', 'ASC'],
                ['startTime', 'ASC']
            ],
            transaction
        });
    }

    getWorkingHours(doctorId, dayOfWeek, transaction) {
        return DoctorAvailability.findAll({
            where: { doctorId, dayOfWeek },
            order: [['startTime', 'ASC']],
            transaction
        });
    }

    // Check the proposed week under the same lock used for appointment booking.
    async checkBookings(doctorId, shifts, transaction) {
        const { date, time } = getClinicDateTime();
        const bookings = await appointments.getUpcomingBookings(doctorId, date, time, transaction);
        validateBookingCoverage(shifts, bookings);
    }

    async replaceAvailability(userId, availability) {
        return sequelize.transaction(async (transaction) => {
            const doctor = await doctors.getByUserId(userId, transaction);
            if (!doctor) throw new AppError('Doctor profile not found', StatusCodes.NOT_FOUND);
            await this.checkBookings(doctor.id, availability, transaction);
            await DoctorAvailability.destroy({ where: { doctorId: doctor.id }, transaction });
            if (availability.length) {
                const rows = availability.map(({ dayOfWeek, startTime, endTime }) => ({
                    doctorId: doctor.id,
                    dayOfWeek,
                    startTime,
                    endTime
                }));
                await DoctorAvailability.bulkCreate(rows, { transaction });
            }
            return this.getAvailability(doctor.id, transaction);
        });
    }

    create(data, { transaction } = {}) {
        return this.saveInterval(null, data, transaction);
    }

    update(id, data, { transaction } = {}) {
        return this.saveInterval(id, data, transaction);
    }

    destroy(id, { transaction } = {}) {
        return this.saveInterval(id, null, transaction);
    }

    async saveInterval(id, data, transaction) {
        if (!transaction) {
            return sequelize.transaction((tx) => this.saveInterval(id, data, tx));
        }

        const doctorId = id === null ? data.doctorId : (await this.get(id, { transaction })).doctorId;
        await doctors.lockDoctor(doctorId, transaction);
        const shifts = await DoctorAvailability.findAll({
            where: { doctorId },
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        const current = shifts.find((shift) => shift.id === Number(id));
        if (id !== null && !current) throw new AppError('Shift not found', StatusCodes.NOT_FOUND);
        const proposed = shifts.filter((shift) => shift !== current);
        const { dayOfWeek, startTime, endTime } = { ...current?.dataValues, ...data };
        const hours = { doctorId, dayOfWeek, startTime, endTime };
        if (data) proposed.push(hours);

        validateWorkingHours(proposed);
        await this.checkBookings(doctorId, proposed, transaction);
        if (!data) return current.destroy({ transaction });
        return current ? current.update(hours, { transaction }) : super.create(hours, { transaction });
    }
}

module.exports = AvailabilityRepository;
