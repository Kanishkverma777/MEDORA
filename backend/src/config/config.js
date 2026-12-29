const fs = require('node:fs');
const path = require('node:path');
require('./env');

const file = path.join(__dirname, 'config.json');
const local = fs.existsSync(file) ? require(file) : {};

function databaseConfig(environment) {
    const settings = local[environment] || {};
    const name = process.env.DB_NAME || settings.database || 'rudrakavach';
    const dialectOptions = {};
    if (process.env.DB_SOCKET) {
        dialectOptions.socketPath = process.env.DB_SOCKET;
    } else if (process.env.DB_SSL_CA) {
        // Trust the CA from this MySQL instance for both migrations and API connections.
        dialectOptions.ssl = {
            ca: process.env.DB_SSL_CA.replace(/\\n/g, '\n').trim(),
            rejectUnauthorized: true
        };
    }

    return {
        dialect: 'mysql',
        host: process.env.DB_HOST || settings.host || 'localhost',
        port: Number(process.env.DB_PORT || settings.port || 3306),
        username: process.env.DB_USER || settings.username,
        password: process.env.DB_PASSWORD ?? settings.password,
        database: environment === 'test' && !name.endsWith('_test') ? name + '_test' : name,
        dialectOptions,
        logging: false
    };
}

module.exports = {
    development: databaseConfig('development'),
    test: databaseConfig('test'),
    production: databaseConfig('production')
};
