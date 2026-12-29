'use strict';

const { doctorEmails, seedRows, undoSeed } = require('../utils/helpers/demoSeed.helper');

const workingHours = [
    { dayOfWeek: 1, startTime: '09:00:00', endTime: '13:00:00' },
    { dayOfWeek: 1, startTime: '14:00:00', endTime: '18:00:00' },
    { dayOfWeek: 2, startTime: '10:00:00', endTime: '16:00:00' },
    { dayOfWeek: 3, startTime: '09:00:00', endTime: '17:00:00' },
    { dayOfWeek: 4, startTime: '10:00:00', endTime: '15:00:00' },
    { dayOfWeek: 5, startTime: '09:00:00', endTime: '13:00:00' }
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        const db = queryInterface.sequelize;
        await seedRows(queryInterface, 'DoctorAvailabilities', async ({ transaction, options, tracked }) => {
            // A doctor may intentionally clear the week after the initial seed.
            if (tracked) return;
            const doctors = await db.query(
                `SELECT d.id FROM Doctors d JOIN Users u ON u.id = d.userId
                 WHERE d.isActive = 1 AND u.role = 'DOCTOR' AND u.email IN (:emails)
                 ORDER BY d.id FOR UPDATE`,
                { ...options, replacements: { emails: doctorEmails } }
            );
            if (!doctors.length) return;
            const existing = await db.query(
                'SELECT doctorId FROM DoctorAvailabilities WHERE doctorId IN (:ids) FOR UPDATE',
                { ...options, replacements: { ids: doctors.map((doctor) => doctor.id) } }
            );
            const scheduled = new Set(existing.map((row) => row.doctorId));
            const ids = doctors.map((doctor) => doctor.id).filter((id) => !scheduled.has(id));
            if (!ids.length) return;

            const rows = ids.flatMap((doctorId) =>
                workingHours.map((shift) => ({
                    doctorId,
                    ...shift,
                    createdAt: new Date(),
                    updatedAt: new Date()
                }))
            );
            await queryInterface.bulkInsert('DoctorAvailabilities', rows, { transaction });
            return db.query(
                'SELECT id, doctorId, dayOfWeek, startTime, endTime FROM DoctorAvailabilities WHERE doctorId IN (:ids)',
                { ...options, replacements: { ids } }
            );
        });
    },

    async down(queryInterface, Sequelize) {
        await undoSeed(queryInterface, 'DoctorAvailabilities', async (where, transaction) => {
            const ids = [...new Set(where[Sequelize.Op.or].map((row) => row.doctorId))];
            const options = { replacements: { ids }, type: Sequelize.QueryTypes.SELECT, transaction };
            const db = queryInterface.sequelize;
            await db.query('SELECT id FROM Doctors WHERE id IN (:ids) FOR UPDATE', options);
            const bookings = await db.query(
                `SELECT id FROM Appointments WHERE doctorId IN (:ids) AND status = 'BOOKED'
                 AND TIMESTAMP(appointmentDate, endTime) > UTC_TIMESTAMP() + INTERVAL 330 MINUTE LIMIT 1`,
                options
            );
            if (bookings.length) throw new Error('Cannot remove demo hours while appointments are booked');
            await queryInterface.bulkDelete('DoctorAvailabilities', where, { transaction });
        });
    }
};
