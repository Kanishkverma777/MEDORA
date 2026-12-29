const { DoctorService } = require('../services');
const { StatusCodes } = require('http-status-codes');
const { successResponse, errorResponse } = require('../utils/common');

async function getAllDoctors(req, res) {
    try {
        const doctors = await DoctorService.getAllDoctors(req.query);

        return res.status(StatusCodes.OK).json({ ...successResponse, data: doctors });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

async function getDoctor(req, res) {
    try {
        const doctor = await DoctorService.getDoctor(req.params.id);

        return res.status(StatusCodes.OK).json({ ...successResponse, data: doctor });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

async function getDoctorSlots(req, res) {
    try {
        const slots = await DoctorService.getDoctorSlots(req.params.id, req.query.date);

        return res
            .set('Cache-Control', 'no-store')
            .status(StatusCodes.OK)
            .json({ ...successResponse, data: slots });
    } catch (error) {
        return res
            .status(error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
            .json({ ...errorResponse, error });
    }
}

module.exports = {
    getAllDoctors,
    getDoctor,
    getDoctorSlots
};
