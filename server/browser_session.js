'use strict';

const crypto = require('node:crypto');

const LIFETIME = 30 * 86400000;
const SESSION_NAME = 'ielts_study';
const VALID = /^[a-f0-9]{48}$/;

function readSession(req) {
  const header = String(req.headers['x-ielts-token'] || '').trim();
  if (header) return VALID.test(header) ? header : '';
  const pair = String(req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(SESSION_NAME + '='));
  const value = pair?.slice(SESSION_NAME.length + 1) || '';
  return VALID.test(value) ? value : '';
}

function setBrowserSession(req, res, token = '') {
  const local = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(req.headers.host || '');
  const secure = !local || req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', SESSION_NAME + '=' + token + '; Path=/api; HttpOnly; SameSite=Strict; Max-Age=' +
    (token ? LIFETIME / 1000 : 0) + (secure ? '; Secure' : ''));
}

function tokenId(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getSession(registry, token, now = Date.now()) {
  if (!token) return null;
  const session = registry.sessions[tokenId(token)] || registry.sessions[token];
  return session && Date.parse(session.createdAt) + LIFETIME > now ? session : null;
}

function forget(registry, token) {
  if (!token) return;
  delete registry.sessions[tokenId(token)];
  delete registry.sessions[token]; // Legacy unexpired logins
}

function issue(registry, userKey, previous = '', now = Date.now()) {
  forget(registry, previous);
  // Retain existing logins during rollout, but do not write raw session IDs back.
  const active = [];
  for (const [key, value] of Object.entries(registry.sessions)) {
    if (!(Date.parse(value.createdAt) + LIFETIME > now)) {
      delete registry.sessions[key];
      continue;
    }
    const id = VALID.test(key) ? tokenId(key) : key;
    if (key !== id) {
      registry.sessions[id] = value;
      delete registry.sessions[key];
    }
    if (value.userKey === userKey) active.push(id);
  }
  active.sort((a,b) => Date.parse(registry.sessions[a].createdAt) - Date.parse(registry.sessions[b].createdAt));
  while (active.length >= 8) delete registry.sessions[active.shift()];
  const token = crypto.randomBytes(24).toString('hex');
  registry.sessions[tokenId(token)] = { userKey, createdAt: new Date(now).toISOString() };
  return token;
}

module.exports = { readSession, setBrowserSession, getSession, forget, issue };
