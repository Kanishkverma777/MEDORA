const { UserRepository } = require('../repositories');
const AppError = require('../utils/errors/app.error');
const { StatusCodes } = require('http-status-codes');
const { Auth, enums } = require('../utils/common');

const userRepo = new UserRepository();

async function createUser(data) {
    try {
        const user = await userRepo.create({
            name: data.name,
            email: data.email,
            password: data.password,
            role: enums.USER_ROLES.PATIENT
        });

        const { id, name, email, role } = user;
        return { id, name, email, role };
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        if (error.name === 'SequelizeUniqueConstraintError') {
            throw new AppError('Email already registered', StatusCodes.CONFLICT);
        }
        if (error.name === 'SequelizeValidationError') {
            const explanation = error.errors.map((err) => err.message);
            throw new AppError(explanation, StatusCodes.BAD_REQUEST);
        }
        throw new AppError('Cannot create a new user', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function signIn(data) {
    try {
        const user = await userRepo.getUserByEmail(data.email);

        if (!user || !(await Auth.checkPassword(data.password, user.password))) {
            throw new AppError('Invalid email or password', StatusCodes.UNAUTHORIZED);
        }

        const token = Auth.createToken({ id: user.id, email: user.email });
        return token;
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        throw new AppError('Cannot sign in the user', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function isAuthenticated(token) {
    try {
        if (!token) {
            throw new AppError('Missing JWT token', StatusCodes.UNAUTHORIZED);
        }

        const response = Auth.verifyToken(token);
        // Previously issued tokens stored the user ID in sub.
        const id = response.id ?? Number(response.sub);
        if (!Number.isSafeInteger(id) || id < 1) {
            throw new AppError('Invalid JWT token', StatusCodes.UNAUTHORIZED);
        }

        const user = await userRepo.get(id);
        return { id: user.id, name: user.name, email: user.email, role: user.role };
    } catch (error) {
        if (error.statusCode === StatusCodes.NOT_FOUND) {
            throw new AppError('Account no longer exists', StatusCodes.UNAUTHORIZED);
        }
        if (error instanceof AppError) {
            throw error;
        }
        if (error.name === 'TokenExpiredError') {
            throw new AppError('JWT token has expired', StatusCodes.UNAUTHORIZED);
        }
        if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
            throw new AppError('Invalid JWT token', StatusCodes.UNAUTHORIZED);
        }
        throw new AppError('Cannot verify the user', StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

module.exports = {
    createUser,
    signIn,
    isAuthenticated
};
