const { StatusCodes } = require('http-status-codes');
const { successResponse } = require('../utils/common');

function health(req, res) {
    return res.status(StatusCodes.OK).json({
        ...successResponse,
        message: 'Vaidya API is running'
    });
}

function info(req, res) {
    return res.status(StatusCodes.OK).json({
        ...successResponse,
        message: 'Welcome to the Vaidya API'
    });
}

module.exports = { health, info };
