'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    class Specialization extends Model {
        static associate(models) {
            this.hasMany(models.Doctor, { foreignKey: 'specializationId' });
        }
    }

    Specialization.init(
        {
            name: { type: DataTypes.STRING, allowNull: false, unique: true }
        },
        {
            sequelize,
            modelName: 'Specialization'
        }
    );

    return Specialization;
};
