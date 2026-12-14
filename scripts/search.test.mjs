import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSearchText,
  scoreWordPrefixMatch,
  searchParishDirectory,
  tokenizeWords,
} from '../utils/search.ts';

test('normalizeSearchText and tokenizeWords handle whitespace, punctuation, and nullish values', () => {
  assert.equal(normalizeSearchText(undefined), '');
  assert.equal(normalizeSearchText(null), '');
  assert.equal(normalizeSearchText('   Allah   Para  '), 'allah para');
  assert.deepEqual(tokenizeWords('St. Thomas (Unit-1), Thuruthy/Kottayam'), [
    'st',
    'thomas',
    'unit',
    '1',
    'thuruthy',
    'kottayam',
  ]);
});

test('scoreWordPrefixMatch strictly enforces word-boundary prefixes without mid-word matches', () => {
  assert.equal(scoreWordPrefixMatch('Parambil', ['p'], 'p'), 80);
  assert.equal(scoreWordPrefixMatch('Allah para', ['p'], 'p'), 60);
  assert.equal(scoreWordPrefixMatch('Joseph', ['p'], 'p'), 0);
  assert.equal(scoreWordPrefixMatch('Parambil', ['ara'], 'ara'), 0);
  assert.equal(scoreWordPrefixMatch('Allah para', ['ara'], 'ara'), 0);
  assert.equal(scoreWordPrefixMatch('Arakkal', ['ara'], 'ara'), 80);
  assert.equal(scoreWordPrefixMatch('Arakkal', ['arakkal'], 'arakkal'), 100);
  assert.equal(scoreWordPrefixMatch('Joseph Gregory Biju', ['biju'], 'biju'), 60);
  assert.equal(scoreWordPrefixMatch('Joseph Gregory Biju', ['joseph', 'biju'], 'joseph biju'), 70);
  assert.equal(scoreWordPrefixMatch('Joseph test', ['joseph', 'biju'], 'joseph biju'), 0);
});

test('searchParishDirectory handles single-letter "p" query accurately without Joseph noise or cross-match flood', () => {
  const families = [
    { id: 'f1', familyName: 'Allah para', houseName: 'Kottaram', wardName: 'Ward 1', unitName: 'Unit 1' },
    { id: 'f2', familyName: 'Babu', houseName: 'peedika', wardName: 'Ward 1', unitName: 'Unit 1' },
    { id: 'f3', familyName: 'Parambil', houseName: 'Main House', wardName: 'Ward 2', unitName: 'Unit 1' },
  ];
  const members = [
    { id: 'm1', familyId: 'f3', name: 'Joseph 2424', relation: 'Head' },
    { id: 'm2', familyId: 'f1', name: 'Joseph Gregory Biju', relation: 'Son' },
    { id: 'm3', familyId: 'f2', name: 'Joseph test', relation: 'Other' },
    { id: 'm4', familyId: 'f3', name: 'Josephgb', relation: 'Son' },
    { id: 'm5', familyId: 'f3', name: 'Paul Thomas', relation: 'Member' },
  ];

  const results = searchParishDirectory('p', families, members);

  assert.deepEqual(
    results.families.map((f) => f.familyName),
    ['Parambil', 'Allah para', 'Babu']
  );
  assert.equal(results.families[0].matchedBy, 'familyName');
  assert.equal(results.families[1].matchedBy, 'familyName');
  assert.equal(results.families[2].matchedBy, 'houseName');

  assert.deepEqual(
    results.members.map((m) => m.name),
    ['Paul Thomas']
  );
});

test('searchParishDirectory handles "ara" with cross-matching into matched family members and Head first', () => {
  const families = [
    { id: 'allah', familyName: 'Allah para', houseName: 'Para House' },
    { id: 'arakkal', familyName: 'Arakkal', houseName: 'Arakkal' },
    { id: 'parambil', familyName: 'Parambil', houseName: 'Parambil' },
  ];
  const members = [
    { id: 'm_biju', familyId: 'arakkal', name: 'Joseph Gregory Biju', relation: 'Son' },
    { id: 'm_head', familyId: 'arakkal', name: 'Abraham Varghese', relation: 'Head' },
    { id: 'm_parambil', familyId: 'parambil', name: 'Joseph 2424', relation: 'Head' },
  ];

  const results = searchParishDirectory('ara', families, members);

  assert.deepEqual(
    results.families.map((f) => f.familyName),
    ['Arakkal']
  );

  // Head of Family sorts ahead of alphabetical within familyCrossMatch score tier (30)
  assert.deepEqual(
    results.members.map((m) => ({ name: m.name, matchType: m.matchType })),
    [
      { name: 'Abraham Varghese', matchType: 'familyCrossMatch' },
      { name: 'Joseph Gregory Biju', matchType: 'familyCrossMatch' },
    ]
  );
});

test('searchParishDirectory matches "biju" and "joseph biju" directly while excluding "Joseph test"', () => {
  const families = [
    { id: 'arakkal', familyName: 'Arakkal' },
  ];
  const members = [
    { id: 'm_biju', familyId: 'arakkal', fullName: 'Joseph Gregory Biju', relation: 'Son' },
    { id: 'm_test', familyId: 'arakkal', fullName: 'Joseph test', relation: 'Other' },
  ];

  const bijuResult = searchParishDirectory('biju', families, members);
  assert.deepEqual(
    bijuResult.members.map((m) => ({ name: m.fullName, matchType: m.matchType })),
    [{ name: 'Joseph Gregory Biju', matchType: 'direct' }]
  );

  const multiTokenResult = searchParishDirectory('joseph biju', families, members);
  assert.deepEqual(
    multiTokenResult.members.map((m) => m.fullName),
    ['Joseph Gregory Biju']
  );

  const emptyResult = searchParishDirectory('   ', families, members);
  assert.deepEqual(emptyResult, { families: [], members: [] });
});
