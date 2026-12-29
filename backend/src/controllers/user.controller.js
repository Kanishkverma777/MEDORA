const { UserService } = require('../services');
const { StatusCodes } = require('http-status-codes');
const { successResponse, errorResponse } = require('../utils/common');

// POST /users/signup
async function createUser(req, res) {
    try {
        const user = await UserService.createUser({
            name: req.body.name,
            email: req.body.email,
            password: req.body.password
        });

        return res.status(StatusCodes.CREATED).json({ ...successResponse, data: user });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

// POST /users/signin
async function signIn(req, res) {
    try {
        const token = await UserService.signIn({
            email: req.body.email,
            password: req.body.password
        });

        return res
            .set('Cache-Control', 'no-store')
            .status(StatusCodes.OK)
            .json({ ...successResponse, data: token });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

// GET /users/user
function getUser(req, res) {
    return res
        .set('Cache-Control', 'no-store')
        .status(StatusCodes.OK)
        .json({ ...successResponse, data: req.user });
}

module.exports = {
    createUser,
    signIn,
    getUser
};
