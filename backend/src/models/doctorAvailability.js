'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    class DoctorAvailability extends Model {
        static associate(models) {
            this.belongsTo(models.Doctor, { foreignKey: 'doctorId' });
        }
    }

    DoctorAvailability.init(
        {
            doctorId: { type: DataTypes.INTEGER, allowNull: false },
            dayOfWeek: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 0, max: 6 } },
            startTime: { type: DataTypes.TIME, allowNull: false },
            endTime: { type: DataTypes.TIME, allowNull: false }
        },
        {
            sequelize,
            modelName: 'DoctorAvailability'
        }
    );

    return DoctorAvailability;
};
