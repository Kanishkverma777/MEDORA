const { AvailabilityService } = require('../services');
const { StatusCodes } = require('http-status-codes');
const { successResponse, errorResponse } = require('../utils/common');

async function getAvailability(req, res) {
    try {
        const availability = await AvailabilityService.getAvailability(req.user.id);

        return res.status(StatusCodes.OK).json({ ...successResponse, data: availability });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

async function updateAvailability(req, res) {
    try {
        const availability = await AvailabilityService.updateAvailability(req.user.id, req.body.availability);

        return res.status(StatusCodes.OK).json({ ...successResponse, data: availability });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

module.exports = {
    getAvailability,
    updateAvailability
};
