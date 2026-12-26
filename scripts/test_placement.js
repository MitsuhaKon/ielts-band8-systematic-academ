'use strict';

// In-memory fixtures, no browser, service or learner data.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const Plan = require('../public/js/learning_plan');
const bank = require('../data/labs/diagnostic_test.json');
const roadmap = require('../data/curriculum/roadmap.json');
const source = fs.readFileSync(require.resolve('../public/js/views_dashboard.js'), 'utf8');
const questions = bank.questions;
const tick = () => new Promise(resolve => setImmediate(resolve));
const copy = obj => JSON.parse(JSON.stringify(obj));

function fixtureContainer() {
  let html = '';
  let elements = [];
  return {
    get innerHTML() { return html; },
    set innerHTML(value) {
      html = value;
      elements = [];
      for (const match of value.matchAll(/<(button|span|section|p)\b([^>]*)>/g)) {
        const attrs = {};
        const dataset = {};
        const source = match[2];
        for (const [, key, value] of source.matchAll(/(?:^|\s)([\w-]+)(?:="([^"]*)")?/g)) {
          attrs[key] = value ?? '';
          if (key.startsWith('data-')) dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value ?? '';
        }
        elements.push({
          attrs, dataset, hidden: 'hidden' in attrs, disabled: 'disabled' in attrs,
          focus() {}, scrollIntoView() {}
        });
      }
    },
    querySelectorAll(selector) {
      return elements.filter(el => {
        if (selector.startsWith('#')) return el.attrs.id === selector.slice(1);
        if (selector.startsWith('.')) return (el.attrs.class || '').split(' ').includes(selector.slice(1));
        if (selector === 'button') return typeof el.onclick === 'function';
        const match = selector.match(/^\[([\w-]+)(?:="([^"]+)")?\]$/);
        return match && match[1] in el.attrs && (match[2] === undefined || el.attrs[match[1]] === match[2]);
      });
    },
    querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  };
}

async function studio(user = {}, config = {}) {
  const box = fixtureContainer();
  const cleanups = [];
  const calls = { submissions: [], events: [], plans: [], saves: [], navigation: [] };
  const memory = config.memory || new Map();
  const app = {
    state: { profileVersion: 1, guestId: config.guest || 'fixture', userState: user },
    registerCleanup(handler) { cleanups.push(handler); },
    escapeHtml: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    renderMarkdown: text => text,
    navigate(path, params) { calls.navigation.push([path, copy(params)]); },
    async apiGet(path) {
      if (path === '/api/labs/diagnostic') return bank;
      if (path === '/api/curriculum') return { roadmap };
      throw Error('Unexpected read');
    },
    async apiPost(path, body) {
      assert.equal(path, '/api/user/practice');
      assert.equal(body.action, 'diagnosticDraft');
      calls.saves.push(copy(body.answers));
      if (config.draft) await config.draft();
      return { answers: body.answers };
    },
    async saveProgress(action, body) {
      if (action === 'selectPlan') {
        calls.plans.push(body.planId);
        if (config.plan) await config.plan();
        user.selectedPlanId = body.planId;
      } else {
        assert.equal(action, 'saveDiagnostic');
        calls.submissions.push(copy(body.result));
        if (config.submit) await config.submit();
        user.diagnosticDraft = null;
        user.diagnosticResult = { ...body.result, completedAt: 'fixture-finished' };
      }
      return { ok: true, userState: user };
    },
    async recordPractice(event) {
      calls.events.push(copy(event));
      return config.recordFailure ? null : { events: [] };
    }
  };
  const context = {
    App: app, LearningPlan: Plan, Views: {}, scrollTo() {}, addEventListener() {}, removeEventListener() {},
    sessionStorage: {
      getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value),
      removeItem: key => memory.delete(key)
    }
  };
  context.window = context;
  vm.runInNewContext(source, context);
  const load = params => context.Views.renderDiagnostic(box, params);
  await load(config.params);
  const fire = el => {
    assert.ok(el?.onclick, 'control missing or not bound');
    assert.equal(el.disabled, false);
    return el.onclick();
  };
  const options = idx => box.querySelectorAll('[data-opt-idx]')
    .filter(el => +el.dataset.qIdx === idx);
  const dispose = () => cleanups.splice(0).forEach(f => f());
  return {
    box, app, calls, memory, dispose, reload(params) { dispose(); return load(params); },
    options, letters: idx => options(idx).filter(el => +el.dataset.optIdx >= 0).map(el => +el.dataset.optIdx),
    choose: (i, value) => fire(options(i).find(el => +el.dataset.optIdx === value)),
    click: selector => fire(box.querySelector(selector))
  };
}

function choices(score) {
  return Object.fromEntries(questions.map((q, i) => [i, i < score ? q.answerIndex : -1]));
}

test('the 30 fixed question identities and answer slots retain a balanced skill mix', () => {
  assert.equal(questions.length, 30);
  assert.equal(questions.map(q => q.answerIndex).join(''), '120312031203210321031203120312');
  for (const dimension of Object.keys(Plan.dimensions)) assert.equal(questions.filter(q => q.dimension === dimension).length, 6);
  for (const [i, q] of questions.entries()) {
    assert.equal(q.id, 'diag_' + String(i + 1).padStart(2, '0'));
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.explanationZh && q.options[q.answerIndex]);
    assert.doesNotMatch(q.explanationZh, /选项[1234ABCD]|第\d项|满分|高分|必考|考官|[0-9]\.[05]分/);
  }
  for (let n = 0; n <= 30; n++) {
    const mappings = bank.bandMapping.filter(m => n >= m.minScore && n <= m.maxScore);
    assert.equal(mappings.length, 1);
    assert.equal(mappings[0].estimatedBand, '');
  }
});

test('a stable shuffled display maps choices to canonical indices and changes on a new round', async () => {
  const p = await studio();
  p.click('#toggle-exam-mode-btn');
  const orders = questions.map((q, i) => p.letters(i));
  const slots = questions.map((q, i) => orders[i].indexOf(q.answerIndex));
  for (const indices of orders) assert.deepEqual(indices.slice().sort(), [0, 1, 2, 3]);
  for (const n of [0, 1, 2, 3]) assert.ok([7, 8].includes(slots.filter(x => x === n).length));
  assert.ok(slots.filter((x, i) => x === [1, 2, 0, 3][i % 4]).length <= 12);
  for (let i = 0; i < 3; i++) p.choose(i, questions[i].answerIndex);
  await tick();
  await p.reload();
  p.click('#toggle-exam-mode-btn');
  assert.deepEqual(questions.map((q, i) => p.letters(i)), orders);
  for (let i = 3; i < 30; i++) p.choose(i, questions[i].answerIndex);
  await p.click('#submit-diag-btn');
  assert.deepEqual(p.calls.submissions[0].answers, choices(30));
  assert.equal(p.calls.events.length, 1);
  assert.ok(p.calls.events[0].items.every(item => item.correct));
  assert.deepEqual(p.calls.events[0].items.map(q => q.id), questions.map(q => q.id));
  assert.ok(!p.box.innerHTML.includes('预估'));
  p.click('#retake-diag-btn');
  p.click('#toggle-exam-mode-btn');
  assert.notDeepEqual(questions.map((q, i) => p.letters(i)), orders);
  p.dispose();
});

test('boundary scores select a learning stage without changing the active plan or estimating an exam score', async () => {
  for (const [score, stage] of [[0,0],[8,0],[9,1],[15,1],[16,2],[21,2],[22,3],[26,3],[27,4],[30,4]]) {
    const p = await studio({ diagnosticDraft: choices(score) });
    await p.click('#submit-diag-btn');
    const result = p.calls.submissions[0];
    assert.equal(result.score, score);
    assert.equal(result.skipped, 30 - score);
    assert.equal(result.recommendedStage, stage);
    assert.ok(!Object.hasOwn(result, 'estimatedBand'));
    assert.ok(!Object.hasOwn(result, 'recommendedPlanId'));
    assert.equal(p.calls.plans.length, 0);
    assert.doesNotMatch(p.box.innerHTML, /雅思 [0-9]|Band [0-9]|稳站|准 8|已达到/);
    assert.equal(Object.values(result.dimensions).reduce((n, d) => n + d.correct, 0), score);
    assert.equal(Object.values(result.tierBreakdown).reduce((n, d) => n + d.total, 0), 30);
    p.dispose();
  }
});

test('old reports discard score claims while retaining scores and original practice links', async () => {
  for (const old of [{ answers: choices(19) }, {}, { answers: choices(10) }]) {
    const p = await studio({ diagnosticResult: { ...old, score: 19, total: 30,
      estimatedBand: 'outdated estimate', prescription: 'outdated prescription' } });
    assert.match(p.box.innerHTML, />19<span> \/ 30/);
    assert.doesNotMatch(p.box.innerHTML, /outdated/);
    const buttons = p.box.querySelectorAll('[data-dimension]');
    assert.equal(buttons.length, 5);
    for (const button of buttons) {
      button.onclick();
      assert.deepEqual(p.calls.navigation.at(-1), ['practice', { dimension: button.dataset.dimension }]);
    }
    assert.equal(p.calls.events.length, 0);
    p.dispose();
  }
});

test('preview and failed activation leave the active plan unchanged', async () => {
  const user = { selectedPlanId: 'plan_9m_steady', diagnosticResult: { score: 3, total: 30, answers: choices(3) } };
  let offline = true;
  const p = await studio(user, { plan: () => { if (offline) throw Error('offline'); } });
  p.click('#go-study-plans-btn');
  assert.equal(p.calls.plans.length, 0);
  assert.ok(p.box.querySelector('[data-select-plan="plan_12m_solid"]'));
  assert.equal(p.box.querySelector('[data-select-plan="plan_9m_steady"]'), undefined);
  p.click('[data-preview-plan="plan_6m_intensive"]');
  assert.equal(p.calls.plans.length, 0);
  await p.click('[data-select-plan="plan_12m_solid"]');
  assert.equal(user.selectedPlanId, 'plan_9m_steady');
  assert.ok(p.box.querySelector('[data-select-plan="plan_12m_solid"]'));
  offline = false;
  await p.click('[data-select-plan="plan_12m_solid"]');
  assert.equal(user.selectedPlanId, 'plan_12m_solid');
  assert.equal(p.box.querySelector('[data-select-plan="plan_12m_solid"]'), undefined);
  await p.reload({ tab: 'plans' });
  assert.ok(p.box.querySelector('[data-select-plan="plan_9m_steady"]'));
  p.dispose();
});

test('a retake can visit the last report, plans and another route without clearing any answer', async () => {
  const user = { diagnosticResult: { score: 21, answers: choices(21) } };
  const p = await studio(user);
  p.click('#retake-diag-btn');
  p.choose(0, 2);
  p.choose(1, -1);
  p.click('#cancel-retake-btn');
  p.click('[data-diag-tab="plans"]');
  p.click('[data-diag-tab="test"]');
  p.click('#retake-diag-btn');
  await tick();
  assert.deepEqual(copy(user.diagnosticDraft), { 0: 2, 1: -1 });
  assert.ok(p.calls.saves.every(row => Object.keys(row).length));
  await p.reload();
  assert.ok(p.letters(2).length === 4);
  await p.click('#submit-diag-btn');
  assert.match(p.box.innerHTML, /还有 28 题未填/);
  assert.equal(p.calls.events.length + p.calls.submissions.length, 0);
  p.dispose();
});

test('rapid consecutive answers and queued submission always preserve the last choice', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const p = await studio({ diagnosticDraft: choices(29) }, { draft: () => wait });
  p.choose(0, -1);
  await tick();
  p.choose(1, 0);
  p.choose(2, 1);
  const saved = p.click('#submit-diag-btn');
  await tick();
  assert.equal(p.calls.submissions.length, 0);
  release();
  await saved;
  assert.equal(p.calls.saves.length, 2);
  const { answers } = p.calls.submissions[0];
  assert.equal(answers[0], -1);
  assert.equal(answers[1], 0);
  assert.equal(answers[2], 1);
  assert.equal(p.memory.size, 0);
  assert.equal(p.calls.events.length, 1);
  p.dispose();
});

test('a failed draft can survive reload and retry without appearing in a different profile', async () => {
  const memory = new Map();
  const offline = await studio({}, { memory, draft: () => { throw Error('offline'); } });
  offline.choose(0, 1);
  await tick();
  assert.equal(offline.box.querySelector('[data-retry-draft]').hidden, false);
  assert.equal(await offline.app.beforeProfileChange(), false);
  assert.equal(memory.size, 1);
  offline.dispose();
  const other = await studio({}, { guest: 'another-fixture', memory });
  assert.match(other.box.innerHTML, /已填 0 \/ 30/);
  other.dispose();
  const restored = await studio({}, { memory });
  assert.match(restored.box.innerHTML, /已填 1 \/ 30/);
  await restored.click('[data-retry-draft]');
  assert.deepEqual(restored.calls.saves.at(-1), { 0: 1 });
  assert.equal(memory.size, 0);
  restored.dispose();
});

test('a failed submission remains editable, and a separate log failure is visible', async () => {
  let fail = true;
  const p = await studio({ diagnosticDraft: choices(28) }, { submit: () => {
    if (fail) throw Error('offline');
  }, recordFailure: true });
  await p.click('#submit-diag-btn');
  assert.equal(p.calls.events.length, 0);
  assert.match(p.box.innerHTML, /作答已保留/);
  assert.ok(p.letters(0).length > 0);
  fail = false;
  await p.click('#submit-diag-btn');
  assert.equal(p.calls.events.length, 1);
  assert.match(p.box.innerHTML, /练习记录暂未同步/);
  assert.ok(p.box.querySelector('#retake-diag-btn'));
  p.dispose();
});

test('a pending retake survives a changed report while an acknowledged submission is not restored', async () => {
  const memory = new Map();
  const offline = await studio({}, { memory, draft: () => { throw Error('offline'); } });
  offline.choose(0, 0);
  await tick();
  offline.dispose();
  const latest = { score: 20, total: 30, answers: choices(20), completedAt: 'later' };
  const p = await studio({ diagnosticResult: latest }, { memory });
  assert.match(p.box.innerHTML, /已填 1 \/ 30/);
  assert.ok(p.box.querySelector('#cancel-retake-btn'));
  p.dispose();
  const cacheKey = [...memory.keys()][0];
  memory.set(cacheKey, JSON.stringify({ stamp: 'older', answers: choices(20) }));
  const acknowledged = await studio({ diagnosticResult: latest }, { memory });
  assert.ok(acknowledged.box.querySelector('#retake-diag-btn'));
  assert.equal(memory.size, 0);
  acknowledged.dispose();
});

test('a late draft acknowledgement cannot paint a different profile or overwrite its answers', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const page = await studio({}, { draft: () => wait });
  page.choose(0, 1);
  await tick();
  page.app.state.profileVersion++;
  page.app.state.userState = { diagnosticDraft: { 0: 2 } };
  page.dispose();
  release();
  await tick();
  assert.equal(page.app.state.userState.diagnosticDraft[0], 2);
  assert.equal(page.calls.events.length, 0);
});
