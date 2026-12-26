'use strict';

// All HTTP checks use a disposable copy with an empty learner store.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { buildReviewQueue, reviewCard, isDue } = require('../server/fsrs');
const {
  normalizeBookStats, makeRecallPrompt, checkSpelling,
  answerForms, enqueueRetry, buildCharDiffHtml, makeContrastPool, shuffleOptions, checkSentenceUse
} = require('../public/js/views_vocab');
const root = path.resolve(__dirname, '..');

function testRecall() {
  for (const [typed, target] of [
    ['  Analyse  ', 'analyze'], ['ORGANIZATION', 'organisation'], ['traveller', 'traveler'],
    ['Blue, green.', 'blue,green'], ['I’m ready!', "I'm ready."], ['driving license', 'driving licence/license'],
    ['host family', 'homestay/host family'], ['account  for', 'account for'], ['accuse somebody of something', 'accuse sb. of sth.'],
    ['cafe', 'café'], ['checkbook', 'chequebook'], ['practice', 'practise'],
    ['organisation', 'organization'], ['traveling', 'travelling'], ['driving licence', 'driving license'],
    ['4.5%', '4.5%'], ['renewal', 'renew ( al )'], ['ＦＬＡＶＯＵＲ', 'flavor'], ['side gate', 'side entrance/gate']
  ]) {
    assert.equal(checkSpelling(typed, target).grade, 'good', typed);
    assert.equal(checkSpelling(typed, target, true).grade, 'hard');
    assert.equal(checkSpelling(typed, target, true).independent, false);
  }
  for (const [typed, target] of [
    ['for', 'four'], ['its', "it's"], ['teacher', 'teachers'], ['4.5%', '45%'],
    ['3 14', '3.14'], ['book case', 'bookcase'], ['advice', 'advise'],
    ['affect', 'effect'], ['price', 'prize'], ['...', 'context'], ['', 'analysis'],
    ['cheque', 'check'], ['tyre', 'tire'], ['practice', 'practices'], ['practise', 'practice']
  ]) {
    assert.equal(checkSpelling(typed, target).grade, 'again', typed);
  }
  assert.ok(buildCharDiffHtml('realy', 'really').includes('diff-miss'));
  assert.ok(buildCharDiffHtml('efffect', 'effect').includes('diff-err'));
  const deck = ['first', 'second', 'third', 'fourth', 'fifth'].map(word => ({ word }));
  assert.equal(enqueueRetry(deck, 0, deck[0]), true);
  assert.equal(deck[4].word, 'first');
  assert.equal(deck[4].practiceOnly, true);
  assert.equal(enqueueRetry(deck, 4, deck[4]), false);
  assert.equal(enqueueRetry(deck, 5, deck[5]), false);
  const stats = normalizeBookStats({ wordCount: 100, progress: {
    learningCount: 2, reviewCount: 3, masteredCount: 4, newCount: 91, dueCount: 7
  } });
  assert.equal(stats.learning, 5);
  assert.equal(stats.pct, 9);
  assert.equal(checkSentenceUse('We analyse the data.', 'analyze').used, true);
  assert.equal(checkSentenceUse('I disagree with him.', 'agree').used, false);
  assert.equal(checkSentenceUse('It was a blackout.', 'blackout', ['It was a blackout.']).notes.length, 1);
  assert.ok(checkSentenceUse('We will go to abroad.', 'abroad').notes.length);
  assert.ok(checkSentenceUse('Schools can access to books.', 'access').notes.length);
}

function testContexts() {
  const bank = require('../data/vocab_contexts.json');
  const available = new Set();
  let count = 0;
  for (const book of require('../data/vocab_catalog.json').books) {
    for (const entry of require(path.join(root, book.file))) {
      count++;
      const word = entry.word.trim().toLowerCase();
      const contexts = bank[word];
      if (contexts) available.add(word);
      for (const repeat of [false, true]) {
        const cue = makeRecallPrompt({ ...entry, contexts, _requeued: repeat });
        assert.ok(cue.zh || cue.en, 'Missing cue: ' + entry.id);
        const target = cue.target.toLowerCase();
        assert.ok(!cue.en.toLowerCase().includes(target), 'Unmasked answer: ' + entry.id);
        assert.ok(!cue.zh.toLowerCase().includes(target), 'Translated answer: ' + entry.id);
        const [primary] = answerForms(cue.target);
        assert.ok(checkSpelling(primary, cue.target).independent, 'Unusable target: ' + entry.id);
      }
    }
  }
  assert.ok(available.size >= 100);
  for (const [word, pair] of Object.entries(bank)) {
    assert.ok(available.has(word), 'Orphaned context: ' + word);
    assert.equal(pair.length, 2);
    assert.notEqual(pair[0].en, pair[1].en);
    for (const row of pair) {
      assert.equal(row.en.split('___').length, 2);
      assert.ok(row.zh && row.note);
    }
    const first = makeRecallPrompt({ word, contexts: pair });
    const later = makeRecallPrompt({ word, contexts: pair, fsrs: { reps: 1 } });
    assert.notEqual(first.en, later.en);
    const { task, example, focus } = pair[0].use;
    assert.ok(task && example && focus);
    assert.deepEqual(checkSentenceUse(example, word), { used: true, notes: [] }, word);
  }
  console.log(`Checked both prompts for ${count} entries and ${available.size} curated context pairs.`);
}

function testParaphrases() {
  const { contrastSets, wordPairs } = require('../data/paraphrase_drills.json');
  const { groups } = require('../data/synonyms_master.json');
  assert.deepEqual(new Set(groups.map(row => row.id)), new Set(wordPairs.map(row => row.id)));
  const questions = [...contrastSets, ...wordPairs];
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
  for (const q of questions) {
    assert.ok(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.options.length);
    assert.equal(q.options.length, 3);
    assert.equal(new Set(q.options.map(o => String(o.text || o).toLowerCase().trim())).size, 3);
    if (q.frame) {
      assert.equal(q.frame.split('___').length, 2);
      assert.ok(q.word && q.note && q.options.every(o => typeof o === 'string' && o.trim()));
    } else {
      assert.ok(q.stem && q.tag && q.options.every(o => o.text && o.why));
    }
    for (let n = 0; n < 4; n++) {
      const shuffled = shuffleOptions(q);
      assert.equal(shuffled.options[shuffled.answerIndex], q.options[q.answerIndex]);
    }
  }
  const interleaved = makeContrastPool(contrastSets);
  assert.deepEqual(new Set(interleaved), new Set(contrastSets));
  assert.equal(new Set(interleaved.slice(0, 10).map(q => q.tag)).size, 10);
  console.log(`Validated ${contrastSets.length} paraphrase items and ${wordPairs.length} lexical substitutions.`);
}

function testSchedule() {
  const nowMs = new Date(2026, 8, 14, 12).getTime();
  const minutes = 60000;
  const dueLater = reviewCard(null, 'again', nowMs).record;
  assert.equal(isDue(dueLater, nowMs + 15 * minutes - 1), false);
  assert.equal(isDue(dueLater, nowMs + 15 * minutes), true);
  const recalled = reviewCard(dueLater, 'good', nowMs + 15 * minutes).record;
  assert.equal(recalled.firstReviewedAt, dueLater.firstReviewedAt);
  assert.equal(recalled.intervalDays, 1);
  const progress = {
    otherbook: reviewCard(null, 'good', nowMs - minutes).record,
    later: dueLater,
    earlier: reviewCard(null, 'again', nowMs - 60 * minutes).record,
    overdue: reviewCard(null, 'good', nowMs - 2 * 86400000).record
  };
  const words = ['fresh', 'Fresh ', 'later', 'earlier', 'overdue', 'extra'].map(word => ({ word }));
  const queue = opts => buildReviewQueue(words, progress, { limit: 10, nowMs, ...opts });
  const keys = opts => queue(opts).cards.map(row => row.item.word);
  assert.deepEqual(keys({ limit: 1 }), ['overdue']);
  assert.deepEqual(keys({ newLimit: 0 }), ['overdue', 'earlier']);
  assert.deepEqual(keys({ newLimit: 4 }), ['overdue', 'earlier', 'fresh']);
  assert.deepEqual(keys({}), ['overdue', 'earlier', 'fresh', 'extra']);
  assert.equal(queue({}).stats.introducedToday, 3);
  assert.equal(queue({}).stats.unseenTotal, 2);
  assert.equal(queue({}).stats.nextReviewAt, dueLater.nextReviewAt);
  const notebook = queue({ allowExtra: true, newLimit: 3 });
  assert.equal(notebook.cards.at(-1).item.word, 'later');
  assert.equal(notebook.cards.at(-1).practiceOnly, true);
  assert.equal(notebook.stats.practiceIncluded, 1);
  assert.equal(queue({ nowMs: new Date(2026, 8, 15).getTime() }).stats.introducedToday, 0);
  let record = null;
  for (let i = 0; i < 20; i++) record = reviewCard(record, 'easy', record?.nextReviewAt || nowMs).record;
  assert.equal(record.intervalDays, 365);
}

async function testApi() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ielts-recall-'));
  let server;
  try {
    for (const rel of [
      'server', 'data/checkpoints.json', 'data/vocab', 'data/vocab_catalog.json', 'data/vocab_contexts.json',
      'data/synonyms_master.json', 'data/paraphrase_drills.json'
    ]) {
      fs.cpSync(path.join(root, rel), path.join(dir, rel), { recursive: true });
    }
    ({ server } = require(path.join(dir, 'server', 'index.js')));
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/`;
    async function call(route, body, expected = 200) {
      const r = await fetch(base + (route === 'synonyms' ? route : 'vocab/' + route), {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', 'X-IELTS-Guest-ID': 'guest_99999888887777' },
        body: body && JSON.stringify(body)
      });
      assert.equal(r.status, expected, 'Unexpected HTTP status for ' + route);
      return r.json();
    }
    const bookId = 'stage0_highschool';
    const synonyms = await call('synonyms');
    assert.equal(synonyms.groups.length, synonyms.wordPairs.length);
    assert.equal(synonyms.contrastSets.length, require('../data/paraphrase_drills.json').contrastSets.length);
    const request = `review-queue?bookId=${bookId}&limit=5&newLimit=1`;
    const first = await call(request);
    assert.equal(first.queue.length, 1);
    assert.equal(first.queue[0].contexts.length, 2);
    const transfer = await call('review-queue?bookId=_contexts&limit=10');
    assert.equal(transfer.queue.length, 10);
    assert.ok(transfer.queue.every(item => item.contexts.length === 2));
    const corpus = await call('review-queue?bookId=stage3_wanglu_corpus&limit=200');
    assert.equal(new Set(corpus.queue.map(r => r.word.toLowerCase())).size, 200);
    const { word } = first.queue[0];
    const payload = { bookId, word, grade: 'again', lastReviewedAt: null };
    const result = await call('review', payload);
    assert.equal(result.applied, true);
    assert.equal(result.record.lapses, 1);
    assert.equal(result.isMistake, true);
    const duplicate = await call('review', { ...payload, grade: 'easy' });
    assert.equal(duplicate.applied, false);
    assert.deepEqual(duplicate.record, result.record);
    const early = await call('review', { word, bookId, grade: 'good' });
    assert.equal(early.applied, false);
    assert.equal((await call(request)).queue.length, 0);
    assert.equal((await call('review-queue?bookId=_all&newLimit=0')).queue.length, 0);
    assert.equal((await call('review-queue?bookId=stage1_cet4&newLimit=1')).queue.length, 0);
    const drill = await call('review-queue?bookId=_mistakes&drill=1');
    assert.equal(drill.queue[0].practiceOnly, true);
    assert.equal(drill.queue[0].word, word);
    await call('review', { ...payload, grade: 'unknown' }, 400);
    const legacy = await call(`review-queue?bookId=${bookId}&limit=5`);
    assert.equal(legacy.queue.length, 5);
    assert.ok(legacy.queue.every(item => item.word !== word));
  } finally {
    if (server?.listening) {
      await new Promise(resolve => {
        server.close(resolve);
        server.closeIdleConnections?.();
      });
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  testSchedule();
  testRecall();
  testContexts();
  testParaphrases();
  await testApi();
  console.log('Vocabulary scheduling and review API checks passed.');
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
