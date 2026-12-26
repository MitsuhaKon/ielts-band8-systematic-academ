'use strict';

const assert = require('node:assert/strict');
const { normalizeLearning, recordPractice, nextDay } = require('../server/learning');
const plan = require('../public/js/learning_plan');
const { sets } = require('../data/practice_sets.json');
const diagnostic = require('../data/labs/diagnostic_test.json');
const ids = new Set();
assert.equal(sets.length, 40);
for (const set of sets) {
  assert.equal(set.tasks.length, 2);
  assert.ok(plan.dimensions[set.dimension] && set.tag && set.rule);
  for (const task of set.tasks) {
    assert.ok(!ids.has(task.id));
    ids.add(task.id);
    assert.ok(task.prompt && task.cue && task.answers.length && task.answers.every(a => a.trim()) && task.why);
    if (set.dimension === 'reading_logic') assert.ok(['True','False','Not Given'].includes(task.answers[0]));
    if (!['long_sentence','reading_logic'].includes(set.dimension)) assert.equal(task.prompt.split('___').length, 2);
  }
}
assert.deepEqual(new Set(diagnostic.questions.map(q => q.dimension)), new Set(Object.keys(plan.dimensions)));
const log = normalizeLearning();
let today = '2026-12-30';
const weak = plan.weakest({ dimensions: { vocabulary: { correct: 5, total: 6 }, grammar: { correct: 2, total: 6 } } });
assert.equal(weak, 'grammar');
assert.equal(plan.choosePairs(sets, log, today, weak)[0].dimension, 'grammar');
for (let i = 0; i < 14; i++) {
  const batch = plan.choosePairs(sets, log, today);
  assert.equal(batch.length, 3);
  assert.equal(new Set(batch.map(s => s.id)).size, 3);
  for (const pair of batch) {
    for (const task of pair.tasks) recordPractice(log, {
      id: today + task.id, skill: 'drill', unitId: 'foundation',
      items: [{ id: task.id, tag: pair.tag, correct: !task.id.endsWith('b') }]
    }, today);
  }
  today = nextDay(today, 1);
}
assert.equal(log.attempts.length, 80, 'All paired contexts are reachable');
assert.equal(plan.stats(log,today).perDay.length, 7);
assert.ok(plan.schedule(log,today,2).report.due.length);
const first = plan.schedule(log,today,2).rows[0];
assert.equal(first.target[0], 'practice');
assert.equal(first.target[1].mode, 'review');
assert.ok(first.target[1].reviewId);
for (const skill of ['reading','listening','sentence']) {
  const target = plan.reviewLink({ id: 'x', unitId: 'y', skill });
  assert.equal(target[1].reviewId, 'x');
  assert.equal(target[1].unitId, 'y');
}
const large = normalizeLearning({ minutes: 60 });
const morning = plan.schedule(large, today, 0).rows.at(-1);
recordPractice(large, { id: 'a', skill: 'writing', unitId: 't2_01' }, today);
assert.equal(plan.schedule(large,today,0).rows.at(-1).done,false);
recordPractice(large, { id: 'b', skill: 'writing', unitId: 't2_01', retry: true }, today);
const end = plan.schedule(large,today,0).rows.at(-1);
assert.equal(morning.title,end.title);
assert.equal(end.done,true);
assert.notEqual(morning.title,plan.schedule(large,nextDay(today,1),0).rows.at(-1).title);
console.log('  OK: 40 paired exercises, 5 dimensions, daily rotation and deep links');

const reading = normalizeLearning();
recordPractice(reading, { skill:'listening', unitId:'list_02', unitSize:2, id:'part', items:[{ id:'one', correct:true }] }, today);
const partial = plan.schedule(reading,today,0).rows.at(-1);
assert.equal(partial.done, false);
assert.equal(partial.target[1].unitId, 'list_02');
assert.equal(partial.target[1].remaining, '1');
recordPractice(reading, { skill:'listening', unitId:'list_02', unitSize:2, id:'end', items:[{ id:'two', correct:false }] }, today);
assert.equal(plan.schedule(reading,today,0).rows.at(-1).done, true);
const focused = plan.choosePairs(sets, log, today, 'paraphrase', 3, true);
assert(focused.every(e => e.dimension === 'paraphrase'));
const coaching = normalizeLearning();
recordPractice(coaching, { skill:'drill', unitId:'foundation', id:'drill', items:[{ id:'q', tag:'主谓一致', dimension:'grammar', correct:false }] }, today);
assert.equal(plan.nextFocus(coaching, nextDay(today,1)).dimension,'grammar');
assert.equal(plan.nextFocus(coaching, nextDay(today,16)).misses,0);
console.log('  OK: partial paper continuity, targeted drills and recent-mistake recommendations');
