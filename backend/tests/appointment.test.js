process.env.NODE_ENV = 'test';
const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
process.env.JWT_SECRET = randomUUID();

const app = require('../src');
const { sequelize, User, Doctor, Specialization, DoctorAvailability, Appointment } = require('../src/models');
const { AppointmentRepository } = require('../src/repositories');
const { Auth } = require('../src/utils/common');

let server, url, specialty, doctor, doctorUser, otherDoctor, otherDoctorUser, first, second;
const accounts = [];
const appointmentDate = '2099-01-05';

async function account(role) {
    const user = await User.create({
        name: 'Test ' + role,
        email: randomUUID() + '@example.test',
        role,
        password: randomUUID()
    });
    accounts.push(user);
    return user;
}

before(async () => {
    assert.ok(sequelize.getDatabaseName().endsWith('_test'));
    first = await account('PATIENT');
    second = await account('PATIENT');
    doctorUser = await account('DOCTOR');
    otherDoctorUser = await account('DOCTOR');
    specialty = await Specialization.create({ name: 'Test ' + randomUUID() });
    doctor = await Doctor.create({ userId: doctorUser.id, specializationId: specialty.id });
    otherDoctor = await Doctor.create({ userId: otherDoctorUser.id, specializationId: specialty.id });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = 'http://127.0.0.1:' + server.address().port + '/api/v1';
});

beforeEach(async () => {
    await DoctorAvailability.bulkCreate([
        { doctorId: doctor.id, dayOfWeek: 1, startTime: '09:00', endTime: '11:00' },
        { doctorId: doctor.id, dayOfWeek: 1, startTime: '14:15', endTime: '16:15' }
    ]);
});

afterEach(async () => {
    await Appointment.destroy({ where: { doctorId: [doctor.id, otherDoctor.id] } });
    await DoctorAvailability.destroy({ where: { doctorId: doctor.id } });
});

after(async () => {
    server?.close();
    try {
        if (doctor) await doctor.destroy();
        if (otherDoctor) await otherDoctor.destroy();
        if (specialty) await specialty.destroy();
        for (const user of accounts) await user.destroy();
    } finally {
        await sequelize.close();
    }
});

async function request(user, method, path, payload) {
    const headers = { 'Content-Type': 'application/json' };
    if (user) headers['x-access-token'] = Auth.createToken({ id: user.id, email: user.email });
    const response = await fetch(url + '/appointments' + path, {
        method,
        headers,
        body: JSON.stringify(payload)
    });
    const body = await response.json();
    assert.equal(body.success, response.ok);
    return { status: response.status, ...body };
}

function book(user, changes = {}) {
    return request(user, 'POST', '', {
        doctorId: doctor.id,
        appointmentDate,
        startTime: '09:00:00',
        ...changes
    });
}

async function list(user, query = '') {
    const result = await request(user, 'GET', query);
    assert.equal(result.status, 200);
    return result.data;
}

function pastAppointment(patient, profile = doctor) {
    return Appointment.create({
        patientId: patient.id,
        doctorId: profile.id,
        appointmentDate: '2000-01-03',
        startTime: '09:00:00',
        endTime: '09:30:00'
    });
}

test('booking requires a patient and rejects ownership, duration and status overrides', async () => {
    assert.equal((await book(null)).status, 401);
    assert.equal((await book(doctorUser)).status, 403);
    for (const change of [{ patientId: second.id }, { endTime: '09:30' }, { status: 'COMPLETED' }]) {
        assert.equal((await book(first, change)).status, 400);
    }
    assert.equal(await doctor.countAppointments(), 0);
});

test('booking rejects invalid dates, past slots, breaks and starts outside the half-hour schedule', async () => {
    for (const change of [
        { doctorId: [doctor.id] },
        { doctorId: 0 },
        { appointmentDate: '2099-02-29' },
        { appointmentDate: '2000-01-03' },
        { appointmentDate: '2099-01-06' },
        { startTime: '09:00:01' },
        { startTime: '09:15' },
        { startTime: '12:00' },
        { startTime: '16:15' }
    ]) {
        assert.equal((await book(first, change)).status, 400, JSON.stringify(change));
    }
    assert.equal((await book(first, { doctorId: 2147483647 })).status, 404);
    await doctor.update({ isActive: false });
    try {
        assert.equal((await book(first)).status, 404);
    } finally {
        await doctor.update({ isActive: true });
    }
    assert.equal(await doctor.countAppointments(), 0);
});

test('one of two simultaneous patients wins and the committed slot disappears from search', async () => {
    const results = await Promise.all([book(first), book(second, { startTime: '09:00' })]);
    assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
    const winner = results.findIndex((result) => result.status === 201);
    const rows = await doctor.getAppointments();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, results[winner].data.id);
    assert.equal(rows[0].patientId, [first, second][winner].id);
    assert.equal(rows[0].status, 'BOOKED');
    assert.equal(rows[0].endTime, '09:30:00');

    const response = await fetch(url + '/doctors/' + doctor.id + '/slots?date=' + appointmentDate, {
        headers: { 'x-access-token': Auth.createToken({ id: first.id, email: first.email }) }
    });
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.deepEqual(
        data.map((slot) => slot.startTime),
        ['09:30:00', '10:00:00', '10:30:00', '14:15:00', '14:45:00', '15:15:00', '15:45:00']
    );
});

test('a stale availability read still returns 409 from the MySQL unique index', async (t) => {
    assert.equal((await book(first)).status, 201);
    t.mock.method(AppointmentRepository.prototype, 'getOccupiedSlots', async () => []);
    const result = await book(second);
    assert.equal(result.status, 409);
    assert.equal(result.error.explanation, 'This slot is already booked');
    assert.equal(await doctor.countAppointments(), 1);
});

test('an error after the insert rolls back the appointment and allows a retry', async (t) => {
    const log = t.mock.method(console, 'log', () => {});
    const repository = AppointmentRepository.prototype;
    const create = repository.createAppointment;
    const stub = t.mock.method(repository, 'createAppointment', async function (data, transaction) {
        await create.call(this, data, transaction);
        throw new Error('Simulated failure after insert');
    });
    const result = await book(first);
    assert.equal(result.status, 500);
    assert.equal(result.error.explanation, 'Cannot create appointment');
    assert.equal(await doctor.countAppointments(), 0);
    assert.equal(log.mock.callCount(), 1);
    assert.match(log.mock.calls[0].arguments[0], /^Appointment booking \([^)]+\): ROLLBACK;$/);
    stub.mock.restore();
    assert.equal((await book(second)).status, 201);
    assert.equal(log.mock.callCount(), 2);
    assert.match(log.mock.calls[1].arguments[0], /^Appointment booking \([^)]+\): COMMIT;$/);
});

test('a cancelled appointment frees its half-hour and preserves the previous record', async () => {
    const slot = { startTime: '14:15' };
    const original = await book(first, slot);
    assert.equal(original.status, 201);
    assert.equal(original.data.endTime, '14:45:00');
    const cancelled = await request(first, 'PATCH', '/' + original.data.id + '/cancel');
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.status, 'CANCELLED');
    assert.ok(cancelled.data.cancelledAt);
    assert.equal(cancelled.data.completedAt, null);
    assert.equal((await book(second, slot)).status, 201);
    assert.deepEqual(await list(first, '?type=upcoming'), []);
    const history = await list(first, '?type=past');
    assert.deepEqual(
        history.map((row) => row.id),
        [original.data.id]
    );
    assert.equal(history[0].status, 'CANCELLED');
    const rows = await doctor.getAppointments({ order: [['id', 'ASC']] });
    assert.deepEqual(
        rows.map((row) => row.status),
        ['CANCELLED', 'BOOKED']
    );
});

test('appointment lists show only the signed-in patient or doctor and support date and time filters', async () => {
    const past = await pastAppointment(first);
    await pastAppointment(second, otherDoctor);
    const late = await book(first, { startTime: '10:00' });
    const early = await book(second);
    const all = await list(first);
    assert.deepEqual(
        all.map((item) => item.id),
        [past.id, late.data.id]
    );
    assert.deepEqual(all[0].Doctor.User, { name: doctorUser.name });
    assert.deepEqual(all[0].Doctor.Specialization, { name: specialty.name });
    assert.deepEqual(
        (await list(first, '?type=past')).map((row) => row.id),
        [past.id]
    );
    assert.deepEqual(
        (await list(doctorUser, '?date=2000-01-03')).map((row) => row.id),
        [past.id]
    );
    const upcoming = await list(doctorUser, '?type=upcoming&date=' + appointmentDate);
    assert.deepEqual(
        upcoming.map((item) => item.id),
        [early.data.id, late.data.id]
    );
    assert.deepEqual(upcoming[0].patient, { name: second.name });
    assert.deepEqual(await list(otherDoctorUser, '?type=upcoming'), []);
    assert.deepEqual(await list(doctorUser, '?type=past&date=' + appointmentDate), []);
});

test('appointment routes reject unauthenticated requests, invalid filters and ownership overrides', async () => {
    assert.equal((await request(null, 'GET', '')).status, 401);
    assert.equal((await request(null, 'PATCH', '/1/cancel')).status, 401);
    assert.equal((await request(null, 'PATCH', '/1/complete')).status, 401);
    for (const query of [
        '?patientId=1',
        '?doctorId=1',
        '?type=invalid',
        '?type=past&type=upcoming',
        '?date=2099-02-29'
    ]) {
        assert.equal((await request(first, 'GET', query)).status, 400);
    }
    assert.equal((await request(first, 'PATCH', '/0/cancel')).status, 400);
    assert.equal((await request(doctorUser, 'PATCH', '/abc/complete')).status, 400);
    assert.equal((await request(first, 'PATCH', '/1/cancel', { patientId: second.id })).status, 400);
    assert.equal((await request(doctorUser, 'PATCH', '/1/complete?doctorId=1')).status, 400);
});

test('only the owning patient can cancel and two cancellation requests release the slot once', async () => {
    const booking = await book(first);
    const path = '/' + booking.data.id + '/cancel';
    assert.equal((await request(doctorUser, 'PATCH', path)).status, 403);
    assert.equal((await request(second, 'PATCH', path)).status, 404);
    assert.equal((await request(doctorUser, 'PATCH', '/' + booking.data.id + '/complete')).status, 409);
    const results = await Promise.all([request(first, 'PATCH', path), request(first, 'PATCH', path)]);
    assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
    assert.equal((await book(second)).status, 201);
    assert.equal((await request(first, 'PATCH', path)).status, 409);
    assert.equal((await book(first)).status, 409);
});

test('only the assigned doctor can complete a started booking and completion preserves history', async () => {
    const past = await pastAppointment(first);
    const path = '/' + past.id + '/complete';
    assert.equal((await request(first, 'PATCH', '/' + past.id + '/cancel')).status, 409);
    assert.equal((await request(first, 'PATCH', path)).status, 403);
    assert.equal((await request(otherDoctorUser, 'PATCH', path)).status, 404);
    const completed = await request(doctorUser, 'PATCH', path);
    assert.equal(completed.status, 200);
    assert.equal(completed.data.status, 'COMPLETED');
    assert.ok(completed.data.completedAt);
    assert.equal(completed.data.cancelledAt, null);
    assert.equal((await request(doctorUser, 'PATCH', path)).status, 409);
    assert.equal((await request(first, 'PATCH', '/' + past.id + '/cancel')).status, 409);
    assert.equal((await list(first, '?type=past'))[0].status, 'COMPLETED');
});

test('at the clinic start time cancellation closes and the doctor can complete the visit', async (t) => {
    const start = Date.parse(appointmentDate + 'T09:00:00+05:30');
    t.mock.timers.enable({ apis: ['Date'], now: start - 1000 });
    const booking = await book(first);
    assert.equal(booking.status, 201);
    const path = '/' + booking.data.id;
    assert.equal((await request(doctorUser, 'PATCH', path + '/complete')).status, 409);
    t.mock.timers.setTime(start);
    assert.equal((await request(first, 'PATCH', path + '/cancel')).status, 409);
    assert.equal((await list(first, '?type=upcoming')).length, 1);
    assert.equal((await request(doctorUser, 'PATCH', path + '/complete')).status, 200);
    assert.deepEqual(await list(first, '?type=upcoming'), []);
    assert.equal((await list(first, '?type=past'))[0].status, 'COMPLETED');
});

test('a failed cancellation rolls back both the status and the slot release', async (t) => {
    const booking = await book(first);
    const repository = AppointmentRepository.prototype;
    const update = repository.updateAppointmentStatus;
    t.mock.method(repository, 'updateAppointmentStatus', async function (...args) {
        await update.apply(this, args);
        throw new Error('Simulated failure after status update');
    });
    const result = await request(first, 'PATCH', '/' + booking.data.id + '/cancel');
    assert.equal(result.status, 500);
    const appointment = await Appointment.findByPk(booking.data.id);
    assert.equal(appointment.status, 'BOOKED');
    assert.equal(appointment.cancelledAt, null);
    assert.equal((await book(second)).status, 409);
});

test('a booking and a schedule change removing its slot cannot both commit', async () => {
    const [booking, schedule] = await Promise.all([
        book(first),
        fetch(url + '/availability/user', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'x-access-token': Auth.createToken({ id: doctorUser.id, email: doctorUser.email })
            },
            body: JSON.stringify({ availability: [] })
        })
    ]);

    const shifts = await DoctorAvailability.count({ where: { doctorId: doctor.id } });
    if (booking.status === 201) {
        assert.equal(schedule.status, 409);
        assert.equal(shifts, 2);
        assert.equal(await doctor.countAppointments(), 1);
    } else {
        assert.equal(schedule.status, 200);
        assert.equal(booking.status, 400);
        assert.equal(shifts, 0);
        assert.equal(await doctor.countAppointments(), 0);
    }
});
