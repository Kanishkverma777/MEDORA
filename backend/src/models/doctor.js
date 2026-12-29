'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    class Doctor extends Model {
        static associate(models) {
            this.belongsTo(models.Specialization, { foreignKey: 'specializationId' });
            this.belongsTo(models.User, { foreignKey: 'userId' });
            this.hasMany(models.DoctorAvailability, { foreignKey: 'doctorId' });
            this.hasMany(models.Appointment, { foreignKey: 'doctorId' });
        }
    }

    Doctor.init(
        {
            userId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
            specializationId: { type: DataTypes.INTEGER, allowNull: false },
            isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
            experience: DataTypes.INTEGER.UNSIGNED
        },
        {
            sequelize,
            modelName: 'Doctor'
        }
    );

    return Doctor;
};
