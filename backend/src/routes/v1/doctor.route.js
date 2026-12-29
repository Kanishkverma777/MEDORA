const express = require('express');
const router = express.Router();
const { DoctorController } = require('../../controllers');
const { AuthMiddleware, DoctorMiddleware } = require('../../middleware');

/**
 * api : /api/v1/doctors?specialization=Cardiology
 * method : GET
 * access : PATIENT
 * description : get all active doctors, optionally filtered by specialization
 */
router.get(
    '/',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizePatient,
    DoctorMiddleware.validateGetAllRequest,
    DoctorController.getAllDoctors
);

/**
 * api : /api/v1/doctors/:id
 * method : GET
 * access : PATIENT
 * description : get a doctor by doctor ID
 */
router.get(
    '/:id',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizePatient,
    DoctorMiddleware.validateGetRequest,
    DoctorController.getDoctor
);

/**
 * api : /api/v1/doctors/:id/slots?date=2027-01-04
 * method : GET
 * access : PATIENT
 * description : get a doctor's available 30-minute slots for one clinic date
 */
router.get(
    '/:id/slots',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizePatient,
    DoctorMiddleware.validateGetRequest,
    DoctorMiddleware.validateSlotsRequest,
    DoctorController.getDoctorSlots
);

module.exports = router;
