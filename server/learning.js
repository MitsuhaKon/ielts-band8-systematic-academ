'use strict';

const { httpError } = require('./http_policy');

const OBJECTIVE = new Set(['reading', 'listening', 'sentence', 'lesson', 'diagnostic', 'drill', 'checkpoint']);
const OUTPUT = new Set(['writing', 'speaking', 'application']);
const INTERVALS = [1, 3, 7];
const MAX_HISTORY = 400;
const MAX_QUESTIONS = 1600;

function nextDay(date, interval) {
  const instant = new Date(date + 'T00:00:00Z');
  instant.setUTCDate(instant.getUTCDate() + interval);
  return instant.toISOString().slice(0, 10);
}

function normalizeLearning(raw = {}) {
  return {
    minutes: [15, 30, 60].includes(raw?.minutes) ? raw.minutes : 30,
    events: Array.isArray(raw?.events) ? raw.events.slice(-MAX_HISTORY) : [],
    attempts: Array.isArray(raw?.attempts) ? raw.attempts.slice(-MAX_QUESTIONS) : []
  };
}

function required(value, length = 80) {
  if (typeof value !== 'string' || !value.trim() || value.length > length || /[\u0000-\u001f]/.test(value)) {
    throw httpError(400, '请检查练习题编号和标签。');
  }
  return value.trim();
}

function questionKey(skill, unitId, id) {
  return JSON.stringify([skill, unitId, id]);
}

// A correction immediately after seeing the answer does not prove retention.
// Only the first answer on or after the next scheduled date moves the interval.
function updateQuestion(prev, item, event) {
  const { skill, unitId, date } = event;
  const row = prev ? { ...prev } : {
    skill, unitId, id: item.id, tag: item.tag, firstCorrect: item.correct,
    firstDate: date, turns: 0, step: 0, due: null
  };
  const scheduled = Boolean(row.due && row.due <= date);
  if (item.dimension) row.dimension = item.dimension;
  row.turns++;
  row.lastDate = date;
  row.correct = item.correct;
  if (!prev && !event.retry) {
    event.first++;
    if (item.correct) event.firstHits++;
  }
  if (scheduled) {
    event.delayed++;
    if (item.correct) event.delayedHits++;
  }
  if (!item.correct) {
    row.step = 0;
    row.due = nextDay(date, INTERVALS[0]);
    row.lastMiss = date;
    delete row.retained;
  } else if (scheduled) {
    row.step++;
    row.due = row.step < INTERVALS.length ? nextDay(date, INTERVALS[row.step]) : null;
    if (!row.due) row.retained = date;
  }
  return row;
}

function recordPractice(learning, payload, date) {
  const { skill, retry } = payload;
  const id = required(payload.id);
  const unitId = required(payload.unitId, 128);
  if (learning.events.some(event => event.id === id)) return false;
  if (!OBJECTIVE.has(skill) && !OUTPUT.has(skill) && skill !== 'vocab') {
    throw httpError(400, '不支持此类练习。');
  }
  const event = {
    id, date, skill, unitId, retry: retry === true,
    tag: payload.tag ? required(payload.tag, 32) : '',
    first: 0, firstHits: 0, delayed: 0, delayedHits: 0,
    total: 0, hits: 0
  };
  if (payload.review === true) event.review = true;
  if (skill === 'drill' && Array.isArray(payload.items) && payload.items.length === 1 &&
      typeof payload.batch === 'string' && /^set_\d{2}\.set_\d{2}\.set_\d{2}$/.test(payload.batch) &&
      payload.batch.split('.').includes(String(payload.items[0]?.id || '').slice(0,-1)) &&
      /^set_\d{2}[ab]$/.test(payload.items[0]?.id)) {
    event.batch = payload.batch;
    event.taskId = payload.items[0].id;
  }
  if ((skill === 'reading' || skill === 'listening') && Number.isInteger(payload.unitSize) && payload.unitSize > 0 && payload.unitSize <= 100) {
    event.unitSize = payload.unitSize;
  }
  if (Number.isFinite(payload.seconds)) event.seconds = Math.round(Math.min(14400, Math.max(0, payload.seconds)));

  if (OUTPUT.has(skill)) {
    if (payload.focus) event.focus = required(payload.focus, 80);
    if (Number.isInteger(payload.words)) event.words = Math.max(0, Math.min(payload.words, 30000));
  } else {
    if (!Array.isArray(payload.items) || !payload.items.length || payload.items.length > 100) {
      throw httpError(400, '请提交 1 至 100 道已作答的练习。');
    }
    const seen = new Set();
    const rows = new Map(learning.attempts.map(row => [questionKey(row.skill, row.unitId, row.id), row]));
    for (const raw of payload.items) {
      const item = {
        id: required(raw?.id, skill === 'vocab' ? 512 : 100),
        tag: raw.tag ? required(raw.tag, 40) : event.tag,
        dimension: typeof raw.dimension === 'string' ? required(raw.dimension, 25) : '',
        correct: raw.correct
      };
      if (typeof item.correct !== 'boolean' || seen.has(item.id)) throw httpError(400, '练习结果重复或无效。');
      seen.add(item.id);
      event.total++;
      if (item.correct) event.hits++;
      // Vocabulary already has an independent FSRS schedule.
      if (skill !== 'vocab') {
        const key = questionKey(skill, unitId, item.id);
        const row = updateQuestion(rows.get(key), item, event);
        rows.delete(key);
        rows.set(key, row);
      }
    }
    learning.attempts = [...rows.values()].slice(-MAX_QUESTIONS);
  }
  learning.events = learning.events.concat(event).slice(-MAX_HISTORY);
  return true;
}

module.exports = { normalizeLearning, recordPractice, nextDay };
