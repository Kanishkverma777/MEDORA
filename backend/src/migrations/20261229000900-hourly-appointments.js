'use strict';

// MySQL assigned the original CHECK name when the Appointments table was created.
async function changeDuration(queryInterface, Sequelize, fromSeconds, toSeconds) {
    const checks = await queryInterface.sequelize.query(
        `SELECT t.CONSTRAINT_NAME AS name, c.CHECK_CLAUSE AS expression
         FROM information_schema.TABLE_CONSTRAINTS t
         JOIN information_schema.CHECK_CONSTRAINTS c
           ON t.CONSTRAINT_SCHEMA = c.CONSTRAINT_SCHEMA AND t.CONSTRAINT_NAME = c.CONSTRAINT_NAME
         WHERE t.TABLE_SCHEMA = DATABASE() AND t.TABLE_NAME = 'Appointments'
           AND t.CONSTRAINT_TYPE = 'CHECK'`,
        { type: Sequelize.QueryTypes.SELECT }
    );
    const duration = checks.find(
        ({ expression }) => /time_to_sec/i.test(expression) && expression.includes(String(fromSeconds))
    );
    if (!duration) throw new Error('Expected appointment duration constraint was not found');

    // Replace both checks in one statement. Incompatible rows cause the change to fail safely.
    const constraint = queryInterface.quoteIdentifier(duration.name);
    await queryInterface.sequelize.query(`
        ALTER TABLE Appointments
          DROP CHECK ${constraint},
          ADD CONSTRAINT appointment_duration_${toSeconds} CHECK (
              startTime >= '00:00:00' AND endTime <= '24:00:00'
              AND TIME_TO_SEC(endTime) - TIME_TO_SEC(startTime) = ${toSeconds}
          )
    `);
}

module.exports = {
    async up(queryInterface, Sequelize) {
        await changeDuration(queryInterface, Sequelize, 1800, 3600);
    },

    async down(queryInterface, Sequelize) {
        await changeDuration(queryInterface, Sequelize, 3600, 1800);
    }
};
