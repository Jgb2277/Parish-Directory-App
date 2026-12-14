import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnitOrderMap,
  buildWardOrderMap,
  compareAlpha,
  extractOrderNumber,
  parseTimeToMinutes,
  parseTimestampMs,
  sortByOrderThenName,
  sortFamiliesAlphabetical,
  sortFamiliesByLocationThenAlpha,
  sortMassTimings,
  sortMembers,
  sortNewestFirst,
  sortUnits,
  sortWards,
} from '../utils/sort.ts';

test('sortWards sorts Ward 1, Ward 2, Ward 10 numerically without mutating input', () => {
  const input = [
    { id: 'w10', name: 'Ward 10', order: 10 },
    { id: 'w2', name: 'Ward 2', order: '2' },
    { id: 'w1', name: 'Ward 1' }, // missing order field, falls back to label
    { id: 'wx', name: 'Special Chapel' }, // no number, sorts to end
  ];
  const snapshot = input.map((w) => ({ ...w }));
  const sorted = sortWards(input);

  assert.deepEqual(input, snapshot, 'Input array must not be mutated');
  assert.deepEqual(
    sorted.map((w) => w.name),
    ['Ward 1', 'Ward 2', 'Ward 10', 'Special Chapel']
  );
});

test('sortUnits sorts Unit 2, Unit 1, Unit 10 numerically including legacy docs missing order', () => {
  const input = [
    { id: 'u2', name: 'Unit 2' },
    { id: 'u10', name: 'unit 10', order: '10' },
    { id: 'u1', name: 'Unit 1' },
  ];
  const sorted = sortUnits(input);

  assert.deepEqual(
    sorted.map((u) => u.id),
    ['u1', 'u2', 'u10']
  );
});

test('sortUnits sorts cross-ward units strictly by Ward number then Unit number', () => {
  const wards = [
    { id: 'w3', name: 'Ward 3', order: 3 },
    { id: 'w2', name: 'Ward 2', order: 2 },
    { id: 'w1', name: 'Ward 1', order: 1 },
  ];
  const wardOrderMap = buildWardOrderMap(wards);

  const units = [
    { id: 'w3u1', name: 'Unit 1', wardId: 'w3', wardName: 'Ward 3', order: 1 },
    { id: 'w2u2', name: 'Unit 2', wardId: 'w2', wardName: 'Ward 2', order: 2 },
    { id: 'w1u2', name: 'Unit 2', wardId: 'w1', wardName: 'Ward 1', order: 2 },
    { id: 'w1u1', name: 'Unit 1', wardId: 'w1', wardName: 'Ward 1', order: 1 },
  ];

  const sorted = sortUnits(units, wardOrderMap);
  assert.deepEqual(
    sorted.map((u) => `${u.wardName} / ${u.name}`),
    [
      'Ward 1 / Unit 1',
      'Ward 1 / Unit 2',
      'Ward 2 / Unit 2',
      'Ward 3 / Unit 1',
    ]
  );
});

test('sortFamiliesByLocationThenAlpha sorts by Ward -> Unit -> Family A-Z', () => {
  const wards = [
    { id: 'w1', name: 'Ward 1', order: 1 },
    { id: 'w2', name: 'Ward 2', order: 2 },
  ];
  const units = [
    { id: 'u1', name: 'Unit 1', wardId: 'w1', order: 1 },
    { id: 'u2', name: 'Unit 2', wardId: 'w2', order: 2 },
  ];
  const wardOrderMap = buildWardOrderMap(wards);
  const unitOrderMap = buildUnitOrderMap(units);

  const families = [
    { id: 'f1', familyName: 'Arakkal', wardId: 'w1', unitId: 'u1' },
    { id: 'f2', familyName: 'Parambil', wardId: 'w2', unitId: 'u2' },
    { id: 'f3', familyName: 'Abc', wardId: 'w1', unitId: 'u1' },
    { id: 'f4', familyName: 'Babu', wardId: 'w1', unitId: 'u1' },
  ];

  const sorted = sortFamiliesByLocationThenAlpha(families, wardOrderMap, unitOrderMap);
  assert.deepEqual(
    sorted.map((f) => f.familyName),
    ['Abc', 'Arakkal', 'Babu', 'Parambil']
  );

  const alphaSorted = sortFamiliesAlphabetical(families);
  assert.deepEqual(
    alphaSorted.map((f) => f.familyName),
    ['Abc', 'Arakkal', 'Babu', 'Parambil']
  );
});

test('sortMassTimings sorts Sunday -> Saturday and chronologically within a day', () => {
  const flatTimings = [
    { id: 'm1', day: 'Monday', time: '6:30 AM' },
    { id: 's10', day: 'Sunday', time: '10:00 AM' },
    { id: 's17', day: 'Sunday', time: '5:30 PM' },
    { id: 's6', day: 'sunday', time: '6:30 AM' },
  ];

  const sortedFlat = sortMassTimings(flatTimings);
  assert.deepEqual(
    sortedFlat.map((t) => `${t.day} ${t.time}`),
    [
      'sunday 6:30 AM',
      'Sunday 10:00 AM',
      'Sunday 5:30 PM',
      'Monday 6:30 AM',
    ]
  );

  const groupedTimings = [
    {
      id: 'mon',
      day: 'Monday',
      timings: [{ time: '6:30 AM', language: 'Malayalam' }],
    },
    {
      id: 'sun',
      day: 'Sunday',
      timings: [
        { time: '10:00 AM', language: 'English' },
        { time: '5:30 PM', language: 'Malayalam' },
        { time: '6:30 AM', language: 'Malayalam' },
      ],
    },
  ];

  const sortedGrouped = sortMassTimings(groupedTimings);
  assert.deepEqual(
    sortedGrouped.map((d) => d.day),
    ['Sunday', 'Monday']
  );
  assert.deepEqual(
    sortedGrouped[0].timings.map((t) => t.time),
    ['6:30 AM', '10:00 AM', '5:30 PM']
  );
});

test('Defensive helpers handle members, timestamps, order ties, and nullish values', () => {
  assert.equal(parseTimeToMinutes('12:00 AM'), 0);
  assert.equal(parseTimeToMinutes('12:00 PM'), 720);
  assert.equal(parseTimeToMinutes('17:45'), 1065);
  assert.equal(parseTimeToMinutes('invalid'), Number.POSITIVE_INFINITY);
  assert.equal(extractOrderNumber(undefined, 'Ward 12'), 12);
  assert.equal(compareAlpha(null, 'Alpha') < 0, true);
  assert.equal(parseTimestampMs({ seconds: 1000 }), 1000000);
  assert.equal(parseTimestampMs({ toMillis: () => 5000 }), 5000);

  const members = [
    { fullName: 'Zack', role: 'Son' },
    { fullName: 'Joseph', role: 'Head of Family' },
    { fullName: 'Anna', role: 'Mother' },
  ];
  assert.deepEqual(
    sortMembers(members).map((m) => m.fullName),
    ['Joseph', 'Anna', 'Zack']
  );

  const officials = [
    { name: 'Fr. Zebra', order: 2 },
    { name: 'Fr. Alpha', order: 1 },
    { name: 'Deacon Beta' },
  ];
  assert.deepEqual(
    sortByOrderThenName(officials).map((o) => o.name),
    ['Fr. Alpha', 'Fr. Zebra', 'Deacon Beta']
  );

  const requests = [
    { id: 'old', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'missing' },
    { id: 'new', createdAt: '2026-12-01T00:00:00.000Z' },
  ];
  assert.deepEqual(
    sortNewestFirst(requests).map((r) => r.id),
    ['new', 'old', 'missing']
  );
});
