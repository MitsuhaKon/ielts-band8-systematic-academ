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
    A2_HighSchool: { code: 'A2', label: 'A2 · 高中核心唤醒级', bandHint: '对应 4.0–5.0 地基' },
    B1_CET4: { code: 'B1', label: 'B1 · 四级语法桥梁级', bandHint: '对应 5.0–5.5 进阶' },
    B2_IELTS6: { code: 'B2', label: 'B2 · 雅思 6.0–6.5 破冰级', bandHint: '对应主流合格线' },
    C1_IELTS7: { code: 'C1', label: 'C1 · 雅思 7.0–7.5 高分级', bandHint: '对应名校学术线' },
    C2_IELTS8: { code: 'C2', label: 'C2 · 雅思 8.0+ 大师登顶级', bandHint: '对应高阶同义替换与长难句' }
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
    const blueprint =
      ov.scoreBlueprint ||
      roadmap.scoreBlueprint || {
        overall: 8.0,
        listening: 8.5,
        reading: 8.5,
        writing: 7.5,
        speaking: 7.5,
        rationale:
          '雅思总分采取 0.25 进位制：四科均分达 7.75 即官方进位为 8.0！中国成年考生最稳健路径是：客观输入项听力与阅读锤炼至 8.5–9.0，主观输出项写作与口语稳扎稳打冲 7.0–7.5。'
      };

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

    const diagResult = us.diagnosticResult || us.diagnostic || null;
    const lastLesson = us.lastLesson || ov.lastLesson || null;
    let dailyTasks = resolveDailyTasks(ov, us);
    const repositories = Array.isArray(sourcesData.repositories) ? sourcesData.repositories : [];

    // Recommended starting stage
    const recommendedStageId =
      lastLesson && lastLesson.stageId !== undefined
        ? lastLesson.stageId
        : diagResult && diagResult.recommendedStage !== undefined
        ? diagResult.recommendedStage
        : 0;

    const continueBtnText = lastLesson && lastLesson.title
      ? '继续学习：' + lastLesson.title.slice(0, 18) + (lastLesson.title.length > 18 ? '...' : '')
      : '开始 Stage ' + recommendedStageId + ' 系统课程';

    const diagBtnText = diagResult
      ? ('入学定级报告（预估 ' + (diagResult.estimatedBand || '6.0') + ' 分）')
      : '30 题入学摸底定级';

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
      /* 1. Editorial Hero + Integrated Band 8.0 Score Blueprint Matrix */
      '<section class="editorial-hero">' +
        '<div class="editorial-hero-left">' +
          '<div>' +
            '<div class="editorial-eyebrow">' +
              '<span class="editorial-eyebrow-dot" aria-hidden="true"></span>' +
              '<span>高中英语起点 · 六阶系统重塑体系</span>' +
            '</div>' +
            '<h1 class="editorial-title">从零唤醒英语地基，循序进阶雅思 8.0</h1>' +
            '<p class="editorial-desc">' +
              '摒弃晦涩语法黑话与万能套话模板。以「直白讲透底层逻辑 → 剑桥学术语料输入 → 四科机考闭环实训」为主线，整合 13 本开源分级词库（' +
              formatNumber(totalUniqueWords) + ' 独立词条 / ' + formatNumber(totalEntriesAcrossBooks) + ' 精校词项），稳步建立学术英语能力。' +
            '</p>' +
          '</div>' +
          '<div>' +
            '<div class="editorial-actions no-lookup">' +
              '<button type="button" id="hero-continue-btn" class="btn btn-primary btn-lg">' + esc(continueBtnText) + '</button>' +
              '<button type="button" id="hero-diag-btn" class="btn btn-secondary btn-lg">' + esc(diagBtnText) + '</button>' +
              '<button type="button" id="hero-fsrs-btn" class="btn btn-secondary btn-lg">今日 FSRS 单词记忆</button>' +
            '</div>' +
            '<div class="editorial-lookup-strip no-lookup">' +
              '<span>全站任意英文<strong>双击即查</strong>，点击体验：</span>' +
              '<button type="button" id="demo-lookup-btn" class="lookup-demo-word">pivotal</button>' +
              '<button type="button" class="lookup-demo-word" data-demo-word="ameliorate">ameliorate</button>' +
              '<button type="button" class="lookup-demo-word" data-demo-word="ubiquitous">ubiquitous</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="editorial-score-panel">' +
          '<div class="score-panel-top">' +
            '<div class="score-panel-overall">' +
              '<span class="score-panel-big">' + Number(blueprint.overall || 8.0).toFixed(1) + '</span>' +
              '<span class="score-panel-label">目标总分 Target Band</span>' +
            '</div>' +
            '<span class="badge badge-outline">均分 7.75 进位 8.0</span>' +
          '</div>' +
          '<div class="score-matrix-2x2 no-lookup">' +
            '<button type="button" class="score-matrix-item" data-nav="listening" title="前往听力精听舱">' +
              '<span class="score-matrix-skill">听力 Listening</span>' +
              '<span class="score-matrix-val">' + Number(blueprint.listening || 8.5).toFixed(1) + '</span>' +
            '</button>' +
            '<button type="button" class="score-matrix-item" data-nav="reading" title="前往阅读机考舱">' +
              '<span class="score-matrix-skill">阅读 Reading</span>' +
              '<span class="score-matrix-val">' + Number(blueprint.reading || 8.5).toFixed(1) + '</span>' +
            '</button>' +
            '<button type="button" class="score-matrix-item" data-nav="writing" title="前往写作工坊">' +
              '<span class="score-matrix-skill">写作 Writing</span>' +
              '<span class="score-matrix-val">' + Number(blueprint.writing || 7.5).toFixed(1) + '</span>' +
            '</button>' +
            '<button type="button" class="score-matrix-item" data-nav="speaking" title="前往口语模考舱">' +
              '<span class="score-matrix-skill">口语 Speaking</span>' +
              '<span class="score-matrix-val">' + Number(blueprint.speaking || 7.5).toFixed(1) + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="score-panel-note">' +
            '成年学习者高容错配分策略：客观输入项（听/读）冲刺 8.5 奠定基本盘，主观输出项（写/说）稳扎 7.0–7.5 即可总分进位 8.0。' +
          '</div>' +
        '</div>' +
      '</section>' +

      /* 2. 4 Clean Metric Tiles (Zero Rainbow Left Stripes) */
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

      /* 3. Two-Column Section: Today's Checklist + Direct Skill Studios */
      '<section class="grid-2 mb-lg">' +
        /* Today's Actionable Checklist */
        '<div class="card">' +
          '<div class="card-header">' +
            '<h2 class="card-title">今日学习清单</h2>' +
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
            '<span class="badge badge-outline">全真机考交互</span>' +
          '</div>' +
          '<div class="card-body">' +
            '<div class="skill-quick-grid no-lookup">' +
              '<button type="button" class="skill-quick-tile" data-nav="sentence-surgery">' +
                '<div class="skill-quick-head"><span>长难句手术室</span><span class="text-muted text-xs">28 句</span></div>' +
                '<span class="skill-quick-desc">一键剥离主谓宾主干与多重嵌套从句，打通阅读速度与高分句法。</span>' +
              '</button>' +
              '<button type="button" class="skill-quick-tile" data-nav="reading">' +
                '<div class="skill-quick-head"><span>阅读真题机考舱</span><span class="text-muted text-xs">双栏同屏</span></div>' +
                '<span class="skill-quick-desc">1:1 还原机考分屏高亮、倒计时判分、原文证据定位与同义替换复盘。</span>' +
              '</button>' +
              '<button type="button" class="skill-quick-tile" data-nav="listening">' +
                '<div class="skill-quick-head"><span>听力精听模考舱</span><span class="text-muted text-xs">Part 1–4</span></div>' +
                '<span class="skill-quick-desc">多角色英美澳音色变速播报、王陆干扰项陷阱提示与盲听逐句跟读。</span>' +
              '</button>' +
              '<button type="button" class="skill-quick-tile" data-nav="writing-speaking">' +
                '<div class="skill-quick-head"><span>写作批改与口语舱</span><span class="text-muted text-xs">四维评分</span></div>' +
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

      /* 4. Stage 0 -> Stage 5 Mastery Roadmap Cards */
      '<section class="card mb-lg">' +
        '<div class="card-header">' +
          '<div>' +
            '<h2 class="card-title">六阶通关路线图 (Stage 0 → Stage 5)</h2>' +
            '<p class="text-xs text-muted mt-xs">从 48 国际音标连读与高中 3500 词唤醒起步，逐阶攻克长难句、剑桥同义替换、学术名物化写作与考前冲刺</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-nav="curriculum">进入课程目录</button>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="grid-3">' +
            stages.map(function (st) {
              const sid = st.stageId;
              const seqCode = 'STAGE 0' + sid;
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

    /* Bind Dashboard Events */
    const continueBtn = document.getElementById('hero-continue-btn');
    if (continueBtn) {
      continueBtn.addEventListener('click', function () {
        if (lastLesson && lastLesson.lessonId) {
          App.navigate('curriculum', { stageId: lastLesson.stageId ?? 0, lessonId: lastLesson.lessonId });
        } else {
          App.navigate('curriculum', { stageId: recommendedStageId });
        }
      });
    }

    const diagBtn = document.getElementById('hero-diag-btn');
    if (diagBtn) {
      diagBtn.addEventListener('click', function () {
        App.navigate('diagnostic');
      });
    }

    const fsrsBtn = document.getElementById('hero-fsrs-btn');
    if (fsrsBtn) {
      fsrsBtn.addEventListener('click', function () {
        App.navigate('vocab', { tab: 'fsrs' });
      });
    }

    const demoLookupBtn = document.getElementById('demo-lookup-btn');
    if (demoLookupBtn) {
      demoLookupBtn.addEventListener('click', function () {
        App.lookupWord('pivotal', demoLookupBtn);
      });
    }

    container.querySelectorAll('[data-demo-word]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const w = btn.getAttribute('data-demo-word');
        if (w) App.lookupWord(w, btn);
      });
    });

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

  function evaluateBandMapping(score, total, bandMapping, tierStats) {
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    const mappings = Array.isArray(bandMapping) ? bandMapping : [];

    for (let i = 0; i < mappings.length; i++) {
      const m = mappings[i] || {};
      let minS = m.minScore ?? m.min;
      let maxS = m.maxScore ?? m.max;

      if (minS === undefined && Array.isArray(m.scoreRange) && m.scoreRange.length >= 2) {
        minS = Number(m.scoreRange[0]);
        maxS = Number(m.scoreRange[1]);
      } else if (minS === undefined && typeof m.scoreRange === 'string') {
        const parts = m.scoreRange.match(/(\d+)\s*[-~–to]+\s*(\d+)/i);
        if (parts) {
          minS = Number(parts[1]);
          maxS = Number(parts[2]);
        }
      }

      if (typeof minS === 'number' && typeof maxS === 'number') {
        if (score >= minS && score <= maxS) {
          return formatMappingResult(m, score, total, pct, tierStats);
        }
      } else if (typeof m.minPercent === 'number' && typeof m.maxPercent === 'number') {
        if (pct >= m.minPercent && pct <= m.maxPercent) {
          return formatMappingResult(m, score, total, pct, tierStats);
        }
      }
    }

    // Fallback percentage-based academic placement
    let fallback = null;
    if (pct < 38) {
      fallback = {
        estimatedBand: '4.0 – 4.5',
        recommendedStage: 0,
        recommendedPlan: 'plan_12m_solid',
        prescription:
          '您的英语地基处于沉睡状态（高中词汇与基础句型存在较多断层）。好消息是这完全符合多年未碰英语的正常规律！请直接从 Stage 0（唤醒与地基重塑期）起步，花4周把48个国际音标连读、五大句型骨架和《高中核心唤醒词库》吃透，切勿盲目刷剑桥真题。'
      };
    } else if (pct < 58) {
      fallback = {
        estimatedBand: '5.0 – 5.5',
        recommendedStage: 1,
        recommendedPlan: 'plan_9m_steady',
        prescription:
          '您保留了不错的高中基础词感，但在长难句嵌套从句拆解与四六级学术词伙上开始出现瓶颈。建议快速浏览 Stage 0 连读规则后，重点从 Stage 1（桥梁进阶期）切入，每天在「长难句手术室」精拆3句真题长难句并同步推进四六级核心词书。'
      };
    } else if (pct < 76) {
      fallback = {
        estimatedBand: '6.0 – 6.5',
        recommendedStage: 2,
        recommendedPlan: 'plan_9m_steady',
        prescription:
          '您已具备扎实的词汇与语法底子（相当于大学四六级良好水平），但在 C1/C2 学术同义替换识别和严谨逻辑判断上仍有失分。建议从 Stage 2（雅思破冰与规则精通期）起步，掌握平行阅读法、零脑补 T/F/NG 法则与大小作文 PEEL 标准骨架，稳冲 7.0+。'
      };
    } else {
      fallback = {
        estimatedBand: '7.0+',
        recommendedStage: 3,
        recommendedPlan: 'plan_6m_intensive',
        prescription:
          '太棒了！您的英语底子非常优秀，A2–B2 基础题几乎零失误。您冲击总分 8.0 的核心胜负手在于：C1/C2 高阶同义替换敏感度、阅读极难 NG 刀锋辨析以及写作「名物化 + 学术降调 Hedging」升格。建议直接从 Stage 3 高分突破期切入，全力向 8.0–8.5 登顶！'
      };
    }
    return Object.assign({ score: score, total: total, percentage: pct, tierBreakdown: tierStats }, fallback);
  }

  function formatMappingResult(m, score, total, pct, tierStats) {
    let recStage = m.recommendedStage ?? m.startStage ?? m.stage ?? 0;
    if (typeof recStage === 'string') {
      const matchNum = recStage.match(/\d+/);
      recStage = matchNum ? Number(matchNum[0]) : 0;
    }
    return {
      score: score,
      total: total,
      percentage: pct,
      estimatedBand: String(m.estimatedBand || m.band || m.currentBand || '5.5'),
      recommendedStage: Number(recStage) || 0,
      recommendedPlan: m.recommendedPlan || m.planId || 'plan_9m_steady',
      prescription:
        m.prescription ||
        m.advice ||
        m.description ||
        m.summary ||
        '建议按照推荐起始阶段循序渐进完成课程与配套开源词书训练，稳扎稳打冲击总分 8.0。',
      tierBreakdown: tierStats
    };
  }

  window.Views.renderDiagnostic = async function (container, params) {
    const esc = App.escapeHtml;
    let activeTab = (params && params.tab === 'plans') ? 'plans' : 'test';

    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在加载五阶自适应入学摸底题库与冲8规划表...</p>' +
      '</div>';

    const [diagRes, currRes] = await Promise.all([
      App.apiGet('/api/labs/diagnostic').catch(function () { return null; }),
      App.apiGet('/api/curriculum').catch(function () { return null; })
    ]);

    const diagData = (diagRes && (diagRes.lab || diagRes)) || {};
    const rawQuestions = Array.isArray(diagData.questions) ? diagData.questions : [];
    const bandMapping = Array.isArray(diagData.bandMapping) ? diagData.bandMapping : [];

    const roadmap = (currRes && (currRes.roadmap || currRes)) || {};
    const studyPlans =
      Array.isArray(roadmap.studyPlans) && roadmap.studyPlans.length
        ? roadmap.studyPlans
        : FALLBACK_PLANS;

    // Normalize questions cleanly
    const questions = rawQuestions.map(function (q, idx) {
      const opts = Array.isArray(q.options || q.choices) ? (q.options || q.choices) : [];
      return {
        idx: idx,
        id: q.id || q.qId || ('diag_q_' + (idx + 1)),
        tier: normalizeTierKey(q.tier || q.level || q.difficulty),
        skill: q.skill || q.category || q.type || '综合测评',
        passage: q.passage || q.context || q.readingText || '',
        question: q.question || q.prompt || q.stem || '',
        options: opts.map(normalizeOptionText),
        correctIndex: resolveCorrectIndex(q, opts),
        explanation: q.explanation || q.explanationZh || q.analysis || ''
      };
    });

    const us = App.state.userState || (App.state.overview && App.state.overview.userState) || {};
    let savedReport = us.diagnosticResult || us.diagnostic || null;
    let selectedPlanId = us.selectedPlanId || us.activePlanId || us.studyPlanId || 'plan_9m_steady';

    // Exam interactive state
    let isTakingExam = !savedReport;
    let viewAllMode = false;
    let currentQIdx = 0;
    const userAnswers = {}; // idx -> chosenOptionIndex
    let latestSubmission = savedReport;
    let reviewOnlyWrong = false;

    function renderView() {
      container.innerHTML =
        '<div class="page-header">' +
          '<div>' +
            '<h1 class="page-title">入学摸底定级与冲 8.0 作息规划</h1>' +
            '<p class="page-subtitle">精准定位 A2(高中) → C2(雅思8.0) 五阶真实能力断层，匹配最适合你的起始课程与每日时间表</p>' +
          '</div>' +
        '</div>' +

        '<div class="tabs-bar no-lookup">' +
          '<button type="button" class="tab-btn ' + (activeTab === 'test' ? 'active' : '') + '" data-diag-tab="test">' +
            '30题五阶自适应摸底测试' +
          '</button>' +
          '<button type="button" class="tab-btn ' + (activeTab === 'plans' ? 'active' : '') + '" data-diag-tab="plans">' +
            '6 / 9 / 12 个月专属冲8作息规划' +
          '</button>' +
        '</div>' +

        '<div id="diag-tab-panel"></div>';

      container.querySelectorAll('[data-diag-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeTab = btn.getAttribute('data-diag-tab');
          renderView();
        });
      });

      const panel = document.getElementById('diag-tab-panel');
      if (activeTab === 'test') {
        renderTestTab(panel);
      } else {
        renderPlansTab(panel);
      }
    }

    function renderReportBannerHtml(rep) {
      if (!rep) return '';
      const tierKeys = ['A2_HighSchool', 'B1_CET4', 'B2_IELTS6', 'C1_IELTS7', 'C2_IELTS8'];
      const breakdown = rep.tierBreakdown || {};

      const barsHtml = tierKeys.map(function (tk) {
        const meta = TIER_META[tk];
        const st = breakdown[tk] || { correct: 0, total: 0, percent: 0 };
        const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : (st.percent || 0);
        const fillClass = pct >= 75 ? 'emerald' : pct >= 50 ? '' : 'gold';
        return (
          '<div class="tier-bar-row">' +
            '<div class="text-sm font-bold">' + esc(meta.label) + '</div>' +
            '<div class="progress-track" style="height:11px;">' +
              '<div class="progress-fill ' + fillClass + '" style="width:' + pct + '%"></div>' +
            '</div>' +
            '<div class="text-xs text-secondary" style="text-align:right;">' +
              '<strong>' + (st.correct ?? 0) + '/' + (st.total ?? 0) + '</strong> (' + pct + '%)' +
            '</div>' +
          '</div>'
        );
      }).join('');

      return (
        '<div class="card mb-lg">' +
          '<div class="card-header" style="background:var(--navy-soft);">' +
            '<div class="flex items-center gap-sm">' +
              '<span class="badge badge-navy">最新诊断报告</span>' +
              '<h2 class="card-title">您的五阶英语能力画像与冲 8.0 处方</h2>' +
            '</div>' +
            '<button type="button" id="retake-diag-btn" class="btn btn-secondary btn-sm">重新开始完整测试</button>' +
          '</div>' +
          '<div class="card-body">' +
            '<div class="grid-3 mb-md">' +
              '<div class="stat-card stat-indigo">' +
                '<div class="stat-label">摸底卷总得分</div>' +
                '<div class="stat-value">' + esc(rep.score ?? 0) + ' <span class="text-sm text-muted">/ ' + esc(rep.total ?? questions.length) + '</span></div>' +
                '<div class="stat-meta">总正确率 ' + esc(rep.percentage ?? 0) + '%</div>' +
              '</div>' +
              '<div class="stat-card stat-gold">' +
                '<div class="stat-label">当前预估雅思起点水平</div>' +
                '<div class="stat-value" style="color:var(--gold);">Band ' + esc(rep.estimatedBand || '5.5') + '</div>' +
                '<div class="stat-meta">目标终点：Overall Band 8.0</div>' +
              '</div>' +
              '<div class="stat-card stat-emerald">' +
                '<div class="stat-label">强烈推荐起始阶段</div>' +
                '<div class="stat-value" style="color:var(--emerald);">Stage ' + esc(rep.recommendedStage ?? 0) + '</div>' +
                '<div class="stat-meta">' +
                  '<button type="button" id="jump-rec-stage-btn" class="btn btn-emerald btn-sm">进入 Stage ' + esc(rep.recommendedStage ?? 0) + ' 课程 →</button>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="grid-2">' +
              '<div class="card" style="background:var(--bg-surface-alt);">' +
                '<div class="card-body">' +
                  '<h3 style="font-size:15px;" class="mb-sm">五阶难度梯度能力拆解 (A2 → C2)</h3>' +
                  barsHtml +
                '</div>' +
              '</div>' +
              '<div class="callout callout-gold" style="display:flex;flex-direction:column;justify-content:space-between;">' +
                '<div>' +
                  '<div class="callout-title">个性化冲 8.0 诊断处方</div>' +
                  '<p class="text-sm">' + esc(rep.prescription || '') + '</p>' +
                '</div>' +
                '<div class="flex flex-wrap gap-sm mt-md">' +
                  '<button type="button" id="go-study-plans-btn" class="btn btn-primary btn-sm">匹配专属每日作息方案 →</button>' +
                  '<button type="button" id="go-rec-vocab-btn" class="btn btn-secondary btn-sm">前往对应阶段开源词书</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    function renderTestTab(panel) {
      if (!questions.length) {
        panel.innerHTML =
          '<div class="empty-state">' +
            '<h3>摸底测试题库正在准备中</h3>' +
            '<p class="mt-xs">请稍后刷新页面，或先前往「6/9/12个月专属冲8作息规划」选项卡选择您的学习计划。</p>' +
          '</div>';
        return;
      }

      // If user has a report and isn't actively retaking
      if (!isTakingExam && latestSubmission) {
        let reviewHtml = '';
        if (Object.keys(userAnswers).length > 0) {
          const filteredQs = questions.filter(function (q) {
            if (!reviewOnlyWrong) return true;
            return userAnswers[q.idx] !== q.correctIndex;
          });

          reviewHtml =
            '<div class="card">' +
              '<div class="card-header">' +
                '<h3 class="card-title">逐题答案与名师中文精析 (' + filteredQs.length + ' 题)</h3>' +
                '<div class="pill-group no-lookup">' +
                  '<button type="button" class="pill-btn ' + (!reviewOnlyWrong ? 'active' : '') + '" data-review-filter="all">全部题目</button>' +
                  '<button type="button" class="pill-btn ' + (reviewOnlyWrong ? 'active' : '') + '" data-review-filter="wrong">仅看错题/未答</button>' +
                '</div>' +
              '</div>' +
              '<div class="card-body">' +
                (filteredQs.length === 0
                  ? '<div class="callout callout-emerald">太厉害了！您在本次测试中全部答对，没有任何错题！</div>'
                  : filteredQs.map(function (q) {
                      const chosen = userAnswers[q.idx];
                      const isRight = chosen === q.correctIndex;
                      const tMeta = TIER_META[q.tier] || TIER_META.B1_CET4;
                      return (
                        '<div class="card mb-md" style="border-color:' + (isRight ? 'var(--emerald-border)' : 'var(--rose-border)') + ';">' +
                          '<div class="card-body">' +
                            '<div class="flex-between flex-wrap gap-xs mb-sm">' +
                              '<div class="flex items-center gap-xs">' +
                                '<span class="badge ' + (isRight ? 'badge-emerald' : 'badge-rose') + '">' +
                                  (isRight ? '✓ 回答正确' : '✕ 回答有误') + ' · 第 ' + (q.idx + 1) + ' 题' +
                                '</span>' +
                                '<span class="badge badge-navy">' + esc(tMeta.label) + '</span>' +
                                (q.skill ? '<span class="badge badge-outline">' + esc(q.skill) + '</span>' : '') +
                              '</div>' +
                            '</div>' +
                            (q.passage
                              ? '<div class="callout callout-info mb-sm font-serif text-sm">' + esc(q.passage) + '</div>'
                              : '') +
                            '<p class="font-bold mb-sm">' + esc(q.question) + '</p>' +
                            '<div class="option-list mb-sm">' +
                              q.options.map(function (optText, oi) {
                                const letter = String.fromCharCode(65 + oi);
                                const cls =
                                  oi === q.correctIndex
                                    ? 'correct'
                                    : oi === chosen
                                    ? 'wrong'
                                    : '';
                                return (
                                  '<div class="option-card ' + cls + '" style="cursor:default;padding:9px 13px;">' +
                                    '<span class="option-letter">' + letter + '</span>' +
                                    '<span class="text-sm">' + esc(optText) +
                                      (oi === q.correctIndex ? ' <strong>（正确答案）</strong>' : '') +
                                      (oi === chosen && oi !== q.correctIndex ? ' （您的选择）' : '') +
                                    '</span>' +
                                  '</div>'
                                );
                              }).join('') +
                            '</div>' +
                            (q.explanation
                              ? '<div class="callout callout-gold text-sm"><strong>解析：</strong>' + esc(q.explanation) + '</div>'
                              : '') +
                          '</div>' +
                        '</div>'
                      );
                    }).join('')) +
              '</div>' +
            '</div>';
        }

        panel.innerHTML = renderReportBannerHtml(latestSubmission) + reviewHtml;
        bindReportButtons(panel, latestSubmission);
        return;
      }

      // Active Interactive Exam UI
      const answeredCount = Object.keys(userAnswers).length;
      const pctDone = Math.round((answeredCount / questions.length) * 100);
      const curQ = questions[currentQIdx] || questions[0];
      const curTierMeta = TIER_META[curQ.tier] || TIER_META.B1_CET4;

      function renderSingleQuestionCard(q) {
        const tm = TIER_META[q.tier] || TIER_META.B1_CET4;
        const chosen = userAnswers[q.idx];
        return (
          '<div class="card mb-md" id="diag-q-card-' + q.idx + '">' +
            '<div class="card-header">' +
              '<div class="flex items-center gap-xs flex-wrap">' +
                '<span class="badge badge-navy">第 ' + (q.idx + 1) + ' / ' + questions.length + ' 题</span>' +
                '<span class="badge badge-gold">' + esc(tm.label) + '</span>' +
                (q.skill ? '<span class="badge badge-outline">' + esc(q.skill) + '</span>' : '') +
              '</div>' +
              '<span class="text-xs text-muted">' + esc(tm.bandHint) + '</span>' +
            '</div>' +
            '<div class="card-body">' +
              (q.passage
                ? '<div class="callout callout-info mb-md">' +
                    '<div class="text-xs font-bold text-muted mb-xs">阅读微语境 / 背景短文（支持双击查词，建议测试时凭真实语感作答）：</div>' +
                    '<div class="font-serif">' + esc(q.passage) + '</div>' +
                  '</div>'
                : '') +
              '<h3 style="font-size:17px;line-height:1.55;" class="mb-md">' + esc(q.question) + '</h3>' +
              '<div class="option-list no-lookup">' +
                q.options.map(function (optText, oi) {
                  const letter = String.fromCharCode(65 + oi);
                  const isSel = chosen === oi;
                  return (
                    '<button type="button" class="option-card ' + (isSel ? 'selected' : '') + '" data-q-idx="' + q.idx + '" data-opt-idx="' + oi + '">' +
                      '<span class="option-letter">' + letter + '</span>' +
                      '<span style="flex:1;">' + esc(optText) + '</span>' +
                    '</button>'
                  );
                }).join('') +
              '</div>' +
            '</div>' +
            (!viewAllMode
              ? '<div class="card-footer no-lookup">' +
                  '<button type="button" class="btn btn-secondary btn-sm" id="prev-q-btn" ' + (q.idx === 0 ? 'disabled' : '') + '>← 上一题</button>' +
                  '<span class="text-xs text-muted">提示：拿不准的题请凭第一直觉选择，切勿百度查词以保证定级准确</span>' +
                  (q.idx < questions.length - 1
                    ? '<button type="button" class="btn btn-primary btn-sm" id="next-q-btn">下一题 →</button>'
                    : '<button type="button" class="btn btn-emerald btn-sm" id="finish-q-btn">✓ 完成并交卷</button>') +
                '</div>'
              : '') +
          '</div>'
        );
      }

      panel.innerHTML =
        (savedReport
          ? '<div class="callout callout-info mb-md flex-between flex-wrap gap-sm">' +
              '<span>您有一份历史摸底记录（预估 Band ' + esc(savedReport.estimatedBand) + ' · 推荐 Stage ' + esc(savedReport.recommendedStage) + '）。正在进行新一轮摸底测试。</span>' +
              '<button type="button" id="cancel-retake-btn" class="btn btn-secondary btn-sm">返回查看上次报告</button>' +
            '</div>'
          : '') +

        '<div class="diag-layout">' +
          /* Left Question Workspace */
          '<div>' +
            '<div class="card mb-md">' +
              '<div class="card-body" style="padding:14px 20px;">' +
                '<div class="flex-between flex-wrap gap-sm mb-xs">' +
                  '<span class="text-sm font-bold">作答进度：已答 ' + answeredCount + ' / ' + questions.length + ' 题 (' + pctDone + '%)</span>' +
                  '<button type="button" id="toggle-exam-mode-btn" class="btn btn-ghost btn-sm no-lookup">' +
                    (viewAllMode ? '切换为逐题专注模式' : '切换为全卷一览模式') +
                  '</button>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill" style="width:' + pctDone + '%"></div></div>' +
              '</div>' +
            '</div>' +

            (viewAllMode
              ? questions.map(renderSingleQuestionCard).join('')
              : renderSingleQuestionCard(curQ)) +
          '</div>' +

          /* Right Question Navigator Card */
          '<div class="card no-lookup" style="position:sticky;top:82px;">' +
            '<div class="card-header">' +
              '<h3 class="card-title" style="font-size:14.8px;">题号导航盘</h3>' +
              '<span class="badge badge-outline">' + answeredCount + '/' + questions.length + '</span>' +
            '</div>' +
            '<div class="card-body">' +
              '<div class="q-nav-grid mb-md">' +
                questions.map(function (q) {
                  const isAns = userAnswers[q.idx] !== undefined;
                  const isCur = !viewAllMode && q.idx === currentQIdx;
                  return (
                    '<button type="button" class="q-nav-dot ' + (isCur ? 'current' : isAns ? 'answered' : '') + '" data-jump-q="' + q.idx + '">' +
                      (q.idx + 1) +
                    '</button>'
                  );
                }).join('') +
              '</div>' +
              '<div class="text-xs text-muted mb-md">' +
                '当前梯度：<strong>' + esc(curTierMeta.code) + '</strong>（全卷覆盖 A2 高中 → C2 雅思8分 5个梯度）' +
              '</div>' +
              '<button type="button" id="submit-diag-btn" class="btn btn-emerald" style="width:100%;">' +
                '交卷并生成冲8诊断报告' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      // Bind Exam Controls
      const cancelRetakeBtn = document.getElementById('cancel-retake-btn');
      if (cancelRetakeBtn) {
        cancelRetakeBtn.onclick = function () {
          isTakingExam = false;
          renderTestTab(panel);
        };
      }

      const modeBtn = document.getElementById('toggle-exam-mode-btn');
      if (modeBtn) {
        modeBtn.onclick = function () {
          viewAllMode = !viewAllMode;
          renderTestTab(panel);
        };
      }

      panel.querySelectorAll('[data-opt-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const qi = Number(btn.getAttribute('data-q-idx'));
          const oi = Number(btn.getAttribute('data-opt-idx'));
          userAnswers[qi] = oi;
          if (!viewAllMode && qi < questions.length - 1) {
            // Brief visual highlight then advance smoothly
            currentQIdx = qi + 1;
          }
          renderTestTab(panel);
        });
      });

      panel.querySelectorAll('[data-jump-q]').forEach(function (dot) {
        dot.addEventListener('click', function () {
          const qi = Number(dot.getAttribute('data-jump-q'));
          currentQIdx = qi;
          if (viewAllMode) {
            const el = document.getElementById('diag-q-card-' + qi);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            renderTestTab(panel);
          }
        });
      });

      const prevBtn = document.getElementById('prev-q-btn');
      const nextBtn = document.getElementById('next-q-btn');
      const finishBtn = document.getElementById('finish-q-btn');
      const submitBtn = document.getElementById('submit-diag-btn');

      if (prevBtn) {
        prevBtn.onclick = function () {
          if (currentQIdx > 0) {
            currentQIdx--;
            renderTestTab(panel);
          }
        };
      }
      if (nextBtn) {
        nextBtn.onclick = function () {
          if (currentQIdx < questions.length - 1) {
            currentQIdx++;
            renderTestTab(panel);
          }
        };
      }

      async function handleDiagnosticSubmit() {
        const answeredN = Object.keys(userAnswers).length;
        if (answeredN === 0) {
          App.toast('请至少作答部分题目后再交卷诊断', 'warning');
          return;
        }

        let score = 0;
        const tierStats = {
          A2_HighSchool: { correct: 0, total: 0, percent: 0 },
          B1_CET4: { correct: 0, total: 0, percent: 0 },
          B2_IELTS6: { correct: 0, total: 0, percent: 0 },
          C1_IELTS7: { correct: 0, total: 0, percent: 0 },
          C2_IELTS8: { correct: 0, total: 0, percent: 0 }
        };

        questions.forEach(function (q) {
          const bucket = tierStats[q.tier] || (tierStats[q.tier] = { correct: 0, total: 0, percent: 0 });
          bucket.total++;
          if (userAnswers[q.idx] === q.correctIndex) {
            score++;
            bucket.correct++;
          }
        });

        Object.keys(tierStats).forEach(function (k) {
          const b = tierStats[k];
          b.percent = b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0;
        });

        const resultObj = evaluateBandMapping(score, questions.length, bandMapping, tierStats);
        resultObj.completedAt = new Date().toISOString();

        latestSubmission = resultObj;
        savedReport = resultObj;
        isTakingExam = false;
        reviewOnlyWrong = false;

        try {
          await App.saveProgress('saveDiagnostic', {
            diagnosticResult: resultObj,
            score: resultObj.score,
            total: resultObj.total,
            percentage: resultObj.percentage,
            estimatedBand: resultObj.estimatedBand,
            recommendedStage: resultObj.recommendedStage,
            tierBreakdown: resultObj.tierBreakdown,
            prescription: resultObj.prescription
          });
          App.toast('摸底诊断完成！已为您生成专属冲 8.0 起点方案', 'success');
        } catch (err) {
          App.toast('诊断已完成（本地保存提示：' + err.message + '）', 'warning');
        }

        window.scrollTo(0, 0);
        renderTestTab(panel);
      }

      if (finishBtn) finishBtn.onclick = handleDiagnosticSubmit;
      if (submitBtn) submitBtn.onclick = handleDiagnosticSubmit;
    }

    function bindReportButtons(panel, rep) {
      const retakeBtn = document.getElementById('retake-diag-btn');
      if (retakeBtn) {
        retakeBtn.onclick = function () {
          Object.keys(userAnswers).forEach(function (k) { delete userAnswers[k]; });
          currentQIdx = 0;
          isTakingExam = true;
          renderTestTab(panel);
        };
      }

      const jumpStageBtn = document.getElementById('jump-rec-stage-btn');
      if (jumpStageBtn) {
        jumpStageBtn.onclick = function () {
          App.navigate('curriculum', { stageId: rep.recommendedStage ?? 0 });
        };
      }

      const goPlansBtn = document.getElementById('go-study-plans-btn');
      if (goPlansBtn) {
        goPlansBtn.onclick = function () {
          if (rep.recommendedPlan) selectedPlanId = rep.recommendedPlan;
          activeTab = 'plans';
          renderView();
        };
      }

      const goVocabBtn = document.getElementById('go-rec-vocab-btn');
      if (goVocabBtn) {
        const stageToBook = {
          0: 'stage0_highschool',
          1: 'stage1_cet4',
          2: 'stage2_ielts_bible',
          3: 'stage3_reading_538',
          4: 'stage4_ielts_real_high',
          5: 'stage3_wanglu_corpus'
        };
        goVocabBtn.onclick = function () {
          App.navigate('vocab', { bookId: stageToBook[rep.recommendedStage] || 'stage0_highschool' });
        };
      }

      panel.querySelectorAll('[data-review-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          reviewOnlyWrong = btn.getAttribute('data-review-filter') === 'wrong';
          renderTestTab(panel);
        });
      });
    }

    /* Tab 2: 6 / 9 / 12 Months Study Plans */
    function renderPlansTab(panel) {
      const currentPlan =
        studyPlans.find(function (p) { return p.planId === selectedPlanId; }) ||
        studyPlans[0];

      panel.innerHTML =
        '<div class="grid-3 mb-lg">' +
          studyPlans.map(function (plan) {
            const isSelected = plan.planId === currentPlan.planId;
            return (
              '<div class="card" style="border-width:2px;border-color:' + (isSelected ? 'var(--navy)' : 'var(--border-color)') + ';">' +
                '<div class="card-body" style="display:flex;flex-direction:column;justify-content:space-between;height:100%;gap:14px;">' +
                  '<div>' +
                    '<div class="flex-between mb-xs">' +
                      '<span class="badge ' + (isSelected ? 'badge-emerald' : 'badge-navy') + '">' +
                        (isSelected ? '✓ 当前激活方案' : (plan.totalWeeks + ' 周通关计划')) +
                      '</span>' +
                      '<span class="text-xs text-muted">共 ' + esc(plan.totalWeeks) + ' 周</span>' +
                    '</div>' +
                    '<h3 style="font-size:16.5px;" class="mb-xs">' + esc(plan.name) + '</h3>' +
                    '<p class="text-sm text-secondary">' + esc(plan.targetUser || '') + '</p>' +
                  '</div>' +
                  '<button type="button" class="btn ' + (isSelected ? 'btn-emerald' : 'btn-primary') + ' btn-sm no-lookup" data-select-plan="' + esc(plan.planId) + '">' +
                    (isSelected ? '✓ 已设为我的专属冲8方案' : '启用此作息方案') +
                  '</button>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>' +

        /* Detailed Phase-by-Phase Daily Time-Slot Schedule Table */
        '<div class="card">' +
          '<div class="card-header">' +
            '<div>' +
              '<h2 class="card-title">' + esc(currentPlan.name) + ' — 分阶段每日作息执行表</h2>' +
              '<p class="text-xs text-muted mt-xs">适合人群：' + esc(currentPlan.targetUser || '') + '</p>' +
            '</div>' +
            '<button type="button" class="btn btn-gold btn-sm no-lookup" id="plan-start-course-btn">立即按此方案开始上课 →</button>' +
          '</div>' +
          '<div class="card-body">' +
            (Array.isArray(currentPlan.weeklySchedule)
              ? currentPlan.weeklySchedule.map(function (phaseObj) {
                  const routines = Array.isArray(phaseObj.dailyRoutine) ? phaseObj.dailyRoutine : [];
                  return (
                    '<div class="mb-lg">' +
                      '<h3 style="font-size:15.8px;color:var(--navy);" class="mb-sm">' + esc(phaseObj.phase || '') + '</h3>' +
                      '<div class="table-responsive" style="border:1px solid var(--border-color);border-radius:var(--radius-md);">' +
                        '<table class="data-table">' +
                          '<thead>' +
                            '<tr>' +
                              '<th style="width:210px;">每日黄金时段</th>' +
                              '<th>核心执行动作与量化指标</th>' +
                            '</tr>' +
                          '</thead>' +
                          '<tbody>' +
                            routines.map(function (r) {
                              return (
                                '<tr>' +
                                  '<td><span class="badge badge-gold">' + esc(r.slot || '') + '</span></td>' +
                                  '<td>' + esc(r.task || '') + '</td>' +
                                '</tr>'
                              );
                            }).join('') +
                          '</tbody>' +
                        '</table>' +
                      '</div>' +
                    '</div>'
                  );
                }).join('')
              : '<div class="text-muted">暂无阶段日程数据</div>') +
          '</div>' +
        '</div>';

      panel.querySelectorAll('[data-select-plan]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const pid = btn.getAttribute('data-select-plan');
          selectedPlanId = pid;
          renderPlansTab(panel);
          try {
            await App.saveProgress('selectPlan', {
              planId: pid,
              selectedPlanId: pid
            });
            App.toast('已为您激活并保存专属冲 8.0 作息方案！', 'success');
          } catch (err) {
            App.toast(err.message || '保存方案失败', 'error');
          }
        });
      });

      const startCourseBtn = document.getElementById('plan-start-course-btn');
      if (startCourseBtn) {
        startCourseBtn.onclick = function () {
          const recStage = savedReport ? (savedReport.recommendedStage ?? 0) : 0;
          App.navigate('curriculum', { stageId: recStage });
        };
      }
    }

    renderView();
  };
})();
