/* ==========================================================================
   IELTS 8.0 学术重塑院 — Dashboard & Diagnostic Placement Views
   Implements window.Views.renderDashboard & window.Views.renderDiagnostic
   ========================================================================== */

(function () {
  'use strict';

  window.Views = window.Views || {};

  const BOOK_TITLES = {
    stage0_highschool: '高中核心唤醒词库',
    stage1_cet4: '四级桥梁核心词库',
    stage1_cet6_highfreq: '六级高频进阶词库',
    stage1_phrases: '四六级及核心短语库',
    stage2_ielts_bible: '雅思词汇真经核心库',
    stage2_listening_807: '王陆807听力核心词',
    stage2_listening_scenes: '听力十大高频场景词',
    stage2_oral_900: '雅思口语高频900句',
    stage3_reading_538: '刘洪波阅读538考点词',
    stage3_wanglu_corpus: '雅思王听力语料库',
    stage3_awl_academic: 'AWL学术570核心词族',
    stage4_ielts_real_high: '雅思真题高频核心词',
    stage4_ielts_7000_adv: '雅思7000高阶词库'
  };

  const TIER_META = {
    A2_HighSchool: { code: '第 1 组', label: '基础表达', bandHint: '日常语境' },
    B1_CET4: { code: '第 2 组', label: '句法与搭配', bandHint: '连接分句' },
    B2_IELTS6: { code: '第 3 组', label: '基础学术表达', bandHint: '理解改写' },
    C1_IELTS7: { code: '第 4 组', label: '学术论证', bandHint: '抓住限定条件' },
    C2_IELTS8: { code: '第 5 组', label: '复杂推理', bandHint: '区分证据和推断' }
  };

  const DEFAULT_DAILY_TASKS = [
    {
      id: 'dt_fsrs_vocab',
      title: '完成今日 FSRS 间隔重复刷词（唤醒沉睡词汇 + 开口跟读音标）',
      targetView: 'vocab',
      params: { tab: 'fsrs' }
    },
    {
      id: 'dt_curriculum_lesson',
      title: '精学 1 节六阶系统重塑课程并完成课后随堂互动检测',
      targetView: 'curriculum',
      params: {}
    },
    {
      id: 'dt_sentence_surgery',
      title: '在「长难句手术室」剥离拆解 3 个雅思阅读 C1/C2 长难句主干',
      targetView: 'sentence-surgery',
      params: {}
    },
    {
      id: 'dt_listening_corpus',
      title: '完成 1 组听力多角色精听跟读或王陆语料库拼写听写',
      targetView: 'listening',
      params: {}
    },
    {
      id: 'dt_reading_or_writing',
      title: '限时精练 1 篇双栏机考阅读或使用写作 8 分工坊打磨段落',
      targetView: 'reading',
      params: {}
    }
  ];

  const FALLBACK_PLANS = [
    {
      planId: 'plan_9m_steady',
      name: '9个月在职稳健冲8方案（推荐：每天1.5~2小时）',
      totalWeeks: 36,
      targetUser: '工作繁忙、离开校园多年、希望稳扎稳打一次冲上总分 8.0 的在职成年人',
      weeklySchedule: [
        {
          phase: '第 1–4 周（Stage 0 地基唤醒）',
          dailyRoutine: [
            { slot: '早晨/通勤 25min', task: 'FSRS 间隔重复刷《高中核心唤醒词库》70词 + 跟读音标' },
            { slot: '晚间核心 45min', task: '学习 Stage 0 语音/语法重塑课程 + 完成随堂检测' },
            { slot: '睡前复盘 20min', task: '错词本听音拼写 + 朗读 5 个核心句型双语例句' }
          ]
        }
      ]
    }
  ];

  function formatNumber(n) {
    const num = Number(n) || 0;
    return num.toLocaleString('zh-CN');
  }

  function inferTaskJump(t) {
    const id = String(t.id || t.taskId || '');
    const mod = String(t.targetView || t.view || t.module || '').trim();
    if (id === 'task_dictation') return { targetView: 'vocab', params: { tab: 'dictation' } };
    if (id === 'task_vocab' || id === 'dt_fsrs_vocab') return { targetView: 'vocab', params: { tab: 'fsrs' } };
    if (!mod || mod === 'custom') return { targetView: 'curriculum', params: {} };
    return { targetView: mod, params: t.params || {} };
  }

  function mapRawTasksArray(arr) {
    return arr.map(function (t, idx) {
      const id = t.id || t.taskId || ('task_' + idx);
      const defMatch = DEFAULT_DAILY_TASKS.find(function (d) { return d.id === id; });
      const jump = inferTaskJump(t);
      return {
        id: id,
        title: t.title || t.text || t.task || t.label || (defMatch && defMatch.title) || '学习任务',
        done: Boolean(t.done || t.completed),
        targetView: jump.targetView,
        params: jump.params
      };
    });
  }

  function resolveDailyTasks(overview, userState) {
    const us = userState || {};
    const ov = overview || {};
    const userSummary = ov.userSummary || {};
    let raw =
      (Array.isArray(userSummary.todayTasks) && userSummary.todayTasks) ||
      us.todayTasks ||
      us.dailyTasksByDate ||
      us.dailyTasks ||
      ov.dailyTasks ||
      ov.todayTasks ||
      null;

    // Handle date-keyed object { '2026-12-25': [...] }
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const d = new Date();
      const localToday =
        d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
      if (Array.isArray(raw[localToday])) {
        raw = raw[localToday];
      } else {
        const keys = Object.keys(raw).sort();
        const latest = keys[keys.length - 1];
        if (latest && Array.isArray(raw[latest])) {
          raw = raw[latest];
        }
      }
    }

    if (Array.isArray(raw) && raw.length > 0) {
      if (typeof raw[0] === 'string') {
        const doneSet = new Set(raw);
        return DEFAULT_DAILY_TASKS.map(function (t) {
          return Object.assign({}, t, { done: doneSet.has(t.id) });
        });
      }
      return mapRawTasksArray(raw);
    }

    return DEFAULT_DAILY_TASKS.map(function (t) {
      return Object.assign({}, t, { done: false });
    });
  }

  /* ========================================================================
     1. Dashboard View — 学习总控台
     ======================================================================== */
  window.Views.renderDashboard = async function (container) {
    const esc = App.escapeHtml;
    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在同步学习总控台与开源语料索引...</p>' +
      '</div>';

    const [overviewRes, curriculumRes, sourcesRes] = await Promise.all([
      App.refreshOverview(),
      App.apiGet('/api/curriculum').catch(function () { return null; }),
      App.apiGet('/api/sources').catch(function () { return null; })
    ]);

    const ov = overviewRes || App.state.overview || {};
    const us = App.state.userState || ov.userState || {};
    const ovStats = ov.stats || {};
    const summary = ov.userSummary || ov.userStats || ovStats || {};
    const vocabStats = ov.vocabStats || ovStats || summary || {};

    const roadmap = (curriculumRes && (curriculumRes.roadmap || curriculumRes)) || ov.roadmap || {};
    // Extract KPI numbers defensively
    const masteredVocab =
      Number(
        ovStats.masteredWordsCount ??
        vocabStats.masteredCount ??
        vocabStats.masteredWords ??
        vocabStats.mastered ??
        ov.masteredCount ??
        0
      ) || 0;

    const learningVocab =
      Number(
        ovStats.learningWordsCount ??
        vocabStats.learningCount ??
        vocabStats.learningWords ??
        vocabStats.learning ??
        ov.learningCount ??
        0
      ) || 0;

    const dueVocab =
      Number(
        ovStats.dueReviewsCount ??
        ov.dueCount ??
        ov.dueToday ??
        vocabStats.dueCount ??
        vocabStats.due ??
        0
      ) || 0;

    const sourcesData = sourcesRes || ov.sourcesSummary || ov.githubSources || {};
    const totalUniqueWords =
      Number(
        sourcesData.totalUniqueWords ??
        ovStats.totalUniqueWords ??
        ov.totalUniqueWords ??
        vocabStats.totalUniqueWords ??
        18324
      ) || 18324;

    const totalEntriesAcrossBooks =
      Number(
        sourcesData.totalEntriesAcrossBooks ??
        ovStats.totalEntriesAcrossBooks ??
        ov.totalEntriesAcrossBooks ??
        39153
      ) || 39153;

    // Stages & lesson counts
    const stages =
      (Array.isArray(curriculumRes && curriculumRes.stageTrees) && curriculumRes.stageTrees) ||
      (Array.isArray(curriculumRes && curriculumRes.stages) && curriculumRes.stages) ||
      (Array.isArray(roadmap.stages) && roadmap.stages) ||
      (Array.isArray(ov.stagesSummary) && ov.stagesSummary) ||
      (Array.isArray(ov.stages) && ov.stages) ||
      [];

    let totalLessons = Number(ovStats.totalLessons || ov.totalLessons || summary.totalLessons || curriculumRes?.totalLessons || 0);
    let completedLessonsCount = 0;

    if (Array.isArray(us.completedLessons)) {
      completedLessonsCount = us.completedLessons.length;
    } else if (us.completedLessons && typeof us.completedLessons === 'object') {
      completedLessonsCount = Object.keys(us.completedLessons).length;
    } else {
      completedLessonsCount = Number(ovStats.completedLessonsCount ?? ov.completedLessonsCount ?? summary.completedLessonsCount ?? 0) || 0;
    }

    if (!totalLessons && stages.length) {
      totalLessons = stages.reduce(function (acc, st) {
        const modCount = Array.isArray(st.modules)
          ? st.modules.reduce(function (mAcc, m) { return mAcc + ((m.lessons && m.lessons.length) || 0); }, 0)
          : 0;
        return acc + (Number(st.totalLessons || st.lessonCount || modCount) || 8);
      }, 0);
    }

    // Notebook counts
    const starredCount = Array.isArray(us.starredWords)
      ? us.starredWords.length
      : Number(ovStats.notebookCount ?? ov.starredCount ?? summary.starredCount ?? 0);

    const mistakesCount = Array.isArray(us.mistakeWords)
      ? us.mistakeWords.length
      : Number(ovStats.mistakeCount ?? ov.mistakesCount ?? summary.mistakesCount ?? 0);

    let dailyTasks = resolveDailyTasks(ov, us);
    const repositories = Array.isArray(sourcesData.repositories) ? sourcesData.repositories : [];

    function renderChecklistItemsHtml() {
      if (!dailyTasks.length) {
        return '<div class="text-muted text-sm">今日暂无行动项，可在下方添加自定义目标。</div>';
      }
      return dailyTasks.map(function (task) {
        return (
          '<div class="task-row ' + (task.done ? 'is-done' : '') + '" data-task-row="' + esc(task.id) + '">' +
            '<label class="task-check-label">' +
              '<input type="checkbox" data-task-toggle="' + esc(task.id) + '" ' + (task.done ? 'checked' : '') + ' />' +
              '<span class="task-label-text">' + esc(task.title) + '</span>' +
            '</label>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-task-go="' + esc(task.id) + '">前往</button>' +
          '</div>'
        );
      }).join('');
    }

    const doneTasksCount = dailyTasks.filter(function (t) { return t.done; }).length;

    container.innerHTML =
      '<div class="no-lookup" id="learn-desk"></div>' +
      '<details class="learn-fold"><summary>词库与课程统计</summary>' +
      '<section class="grid-4 mb-lg">' +
        '<div class="stat-card">' +
          '<div class="stat-label"><span>词汇掌握进度</span><span class="badge badge-outline">13 本词库</span></div>' +
          '<div class="stat-value">' + formatNumber(masteredVocab + learningVocab) + ' <span class="text-sm text-muted font-sans" style="font-weight:500;">/ ' + formatNumber(totalUniqueWords) + '</span></div>' +
          '<div class="stat-meta">' +
            '<span>已牢记 ' + formatNumber(masteredVocab) + ' · 学习中 ' + formatNumber(learningVocab) + '</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-nav="vocab" data-tab="fsrs">背词</button>' +
          '</div>' +
        '</div>' +

        '<div class="stat-card">' +
          '<div class="stat-label"><span>系统课程进度</span><span class="badge badge-outline">Stage 0–5</span></div>' +
          '<div class="stat-value">' + completedLessonsCount + ' <span class="text-sm text-muted font-sans" style="font-weight:500;">/ ' + (totalLessons || 40) + ' 课</span></div>' +
          '<div class="stat-meta">' +
            '<span>六阶渐进精讲讲义</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-nav="curriculum">上课</button>' +
          '</div>' +
        '</div>' +

        '<div class="stat-card">' +
          '<div class="stat-label"><span>FSRS 待复习队列</span><span class="badge badge-outline">抗遗忘</span></div>' +
          '<div class="stat-value">' + formatNumber(dueVocab) + ' <span class="text-sm text-muted font-sans" style="font-weight:500;">词</span></div>' +
          '<div class="stat-meta">' +
            '<span>间隔重复记忆窗口</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-nav="vocab" data-tab="fsrs">复习</button>' +
          '</div>' +
        '</div>' +

        '<div class="stat-card">' +
          '<div class="stat-label"><span>个人词本沉淀</span><span class="badge badge-outline">重点攻坚</span></div>' +
          '<div class="stat-value">' + formatNumber(starredCount + mistakesCount) + ' <span class="text-sm text-muted font-sans" style="font-weight:500;">词</span></div>' +
          '<div class="stat-meta">' +
            '<span>生词 ' + starredCount + ' · 错词 ' + mistakesCount + '</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-nav="vocab" data-tab="notebook">管理</button>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '</details>' +
      '<details class="learn-fold"><summary>自选任务与专项入口</summary>' +
      '<section class="grid-2 mb-lg">' +
        /* Today's Actionable Checklist */
        '<div class="card">' +
          '<div class="card-header">' +
            '<h2 class="card-title">自选学习清单</h2>' +
            '<span id="daily-task-counter" class="badge badge-emerald">已完成 ' + doneTasksCount + ' / ' + dailyTasks.length + '</span>' +
          '</div>' +
          '<div class="card-body">' +
            '<div id="daily-checklist-box" class="task-checklist mb-md">' +
              renderChecklistItemsHtml() +
            '</div>' +
            '<form id="add-daily-task-form" class="flex gap-sm no-lookup">' +
              '<input id="new-daily-task-input" type="text" class="input" placeholder="添加今日学习小目标（例如：完成王陆语料库第 3 章听写）..." />' +
              '<button type="submit" class="btn btn-secondary">添加</button>' +
            '</form>' +
          '</div>' +
        '</div>' +

        /* Direct Skill Simulators Entry Card */
        '<div class="card">' +
          '<div class="card-header">' +
            '<h2 class="card-title">核心专项与模考训练舱</h2>' +
            '<span class="badge badge-outline">专项模拟</span>' +
          '</div>' +
          '<div class="card-body">' +
            '<div class="skill-quick-grid no-lookup">' +
              '<button type="button" class="skill-quick-tile" data-nav="sentence-surgery">' +
                '<div class="skill-quick-head"><span>长难句手术室</span><span class="text-muted text-xs">28 句</span></div>' +
                '<span class="skill-quick-desc">一键剥离主谓宾主干与多重嵌套从句，打通阅读速度与高分句法。</span>' +
              '</button>' +
              '<button type="button" class="skill-quick-tile" data-nav="reading">' +
                '<div class="skill-quick-head"><span>阅读模拟练习</span><span class="text-muted text-xs">双栏同屏</span></div>' +
                '<span class="skill-quick-desc">分屏阅读、原文证据定位与同义替换复盘。</span>' +
              '</button>' +
              '<button type="button" class="skill-quick-tile" data-nav="listening">' +
                '<div class="skill-quick-head"><span>听力精听模考舱</span><span class="text-muted text-xs">Part 1–4</span></div>' +
                '<span class="skill-quick-desc">多角色英美澳音色变速播报、王陆干扰项陷阱提示与盲听逐句跟读。</span>' +
              '</button>' +
              '<button type="button" class="skill-quick-tile" data-nav="writing-speaking">' +
                '<div class="skill-quick-head"><span>写作批改与口语舱</span><span class="text-muted text-xs">对照练习</span></div>' +
                '<span class="skill-quick-desc">图表/议论文四维诊断与中式表达升格；8 大成年人串题母题与录音自检。</span>' +
              '</button>' +
            '</div>' +
            '<div class="callout mt-md" style="padding:11px 14px;">' +
              '<div class="flex-between flex-wrap gap-xs">' +
                '<span class="text-xs text-secondary">需要定制专属作息周期？支持 6 个月集训、9 个月在职稳健、12 个月长线方案。</span>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-nav="diagnostic" data-tab="plans">查看作息表</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '</details>' +
      '<section class="card mb-lg">' +
        '<div class="card-header">' +
          '<div>' +
            '<h2 class="card-title">六阶课程路线</h2>' +
            '<p class="text-xs text-muted mt-xs">选择起点，完成课后表达任务。阶段目标只用于规划，不代表当前考试成绩。</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-nav="curriculum">进入课程目录</button>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="grid-3">' +
            stages.map(function (st) {
              const sid = st.stageId;
              const seqCode = 'STAGE ' + sid;
              const stLessons = Array.isArray(st.lessons)
                ? st.lessons
                : Array.isArray(st.modules)
                ? st.modules.reduce(function (arr, m) { return arr.concat(m.lessons || []); }, [])
                : [];
              const stTotal = Number(st.totalLessons || st.lessonCount || stLessons.length || 8);
              const stDone =
                typeof st.completedCount === 'number'
                  ? st.completedCount
                  : stLessons.length
                  ? stLessons.filter(function (l) { return App.isLessonCompleted(l.lessonId || l.id); }).length
                  : Array.isArray(us.completedLessons)
                  ? us.completedLessons.filter(function (id) { return String(id).startsWith('s' + sid + '_'); }).length
                  : (us.completedLessons && typeof us.completedLessons === 'object')
                  ? Object.keys(us.completedLessons).filter(function (id) { return String(id).startsWith('s' + sid + '_'); }).length
                  : 0;
              const pct = stTotal > 0 ? Math.min(100, Math.round((stDone / stTotal) * 100)) : 0;
              const milestones = Array.isArray(st.milestones) ? st.milestones.slice(0, 3) : [];
              const recBooks = Array.isArray(st.recommendedBooks) ? st.recommendedBooks : [];

              return (
                '<div class="stage-card">' +
                  '<div>' +
                    '<div class="flex-between mb-xs">' +
                      '<span class="stage-seq-num">' + esc(seqCode) + '</span>' +
                      '<span class="badge badge-outline">' + esc(st.targetBand || '') + '</span>' +
                    '</div>' +
                    '<h3 style="font-size:16px;" class="mb-xs">' + esc(st.title || '') + '</h3>' +
                    '<p class="text-xs text-muted mb-sm">' + esc(st.subtitle || '') + '</p>' +
                    '<div class="text-xs text-secondary mb-sm">' +
                      '建议周期 <strong>' + esc(st.recommendedWeeks || 4) + ' 周</strong> · 每日 <strong>' + esc(st.dailyMinutes || 90) + ' 分钟</strong>' +
                    '</div>' +
                    (milestones.length
                      ? '<ul class="stage-milestones mb-sm">' +
                          milestones.map(function (m) {
                            return '<li>' + esc(m.length > 52 ? m.slice(0, 52) + '...' : m) + '</li>';
                          }).join('') +
                        '</ul>'
                      : '') +
                    (recBooks.length
                      ? '<div class="flex flex-wrap gap-xs mt-xs">' +
                          recBooks.slice(0, 2).map(function (bid) {
                            return '<span class="badge badge-outline" style="font-size:11px;">' + esc(BOOK_TITLES[bid] || bid) + '</span>';
                          }).join('') +
                        '</div>'
                      : '') +
                  '</div>' +
                  '<div>' +
                    '<div class="flex-between text-xs text-muted mb-xs">' +
                      '<span>完成度 ' + stDone + ' / ' + stTotal + ' 课</span>' +
                      '<strong class="tabular-nums">' + pct + '%</strong>' +
                    '</div>' +
                    '<div class="progress-track mb-sm">' +
                      '<div class="progress-fill ' + (pct === 100 ? 'emerald' : '') + '" style="width:' + pct + '%"></div>' +
                    '</div>' +
                    '<button type="button" class="btn btn-secondary btn-sm" style="width:100%;" data-stage-jump="' + esc(sid) + '">' +
                      '进入 Stage ' + esc(sid) + ' 课程' +
                    '</button>' +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>' +
      '</section>' +

      /* 5. Open-Source GitHub Data Provenance Explorer */
      '<section class="card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h2 class="card-title">GitHub 开源词库与学术语料溯源</h2>' +
            '<p class="text-xs text-muted mt-xs">本地离线驱动 · 聚合 ' + repositories.length + ' 个开源英语与雅思项目 · 共 ' + formatNumber(totalUniqueWords) + ' 独立词条 / ' + formatNumber(totalEntriesAcrossBooks) + ' 跨书词项</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-nav="vocab">浏览 13 本词书</button>' +
        '</div>' +
        '<div class="card-body">' +
          (repositories.length
            ? '<div class="grid-2">' +
                repositories.map(function (repo) {
                  return (
                    '<div class="card" style="background:var(--bg-surface-alt);box-shadow:none;">' +
                      '<div class="card-body" style="padding:14px 16px;">' +
                        '<div class="flex-between flex-wrap gap-xs mb-xs">' +
                          '<strong style="font-size:14px;color:var(--text-primary);">' + esc(repo.repo || repo.id) + '</strong>' +
                          '<div class="flex items-center gap-xs">' +
                            (repo.stars ? '<span class="badge badge-outline">Stars ' + formatNumber(repo.stars) + '</span>' : '') +
                            '<span class="badge badge-outline">' + esc(repo.license || 'Open Source') + '</span>' +
                          '</div>' +
                        '</div>' +
                        '<p class="text-sm text-secondary mb-xs">' + esc(repo.usage || repo.description || '') + '</p>' +
                        '<div class="flex-between text-xs text-muted mt-xs">' +
                          '<span>路径：<code>' + esc(repo.localRawPath || 'raw_github/') + '</code></span>' +
                          (repo.url ? '<a href="' + esc(repo.url) + '" target="_blank" rel="noopener noreferrer">查看仓库 ↗</a>' : '') +
                        '</div>' +
                      '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>'
            : '<div class="text-sm text-muted">开源词库溯源信息加载中...</div>') +
        '</div>' +
      '</section>';

    window.LearningDesk.mountDesk(container.querySelector('#learn-desk'), stages);

    container.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = btn.getAttribute('data-nav');
        const tab = btn.getAttribute('data-tab');
        App.navigate(target, tab ? { tab: tab } : {});
      });
    });

    container.querySelectorAll('[data-stage-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const sid = btn.getAttribute('data-stage-jump');
        App.navigate('curriculum', { stageId: sid });
      });
    });

    function bindChecklistDom() {
      const box = document.getElementById('daily-checklist-box');
      const counterEl = document.getElementById('daily-task-counter');
      if (!box) return;

      if (counterEl) {
        const doneN = dailyTasks.filter(function (t) { return t.done; }).length;
        counterEl.textContent = '已完成 ' + doneN + ' / ' + dailyTasks.length;
      }

      box.querySelectorAll('[data-task-toggle]').forEach(function (chk) {
        chk.addEventListener('change', async function () {
          const tid = chk.getAttribute('data-task-toggle');
          const taskObj = dailyTasks.find(function (t) { return String(t.id) === String(tid); });
          if (taskObj) {
            taskObj.done = chk.checked;
          }
          box.innerHTML = renderChecklistItemsHtml();
          bindChecklistDom();
          try {
            const res = await App.saveProgress('toggleDailyTask', {
              taskId: tid,
              done: Boolean(taskObj && taskObj.done)
            });
            if (res && Array.isArray(res.todayTasks)) {
              dailyTasks = mapRawTasksArray(res.todayTasks);
              box.innerHTML = renderChecklistItemsHtml();
              bindChecklistDom();
            }
          } catch (err) {
            App.toast(err.message || '保存打卡状态失败', 'error');
          }
        });
      });

      box.querySelectorAll('[data-task-go]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const tid = btn.getAttribute('data-task-go');
          const taskObj = dailyTasks.find(function (t) { return String(t.id) === String(tid); });
          if (taskObj) {
            App.navigate(taskObj.targetView || 'curriculum', taskObj.params || {});
          }
        });
      });
    }

    bindChecklistDom();

    const addTaskForm = document.getElementById('add-daily-task-form');
    const addTaskInput = document.getElementById('new-daily-task-input');
    if (addTaskForm && addTaskInput) {
      addTaskForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const title = addTaskInput.value.trim();
        if (!title) return;
        const newTask = {
          id: 'custom_' + Date.now(),
          title: title,
          done: false,
          targetView: 'curriculum',
          params: {}
        };
        dailyTasks.push(newTask);
        addTaskInput.value = '';
        const box = document.getElementById('daily-checklist-box');
        if (box) {
          box.innerHTML = renderChecklistItemsHtml();
          bindChecklistDom();
        }
        try {
          const res = await App.saveProgress('addDailyTask', {
            title: newTask.title,
            module: 'curriculum'
          });
          if (res && Array.isArray(res.todayTasks)) {
            dailyTasks = mapRawTasksArray(res.todayTasks);
            if (box) {
              box.innerHTML = renderChecklistItemsHtml();
              bindChecklistDom();
            }
          }
          App.toast('已添加今日学习任务', 'success');
        } catch (err) {
          App.toast(err.message || '保存自定义任务失败', 'error');
        }
      });
    }
  };

  /* ========================================================================
     2. Diagnostic Placement & Study Plans View — 入学摸底与规划
     ======================================================================== */
  function normalizeOptionText(opt) {
    if (typeof opt === 'string') return opt;
    if (opt && typeof opt === 'object') {
      return opt.text || opt.label || opt.content || String(opt.value || '');
    }
    return String(opt || '');
  }

  function resolveCorrectIndex(q, options) {
    if (typeof q.answerIndex === 'number') return q.answerIndex;
    if (typeof q.correctIndex === 'number') return q.correctIndex;
    if (typeof q.answer === 'number') return q.answer;

    const ansStr = String(q.answer ?? q.correctAnswer ?? '').trim();
    if (!ansStr) return 0;

    // Single letter A/B/C/D
    if (/^[A-Fa-f]$/.test(ansStr)) {
      return ansStr.toUpperCase().charCodeAt(0) - 65;
    }

    // Match option text or prefix "A. ..."
    for (let i = 0; i < options.length; i++) {
      const txt = normalizeOptionText(options[i]).trim();
      if (txt === ansStr || txt.toLowerCase() === ansStr.toLowerCase()) return i;
      if (/^[A-Da-d][.、)\s]/.test(ansStr) && i === ansStr.toUpperCase().charCodeAt(0) - 65) {
        return i;
      }
    }
    return 0;
  }

  function normalizeTierKey(rawTier) {
    const s = String(rawTier || '').trim();
    if (TIER_META[s]) return s;
    const upper = s.toUpperCase();
    if (upper.startsWith('A2') || upper.includes('HIGH')) return 'A2_HighSchool';
    if (upper.startsWith('B1') || upper.includes('CET4')) return 'B1_CET4';
    if (upper.startsWith('B2') || upper.includes('IELTS6') || upper.includes('6')) return 'B2_IELTS6';
    if (upper.startsWith('C1') || upper.includes('IELTS7') || upper.includes('7')) return 'C1_IELTS7';
    if (upper.startsWith('C2') || upper.includes('IELTS8') || upper.includes('8')) return 'C2_IELTS8';
    return 'B1_CET4';
  }

  // Drafts and historical results use the original option indices. Only the
  // order on screen changes. The round is derived from the preceding report
  // so the same in-progress paper reopens with the same labels.
  function displayOrders(questions, round) {
    let seed = (Math.imul(round, 2654435761) + 137) >>> 0;
    function shuffle(values) {
      for (let i = values.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = Math.floor(seed / 4294967296 * (i + 1));
        [values[i], values[j]] = [values[j], values[i]];
      }
      return values;
    }
    const positions = shuffle(questions.map((_, i) => i % 4));
    return questions.map((q, i) => {
      const order = q.options.map((_, k) => k);
      if (!round) return order; // Past papers predate the display shuffle.
      shuffle(order);
      if (order.length === 4) {
        const at = order.indexOf(q.correctIndex);
        const target = positions[i];
        [order[at], order[target]] = [order[target], order[at]];
      }
      return order;
    });
  }

  function restoreChoices(questions, answers) {
    const choices = {};
    for (const q of questions) {
      const value = answers?.[q.idx] ?? answers?.[q.id];
      if (Number.isInteger(value) && value >= -1 && value < q.options.length) choices[q.idx] = value;
    }
    return choices;
  }

  function placementAdvice(score, mappings) {
    const item = mappings.find(m => score >= m.minScore && score <= m.maxScore);
    return {
      recommendedStage: item?.recommendedStage ?? 0,
      // saveDiagnostic treats recommendedPlanId as an instruction to change
      // the active plan. Recommendations must never perform that action.
      recommendedPlan: item?.recommendedPlanId || '',
      prescription: item?.diagnosisZh || '选择一项需要巩固的能力，换一道题再练。'
    };
  }

  function gradePlacement(questions, choices, mappings, round) {
    const dimensions = {};
    const tierBreakdown = {};
    let score = 0;
    let skipped = 0;
    for (const q of questions) {
      const correct = choices[q.idx] === q.correctIndex;
      if (choices[q.idx] === -1) skipped++;
      if (correct) score++;
      for (const group of [dimensions[q.dimension] ||= { correct: 0, total: 0 },
        tierBreakdown[q.tier] ||= { correct: 0, total: 0 }]) {
        group.total++;
        if (correct) group.correct++;
      }
    }
    return {
      round, score, total: questions.length, skipped,
      percentage: Math.round(100 * score / questions.length),
      answers: { ...choices }, dimensions, tierBreakdown, ...placementAdvice(score, mappings)
    };
  }

  function loadPlacementReport(raw, questions, mappings) {
    if (!raw || !questions.length) return null;
    const answers = restoreChoices(questions, raw.answers);
    const round = Number.isSafeInteger(raw.round) && raw.round > 0 ? raw.round : 0;
    const total = Number(raw.total) || questions.length;
    const score = raw.score == null || String(raw.score).trim() === '' ? NaN : Number(raw.score);
    const graded = Object.keys(answers).length === questions.length
      ? gradePlacement(questions, answers, mappings, round) : null;
    // Never replay free-form, obsolete score predictions from old profiles.
    if (graded && total === questions.length && (raw.score == null || score === graded.score)) return graded;
    if (!Number.isInteger(score) || score < 0 || !Number.isInteger(total) || score > total) return null;
    const advice = total === questions.length ? placementAdvice(score, mappings) : {
      recommendedStage: 0, recommendedPlan: '', prescription: '这份旧卷的题数不同。完成新版摸底后再选择课程起点。'
    };
    const dimensions = {};
    if (total === questions.length) {
      for (const name of Object.keys(window.LearningPlan.dimensions)) {
        const row = raw.dimensions?.[name];
        if (Number.isInteger(row?.correct) && row.correct >= 0 && row.correct <= row.total &&
            row.total === questions.filter(q => q.dimension === name).length) {
          dimensions[name] = { correct: row.correct, total: row.total };
        }
      }
    }
    return { round, score, total, dimensions, percentage: Math.round(100 * score / total), ...advice };
  }

  // Mirror only unacknowledged choices in this tab. The per-profile queue
  // outlives a single render so that leaving mid-request cannot lose a click.
  const placementPending = new Map();
  let placementWrites = Promise.resolve();
  function serialPlacementWrite(work) {
    const request = placementWrites.then(work);
    placementWrites = request.catch(() => false);
    return request;
  }

  function rememberPlacement(key, value) {
    if (value) placementPending.set(key, value);
    else placementPending.delete(key);
    try {
      if (value) window.sessionStorage.setItem(key, JSON.stringify(value));
      else window.sessionStorage.removeItem(key);
    } catch (_) { /* In-memory recovery is available when storage is blocked. */ }
  }

  function pendingPlacement(key) {
    if (placementPending.has(key)) return placementPending.get(key);
    try { return JSON.parse(window.sessionStorage.getItem(key)); } catch (_) { return null; }
  }

  window.Views.renderDiagnostic = async function (container, params = {}) {
    const esc = App.escapeHtml;
    const Plan = window.LearningPlan;
    const owner = App.state.profileVersion;
    const identity = App.state.currentUser ? 'member:' + App.state.currentUser.userKey : 'guest:' + App.state.guestId;
    const key = 'ielts:placement:pending:' + identity;
    let disposed = false;
    let dirty = false;
    let submitting = false;
    let selecting = false;
    let revision = 0;
    const current = () => !disposed && owner === App.state.profileVersion;
    App.registerCleanup(() => {
      disposed = true;
      window.removeEventListener('beforeunload', warnUnsaved);
      if (App.beforeProfileChange === finishPlacement) App.beforeProfileChange = null;
    });

    container.innerHTML = '<div class="initial-loading">正在准备摸底练习…</div>';
    const [diagnostic, curriculum] = await Promise.all([
      App.apiGet('/api/labs/diagnostic').catch(() => null),
      App.apiGet('/api/curriculum').catch(() => null),
      placementWrites
    ]);
    if (!current()) return;
    const data = diagnostic?.lab || diagnostic || {};
    const mappings = Array.isArray(data.bandMapping) ? data.bandMapping : [];
    const questions = (data.questions || []).map((q, idx) => ({
      id: q.id, idx, dimension: q.dimension, tier: normalizeTierKey(q.tier), question: q.question,
      options: q.options.map(normalizeOptionText), correctIndex: resolveCorrectIndex(q, q.options),
      explanation: q.explanationZh || q.explanation
    }));
    const plans = (curriculum?.roadmap || curriculum)?.studyPlans || [];
    const user = App.state.userState || {};
    let report = loadPlacementReport(user.diagnosticResult, questions, mappings);
    let activePlan = user.selectedPlanId || App.state.overview?.userSummary?.selectedPlanId || '';
    let previewPlan = activePlan;
    let tab = params.tab === 'plans' ? 'plans' : 'test';
    let notice = '';
    let draftStatus = '';
    const local = pendingPlacement(key);
    const stamp = user.diagnosticResult?.completedAt || '';
    const cached = restoreChoices(questions, local?.answers);
    const alreadySubmitted = report?.answers && questions.every(q => cached[q.idx] === report.answers[q.idx]);
    // A server-side save may have completed during a reload. Only dismiss the
    // pending copy if that exact paper has since been graded.
    const unsent = Object.keys(cached).length && !(local.stamp !== stamp && alreadySubmitted);
    const answers = { ...restoreChoices(questions, user.diagnosticDraft), ...(unsent ? cached : {}) };
    const answered = () => Object.keys(answers).length;
    const firstEmpty = () => questions.findIndex(q => answers[q.idx] === undefined);
    let cursor = Math.max(0, firstEmpty());
    let taking = !report || answered() > 0;
    let viewAll = false;
    let wrongOnly = false;
    let round = (report?.round || 0) + 1;
    let order = displayOrders(questions, round);
    if (local && !unsent && alreadySubmitted) rememberPlacement(key, null);
    if (unsent && answered()) {
      dirty = true;
      draftStatus = '已恢复此标签页未同步的作答。请重试保存。';
    } else if (answered()) draftStatus = '已恢复上次作答。';

    function warnUnsaved(event) {
      if (dirty || submitting) {
        event.preventDefault();
        event.returnValue = '';
      }
    }

    async function finishPlacement() {
      if (dirty && !submitting) syncDraft();
      await placementWrites;
      return !dirty && !submitting && !selecting;
    }
    window.addEventListener('beforeunload', warnUnsaved);
    App.beforeProfileChange = finishPlacement;

    function setSyncState(message, failed = false) {
      draftStatus = message;
      if (!current()) return;
      const status = container.querySelector('[data-draft-state]');
      if (status) status.textContent = message;
      const retry = container.querySelector('[data-retry-draft]');
      if (retry) retry.hidden = !failed;
    }

    function syncDraft() {
      const serial = ++revision;
      const copy = { ...answers };
      dirty = true;
      rememberPlacement(key, { stamp: App.state.userState?.diagnosticResult?.completedAt || '', answers: copy });
      setSyncState('正在保存…');
      return serialPlacementWrite(async () => {
        if (owner !== App.state.profileVersion || serial !== revision) return false;
        try {
          await App.apiPost('/api/user/practice', { action: 'diagnosticDraft', answers: copy });
          if (owner !== App.state.profileVersion || serial !== revision) return false;
          if (App.state.userState) App.state.userState.diagnosticDraft = copy;
          dirty = false;
          rememberPlacement(key, null);
          setSyncState('作答已保存');
          return true;
        } catch (_) {
          if (serial === revision) setSyncState('作答尚未同步，请重试保存。', true);
          return false;
        }
      });
    }

    function syncLabel() {
      return `<div class="placement-sync" role="status">
        <span data-draft-state>${esc(draftStatus)}</span>
        <button class="learn-link" data-retry-draft ${dirty && draftStatus !== '正在保存…' ? '' : 'hidden'}>重试保存</button>
      </div>`;
    }

    function renderOptions(q, indices, selected, reveal) {
      return indices.map((index, position) => {
        const chosen = selected === index;
        const correct = reveal && index === q.correctIndex;
        const cls = correct ? ' correct' : chosen ? (reveal ? ' wrong' : ' selected') : '';
        const note = correct ? (chosen ? '已选，正确' : '正确答案') : reveal && chosen ? '你的选择' : '';
        const body = `<span class="option-letter">${String.fromCharCode(65 + position)}</span>
          <span>${esc(q.options[index])} ${note ? '<small>（' + note + '）</small>' : ''}</span>`;
        return reveal ? `<div class="option-card${cls}">${body}</div>` :
          `<button class="option-card${cls}" data-q-idx="${q.idx}" data-opt-idx="${index}" aria-pressed="${chosen}">${body}</button>`;
      }).join('');
    }

    function renderQuestion(q) {
      const selected = answers[q.idx];
      const meta = TIER_META[q.tier];
      return `<section class="card mb-md placement-question" tabindex="-1" id="diag-q-card-${q.idx}">
        <div class="card-header">
          <strong>第 ${q.idx + 1} / ${questions.length} 题</strong>
          <span class="text-xs text-muted">${esc(meta.label)} · ${esc(Plan.dimensions[q.dimension])}</span>
        </div>
        <div class="card-body">
          <div class="placement-prompt">${App.renderMarkdown(q.question)}</div>
          <div class="option-list">${renderOptions(q, order[q.idx], selected, false)}</div>
          <button class="btn btn-ghost btn-sm mt-sm" data-q-idx="${q.idx}" data-opt-idx="-1" aria-pressed="${selected === -1}">
            ${selected === -1 ? '已标记暂时不会' : '暂时不会，交卷后复习'}
          </button>
        </div>
        ${viewAll ? '' : `<div class="card-footer">
          <button class="btn btn-secondary" id="prev-q-btn" ${cursor ? '' : 'disabled'}>上一题</button>
          ${cursor + 1 < questions.length ? '<button class="btn btn-secondary" id="next-q-btn">下一题</button>' :
            '<button class="btn btn-primary" id="finish-q-btn">提交摸底</button>'}
        </div>`}
      </section>`;
    }

    function renderExam() {
      const count = answered();
      const unknown = Object.values(answers).filter(value => value === -1).length;
      return `${report ? `<div class="callout callout-info placement-row mb-md">
          <span>上次答对 ${report.score} / ${report.total} 题。返回报告会保留本轮作答。</span>
          <button class="btn btn-secondary btn-sm" id="cancel-retake-btn">查看上次报告</button>
        </div>` : ''}
        <div class="placement-row mb-sm">
          <div><strong>已填 ${count} / ${questions.length} 题</strong>　<span class="text-xs text-muted">其中 ${unknown} 题暂时不会</span></div>
          <button class="btn btn-secondary btn-sm" id="toggle-exam-mode-btn">${viewAll ? '逐题作答' : '查看全卷'}</button>
        </div>
        <progress class="placement-progress" aria-label="答题进度" value="${count}" max="${questions.length}"></progress>
        <div class="diag-layout no-lookup">
          <div>${viewAll ? questions.map(renderQuestion).join('') : renderQuestion(questions[cursor])}</div>
          <aside class="card card-body placement-index">
            <h2 class="card-title">题号导航</h2>
            <div class="q-nav-grid mt-sm">${questions.map(q => {
              const picked = answers[q.idx];
              const current = cursor === q.idx && !viewAll;
              const status = picked === -1 ? '暂时不会' : picked === undefined ? '未答' : '已作答';
              return `<button class="q-nav-dot${current ? ' current' : picked === -1 ? ' unclear' : picked === undefined ? '' : ' answered'}"
                data-jump-q="${q.idx}" aria-label="第 ${q.idx + 1} 题，${status}" aria-current="${current}">${q.idx + 1}</button>`;
            }).join('')}</div>
            <p class="text-xs text-muted mt-sm">选项可修改。标记“暂时不会”按未答对计，交卷后可在复测清单练习。</p>
            ${syncLabel()}
            <button class="btn btn-primary" id="submit-diag-btn">提交并查看建议</button>
          </aside>
        </div>`;
    }

    function renderReport() {
      const focus = Plan.weakest(report);
      const labels = Plan.dimensions;
      const plansReady = plans.some(p => p.planId === report.recommendedPlan);
      const indices = displayOrders(questions, report.round);
      const review = report.answers && questions.filter(q => !wrongOnly || report.answers[q.idx] !== q.correctIndex);
      return `<section class="card card-body">
        <div class="placement-row">
          <div>
            <h2 class="card-title">最近一次摸底</h2>
            <p class="placement-score">${report.score}<span> / ${report.total} 题答对 · ${report.percentage}%</span></p>
            ${report.skipped ? '<p class="text-xs text-muted">其中 ' + report.skipped + ' 题标记为暂时不会。</p>' : ''}
          </div>
          <button class="btn btn-secondary" id="retake-diag-btn">${answered() ? '继续未交卷的摸底' : '再做一次'}</button>
        </div>
        ${answered() ? syncLabel() : ''}
        <div class="learn-dimensions">
          ${Object.entries(labels).map(([key, name]) => {
            const row = report.dimensions[key];
            return `<button class="learn-dimension" data-dimension="${key}">
              <span>${esc(name)}</span>
              <strong>${row ? row.correct + ' / ' + row.total : '—'}</strong>
              <small>${focus === key ? '建议先练' : '换题练习'}</small>
            </button>`;
          }).join('')}
        </div>
        <div class="callout callout-info">
          <h3>建议从 Stage ${report.recommendedStage} 开始</h3>
          <p>${esc(report.prescription)}</p>
          <div class="placement-row mt-sm">
            <button class="btn btn-primary btn-sm" id="jump-rec-stage-btn">进入建议课程</button>
            <button class="btn btn-secondary btn-sm" id="go-rec-vocab-btn">练习对应词书</button>
            ${plansReady ? '<button class="btn btn-secondary btn-sm" id="go-study-plans-btn">预览推荐计划</button>' : ''}
          </div>
        </div>
        ${report.tierBreakdown ? `<details class="mt-md"><summary>按题组查看表现</summary>
          ${Object.entries(report.tierBreakdown).map(([tier, row]) => `
            <div class="tier-bar-row">
              <span>${esc(TIER_META[tier]?.label || '综合练习')}</span>
              <progress class="placement-progress" aria-label="答对数" value="${row.correct}" max="${row.total}"></progress>
              <span>${row.correct} / ${row.total}</span>
            </div>`).join('')}
        </details>` : ''}
        ${!report.round ? '<p class="text-xs text-muted mt-sm">旧报告保留原成绩。部分题目文字已校订，选项仍按原位置对应。</p>' : ''}
      </section>
      ${review ? `<section class="mt-md">
        <div class="placement-row mb-sm">
          <h2 class="card-title">逐题复盘 · ${review.length} 题</h2>
          <div class="pill-group">
            <button class="pill-btn${wrongOnly ? '' : ' active'}" data-review-filter="all">全部</button>
            <button class="pill-btn${wrongOnly ? ' active' : ''}" data-review-filter="wrong">错题与暂时不会</button>
          </div>
        </div>
        ${review.length ? review.map(q => {
          const choice = report.answers[q.idx];
          const right = choice === q.correctIndex;
          return `<details class="card card-body mb-sm placement-review" ${!right ? 'open' : ''}>
            <summary>第 ${q.idx + 1} 题 · ${esc(labels[q.dimension])} · ${choice === -1 ? '暂时不会' : right ? '答对' : '答错'}</summary>
            <div class="placement-prompt mt-sm">${App.renderMarkdown(q.question)}</div>
            <div class="option-list">${renderOptions(q, indices[q.idx], choice, true)}</div>
            <p class="callout callout-gold mt-sm">${esc(q.explanation)}</p>
          </details>`;
        }).join('') : '<p>这一卷没有错题。可以选一个维度，用新的材料验证。</p>'}
      </section>` : '<p class="mt-sm">旧报告没有可核对的完整选项记录。保留已有总分，重做后可查看逐题复盘。</p>'}`;
    }

    function renderPlans() {
      if (!plans.length) return '<p class="callout">计划数据尚未加载。<button class="learn-link" data-reload>重新加载</button></p>';
      const selected = plans.find(p => p.planId === activePlan);
      const preview = plans.find(p => p.planId === previewPlan) || selected || plans[0];
      return `<p class="text-sm text-secondary mb-md">${selected ? '当前使用 ' + esc(selected.name) : '尚未选择长期计划'}。预览不改变计划。首页的每日练习时长可单独调整。</p>
        <div class="grid-3 mb-md">
          ${plans.map(plan => {
            const active = activePlan === plan.planId;
            const viewing = preview.planId === plan.planId;
            return `<section class="card card-body placement-plan${active ? ' is-active' : ''}">
              <div class="placement-row">
                <span class="text-xs text-muted">${esc(plan.totalWeeks)} 周练习计划</span>
                ${active ? '<span class="badge badge-emerald">当前使用</span>' : ''}
                ${report?.recommendedPlan === plan.planId ? '<span class="badge badge-navy">摸底推荐</span>' : ''}
              </div>
              <h2 class="card-title">${esc(plan.name)}</h2>
              <p class="text-sm text-secondary">${esc(plan.targetUser || '')}</p>
              <div class="placement-row">
                <button class="btn btn-secondary btn-sm" data-preview-plan="${esc(plan.planId)}" aria-pressed="${viewing}">${viewing ? '正在预览' : '查看安排'}</button>
                ${active ? '' : '<button class="btn btn-primary btn-sm" data-select-plan="' + esc(plan.planId) + '">选择此计划</button>'}
              </div>
            </section>`;
          }).join('')}
        </div>
        <section id="placement-schedule" class="card card-body" tabindex="-1">
          <h2 class="card-title">${esc(preview.name)} · 每周安排</h2>
          ${(preview.weeklySchedule || []).map(phase => `<section class="placement-phase">
            <h3>${esc(phase.phase)}</h3>
            ${(phase.dailyRoutine || []).map(row => `<div class="placement-slot"><span>${esc(row.slot)}</span><p>${esc(row.task)}</p></div>`).join('')}
          </section>`).join('')}
          <button class="btn btn-secondary mt-md" id="plan-start-course-btn">进入 Stage ${report?.recommendedStage ?? 0} 课程</button>
        </section>`;
    }

    async function submit() {
      const missing = firstEmpty();
      if (missing >= 0) {
        cursor = missing;
        viewAll = false;
        notice = '还有 ' + (questions.length - answered()) + ' 题未填。不会的题可以标记为暂时不会。';
        paint();
        container.querySelector('.placement-question')?.focus();
        return;
      }
      const result = gradePlacement(questions, answers, mappings, round);
      const items = questions.map(q => ({
        id: q.id, tag: q.dimension, dimension: q.dimension, correct: answers[q.idx] === q.correctIndex
      }));
      submitting = true;
      notice = '正在保存摸底结果…';
      paint();
      try {
        const outcome = await serialPlacementWrite(async () => {
          if (owner !== App.state.profileVersion) return;
          // saveDiagnostic includes every answer, even when a previous
          // autosave was interrupted. It also clears the stored draft.
          const saved = await App.saveProgress('saveDiagnostic', { result });
          if (!saved || owner !== App.state.profileVersion) return;
          dirty = false;
          rememberPlacement(key, null);
          if (App.state.userState) {
            App.state.userState.diagnosticDraft = null;
            if (!App.state.userState.diagnosticResult?.completedAt) App.state.userState.diagnosticResult = result;
          }
          const log = await App.recordPractice({ skill: 'diagnostic', unitId: 'placement', items }).catch(() => null);
          return { synced: Boolean(log) };
        });
        if (!current()) return;
        if (!outcome) throw new Error('placement not saved');
        report = result;
        round++;
        order = displayOrders(questions, round);
        Object.keys(answers).forEach(k => delete answers[k]);
        cursor = 0;
        taking = false;
        wrongOnly = false;
        viewAll = false;
        draftStatus = '';
        notice = outcome.synced ? '' : '摸底报告已保存，练习记录暂未同步。请先在下方查看错题。';
        window.scrollTo(0, 0);
      } catch (_) {
        notice = '摸底报告未能保存。作答已保留，请重试提交。';
      } finally {
        submitting = false;
        if (current()) paint();
      }
    }

    async function choosePlan(id) {
      if (selecting || activePlan === id || !plans.some(p => p.planId === id)) return;
      selecting = true;
      notice = '正在保存计划…';
      paint();
      try {
        const saved = await serialPlacementWrite(() =>
          owner === App.state.profileVersion && App.saveProgress('selectPlan', { planId: id }));
        if (!current()) return;
        if (!saved || (saved.userState?.selectedPlanId && saved.userState.selectedPlanId !== id)) {
          throw new Error('plan not saved');
        }
        activePlan = previewPlan = id;
        notice = '已保存所选计划。';
      } catch (_) {
        notice = '计划未能保存。仍在使用原计划，请重试。';
      } finally {
        selecting = false;
        if (current()) paint();
      }
    }

    function paint() {
      if (!current()) return;
      const plansTab = tab === 'plans';
      container.innerHTML = `<div class="placement">
        <header class="page-header">
          <div><h1 class="page-title">英语基础摸底与学习规划</h1>
            <p class="page-subtitle">30 道题，每项能力 6 题。结果用于选择课程起点，不预测雅思成绩。</p>
          </div>
        </header>
        <div class="tabs-bar no-lookup">
          <button class="tab-btn${plansTab ? '' : ' active'}" data-diag-tab="test">五项基础摸底</button>
          <button class="tab-btn${plansTab ? ' active' : ''}" data-diag-tab="plans">长期练习计划</button>
        </div>
        <p class="placement-notice" role="status">${esc(notice)}</p>
        ${plansTab ? renderPlans() : questions.length ? (taking ? renderExam() : renderReport()) :
          '<p class="callout">摸底题暂时不可用。<button class="learn-link" data-reload>重新加载</button></p>'}
      </div>`;
      if (submitting || selecting) {
        container.querySelectorAll('button').forEach(btn => { btn.disabled = true; });
        return;
      }
      function click(selector, handler) {
        container.querySelectorAll(selector).forEach(btn => {
          btn.onclick = () => {
            if (current() && !submitting && !selecting) return handler(btn);
          };
        });
      }
      click('[data-diag-tab]', btn => { tab = btn.dataset.diagTab; notice = ''; paint(); });
      click('[data-reload]', () => App.navigate('diagnostic', { tab }));
      click('[data-retry-draft]', syncDraft);
      click('[data-opt-idx]', btn => {
        const idx = Number(btn.dataset.qIdx);
        answers[idx] = Number(btn.dataset.optIdx);
        syncDraft();
        notice = '';
        if (!viewAll) cursor = Math.min(idx + 1, questions.length - 1);
        paint();
        if (!viewAll) {
          const active = container.querySelector('.placement-question');
          active?.focus({ preventScroll: true });
          if (active?.getBoundingClientRect?.().top < 68) active.scrollIntoView({ block: 'start' });
        } else {
          const selected = Array.from(container.querySelectorAll('[data-opt-idx]'))
            .find(el => el.dataset.qIdx === btn.dataset.qIdx && el.dataset.optIdx === btn.dataset.optIdx);
          selected?.focus({ preventScroll: true });
        }
      });
      const changeQuestion = index => {
        cursor = Math.max(0, Math.min(questions.length - 1, index));
        paint();
        container.querySelector('#diag-q-card-' + cursor)?.focus();
      };
      click('[data-jump-q]', btn => changeQuestion(Number(btn.dataset.jumpQ)));
      click('#toggle-exam-mode-btn', () => { viewAll = !viewAll; changeQuestion(cursor); });
      click('#prev-q-btn', () => changeQuestion(cursor - 1));
      click('#next-q-btn', () => changeQuestion(cursor + 1));
      click('#submit-diag-btn', submit);
      click('#finish-q-btn', submit);
      click('#cancel-retake-btn', () => { taking = false; notice = ''; paint(); });
      click('#retake-diag-btn', () => {
        taking = true;
        cursor = Math.max(0, firstEmpty());
        notice = '';
        paint();
      });
      click('[data-review-filter]', btn => { wrongOnly = btn.dataset.reviewFilter === 'wrong'; paint(); });
      click('[data-dimension]', btn => App.navigate('practice', { dimension: btn.dataset.dimension }));
      click('#jump-rec-stage-btn', () => App.navigate('curriculum', { stageId: report.recommendedStage }));
      click('#go-rec-vocab-btn', () => {
        const stage = (curriculum?.roadmap?.stages || []).find(s => s.stageId === report.recommendedStage);
        const books = ['stage0_highschool', 'stage1_cet4', 'stage2_ielts_bible', 'stage3_reading_538', 'stage4_ielts_real_high'];
        App.navigate('vocab', { tab: 'fsrs', bookId: stage?.recommendedBooks?.[0] || books[report.recommendedStage] });
      });
      click('#go-study-plans-btn', () => {
        previewPlan = report.recommendedPlan;
        tab = 'plans';
        notice = '';
        paint();
      });
      click('[data-preview-plan]', btn => {
        previewPlan = btn.dataset.previewPlan;
        notice = '';
        paint();
        container.querySelector('#placement-schedule')?.focus();
      });
      click('[data-select-plan]', btn => choosePlan(btn.dataset.selectPlan));
      click('#plan-start-course-btn', () => App.navigate('curriculum', { stageId: report?.recommendedStage ?? 0 }));
    }
    paint();
  };
})();
