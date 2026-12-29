'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        const { INTEGER, STRING, DATE } = Sequelize;
        const id = () => ({ type: INTEGER, primaryKey: true, autoIncrement: true });
        const required = (type) => ({ type, allowNull: false });
        const timestamps = () => ({ createdAt: required(DATE), updatedAt: required(DATE) });

        await queryInterface.createTable('Specializations', {
            id: id(),
            name: { ...required(STRING), unique: true },
            ...timestamps()
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('Specializations');
    }
};
