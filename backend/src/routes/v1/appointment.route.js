const express = require('express');
const { AppointmentController } = require('../../controllers');
const { AuthMiddleware, AppointmentMiddleware } = require('../../middleware');

const router = express.Router();

/**
 * api : /api/v1/appointments
 * method : POST
 * access : PATIENT
 * description : book an available 30-minute appointment
 */
router.post(
    '/',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizePatient,
    AppointmentMiddleware.validateCreateRequest,
    AppointmentController.createAppointment
);

/**
 * api : /api/v1/appointments?type=upcoming&date=2027-01-11
 * method : GET
 * access : PATIENT, DOCTOR
 * description : list the signed-in user's appointments
 */
router.get(
    '/',
    AuthMiddleware.checkAuth,
    AppointmentMiddleware.validateGetRequest,
    AppointmentController.getAppointments
);

/**
 * api : /api/v1/appointments/:id/cancel
 * method : PATCH
 * access : PATIENT
 * description : cancel a future appointment and release its slot
 */
router.patch(
    '/:id/cancel',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizePatient,
    AppointmentMiddleware.validateUpdateRequest,
    AppointmentController.cancelAppointment
);

/**
 * api : /api/v1/appointments/:id/complete
 * method : PATCH
 * access : DOCTOR
 * description : mark an appointment as completed once it starts
 */
router.patch(
    '/:id/complete',
    AuthMiddleware.checkAuth,
    AuthMiddleware.authorizeDoctor,
    AppointmentMiddleware.validateUpdateRequest,
    AppointmentController.completeAppointment
);

module.exports = router;
