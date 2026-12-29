'use strict';

const { Model } = require('sequelize');
const bcrypt = require('bcrypt');
const { serverConfig } = require('../config');
const { enums } = require('../utils/common');

module.exports = (sequelize, DataTypes) => {
    class User extends Model {
        static associate(models) {
            this.hasOne(models.Doctor, { foreignKey: 'userId' });
            this.hasMany(models.Appointment, { foreignKey: 'patientId' });
        }
    }

    User.init(
        {
            name: {
                type: DataTypes.STRING,
                allowNull: false,
                validate: { notEmpty: true, len: [1, 255] }
            },
            email: {
                type: DataTypes.STRING,
                allowNull: false,
                unique: true,
                validate: { isEmail: true, len: [1, 255] }
            },
            password: {
                type: DataTypes.STRING,
                field: 'passwordHash',
                allowNull: false,
                validate: {
                    len: [8, 72],
                    checkBytes(value) {
                        if (Buffer.byteLength(value) > 72) {
                            throw new Error('Password must be at most 72 bytes');
                        }
                    }
                }
            },
            role: {
                type: DataTypes.ENUM(...Object.values(enums.USER_ROLES)),
                allowNull: false,
                defaultValue: enums.USER_ROLES.PATIENT
            }
        },
        {
            sequelize,
            modelName: 'User',
            defaultScope: { attributes: { exclude: ['password'] } }
        }
    );

    async function encrypt(user) {
        if (user.changed('password')) {
            user.password = await bcrypt.hash(user.password, serverConfig.SALT_ROUNDS);
        }
    }

    User.beforeCreate(encrypt);
    User.beforeUpdate(encrypt);

    return User;
};
