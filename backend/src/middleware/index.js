module.exports = {
    AuthMiddleware: require('./auth.request.middleware'),
    DoctorMiddleware: require('./doctor.middleware'),
    AvailabilityMiddleware: require('./availability.middleware'),
    AppointmentMiddleware: require('./appointment.middleware')
};
