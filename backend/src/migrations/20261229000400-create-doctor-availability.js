'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        const { INTEGER, DATE, TIME } = Sequelize;
        const id = () => ({ type: INTEGER, primaryKey: true, autoIncrement: true });
        const required = (type) => ({ type, allowNull: false });
        const foreignKey = (model) => ({
            ...required(INTEGER),
            references: { model, key: 'id' },
            onDelete: 'RESTRICT'
        });
        const timestamps = () => ({ createdAt: required(DATE), updatedAt: required(DATE) });

        await queryInterface.createTable('DoctorAvailabilities', {
            id: id(),
            doctorId: foreignKey('Doctors'),
            dayOfWeek: required(INTEGER),
            startTime: required(TIME),
            endTime: required(TIME),
            ...timestamps()
        });
        await queryInterface.sequelize.query(`
      ALTER TABLE DoctorAvailabilities
        ADD UNIQUE (doctorId, dayOfWeek, startTime),
        ADD CHECK (dayOfWeek BETWEEN 0 AND 6),
        ADD CHECK (startTime >= '00:00:00' AND endTime <= '24:00:00' AND startTime < endTime)
    `);
    },

    async down(queryInterface) {
        await queryInterface.dropTable('DoctorAvailabilities');
    }
};
