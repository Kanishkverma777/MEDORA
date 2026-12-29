const express = require('express');
const { infoController } = require('../../controllers');
const UserRoute = require('./user.route');
const DoctorRoute = require('./doctor.route');
const AvailabilityRoute = require('./availability.route');
const AppointmentRoute = require('./appointment.route');
const { AuthMiddleware } = require('../../middleware');

const router = express.Router();

router.get('/health', infoController.health);
router.get('/info', AuthMiddleware.checkAuth, infoController.info);
router.use('/users', UserRoute);
router.use('/doctors', DoctorRoute);
router.use('/availability', AvailabilityRoute);
router.use('/appointments', AppointmentRoute);

module.exports = router;
