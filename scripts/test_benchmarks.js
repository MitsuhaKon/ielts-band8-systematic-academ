'use strict';

const assert = require('node:assert/strict');
const { updateBenchmarks } = require('../server/benchmarks');
const { mount, sources, practice, groupBySource, difference, valueLabel } = require('../public/js/benchmarks');
const today = '2028-03-03';
const endpoint = '/api/user/benchmarks';
const add = (overrides = {}) => ({
  action: 'add', source: 'paper', skill: 'reading', score: 28,
  focus: 'evidence', date: '2028-02-29', ...overrides
});
const update = (records, body) => updateBenchmarks(records, body, today);
const rejected = (body, records = []) =>
  assert.throws(() => update(records, body), err => err.statusCode === 400 && Boolean(err.publicMessage));

function testScores() {
  const base = Object.freeze(update(undefined, add()));
  assert.equal(base.length, 1);
  assert.deepEqual(Object.keys(base[0]).sort(), ['date', 'focus', 'id', 'score', 'skill', 'source']);
  for (const bad of [null, [], {}, { action: 'edit' }, { action: 'remove' }]) rejected(bad);
  for (const extra of [
    { score: -1 }, { score: 41 }, { score: 15.5 }, { score: '9' }, { score: null },
    { date: '2027-02-29' }, { date: '2028-02-30' }, { date: '2028-03-04' }, { date: '03/03/2028' },
    { source: 'teacher' }, { source: 'quiz' }, { skill: 'writing' },
    { focus: 'fluency' }, { focus: 'a note' }, { note: 'not stored' }, { id: 'new' }
  ]) rejected(add(extra));
  for (const score of [-0.5, 7.25, 9.5, NaN, Infinity]) rejected(add({ source: 'official', score }));
  for (const [source, info] of Object.entries(sources)) {
    for (const skill of info.skills) {
      for (const focus of ['', ...Object.keys(practice[skill])]) {
        for (const score of source === 'paper' ? [0, 40] : [0, 6.5, 9]) {
          const [row] = update([], add({ source, skill, score, focus }));
          assert.deepEqual([row.source, row.skill, row.score, row.focus], [source, skill, score, focus]);
        }
      }
    }
  }
  const newer = update(base, add({ date: today, score: 30 }));
  const both = update(newer, add({ date: '2028-02-12', score: 26 }));
  assert.equal(base.length, 1, 'no input mutation');
  assert.deepEqual(both.map(r => r.score), [30, 28, 26]);
  const other = update(both, add({ source: 'official', score: 7.5 }));
  const [paper, official] = groupBySource(other);
  assert.deepEqual([paper.length, official.length], [3, 1]);
  assert.equal(difference(paper[0], paper.at(-1)), '+4 题');
  assert.equal(difference(paper[0], official[0]), '—');
  assert.equal(difference(official[0], { ...official[0], score: 8 }), '−0.5 分');
  assert.equal(difference(official[0], { ...official[0], skill: 'writing' }), '—');
  assert.equal(difference(official[0], official[0]), '持平');
  assert.equal(valueLabel(paper[0]), '30 / 40');
  assert.equal(valueLabel(official[0]), '7.5 分');
  rejected(add({ score: 29 }), base);
  rejected(add({ action: 'edit', id: newer[0].id }), newer);
  rejected({ action: 'remove', id: base[0].id }, []);
  const edited = update(base, add({ action: 'edit', id: base[0].id, score: 31 }));
  assert.equal(edited[0].id, base[0].id);
  assert.equal(edited[0].score, 31);
  assert.equal(base[0].score, 28);
  assert.deepEqual(update(edited, { action: 'remove', id: edited[0].id }), []);
  let full = [];
  for (let i = 0; i < 100; i++) {
    const date = new Date(Date.UTC(2027, 0, i + 1)).toISOString().slice(0, 10);
    full = update(full, add({ date }));
  }
  rejected(add(), full);
  assert.equal(update(full, add({ action: 'edit', id: full[0].id })).length, 100);
  assert.equal(update(full, { action: 'remove', id: full[0].id }).length, 99);
}

// Minimal event fixture for the controls created by mount. No account, browser,
// microphone, network request or stored learner data is needed.
function panel() {
  const controls = new Map();
  return {
    isConnected: true,
    set innerHTML(html) {
      this.html = html;
      controls.clear();
      const make = (selector, attrs = {}) => controls.set(selector, { focus() {}, ...attrs });
      for (const name of ['add', 'view', 'cancel', 'message', 'practice']) {
        if (html.includes('data-bm-' + name)) make('[data-bm-' + name + ']');
      }
      for (const name of ['edit', 'remove']) {
        const rows = Array.from(html.matchAll(new RegExp(`data-bm-${name}="(\\d+)"`, 'g')), match => ({
          dataset: { [name === 'edit' ? 'bmEdit' : 'bmRemove']: match[1] }
        }));
        controls.set('[data-bm-' + name + ']', rows);
      }
      if (!html.includes('<form')) return;
      const elements = {};
      for (const [, name, body] of html.matchAll(/<select[^>]*name="(\w+)"[^>]*>([\s\S]*?)<\/select>/g)) {
        elements[name] = { name, value: body.match(/value="([^"]*)" selected/)?.[1] };
      }
      elements.date = { value: html.match(/name="date"[^>]*value="([^"]*)"/)?.[1] };
      elements.score = { valueAsNumber: Number(html.match(/name="score"[^>]*value="([^"]*)"/)?.[1]) };
      for (const key of Object.keys(elements)) make('[name="' + key + '"]');
      make('form', { elements });
    },
    set textContent(value) { this.innerHTML = value; },
    querySelector(selector) { return controls.get(selector); },
    querySelectorAll(selector) { return controls.get(selector) || []; }
  };
}

async function testMount() {
  let records = [];
  let posts = 0;
  let allowRemoval = false;
  const cleanups = [];
  const App = {
    state: { profileVersion: 1 },
    registerCleanup: callback => cleanups.push(callback),
    async apiGet(path) { assert.equal(path, endpoint); return { records, today }; },
    async apiPost(path, body) {
      assert.equal(path, endpoint);
      posts++;
      records = update(records, body);
      return { records, today };
    }
  };
  global.window = { App, confirm: () => allowRemoval };
  const el = panel();
  const control = name => el.querySelector('[data-bm-' + name + ']');
  const fields = () => el.querySelector('form').elements;
  const change = (name, value) => {
    const target = fields()[name];
    target.value = value;
    target.onchange({ target });
  };
  const submit = () => el.querySelector('form').onsubmit({ preventDefault() {} });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  await mount(el);
  assert.equal(posts, 0);
  control('add').onclick();
  change('source', 'teacher');
  assert.equal(fields().skill.value, 'writing');
  change('skill', 'speaking');
  assert.match(el.html, /step="0\.5"/);
  fields().score.valueAsNumber = 6.5;
  fields().focus.value = 'example';
  submit();
  submit();
  await tick();
  assert.equal(posts, 1);
  assert.equal(records[0].skill, 'speaking');
  assert.match(el.html, /6\.5 分/);
  assert.match(el.html, /展开细节/);
  control('edit')[0].onclick();
  fields().score.valueAsNumber = 7;
  submit();
  await tick();
  assert.equal(records.length, 1);
  assert.match(el.html, /7\.0 分/);
  control('remove')[0].onclick();
  assert.equal(records.length, 1);
  allowRemoval = true;
  control('remove')[0].onclick();
  await tick();
  assert.equal(records.length, 0);

  let finish;
  App.apiPost = () => new Promise(resolve => { finish = resolve; });
  control('add').onclick();
  fields().score.valueAsNumber = 39;
  submit();
  App.state.profileVersion++;
  cleanups.pop()();
  await mount(el);
  finish({ today, records: update([], add({ score: 39 })) });
  await tick();
  assert.doesNotMatch(el.html, /39 \/ 40/);
  assert.equal(el.inert, false);
  App.apiGet = () => new Promise(resolve => { finish = resolve; });
  const late = mount(el);
  App.state.profileVersion++;
  cleanups.pop()();
  finish({ today, records: update([], add()) });
  await late;
  assert.equal(el.html, '');
  delete global.window;
}

testScores();
testMount().then(() => {
  console.log('  OK: manual baselines, scores and dates, separate comparisons, corrections and delayed responses');
}).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
