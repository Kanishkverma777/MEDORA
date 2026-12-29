'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        const { INTEGER, DATE, BOOLEAN } = Sequelize;
        const id = () => ({ type: INTEGER, primaryKey: true, autoIncrement: true });
        const required = (type) => ({ type, allowNull: false });
        const foreignKey = (model) => ({
            ...required(INTEGER),
            references: { model, key: 'id' },
            onDelete: 'RESTRICT'
        });
        const timestamps = () => ({ createdAt: required(DATE), updatedAt: required(DATE) });

        await queryInterface.createTable('Doctors', {
            id: id(),
            userId: { ...foreignKey('Users'), unique: true },
            specializationId: foreignKey('Specializations'),
            isActive: { ...required(BOOLEAN), defaultValue: true },
            experience: INTEGER.UNSIGNED,
            ...timestamps()
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('Doctors');
    }
};
