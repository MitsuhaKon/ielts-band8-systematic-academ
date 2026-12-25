/* ==========================================================================
   IELTS 8.0 学术重塑院 — 开源词库与 FSRS 科学记忆中心 (views_vocab.js)
   13 GitHub Wordbooks Hub · FSRS Spaced Repetition · Wang Lu Dictation
   120+ Synonym Upgrade Arena · Starred & Mistake Notebook Offline Export
   ========================================================================== */

window.Views = window.Views || {};

(function () {
  'use strict';

  const STAGE_META = {
    0: {
      badge: 'Stage 0 · 地基唤醒',
      title: 'Stage 0：高中核心词汇唤醒（起点 → 5.0）',
      desc: '适合多年未碰英语的朋友：先把沉睡的高中 3500+ 基础词汇激活至“听音能辨、见词秒懂”，再进入雅思专项。',
      colorClass: 'badge-navy'
    },
    1: {
      badge: 'Stage 1 · 四六级桥梁',
      title: 'Stage 1：四六级与核心短语桥梁（5.0 → 6.0）',
      desc: '平滑填补高中到雅思 6.0 之间的词汇鸿沟，重点攻克动词词组与日常学术高频词。',
      colorClass: 'badge-purple'
    },
    2: {
      badge: 'Stage 2 · 雅思核心',
      title: 'Stage 2：雅思听说读写核心场景库（6.0 → 7.0）',
      desc: '进入正统雅思备考：22 大主题《词汇真经》、王陆 807 听力必背、十大听力场景词与口语高频 900 句。',
      colorClass: 'badge-emerald'
    },
    3: {
      badge: 'Stage 3 · 语料库与学术',
      title: 'Stage 3：王陆语料库拼写、刘洪波阅读考点词 & AWL 570 学术词族（7.0 → 8.0）',
      desc: '冲 8 核心分水岭！听力语料库 1.25x~1.5x 变速听写训练零失误拼写，阅读 538 考点词与 AWL 570 打通学术读写。',
      colorClass: 'badge-gold'
    },
    4: {
      badge: 'Stage 4 · 真题冲8高阶',
      title: 'Stage 4：剑桥真题高频与 7000 词 C1/C2 全覆盖（7.5 → 8.5+）',
      desc: '全面扫清剑桥雅思阅读 Passage 3 与听力 Part 4 高难词汇盲区，冲击阅读/听力 8.5+ 满分档。',
      colorClass: 'badge-rose'
    }
  };

  const LISTENING_BOOK_IDS = new Set([
    'stage3_wanglu_corpus',
    'stage2_listening_807',
    'stage2_listening_scenes',
    'stage4_ielts_real_high',
    'stage2_oral_900'
  ]);

  function injectVocabExtraStyles() {
    if (document.getElementById('vocab-extra-styles')) return;
    const style = document.createElement('style');
    style.id = 'vocab-extra-styles';
    style.textContent = `
      .vocab-summary-strip {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 12px;
        margin-bottom: 18px;
      }
      @media (max-width: 1100px) {
        .vocab-summary-strip {
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        }
      }
      @media (max-width: 680px) {
        .vocab-summary-strip {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .vocab-summary-strip .stat-card:first-child {
          grid-column: 1 / -1;
        }
      }
      .vocab-stage-section {
        margin-bottom: 26px;
      }
      .vocab-stage-banner {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
        padding: 13px 18px;
        background: var(--bg-surface-alt);
        border: 1px solid var(--border-color);
        border-left: 4px solid var(--navy);
        border-radius: var(--radius-md);
        margin-bottom: 14px;
      }
      .vocab-book-card {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 100%;
        transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
      }
      .vocab-book-card:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-md);
        border-color: var(--navy-border);
      }
      .mastery-seg-track {
        height: 9px;
        border-radius: 999px;
        background: var(--bg-hover);
        overflow: hidden;
        display: flex;
        width: 100%;
        border: 1px solid var(--border-color);
      }
      .mastery-seg-mastered { background: var(--emerald); height: 100%; transition: width 0.3s ease; }
      .mastery-seg-learning { background: var(--gold); height: 100%; transition: width 0.3s ease; }
      .mastery-seg-due { background: var(--rose); height: 100%; transition: width 0.3s ease; }
      .vocab-word-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 315px), 1fr));
        gap: 14px;
      }
      .vocab-word-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-lg);
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 9px;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .vocab-word-card:hover {
        border-color: var(--navy-border);
        box-shadow: var(--shadow-xs);
      }
      .vocab-word-headword {
        font-family: var(--font-sans);
        font-size: 21px;
        font-weight: 800;
        color: var(--text-primary);
        letter-spacing: -0.01em;
      }
      .phonetic-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 12.5px;
        font-family: var(--font-sans);
        background: var(--bg-surface-alt);
        border: 1px solid var(--border-color);
        color: var(--text-secondary);
        cursor: pointer;
        transition: all 0.14s ease;
      }
      .phonetic-chip:hover {
        border-color: var(--navy);
        color: var(--navy);
        background: var(--navy-soft);
      }
      .star-toggle-btn {
        border: 1px solid var(--border-color);
        background: var(--bg-surface-alt);
        color: var(--text-muted);
        border-radius: 8px;
        padding: 4px 9px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.14s ease;
      }
      .star-toggle-btn:hover {
        border-color: var(--gold);
        color: var(--gold);
      }
      .star-toggle-btn.is-starred {
        background: var(--gold-soft);
        border-color: var(--gold);
        color: var(--gold);
      }
      .fsrs-btn.good-emerald {
        background: var(--emerald-soft);
        border-color: var(--emerald);
        color: var(--emerald);
      }
      .fsrs-btn.easy-indigo {
        background: var(--indigo-soft);
        border-color: var(--indigo);
        color: var(--indigo);
      }
      .flashcard-word-hero {
        font-size: 38px;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: var(--text-primary);
        margin: 8px 0 6px;
        word-break: break-word;
      }
      .flashcard-context-box {
        margin-top: 16px;
        padding: 12px 16px;
        border-radius: var(--radius-md);
        background: var(--bg-surface-alt);
        border: 1px dashed var(--border-strong);
        font-family: var(--font-serif);
        font-size: 15.5px;
        color: var(--text-secondary);
        max-width: 560px;
        width: 100%;
      }
      .dictation-diff-box {
        font-family: var(--font-mono);
        font-size: 22px;
        letter-spacing: 1px;
        padding: 14px 16px;
        border-radius: var(--radius-md);
        background: var(--bg-surface-alt);
        border: 1px solid var(--border-color);
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 3px;
      }
      .syn-ladder-row {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 7px 0;
        border-bottom: 1px dashed var(--border-color);
      }
      .syn-ladder-row:last-child {
        border-bottom: none;
      }
      .syn-band-tag {
        min-width: 82px;
        text-align: center;
        font-size: 11.5px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 6px;
        flex-shrink: 0;
        margin-top: 2px;
      }
      .syn-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 600;
        border: 1px solid var(--border-color);
        background: var(--bg-surface-alt);
        color: var(--text-primary);
        cursor: pointer;
        transition: all 0.13s ease;
      }
      .syn-chip:hover {
        border-color: var(--navy);
        background: var(--navy-soft);
        color: var(--navy);
        transform: translateY(-1px);
      }
      .syn-chip.band85 {
        background: var(--gold-soft);
        border-color: var(--gold-border);
        color: var(--gold);
      }
      .syn-chip.band85:hover {
        border-color: var(--gold);
      }
      .cambridge-pair-box {
        background: var(--bg-surface-alt);
        border: 1px solid var(--border-color);
        border-left: 3.5px solid var(--indigo);
        border-radius: var(--radius-md);
        padding: 10px 13px;
        font-size: 13.5px;
      }
      @media (max-width: 680px) {
        .flashcard-word-hero { font-size: 28px; }
        .dictation-diff-box { font-size: 18px; padding: 10px 12px; }
        .syn-band-tag { min-width: 72px; font-size: 11px; }
      }
    `;
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------------------
     Utility & Defensive Normalizers
     ------------------------------------------------------------------------ */
  function esc(val) {
    if (window.App && typeof App.escapeHtml === 'function') {
      return App.escapeHtml(val == null ? '' : String(val));
    }
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanWordForTTS(raw) {
    if (!raw) return '';
    return String(raw)
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\bsb\.?\b/gi, 'somebody')
      .replace(/\bsth\.?\b/gi, 'something')
      .replace(/[=/]/g, ' or ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function speakText(text, opts = {}) {
    const clean = cleanWordForTTS(text);
    if (!clean) return;
    if (window.App && typeof App.speak === 'function') {
      App.speak(clean, {
        accent: opts.accent || (App.state && App.state.accent) || 'en-GB',
        rate: opts.rate || 1.0,
        pitch: opts.pitch || 1.0,
        onEnd: opts.onEnd
      });
    }
  }

  function getStarredSet() {
    const set = new Set();
    const us = (window.App && App.state && App.state.userState) || {};
    const candidates = [
      us.starredWords,
      us.notebook && us.notebook.starred,
      us.notebook && us.notebook.words,
      Array.isArray(us.notebook) ? us.notebook : null
    ];
    candidates.forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((item) => {
          const w = typeof item === 'string' ? item : item && item.word;
          if (w) set.add(String(w).toLowerCase());
        });
      } else if (arr && typeof arr === 'object') {
        Object.keys(arr).forEach((k) => {
          if (arr[k]) set.add(String(k).toLowerCase());
        });
      }
    });
    return set;
  }

  function getMistakeSet() {
    const set = new Set();
    const us = (window.App && App.state && App.state.userState) || {};
    const candidates = [
      us.mistakeWords,
      us.mistakes,
      us.notebook && us.notebook.mistakes,
      us.notebook && us.notebook.mistake
    ];
    candidates.forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((item) => {
          const w = typeof item === 'string' ? item : item && item.word;
          if (w) set.add(String(w).toLowerCase());
        });
      } else if (arr && typeof arr === 'object') {
        Object.keys(arr).forEach((k) => {
          if (arr[k]) set.add(String(k).toLowerCase());
        });
      }
    });
    return set;
  }

  async function updateNotebookWord(word, listType, action, bookId) {
    if (!word) return null;
    try {
      if (window.App && typeof App.toggleNotebookWord === 'function') {
        return await App.toggleNotebookWord(word, listType, action, bookId || '');
      }
    } catch (_) {
      // Fallback to direct endpoints below
    }
    try {
      return await App.apiPost('/api/vocab/notebook', {
        word,
        listType,
        action,
        bookId: bookId || ''
      });
    } catch (_) {
      if (window.App && typeof App.saveProgress === 'function') {
        return await App.saveProgress('toggleNotebookWord', {
          word,
          listType,
          action,
          bookId: bookId || ''
        });
      }
    }
    return null;
  }

  function normalizeBookStats(book) {
    const total = Number(book.wordCount || (book.stats && book.stats.total) || 0);
    const s = book.stats || book.progress || book.mastery || book.fsrs || {};
    const mastered = Number(s.mastered ?? book.mastered ?? book.masteredCount ?? 0);
    const learning = Number(s.learning ?? s.review ?? book.learning ?? book.learningCount ?? 0);
    const due = Number(s.due ?? s.dueCount ?? s.reviewDue ?? book.due ?? book.dueCount ?? 0);
    const rawNew = s.new ?? s.newWords ?? s.newCount ?? book.newCount;
    const newCount = rawNew != null
      ? Number(rawNew)
      : Math.max(0, total - mastered - learning - due);
    const pct = total > 0 ? Math.min(100, Math.round(((mastered + learning * 0.45) / total) * 100)) : 0;
    return { total, mastered, learning, due, newCount, pct };
  }

  function normalizeWordEntry(raw, fallbackBookId) {
    if (!raw || typeof raw !== 'object') {
      return {
        id: '',
        word: String(raw || ''),
        bookId: fallbackBookId || '',
        pos: '',
        ukphone: '',
        usphone: '',
        trans: [],
        phrases: [],
        sentences: [],
        tags: [],
        chapter: '',
        status: 'new',
        isDue: false,
        isStarred: false,
        isMistake: false,
        intervalPreview: { again: '15分钟', hard: '12小时', good: '1天', easy: '4天' }
      };
    }

    const core = raw.entry && typeof raw.entry === 'object' ? { ...raw.entry, ...raw } : raw;
    const word = String(core.word || core.headword || core.term || '').trim();
    const fsrs = core.fsrs || core.record || {};
    let status = String(core.status || fsrs.status || 'new').toLowerCase();
    const dueFlag = Boolean(
      core.isDue ||
      status === 'due' ||
      (fsrs.nextReviewAt && Date.parse(fsrs.nextReviewAt) <= Date.now())
    );
    if (dueFlag && status !== 'new') {
      status = 'due';
    }

    const transArr = Array.isArray(core.trans)
      ? core.trans.filter(Boolean).map(String)
      : core.trans
        ? [String(core.trans)]
        : core.meaning
          ? [String(core.meaning)]
          : [];

    const phrases = Array.isArray(core.phrases)
      ? core.phrases.map((p) => (typeof p === 'string' ? { en: p, zh: '' } : { en: p.en || p.phrase || '', zh: p.zh || p.cn || p.trans || '' })).filter((p) => p.en)
      : [];

    const sentences = Array.isArray(core.sentences)
      ? core.sentences.map((s) => (typeof s === 'string' ? { en: s, zh: '' } : { en: s.en || s.sentence || '', zh: s.zh || s.cn || s.trans || '' })).filter((s) => s.en)
      : [];

    const starredSet = getStarredSet();
    const mistakeSet = getMistakeSet();
    const lowerWord = word.toLowerCase();

    const isStarred = Boolean(
      core.starred || core.isStarred || core.inNotebook || starredSet.has(lowerWord)
    );
    const isMistake = Boolean(
      core.mistake || core.isMistake || core.inMistakes || mistakeSet.has(lowerWord)
    );

    const preview = core.intervalPreview || core.intervals || core.previews || {
      again: '15分钟',
      hard: fsrs.reps > 0 ? `${Math.max(1, Math.round((fsrs.intervalDays || 1) * 1.2))}天` : '12小时',
      good: fsrs.reps === 1 ? '3天' : fsrs.reps > 1 ? `${Math.max(2, Math.round((fsrs.intervalDays || 2) * (fsrs.easeFactor || 2.5)))}天` : '1天',
      easy: fsrs.reps > 0 ? `${Math.max(4, Math.round((fsrs.intervalDays || 3) * 3.0))}天` : '4天'
    };

    return {
      id: core.id || `${fallbackBookId || 'vocab'}_${word}`,
      word,
      bookId: core.bookId || fallbackBookId || '',
      bookTitle: core.bookTitle || '',
      pos: core.pos || '',
      ukphone: core.ukphone || core.uk || core.phonetic || '',
      usphone: core.usphone || core.us || '',
      trans: transArr,
      phrases,
      sentences,
      tags: Array.isArray(core.tags) ? core.tags : [],
      chapter: core.chapter || '',
      status,
      isDue: dueFlag,
      isStarred,
      isMistake,
      fsrs,
      intervalPreview: preview,
      _requeued: Boolean(core._requeued)
    };
  }

  function renderStatusBadge(entry) {
    if (entry._requeued) {
      return '<span class="badge badge-rose">本轮重现巩固</span>';
    }
    const st = entry.status;
    if (st === 'mastered') return '<span class="badge badge-emerald">✓ 已掌握</span>';
    if (st === 'due') return '<span class="badge badge-rose">待复习</span>';
    if (st === 'learning' || st === 'review') return '<span class="badge badge-gold">学习中</span>';
    return '<span class="badge badge-outline">新词</span>';
  }

  function maskTargetWordInText(sentence, word) {
    if (!sentence || !word) return esc(sentence || '');
    const cleanTarget = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!cleanTarget) return esc(sentence);
    try {
      const regex = new RegExp(`\\b${cleanTarget}(?:s|es|ed|ing|d)?\\b`, 'gi');
      let matched = false;
      const parts = [];
      let lastIdx = 0;
      let m;
      while ((m = regex.exec(sentence)) !== null) {
        matched = true;
        parts.push(esc(sentence.slice(lastIdx, m.index)));
        parts.push('<span class="badge badge-navy" style="font-family:var(--font-mono);letter-spacing:2px;">______</span>');
        lastIdx = m.index + m[0].length;
      }
      parts.push(esc(sentence.slice(lastIdx)));
      return matched ? parts.join('') : esc(sentence);
    } catch (_) {
      return esc(sentence);
    }
  }

  /**
   * Character-level Levenshtein / LCS alignment diff between user typed spelling and target word.
   * Highlights matching chars (.diff-ok), wrong/extra chars (.diff-err), and missing chars (.diff-miss).
   */
  function buildCharDiffHtml(typedStr, targetStr) {
    const a = Array.from(String(typedStr || ''));
    const b = Array.from(String(targetStr || ''));
    const m = a.length;
    const n = b.length;

    // DP edit distance matrix
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (a[i - 1].toLowerCase() === b[j - 1].toLowerCase()) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = 1 + Math.min(
            dp[i - 1][j - 1], // substitution
            dp[i - 1][j],     // extra char typed
            dp[i][j - 1]      // missing char from target
          );
        }
      }
    }

    const ops = [];
    let i = m;
    let j = n;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && a[i - 1].toLowerCase() === b[j - 1].toLowerCase()) {
        ops.push({ type: 'ok', ch: b[j - 1] });
        i--;
        j--;
      } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
        ops.push({ type: 'miss', ch: b[j - 1] });
        ops.push({ type: 'err', ch: a[i - 1] });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || dp[i][j] === dp[i][j - 1] + 1)) {
        ops.push({ type: 'miss', ch: b[j - 1] });
        j--;
      } else {
        ops.push({ type: 'err', ch: a[i - 1] });
        i--;
      }
    }
    ops.reverse();

    return ops
      .map((op) => {
        const displayChar = op.ch === ' ' ? '␣' : esc(op.ch);
        if (op.type === 'ok') return `<span class="diff-ok" title="拼写正确">${displayChar}</span>`;
        if (op.type === 'err') return `<span class="diff-err" title="多余或误拼字母">${displayChar}</span>`;
        return `<span class="diff-miss" title="漏掉的目标字母">${displayChar}</span>`;
      })
      .join('');
  }

  function triggerBlobDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  /* ========================================================================
     MAIN EXPORT: window.Views.renderVocab(container, params = {})
     ======================================================================== */
  window.Views.renderVocab = async function renderVocab(container, params = {}) {
    injectVocabExtraStyles();

    const tabAliasMap = {
      catalog: 'catalog',
      books: 'catalog',
      explorer: 'catalog',
      fsrs: 'fsrs',
      flashcards: 'fsrs',
      review: 'fsrs',
      dictation: 'dictation',
      wanglu: 'dictation',
      synonyms: 'synonyms',
      synonym: 'synonyms',
      notebook: 'notebook',
      starred: 'notebook',
      mistakes: 'notebook'
    };

    const initialTab = tabAliasMap[String(params.tab || 'catalog').toLowerCase()] || 'catalog';

    const state = {
      activeTab: initialTab,
      catalogBooks: [],
      catalogLoaded: false,
      // Sub-tab 1: Catalog & Explorer
      stageFilter: 'all',
      explorerBookId: initialTab === 'catalog' && params.bookId ? String(params.bookId) : '',
      explorerPage: 1,
      explorerQuery: params.q ? String(params.q) : '',
      explorerFilter: params.filter ? String(params.filter) : 'all',
      // Sub-tab 2: FSRS Flashcards
      fsrsBookId: params.bookId || 'stage0_highschool',
      fsrsLimit: 30,
      fsrsAutoSpeak: true,
      fsrsMaskTarget: true,
      // Sub-tab 3: Wang Lu Dictation
      dictBookId: params.bookId || 'stage3_wanglu_corpus',
      dictBatchSize: 15,
      dictShuffle: true,
      dictAccent: (window.App && App.state && App.state.accent) || 'en-GB',
      dictSpeed: 1.0,
      dictShowHint: false,
      // Sub-tab 4: Synonyms Arena
      synGroups: [],
      synLoaded: false,
      synMode: params.mode === 'quiz' ? 'quiz' : 'atlas',
      synSearch: '',
      synCategory: 'all',
      synPage: 1,
      // Sub-tab 5: Notebook
      notebookListType: params.tab === 'mistakes' || params.listType === 'mistake' ? 'mistakes' : 'starred',
      notebookSearch: ''
    };

    // Sub-tab level cleanup registry (cleaned on sub-tab switch AND on route navigation)
    let activeSubCleanups = [];
    function runSubCleanups() {
      while (activeSubCleanups.length > 0) {
        const fn = activeSubCleanups.pop();
        try {
          if (typeof fn === 'function') fn();
        } catch (_) {}
      }
      if (window.App && typeof App.stopSpeaking === 'function') {
        App.stopSpeaking();
      }
    }
    function addSubCleanup(fn) {
      activeSubCleanups.push(fn);
    }

    if (window.App && typeof App.registerCleanup === 'function') {
      App.registerCleanup(() => {
        runSubCleanups();
      });
    }

    container.innerHTML = `
      <div class="vocab-hub-root">
        <div class="page-header flex-between flex-wrap gap-md">
          <div>
            <h1 class="page-title">开源词库与 FSRS 科学记忆中心</h1>
            <p class="page-subtitle">
              整合 13 本 GitHub 权威分级词书（高中 3500 唤醒 → 四六级桥梁 → 王陆听力语料库 → AWL 学术 570 → 雅思 7000 高阶库），打造“认读 · 间隔记忆 · 变速听写 · 同义升格”完整闭环。
            </p>
          </div>
          <div id="vocab-quick-badges" class="flex gap-sm flex-wrap no-lookup"></div>
        </div>

        <div id="vocab-summary-bar"></div>

        <div class="tabs-bar no-lookup mb-md" id="vocab-main-tabs" role="tablist">
          <button type="button" class="tab-btn" data-tab="catalog">13本开源词书总览与检索</button>
          <button type="button" class="tab-btn" data-tab="fsrs">FSRS 间隔重复记忆闪卡</button>
          <button type="button" class="tab-btn" data-tab="dictation">王陆语料库变速听写舱</button>
          <button type="button" class="tab-btn" data-tab="synonyms">同义替换竞技场 (6.0→8.5)</button>
          <button type="button" class="tab-btn" data-tab="notebook">我的生词与错词本</button>
        </div>

        <div id="vocab-subview-body">
          <div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>
        </div>
      </div>
    `;

    const summaryBarEl = container.querySelector('#vocab-summary-bar');
    const quickBadgesEl = container.querySelector('#vocab-quick-badges');
    const tabsBarEl = container.querySelector('#vocab-main-tabs');
    const subviewEl = container.querySelector('#vocab-subview-body');

    async function ensureCatalog(forceRefresh = false) {
      if (state.catalogLoaded && !forceRefresh) return state.catalogBooks;
      try {
        const res = await App.apiGet('/api/vocab/catalog');
        const books = Array.isArray(res) ? res : (res && Array.isArray(res.books) ? res.books : []);
        state.catalogBooks = books;
        state.catalogLoaded = true;

        // Validate default bookIds against loaded catalog
        const validIds = new Set(books.map((b) => b.id));
        if (state.fsrsBookId !== '_mistakes' && state.fsrsBookId !== '_notebook' && !validIds.has(state.fsrsBookId) && books[0]) {
          state.fsrsBookId = books[0].id;
        }
        if (state.dictBookId !== '_mistakes' && state.dictBookId !== '_notebook' && !validIds.has(state.dictBookId)) {
          if (validIds.has('stage3_wanglu_corpus')) state.dictBookId = 'stage3_wanglu_corpus';
          else if (validIds.has('stage2_listening_807')) state.dictBookId = 'stage2_listening_807';
          else if (books[0]) state.dictBookId = books[0].id;
        }
      } catch (err) {
        if (window.App && App.toast) App.toast(`加载词书目录失败: ${err.message || err}`, 'error');
      }
      renderTopSummary();
      return state.catalogBooks;
    }

    function renderTopSummary() {
      const books = state.catalogBooks || [];
      let totalWords = 0;
      let totalMastered = 0;
      let totalLearning = 0;
      let totalDue = 0;
      books.forEach((b) => {
        const s = normalizeBookStats(b);
        totalWords += s.total;
        totalMastered += s.mastered;
        totalLearning += s.learning;
        totalDue += s.due;
      });
      const starredCount = getStarredSet().size;
      const mistakeCount = getMistakeSet().size;

      quickBadgesEl.innerHTML = `
        <button type="button" class="btn btn-sm btn-gold" id="vq-go-due">
          今日待复习 <strong>${totalDue}</strong> 词
        </button>
        <button type="button" class="btn btn-sm btn-secondary" id="vq-go-mistakes">
          错词攻坚 <strong>${mistakeCount}</strong>
        </button>
      `;
      const goDueBtn = quickBadgesEl.querySelector('#vq-go-due');
      if (goDueBtn) {
        goDueBtn.addEventListener('click', () => switchTab('fsrs'));
      }
      const goMisBtn = quickBadgesEl.querySelector('#vq-go-mistakes');
      if (goMisBtn) {
        goMisBtn.addEventListener('click', () => {
          state.notebookListType = 'mistakes';
          switchTab('notebook');
        });
      }

      summaryBarEl.innerHTML = `
        <div class="vocab-summary-strip no-lookup">
          <div class="stat-card">
            <div class="stat-value">${books.length || 13} 本</div>
            <div class="stat-label">GitHub 开源分级词书 (${totalWords.toLocaleString()} 词条)</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--emerald);">${totalMastered.toLocaleString()}</div>
            <div class="stat-label">✓ 已牢记掌握词条</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--gold);">${totalLearning.toLocaleString()}</div>
            <div class="stat-label">FSRS 记忆巩固中</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--rose);">${totalDue.toLocaleString()}</div>
            <div class="stat-label">到期亟待复习</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${starredCount} / ${mistakeCount}</div>
            <div class="stat-label">收藏生词 / 听写错词</div>
          </div>
        </div>
      `;
    }

    function syncTabButtons() {
      tabsBarEl.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
      });
    }

    async function switchTab(tabId, extra = {}) {
      runSubCleanups();
      state.activeTab = tabId;
      if (extra.bookId !== undefined) {
        if (tabId === 'catalog') {
          state.explorerBookId = extra.bookId;
          state.explorerPage = 1;
        } else if (tabId === 'fsrs') {
          state.fsrsBookId = extra.bookId;
        } else if (tabId === 'dictation') {
          state.dictBookId = extra.bookId;
        }
      }
      syncTabButtons();

      await ensureCatalog(false);

      if (tabId === 'catalog') {
        await renderCatalogSubTab();
      } else if (tabId === 'fsrs') {
        await renderFsrsSubTab();
      } else if (tabId === 'dictation') {
        await renderDictationSubTab();
      } else if (tabId === 'synonyms') {
        await renderSynonymsSubTab();
      } else if (tabId === 'notebook') {
        await renderNotebookSubTab();
      }
    }

    tabsBarEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn[data-tab]');
      if (!btn) return;
      const targetTab = btn.dataset.tab;
      if (targetTab === 'catalog' && state.activeTab === 'catalog' && state.explorerBookId) {
        state.explorerBookId = '';
        renderCatalogSubTab();
        return;
      }
      switchTab(targetTab);
    });

    /* ======================================================================
       SUB-TAB 1: 13本开源词书总览与词条检索 (Catalog & Paginated Word Explorer)
       ====================================================================== */
    async function renderCatalogSubTab() {
      if (state.explorerBookId) {
        await renderBookExplorer(state.explorerBookId);
        return;
      }

      const books = await ensureCatalog(false);
      const stageKeys = [0, 1, 2, 3, 4];

      const stagePillsHtml = [
        { key: 'all', label: `全部词书 (${books.length})` },
        { key: '0', label: 'Stage 0 地基唤醒' },
        { key: '1', label: 'Stage 1 四六级桥梁' },
        { key: '2', label: 'Stage 2 雅思核心' },
        { key: '3', label: 'Stage 3 语料库&学术' },
        { key: '4', label: 'Stage 4 冲8高阶' }
      ]
        .map(
          (p) =>
            `<button type="button" class="pill-btn ${String(state.stageFilter) === p.key ? 'active' : ''}" data-stage-filter="${p.key}">${esc(p.label)}</button>`
        )
        .join('');

      let stagesHtml = '';
      stageKeys.forEach((stNum) => {
        if (state.stageFilter !== 'all' && String(stNum) !== String(state.stageFilter)) return;
        const stageBooks = books.filter((b) => Number(b.stage) === stNum);
        if (!stageBooks.length) return;
        const meta = STAGE_META[stNum] || {
          badge: `Stage ${stNum}`,
          title: `Stage ${stNum}`,
          desc: '',
          colorClass: 'badge-navy'
        };

        const cardsHtml = stageBooks
          .map((book) => {
            const st = normalizeBookStats(book);
            const pMastered = st.total > 0 ? ((st.mastered / st.total) * 100).toFixed(1) : 0;
            const pLearning = st.total > 0 ? ((st.learning / st.total) * 100).toFixed(1) : 0;
            const pDue = st.total > 0 ? ((st.due / st.total) * 100).toFixed(1) : 0;
            const isListeningHighlight = LISTENING_BOOK_IDS.has(book.id) || book.category === 'listening';

            return `
              <div class="card vocab-book-card">
                <div class="card-body">
                  <div class="flex-between flex-wrap gap-xs mb-sm">
                    <span class="badge ${meta.colorClass}">${esc(meta.badge)}</span>
                    <span class="badge badge-gold">目标 ${esc(book.targetBand || '7.0+')}</span>
                  </div>
                  <h3 class="card-title mb-sm" style="font-size:17.5px;">${esc(book.title)}</h3>
                  <div class="flex flex-wrap gap-xs mb-sm">
                    <span class="badge badge-outline" title="开源词库数据来源">${esc(book.sourceRepo || 'GitHub Open-Source')}</span>
                    <span class="badge badge-navy">共 ${st.total.toLocaleString()} 词</span>
                  </div>
                  <p style="font-size:13.5px;color:var(--text-secondary);min-height:42px;">
                    ${esc(book.description || '')}
                  </p>

                  <div class="mt-md">
                    <div class="flex-between mb-sm" style="font-size:12.5px;">
                      <span style="font-weight:700;color:var(--text-secondary);">FSRS 掌握进度</span>
                      <span style="font-weight:800;color:var(--emerald);">${st.pct}%</span>
                    </div>
                    <div class="mastery-seg-track" title="已掌握 ${st.mastered} / 学习中 ${st.learning} / 待复习 ${st.due} / 新词 ${st.newCount}">
                      <div class="mastery-seg-mastered" style="width:${pMastered}%"></div>
                      <div class="mastery-seg-learning" style="width:${pLearning}%"></div>
                      <div class="mastery-seg-due" style="width:${pDue}%"></div>
                    </div>
                    <div class="flex-between flex-wrap gap-xs mt-sm" style="font-size:12px;color:var(--text-muted);">
                      <span><strong style="color:var(--emerald);">${st.mastered}</strong> 已掌握</span>
                      <span><strong style="color:var(--gold);">${st.learning}</strong> 学习中</span>
                      <span><strong style="color:var(--rose);">${st.due}</strong> 待复习</span>
                      <span><strong>${st.newCount}</strong> 新词</span>
                    </div>
                  </div>
                </div>
                <div class="card-footer flex gap-xs flex-wrap no-lookup">
                  <button type="button" class="btn btn-sm btn-secondary" data-action="explore" data-book="${esc(book.id)}">
                    浏览与检索
                  </button>
                  <button type="button" class="btn btn-sm btn-primary" data-action="fsrs" data-book="${esc(book.id)}">
                    FSRS 记忆闪卡
                  </button>
                  ${
                    isListeningHighlight
                      ? `<button type="button" class="btn btn-sm btn-gold" data-action="dictation" data-book="${esc(book.id)}">语料库听写</button>`
                      : `<button type="button" class="btn btn-sm btn-ghost" data-action="dictation" data-book="${esc(book.id)}" title="用本书进行听音拼写">听写</button>`
                  }
                </div>
              </div>
            `;
          })
          .join('');

        stagesHtml += `
          <section class="vocab-stage-section">
            <div class="vocab-stage-banner">
              <div>
                <h2 style="font-size:17px;margin-bottom:3px;">${esc(meta.title)}</h2>
                <p style="margin:0;font-size:13.5px;color:var(--text-secondary);">${esc(meta.desc)}</p>
              </div>
              <span class="badge ${meta.colorClass}">${stageBooks.length} 本词书</span>
            </div>
            <div class="grid-3">
              ${cardsHtml}
            </div>
          </section>
        `;
      });

      subviewEl.innerHTML = `
        <div class="callout callout-info mb-md">
          <strong>零基础冲 8 背词铁律：</strong>
          高中基础薄弱的朋友请务必从 <strong>Stage 0《高中核心唤醒词库》</strong> 起步（每天 50~80 词 FSRS 闪卡）；进入 Stage 2/3 后每天抽出 20 分钟在 <strong>王陆语料库变速听写舱</strong> 用 <code>1.25x</code> 练习“听音秒拼”，阅读与听力双 8.5 的底座就稳了！
        </div>

        <div class="flex-between flex-wrap gap-sm mb-md no-lookup">
          <div class="pill-group" id="vocab-stage-pills">
            ${stagePillsHtml}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="vocab-refresh-catalog-btn">刷新进度统计</button>
        </div>

        ${stagesHtml || '<div class="empty-state">暂无匹配的词书数据</div>'}
      `;

      subviewEl.querySelector('#vocab-stage-pills')?.addEventListener('click', (e) => {
        const pill = e.target.closest('[data-stage-filter]');
        if (!pill) return;
        state.stageFilter = pill.dataset.stageFilter;
        renderCatalogSubTab();
      });

      subviewEl.querySelector('#vocab-refresh-catalog-btn')?.addEventListener('click', async () => {
        await ensureCatalog(true);
        await renderCatalogSubTab();
        if (window.App && App.toast) App.toast('已同步最新 FSRS 词书掌握进度', 'success');
      });

      subviewEl.querySelectorAll('button[data-action][data-book]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const action = btn.dataset.action;
          const bookId = btn.dataset.book;
          if (action === 'explore') {
            state.explorerBookId = bookId;
            state.explorerPage = 1;
            state.explorerQuery = '';
            state.explorerFilter = 'all';
            renderBookExplorer(bookId);
          } else if (action === 'fsrs') {
            switchTab('fsrs', { bookId });
          } else if (action === 'dictation') {
            switchTab('dictation', { bookId });
          }
        });
      });
    }

    async function renderBookExplorer(bookId) {
      const books = await ensureCatalog(false);
      const currentBook = books.find((b) => b.id === bookId) || {
        id: bookId,
        title: bookId === '_notebook' ? '我的生词本' : bookId === '_mistakes' ? '我的错词本' : bookId,
        targetBand: '8.0',
        wordCount: 0
      };

      const bookOptionsHtml = books
        .map(
          (b) =>
            `<option value="${esc(b.id)}" ${b.id === bookId ? 'selected' : ''}>[Stage ${b.stage}] ${esc(b.title)} (${b.wordCount}词)</option>`
        )
        .join('');

      const filterPills = [
        { key: 'all', label: '全部' },
        { key: 'new', label: '新词' },
        { key: 'learning', label: '学习中' },
        { key: 'due', label: '待复习' },
        { key: 'mastered', label: '已掌握' },
        { key: 'starred', label: '生词本' },
        { key: 'mistake', label: '错词本' }
      ];

      subviewEl.innerHTML = `
        <div class="card mb-md no-lookup">
          <div class="card-body">
            <div class="flex-between flex-wrap gap-sm mb-md">
              <div class="flex gap-sm flex-center flex-wrap">
                <button type="button" class="btn btn-sm btn-secondary" id="exp-back-btn">← 返回 13 本词书总览</button>
                <select class="select" id="exp-book-select" style="max-width:340px;">
                  ${bookOptionsHtml}
                </select>
                <span class="badge badge-gold">${esc(currentBook.targetBand || '')}</span>
              </div>
              <div class="flex gap-xs flex-wrap">
                <button type="button" class="btn btn-sm btn-primary" id="exp-start-fsrs">启动本书 FSRS 闪卡</button>
                <button type="button" class="btn btn-sm btn-gold" id="exp-start-dict">启动本书变速听写</button>
              </div>
            </div>

            <div class="flex-between flex-wrap gap-sm">
              <form id="exp-search-form" class="flex gap-xs" style="flex:1 1 240px;min-width:0;max-width:460px;">
                <input
                  type="text"
                  id="exp-search-input"
                  class="input"
                  value="${esc(state.explorerQuery)}"
                  placeholder="搜索英文单词、词组或中文释义（回车检索）..."
                />
                <button type="submit" class="btn btn-primary">检索</button>
                ${state.explorerQuery ? '<button type="button" class="btn btn-ghost" id="exp-clear-q">清除</button>' : ''}
              </form>

              <div class="pill-group flex-wrap" id="exp-filter-pills">
                ${filterPills
                  .map(
                    (f) =>
                      `<button type="button" class="pill-btn ${state.explorerFilter === f.key ? 'active' : ''}" data-filter="${f.key}">${f.label}</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>

        <div id="exp-results-area">
          <div class="card"><div class="card-body flex-center" style="padding:42px;"><div class="loading-spinner"></div></div></div>
        </div>
      `;

      subviewEl.querySelector('#exp-back-btn')?.addEventListener('click', () => {
        state.explorerBookId = '';
        renderCatalogSubTab();
      });

      subviewEl.querySelector('#exp-book-select')?.addEventListener('change', (e) => {
        state.explorerBookId = e.target.value;
        state.explorerPage = 1;
        renderBookExplorer(state.explorerBookId);
      });

      subviewEl.querySelector('#exp-start-fsrs')?.addEventListener('click', () => {
        switchTab('fsrs', { bookId });
      });

      subviewEl.querySelector('#exp-start-dict')?.addEventListener('click', () => {
        switchTab('dictation', { bookId });
      });

      subviewEl.querySelector('#exp-search-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = subviewEl.querySelector('#exp-search-input');
        state.explorerQuery = inp ? inp.value.trim() : '';
        state.explorerPage = 1;
        loadExplorerPage();
      });

      subviewEl.querySelector('#exp-clear-q')?.addEventListener('click', () => {
        state.explorerQuery = '';
        state.explorerPage = 1;
        renderBookExplorer(bookId);
      });

      subviewEl.querySelector('#exp-filter-pills')?.addEventListener('click', (e) => {
        const pill = e.target.closest('[data-filter]');
        if (!pill) return;
        state.explorerFilter = pill.dataset.filter;
        state.explorerPage = 1;
        subviewEl.querySelectorAll('#exp-filter-pills .pill-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.filter === state.explorerFilter);
        });
        loadExplorerPage();
      });

      await loadExplorerPage();

      async function loadExplorerPage() {
        const resultsEl = subviewEl.querySelector('#exp-results-area');
        if (!resultsEl) return;
        resultsEl.innerHTML = `<div class="card"><div class="card-body flex-center" style="padding:40px;"><div class="loading-spinner"></div></div></div>`;

        const pageSize = 30;
        try {
          const url = `/api/vocab/book/${encodeURIComponent(bookId)}?page=${state.explorerPage}&pageSize=${pageSize}&q=${encodeURIComponent(state.explorerQuery)}&filter=${encodeURIComponent(state.explorerFilter)}`;
          const res = await App.apiGet(url);

          let rawItems = [];
          let total = 0;
          let currentPage = state.explorerPage;
          let totalPages = 1;

          if (Array.isArray(res)) {
            let normalizedAll = res.map((r) => normalizeWordEntry(r, bookId));
            if (state.explorerQuery) {
              const ql = state.explorerQuery.toLowerCase();
              normalizedAll = normalizedAll.filter(
                (item) =>
                  item.word.toLowerCase().includes(ql) ||
                  item.trans.some((t) => t.toLowerCase().includes(ql))
              );
            }
            if (state.explorerFilter !== 'all') {
              normalizedAll = normalizedAll.filter((item) => {
                if (state.explorerFilter === 'starred') return item.isStarred;
                if (state.explorerFilter === 'mistake') return item.isMistake;
                return item.status === state.explorerFilter;
              });
            }
            total = normalizedAll.length;
            totalPages = Math.max(1, Math.ceil(total / pageSize));
            currentPage = Math.min(state.explorerPage, totalPages);
            rawItems = normalizedAll.slice((currentPage - 1) * pageSize, currentPage * pageSize);
          } else {
            const arr = res.items || res.words || res.entries || res.data || [];
            rawItems = arr.map((r) => normalizeWordEntry(r, bookId));
            total = Number(res.total ?? res.count ?? rawItems.length);
            currentPage = Number(res.page || state.explorerPage);
            totalPages = Number(res.totalPages || Math.max(1, Math.ceil(total / pageSize)));
          }

          if (!rawItems.length) {
            resultsEl.innerHTML = `
              <div class="card">
                <div class="card-body empty-state">
                  <p style="font-size:16px;font-weight:700;">未找到符合当前筛选条件的词条</p>
                  <p style="color:var(--text-muted);font-size:13.5px;">请尝试清空搜索词或切换上方状态标签（全部 / 新词 / 待复习）。</p>
                </div>
              </div>
            `;
            return;
          }

          const cardsHtml = rawItems.map((entry) => renderWordCardHtml(entry, bookId)).join('');

          resultsEl.innerHTML = `
            <div class="flex-between flex-wrap gap-sm mb-sm" style="font-size:13.5px;color:var(--text-secondary);">
              <span>共检索到 <strong>${total.toLocaleString()}</strong> 个词条 · 当前第 <strong>${currentPage} / ${totalPages}</strong> 页（双击任意英文词可跨库秒查）</span>
              <div class="flex gap-xs no-lookup">
                <button type="button" class="btn btn-sm btn-secondary" data-page-nav="prev" ${currentPage <= 1 ? 'disabled' : ''}>← 上一页</button>
                <button type="button" class="btn btn-sm btn-secondary" data-page-nav="next" ${currentPage >= totalPages ? 'disabled' : ''}>下一页 →</button>
              </div>
            </div>

            <div class="vocab-word-grid">
              ${cardsHtml}
            </div>

            <div class="card mt-md no-lookup">
              <div class="card-body flex-between flex-wrap gap-sm" style="padding:12px 18px;">
                <div class="flex gap-xs">
                  <button type="button" class="btn btn-sm btn-ghost" data-page-nav="first" ${currentPage <= 1 ? 'disabled' : ''}>⏮ 首页</button>
                  <button type="button" class="btn btn-sm btn-secondary" data-page-nav="prev" ${currentPage <= 1 ? 'disabled' : ''}>← 上一页</button>
                </div>
                <div class="flex gap-xs flex-center" style="font-size:13.5px;">
                  <span>第 <strong>${currentPage}</strong> / ${totalPages} 页</span>
                  <input type="number" id="exp-jump-input" class="input" min="1" max="${totalPages}" value="${currentPage}" style="width:74px;padding:4px 8px;text-align:center;" />
                  <button type="button" class="btn btn-sm btn-ghost" id="exp-jump-btn">跳转</button>
                </div>
                <div class="flex gap-xs">
                  <button type="button" class="btn btn-sm btn-secondary" data-page-nav="next" ${currentPage >= totalPages ? 'disabled' : ''}>下一页 →</button>
                  <button type="button" class="btn btn-sm btn-ghost" data-page-nav="last" ${currentPage >= totalPages ? 'disabled' : ''}>末页 ⏭</button>
                </div>
              </div>
            </div>
          `;

          bindWordCardInteractions(resultsEl, bookId);

          resultsEl.querySelectorAll('[data-page-nav]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const dir = btn.dataset.pageNav;
              if (dir === 'first') state.explorerPage = 1;
              else if (dir === 'prev') state.explorerPage = Math.max(1, currentPage - 1);
              else if (dir === 'next') state.explorerPage = Math.min(totalPages, currentPage + 1);
              else if (dir === 'last') state.explorerPage = totalPages;
              loadExplorerPage();
              container.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          });

          resultsEl.querySelector('#exp-jump-btn')?.addEventListener('click', () => {
            const val = Number(resultsEl.querySelector('#exp-jump-input')?.value || 1);
            state.explorerPage = Math.min(totalPages, Math.max(1, val));
            loadExplorerPage();
          });
        } catch (err) {
          resultsEl.innerHTML = `<div class="callout callout-rose">加载词书词条失败：${esc(err.message || err)}</div>`;
        }
      }
    }

    function renderWordCardHtml(entry, bookId) {
      const phrasesHtml = entry.phrases.slice(0, 3).map(
        (p) => `
          <div class="flex-between gap-xs" style="font-size:13px;padding:3px 0;">
            <span>
              <button type="button" class="tts-btn no-lookup" data-speak="${esc(p.en)}" title="朗读短语" style="margin-right:4px;">朗读</button>
              <strong style="color:var(--navy);">${esc(p.en)}</strong>
            </span>
            <span style="color:var(--text-secondary);text-align:right;">${esc(p.zh)}</span>
          </div>
        `
      ).join('');

      const sentencesHtml = entry.sentences.slice(0, 2).map(
        (s) => `
          <div style="background:var(--bg-surface-alt);border-radius:8px;padding:8px 10px;font-size:13px;border-left:3px solid var(--indigo);margin-top:4px;">
            <div class="flex-between gap-xs">
              <span style="font-family:var(--font-serif);font-weight:600;color:var(--text-primary);">${esc(s.en)}</span>
              <button type="button" class="tts-btn no-lookup" data-speak="${esc(s.en)}" title="朗读完整例句">朗读</button>
            </div>
            ${s.zh ? `<div style="color:var(--text-secondary);margin-top:3px;">${esc(s.zh)}</div>` : ''}
          </div>
        `
      ).join('');

      const tagsHtml = [
        entry.chapter ? `<span class="badge badge-outline">${esc(entry.chapter)}</span>` : '',
        ...entry.tags.slice(0, 3).map((t) => `<span class="badge badge-outline">${esc(t)}</span>`)
      ].filter(Boolean).join(' ');

      return `
        <div class="vocab-word-card">
          <div class="flex-between gap-xs flex-wrap">
            <div class="flex gap-xs flex-center flex-wrap">
              <span class="vocab-word-headword">${esc(entry.word)}</span>
              ${entry.pos ? `<span class="badge badge-navy">${esc(entry.pos)}</span>` : ''}
              ${renderStatusBadge(entry)}
            </div>
            <button
              type="button"
              class="star-toggle-btn no-lookup ${entry.isStarred ? 'is-starred' : ''}"
              data-star-word="${esc(entry.word)}"
              data-star-book="${esc(entry.bookId || bookId)}"
              title="收藏/取消收藏到生词本"
            >
              ${entry.isStarred ? '★ 已收藏' : '☆ 收藏生词'}
            </button>
          </div>

          <div class="flex gap-xs flex-wrap no-lookup">
            <button type="button" class="phonetic-chip" data-speak="${esc(entry.word)}" data-accent="en-GB" title="点击播放英式发音">
              UK ${esc(entry.ukphone || '/发音/')} </button>
            <button type="button" class="phonetic-chip" data-speak="${esc(entry.word)}" data-accent="en-US" title="点击播放美式发音">
              US ${esc(entry.usphone || entry.ukphone || '/发音/')} </button>
          </div>

          <div style="font-size:14px;color:var(--text-primary);line-height:1.55;">
            ${entry.trans.length ? entry.trans.map((t) => `<div>${esc(t)}</div>`).join('') : '<span style="color:var(--text-muted);">（点击单词查看聚合释义）</span>'}
          </div>

          ${phrasesHtml ? `<div style="border-top:1px dashed var(--border-color);padding-top:6px;">${phrasesHtml}</div>` : ''}
          ${sentencesHtml ? `<div>${sentencesHtml}</div>` : ''}
          ${tagsHtml ? `<div class="flex gap-xs flex-wrap mt-sm">${tagsHtml}</div>` : ''}
        </div>
      `;
    }

    function bindWordCardInteractions(rootEl, defaultBookId) {
      rootEl.querySelectorAll('[data-speak]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const text = btn.dataset.speak;
          const accent = btn.dataset.accent || (window.App && App.state && App.state.accent) || 'en-GB';
          speakText(text, { accent });
        });
      });

      rootEl.querySelectorAll('[data-star-word]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const word = btn.dataset.starWord;
          const bId = btn.dataset.starBook || defaultBookId;
          const currentlyStarred = btn.classList.contains('is-starred');
          const nextStarred = !currentlyStarred;
          btn.classList.toggle('is-starred', nextStarred);
          btn.textContent = nextStarred ? '★ 已收藏' : '☆ 收藏生词';
          await updateNotebookWord(word, 'starred', nextStarred ? 'add' : 'remove', bId);
          renderTopSummary();
        });
      });
    }

    /* ======================================================================
       SUB-TAB 2: FSRS 间隔重复记忆闪卡 (Spaced Repetition 3D Flashcards)
       ====================================================================== */
    async function renderFsrsSubTab() {
      const books = await ensureCatalog(false);

      const bookSelectOptions = [
        `<option value="_mistakes" ${state.fsrsBookId === '_mistakes' ? 'selected' : ''}>错词本攻坚专练 (_mistakes)</option>`,
        `<option value="_notebook" ${state.fsrsBookId === '_notebook' ? 'selected' : ''}>生词收藏本专练 (_notebook)</option>`,
        ...books.map(
          (b) =>
            `<option value="${esc(b.id)}" ${b.id === state.fsrsBookId ? 'selected' : ''}>[Stage ${b.stage}] ${esc(b.title)} (待复习:${normalizeBookStats(b).due})</option>`
        )
      ].join('');

      subviewEl.innerHTML = `
        <div class="card mb-md no-lookup">
          <div class="card-body flex-between flex-wrap gap-sm">
            <div class="flex gap-sm flex-wrap flex-center">
              <label style="font-size:13.5px;font-weight:700;">选择词库：</label>
              <select id="fsrs-book-select" class="select" style="max-width:330px;">
                ${bookSelectOptions}
              </select>
              <select id="fsrs-limit-select" class="select" style="width:125px;">
                <option value="20" ${state.fsrsLimit === 20 ? 'selected' : ''}>每组 20 词</option>
                <option value="30" ${state.fsrsLimit === 30 ? 'selected' : ''}>每组 30 词</option>
                <option value="50" ${state.fsrsLimit === 50 ? 'selected' : ''}>每组 50 词</option>
              </select>
              <button type="button" class="btn btn-sm btn-primary" id="fsrs-reload-btn">加载复习队列</button>
            </div>

            <div class="flex gap-sm flex-wrap flex-center" style="font-size:13px;">
              <label class="flex gap-xs flex-center" style="cursor:pointer;">
                <input type="checkbox" id="fsrs-autospeak-chk" ${state.fsrsAutoSpeak ? 'checked' : ''} />
                <span>切卡自动发音</span>
              </label>
              <label class="flex gap-xs flex-center" style="cursor:pointer;">
                <input type="checkbox" id="fsrs-mask-chk" ${state.fsrsMaskTarget ? 'checked' : ''} />
                <span>正面遮盖例句目标词</span>
              </label>
            </div>
          </div>
        </div>

        <div id="fsrs-stage-area">
          <div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>
        </div>
      `;

      const stageArea = subviewEl.querySelector('#fsrs-stage-area');

      subviewEl.querySelector('#fsrs-book-select')?.addEventListener('change', (e) => {
        state.fsrsBookId = e.target.value;
        loadFsrsQueue();
      });
      subviewEl.querySelector('#fsrs-limit-select')?.addEventListener('change', (e) => {
        state.fsrsLimit = Number(e.target.value) || 30;
        loadFsrsQueue();
      });
      subviewEl.querySelector('#fsrs-reload-btn')?.addEventListener('click', () => loadFsrsQueue());
      subviewEl.querySelector('#fsrs-autospeak-chk')?.addEventListener('change', (e) => {
        state.fsrsAutoSpeak = e.target.checked;
      });
      subviewEl.querySelector('#fsrs-mask-chk')?.addEventListener('change', (e) => {
        state.fsrsMaskTarget = e.target.checked;
        renderCurrentCard();
      });

      let deck = [];
      let currentIdx = 0;
      let isFlipped = false;
      let isSubmitting = false;
      let initialTotal = 0;
      let dueInSession = 0;
      let newInSession = 0;
      let gradedTotal = 0;
      let gradedRemembered = 0;
      const againWordsLog = [];

      async function loadFsrsQueue() {
        stageArea.innerHTML = `<div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>`;
        try {
          let rawQueue = [];
          try {
            const res = await App.apiGet(
              `/api/vocab/review-queue?bookId=${encodeURIComponent(state.fsrsBookId)}&limit=${state.fsrsLimit}`
            );
            rawQueue = Array.isArray(res)
              ? res
              : res.queue || res.cards || res.items || res.words || [];
          } catch (_) {
            rawQueue = [];
          }

          if (!rawQueue.length && (state.fsrsBookId === '_mistakes' || state.fsrsBookId === '_notebook')) {
            const fallbackRes = await App.apiGet(
              `/api/vocab/book/${encodeURIComponent(state.fsrsBookId)}?page=1&pageSize=${state.fsrsLimit}`
            );
            rawQueue = Array.isArray(fallbackRes)
              ? fallbackRes
              : fallbackRes.items || fallbackRes.words || [];
          }

          deck = rawQueue.map((c) => normalizeWordEntry(c, state.fsrsBookId)).filter((c) => c.word);
          currentIdx = 0;
          isFlipped = false;
          isSubmitting = false;
          initialTotal = deck.length;
          dueInSession = deck.filter((c) => c.status !== 'new').length;
          newInSession = deck.filter((c) => c.status === 'new').length;
          gradedTotal = 0;
          gradedRemembered = 0;
          againWordsLog.length = 0;

          renderCurrentCard(true);
        } catch (err) {
          stageArea.innerHTML = `<div class="callout callout-rose">加载 FSRS 复习队列失败：${esc(err.message || err)}</div>`;
        }
      }

      function renderCurrentCard(triggerSpeak = false) {
        if (!stageArea) return;

        if (!deck.length) {
          const isSpecial = state.fsrsBookId === '_mistakes' || state.fsrsBookId === '_notebook';
          stageArea.innerHTML = `
            <div class="card">
              <div class="card-body empty-state" style="padding:44px 24px;">
                <div style="font-size:40px;margin-bottom:8px;"></div>
                <h3 style="font-size:19px;margin-bottom:6px;">
                  ${isSpecial ? '当前专属本暂无词条' : '当前词库今日待复习与新词队列已全部清空！'}
                </h3>
                <p style="color:var(--text-secondary);max-width:480px;margin:0 auto 16px;">
                  ${
                    isSpecial
                      ? '你可以在浏览词书时点击「☆ 收藏生词」，或在语料库听写舱练习后由系统自动收录错词。'
                      : '你可以切换上方另一本分级词书继续拓展词汇量，或者前往「王陆语料库变速听写舱」检验拼写肌肉记忆！'
                  }
                </p>
                <div class="flex-center gap-sm no-lookup">
                  <button type="button" class="btn btn-primary" id="fsrs-empty-switch-catalog">去词书目录选书</button>
                  <button type="button" class="btn btn-gold" id="fsrs-empty-go-dict">去语料库变速听写</button>
                </div>
              </div>
            </div>
          `;
          stageArea.querySelector('#fsrs-empty-switch-catalog')?.addEventListener('click', () => switchTab('catalog'));
          stageArea.querySelector('#fsrs-empty-go-dict')?.addEventListener('click', () => switchTab('dictation'));
          return;
        }

        if (currentIdx >= deck.length) {
          const retention = gradedTotal > 0 ? Math.round((gradedRemembered / gradedTotal) * 100) : 100;
          const uniqueAgain = Array.from(new Set(againWordsLog));
          stageArea.innerHTML = `
            <div class="card">
              <div class="card-body" style="max-width:680px;margin:0 auto;padding:34px 24px;text-align:center;">
                <div style="font-size:44px;margin-bottom:8px;"></div>
                <h2 style="font-size:22px;margin-bottom:6px;">本轮 FSRS 记忆闪卡闭环完成！</h2>
                <p style="color:var(--text-secondary);margin-bottom:20px;">
                  共完成 <strong>${initialTotal}</strong> 个核心词（含错卡重现共刷 <strong>${gradedTotal}</strong> 次），本轮记忆保持率 <strong style="color:var(--emerald);">${retention}%</strong>！
                </p>

                ${
                  uniqueAgain.length
                    ? `
                      <div class="callout callout-rose mb-md" style="text-align:left;">
                        <strong>本轮曾选「忘记 Again」并已重新强化过的难点词（共 ${uniqueAgain.length} 词）：</strong>
                        <div class="flex gap-xs flex-wrap mt-sm no-lookup">
                          ${uniqueAgain
                            .map(
                              (w) =>
                                `<button type="button" class="phonetic-chip" data-replay-word="${esc(w)}">${esc(w)}</button>`
                            )
                            .join('')}
                        </div>
                      </div>
                    `
                    : `<div class="callout callout-emerald mb-md">太棒了！本轮零遗忘一次通关，建议立刻加刷一组或用听写检验拼写！</div>`
                }

                <div class="flex-center gap-sm flex-wrap no-lookup mt-md">
                  <button type="button" class="btn btn-primary" id="fsrs-next-batch-btn">再刷下一组 (${state.fsrsLimit} 词)</button>
                  <button type="button" class="btn btn-gold" id="fsrs-to-dict-btn">去变速听写检验拼写</button>
                </div>
              </div>
            </div>
          `;
          stageArea.querySelectorAll('[data-replay-word]').forEach((b) => {
            b.addEventListener('click', () => speakText(b.dataset.replayWord));
          });
          stageArea.querySelector('#fsrs-next-batch-btn')?.addEventListener('click', () => loadFsrsQueue());
          stageArea.querySelector('#fsrs-to-dict-btn')?.addEventListener('click', () => {
            switchTab('dictation', { bookId: state.fsrsBookId });
          });
          ensureCatalog(true);
          if (window.App && typeof App.refreshOverview === 'function') {
            App.refreshOverview();
          }
          return;
        }

        const card = deck[currentIdx];
        const doneCount = currentIdx;
        const totalInDeck = deck.length;
        const progressPct = totalInDeck > 0 ? Math.round((doneCount / totalInDeck) * 100) : 0;
        const accPct = gradedTotal > 0 ? Math.round((gradedRemembered / gradedTotal) * 100) : 100;

        const firstSentence = card.sentences[0] || null;
        const firstPhrase = card.phrases[0] || null;
        let frontContextHtml = '';
        if (firstSentence) {
          const displayEn = state.fsrsMaskTarget
            ? maskTargetWordInText(firstSentence.en, card.word)
            : esc(firstSentence.en);
          frontContextHtml = `
            <div class="flashcard-context-box">
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px;font-family:var(--font-sans);">语境例句线索：</div>
              <div>${displayEn}</div>
            </div>
          `;
        } else if (firstPhrase) {
          const displayPhrase = state.fsrsMaskTarget
            ? maskTargetWordInText(firstPhrase.en, card.word)
            : esc(firstPhrase.en);
          frontContextHtml = `
            <div class="flashcard-context-box">
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px;font-family:var(--font-sans);">高频搭配线索：</div>
              <div>${displayPhrase} ${firstPhrase.zh ? `<span style="font-size:13px;color:var(--text-muted);">(${esc(firstPhrase.zh)})</span>` : ''}</div>
            </div>
          `;
        }

        const backPhrasesHtml = card.phrases.slice(0, 4).map(
          (p) => `
            <div class="flex-between gap-sm" style="font-size:13.8px;padding:3px 0;">
              <span>
                <button type="button" class="tts-btn no-lookup" data-card-speak="${esc(p.en)}">朗读</button>
                <strong style="color:var(--navy);">${esc(p.en)}</strong>
              </span>
              <span style="color:var(--text-secondary);">${esc(p.zh)}</span>
            </div>
          `
        ).join('');

        const backSentencesHtml = card.sentences.slice(0, 2).map(
          (s) => `
            <div class="example-card" style="margin-top:8px;padding:10px 13px;">
              <div class="flex-between gap-xs">
                <span class="example-en" style="font-size:14.8px;">${esc(s.en)}</span>
                <button type="button" class="tts-btn no-lookup" data-card-speak="${esc(s.en)}" title="朗读例句">朗读</button>
              </div>
              ${s.zh ? `<div class="example-zh">${esc(s.zh)}</div>` : ''}
            </div>
          `
        ).join('');

        const pv = card.intervalPreview || { again: '15分钟', hard: '12小时', good: '1天', easy: '4天' };

        stageArea.innerHTML = `
          <div style="max-width:680px;margin:0 auto 14px;" class="no-lookup">
            <div class="flex-between flex-wrap gap-xs mb-sm" style="font-size:13px;">
              <span>已复习 <strong>${doneCount} / ${totalInDeck}</strong> 词</span>
              <div class="flex gap-sm flex-wrap">
                <span class="badge badge-rose">待复习 ${dueInSession}</span>
                <span class="badge badge-gold">新学词 ${newInSession}</span>
                <span class="badge badge-emerald">本轮正确率 ${accPct}%</span>
              </div>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${progressPct}%;"></div>
            </div>
          </div>

          <div class="flashcard-wrap">
            <div class="flashcard ${isFlipped ? 'is-flipped' : ''}" id="active-fsrs-card" role="button" tabindex="0" aria-label="记忆闪卡，点击或按空格键翻转">
              <!-- FRONT FACE -->
              <div class="flashcard-face flashcard-front">
                <div class="flex-between" style="width:100%;margin-bottom:auto;">
                  <div class="flex gap-xs flex-center">
                    ${renderStatusBadge(card)}
                    ${card.pos ? `<span class="badge badge-navy">${esc(card.pos)}</span>` : ''}
                  </div>
                  <button
                    type="button"
                    class="star-toggle-btn no-lookup ${card.isStarred ? 'is-starred' : ''}"
                    data-fsrs-star="1"
                  >
                    ${card.isStarred ? '★ 已收藏' : '☆ 收藏'}
                  </button>
                </div>

                <div style="margin:auto 0;width:100%;display:flex;flex-direction:column;align-items:center;">
                  <div class="flashcard-word-hero">${esc(card.word)}</div>
                  <div class="flex-center gap-sm flex-wrap mt-sm no-lookup">
                    <button type="button" class="phonetic-chip" data-card-speak="${esc(card.word)}" data-accent="en-GB">
                      UK ${esc(card.ukphone || '/UK/')} </button>
                    <button type="button" class="phonetic-chip" data-card-speak="${esc(card.word)}" data-accent="en-US">
                      US ${esc(card.usphone || card.ukphone || '/US/')} </button>
                  </div>
                  ${frontContextHtml}
                </div>

                <div style="margin-top:auto;padding-top:16px;font-size:12.5px;color:var(--text-muted);" class="no-lookup">
                  点击卡片 或 按键盘 <kbd>[Space]</kbd> 翻转查看完整释义 · 按 <kbd>[R]</kbd> 重听发音
                </div>
              </div>

              <!-- BACK FACE -->
              <div class="flashcard-face flashcard-back" style="justify-content:flex-start;text-align:left;">
                <div class="flex-between flex-wrap gap-xs pb-sm" style="border-bottom:1px solid var(--border-color);margin-bottom:12px;">
                  <div class="flex gap-sm flex-center flex-wrap">
                    <span style="font-size:24px;font-weight:800;color:var(--text-primary);">${esc(card.word)}</span>
                    ${card.pos ? `<span class="badge badge-navy">${esc(card.pos)}</span>` : ''}
                    <button type="button" class="phonetic-chip no-lookup" data-card-speak="${esc(card.word)}" data-accent="en-GB">
                      UK ${esc(card.ukphone || '')} </button>
                    <button type="button" class="phonetic-chip no-lookup" data-card-speak="${esc(card.word)}" data-accent="en-US">
                      US ${esc(card.usphone || '')} </button>
                  </div>
                  <button
                    type="button"
                    class="star-toggle-btn no-lookup ${card.isStarred ? 'is-starred' : ''}"
                    data-fsrs-star="1"
                  >
                    ${card.isStarred ? '★ 已收藏' : '☆ 收藏'}
                  </button>
                </div>

                <div style="margin-bottom:12px;">
                  <div style="font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:4px;">核心中文释义</div>
                  <div style="font-size:16px;font-weight:700;color:var(--text-primary);line-height:1.55;">
                    ${card.trans.length ? card.trans.map((t) => `<div>${esc(t)}</div>`).join('') : '暂无释义'}
                  </div>
                </div>

                ${
                  backPhrasesHtml
                    ? `
                      <div style="margin-bottom:10px;">
                        <div style="font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:3px;">高频短语与词伙</div>
                        ${backPhrasesHtml}
                      </div>
                    `
                    : ''
                }

                ${
                  backSentencesHtml
                    ? `
                      <div>
                        <div style="font-size:12px;font-weight:700;color:var(--text-muted);">真题级双语例句</div>
                        ${backSentencesHtml}
                      </div>
                    `
                    : ''
                }
              </div>
            </div>
          </div>

          <!-- Rating Bar -->
          <div class="no-lookup" style="max-width:680px;margin:16px auto 0;">
            ${
              !isFlipped
                ? `
                  <button type="button" class="btn btn-primary btn-lg" id="fsrs-flip-cta" style="width:100%;justify-content:center;">
                    显示答案与词伙解析 (Space 空格键)
                  </button>
                `
                : `
                  <div class="fsrs-btn-grid">
                    <button type="button" class="fsrs-btn again" data-grade="again">
                      <span>[1] 忘记 Again</span>
                      <small style="font-weight:500;opacity:0.9;">${esc(pv.again)} · 本轮重现</small>
                    </button>
                    <button type="button" class="fsrs-btn hard" data-grade="hard">
                      <span>[2] 模糊 Hard</span>
                      <small style="font-weight:500;opacity:0.9;">${esc(pv.hard)}后复习</small>
                    </button>
                    <button type="button" class="fsrs-btn good-emerald" data-grade="good">
                      <span>[3] 记得 Good</span>
                      <small style="font-weight:500;opacity:0.9;">${esc(pv.good)}后复习</small>
                    </button>
                    <button type="button" class="fsrs-btn easy-indigo" data-grade="easy">
                      <span>[4] 秒懂 Easy</span>
                      <small style="font-weight:500;opacity:0.9;">${esc(pv.easy)}后复习</small>
                    </button>
                  </div>
                `
            }
          </div>
        `;

        const cardEl = stageArea.querySelector('#active-fsrs-card');
        cardEl?.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          flipCard();
        });

        stageArea.querySelector('#fsrs-flip-cta')?.addEventListener('click', () => flipCard());

        stageArea.querySelectorAll('[data-card-speak]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            speakText(btn.dataset.cardSpeak, { accent: btn.dataset.accent });
          });
        });

        stageArea.querySelectorAll('[data-fsrs-star]').forEach((btn) => {
          btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            card.isStarred = !card.isStarred;
            renderCurrentCard(false);
            await updateNotebookWord(card.word, 'starred', card.isStarred ? 'add' : 'remove', card.bookId || state.fsrsBookId);
            renderTopSummary();
          });
        });

        stageArea.querySelectorAll('[data-grade]').forEach((btn) => {
          btn.addEventListener('click', () => submitGrade(btn.dataset.grade));
        });

        if (triggerSpeak && state.fsrsAutoSpeak) {
          speakText(card.word);
        }
      }

      function flipCard() {
        if (!deck.length || currentIdx >= deck.length) return;
        isFlipped = !isFlipped;
        renderCurrentCard(false);
      }

      async function submitGrade(grade) {
        if (isSubmitting || !deck.length || currentIdx >= deck.length) return;
        isSubmitting = true;
        const card = deck[currentIdx];

        gradedTotal++;
        if (grade !== 'again') {
          gradedRemembered++;
        } else {
          againWordsLog.push(card.word);
          // Re-queue card at end of current deck so learner reinforces it today
          deck.push({ ...card, _requeued: true });
        }

        try {
          await App.apiPost('/api/vocab/review', {
            word: card.word,
            bookId: card.bookId && !card.bookId.startsWith('_') ? card.bookId : (state.fsrsBookId.startsWith('_') ? 'stage0_highschool' : state.fsrsBookId),
            grade
          });
        } catch (err) {
          if (window.App && App.toast) App.toast(`保存记忆进度提示: ${err.message || err}`, 'warning');
        }

        currentIdx++;
        isFlipped = false;
        isSubmitting = false;
        renderCurrentCard(true);
      }

      // Clean keyboard shortcut handler
      function handleFsrsKeydown(e) {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (!deck.length || currentIdx >= deck.length) return;

        if (e.code === 'Space') {
          e.preventDefault();
          flipCard();
        } else if (isFlipped && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          const gradeMap = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
          submitGrade(gradeMap[e.key]);
        } else if (e.key === 'r' || e.key === 'R' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          const card = deck[currentIdx];
          if (card) speakText(card.word);
        }
      }

      window.addEventListener('keydown', handleFsrsKeydown);
      addSubCleanup(() => window.removeEventListener('keydown', handleFsrsKeydown));

      await loadFsrsQueue();
    }

    /* ======================================================================
       SUB-TAB 3: 王陆语料库变速听写舱 (Wang Lu Variable-Speed Dictation Lab)
       ====================================================================== */
    async function renderDictationSubTab() {
      const books = await ensureCatalog(false);

      const presetBooks = [
        { id: 'stage3_wanglu_corpus', label: '王陆语料库核心拼写' },
        { id: 'stage2_listening_807', label: '王陆807听力核心词' },
        { id: 'stage2_listening_scenes', label: '听力十大高频场景词' },
        { id: '_mistakes', label: '我的错词本重练' }
      ];

      const bookOptionsHtml = [
        `<option value="_mistakes" ${state.dictBookId === '_mistakes' ? 'selected' : ''}>我的错词本专练 (_mistakes)</option>`,
        `<option value="_notebook" ${state.dictBookId === '_notebook' ? 'selected' : ''}>我的生词本专练 (_notebook)</option>`,
        ...books.map(
          (b) =>
            `<option value="${esc(b.id)}" ${b.id === state.dictBookId ? 'selected' : ''}>[Stage ${b.stage}] ${esc(b.title)} (${b.wordCount}词)</option>`
        )
      ].join('');

      subviewEl.innerHTML = `
        <div class="callout callout-gold mb-md">
          <strong>王陆语料库冲 8.5 听写训练法：</strong>
          先用 <code>1.0x 常速</code> 将横向正确率刷至 90% 以上，再切换 <strong><code>1.25x 实战提速</code> / <code>1.5x 魔鬼冲8倍速</code></strong> 锻炼“零思考肌肉反射拼写”。所有拼错词将<strong>自动收入错词本</strong>供反复二刷！
        </div>

        <div class="card mb-md no-lookup">
          <div class="card-body">
            <div class="flex gap-xs flex-wrap mb-sm" id="dict-preset-pills">
              ${presetBooks
                .map(
                  (p) =>
                    `<button type="button" class="pill-btn ${state.dictBookId === p.id ? 'active' : ''}" data-preset-book="${p.id}">${p.label}</button>`
                )
                .join('')}
            </div>

            <div class="flex-between flex-wrap gap-sm">
              <div class="flex gap-sm flex-wrap flex-center">
                <select id="dict-book-select" class="select" style="max-width:290px;">
                  ${bookOptionsHtml}
                </select>
                <select id="dict-size-select" class="select" style="width:115px;">
                  <option value="15" ${state.dictBatchSize === 15 ? 'selected' : ''}>15 词/轮</option>
                  <option value="25" ${state.dictBatchSize === 25 ? 'selected' : ''}>25 词/轮</option>
                  <option value="50" ${state.dictBatchSize === 50 ? 'selected' : ''}>50 词/轮</option>
                </select>
                <button type="button" class="btn btn-sm btn-primary" id="dict-start-new-btn">抽取新一轮听写</button>
              </div>

              <div class="flex gap-sm flex-wrap flex-center">
                <div class="pill-group" id="dict-accent-group">
                  <button type="button" class="pill-btn ${state.dictAccent === 'en-GB' ? 'active' : ''}" data-accent="en-GB">UK 英音</button>
                  <button type="button" class="pill-btn ${state.dictAccent === 'en-US' ? 'active' : ''}" data-accent="en-US">US 美音</button>
                </div>

                <div class="pill-group" id="dict-speed-group">
                  <button type="button" class="pill-btn ${state.dictSpeed === 1.0 ? 'active' : ''}" data-speed="1">1.0x 常速</button>
                  <button type="button" class="pill-btn ${state.dictSpeed === 1.25 ? 'active' : ''}" data-speed="1.25">1.25x 实战提速</button>
                  <button type="button" class="pill-btn ${state.dictSpeed === 1.5 ? 'active' : ''}" data-speed="1.5">1.5x 魔鬼冲8</button>
                </div>

                <label class="flex gap-xs flex-center" style="font-size:13px;cursor:pointer;">
                  <input type="checkbox" id="dict-hint-chk" ${state.dictShowHint ? 'checked' : ''} />
                  <span>提示词性/首字母</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div id="dictation-workspace">
          <div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>
        </div>
      `;

      const workspaceEl = subviewEl.querySelector('#dictation-workspace');

      subviewEl.querySelector('#dict-preset-pills')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-preset-book]');
        if (!btn) return;
        state.dictBookId = btn.dataset.presetBook;
        renderDictationSubTab();
      });

      subviewEl.querySelector('#dict-book-select')?.addEventListener('change', (e) => {
        state.dictBookId = e.target.value;
        renderDictationSubTab();
      });

      subviewEl.querySelector('#dict-size-select')?.addEventListener('change', (e) => {
        state.dictBatchSize = Number(e.target.value) || 15;
        startDictationRound();
      });

      subviewEl.querySelector('#dict-start-new-btn')?.addEventListener('click', () => startDictationRound());

      subviewEl.querySelector('#dict-accent-group')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-accent]');
        if (!btn) return;
        state.dictAccent = btn.dataset.accent;
        subviewEl.querySelectorAll('#dict-accent-group .pill-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.accent === state.dictAccent);
        });
        playCurrentDictWord();
      });

      subviewEl.querySelector('#dict-speed-group')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-speed]');
        if (!btn) return;
        state.dictSpeed = Number(btn.dataset.speed) || 1.0;
        subviewEl.querySelectorAll('#dict-speed-group .pill-btn').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.speed) === state.dictSpeed);
        });
        playCurrentDictWord();
      });

      subviewEl.querySelector('#dict-hint-chk')?.addEventListener('change', (e) => {
        state.dictShowHint = e.target.checked;
        renderDictationStage(false);
      });

      let dictDeck = [];
      let dictIdx = 0;
      let dictPhase = 'typing'; // 'typing' | 'checked'
      let lastTyped = '';
      let lastCorrect = false;
      let correctCount = 0;
      let streak = 0;
      let maxStreak = 0;
      const sessionMistakes = [];

      function playCurrentDictWord(overrideRate) {
        const item = dictDeck[dictIdx];
        if (!item) return;
        speakText(item.word, {
          accent: state.dictAccent,
          rate: overrideRate || state.dictSpeed
        });
      }

      async function startDictationRound(customDeck = null) {
        workspaceEl.innerHTML = `<div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>`;
        try {
          if (Array.isArray(customDeck) && customDeck.length) {
            dictDeck = customDeck.slice();
          } else {
            // Fetch a wide pool and sample randomly so repeated rounds don't always repeat the exact same first 15 words
            const bookMeta = books.find((b) => b.id === state.dictBookId);
            const poolPageSize = Math.max(state.dictBatchSize * 3, 90);
            let randomPage = 1;
            if (bookMeta && bookMeta.wordCount > poolPageSize) {
              const maxPage = Math.max(1, Math.floor(bookMeta.wordCount / poolPageSize));
              randomPage = Math.floor(Math.random() * maxPage) + 1;
            }
            const res = await App.apiGet(
              `/api/vocab/book/${encodeURIComponent(state.dictBookId)}?page=${randomPage}&pageSize=${poolPageSize}`
            );
            const rawArr = Array.isArray(res) ? res : res.items || res.words || [];
            let pool = rawArr.map((r) => normalizeWordEntry(r, state.dictBookId)).filter((w) => w.word);

            if (state.dictShuffle) {
              for (let i = pool.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [pool[i], pool[j]] = [pool[j], pool[i]];
              }
            }
            dictDeck = pool.slice(0, state.dictBatchSize);
          }

          dictIdx = 0;
          dictPhase = 'typing';
          lastTyped = '';
          lastCorrect = false;
          correctCount = 0;
          streak = 0;
          maxStreak = 0;
          sessionMistakes.length = 0;

          renderDictationStage(true);
        } catch (err) {
          workspaceEl.innerHTML = `<div class="callout callout-rose">加载听写语料失败：${esc(err.message || err)}</div>`;
        }
      }

      function renderDictationStage(autoPlay = false) {
        if (!workspaceEl) return;

        if (!dictDeck.length) {
          workspaceEl.innerHTML = `
            <div class="card">
              <div class="card-body empty-state">
                <h3>当前所选词库暂无可听写词条</h3>
                <p style="color:var(--text-muted);">若选择了错词本，请先在语料库词书中进行一轮听写练习。</p>
              </div>
            </div>
          `;
          return;
        }

        const answeredSoFar = dictIdx + (dictPhase === 'checked' ? 1 : 0);
        const liveAcc = answeredSoFar > 0 ? Math.round((correctCount / answeredSoFar) * 100) : 100;

        // Round Finished View
        if (dictIdx >= dictDeck.length) {
          const finalAcc = Math.round((correctCount / dictDeck.length) * 100);
          if (window.App && typeof App.saveProgress === 'function') {
            App.saveProgress('savePracticeResult', {
              module: 'vocab-dictation',
              itemId: state.dictBookId,
              score: correctCount,
              total: dictDeck.length,
              accuracy: finalAcc,
              speed: state.dictSpeed
            });
          }

          workspaceEl.innerHTML = `
            <div class="dictation-panel" style="text-align:center;">
              <div style="font-size:42px;margin-bottom:8px;">${finalAcc >= 90 ? '' : ''}</div>
              <h2 style="font-size:22px;margin-bottom:6px;">
                本轮语料库听写完成 · 正确率 <span style="color:${finalAcc >= 90 ? 'var(--emerald)' : 'var(--gold)'};">${finalAcc}%</span> (${correctCount} / ${dictDeck.length})
              </h2>
              <p style="color:var(--text-secondary);margin-bottom:18px;">
                ${
                  finalAcc >= 90
                    ? `达到王陆语料库 90% 通关线！建议尝试将倍速提升至 ${state.dictSpeed < 1.5 ? (state.dictSpeed === 1 ? '1.25x' : '1.5x') : '1.5x 乱序'} 继续冲刺听力 8.5！`
                    : '距离王陆语料库 90% 达标线还有一点点距离，所有错词已自动收入错词本，立即点击下方「仅听写本轮错词」消灭盲区！'
                }
              </p>

              ${renderMistakesBoardHtml(true)}

              <div class="flex-center gap-sm flex-wrap mt-lg no-lookup">
                ${
                  sessionMistakes.length
                    ? `<button type="button" class="btn btn-rose" id="dict-retry-mistakes-btn">仅用本轮 ${sessionMistakes.length} 个错词立即重听</button>`
                    : ''
                }
                <button type="button" class="btn btn-primary" id="dict-next-round-btn">抽取下一组新词</button>
              </div>
            </div>
          `;

          bindMistakeReplayButtons(workspaceEl);
          workspaceEl.querySelector('#dict-retry-mistakes-btn')?.addEventListener('click', () => {
            startDictationRound(sessionMistakes.map((m) => m.item));
          });
          workspaceEl.querySelector('#dict-next-round-btn')?.addEventListener('click', () => startDictationRound());
          renderTopSummary();
          return;
        }

        const item = dictDeck[dictIdx];
        const hintHtml = state.dictShowHint
          ? `<div class="badge badge-gold mt-sm">提示：${item.pos ? `${esc(item.pos)} · ` : ''}首字母 "${esc(item.word.slice(0, 1))}" · 共 ${item.word.length} 个字符</div>`
          : '';

        workspaceEl.innerHTML = `
          <div class="dictation-workspace-grid">
            <div class="dictation-panel">
              <div class="flex-between flex-wrap gap-xs mb-md no-lookup">
                <span class="badge badge-navy">第 ${dictIdx + 1} / ${dictDeck.length} 词</span>
                <div class="flex gap-xs flex-center">
                  <span class="badge badge-gold">${state.dictAccent === 'en-GB' ? 'UK 英音' : 'US 美音'} · ${state.dictSpeed}x</span>
                  <span class="badge badge-emerald">连对 ${streak}</span>
                </div>
              </div>

              <div class="flex-center gap-sm flex-wrap mb-md no-lookup">
                <button type="button" class="btn btn-primary" id="dict-play-btn">
                  播放单词发音 (F2)
                </button>
                <button type="button" class="btn btn-secondary btn-sm" id="dict-slow-btn" title="用 0.8x 慢速仔细听清连读吞音">
                  0.8x 慢速细听
                </button>
              </div>

              <div style="text-align:center;margin-bottom:14px;">
                ${hintHtml}
              </div>

              <form id="dict-form" autocomplete="off" class="no-lookup">
                <input
                  type="text"
                  id="dictation-input"
                  class="dictation-input no-lookup"
                  value="${esc(dictPhase === 'checked' ? lastTyped : '')}"
                  placeholder="${dictPhase === 'typing' ? '听音输入英文拼写，按 Enter 提交核对...' : ''}"
                  spellcheck="false"
                  autocapitalize="off"
                  autocomplete="off"
                  ${dictPhase === 'checked' ? 'readonly' : ''}
                />
                <div class="flex-center flex-wrap gap-sm mt-md">
                  ${
                    dictPhase === 'typing'
                      ? `<button type="submit" class="btn btn-emerald btn-lg" style="width:100%;max-width:250px;justify-content:center;">✓ 提交核对拼写 (Enter)</button>
                         <button type="button" class="btn btn-ghost btn-sm" id="dict-dontknow-btn">不会拼，直接看答案</button>`
                      : `<button type="submit" class="btn btn-primary btn-lg" style="width:100%;max-width:250px;justify-content:center;">下一词 → (按 Enter 继续)</button>`
                  }
                </div>
              </form>

              ${
                dictPhase === 'checked'
                  ? `
                    <div class="mt-lg" style="border-top:1px solid var(--border-color);padding-top:18px;">
                      <div class="flex-between flex-wrap gap-xs mb-sm">
                        <span style="font-size:16px;font-weight:800;color:${lastCorrect ? 'var(--emerald)' : 'var(--rose)'};">
                          ${lastCorrect ? '拼写完全正确！零失误！' : '拼写有出入（已自动加入错词本）'}
                        </span>
                        <span class="badge badge-outline">标准拼写：<strong>${esc(item.word)}</strong></span>
                      </div>

                      <div class="mb-sm" style="font-size:12.5px;color:var(--text-muted);text-align:center;">
                        逐字母可视化比对（<span class="diff-ok">绿色=正确</span> · <span class="diff-err">红划线=误拼</span> · <span class="diff-miss">黄虚线=漏字母</span>）：
                      </div>
                      <div class="dictation-diff-box mb-md">
                        ${buildCharDiffHtml(lastTyped, item.word)}
                      </div>

                      <div class="card" style="background:var(--bg-surface-alt);">
                        <div class="card-body" style="padding:14px 16px;">
                          <div class="flex-between flex-wrap gap-xs mb-xs">
                            <div class="flex gap-sm flex-center flex-wrap">
                              <strong style="font-size:20px;">${esc(item.word)}</strong>
                              ${item.pos ? `<span class="badge badge-navy">${esc(item.pos)}</span>` : ''}
                              <span style="font-size:13px;color:var(--text-secondary);">
                                UK ${esc(item.ukphone || '')} · US ${esc(item.usphone || '')}
                              </span>
                            </div>
                            <button type="button" class="btn btn-sm btn-ghost no-lookup" id="dict-replay-checked">再听一遍标准音</button>
                          </div>
                          <div style="font-size:14.5px;font-weight:600;color:var(--text-primary);">
                            ${item.trans.length ? item.trans.map((t) => esc(t)).join('；') : ''}
                          </div>
                        </div>
                      </div>
                    </div>
                  `
                  : ''
              }
            </div>

            <!-- Live Session Scoreboard -->
            <div class="card no-lookup">
              <div class="card-header">
                <h3 class="card-title" style="font-size:15.5px;">实时听写计分板</h3>
              </div>
              <div class="card-body">
                <div class="grid-2 mb-md" style="gap:10px;">
                  <div class="stat-card" style="padding:12px;">
                    <div class="stat-value" style="font-size:22px;color:${liveAcc >= 90 ? 'var(--emerald)' : 'var(--gold)'};">${liveAcc}%</div>
                    <div class="stat-label">实时正确率 (目标≥90%)</div>
                  </div>
                  <div class="stat-card" style="padding:12px;">
                    <div class="stat-value" style="font-size:22px;">${streak} <small style="font-size:12px;color:var(--text-muted);">最高${maxStreak}</small></div>
                    <div class="stat-label">当前连续拼对</div>
                  </div>
                </div>

                ${renderMistakesBoardHtml(false)}
              </div>
            </div>
          </div>
        `;

        const inputEl = workspaceEl.querySelector('#dictation-input');
        if (inputEl) {
          inputEl.focus();
        }

        workspaceEl.querySelector('#dict-play-btn')?.addEventListener('click', () => {
          playCurrentDictWord();
          inputEl?.focus();
        });
        workspaceEl.querySelector('#dict-slow-btn')?.addEventListener('click', () => {
          playCurrentDictWord(0.8);
          inputEl?.focus();
        });
        workspaceEl.querySelector('#dict-replay-checked')?.addEventListener('click', () => {
          playCurrentDictWord(1.0);
        });
        workspaceEl.querySelector('#dict-dontknow-btn')?.addEventListener('click', () => {
          evaluateDictationInput('');
        });

        workspaceEl.querySelector('#dict-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          if (dictPhase === 'typing') {
            evaluateDictationInput(inputEl ? inputEl.value : '');
          } else {
            dictIdx++;
            dictPhase = 'typing';
            lastTyped = '';
            renderDictationStage(true);
          }
        });

        bindMistakeReplayButtons(workspaceEl);

        if (autoPlay && dictPhase === 'typing') {
          playCurrentDictWord();
        }
      }

      async function evaluateDictationInput(rawVal) {
        const item = dictDeck[dictIdx];
        if (!item) return;
        lastTyped = String(rawVal || '').trim();
        const normTyped = lastTyped.replace(/\s+/g, ' ').toLowerCase();
        const normTarget = item.word.trim().replace(/\s+/g, ' ').toLowerCase();

        lastCorrect = normTyped === normTarget;
        dictPhase = 'checked';

        if (lastCorrect) {
          correctCount++;
          streak++;
          if (streak > maxStreak) maxStreak = streak;
        } else {
          streak = 0;
          sessionMistakes.push({
            item,
            typed: lastTyped || '(未拼出)'
          });
          updateNotebookWord(item.word, 'mistake', 'add', item.bookId || state.dictBookId).then(() => {
            renderTopSummary();
          });
        }

        renderDictationStage(false);
        playCurrentDictWord(1.0);
      }

      function renderMistakesBoardHtml(isFinal) {
        if (!sessionMistakes.length) {
          return `<div style="font-size:13px;color:var(--text-muted);text-align:center;padding:14px 0;">目前本轮零错词，继续保持！</div>`;
        }
        return `
          <div style="text-align:left;">
            <div style="font-size:13px;font-weight:700;color:var(--rose);margin-bottom:8px;">
              本轮错词记录 (${sessionMistakes.length} 词 · 已自动同步至错词本)：
            </div>
            <div style="display:flex;flex-direction:column;gap:7px;max-height:${isFinal ? '260px' : '300px'};overflow-y:auto;">
              ${sessionMistakes
                .map(
                  (m) => `
                    <div class="flex-between gap-xs" style="padding:8px 10px;border-radius:8px;background:var(--rose-soft);border:1px solid var(--rose-border);font-size:13px;">
                      <div>
                        <strong style="color:var(--text-primary);">${esc(m.item.word)}</strong>
                        <span style="color:var(--rose);text-decoration:line-through;margin-left:6px;">${esc(m.typed)}</span>
                        <div style="font-size:12px;color:var(--text-secondary);">${esc(m.item.trans[0] || '')}</div>
                      </div>
                      <button type="button" class="btn btn-sm btn-secondary no-lookup" data-replay-mistake="${esc(m.item.word)}" style="flex-shrink:0;">
                        重听错词
                      </button>
                    </div>
                  `
                )
                .join('')}
            </div>
          </div>
        `;
      }

      function bindMistakeReplayButtons(root) {
        root.querySelectorAll('[data-replay-mistake]').forEach((btn) => {
          btn.addEventListener('click', () => {
            speakText(btn.dataset.replayMistake, { accent: state.dictAccent, rate: 1.0 });
          });
        });
      }

      function handleDictKeydown(e) {
        if (e.key === 'F2') {
          e.preventDefault();
          playCurrentDictWord();
        } else if (e.code === 'Enter' && dictPhase === 'checked') {
          const activeTag = document.activeElement && document.activeElement.tagName.toLowerCase();
          if (activeTag !== 'button') {
            e.preventDefault();
            dictIdx++;
            dictPhase = 'typing';
            lastTyped = '';
            renderDictationStage(true);
          }
        }
      }

      window.addEventListener('keydown', handleDictKeydown);
      addSubCleanup(() => window.removeEventListener('keydown', handleDictKeydown));

      await startDictationRound();
    }

    /* ======================================================================
       SUB-TAB 4: 同义替换竞技场 (Band 6.0 → 7.5 → 8.5 + Speed Quiz)
       ====================================================================== */
    async function renderSynonymsSubTab() {
      if (!state.synLoaded) {
        subviewEl.innerHTML = `<div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>`;
        try {
          const res = await App.apiGet('/api/synonyms');
          state.synGroups = Array.isArray(res) ? res : (res && Array.isArray(res.groups) ? res.groups : []);
          state.synLoaded = true;
        } catch (err) {
          subviewEl.innerHTML = `<div class="callout callout-rose">加载同义替换库失败：${esc(err.message || err)}</div>`;
          return;
        }
      }

      const groups = state.synGroups;
      const categories = ['all', ...Array.from(new Set(groups.map((g) => g.category).filter(Boolean)))];

      subviewEl.innerHTML = `
        <div class="card mb-md no-lookup">
          <div class="card-body flex-between flex-wrap gap-sm">
            <div>
              <h3 style="font-size:17px;margin-bottom:2px;">剑桥雅思同义替换竞技场（共 ${groups.length} 组核心升格链）</h3>
              <p style="margin:0;font-size:13px;color:var(--text-secondary);">
                雅思听力/阅读的本质是“题干与原文的同义改写识别”，写作/口语上 7.5+ 的关键是把基础词精准升格为 C1/C2 学术词伙！
              </p>
            </div>
            <div class="pill-group" id="syn-mode-switcher">
              <button type="button" class="pill-btn ${state.synMode === 'atlas' ? 'active' : ''}" data-syn-mode="atlas">
                120+ 同义替换升格图谱
              </button>
              <button type="button" class="pill-btn ${state.synMode === 'quiz' ? 'active' : ''}" data-syn-mode="quiz">
                极速同义替换闯关赛 (10题)
              </button>
            </div>
          </div>
        </div>

        <div id="syn-body-area"></div>
      `;

      const bodyArea = subviewEl.querySelector('#syn-body-area');

      subviewEl.querySelector('#syn-mode-switcher')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-syn-mode]');
        if (!btn) return;
        state.synMode = btn.dataset.synMode;
        renderSynonymsSubTab();
      });

      if (state.synMode === 'quiz') {
        renderSynonymSpeedQuiz(bodyArea, groups);
      } else {
        renderSynonymAtlas(bodyArea, groups, categories);
      }
    }

    function renderSynonymAtlas(bodyArea, groups, categories) {
      const ql = state.synSearch.trim().toLowerCase();
      const filtered = groups.filter((g) => {
        if (state.synCategory !== 'all' && g.category !== state.synCategory) return false;
        if (!ql) return true;
        const b6 = (g.band6 || []).join(' ');
        const b75 = (g.band75 || g.band7_5 || []).join(' ');
        const b85 = (g.band85 || g.band8_5 || []).join(' ');
        const cp = g.cambridgeParaphrase || {};
        const hay = `${g.basicWord || ''} ${g.meaning || ''} ${b6} ${b75} ${b85} ${cp.questionText || ''} ${cp.passageText || ''}`.toLowerCase();
        return hay.includes(ql);
      });

      const pageSize = 24;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      state.synPage = Math.min(state.synPage, totalPages);
      const slice = filtered.slice((state.synPage - 1) * pageSize, state.synPage * pageSize);

      const cardsHtml = slice
        .map((g) => {
          const b6 = g.band6 || [];
          const b75 = g.band75 || g.band7_5 || [];
          const b85 = g.band85 || g.band8_5 || [];
          const cp = g.cambridgeParaphrase || {};
          const qText = cp.questionText || cp.question || cp.inQuestion || '';
          const pText = cp.passageText || cp.passage || cp.inPassage || '';

          return `
            <div class="card">
              <div class="card-body">
                <div class="flex-between flex-wrap gap-xs mb-sm">
                  <div class="flex gap-xs flex-center flex-wrap">
                    <span style="font-size:20px;font-weight:800;color:var(--text-primary);">${esc(g.basicWord)}</span>
                    <button type="button" class="tts-btn no-lookup" data-syn-speak="${esc(g.basicWord)}" title="朗读基础词">朗读</button>
                    <span style="font-size:14px;color:var(--text-secondary);font-weight:600;">${esc(g.meaning)}</span>
                  </div>
                  ${g.category ? `<span class="badge badge-outline">${esc(g.category)}</span>` : ''}
                </div>

                <div class="mb-sm no-lookup">
                  <div class="syn-ladder-row">
                    <span class="syn-band-tag" style="background:var(--navy-soft);color:var(--navy);">Band 6.0</span>
                    <div class="flex gap-xs flex-wrap">
                      ${b6.map((w) => `<button type="button" class="syn-chip" data-syn-speak="${esc(w)}">${esc(w)}</button>`).join('')}
                    </div>
                  </div>
                  <div class="syn-ladder-row">
                    <span class="syn-band-tag" style="background:var(--emerald-soft);color:var(--emerald);">Band 7.5</span>
                    <div class="flex gap-xs flex-wrap">
                      ${b75.map((w) => `<button type="button" class="syn-chip" data-syn-speak="${esc(w)}">${esc(w)}</button>`).join('')}
                    </div>
                  </div>
                  <div class="syn-ladder-row">
                    <span class="syn-band-tag" style="background:var(--gold-soft);color:var(--gold);">Band 8.5 考官</span>
                    <div class="flex gap-xs flex-wrap">
                      ${b85.map((w) => `<button type="button" class="syn-chip band85" data-syn-speak="${esc(w)}">${esc(w)}</button>`).join('')}
                    </div>
                  </div>
                </div>

                ${
                  qText || pText
                    ? `
                      <div class="cambridge-pair-box mb-sm">
                        <div style="font-size:12px;font-weight:800;color:var(--indigo);margin-bottom:4px;">剑桥真题同义改写实录</div>
                        <div class="flex-between gap-xs">
                          <span><span class="badge badge-navy">题干</span> <strong>${esc(qText)}</strong></span>
                          <button type="button" class="tts-btn no-lookup" data-syn-speak="${esc(qText)}">朗读</button>
                        </div>
                        <div class="flex-between gap-xs mt-xs">
                          <span><span class="badge badge-emerald">原文</span> <strong>${esc(pText)}</strong></span>
                          <button type="button" class="tts-btn no-lookup" data-syn-speak="${esc(pText)}">朗读</button>
                        </div>
                      </div>
                    `
                    : ''
                }

                ${
                  g.usageNote
                    ? `<div style="font-size:12.8px;color:var(--text-secondary);background:var(--gold-soft);padding:7px 10px;border-radius:7px;"><strong>考官提示：</strong>${esc(g.usageNote)}</div>`
                    : ''
                }
              </div>
            </div>
          `;
        })
        .join('');

      bodyArea.innerHTML = `
        <div class="card mb-md no-lookup">
          <div class="card-body flex-between flex-wrap gap-sm">
            <form id="syn-search-form" class="flex gap-xs" style="flex:1 1 230px;min-width:0;max-width:440px;">
              <input type="text" id="syn-search-inp" class="input" value="${esc(state.synSearch)}" placeholder="搜索基础词、8.5高分替换词、中文或真题短语..." />
              <button type="submit" class="btn btn-primary">检索</button>
              ${state.synSearch ? '<button type="button" class="btn btn-ghost" id="syn-clear-btn">清除</button>' : ''}
            </form>
            <div class="pill-group flex-wrap" id="syn-cat-pills">
              ${categories
                .map(
                  (c) =>
                    `<button type="button" class="pill-btn ${state.synCategory === c ? 'active' : ''}" data-cat="${esc(c)}">${c === 'all' ? '全部类别' : esc(c)}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="flex-between mb-sm" style="font-size:13px;color:var(--text-secondary);">
          <span>共匹配 <strong>${filtered.length}</strong> 组同义替换链 · 点击任意词条芯片即可听取发音</span>
          <span>第 ${state.synPage} / ${totalPages} 页</span>
        </div>

        <div class="grid-2">
          ${cardsHtml || '<div class="empty-state">未找到匹配的同义替换词组</div>'}
        </div>

        ${
          totalPages > 1
            ? `
              <div class="flex-center gap-sm mt-md no-lookup">
                <button type="button" class="btn btn-sm btn-secondary" id="syn-prev-p" ${state.synPage <= 1 ? 'disabled' : ''}>← 上一页</button>
                <span style="font-size:13.5px;">第 <strong>${state.synPage}</strong> / ${totalPages} 页</span>
                <button type="button" class="btn btn-sm btn-secondary" id="syn-next-p" ${state.synPage >= totalPages ? 'disabled' : ''}>下一页 →</button>
              </div>
            `
            : ''
        }
      `;

      bodyArea.querySelector('#syn-search-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        state.synSearch = bodyArea.querySelector('#syn-search-inp')?.value || '';
        state.synPage = 1;
        renderSynonymAtlas(bodyArea, groups, categories);
      });

      bodyArea.querySelector('#syn-clear-btn')?.addEventListener('click', () => {
        state.synSearch = '';
        state.synPage = 1;
        renderSynonymAtlas(bodyArea, groups, categories);
      });

      bodyArea.querySelector('#syn-cat-pills')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        state.synCategory = btn.dataset.cat;
        state.synPage = 1;
        renderSynonymAtlas(bodyArea, groups, categories);
      });

      bodyArea.querySelector('#syn-prev-p')?.addEventListener('click', () => {
        state.synPage = Math.max(1, state.synPage - 1);
        renderSynonymAtlas(bodyArea, groups, categories);
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      bodyArea.querySelector('#syn-next-p')?.addEventListener('click', () => {
        state.synPage = Math.min(totalPages, state.synPage + 1);
        renderSynonymAtlas(bodyArea, groups, categories);
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      bodyArea.querySelectorAll('[data-syn-speak]').forEach((btn) => {
        btn.addEventListener('click', () => speakText(btn.dataset.synSpeak));
      });
    }

    function renderSynonymSpeedQuiz(bodyArea, groups) {
      if (!groups || groups.length < 4) {
        bodyArea.innerHTML = `<div class="callout callout-gold">同义替换词组数量不足 4 组，暂无法开启闯关赛。</div>`;
        return;
      }

      const TOTAL_Q = Math.min(10, groups.length);
      let questions = [];
      let qIndex = 0;
      let score = 0;
      let selectedIdx = null;

      function buildQuizRound() {
        const shuffled = groups.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        const picked = shuffled.slice(0, TOTAL_Q);

        questions = picked.map((target, idx) => {
          const cp = target.cambridgeParaphrase || {};
          const hasCambridge = Boolean(cp.questionText && cp.passageText);
          const useCambridgeMode = hasCambridge && idx % 2 === 0;

          const distractorsPool = groups.filter((g) => g.id !== target.id && g.basicWord !== target.basicWord);
          for (let i = distractorsPool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [distractorsPool[i], distractorsPool[j]] = [distractorsPool[j], distractorsPool[i]];
          }

          let promptLabel = '';
          let stemEn = '';
          let stemSub = '';
          let rightOption = '';
          let wrongOptions = [];

          if (useCambridgeMode) {
            promptLabel = '剑桥真题题干 ⇄ 原文同义改写识别';
            stemEn = cp.questionText;
            stemSub = `核心概念：${target.basicWord}（${target.meaning}）—— 请选出原文中最匹配的同义替换表达：`;
            rightOption = cp.passageText;
            wrongOptions = distractorsPool
              .map((d) => (d.cambridgeParaphrase && d.cambridgeParaphrase.passageText) || (d.band85 && d.band85[0]) || d.basicWord)
              .filter((txt) => txt && txt !== rightOption)
              .slice(0, 3);
          } else {
            promptLabel = '写作与口语 Band 6.0 → Band 8.0+ 学术升格挑战';
            stemEn = target.basicWord;
            stemSub = `中文含义：「${target.meaning}」—— 请选出最精准的考官级高分同义升格词伙：`;
            const b85 = target.band85 || target.band8_5 || [];
            const b75 = target.band75 || target.band7_5 || [];
            rightOption = b85[0] || b75[0] || (target.band6 && target.band6[0]) || target.basicWord;
            wrongOptions = distractorsPool
              .map((d) => ((d.band85 || d.band8_5 || [])[0]) || ((d.band75 || d.band7_5 || [])[0]) || d.basicWord)
              .filter((txt) => txt && txt !== rightOption)
              .slice(0, 3);
          }

          const allOpts = [rightOption, ...wrongOptions];
          for (let i = allOpts.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allOpts[i], allOpts[j]] = [allOpts[j], allOpts[i]];
          }

          return {
            group: target,
            promptLabel,
            stemEn,
            stemSub,
            options: allOpts,
            answerIndex: allOpts.indexOf(rightOption)
          };
        });

        qIndex = 0;
        score = 0;
        selectedIdx = null;
        renderQuizStep();
      }

      function renderQuizStep() {
        if (qIndex >= questions.length) {
          const pct = Math.round((score / questions.length) * 100);
          const rank =
            pct >= 90
              ? 'Band 8.5 同义替换宗师'
              : pct >= 70
                ? 'Band 7.5 敏锐猎手'
                : 'Band 6.5 进阶潜力股';

          if (window.App && typeof App.saveProgress === 'function') {
            App.saveProgress('savePracticeResult', {
              module: 'synonym-quiz',
              itemId: 'synonym_arena_10q',
              score,
              total: questions.length
            });
          }

          bodyArea.innerHTML = `
            <div class="card" style="max-width:680px;margin:0 auto;text-align:center;">
              <div class="card-body" style="padding:36px 24px;">
                <div style="font-size:44px;margin-bottom:8px;"></div>
                <span class="badge badge-gold mb-sm">${rank}</span>
                <h2 style="font-size:24px;margin:6px 0;">闯关得分：${score} / ${questions.length} (${pct}%)</h2>
                <p style="color:var(--text-secondary);margin-bottom:20px;">
                  同义替换反应速度直接决定了雅思阅读能否在 55 分钟内做完、听力 Part 3/4 能否避开原词陷阱！
                </p>
                <div class="flex-center gap-sm no-lookup">
                  <button type="button" class="btn btn-primary" id="syn-quiz-again">再战一局（随机新题）</button>
                  <button type="button" class="btn btn-secondary" id="syn-quiz-back-atlas">返回升格图谱复习</button>
                </div>
              </div>
            </div>
          `;
          bodyArea.querySelector('#syn-quiz-again')?.addEventListener('click', () => buildQuizRound());
          bodyArea.querySelector('#syn-quiz-back-atlas')?.addEventListener('click', () => {
            state.synMode = 'atlas';
            renderSynonymsSubTab();
          });
          return;
        }

        const q = questions[qIndex];
        const letters = ['A', 'B', 'C', 'D'];
        const answered = selectedIdx !== null;

        bodyArea.innerHTML = `
          <div class="card" style="max-width:740px;margin:0 auto;">
            <div class="card-body">
              <div class="flex-between flex-wrap gap-xs mb-sm no-lookup">
                <span class="badge badge-indigo">${esc(q.promptLabel)}</span>
                <span class="badge badge-gold">第 ${qIndex + 1} / ${questions.length} 题 · 当前得分 ${score}</span>
              </div>

              <div class="progress-track mb-md">
                <div class="progress-fill" style="width:${Math.round((qIndex / questions.length) * 100)}%;"></div>
              </div>

              <div style="background:var(--bg-surface-alt);border:1px solid var(--border-color);border-radius:var(--radius-md);padding:16px 18px;margin-bottom:16px;">
                <div class="flex-between gap-xs">
                  <span style="font-size:22px;font-weight:800;color:var(--navy);">${esc(q.stemEn)}</span>
                  <button type="button" class="tts-btn no-lookup" id="syn-q-speak">朗读</button>
                </div>
                <div style="font-size:14px;color:var(--text-secondary);margin-top:4px;">${esc(q.stemSub)}</div>
              </div>

              <div class="option-list no-lookup">
                ${q.options
                  .map((opt, i) => {
                    let cls = 'option-card no-lookup';
                    if (answered) {
                      if (i === q.answerIndex) cls += ' correct';
                      else if (i === selectedIdx) cls += ' wrong';
                    }
                    return `
                      <button type="button" class="${cls}" data-opt-idx="${i}" ${answered ? 'disabled' : ''}>
                        <span class="option-letter">${letters[i] || i + 1}</span>
                        <span style="font-size:15px;font-weight:600;color:var(--text-primary);">${esc(opt)}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>

              ${
                answered
                  ? `
                    <div class="callout ${selectedIdx === q.answerIndex ? 'callout-emerald' : 'callout-rose'} mt-md">
                      <div style="font-weight:800;margin-bottom:4px;">
                        ${selectedIdx === q.answerIndex ? '精准命中同义替换！' : `选错啦！正确替换应为：${esc(q.options[q.answerIndex])}`}
                      </div>
                      <div style="font-size:13.5px;">
                        完整升格链：<strong>${esc(q.group.basicWord)}</strong> (${esc(q.group.meaning)})
                        ➔ Band 6.0: <code>${esc((q.group.band6 || []).join(', '))}</code>
                        ➔ Band 7.5: <code>${esc((q.group.band75 || []).join(', '))}</code>
                        ➔ Band 8.5: <code>${esc((q.group.band85 || []).join(', '))}</code>
                      </div>
                      ${q.group.usageNote ? `<div style="font-size:13px;margin-top:4px;">${esc(q.group.usageNote)}</div>` : ''}
                    </div>
                    <div class="flex-between mt-md no-lookup">
                      <button type="button" class="btn btn-sm btn-ghost" id="syn-ans-speak">朗读高分替换表达</button>
                      <button type="button" class="btn btn-primary" id="syn-next-q-btn">
                        ${qIndex + 1 >= questions.length ? '查看闯关成绩单 ' : '下一题 →'}
                      </button>
                    </div>
                  `
                  : ''
              }
            </div>
          </div>
        `;

        bodyArea.querySelector('#syn-q-speak')?.addEventListener('click', () => speakText(q.stemEn));
        bodyArea.querySelector('#syn-ans-speak')?.addEventListener('click', () => speakText(q.options[q.answerIndex]));

        bodyArea.querySelectorAll('[data-opt-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (selectedIdx !== null) return;
            selectedIdx = Number(btn.dataset.optIdx);
            if (selectedIdx === q.answerIndex) score++;
            speakText(q.options[q.answerIndex]);
            renderQuizStep();
          });
        });

        bodyArea.querySelector('#syn-next-q-btn')?.addEventListener('click', () => {
          qIndex++;
          selectedIdx = null;
          renderQuizStep();
        });
      }

      buildQuizRound();
    }

    /* ======================================================================
       SUB-TAB 5: 我的生词与错词本 (Starred & Mistakes Notebook + Offline Export)
       ====================================================================== */
    async function renderNotebookSubTab() {
      subviewEl.innerHTML = `<div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>`;

      let starredItems = [];
      let mistakeItems = [];

      try {
        const [nbRes, misRes] = await Promise.all([
          App.apiGet('/api/vocab/book/_notebook?page=1&pageSize=500').catch(() => ({ items: [] })),
          App.apiGet('/api/vocab/book/_mistakes?page=1&pageSize=500').catch(() => ({ items: [] }))
        ]);

        const rawStar = Array.isArray(nbRes) ? nbRes : nbRes.items || nbRes.words || [];
        const rawMis = Array.isArray(misRes) ? misRes : misRes.items || misRes.words || [];

        starredItems = rawStar.map((r) => normalizeWordEntry(r, '_notebook')).filter((w) => w.word);
        mistakeItems = rawMis.map((r) => normalizeWordEntry(r, '_mistakes')).filter((w) => w.word);
      } catch (_) {}

      function renderNotebookBody() {
        const isMistakes = state.notebookListType === 'mistakes';
        const activeArr = isMistakes ? mistakeItems : starredItems;
        const ql = state.notebookSearch.trim().toLowerCase();
        const filtered = ql
          ? activeArr.filter(
              (item) =>
                item.word.toLowerCase().includes(ql) ||
                item.trans.some((t) => t.toLowerCase().includes(ql))
            )
          : activeArr;

        const targetDeckId = isMistakes ? '_mistakes' : '_notebook';

        subviewEl.innerHTML = `
          <div class="card mb-md no-lookup">
            <div class="card-body">
              <div class="flex-between flex-wrap gap-sm mb-md">
                <div class="pill-group" id="nb-type-pills">
                  <button type="button" class="pill-btn ${!isMistakes ? 'active' : ''}" data-nb-type="starred">
                    生词收藏本 (${starredItems.length})
                  </button>
                  <button type="button" class="pill-btn ${isMistakes ? 'active' : ''}" data-nb-type="mistakes">
                    听写与记忆错词本 (${mistakeItems.length})
                  </button>
                </div>

                <div class="flex gap-xs flex-wrap">
                  <button type="button" class="btn btn-sm btn-primary" id="nb-launch-fsrs" ${!activeArr.length ? 'disabled' : ''}>
                    用${isMistakes ? '错词' : '生词'}启动 FSRS 闪卡
                  </button>
                  <button type="button" class="btn btn-sm btn-gold" id="nb-launch-dict" ${!activeArr.length ? 'disabled' : ''}>
                    用${isMistakes ? '错词' : '生词'}启动变速听写
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" id="nb-export-md" ${!activeArr.length ? 'disabled' : ''}>
                    导出 Markdown 复习单
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" id="nb-export-csv" ${!activeArr.length ? 'disabled' : ''}>
                    导出 CSV (Excel)
                  </button>
                </div>
              </div>

              <div class="flex-between flex-wrap gap-sm">
                <input
                  type="text"
                  id="nb-search-inp"
                  class="input"
                  style="max-width:380px;"
                  value="${esc(state.notebookSearch)}"
                  placeholder="在当前列表中筛选英文单词或中文释义..."
                />
                <span style="font-size:13px;color:var(--text-muted);">
                  当前显示 <strong>${filtered.length}</strong> / ${activeArr.length} 词
                </span>
              </div>
            </div>
          </div>

          ${
            !filtered.length
              ? `
                <div class="card">
                  <div class="card-body empty-state" style="padding:44px 20px;">
                    <div style="font-size:38px;margin-bottom:8px;">${isMistakes ? '' : ''}</div>
                    <h3>${isMistakes ? '目前错词本为空' : '目前生词收藏本为空'}</h3>
                    <p style="color:var(--text-secondary);max-width:460px;margin:6px auto 16px;">
                      ${
                        isMistakes
                          ? '在「FSRS 记忆闪卡」中标记为忘记（Again）或在「王陆语料库听写舱」中拼错的单词，都会自动汇总到这里供你精准消灭弱点！'
                          : '在阅读真题、长难句、课程或词书检索中双击任意单词（或点击词卡右上角「☆ 收藏生词」），即可收入个人专属生词本。'
                      }
                    </p>
                    <div class="flex-center gap-sm no-lookup">
                      <button type="button" class="btn btn-primary" id="nb-go-catalog">去浏览 13 本词书</button>
                      <button type="button" class="btn btn-gold" id="nb-go-dict">去语料库听写测验</button>
                    </div>
                  </div>
                </div>
              `
              : `
                <div class="vocab-word-grid">
                  ${filtered
                    .map(
                      (item) => `
                        <div class="vocab-word-card">
                          <div class="flex-between gap-xs">
                            <div class="flex gap-xs flex-center flex-wrap">
                              <span class="vocab-word-headword">${esc(item.word)}</span>
                              ${item.pos ? `<span class="badge badge-navy">${esc(item.pos)}</span>` : ''}
                              ${renderStatusBadge(item)}
                            </div>
                            <button
                              type="button"
                              class="btn btn-sm btn-ghost no-lookup"
                              style="color:var(--rose);"
                              data-nb-remove="${esc(item.word)}"
                              data-nb-book="${esc(item.bookId || '')}"
                              title="从当前列表中移除"
                            >
                              移除
                            </button>
                          </div>

                          <div class="flex gap-xs flex-wrap no-lookup">
                            <button type="button" class="phonetic-chip" data-nb-speak="${esc(item.word)}" data-accent="en-GB">
                              UK ${esc(item.ukphone || '/UK/')} </button>
                            <button type="button" class="phonetic-chip" data-nb-speak="${esc(item.word)}" data-accent="en-US">
                              US ${esc(item.usphone || item.ukphone || '/US/')} </button>
                          </div>

                          <div style="font-size:14px;color:var(--text-primary);">
                            ${item.trans.length ? item.trans.map((t) => `<div>${esc(t)}</div>`).join('') : '<span style="color:var(--text-muted);">双击单词查看详情</span>'}
                          </div>

                          ${
                            item.phrases[0]
                              ? `<div style="font-size:12.8px;color:var(--text-secondary);border-top:1px dashed var(--border-color);padding-top:6px;">
                                  <strong>${esc(item.phrases[0].en)}</strong> ${esc(item.phrases[0].zh)}
                                </div>`
                              : ''
                          }
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
          }
        `;

        subviewEl.querySelector('#nb-type-pills')?.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-nb-type]');
          if (!btn) return;
          state.notebookListType = btn.dataset.nbType;
          renderNotebookBody();
        });

        const searchInp = subviewEl.querySelector('#nb-search-inp');
        searchInp?.addEventListener('input', (e) => {
          state.notebookSearch = e.target.value;
          const pos = e.target.selectionStart;
          renderNotebookBody();
          const newInp = subviewEl.querySelector('#nb-search-inp');
          if (newInp) {
            newInp.focus();
            try {
              newInp.setSelectionRange(pos, pos);
            } catch (_) {}
          }
        });

        subviewEl.querySelector('#nb-launch-fsrs')?.addEventListener('click', () => {
          switchTab('fsrs', { bookId: targetDeckId });
        });

        subviewEl.querySelector('#nb-launch-dict')?.addEventListener('click', () => {
          switchTab('dictation', { bookId: targetDeckId });
        });

        subviewEl.querySelector('#nb-go-catalog')?.addEventListener('click', () => switchTab('catalog'));
        subviewEl.querySelector('#nb-go-dict')?.addEventListener('click', () => switchTab('dictation'));

        subviewEl.querySelector('#nb-export-md')?.addEventListener('click', () => {
          const title = isMistakes ? '雅思 8.0 听写与记忆错词本复习单' : '雅思 8.0 核心生词收藏本复习单';
          const dateStr = new Date().toISOString().slice(0, 10);
          const lines = [
            `# ${title} (${dateStr})`,
            '',
            `> 共收录 **${activeArr.length}** 个核心词条 · 导出自 IELTS 8.0 学术重塑院`,
            '',
            '| 序号 | 单词 | 词性 | 英式音标 | 美式音标 | 核心中文释义 | 代表搭配 |',
            '| --- | --- | --- | --- | --- | --- | --- |'
          ];
          activeArr.forEach((it, idx) => {
            const tr = it.trans.join('；').replace(/\|/g, '/');
            const ph = it.phrases[0] ? `${it.phrases[0].en} (${it.phrases[0].zh})` : '-';
            lines.push(`| ${idx + 1} | **${it.word}** | ${it.pos || '-'} | ${it.ukphone || '-'} | ${it.usphone || '-'} | ${tr || '-'} | ${ph.replace(/\|/g, '/')} |`);
          });
          triggerBlobDownload(
            `IELTS_${isMistakes ? 'Mistakes' : 'Notebook'}_${dateStr}.md`,
            lines.join('\n'),
            'text/markdown;charset=utf-8'
          );
          if (window.App && App.toast) App.toast('已导出离线 Markdown 复习单！', 'success');
        });

        subviewEl.querySelector('#nb-export-csv')?.addEventListener('click', () => {
          const dateStr = new Date().toISOString().slice(0, 10);
          const csvCell = (s) => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
          const rows = [
            ['序号', '单词', '词性', '英音音标', '美音音标', '中文释义', '核心短语', '例句'].map(csvCell).join(',')
          ];
          activeArr.forEach((it, idx) => {
            rows.push(
              [
                idx + 1,
                it.word,
                it.pos,
                it.ukphone,
                it.usphone,
                it.trans.join('；'),
                it.phrases[0] ? `${it.phrases[0].en} ${it.phrases[0].zh}` : '',
                it.sentences[0] ? `${it.sentences[0].en} ${it.sentences[0].zh}` : ''
              ]
                .map(csvCell)
                .join(',')
            );
          });
          // Prepend UTF-8 BOM (\uFEFF) so Microsoft Excel on Windows opens Chinese cleanly
          triggerBlobDownload(
            `IELTS_${isMistakes ? 'Mistakes' : 'Notebook'}_${dateStr}.csv`,
            '\uFEFF' + rows.join('\r\n'),
            'text/csv;charset=utf-8'
          );
          if (window.App && App.toast) App.toast('已导出 Excel 兼容 CSV 复习表！', 'success');
        });

        subviewEl.querySelectorAll('[data-nb-speak]').forEach((btn) => {
          btn.addEventListener('click', () => speakText(btn.dataset.nbSpeak, { accent: btn.dataset.accent }));
        });

        subviewEl.querySelectorAll('[data-nb-remove]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const word = btn.dataset.nbRemove;
            const bId = btn.dataset.nbBook;
            const listKey = isMistakes ? 'mistake' : 'starred';
            await updateNotebookWord(word, listKey, 'remove', bId);
            if (isMistakes) {
              mistakeItems = mistakeItems.filter((x) => x.word.toLowerCase() !== word.toLowerCase());
            } else {
              starredItems = starredItems.filter((x) => x.word.toLowerCase() !== word.toLowerCase());
            }
            renderTopSummary();
            renderNotebookBody();
            if (window.App && App.toast) App.toast(`已移除「${word}」`, 'info');
          });
        });
      }

      renderNotebookBody();
    }

    // Boot initial sub-tab
    await switchTab(state.activeTab, { bookId: params.bookId });
  };
})();
