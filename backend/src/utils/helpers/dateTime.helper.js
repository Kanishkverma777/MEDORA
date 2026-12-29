function getClinicDateTime(now = new Date()) {
    const options = { timeZone: 'Asia/Kolkata' };
    return {
        date: now.toLocaleDateString('sv-SE', options),
        time: now.toLocaleTimeString('sv-SE', options)
    };
}

function isValidDate(date) {
    if (typeof date !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return false;
    const calendarDate = new Date(date);
    return !Number.isNaN(calendarDate.getTime()) && calendarDate.toISOString().slice(0, 10) === date;
}

function timeInMinutes(time) {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}

function formatTime(minutes) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
    const remainder = String(minutes % 60).padStart(2, '0');
    return `${hours}:${remainder}:00`;
}

module.exports = {
    getClinicDateTime,
    isValidDate,
    timeInMinutes,
    formatTime
};
