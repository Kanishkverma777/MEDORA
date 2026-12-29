const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { serverConfig } = require('../../config');

function checkPassword(plainPassword, encryptedPassword) {
    return bcrypt.compare(plainPassword, encryptedPassword);
}

function createToken(input) {
    return jwt.sign(input, serverConfig.JWT_SECRET, {
        expiresIn: serverConfig.EXPIRES_IN,
        algorithm: 'HS256'
    });
}

function verifyToken(token) {
    return jwt.verify(token, serverConfig.JWT_SECRET, { algorithms: ['HS256'] });
}

module.exports = {
    checkPassword,
    createToken,
    verifyToken
};
