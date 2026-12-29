'use strict';

const { DataTypes, Op, QueryTypes } = require('sequelize');

const doctorEmails = [
    'doctor@example.test',
    'doctor2@example.test',
    'doctor3@example.test',
    'doctor4@example.test',
    'doctor5@example.test',
    'doctor6@example.test',
    'doctor7@example.test',
    'doctor8@example.test',
    'doctor9@example.test',
    'doctor10@example.test'
];

// Track only rows created by these seeders. Never infer ownership from email alone.
const ledger = 'DemoSeedRecords';
const columns = {
    Specializations: 'id, name',
    Users: 'id, name, email, role',
    Doctors: 'id, userId, specializationId, experience, isActive',
    DoctorAvailabilities: 'id, doctorId, dayOfWeek, startTime, endTime'
};

function checkEnvironment() {
    if (
        process.env.NODE_ENV === 'production' ||
        process.argv.includes('production') ||
        process.argv.includes('--env=production')
    ) {
        throw new Error('Demo data is for development and test only');
    }
}

async function seedRows(queryInterface, table, insertRows) {
    checkEnvironment();
    if (!Object.hasOwn(columns, table)) throw new Error('Unknown demo table');
    if (!(await queryInterface.tableExists(ledger))) {
        await queryInterface.createTable(ledger, {
            sourceTable: { type: DataTypes.STRING, primaryKey: true },
            records: { type: DataTypes.TEXT, allowNull: false }
        });
    }

    const db = queryInterface.sequelize;
    await db.transaction(async (transaction) => {
        const options = { type: QueryTypes.SELECT, transaction };
        const history = await db.query('SELECT sourceTable FROM DemoSeedRecords FOR UPDATE', options);
        const tracked = history.some((entry) => entry.sourceTable === table);

        const rows = await insertRows({ transaction, options, history, tracked });
        if (!rows?.length) return;
        if (tracked) await queryInterface.bulkDelete(ledger, { sourceTable: table }, { transaction });
        await queryInterface.bulkInsert(
            ledger,
            [
                {
                    sourceTable: table,
                    records: JSON.stringify(rows)
                }
            ],
            { transaction }
        );
    });
}

function seedEmptyTable(queryInterface, table, insertRows) {
    const db = queryInterface.sequelize;
    return seedRows(queryInterface, table, async ({ transaction, options, history, tracked }) => {
        // Never attach a demo profile to a pre-existing account.
        if (table === 'Doctors' && !history.some((entry) => entry.sourceTable === 'Users')) return;

        const existing = await db.query('SELECT id FROM ' + table + ' LIMIT 1 FOR UPDATE', options);
        if (existing.length) {
            if (!tracked) console.log('Skipping populated table ' + table);
            return;
        }

        await insertRows(transaction);
        return db.query('SELECT ' + columns[table] + ' FROM ' + table, options);
    });
}

async function undoSeed(queryInterface, table, deleteRows) {
    checkEnvironment();
    if (!(await queryInterface.tableExists(ledger))) return;

    await queryInterface.sequelize.transaction(async (transaction) => {
        const [entry] = await queryInterface.sequelize.query(
            'SELECT records FROM DemoSeedRecords WHERE sourceTable = :table FOR UPDATE',
            { replacements: { table }, type: QueryTypes.SELECT, transaction }
        );
        if (!entry) return;

        const rows = JSON.parse(entry.records);
        if (rows.length) await deleteRows({ [Op.or]: rows }, transaction);
        await queryInterface.bulkDelete(ledger, { sourceTable: table }, { transaction });
    });
}

module.exports = { doctorEmails, seedRows, seedEmptyTable, undoSeed };
