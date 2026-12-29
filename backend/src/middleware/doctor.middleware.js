const { StatusCodes } = require('http-status-codes');
const { errorResponse } = require('../utils/common');
const AppError = require('../utils/errors/app.error');
const { isValidDate } = require('../utils/helpers/dateTime.helper');

function validateGetAllRequest(req, res, next) {
    const { specialization } = req.query;

    if (
        specialization !== undefined &&
        (typeof specialization !== 'string' || !specialization.trim() || specialization.length > 255)
    ) {
        return res.status(StatusCodes.BAD_REQUEST).json({
            ...errorResponse,
            message: 'Invalid doctor filter',
            error: new AppError(['Provide one specialization name'], StatusCodes.BAD_REQUEST)
        });
    }

    next();
}

function validateGetRequest(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647) {
        return res.status(StatusCodes.BAD_REQUEST).json({
            ...errorResponse,
            message: 'Invalid doctor ID',
            error: new AppError(['Doctor ID must be a positive integer'], StatusCodes.BAD_REQUEST)
        });
    }

    next();
}

function validateSlotsRequest(req, res, next) {
    if (!isValidDate(req.query.date)) {
        return res.status(StatusCodes.BAD_REQUEST).json({
            ...errorResponse,
            message: 'Invalid appointment date',
            error: new AppError(['Provide one valid date in YYYY-MM-DD format'], StatusCodes.BAD_REQUEST)
        });
    }

    next();
}

module.exports = {
    validateGetAllRequest,
    validateGetRequest,
    validateSlotsRequest
};
