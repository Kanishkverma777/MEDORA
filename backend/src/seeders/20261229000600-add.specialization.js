'use strict';

const { seedEmptyTable, undoSeed } = require('../utils/helpers/demoSeed.helper');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await seedEmptyTable(queryInterface, 'Specializations', async (transaction) => {
            await queryInterface.bulkInsert(
                'Specializations',
                [
                    {
                        name: 'Cardiology',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dermatology',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Neurology',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Pediatrics',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Orthopedics',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Ophthalmology',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Psychiatry',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Gastroenterology',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Endocrinology',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'General Medicine',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    }
                ],
                { transaction }
            );
        });
    },

    async down(queryInterface, Sequelize) {
        await undoSeed(queryInterface, 'Specializations', async (where, transaction) => {
            await queryInterface.bulkDelete('Specializations', where, { transaction });
        });
    }
};
