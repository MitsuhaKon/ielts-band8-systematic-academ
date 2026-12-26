'use strict';

const assert = require('node:assert/strict');
const { stages, scoreBlueprint, studyPlans } = require('../data/curriculum/roadmap.json');
const { books } = require('../data/vocab_catalog.json');
const { normalizeLearning } = require('../server/learning');
const { schedule } = require('../public/js/learning_plan');

const bookIds = new Set(books.map(book => book.id));
const lessonIds = new Set();

assert.deepEqual(stages.map(stage => stage.stageId), [0, 1, 2, 3, 4, 5]);
for (const stage of stages) {
  const lessonFile = require('../data/curriculum/' + stage.file);
  assert.equal(lessonFile.stageId, stage.stageId);
  assert.equal(lessonFile.title, stage.title);
  assert.ok(stage.milestones.length >= 3 && stage.milestones.every(text => text.trim()));
  assert.ok(stage.recommendedBooks.length && stage.recommendedBooks.every(id => bookIds.has(id)));
  assert.equal(normalizeLearning({ minutes: stage.dailyMinutes }).minutes, stage.dailyMinutes);
  for (const lesson of lessonFile.modules.flatMap(group => group.lessons)) {
    assert.ok(lesson.lessonId.startsWith('s' + stage.stageId + '_') && !lessonIds.has(lesson.lessonId));
    lessonIds.add(lesson.lessonId);
  }
}
assert.equal(lessonIds.size, 40);

// Learner profiles refer to these plan IDs. Check all phase boundaries rather
// than only checking the final week (which could hide gaps or overlaps).
const boundaries = {
  plan_6m_intensive: [3, 7, 12, 18, 21, 24],
  plan_9m_steady: [4, 10, 18, 26, 32, 36],
  plan_12m_solid: [8, 16, 28, 40, 48, 52]
};
assert.deepEqual(studyPlans.map(p => p.planId).sort(), Object.keys(boundaries).sort());
const minutes = new Set();
let routines = 0;
for (const plan of studyPlans) {
  const expected = boundaries[plan.planId];
  assert.equal(plan.totalWeeks, expected.at(-1));
  assert.equal(plan.weeklySchedule.length, expected.length);
  const covered = new Set();
  let firstWeek = 1;
  for (const [i, block] of plan.weeklySchedule.entries()) {
    const span = block.phase.match(/^第\s*(\d+)\s*[-–]\s*(\d+)\s*周/);
    assert.ok(span, block.phase);
    assert.equal(Number(span[1]), firstWeek, block.phase);
    assert.equal(Number(span[2]), expected[i], block.phase);
    firstWeek = expected[i] + 1;
    for (const match of block.phase.matchAll(/Stage\s+(\d+)/g)) covered.add(Number(match[1]));
    assert.ok(block.dailyRoutine.length);
    for (const row of block.dailyRoutine) {
      const duration = Number(row.slot.match(/(\d+)\s*分钟/)?.[1]);
      assert.ok(row.task.trim() && duration > 0, block.phase);
      minutes.add(duration);
      routines++;
    }
  }
  assert.deepEqual([...covered], stages.map(stage => stage.stageId));
}
for (const duration of minutes) {
  const learner = normalizeLearning({ minutes: duration });
  assert.equal(learner.minutes, duration);
  assert.ok(schedule(learner, '2026-12-27', 0).rows.length);
}
assert.deepEqual([...minutes].sort((a, b) => a - b), [15, 30, 60]);
const mean = ['listening', 'reading', 'writing', 'speaking'].reduce((sum, key) => sum + scoreBlueprint[key], 0) / 4;
assert.equal(Math.round(mean * 2) / 2, scoreBlueprint.overall);
console.log(`  OK: six course stages, three continuous plans, ${routines} routines and supported practice durations`);
