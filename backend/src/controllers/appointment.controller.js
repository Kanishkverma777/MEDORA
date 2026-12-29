const { AppointmentService } = require('../services');
const { StatusCodes } = require('http-status-codes');
const { successResponse, errorResponse } = require('../utils/common');

/**
 * POST : /api/v1/appointments
 * req-body : { doctorId: 10, appointmentDate: '2027-01-04', startTime: '09:00:00' }
 */
async function createAppointment(req, res) {
    try {
        const { doctorId, appointmentDate, startTime } = req.body;
        const appointment = await AppointmentService.createAppointment({
            doctorId: Number(doctorId),
            patientId: req.user.id,
            appointmentDate,
            startTime: startTime.length === 5 ? startTime + ':00' : startTime
        });
        return res.status(StatusCodes.CREATED).json({ ...successResponse, data: appointment });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

async function getAppointments(req, res) {
    try {
        const appointments = await AppointmentService.getAppointments(req.user, req.query);
        return res
            .set('Cache-Control', 'no-store')
            .status(StatusCodes.OK)
            .json({ ...successResponse, data: appointments });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

async function cancelAppointment(req, res) {
    try {
        const appointment = await AppointmentService.cancelAppointment(Number(req.params.id), req.user);
        return res.status(StatusCodes.OK).json({ ...successResponse, data: appointment });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

async function completeAppointment(req, res) {
    try {
        const appointment = await AppointmentService.completeAppointment(Number(req.params.id), req.user);
        return res.status(StatusCodes.OK).json({ ...successResponse, data: appointment });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

module.exports = {
    createAppointment,
    getAppointments,
    cancelAppointment,
    completeAppointment
};
