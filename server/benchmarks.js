'use strict';

const { randomUUID } = require('node:crypto');
const { httpError } = require('./http_policy');

const SUBJECTS = new Map([
  ['paper', ['listening', 'reading']],
  ['teacher', ['writing', 'speaking']],
  ['official', ['listening', 'reading', 'writing', 'speaking']]
]);
const FOCUS = {
  listening: ['spelling', 'correction', 'tracking'],
  reading: ['evidence', 'scope', 'pace'],
  writing: ['argument', 'overview', 'grammar'],
  speaking: ['example', 'fluency', 'clarity']
};
const FIELDS = {
  add: ['action', 'date', 'source', 'skill', 'score', 'focus'],
  edit: ['action', 'id', 'date', 'source', 'skill', 'score', 'focus'],
  remove: ['action', 'id']
};

function validDate(date, today) {
  if (typeof date !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) ||
      date < '0001-01-01' || date > today) return false;
  const stamp = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === date;
}

// Return a new array only. Recording a result is separate from practising
// a question, and never updates daily activity, first attempts or revision.
function updateBenchmarks(previousRecords, body, today) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      typeof body.action !== 'string' || !Object.hasOwn(FIELDS, body.action) ||
      Object.keys(body).some(field => !FIELDS[body.action].includes(field))) {
    throw httpError(400, '请只提交成绩表单中的选项。');
  }
  const records = Array.isArray(previousRecords) ? previousRecords : [];
  const { action, id, source, skill, date, score, focus = '' } = body;
  if (action !== 'add' && (typeof id !== 'string' || !records.some(record => record.id === id))) {
    throw httpError(400, '这条记录已不在当前列表中，请刷新后重试。');
  }
  if (action === 'remove') return records.filter(record => record.id !== id);
  if (!SUBJECTS.get(source)?.includes(skill)) throw httpError(400, '请选择与成绩来源对应的科目。');
  if (!validDate(date, today)) throw httpError(400, '请选择有效日期，最晚可选今天。');
  const raw = source === 'paper';
  if (!Number.isFinite(score) || score < 0 || score > (raw ? 40 : 9) ||
      !Number.isInteger(raw ? score : score * 2)) {
    throw httpError(400, raw ? '答对题数应为 0 至 40 的整数。' : '成绩应在 0 至 9 之间，按 0.5 分一档。');
  }
  if (focus !== '' && !FOCUS[skill].includes(focus)) throw httpError(400, '请选择本项对应的练习重点。');

  const others = action === 'edit' ? records.filter(record => record.id !== id) : records;
  if (others.some(item => item.date === date && item.source === source && item.skill === skill)) {
    throw httpError(400, '该日期、来源和科目已有记录，可在历史中更正。');
  }
  if (others.length >= 100) throw httpError(400, '已保存 100 条记录。请先移除一条再添加。');
  const record = { id: action === 'edit' ? id : randomUUID(), date, source, skill, score, focus };
  return [record, ...others].sort((a, b) => b.date.localeCompare(a.date));
}

module.exports = { updateBenchmarks };
