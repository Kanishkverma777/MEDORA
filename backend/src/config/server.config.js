require('./env');

if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 bytes');
}

const saltRounds = Number(process.env.SALT_ROUNDS || 12);
if (!Number.isInteger(saltRounds) || saltRounds < 10 || saltRounds > 15) {
    throw new Error('SALT_ROUNDS must be an integer between 10 and 15');
}

module.exports = {
    PORT: Number(process.env.PORT || 3000),
    SALT_ROUNDS: saltRounds,
    JWT_SECRET: process.env.JWT_SECRET,
    EXPIRES_IN: process.env.EXPIRES_IN || '1h'
};
