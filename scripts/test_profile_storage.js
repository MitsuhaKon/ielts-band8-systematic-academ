'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomBytes } = require('node:crypto');

async function check() {
  const root = path.resolve(__dirname, '..');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'ielts-persistence-'));
  const entry = path.join(fixture, 'server/index.js');
  let server;
  let base;
  async function start() {
    delete require.cache[require.resolve(entry)];
    const app = require(entry);
    server = await app.startServer(0, '127.0.0.1');
    base = 'http://127.0.0.1:' + server.address().port;
  }
  async function stop() {
    if (!server?.listening) return;
    await new Promise(resolve => {
      server.close(resolve);
      server.closeIdleConnections?.();
    });
  }
  async function request(url, headers, body) {
    const response = await fetch(base + '/api/' + url, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Origin: base, ...headers },
      body: body ? JSON.stringify(body) : undefined
    });
    assert.equal(response.status, 200, url);
    return response.json();
  }
  const device = { 'X-IELTS-Guest-Id': 'guest_' + randomBytes(12).toString('hex') };
  const profile = { nickname:'测试学习者', passcode:randomBytes(12).toString('hex') };
  try {
    fs.cpSync(path.join(root, 'server'), path.join(fixture, 'server'), { recursive: true });
    fs.mkdirSync(path.join(fixture, 'data'));
    fs.copyFileSync(path.join(root, 'data/checkpoints.json'), path.join(fixture, 'data/checkpoints.json'));
    await start();
    const before = await request('user/state?view=app', device);
    assert(!before.userState.learning.events.length);
    assert(!fs.existsSync(path.join(fixture,'data/users')), 'A visit alone creates no learner files');
    await request('user/practice', device, { action: 'diagnosticDraft', answers: { 0: 1, 1: -1 } });
    await request('user/practice', device, {
      skill:'lesson', unitId:'s0_m1_l1', id:'practice-1',
      items:[{id:'s0_m1_l1_q1', tag:'语音', correct:false}]
    });
    await request('user/progress?view=app', device, {
      action:'saveEssayDraft', promptId:'t2_01', text:'Revised sentence.', firstDraft:'Original sentence.'
    });
    await request('user/progress?view=app', device, {action:'selectPlan', planId:'plan_12m_solid'});
    const marks = await request('user/benchmarks', device);
    assert.equal(marks.records.length, 0);
    await request('user/benchmarks', device, {
      action:'add', skill:'reading', source:'paper', score:28, date:marks.today, focus:'evidence'
    });
    await request('auth/login', device, profile);
    await stop();
    await start();
    const login = await request('auth/login', {}, profile);
    assert.equal(login.isNewAccount, false);
    const headers = { 'X-IELTS-Token':login.token };
    const { userState: current } = await request('user/state?view=app', headers);
    assert.deepEqual(current.diagnosticDraft, { 0:1, 1:-1 });
    assert.equal(current.learning.attempts[0].turns, 1);
    assert(current.learning.attempts[0].due);
    assert.equal(current.essayDrafts.t2_01.firstDraft, 'Original sentence.');
    assert.equal(current.essayDrafts.t2_01.text, 'Revised sentence.');
    assert.equal(current.selectedPlanId, 'plan_12m_solid');
    const restored = await request('user/benchmarks', headers);
    assert.equal(restored.records[0].score, 28);
    const revision = await request('user/benchmarks', headers, { action:'edit', id:restored.records[0].id,
      skill:'reading', source:'paper', score:31, date:marks.today, focus:'pace'
    });
    assert.equal(revision.records.length, 1);
    assert.equal(revision.records[0].score, 31);
    assert.equal((await request('user/benchmarks', device)).records[0].score, 28);
    const cleaned = await request('user/benchmarks', headers, { action:'remove', id:restored.records[0].id });
    assert.equal(cleaned.records.length, 0);
    assert.equal(current.learning.events.length, 1);
    assert(!Object.hasOwn(current, 'vocabProgress'));
    assert(!Object.hasOwn(current, 'benchmarks'));
    assert(!Object.hasOwn((await request('user/state', headers)).userState, 'benchmarks'));
    await request('user/progress', headers, { action:'saveDiagnostic', result:{ score:17, total:30 } });
    const complete = await request('user/state', headers);
    assert.equal(complete.userState.diagnosticDraft, null);
    assert.equal(complete.userState.diagnosticResult.score, 17);
    assert.ok(Object.hasOwn(complete.userState, 'vocabProgress'));
    const guest = await request('user/state?view=app', device);
    assert.equal(guest.userState.diagnosticResult, null);
    assert.deepEqual(guest.userState.diagnosticDraft,{0:1,1:-1});
    console.log('  OK: guest migration, fresh server reload, retained revisions, full and compact profile APIs');
  } finally {
    await stop();
    fs.rmSync(fixture, { recursive:true, force:true, maxRetries:3 });
  }
}

check().catch(err => { console.error(err.message); process.exitCode = 1; });
