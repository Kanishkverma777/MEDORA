const { StatusCodes } = require('http-status-codes');
const AppError = require('../errors/app.error');
const { timeInMinutes, formatTime, getClinicDateTime } = require('./dateTime.helper');

const SLOT_MINUTES = 30;
const clockTime = /^([01]\d|2[0-3]):[0-5]\d(:00)?$/;

function validateWorkingHours(availability) {
    for (const shift of availability) {
        if (!Number.isInteger(shift.dayOfWeek) || shift.dayOfWeek < 0 || shift.dayOfWeek > 6) {
            throw new AppError('Working day must be between 0 and 6', StatusCodes.BAD_REQUEST);
        }

        if (
            typeof shift.startTime !== 'string' ||
            typeof shift.endTime !== 'string' ||
            !clockTime.test(shift.startTime) ||
            !(clockTime.test(shift.endTime) || /^24:00(:00)?$/.test(shift.endTime))
        ) {
            throw new AppError('Use 24-hour HH:mm or HH:mm:00 times', StatusCodes.BAD_REQUEST);
        }

        const duration = timeInMinutes(shift.endTime) - timeInMinutes(shift.startTime);
        if (duration <= 0 || duration % SLOT_MINUTES !== 0) {
            throw new AppError(
                `Each shift must contain whole ${SLOT_MINUTES}-minute slots`,
                StatusCodes.BAD_REQUEST
            );
        }
    }

    const sorted = [...availability].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek || timeInMinutes(a.startTime) - timeInMinutes(b.startTime)
    );
    for (let i = 1; i < sorted.length; i++) {
        const previous = sorted[i - 1];
        const current = sorted[i];
        if (
            previous.dayOfWeek === current.dayOfWeek &&
            timeInMinutes(current.startTime) < timeInMinutes(previous.endTime)
        ) {
            throw new AppError('Working hours overlap', StatusCodes.CONFLICT);
        }
    }
}

function coversBooking(availability, booking) {
    const day = new Date(booking.appointmentDate).getUTCDay();
    const start = timeInMinutes(booking.startTime);
    const end = timeInMinutes(booking.endTime);

    return availability.some((shift) => {
        const offset = start - timeInMinutes(shift.startTime);
        return (
            shift.dayOfWeek === day &&
            offset >= 0 &&
            offset % SLOT_MINUTES === 0 &&
            end <= timeInMinutes(shift.endTime)
        );
    });
}

function validateBookingCoverage(shifts, bookings) {
    if (bookings.some((booking) => !coversBooking(shifts, booking))) {
        throw new AppError('Working hours conflict with an existing booking', StatusCodes.CONFLICT);
    }
}

function isSlotOccupied(occupied, startTime, endTime) {
    return occupied.some((row) => row.startTime < endTime && row.endTime > startTime);
}

// Shifts come from getWorkingHours in start-time order for the requested weekday.
function generateAvailableSlots(date, shifts, occupied, now = getClinicDateTime()) {
    if (date < now.date) return [];

    const slots = [];
    for (const shift of shifts) {
        const end = timeInMinutes(shift.endTime);
        for (let start = timeInMinutes(shift.startTime); start + SLOT_MINUTES <= end; start += SLOT_MINUTES) {
            const startTime = formatTime(start);
            const endTime = formatTime(start + SLOT_MINUTES);
            if (date === now.date && startTime <= now.time) continue;

            if (!isSlotOccupied(occupied, startTime, endTime)) slots.push({ startTime, endTime });
        }
    }
    return slots;
}

module.exports = {
    SLOT_MINUTES,
    clockTime,
    validateWorkingHours,
    validateBookingCoverage,
    isSlotOccupied,
    generateAvailableSlots
};
