const { StatusCodes } = require('http-status-codes');
const { errorResponse } = require('../utils/common');
const AppError = require('../utils/errors/app.error');
const { isValidDate } = require('../utils/helpers/dateTime.helper');
const { clockTime } = require('../utils/helpers/availability.helper');

function sendValidationError(
    res,
    explanation,
    message = 'Something went wrong while creating the appointment'
) {
    return res.status(StatusCodes.BAD_REQUEST).json({
        ...errorResponse,
        message,
        error: new AppError([explanation], StatusCodes.BAD_REQUEST)
    });
}

function validateCreateRequest(req, res, next) {
    const { doctorId, appointmentDate, startTime } = req.body || {};
    if (
        !['number', 'string'].includes(typeof doctorId) ||
        !/^[1-9]\d*$/.test(doctorId) ||
        Number(doctorId) > 2147483647
    ) {
        return sendValidationError(res, 'doctorId must be a positive integer');
    }
    if (!isValidDate(appointmentDate)) {
        return sendValidationError(res, 'Provide a valid appointmentDate in YYYY-MM-DD format');
    }
    if (typeof startTime !== 'string' || !clockTime.test(startTime)) {
        return sendValidationError(res, 'Provide startTime in HH:mm or HH:mm:00 format');
    }
    if (Object.keys(req.body).some((key) => !['doctorId', 'appointmentDate', 'startTime'].includes(key))) {
        return sendValidationError(res, 'Only doctorId, appointmentDate and startTime are allowed');
    }
    next();
}

function validateGetRequest(req, res, next) {
    const { type, date } = req.query;
    if (Object.keys(req.query).some((key) => !['type', 'date'].includes(key))) {
        return sendValidationError(
            res,
            'Only type and date filters are allowed',
            'Invalid appointment filter'
        );
    }
    if (type !== undefined && !['upcoming', 'past'].includes(type)) {
        return sendValidationError(res, 'Use upcoming or past for type', 'Invalid appointment filter');
    }
    if (date !== undefined && !isValidDate(date)) {
        return sendValidationError(
            res,
            'Provide a valid date in YYYY-MM-DD format',
            'Invalid appointment date'
        );
    }
    next();
}

function validateUpdateRequest(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647) {
        return sendValidationError(
            res,
            'Appointment ID must be a positive integer',
            'Invalid appointment ID'
        );
    }
    if (Object.keys(req.query).length || Object.keys(req.body || {}).length || Array.isArray(req.body)) {
        return sendValidationError(
            res,
            'Send only the appointment ID in the URL',
            'Invalid appointment update'
        );
    }
    next();
}

module.exports = {
    validateCreateRequest,
    validateGetRequest,
    validateUpdateRequest
};
