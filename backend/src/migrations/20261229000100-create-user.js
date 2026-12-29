'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        const { INTEGER, STRING, DATE, ENUM } = Sequelize;
        const id = () => ({ type: INTEGER, primaryKey: true, autoIncrement: true });
        const required = (type) => ({ type, allowNull: false });
        const timestamps = () => ({ createdAt: required(DATE), updatedAt: required(DATE) });

        await queryInterface.createTable('Users', {
            id: id(),
            name: required(STRING),
            email: { ...required(STRING), unique: true },
            passwordHash: required(STRING),
            role: { ...required(ENUM('PATIENT', 'DOCTOR')), defaultValue: 'PATIENT' },
            ...timestamps()
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('Users');
    }
};
