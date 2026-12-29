const { StatusCodes } = require('http-status-codes');
const { successResponse } = require('../utils/common');

function info(req, res) {
    return res.status(StatusCodes.OK).json({
        ...successResponse,
        message: 'Welcome to the Rudrakavach API'
    });
}

module.exports = { info };
