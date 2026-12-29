'use strict';

const { seedEmptyTable, undoSeed } = require('../utils/helpers/demoSeed.helper');

const bcrypt = require('bcrypt');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await seedEmptyTable(queryInterface, 'Users', async (transaction) => {
            for (const password of [process.env.DEMO_PATIENT_PASSWORD, process.env.DEMO_DOCTOR_PASSWORD]) {
                if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
                    throw new Error(
                        'Set both demo passwords in .env (8 characters minimum, 72 bytes maximum)'
                    );
                }
            }

            await queryInterface.bulkInsert(
                'Users',
                [
                    {
                        name: 'Asha Demo',
                        email: 'patient@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Aarav Jain',
                        email: 'patient2@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Isha Roy',
                        email: 'patient3@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Vihaan Das',
                        email: 'patient4@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Riya Shah',
                        email: 'patient5@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Anaya Verma',
                        email: 'patient6@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Kunal Sethi',
                        email: 'patient7@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Tara Ghosh',
                        email: 'patient8@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Nikhil Gupta',
                        email: 'patient9@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Diya Batra',
                        email: 'patient10@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_PATIENT_PASSWORD, 12),
                        role: 'PATIENT',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Dev Demo',
                        email: 'doctor@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Neha Rao',
                        email: 'doctor2@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Arjun Mehta',
                        email: 'doctor3@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Sanya Kapoor',
                        email: 'doctor4@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Kabir Sen',
                        email: 'doctor5@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Leela Nair',
                        email: 'doctor6@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Rohan Joshi',
                        email: 'doctor7@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Mira Bose',
                        email: 'doctor8@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Aditi Iyer',
                        email: 'doctor9@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    },
                    {
                        name: 'Dr. Zoya Khan',
                        email: 'doctor10@example.test',
                        passwordHash: await bcrypt.hash(process.env.DEMO_DOCTOR_PASSWORD, 12),
                        role: 'DOCTOR',
                        createdAt: new Date(),
                        updatedAt: new Date()
                    }
                ],
                { transaction }
            );
        });
    },

    async down(queryInterface, Sequelize) {
        await undoSeed(queryInterface, 'Users', async (where, transaction) => {
            await queryInterface.bulkDelete('Users', where, { transaction });
        });
    }
};
