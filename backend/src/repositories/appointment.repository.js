const { Op } = require('sequelize');
const CrudRepository = require('./crud.repository');
const { Appointment, Doctor, User, Specialization } = require('../models');
const { APPOINTMENT_STATUS } = require('../utils/common/enum');

function upcomingBookings(date, time) {
    return {
        status: APPOINTMENT_STATUS.BOOKED,
        [Op.or]: [
            { appointmentDate: { [Op.gt]: date } },
            { appointmentDate: date, endTime: { [Op.gt]: time } }
        ]
    };
}

class AppointmentRepository extends CrudRepository {
    constructor() {
        super(Appointment);
    }

    async createAppointment(data, transaction) {
        const response = await Appointment.create(data, { transaction });
        return response;
    }

    getAppointments(owner, query, now) {
        const where = { ...owner };
        if (query.date) where.appointmentDate = query.date;
        const upcoming = upcomingBookings(now.date, now.time);
        if (query.type === 'upcoming') Object.assign(where, upcoming);
        if (query.type === 'past') where[Op.not] = upcoming;

        const direction = query.type === 'past' ? 'DESC' : 'ASC';
        const doctor = {
            model: Doctor,
            attributes: ['id'],
            include: [
                { model: User, attributes: ['name'] },
                { model: Specialization, attributes: ['name'] }
            ]
        };
        const patient = { model: User, as: 'patient', attributes: ['name'] };
        return Appointment.findAll({
            where,
            include: [owner.patientId ? doctor : patient],
            order: [
                ['appointmentDate', direction],
                ['startTime', direction],
                ['id', direction]
            ]
        });
    }

    getAppointmentForUpdate(id, owner, transaction) {
        return Appointment.findOne({
            where: { id, ...owner },
            transaction,
            lock: transaction.LOCK.UPDATE
        });
    }

    async updateAppointmentStatus(appointment, status, transaction) {
        await appointment.update({ status }, { transaction });
        // MySQL triggers set cancelledAt and completedAt during the update.
        return appointment.reload({ transaction });
    }

    async getUpcomingBookings(doctorId, date, time, transaction) {
        const response = await Appointment.findAll({
            attributes: ['appointmentDate', 'startTime', 'endTime'],
            where: { doctorId, ...upcomingBookings(date, time) },
            transaction,
            lock: transaction?.LOCK.UPDATE
        });

        return response;
    }

    getOccupiedSlots(doctorId, appointmentDate, transaction) {
        return Appointment.findAll({
            attributes: ['startTime', 'endTime'],
            where: {
                doctorId,
                appointmentDate,
                status: { [Op.ne]: APPOINTMENT_STATUS.CANCELLED }
            },
            order: [['startTime', 'ASC']],
            transaction
        });
    }
}

module.exports = AppointmentRepository;
