process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { once } = require('node:events');
process.env.JWT_SECRET = randomBytes(40).toString('hex');
const app = require('../src');
const { User, sequelize } = require('../src/models');
const { AuthMiddleware } = require('../src/middleware');
const { createServer } = require('node:http');
const jwt = require('jsonwebtoken');
const { Auth } = require('../src/utils/common');

let server, url, doctor;
const email = randomUUID() + '@example.test';
const doctorEmail = randomUUID() + '@example.test';
const password = randomUUID();
const patient = { email, name: 'Test Patient', password };

before(async () => {
    assert.ok(sequelize.getDatabaseName().endsWith('_test'));
    doctor = await User.create({
        email: doctorEmail,
        name: 'Test Doctor',
        role: 'DOCTOR',
        password
    });
    // Exercise the role guard without adding a test endpoint to the real app.
    const harness = require('express')();
    harness.get('/doctor', AuthMiddleware.checkAuth, AuthMiddleware.authorizeDoctor, (req, res) =>
        res.sendStatus(200)
    );
    harness.get('/patient', AuthMiddleware.checkAuth, AuthMiddleware.authorizePatient, (req, res) =>
        res.sendStatus(200)
    );
    harness.use(app);
    server = createServer(harness).listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
    server?.close();
    try {
        await User.destroy({ where: { email: [email, doctorEmail] } });
    } finally {
        await sequelize.close();
    }
});

async function request(path, status, body, headers = {}) {
    const response = await fetch(url + '/api/v1/users/' + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: body ? JSON.stringify(body) : undefined
    });
    const json = await response.json();
    assert.equal(response.status, status, json.message);
    assert.equal(json.success, response.ok);
    if (!response.ok) {
        assert.equal(json.error.statusCode, status);
        assert.ok(json.error.explanation);
        assert.deepEqual(json.data, {});
    }
    return json.data;
}

test('signup rejects role injection and invalid credentials', async () => {
    await request('signup', 400, { ...patient, role: 'DOCTOR' });
    await request('signup', 400, { ...patient, password: 'short' });
    await request('signup', 400, { ...patient, email: 'invalid' });
});

test('registration, duplicate email, patient login and doctor-only restriction', async () => {
    const data = await request('signup', 201, patient);
    assert.deepEqual(data, { id: data.id, name: patient.name, role: 'PATIENT', email });
    const stored = await User.unscoped().findByPk(data.id);
    assert.notEqual(stored.password, password);
    assert.ok(await require('bcrypt').compare(password, stored.password));
    await request('signup', 409, { ...patient, email: email.toUpperCase() });
    await request('signin', 401, { email, password: randomUUID() });
    const token = await request('signin', 200, { email, password });
    const headers = { 'x-access-token': token };
    assert.deepEqual(await request('user', 200, null, headers), data);
    assert.equal((await fetch(url + '/doctor', { headers })).status, 403);
    assert.equal((await fetch(url + '/patient', { headers })).status, 200);
    assert.equal(jwt.verify(token, process.env.JWT_SECRET).id, data.id);
    assert.equal(jwt.verify(token, process.env.JWT_SECRET).email, email);
});

test('doctor sign-in, bearer authentication and role authorization', async () => {
    const token = await request('signin', 200, { email: doctorEmail, password });
    const headers = { Authorization: 'Bearer ' + token };
    const data = await request('user', 200, null, headers);
    assert.equal(data.role, 'DOCTOR');
    assert.equal(data.passwordHash, undefined);
    assert.equal(data.password, undefined);
    assert.equal((await fetch(url + '/patient', { headers })).status, 403);
    assert.equal((await fetch(url + '/doctor', { headers })).status, 200);
});

test('rejects missing, invalid and expired tokens', async () => {
    await request('user', 401);
    await request('user', 401, null, { 'x-access-token': 'invalid' });
    const expired = jwt.sign({ sub: String(doctor.id) }, process.env.JWT_SECRET, { expiresIn: -1 });
    await request('user', 401, null, { 'x-access-token': expired });
});

test('health is public and returns only the API status', async () => {
    const response = await fetch(url + '/api/v1/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        success: true,
        message: 'Vaidya API is running',
        data: {},
        error: {}
    });
});

test('info requires authentication and existing subject tokens still work', async () => {
    const endpoint = url + '/api/v1/info';
    assert.equal((await fetch(endpoint)).status, 401);
    const token = jwt.sign({ sub: String(doctor.id) }, process.env.JWT_SECRET, { expiresIn: 60 });
    const headers = { 'x-access-token': token };
    assert.equal((await fetch(endpoint, { headers })).status, 200);
    assert.equal((await request('user', 200, null, headers)).id, doctor.id);
});

test('missing fields and overlong bcrypt input return validation errors', async () => {
    await request('signup', 400, { email, password });
    await request('signin', 400, { email });
    await request('signup', 400, { ...patient, password: 'é'.repeat(37) });
});

test('the role guard uses the database role with one user lookup', async (t) => {
    const lookup = t.mock.method(User, 'findByPk');
    const token = Auth.createToken({ id: doctor.id, role: 'PATIENT' });
    const headers = { 'x-access-token': token };
    assert.equal((await fetch(url + '/doctor', { headers })).status, 200);
    assert.equal(lookup.mock.callCount(), 1);
    assert.equal((await fetch(url + '/patient', { headers })).status, 403);
});

test('the sign-in limit does not block profile requests', async () => {
    let limited = false;
    for (let i = 0; i < 21; i++) {
        const response = await fetch(url + '/api/v1/users/signin', { method: 'POST' });
        if (response.status === 429) {
            assert.equal((await response.json()).success, false);
            limited = true;
            break;
        }
        assert.equal(response.status, 400);
    }
    assert.equal(limited, true);
    await request('user', 200, null, { 'x-access-token': Auth.createToken({ id: doctor.id }) });
});
