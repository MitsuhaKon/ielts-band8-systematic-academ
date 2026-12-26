'use strict';

const { httpError } = require('./http_policy');
const { recordPractice } = require('./learning');
const { forms } = require('../data/checkpoints.json');

const normalize = str => str.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

function getForm(id) {
  const form = forms.find(f => f.id === id);
  if (!form) throw httpError(404, '找不到这套练习。');
  return form;
}

function present(form, result) {
  return {
    id: form.id, title: form.title, topic: form.topic, passage: form.passage,
    tasks: form.tasks.map(({ id, tag, prompt, options, answer, why, evidence, accept }, i) => ({
      id, tag, prompt, options,
      ...(result ? { answer, why, evidence, accept, response: result.answers[i], correct: result.correct[i] } : {})
    })),
    ...(result ? { date: result.date, score: result.score, seconds: result.seconds } : {})
  };
}

function getCheckpoint(state, id) {
  if (id) return present(getForm(id), state.checkpoints[id]);
  return {
    forms: forms.map(({ id, title, topic, tasks }) => {
      const first = state.checkpoints[id];
      return {
        id, title, topic, total: tasks.length,
        ...(first ? { date: first.date, score: first.score, seconds: first.seconds } : {})
      };
    })
  };
}

// Only the first completed paper creates a benchmark. Reloading a result or
// repeating the request must return the original grade and never award credit.
function submitCheckpoint(state, body, today) {
  const form = getForm(body.id);
  if (state.checkpoints[form.id]) return { result: getCheckpoint(state, form.id), changed: false };
  const { answers } = body;
  if (!Array.isArray(answers) || answers.length !== form.tasks.length ||
      answers.some(a => typeof a !== 'string' || a.length > 180 || !a.trim())) {
    throw httpError(400, '请完成每题，不确定的题可标记为暂时不会。');
  }
  const correct = form.tasks.map((q, i) => {
    const candidate = answers[i];
    if (q.options && candidate !== '?' && !q.options.includes(candidate)) throw httpError(400, '请检查答案选项。');
    return [q.answer, ...(q.accept || [])].some(a => normalize(a) === normalize(candidate));
  });
  const seconds = Number.isInteger(body.seconds) ? Math.max(0, Math.min(body.seconds, 86400)) : 0;
  const first = { date: today, score: correct.filter(Boolean).length, seconds, answers: answers.map(a => a.trim()), correct };
  recordPractice(state.learning, {
    id: 'checkpoint:' + form.id, skill: 'checkpoint', unitId: form.id, seconds,
    items: form.tasks.map((q, i) => ({ id: q.id, tag: q.tag, correct: correct[i] }))
  }, today);
  state.checkpoints[form.id] = first;
  return { result: present(form, first), changed: true };
}

module.exports = { getCheckpoint, submitCheckpoint };
