'use strict';

const { doctorEmails, seedEmptyTable, undoSeed } = require('../utils/helpers/demoSeed.helper');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await seedEmptyTable(queryInterface, 'Doctors', async (transaction) => {
            const users = await queryInterface.sequelize.query(
                "SELECT id, email FROM Users WHERE role = 'DOCTOR' AND email IN (:emails)",
                { replacements: { emails: doctorEmails }, type: Sequelize.QueryTypes.SELECT, transaction }
            );
            const specializations = await queryInterface.sequelize.query(
                'SELECT id, name FROM Specializations',
                { type: Sequelize.QueryTypes.SELECT, transaction }
            );

            const userIds = Object.fromEntries(users.map((user) => [user.email, user.id]));
            const specializationIds = Object.fromEntries(specializations.map((item) => [item.name, item.id]));
            if (users.length !== doctorEmails.length) {
                throw new Error('Seed all 10 doctor accounts before adding profiles');
            }
            const specialties = [
                'Cardiology',
                'Dermatology',
                'Neurology',
                'Pediatrics',
                'Orthopedics',
                'Ophthalmology',
                'Psychiatry',
                'Gastroenterology',
                'Endocrinology',
                'General Medicine'
            ];
            if (specialties.some((name) => !specializationIds[name])) {
                throw new Error('Seed all 10 specializations before adding profiles');
            }

            await queryInterface.bulkInsert(
                'Doctors',
                [
                    {
                        userId: userIds['doctor@example.test'],
                        specializationId: specializationIds['Cardiology'],
                        experience: 8,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor2@example.test'],
                        specializationId: specializationIds['Dermatology'],
                        experience: 12,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor3@example.test'],
                        specializationId: specializationIds['Neurology'],
                        experience: 9,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor4@example.test'],
                        specializationId: specializationIds['Pediatrics'],
                        experience: 6,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor5@example.test'],
                        specializationId: specializationIds['Orthopedics'],
                        experience: 14,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor6@example.test'],
                        specializationId: specializationIds['Ophthalmology'],
                        experience: 7,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor7@example.test'],
                        specializationId: specializationIds['Psychiatry'],
                        experience: 11,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor8@example.test'],
                        specializationId: specializationIds['Gastroenterology'],
                        experience: 5,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor9@example.test'],
                        specializationId: specializationIds['Endocrinology'],
                        experience: 10,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        userId: userIds['doctor10@example.test'],
                        specializationId: specializationIds['General Medicine'],
                        experience: 15,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    }
                ],
                { transaction }
            );
        });
    },

    async down(queryInterface, Sequelize) {
        await undoSeed(queryInterface, 'Doctors', async (where, transaction) => {
            await queryInterface.bulkDelete('Doctors', where, { transaction });
        });
    }
};
