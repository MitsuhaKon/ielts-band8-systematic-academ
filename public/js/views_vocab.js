/* ==========================================================================
   IELTS 8.0 学术重塑院 — 开源词库与 FSRS 科学记忆中心 (views_vocab.js)
   13 GitHub Wordbooks Hub · FSRS Spaced Repetition · Wang Lu Dictation
   120+ Synonym Upgrade Arena · Starred & Mistake Notebook Offline Export
   ========================================================================== */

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
    if (typeof window !== 'undefined' && window.App && typeof App.escapeHtml === 'function') {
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
      .replace(/\bsb\b\.?/gi, 'somebody')
      .replace(/\bsth\b\.?/gi, 'something')
      .replace(/([a-z])[=/](?=[a-z])/gi, '$1 or ')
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
    const mastered = Number(s.mastered ?? s.masteredCount ?? book.mastered ?? book.masteredCount ?? 0);
    const learning = Number(s.learning ?? s.learningCount ?? book.learning ?? book.learningCount ?? 0)
      + Number(s.review ?? s.reviewCount ?? book.reviewCount ?? 0);
    const due = Number(s.due ?? s.dueCount ?? s.reviewDue ?? book.due ?? book.dueCount ?? 0);
    const rawNew = s.new ?? s.newWords ?? s.newCount ?? book.newCount;
    const newCount = rawNew != null
      ? Number(rawNew)
      : Math.max(0, total - mastered - learning);
    const pct = total > 0 ? Math.round(((total - newCount) / total) * 1000) / 10 : 0;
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
      contexts: Array.isArray(core.contexts) ? core.contexts : [],
      practiceOnly: Boolean(core.practiceOnly),
      intervalPreview: preview,
      _requeued: Boolean(core._requeued)
    };
  }

  function renderStatusBadge(entry) {
    if (entry._requeued) {
      return '<span class="badge badge-rose">本轮重现巩固</span>';
    }
    const st = entry.status;
    if (st === 'mastered') return '<span class="badge badge-emerald">长间隔复习</span>';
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

  // Only collapse known spelling variants. A missing plural, space or apostrophe
  // still changes the answer. In particular "four" and "for" are not variants.
  const SPELLING_PAIRS = new Map([
    'analyse analyze', 'paralyse paralyze', 'behaviour behavior', 'colour color',
    'favour favor', 'favourite favorite', 'harbour harbor', 'honour honor', 'humour humor',
    'labour labor', 'rumour rumor', 'flavour flavor', 'odour odor', 'neighbour neighbor',
    'neighbourhood neighborhood', 'tumour tumor', 'vigour vigor', 'centre center',
    'fibre fiber', 'kilometre kilometer', 'litre liter', 'metre meter', 'theatre theater',
    'travelling traveling', 'traveller traveler', 'travelled traveled', 'programme program',
    'defence defense', 'offence offense', 'catalogue catalog',
    'dialogue dialog', 'archaeologist archeologist', 'encyclopaedia encyclopedia',
    'grey gray', 'ageing aging', 'aeroplane airplane', 'aluminium aluminum',
    'jewellery jewelry', 'enrolment enrollment', 'cancelled canceled', 'snorkelling snorkeling',
    'favourable favorable', 'unfavourable unfavorable', 'speciality specialty', 'mould mold',
    'aesthetic esthetic', 'woollen woolen', 'enrol enroll', 'fulfil fulfill', 'instalment installment',
    'marvellous marvelous', 'distil distill', 'counsellor counselor', 'gramme gram',
    'cataloguing cataloging', 'modelling modeling',
    'modelled modeled', 'focussed focused', 'focussing focusing', 'labelling labeling',
    'labelled labeled', 'counselling counseling', 'behavioural behavioral', 'humourless humorless',
    'honourable honorable', 'neighbouring neighboring', 'kilogramme kilogram',
    'analysed analyzed', 'analysing analyzing', 'catalogued cataloged'
  ].map(pair => pair.split(' ')));

  const VARIANT_STEMS = new Set((
    'organ recogn jeopard fertil emphas scrutin special util apolog memor social maxim minim industrial ' +
    'subsid stabil revolution victim mobil summar public civil central commercial verbal vocal appet mesmer ' +
    'real personal sympath modern character hospital critic popular fantas general standard symbol marginal ' +
    'priorit global agon author national denational material urban visual monopol legal normal oxid energ ' +
    'crystall hybrid synthes plagiar bapt demagnet tranquil categor legitim synchron desalin tantal acclimat ' +
    'polymer fratern steril international privat terror neutral'
  ).split(' '));

  function normalizeSpelling(value) {
    return String(value || '').normalize('NFKC').toLowerCase()
      .replace(/[’‘]/g, "'").replace(/[‐‑–]/g, '-')
      .replace(/\bsb\b\.?/g, 'somebody').replace(/\bsth\b\.?/g, 'something')
      .replace(/[.,!?;:"]/g, (p, at, text) => /[.,:]/.test(p) &&
        /\d/.test(text[at - 1]) && /\d/.test(text[at + 1]) ? p : ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function variantKey(text) {
    return normalizeSpelling(text).replace(/[a-z]+/g, token => {
      if (SPELLING_PAIRS.has(token)) return SPELLING_PAIRS.get(token);
      if (token.endsWith('s') && SPELLING_PAIRS.has(token.slice(0, -1))) {
        return SPELLING_PAIRS.get(token.slice(0, -1)) + 's';
      }
      const split = token.match(/^([a-z]+)is(e[ds]?|ers?|ing|ations?)$/);
      return split && VARIANT_STEMS.has(split[1]) ? split[1] + 'iz' + split[2] : token;
    });
  }

  // Some wordbooks encode alternatives or grammatical placeholders in a
  // single headword. Never ask learners to type the slash or a literal "...".
  const EXPANDED_FORMS = new Map([
    ['homestay/host family', ['homestay', 'host family']],
    ['campus violence/school bullying', ['campus violence', 'school bullying']],
    ['think of sb./sth. as sth.', ['think of somebody as something', 'think of something as something']],
    ['renew ( al )', ['renew', 'renewal']],
    ['café', ['café', 'cafe']],
    ['café at the basement', ['café at the basement', 'cafe at the basement']],
    ['résumé', ['résumé', 'resume']],
    ['el niño', ['El Niño', 'El Nino']],
    ['ra(research assistant)', ['research assistant', 'RA']]
  ]);
  function answerForms(word) {
    const fixed = EXPANDED_FORMS.get(word.toLowerCase());
    if (fixed) return fixed;
    let forms = [word.replace(/\.{3}|…/g, ' ').replace(/\s+/g, ' ').trim()];
    const alternatives = /([a-z]+)[=/]([a-z]+)/i;
    for (let n = 0; n < 3 && alternatives.test(forms[0]); n++) {
      forms = forms.flatMap(form => [form.replace(alternatives, '$1'), form.replace(alternatives, '$2')]);
    }
    // One-way when the US spelling has a second meaning (tire, check).
    const alternates = forms.map(form => form
      .replace(/\bpractise\b/gi, 'practice').replace(/\bcheque/gi, 'check')
      .replace(/\btyre(s?)\b/gi, 'tire$1').replace(/\blicence(s?)\b/gi, 'license$1'));
    if (/^(driving|driver's|fishing|provisional) licenses?$/i.test(word)) {
      alternates.push(word.replace(/\blicense/i, 'licence'));
    }
    return [...new Set([...forms, ...alternates])];
  }

  function checkSpelling(raw, target, hinted = false) {
    const typed = normalizeSpelling(raw);
    const forms = answerForms(target);
    const variant = forms.find(form => typed && variantKey(form) === variantKey(typed));
    const correct = Boolean(variant);
    return {
      typed,
      answer: variant || forms[0],
      correct,
      independent: correct && !hinted,
      grade: !correct ? 'again' : hinted ? 'hard' : 'good'
    };
  }

  function makeRecallPrompt(card) {
    const primary = answerForms(card.word)[0];
    const trial = Math.max(0, Number(card.fsrs?.reps || 0)) + (card._requeued ? 1 : 0);
    if (card.contexts?.length) {
      return { ...card.contexts[trial % card.contexts.length], target: card.word, tag: '语境填空' };
    }

    // Avoid translations that contain the headword or derived forms, e.g. AWL.
    const cleanZh = value => String(value || '').split(/【学术词族】|同义替换/)[0]
      .replace(/[a-z][a-z'.-]*/gi, '').replace(/\(\s*\)|（\s*）/g, '')
      .replace(/^[,；，。、&=\s]+|[,；，。、&=\s]+$/g, '').trim();
    const punctuate = text => text.replace(/([,;!?])(?=[a-z])/gi, '$1 ').replace(/([a-z]\.)(?=[A-Z][a-z])/, '$1 ');
    const zh = (card.trans || []).map(cleanZh).find(s => /[\u4e00-\u9fff]/.test(s)) || '';
    if (primary.split(/\s+/).length >= 7) {
      // One meaningful gap tests a usable part of a spoken sentence.
      const parts = (primary.match(/[a-z'’-]+/gi) || []).filter(word => /^[a-z]{5,}$/i.test(word));
      const content = parts.filter(token => !/^(which|would|there|could|about|their|having|should|because|people)$/i.test(token));
      for (let i = 0; i < content.length; i++) {
        const target = content[(trial + i) % content.length];
        const en = punctuate(primary.replace(new RegExp(`\\b${target}\\b`, 'gi'), '___'));
        if (en.includes('___') && !en.toLowerCase().includes(target.toLowerCase())) {
          return { en, zh, target, tag: '句中拼写', note: '这里只核对空格里的词。听完整句子后，换成自己的经历再说一遍。' };
        }
      }
    }

    // Exact matches only. An inflected verb or plural may not fit the gap.
    if (/^[a-z]+(?:[ '-][a-z]+)*$/i.test(primary)) {
      const pattern = new RegExp(`\\b${primary}\\b`, 'gi');
      const samples = [...(card.sentences || []), ...(card.phrases || [])]
        .map(s => ({
          en: punctuate(s.en.replace(pattern, '___')),
          zh: s.zh && !s.zh.includes('【') ? cleanZh(s.zh) || zh : zh
        }))
        .filter(s => s.en.includes('___') && /[a-z]/i.test(s.en) &&
          s.en.length < 210 && !s.en.toLowerCase().includes(primary.toLowerCase()));
      if (samples.length) return { ...samples[trial % samples.length], target: card.word, tag: '语境填空' };
    }
    return { en: '', zh, target: card.word, tag: zh ? '释义回忆' : '听音拼写' };
  }

  // Schedule one same-round check, separated from the answer by other cards.
  // Short rounds leave the 15-minute due date intact, with an optional drill.
  function enqueueRetry(deck, index, card) {
    if (card._requeued || deck.length - index < 3) return false;
    deck.splice(Math.min(index + 4, deck.length), 0, { ...card, _requeued: true, practiceOnly: true });
    return true;
  }

  function reportWordRound(unitId, results) {
    if (typeof App.recordPractice !== 'function') return;
    // Separate scheduled answers from drills. Within each set count each
    // prompt only once, even if a word appears in two different chapters.
    for (const retry of [false, true]) {
      const byId = new Map();
      for (const r of results) {
        if (Boolean(r.retry) !== retry) continue;
        const id = String(r.card.id || r.card.word);
        if (!byId.has(id)) byId.set(id, { id, tag: r.tag, correct: r.independent });
      }
      if (byId.size) App.recordPractice({ skill: 'vocab', unitId, items: [...byId.values()], retry });
    }
  }

  function shuffled(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function synonymTopic(category) {
    return String(category || '词义辨析').replace('剑桥阅读', '阅读').replace('升格', '');
  }

  // Mix topics within a set, then draw further examples before repeating any.
  function makeContrastPool(questions) {
    const topics = new Map();
    for (const q of shuffled(questions)) {
      if (!topics.has(q.tag)) topics.set(q.tag, []);
      topics.get(q.tag).push(q);
    }
    const result = [];
    while (result.length < questions.length) {
      for (const items of topics.values()) {
        if (items.length) result.push(items.pop());
      }
    }
    return result;
  }

  function shuffleOptions(question) {
    const order = shuffled(question.options.map((_, i) => i));
    return {
      ...question,
      options: order.map(i => question.options[i]),
      answerIndex: order.indexOf(question.answerIndex)
    };
  }

  function checkSentenceUse(value, target, examples = []) {
    const text = value.trim();
    const observed = variantKey(text);
    const used = ` ${observed} `.includes(` ${variantKey(target)} `);
    const copied = examples.some(example => variantKey(example) === observed);
    const notes = [];
    if (!used) notes.push('没有找到目标原形。如果使用了其他词形，可以再写一句保留原形的句子。');
    if (copied) notes.push('这句话和刚才的例句相同。试试换一个人物、情境或数字。');
    if (/^[a-z]/.test(text)) notes.push('看看句首字母是否需要大写。');
    if (!/[.!?]["’”']?$/.test(text)) notes.push('确认句末标点是否完整。');
    if (/\b(can|could|may|will|should)\s+access\s+to\b/i.test(text)) {
      notes.push('情态动词后用 access 作动词时，可以直接接访问对象。名词结构才是 have access to。');
    }
    if (/\b(?:an|one|two|many|several)\s+advices?\b/i.test(text)) {
      notes.push('advice 通常不可数。可用 a piece of advice 或 two pieces of advice。');
    }
    if (/\b(?:can|could|may|will|should)\s+affect\s+on\b/i.test(text)) {
      notes.push('affect 作动词时直接接受影响的对象。名词结构是 have an effect on。');
    }
    if (/\b(?:go|went|travel|travelled|traveled|move|moved)\s+to\s+abroad\b/i.test(text)) {
      notes.push('abroad 在这里可直接跟在动词后面，试着去掉 to。');
    }
    if (/\b(?:is|are|was|were|be)\s+consisted\s+of\b/i.test(text)) {
      notes.push('描述组成部分时，通常用主动的 consist of，或被动的 be made up of。');
    }
    if (/\baccounts?\s+(?:of|to)\s+\d+(?:\.\d+)?\s*%/i.test(text)) {
      notes.push('如果在说占比，请检查是否用了 account for 加比例。');
    }
    if (/\b(?:is|are|was|were)\s+likely\s+(?:be|have|get|use|take|do|make)\b/i.test(text)) {
      notes.push('be likely 和后面的动词原形之间通常需要 to。');
    }
    return { used, notes };
  }

  function bindSentencePractice(holder, entries) {
    const tasks = entries.filter(r => r.card.contexts[0]?.use);
    if (!tasks.length) return;
    const drafts = new Map();
    holder.innerHTML = `
      <div class="recall-use no-lookup">
        <div class="recall-meta">
          <strong>换个场景，自己造句</strong>
          <select class="select" id="use-word" aria-label="造句目标词">
            ${tasks.map(({card}, i) => `<option value="${i}">${esc(card.word)}</option>`).join('')}
          </select>
        </div>
        <form id="use-form" autocomplete="off">
          <label for="use-sentence" id="use-task"></label>
          <textarea class="textarea" id="use-sentence" lang="en" maxlength="400" rows="2" placeholder="保留上方词形，写一句新句子" autocomplete="off" spellcheck="false"></textarea>
          <div class="recall-actions">
            <button class="btn btn-secondary btn-sm" type="submit">对照自检</button>
            <span class="recall-help">只在本页核对词形、标点和部分搭配，不上传或评分。</span>
          </div>
        </form>
        <div id="use-feedback" role="status"></div>
      </div>`;
    const pick = holder.querySelector('#use-word');
    const input = holder.querySelector('#use-sentence');
    const output = holder.querySelector('#use-feedback');
    const card = () => tasks[Number(pick.value)].card;
    const task = () => card().contexts[0].use;
    pick.onchange = () => {
      holder.querySelector('#use-task').textContent = task().task;
      input.value = drafts.get(pick.value) || '';
      output.textContent = '';
    };
    pick.onchange();
    input.oninput = () => {
      drafts.set(pick.value, input.value);
      output.textContent = '';
    };
    holder.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const word = card().word;
      if ((input.value.match(/[a-z]+/gi) || []).length < 2 || variantKey(input.value) === variantKey(word)) {
        output.textContent = '先试着写一句完整的话，再打开示例。';
        input.focus();
        return;
      }
      const examples = card().contexts.map(row => row.en.replace('___', word));
      const { used, notes } = checkSentenceUse(input.value, word, examples);
      output.innerHTML = `<div class="recall-note">
        ${used ? '<p>找到了目标词形。再检查句意和搭配。</p>' : ''}
        ${notes.map(note => `<p>${esc(note)}</p>`).join('')}
        <p class="contrast-example" lang="en">${esc(task().example)}</p>
        <p>${esc(task().focus)}</p>
      </div>`;
    };
  }

  /**
   * Character-level Levenshtein / LCS alignment diff between user typed spelling and target word.
   * Highlights matching chars (.diff-ok), wrong/extra chars (.diff-err), and missing chars (.diff-miss).
   */
  function buildCharDiffHtml(typedStr, targetStr) {
    const a = Array.from(String(typedStr || '').slice(0, 256));
    const b = Array.from(String(targetStr || '').slice(0, 256));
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
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      normalizeBookStats, makeRecallPrompt, checkSpelling, answerForms,
      enqueueRetry, buildCharDiffHtml, makeContrastPool, shuffleOptions, checkSentenceUse
    };
    return;
  }
  window.Views = window.Views || {};
  window.Views.renderVocab = async function renderVocab(container, params = {}) {
    injectVocabExtraStyles();

    const tabAliasMap = {
      catalog: 'catalog',
      books: 'catalog',
      explorer: 'catalog',
      fsrs: 'fsrs',
      recall: 'fsrs',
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
      fsrsBookId: params.bookId || (App.state?.overview?.stats?.dueReviewsCount ? '_all' : 'stage0_highschool'),
      fsrsLimit: 10,
      fsrsNewLimit: 10,
      fsrsMode: params.mode === 'self' ? 'self' : 'recall',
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
      contrastSets: [],
      wordPairs: [],
      pools: {},
      synLoaded: false,
      synMode: ['quiz', 'pairs', 'atlas'].includes(params.mode) ? params.mode : 'quiz',
      synSearch: '',
      synCategory: 'all',
      synPage: 1,
      // Sub-tab 5: Notebook
      notebookListType: params.tab === 'mistakes' || params.listType === 'mistake' ? 'mistakes' : 'starred',
      notebookSearch: ''
    };

    // Sub-tab level cleanup registry (cleaned on sub-tab switch AND on route navigation)
    let tabVersion = 0;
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
        tabVersion++;
        runSubCleanups();
      });
    }

    container.innerHTML = `
      <div class="vocab-hub-root">
        <div class="page-header flex-between flex-wrap gap-md">
          <div>
            <h1 class="page-title">词汇与运用</h1>
            <p class="page-subtitle">
              先回忆到期词，再学少量新词。试着把今天最难的一个词用在自己的句子里。
            </p>
          </div>
          <div id="vocab-quick-badges" class="flex gap-sm flex-wrap no-lookup"></div>
        </div>

        <div id="vocab-summary-bar"></div>

        <div class="tabs-bar no-lookup mb-md" id="vocab-main-tabs" role="tablist">
          <button type="button" class="tab-btn" data-tab="catalog">分级词书</button>
          <button type="button" class="tab-btn" data-tab="fsrs">间隔复习</button>
          <button type="button" class="tab-btn" data-tab="dictation">变速听写</button>
          <button type="button" class="tab-btn" data-tab="synonyms">同义替换</button>
          <button type="button" class="tab-btn" data-tab="notebook">生词与错词</button>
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
        if (!['_all', '_contexts', '_mistakes', '_notebook'].includes(state.fsrsBookId) && !validIds.has(state.fsrsBookId) && books[0]) {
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
      const totalWords = books.reduce((sum, b) => sum + normalizeBookStats(b).total, 0);
      const progress = Object.values(App.state?.userState?.vocabProgress || {});
      const totalMastered = App.state?.overview?.stats?.masteredWordsCount ?? progress.filter(r => r?.status === 'mastered').length;
      const totalLearning = App.state?.overview?.stats?.learningWordsCount ?? progress.filter(r => ['learning', 'review'].includes(r?.status)).length;
      const totalDue = App.state?.overview?.stats?.dueReviewsCount ?? progress.filter(r => Date.parse(r?.nextReviewAt) <= Date.now()).length;
      const starredCount = getStarredSet().size;
      const mistakeCount = getMistakeSet().size;

      quickBadgesEl.innerHTML = `
        <button type="button" class="btn btn-sm btn-gold" id="vq-go-due">
          ${totalDue ? `到期复习 <strong>${totalDue}</strong> 词` : '开始主动回忆'}
        </button>
        <button type="button" class="btn btn-sm btn-secondary" id="vq-go-contexts">语境迁移精选</button>
        <button type="button" class="btn btn-sm btn-secondary" id="vq-go-mistakes">
          错词攻坚 <strong>${mistakeCount}</strong>
        </button>
      `;
      const goDueBtn = quickBadgesEl.querySelector('#vq-go-due');
      if (goDueBtn) {
        goDueBtn.addEventListener('click', () => {
          state.fsrsMode = 'recall';
          const bookId = state.fsrsBookId === '_all' ? 'stage0_highschool' : state.fsrsBookId;
          switchTab('fsrs', { bookId: totalDue ? '_all' : bookId });
        });
      }
      const goMisBtn = quickBadgesEl.querySelector('#vq-go-mistakes');
      quickBadgesEl.querySelector('#vq-go-contexts').onclick = () => {
        state.fsrsMode = 'recall';
        switchTab('fsrs', { bookId: '_contexts' });
      };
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
            <div class="stat-label">长间隔复习词</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--gold);">${totalLearning.toLocaleString()}</div>
            <div class="stat-label">记忆巩固中</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--rose);">${totalDue.toLocaleString()}</div>
            <div class="stat-label">其中已到期</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${starredCount} / ${mistakeCount}</div>
            <div class="stat-label">收藏生词 / 听写错词</div>
          </div>
        </div>
      `;
    }

    function syncTabButtons() {
      summaryBarEl.hidden = state.activeTab !== 'catalog';
      quickBadgesEl.hidden = state.activeTab === 'fsrs';
      tabsBarEl.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(btn.dataset.tab === state.activeTab));
      });
    }

    async function switchTab(tabId, extra = {}) {
      const version = ++tabVersion;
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
      if (version !== tabVersion) return;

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
                      <span style="font-weight:700;color:var(--text-secondary);">已学词条占比</span>
                      <span style="font-weight:800;color:var(--emerald);">${st.pct}%</span>
                    </div>
                    <div class="mastery-seg-track" title="长间隔 ${st.mastered} / 学习中 ${st.learning} / 新词 ${st.newCount}">
                      <div class="mastery-seg-mastered" style="width:${pMastered}%"></div>
                      <div class="mastery-seg-learning" style="width:${pLearning}%"></div>
                    </div>
                    <div class="flex-between flex-wrap gap-xs mt-sm" style="font-size:12px;color:var(--text-muted);">
                      <span><strong style="color:var(--emerald);">${st.mastered}</strong> 长间隔</span>
                      <span><strong style="color:var(--gold);">${st.learning}</strong> 学习中</span>
                      <span>其中 <strong style="color:var(--rose);">${st.due}</strong> 到期</span>
                      <span><strong>${st.newCount}</strong> 新词</span>
                    </div>
                  </div>
                </div>
                <div class="card-footer flex gap-xs flex-wrap no-lookup">
                  <button type="button" class="btn btn-sm btn-secondary" data-action="explore" data-book="${esc(book.id)}">
                    浏览与检索
                  </button>
                  <button type="button" class="btn btn-sm btn-primary" data-action="fsrs" data-book="${esc(book.id)}">
                    主动回忆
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
          <strong>建议从 10 个新词开始。</strong>
          读句意，先自己写，再核对搭配。明天用新语境测一次。积压时把新词上限设为 0，先复习。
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
            state.fsrsMode = 'recall';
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
        { key: 'mastered', label: '长间隔' },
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
                <button type="button" class="btn btn-sm btn-primary" id="exp-start-fsrs">复习本书</button>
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
      const books = state.catalogBooks;
      const isRecall = state.fsrsMode === 'recall';
      const bookOptions = [
        ['_all', '全词库 · 只练到期词'],
        ['_contexts', '语境迁移精选 · 同一词，两种场景'],
        ['_mistakes', '错词本 · 加练'],
        ['_notebook', '生词本 · 加练'],
        ...books.map(book => [book.id, `Stage ${book.stage} · ${book.title}`])
      ];
      const optionsFor = (pairs, selected) => pairs.map(([value, label]) =>
        `<option value="${esc(value)}" ${selected === value ? 'selected' : ''}>${esc(label)}</option>`
      ).join('');
      subviewEl.innerHTML = `
        <div class="recall-shell">
          <div id="recall-controls" class="recall-controls no-lookup">
            <div class="recall-modes" aria-label="练习方式" role="group">
              <button type="button" data-fsrs-mode="recall" aria-pressed="${isRecall}">主动拼写</button>
              <button type="button" data-fsrs-mode="self" aria-pressed="${!isRecall}">翻卡自评</button>
            </div>
            <select id="fsrs-book-select" class="select" aria-label="选择词库">
              ${optionsFor(bookOptions, state.fsrsBookId)}
            </select>
            <details class="recall-settings">
              <summary>练习设置</summary>
              <div class="recall-settings-body">
                <label>每组词数
                  <select id="fsrs-limit-select" class="select">
                    ${optionsFor([5, 10, 20, 30, 50].map(n => [n, `${n} 词`]), state.fsrsLimit)}
                  </select>
                </label>
                <label>每天新词上限
                  <select id="fsrs-new-limit" class="select" ${state.fsrsBookId === '_all' ? 'disabled' : ''}>
                    ${optionsFor([0, 5, 10, 20, 30, 50].map(n => [n, n ? `${n} 词` : '只复习']), state.fsrsNewLimit)}
                  </select>
                </label>
                ${!isRecall ? `
                  <label><input type="checkbox" id="fsrs-autospeak-chk" ${state.fsrsAutoSpeak ? 'checked' : ''}> 切卡自动发音</label>
                  <label><input type="checkbox" id="fsrs-mask-chk" ${state.fsrsMaskTarget ? 'checked' : ''}> 遮盖例句目标词</label>` : ''}
                <small>到期词优先，新词按所有词书合计。调整词数会重新取题。</small>
                <button type="button" class="btn btn-secondary btn-sm" id="fsrs-reload-btn">重新取题</button>
              </div>
            </details>
          </div>
          <div id="fsrs-stage-area"></div>
        </div>`;

      const stageArea = subviewEl.querySelector('#fsrs-stage-area');
      const controls = subviewEl.querySelector('#recall-controls');
      controls.querySelectorAll('[data-fsrs-mode]').forEach(button => {
        button.addEventListener('click', () => {
          if (state.fsrsMode === button.dataset.fsrsMode) return;
          state.fsrsMode = button.dataset.fsrsMode;
          switchTab('fsrs');
        });
      });
      controls.querySelector('#fsrs-book-select').addEventListener('change', e => {
        state.fsrsBookId = e.target.value;
        controls.querySelector('#fsrs-new-limit').disabled = state.fsrsBookId === '_all';
        loadFsrsQueue();
      });
      controls.querySelector('#fsrs-limit-select').addEventListener('change', e => {
        state.fsrsLimit = Number(e.target.value);
        loadFsrsQueue();
      });
      controls.querySelector('#fsrs-new-limit').addEventListener('change', e => {
        state.fsrsNewLimit = Number(e.target.value);
        loadFsrsQueue();
      });
      controls.querySelector('#fsrs-reload-btn').addEventListener('click', () => loadFsrsQueue());
      controls.querySelector('#fsrs-autospeak-chk')?.addEventListener('change', e => {
        state.fsrsAutoSpeak = e.target.checked;
      });
      controls.querySelector('#fsrs-mask-chk')?.addEventListener('change', e => {
        state.fsrsMaskTarget = e.target.checked;
        if (deck.length) renderCurrentCard();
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
      let stats = {};
      let version = 0;
      const againWordsLog = [];
      addSubCleanup(() => { version++; });

      async function loadFsrsQueue() {
        const request = ++version;
        deck = [];
        App.stopSpeaking?.();
        controls.querySelector('details').open = false;
        stageArea.innerHTML = '<div class="flex-center"><div class="loading-spinner" aria-label="取题中"></div></div>';
        try {
          const query = new URLSearchParams({
            bookId: state.fsrsBookId,
            limit: state.fsrsLimit,
            newLimit: state.fsrsBookId === '_all' ? 0 : state.fsrsNewLimit,
            drill: 1
          });
          const res = await App.apiGet(`/api/vocab/review-queue?${query}`);
          if (request !== version) return;
          stats = res.stats || {};
          deck = res.queue.map(card => normalizeWordEntry(card, state.fsrsBookId)).filter(c => c.word);
          if (!deck.length) {
            renderEmptyQueue();
            return;
          }
          currentIdx = 0;
          isFlipped = false;
          isSubmitting = false;
          initialTotal = deck.length;
          dueInSession = stats.learningIncluded + stats.reviewIncluded;
          newInSession = stats.newIncluded;
          gradedTotal = 0;
          gradedRemembered = 0;
          againWordsLog.length = 0;
          if (isRecall) startRecallRound(deck, request);
          else renderCurrentCard(true);
        } catch (err) {
          if (request !== version) return;
          stageArea.innerHTML = `<div class="callout callout-rose" role="alert">取题失败，${esc(err.message || err)}
            <button class="btn btn-sm btn-secondary" id="recall-retry">重试</button></div>`;
          stageArea.querySelector('#recall-retry').onclick = () => loadFsrsQueue();
        }
      }

      function displayDueTime(iso) {
        return new Date(iso).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      }

      function renderEmptyQueue() {
        const dueOnly = state.fsrsBookId === '_all';
        const capReached = !dueOnly && stats.unseenTotal > 0 && stats.introducedToday >= state.fsrsNewLimit;
        stageArea.innerHTML = `
          <div class="recall-paper empty-state">
            <h2>${capReached && state.fsrsNewLimit ? '今天的新词目标已完成' : '暂无到期词'}</h2>
            <p>${stats.nextReviewAt ? `下次复习在 ${esc(displayDueTime(stats.nextReviewAt))}。` : ''}
              ${capReached ? '可以在练习设置中调整每日新词上限。' :
                dueOnly ? '选择一本分级词书，继续学新词。' : '可以换一本词书，或先收藏想练的词。'}</p>
            <div class="recall-actions">
              <button type="button" class="btn btn-primary" id="fsrs-empty-switch-catalog">选择词书</button>
              <button type="button" class="btn btn-secondary" id="fsrs-empty-go-dict">去听写</button>
            </div>
          </div>`;
        stageArea.querySelector('#fsrs-empty-switch-catalog').onclick = () => switchTab('catalog', { bookId: '' });
        stageArea.querySelector('#fsrs-empty-go-dict').onclick = () => switchTab('dictation');
      }

      async function saveGrade(card, grade) {
        if (card.practiceOnly) return null;
        const result = await App.apiPost('/api/vocab/review', {
          word: card.word,
          bookId: card.bookId || state.fsrsBookId,
          lastReviewedAt: card.fsrs?.lastReviewedAt || null,
          grade
        });
        if (!result?.ok) throw new Error('未收到保存确认');
        state.catalogLoaded = false;
        return result;
      }

      function startRecallRound(round, request, drill = false) {
        const results = [];
        const total = round.length;
        let index = 0;
        let nextDue = Date.parse(stats.nextReviewAt) || Infinity;
        const active = () => version === request;

        function renderQuestion(focus) {
          if (!active()) return;
          if (index === round.length) return renderReport();
          const card = round[index];
          const cue = makeRecallPrompt(card);
          const target = answerForms(cue.target)[0];
          const words = target.split(/\s+/);
          const length = words.length === 1 ? `${target.length} 个字符` : `${words.length} 个词`;
          const audioOnly = !cue.en && !cue.zh;
          const count = results.filter(r => !r.repeat && r.independent).length;
          const answered = results.filter(r => !r.repeat).length;
          const kind = drill || card._requeued ? '重练' : card.practiceOnly ? '加练' : card.status === 'new' ? '新词' : '到期';
          let hinted = false;
          let busy = false;
          let waiting = null;
          stageArea.innerHTML = `
            <section class="recall-paper">
              <div class="recall-meta">
                <span>${kind} · ${cue.tag} <strong>${index + 1} / ${round.length}</strong></span>
                <span>${answered ? `首答独立写对 ${count} / ${answered}` : drill ? '加练不改复习时间' :
                  `到期 ${dueInSession} · 新学 ${newInSession}${stats.practiceIncluded ? ` · 加练 ${stats.practiceIncluded}` : ''}`}</span>
              </div>
              <progress class="recall-progress" value="${answered}" max="${total}" aria-label="本组词条进度"></progress>
              <div id="recall-question" class="recall-question no-lookup">
                ${cue.en ? `<p class="recall-sentence" lang="en">${esc(cue.en).replace(/___/g, '<span class="recall-gap">___</span>')}</p>` : ''}
                ${cue.zh ? `<p class="recall-meaning">${esc(cue.zh)}</p>` : ''}
                ${audioOnly ? '<p>这个词还没有释义，请听发音后再拼写。没有声音时可切换至翻卡自评。</p>' : ''}
              </div>
              <form class="recall-form no-lookup" autocomplete="off">
                <label for="recall-answer">${cue.en ? '补全空格' : '写出词书原词'} · ${length}${card.word.includes('...') ? '，省略号留空' : ''}</label>
                <div class="recall-answer-row">
                  <input class="input" type="text" id="recall-answer" lang="en" maxlength="256"
                    placeholder="输入英文" autocomplete="off" autocapitalize="off"
                    autocorrect="off" spellcheck="false" enterkeyhint="done" aria-describedby="recall-question">
                  <button type="submit" class="btn btn-primary" id="recall-submit">核对答案</button>
                </div>
                <div class="recall-actions">
                  ${!audioOnly && target.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" id="recall-initial">首字母提示</button>' : ''}
                  <button type="button" class="btn btn-ghost btn-sm" id="recall-listen">
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>
                    </svg>${audioOnly ? '播放读音' : '读音提示'}
                  </button>
                  <button type="button" class="btn btn-ghost btn-sm" id="recall-skip">还不会，学一下</button>
                </div>
                <div class="recall-help" role="status" id="recall-hint">${audioOnly ? '可以重复播放。' : '使用提示后，本题单独记为辅助练习。'}</div>
                <p id="recall-error" class="recall-error" role="alert"></p>
              </form>
            </section>`;
          const field = stageArea.querySelector('#recall-answer');
          const hint = stageArea.querySelector('#recall-hint');
          const form = stageArea.querySelector('form');
          const error = stageArea.querySelector('#recall-error');
          const submit = stageArea.querySelector('#recall-submit');
          if (focus) field.focus();
          if (audioOnly) speakText(target);
          stageArea.querySelector('#recall-initial')?.addEventListener('click', () => {
            hinted = true;
            hint.textContent = `首字母 ${words.map(w => w.slice(0, 1)).join(' · ')}。答对后会安排较早复习。`;
            field.focus();
          });
          stageArea.querySelector('#recall-listen').onclick = () => {
            if (!audioOnly) {
              if (!hinted) hint.textContent = '已用读音提示。答对后会安排较早复习。';
              hinted = true;
            }
            speakText(target);
            field.focus();
          };
          stageArea.querySelector('#recall-skip').onclick = () => evaluate('');
          form.onsubmit = e => {
            e.preventDefault();
            if (!waiting && !field.value.trim()) {
              error.textContent = '写下你的答案，或选择「还不会，学一下」。';
              field.focus();
              return;
            }
            evaluate(field.value);
          };

          async function evaluate(raw) {
            if (busy || !active()) return;
            busy = true;
            waiting ||= checkSpelling(raw, cue.target, hinted);
            const check = waiting;
            field.readOnly = true;
            form.querySelectorAll('button').forEach(b => { b.disabled = true; });
            controls.inert = true;
            submit.textContent = '核对中…';
            try {
              const saved = await saveGrade(card, check.grade);
              if (!active()) return;
              const retry = Boolean(card.practiceOnly || saved?.applied === false);
              const repeat = !drill && Boolean(card._requeued);
              results.push({ ...check, card, tag: cue.tag, retry, repeat, hinted });
              if (saved?.record?.nextReviewAt) nextDue = Math.min(nextDue, Date.parse(saved.record.nextReviewAt));
              const later = !drill && !check.independent && enqueueRetry(round, index, card);
              if (index === round.length - 1) {
                reportWordRound(state.fsrsBookId, results);
                App.refreshOverview?.();
              }
              renderFeedback(card, cue, check, saved, later);
            } catch (err) {
              if (!active()) return;
              error.textContent = `进度未确认。${err.message || '请稍后再试'}`;
              submit.disabled = false;
              submit.textContent = '重新保存';
              busy = false;
            } finally {
              controls.inert = false;
            }
          }
        }

        function renderFeedback(card, cue, check, saved, later) {
          const nextReviewAt = saved?.record?.nextReviewAt;
          const applied = Boolean(saved && saved.applied !== false);
          const example = cue.en ? cue.en.replace(/___/g, (_, offset) => offset === 0
            ? check.answer[0].toUpperCase() + check.answer.slice(1) : check.answer) : card.phrases[0]?.en;
          const status = check.independent ? '独立拼对' : check.correct ? '提示后拼对' :
            check.typed ? '和原词不同' : '先学一遍';
          const note = cue.note || (cue.en ? '读一遍完整句子，再把主语或场景换成自己的经历。' : '把它和一个常用搭配一起读，再用这个搭配造句。');
          stageArea.innerHTML = `
            <section class="recall-paper">
              <div class="recall-meta" role="status">
                <strong class="${check.independent ? 'recall-good' : 'recall-work'}">${status}</strong>
                <span>${applied ? `下次复习 · ${esc(displayDueTime(nextReviewAt))}` : '本次不改变复习时间'}</span>
              </div>
              <div class="recall-word">
                <h2 lang="en">${esc(check.answer)}</h2>
                <button type="button" class="btn btn-sm btn-secondary" id="recall-voice-uk">英音</button>
                <button type="button" class="btn btn-sm btn-secondary" id="recall-voice-us">美音</button>
                <button type="button" class="btn btn-sm btn-ghost" id="recall-star">${card.isStarred ? '取消收藏' : '收藏'}</button>
              </div>
              ${check.correct && check.typed !== normalizeSpelling(check.answer) ?
                `<p>你写的 <strong>${esc(check.typed)}</strong> 也是可接受的拼法。</p>` : ''}
              ${check.typed && !check.correct ? `
                <p class="recall-help">你写的是 <strong lang="en">${esc(check.typed)}</strong>。按本卡目标词核对，其他表达可能也通顺。</p>
                <div class="dictation-diff-box" aria-label="核对字母">
                  ${buildCharDiffHtml(check.typed, normalizeSpelling(check.answer))}
                </div>` : ''}
              ${example ? `
                <p class="recall-sentence" lang="en">${esc(example)}</p>
                <button type="button" class="btn btn-sm btn-secondary" id="recall-example-audio">听完整表达</button>` : ''}
              <p class="recall-meaning">${esc(cue.zh || card.trans[0])}</p>
              <p class="recall-note">${esc(note)}</p>
              <div class="recall-actions">
                <button type="button" class="btn btn-primary" id="recall-next">${index + 1 === round.length ? '查看本组回顾' : '下一题'}</button>
                <span class="recall-help">${later ? '稍后会遮住答案再练一次。' :
                  applied && saved.isMistake && !check.independent ? '已加入错词本。' : ''}</span>
              </div>
            </section>`;
          stageArea.querySelector('#recall-voice-uk').onclick = () => speakText(check.answer, { accent: 'en-GB' });
          stageArea.querySelector('#recall-voice-us').onclick = () => speakText(check.answer, { accent: 'en-US' });
          if (example) stageArea.querySelector('#recall-example-audio').onclick = () => speakText(example);
          const star = stageArea.querySelector('#recall-star');
          star.onclick = async () => {
            star.disabled = true;
            try {
              const result = await App.toggleNotebookWord(card.word, 'starred', card.isStarred ? 'remove' : 'add', card.bookId);
              card.isStarred = result.isStarred;
              star.textContent = card.isStarred ? '取消收藏' : '收藏';
            } catch (err) {
              App.toast(err.message, 'warning');
            } finally {
              star.disabled = false;
            }
          };
          const next = stageArea.querySelector('#recall-next');
          next.onclick = () => {
            App.stopSpeaking?.();
            index++;
            renderQuestion(true);
          };
          next.focus({ preventScroll: true });
        }

        function renderReport() {
          const first = results.filter(r => !r.repeat);
          const correct = first.filter(r => r.independent).length;
          const helped = first.filter(r => r.correct && r.hinted).length;
          const retries = results.filter(r => r.repeat);
          const misses = first.filter(r => !r.independent);
          const onward = misses.length ? misses : first.filter(r => r.card.contexts.length > 1);
          const allDue = state.fsrsBookId === '_all';
          const more = stats.dueTotal > dueInSession ||
            (!allDue && stats.unseenTotal > newInSession && stats.newLimit > stats.introducedToday + newInSession);
          stageArea.innerHTML = `
            <section class="recall-paper">
              <div class="recall-meta">
                <span>${drill ? '加练回顾' : '本组回顾'}</span>
                <span>${drill ? '复习计划保持不变' : '重练单独统计'}</span>
              </div>
              <h2>${drill ? '本次' : '首答'}独立写对 ${correct} / ${first.length}</h2>
              <p>提示后写对 ${helped} 个，还有 ${first.length - correct - helped} 个没写出目标词。${retries.length ?
                `间隔几题后，独立写对 ${retries.filter(r => r.independent).length} / ${retries.length} 个。` : ''}</p>
              ${misses.length ? `<div class="recall-actions">${misses.map(r => `
                <button class="phonetic-chip" data-recall-word="${esc(r.answer)}" title="听发音">${esc(r.answer)}</button>`).join('')}</div>` : ''}
              <p class="recall-note">${!drill && nextDue < Infinity && !more ?
                `下次复习在 ${esc(displayDueTime(nextDue))}。` : ''}选一个搭配说两句话，分别讲自己的经历和一个社会现象。</p>
              <div class="recall-actions">
                ${onward.length && !drill ? `<button type="button" class="btn btn-primary" id="recall-transfer">${misses.length ? '重练难点' : '换语境再练'} · ${onward.length} 题</button>` : ''}
                <button type="button" class="btn btn-secondary" id="recall-more">${more ? '继续下一组' : '返回词书'}</button>
              </div>
              <div id="recall-production"></div>
            </section>`;
          bindSentencePractice(stageArea.querySelector('#recall-production'), [...misses, ...first.filter(r => r.independent)]);
          stageArea.querySelectorAll('[data-recall-word]').forEach(b => {
            b.onclick = () => speakText(b.dataset.recallWord);
          });
          stageArea.querySelector('#recall-transfer')?.addEventListener('click', () => {
            App.stopSpeaking?.();
            startRecallRound(onward.map(r => ({ ...r.card, _requeued: true, practiceOnly: true })), request, true);
          });
          stageArea.querySelector('#recall-more').onclick = () => more ? loadFsrsQueue() : switchTab('catalog', { bookId: '' });
          stageArea.querySelector('h2').setAttribute('tabindex', '-1');
          stageArea.querySelector('h2').focus();
        }

        renderQuestion(drill);
      }

      function renderCurrentCard(triggerSpeak = false) {
        if (!deck.length || isRecall) return;

        if (currentIdx >= deck.length) {
          const uniqueAgain = Array.from(new Set(againWordsLog));
          stageArea.innerHTML = `
            <div class="card">
              <div class="card-body" style="max-width:680px;margin:0 auto;padding:34px 24px;text-align:center;">
                <h2 style="font-size:22px;margin-bottom:6px;">翻卡自评完成</h2>
                <p style="color:var(--text-secondary);margin-bottom:20px;">
                  ${initialTotal} 个词中，首次自评「记得」或「秒懂」的有 ${gradedRemembered} 个。自评只安排复习，不计入独立答题成绩。
                </p>

                ${
                  uniqueAgain.length
                    ? `
                      <div class="callout callout-rose mb-md" style="text-align:left;">
                        <strong>本轮曾选「忘记」的难点词（共 ${uniqueAgain.length} 词）</strong>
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
                    : `<div class="callout callout-info mb-md">合上释义，试着用今天的词说一句话。</div>`
                }

                <div class="flex-center gap-sm flex-wrap no-lookup mt-md">
                  <button type="button" class="btn btn-primary" id="fsrs-next-batch-btn">查看下一组</button>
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
            switchTab('dictation', { bookId: ['_all', '_contexts'].includes(state.fsrsBookId) ? '_mistakes' : state.fsrsBookId });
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
                <span class="badge badge-outline">自评记得 ${gradedRemembered} / ${gradedTotal}</span>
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
                    <div style="font-size:12px;font-weight:700;color:var(--text-muted);">词书例句</div>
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
                      <small style="font-weight:500;opacity:0.9;">${card.practiceOnly ? '仅加练' : esc(pv.again) + '后复习'}</small>
                    </button>
                    <button type="button" class="fsrs-btn hard" data-grade="hard">
                      <span>[2] 模糊 Hard</span>
                      <small style="font-weight:500;opacity:0.9;">${card.practiceOnly ? '仅加练' : esc(pv.hard) + '后复习'}</small>
                    </button>
                    <button type="button" class="fsrs-btn good-emerald" data-grade="good">
                      <span>[3] 记得 Good</span>
                      <small style="font-weight:500;opacity:0.9;">${card.practiceOnly ? '仅加练' : esc(pv.good) + '后复习'}</small>
                    </button>
                    <button type="button" class="fsrs-btn easy-indigo" data-grade="easy">
                      <span>[4] 秒懂 Easy</span>
                      <small style="font-weight:500;opacity:0.9;">${card.practiceOnly ? '仅加练' : esc(pv.easy) + '后复习'}</small>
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
        if (isSubmitting || !isFlipped || !deck.length || currentIdx >= deck.length) return;
        const request = version;
        const card = deck[currentIdx];
        isSubmitting = true;
        controls.inert = true;
        try {
          await saveGrade(card, grade);
          if (request !== version) return;
          if (!card._requeued) {
            gradedTotal++;
            if (grade === 'good' || grade === 'easy') gradedRemembered++;
            if (grade === 'again') {
              againWordsLog.push(card.word);
              enqueueRetry(deck, currentIdx, card);
            }
          }
          currentIdx++;
          isFlipped = false;
          renderCurrentCard(true);
        } catch (err) {
          if (request === version) App.toast(`进度未确认，请重试。${err.message || err}`, 'warning');
        } finally {
          isSubmitting = false;
          controls.inert = false;
        }
      }

      // Clean keyboard shortcut handler
      function handleFsrsKeydown(e) {
        if (isRecall || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || isSubmitting) return;
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (['input', 'textarea', 'select', 'button', 'summary'].includes(tag)) return;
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
      const books = state.catalogBooks;
      const currentTab = tabVersion;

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
        <div class="callout callout-info mb-md">
          <strong>先听常速，再核对词尾和拼写。</strong>
          看过首字母或听过慢速后拼对的词，记作辅助练习。整句听写忽略常见标点，保留缩写中的撇号。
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
                <select id="dict-book-select" class="select" aria-label="听写词书" style="max-width:290px;">
                  ${bookOptionsHtml}
                </select>
                <select id="dict-size-select" class="select" aria-label="听写词数" style="width:115px;">
                  <option value="5" ${state.dictBatchSize === 5 ? 'selected' : ''}>5 词/轮</option>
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
                  <button type="button" class="pill-btn ${state.dictSpeed === 1.5 ? 'active' : ''}" data-speed="1.5">1.5x 加速</button>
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
        switchTab('dictation', { bookId: btn.dataset.presetBook });
      });

      subviewEl.querySelector('#dict-book-select')?.addEventListener('change', (e) => {
        switchTab('dictation', { bookId: e.target.value });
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
        if (dictPhase !== 'typing' || !dictDeck[dictIdx]) return;
        hintUsed ||= state.dictShowHint;
        const draft = workspaceEl.querySelector('#dictation-input')?.value || '';
        renderDictationStage(false);
        workspaceEl.querySelector('#dictation-input').value = draft;
      });

      let dictDeck = [];
      let dictIdx = 0;
      let dictPhase = 'typing'; // 'typing' | 'checked'
      let lastTyped = '';
      let lastCorrect = false;
      let correctCount = 0;
      let assistedCount = 0;
      let hintUsed = false;
      let drill = false;
      let roundId = 0;
      const dictResults = [];
      let streak = 0;
      let maxStreak = 0;
      const sessionMistakes = [];

      function playCurrentDictWord(overrideRate) {
        const item = dictDeck[dictIdx];
        if (!item) return;
        speakText(answerForms(item.word)[0], {
          accent: state.dictAccent,
          rate: overrideRate || state.dictSpeed
        });
      }

      async function startDictationRound(customDeck = null) {
        const request = ++roundId;
        const current = () => request === roundId && currentTab === tabVersion;
        App.stopSpeaking?.();
        dictDeck = [];
        drill = Boolean(customDeck?.length) || state.dictBookId === '_mistakes';
        workspaceEl.innerHTML = `<div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>`;
        try {
          if (Array.isArray(customDeck) && customDeck.length) {
            dictDeck = customDeck.slice();
          } else {
            // Fetch a wide pool and sample randomly so repeated rounds don't always repeat the exact same first 15 words
            const bookMeta = books.find((b) => b.id === state.dictBookId);
            const total = bookMeta?.wordCount || (state.dictBookId === '_mistakes' ? getMistakeSet().size : getStarredSet().size);
            const poolPageSize = Math.max(state.dictBatchSize * 3, 90);
            const maxPage = Math.max(1, Math.ceil(total / poolPageSize));
            const randomPage = Math.floor(Math.random() * maxPage) + 1;
            const loadPool = async page => {
              const res = await App.apiGet(
                `/api/vocab/book/${encodeURIComponent(state.dictBookId)}?page=${page}&pageSize=${poolPageSize}`
              );
              return res.items || [];
            };
            const unique = new Map();
            const addEntries = items => items.forEach(entry => {
              if (entry.word) unique.set(variantKey(answerForms(entry.word)[0]), entry);
            });
            addEntries(await loadPool(randomPage));
            if (!current()) return;
            if (maxPage > 1 && unique.size < state.dictBatchSize) {
              addEntries(await loadPool(randomPage % maxPage + 1));
              if (!current()) return;
            }
            const pool = [...unique.values()].map(r => normalizeWordEntry(r, state.dictBookId));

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
          assistedCount = 0;
          hintUsed = state.dictShowHint;
          dictResults.length = 0;
          streak = 0;
          maxStreak = 0;
          sessionMistakes.length = 0;

          renderDictationStage(true);
        } catch (err) {
          if (!current()) return;
          workspaceEl.innerHTML = `<div class="callout callout-rose">加载听写语料失败：${esc(err.message || err)}</div>`;
        }
      }

      function renderDictationStage(autoPlay = false) {
        if (currentTab !== tabVersion) return;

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
        const liveAcc = answeredSoFar > 0 ? Math.round((correctCount / answeredSoFar) * 100) : null;

        // Round Finished View
        if (dictIdx >= dictDeck.length) {
          const finalAcc = Math.round((correctCount / dictDeck.length) * 100);
          dictPhase = 'report';

          workspaceEl.innerHTML = `
            <div class="dictation-panel" style="text-align:center;">
              <h2 style="font-size:22px;margin-bottom:6px;">
                ${drill ? '错词重听' : '本组听写'} · 独立写对 <span style="color:var(--navy);">${correctCount} / ${dictDeck.length}</span>（${finalAcc}%）
              </h2>
              <p style="color:var(--text-secondary);margin-bottom:18px;">
                辅助写对 ${assistedCount} 个，未写对 ${sessionMistakes.length} 个。
                ${assistedCount || sessionMistakes.length ? '先用慢速分辨词尾，再用常速关掉提示重听。' : '换个口音再听一组，留意同一个音在不同口音中的变化。'}
              </p>

              ${renderMistakesBoardHtml(true)}

              <div class="flex-center gap-sm flex-wrap mt-lg no-lookup">
                ${
                  sessionMistakes.length || assistedCount
                    ? `<button type="button" class="btn btn-secondary" id="dict-retry-mistakes-btn">重听难点 ${sessionMistakes.length + assistedCount} 词</button>`
                    : ''
                }
                <button type="button" class="btn btn-primary" id="dict-next-round-btn">抽取下一组新词</button>
              </div>
            </div>
          `;

          bindMistakeReplayButtons(workspaceEl);
          workspaceEl.querySelector('#dict-retry-mistakes-btn')?.addEventListener('click', () => {
            state.dictShowHint = false;
            subviewEl.querySelector('#dict-hint-chk').checked = false;
            startDictationRound(dictResults.filter(r => !r.independent).map(r => r.card).reverse());
          });
          workspaceEl.querySelector('#dict-next-round-btn')?.addEventListener('click', () => startDictationRound());
          renderTopSummary();
          return;
        }

        const item = dictDeck[dictIdx];
        const spokenForm = answerForms(item.word)[0];
        const hintHtml = state.dictShowHint
          ? `<div class="badge badge-gold mt-sm">提示：${item.pos ? `${esc(item.pos)} · ` : ''}首字母 "${esc(spokenForm.slice(0, 1))}" · 共 ${spokenForm.length} 个字符</div>`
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
                  placeholder="${dictPhase === 'typing' ? '听音输入英文拼写' : ''}"
                  aria-label="听写答案"
                  maxlength="256" autocorrect="off" enterkeyhint="done"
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
                          ${lastCorrect ? (hintUsed ? '辅助写对' : '独立写对') : '和目标词形不同'}
                        </span>
                        <span>词书写法 <strong>${esc(item.word)}</strong></span>
                      </div>

                      <div class="mb-sm" style="font-size:12.5px;color:var(--text-muted);text-align:center;">
                        逐字母可视化比对（<span class="diff-ok">绿色=正确</span> · <span class="diff-err">红划线=误拼</span> · <span class="diff-miss">黄虚线=漏字母</span>）：
                      </div>
                      <div class="dictation-diff-box mb-md">
                        ${buildCharDiffHtml(normalizeSpelling(lastTyped), normalizeSpelling(lastCorrect ? lastTyped : spokenForm))}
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
                    <div class="stat-value" style="font-size:22px;color:var(--navy);">${liveAcc === null ? '—' : liveAcc + '%'}</div>
                    <div class="stat-label">独立写对占比</div>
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
          if (dictPhase === 'typing') hintUsed = true;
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
            if (inputEl?.value.trim()) evaluateDictationInput(inputEl.value);
            else inputEl?.focus();
          } else {
            nextDictationWord();
          }
        });

        bindMistakeReplayButtons(workspaceEl);

        if (autoPlay && dictPhase === 'typing') {
          playCurrentDictWord();
        }
      }

      function nextDictationWord() {
        if (dictPhase !== 'checked') return;
        dictIdx++;
        dictPhase = 'typing';
        hintUsed = state.dictShowHint;
        lastTyped = '';
        renderDictationStage(true);
      }

      function evaluateDictationInput(rawVal) {
        const item = dictDeck[dictIdx];
        if (!item || dictPhase !== 'typing' || currentTab !== tabVersion) return;
        lastTyped = String(rawVal || '').trim();
        const check = checkSpelling(lastTyped, item.word, hintUsed);
        lastCorrect = check.correct;
        dictPhase = 'checked';
        dictResults.push({ card: item, tag: '听音拼写', independent: check.independent, retry: drill });

        if (check.independent) {
          correctCount++;
          streak++;
          if (streak > maxStreak) maxStreak = streak;
        } else {
          streak = 0;
          if (check.correct) {
            assistedCount++;
          } else {
            sessionMistakes.push({ item, typed: lastTyped || '(未拼出)' });
            App.toggleNotebookWord(item.word, 'mistake', 'add', item.bookId || state.dictBookId)
              .then(() => { if (currentTab === tabVersion) renderTopSummary(); })
              .catch(() => App.toast('本次错词没有保存到错词本，可以在本轮结束时重听。', 'warning'));
          }
        }
        if (dictIdx === dictDeck.length - 1) {
          if (App.recordPractice) reportWordRound(state.dictBookId, dictResults);
          else App.saveProgress?.('savePracticeResult', {
            module: 'vocab-dictation', itemId: state.dictBookId,
            score: correctCount, total: dictDeck.length,
            accuracy: Math.round((correctCount / dictDeck.length) * 100), speed: state.dictSpeed
          }).catch(() => App.toast('本组听写成绩未保存', 'warning'));
        }

        renderDictationStage(false);
        playCurrentDictWord(1.0);
      }

      function renderMistakesBoardHtml(isFinal) {
        if (!sessionMistakes.length) {
          return `<div style="font-size:13px;color:var(--text-muted);text-align:center;padding:14px 0;">${dictResults.length ? `已独立写对 ${correctCount} 个，辅助写对 ${assistedCount} 个。` : '提交第一题后，这里会显示写错的词。'}</div>`;
        }
        return `
          <div style="text-align:left;">
            <div style="font-size:13px;font-weight:700;color:var(--rose);margin-bottom:8px;">
              本轮错词记录 (${sessionMistakes.length} 词)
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
        if (e.repeat || e.isComposing || e.defaultPrevented || currentTab !== tabVersion || !dictDeck[dictIdx]) return;
        if (e.key === 'F2') {
          e.preventDefault();
          playCurrentDictWord();
        } else if (e.key === 'Enter' && dictPhase === 'checked' && e.target.id === 'dictation-input') {
          e.preventDefault();
          nextDictationWord();
        }
      }

      window.addEventListener('keydown', handleDictKeydown);
      addSubCleanup(() => window.removeEventListener('keydown', handleDictKeydown));

      await startDictationRound();
    }

    /* ======================================================================
       SUB-TAB 4: Sentence paraphrases, lexical substitutions and the reference atlas
       ====================================================================== */
    async function renderSynonymsSubTab() {
      const currentTab = tabVersion;
      if (!state.synLoaded) {
        subviewEl.innerHTML = `<div class="card"><div class="card-body flex-center" style="padding:48px;"><div class="loading-spinner"></div></div></div>`;
        try {
          const res = await App.apiGet('/api/synonyms');
          if (currentTab !== tabVersion) return;
          state.synGroups = Array.isArray(res) ? res : (res && Array.isArray(res.groups) ? res.groups : []);
          state.contrastSets = res.contrastSets || [];
          const topics = new Map(state.synGroups.map(g => [g.id, synonymTopic(g.category)]));
          state.wordPairs = (res.wordPairs || []).map(q => ({ ...q, tag: topics.get(q.id) || '词义辨析' }));
          state.synLoaded = true;
        } catch (err) {
          if (currentTab !== tabVersion) return;
          subviewEl.innerHTML = `<div class="callout callout-rose">加载同义替换库失败：${esc(err.message || err)}</div>`;
          return;
        }
      }

      const groups = state.synGroups;
      const categories = ['all', ...Array.from(new Set(groups.map((g) => g.category).filter(Boolean)))];
      const modes = [
        ['quiz', '句意辨析', state.contrastSets.length],
        ['pairs', '词语替换', state.wordPairs.length],
        ['atlas', '表达库', groups.length]
      ].filter(([, , count]) => count);
      if (!modes.some(([mode]) => mode === state.synMode)) state.synMode = 'atlas';

      subviewEl.innerHTML = `
        <div class="flex-center no-lookup mb-md">
          <div class="pill-group" id="syn-mode-switcher" role="group" aria-label="同义替换练习类型">
            ${modes.map(([mode, label, count]) => `<button type="button" class="pill-btn ${state.synMode === mode ? 'active' : ''}"
              aria-pressed="${state.synMode === mode}" data-syn-mode="${mode}">${label} · ${count}</button>`).join('')}
          </div>
        </div>

        <div id="syn-body-area"></div>
      `;

      const bodyArea = subviewEl.querySelector('#syn-body-area');

      subviewEl.querySelector('#syn-mode-switcher')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-syn-mode]');
        if (!btn || btn.dataset.synMode === state.synMode) return;
        App.stopSpeaking?.();
        state.synMode = btn.dataset.synMode;
        renderSynonymsSubTab();
      });

      if (state.synMode === 'atlas') {
        renderSynonymAtlas(bodyArea, groups, categories);
      } else {
        renderContrastQuiz(bodyArea, state.synMode);
      }
    }

    function renderSynonymAtlas(bodyArea, groups, categories) {
      const pairsById = new Map(state.wordPairs.map(pair => [pair.id, pair]));
      const ql = state.synSearch.trim().toLowerCase();
      const filtered = groups.filter((g) => {
        if (state.synCategory !== 'all' && g.category !== state.synCategory) return false;
        if (!ql) return true;
        const b6 = (g.band6 || []).join(' ');
        const b75 = (g.band75 || g.band7_5 || []).join(' ');
        const b85 = (g.band85 || g.band8_5 || []).join(' ');
        const cp = g.cambridgeParaphrase || {};
        const pair = pairsById.get(g.id);
        const hay = `${g.basicWord || ''} ${g.meaning || ''} ${b6} ${b75} ${b85} ${cp.questionText || ''} ${cp.passageText || ''}
          ${pair?.frame || ''} ${pair?.options[pair.answerIndex] || ''} ${pair?.note || ''}`.toLowerCase();
        return hay.includes(ql);
      });

      const pageSize = 24;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      state.synPage = Math.min(state.synPage, totalPages);
      const slice = filtered.slice((state.synPage - 1) * pageSize, state.synPage * pageSize);

      const cardsHtml = slice
        .map((g) => {
          const pair = pairsById.get(g.id);
          const replacement = pair && pair.frame.replace('___', pair.options[pair.answerIndex]);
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
                  ${g.category ? `<span class="badge badge-outline">${esc(synonymTopic(g.category))}</span>` : ''}
                </div>

                ${pair ? `<p class="contrast-example" lang="en">${esc(replacement)}</p>
                  <button type="button" class="tts-btn no-lookup" data-syn-speak="${esc(replacement)}">听例句</button>
                  <p class="recall-note">${esc(pair.note)}</p>` : ''}
                <details class="contrast-more">
                <summary>相关表达与例句</summary>
                <div class="mb-sm no-lookup">
                  <div class="syn-ladder-row">
                    <span class="syn-band-tag" style="background:var(--navy-soft);color:var(--navy);">表达 A</span>
                    <div class="flex gap-xs flex-wrap">
                      ${b6.map((w) => `<button type="button" class="syn-chip" data-syn-speak="${esc(w)}">${esc(w)}</button>`).join('')}
                    </div>
                  </div>
                  <div class="syn-ladder-row">
                    <span class="syn-band-tag" style="background:var(--emerald-soft);color:var(--emerald);">表达 B</span>
                    <div class="flex gap-xs flex-wrap">
                      ${b75.map((w) => `<button type="button" class="syn-chip" data-syn-speak="${esc(w)}">${esc(w)}</button>`).join('')}
                    </div>
                  </div>
                  <div class="syn-ladder-row">
                    <span class="syn-band-tag" style="background:var(--gold-soft);color:var(--gold);">表达 C</span>
                    <div class="flex gap-xs flex-wrap">
                      ${b85.map((w) => `<button type="button" class="syn-chip band85" data-syn-speak="${esc(w)}">${esc(w)}</button>`).join('')}
                    </div>
                  </div>
                </div>

                ${
                  qText || pText
                    ? `
                      <div class="cambridge-pair-box mb-sm">
                        <div style="font-size:12px;font-weight:800;color:var(--indigo);margin-bottom:4px;">对比例句 · 留意语气和范围是否变化</div>
                        <div class="flex-between gap-xs">
                          <span><span class="badge badge-navy">例句 A</span> <strong>${esc(qText)}</strong></span>
                          <button type="button" class="tts-btn no-lookup" data-syn-speak="${esc(qText)}">朗读</button>
                        </div>
                        <div class="flex-between gap-xs mt-xs">
                          <span><span class="badge badge-emerald">例句 B</span> <strong>${esc(pText)}</strong></span>
                          <button type="button" class="tts-btn no-lookup" data-syn-speak="${esc(pText)}">朗读</button>
                        </div>
                      </div>
                    `
                    : ''
                }

                </details>
              </div>
            </div>
          `;
        })
        .join('');

      bodyArea.innerHTML = `
        <div class="card mb-md no-lookup">
          <div class="card-body flex-between flex-wrap gap-sm">
            <form id="syn-search-form" class="flex gap-xs" style="flex:1 1 230px;min-width:0;max-width:440px;">
              <input type="text" id="syn-search-inp" class="input" value="${esc(state.synSearch)}" placeholder="搜索英语表达、中文或例句" aria-label="搜索表达库" />
              <button type="submit" class="btn btn-primary">检索</button>
              ${state.synSearch ? '<button type="button" class="btn btn-ghost" id="syn-clear-btn">清除</button>' : ''}
            </form>
            <div class="pill-group flex-wrap" id="syn-cat-pills">
              ${categories
                .map(
                  (c) =>
                    `<button type="button" class="pill-btn ${state.synCategory === c ? 'active' : ''}" data-cat="${esc(c)}">${c === 'all' ? '全部类别' : esc(synonymTopic(c))}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="flex-between flex-wrap gap-sm mb-sm" style="font-size:13px;color:var(--text-secondary);">
          <span>匹配 <strong>${filtered.length}</strong> 组。词义相近时，也要检查语法搭配、语气和适用场景。</span>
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

    function renderContrastQuiz(bodyArea, mode) {
      const pairs = mode === 'pairs';
      const source = pairs ? state.wordPairs : state.contrastSets;
      const unitId = pairs ? 'word-pairs' : 'paraphrases';
      const letters = ['A', 'B', 'C'];

      function startSet(set, retry = false) {
        const questions = set.map(shuffleOptions);
        const answers = [];
        let cursor = 0;

        function renderQuestion(hideChoices = false) {
          const q = questions[cursor];
          const [before, after] = pairs ? q.frame.split('___') : [];
          const stem = pairs ? q.frame.replace('___', q.word) : q.stem;
          const prompt = pairs ? '哪个选项最接近标出词语在本句中的意思？' : '哪一句保留了原意？';
          const options = pairs ? q.options : q.options.map(option => option.text);
          const right = options[q.answerIndex];
          const replacement = pairs ? q.frame.replace('___', right) : right;
          const feedback = pairs ? q.note : q.options[q.answerIndex].why;
          const points = answers.filter(a => a.independent).length;

          bodyArea.innerHTML = `
            <section class="recall-shell recall-paper no-lookup contrast-quiz">
              <div class="recall-meta">
                <span>${retry ? '错题重练' : '原创练习'} · 第 ${cursor + 1} / ${questions.length} 题</span>
                <span>答对 ${points} 题</span>
              </div>
              <progress class="recall-progress" value="${cursor}" max="${questions.length}" aria-label="本组进度"></progress>
              <p class="recall-sentence" tabindex="-1" lang="en">${pairs
                ? `${esc(before)}<mark>${esc(q.word)}</mark>${esc(after)}`
                : esc(q.stem)}</p>
              <div class="flex-between flex-wrap gap-sm">
                <strong>${prompt}</strong>
                <button type="button" class="btn btn-sm btn-secondary" id="syn-q-speak">听原句</button>
              </div>
              ${hideChoices ? `<div class="recall-actions">
                <button type="button" class="btn btn-primary" id="contrast-show">先自己改写一遍，再看选项</button>
              </div>` : ''}
              <div id="contrast-options" ${hideChoices ? 'hidden' : ''}>
                ${options.map((text, i) => `
                  <button type="button" class="contrast-choice" data-opt-idx="${i}">
                    <span class="contrast-letter">${letters[i]}</span>
                    <span lang="en">${esc(text)}</span>
                  </button>`).join('')}
                <button class="btn btn-sm btn-ghost" id="contrast-skip" type="button">还不会，先看解析</button>
              </div>
              <div id="contrast-feedback" aria-live="polite"></div>
            </section>`;

          bodyArea.querySelector('#syn-q-speak').onclick = () => speakText(stem);
          const choices = [...bodyArea.querySelectorAll('[data-opt-idx]')];
          const skip = bodyArea.querySelector('#contrast-skip');
          const box = bodyArea.querySelector('#contrast-feedback');
          bodyArea.querySelector('#contrast-show')?.addEventListener('click', e => {
            e.target.hidden = true;
            bodyArea.querySelector('#contrast-options').hidden = false;
            choices[0].focus();
          });
          choices.forEach((button, idx) => { button.onclick = () => choose(idx); });
          skip.onclick = () => choose(-1);
          if (cursor > 0 || retry) bodyArea.querySelector('.recall-sentence').focus();

          function choose(choice) {
            if (answers.length !== cursor) return;
            if (!retry) state.pools[mode] = state.pools[mode].filter(item => item.id !== q.id);
            const correct = choice === q.answerIndex;
            answers.push({ card: q, independent: correct, retry, tag: q.tag });
            const final = cursor + 1 === questions.length;
            if (final) {
              if (App.recordPractice) reportWordRound(unitId, answers);
              else App.saveProgress?.('savePracticeResult', {
                module: 'synonym-quiz', itemId: unitId, score: points + Number(correct), total: questions.length
              }).catch(() => App.toast('本组成绩未保存', 'warning'));
            }
            bodyArea.querySelector('.recall-meta span:last-child').textContent = `答对 ${points + Number(correct)} 题`;
            bodyArea.querySelector('progress').value = cursor + 1;
            skip.hidden = true;
            choices.forEach((button, idx) => {
              button.disabled = true;
              if (idx === choice) button.classList.add('selected');
              if (idx === q.answerIndex) button.classList.add('correct');
            });
            const missed = choice >= 0 && !correct;
            box.innerHTML = `
              <div class="recall-note">
                <strong>${correct ? '答对了' : choice === -1 ? '已跳过' : `你选了 ${letters[choice]}`} · 正确答案 ${letters[q.answerIndex]} · ${esc(q.tag)}</strong>
                ${missed && !pairs ? `<p>${esc(q.options[choice].why)}</p>` : ''}
                ${pairs ? `<p class="contrast-example" lang="en">${esc(replacement)}</p>` : ''}
                <p>${esc(feedback)}</p>
                ${!pairs ? `<details>
                  <summary>其余选项的差别</summary>
                  ${q.options.map((o, i) => i === choice || i === q.answerIndex ? '' : `<p>${letters[i]} · ${esc(o.why)}</p>`).join('')}
                </details>` : ''}
              </div>
              <div class="recall-actions">
                <button type="button" class="btn btn-primary" id="syn-next-q-btn">${final ? '查看本组回顾' : '下一题'}</button>
                <button type="button" class="btn btn-sm btn-secondary" id="syn-ans-speak">听改写句</button>
              </div>`;
            box.querySelector('#syn-ans-speak').onclick = () => speakText(replacement);
            const next = box.querySelector('#syn-next-q-btn');
            next.onclick = () => {
              App.stopSpeaking?.();
              cursor++;
              if (final) showSummary();
              else renderQuestion(retry);
            };
            next.focus();
          }
        }

        function showSummary() {
          const missed = answers.filter(r => !r.independent).map(r => r.card);
          const missesByTag = new Set(missed.map(q => q.tag));
          const focus = state.pools[mode].filter(q => missesByTag.has(q.tag)).slice(0, 5);
          const score = questions.length - missed.length;
          bodyArea.innerHTML = `
            <section class="recall-shell recall-paper">
              <div class="recall-meta">${pairs ? '词语替换' : '句意辨析'} · ${retry ? '重练' : '首答'}</div>
              <h2 tabindex="-1">答对 ${score} / ${questions.length} 题</h2>
              <p class="recall-note">${missed.length ?
                `再练一遍，重点核对${[...missesByTag].map(esc).join('、')}。${focus.length ? '也可以换一批同类新题，检验自己能不能举一反三。' : ''}` :
                '合上选项，用自己的话复述刚才的最后一句。再检查范围、时间和语气是否改变。'}</p>
              <div class="recall-actions">
                ${focus.length ? `<button type="button" class="btn btn-primary" id="contrast-focus">同类新题 · ${focus.length} 题</button>` : ''}
                ${missed.length ? `<button type="button" class="btn btn-secondary" id="contrast-retry">重练错题 · ${missed.length} 题</button>` : ''}
                <button type="button" class="btn btn-secondary" id="syn-quiz-again">${state.pools[mode].length ? '下一组' : '题库已练完，再练一轮'}</button>
                <button type="button" class="btn btn-ghost" id="syn-quiz-back-atlas">查阅表达库</button>
              </div>
            </section>`;
          bodyArea.querySelector('#contrast-focus')?.addEventListener('click', () => {
            startSet(focus);
          });
          bodyArea.querySelector('#contrast-retry')?.addEventListener('click', () => startSet(shuffled(missed), true));
          bodyArea.querySelector('#syn-quiz-again').onclick = nextSet;
          bodyArea.querySelector('#syn-quiz-back-atlas').onclick = () => {
            state.synMode = 'atlas';
            renderSynonymsSubTab();
          };
          bodyArea.querySelector('h2').focus();
        }

        renderQuestion(retry);
      }

      function nextSet() {
        if (!state.pools[mode]?.length) state.pools[mode] = makeContrastPool(source);
        startSet(state.pools[mode].slice(0, 10));
      }
      nextSet();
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
