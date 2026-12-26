'use strict';

// Local, deterministic checks. No server, browser, speech engine or saved profiles required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { passages } = require('../data/labs/reading_mocks.json');
const { units } = require('../data/labs/listening_mocks.json');
const { sentences } = require('../data/labs/sentence_surgery.json');

function auditQuestions() {
  const ids = new Set();
  for (const unit of [...passages, ...units]) {
    assert.ok(unit.questions.length > 0);
    const visible = [unit.title, ...unit.questions.flatMap(q => [q.prompt, ...q.options])].join('\n').toLowerCase();
    let previousAnchor = 0;
    for (const [index, q] of unit.questions.entries()) {
      assert.equal(q.id, unit.id + '_q' + (index + 1));
      assert.ok(!ids.has(q.id), 'Duplicate ' + q.id);
      ids.add(q.id);
      assert.ok(q.prompt && q.answer && q.explanationZh && q.evidenceQuote, q.id);
      if (q.type === 'GAP') {
        assert.ok(!visible.includes(q.answer.toLowerCase()), 'Question text leaks ' + q.id);
        assert.ok(q.acceptedAnswers.some(a => a.toLowerCase() === q.answer.toLowerCase()), q.id);
        for (const answer of q.acceptedAnswers) {
          if (/ONE WORD ONLY/.test(q.prompt)) assert.match(answer, /^\S+$/, q.id);
          if (/NO MORE THAN TWO WORDS/.test(q.prompt)) assert.ok(answer.split(/\s+/).length <= 2, q.id);
          if (/ONE NUMBER ONLY/.test(q.prompt)) assert.match(answer, /^\d+$/, q.id);
          if (/\(TWO WORDS/.test(q.prompt)) assert.equal(answer.split(/\s+/).length, 2, q.id);
        }
      } else {
        assert.equal(q.options.filter(o => o === q.answer).length, 1, q.id);
        assert.equal(q.options.length, new Set(q.options).size, q.id);
      }
      if (unit.paragraphs) {
        const paragraph = unit.paragraphs.find(p => p.label === q.locateParagraph);
        assert.ok(paragraph, q.id);
        for (const part of q.evidenceQuote.split(/\s*(?:\.\.\.|…)\s*/)) {
          assert.ok(part.length >= 4 && paragraph.en.includes(part), 'Cannot highlight ' + q.id);
        }
        if (q.type === 'GAP') assert.ok(q.evidenceQuote.includes(q.answer), q.id);
      } else {
        assert.ok(q.trapNote && q.evidenceTurns.length, q.id);
        q.evidenceTurns.forEach((n, i, turns) => {
          assert.ok(Number.isInteger(n) && unit.transcript[n - 1], q.id);
          if (i) assert.equal(n, turns[i - 1] + 1, 'Non-contiguous replay ' + q.id);
        });
        const clip = q.evidenceTurns.map(n => unit.transcript[n - 1].en);
        const anchor = q.evidenceTurns.find(n => unit.transcript[n - 1].en.includes(q.evidenceQuote));
        assert.ok(anchor > previousAnchor, 'Out-of-order answer ' + q.id);
        previousAnchor = anchor;
        assert.ok(clip.some(turn => turn.includes(q.evidenceQuote)), 'Replay lacks evidence for ' + q.id);
        if (q.type === 'GAP') {
          const compact = text => text.toLowerCase().replace(/[\s-]/g, '');
          assert.ok(compact(q.evidenceQuote).includes(compact(q.answer)), 'Cannot find answer in ' + q.id);
        }
      }
    }
  }
  console.log('Checked ' + ids.size + ' prompts, answers and evidence links.');
}

auditQuestions();

function auditNorthbank(list, sizes) {
  const set = list.filter(unit => unit.setId === 'northbank-a');
  assert.deepEqual(set.map(unit => unit.questions.length), sizes);
  const questions = set.flatMap(unit => unit.questions);
  assert.equal(questions.length, 40);
  for (const [i, unit] of set.entries()) {
    assert.match(unit.sourceAttribution, /原创模拟/);
    assert.equal(unit.setPart, i + 1);
    assert.equal(unit.setSize, sizes.length);
    const blocks = unit.paragraphs || unit.transcript;
    assert.ok(blocks.every(block => block.en && block.zh));
    if (unit.paragraphs) {
      assert.ok(unit.paraphraseTable.length);
      for (const pair of unit.paraphraseTable) {
        assert.ok(blocks.some(p => p.en.includes(pair.inPassage)), pair.inPassage);
      }
    } else {
      assert.equal(unit.part, i + 1);
      assert.ok(blocks.every(turn => turn.speaker && turn.accent && turn.keySignal));
    }
    const headings = unit.questions.filter(q => q.type === 'HEADING');
    for (const q of headings) {
      assert.deepEqual(q.options, headings[0].options);
      assert.ok(headings.length < q.options.length);
    }
    assert.equal(new Set(headings.map(q => q.answer)).size, headings.length);
    for (const q of unit.questions.filter(q => q.usesPlan)) {
      const sites = unit.plan.rows.flat().filter(label => /^[A-D]$/.test(label));
      assert.deepEqual(q.options, sites.map(site => 'Site ' + site));
    }
  }
  const frequencies = [0, 0, 0, 0];
  for (const q of questions.filter(q => q.type === 'MCQ')) frequencies[q.options.indexOf(q.answer)]++;
  assert.ok(frequencies[0] > 0 && frequencies.every(n => n === frequencies[0]), 'Biased choice positions');
}

auditNorthbank(passages, [13, 13, 14]);
auditNorthbank(units, [10, 10, 10, 10]);

// Restrict this distribution check to the audited papers, leaving room for new exercise sets.
for (const [list, size] of [[passages, 9], [units, 10]]) {
  const frequencies = [0, 0, 0, 0];
  for (const q of list.slice(0, size).flatMap(u => u.questions).filter(q => q.type === 'MCQ')) {
    frequencies[q.options.indexOf(q.answer)]++;
  }
  assert.ok(Math.max(...frequencies) - Math.min(...frequencies) <= 1, 'Choice position imbalance');
}

// Tiny event fixture for the project's HTML strings. It deliberately does not model layout or audio quality.
function harness() {
  class Element {
    constructor(tag = 'main', attributes = '') {
      this.tag = tag;
      this.children = [];
      this.attributes = {};
      this.style = {};
      this.classList = { toggle() {} };
      for (const [, key, value] of attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
        this.attributes[key] = (value || '').replaceAll('&#39;', "'").replaceAll('&quot;', '"')
          .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
      }
      this.value = this.attributes.value || '';
      this.disabled = this.hasAttribute('disabled');
    }
    set innerHTML(html) {
      this.raw = html;
      this.children = [];
      const stack = [this];
      for (const [, closing, tag, attributes] of html.matchAll(/<(\/?)([\w-]+)\b([^>]*)>/g)) {
        if (closing) {
          assert.equal(stack.pop()?.tag, tag, 'Unbalanced HTML near ' + tag);
        } else {
          const child = new Element(tag, attributes);
          stack.at(-1).children.push(child);
          if (!/^(input|br|hr)$/.test(tag)) stack.push(child);
        }
      }
      assert.equal(stack.length, 1, 'Unclosed tag');
    }
    hasAttribute(key) { return key in this.attributes; }
    getAttribute(key) { return this.attributes[key] ?? null; }
    setAttribute(key, value) { this.attributes[key] = value; }
    addEventListener(name, handler) { this['on' + name] = handler; }
    click() { if (!this.disabled) this.onclick({ currentTarget: this, target: this }); }
    scrollIntoView() {}
    getBoundingClientRect() { return { top: 0, bottom: 0 }; }
    querySelector(selector) { return this.querySelectorAll(selector)[0]; }
    querySelectorAll(selector) {
      const found = [];
      const tests = selector.split(/,\s*/).map(s => {
        const [, attr, target] = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/) || [];
        if (attr) return el => el.hasAttribute(attr) && (!target || el.getAttribute(attr) === target);
        if (s.startsWith('#')) return el => el.attributes.id === s.slice(1);
        if (s.startsWith('.')) return el => (el.attributes.class || '').split(/\s+/).includes(s.split('.').at(-1));
        return el => el.tag === s;
      });
      function walk(node) {
        for (const child of node.children) {
          if (tests.some(test => test(child))) found.push(child);
          walk(child);
        }
      }
      walk(this);
      return found;
    }
  }
  const root = new Element();
  const cleanups = [], calls = [], clips = [], messages = [];
  const window = { speechSynthesis: {}, SpeechSynthesisUtterance() {}, confirm: () => true };
  const document = { getElementById: id => root.querySelector('#' + id) };
  const App = {
    state: {},
    registerCleanup: fn => cleanups.push(fn),
    hasAttempt: () => false,
    navigate(route, params) { this.lastNav = { route, ...params }; },
    apiGet: async url => ({
      '/api/labs/reading': { passages },
      '/api/labs/listening': { units },
      '/api/labs/sentence-surgery': { sentences }
    })[url],
    recordPractice: async payload => { calls.push(structuredClone(payload)); },
    toast: message => messages.push(message),
    stopSpeaking() {},
    speakSequence(turns, opts) {
      return {
        play() {
          clips.push(turns.map(turn => turn.en));
          opts.onStateChange({ status: 'playing' });
          for (let i = 0; i < turns.length; i++) {
            opts.onSegmentStart(i);
            if (!App.silent) opts.onSegmentEnd(i);
          }
          opts.onComplete();
        },
        stop() { opts.onStateChange({ status: 'stopped' }); }
      };
    }
  };
  window.App = App;
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../public/js/views_simulators.js'), 'utf8'),
    { window, document, App, console, setInterval, clearInterval });
  async function open(unit, reviewId, remaining) {
    while (cleanups.length) cleanups.pop()();
    const render = unit.paragraphs ? 'renderReading' : unit.transcript ? 'renderListening' : 'renderSentenceSurgery';
    await window.Views[render](root, { unitId: unit.id, reviewId, remaining });
  }
  function pick(selector) {
    const el = root.querySelector(selector);
    assert.ok(el, 'Missing ' + selector);
    return el;
  }
  function answer(q, value = q.answer) {
    const prefix = q.id.startsWith('read_') ? 'cd' : 'ls';
    if (q.type === 'GAP') {
      const input = pick(`[data-${prefix}-gap="${q.id}"]`);
      input.value = value;
      input.oninput();
    } else {
      const action = prefix === 'cd' ? 'data-cd-choice' : 'data-ls-mcq';
      const option = root.querySelectorAll(`[${action}="${q.id}"]`).find(el => el.getAttribute(`data-${prefix}-val`) === value);
      assert.ok(option, 'Unselectable choice ' + q.id);
      option.click();
    }
  }
  return { window, App, root, calls, clips, messages, pick, answer, open };
}

async function exerciseFlows() {
  const { window, App, root, calls, clips, pick, answer, open } = harness();
  for (const unit of [...passages, ...units]) {
    const listening = Boolean(unit.transcript);
    const skill = listening ? 'listening' : 'reading';
    await open(unit);
    assert.equal(root.querySelectorAll('.cd-question-card').length, unit.questions.length);
    assert.ok(!root.querySelector('#rx-result'));
    assert.doesNotMatch(root.raw, /预估|8\.5\s*分|标准答案/);
    const before = calls.length;
    pick('[data-rx-submit]').click();
    assert.equal(calls.length, before, 'Empty paper counted');
    if (listening) {
      assert.ok(!root.querySelector('#ls-transcript-pane'));
      assert.ok(!root.raw.includes(unit.scenario), 'Scenario shown before listening');
      assert.ok(!root.raw.includes(unit.transcript[0].en));
      answer(unit.questions[0]);
      pick('[data-rx-submit]').click();
      assert.equal(calls.length, before, 'Unplayed paper counted');
      pick('#ls-play-pause-btn').click();
      assert.deepEqual(clips.at(-1), unit.transcript.map(t => t.en));
    }
    for (const q of unit.questions) answer(q);
    const submit = pick('[data-rx-submit]');
    submit.click();
    submit.click();
    assert.equal(calls.length, before + 1, 'Double submission counted');
    const result = calls.at(-1);
    assert.equal(result.skill, skill);
    assert.equal(result.unitId, unit.id);
    assert.equal(result.retry, false);
    assert.deepEqual(result.items, unit.questions.map(q => ({ id: q.id, tag: q.type, correct: true })));
    assert.ok(root.querySelector('#rx-result'));
    assert.doesNotMatch(root.raw.match(/<section id="rx-result"[\s\S]*?<\/section>/)[0], /预估|Band [0-9]/);
    for (const q of unit.questions) {
      if (listening) {
        pick(`[data-ls-evidence="${q.id}"]`).click();
        assert.deepEqual(clips.at(-1), q.evidenceTurns.map(n => unit.transcript[n - 1].en));
        pick(`[data-ls-locate="${q.id}"]`).click();
        assert.ok(root.querySelector('.cd-evidence-hl'), 'Missing listening mark ' + q.id);
      } else {
        pick(`[data-cd-locate="${q.id}"]`).click();
        pick('#cd-active-evidence-mark');
        pick('#cd-back-question').click();
      }
    }
    pick('[data-rx-reset]').click();
    assert.equal(root.querySelectorAll('[aria-pressed="true"]').filter(b => b.hasAttribute('data-cd-choice') || b.hasAttribute('data-ls-mcq')).length, 0);
    if (listening) {
      assert.ok(!root.querySelector('#ls-transcript-pane'));
      pick('#ls-play-pause-btn').click();
    }
    for (const q of unit.questions) answer(q, q.type === 'GAP' ? 'wrong' : q.options.find(o => o !== q.answer));
    pick('[data-rx-submit]').click();
    assert.equal(calls.at(-1).retry, true);
    assert.ok(calls.at(-1).items.every(i => !i.correct), 'Incorrect answers passed');
    assert.equal(root.querySelectorAll('.is-wrong').length, unit.questions.length);
  }
  console.log('Checked full papers, locked submissions, replays, evidence navigation and resets.');

  for (const unit of [...passages, ...units]) {
    for (const q of unit.questions) {
      await open(unit, q.id);
      assert.equal(root.querySelectorAll('.cd-question-card').length, 1);
      assert.ok(root.raw.includes('单题重练'));
      assert.ok(!root.querySelector('.rx-review'));
      if (unit.transcript) {
        assert.ok(!root.querySelector('#ls-transcript-pane'));
        pick('#ls-play-pause-btn').click();
        assert.deepEqual(clips.at(-1), q.evidenceTurns.map(n => unit.transcript[n - 1].en));
      } else {
        assert.ok(!root.querySelector('#cd-bilingual-btn'));
        assert.ok(!root.querySelector('#cd-active-evidence-mark'));
      }
      const candidates = q.type === 'GAP' ? q.acceptedAnswers : q.options;
      for (const [i, value] of candidates.entries()) {
        if (i) {
          pick('[data-rx-reset]').click();
          if (unit.transcript) pick('#ls-play-pause-btn').click();
        }
        answer(q, q.type === 'GAP' ? ' ' + value.toUpperCase().replace(/ /g, '   ') + ' ' : value);
        pick('[data-rx-submit]').click();
        assert.equal(calls.at(-1).retry, true);
        assert.deepEqual(calls.at(-1).items, [{ id: q.id, tag: q.type, correct: q.type === 'GAP' || value === q.answer }], q.id);
      }
    }
  }
  console.log('Checked all single-question reviews, alternative spellings and distractors.');

  for (const [i, j, value] of [[1, 3, '-520'], [1, 3, '520 kg'], [1, 3, '5 20'], [1, 5, 'seed'],
    [1, 6, '14th of November'], [1, 7, 'a bank transfer'], [1, 8, 'FRE992-'], [2, 8, '£35'],
    [3, 2, 'rain water'], [4, 8, 'retrofit'], [5, 8, 'enzyme']]) {
    const unit = units[i - 1], q = unit.questions[j - 1];
    await open(unit, q.id);
    pick('#ls-play-pause-btn').click();
    answer(q, value);
    pick('[data-rx-submit]').click();
    assert.equal(calls.at(-1).items[0].correct, false, value);
  }
  await open(passages[0]);
  answer(passages[0].questions[0], 'FALSE');
  const before = calls.length;
  window.confirm = () => false;
  pick('#cd-submit-btn').click();
  assert.equal(calls.length, before, 'Cancelled partial attempt counted');
  window.confirm = () => true;
  pick('#cd-submit-btn').click();
  assert.equal(calls.at(-1).items.length, 1, 'Blank items credited');
  assert.equal(calls.at(-1).items[0].id, passages[0].questions[0].id);
  assert.equal(root.querySelectorAll('.cd-question-card').length, 1);
  assert.ok(!root.raw.includes(passages[0].questions[1].evidenceQuote));
  assert.ok(!root.querySelector('#cd-bilingual-btn'));
  pick('#cd-redo-btn').click();
  assert.equal(root.querySelectorAll('.cd-question-card').length, passages[0].questions.length - 1);
  assert.ok(!root.querySelector('[data-cd-choice="read_01_q1"]'));
  answer(passages[0].questions[1]);
  pick('#cd-submit-btn').click();
  assert.equal(calls.at(-1).items[0].id, passages[0].questions[1].id);
  assert.equal(calls.at(-1).retry, false);
  await open(units[0]);
  pick('#ls-play-pause-btn').click();
  answer(units[0].questions[0]);
  pick('#ls-submit-btn').click();
  assert.equal(root.querySelectorAll('[data-ls-turn]').length, units[0].questions[0].evidenceTurns.length);
  assert.ok(!root.querySelector('#ls-turn-14'));
  pick('#ls-reset-exam-btn').click();
  assert.ok(!root.querySelector('#ls-transcript-pane'));
  assert.equal(root.querySelectorAll('.cd-question-card').length, units[0].questions.length - 1);
  pick('#ls-play-pause-btn').click();
  answer(units[0].questions[1]);
  pick('#ls-submit-btn').click();
  assert.equal(calls.at(-1).items[0].id, units[0].questions[1].id);
  App.hasAttempt = () => true;
  await open(passages[0]);
  answer(passages[0].questions[0]);
  pick('#cd-submit-btn').click();
  assert.equal(calls.at(-1).retry, true, 'Prior attempt forgotten after navigation');
  App.hasAttempt = () => false;
  const count = calls.length;
  await open(passages[1]);
  pick('#cd-bilingual-btn').click();
  pick('#cd-bilingual-btn').click();
  answer(passages[1].questions[0]);
  pick('#cd-submit-btn').click();
  assert.equal(calls.length, count, 'Translation-assisted attempt counted');
  await open(units[1]);
  answer(units[1].questions[0]);
  App.silent = true;
  pick('#ls-play-pause-btn').click();
  pick('#ls-submit-btn').click();
  assert.equal(calls.length, count, 'Silent or failed synthesis counted');
  pick('#ls-study').click();
  pick('#ls-submit-btn').click();
  assert.equal(calls.length, count, 'Text-assisted attempt counted');
  App.silent = false;
  await open(units[0], 'missing-item');
  assert.ok(!root.querySelector('[data-rx-submit]'));
  console.log('Checked strict gaps, partial attempts, missing items and assisted study.');

  for (const list of [passages, units]) {
    const route = list === passages ? 'reading' : 'listening';
    const series = list.filter(u => u.setId === 'northbank-a');
    await open(list[0]);
    pick('[data-rx-start]').click();
    assert.deepEqual(App.lastNav, { route, unitId: series[0].id });
    for (const [index, unit] of series.entries()) {
      await open(unit);
      assert.ok(root.raw.includes(unit.setTitle));
      assert.equal(root.querySelectorAll('.rx-plan').length, unit.questions.filter(q => q.usesPlan).length);
      if (unit.transcript) pick('#ls-play-pause-btn').click();
      for (const q of unit.questions) answer(q);
      pick('[data-rx-submit]').click();
      if (index + 1 === series.length) assert.ok(!root.querySelector('[data-rx-next]'));
      else {
        pick('[data-rx-next]').click();
        assert.deepEqual(App.lastNav, { route, unitId: series[index + 1].id });
      }
    }
    const next = series[1];
    App.hasAttempt = (s, id, q) => s === route && (id === series[0].id || q === next.questions[0].id);
    await open(list[0]);
    pick('[data-rx-resume]').click();
    assert.deepEqual(App.lastNav, { route, unitId: next.id, remaining: 1 });
    await open(next, null, 1);
    assert.equal(root.querySelectorAll('.cd-question-card').length, next.questions.length - 1);
    assert.ok(!root.querySelector('#' + (next.transcript ? 'ls' : 'cd') + '-qcard-' + next.questions[0].id));
    await open(next, next.questions[0].id);
    assert.ok(!root.querySelector('[data-rx-next]'));
    assert.ok(!root.querySelector('.rx-series'));
    App.hasAttempt = () => false;
  }
  console.log('Checked series entry, progression, plan options, resume and isolated reviews.');

  for (const sentence of sentences) {
    const old = calls.length;
    await open(sentence, sentence.id);
    assert.ok(!root.querySelector('#ss-toggle-all'));
    const choice = pick(`[data-ss-opt="${sentence.checkQuestion.answerIndex}"]`);
    choice.click();
    choice.click();
    assert.equal(calls.length, old + 1);
    assert.equal(calls.at(-1).skill, 'sentence');
    assert.equal(calls.at(-1).retry, true);
    assert.deepEqual(calls.at(-1).items, [{ id: sentence.id, tag: '主干', correct: true }]);
    pick('#ss-retry').click();
    assert.ok(!root.querySelector('#ss-toggle-all'));
  }
  await open(sentences[0]);
  const n = calls.length;
  pick('#ss-toggle-all').click();
  pick('[data-ss-opt="0"]').click();
  assert.equal(calls.length, n, 'Assisted sentence counted');
  console.log('Checked ' + sentences.length + ' sentence reviews.');
}

async function audioPracticeFlows() {
  const { window, App, root, calls, clips, messages, pick, answer, open } = harness();
  const makeSequence = require('../public/js/listening_audio');
  const park = units.find(unit => unit.id === 'list_08');
  const lecture = units.find(unit => unit.id === 'list_10');
  const site = park.questions[3], torch = park.questions[6];
  const record = park.transcript[10];
  const device = window.speechSynthesis;
  const played = [];
  let media;
  window.Audio = function Audio() {};
  window.recordedSequence = (segments, options) => makeSequence(segments, options, () => {
    media = {
      pause() {}, load() {}, removeAttribute() { this.src = ''; },
      play() { played.push(this.src); return Promise.resolve(); }
    };
    return media;
  });
  function finish(n) {
    for (let i = 0; i < n; i++) {
      assert.equal(typeof media.onended, 'function', 'Unexpected end at segment ' + (i + 1));
      media.onended();
    }
    assert.equal(media.onended, null, 'Playback leaked into the next segment');
  }
  function type(text) {
    const input = pick('#ls-dictate-text');
    input.value = text;
    input.oninput();
  }
  function choose(value) {
    const select = pick('#ls-source');
    select.value = value;
    select.onchange({ target: select });
  }

  delete window.speechSynthesis;
  await window.Views.renderListening(root, {});
  assert.ok(root.raw.includes('直接练内置配音'));
  assert.equal(pick('[data-rx-current-audio]').getAttribute('data-rx-audio'), park.id);
  assert.ok(!root.querySelector('#ls-source'));
  pick('[data-rx-audio="list_10"]').click();
  assert.deepEqual(App.lastNav, { route: 'listening', unitId: lecture.id });
  await open(units[0]);
  assert.ok(pick('#ls-play-pause-btn').disabled);
  assert.ok(pick('#ls-submit-btn').disabled);
  pick('[data-rx-audio="list_08"]').click();
  assert.deepEqual(App.lastNav, { route: 'listening', unitId: park.id });

  // The review exercise should work with only HTML media, even on a machine with no voices.
  await open(park, torch.id);
  assert.ok(!root.querySelector('#ls-practice-toggle'));
  answer(torch, 'lamp');
  pick('#ls-play-pause-btn').click();
  assert.equal(media.src, record.audio);
  media.onerror();
  pick('#ls-submit-btn').click();
  assert.equal(calls.length, 0, 'Failed playback must not receive credit');
  pick('#ls-play-pause-btn').click();
  finish(1);
  pick('#ls-submit-btn').click();
  assert.equal(calls.length, 1);
  pick('#ls-practice-toggle').click();
  assert.ok(!root.querySelector('#ls-exam-pane'));
  assert.ok(!root.querySelector('#ls-transcript-pane'));
  const panel = pick('#ls-practice-panel');
  assert.ok(!panel.raw.includes('torch') && !panel.raw.includes(record.zh));
  assert.ok(!root.querySelector('[data-ls-scope="all"]'));
  const draft = record.en.replace('torch', 'lamp').replace('afternoon', 'afternoon <tag>');
  type(draft);
  assert.ok(pick('#ls-dictate-check').disabled, 'An answer without listening is insufficient');
  pick('#ls-dictate-play').click();
  pick('#ls-play-pause-btn').click();
  media.onended();
  assert.ok(pick('#ls-dictate-check').disabled, 'A paused turn did not finish');
  pick('#ls-play-pause-btn').click();
  finish(1);
  assert.ok(!pick('#ls-dictate-check').disabled);
  pick('#ls-dictate-check').click();
  assert.ok(panel.raw.includes('<mark>torch</mark>') && panel.raw.includes('<mark>lamp</mark>'));
  assert.ok(!panel.raw.includes('<tag>'), 'Unsafe text in the comparison');
  assert.equal(panel.querySelectorAll('mark').length, 3, 'A single edit shifted the rest of the text');
  pick('#ls-shadow').click();
  assert.equal(media.src, record.audio);
  finish(1);
  pick('#ls-dictate-reset').click();
  assert.equal(pick('#ls-dictate-text').value, '');
  pick('#ls-dictate-play').click();
  finish(1);
  type(' ... ');
  assert.ok(pick('#ls-dictate-check').disabled);
  type(record.en.toUpperCase().replace(/[.,]/g, '').replace(/'/g, '’'));
  pick('#ls-dictate-check').click();
  assert.ok(panel.raw.includes('词序和拼写一致'));
  pick('#ls-practice-toggle').click();
  assert.equal(calls.length, 1, 'Practice must never change the original result');
  assert.ok(!calls[0].items[0].correct);

  // Explicit device and bundled playback share speed controls. Old callbacks have no effect.
  window.speechSynthesis = device;
  await open(lecture);
  pick('[data-ls-rate="1.25"]').click();
  pick('#ls-play-pause-btn').click();
  assert.equal(media.src, lecture.transcript[0].audio);
  assert.equal(media.playbackRate, 1.25);
  const late = media.onended;
  choose('device');
  assert.equal(media.src, '');
  late();
  pick('#ls-replay-turn-btn').click();
  assert.deepEqual(clips.at(-1), [lecture.transcript[0].en]);
  choose('recorded');
  pick('#ls-play-pause-btn').click();
  media.onerror();
  assert.equal(pick('#ls-source').value, 'device');
  assert.ok(messages.at(-1).includes('设备朗读'));
  App.silent = true;
  pick('#ls-replay-turn-btn').click();
  assert.equal(pick('#ls-source').value, 'recorded');
  assert.ok(messages.at(-1).includes('内置配音'));
  App.silent = false;
  pick('#ls-play-pause-btn').click();
  assert.equal(media.playbackRate, 1.25);
  finish(lecture.transcript.length);

  // A partial submission exposes only completed questions, including non-adjacent turns.
  await open(park);
  pick('#ls-play-pause-btn').click();
  finish(park.transcript.length);
  answer(site);
  answer(torch, 'lamp');
  pick('#ls-submit-btn').click();
  assert.equal(calls.length, 2);
  pick('#ls-stop-btn').click();
  pick('#ls-play-pause-btn').click();
  finish(3);
  assert.deepEqual(played.slice(-3), [6, 7, 11].map(n => park.transcript[n - 1].audio));
  pick('#ls-practice-toggle').click();
  assert.ok(pick('#ls-practice-panel').raw.includes('第 11 段'));
  assert.ok(!root.querySelector('[data-ls-scope="all"]'));
  assert.ok(pick('#ls-prev-turn-btn').disabled && pick('#ls-next-turn-btn').disabled);
  type('Save my draft');
  pick('[data-ls-scope="answered"]').click();
  pick('#ls-dictate-prev').click();
  assert.ok(pick('#ls-practice-panel').raw.includes('第 7 段'));
  pick('#ls-play-pause-btn').click();
  assert.equal(media.src, park.transcript[6].audio);
  finish(1);
  pick('#ls-practice-toggle').click();
  pick('[data-ls-train="list_08_q7"]').click();
  assert.equal(pick('#ls-dictate-text').value, 'Save my draft');
  pick('#ls-practice-toggle').click();
  assert.equal(calls.length, 2);
  pick('#ls-reset-exam-btn').click();
  assert.ok(!root.querySelector('#ls-practice-toggle'));
  assert.ok(!root.raw.includes('Save my draft'));

  // A full submission also permits practising the unit's non-question introduction.
  await open(park);
  pick('#ls-play-pause-btn').click();
  finish(park.transcript.length);
  park.questions.forEach(q => answer(q));
  pick('#ls-submit-btn').click();
  pick('#ls-practice-toggle').click();
  pick('[data-ls-scope="all"]').click();
  pick('#ls-progress-track').onchange({ currentTarget: { value: '10' } });
  assert.equal(media.src, park.transcript[9].audio);
  finish(1);
  choose('device');
  pick('#ls-dictate-play').click();
  assert.deepEqual(clips.at(-1), [park.transcript[9].en]);
  assert.equal(calls.length, 3);
  console.log('Checked built-in audio, voice fallback, blind dictation, marked omissions and non-adjacent replay.');
}

exerciseFlows().then(audioPracticeFlows).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
