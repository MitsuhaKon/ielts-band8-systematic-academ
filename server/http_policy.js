'use strict';

const net = require('node:net');

// This application serves its own client. Media blobs are needed for local playback.
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)',
  'Cross-Origin-Resource-Policy': 'same-origin'
};

function httpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode, publicMessage: message });
}

function setHeaders(res) {
  for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);
}

function checkRequest(req) {
  const { origin, host, 'sec-fetch-site': site } = req.headers;
  if (site && !['same-origin', 'none'].includes(site)) throw httpError(403, '请在站内访问。');
  if (origin) {
    let target;
    try { target = new URL(origin); } catch { throw httpError(403, '请求来源无效。'); }
    if (!['http:', 'https:'].includes(target.protocol) || target.host !== String(host).toLowerCase()) {
      throw httpError(403, '请在站内访问。');
    }
  }
  if (req.method === 'POST' && !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    throw httpError(415, '请使用 JSON 提交。');
  }
}

// Fixed windows bound both memory use and the work queued for password derivation.
// Trust a reverse proxy's single canonical client address only on the local socket.
function clientAddress(req) {
  const peer = req.socket.remoteAddress || '';
  const forwarded = req.headers['x-real-ip'];
  if (['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer) && net.isIP(forwarded)) return forwarded;
  return peer;
}

const counters = new Map();
function consume(key, limit, duration = 60000, now = Date.now()) {
  let row = counters.get(key);
  if (!row || row.until <= now) {
    if (counters.size >= 4096) {
      for (const [id, record] of counters) if (record.until <= now) counters.delete(id);
      if (counters.size >= 4096) throw httpError(429, '请求较多，请稍后再试。');
    }
    row = { count: 0, until: now + duration };
    counters.set(key, row);
  }
  if (++row.count > limit) throw httpError(429, '请求较多，请稍后再试。');
}

function checkRate(req, pathname) {
  const client = clientAddress(req);
  consume('all:' + client, 600);
  if (req.method !== 'POST') return;
  consume('write:' + client, 180);
  if (pathname === '/api/auth/login') consume('signin:' + client, 15);
  if (pathname === '/api/writing/analyze') consume('essay:' + client, 15);
}

function validateShape(obj, depth = 0) {
  if (!obj || typeof obj !== 'object') return;
  if (depth > 8 || Object.keys(obj).length > 256) throw httpError(400, '提交的数据结构不正确。');
  for (const [k, v] of Object.entries(obj)) {
    if (['__proto__', 'prototype', 'constructor'].includes(k)) throw httpError(400, '字段无效。');
    validateShape(v, depth + 1);
  }
}

function validateFields(data) {
  if (!data || Array.isArray(data) || typeof data !== 'object') throw httpError(400, '请提交有效的表单。');
  validateShape(data);
  const limits = { nickname: 64, passcode: 128, text: 30000, firstDraft: 30000, title: 200,
    word: 512, bookId: 100, module: 64, taskId: 100, planId: 80, promptId: 80, lessonId: 80 };
  for (const [key, max] of Object.entries(limits)) {
    const value = data[key];
    if (value == null) continue;
    if (typeof value !== 'string' || value.length > max) {
      throw httpError(400, key === 'text' ? '作文请控制在 30000 个字符内。' : '请检查输入的内容或长度。');
    }
    if (['lessonId', 'promptId', 'word', 'nickname'].includes(key) &&
        ['__proto__', 'prototype', 'constructor'].includes(value.trim().toLowerCase())) {
      throw httpError(400, '请使用其他名称。');
    }
  }
  if (data.promptId && !/^[a-zA-Z0-9_-]{1,80}$/.test(data.promptId)) throw httpError(400, '题目编号无效。');
  if (data.lessonId && !/^[a-zA-Z0-9_-]{1,80}$/.test(data.lessonId)) throw httpError(400, '课时编号无效。');
  if (data.action === 'savePracticeResult' && JSON.stringify(data).length > 4096) {
    throw httpError(413, '单次练习记录过长。');
  }
  if (data.quizScore != null && !Number.isFinite(data.quizScore)) throw httpError(400, '成绩无效。');
  return data;
}

async function readJsonBody(req, limit = 128 * 1024) {
  if (Number(req.headers['content-length']) > limit) throw httpError(413, '提交的内容过长。');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw httpError(413, '提交的内容过长。');
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw httpError(400, '无法解析提交的内容。');
  }
  return validateFields(data);
}

module.exports = { setHeaders, checkRequest, checkRate, readJsonBody, httpError, consume };
