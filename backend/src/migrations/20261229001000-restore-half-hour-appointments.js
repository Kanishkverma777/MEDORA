'use strict';

module.exports = {
    async up(queryInterface) {
        const db = queryInterface.sequelize;
        // Keep the original time range when an existing hour-long visit changes status.
        for (const event of ['INSERT', 'UPDATE']) {
            const changed =
                event === 'INSERT'
                    ? 'TRUE'
                    : '(NEW.startTime <> OLD.startTime OR NEW.endTime <> OLD.endTime)';
            await db.query(`DROP TRIGGER IF EXISTS appointment_duration_${event}`);
            await db.query(`
                CREATE TRIGGER appointment_duration_${event} BEFORE ${event} ON Appointments
                FOR EACH ROW BEGIN
                    IF ${changed} AND TIME_TO_SEC(NEW.endTime) - TIME_TO_SEC(NEW.startTime) <> 1800 THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Appointments must last 30 minutes';
                    END IF;
                END
            `);
        }
        await db.query(`
            ALTER TABLE Appointments
                DROP CHECK appointment_duration_3600,
                ADD CONSTRAINT appointment_duration CHECK (
                    startTime >= '00:00:00' AND endTime <= '24:00:00'
                    AND TIME_TO_SEC(endTime) - TIME_TO_SEC(startTime) IN (1800, 3600)
                )
        `);
    },

    async down(queryInterface) {
        const db = queryInterface.sequelize;
        // MySQL refuses this change if it would invalidate any half-hour records.
        await db.query(`
            ALTER TABLE Appointments
                DROP CHECK appointment_duration,
                ADD CONSTRAINT appointment_duration_3600 CHECK (
                    startTime >= '00:00:00' AND endTime <= '24:00:00'
                    AND TIME_TO_SEC(endTime) - TIME_TO_SEC(startTime) = 3600
                )
        `);
        await db.query('DROP TRIGGER IF EXISTS appointment_duration_INSERT');
        await db.query('DROP TRIGGER IF EXISTS appointment_duration_UPDATE');
    }
};
