const fs = require('node:fs');
const path = require('node:path');
require('./env');

const file = path.join(__dirname, 'config.json');
const local = fs.existsSync(file) ? require(file) : {};

function databaseConfig(environment) {
    const settings = local[environment] || {};
    const name = process.env.DB_NAME || settings.database || 'rudrakavach';
    return {
        dialect: 'mysql',
        host: process.env.DB_HOST || settings.host || 'localhost',
        port: Number(process.env.DB_PORT || settings.port || 3306),
        username: process.env.DB_USER || settings.username,
        password: process.env.DB_PASSWORD ?? settings.password,
        database: environment === 'test' && !name.endsWith('_test') ? name + '_test' : name,
        dialectOptions: process.env.DB_SOCKET ? { socketPath: process.env.DB_SOCKET } : {},
        logging: false
    };
}

module.exports = {
    development: databaseConfig('development'),
    test: databaseConfig('test'),
    production: databaseConfig('production')
};
