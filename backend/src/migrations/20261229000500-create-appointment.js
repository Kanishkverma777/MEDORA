'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        const { INTEGER, DATE, DATEONLY, TIME, ENUM } = Sequelize;
        const id = () => ({ type: INTEGER, primaryKey: true, autoIncrement: true });
        const required = (type) => ({ type, allowNull: false });
        const foreignKey = (model) => ({
            ...required(INTEGER),
            references: { model, key: 'id' },
            onDelete: 'RESTRICT'
        });
        const timestamps = () => ({ createdAt: required(DATE), updatedAt: required(DATE) });

        await queryInterface.createTable('Appointments', {
            id: id(),
            patientId: foreignKey('Users'),
            doctorId: foreignKey('Doctors'),
            appointmentDate: required(DATEONLY),
            startTime: required(TIME),
            endTime: required(TIME),
            cancelledAt: DATE,
            completedAt: DATE,
            status: { ...required(ENUM('BOOKED', 'CANCELLED', 'COMPLETED')), defaultValue: 'BOOKED' },
            ...timestamps()
        });
        // MySQL allows multiple NULLs in a unique index, preserving cancellation history.
        await queryInterface.sequelize.query(`
      ALTER TABLE Appointments
        ADD activeSlot TINYINT GENERATED ALWAYS AS
          (CASE WHEN status = 'CANCELLED' THEN NULL ELSE 1 END) STORED,
        ADD UNIQUE INDEX unique_doctor_slot (doctorId, appointmentDate, startTime, activeSlot),
        ADD INDEX patient_schedule (patientId, appointmentDate, startTime),
        ADD CHECK (startTime >= '00:00:00' AND endTime <= '24:00:00'
                   AND TIME_TO_SEC(endTime) - TIME_TO_SEC(startTime) = 1800)
    `);
        // Stamp both model and bulk status changes, including direct SQL updates.
        for (const event of ['INSERT', 'UPDATE']) {
            await queryInterface.sequelize.query(`
        CREATE TRIGGER appointment_dates_${event} BEFORE ${event} ON Appointments
        FOR EACH ROW SET
          NEW.cancelledAt = IF(NEW.status = 'CANCELLED', COALESCE(NEW.cancelledAt, UTC_TIMESTAMP()), NULL),
          NEW.completedAt = IF(NEW.status = 'COMPLETED', COALESCE(NEW.completedAt, UTC_TIMESTAMP()), NULL)
      `);
        }
    },

    async down(queryInterface) {
        await queryInterface.dropTable('Appointments');
    }
};
