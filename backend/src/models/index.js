const fs = require('node:fs');
const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config/config')[process.env.NODE_ENV || 'development'];

const sequelize = new Sequelize(config);
const models = {};

for (const file of fs.readdirSync(__dirname)) {
    if (file === 'index.js' || !file.endsWith('.js')) continue;
    const model = require('./' + file)(sequelize, DataTypes);
    models[model.name] = model;
}

for (const model of Object.values(models)) {
    model.associate?.(models);
}

module.exports = { ...models, sequelize, Sequelize };
