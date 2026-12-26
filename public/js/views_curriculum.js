/* ==========================================================================
   IELTS 8.0 学术重塑院 — Six-Stage Systematic Curriculum Reader (views_curriculum.js)
   Implements window.Views.renderCurriculum
   ========================================================================== */

(function () {
  'use strict';

  window.Views = window.Views || {};

  const SKILL_META = {
    phonetics: { icon: '', label: '语音与连读' },
    grammar: { icon: '', label: '说人话语法' },
    vocabulary: { icon: '', label: '核心词伙' },
    sentence: { icon: '', label: '长难句拆解' },
    listening: { icon: '', label: '听力破局' },
    reading: { icon: '', label: '学术阅读' },
    writing: { icon: '', label: '写作表达' },
    speaking: { icon: '', label: '地道口语' },
    strategy: { icon: '', label: '考场策略' },
    mock: { icon: '', label: '全真冲刺' }
  };

  const BOOK_TITLES = {
    stage0_highschool: '高中核心唤醒词库 (3741词)',
    stage1_cet4: '四级桥梁核心词库 (4542词)',
    stage1_cet6_highfreq: '六级高频进阶词库 (4951词)',
    stage1_phrases: '四六级及核心短语库 (2400条)',
    stage2_ielts_bible: '雅思词汇真经核心库 (3632词)',
    stage2_listening_807: '王陆807听力核心词 (4111词)',
    stage2_listening_scenes: '听力十大高频场景词 (1170词)',
    stage2_oral_900: '雅思口语高频900句',
    stage3_reading_538: '刘洪波阅读538考点词',
    stage3_wanglu_corpus: '雅思王听力语料库 (5812词)',
    stage3_awl_academic: 'AWL学术570核心词族',
    stage4_ielts_real_high: '雅思真题高频核心词 (1467词)',
    stage4_ielts_7000_adv: '冲击8.0分 雅思7000高阶词库'
  };

  function getSkillBadgeInfo(skillKey) {
    const k = String(skillKey || '').toLowerCase().trim();
    if (SKILL_META[k]) return SKILL_META[k];
    if (k.includes('listen')) return SKILL_META.listening;
    if (k.includes('read')) return SKILL_META.reading;
    if (k.includes('writ')) return SKILL_META.writing;
    if (k.includes('speak') || k.includes('oral')) return SKILL_META.speaking;
    if (k.includes('gram') || k.includes('syntax')) return SKILL_META.grammar;
    if (k.includes('phon') || k.includes('pronun')) return SKILL_META.phonetics;
    if (k.includes('vocab') || k.includes('lex')) return SKILL_META.vocabulary;
    return { icon: '', label: skillKey || '核心课程' };
  }

  function resolveQuizCorrectIndex(q, options) {
    if (typeof q.answerIndex === 'number') return q.answerIndex;
    if (typeof q.correctIndex === 'number') return q.correctIndex;
    if (typeof q.answer === 'number') return q.answer;
    const ans = String(q.answer ?? '').trim();
    if (/^[A-Fa-f]$/.test(ans)) return ans.toUpperCase().charCodeAt(0) - 65;
    for (let i = 0; i < options.length; i++) {
      if (String(options[i]).trim() === ans) return i;
    }
    return 0;
  }

  function flattenStageLessons(stageDetail) {
    const list = [];
    const modules = Array.isArray(stageDetail && stageDetail.modules) ? stageDetail.modules : [];
    modules.forEach(function (mod) {
      const lessons = Array.isArray(mod.lessons) ? mod.lessons : [];
      lessons.forEach(function (les) {
        list.push({
          moduleId: mod.moduleId || '',
          moduleTitle: mod.title || '',
          lesson: les
        });
      });
    });
    return list;
  }

  window.Views.renderCurriculum = async function (container, params) {
    const esc = App.escapeHtml;
    const p = params || {};

    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在加载六阶系统重塑课程体系...</p>' +
      '</div>';

    let currRes = null;
    try {
      currRes = await App.apiGet('/api/curriculum');
    } catch (err) {
      container.innerHTML =
        '<div class="callout callout-rose">' +
          '<div class="callout-title">无法加载课程目录</div>' +
          '<p>' + esc(err.message) + '</p>' +
        '</div>';
      return;
    }

    const roadmap = (currRes && (currRes.roadmap || currRes)) || {};
    const stagesMeta =
      (Array.isArray(currRes && currRes.stageTrees) && currRes.stageTrees) ||
      (Array.isArray(currRes && currRes.stages) && currRes.stages) ||
      (Array.isArray(roadmap.stages) && roadmap.stages) ||
      [];

    // Sync completedLessons locally for fast checking
    const completedSet = new Set();
    const collectCompleted = function (src) {
      if (Array.isArray(src)) {
        src.forEach(function (id) { if (id) completedSet.add(String(id)); });
      } else if (src && typeof src === 'object') {
        Object.keys(src).forEach(function (k) { if (src[k]) completedSet.add(String(k)); });
      }
    };
    collectCompleted(currRes && currRes.completedLessons);
    collectCompleted(App.state.userState && App.state.userState.completedLessons);
    collectCompleted(App.state.overview && App.state.overview.completedLessons);

    function isDone(lessonId) {
      return completedSet.has(String(lessonId)) || App.isLessonCompleted(lessonId);
    }

    // Determine initial stageId & lessonId
    const us = App.state.userState || {};
    let activeStageId = 0;

    if (p.stageId !== undefined && p.stageId !== '') {
      activeStageId = Number(p.stageId) || 0;
    } else if (p.lessonId && /^s(\d+)_/i.test(String(p.lessonId))) {
      activeStageId = Number(String(p.lessonId).match(/^s(\d+)_/i)[1]) || 0;
    } else if (us.lastLesson && us.lastLesson.stageId !== undefined) {
      activeStageId = Number(us.lastLesson.stageId) || 0;
    } else if (us.diagnosticResult && us.diagnosticResult.recommendedStage !== undefined) {
      activeStageId = Number(us.diagnosticResult.recommendedStage) || 0;
    }
    activeStageId = Math.max(0, Math.min(5, activeStageId));

    let activeLessonId = p.lessonId || (us.lastLesson && Number(us.lastLesson.stageId) === activeStageId ? us.lastLesson.lessonId : '') || '';

    const stageCache = {};
    const collapsedModules = {}; // moduleId -> boolean
    let quizAnswers = {}; // qIdx -> optionIdx
    let quizSubmitted = false;

    async function loadStageDetail(stageId) {
      if (stageCache[stageId]) return stageCache[stageId];
      const res = await App.apiGet('/api/curriculum/stage/' + encodeURIComponent(stageId));
      const detail = (res && (res.stage || res)) || { stageId: stageId, modules: [] };
      stageCache[stageId] = detail;
      return detail;
    }

    function computeStageProgress(stMeta, stId) {
      const cached = stageCache[stId];
      if (cached && Array.isArray(cached.modules)) {
        const flat = flattenStageLessons(cached);
        const done = flat.filter(function (item) {
          return isDone(item.lesson.lessonId || item.lesson.id);
        }).length;
        return { done: done, total: flat.length };
      }

      if (Array.isArray(stMeta.lessons) && stMeta.lessons.length) {
        const d = stMeta.lessons.filter(function (l) { return isDone(l.lessonId || l.id); }).length;
        return { done: d, total: stMeta.lessons.length };
      }
      if (Array.isArray(stMeta.modules) && stMeta.modules.length) {
        const flatM = flattenStageLessons(stMeta);
        const d = flatM.filter(function (item) { return isDone(item.lesson.lessonId || item.lesson.id); }).length;
        return { done: d, total: flatM.length };
      }

      const total = Number(stMeta.totalLessons || stMeta.lessonCount || 8);
      let doneCount = 0;
      completedSet.forEach(function (id) {
        if (String(id).startsWith('s' + stId + '_')) doneCount++;
      });
      return { done: Math.min(total, doneCount), total: total };
    }

    // Keep working text inside this view. Only the completion summary leaves the page.
    const exercises = new Map();
    let listenFirst = false;
    function bindApplication(lesson) {
      const task = lesson?.application;
      const root = container.querySelector('#lesson-application');
      if (!task || !root) return;
      const id = lesson.lessonId;
      const state = exercises.get(id) || { text: '', original: '', checked: [false, false], done: false };
      exercises.set(id, state);
      const words = text => text.match(/[a-z]+(?:['’-][a-z]+)*/gi) || [];
      const normalized = text => words(text.toLowerCase()).join(' ');
      function paint() {
        const show = !!state.original;
        root.innerHTML = `
          <div class="learn-row"><h3>用英语试一次</h3><span>约 3 分钟 · 自查</span></div>
          <p class="learn-task">${esc(task.goal)}</p>
          ${show ? `<div class="learn-comparison">
            <div><h4>我的初稿</h4><p lang="en">${esc(state.original)}</p></div>
            <div><h4>一种写法</h4><p lang="en">${esc(task.model)}</p>
              <button class="learn-link" type="button" data-listen>听参考表达</button></div>
          </div>` : ''}
          <label class="learn-note" for="apply-input">${show ? '把你想改进的一点用进第二稿，保留自己的表达。' : '先独立写一句，再看参考表达。'}</label>
          <textarea class="input" id="apply-input" rows="3" lang="en" maxlength="1500" spellcheck="false" placeholder="Write your own version…" ${state.done ? 'readonly' : ''}></textarea>
          ${show ? task.checks.map((check,i) => `<label class="learn-criterion"><input type="checkbox" data-criterion="${i}" ${state.checked[i] ? 'checked' : ''} ${state.done ? 'disabled' : ''}> ${esc(check)}</label>`).join('') : ''}
          <p class="learn-note">文字仅在本次课程页面保留。完成后只记录练习次数和字数。</p>
          <div class="learn-actions">
            ${state.done ? '<strong>已完成本课表达练习</strong><button class="btn btn-secondary" data-reset-task type="button">再试一次</button>' :
              '<button class="btn btn-primary" type="button" data-compare>' + (show ? '记录练习' : '对照范例') + '</button>'}
            <span class="learn-note" aria-live="polite" data-status></span>
          </div>`;
        const input = root.querySelector('#apply-input');
        input.value = state.text;
        input.oninput = () => { state.text = input.value; };
        const listen = root.querySelector('[data-listen]');
        if (listen) listen.onclick = () => App.speak(task.model);
        root.querySelectorAll('[data-criterion]').forEach(box => {
          box.onchange = () => { state.checked[Number(box.dataset.criterion)] = box.checked; };
        });
        const reset = root.querySelector('[data-reset-task]');
        if (reset) reset.onclick = () => { exercises.delete(id); bindApplication(lesson); };
        const compare = root.querySelector('[data-compare]');
        if (!compare) return;
        const msg = root.querySelector('[data-status]');
        compare.onclick = async () => {
          const count = words(state.text).length;
          if (count < 4) {
            msg.textContent = '请写下一个有意义的英语短句。';
            input.focus();
            return;
          }
          if (!show) {
            state.original = state.text.trim();
            paint();
            root.scrollIntoView({ block:'start' });
            return;
          }
          if (state.checked.some(done => !done)) {
            msg.textContent = '先按两条标准检查自己的表达。';
            return;
          }
          if (normalized(state.original) === normalized(state.text)) {
            msg.textContent = '请尝试另一种措辞或增加一个具体细节。';
            input.focus();
            return;
          }
          if (normalized(task.model) === normalized(state.text)) {
            msg.textContent = '尝试用自己的例子或措辞，不直接复制范例。';
            input.focus();
            return;
          }
          compare.disabled = true;
          const saved = await App.recordPractice({
            skill: 'application', unitId: id, words: count,
            tag: getSkillBadgeInfo(lesson.skill).label, retry: false
          });
          if (saved) { state.done = true; paint(); }
          else compare.disabled = false;
        };
      }
      paint();
    }

    async function selectStage(newStageId, targetLessonId) {
      App.stopSpeaking();
      activeStageId = Number(newStageId) || 0;
      quizAnswers = {};
      quizSubmitted = false;

      const readerBox = document.getElementById('curriculum-body-wrap');
      if (readerBox) {
        readerBox.innerHTML =
          '<div class="initial-loading" style="padding:48px 16px;">' +
            '<div class="loading-spinner"></div>' +
            '<p class="text-muted mt-sm">正在打开 Stage ' + activeStageId + ' 精讲讲义...</p>' +
          '</div>';
      }

      let stageDetail = null;
      try {
        stageDetail = await loadStageDetail(activeStageId);
      } catch (err) {
        container.innerHTML =
          '<div class="callout callout-rose">' +
            '<div class="callout-title">Stage ' + activeStageId + ' 课程加载失败</div>' +
            '<p>' + esc(err.message) + '</p>' +
            '<button type="button" class="btn btn-primary btn-sm mt-sm" id="retry-stage-btn">重试</button>' +
          '</div>';
        const rb = document.getElementById('retry-stage-btn');
        if (rb) rb.onclick = function () { selectStage(activeStageId, targetLessonId); };
        return;
      }

      const flatLessons = flattenStageLessons(stageDetail);
      if (targetLessonId && flatLessons.some(function (x) { return (x.lesson.lessonId || x.lesson.id) === targetLessonId; })) {
        activeLessonId = targetLessonId;
      } else {
        // Pick first uncompleted lesson, or first lesson
        const firstUnfinished = flatLessons.find(function (x) {
          return !isDone(x.lesson.lessonId || x.lesson.id);
        });
        activeLessonId = firstUnfinished
          ? (firstUnfinished.lesson.lessonId || firstUnfinished.lesson.id)
          : (flatLessons[0] && (flatLessons[0].lesson.lessonId || flatLessons[0].lesson.id)) || '';
      }

      renderFullCurriculum(stageDetail, flatLessons);
    }

    function selectLesson(stageDetail, flatLessons, lessonId) {
      App.stopSpeaking();
      activeLessonId = lessonId;
      quizAnswers = {};
      quizSubmitted = false;

      // Remember in memory for Dashboard "继续上次课程"
      const found = flatLessons.find(function (x) {
        return (x.lesson.lessonId || x.lesson.id) === lessonId;
      });
      if (found) {
        App.state.userState = App.state.userState || {};
        App.state.userState.lastLesson = {
          stageId: activeStageId,
          lessonId: lessonId,
          title: found.lesson.title || ''
        };
      }

      renderFullCurriculum(stageDetail, flatLessons);
      const readerCard = document.getElementById('lesson-reader-top');
      if (readerCard) {
        readerCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function renderFullCurriculum(stageDetail, flatLessons) {
      const currentStageMeta =
        stagesMeta.find(function (s) { return Number(s.stageId) === activeStageId; }) ||
        roadmap.stages?.find(function (s) { return Number(s.stageId) === activeStageId; }) ||
        { stageId: activeStageId, code: 'STAGE ' + activeStageId, title: stageDetail.title || '' };

      const recBooks =
        (Array.isArray(currentStageMeta.recommendedBooks) && currentStageMeta.recommendedBooks) ||
        (Array.isArray(stageDetail.recommendedBooks) && stageDetail.recommendedBooks) ||
        [];

      const currentIdx = flatLessons.findIndex(function (x) {
        return (x.lesson.lessonId || x.lesson.id) === activeLessonId;
      });
      const currentEntry = currentIdx >= 0 ? flatLessons[currentIdx] : flatLessons[0];
      const currentLesson = currentEntry ? currentEntry.lesson : null;
      const currentLid = currentLesson ? (currentLesson.lessonId || currentLesson.id) : '';

      // Top Stage Selector Strip HTML
      const stageTabsHtml = [0, 1, 2, 3, 4, 5].map(function (sid) {
        const sm =
          stagesMeta.find(function (s) { return Number(s.stageId) === sid; }) ||
          { stageId: sid, code: 'STAGE ' + sid, title: 'Stage ' + sid, targetBand: '' };
        const prog = computeStageProgress(sm, sid);
        const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
        const isActive = sid === activeStageId;

        return (
          '<button type="button" class="stage-tab-card no-lookup ' + (isActive ? 'active' : '') + '" data-select-stage="' + sid + '">' +
            '<div class="flex-between gap-xs" style="width:100%;">' +
              '<span class="badge ' + (isActive ? 'badge-navy' : 'badge-outline') + '">' + esc(sm.code || ('STAGE ' + sid)) + '</span>' +
              '<span class="text-xs font-bold" style="color:var(--gold);">' + esc(sm.targetBand || '') + '</span>' +
            '</div>' +
            '<div class="font-bold text-sm" style="color:var(--text-primary);line-height:1.3;">' + esc(sm.title || '') + '</div>' +
            '<div class="flex-between text-xs text-muted" style="width:100%;">' +
              '<span>进度 ' + prog.done + '/' + prog.total + '</span>' +
              '<span>' + pct + '%</span>' +
            '</div>' +
            '<div class="progress-track" style="height:5px;">' +
              '<div class="progress-fill ' + (pct === 100 ? 'emerald' : '') + '" style="width:' + pct + '%"></div>' +
            '</div>' +
          '</button>'
        );
      }).join('');

      // Stage Overview + Recommended Wordbooks Strip
      const overviewBannerHtml =
        '<div class="card mb-md">' +
          '<div class="card-body" style="padding:15px 20px;">' +
            '<div class="flex-between flex-wrap gap-md">' +
              '<div style="flex:1 1 240px;min-width:0;">' +
                '<div class="flex items-center flex-wrap gap-xs mb-xs">' +
                  '<span class="badge badge-navy">' + esc(currentStageMeta.code || ('STAGE ' + activeStageId)) + '</span>' +
                  '<strong>' + esc(stageDetail.title || currentStageMeta.title || '') + '</strong>' +
                  '<span class="text-xs text-muted">（双击讲义内任意英文单词可秒查音标与同义升格词）</span>' +
                '</div>' +
                '<p class="text-sm text-secondary">' + esc(stageDetail.overview || currentStageMeta.subtitle || '') + '</p>' +
              '</div>' +
              (recBooks.length
                ? '<div class="no-lookup">' +
                    '<div class="text-xs font-bold text-muted mb-xs">本阶段配套词书</div>' +
                    '<div class="flex flex-wrap gap-xs">' +
                      recBooks.map(function (bid) {
                        return (
                          '<button type="button" class="btn btn-secondary btn-sm" data-open-book="' + esc(bid) + '">' +
                            '' + esc(BOOK_TITLES[bid] || bid) + ' →' +
                          '</button>'
                        );
                      }).join('') +
                    '</div>' +
                  '</div>'
                : '') +
            '</div>' +
          '</div>' +
        '</div>';

      // Left Collapsible Module & Lesson Tree
      const modules = Array.isArray(stageDetail.modules) ? stageDetail.modules : [];
      const treeHtml =
        '<aside class="card lesson-tree-card no-lookup">' +
          '<div class="card-header" style="padding:13px 15px;">' +
            '<h3 class="card-title" style="font-size:14.8px;">课程目录树 (' + flatLessons.length + ' 课)</h3>' +
          '</div>' +
          '<div>' +
            modules.map(function (mod, mIdx) {
              const mid = mod.moduleId || ('mod_' + mIdx);
              const isCollapsed = Boolean(collapsedModules[mid]);
              const lessons = Array.isArray(mod.lessons) ? mod.lessons : [];
              return (
                '<div class="module-group">' +
                  '<button type="button" class="module-header-btn" data-toggle-mod="' + esc(mid) + '">' +
                    '<span>' + esc(mod.title || ('模块 ' + (mIdx + 1))) + '</span>' +
                    '<span class="text-xs text-muted">' + (isCollapsed ? '▸' : '▾') + '</span>' +
                  '</button>' +
                  (isCollapsed
                    ? ''
                    : '<div class="lesson-tree-list">' +
                        lessons.map(function (les) {
                          const lid = les.lessonId || les.id;
                          const done = isDone(lid);
                          const isCur = lid === currentLid;
                          const sk = getSkillBadgeInfo(les.skill);
                          return (
                            '<button type="button" class="lesson-tree-item ' + (isCur ? 'active' : '') + '" data-select-lesson="' + esc(lid) + '">' +
                              '<div style="flex:1;min-width:0;">' +
                                '<div class="text-sm" style="line-height:1.38;">' + esc(les.title || lid) + '</div>' +
                                '<div class="text-xs text-muted mt-xs">' +
                                  sk.icon + ' ' + esc(sk.label) + ' · ' + esc(les.durationMinutes || 35) + 'm' +
                                '</div>' +
                              '</div>' +
                              '<span class="lesson-check-icon ' + (done ? 'done' : 'pending') + '" title="' + (done ? '已完成' : '未完成') + '">' +
                                '✓' +
                              '</span>' +
                            '</button>'
                          );
                        }).join('') +
                      '</div>') +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</aside>';

      // Right Deep Lesson Reader
      let readerHtml = '';
      if (!currentLesson) {
        readerHtml =
          '<div class="empty-state">' +
            '<h3>本阶段暂无课程章节</h3>' +
            '<p class="mt-xs">请切换其他 Stage 查看。</p>' +
          '</div>';
      } else {
        const sk = getSkillBadgeInfo(currentLesson.skill);
        const lessonCompleted = isDone(currentLid);
        const sections = Array.isArray(currentLesson.sections) ? currentLesson.sections : [];
        const formulas = Array.isArray(currentLesson.keyFormulas) ? currentLesson.keyFormulas : [];
        const pitfalls = Array.isArray(currentLesson.commonPitfalls) ? currentLesson.commonPitfalls : [];
        const quizList = Array.isArray(currentLesson.quiz) ? currentLesson.quiz : [];

        // Store all TTS texts in an indexed array so buttons don't deal with quote escaping edge cases
        const ttsPayloadList = [];

        const sectionsHtml = sections.map(function (sec) {
          const examples = Array.isArray(sec.examples) ? sec.examples : [];
          const exHtml = examples.map(function (ex) {
            const speakIdx = ttsPayloadList.length;
            ttsPayloadList.push(ex.ttsText || ex.en || '');
            return (
              '<div class="example-card">' +
                '<div class="flex-between flex-wrap gap-sm mb-xs">' +
                  '<div class="example-en">' + esc(ex.en || '') + '</div>' +
                  '<div class="flex flex-wrap items-center gap-xs no-lookup">' +
                    '<button class="btn btn-ghost btn-sm" type="button" data-reveal-example>显示例句</button>' +
                    '<button type="button" class="tts-btn" data-ex-tts="' + speakIdx + '" data-accent="en-GB" data-rate="1">UK 英音朗读</button>' +
                    '<button type="button" class="tts-btn" data-ex-tts="' + speakIdx + '" data-accent="en-US" data-rate="1">US 美音朗读</button>' +
                    '<button type="button" class="tts-btn" data-ex-tts="' + speakIdx + '" data-accent="en-GB" data-rate="0.75" title="0.75倍慢速清晰跟读">慢速</button>' +
                  '</div>' +
                '</div>' +
                (ex.zh ? '<div class="example-zh">译/析：' + esc(ex.zh) + '</div>' : '') +
              '</div>'
            );
          }).join('');

          return (
            '<div class="lesson-section-block">' +
              (sec.heading ? '<h3 class="lesson-section-heading">' + esc(sec.heading) + '</h3>' : '') +
              '<div class="markdown-body">' +
                App.renderMarkdown(sec.contentMarkdown || sec.content || '') +
              '</div>' +
              exHtml +
            '</div>'
          );
        }).join('');

        // Key Formulas Block
        const formulasHtml = formulas.length
          ? '<div class="lesson-section-block">' +
              '<h3 class="lesson-section-heading">本课自查要点</h3>' +
              '<div class="formula-grid">' +
                formulas.map(function (f) {
                  const text = typeof f === 'string' ? f : ((f.title ? f.title + '：' : '') + (f.formula || f.text || ''));
                  return '<div class="formula-card">' + esc(text) + '</div>';
                }).join('') +
              '</div>' +
            '</div>'
          : '';

        // Common Pitfalls Side-by-Side Comparison
        const pitfallsHtml = pitfalls.length
          ? '<div class="lesson-section-block">' +
              '<h3 class="lesson-section-heading">常见问题与改法</h3>' +
              pitfalls.map(function (pit) {
                return (
                  '<div class="pitfall-card">' +
                    '<div class="pitfall-compare">' +
                      '<div class="pitfall-wrong">' +
                        '<div class="text-xs font-bold mb-xs" style="color:var(--rose);">典型误区 / 中式习惯</div>' +
                        '<div class="text-sm">' + esc(pit.wrong || '') + '</div>' +
                      '</div>' +
                      '<div class="pitfall-right">' +
                        '<div class="text-xs font-bold mb-xs" style="color:var(--emerald);">雅思 8.0 地道正解</div>' +
                        '<div class="text-sm font-bold">' + esc(pit.right || '') + '</div>' +
                      '</div>' +
                    '</div>' +
                    (pit.why || pit.reason
                      ? '<div class="pitfall-why"><strong>底层原因与考官扣分点：</strong>' + esc(pit.why || pit.reason) + '</div>'
                      : '') +
                  '</div>'
                );
              }).join('') +
            '</div>'
          : '';

        // Interactive Quiz Block
        let quizScore = 0;
        if (quizSubmitted && quizList.length) {
          quizList.forEach(function (q, qi) {
            const opts = Array.isArray(q.options) ? q.options : [];
            const ansIdx = resolveQuizCorrectIndex(q, opts);
            if (quizAnswers[qi] === ansIdx) quizScore++;
          });
        }

        const quizHtml = quizList.length
          ? '<div class="lesson-section-block" id="lesson-quiz-section">' +
              '<div class="flex-between flex-wrap gap-sm mb-md">' +
                '<h3 class="lesson-section-heading" style="margin-bottom:0;">随堂互动检测（检验是否真正吃透本课）</h3>' +
                '<span class="badge badge-gold">共 ' + quizList.length + ' 题</span>' +
              '</div>' +

              (quizSubmitted
                ? '<div class="callout ' + (quizScore === quizList.length ? 'callout-emerald' : 'callout-gold') + ' mb-md">' +
                    '<div class="callout-title">' +
                      (quizScore === quizList.length ? '这次全部答对了。试着合上讲义，用自己的话再解释一遍。' : '随堂检测完成：答对 ' + quizScore + ' / ' + quizList.length + ' 题') +
                    '</div>' +
                    '<p class="text-sm">答对至少三分之二会自动标记完课。错题会安排在次日复测。</p>' +
                  '</div>'
                : '') +

              quizList.map(function (q, qi) {
                const opts = Array.isArray(q.options) ? q.options : [];
                const correctIdx = resolveQuizCorrectIndex(q, opts);
                const chosenIdx = quizAnswers[qi];
                return (
                  '<div class="card mb-md" style="background:var(--bg-surface-alt);">' +
                    '<div class="card-body">' +
                      '<div class="font-bold mb-sm">Q' + (qi + 1) + '. ' + esc(q.question || q.prompt || '') + '</div>' +
                      '<div class="option-list no-lookup">' +
                        opts.map(function (optStr, oi) {
                          const letter = String.fromCharCode(65 + oi);
                          let stateCls = '';
                          if (quizSubmitted) {
                            if (oi === correctIdx) stateCls = 'correct';
                            else if (oi === chosenIdx && oi !== correctIdx) stateCls = 'wrong';
                          } else if (chosenIdx === oi) {
                            stateCls = 'selected';
                          }
                          return (
                            '<button type="button" class="option-card ' + stateCls + '" data-quiz-q="' + qi + '" data-quiz-opt="' + oi + '" ' + (quizSubmitted ? 'disabled' : '') + '>' +
                              '<span class="option-letter">' + letter + '</span>' +
                              '<span class="text-sm" style="flex:1;">' + esc(optStr) + '</span>' +
                            '</button>'
                          );
                        }).join('') +
                      '</div>' +
                      (quizSubmitted && q.explanation
                        ? '<div class="callout callout-info text-sm mt-sm"><strong>解析　</strong>' + esc(q.explanation) + '</div>'
                        : '') +
                    '</div>' +
                  '</div>'
                );
              }).join('') +

              '<div class="flex flex-wrap gap-sm no-lookup">' +
                (!quizSubmitted
                  ? '<button type="button" id="submit-lesson-quiz-btn" class="btn btn-primary">提交并查看解析</button>'
                  : '<button type="button" id="retry-lesson-quiz-btn" class="btn btn-secondary btn-sm">重新作答随堂检测</button>') +
              '</div>' +
            '</div>'
          : '';

        // Prev / Next Lesson Footer Navigation
        const prevEntry = currentIdx > 0 ? flatLessons[currentIdx - 1] : null;
        const nextEntry = currentIdx >= 0 && currentIdx < flatLessons.length - 1 ? flatLessons[currentIdx + 1] : null;

        readerHtml =
          '<article class="card" id="lesson-reader-top">' +
            '<div class="card-header" style="align-items:flex-start;">' +
              '<div style="flex:1 1 220px;min-width:0;">' +
                '<div class="text-xs text-muted font-bold mb-xs">' +
                  esc((currentStageMeta.code || ('STAGE ' + activeStageId)) + ' · ' + (currentEntry.moduleTitle || '')) +
                '</div>' +
                '<h2 style="font-size:21px;line-height:1.35;">' + esc(currentLesson.title || '') + '</h2>' +
                (currentLesson.summary ? '<p class="text-sm text-secondary mt-xs">' + esc(currentLesson.summary) + '</p>' : '') +
                '<div class="flex flex-wrap gap-xs mt-sm">' +
                  '<span class="badge badge-navy">' + sk.icon + ' ' + esc(sk.label) + '</span>' +
                  '<span class="badge badge-outline">建议学时 ' + esc(currentLesson.durationMinutes || 35) + ' 分钟</span>' +
                  (quizList.length ? '<span class="badge badge-gold">' + quizList.length + ' 道随堂检测</span>' : '') +
                  (ttsPayloadList.length ? '<button type="button" class="btn btn-secondary btn-sm" data-mask-examples>先听后看</button>' : '') +
                  (currentLesson.application ? '<button class="learn-link" type="button" data-jump-application>直接练表达 →</button>' : '') +
                '</div>' +
              '</div>' +
              '<button type="button" id="manual-complete-lesson-btn" class="btn no-lookup ' + (lessonCompleted ? 'btn-emerald' : 'btn-secondary') + ' btn-sm">' +
                (lessonCompleted ? '✓ 本课已完成' : '☐ 标记本课已完成') +
              '</button>' +
            '</div>' +

            '<div class="card-body">' +
              /* Plain Chinese Explanation Callout */
              (currentLesson.plainExplanation
                ? '<div class="callout callout-gold mb-md">' +
                    '<div class="callout-title">给多年未学英语朋友的大白话导读</div>' +
                    '<p>' + esc(currentLesson.plainExplanation) + '</p>' +
                  '</div>'
                : '') +

              sectionsHtml +
              formulasHtml +
              pitfallsHtml +
              (currentLesson.application ? '<section class="lesson-section-block learn-apply no-lookup" id="lesson-application"></section>' : '') +
              quizHtml +
            '</div>' +

            '<div class="card-footer no-lookup">' +
              (prevEntry
                ? '<button type="button" class="btn btn-secondary btn-sm" id="prev-lesson-btn">← 上一课：' +
                    esc((prevEntry.lesson.title || '').slice(0, 18)) + '...</button>'
                : '<span></span>') +
              (nextEntry
                ? '<button type="button" class="btn btn-primary" id="next-lesson-btn">进入下一课：' +
                    esc((nextEntry.lesson.title || '').slice(0, 22)) + (nextEntry.lesson.title?.length > 22 ? '...' : '') + ' →</button>'
                : (activeStageId < 5
                    ? '<button type="button" class="btn btn-gold" id="next-stage-btn">前往 Stage ' + (activeStageId + 1) + ' →</button>'
                    : '<button type="button" class="btn btn-emerald" id="go-reading-mock-btn">前往阅读练习 →</button>')) +
            '</div>' +
          '</article>';

        // Store ttsPayloadList on container temporarily for binding
        container._currentTtsPayloads = ttsPayloadList;
      }

      container.innerHTML =
        '<div class="page-header">' +
          '<div>' +
            '<h1 class="page-title">六阶系统课程</h1>' +
            '<p class="page-subtitle">每课从例句出发，自己写一次、改一次，再用随堂题检查理解。</p>' +
          '</div>' +
        '</div>' +
        '<div class="stage-tabs-strip">' + stageTabsHtml + '</div>' +
        '<div id="curriculum-body-wrap">' +
          overviewBannerHtml +
          '<div class="curriculum-workspace">' +
            treeHtml +
            '<div>' + readerHtml + '</div>' +
          '</div>' +
        '</div>';

      bindApplication(currentLesson);
      const practiceLink = container.querySelector('[data-jump-application]');
      if (practiceLink) practiceLink.onclick = () => container.querySelector('#lesson-application')?.scrollIntoView({block:'start'});

      /* Bind Interactive Handlers */
      container.querySelectorAll('[data-select-stage]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const sid = Number(btn.getAttribute('data-select-stage'));
          if (sid !== activeStageId) {
            selectStage(sid, '');
          }
        });
      });

      container.querySelectorAll('[data-open-book]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const bid = btn.getAttribute('data-open-book');
          App.navigate('vocab', { bookId: bid });
        });
      });

      container.querySelectorAll('[data-toggle-mod]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const mid = btn.getAttribute('data-toggle-mod');
          collapsedModules[mid] = !collapsedModules[mid];
          renderFullCurriculum(stageDetail, flatLessons);
        });
      });

      container.querySelectorAll('[data-select-lesson]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const lid = btn.getAttribute('data-select-lesson');
          if (lid && lid !== currentLid) {
            selectLesson(stageDetail, flatLessons, lid);
          }
        });
      });

      const mask = container.querySelector('[data-mask-examples]');
      if (mask) {
        const buttons = [...container.querySelectorAll('[data-reveal-example]')];
        function reveal(button, show) {
          const card = button.closest('.example-card');
          card.querySelectorAll('.example-en, .example-zh').forEach(text => { text.hidden = !show; });
          button.textContent = show ? '再听一次前隐藏' : '显示例句';
          button.setAttribute('aria-expanded', String(show));
          button.hidden = !listenFirst;
        }
        function syncExamples() {
          mask.textContent = listenFirst ? '显示全部例句' : '先听后看';
          mask.setAttribute('aria-pressed', String(listenFirst));
          buttons.forEach(button => reveal(button, !listenFirst));
        }
        mask.onclick = () => {
          listenFirst = !listenFirst;
          syncExamples();
          if (listenFirst) App.toast('例句已隐藏。先听一遍，试着复述，再展开核对。', 'info');
        };
        buttons.forEach(button => {
          button.onclick = () => reveal(button, button.getAttribute('aria-expanded') !== 'true');
        });
        syncExamples();
      }

      // Bilingual Example TTS Buttons
      container.querySelectorAll('[data-ex-tts]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const idx = Number(btn.getAttribute('data-ex-tts'));
          const accent = btn.getAttribute('data-accent') || 'en-GB';
          const rate = Number(btn.getAttribute('data-rate')) || 1.0;
          const payloads = container._currentTtsPayloads || [];
          if (payloads[idx]) {
            App.speak(payloads[idx], { accent: accent, rate: rate });
          }
        });
      });

      // Manual Mark Complete / Uncomplete Toggle Button
      const manualBtn = document.getElementById('manual-complete-lesson-btn');
      if (manualBtn && currentLesson) {
        manualBtn.addEventListener('click', async function () {
          manualBtn.disabled = true;
          const alreadyDone = isDone(currentLid);
          try {
            if (alreadyDone) {
              completedSet.delete(String(currentLid));
              await App.saveProgress('uncompleteLesson', {
                lessonId: currentLid,
                stageId: activeStageId
              });
              App.toast('已取消本课完成标记', 'info');
            } else {
              completedSet.add(String(currentLid));
              await App.saveProgress('completeLesson', {
                lessonId: currentLid,
                stageId: activeStageId,
                title: currentLesson.title || ''
              });
              App.toast('已打卡完成《' + (currentLesson.title || currentLid) + '》！', 'success');
            }
          } catch (err) {
            if (alreadyDone) completedSet.add(String(currentLid));
            else completedSet.delete(String(currentLid));
            App.toast(err.message || '保存课时进度失败', 'error');
          } finally {
            renderFullCurriculum(stageDetail, flatLessons);
          }
        });
      }

      // Quiz Option Selection
      container.querySelectorAll('[data-quiz-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (quizSubmitted) return;
          const qi = Number(btn.getAttribute('data-quiz-q'));
          const oi = Number(btn.getAttribute('data-quiz-opt'));
          quizAnswers[qi] = oi;
          // Update option classes in-place without full scroll jump
          container.querySelectorAll('[data-quiz-q="' + qi + '"]').forEach(function (sib) {
            const sibOi = Number(sib.getAttribute('data-quiz-opt'));
            sib.classList.toggle('selected', sibOi === oi);
          });
        });
      });

      // Submit Quiz
      const submitQuizBtn = document.getElementById('submit-lesson-quiz-btn');
      if (submitQuizBtn && currentLesson) {
        submitQuizBtn.addEventListener('click', async function () {
          const quizList = Array.isArray(currentLesson.quiz) ? currentLesson.quiz : [];
          if (Object.keys(quizAnswers).length < quizList.length) {
            App.toast('请先选完所有 ' + quizList.length + ' 道随堂检测题再提交哦', 'warning');
            return;
          }

          let score = 0;
          quizList.forEach(function (q, qi) {
            const opts = Array.isArray(q.options) ? q.options : [];
            if (quizAnswers[qi] === resolveQuizCorrectIndex(q, opts)) score++;
          });

          const passed = score * 3 >= quizList.length * 2;
          const lessonId = currentLid;
          const items = quizList.map((q, i) => ({
            id: q.qId || q.id || (lessonId + '_q' + (i + 1)),
            tag: currentLesson.skill || '随堂题',
            correct: quizAnswers[i] === resolveQuizCorrectIndex(q, q.options || [])
          }));
          quizSubmitted = true;
          if (passed) completedSet.add(String(lessonId));
          renderFullCurriculum(stageDetail, flatLessons);

          const quizSec = document.getElementById('lesson-quiz-section');
          if (quizSec) quizSec.scrollIntoView({ behavior: 'smooth', block: 'start' });

          try {
            const saved = await App.recordPractice({ skill: 'lesson', unitId: lessonId, items });
            if (!saved) {
              if (!App.isLessonCompleted(lessonId)) completedSet.delete(String(lessonId));
              return;
            }
            if (!passed) {
              App.toast('先看看错题解析，明天再测一次。', 'info');
              return;
            }
            await App.saveProgress('completeLesson', {
              lessonId,
              stageId: activeStageId,
              title: currentLesson.title || '',
              quizScore: score,
              quizTotal: quizList.length
            });
            App.toast('随堂检测得分 ' + score + '/' + quizList.length + '，本课已自动打卡完成！', 'success');
          } catch (err) {
            if (!App.isLessonCompleted(lessonId)) completedSet.delete(String(lessonId));
            App.toast(err.message || '保存测验进度失败', 'warning');
          }
        });
      }

      const retryQuizBtn = document.getElementById('retry-lesson-quiz-btn');
      if (retryQuizBtn) {
        retryQuizBtn.addEventListener('click', function () {
          quizAnswers = {};
          quizSubmitted = false;
          renderFullCurriculum(stageDetail, flatLessons);
          const quizSec = document.getElementById('lesson-quiz-section');
          if (quizSec) quizSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }

      // Prev / Next Lesson Navigation
      const prevBtn = document.getElementById('prev-lesson-btn');
      if (prevBtn && currentIdx > 0) {
        prevBtn.onclick = function () {
          const prevLid = flatLessons[currentIdx - 1].lesson.lessonId || flatLessons[currentIdx - 1].lesson.id;
          selectLesson(stageDetail, flatLessons, prevLid);
        };
      }

      const nextBtn = document.getElementById('next-lesson-btn');
      if (nextBtn && currentIdx >= 0 && currentIdx < flatLessons.length - 1) {
        nextBtn.onclick = function () {
          const nextLid = flatLessons[currentIdx + 1].lesson.lessonId || flatLessons[currentIdx + 1].lesson.id;
          selectLesson(stageDetail, flatLessons, nextLid);
        };
      }

      const nextStageBtn = document.getElementById('next-stage-btn');
      if (nextStageBtn) {
        nextStageBtn.onclick = function () {
          selectStage(activeStageId + 1, '');
        };
      }

      const goMockBtn = document.getElementById('go-reading-mock-btn');
      if (goMockBtn) {
        goMockBtn.onclick = function () {
          App.navigate('reading');
        };
      }
    }

    await selectStage(activeStageId, activeLessonId);
    if (p.mode === 'apply') container.querySelector('#lesson-application')?.scrollIntoView({ block: 'start' });
  };
})();
