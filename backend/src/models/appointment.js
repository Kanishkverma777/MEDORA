'use strict';

const { Model } = require('sequelize');
const { APPOINTMENT_STATUS } = require('../utils/common/enum');

module.exports = (sequelize, DataTypes) => {
    class Appointment extends Model {
        static associate(models) {
            this.belongsTo(models.Doctor, { foreignKey: 'doctorId' });
            this.belongsTo(models.User, { as: 'patient', foreignKey: 'patientId' });
        }
    }

    Appointment.init(
        {
            doctorId: { type: DataTypes.INTEGER, allowNull: false },
            patientId: { type: DataTypes.INTEGER, allowNull: false },
            appointmentDate: { type: DataTypes.DATEONLY, allowNull: false },
            startTime: { type: DataTypes.TIME, allowNull: false },
            endTime: { type: DataTypes.TIME, allowNull: false },
            cancelledAt: DataTypes.DATE,
            completedAt: DataTypes.DATE,
            status: {
                type: DataTypes.ENUM(...Object.values(APPOINTMENT_STATUS)),
                allowNull: false,
                defaultValue: APPOINTMENT_STATUS.BOOKED
            }
        },
        {
            sequelize,
            modelName: 'Appointment'
        }
    );

    return Appointment;
};
