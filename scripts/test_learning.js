'use strict';

const assert = require('node:assert/strict');
const { normalizeLearning, recordPractice, nextDay } = require('../server/learning');

const log = normalizeLearning();
assert.equal(log.minutes, 30);
const exercise = (id, pass, retry = false) => ({
  skill: 'reading', id, unitId: 'read_01', retry,
  items: [{ id: 'q1', tag: 'TFNG', correct: pass }]
});
const post = (event, date) => recordPractice(log, event, date);
const row = () => log.attempts[0];
const latest = () => log.events.at(-1);
assert.equal(nextDay('2028-02-28', 1), '2028-02-29');
assert(post(exercise('a', false), '2026-12-31'));
assert.equal(row().due, '2027-01-01');
assert.equal(latest().first, 1);
assert.equal(latest().firstHits, 0);
assert.equal(post(exercise('a', false), '2026-12-31'), false);
assert.equal(row().turns, 1);
post(exercise('b', true), '2026-12-31');
assert.equal(latest().first, 0);
assert.equal(latest().delayed, 0);
assert.equal(row().due, '2027-01-01');
post(exercise('c', true, true), '2027-01-01');
assert.equal(row().due, '2027-01-04');
assert.equal(latest().delayedHits, 1);
post(exercise('d', false, true), '2027-01-05');
assert.equal(latest().delayedHits, 0);
assert.equal(latest().delayed, 1);
assert.equal(row().step, 0);
assert.equal(row().due, '2027-01-06');
for (const date of ['2027-01-06', '2027-01-09', '2027-01-16']) post(exercise(date, true), date);
assert.equal(row().retained, '2027-01-16');
assert.equal(row().due, null);
assert.equal(row().firstCorrect, false);
assert.deepEqual(normalizeLearning(JSON.parse(JSON.stringify(log))), log);
post(exercise('e', false), '2027-01-20');
assert.equal(row().retained, undefined);
assert.equal(row().due, '2027-01-21');

const before = JSON.stringify(log);
const dup = exercise('dup', true);
dup.items.push(dup.items[0]);
assert.throws(() => post(dup, '2027-01-21'));
assert.equal(JSON.stringify(log), before);
post({ skill: 'speaking', unitId: 'talk_01', tag: 'Part 2', id: 's1', seconds: 95, text: 'omit raw text' }, '2027-01-22');
assert.equal(latest().text, undefined);
assert.equal(latest().first, 0);
post({ ...exercise('v', true), skill: 'vocab' }, '2027-01-22');
assert.equal(latest().hits, 1);
assert.equal(log.attempts.length, 1);
post({ ...exercise('l', true), skill: 'lesson' }, '2027-01-23');
assert.equal(log.attempts.length, 2);
assert.equal(latest().firstHits, 1);
console.log('  OK: first attempts, immediate corrections, spaced recall, idempotency, output and vocabulary accounting');
