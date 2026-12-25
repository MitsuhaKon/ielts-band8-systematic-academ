'use strict';

/**
 * IELTS 8.0 Academy — FSRS / Spaced Repetition Memory Scheduler
 * Zero external dependencies. Pure CommonJS module.
 */

const DAY_MS = 86400000;
const FIFTEEN_MIN_MS = 15 * 60 * 1000;
const VALID_GRADES = new Set(['again', 'hard', 'good', 'easy']);

function round2(num) {
  return Math.round(num * 100) / 100;
}

function round1(num) {
  return Math.round(num * 10) / 10;
}

/**
 * Returns a fresh default record for an unseen vocabulary card.
 */
function createDefaultRecord() {
  return {
    status: 'new',
    intervalDays: 0,
    easeFactor: 2.5,
    stability: 0,
    difficulty: 5.0,
    reps: 0,
    lapses: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
    lastGrade: null
  };
}

/**
 * Normalizes any partial or undefined record into a complete FSRS record.
 */
function normalizeRecord(existingRecord) {
  const def = createDefaultRecord();
  if (!existingRecord || typeof existingRecord !== 'object') {
    return def;
  }
  return {
    status: typeof existingRecord.status === 'string' ? existingRecord.status : def.status,
    intervalDays: typeof existingRecord.intervalDays === 'number' && Number.isFinite(existingRecord.intervalDays)
      ? existingRecord.intervalDays
      : def.intervalDays,
    easeFactor: typeof existingRecord.easeFactor === 'number' && Number.isFinite(existingRecord.easeFactor)
      ? existingRecord.easeFactor
      : def.easeFactor,
    stability: typeof existingRecord.stability === 'number' && Number.isFinite(existingRecord.stability)
      ? existingRecord.stability
      : def.stability,
    difficulty: typeof existingRecord.difficulty === 'number' && Number.isFinite(existingRecord.difficulty)
      ? existingRecord.difficulty
      : def.difficulty,
    reps: typeof existingRecord.reps === 'number' && Number.isFinite(existingRecord.reps)
      ? existingRecord.reps
      : def.reps,
    lapses: typeof existingRecord.lapses === 'number' && Number.isFinite(existingRecord.lapses)
      ? existingRecord.lapses
      : def.lapses,
    lastReviewedAt: existingRecord.lastReviewedAt || null,
    nextReviewAt: existingRecord.nextReviewAt || null,
    lastGrade: existingRecord.lastGrade || null
  };
}

/**
 * Reviews a vocabulary card with grade in ['again', 'hard', 'good', 'easy'].
 * @param {object|null} existingRecord
 * @param {'again'|'hard'|'good'|'easy'} grade
 * @param {Date|number|string} [now=new Date()]
 * @returns {{ record: object, shouldAddMistake: boolean }}
 */
function reviewCard(existingRecord, grade, now = new Date()) {
  const normalizedGrade = String(grade || '').trim().toLowerCase();
  if (!VALID_GRADES.has(normalizedGrade)) {
    throw new Error(`Invalid FSRS review grade: "${grade}". Expected again | hard | good | easy.`);
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = Number.isFinite(nowDate.getTime()) ? nowDate.getTime() : Date.now();

  const base = normalizeRecord(existingRecord);
  const prevInterval = Math.max(0, base.intervalDays);
  const ef = base.easeFactor;
  const diff = base.difficulty;

  let status = base.status;
  let intervalDays = prevInterval;
  let easeFactor = ef;
  let difficulty = diff;
  let reps = base.reps;
  let lapses = base.lapses;
  let nextReviewMs = nowMs;
  let shouldAddMistake = false;

  if (normalizedGrade === 'again') {
    lapses = lapses + 1;
    reps = 0;
    status = 'learning';
    intervalDays = 0.01;
    easeFactor = Math.max(1.3, round2(ef - 0.2));
    difficulty = Math.min(10, round2(diff + 0.8));
    nextReviewMs = nowMs + FIFTEEN_MIN_MS;
    shouldAddMistake = true;
  } else if (normalizedGrade === 'hard') {
    reps = reps + 1;
    intervalDays = reps === 1
      ? 0.5
      : Math.max(1, round1(prevInterval * 1.2));
    easeFactor = Math.max(1.3, round2(ef - 0.15));
    status = intervalDays >= 3 ? 'review' : 'learning';
    nextReviewMs = nowMs + Math.round(intervalDays * DAY_MS);
    shouldAddMistake = true;
  } else if (normalizedGrade === 'good') {
    reps = reps + 1;
    if (reps === 1) {
      intervalDays = 1;
    } else if (reps === 2) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * ef));
    }
    easeFactor = round2(ef);
    status = intervalDays >= 21 ? 'mastered' : 'review';
    nextReviewMs = nowMs + Math.round(intervalDays * DAY_MS);
    shouldAddMistake = false;
  } else if (normalizedGrade === 'easy') {
    reps = reps + 1;
    if (reps === 1) {
      intervalDays = 4;
    } else if (reps === 2) {
      intervalDays = 8;
    } else {
      intervalDays = Math.max(4, Math.round(prevInterval * ef * 1.35));
    }
    easeFactor = Math.min(3.2, round2(ef + 0.15));
    difficulty = Math.max(1, round2(diff - 0.4));
    status = intervalDays >= 14 ? 'mastered' : 'review';
    nextReviewMs = nowMs + Math.round(intervalDays * DAY_MS);
    shouldAddMistake = false;
  }

  const stability = normalizedGrade === 'again'
    ? round2(Math.max(0.1, base.stability > 0 ? base.stability * 0.35 : 0.1))
    : round2(Math.max(intervalDays, base.stability));

  const record = {
    status,
    intervalDays,
    easeFactor,
    stability,
    difficulty,
    reps,
    lapses,
    lastReviewedAt: new Date(nowMs).toISOString(),
    nextReviewAt: new Date(nextReviewMs).toISOString(),
    lastGrade: normalizedGrade
  };

  return { record, shouldAddMistake };
}

/**
 * Checks whether a vocabulary record is currently due for review.
 * @param {object|null} record
 * @param {number} [nowMs=Date.now()]
 * @returns {boolean}
 */
function isDue(record, nowMs = Date.now()) {
  if (!record || !record.nextReviewAt) {
    return false;
  }
  const dueTs = Date.parse(record.nextReviewAt);
  return Number.isFinite(dueTs) && dueTs <= nowMs;
}

/**
 * Converts intervalDays into a concise Chinese human-readable label.
 * @param {number} intervalDays
 * @returns {string}
 */
function formatIntervalLabel(intervalDays) {
  if (!Number.isFinite(intervalDays) || intervalDays <= 0.02) {
    return '15分钟';
  }
  if (intervalDays < 1) {
    const hours = Math.max(1, Math.round(intervalDays * 24));
    return `${hours}小时`;
  }
  if (intervalDays >= 365) {
    const years = round1(intervalDays / 365);
    return `${years}年`;
  }
  const days = Number.isInteger(intervalDays) ? intervalDays : round1(intervalDays);
  return `${days}天`;
}

/**
 * Previews upcoming review interval labels for all 4 grades on a card.
 * Example for an unseen card: { again: '15分钟', hard: '12小时', good: '1天', easy: '4天' }
 * @param {object|null} existingRecord
 * @returns {{ again: string, hard: string, good: string, easy: string }}
 */
function previewIntervals(existingRecord) {
  const now = new Date();
  return {
    again: formatIntervalLabel(reviewCard(existingRecord, 'again', now).record.intervalDays),
    hard: formatIntervalLabel(reviewCard(existingRecord, 'hard', now).record.intervalDays),
    good: formatIntervalLabel(reviewCard(existingRecord, 'good', now).record.intervalDays),
    easy: formatIntervalLabel(reviewCard(existingRecord, 'easy', now).record.intervalDays)
  };
}

module.exports = {
  createDefaultRecord,
  normalizeRecord,
  reviewCard,
  isDue,
  formatIntervalLabel,
  previewIntervals
};
