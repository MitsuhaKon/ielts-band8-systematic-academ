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
    for (const q of unit.questions) {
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
