'use strict';

// Run directly with node scripts/test_productive.js. No browser, microphone,
// network, account or persisted progress needed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { analyzeWriting, BUILTIN_AWL_WORDS } = require('../server/writing_analyzer');
const writing = require('../data/labs/writing_studio.json');
const speaking = require('../data/labs/speaking_bank.json');

const review = (text, promptId = 't2_01') => analyzeWriting({
  promptId, text, taskType: promptId.startsWith('t1_') ? 'task1' : 'task2', writingStudio: writing
});
const eligible = 'Robots now take over repetitive work in factories. I think software can also save time for nurses because it files routine forms for them.';
const revision = eligible + ' But a clerk who only enters data could lose a job when a machine takes over.';

test('each prompt has a useful example, task-specific checks and exact evidence spans', () => {
  for (const prompt of writing.task1Prompts.concat(writing.task2Prompts)) {
    const text = '  \n' + prompt.modelEssays.band85.text;
    const report = review(text, prompt.id);
    const { assessment, scores, dimensions } = report;
    assert.equal(assessment.sample, true);
    assert.equal(assessment.allowPractice, false);
    assert.equal(assessment.checks.length, 3);
    assert.ok(assessment.example.length > 60);
    assert.match(assessment.disclaimer, /不预测雅思/);
    assert.equal(assessment.issues.some(issue => issue.code === 'topic'), false, prompt.id);
    for (const { evidence } of [...assessment.checks, ...assessment.issues]) {
      if (evidence) assert.equal(evidence.text, text.slice(evidence.index, evidence.index + evidence.text.length));
    }
    assert.deepEqual(Object.keys(dimensions), ['tr', 'cc', 'lr', 'gra']);
    if (prompt.id === 't2_01') assert.ok(scores.overall >= 7.5);
  }
});

test('repeated paraphrase padding, word lists, memorised templates, copied questions and mismatched essays cannot score highly', () => {
  const prompts = writing.task2Prompts;
  const examples = [
    [revision.repeat(8), 'repeat'],
    [Array.from(BUILTIN_AWL_WORDS).join(' '), 'wordlist'],
    [prompts[0].promptEn, 'question'],
    ['Every coin has two sides. With the development of science and technology, AI is everywhere. This essay will discuss two views.\n' + prompts[0].modelEssays.band85.text, 'template'],
    [prompts[4].modelEssays.band85.text, 'model']
  ];
  for (const [text, code] of examples) {
    const result = review(text);
    assert.ok(result.scores.overall <= 5, code);
    assert.ok(result.assessment.issues.some(i => i.code === code), code);
    assert.equal(result.assessment.allowPractice, false, code);
  }
  for (const text of ['', '啊啊啊', '1992, 3000', 'AI']) {
    const result = review(text);
    assert.ok(Object.values(result.scores).every(Number.isFinite));
    assert.equal(result.assessment.allowPractice, false);
  }
  const repeatedStart = Array.from(BUILTIN_AWL_WORDS).slice(0, 60)
    .map(word => 'AI should bring ' + word + ' to workers.').join(' ');
  assert.ok(review(repeatedStart).assessment.issues.some(i => i.code === 'opening'));
  assert.equal(review(repeatedStart).assessment.allowPractice, false);
  assert.equal(review(eligible).assessment.allowPractice, true);
  assert.equal(review(eligible, 't2_10').assessment.allowPractice, false);
  assert.ok(review(eligible).assessment.checks[1].evidence === null);
  assert.ok(review(revision).assessment.checks[1].evidence);
});

test('chart feedback distinguishes measurements, a process and a map', () => {
  const unitIssue = value => review('In IT, staff saved ' + value + ' hours per week.', 't1_06')
    .assessment.issues.some(issue => issue.code === 'unit');
  assert.equal(unitIssue(68), true);
  assert.equal(unitIssue(6.8), false);
  const process = review('Used bottles are collected. The flakes are washed and turned into new products.', 't1_04');
  assert.ok(process.assessment.checks.every(c => c.evidence));
  assert.ok(!process.nextStepActionPlan.join('').includes('百分比'));
  assert.ok(review('The lighthouse remained unchanged in the south.', 't1_05').assessment.checks[2].evidence);
  assert.equal(review('Short draft.', 'free_task2').assessment.checks.length, 0);
});

test('grammar cues include matching text and targeted corrections', () => {
  const text = 'Although AI is useful, but many people is worried. There are many workers think that they can to keep their jobs.';
  const report = review(text);
  for (const type of ['agreement', 'modal', 'double_conjunction', 'chinglish_existential']) {
    const warning = report.accuracyWarnings.find(item => item.type === type);
    assert.ok(warning && warning.suggestion && text.includes(warning.matchedText), type);
  }
  assert.equal(review('People is afraid of automation.').accuracyWarnings[0].rewrite, 'People are afraid of automation');
  assert.ok(!review('There have recently been changes.').accuracyWarnings.some(w => w.type === 'chinglish_there_have'));
});

// Tiny event harness for this view's actual handlers. It supports only the
// id, class and data attributes used by the studio. It does not test layout.
const source = fs.readFileSync(require.resolve('../public/js/views_simulators.js'), 'utf8');
const unescape = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function element(attrs = {}) {
  const handlers = new Map();
  const dataset = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith('data-')) dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  return {
    attrs, style: {}, dataset, value: attrs.value || '', classList: { toggle() {} },
    addEventListener(name, fn) { handlers.set(name, fn); },
    removeEventListener(name) { handlers.delete(name); },
    getAttribute(name) { return attrs[name]; },
    setAttribute(name, value) { attrs[name] = value; },
    fire(name, value) {
      if (value !== undefined) this.value = value;
      const listener = handlers.get(name);
      assert.ok(listener, 'unbound event ' + name + ' on ' + JSON.stringify(attrs));
      return listener({ target: this, currentTarget: this, type: name });
    },
    setSelectionRange(start, end) { this.selection = [start, end]; },
    focus() {}, scrollIntoView() {}, pause() {}
  };
}

async function studio(params, options = {}) {
  let html;
  let nodes;
  let cleanup;
  let time = 0;
  let sequence = 0;
  const timers = new Map();
  const records = [];
  const saves = [];
  const requests = [];
  const alerts = [];
  const urls = new Set();
  const document = element();
  Object.defineProperty(document, 'innerHTML', {
    get() { return html; },
    set(value) {
      html = value;
      nodes = [];
      for (const match of html.matchAll(/<([a-z0-9]+)\b([^>]+)>/gi)) {
        const attrs = {};
        for (const [, key, val] of match[2].matchAll(/([a-z0-9-]+)="([^"]*)"/gi)) attrs[key] = unescape(val);
        const el = element(attrs);
        if (match[1] === 'textarea') {
          const start = match.index + match[0].length;
          el.value = unescape(html.slice(start, html.indexOf('</textarea>', start)));
        }
        nodes.push(el);
      }
    }
  });
  document.querySelectorAll = selector => nodes.filter(({ attrs }) => {
    if (selector[0] === '#') return attrs.id === selector.slice(1);
    if (selector[0] === '.') return (attrs.class || '').split(/\s+/).includes(selector.slice(1));
    const match = selector.match(/^(?:input)?\[([a-z0-9-]+)(?:="([^"]+)")?\]$/);
    return match && match[1] in attrs && (match[2] === undefined || match[2] === attrs[match[1]]);
  });
  document.querySelector = selector => document.querySelectorAll(selector)[0];
  document.getElementById = id => document.querySelector('#' + id);
  const App = {
    state: { userState: { essayDrafts: options.drafts || {} } },
    registerCleanup(fn) { cleanup = fn; },
    async apiGet(path) { return path.endsWith('writing') ? writing : speaking; },
    async apiPost(path, body) {
      assert.equal(path, '/api/writing/analyze');
      requests.push(body);
      return options.analyze ? options.analyze(body) : analyzeWriting(body);
    },
    async saveProgress(action, body) { saves.push({ action, body }); return {}; },
    async recordPractice(item) { records.push(item); },
    toast(text) { alerts.push(text); },
    stopSpeaking() {}
  };
  const context = {
    ...element(), App, document, navigator: options.navigator || {}, MediaRecorder: options.Recorder,
    Date: { now: () => time }, confirm: () => options.confirm !== false,
    setTimeout: fn => timers.set(++sequence, fn) && sequence,
    setInterval: fn => timers.set(++sequence, fn) && sequence,
    clearInterval: id => timers.delete(id), clearTimeout: id => timers.delete(id),
    Blob, URL: {
      createObjectURL(blob) {
        assert.ok(blob.size);
        const url = 'blob:example-' + (++sequence);
        urls.add(url);
        return url;
      },
      revokeObjectURL: url => urls.delete(url)
    }
  };
  context.window = context;
  vm.runInNewContext(source, context);
  await context.Views.renderWritingSpeaking(document, params);
  const get = selector => {
    const node = document.querySelector(selector);
    assert.ok(node, 'missing ' + selector);
    return node;
  };
  return {
    document, get, records, saves, requests, alerts, urls,
    click: id => get('#' + id).fire('click'),
    tick(seconds) { time += seconds * 1000; for (const tick of [...timers.values()]) tick(); },
    cleanup() { cleanup(); assert.equal(timers.size, 0); assert.equal(urls.size, 0); }
  };
}

test('draft → review → rewrite keeps the original, ignores duplicate credit, isolates demonstrations', async () => {
  const page = await studio({ unitId: 't2_01' }, { confirm: false });
  page.get('#wr-essay-textarea').fire('input', eligible);
  await page.click('wr-analyze-btn');
  assert.equal(page.records.length, 1);
  assert.equal(page.records[0].retry, false);
  assert.equal(page.requests[0].firstDraft, eligible);
  page.get('[data-wr-revise]').fire('click');
  assert.ok(page.get('#wr-essay-textarea').selection);
  assert.match(page.get('#wr-rewrite-target').textContent, /本次目标/);
  const revised = revision + ' <b>example</b>';
  page.get('#wr-essay-textarea').fire('input', revised);
  assert.equal(page.get('#wr-stale').hidden, false);
  await page.click('wr-analyze-btn');
  assert.equal(page.records.length, 2);
  assert.equal(page.records[1].retry, true);
  assert.equal(page.requests[1].firstDraft, eligible);
  assert.ok(page.document.innerHTML.includes('prod-diff'));
  assert.ok(!page.document.innerHTML.includes('<b>example</b>'));
  await page.click('wr-analyze-btn');
  page.click('wr-demo-85-btn');
  await page.click('wr-analyze-btn');
  assert.equal(page.requests.at(-1).preview, true);
  assert.equal(page.records.length, 2);
  page.click('wr-exit-demo');
  assert.equal(page.get('#wr-essay-textarea').value, revised);
  page.click('wr-clear-draft-btn');
  assert.equal(page.get('#wr-essay-textarea').value, revised);
  assert.ok(!JSON.stringify(page.records).includes('nurses'));
  page.cleanup();
});

test('saved first draft compares after navigation and edits flush on switching prompts', async () => {
  const page = await studio({ unitId: 't2_01' }, { drafts: { t2_01: { firstDraft: eligible, text: revision } } });
  await page.click('wr-analyze-btn');
  assert.equal(page.requests.length, 2);
  assert.equal(page.requests[1].preview, true);
  assert.equal(page.requests[1].text, eligible);
  assert.ok(page.document.innerHTML.includes('题目线索'));
  page.get('#wr-essay-textarea').fire('input', revision + ' Another edit.');
  page.get('#wr-prompt-select').fire('change', 't2_02');
  await Promise.resolve();
  assert.equal(page.saves[0].body.promptId, 't2_01');
  assert.ok(page.saves[0].body.text.endsWith('Another edit.'));
  assert.equal(page.saves[0].body.firstDraft, eligible);
  page.cleanup();
});

test('late responses cannot overwrite a newer topic', async () => {
  let resolve;
  const page = await studio({ unitId: 't2_01' }, { analyze: () => new Promise(done => { resolve = done; }) });
  page.get('#wr-essay-textarea').fire('input', eligible);
  const response = page.click('wr-analyze-btn');
  await Promise.resolve();
  page.get('#wr-prompt-select').fire('change', 't2_02');
  resolve(review(eligible));
  await response;
  assert.equal(page.records.length, 0);
  assert.ok(!page.document.querySelector('#wr-report'));
  assert.equal(page.get('#wr-essay-textarea').value, '');
  page.cleanup();
});

test('task 1 routes and all speaking prompts, translations and reference answers are populated', async () => {
  for (const prompt of writing.task1Prompts) {
    const page = await studio({ unitId: prompt.id });
    assert.ok(page.document.innerHTML.includes(prompt.chartData.title.replace(/&/g, '&amp;')));
    page.cleanup();
  }
  const page = await studio({ unitId: 'ts_01' });
  for (const [idx, topic] of speaking.topicSets.entries()) {
    page.get('#sp-topic-select').fire('change', idx);
    const html = unescape(page.document.innerHTML);
    assert.ok(html.includes(topic.part2.cueCardPrompt));
    for (const point of topic.part2.bulletPoints) assert.ok(html.includes(point));
    for (const item of [...topic.part1, topic.part2, ...topic.part3]) {
      assert.ok(html.includes(item.band65En));
      assert.ok(html.includes(item.band80En));
      assert.ok(html.includes(item.band80Zh));
    }
  }
  page.cleanup();
});

function evaluateFirst(page) {
  page.get('[name="sp-focus"]').fire('change');
  page.get('#sp-observation').fire('input', 'private observation');
  page.click('sp-save-review');
}

function evaluateSecond(page) {
  page.get('[name="sp-rating"]').fire('change');
  page.get('#sp-observation').fire('input', 'private follow-up');
  page.click('sp-save-review');
}

test('timer-only practice requires a real answer, an observation, a targeted retry and self-assessment', async () => {
  const page = await studio({ tab: 'speaking', unitId: 'ts_03' });
  assert.equal(page.document.querySelector('#sp-rec-start-btn'), undefined);
  page.click('sp-start-speak-btn');
  page.click('sp-rec-stop-btn');
  assert.equal(page.records.length, 0);
  page.click('sp-redo');
  page.click('sp-start-prep-btn');
  page.tick(60);
  page.tick(120);
  page.click('sp-save-review');
  assert.equal(page.records.length, 0);
  evaluateFirst(page);
  assert.equal(page.records[0].seconds, 120);
  assert.equal(page.records[0].unitId, 'ts_03');
  assert.equal(page.records[0].retry, false);
  assert.ok(page.document.innerHTML.includes('private observation'));
  page.click('sp-start-speak-btn');
  page.tick(42);
  page.click('sp-rec-stop-btn');
  evaluateSecond(page);
  assert.equal(page.records.length, 2);
  assert.equal(page.records[1].retry, true);
  assert.equal(page.records[1].seconds, 42);
  assert.ok(!JSON.stringify(page.records).includes('private'));
  assert.equal(page.saves.length + page.requests.length, 0);
  page.click('sp-next');
  assert.ok(!page.document.innerHTML.includes('private'));
  for (const [key, limit] of [['1-0', 30], ['3-0', 60]]) {
    page.get('#sp-item-select').fire('change', key);
    page.click('sp-start-speak-btn');
    page.tick(limit);
    evaluateFirst(page);
    assert.equal(page.records.at(-1).seconds, limit);
    assert.equal(page.records.at(-1).tag, 'Part ' + key[0] + ' · 第 1 题');
  }
  page.cleanup();
});

test('home deep links reopen the chosen part and question within a topic', async () => {
  const page = await studio({ unitId: 'ts_08', tag: 'Part 3 · 第 2 题' });
  const card = unescape(page.document.innerHTML.split('class="card card-body mt-md prod-models"')[0]);
  assert.ok(card.includes(speaking.topicSets[7].part3[1].q));
  page.cleanup();
});

function microphone() {
  let active = 0;
  const grant = () => {
    active++;
    let stopped = false;
    const track = { stop() { if (!stopped) active--; stopped = true; } };
    return { getTracks: () => [track] };
  };
  class Recorder {
    constructor() { this.mimeType = 'audio/mp4'; }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      queueMicrotask(() => {
        this.ondataavailable({ data: new Blob(['local recording']) });
        this.onstop();
      });
    }
  }
  return { Recorder, grant, active: () => active, navigator: { mediaDevices: { getUserMedia: async () => grant() } } };
}

test('two local recordings can be compared, neither is uploaded, and navigation releases both URLs', async () => {
  const mic = microphone();
  const page = await studio({ tab: 'speaking' }, mic);
  for (let i = 0; i < 2; i++) {
    await page.click('sp-rec-start-btn');
    assert.equal(mic.active(), 1);
    page.tick(i ? 18 : 120);
    if (i) page.click('sp-rec-stop-btn');
    await Promise.resolve();
    assert.equal(mic.active(), 0);
    assert.equal(page.urls.size, i + 1);
    assert.ok(page.document.innerHTML.includes('.m4a'));
    const evaluate = i ? evaluateSecond : evaluateFirst;
    evaluate(page);
    assert.equal(page.records.length, i, 'listen before submitting');
    page.get('[data-sp-audio="' + i + '"]').fire('ended');
    evaluate(page);
  }
  assert.equal(page.records.length, 2);
  assert.ok(!/blob:|private|local recording/.test(JSON.stringify(page.records)));
  assert.equal(page.saves.length + page.requests.length, 0);
  page.get('#sp-topic-select').fire('change', 4);
  assert.equal(page.urls.size, 0);
  page.cleanup();
});

test('denied and delayed permission, hidden tabs and interrupted recordings release all tracks', async () => {
  const mic = microphone();
  mic.navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('denied'));
  const denied = await studio({ tab: 'speaking' }, mic);
  await denied.click('sp-rec-start-btn');
  assert.ok(denied.document.innerHTML.includes('未获授权'));
  denied.click('sp-start-speak-btn');
  denied.cleanup();
  let release;
  mic.navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { release = resolve; });
  const delayed = await studio({ tab: 'speaking' }, mic);
  const request = delayed.click('sp-rec-start-btn');
  delayed.cleanup();
  release(mic.grant());
  await request;
  assert.equal(mic.active(), 0);
  assert.equal(delayed.urls.size, 0);
  const live = microphone();
  for (const hide of [false, true]) {
    const page = await studio({ tab: 'speaking' }, live);
    await page.click('sp-rec-start-btn');
    page.tick(12);
    if (hide) {
      page.document.hidden = true;
      page.document.fire('visibilitychange');
      await Promise.resolve();
      assert.equal(page.urls.size, 1);
    }
    page.cleanup();
    await Promise.resolve();
    assert.equal(live.active(), 0);
    assert.equal(page.urls.size, 0);
  }
});

test('all 48 model essays meet the length target and match their teaching labels', () => {
  for (const prompt of writing.task1Prompts.concat(writing.task2Prompts)) {
    const chart = !!prompt.chartData;
    const models = Object.values(prompt.modelEssays);
    assert.deepEqual(models.map(m => m.score), chart ? [6, 7.5, 8.5] : [6, 7, 8.5]);
    for (const model of models) {
      const words = model.text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
      assert.ok(words.length >= (chart ? 150 : 250), prompt.id + ' ' + model.score);
      assert.ok(model.critiqueZh && !/满分|必拿|稳拿|考官/.test(model.critiqueZh));
    }
    const sample = review(models[2].text, prompt.id);
    assert.equal(sample.accuracyWarnings.length, 0, prompt.id);
    assert.ok(models[0].text.includes(prompt.revisionExercise.source));
    for (const field of ['goal', 'check', 'example', 'why']) assert.ok(prompt.revisionExercise[field].length > 6);
    assert.equal(prompt.revisionExercise.score, undefined);
    if (!chart) {
      for (const name of ['trNote', 'ccNote', 'lrNote', 'graNote']) assert.ok(models[2][name]);
    }
  }
  for (const item of writing.chinglishUpgrades) {
    assert.ok(item.replacements.length && item.band8Example && item.explanation);
    assert.doesNotMatch(item.explanation, /考官|满分|提分|8\.0/);
  }
  assert.ok(review('In my opinion, a lack of time can be a problem.').upgradeSuggestions
    .some(s => s.ruleLowBand === 'lack of' && s.explanation.includes('名词')));
  assert.ok(!review('The proportion of older people is rising.').accuracyWarnings.some(w => w.type === 'agreement'));
});

test('the short writing drill is separate from the essay, gates the annotated answer and records only a self-review', async () => {
  const page = await studio({ unitId: 't2_01', mode: 'rewrite' }, { drafts: { t2_01: { text: 'Unfinished personal essay.' } } });
  const exercise = writing.task2Prompts[0].revisionExercise;
  assert.ok(unescape(page.document.innerHTML).includes(exercise.source));
  assert.ok(!unescape(page.document.innerHTML).includes(exercise.example));
  const field = page.get('#wr-short-text');
  for (const invalid of ['', exercise.source, exercise.example, 'training and work '.repeat(10)]) {
    field.fire('input', invalid);
    page.click('wr-short-compare');
    assert.ok(!unescape(page.document.innerHTML).includes(exercise.why));
  }
  field.fire('input', eligible);
  page.tick(240);
  assert.equal(page.get('#wr-short-clock').textContent, '00:00');
  page.click('wr-short-compare');
  assert.ok(unescape(page.document.innerHTML).includes(exercise.example));
  assert.equal(page.records.length, 0);
  page.get('[data-wr-rate="again"]').fire('click');
  assert.equal(page.records[0].tag, 'Task 2 · 改写');
  assert.equal(page.records[0].retry, false);
  page.click('wr-short-again');
  assert.ok(!unescape(page.document.innerHTML).includes(exercise.why));
  page.get('#wr-short-text').fire('input', revision);
  page.click('wr-short-compare');
  page.get('[data-wr-rate="yes"]').fire('click');
  assert.equal(page.records.length, 2);
  assert.equal(page.records[1].retry, true);
  assert.ok(!JSON.stringify(page.records).includes('nurses'));
  page.get('[data-wr-mode="full"]').fire('click');
  assert.equal(page.get('#wr-essay-textarea').value, 'Unfinished personal essay.');
  assert.equal(page.saves.length + page.requests.length, 0);
  page.cleanup();
});

test('short writing keeps independent scratch work and pauses the clock when changing questions', async () => {
  const page = await studio({ unitId: 't1_06', tag: 'Task 1 · 改写' });
  assert.ok(page.document.innerHTML.includes('查看原始数值和单位'));
  page.get('#wr-short-text').fire('input', 'Keep this detail.');
  page.tick(20);
  page.get('#wr-prompt-select').fire('change', 't1_04');
  page.tick(25);
  assert.equal(page.get('#wr-short-text').value, '');
  assert.ok(page.document.innerHTML.includes('闭环循环流程'));
  page.get('#wr-prompt-select').fire('change', 't1_06');
  assert.equal(page.get('#wr-short-text').value, 'Keep this detail.');
  assert.ok(page.document.innerHTML.includes('03:40'));
  page.cleanup();
});

test('all 15 transfer pairs use distinct live prompts, hold back B and show the example only after self-review', async () => {
  for (const [index, topic] of speaking.topicSets.entries()) {
    const second = speaking.topicSets.find(t => t.id === topic.transfer.targetId);
    assert.ok(second && second.id !== topic.id);
    const params = index % 2 ? { mode: 'transfer' } : { tag: 'Part 2 · 迁移' };
    const page = await studio({ unitId: topic.id, ...params });
    assert.ok(unescape(page.document.innerHTML).includes(topic.part2.cueCardPrompt));
    assert.ok(!unescape(page.document.innerHTML).includes(second.part2.cueCardPrompt));
    assert.ok(!page.document.querySelector('#sp-start-prep-btn'));
    page.get('#sp-p2-scratchpad').fire('input', 'private scratchpad');
    page.click('sp-start-speak-btn');
    page.tick(45);
    page.get('#sp-observation').fire('input', 'private detail');
    page.click('sp-save-review');
    assert.ok(unescape(page.document.innerHTML).includes(second.part2.cueCardPrompt));
    assert.equal(page.get('#sp-p2-scratchpad').value, '');
    assert.ok(!unescape(page.document.innerHTML).includes(topic.transfer.first));
    page.click('sp-start-speak-btn');
    page.tick(45);
    page.get('[name="sp-rating"]').fire('change');
    page.get('#sp-observation').fire('input', 'private detail');
    page.click('sp-save-review');
    assert.equal(page.records.length, 1, 'B needs a different observation');
    page.get('#sp-observation').fire('input', 'another private detail');
    page.click('sp-save-review');
    assert.ok(unescape(page.document.innerHTML).includes(topic.transfer.why));
    assert.equal(page.records.length, 2);
    assert.equal(page.records[0].seconds, 45);
    assert.equal(page.records[1].unitId, topic.id);
    assert.equal(page.records[1].tag, 'Part 2 · 迁移');
    assert.equal(page.records[1].retry, true);
    assert.ok(!JSON.stringify(page.records).includes('private'));
    assert.equal(page.requests.length + page.saves.length, 0);
    page.click('sp-reset');
    assert.ok(unescape(page.document.innerHTML).includes(topic.part2.cueCardPrompt));
    page.cleanup();
  }
});

test('transfer review reuses the local recorder and releases both takes on a new pair', async () => {
  const mic = microphone();
  const page = await studio({ unitId: 'ts_01', mode: 'transfer' }, mic);
  for (const i of [0, 1]) {
    await page.click('sp-rec-start-btn');
    page.tick(45);
    await Promise.resolve();
    assert.equal(page.urls.size, i + 1);
    assert.equal(mic.active(), 0);
    if (i) page.get('[name="sp-rating"]').fire('change');
    page.get('#sp-observation').fire('input', 'local detail ' + i);
    page.get('[data-sp-audio="' + i + '"]').fire('ended');
    page.click('sp-save-review');
  }
  page.click('sp-next');
  assert.equal(page.urls.size, 0);
  assert.ok(unescape(page.document.innerHTML).includes(speaking.topicSets[1].part2.cueCardPrompt));
  page.cleanup();
});
