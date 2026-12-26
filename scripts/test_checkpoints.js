'use strict';

const assert = require('node:assert/strict');
const { getCheckpoint, submitCheckpoint } = require('../server/checkpoints');
const { normalizeLearning } = require('../server/learning');
const { forms } = require('../data/checkpoints.json');

function learner() {
  return { learning: normalizeLearning(), checkpoints: {} };
}

const first = learner();
const second = learner();
const date = '2027-01-01';
assert.equal(forms.length, 8);
const ids = new Set();
for (const form of forms) {
  assert.equal(form.tasks.length, 6);
  const test = getCheckpoint(first, form.id);
  assert.ok(test.tasks.every(q => !q.answer && !q.why && !q.evidence && !q.accept));
  const answers = [];
  for (const q of form.tasks) {
    assert(!ids.has(q.id));
    ids.add(q.id);
    assert.ok(form.passage.includes(q.evidence), q.evidence);
    assert.ok(q.answer && q.why && q.tag && q.prompt);
    if (q.options) assert.equal(q.options.filter(a => a === q.answer).length, 1);
    if (q.tag === '定位填空') assert.equal(q.answer.split(' ').length, 1);
    answers.push(q.options ? q.answer : '  ' + (q.accept?.[0] || q.answer).toUpperCase() + '  ');
  }
  assert.throws(() => submitCheckpoint(first, { id:form.id, answers: answers.slice(0,4) }, date));
  const original = submitCheckpoint(first, { id:form.id, answers, seconds:280 }, date);
  assert.equal(original.result.score, 6);
  assert.equal(original.result.seconds, 280);
  assert.equal(original.changed, true);
  const repeat = submitCheckpoint(first, { id:form.id, answers:answers.map(() => '?'), seconds:180 }, date);
  assert.deepEqual(original.result, repeat.result);
  assert.equal(repeat.changed, false);
  assert.equal(getCheckpoint(second, form.id).date, undefined);
  const mixed = submitCheckpoint(second, { id:form.id, answers:answers.map((a,i) => i % 2 ? '?' : a) }, date);
  assert.equal(mixed.result.score, 3);
}
assert.equal(first.learning.events.length, 8);
assert.equal(first.learning.attempts.length, 48);
assert.equal(second.learning.attempts.filter(row => row.due === '2027-01-02').length, 24);
assert.ok(getCheckpoint(second).forms.every(f => f.score === 3));
console.log('  OK: 8 unseen forms, 48 answer keys, alternative spellings, immutable first results and personal review dates');
