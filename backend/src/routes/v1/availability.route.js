const express = require('express');
const router = express.Router();
const { AvailabilityController } = require('../../controllers');
const { AuthMiddleware, AvailabilityMiddleware } = require('../../middleware');

/**
 * api : /api/v1/availability/user
 * method : GET
 * access : DOCTOR
 * description : get the signed-in doctor's weekly working hours
 */
router.get(
    '/user',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizeDoctor,
    AvailabilityController.getAvailability
);

/**
 * api : /api/v1/availability/user
 * method : PUT
 * access : DOCTOR
 * description : replace the signed-in doctor's weekly working hours
 */
router.put(
    '/user',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizeDoctor,
    AvailabilityMiddleware.validateUpdateRequest,
    AvailabilityController.updateAvailability
);

module.exports = router;
