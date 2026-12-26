'use strict';

// All HTTP checks use a disposable copy with an empty learner store.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { buildReviewQueue, reviewCard, isDue } = require('../server/fsrs');
const root = path.resolve(__dirname, '..');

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
    for (const rel of ['server', 'data/vocab', 'data/vocab_catalog.json', 'data/synonyms_master.json']) {
      fs.cpSync(path.join(root, rel), path.join(dir, rel), { recursive: true });
    }
    ({ server } = require(path.join(dir, 'server', 'index.js')));
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/vocab/`;
    async function call(route, body, expected = 200) {
      const r = await fetch(base + route, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', 'X-IELTS-Guest-ID': 'guest_99999888887777' },
        body: body && JSON.stringify(body)
      });
      assert.equal(r.status, expected, 'Unexpected HTTP status for ' + route);
      return r.json();
    }
    const bookId = 'stage0_highschool';
    const request = `review-queue?bookId=${bookId}&limit=5&newLimit=1`;
    const first = await call(request);
    assert.equal(first.queue.length, 1);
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
  await testApi();
  console.log('Vocabulary scheduling and review API checks passed.');
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
