process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
process.env.JWT_SECRET = randomUUID();

const app = require('../src');
const { sequelize, User, Doctor, Specialization, DoctorAvailability, Appointment } = require('../src/models');
const { Auth } = require('../src/utils/common');
const { AvailabilityService } = require('../src/services');

let server, url, specialty, patient, first, second, doctor, other;
const accounts = [];
const morning = { dayOfWeek: 1, startTime: '09:00', endTime: '12:00' };
const afternoon = { dayOfWeek: 1, startTime: '13:00', endTime: '17:00' };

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
    patient = await account('PATIENT');
    first = await account('DOCTOR');
    second = await account('DOCTOR');
    specialty = await Specialization.create({ name: 'Test ' + randomUUID() });
    doctor = await Doctor.create({ userId: first.id, specializationId: specialty.id, experience: 7 });
    other = await Doctor.create({ userId: second.id, specializationId: specialty.id, isActive: false });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = 'http://127.0.0.1:' + server.address().port + '/api/v1';
});

after(async () => {
    server?.close();
    try {
        for (const profile of [doctor, other].filter(Boolean)) {
            await Appointment.destroy({ where: { doctorId: profile.id } });
            await DoctorAvailability.destroy({ where: { doctorId: profile.id } });
            await profile.destroy();
        }
        if (specialty) await specialty.destroy();
        for (const user of accounts) await user.destroy();
    } finally {
        await sequelize.close();
    }
});

async function request(user, path, status, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (user) headers['x-access-token'] = Auth.createToken({ id: user.id, email: user.email });
    const response = await fetch(url + path, {
        method: body ? 'PUT' : 'GET',
        headers,
        body: JSON.stringify(body)
    });
    assert.equal(response.status, status, path);
    const result = await response.json();
    assert.equal(result.success, response.ok);
    return result.data;
}

test('patient directory and detail show active doctors without private fields', async () => {
    const list = await request(patient, '/doctors', 200);
    assert.ok(list.some((row) => row.id === doctor.id));
    assert.ok(!list.some((row) => row.id === other.id));
    const filtered = await request(
        patient,
        '/doctors?specialization=' + encodeURIComponent(specialty.name),
        200
    );
    const details = await request(patient, '/doctors/' + doctor.id, 200);
    assert.deepEqual(filtered, [details]);
    assert.deepEqual(details, {
        id: doctor.id,
        experience: 7,
        User: { name: first.name },
        Specialization: { id: specialty.id, name: specialty.name }
    });
    await request(patient, '/doctors/' + other.id, 404);
    await request(patient, '/doctors/invalid', 400);
    await request(patient, '/doctors?specialization=A&specialization=B', 400);
});

test('anonymous and wrong-role requests cannot access directory or schedules', async () => {
    await request(null, '/doctors', 401);
    await request(first, '/doctors', 403);
    await request(patient, '/availability/user', 403);
    await request(patient, '/availability/user', 403, { availability: [morning] });
});

test('weekly replacement sorts shifts, rejects ownership overrides and preserves other schedules', async () => {
    await other.update({ isActive: true });
    await request(first, '/availability/user', 400, { doctorId: other.id, availability: [morning] });
    const saved = await request(first, '/availability/user', 200, { availability: [afternoon, morning] });
    assert.deepEqual(
        saved.map((row) => row.startTime),
        ['09:00:00', '13:00:00']
    );
    assert.deepEqual(await request(second, '/availability/user', 200), []);
    await request(first, '/availability/user', 400, { availability: [{ ...morning, dayOfWeek: 7 }] });
    await request(first, '/availability/user', 400, { availability: [{ ...morning, endTime: '25:00' }] });
    await request(first, '/availability/user', 400, { availability: [{ ...morning, endTime: '08:00' }] });
    await request(first, '/availability/user', 400, { availability: [{ ...morning, endTime: '09:15' }] });
    await request(first, '/availability/user', 409, { availability: [morning, morning] });
    assert.deepEqual(await request(first, '/availability/user', 200), saved);
});

test('a schedule cannot remove or shift a booked slot until cancellation', async () => {
    const booking = await Appointment.create({
        doctorId: doctor.id,
        patientId: patient.id,
        appointmentDate: '2099-01-05',
        startTime: '10:00:00',
        endTime: '10:30:00'
    });
    const monday = { ...morning, dayOfWeek: new Date(booking.appointmentDate).getUTCDay() };
    const saved = await AvailabilityService.updateAvailability(first.id, [monday]);
    await request(first, '/availability/user', 409, { availability: [] });
    await assert.rejects(
        AvailabilityService.updateAvailability(first.id, [
            { ...monday, startTime: '09:15', endTime: '12:15' }
        ]),
        { statusCode: 409 }
    );
    assert.deepEqual(
        (await AvailabilityService.getAvailability(first.id)).map((row) => row.toJSON()),
        saved.map((row) => row.toJSON())
    );
    await booking.update({ status: 'CANCELLED' });
    assert.deepEqual(await AvailabilityService.updateAvailability(first.id, []), []);
});

test('simultaneous weekly replacements leave one complete schedule', async () => {
    const changes = [[morning, afternoon], [{ ...morning, dayOfWeek: 5 }]];
    await Promise.all(changes.map((shifts) => AvailabilityService.updateAvailability(second.id, shifts)));
    const result = await AvailabilityService.getAvailability(second.id);
    assert.ok(['1,1', '5'].includes(result.map((row) => row.dayOfWeek).join(',')));
});

test('slot lookup requires a patient, active doctor and a single valid date', async () => {
    const path = '/doctors/' + doctor.id + '/slots';
    const query = '?date=2099-01-05';
    await request(null, path + query, 401);
    await request(first, path + query, 403);
    await request(patient, path, 400);
    await request(patient, path + '?date=2099-02-29', 400);
    await request(patient, path + query + '&date=2099-01-06', 400);
    await request(patient, '/doctors/abc/slots' + query, 400);
    await request(patient, '/doctors/2147483647/slots' + query, 404);
    await doctor.update({ isActive: false });
    try {
        await request(patient, path + query, 404);
    } finally {
        await doctor.update({ isActive: true });
    }
});

test('slots respect split shifts, dates, doctor ownership and cancellation', async () => {
    const date = '2099-01-05';
    const dayOfWeek = new Date(date).getUTCDay();
    const path = '/doctors/' + doctor.id + '/slots?date=';
    await AvailabilityService.updateAvailability(first.id, [
        { dayOfWeek, startTime: '14:00', endTime: '15:00' },
        { dayOfWeek, startTime: '09:00', endTime: '10:00' }
    ]);

    const all = [
        { startTime: '09:00:00', endTime: '09:30:00' },
        { startTime: '09:30:00', endTime: '10:00:00' },
        { startTime: '14:00:00', endTime: '14:30:00' },
        { startTime: '14:30:00', endTime: '15:00:00' }
    ];
    const booking = { doctorId: doctor.id, patientId: patient.id, appointmentDate: date };
    const reserved = await Appointment.create({ ...booking, ...all[1] });
    await Appointment.create({ ...booking, ...all[2], status: 'COMPLETED' });
    await Appointment.create({ ...booking, ...all[0], doctorId: other.id });
    await Appointment.create({ ...booking, ...all[3], appointmentDate: '2099-01-12' });

    assert.deepEqual(await request(patient, path + date, 200), [all[0], all[3]]);
    await reserved.update({ status: 'CANCELLED' });
    assert.deepEqual(await request(patient, path + date, 200), [all[0], all[1], all[3]]);
    assert.deepEqual(await request(patient, path + '2099-01-06', 200), []);
    assert.deepEqual(await request(patient, path + '2000-01-03', 200), []);
});
