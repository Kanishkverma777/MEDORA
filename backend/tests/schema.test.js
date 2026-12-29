process.env.NODE_ENV = 'test';
const { test, after, before, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { sequelize, User, Specialization, Doctor, DoctorAvailability, Appointment } = require('../src/models');

const users = [];
let doctor, specialty;
before(async () => {
    assert.ok(sequelize.getDatabaseName().endsWith('_test'));
    for (const role of ['DOCTOR', 'PATIENT', 'PATIENT']) {
        users.push(
            await User.create({
                role,
                name: 'Test',
                email: randomUUID() + '@example.test',
                password: 'disabled'
            })
        );
    }
    specialty = await Specialization.create({ name: 'Test-' + randomUUID() });
    doctor = await Doctor.create({ userId: users[0].id, specializationId: specialty.id });
});

afterEach(async () => {
    if (!doctor) return;
    await Appointment.destroy({ where: { doctorId: doctor.id } });
    await DoctorAvailability.destroy({ where: { doctorId: doctor.id } });
});

after(async () => {
    try {
        if (doctor) await doctor.destroy();
        if (specialty) await specialty.destroy();
        for (const user of users) await user.destroy();
    } finally {
        await sequelize.close();
    }
});

function book(patient, appointmentDate) {
    return Appointment.create({
        doctorId: doctor.id,
        patientId: patient.id,
        appointmentDate,
        startTime: '09:00:00',
        endTime: '09:30:00'
    });
}

test('only one concurrent insert can claim a doctor slot', async () => {
    const results = await Promise.allSettled(users.slice(1).map((user) => book(user, '2035-01-01')));
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(results.find((r) => r.status === 'rejected').reason.name, 'SequelizeUniqueConstraintError');
    assert.equal(await doctor.countAppointments(), 1);
});

test('rebooking preserves cancelled history', async () => {
    const first = await book(users[1], '2035-01-02');
    await first.update({ status: 'CANCELLED' });
    await first.reload();
    assert.ok(first.cancelledAt instanceof Date);
    assert.equal(first.completedAt, null);
    await book(users[2], '2035-01-02');
    const rows = await doctor.getAppointments({ where: { appointmentDate: '2035-01-02' } });
    assert.deepEqual(rows.map((row) => row.status).sort(), ['BOOKED', 'CANCELLED']);
});

test('completion records a timestamp and retains the slot', async () => {
    const record = await book(users[1], '2035-01-04');
    await record.update({ status: 'COMPLETED' });
    await record.reload();
    assert.ok(record.completedAt instanceof Date);
    assert.equal(record.cancelledAt, null);
    await assert.rejects(book(users[2], '2035-01-04'), { name: 'SequelizeUniqueConstraintError' });
});

test('split shifts are ordered and overlapping edits are rejected', async () => {
    const repo = new AvailabilityRepository();
    const day = { doctorId: doctor.id, dayOfWeek: 1 };
    const second = await repo.create({ ...day, startTime: '14:00:00', endTime: '17:00:00' });
    await repo.create({ ...day, startTime: '09:00:00', endTime: '13:00:00' });
    const shifts = await repo.getWorkingHours(doctor.id, 1);
    assert.deepEqual(
        shifts.map((row) => row.startTime),
        ['09:00:00', '14:00:00']
    );
    await assert.rejects(repo.update(second.id, { startTime: '12:00:00' }), { statusCode: 409 });
    await repo.update(second.id, { startTime: '13:00:00' });
});

test('concurrent overlapping shifts cannot both be saved', async () => {
    const repo = new AvailabilityRepository();
    const results = await Promise.allSettled(
        ['09:00:00', '10:00:00'].map((startTime) =>
            repo.create({ doctorId: doctor.id, dayOfWeek: 2, startTime, endTime: '12:00:00' })
        )
    );
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(results.find((r) => r.status === 'rejected').reason.statusCode, 409);
});

const {
    UserRepository,
    DoctorRepository,
    AvailabilityRepository,
    AppointmentRepository
} = require('../src/repositories');

test('profile queries exclude credentials and doctor listings support specialization', async () => {
    const userRepo = new UserRepository();
    const doctorRepo = new DoctorRepository();
    const profile = await userRepo.get(users[0].id);
    assert.equal(profile.password, undefined);
    assert.equal(profile.passwordHash, undefined);
    const credentials = await userRepo.getUserByEmail(users[0].email);
    assert.ok(await require('bcrypt').compare('disabled', credentials.password));
    const doctors = await doctorRepo.getAllDoctors(specialty.name);
    const match = doctors.find((row) => row.id === doctor.id);
    assert.equal(match.User.name, 'Test');
    assert.equal(match.User.email, undefined);
    assert.ok(doctors.every((row) => row.Specialization.name === specialty.name));
    assert.equal((await doctorRepo.getByUserId(users[0].id)).id, doctor.id);
});

test('repositories share one transaction across schedule and booking operations', async () => {
    const doctorRepo = new DoctorRepository();
    const hoursRepo = new AvailabilityRepository();
    const appointments = new AppointmentRepository();
    const date = '2035-01-03';
    const transaction = await sequelize.transaction();
    try {
        await doctorRepo.lockDoctor(doctor.id, transaction);
        const hours = { doctorId: doctor.id, dayOfWeek: 3, startTime: '10:00:00', endTime: '10:30:00' };
        await hoursRepo.create(hours, { transaction });
        const [window] = await hoursRepo.getWorkingHours(doctor.id, 3, transaction);
        const slot = {
            patientId: users[1].id,
            doctorId: doctor.id,
            appointmentDate: date,
            startTime: window.startTime,
            endTime: window.endTime
        };
        const booking = await appointments.create(slot, { transaction });
        assert.equal((await appointments.getOccupiedSlots(doctor.id, date, transaction)).length, 1);
        await appointments.update(booking.id, { status: 'CANCELLED' }, { transaction });
        assert.equal((await appointments.getOccupiedSlots(doctor.id, date, transaction)).length, 0);
    } finally {
        await transaction.rollback();
    }
    assert.deepEqual(await hoursRepo.getWorkingHours(doctor.id, 3), []);
    assert.equal(await doctor.countAppointments({ where: { appointmentDate: date } }), 0);
});

test('direct shift writes cannot remove an upcoming booking or accept a partial slot', async () => {
    const repo = new AvailabilityRepository();
    const date = '2099-01-05';
    const shift = await repo.create({
        doctorId: doctor.id,
        dayOfWeek: new Date(date).getUTCDay(),
        startTime: '09:00',
        endTime: '12:00'
    });
    await book(users[1], date);
    await assert.rejects(repo.update(shift.id, { startTime: '10:00' }), { statusCode: 409 });
    await assert.rejects(repo.destroy(shift.id), { statusCode: 409 });
    await assert.rejects(repo.update(shift.id, { endTime: '11:45' }), { statusCode: 400 });
    assert.equal((await shift.reload()).startTime, '09:00:00');
});

test('inactive doctors are hidden from the directory', async () => {
    await doctor.update({ isActive: false });
    assert.deepEqual(await new DoctorRepository().getAllDoctors(specialty.name), []);
});

test('MySQL rejects hour-long appointments even on direct inserts', async () => {
    await assert.rejects(
        Appointment.create({
            doctorId: doctor.id,
            patientId: users[1].id,
            appointmentDate: '2099-01-05',
            startTime: '09:00:00',
            endTime: '10:00:00'
        }),
        (error) =>
            error.original?.code === 'ER_SIGNAL_EXCEPTION' &&
            error.original.sqlMessage === 'Appointments must last 30 minutes'
    );
});
