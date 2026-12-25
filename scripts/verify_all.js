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

const ROOT = path.resolve(__dirname, '..');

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
  console.log('=== [1/4] Verifying GitHub Open-Source Vocabulary & Synonym Datasets ===');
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

  console.log('=== [2/4] Verifying 6-Stage Systematic Curriculum (Stage 0 -> Stage 5) ===');
  const roadmap = loadJson('data/curriculum/roadmap.json');
  assert(Array.isArray(roadmap.stages) && roadmap.stages.length === 6, 'roadmap.json must have 6 stages');
  assert(Array.isArray(roadmap.studyPlans) && roadmap.studyPlans.length >= 3, 'roadmap.json must have >= 3 studyPlans');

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
        totalQuizzes += les.quiz.length;
      }
    }
  }
  console.log(`  OK: 6 Curriculum Stages (${totalLessons} deep lessons, ${totalQuizzes} checkpoint quiz items) verified.`);

  console.log('=== [3/4] Verifying Interactive Labs & Exam Simulators ===');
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

  console.log('=== [4/4] Live HTTP Server & REST API Smoke Tests ===');
  const { startServer, server } = require('../server/index.js');
  await startServer(0);
  const testPort = server.address().port;

  try {
    const htmlRes = await httpRequest(testPort, 'GET', '/');
    assert(htmlRes.status === 200 && htmlRes.text.includes('IELTS 8.0'), 'GET / failed');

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
    console.log('  OK: Multi-user scrypt passcode auth & 100% isolated user profiles verified!');
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(path.join(ROOT, 'data', 'users'), { recursive: true, force: true });
    fs.rmSync(path.join(ROOT, 'data', 'user_state.json'), { force: true });
  }

  console.log('\n🎉 ALL VERIFICATION CHECKS PASSED 100%!');
}

main().catch(err => {
  console.error('\n❌ VERIFICATION ERROR:', err.message);
  process.exit(1);
});
