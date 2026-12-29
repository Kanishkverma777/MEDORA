const { StatusCodes } = require('http-status-codes');
const { errorResponse } = require('../utils/common');
const AppError = require('../utils/errors/app.error');

function validateUpdateRequest(req, res, next) {
    if (!Array.isArray(req.body?.availability) || Object.keys(req.body).length !== 1) {
        return res.status(StatusCodes.BAD_REQUEST).json({
            ...errorResponse,
            message: 'Invalid weekly schedule',
            error: new AppError(['Send only an availability array'], StatusCodes.BAD_REQUEST)
        });
    }

    for (const shift of req.body.availability) {
        if (
            !shift ||
            Object.keys(shift).length !== 3 ||
            !['dayOfWeek', 'startTime', 'endTime'].every((key) => Object.hasOwn(shift, key))
        ) {
            return res.status(StatusCodes.BAD_REQUEST).json({
                ...errorResponse,
                message: 'Invalid shift',
                error: new AppError(['Send dayOfWeek, startTime and endTime'], StatusCodes.BAD_REQUEST)
            });
        }
    }

    next();
}

module.exports = {
    validateUpdateRequest
};
