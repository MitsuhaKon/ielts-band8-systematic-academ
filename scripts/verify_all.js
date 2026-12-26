'use strict';

/**
 * End-to-End Automated Verification Suite for IELTS 8.0 Systematic Local Platform
 * Verifies:
 *   1. All 13 GitHub Open-Source Vocabulary Books + Catalog + Synonyms + Sources
 *   2. All 6 Curriculum Stages (Stage 0 -> Stage 5) + Roadmap
 *   3. All 6 Interactive Lab & Exam Datasets (Diagnostic, Sentence Surgery, Reading, Listening, Writing, Speaking)
 *   4. All Frontend Assets & JS Syntax
 *   5. Live HTTP REST API Smoke Tests across every endpoint
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

const os = require('os');
const { execFileSync } = require('child_process');
const SOURCE = path.resolve(__dirname, '..');
let ROOT;

// Exercise the current working files, including uncommitted changes. Never import
// the application's live storage or remove directories from the source tree.
function prepareFixture() {
  for (const rel of ['public', 'server', 'scripts', 'data/vocab', 'data/curriculum', 'data/labs']) {
    fs.cpSync(path.join(SOURCE, rel), path.join(ROOT, rel), {
      recursive: true,
      filter: src => !fs.lstatSync(src).isSymbolicLink()
    });
  }
  for (const file of ['github_sources.json', 'vocab_catalog.json', 'synonyms_master.json', 'vocab_contexts.json', 'practice_sets.json', 'paraphrase_drills.json', 'checkpoints.json']) {
    if (!fs.existsSync(path.join(SOURCE, 'data', file))) continue;
    fs.copyFileSync(path.join(SOURCE, 'data', file), path.join(ROOT, 'data', file));
  }
  for (const rel of ['public/js', 'server']) {
    for (const file of fs.readdirSync(path.join(ROOT, rel)).filter(f => f.endsWith('.js'))) {
      execFileSync(process.execPath, ['--check', path.join(ROOT, rel, file)]);
    }
  }
  const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
  const assets = [...html.matchAll(/(?:href|src)="(\/(?:js|css)\/[^"?]+)(?:\?v=([\w.-]+))?"/g)];
  assert(assets.length >= 6 && assets.every(([,file,v]) => v && fs.existsSync(path.join(ROOT, 'public', file))), 'All local CSS and JS must exist and be versioned');
  assert(new Set(assets.map(match => match[2])).size === 1, 'Asset versions must match');
}


function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

function loadJson(relPath) {
  const full = path.join(ROOT, relPath);
  assert(fs.existsSync(full), `Missing file: ${relPath}`);
  const raw = fs.readFileSync(full, 'utf8');
  assert(raw.trim().length > 10, `Empty file: ${relPath}`);
  return JSON.parse(raw.charCodeAt(0) === 0xFEFF ? raw.slice(1) : raw);
}

function httpRequest(port, method, urlPath, bodyObj = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), 'utf8') : null;
    const headers = Object.assign(
      {},
      payload ? { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': payload.length } : {},
      extraHeaders
    );
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: urlPath,
        method,
        headers
      },
      res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch (_) {
            /* non-json static asset */
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function main() {
  console.log('=== [1/5] Verifying GitHub Open-Source Vocabulary & Synonym Datasets ===');
  const sources = loadJson('data/github_sources.json');
  assert(Array.isArray(sources.repositories) && sources.repositories.length >= 6, 'github_sources.json repositories >= 6');

  const catalog = loadJson('data/vocab_catalog.json');
  assert(Array.isArray(catalog.books) && catalog.books.length === 13, 'vocab_catalog.json must list 13 books');

  let totalWords = 0;
  for (const b of catalog.books) {
    const arr = loadJson(b.file || `data/vocab/${b.id}.json`);
    assert(Array.isArray(arr) && arr.length > 100, `Book ${b.id} has too few entries`);
    totalWords += arr.length;
  }
  const synonyms = loadJson('data/synonyms_master.json');
  assert(Array.isArray(synonyms.groups) && synonyms.groups.length >= 100, 'synonyms_master.json >= 100 groups');
  console.log(`  OK: 13 Wordbooks (${totalWords} total entries) + ${synonyms.groups.length} Synonym Chains verified.`);

  console.log('=== [2/5] Verifying 6-Stage Systematic Curriculum (Stage 0 -> Stage 5) ===');
  const roadmap = loadJson('data/curriculum/roadmap.json');
  assert(Array.isArray(roadmap.stages) && roadmap.stages.length === 6, 'roadmap.json must have 6 stages');
  assert(Array.isArray(roadmap.studyPlans) && roadmap.studyPlans.length >= 3, 'roadmap.json must have >= 3 studyPlans');

  const choices = [0,0,0,0];
  const questionIds = new Set();
  let totalLessons = 0;
  let totalQuizzes = 0;
  for (const st of roadmap.stages) {
    const stageData = loadJson(`data/curriculum/${st.file}`);
    assert(Array.isArray(stageData.modules) && stageData.modules.length >= 1, `${st.file} missing modules`);
    for (const mod of stageData.modules) {
      assert(Array.isArray(mod.lessons) && mod.lessons.length >= 1, `${st.file} module ${mod.moduleId} missing lessons`);
      for (const les of mod.lessons) {
        totalLessons++;
        assert(les.lessonId && les.title && Array.isArray(les.sections) && les.sections.length >= 1, `Invalid lesson in ${st.file}`);
        assert(Array.isArray(les.quiz) && les.quiz.length >= 1, `Missing quiz in ${les.lessonId}`);
        const drill = les.application;
        assert(drill && drill.goal && drill.model && drill.checks.length === 2, 'Missing practical task in ' + les.lessonId);
        for (const q of les.quiz) {
          assert(q.qId && !questionIds.has(q.qId) && new Set(q.options).size === 4 && q.options[q.answerIndex] && q.explanation,
            'Invalid or duplicate quiz question in ' + les.lessonId);
          choices[q.answerIndex]++;
          questionIds.add(q.qId);
        }
        totalQuizzes += les.quiz.length;
      }
    }
  }
  console.log(`  OK: 6 Curriculum Stages (${totalLessons} deep lessons, ${totalQuizzes} checkpoint quiz items) verified.`);

  assert(choices.every(n => n / totalQuizzes >= 0.17 && n / totalQuizzes <= 0.33), 'Quiz answer position bias');
  console.log('  OK: Practical tasks and quiz references. Answer position counts ' + choices.join(' / '));

  console.log('=== [3/5] Verifying Interactive Labs & Exam Simulators ===');
  const diag = loadJson('data/labs/diagnostic_test.json');
  assert(Array.isArray(diag.questions) && diag.questions.length >= 25, 'diagnostic_test >= 25 questions');
  const surgery = loadJson('data/labs/sentence_surgery.json');
  assert(Array.isArray(surgery.sentences) && surgery.sentences.length >= 20, 'sentence_surgery >= 20 sentences');
  const reading = loadJson('data/labs/reading_mocks.json');
  assert(Array.isArray(reading.passages) && reading.passages.length >= 5, 'reading_mocks >= 5 passages');
  const listening = loadJson('data/labs/listening_mocks.json');
  assert(Array.isArray(listening.units) && listening.units.length >= 5, 'listening_mocks >= 5 units');
  const writing = loadJson('data/labs/writing_studio.json');
  assert(Array.isArray(writing.task1Prompts) && writing.task1Prompts.length >= 6, 'writing_studio >= 6 task1Prompts');
  assert(Array.isArray(writing.task2Prompts) && writing.task2Prompts.length >= 10, 'writing_studio >= 10 task2Prompts');
  assert(Array.isArray(writing.chinglishUpgrades) && writing.chinglishUpgrades.length >= 50, 'writing_studio >= 50 chinglishUpgrades');
  const speaking = loadJson('data/labs/speaking_bank.json');
  assert(Array.isArray(speaking.storyAnchors) && speaking.storyAnchors.length >= 8, 'speaking_bank >= 8 storyAnchors');
  assert(Array.isArray(speaking.topicSets) && speaking.topicSets.length >= 12, 'speaking_bank >= 12 topicSets');
  console.log('  OK: All 6 Labs (Diagnostic, Sentence Surgery, Reading, Listening, Writing, Speaking) verified.');

  console.log('=== [4/5] Live HTTP Server & REST API Smoke Tests ===');
  const { startServer, server } = require(path.join(ROOT, 'server/index.js'));
  await startServer(0, '127.0.0.1');
  const testPort = server.address().port;

  try {
    const htmlRes = await httpRequest(testPort, 'GET', '/');
    assert(htmlRes.status === 200 && htmlRes.text.includes('IELTS 8.0'), 'GET / failed');

    assert(htmlRes.headers['x-content-type-options'] === 'nosniff', 'Static page response headers');
    assert(htmlRes.headers['content-security-policy'].includes("script-src 'self'"), 'Script policy');
    const audio = listening.units.flatMap(unit => unit.transcript.map(t => t.audio).filter(Boolean));
    assert(audio.length === 32 && new Set(audio).size === audio.length, 'Recorded turns must be distinct');
    for (const url of audio) {
      const head = await httpRequest(testPort, 'HEAD', url);
      assert(head.status === 200 && head.headers['content-type'] === 'audio/mpeg' &&
        Number(head.headers['content-length']) > 20000, 'Missing recorded segment ' + url);
    }
    const excerpt = await httpRequest(testPort, 'GET', audio[0], null, { Range: 'bytes=0-99' });
    assert(excerpt.status === 206 && Number(excerpt.headers['content-length']) === 100, 'Partial audio playback');
    console.log('  OK: 32 built-in audio segments and byte-range playback');

    const endpoints = [
      '/api/overview',
      '/api/sources',
      '/api/curriculum',
      '/api/curriculum/stage/0',
      '/api/curriculum/stage/3',
      '/api/curriculum/stage/4',
      '/api/vocab/catalog',
      '/api/vocab/book/stage0_highschool?page=1&pageSize=10',
      '/api/vocab/review-queue?bookId=stage0_highschool&limit=10',
      '/api/vocab/lookup?word=pivotal',
      '/api/synonyms',
      '/api/labs/diagnostic',
      '/api/labs/sentence-surgery',
      '/api/labs/reading',
      '/api/labs/listening',
      '/api/labs/writing',
      '/api/labs/speaking',
      '/api/user/state'
    ];

    for (const ep of endpoints) {
      const r = await httpRequest(testPort, 'GET', ep);
      assert(r.status === 200 && r.json !== null, `Endpoint ${ep} failed with status ${r.status}`);
    }

    const analyzeRes = await httpRequest(testPort, 'POST', '/api/writing/analyze', {
      taskType: 'task2',
      promptId: 't2_01',
      text: writing.task2Prompts[0].modelEssays.band85.text
    });
    assert(analyzeRes.status === 200 && analyzeRes.json && analyzeRes.json.scores && analyzeRes.json.scores.overall >= 7.5,
      `Writing analyzer expected >= 7.5 on Band 8.5 essay, got ${JSON.stringify(analyzeRes.json && analyzeRes.json.scores)}`);

    console.log(`  OK: All ${endpoints.length + 2} live HTTP & REST API checks passed! (Band 8.5 model essay scored ${analyzeRes.json.scores.overall})`);

    console.log('=== [5/5] Multi-User Passcode Auth & Progress Isolation Tests ===');
    const userA = await httpRequest(testPort, 'POST', '/api/auth/login', { nickname: '测试学员张三', passcode: 'pass1234' });
    assert(userA.status === 200 && userA.json && userA.json.token, 'User A registration failed');

    const userB = await httpRequest(testPort, 'POST', '/api/auth/login', { nickname: '测试学员李四', passcode: 'pass5678' });
    assert(userB.status === 200 && userB.json && userB.json.token, 'User B registration failed');

    const wrongPass = await httpRequest(testPort, 'POST', '/api/auth/login', { nickname: '测试学员张三', passcode: 'wrong0000' });
    assert(wrongPass.status === 401, `Expected 401 on wrong passcode, got ${wrongPass.status}`);

    // User A completes a lesson and stars a word
    await httpRequest(
      testPort,
      'POST',
      '/api/user/progress',
      { action: 'completeLesson', lessonId: 's0_m1_l1', quizScore: 100 },
      { 'X-IELTS-Token': userA.json.token }
    );
    await httpRequest(
      testPort,
      'POST',
      '/api/vocab/notebook',
      { word: 'paramount', listType: 'starred', action: 'add' },
      { 'X-IELTS-Token': userA.json.token }
    );

    const ovA = await httpRequest(testPort, 'GET', '/api/overview', null, { 'X-IELTS-Token': userA.json.token });
    const ovB = await httpRequest(testPort, 'GET', '/api/overview', null, { 'X-IELTS-Token': userB.json.token });

    assert(ovA.json.stats.completedLessonsCount === 1 && ovA.json.stats.notebookCount === 1, 'User A isolated progress not saved');
    assert(ovB.json.stats.completedLessonsCount === 0 && ovB.json.stats.notebookCount === 0, 'User B leaked User A progress!');
    const guest = { 'X-IELTS-Guest-Id': 'guest_52c9300c4830e4d1dd22f39a' };
    const save = await httpRequest(testPort, 'POST', '/api/user/progress',
      { action: 'saveEssayDraft', promptId: 't2_01', text: 'my draft', firstDraft: 'first' }, guest);
    assert(save.status === 200, 'Guest draft');
    const demo = await httpRequest(testPort, 'POST', '/api/writing/analyze', {
      taskType: 'task2', promptId: 't2_01', text: writing.task2Prompts[0].modelEssays.band85.text, preview: true
    }, guest);
    const stored = await httpRequest(testPort, 'GET', '/api/user/state', null, guest);
    assert(demo.status === 200 && stored.json.essayDrafts.t2_01.text === 'my draft' &&
      stored.json.essayDrafts.t2_01.firstDraft === 'first', 'Model previews must leave drafts intact');
    const empty = await httpRequest(testPort, 'GET', '/api/user/state');
    assert(!empty.json.essayDrafts.t2_01 && !empty.json.completedLessons.length, 'Public reads have no profile');
    assert(empty.headers['cache-control'] === 'no-store', 'Private response cache policy');
    const auth = { 'X-IELTS-Token': userA.json.token };
    const turn = { skill: 'reading', unitId: 'read_01', id: 'record-1', items: [{ id: 'read_01_q1', tag: 'TFNG', correct: false }] };
    for (let i = 0; i < 2; i++) {
      const posted = await httpRequest(testPort, 'POST', '/api/user/practice', turn, auth);
      assert(posted.status === 200 && posted.json.learning.events.length === 1, 'Idempotent submission');
    }
    const prefs = await httpRequest(testPort, 'POST', '/api/user/practice', { action: 'minutes', minutes: 15 }, auth);
    const profileA = await httpRequest(testPort, 'GET', '/api/user/state', null, auth);
    const profileB = await httpRequest(testPort, 'GET', '/api/user/state', null, { 'X-IELTS-Token': userB.json.token });
    assert(prefs.json.learning.minutes === 15 && profileA.json.learning.attempts[0].due, 'Schedule persisted');
    assert(!profileB.json.learning.attempts.length && profileB.json.learning.minutes === 30, 'Review and time preferences isolated');
    const loggedOut = await httpRequest(testPort, 'POST', '/api/auth/logout', {}, auth);
    assert(loggedOut.status === 200, 'Logout');
    const me = await httpRequest(testPort, 'GET', '/api/auth/me', null, auth);
    assert(!me.json.authenticated, 'Logout ends session');
    const browserLogin = await httpRequest(testPort, 'POST', '/api/auth/login',
      { nickname: '测试学员张三', passcode: 'pass1234', sessionMode: 'browser' }, guest);
    assert(browserLogin.status === 200 && !browserLogin.json.token, 'Browser login returns only profile metadata');
    const cookie = browserLogin.headers['set-cookie'][0];
    assert(cookie.includes('HttpOnly') && cookie.includes('SameSite=Strict'), 'Browser session flag check');
    const browserHeaders = { Cookie: cookie.split(';')[0], 'X-IELTS-Profile': 'u:' + encodeURIComponent('测试学员张三') };
    const sessionState = await httpRequest(testPort, 'GET', '/api/user/state', null, browserHeaders);
    assert(sessionState.status === 200 && sessionState.json.completedLessons.length === 1, 'Existing learner restored');
    const startPaper = await httpRequest(testPort, 'GET', '/api/user/checkpoints?id=A', null, browserHeaders);
    assert(startPaper.status === 200 && startPaper.json.tasks.every(q => !q.answer), 'Independent material');
    const submit = await httpRequest(testPort, 'POST', '/api/user/checkpoints', {
      id: 'A', seconds: 162, answers: ['False', 'Not Given', 'parts', '?', 'bought', 'in']
    }, browserHeaders);
    assert(submit.status === 200 && submit.json.score === 5, 'Checkpoint scoring');
    const oldPaper = await httpRequest(testPort, 'GET', '/api/user/checkpoints?id=A', null, browserHeaders);
    assert(oldPaper.json.score === 5 && oldPaper.json.tasks[0].why, 'Saved result and feedback');
    const elsewhere = await httpRequest(testPort, 'GET', '/api/user/checkpoints?id=A', null, guest);
    assert(!elsewhere.json.tasks[0].answer, 'Weekly results remain in the current profile');
    const staleTab = await httpRequest(testPort, 'POST', '/api/user/practice',
      {action:'minutes', minutes:60}, { ...browserHeaders, 'X-IELTS-Profile': 'guest' });
    assert(staleTab.status === 409, 'An older guest page cannot update a different learner');
    const bye = await httpRequest(testPort, 'POST', '/api/auth/logout', {}, browserHeaders);
    assert(bye.headers['set-cookie'][0].includes('Max-Age=0'), 'Logout removes the browser cookie');
    console.log('  OK: Multi-user scrypt passcode auth & 100% isolated user profiles verified!');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }

  const checks = fs.readdirSync(path.join(ROOT, 'scripts')).filter(file => /^test_[a-z_]+\.js$/.test(file)).sort();
  for (const file of checks) {
    console.log('=== ' + file + ' ===');
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', file)], { cwd: ROOT, stdio: 'inherit', timeout: 90000 });
  }

  console.log('\n🎉 ALL VERIFICATION CHECKS PASSED 100%!');
}

async function verify() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Run verification in a local development copy only.');
  }
  ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'ielts-check-'));
  try {
    prepareFixture();
    await main();
  } finally {
    fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 3 });
  }
}

verify().catch(err => {
  console.error('Verification error:', err.message);
  process.exitCode = 1;
});
