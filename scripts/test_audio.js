'use strict';

const assert = require('node:assert/strict');
const makeSequence = require('../public/js/listening_audio');
const { units } = require('../data/labs/listening_mocks.json');

for (const unit of units.filter(unit => unit.transcript.some(t => t.audio))) {
  assert.equal(unit.transcript.length, 16);
  const player = { load() {}, removeAttribute() {}, play() { return Promise.resolve(); }, pause() {} };
  const ended = [], started = [];
  let complete = false, failure = false;
  const controller = makeSequence(unit.transcript, {
    rate: 1.25,
    onSegmentStart(i) { started.push(i); },
    onSegmentEnd(i) { ended.push(i); },
    onComplete() { complete = true; },
    onFailure() { failure = true; }
  }, () => player);
  controller.play(0);
  assert.equal(player.playbackRate, 1.25);
  controller.pause();
  player.onended();
  assert.deepEqual(ended, []);
  controller.setRate(0.8);
  controller.resume();
  for (let i = 0; i < unit.transcript.length; i++) {
    assert.equal(player.src, unit.transcript[i].audio);
    assert.equal(player.playbackRate, 0.8);
    player.onended();
  }
  assert.deepEqual(ended, started);
  assert.equal(ended.length, 16);
  assert.ok(complete);
  controller.play(4);
  const stale = player.onended;
  controller.stop();
  stale();
  assert.equal(ended.length, 16);
  controller.play(5);
  player.onerror();
  assert.ok(failure);
  assert.equal(ended.length, 16, 'Failed audio cannot count as heard');
}

console.log('  OK: playback order, rate, pause, resume, error handling and navigation cleanup');
