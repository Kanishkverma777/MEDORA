const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { clientKey } = require('../src/utils/helpers/rateLimit.helper');
const { seedRows, undoSeed } = require('../src/utils/helpers/demoSeed.helper');

// Node runs this test file in its own process.
process.env.NODE_ENV = 'production';

test('MySQL TLS uses the supplied CA and requires a trusted server certificate', () => {
    process.env.DB_SOCKET = '';
    process.env.DB_SSL_CA = 'first line\\nsecond line';
    const { production } = require('../src/config/config');
    assert.deepEqual(production.dialectOptions.ssl, {
        ca: 'first line\nsecond line',
        rejectUnauthorized: true
    });
    assert.equal(production.dialectOptions.allowPublicKeyRetrieval, undefined);
});

test('production demo seeding needs explicit permission and two distinct passwords', async () => {
    const seed = () => seedRows({}, 'Users');
    delete process.env.ALLOW_DEMO_SEED;
    await assert.rejects(seed(), /Production demo seeding is disabled/);
    process.env.ALLOW_DEMO_SEED = 'false';
    await assert.rejects(seed(), /Production demo seeding is disabled/);

    process.env.ALLOW_DEMO_SEED = 'true';
    process.env.DEMO_PATIENT_PASSWORD = randomUUID();
    delete process.env.DEMO_DOCTOR_PASSWORD;
    await assert.rejects(seed(), /different demo passwords/);
    process.env.DEMO_DOCTOR_PASSWORD = process.env.DEMO_PATIENT_PASSWORD;
    await assert.rejects(seed(), /different demo passwords/);
    process.env.DEMO_DOCTOR_PASSWORD = randomUUID();
    await assert.rejects(undoSeed({}, 'Users'), /undo is disabled in production/);
});

test('rate limits use the Railway client IP only on Railway in production', () => {
    let address = '192.0.2.10';
    const req = { ip: '127.0.0.1', get: key => key === 'x-real-ip' ? address : undefined };
    delete process.env.RAILWAY_SERVICE_ID;
    assert.equal(clientKey(req), req.ip);
    process.env.RAILWAY_SERVICE_ID = 'test-service';
    assert.equal(clientKey(req), address);
    address = '2001:db8::1';
    const network = clientKey(req);
    assert.notEqual(network, req.ip);
    address = '2001:db8::2';
    assert.equal(clientKey(req), network);
    address = '192.0.2.10, 192.0.2.11';
    assert.equal(clientKey(req), req.ip);
    address = undefined;
    assert.equal(clientKey(req), req.ip);
    process.env.NODE_ENV = 'development';
    address = '192.0.2.10';
    assert.equal(clientKey(req), req.ip);
});
