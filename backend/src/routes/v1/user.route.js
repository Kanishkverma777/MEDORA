const express = require('express');
const router = express.Router();
const { rateLimit } = require('express-rate-limit');
const { errorResponse } = require('../../utils/common');
const { clientKey } = require('../../utils/helpers/rateLimit.helper');
const { UserController } = require('../../controllers');
const { AuthMiddleware } = require('../../middleware');

const authLimiter = rateLimit({
    keyGenerator: clientKey,
    windowMs: 2 * 60 * 1000,
    max: 20,
    message: { ...errorResponse, message: 'Too many authentication attempts. Please try again later.' }
});

/**
 * api : /api/v1/users/signup
 * method : POST
 * access : PUBLIC
 * description : create a patient account
 */
router.post('/signup', authLimiter, AuthMiddleware.validateSignupRequest, UserController.createUser);

/**
 * api : /api/v1/users/signin
 * method : POST
 * access : PUBLIC
 * description : sign in a user
 */
router.post('/signin', authLimiter, AuthMiddleware.validateSigninRequest, UserController.signIn);

/**
 * api : /api/v1/users/user
 * method : GET
 * access : AUTHENTICATED
 * description : get the signed-in user
 */
router.get('/user', AuthMiddleware.checkAuth, UserController.getUser);

module.exports = router;
