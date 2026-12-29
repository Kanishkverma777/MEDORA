const { StatusCodes } = require('http-status-codes');
const { errorResponse, enums } = require('../utils/common');
const AppError = require('../utils/errors/app.error');
const UserService = require('../services/user.service');

function sendValidationError(res, explanation) {
    return res.status(StatusCodes.BAD_REQUEST).json({
        ...errorResponse,
        message: 'Invalid account details',
        error: new AppError([explanation], StatusCodes.BAD_REQUEST)
    });
}

function validateSignupRequest(req, res, next) {
    if (typeof req.body?.name !== 'string' || !req.body.name.trim()) {
        return sendValidationError(res, 'Name is required');
    }
    if (Object.keys(req.body).some((key) => !['name', 'email', 'password'].includes(key))) {
        return sendValidationError(res, 'Only name, email and password are allowed');
    }

    req.body.name = req.body.name.trim();
    return validateCredentials(req, res, next);
}

function validateSigninRequest(req, res, next) {
    if (Object.keys(req.body || {}).some((key) => !['email', 'password'].includes(key))) {
        return sendValidationError(res, 'Only email and password are allowed');
    }

    return validateCredentials(req, res, next);
}

function validateCredentials(req, res, next) {
    if (
        typeof req.body?.email !== 'string' ||
        req.body.email.trim().length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email.trim())
    ) {
        return sendValidationError(res, 'A valid email is required');
    }

    if (
        typeof req.body.password !== 'string' ||
        req.body.password.length < 8 ||
        Buffer.byteLength(req.body.password) > 72
    ) {
        return sendValidationError(res, 'Use at least 8 characters and at most 72 bytes');
    }

    req.body.email = req.body.email.trim().toLowerCase();
    next();
}

async function checkAuth(req, res, next) {
    try {
        const token =
            req.headers['x-access-token'] || req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
        req.user = await UserService.isAuthenticated(token);
        next();
    } catch (error) {
        return res.status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR).json({
            ...errorResponse,
            message: error.message || errorResponse.message,
            error
        });
    }
}

function authorizeRole(role) {
    return function (req, res, next) {
        if (req.user?.role !== role) {
            return res.status(StatusCodes.FORBIDDEN).json({
                ...errorResponse,
                message: 'You are not authorized to access this API'
            });
        }
        next();
    };
}

module.exports = {
    validateSignupRequest,
    validateSigninRequest,
    authorizeDoctor: authorizeRole(enums.USER_ROLES.DOCTOR),
    authorizePatient: authorizeRole(enums.USER_ROLES.PATIENT),
    checkAuth
};
