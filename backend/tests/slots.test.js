const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateAvailableSlots } = require('../src/utils/helpers/availability.helper');
const { getClinicDateTime, isValidDate } = require('../src/utils/helpers/dateTime.helper');

test('slot dates require an actual calendar day', () => {
    assert.equal(isValidDate('2028-02-29'), true);
    for (const value of ['2027-02-29', '2027-04-31', '2027-13-01', '2027-1-1', '2027-01-01T09:00:00Z']) {
        assert.equal(isValidDate(value), false);
    }
});

test('the clinic date rolls over at midnight in India and excludes slots already starting', () => {
    const now = getClinicDateTime(new Date('2027-01-03T18:30:00Z'));
    assert.deepEqual(now, { date: '2027-01-04', time: '00:00:00' });
    const shifts = [{ startTime: '00:00:00', endTime: '01:00:00' }];
    assert.deepEqual(generateAvailableSlots('2027-01-03', shifts, [], now), []);
    assert.deepEqual(generateAvailableSlots(now.date, shifts, [], now), [
        { startTime: '00:30:00', endTime: '01:00:00' }
    ]);
    assert.equal(generateAvailableSlots('2027-01-05', shifts, [], now).length, 2);
});

test('shifts keep their own start offsets, skip partial overlaps and stop at midnight', () => {
    const shifts = [
        { startTime: '09:15:00', endTime: '12:15:00' },
        { startTime: '23:00:00', endTime: '24:00:00' }
    ];
    const occupied = [{ startTime: '09:30:00', endTime: '10:30:00' }];
    const now = { date: '2027-01-04', time: '09:14:59' };
    assert.deepEqual(generateAvailableSlots(now.date, shifts, occupied, now), [
        { startTime: '10:45:00', endTime: '11:15:00' },
        { startTime: '11:15:00', endTime: '11:45:00' },
        { startTime: '11:45:00', endTime: '12:15:00' },
        { startTime: '23:00:00', endTime: '23:30:00' },
        { startTime: '23:30:00', endTime: '24:00:00' }
    ]);
});
