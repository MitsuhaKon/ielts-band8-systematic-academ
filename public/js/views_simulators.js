/* ==========================================================================
   IELTS 8.0 学术重塑院 — Four Core Simulators & AI Studios (views_simulators.js)
   100% Local Offline · Zero External Dependencies
   Implements:
     1. window.Views.renderSentenceSurgery(container, params)
     2. window.Views.renderReading(container, params)
     3. window.Views.renderListening(container, params)
     4. window.Views.renderWritingSpeaking(container, params)
   ========================================================================== */

(function () {
  'use strict';

  window.Views = window.Views || {};

  /* ========================================================================
     0. Shared Defensive Helpers & Graders
     ======================================================================== */

  function esc(val) {
    return window.App && typeof App.escapeHtml === 'function'
      ? App.escapeHtml(val)
      : String(val === null || val === undefined ? '' : val)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
  }

  function renderMd(val) {
    if (!val) return '';
    return window.App && typeof App.renderMarkdown === 'function'
      ? App.renderMarkdown(String(val))
      : '<p>' + esc(val).replace(/\n/g, '<br />') + '</p>';
  }

  function saveUserProgress(action, payload) {
    if (!window.App || typeof App.saveProgress !== 'function') {
      return Promise.resolve(null);
    }
    return App.saveProgress(action, payload || {}).catch(function (err) {
      console.warn('[Simulators.saveUserProgress]', action, err);
      return null;
    });
  }

  function formatMMSS(totalSeconds) {
    const clamped = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function countEnglishWords(text) {
    const matches = String(text || '').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
    return matches ? matches.length : 0;
  }

  function normalizeAnswerText(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .trim()
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/^[.,;:!?"'()[\]{}\s-]+|[.,;:!?"'()[\]{}\s-]+$/g, '')
      .replace(/\s+/g, ' ');
  }

  // Keep signs, units, hyphens and word boundaries. They can change a gap answer.
  function gapText(raw) {
    return String(raw ?? '').normalize('NFKC').trim().toLowerCase()
      .replace(/[’‘]/g, "'").replace(/[‐‑]/g, '-').replace(/\s+/g, ' ');
  }

  function checkQuestionAnswer(q, raw) {
    const given = gapText(raw);
    if (!q || !given) return false;
    if (q.type === 'GAP') {
      const accepted = [q.answer, ...(q.acceptedAnswers || [])].map(gapText);
      if (accepted.includes(given)) return true;
      // Only an alphanumeric reference code permits spelling out its characters.
      if (/^[a-z]+\d+$/.test(gapText(q.answer)) && /^[a-z](?:[ -]?[a-z\d])+$/.test(given)) {
        return given.replace(/[ -]/g, '') === gapText(q.answer);
      }
      return false;
    }
    // Match the actual selected option, never arbitrary text with the same prefix.
    const options = q.options || [];
    const index = options.findIndex(opt => gapText(opt) === given);
    if (index < 0) return false;
    if (q.answer == null) return index === q.answerIndex;
    if (given === gapText(q.answer)) return true;
    const label = given.match(/^([a-z]|[ivx]+)\.\s/);
    return Boolean(label && label[1] === gapText(q.answer));
  }

  function gapFeedback(q, raw) {
    const given = gapText(raw);
    const answer = gapText(q.answer);
    if (!given) return '这题还没填写。先判断空格处需要的词性或数字格式。';
    if (/ONE NUMBER ONLY/.test(q.prompt) && !/^\d+$/.test(given)) {
      return '这里只填数字。题干中已有的单位或货币符号无需重复。';
    }
    const maxWords = /ONE WORD ONLY/.test(q.prompt) ? 1 : /NO MORE THAN TWO WORDS/.test(q.prompt) ? 2 : 0;
    if (maxWords && given.split(' ').length > maxWords) return `超过了 ${maxWords} 词的限制。看看是否拆开了合成词，或重复写了题干中的词。`;
    if (given + 's' === answer || given === answer + 's') return '检查名词的单复数，特别留意词尾的 s。';
    if (given.replace(/ /g, '') === answer.replace(/ /g, '')) return '词间空格有差异。检查合成词是否需要连写。';
    if (answer.startsWith(given) && given.length >= 4) return '开头一致，再看题目需要的词形和词尾。';
    return '';
  }

  function getPracticeRecordMap(moduleName) {
    const map = {};
    const us = (window.App && App.state && App.state.userState) || {};
    const hist = Array.isArray(us.practiceHistory) ? us.practiceHistory : [];
    hist.forEach(function (rec) {
      if (!rec || rec.module !== moduleName || !rec.itemId) return;
      const prev = map[rec.itemId];
      if (!prev || (Number(rec.score) || 0) >= (Number(prev.score) || 0)) {
        map[rec.itemId] = rec;
      }
    });
    return map;
  }

  function copyTextToClipboard(text, labelMsg) {
    const str = String(text || '').trim();
    if (!str) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(str).then(function () {
        App.toast(labelMsg || '已复制到剪贴板', 'success');
      }).catch(function () {
        fallbackCopy(str, labelMsg);
      });
    } else {
      fallbackCopy(str, labelMsg);
    }
  }

  function fallbackCopy(str, labelMsg) {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      App.toast(labelMsg || '已复制到剪贴板', 'success');
    } catch (_) {
      App.toast('复制失败，请手动选中复制', 'warning');
    }
    document.body.removeChild(ta);
  }

  /**
   * Enables single-click word dictionary lookup inside reading passages / transcripts
   * without wrapping every word in <span> tags (preserving clean text selection & quote highlighting).
   */
  function enableSingleClickWordLookup(containerEl) {
    if (!containerEl || containerEl.__singleClickLookupBound) return;
    containerEl.__singleClickLookupBound = true;

    containerEl.addEventListener('click', function (ev) {
      if (!ev.target || !ev.target.closest) return;
      if (ev.target.closest('button, input, textarea, select, a, .no-lookup')) return;

      // If user dragged to select text (e.g., for highlighter), let selection stand
      const sel = window.getSelection ? window.getSelection() : null;
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;

      let textNode = null;
      let offset = 0;

      if (typeof document.caretRangeFromPoint === 'function') {
        const caretRange = document.caretRangeFromPoint(ev.clientX, ev.clientY);
        if (caretRange) {
          textNode = caretRange.startContainer;
          offset = caretRange.startOffset;
        }
      } else if (typeof document.caretPositionFromPoint === 'function') {
        const pos = document.caretPositionFromPoint(ev.clientX, ev.clientY);
        if (pos) {
          textNode = pos.offsetNode;
          offset = pos.offset;
        }
      }

      if (!textNode || textNode.nodeType !== 3) return;
      const str = textNode.nodeValue || '';
      if (!str) return;

      const isWordChar = function (ch) {
        return /[A-Za-z'-]/.test(ch);
      };

      let idx = offset;
      if (idx >= str.length || !isWordChar(str[idx])) {
        if (idx > 0 && isWordChar(str[idx - 1])) {
          idx = idx - 1;
        } else {
          return;
        }
      }

      let start = idx;
      let end = idx + 1;
      while (start > 0 && isWordChar(str[start - 1])) start--;
      while (end < str.length && isWordChar(str[end])) end++;

      const word = str.slice(start, end).replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
      if (!word || word.length < 2 || !/^[A-Za-z][A-Za-z'-]{1,27}$/.test(word)) return;

      const wordRange = document.createRange();
      wordRange.setStart(textNode, start);
      wordRange.setEnd(textNode, end);
      const rect = wordRange.getBoundingClientRect();

      if (rect && rect.width > 0 && Math.abs(ev.clientX - (rect.left + rect.width / 2)) <= rect.width + 18) {
        App.lookupWord(word, rect);
      }
    });
  }

  /* ========================================================================
     1. 长难句手术室 — window.Views.renderSentenceSurgery(container, params)
     ======================================================================== */

  function buildSurgicalSentenceHtml(sent, showTrunk, showClauses) {
    const text = String(sent.english || '');
    if (!text) return '';
    if (!showTrunk && !showClauses) return esc(text);

    const lowerText = text.toLowerCase();
    const spans = [];

    function tryAddSpan(phrase, cssClass, badgeHtml, priority) {
      const clean = String(phrase || '').trim();
      if (!clean) return;
      const needle = clean.toLowerCase();
      let searchFrom = 0;
      while (searchFrom < lowerText.length) {
        const idx = lowerText.indexOf(needle, searchFrom);
        if (idx === -1) break;
        const end = idx + clean.length;
        const overlapsHigher = spans.some(function (s) {
          return !(end <= s.start || idx >= s.end);
        });
        if (!overlapsHigher) {
          spans.push({
            start: idx,
            end: end,
            cssClass: cssClass,
            badgeHtml: badgeHtml,
            priority: priority
          });
          break;
        }
        searchFrom = idx + 1;
      }
    }

    if (showTrunk && sent.trunk) {
      tryAddSpan(sent.trunk.subject, 'hl-subject', '<span class="svo-tag svo-tag-s">S 主语</span>', 1);
      tryAddSpan(sent.trunk.verb, 'hl-verb', '<span class="svo-tag svo-tag-v">V 谓语</span>', 1);
      tryAddSpan(sent.trunk.objectOrComplement, 'hl-object', '<span class="svo-tag svo-tag-o">O/C 宾表</span>', 1);
    }

    if (showClauses && Array.isArray(sent.clauses)) {
      sent.clauses.forEach(function (cl, cIdx) {
        const colorIdx = cIdx % 4;
        const stepLabel = '切分' + (cIdx + 1);
        tryAddSpan(
          cl && cl.text,
          'hl-clause-' + colorIdx,
          '<span class="svo-tag svo-tag-c">' + stepLabel + '</span>',
          2
        );
      });
    }

    if (!spans.length) return esc(text);

    spans.sort(function (a, b) { return a.start - b.start; });
    const parts = [];
    let cursor = 0;
    spans.forEach(function (sp) {
      if (sp.start > cursor) {
        parts.push(esc(text.slice(cursor, sp.start)));
      }
      parts.push(
        '<span class="' + sp.cssClass + '">' +
          sp.badgeHtml +
          esc(text.slice(sp.start, sp.end)) +
        '</span>'
      );
      cursor = sp.end;
    });
    if (cursor < text.length) {
      parts.push(esc(text.slice(cursor)));
    }
    return parts.join('');
  }

  window.Views.renderSentenceSurgery = async function (container, params) {
    const p = params || {};
    let disposed = false;
    App.registerCleanup(function () {
      disposed = true;
      App.stopSpeaking();
    });

    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在准备长难句解剖手术台...</p>' +
      '</div>';

    let labRes = null;
    try {
      labRes = await App.apiGet('/api/labs/sentence-surgery');
      if (disposed) return;
    } catch (err) {
      if (disposed) return;
      container.innerHTML =
        '<div class="callout callout-rose">' +
          '<div class="callout-title">无法加载长难句手术室数据</div>' +
          '<p>' + esc(err.message) + '</p>' +
        '</div>';
      return;
    }

    const allSentences = Array.isArray(labRes)
      ? labRes
      : (Array.isArray(labRes && labRes.sentences) ? labRes.sentences : []);

    if (!allSentences.length) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<h3> 长难句手术室语料正在准备中</h3>' +
          '<p class="mt-xs">本地长难句 JSON 尚未写入词条，请稍后刷新重试。</p>' +
        '</div>';
      return;
    }

    const difficulties = Array.from(new Set(allSentences.map(function (s) { return s.difficulty; }).filter(Boolean)));
    const topics = Array.from(new Set(allSentences.map(function (s) { return s.sourceTopic; }).filter(Boolean)));
    const history = getPracticeRecordMap('sentence-surgery');
    const review = Boolean(p.reviewId);
    let initialId = p.reviewId || p.unitId || p.id || allSentences[0].id;
    if (review && ((p.unitId && p.reviewId !== p.unitId) || !allSentences.some(s => s.id === initialId))) {
      return missingReview(container);
    }
    if (!review && p.index !== undefined && allSentences[Number(p.index)]) {
      initialId = allSentences[Number(p.index)].id;
    }
    if (!allSentences.some(function (s) { return s.id === initialId; })) {
      initialId = allSentences[0].id;
    }

    const state = {
      difficultyFilter: 'ALL',
      topicFilter: 'ALL',
      currentId: initialId,
      showTrunk: false,
      showClauses: false,
      showTranslation: false,
      showTakeaway: false,
      assisted: new Set(),
      recorded: new Set(allSentences.filter(s => attempted('sentence', s.id, s.id)).map(s => s.id)),
      quizModes: {},
      quizAnswers: {} // { [sentenceId]: selectedOptionIdx }
    };

    function getFilteredList() {
      if (review) return allSentences.filter(s => s.id === initialId);
      return allSentences.filter(function (s) {
        const matchDiff = state.difficultyFilter === 'ALL' || s.difficulty === state.difficultyFilter;
        const matchTopic = state.topicFilter === 'ALL' || s.sourceTopic === state.topicFilter;
        return matchDiff && matchTopic;
      });
    }

    function renderSurgeryWorkspace() {
      App.stopSpeaking();
      let filtered = getFilteredList();
      if (!filtered.length) {
        // Auto-relax topic filter if combination has 0 hits
        state.topicFilter = 'ALL';
        filtered = getFilteredList();
      }
      if (!filtered.some(function (s) { return s.id === state.currentId; })) {
        state.currentId = filtered[0].id;
      }

      const currentIndexInFiltered = filtered.findIndex(function (s) { return s.id === state.currentId; });
      const sent = filtered[currentIndexInFiltered] || filtered[0];
      const globalIdx = allSentences.findIndex(function (s) { return s.id === sent.id; });
      const wordTotal = countEnglishWords(sent.english);
      const allToggledOn = state.showTrunk && state.showClauses && state.showTranslation && state.showTakeaway;

      const selectedAnsIdx = state.quizAnswers[sent.id];
      const hasAnsweredQuiz = typeof selectedAnsIdx === 'number';
      const checkQ = sent.checkQuestion || null;
      const correctIdx = checkQ && typeof checkQ.answerIndex === 'number' ? checkQ.answerIndex : 0;

      const hasPractised = s => state.recorded.has(s.id) || Boolean(history[s.id]);
      const practisedCount = allSentences.filter(hasPractised).length;
      const lockHints = review && !hasAnsweredQuiz;
      const mode = state.quizModes[sent.id] || (state.assisted.has(sent.id) ? '辅助学习'
        : review || state.recorded.has(sent.id) ? '重练' : '首答');

      container.innerHTML =
        '<div class="page-header">' +
          '<div>' +
            '<div class="flex items-center gap-sm flex-wrap">' +
              '<h1 class="page-title"> ' + esc((labRes && labRes.title) || '雅思长难句解剖手术室') + '</h1>' +
              '<span class="badge badge-emerald">已练 ' + practisedCount + ' / ' + allSentences.length + ' 句</span>' +
            '</div>' +
            '<p class="page-subtitle">' +
              esc((labRes && labRes.description) || '一刀切主干 SVO、二刀剥从句修饰、三刀偷 8.0 写作句模 —— 双击或单击句子任意生词即可跨 13 本词库秒查') +
            '</p>' +
          '</div>' +
          (labRes && labRes.sourceAttribution
            ? '<span class="badge badge-outline" title="' + esc(labRes.sourceAttribution) + '">开源语料精校</span>'
            : '') +
        '</div>' +

        /* Filter & Sentence Navigator Card */
        (review
          ? '<div class="flex-between no-lookup mb-md"><strong>单题重练</strong><button type="button" id="ss-home" class="btn btn-secondary btn-sm">回到首页</button></div>'
          : '<div class="card mb-md no-lookup">' +
          '<div class="card-body" style="padding:16px 20px;">' +
            '<div class="grid-2 mb-md">' +
              '<div>' +
                '<label class="text-xs font-bold text-muted" for="ss-diff-select">按难度阶梯筛选</label>' +
                '<select id="ss-diff-select" class="select mt-xs">' +
                  '<option value="ALL"' + (state.difficultyFilter === 'ALL' ? ' selected' : '') + '>全部难度阶段 (' + allSentences.length + '句)</option>' +
                  difficulties.map(function (d) {
                    const cnt = allSentences.filter(function (x) { return x.difficulty === d; }).length;
                    return '<option value="' + esc(d) + '"' + (state.difficultyFilter === d ? ' selected' : '') + '>' + esc(d) + ' (' + cnt + '句)</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
              '<div>' +
                '<label class="text-xs font-bold text-muted" for="ss-topic-select">按雅思学术主题筛选</label>' +
                '<select id="ss-topic-select" class="select mt-xs">' +
                  '<option value="ALL"' + (state.topicFilter === 'ALL' ? ' selected' : '') + '>全部学术学科主题</option>' +
                  topics.map(function (t) {
                    const cnt = allSentences.filter(function (x) { return x.sourceTopic === t; }).length;
                    return '<option value="' + esc(t) + '"' + (state.topicFilter === t ? ' selected' : '') + '>' + esc(t) + ' (' + cnt + '句)</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
            '</div>' +

            '<div class="flex-between flex-wrap gap-sm mb-xs">' +
              '<span class="text-xs font-bold text-muted">句子导航器（当前筛选共 ' + filtered.length + ' 句）：</span>' +
              '<div class="flex items-center gap-xs">' +
                '<button type="button" class="btn btn-secondary btn-sm" id="ss-prev-btn"' + (currentIndexInFiltered <= 0 ? ' disabled' : '') + '>← 上一句</button>' +
                '<button type="button" class="btn btn-secondary btn-sm" id="ss-next-btn"' + (currentIndexInFiltered >= filtered.length - 1 ? ' disabled' : '') + '>下一句 →</button>' +
              '</div>' +
            '</div>' +

            '<div class="flex flex-wrap gap-xs mt-xs">' +
              filtered.map(function (item) {
                const origNum = allSentences.findIndex(function (x) { return x.id === item.id; }) + 1;
                const isCur = item.id === sent.id;
                const isDone = hasPractised(item);
                const cls = 'q-nav-dot' + (isCur ? ' current' : (isDone ? ' answered' : ''));
                return (
                  '<button type="button" class="' + cls + '" style="width:36px;height:32px;" data-ss-jump="' + esc(item.id) + '" title="' + esc(item.difficulty + ' · ' + item.sourceTopic) + '">' +
                    origNum +
                  '</button>'
                );
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>') +

        /* Main Surgical Operating Table */
        '<div class="surgery-box mb-md">' +
          '<div class="flex-between flex-wrap gap-sm mb-md no-lookup">' +
            '<div class="flex items-center gap-xs flex-wrap">' +
              '<span class="badge badge-navy">第 ' + (globalIdx + 1) + ' / ' + allSentences.length + ' 句</span>' +
              '<span class="badge badge-gold">' + esc(sent.difficulty || '学术长难句') + '</span>' +
              '<span class="badge badge-purple">' + esc(sent.sourceTopic || '雅思核心话题') + '</span>' +
              '<span class="badge badge-outline">' + wordTotal + ' 词</span>' +
            '</div>' +
            '<div class="flex items-center gap-xs flex-wrap">' +
              '<button type="button" class="tts-btn" data-ss-speak="en-GB" data-rate="1">UK 英音朗读</button>' +
              '<button type="button" class="tts-btn" data-ss-speak="en-US" data-rate="1">US 美音朗读</button>' +
              '<button type="button" class="tts-btn" data-ss-speak="en-GB" data-rate="0.8">0.8x 慢速跟读</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="ss-stop-tts">停止</button>' +
            '</div>' +
          '</div>' +

          /* Academic Sentence Display */
          '<div id="ss-sentence-display" class="surgery-text" style="padding:14px 16px;background:var(--bg-surface-alt);border-radius:var(--radius-md);border:1px solid var(--border-color);">' +
            buildSurgicalSentenceHtml(sent, state.showTrunk, state.showClauses) +
          '</div>' +
          '<div class="text-sm text-secondary mt-xs no-lookup">' +
            (lockHints ? '先独立作答，提交后可展开句子解析。'
              : hasAnsweredQuiz ? '结合主句和修饰语核对作答，点选生词可查词义。'
              : '先独立完成下方快检。提前查看解析后，本轮转为辅助学习，不计入训练记录。') +
          '</div>' +

          /* 4 Interactive Surgical Switches */
          (lockHints ? '' : '<div class="surgery-toggle-bar mt-md no-lookup">' +
            '<button type="button" class="surgery-toggle-btn' + (state.showTrunk ? ' active' : '') + '" data-ss-toggle="showTrunk">' +
              '高亮主句主干 SVO' +
            '</button>' +
            '<button type="button" class="surgery-toggle-btn' + (state.showClauses ? ' active' : '') + '" data-ss-toggle="showClauses">' +
              '拆解从句与修饰语 (' + ((sent.clauses && sent.clauses.length) || 0) + '处)' +
            '</button>' +
            '<button type="button" class="surgery-toggle-btn' + (state.showTranslation ? ' active' : '') + '" data-ss-toggle="showTranslation">' +
              ' 查看全文精译' +
            '</button>' +
            '<button type="button" class="surgery-toggle-btn' + (state.showTakeaway ? ' active' : '') + '" data-ss-toggle="showTakeaway">' +
              '8分写作句模提炼' +
            '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="ss-toggle-all">' +
              (allToggledOn ? '收起全部解析（回到盲读）' : '一键展开四维拆解') +
            '</button>' +
          '</div>') +

          /* Revealed Panel 1: Trunk SVO */
          (state.showTrunk && sent.trunk
            ? '<div class="callout callout-info mt-md">' +
                '<div class="callout-title">第一刀：剥离修饰，锁定主句核心骨架 (SVO Trunk)</div>' +
                '<div class="flex flex-wrap items-center gap-sm mt-xs mb-xs font-serif" style="font-size:16px;">' +
                  '<span class="hl-subject"><span class="svo-tag svo-tag-s">S 主语</span>' + esc(sent.trunk.subject) + '</span>' +
                  '<span class="text-muted">+</span>' +
                  '<span class="hl-verb"><span class="svo-tag svo-tag-v">V 谓语</span>' + esc(sent.trunk.verb) + '</span>' +
                  (sent.trunk.objectOrComplement
                    ? '<span class="text-muted">+</span><span class="hl-object"><span class="svo-tag svo-tag-o">O/C 宾表</span>' + esc(sent.trunk.objectOrComplement) + '</span>'
                    : '') +
                '</div>' +
                '<div class="text-sm mt-xs"><strong>主干人话直译：</strong>' + esc(sent.trunk.trunkTranslation || '') + '</div>' +
              '</div>'
            : '') +

          /* Revealed Panel 2: Clauses Step-by-Step */
          (state.showClauses && Array.isArray(sent.clauses) && sent.clauses.length
            ? '<div class="mt-md">' +
                '<div class="text-sm font-bold mb-xs">第二刀：逐层剥离从句与后置修饰成分</div>' +
                '<div class="flex-col gap-sm">' +
                  sent.clauses.map(function (cl, cIdx) {
                    const colorIdx = cIdx % 4;
                    return (
                      '<div class="clause-step-card clause-color-' + colorIdx + '">' +
                        '<div class="flex-between flex-wrap gap-xs mb-xs no-lookup">' +
                          '<span class="badge badge-gold">切分 #' + (cIdx + 1) + ' · ' + esc(cl.type || '修饰结构') + '</span>' +
                          '<button type="button" class="tts-btn" data-ss-clause-tts="' + cIdx + '">朗读此分句</button>' +
                        '</div>' +
                        '<div class="font-serif font-bold" style="font-size:15.5px;">' + esc(cl.text || '') + '</div>' +
                        '<div class="text-sm text-secondary mt-xs"> ' + esc(cl.zh || '') + '</div>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>' +
              '</div>'
            : '') +

          /* Revealed Panel 3: Full Translation */
          (state.showTranslation && sent.fullTranslation
            ? '<div class="callout callout-emerald mt-md">' +
                '<div class="callout-title"> 全文学术信达雅精译</div>' +
                '<p class="text-sm">' + esc(sent.fullTranslation) + '</p>' +
              '</div>'
            : '') +

          /* Revealed Panel 4: Band 8 Writing Takeaway */
          (state.showTakeaway && sent.writingTakeaway
            ? '<div class="callout callout-gold mt-md">' +
                '<div class="flex-between flex-wrap gap-xs mb-xs no-lookup">' +
                  '<div class="callout-title" style="margin-bottom:0;">第三刀：反哺雅思写作 8.0 句式模板提炼</div>' +
                  '<button type="button" class="btn btn-secondary btn-sm" id="ss-copy-template">复制写作句模</button>' +
                '</div>' +
                '<div class="text-sm" style="white-space:pre-line;">' + esc(sent.writingTakeaway) + '</div>' +
              '</div>'
            : '') +
        '</div>' +

        /* Interactive Check Question Card */
        (checkQ
          ? '<div class="card no-lookup">' +
              '<div class="card-header">' +
                '<h2 class="card-title" id="ss-question">主干快检 · ' + mode + '</h2>' +
                (hasAnsweredQuiz
                  ? (selectedAnsIdx === correctIdx
                      ? '<span class="badge badge-emerald">本次答对</span>'
                      : '<span class="badge badge-rose">请对照解析复盘</span>')
                  : '<span class="badge badge-outline">点击选项即刻判分</span>') +
              '</div>' +
              '<div class="card-body">' +
                '<p class="font-bold mb-md" style="font-size:15.5px;">' + esc(checkQ.question) + '</p>' +
                '<div class="option-list">' +
                  (Array.isArray(checkQ.options) ? checkQ.options : []).map(function (opt, oIdx) {
                    const letter = String.fromCharCode(65 + oIdx);
                    let cls = 'option-card';
                    if (hasAnsweredQuiz) {
                      if (oIdx === correctIdx) cls += ' correct';
                      else if (oIdx === selectedAnsIdx) cls += ' wrong';
                    }
                    return (
                      '<button type="button" class="' + cls + '" data-ss-opt="' + oIdx + '"' + (hasAnsweredQuiz ? ' disabled' : '') + '>' +
                        '<span class="option-letter">' + letter + '</span>' +
                        '<span class="font-serif" style="font-size:15px;">' + esc(opt) + '</span>' +
                      '</button>'
                    );
                  }).join('') +
                '</div>' +
                (hasAnsweredQuiz
                  ? '<div class="callout ' + (selectedAnsIdx === correctIdx ? 'callout-emerald' : 'callout-rose') + ' mt-md">' +
                      '<div class="callout-title">' +
                        (selectedAnsIdx === correctIdx ? '一刀命中主干！' : '别灰心，看人话拆解怎么避坑：') +
                      '</div>' +
                      '<p class="text-sm">' + esc(checkQ.explanation || '') + '</p>' +
                      '<button type="button" class="btn btn-secondary btn-sm mt-sm" id="ss-retry">重新盲练</button>' +
                      (currentIndexInFiltered < filtered.length - 1
                        ? '<div class="mt-sm"><button type="button" class="btn btn-primary btn-sm" id="ss-quiz-next-btn">继续挑战下一句 →</button></div>'
                        : '') +
                    '</div>'
                  : '') +
              '</div>' +
            '</div>'
          : '');

      /* Bind Events */
      const sentDisplayEl = document.getElementById('ss-sentence-display');
      if (sentDisplayEl) enableSingleClickWordLookup(sentDisplayEl);

      const home = document.getElementById('ss-home');
      if (home) home.onclick = () => App.navigate('dashboard');
      const retry = document.getElementById('ss-retry');
      if (retry) retry.onclick = () => {
        delete state.quizAnswers[sent.id];
        delete state.quizModes[sent.id];
        state.assisted.delete(sent.id);
        jumpToSentence(sent.id);
        scrollToBlock('ss-sentence-display');
      };

      const diffSel = document.getElementById('ss-diff-select');
      if (diffSel) {
        diffSel.addEventListener('change', function () {
          state.difficultyFilter = diffSel.value;
          jumpToSentence(state.currentId);
        });
      }

      const topicSel = document.getElementById('ss-topic-select');
      if (topicSel) {
        topicSel.addEventListener('change', function () {
          state.topicFilter = topicSel.value;
          jumpToSentence(state.currentId);
        });
      }

      function jumpToSentence(targetId) {
        state.currentId = targetId;
        state.showTrunk = false;
        state.showClauses = false;
        state.showTranslation = false;
        state.showTakeaway = false;
        renderSurgeryWorkspace();
      }

      const prevBtn = document.getElementById('ss-prev-btn');
      if (prevBtn) {
        prevBtn.addEventListener('click', function () {
          if (currentIndexInFiltered > 0) jumpToSentence(filtered[currentIndexInFiltered - 1].id);
        });
      }

      const nextBtn = document.getElementById('ss-next-btn');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          if (currentIndexInFiltered < filtered.length - 1) jumpToSentence(filtered[currentIndexInFiltered + 1].id);
        });
      }

      const quizNextBtn = document.getElementById('ss-quiz-next-btn');
      if (quizNextBtn) {
        quizNextBtn.addEventListener('click', function () {
          if (currentIndexInFiltered < filtered.length - 1) jumpToSentence(filtered[currentIndexInFiltered + 1].id);
        });
      }

      container.querySelectorAll('[data-ss-jump]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-ss-jump');
          if (id) jumpToSentence(id);
        });
      });

      container.querySelectorAll('[data-ss-speak]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const acc = btn.getAttribute('data-ss-speak') || 'en-GB';
          const rate = Number(btn.getAttribute('data-rate')) || 1.0;
          App.speak(sent.english, { accent: acc, rate: rate });
        });
      });

      const stopBtn = document.getElementById('ss-stop-tts');
      if (stopBtn) {
        stopBtn.addEventListener('click', function () {
          App.stopSpeaking();
        });
      }

      container.querySelectorAll('[data-ss-clause-tts]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const idx = Number(btn.getAttribute('data-ss-clause-tts')) || 0;
          const cl = sent.clauses && sent.clauses[idx];
          if (cl && cl.text) App.speak(cl.text);
        });
      });

      container.querySelectorAll('[data-ss-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const key = btn.getAttribute('data-ss-toggle');
          if (key in state) {
            if (!hasAnsweredQuiz) state.assisted.add(sent.id);
            state[key] = !state[key];
            renderSurgeryWorkspace();
          }
        });
      });

      const toggleAllBtn = document.getElementById('ss-toggle-all');
      if (toggleAllBtn) {
        toggleAllBtn.addEventListener('click', function () {
          if (!hasAnsweredQuiz) state.assisted.add(sent.id);
          const targetVal = !allToggledOn;
          state.showTrunk = targetVal;
          state.showClauses = targetVal;
          state.showTranslation = targetVal;
          state.showTakeaway = targetVal;
          renderSurgeryWorkspace();
        });
      }

      const copyBtn = document.getElementById('ss-copy-template');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          copyTextToClipboard(sent.writingTakeaway, '已复制 8.0 写作句模到剪贴板');
        });
      }

      container.querySelectorAll('[data-ss-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (disposed || typeof state.quizAnswers[sent.id] === 'number') return;
          const picked = Number(btn.getAttribute('data-ss-opt'));
          state.quizAnswers[sent.id] = picked;
          state.quizModes[sent.id] = mode;
          const isCorrect = picked === correctIdx;
          state.showTrunk = true;
          if (!state.assisted.has(sent.id) && App.recordPractice) {
            const retry = review || state.recorded.has(sent.id);
            state.recorded.add(sent.id);
            App.recordPractice({
              skill: 'sentence', unitId: sent.id, retry, review: Boolean(review),
              items: [{ id: sent.id, tag: '主干', correct: isCorrect }]
            });
          }
          renderSurgeryWorkspace();
          scrollToBlock('ss-question');
        });
      });
    }

    renderSurgeryWorkspace();
  };

  /* ========================================================================
     2. 阅读真题机考舱 — window.Views.renderReading(container, params)
     ======================================================================== */

  function buildReadingParagraphHtml(text, evidenceQuotes, userHighlights) {
    const raw = String(text || '');
    if (!raw) return '';

    const lower = raw.toLowerCase();
    const evSpans = [];
    const usrSpans = [];

    (Array.isArray(evidenceQuotes) ? evidenceQuotes : []).forEach(function (eq) {
      const parts = String(eq || '')
        .split(/\s*(?:\.\.\.|…)\s*/)
        .map(function (s) { return s.trim(); })
        .filter(function (s) { return s.length >= 4; });
      parts.forEach(function (part) {
        const idx = lower.indexOf(part.toLowerCase());
        if (idx !== -1) {
          evSpans.push([idx, idx + part.length]);
        }
      });
    });

    (Array.isArray(userHighlights) ? userHighlights : []).forEach(function (hl) {
      const clean = String(hl || '').trim();
      if (clean.length < 2) return;
      let from = 0;
      const needle = clean.toLowerCase();
      while (from < lower.length) {
        const idx = lower.indexOf(needle, from);
        if (idx === -1) break;
        usrSpans.push([idx, idx + clean.length]);
        from = idx + clean.length;
      }
    });

    if (!evSpans.length && !usrSpans.length) return esc(raw);

    const boundaries = new Set([0, raw.length]);
    evSpans.forEach(function (r) { boundaries.add(r[0]); boundaries.add(r[1]); });
    usrSpans.forEach(function (r) { boundaries.add(r[0]); boundaries.add(r[1]); });
    const sorted = Array.from(boundaries).sort(function (a, b) { return a - b; });

    const out = [];
    let markedFirstEvidence = false;
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (b <= a) continue;
      const chunk = esc(raw.slice(a, b));
      const inEv = evSpans.some(function (r) { return a >= r[0] && b <= r[1]; });
      const inUsr = usrSpans.some(function (r) { return a >= r[0] && b <= r[1]; });

      if (inEv) {
        const idAttr = !markedFirstEvidence ? ' id="cd-active-evidence-mark"' : '';
        markedFirstEvidence = true;
        out.push('<mark class="cd-evidence-hl"' + idAttr + '>' + chunk + '</mark>');
      } else if (inUsr) {
        out.push('<mark class="cd-user-hl">' + chunk + '</mark>');
      } else {
        out.push(chunk);
      }
    }
    return out.join('');
  }

  /* Reading and listening share the same single-submit, question-level workflow. */
  const typeNames = { TFNG: '判断', MCQ: '单选', HEADING: '段落标题', GAP: '填空' };

  function attempted(skill, unitId, questionId) {
    return Boolean(App.hasAttempt && App.hasAttempt(skill, unitId, questionId));
  }

  function missingReview(container) {
    container.innerHTML = '<div class="empty-state"><h3>没有找到这道复习题</h3>' +
      '<p>题库可能已更新，请从首页重新选择。</p><button type="button" class="btn btn-primary mt-md">回到首页</button></div>';
    container.querySelector('button').onclick = () => App.navigate('dashboard');
  }

  function deviceNarrationAvailable() {
    return Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
  }

  function recordedNarrationAvailable(unit) {
    return Boolean(window.Audio && typeof window.recordedSequence === 'function' &&
      unit.transcript?.length && unit.transcript.every(turn => turn.audio));
  }

  function preferBuiltIn() {
    if (!deviceNarrationAvailable()) return true;
    // Browser voice lists can load late. Prefer a bundled unit, but leave device speech selectable.
    try {
      const voices = window.speechSynthesis.getVoices?.();
      return Array.isArray(voices) && !voices.some(v => /^en(?:[-_]|$)/i.test(v.lang));
    } catch (_) {
      return true;
    }
  }

  function narrationLinks(model, state) {
    if (model.reading || state.submitted || state.assisted) return '';
    const { unit, units, review } = model;
    const choices = units.filter(recordedNarrationAvailable);
    if (!choices.length || (review && (deviceNarrationAvailable() || choices.includes(unit)))) return '';
    return `<nav class="rx-narrations no-lookup" aria-label="内置配音单元">
      <div>
        <strong>直接练内置配音</strong>
        <p class="text-xs text-secondary">${deviceNarrationAvailable()
          ? '英式英语 · 无需系统语音' : '设备朗读不可用，下面的单元仍可播放。'}</p>
      </div>
      <div class="rx-narration-links">
        ${choices.map(u => `<button type="button" class="btn btn-sm ${unit === u ? 'btn-primary' : 'btn-secondary'}"
          ${unit === u ? 'data-rx-current-audio' : `data-rx-unit="${esc(u.id)}"`} data-rx-audio="${esc(u.id)}">
          Part ${u.part} · ${esc(u.title.split(' (')[0])}
        </button>`).join('')}
      </div>
    </nav>`;
  }

  async function startReceptive(container, params, skill) {
    const reading = skill === 'reading';
    let disposed = false;
    App.registerCleanup(() => { disposed = true; });
    container.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div><p>正在载入练习…</p></div>';
    let data;
    try {
      data = await App.apiGet('/api/labs/' + skill);
    } catch (error) {
      if (disposed) return;
      throw error;
    }
    if (disposed) return;
    const units = Array.isArray(data) ? data : data?.[reading ? 'passages' : 'units'];
    if (!units?.length) {
      container.innerHTML = '<div class="empty-state">暂时没有可用的练习。</div>';
      return;
    }
    const unitId = params.unitId || params.id;
    const defaultAudio = !reading && !unitId && !params.reviewId && preferBuiltIn()
      ? units.find(recordedNarrationAvailable) : null;
    const unit = units.find(u => u.id === unitId) || defaultAudio || (!params.reviewId && units[0]);
    const questions = unit?.questions?.filter(q => !params.reviewId || q.id === params.reviewId);
    if (!questions?.length) return missingReview(container);

    const setId = unit.setId || units.find(u => u.setPart === 1)?.setId;
    const series = setId ? units.filter(u => u.setId === setId).sort((a, b) => a.setPart - b.setPart) : [];
    const resume = String(params.remaining) === '1' && !params.reviewId
      ? questions.filter(q => !attempted(skill, unit.id, q.id)) : [];
    const model = {
      skill, units, unit, questions, allQuestions: questions, reading, review: Boolean(params.reviewId),
      series, resume,
      firstResults: new Map((App.state?.userState?.learning?.attempts || [])
        .filter(row => row.skill === skill && row.unitId === unit.id)
        .map(row => [row.id, row.firstCorrect])),
      prefix: reading ? 'cd' : 'ls',
      previous: new Set(questions.filter(q => attempted(skill, unit.id, q.id)).map(q => q.id)),
      number: q => unit.questions.indexOf(q) + 1,
      isDisposed: () => disposed
    };
    if (reading) setupReading(container, model);
    else setupListening(container, model);
  }

  window.Views.renderReading = (container, params) => startReceptive(container, params || {}, 'reading');
  window.Views.renderListening = (container, params) => startReceptive(container, params || {}, 'listening');

  function newAttempt(model, previousRound) {
    // Keep omitted items blind and allow the learner to resume only those questions.
    model.questions = previousRound?.pending.length ? previousRound.pending : model.allQuestions;
    if (!previousRound && model.resume.length) model.questions = model.resume;
    const { skill, unit, questions, review, previous } = model;
    const retried = new Set(questions.filter(q => review || previous.has(q.id) || attempted(skill, unit.id, q.id)).map(q => q.id));
    return {
      started: Date.now(), answers: Object.create(null), submitted: false, assisted: false,
      heard: new Set(), retried, pending: [],
      label: review ? '单题重练' : retried.size === questions.length ? '重练'
        : retried.size || questions.length < model.allQuestions.length ? '续练' : '首答'
    };
  }

  function scrollToBlock(id, block = 'start') {
    const node = document.getElementById(id);
    if (node) node.scrollIntoView({ block, behavior: 'smooth' });
  }

  function answerCount(model, state) {
    return model.questions.filter(q => gapText(state.answers[q.id])).length;
  }

  function submitAttempt(model, state, showResults) {
    if (state.submitted || model.isDisposed()) return;
    const { skill, unit, questions, reading, review, prefix } = model;
    const answered = questions.filter(q => gapText(state.answers[q.id]));
    if (!answered.length) {
      App.toast('先完成至少一道题，再提交核对。', 'warning');
      scrollToBlock(prefix + '-qcard-' + questions[0].id);
      return;
    }
    const audible = q => reading || q.evidenceTurns.some(n =>
      state.heard.has(n) && unit.transcript[n - 1].en.includes(q.evidenceQuote)
    );
    const eligible = state.assisted ? [] : answered.filter(audible);
    if (!reading && !state.assisted && !eligible.length) {
      App.toast('请先听完所答题目对应的语段。无声时可选「文字精读」。', 'warning');
      scrollToBlock('ls-player');
      return;
    }
    const warnings = [];
    if (answered.length < questions.length) warnings.push(`还有 ${questions.length - answered.length} 题未答。`);
    if (!state.assisted && eligible.length < answered.length) {
      warnings.push(`有 ${answered.length - eligible.length} 题尚未听完相关语段。`);
    }
    if (warnings.length && !window.confirm(warnings.join('') + (state.assisted ? '只核对答案，不计入记录。' : '这些题保留到下一轮。现在提交已完成的部分吗？'))) return;

    // Lock locally before making a request so retries and double clicks cannot alter the first answer.
    state.submitted = true;
    state.seconds = Math.max(0, Math.round((Date.now() - state.started) / 1000));
    state.eligible = new Set(eligible.map(q => q.id));
    if (!state.assisted && eligible.length < questions.length) {
      state.pending = questions.filter(q => !state.eligible.has(q.id));
      model.questions = eligible;
    }
    if (eligible.length) {
      const retry = review || eligible.every(q => state.retried.has(q.id));
      const items = eligible.map(q => ({ id: q.id, tag: q.type, correct: checkQuestionAnswer(q, state.answers[q.id]) }));
      items.forEach(item => {
        if (!state.retried.has(item.id)) model.firstResults.set(item.id, item.correct);
        model.previous.add(item.id);
      });
      if (App.recordPractice) App.recordPractice({ skill, unitId: unit.id, items, retry, review: Boolean(review), seconds: state.seconds, unitSize: unit.questions.length });
    }
    showResults();
    scrollToBlock('rx-result');
  }

  function unitCount(model, unit) {
    return unit.questions.filter(q => attempted(model.skill, unit.id, q.id) ||
      (model.unit.id === unit.id && model.previous.has(q.id))).length;
  }

  function seriesNavigation(model) {
    const { series, unit, reading, review } = model;
    if (review || !series.length) return '';
    const active = Boolean(unit.setId);
    const first = series[0];
    const part = reading ? '篇' : '部分';
    const counts = series.map(u => unitCount(model, u));
    const completed = counts.reduce((n, count) => n + count, 0);
    const total = series.reduce((n, u) => n + u.questions.length, 0);
    const resume = completed ? series.find((u, i) => counts[i] < u.questions.length) : null;
    return `<nav class="rx-series no-lookup" aria-label="${esc(first.setTitle)}">
      <div>
        <strong>${esc(first.setTitle)} · 原创模拟</strong>
        <p class="text-xs text-muted">${series.length} ${part} · 共 ${total} 题 · 按${part}提交${completed ? ' · 已练 ' + completed + ' 题' : ''}</p>
      </div>
      <div class="flex flex-wrap gap-xs">
        ${active ? series.map((u, i) => `
          <button type="button" class="btn btn-sm ${u === unit ? 'btn-primary' : 'btn-secondary'}"
            data-rx-unit="${esc(u.id)}" ${u === unit ? 'aria-current="step"' : ''}>
            第 ${u.setPart} ${part} · ${counts[i]}/${u.questions.length}
          </button>`).join('') : `
          <button type="button" class="btn btn-secondary btn-sm" data-rx-start data-rx-unit="${esc(first.id)}">从第一${part}开始</button>
          ${resume ? `<button type="button" class="btn btn-primary btn-sm" data-rx-resume data-rx-unit="${esc(resume.id)}">继续第 ${resume.setPart} ${part}</button>` : ''}`}
      </div>
    </nav>`;
  }

  function nextPart(model, state) {
    if (model.review || !model.unit.setId || state.pending.length) return '';
    const next = model.series.find(u => u.setPart === model.unit.setPart + 1);
    if (next) {
      return `<button type="button" class="btn btn-primary btn-sm" data-rx-next data-rx-unit="${esc(next.id)}">继续第 ${next.setPart} ${model.reading ? '篇' : '部分'}</button>`;
    }
    const gap = model.series.find(u => u !== model.unit && unitCount(model, u) < u.questions.length);
    if (gap) {
      return `<button type="button" class="btn btn-primary btn-sm" data-rx-resume data-rx-unit="${esc(gap.id)}">补做第 ${gap.setPart} ${model.reading ? '篇' : '部分'}</button>`;
    }
    return '<button type="button" class="btn btn-primary btn-sm" data-rx-home>回到首页</button>';
  }

  function picker(model, state) {
    const { reading, units, unit, review, questions, number } = model;
    const title = reading ? '学术阅读' : '听力训练';
    const subtitle = reading
      ? '先读题，标出原文依据。提交后对照定位句和同义改写。'
      : recordedNarrationAvailable(unit)
        ? '先盲听，再对照原文。本单元附带 AI 合成的英式英语配音，可逐段重播。'
        : deviceNarrationAvailable() ? '先盲听，提交后可听写和跟读。本单元由设备朗读。'
        : '本单元需要设备朗读。可选择内置配音单元，也可使用文字精读。';
    const unitLabel = (u, i) => u.setTitle
      ? `${esc(u.setTitle)} · 第 ${u.setPart} ${reading ? '篇' : '部分'}`
      : reading ? `Passage ${i + 1}` : `Part ${u.part} · 第 ${i + 1} 套`;
    return `<div class="page-header">
      <div>
        <div class="flex items-center gap-sm flex-wrap">
          <h1 class="page-title">${title}</h1>
          <span class="badge badge-navy">${state.assisted ? '辅助学习' : state.label}</span>
          ${review ? `<span class="text-sm text-muted">原卷第 ${number(questions[0])} 题</span>` : ''}
        </div>
        <p class="page-subtitle">${subtitle}</p>
      </div>
      ${review
        ? '<button class="btn btn-secondary btn-sm" type="button" data-rx-home>返回首页</button>'
        : `<button class="btn btn-secondary btn-sm" type="button" id="${reading ? 'cd-toggle-cards-btn' : 'ls-toggle-selector'}" data-rx-picker aria-expanded="false">切换${reading ? '篇目' : '单元'} · ${units.length}</button>`}
    </div>` + narrationLinks(model, state) + seriesNavigation(model) + (review ? '' : `
      <div class="sim-selector-grid mb-md no-lookup rx-picker" hidden>
        ${units.map((u, i) => {
          const count = unitCount(model, u);
          return `<button type="button" class="sim-select-card${u.id === unit.id ? ' active' : ''}"
            data-rx-unit="${esc(u.id)}" ${reading ? 'data-read-pick' : 'data-ls-unit'}="${esc(u.id)}">
            <span class="flex items-center gap-xs flex-wrap">
              <span class="badge badge-navy">${unitLabel(u, i)}</span>
              ${u.transcript?.every(t => t.audio) ? '<span class="badge badge-outline">内置音频</span>' : ''}
              <span class="text-xs text-muted">${count ? `已练 ${count}/${u.questions.length} 题` : `${u.questions.length} 题`}</span>
            </span>
            <span class="font-bold text-sm">${esc(u.title)}</span>
            <span class="text-xs text-muted">${reading ? `${esc(u.topic)} · 建议 ${u.recommendedMinutes} 分钟` : `${u.transcript.length} 个语段`}</span>
          </button>`;
        }).join('')}
      </div>`);
  }

  function resultPanel(model, state) {
    if (!state.submitted) return '';
    const { questions, number } = model;
    const wrong = questions.filter(q => !checkQuestionAnswer(q, state.answers[q.id]));
    const count = questions.length - wrong.length;
    const first = questions.filter(q => !state.retried.has(q.id) && state.eligible.has(q.id));
    const firstCorrect = first.filter(q => checkQuestionAnswer(q, state.answers[q.id])).length;
    const repeated = state.eligible.size - first.length;
    const prior = questions.filter(q => state.retried.has(q.id) && model.firstResults.has(q.id));
    const priorCorrect = prior.filter(q => model.firstResults.get(q.id)).length;
    const details = state.assisted ? '已使用辅助材料，本轮仅供对照，不写入训练记录。' : [
      first.length ? `首答正确 ${firstCorrect}/${first.length}` : '',
      repeated ? `重练 ${repeated} 题，${prior.length === repeated ? '这些题首答正确 ' + priorCorrect + '/' + prior.length : '不改写首答'}` : '',
      state.pending.length ? `保留 ${state.pending.length} 题，未揭晓答案` : '',
      `用时 ${formatMMSS(state.seconds)}`
    ].filter(Boolean).join(' · ');
    return `<section id="rx-result" class="rx-result no-lookup" aria-live="polite">
      <div>
        <h2 class="card-title">本轮答对 ${count} / ${questions.length} 题</h2>
        <p class="text-sm text-secondary mt-xs">${details}</p>
        ${wrong.length ? `<div class="rx-misses"><span class="text-xs text-muted">复盘</span>
          ${wrong.map(q => `<button type="button" class="btn btn-secondary btn-sm" data-rx-jump="${esc(q.id)}">Q${number(q)} · ${gapText(state.answers[q.id]) ? typeNames[q.type] : '未答'}</button>`).join('')}
        </div>` : ''}
      </div>
      <div class="flex flex-wrap gap-xs">
        ${model.review ? '<button type="button" class="btn btn-primary btn-sm" data-rx-home>回首页继续复习</button>' : nextPart(model, state)}
        <button type="button" class="btn btn-secondary btn-sm" id="${model.reading ? 'cd-redo-btn' : 'ls-reset-exam-btn'}" data-rx-reset>${state.pending.length ? '继续余下 ' + state.pending.length + ' 题' : model.review ? '再练这题' : '重新练习'}</button>
      </div>
    </section>`;
  }

  function answerControls(model, state, q) {
    const { prefix, reading, number } = model;
    const value = state.answers[q.id] || '';
    const disabled = state.submitted ? ' disabled' : '';
    if (q.type === 'GAP') {
      return `<input type="text" class="input mt-sm no-lookup" data-${prefix}-gap="${esc(q.id)}"
        value="${esc(value)}" maxlength="96" autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off"
        aria-label="第 ${number(q)} 题答案" placeholder="${reading ? '填写原文中的词' : '按题干要求填写'}"${disabled}>`;
    }
    const judgement = q.type === 'TFNG';
    function optionButton(option, i, planCell = false) {
      const selected = value === option;
      const match = option.match(/^([A-F]|[ivx]+)\.\s+(.+)$/);
      const label = match ? match[1] : String.fromCharCode(65 + i);
      const body = match ? match[2] : option;
      const style = state.submitted
        ? (checkQuestionAnswer(q, option) ? ' correct' : selected ? ' wrong' : '')
        : (selected ? ' selected' : '');
      return `<button type="button" class="${judgement ? 'tfng-pill' : 'option-card'}${style}"${disabled}
        ${reading ? 'data-cd-choice' : 'data-ls-mcq'}="${esc(q.id)}" data-${prefix}-val="${esc(option)}" aria-pressed="${selected}">
        ${judgement || planCell ? esc(option) : `<span class="option-letter">${esc(label)}</span><span>${esc(body)}</span>`}
      </button>`;
    }
    if (q.usesPlan && model.unit.plan) {
      const plan = model.unit.plan;
      return `<figure class="rx-plan no-lookup">
        <figcaption><strong>${esc(plan.title)}</strong><span>上北下南，左西右东</span></figcaption>
        <div class="rx-plan-grid">
          ${plan.rows.flat().map(cell => {
            const index = q.options.indexOf('Site ' + cell);
            return index < 0 ? `<span>${esc(cell)}</span>` : optionButton(q.options[index], index, true);
          }).join('')}
        </div>
        <p class="text-xs text-muted">${state.submitted ? '按方位对照原文路线。' : '在示意图上选择一个地点。'}</p>
      </figure>`;
    }
    return `<div class="${judgement ? 'tfng-group' : 'option-list mt-sm'} no-lookup">
      ${q.options.map((option, i) => optionButton(option, i)).join('')}
    </div>`;
  }

  function answerReview(model, state, q) {
    const value = state.answers[q.id] || '';
    const correct = checkQuestionAnswer(q, value);
    const tip = !correct && q.type === 'GAP' ? gapFeedback(q, value) : '';
    const missing = q.type === 'TFNG' && q.answer === 'NOT GIVEN';
    let evidence;
    if (model.reading) {
      evidence = `<button type="button" class="btn btn-secondary btn-sm" data-cd-locate="${esc(q.id)}">
        ${missing ? '查看相关内容' : '定位原文依据'} · ${esc(q.locateParagraph)} 段</button>
        ${missing ? '<p class="text-sm text-secondary">原文只提供相关背景，无法据此证实或否定完整题干。</p>' : ''}`;
    } else {
      const from = q.evidenceTurns[0];
      const to = q.evidenceTurns.at(-1);
      const range = from === to ? from : `${from}–${to}`;
      evidence = `<div class="flex flex-wrap gap-xs">
          <button type="button" class="btn btn-primary btn-sm" data-ls-evidence="${esc(q.id)}">重听第 ${range} 段</button>
          <button type="button" class="btn btn-secondary btn-sm" data-ls-locate="${esc(q.id)}">对照原文</button>
          ${!state.assisted && (recordedNarrationAvailable(model.unit) || deviceNarrationAvailable())
            ? `<button type="button" class="btn btn-secondary btn-sm" data-ls-train="${esc(q.id)}">听写关键段</button>` : ''}
        </div>
        <p class="text-sm"><strong>易错点</strong>　${esc(q.trapNote)}</p>`;
    }
    return `<div class="rx-review">
      <p class="text-sm no-lookup">你的答案　<strong class="${correct ? 'rx-correct' : 'rx-wrong'}">${esc(value.trim() || '未答')}</strong></p>
      ${correct ? '' : `<p class="text-sm no-lookup">参考答案　<strong class="rx-correct">${esc(q.answer)}</strong></p>`}
      ${tip ? `<p class="text-sm rx-wrong">${esc(tip)}</p>` : ''}
      <blockquote lang="en" class="rx-quote">${esc(q.evidenceQuote)}</blockquote>
      ${evidence}
      <div class="rx-explanation text-sm text-secondary">${renderMd(q.explanationZh)}</div>
    </div>`;
  }

  function questionPanel(model, state) {
    const { questions, prefix, number, reading, review } = model;
    const selectedCount = answerCount(model, state);
    return `<div class="rx-question-head no-lookup">
        <strong class="text-sm">${review ? '只练这道题' : '答题卡'}</strong>
        ${reading ? '<button type="button" class="btn btn-secondary btn-sm rx-mobile-only" data-rx-reading>回到原文</button>' : ''}
        ${review ? '' : `<div class="flex flex-wrap gap-xs">
          ${questions.map(q => {
            const value = state.answers[q.id];
            const cls = state.submitted ? (checkQuestionAnswer(q, value) ? ' rx-correct' : ' rx-wrong') : gapText(value) ? ' answered' : '';
            return `<button class="q-nav-dot${cls}" type="button" data-rx-jump="${esc(q.id)}"
              aria-label="前往第 ${number(q)} 题">${number(q)}</button>`;
          }).join('')}
        </div>`}
      </div>
      ${questions.map(q => {
        const value = state.answers[q.id];
        const correct = state.submitted && checkQuestionAnswer(q, value);
        const graded = state.submitted ? (correct ? ' is-correct' : ' is-wrong') : '';
        const mode = state.assisted ? '辅助' : state.submitted && !state.eligible.has(q.id)
          ? '未计入' : state.retried.has(q.id) ? '重练' : '首答';
        return `<section id="${prefix}-qcard-${esc(q.id)}" class="cd-question-card${graded}">
          <div class="flex items-center gap-xs flex-wrap mb-xs no-lookup">
            <span class="badge badge-navy">Q${number(q)}</span>
            <span class="text-xs text-muted">${typeNames[q.type]} · <span class="rx-question-mode">${mode}</span></span>
            ${state.submitted ? `<span class="badge ${correct ? 'badge-emerald' : 'badge-rose'}">${correct ? '正确' : gapText(value) ? '错误' : '未答'}</span>` : ''}
          </div>
          <p class="rx-prompt" lang="en">${esc(q.prompt)}</p>
          ${answerControls(model, state, q)}
          ${state.submitted ? answerReview(model, state, q) : ''}
        </section>`;
      }).join('')}
      ${state.submitted ? '' : `<button type="button" class="btn btn-primary rx-submit" data-rx-submit
        id="${reading ? 'cd-bottom-submit-btn' : 'ls-submit-btn'}">提交并核对 <span data-rx-count>${selectedCount}/${questions.length}</span></button>`}`;
  }

  function bindExercise(container, model, state, submit, reset) {
    const { prefix, reading, unit, questions } = model;
    const all = (selector, fn) => container.querySelectorAll(selector).forEach(fn);
    all('[data-rx-home]', btn => { btn.onclick = () => App.navigate('dashboard'); });
    all('[data-rx-picker]', btn => {
      btn.onclick = () => {
        const list = container.querySelector('.rx-picker');
        list.hidden = !list.hidden;
        btn.setAttribute('aria-expanded', String(!list.hidden));
      };
    });
    function changeUnit(id, resume = false) {
      if (unit.id === id) return false;
      if (!state.submitted && answerCount(model, state) &&
          !window.confirm('切换后会清空这次尚未提交的答案。确定切换吗？')) return false;
      App.navigate(model.skill, resume ? { unitId: id, remaining: 1 } : { unitId: id });
      return true;
    }
    all('[data-rx-unit]', btn => {
      btn.onclick = () => changeUnit(btn.getAttribute('data-rx-unit'), btn.hasAttribute('data-rx-resume'));
    });
    all('#cd-passage-quick-select', sel => {
      sel.onchange = () => { if (!changeUnit(sel.value)) sel.value = unit.id; };
    });
    all('[data-rx-reset]', btn => { btn.onclick = reset; });
    all('[data-rx-submit]', btn => { btn.onclick = () => submitAttempt(model, state, submit); });
    all('[data-rx-jump]', btn => {
      btn.onclick = () => scrollToBlock(prefix + '-qcard-' + btn.getAttribute('data-rx-jump'));
    });
    all('[data-rx-reading]', btn => { btn.onclick = () => scrollToBlock('cd-reading-left'); });

    // Update only the changed card so choosing an option never resets either pane's scroll.
    function update(id, value) {
      if (state.submitted) return;
      state.answers[id] = value;
      all(`[data-rx-jump="${id}"]`, dot => dot.classList.toggle('answered', Boolean(value.trim())));
      const label = `${answerCount(model, state)}/${questions.length}`;
      all('[data-rx-count]', el => { el.textContent = label; });
    }
    const choice = reading ? 'data-cd-choice' : 'data-ls-mcq';
    all(`[${choice}]`, btn => {
      btn.onclick = () => {
        if (state.submitted) return;
        const id = btn.getAttribute(choice);
        update(id, btn.getAttribute('data-' + prefix + '-val'));
        all(`[${choice}="${id}"]`, opt => {
          opt.classList.toggle('selected', opt === btn);
          opt.setAttribute('aria-pressed', String(opt === btn));
        });
      };
    });
    all(`[data-${prefix}-gap]`, input => {
      input.oninput = () => update(input.getAttribute('data-' + prefix + '-gap'), input.value);
    });
  }


  function setupReading(container, model) {
    const { unit, units, number, review } = model;
    const sizes = [15, 17, 19];
    const limit = (Number(unit.recommendedMinutes) || 20) * 60;
    const byId = id => document.getElementById(id);
    let state;
    let timer;
    let font = 1;

    function stopTimer() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    App.registerCleanup(() => {
      stopTimer();
      App.stopSpeaking();
    });

    function reset() {
      const restarting = Boolean(state);
      stopTimer();
      App.stopSpeaking();
      state = Object.assign(newAttempt(model, state), {
        highlights: {}, notes: {}, evidence: null, bilingual: false, remaining: limit
      });
      render();
      if (restarting) scrollToBlock('cd-toolbar');
    }

    function updateClock() {
      const digits = byId('cd-timer-digits');
      digits.textContent = formatMMSS(state.remaining);
      digits.classList.toggle('urgent', state.remaining <= 180);
      byId('cd-timer-toggle').textContent = timer ? '暂停' : state.remaining === limit ? '计时' : '继续';
    }

    function toggleTimer() {
      if (timer) stopTimer();
      else {
        if (state.remaining <= 0) state.remaining = limit;
        const deadline = Date.now() + state.remaining * 1000;
        timer = setInterval(() => {
          const last = state.remaining;
          state.remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
          if (!state.remaining) {
            stopTimer();
            App.toast('建议时间已到。你仍可继续作答或提交。', 'info');
          } else if (last > 180 && state.remaining <= 180) {
            App.toast('还剩 3 分钟，可检查未答题。', 'warning');
          }
          updateClock();
        }, 500);
      }
      updateClock();
    }

    function note(label) {
      const previous = state.notes[label] || '';
      App.openModal('记录 ' + label + ' 段的主旨', `
        <label for="cd-modal-note-input" class="text-sm text-secondary">这段讨论了什么？关键转折在哪里？</label>
        <textarea id="cd-modal-note-input" class="textarea mt-xs" maxlength="600">${esc(previous)}</textarea>`, {
        size: 'sm',
        footerHtml: '<button type="button" class="btn btn-secondary btn-sm" id="cd-note-clear">清空批注</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="cd-note-save">保存批注</button>',
        onOpen(body, footer) {
          const input = body.querySelector('textarea');
          input.focus();
          function save(text) {
            App.closeModal();
            if (model.isDisposed()) return;
            state.notes[label] = text;
            renderPassage();
          }
          footer.querySelector('#cd-note-save').onclick = () => save(input.value.trim());
          footer.querySelector('#cd-note-clear').onclick = () => save('');
        }
      });
    }

    function highlight() {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.rangeCount) {
        return App.toast('先在英文原文中选中要标记的词句。', 'info');
      }
      const range = selection.getRangeAt(0);
      const start = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
      const paragraph = start?.closest('.cd-para-en');
      if (!paragraph || !byId('cd-reading-left').contains(paragraph) || !paragraph.contains(range.endContainer)) {
        return App.toast('请在同一段英文原文中选词。', 'info');
      }
      const label = paragraph.closest('[data-para-label]').getAttribute('data-para-label');
      const text = selection.toString().trim();
      if (text.length < 2) return;
      const notes = state.highlights[label] ||= [];
      if (!notes.includes(text)) notes.push(text);
      selection.removeAllRanges();
      renderPassage();
    }

    function renderPassage() {
      const pane = byId('cd-reading-left');
      const evidence = state.evidence;
      pane.style.fontSize = sizes[font] + 'px';
      pane.innerHTML = `<div class="rx-passage-head">
          <p class="text-xs text-muted">${esc(unit.topic)}</p>
          <h2>${esc(unit.title)}</h2>
          <p class="text-xs text-muted no-lookup">${esc(unit.sourceAttribution || '')}</p>
        </div>
        ${unit.paragraphs.map(para => {
          const label = esc(para.label);
          const focused = evidence && evidence.locateParagraph === para.label;
          const annotation = state.notes[para.label];
          return `<article class="cd-para-block${focused ? ' evidence-focus' : ''}" id="cd-para-${label}" data-para-label="${label}">
            <div class="flex-between flex-wrap gap-xs mb-xs no-lookup">
              <span class="cd-para-badge">${label}</span>
              <div class="flex flex-wrap gap-xs">
                <button type="button" class="btn btn-ghost btn-sm" data-para-tts="${label}">朗读本段</button>
                <button type="button" class="btn btn-ghost btn-sm" data-para-note="${label}">${annotation ? '改批注' : '记段意'}</button>
              </div>
            </div>
            <div class="cd-para-en" lang="en">${buildReadingParagraphHtml(para.en,
              focused ? [evidence.evidenceQuote] : [], state.highlights[para.label])}</div>
            ${focused ? `<button type="button" class="btn btn-secondary btn-sm mt-sm" id="cd-back-question">回到第 ${number(evidence)} 题</button>` : ''}
            ${annotation ? `<div class="cd-para-note no-lookup">${esc(annotation)}</div>` : ''}
            ${state.bilingual && para.zh ? `<div class="cd-para-zh no-lookup">${esc(para.zh)}</div>` : ''}
          </article>`;
        }).join('')}`;
      enableSingleClickWordLookup(pane);
      pane.querySelectorAll('[data-para-tts]').forEach(btn => {
        const para = unit.paragraphs.find(p => p.label === btn.getAttribute('data-para-tts'));
        btn.onclick = () => App.speak(para.en);
      });
      pane.querySelectorAll('[data-para-note]').forEach(btn => {
        btn.onclick = () => note(btn.getAttribute('data-para-note'));
      });
      if (evidence) byId('cd-back-question').onclick = () => scrollToBlock('cd-qcard-' + evidence.id);
    }

    function paraphrases() {
      if (!state.submitted || state.pending.length || review || !unit.paraphraseTable?.length) return '';
      return `<details class="rx-paraphrases">
        <summary>同义替换复盘 · ${unit.paraphraseTable.length} 组</summary>
        ${unit.paraphraseTable.map((row, i) => `
          <div class="rx-paraphrase">
            <p><button type="button" class="tts-btn" data-pt-q="${i}">读题干</button> ${esc(row.inQuestion)}</p>
            <p><button type="button" class="tts-btn" data-pt-p="${i}">读原文</button> ${esc(row.inPassage)}</p>
            <p class="text-sm text-secondary">${esc(row.meaning)}</p>
          </div>`).join('')}
      </details>`;
    }

    function toggleTranslation() {
      if (!state.submitted && !state.assisted) {
        if (review || !window.confirm('开启译文会将本轮切换到辅助学习，之后隐藏译文也不会计入训练记录。确定开启吗？')) return;
        state.assisted = true;
        container.querySelector('.page-header .badge').textContent = '辅助学习';
        container.querySelectorAll('.rx-question-mode').forEach(el => { el.textContent = '辅助'; });
      }
      state.bilingual = !state.bilingual;
      byId('cd-bilingual-btn').textContent = state.bilingual ? '隐藏译文' : '对照译文';
      renderPassage();
    }

    function render() {
      const { questions } = model;
      container.innerHTML = `<div class="rx-workspace">
        ${picker(model, state)}
        ${resultPanel(model, state)}
        ${paraphrases()}
        <div class="cd-exam-toolbar no-lookup" id="cd-toolbar">
          ${review ? '' : `<select id="cd-passage-quick-select" aria-label="切换阅读篇目" class="select">
            ${units.map((u, i) => `<option value="${esc(u.id)}"${u === unit ? ' selected' : ''}>${i + 1} · ${esc(u.title)}</option>`).join('')}
          </select>`}
          ${state.submitted || review ? '' : `<div class="cd-timer-box">
            <span id="cd-timer-digits" class="cd-timer-digits"></span>
            <button type="button" class="btn btn-secondary btn-sm" id="cd-timer-toggle">计时</button>
            <button type="button" class="btn btn-ghost btn-sm" id="cd-timer-reset">重置</button>
          </div>`}
          <div class="flex flex-wrap gap-xs">
            <button type="button" class="btn btn-secondary btn-sm" id="cd-font-cycle-btn">字号 ${sizes[font]}</button>
            <button type="button" class="btn btn-secondary btn-sm" id="cd-highlight-btn">荧光笔</button>
            <button type="button" class="btn btn-ghost btn-sm" id="cd-clear-hl-btn">清标记</button>
            ${state.pending.length || (review && !state.submitted) ? '' : `<button type="button" class="btn btn-ghost btn-sm" id="cd-bilingual-btn">${state.bilingual ? '隐藏译文' : '对照译文'}</button>`}
          </div>
          ${state.submitted ? '' : `<button type="button" class="btn btn-emerald btn-sm" data-rx-submit id="cd-submit-btn">
            提交 <span data-rx-count>${answerCount(model, state)}/${questions.length}</span></button>`}
        </div>
        <div class="split-pane">
          <div class="split-left" id="cd-reading-left"></div>
          <div class="split-right" id="cd-reading-right">${questionPanel(model, state)}</div>
        </div>
      </div>`;
      renderPassage();
      bindExercise(container, model, state, () => {
        stopTimer();
        App.stopSpeaking();
        render();
      }, reset);
      if (byId('cd-timer-toggle')) {
        updateClock();
        byId('cd-timer-toggle').onclick = toggleTimer;
        byId('cd-timer-reset').onclick = () => {
          stopTimer();
          state.remaining = limit;
          updateClock();
        };
      }
      byId('cd-font-cycle-btn').onclick = ev => {
        font = (font + 1) % sizes.length;
        ev.currentTarget.textContent = '字号 ' + sizes[font];
        byId('cd-reading-left').style.fontSize = sizes[font] + 'px';
      };
      byId('cd-highlight-btn').onmousedown = ev => ev.preventDefault();
      byId('cd-highlight-btn').onclick = highlight;
      byId('cd-clear-hl-btn').onclick = () => {
        state.highlights = {};
        state.evidence = null;
        renderPassage();
      };
      if (byId('cd-bilingual-btn')) byId('cd-bilingual-btn').onclick = toggleTranslation;
      container.querySelectorAll('[data-cd-locate]').forEach(btn => {
        btn.onclick = () => {
          state.evidence = questions.find(q => q.id === btn.getAttribute('data-cd-locate'));
          renderPassage();
          scrollToBlock(byId('cd-active-evidence-mark') ? 'cd-active-evidence-mark' : 'cd-para-' + state.evidence.locateParagraph, 'center');
        };
      });
      container.querySelectorAll('[data-pt-q], [data-pt-p]').forEach(btn => {
        btn.onclick = () => {
          const key = btn.hasAttribute('data-pt-q') ? 'data-pt-q' : 'data-pt-p';
          const pair = unit.paraphraseTable[Number(btn.getAttribute(key))];
          App.speak((key === 'data-pt-q' ? pair.inQuestion : pair.inPassage).replace(/\.\.\./g, ', '));
        };
      });
    }

    reset();
  }

  function listeningTokens(text) {
    return Array.from(text.matchAll(/[\p{L}\d]+(?:['’][\p{L}\d]+)*/gu), match => ({
      key: gapText(match[0]), start: match.index, end: match.index + match[0].length, matched: false
    }));
  }

  // Align in spoken order. Missing one word should not make the rest of the sentence look wrong.
  function compareDictation(reference, attempt) {
    const original = listeningTokens(reference);
    const typed = listeningTokens(attempt);
    const common = Array.from({ length: original.length + 1 }, () => new Uint16Array(typed.length + 1));
    for (let i = original.length - 1; i >= 0; i--) {
      for (let j = typed.length - 1; j >= 0; j--) {
        common[i][j] = original[i].key === typed[j].key
          ? 1 + common[i + 1][j + 1]
          : Math.max(common[i + 1][j], common[i][j + 1]);
      }
    }
    for (let i = 0, j = 0; i < original.length && j < typed.length;) {
      if (original[i].key === typed[j].key) {
        original[i++].matched = true;
        typed[j++].matched = true;
      } else if (common[i + 1][j] >= common[i][j + 1]) i++;
      else j++;
    }
    function marked(text, tokens) {
      let from = 0, html = '';
      for (const token of tokens) {
        if (token.matched) continue;
        html += esc(text.slice(from, token.start)) + '<mark>' + esc(text.slice(token.start, token.end)) + '</mark>';
        from = token.end;
      }
      return html + esc(text.slice(from));
    }
    return {
      original: marked(reference, original),
      typed: marked(attempt, typed),
      aligned: common[0][0] === original.length && common[0][0] === typed.length
    };
  }

  /* 3. Listening and question-level evidence replay */
  function setupListening(container, model) {
    const { unit, review, questions, number } = model;
    const { transcript } = unit;
    // Data uses the one-based numbers a learner sees. Convert only at the array boundary.
    const first = review ? questions[0].evidenceTurns[0] : 1;
    const last = review ? questions[0].evidenceTurns.at(-1) : transcript.length;
    const byId = id => document.getElementById(id);
    const hasDeviceVoice = deviceNarrationAvailable();
    const hasRecording = recordedNarrationAvailable(unit);
    let useRecording = hasRecording;
    const speechAvailable = hasRecording || hasDeviceVoice;
    let state;
    let controller;
    let rate = 1;

    let runId = 0;
    // Keep original turn numbers throughout. Post-submit playback can contain gaps.
    const wholeUnit = transcript.map((_, i) => i + 1);
    const missed = q => !checkQuestionAnswer(q, state.answers[q.id]);
    const anchor = q => q.evidenceTurns.find(n => transcript[n - 1].en.includes(q.evidenceQuote)) || q.evidenceTurns[0];
    const isLimited = () => review || (state.submitted && !state.assisted && model.questions.length < unit.questions.length);

    function availableTurns() {
      const practice = state.practice;
      if (!isLimited() && (!practice.open || practice.scope === 'all')) return wholeUnit;
      const selected = practice.open && practice.scope === 'errors' ? model.questions.filter(missed) : model.questions;
      const related = new Set(selected.flatMap(q => q.evidenceTurns));
      return wholeUnit.filter(n => related.has(n));
    }

    function stop() {
      runId++;
      if (controller) controller.stop();
      controller = null;
      App.stopSpeaking();
      if (state) state.playing = 'stopped';
    }
    App.registerCleanup(stop);

    function reset() {
      const restarting = Boolean(state);
      stop();
      state = Object.assign(newAttempt(model, state), {
        layout: 'exam', current: first, playing: 'stopped', ended: false, focus: null,
        showEn: true, showZh: false, showSignal: false,
        practice: { open: false, scope: 'answered', drafts: new Map() }
      });
      render();
      if (restarting) scrollToBlock('ls-player');
    }

    function syncPlayer() {
      if (model.isDisposed()) return;
      const button = byId('ls-play-pause-btn');
      const turn = transcript[state.current - 1];
      const numbers = availableTurns();
      const index = numbers.indexOf(state.current);
      button.textContent = state.playing === 'playing' ? '暂停' : state.playing === 'paused' ? '继续播放'
        : state.practice.open ? '播放本段' : state.ended ? '从头播放' : isLimited() ? '播放片段' : '播放听力';
      if (byId('ls-short-play')) byId('ls-short-play').textContent = button.textContent;
      byId('ls-current-speaker').textContent = `${turn.speaker} · ${turn.accent || 'en-GB'}`;
      byId('ls-turn-counter').textContent = isLimited() || state.practice.open
        ? `第 ${state.current} 段 · ${index + 1}/${numbers.length}`
        : `第 ${state.current} 段 / ${numbers.length}`;
      const track = byId('ls-progress-track');
      track.value = index + 1;
      track.max = numbers.length;
      track.disabled = !speechAvailable || numbers.length < 2;
      track.setAttribute('aria-valuetext', '原文第 ' + state.current + ' 段');
      byId('ls-prev-turn-btn').disabled = !speechAvailable || index <= 0;
      byId('ls-next-turn-btn').disabled = !speechAvailable || index >= numbers.length - 1;
      container.querySelectorAll('[data-ls-turn]').forEach(row => {
        const active = Number(row.getAttribute('data-ls-turn')) === state.current;
        row.classList.toggle('active', active);
        // Follow speech in its own pane without moving the learner's question pane.
        if (active && state.playing === 'playing' && state.layout === 'split') {
          const pane = byId('ls-transcript-pane');
          const rowBox = row.getBoundingClientRect();
          const paneBox = pane.getBoundingClientRect();
          if (rowBox.top < paneBox.top || rowBox.bottom > paneBox.bottom) {
            pane.scrollTop += rowBox.top - paneBox.top - 12;
          }
        }
      });
    }

    function playRange(from, to = last) {
      if (model.isDisposed()) return;
      if (!speechAvailable) {
        App.toast('当前单元没有可用音源。可切换到内置配音单元或使用文字精读。', 'warning');
        return;
      }
      const numbers = availableTurns();
      const sequence = numbers.filter(n => n >= from && n <= (state.practice.open ? from : to));
      if (!sequence.length) return;
      stop();
      const id = runId;
      const currentRun = () => !model.isDisposed() && id === runId;
      const recorded = useRecording;
      const moved = state.current !== sequence[0];
      state.current = sequence[0];
      state.ended = false;
      if (state.practice.open && moved) renderPractice();
      let completed = 0;

      function fail() {
        if (!currentRun()) return;
        stop();
        state.ended = false;
        let message;
        if (recorded && hasDeviceVoice) {
          useRecording = false;
          message = '内置配音未能播放，已切到设备朗读，请再点播放。';
        } else if (!recorded && hasRecording) {
          useRecording = true;
          message = '设备朗读未能播放，已切到内置配音，请再点播放。';
        } else {
          message = recorded ? '配音加载失败。请重试或使用文字精读。'
            : '设备未能朗读。可以改练内置配音单元，或使用文字精读。';
        }
        if (byId('ls-source')) byId('ls-source').value = useRecording ? 'recorded' : 'device';
        syncPlayer();
        App.toast(message, 'warning');
      }

      const playSequence = recorded ? window.recordedSequence : App.speakSequence;
      const options = {
        onFailure: fail,
        rate, autoPlay: false,
        speakerOrder: [...new Set(transcript.map(turn => turn.speaker))],
        onSegmentStart(i) {
          if (!currentRun()) return;
          state.current = sequence[i];
          syncPlayer();
        },
        onSegmentEnd(i) {
          if (!currentRun()) return;
          completed++;
          if (state.practice.open) {
            practiceDraft().heard = true;
            updatePracticeCheck();
          } else if (!state.submitted) {
            state.heard.add(sequence[i]);
          }
        },
        onStateChange(snapshot) {
          if (!currentRun()) return;
          state.playing = snapshot.status;
          syncPlayer();
        },
        onComplete() {
          if (!currentRun()) return;
          if (!completed) {
            state.current = sequence[0];
            return fail();
          }
          state.playing = 'stopped';
          state.ended = sequence.at(-1) === numbers.at(-1);
          syncPlayer();
        }
      };
      try {
        controller = playSequence(sequence.map(n => transcript[n - 1]), options);
        controller.play(0);
      } catch (_) {
        fail();
      }
    }

    function practiceDraft() {
      const { drafts } = state.practice;
      if (!drafts.has(state.current)) drafts.set(state.current, { text: '', heard: false, checked: false });
      return drafts.get(state.current);
    }

    function practiceToggle() {
      if (!state.submitted || state.assisted || !speechAvailable) return '';
      return `<div class="rx-practice-toggle no-lookup">
        <button type="button" class="btn btn-primary btn-sm" id="ls-practice-toggle"
          aria-expanded="${state.practice.open}" aria-controls="ls-practice-panel">
          ${state.practice.open ? '收起听写，回到解析' : '逐段听写与跟读'}
        </button>
        <span class="text-xs text-muted">不改变答题成绩 · 听写只保留在当前页面</span>
      </div>`;
    }

    function togglePractice(question) {
      stop();
      const practice = state.practice;
      practice.open = !practice.open;
      state.ended = false;
      if (practice.open) {
        const focus = question || model.questions.find(missed) || model.questions[0];
        practice.returnTo = question?.id;
        practice.before = state.current;
        if (question || !practice.lastTurn) {
          practice.scope = missed(focus) && !model.questions.every(missed) ? 'errors' : 'answered';
          state.current = anchor(focus);
        } else {
          state.current = practice.lastTurn;
        }
      } else {
        practice.lastTurn = state.current;
        state.current = practice.before;
      }
      render();
      if (!practice.open && practice.returnTo) scrollToBlock('ls-qcard-' + practice.returnTo);
      else scrollToBlock('ls-practice-toggle');
    }

    function updatePracticeCheck() {
      const check = byId('ls-dictate-check');
      if (!check) return;
      const draft = practiceDraft();
      check.disabled = !draft.heard || !listeningTokens(draft.text).length;
      byId('ls-dictate-play').textContent = draft.heard ? '重听本段' : '听本段';
      byId('ls-dictate-status').textContent = !draft.heard
        ? '先完整听一遍本段。' : check.disabled ? '写下听到的英文，再核对原句。' : '可以核对了。';
    }

    function renderPractice() {
      const panel = byId('ls-practice-panel');
      if (!state.practice.open || !panel) return;
      const draft = practiceDraft();
      const turn = transcript[state.current - 1];
      const numbers = availableTurns();
      const position = numbers.indexOf(state.current);
      const count = numbers.filter(n => state.practice.drafts.get(n)?.checked).length;
      const result = draft.checked ? compareDictation(turn.en, draft.text) : null;
      const scopes = [['answered', '已答题相关']];
      if (model.questions.some(missed) && !model.questions.every(missed)) scopes.unshift(['errors', '错题相关']);
      if (!isLimited()) scopes.push(['all', '完整单元']);
      panel.innerHTML = `<div class="rx-practice-heading">
          <div>
            <h2 class="card-title">原文第 ${state.current} 段 · ${esc(turn.speaker)}</h2>
            <span class="text-xs text-muted">已核对 ${count} / ${numbers.length} 段</span>
          </div>
          ${scopes.length > 1 ? `<div class="flex flex-wrap gap-xs">
            ${scopes.map(([key, label]) => `<button type="button" data-ls-scope="${key}" aria-pressed="${key === state.practice.scope}"
              class="btn btn-sm ${key === state.practice.scope ? 'btn-primary' : 'btn-secondary'}">${label}</button>`).join('')}
          </div>` : ''}
        </div>
        ${result ? `<div aria-live="polite">
          <p class="text-sm">${result.aligned ? '词序和拼写一致。试着模仿说话人的停顿再读一遍。'
            : '原句标出了可能漏听、拼错或顺序不同的词。对照听写，重听这些位置。'}</p>
          <div class="rx-dictated">
            <strong class="text-xs text-muted">你的听写</strong>
            <p class="font-serif" lang="en">${result.typed}</p>
          </div>
          <div class="rx-original">
            <strong class="text-xs rx-correct">原句</strong>
            <p lang="en" class="font-serif">${result.original}</p>
          </div>
          <p class="text-sm text-secondary">${esc(turn.zh)}</p>
          <p class="text-xs text-muted">忽略大小写和句末标点。缩写、数字或同音词的不同写法可能显示为差异。</p>
          <div class="flex flex-wrap gap-xs">
            <button type="button" class="btn btn-primary btn-sm" id="ls-shadow">播放原句，跟读一遍</button>
            <button type="button" class="btn btn-secondary btn-sm" id="ls-dictate-reset">重新盲写</button>
          </div>
        </div>` : `<label for="ls-dictate-text" class="text-sm font-bold">听写本段</label>
          <textarea id="ls-dictate-text" class="textarea" lang="en" maxlength="1200" rows="5"
            autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"
            placeholder="写下你听到的英文。可以重听或调慢语速。">${esc(draft.text)}</textarea>
          <div class="flex items-center flex-wrap gap-xs">
            <button type="button" class="btn btn-secondary btn-sm" id="ls-dictate-play">${draft.heard ? '重听本段' : '听本段'}</button>
            <button type="button" class="btn btn-primary btn-sm" id="ls-dictate-check" disabled>核对原句</button>
            <span id="ls-dictate-status" class="text-sm text-muted" role="status"></span>
          </div>`}
        <div class="rx-practice-footer">
          <button type="button" class="btn btn-secondary btn-sm" id="ls-dictate-prev"${position === 0 ? ' disabled' : ''}>上一段</button>
          <span class="text-xs text-muted">${position + 1} / ${numbers.length}</span>
          <button type="button" class="btn btn-secondary btn-sm" id="ls-dictate-next">${position + 1 < numbers.length ? '下一段' : '回到解析'}</button>
        </div>`;

      function choose(n) {
        stop();
        state.current = n;
        state.ended = false;
        renderPractice();
        syncPlayer();
      }

      panel.querySelectorAll('[data-ls-scope]').forEach(btn => {
        btn.onclick = () => {
          state.practice.scope = btn.getAttribute('data-ls-scope');
          const turns = availableTurns();
          choose(turns.includes(state.current) ? state.current : turns[0]);
        };
      });
      function changeTurn(offset) {
        const target = numbers[position + offset];
        if (!target) return togglePractice();
        choose(target);
        scrollToBlock('ls-player');
      }
      byId('ls-dictate-prev').onclick = () => changeTurn(-1);
      byId('ls-dictate-next').onclick = () => changeTurn(1);
      if (result) {
        byId('ls-shadow').onclick = () => playRange(state.current, state.current);
        byId('ls-dictate-reset').onclick = () => {
          state.practice.drafts.delete(state.current);
          choose(state.current);
        };
      } else {
        const input = byId('ls-dictate-text');
        input.value = draft.text;
        input.oninput = () => {
          draft.text = input.value.slice(0, 1200);
          updatePracticeCheck();
        };
        byId('ls-dictate-play').onclick = () => playRange(state.current, state.current);
        byId('ls-dictate-check').onclick = () => {
          if (!draft.heard || !listeningTokens(draft.text).length) return;
          stop();
          draft.checked = true;
          renderPractice();
          syncPlayer();
        };
        updatePracticeCheck();
      }
    }

    function player() {
      const disabled = speechAvailable ? '' : ' disabled';
      const turns = availableTurns();
      return `<div class="audio-player-bar no-lookup" id="ls-player">
        <div class="rx-transport">
          <button type="button" class="btn btn-emerald btn-sm" id="ls-play-pause-btn"${disabled}>播放听力</button>
          <button type="button" class="btn btn-secondary btn-sm" id="ls-replay-turn-btn"${disabled}${state.practice.open ? ' hidden' : ''}>重听本段</button>
          <button type="button" class="btn btn-ghost btn-sm" id="ls-prev-turn-btn"${disabled}>上段</button>
          <button type="button" class="btn btn-ghost btn-sm" id="ls-next-turn-btn"${disabled}>下段</button>
          <button type="button" class="btn btn-ghost btn-sm" id="ls-stop-btn"${disabled}>停止</button>
        </div>
        <div class="rx-playhead">
          <div class="flex-between flex-wrap text-xs gap-xs">
            <span id="ls-current-speaker"></span>
            <span id="ls-turn-counter"></span>
          </div>
          <input type="range" min="1" max="${turns.length}" value="${turns.indexOf(state.current) + 1}" step="1" id="ls-progress-track"
            aria-label="选择播放语段"${turns.length < 2 || !speechAvailable ? ' disabled' : ''}>
        </div>
        <div class="flex flex-wrap items-center gap-xs">
          ${hasRecording && hasDeviceVoice ? '<select aria-label="听力音源" id="ls-source"><option value="recorded"' +
            (useRecording ? ' selected' : '') + '>内置配音</option><option value="device"' +
            (useRecording ? '' : ' selected') + '>设备朗读</option></select>'
            : hasRecording ? '<span class="rx-source">内置配音</span>' : ''}
          <span class="text-xs">语速</span>
          ${[0.8, 1, 1.25, 1.5].map(speed => `<button class="btn btn-sm ${rate === speed ? 'btn-secondary' : 'btn-ghost'}"
            type="button"${disabled} data-ls-rate="${speed}" aria-pressed="${rate === speed}">${speed}×</button>`).join('')}
        </div>
      </div>`;
    }

    function bindPlayer() {
      function selectSource(recording) {
        stop();
        useRecording = recording;
        if (byId('ls-source')) byId('ls-source').value = recording ? 'recorded' : 'device';
        syncPlayer();
      }
      const currentAudio = container.querySelector('[data-rx-current-audio]');
      if (currentAudio) currentAudio.onclick = () => {
        if (!useRecording) selectSource(true);
        scrollToBlock('ls-player');
        byId('ls-play-pause-btn').focus?.({ preventScroll: true });
      };
      if (byId('ls-source')) byId('ls-source').onchange = event => {
        selectSource(event.target.value === 'recorded');
      };
      byId('ls-play-pause-btn').onclick = () => {
        if (state.playing === 'playing') controller.pause();
        else if (state.playing === 'paused') controller.resume();
        else playRange(state.ended && !state.practice.open ? availableTurns()[0] : state.current);
      };
      byId('ls-replay-turn-btn').onclick = () => playRange(state.current, state.current);
      function step(offset) {
        const turns = availableTurns();
        const n = turns[turns.indexOf(state.current) + offset];
        if (n) playRange(n);
      }
      byId('ls-prev-turn-btn').onclick = () => step(-1);
      byId('ls-next-turn-btn').onclick = () => step(1);
      byId('ls-stop-btn').onclick = () => {
        stop();
        if (!state.practice.open) state.current = availableTurns()[0];
        state.ended = false;
        syncPlayer();
      };
      byId('ls-progress-track').onchange = e => playRange(availableTurns()[Number(e.currentTarget.value) - 1]);
      const speeds = container.querySelectorAll('[data-ls-rate]');
      speeds.forEach(btn => {
        btn.onclick = () => {
          rate = Number(btn.getAttribute('data-ls-rate'));
          speeds.forEach(other => {
            other.classList.toggle('btn-secondary', btn === other);
            other.classList.toggle('btn-ghost', btn !== other);
            other.setAttribute('aria-pressed', String(btn === other));
          });
          if (controller) controller.setRate(rate);
        };
      });
      syncPlayer();
    }

    function selectEvidence(q, play) {
      state.focus = q;
      const from = q.evidenceTurns[0];
      const to = q.evidenceTurns.at(-1);
      if (!play) {
        stop();
        state.current = anchor(q);
        state.ended = false;
        state.showEn = true;
        if (state.layout === 'exam') {
          state.layout = 'split';
          render();
        }
      }
      renderTranscript();
      if (play) playRange(from, to);
      else {
        syncPlayer();
        scrollToBlock('ls-turn-' + state.current, 'center');
      }
    }

    function renderTranscript() {
      const pane = byId('ls-transcript-pane');
      if (!pane || (!state.submitted && !state.assisted)) return;
      const visible = new Set(availableTurns());
      const toggles = [['showEn', 'en', '原文'], ['showZh', 'zh', '译文'], ['showSignal', 'sig', '提示']];
      pane.innerHTML = `<div class="flex-between flex-wrap gap-sm mb-sm no-lookup">
          <h2 class="card-title">逐段精听</h2>
          <div class="flex flex-wrap gap-xs">${toggles.map(([field, key, text]) =>
            `<button type="button" class="btn btn-sm ${state[field] ? 'btn-primary' : 'btn-secondary'}"
              aria-pressed="${state[field]}" id="ls-tog-${key}">${text}</button>`).join('')}
          </div>
        </div>
        <div class="transcript-list">${transcript.slice(first - 1, last).map((turn, i) => {
          const n = first + i;
          if (!visible.has(n)) return '';
          const selected = state.focus?.evidenceTurns.includes(n);
          const phrase = selected && state.focus.evidenceQuote;
          const keyTurn = phrase && turn.en.includes(phrase);
          const text = keyTurn
            ? esc(turn.en).replace(esc(phrase), () => `<mark class="cd-evidence-hl">${esc(phrase)}</mark>`)
            : esc(turn.en);
          return `<article id="ls-turn-${n}" data-ls-turn="${n}" class="transcript-item${selected ? ' rx-linked' : ''}${n === state.current ? ' active' : ''}">
            <div class="flex-between flex-wrap gap-xs mb-xs no-lookup">
              <strong class="text-xs">${n} · ${esc(turn.speaker)} (${esc(turn.accent)})</strong>
              <div class="flex flex-wrap gap-xs">
                <button type="button" class="tts-btn" data-ls-single="${n}">单段跟读</button>
                <button type="button" class="btn btn-ghost btn-sm" data-ls-seek="${n}">从此连播</button>
              </div>
            </div>
            ${state.showEn ? `<p lang="en" class="transcript-en font-serif">${text}</p>` : ''}
            ${state.showZh ? `<p class="text-sm mt-xs">${esc(turn.zh)}</p>` : ''}
            ${state.showSignal ? `<p class="rx-signal text-sm mt-xs no-lookup">${esc(turn.keySignal)}</p>` : ''}
            ${keyTurn ? `<button type="button" class="btn btn-secondary btn-sm mt-xs" data-ls-back>回到第 ${number(state.focus)} 题</button>` : ''}
          </article>`;
        }).join('')}</div>`;
      enableSingleClickWordLookup(pane);
      toggles.forEach(([field, key]) => {
        byId('ls-tog-' + key).onclick = () => {
          state[field] = !state[field];
          renderTranscript();
        };
      });
      pane.querySelectorAll('[data-ls-single]').forEach(btn => {
        btn.disabled = !speechAvailable;
        const n = Number(btn.getAttribute('data-ls-single'));
        btn.onclick = () => playRange(n, n);
      });
      pane.querySelectorAll('[data-ls-seek]').forEach(btn => {
        btn.disabled = !speechAvailable;
        btn.onclick = () => playRange(Number(btn.getAttribute('data-ls-seek')));
      });
      pane.querySelectorAll('[data-ls-turn]').forEach(row => {
        row.onclick = ev => {
          if (!speechAvailable || ev.target.closest('button, .transcript-en') || window.getSelection()?.toString().trim()) return;
          playRange(Number(row.getAttribute('data-ls-turn')));
        };
      });
      pane.querySelectorAll('[data-ls-back]').forEach(btn => {
        btn.onclick = () => {
          if (state.layout === 'transcript') {
            state.layout = 'split';
            render();
          }
          scrollToBlock('ls-qcard-' + state.focus.id);
        };
      });
    }

    function submit() {
      stop();
      state.layout = 'split';
      state.showEn = true;
      state.showSignal = true;
      state.focus = model.questions.find(q => !checkQuestionAnswer(q, state.answers[q.id])) || model.questions[0];
      state.current = state.focus.evidenceTurns[0];
      state.ended = false;
      render();
    }

    function showTextStudy() {
      if (!window.confirm('文字精读会展示原文和提示，本轮不计入听力记录。要继续吗？')) return;
      state.layout = 'split';
      state.assisted = true;
      render();
    }

    function render() {
      if (state.practice.open) {
        observer?.disconnect();
        // Replace the review panes entirely so neither text nor answers are visible while writing.
        container.innerHTML = `<div class="rx-workspace">
          ${practiceToggle()}
          ${player()}
          <section class="rx-practice-panel no-lookup" id="ls-practice-panel"></section>
        </div>`;
        byId('ls-practice-toggle').onclick = () => togglePractice();
        bindPlayer();
        renderPractice();
        return;
      }
      const unlocked = state.submitted || state.assisted;
      const split = state.layout === 'split';
      const layouts = [['split', '双栏'], ['exam', '题目'], ['transcript', '逐段精听']];
      container.innerHTML = `<div class="rx-workspace">
        ${picker(model, state)}
        <h2 class="card-title mb-sm">Part ${unit.part} · ${esc(unit.title)}</h2>
        ${resultPanel(model, state)}
        ${practiceToggle()}
        <section id="ls-practice-panel" hidden></section>
        ${player()}
        <div class="rx-mode-row no-lookup">
          ${unlocked
            ? `<p class="text-sm text-secondary">${isLimited() ? '只展示已答题对应的原文片段。' : esc(unit.scenario)}</p>
               <div class="flex flex-wrap gap-xs">${layouts.map(([key, name]) => `
                 <button type="button" data-ls-layout="${key}" aria-pressed="${state.layout === key}"
                   class="btn btn-sm ${state.layout === key ? 'btn-primary' : 'btn-secondary'}">${name}</button>`).join('')}
               </div>`
            : `<p class="text-sm text-secondary">${speechAvailable
              ? '盲听中。提交后可重听每题的关键语段。只有完成相关语段播放并作答的题才会计入记录。'
              : '当前浏览器无法合成语音。可以先做文字精读，本轮不计听力记录。'}</p>
              <button type="button" class="btn btn-secondary btn-sm" id="ls-study">文字精读（不计分）</button>`}
        </div>
        <div class="${split ? 'split-pane' : 'rx-single'}">
          ${state.layout === 'transcript' ? '' : `<div class="${split ? 'split-right' : 'card card-body'}" id="ls-exam-pane">${questionPanel(model, state)}</div>`}
          ${unlocked && state.layout !== 'exam' ? `<div id="ls-transcript-pane" class="${split ? 'split-left' : 'card card-body'}"></div>` : ''}
        </div>
        ${speechAvailable ? `<div class="rx-player-shortcuts no-lookup" hidden>
          <button type="button" class="btn btn-primary btn-sm" id="ls-short-play">播放听力</button>
          <button type="button" class="btn btn-secondary btn-sm" id="ls-short-repeat">重听本段</button>
          <button type="button" class="btn btn-ghost btn-sm" id="ls-short-top">播放器</button>
        </div>` : ''}
        <p class="text-xs text-muted mt-md">${esc(unit.sourceAttribution || '')}</p>
      </div>`;
      bindExercise(container, model, state, submit, reset);
      renderTranscript();
      bindPlayer();
      if (!speechAvailable) {
        if (byId('ls-submit-btn') && !state.assisted) byId('ls-submit-btn').disabled = true;
        container.querySelectorAll('[data-ls-evidence]').forEach(btn => { btn.disabled = true; });
      }
      if (byId('ls-study')) byId('ls-study').onclick = showTextStudy;
      if (byId('ls-practice-toggle')) byId('ls-practice-toggle').onclick = () => togglePractice();
      container.querySelectorAll('[data-ls-train]').forEach(btn => {
        btn.onclick = () => togglePractice(model.questions.find(q => q.id === btn.getAttribute('data-ls-train')));
      });
      container.querySelectorAll('[data-ls-layout]').forEach(btn => {
        btn.onclick = () => {
          state.layout = btn.getAttribute('data-ls-layout');
          render();
        };
      });
      ['data-ls-evidence', 'data-ls-locate'].forEach(action => {
        container.querySelectorAll('[' + action + ']').forEach(btn => {
          btn.onclick = () => {
            const question = model.questions.find(q => q.id === btn.getAttribute(action));
            selectEvidence(question, action === 'data-ls-evidence');
          };
        });
      });
      bindShortcuts();
    }

    let observer;
    App.registerCleanup(() => observer?.disconnect());

    function bindShortcuts() {
      observer?.disconnect();
      const shortcuts = container.querySelector('.rx-player-shortcuts');
      if (!shortcuts || !window.IntersectionObserver) return;
      byId('ls-short-play').onclick = () => byId('ls-play-pause-btn').click();
      byId('ls-short-repeat').onclick = () => byId('ls-replay-turn-btn').click();
      byId('ls-short-top').onclick = () => scrollToBlock('ls-player');
      observer = new window.IntersectionObserver(([entry]) => {
        shortcuts.hidden = entry.isIntersecting || entry.boundingClientRect.top > 0;
      }, { rootMargin: '-96px 0px 0px' });
      observer.observe(byId('ls-player'));
    }

    reset();

  }

  /* ========================================================================
     4A. Task 1 Pure-SVG Visual Chart, Process & Spatial Map Renderer
     ======================================================================== */

  const CHART_PALETTE = ['#2563eb', '#d97706', '#059669', '#e11d48', '#7c3aed', '#0891b2'];

  function normalizeChartSeries(chartData) {
    const cd = chartData || {};
    const labels =
      (Array.isArray(cd.labels) && cd.labels) ||
      (Array.isArray(cd.categories) && cd.categories) ||
      (Array.isArray(cd.years) && cd.years) ||
      (Array.isArray(cd.xLabels) && cd.xLabels) ||
      (Array.isArray(cd.xAxis) && cd.xAxis) ||
      [];

    let rawSeries =
      (Array.isArray(cd.series) && cd.series) ||
      (Array.isArray(cd.datasets) && cd.datasets) ||
      [];

    if (!rawSeries.length && Array.isArray(cd.values)) {
      rawSeries = [{ name: cd.seriesName || cd.unit || 'Data', data: cd.values }];
    } else if (!rawSeries.length && Array.isArray(cd.data) && typeof cd.data[0] === 'number') {
      rawSeries = [{ name: cd.seriesName || cd.unit || 'Data', data: cd.data }];
    } else if (!rawSeries.length && Array.isArray(cd.data) && cd.data[0] && typeof cd.data[0] === 'object') {
      // Handle [{ label: '2000', UK: 12, US: 18 }, ...]
      const first = cd.data[0];
      const labelKey = ['label', 'year', 'category', 'name', 'x'].find(function (k) { return k in first; });
      const extractedLabels = labelKey ? cd.data.map(function (r) { return r[labelKey]; }) : labels;
      const valKeys = Object.keys(first).filter(function (k) { return k !== labelKey && typeof first[k] === 'number'; });
      return {
        labels: extractedLabels,
        series: valKeys.map(function (vk, i) {
          return {
            name: vk,
            color: CHART_PALETTE[i % CHART_PALETTE.length],
            values: cd.data.map(function (r) { return Number(r[vk]) || 0; })
          };
        })
      };
    }

    const series = rawSeries.map(function (s, idx) {
      const vals = Array.isArray(s.data) ? s.data : (Array.isArray(s.values) ? s.values : []);
      return {
        name: s.name || s.label || ('Series ' + (idx + 1)),
        color: s.color || CHART_PALETTE[idx % CHART_PALETTE.length],
        values: vals.map(function (v) { return Number(v) || 0; })
      };
    });

    return { labels: labels.map(String), series: series };
  }

  function computeNiceScale(allValues) {
    const nums = allValues.filter(function (v) { return Number.isFinite(v); });
    const rawMax = nums.length ? Math.max.apply(null, nums.concat([0])) : 100;
    const rawMin = nums.length ? Math.min.apply(null, nums.concat([0])) : 0;
    const minVal = rawMin < 0 ? Math.floor(rawMin / 10) * 10 : 0;
    if (rawMax <= 0) return { min: minVal, max: 10, step: 2 };
    const roughStep = (rawMax - minVal) / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(roughStep, 0.1))));
    const norm = roughStep / mag;
    let step = mag;
    if (norm > 5) step = 10 * mag;
    else if (norm > 2.5) step = 5 * mag;
    else if (norm > 2) step = 2.5 * mag;
    else if (norm > 1) step = 2 * mag;
    const maxVal = Math.ceil(rawMax / step) * step;
    return { min: minVal, max: Math.max(maxVal, minVal + step), step: step };
  }

  function renderSvgLineChart(cd) {
    const norm = normalizeChartSeries(cd);
    const labels = norm.labels;
    const series = norm.series;
    if (!series.length || !labels.length) {
      return '<div class="text-xs text-muted">折线图数据为空</div>';
    }

    const allVals = [];
    series.forEach(function (s) { s.values.forEach(function (v) { allVals.push(v); }); });
    const scale = computeNiceScale(allVals);

    const W = 680;
    const H = 310;
    const padL = 56;
    const padR = 26;
    const padT = 26;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    function xAt(i) {
      if (labels.length <= 1) return padL + plotW / 2;
      return padL + (i / (labels.length - 1)) * plotW;
    }

    function yAt(val) {
      const ratio = (val - scale.min) / Math.max(1e-6, scale.max - scale.min);
      return padT + plotH - ratio * plotH;
    }

    const gridLines = [];
    for (let tick = scale.min; tick <= scale.max + 1e-6; tick += scale.step) {
      const y = yAt(tick).toFixed(1);
      const disp = Number.isInteger(tick) ? tick : Number(tick.toFixed(1));
      gridLines.push(
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--border-color)" stroke-dasharray="4 3" stroke-width="1" />' +
        '<text x="' + (padL - 8) + '" y="' + (Number(y) + 4) + '" text-anchor="end" font-size="11.5" fill="var(--text-muted)">' + esc(disp) + '</text>'
      );
    }

    const xLabelsSvg = labels.map(function (lbl, idx) {
      const x = xAt(idx).toFixed(1);
      return (
        '<line x1="' + x + '" y1="' + (padT + plotH) + '" x2="' + x + '" y2="' + (padT + plotH + 5) + '" stroke="var(--border-strong)" />' +
        '<text x="' + x + '" y="' + (padT + plotH + 21) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--text-secondary)">' + esc(lbl) + '</text>'
      );
    }).join('');

    const linesSvg = series.map(function (s) {
      const pts = [];
      const dots = [];
      s.values.forEach(function (v, idx) {
        if (idx >= labels.length) return;
        const px = xAt(idx).toFixed(1);
        const py = yAt(v).toFixed(1);
        pts.push(px + ',' + py);
        dots.push(
          '<g>' +
            '<circle cx="' + px + '" cy="' + py + '" r="4.5" fill="' + esc(s.color) + '" stroke="var(--bg-surface)" stroke-width="2">' +
              '<title>' + esc(s.name + ' (' + labels[idx] + '): ' + v) + '</title>' +
            '</circle>' +
            '<text x="' + px + '" y="' + (Number(py) - 8) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + esc(s.color) + '">' + esc(v) + '</text>' +
          '</g>'
        );
      });
      return (
        '<polyline fill="none" stroke="' + esc(s.color) + '" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" points="' + pts.join(' ') + '" />' +
        dots.join('')
      );
    }).join('');

    const unitText = cd.unit || cd.yUnit || cd.yLabel || cd.yAxisLabel || '';
    const legendHtml =
      '<div class="sim-chart-legend">' +
        series.map(function (s) {
          return '<span><span class="sim-legend-dot" style="background:' + esc(s.color) + ';border-radius:50%;"></span>' + esc(s.name) + '</span>';
        }).join('') +
      '</div>';

    return (
      (unitText ? '<div class="text-xs text-muted mb-xs">单位 (Unit): <strong>' + esc(unitText) + '</strong></div>' : '') +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;" role="img" aria-label="Task 1 Line Chart">' +
        gridLines.join('') +
        '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (padT + plotH) + '" stroke="var(--border-strong)" stroke-width="1.5" />' +
        '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="var(--border-strong)" stroke-width="1.5" />' +
        xLabelsSvg +
        linesSvg +
      '</svg>' +
      legendHtml
    );
  }

  function renderSvgBarChart(cd) {
    const norm = normalizeChartSeries(cd);
    const labels = norm.labels;
    const series = norm.series;
    if (!series.length || !labels.length) {
      return '<div class="text-xs text-muted">柱状图数据为空</div>';
    }

    const allVals = [];
    series.forEach(function (s) { s.values.forEach(function (v) { allVals.push(v); }); });
    const scale = computeNiceScale(allVals);

    const W = 680;
    const H = 315;
    const padL = 56;
    const padR = 22;
    const padT = 26;
    const padB = 50;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    function yAt(val) {
      const ratio = (val - scale.min) / Math.max(1e-6, scale.max - scale.min);
      return padT + plotH - ratio * plotH;
    }

    const gridLines = [];
    for (let tick = scale.min; tick <= scale.max + 1e-6; tick += scale.step) {
      const y = yAt(tick).toFixed(1);
      const disp = Number.isInteger(tick) ? tick : Number(tick.toFixed(1));
      gridLines.push(
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--border-color)" stroke-dasharray="4 3" stroke-width="1" />' +
        '<text x="' + (padL - 8) + '" y="' + (Number(y) + 4) + '" text-anchor="end" font-size="11.5" fill="var(--text-muted)">' + esc(disp) + '</text>'
      );
    }

    const groupW = plotW / labels.length;
    const innerGroupW = groupW * 0.74;
    const barGap = series.length > 1 ? 3 : 0;
    const barW = Math.max(6, Math.min(44, (innerGroupW - barGap * (series.length - 1)) / series.length));
    const totalBarsW = barW * series.length + barGap * (series.length - 1);
    const baseLineY = yAt(Math.max(0, scale.min));

    const barsSvg = [];
    const xAxisSvg = [];

    labels.forEach(function (lbl, gIdx) {
      const groupCenterX = padL + gIdx * groupW + groupW / 2;
      const startX = groupCenterX - totalBarsW / 2;
      const shortLbl = lbl.length > 14 ? lbl.slice(0, 13) + '…' : lbl;

      xAxisSvg.push(
        '<text x="' + groupCenterX.toFixed(1) + '" y="' + (padT + plotH + 20) + '" text-anchor="middle" font-size="11.2" font-weight="600" fill="var(--text-secondary)">' +
          '<title>' + esc(lbl) + '</title>' + esc(shortLbl) +
        '</text>'
      );

      series.forEach(function (s, sIdx) {
        const val = Number(s.values[gIdx]) || 0;
        const bx = startX + sIdx * (barW + barGap);
        const topY = yAt(Math.max(0, val));
        const bh = Math.max(1.5, Math.abs(baseLineY - topY));
        barsSvg.push(
          '<g>' +
            '<rect x="' + bx.toFixed(1) + '" y="' + topY.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="3" fill="' + esc(s.color) + '">' +
              '<title>' + esc(s.name + ' (' + lbl + '): ' + val) + '</title>' +
            '</rect>' +
            '<text x="' + (bx + barW / 2).toFixed(1) + '" y="' + (topY - 5).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text-secondary)">' + esc(val) + '</text>' +
          '</g>'
        );
      });
    });

    const unitText = cd.unit || cd.yUnit || cd.yLabel || cd.yAxisLabel || '';
    const legendHtml =
      '<div class="sim-chart-legend">' +
        series.map(function (s) {
          return '<span><span class="sim-legend-dot" style="background:' + esc(s.color) + ';"></span>' + esc(s.name) + '</span>';
        }).join('') +
      '</div>';

    return (
      (unitText ? '<div class="text-xs text-muted mb-xs">单位 (Unit): <strong>' + esc(unitText) + '</strong></div>' : '') +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;" role="img" aria-label="Task 1 Bar Chart">' +
        gridLines.join('') +
        '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (padT + plotH) + '" stroke="var(--border-strong)" stroke-width="1.5" />' +
        '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="var(--border-strong)" stroke-width="1.5" />' +
        barsSvg.join('') +
        xAxisSvg.join('') +
      '</svg>' +
      legendHtml
    );
  }

  function renderSvgPieChart(cd) {
    const pies = Array.isArray(cd.pies) || Array.isArray(cd.charts)
      ? (cd.pies || cd.charts)
      : null;

    function buildSingleDonut(title, slices) {
      const total = slices.reduce(function (acc, s) { return acc + (Number(s.value) || 0); }, 0) || 1;
      let accAngle = -Math.PI / 2;
      const cx = 110;
      const cy = 110;
      const r = 82;
      const paths = slices.map(function (sl, idx) {
        const val = Math.max(0, Number(sl.value) || 0);
        const angle = (val / total) * Math.PI * 2;
        const endAngle = accAngle + angle;
        const x1 = cx + r * Math.cos(accAngle);
        const y1 = cy + r * Math.sin(accAngle);
        const x2 = cx + r * Math.cos(endAngle);
        const y2 = cy + r * Math.sin(endAngle);
        const largeArc = angle > Math.PI ? 1 : 0;
        const color = sl.color || CHART_PALETTE[idx % CHART_PALETTE.length];
        accAngle = endAngle;
        if (angle >= Math.PI * 1.999) {
          return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + esc(color) + '" />';
        }
        const d = 'M ' + cx + ' ' + cy + ' L ' + x1.toFixed(2) + ' ' + y1.toFixed(2) +
          ' A ' + r + ' ' + r + ' 0 ' + largeArc + ' 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2) + ' Z';
        return '<path d="' + d + '" fill="' + esc(color) + '" stroke="var(--bg-surface)" stroke-width="2"><title>' + esc(sl.label + ': ' + val + '%') + '</title></path>';
      }).join('');

      return (
        '<div style="text-align:center;">' +
          (title ? '<div class="font-bold text-sm mb-xs">' + esc(title) + '</div>' : '') +
          '<svg viewBox="0 0 220 220" style="width:190px;height:190px;margin:0 auto;display:block;">' +
            paths +
            '<circle cx="' + cx + '" cy="' + cy + '" r="36" fill="var(--bg-surface)" />' +
          '</svg>' +
          '<div class="flex flex-wrap justify-center gap-xs mt-xs text-xs">' +
            slices.map(function (sl, idx) {
              const color = sl.color || CHART_PALETTE[idx % CHART_PALETTE.length];
              return '<span class="badge badge-outline"><span class="sim-legend-dot" style="background:' + esc(color) + ';"></span>' + esc(sl.label) + ': <strong>' + esc(sl.value) + '%</strong></span>';
            }).join('') +
          '</div>' +
        '</div>'
      );
    }

    if (pies && pies.length) {
      return (
        '<div class="grid-2">' +
          pies.map(function (pObj) {
            const sls = (pObj.slices || pObj.segments || pObj.data || pObj.items || []).map(function (x) {
              return { label: x.label || x.name || x.category || '', value: x.value ?? x.percentage ?? x.share ?? 0, color: x.color };
            });
            return buildSingleDonut(pObj.title || pObj.year || pObj.name || '', sls);
          }).join('') +
        '</div>'
      );
    }

    const norm = normalizeChartSeries(cd);
    if (norm.series.length > 1 && norm.labels.length) {
      return (
        '<div class="grid-2">' +
          norm.series.map(function (s) {
            const sls = norm.labels.map(function (lbl, i) {
              return { label: lbl, value: s.values[i] || 0 };
            });
            return buildSingleDonut(s.name, sls);
          }).join('') +
        '</div>'
      );
    }

    const singleSlices = (cd.slices || cd.segments || cd.items || []).length
      ? (cd.slices || cd.segments || cd.items).map(function (x) {
          return { label: x.label || x.name || '', value: x.value ?? x.percentage ?? 0, color: x.color };
        })
      : norm.labels.map(function (lbl, i) {
          return { label: lbl, value: (norm.series[0] && norm.series[0].values[i]) || 0 };
        });

    return buildSingleDonut(cd.subtitle || '', singleSlices);
  }

  function renderAcademicTableChart(cd) {
    let headers = Array.isArray(cd.headers) ? cd.headers : (Array.isArray(cd.columns) ? cd.columns : []);
    let rows = Array.isArray(cd.rows) ? cd.rows : [];

    if (!rows.length && (cd.series || cd.datasets)) {
      const norm = normalizeChartSeries(cd);
      headers = [cd.categoryHeader || 'Category'].concat(norm.labels);
      rows = norm.series.map(function (s) {
        return [s.name].concat(s.values);
      });
    } else if (rows.length && !Array.isArray(rows[0]) && typeof rows[0] === 'object') {
      if (!headers.length) headers = Object.keys(rows[0]);
      rows = rows.map(function (rObj) {
        return headers.map(function (h) {
          const key = typeof h === 'object' ? (h.key || h.field || h.label) : h;
          return rObj[key] !== undefined ? rObj[key] : '';
        });
      });
      headers = headers.map(function (h) { return typeof h === 'object' ? (h.label || h.title || h.key) : h; });
    }

    const unitText = cd.unit || cd.note || '';
    return (
      (unitText ? '<div class="text-xs text-muted mb-xs">注 / 单位：<strong>' + esc(unitText) + '</strong></div>' : '') +
      '<div class="table-responsive" style="border:1px solid var(--border-color);border-radius:var(--radius-md);">' +
        '<table class="data-table">' +
          (headers.length
            ? '<thead><tr>' + headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead>'
            : '') +
          '<tbody>' +
            rows.map(function (r) {
              const cells = Array.isArray(r) ? r : [r];
              return '<tr>' + cells.map(function (c, cIdx) {
                return '<td' + (cIdx === 0 ? ' class="font-bold"' : ' class="font-mono"') + '>' + esc(c) + '</td>';
              }).join('') + '</tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
      '</div>'
    );
  }

  function renderProcessDiagram(cd) {
    const rawSteps =
      (Array.isArray(cd.steps) && cd.steps) ||
      (Array.isArray(cd.stages) && cd.stages) ||
      (Array.isArray(cd.nodes) && cd.nodes) ||
      (Array.isArray(cd.items) && cd.items) ||
      [];

    if (!rawSteps.length) {
      return '<div class="text-xs text-muted">流程图步骤加载中...</div>';
    }

    const isCyclic = Boolean(cd.isCyclic || cd.cyclic || cd.cycle || /closed[- ]loop/i.test(cd.title || ''));
    return (
      '<div class="flex-between flex-wrap gap-xs mb-xs">' +
        '<span class="badge badge-navy">工序总步数：' + rawSteps.length + ' Stages</span>' +
        '<span class="badge ' + (isCyclic ? 'badge-emerald' : 'badge-gold') + '">' +
          (isCyclic ? '闭环循环流程 (Cyclic Process)' : '线性生产/自然流程 (Linear Process)') +
        '</span>' +
      '</div>' +
      '<div class="process-flow-grid">' +
        rawSteps.map(function (st, idx) {
          const isStr = typeof st === 'string';
          const stepNum = (!isStr && (st.step || st.stageNumber || st.order)) || (idx + 1);
          const title = isStr ? ('Stage ' + stepNum) : (st.title || st.stage || st.name || st.label || ('Stage ' + stepNum));
          const desc = isStr ? st : (st.description || st.detail || st.details || st.en || st.text || '');
          const zh = !isStr ? (st.zh || st.noteZh || '') : '';
          const isLast = idx === rawSteps.length - 1;
          return (
            '<div class="process-step-card">' +
              '<div class="flex-between items-center">' +
                '<span class="badge badge-navy">Step ' + esc(stepNum) + '</span>' +
                '<span class="font-bold" style="color:var(--gold);font-size:15px;">' + (!isLast ? '→' : (isCyclic ? '↺' : '')) + '</span>' +
              '</div>' +
              '<div class="font-bold text-sm" style="color:var(--text-primary);">' + esc(title) + '</div>' +
              (desc ? '<div class="text-xs text-secondary" style="line-height:1.5;">' + esc(desc) + '</div>' : '') +
              (zh ? '<div class="text-xs text-muted">' + esc(zh) + '</div>' : '') +
            '</div>'
          );
        }).join('') +
      '</div>'
    );
  }

  function renderBeforeAfterMap(cd) {
    const COMPASS_SLOTS = [
      { key: 'NW', label: '西北 NW', aliases: ['nw', 'northwest', 'north-west', 'top-left'] },
      { key: 'N', label: '正北 N ↑', aliases: ['n', 'north', 'top', 'northern'] },
      { key: 'NE', label: '东北 NE', aliases: ['ne', 'northeast', 'north-east', 'top-right'] },
      { key: 'W', label: '正西 W', aliases: ['w', 'west', 'left', 'western'] },
      { key: 'C', label: '中心 Center', aliases: ['c', 'center', 'centre', 'central', 'middle', 'mid'] },
      { key: 'E', label: '正东 E', aliases: ['e', 'east', 'right', 'eastern'] },
      { key: 'SW', label: '西南 SW', aliases: ['sw', 'southwest', 'south-west', 'bottom-left'] },
      { key: 'S', label: '正南 S', aliases: ['s', 'south', 'bottom', 'southern'] },
      { key: 'SE', label: '东南 SE', aliases: ['se', 'southeast', 'south-east', 'bottom-right'] }
    ];

    const panels = Array.isArray(cd.maps) && cd.maps.length >= 2
      ? [cd.maps[0], cd.maps[1]]
      : [
          cd.before || cd.mapBefore || { title: cd.beforeYear || 'Before', zones: cd.zonesBefore || cd.beforeZones || cd.beforeFeatures || [] },
          cd.after || cd.mapAfter || { title: cd.afterYear || 'After (Present / Planned)', zones: cd.zonesAfter || cd.afterZones || cd.afterFeatures || [] }
        ];

    function normalizeMapCells(panelObj) {
      if (!panelObj) return COMPASS_SLOTS.map(function (s) { return { zone: s.label, text: '—', status: '' }; });
      if (Array.isArray(panelObj)) {
        panelObj = { zones: panelObj };
      }

      // Case A: 2D array grid [[c1, c2, c3], ...]
      if (Array.isArray(panelObj.grid) && Array.isArray(panelObj.grid[0])) {
        const flat = [];
        panelObj.grid.forEach(function (row, rIdx) {
          (Array.isArray(row) ? row : []).forEach(function (cell, cIdx) {
            const slotIdx = rIdx * 3 + cIdx;
            const slotLabel = COMPASS_SLOTS[slotIdx] ? COMPASS_SLOTS[slotIdx].label : ('Zone ' + (flat.length + 1));
            if (cell && typeof cell === 'object') {
              flat.push({
                zone: cell.zone || cell.position || slotLabel,
                text: cell.label || cell.name || cell.feature || cell.text || '',
                status: cell.status || (cell.changed ? 'changed' : (cell.isNew ? 'new' : ''))
              });
            } else {
              flat.push({ zone: slotLabel, text: String(cell || '—'), status: '' });
            }
          });
        });
        return flat;
      }

      const rawList =
        (Array.isArray(panelObj.zones) && panelObj.zones) ||
        (Array.isArray(panelObj.cells) && panelObj.cells) ||
        (Array.isArray(panelObj.features) && panelObj.features) ||
        (Array.isArray(panelObj.areas) && panelObj.areas) ||
        (Array.isArray(panelObj.items) && panelObj.items) ||
        (panelObj.zones && typeof panelObj.zones === 'object'
          ? Object.keys(panelObj.zones).map(function (k) { return { zone: k, label: panelObj.zones[k] }; })
          : []);

      // Try placing into 9 compass slots if compass keys exist
      const slotMap = {};
      let matchedCompass = 0;
      rawList.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        const posRaw = String(item.position || item.zone || item.direction || item.area || item.coord || '').trim().toLowerCase();
        const hitSlot = COMPASS_SLOTS.find(function (s) {
          return s.aliases.includes(posRaw);
        });
        if (hitSlot && !slotMap[hitSlot.key]) {
          matchedCompass++;
          slotMap[hitSlot.key] = {
            zone: hitSlot.label,
            text: item.label || item.feature || item.name || item.description || item.text || '',
            status: item.status || (item.isNew ? 'new' : (item.changed ? 'changed' : ''))
          };
        }
      });

      if (matchedCompass >= 3) {
        return COMPASS_SLOTS.map(function (s) {
          return slotMap[s.key] || { zone: s.label, text: '未标注', status: '' };
        });
      }

      // Generic fallback list of tiles
      return rawList.slice(0, 9).map(function (item, idx) {
        if (typeof item === 'string') {
          return { zone: COMPASS_SLOTS[idx] ? COMPASS_SLOTS[idx].label : ('Area ' + (idx + 1)), text: item, status: '' };
        }
        return {
          zone: item.position || item.zone || item.area || (COMPASS_SLOTS[idx] ? COMPASS_SLOTS[idx].label : ('Area ' + (idx + 1))),
          text: item.label || item.feature || item.name || item.description || item.text || '',
          status: item.status || (item.isNew ? 'new' : (item.changed ? 'changed' : ''))
        };
      });
    }

    const beforeCells = normalizeMapCells(panels[0]);
    const afterCells = normalizeMapCells(panels[1]);

    // Auto-highlight diffs between Before and After
    afterCells.forEach(function (ac, idx) {
      if (ac.status) return;
      const lowerTxt = String(ac.text || '').toLowerCase();
      if (lowerTxt.includes('unchanged') || lowerTxt.includes('保留未变')) {
        ac.status = '';
        return;
      }
      const bc = beforeCells[idx];
      if (bc && normalizeAnswerText(bc.text) !== normalizeAnswerText(ac.text)) {
        ac.status = 'changed';
      }
    });

    const beforeTitle = (panels[0] && (panels[0].title || panels[0].year || panels[0].label)) || cd.beforeTitle || 'Before (改造前)';
    const afterTitle = (panels[1] && (panels[1].title || panels[1].year || panels[1].label)) || cd.afterTitle || 'After (改造后)';
    const keyChanges = cd.keyChanges || cd.changes || cd.highlights || [];

    function renderPanelHtml(pTitle, cells, isAfter) {
      return (
        '<div class="map-panel-card">' +
          '<div class="flex-between items-center">' +
            '<span class="font-bold text-sm">' + esc(pTitle) + '</span>' +
            '<span class="badge ' + (isAfter ? 'badge-emerald' : 'badge-navy') + '">N ↑</span>' +
          '</div>' +
          '<div class="map-spatial-grid">' +
            cells.map(function (c) {
              const st = String(c.status || '').toLowerCase();
              const cls = 'map-zone-cell' +
                (st.includes('new') || st.includes('add') ? ' is-new'
                  : st.includes('rem') || st.includes('demolish') ? ' is-removed'
                  : st ? ' is-changed' : '');
              return (
                '<div class="' + cls + '">' +
                  '<div class="flex-between items-center text-muted" style="font-size:10.5px;font-weight:700;">' +
                    '<span>' + esc(c.zone) + '</span>' +
                    (isAfter && cls !== 'map-zone-cell' ? '<span style="color:var(--gold);">变迁</span>' : '') +
                  '</div>' +
                  '<div class="font-bold" style="font-size:12px;line-height:1.35;">' + esc(c.text) + '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="map-compare-grid">' +
        renderPanelHtml(beforeTitle, beforeCells, false) +
        renderPanelHtml(afterTitle, afterCells, true) +
      '</div>' +
      (Array.isArray(keyChanges) && keyChanges.length
        ? '<div class="mt-sm text-xs text-secondary" style="background:var(--gold-soft);border:1px solid var(--gold-border);border-radius:7px;padding:9px 12px;">' +
            '<strong>核心空间变迁采分点：</strong>' +
            keyChanges.map(function (ch) {
              return typeof ch === 'string' ? esc(ch) : esc(ch.change || ch.description || ch.en || '');
            }).join(' ； ') +
          '</div>'
        : '')
    );
  }

  function renderTask1ChartVisual(chartData, promptObj) {
    if (!chartData || typeof chartData !== 'object') return '';
    const rawType = String(chartData.type || (promptObj && promptObj.chartType) || 'bar').toLowerCase();
    const chartTitle = chartData.title || (promptObj && promptObj.chartTitle) || '';

    let inner = '';
    if (rawType.includes('line')) {
      inner = renderSvgLineChart(chartData);
    } else if (rawType.includes('pie') || rawType.includes('donut')) {
      inner = renderSvgPieChart(chartData);
    } else if (rawType.includes('table')) {
      inner = renderAcademicTableChart(chartData);
    } else if (rawType.includes('process') || rawType.includes('flow') || rawType.includes('diagram') || rawType.includes('cycle')) {
      inner = renderProcessDiagram(chartData);
    } else if (rawType.includes('map')) {
      inner = renderBeforeAfterMap(chartData);
    } else {
      inner = renderSvgBarChart(chartData);
    }

    return (
      '<div class="sim-chart-box no-lookup">' +
        (chartTitle ? '<div class="font-bold text-sm mb-xs" style="text-align:center;color:var(--navy);">' + esc(chartTitle) + '</div>' : '') +
        inner +
        (Array.isArray(chartData.series)
          ? '<details class="mt-xs"><summary>查看原始数值和单位</summary>' + renderAcademicTableChart(chartData) + '</details>'
          : '') +
      '</div>'
    );
  }

  /* ========================================================================
     4B. Writing 8.0 Studio & Speaking Simulator Normalization Helpers
     ======================================================================== */

  const DEMO_FALLBACK_ESSAYS = {
    task1_60: 'The chart shows the changes in energy consumption from 2000 to 2025. With the development of science and technology, more and more people need electricity in their daily life.\n\nIn 2000, coal and gas were a lot of percentage, at about 65%. Then in 2010, coal went down to 48%, and solar power went up from 4% to 12%. In 2025, solar and wind power became 42%, while coal dropped to 22%.\n\nIn a word, fossil fuels decreased and clean energy increased a lot during the period.',
    task1_85: 'The line graph compares the shifting proportions of national electricity generated from fossil fuels, nuclear power, and renewables over a twenty-five-year period between 2000 and 2025.\n\nOverall, it is immediately apparent that the energy landscape underwent a structural transition away from carbon-intensive coal toward renewable sources, whereas nuclear output remained broadly stable throughout the period.\n\nIn 2000, coal dominated power generation, accounting for 65% of total supply, while solar and wind energy constituted a negligible 4%. Over the subsequent decade, coal reliance declined steadily to 48%, coinciding with a threefold surge in renewable capacity to 12%.\n\nBetween 2015 and 2025, this divergence accelerated markedly. Renewable electricity soared to 42%, ultimately surpassing coal, which plummeted to an all-time low of 22%. By contrast, nuclear energy fluctuated within a narrow band of 18% to 21%, acting as a consistent baseload buffer.',
    task2_60: 'With the development of science and technology, more and more companies let workers work from home. Every coin has two sides. In my opinion, remote work has a lot of advantages and some problems.\n\nFirstly, working at home can save a lot of commuting time. There are many workers spend two hours on the subway every day, so staying at home makes them happy. Secondly, companies can save office rent money.\n\nHowever, working at home makes people feel lonely and lazy. Last but not least, team communication becomes slow. All in all, remote work is a double-edged sword and we should use it carefully.',
    task2_85: 'Driven by breakthroughs in cloud collaboration, remote and hybrid work arrangements have proliferated across knowledge-intensive industries. While detractors worry that physical dispersion erodes corporate cohesion, I contend that flexible telecommuting yields substantial socio-economic dividends, provided that organizations establish structured communication protocols.\n\nAdmittedly, poorly managed remote work can impair spontaneous mentorship and blur the boundary between professional obligations and domestic rest. Junior staff, in particular, may struggle to acquire tacit workplace skills when deprived of face-to-face observation. Nevertheless, this challenge stems primarily from outdated supervisory habits rather than remote work itself, and can be mitigated through scheduled hybrid anchor days.\n\nMore importantly, eliminating daily metropolitan commuting generates profound gains in both individual well-being and urban sustainability. Reclaiming up to ten hours per week from congested transit networks enables employees to allocate greater cognitive energy toward deep, uninterrupted problem-solving, thereby bolstering productivity. Simultaneously, reduced peak-hour vehicular traffic curtails carbon emissions and relieves pressure on overcrowded municipal infrastructure.\n\nOn balance, although remote working requires deliberate managerial adaptation, its capacity to enhance workforce autonomy and environmental resilience far outweighs its transitional drawbacks.'
  };

  function normalizeModelEssays(promptObj) {
    const p = promptObj || {};
    const raw = p.modelEssays || p.sampleEssays || p.essays || p.models || [];
    const list = [];

    function pushEssay(item, fallbackBand, fallbackLabel) {
      if (!item) return;
      if (typeof item === 'string') {
        list.push({
          band: fallbackBand || 7.0,
          label: fallbackLabel || ('Band ' + (fallbackBand || '7.0') + ' 范文'),
          text: item,
          critiqueZh: '',
          trNote: '',
          ccNote: '',
          lrNote: '',
          graNote: '',
          translationZh: ''
        });
        return;
      }
      const bandNum = Number(item.band || item.score || fallbackBand || 7.0);
      const fourDim = item.fourDimensionNotes || item.dimensions || item.rubricNotes || {};
      list.push({
        band: bandNum,
        label: item.label || item.title || fallbackLabel || ('Band ' + bandNum.toFixed(1) + (bandNum >= 8 ? ' 示例' : bandNum >= 7 ? ' 进阶高分版' : ' 基础达标版')),
        text: item.text || item.essay || item.content || item.english || '',
        translationZh: item.translationZh || item.zh || item.chinese || '',
        critiqueZh: item.critiqueZh || item.examinerCritiqueZh || item.commentaryZh || item.analysisZh || item.comment || '',
        trNote: item.trNote || item.taNote || fourDim.tr || fourDim.ta || '',
        ccNote: item.ccNote || fourDim.cc || '',
        lrNote: item.lrNote || fourDim.lr || '',
        graNote: item.graNote || fourDim.gra || ''
      });
    }

    if (Array.isArray(raw)) {
      raw.forEach(function (it) { pushEssay(it); });
    } else if (raw && typeof raw === 'object') {
      const keyOrder = [
        ['band6', 6.0, '基础稿 · 6.0'],
        ['band60', 6.0, '基础稿 · 6.0'],
        ['basic', 6.0, '基础稿 · 6.0'],
        ['band7', 7.0, '对照稿 · 7.0'],
        ['band70', 7.0, '对照稿 · 7.0'],
        ['band75', 7.5, '对照稿 · 7.5'],
        ['intermediate', 7.5, '对照稿 · 7.5'],
        ['band8', 8.0, '进阶稿 · 8.0'],
        ['band80', 8.0, '进阶稿 · 8.0'],
        ['band85', 8.5, '进阶稿 · 8.5'],
        ['advanced', 8.5, '进阶稿 · 8.5']
      ];
      const usedKeys = new Set();
      keyOrder.forEach(function (entry) {
        if (raw[entry[0]]) {
          usedKeys.add(entry[0]);
          pushEssay(raw[entry[0]], entry[1], entry[2]);
        }
      });
      Object.keys(raw).forEach(function (k) {
        if (!usedKeys.has(k)) pushEssay(raw[k], 7.5, k);
      });
    }

    list.sort(function (a, b) { return a.band - b.band; });
    return list.filter(function (e) { return e.text; });
  }

  function buildAnnotatedEssayHtml(rawText, upgradeSuggestions) {
    const text = String(rawText || '');
    const list = Array.isArray(upgradeSuggestions) ? upgradeSuggestions.slice() : [];
    if (!list.length) {
      return '<div class="font-serif" style="white-space:pre-line;font-size:15px;line-height:1.8;">' + esc(text) + '</div>';
    }
    list.sort(function (a, b) { return (a.index || 0) - (b.index || 0); });
    const out = [];
    let cursor = 0;
    list.forEach(function (u) {
      const start = Number(u.index);
      const len = Number(u.length) || (u.matchedText ? u.matchedText.length : 0);
      if (!Number.isFinite(start) || start < cursor || len <= 0 || start + len > text.length) return;
      if (start > cursor) {
        out.push(esc(text.slice(cursor, start)));
      }
      const tip = (Array.isArray(u.replacements) ? u.replacements.join(' / ') : '') + (u.explanation ? ' — ' + u.explanation : '');
      out.push('<span class="chinglish-mark" title="建议升格为: ' + esc(tip) + '">' + esc(text.slice(start, start + len)) + '</span>');
      cursor = start + len;
    });
    if (cursor < text.length) {
      out.push(esc(text.slice(cursor)));
    }
    return '<div class="font-serif" style="white-space:pre-line;font-size:15px;line-height:1.8;">' + out.join('') + '</div>';
  }

  function writingKey(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // Compare complete sentences. Reordering a sentence does not mark its
  // contents as rewritten. All supplied text is escaped before highlighting.
  function renderDraftDiff(before, after) {
    function split(text) {
      return text.split(/(?<=[.!?])(?=\s)|(?=\n)/).filter(Boolean);
    }
    function compare(left, right, tag) {
      const counts = new Map();
      for (const sentence of right) {
        const key = sentence.trim();
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      return left.map(sentence => {
        const key = sentence.trim();
        if (counts.get(key)) {
          counts.set(key, counts.get(key) - 1);
          return esc(sentence);
        }
        return '<' + tag + '>' + esc(sentence) + '</' + tag + '>';
      }).join('');
    }
    const first = split(before);
    const last = split(after);
    return '<div class="prod-diff"><section><h4>初稿</h4><p lang="en">' + compare(first, last, 'del') +
      '</p></section><section><h4>修订稿</h4><p lang="en">' + compare(last, first, 'ins') + '</p></section></div>';
  }

  function renderDiagnosticReportHtml(state) {
    const diag = state.diagnosticResult;
    if (!diag || !diag.assessment) return '';
    const { issues, example, checks, disclaimer, sample, allowPractice } = diag.assessment;
    const met = diag.metrics;
    const first = state.firstDiag;
    const goal = state.rewriteGoal || (first && first.assessment.issues[0]);
    const revised = !!state.firstDraft && state.firstDraft !== state.resultText;
    const stale = state.resultText !== state.essayText;
    const clueCount = d => d.assessment.checks.filter(c => c.evidence).length;
    const change = (name, prev, next) => '<li><span>' + name + '</span><strong>' + prev + ' → ' + next + '</strong></li>';
    const compare = revised ? `
      <section class="prod-review mb-md">
        <h3 class="card-title">初稿与修订稿</h3>
        <ul class="prod-metrics">
          ${change('英文词数', countEnglishWords(state.firstDraft), met.wordCount)}
          ${first ? change('题目线索', clueCount(first), clueCount(diag)) +
            change('语法提示类别', first.accuracyWarnings.length, diag.accuracyWarnings.length) +
            change('重复词组占比', first.assessment.repeatedPercent + '%', diag.assessment.repeatedPercent + '%') : ''}
        </ul>
        ${goal ? '<p><strong>本次目标</strong>　' + esc(goal.action) + '</p><p>' +
          (issues.some(i => i.title === goal.title) ? '本次仍有相同提示，点开下方原文核对。' : '这次未出现同名提示。请检查原来的问题是否真的解决。') + '</p>' : ''}
        <p class="text-xs text-muted">数字只描述文本的变化。对照高亮句，能看出你具体改进了哪一点吗？</p>
        <details open><summary>逐句对照</summary>${renderDraftDiff(state.firstDraft, state.resultText)}</details>
      </section>` : '';
    const quote = evidence => evidence ? '<blockquote lang="en">' + esc(evidence.text) + '</blockquote>' : '';
    return `<article id="wr-report" tabindex="-1" class="card card-body mt-md prod-report">
      <h2 class="card-title">${state.demoReturn || sample ? '范文拆解' : revised ? '修订稿反馈' : '初稿反馈'}</h2>
      <p class="text-xs text-secondary">${esc(disclaimer)}</p>
      <p class="callout callout-gold" id="wr-stale" ${stale ? '' : 'hidden'}>正文已变动。以下反馈对应上一次提交，请重新检查。</p>
      ${!allowPractice || state.demoReturn ? '<p class="text-xs text-muted">本次只提供修改建议，未记为独立练习。</p>' : ''}
      ${compare}
      <section class="prod-review">
        <h3 class="card-title">${revised ? '下一步' : '二稿先改一处'}</h3>
        ${issues.map((issue, index) => `
          <details ${index === 0 ? 'open' : ''}>
            <summary>${index + 1}. ${esc(issue.title)}</summary>
            ${quote(issue.evidence)}
            <p>${esc(issue.note)}</p>
            <p><strong>动笔试一试</strong>　${esc(issue.action)}</p>
            ${issue.rewrite ? '<p class="text-xs text-secondary">只调整这一处的写法</p><blockquote lang="en">' + esc(issue.rewrite) + '</blockquote>' : ''}
            <button class="btn btn-sm btn-secondary" data-wr-revise="${index}" ${stale ? 'disabled' : ''}>
              ${issue.evidence ? '定位原句并改写' : '返回正文改写'}
            </button>
          </details>`).join('')}
      </section>
      ${checks.length ? `<section class="prod-review">
        <h3 class="card-title">对照题目 · ${clueCount(diag)} / ${checks.length} 组线索</h3>
        <p class="text-xs text-muted">点开核对引用。找到词语不代表已答全，换一种说法也可能漏检。</p>
        ${checks.map(check => `<details>
          <summary>${check.evidence ? '有线索' : '待核对'} · ${esc(check.title)}</summary>
          ${quote(check.evidence)}<p>${esc(check.action)}</p>
        </details>`).join('')}
        ${example ? '<details><summary>看一个具体写法</summary><blockquote lang="en">' + esc(example) +
          '</blockquote><p>只借鉴展开思路。合上示例，再用自己的素材重写。</p></details>' : ''}
      </section>` : ''}
      ${diag.accuracyWarnings.length ? `<section class="prod-review">
        <h3 class="card-title">回看用法</h3>
        ${diag.accuracyWarnings.map(w => `<details>
          <summary>${esc(w.matchedText)}</summary><p>${esc(w.message)}</p><p>${esc(w.suggestion)}</p>
          ${w.rewrite ? '<p class="text-xs text-secondary">这里只改一处，请继续检查其他用法。</p><blockquote lang="en">' + esc(w.rewrite) + '</blockquote>' : ''}
        </details>`).join('')}
      </section>` : ''}
      <details><summary>四维观察与统计</summary>
        <p class="text-xs text-secondary">以下是自查线索。规则指标沿用 0–9 刻度，仅供同题练习参考，不是雅思预测分。</p>
        ${Object.values(diag.dimensions).map(d => `<section class="prod-review">
          <h4>${esc(d.name)} · ${d.score.toFixed(1)}</h4><p>${esc(d.summary)}</p>
          ${d.weaknesses.concat(d.improvements).map(note => '<p>' + esc(note) + '</p>').join('')}
        </section>`).join('')}
        <p>规则均值 ${diag.scores.overall.toFixed(1)}，综合上限 ${diag.assessment.ceiling}。篇幅过短、重复和模板堆砌等会限制指标。</p>
        <p>平均句长 ${met.avgSentenceLength} 词，标准差 ${met.sentenceLengthStdDev} 词。不同词形占 ${Math.round(met.lexicalDiversity * 100)}%。</p>
        <p>衔接词 · ${esc(met.discourseMarkersFound.join(' / ') || '未匹配')}</p>
        <p>句式线索 · ${esc(met.grammarStructuresFound.join('、') || '未匹配')}</p>
        <p>学术词表命中 ${met.academicRatioPercent}%，点击查词。无需刻意增加占比。</p>
        ${met.academicWordsFound.map(w => '<button type="button" class="badge badge-emerald mr-xs" data-wr-lookup="' + esc(w) + '">' + esc(w) + '</button>').join('')}
      </details>
      ${diag.upgradeSuggestions.length ? `<details>
        <summary>检查表达与替换选项（${diag.upgradeSuggestions.length} 处）</summary>
        <p>高亮表示命中词表，不一定需要替换。替换后请重新检查整句的意思和语法。</p>
        ${buildAnnotatedEssayHtml(state.resultText, diag.upgradeSuggestions)}
        ${diag.upgradeSuggestions.map((u, i) => `<div class="prod-review">
          <strong>${esc(u.matchedText)}</strong>
          <p class="text-xs text-secondary">${esc(u.explanation)}</p>
          <div class="prod-actions">${u.replacements.map(rep =>
            '<button class="btn btn-secondary btn-sm" data-wr-apply-up="' + i + '" data-wr-rep="' + esc(rep) + '"' +
            (stale ? ' disabled' : '') + '>' + esc(rep) + '</button>').join('')}</div>
        </div>`).join('')}
      </details>` : ''}
    </article>`;
  }

  /* ========================================================================
     4C. 写作8分工坊 & 口语模考串题舱 — window.Views.renderWritingSpeaking
     ======================================================================== */

  window.Views.renderWritingSpeaking = async function (container, params) {
    const p = params || {};
    let writingTimerId = null;
    let draftSaveDebounceId = null;
    let oral = null;
    let disposed = false;
    let reviewSerial = 0;
    let saveSerial = Promise.resolve();
    let draftDirty = false;
    const localDrafts = new Map();
    const rewrites = new Map();
    const creditedDrafts = new Set();
    const session = App.state.profileVersion;

    function validSession() {
      return !disposed && session === App.state.profileVersion;
    }

    function updateDraftStatus(text) {
      const status = container.querySelector('#wr-draft-status');
      if (status) status.textContent = text;
    }

    function snapshot() {
      return {
        promptId: state.promptId, taskType: state.taskType,
        text: state.essayText, firstDraft: state.firstDraft
      };
    }

    function persistDraftNow(showToast) {
      if (state.demoReturn || !validSession()) return;
      if (state.essayText.length > 30000) {
        localDrafts.set(state.promptId, snapshot());
        return App.toast('草稿超过 30,000 字符，暂存在当前页面。请缩短后保存。', 'warning');
      }
      if (draftSaveDebounceId) clearTimeout(draftSaveDebounceId);
      draftSaveDebounceId = null;
      const draft = snapshot();
      localDrafts.set(draft.promptId, draft);
      draftDirty = false;
      updateDraftStatus('正在保存…');
      // Serialize changes made across prompts so slow replies cannot restore
      // older text. Do not carry a queued draft into another account.
      saveSerial = saveSerial.then(async function () {
        if (session !== App.state.profileVersion) return;
        const saved = await saveUserProgress('saveEssayDraft', draft);
        if (!validSession() || state.demoReturn || state.promptId !== draft.promptId || state.essayText !== draft.text) return;
        draftDirty = !saved;
        updateDraftStatus(saved ? '草稿已保存' : '保存失败，请重试');
        if (!saved || showToast) App.toast(saved ? '草稿已保存' : '草稿保存失败，请复制备份或稍后再试', saved ? 'success' : 'error');
      });
    }

    async function flushBeforeSwitch() {
      if (draftDirty && !state.demoReturn) persistDraftNow(false);
      await saveSerial;
      return !draftDirty;
    }
    App.beforeProfileChange = flushBeforeSwitch;

    function clearWritingTimers() {
      for (const draft of rewrites.values()) draft.runningAt = null;
      if (writingTimerId) clearInterval(writingTimerId);
      writingTimerId = null;
      if (draftDirty) persistDraftNow(false);
      if (draftSaveDebounceId) clearTimeout(draftSaveDebounceId);
      draftSaveDebounceId = null;
      reviewSerial++;
    }

    App.registerCleanup(function () {
      if (App.beforeProfileChange === flushBeforeSwitch) App.beforeProfileChange = null;
      clearWritingTimers();
      disposed = true;
      discardOral();
      document.removeEventListener('visibilitychange', pauseHiddenOral);
      window.removeEventListener('pagehide', pauseHiddenOral);
      App.stopSpeaking();
    });

    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在加载写作和口语练习…</p>' +
      '</div>';

    const [writingRaw, speakingRaw] = await Promise.all([
      App.apiGet('/api/labs/writing').catch(function () { return { task1Prompts: [], task2Prompts: [], chinglishUpgrades: [] }; }),
      App.apiGet('/api/labs/speaking').catch(function () { return { storyAnchors: [], topicSets: [], samples: [] }; })
    ]);

    if (!validSession()) return;
    const task1Prompts = Array.isArray(writingRaw && (writingRaw.task1Prompts || writingRaw.task1))
      ? (writingRaw.task1Prompts || writingRaw.task1)
      : [];
    const task2Prompts = Array.isArray(writingRaw && (writingRaw.task2Prompts || writingRaw.task2))
      ? (writingRaw.task2Prompts || writingRaw.task2)
      : [];
    const rawChinglish = Array.isArray(writingRaw && (writingRaw.chinglishUpgrades || writingRaw.chinglishRules))
      ? (writingRaw.chinglishUpgrades || writingRaw.chinglishRules)
      : [];

    const storyAnchors = Array.isArray(speakingRaw && speakingRaw.storyAnchors) ? speakingRaw.storyAnchors : [];
    const topicSets = Array.isArray(speakingRaw && speakingRaw.topicSets) ? speakingRaw.topicSets : [];
    const examinerSamples = Array.isArray(speakingRaw && speakingRaw.examinerSamples)
      ? speakingRaw.examinerSamples
      : (Array.isArray(speakingRaw && speakingRaw.samples) ? speakingRaw.samples : []);

    const initialTopic = topicSets.findIndex(t => t.id === p.unitId);
    const transferRequested = p.mode === 'transfer' || p.tag === 'Part 2 · 迁移';
    const initialMainTab = p.tab === 'speaking' || initialTopic >= 0 || transferRequested ? 'speaking' : 'writing';
    const initialTaskType = task1Prompts.some(t => t.id === p.unitId) || p.taskType === 'task1' ? 'task1' : 'task2';

    const state = {
      mainTab: initialMainTab,

      /* Writing State */
      rewrite: p.mode === 'rewrite' || /改写$/.test(p.tag || ''),
      taskType: (initialTaskType === 'task1' && !task1Prompts.length && task2Prompts.length) ? 'task2' : initialTaskType,
      promptId: p.unitId || p.promptId || '',
      essayText: '',
      wrRemainingSec: 40 * 60,
      wrInitialSec: 40 * 60,
      wrTimerRunning: false,
      diagnosticResult: null,
      analyzing: false,
      modelTabIdx: 2, // default Band 8.5
      compareSideBySide: false,

      /* Speaking State */
      spSubTab: transferRequested ? 'transfer' : initialTopic >= 0 ? 'simulator' : p.subTab || 'simulator',
      selectedAnchorIdx: 0,
      anchorShowZh: true,
      selectedTopicIdx: Math.max(0, initialTopic),
      sampleBandFilter: 'ALL'
    };

    function getActivePromptList() {
      return state.taskType === 'task1' ? task1Prompts : task2Prompts;
    }

    function selectWritingPrompt(taskType, promptId) {
      clearWritingTimers();
      state.taskType = taskType === 'task1' ? 'task1' : 'task2';
      const list = getActivePromptList();
      const prompt = list.find(p => p.id === promptId) || list[0];
      state.promptId = prompt ? prompt.id : ('free_' + state.taskType);
      state.wrInitialSec = state.taskType === 'task1' ? 20 * 60 : 40 * 60;
      state.wrRemainingSec = state.wrInitialSec;
      state.wrTimerRunning = false;
      draftDirty = false;
      state.analyzing = false;
      state.diagnosticResult = null;
      state.resultText = '';
      state.firstDiag = null;
      state.rewriteGoal = null;
      state.demoReturn = null;
      state.modelOpen = false;
      const drafts = (App.state.userState && App.state.userState.essayDrafts) || {};
      const draft = localDrafts.get(state.promptId) || drafts[state.promptId] || {};
      state.firstDraft = draft.firstDraft || '';
      state.essayText = draft.text || '';
      draftDirty = state.essayText.length > 30000;
      if (state.firstDraft) creditedDrafts.add(state.promptId + ':' + writingKey(state.firstDraft));
    }

    selectWritingPrompt(state.taskType, state.promptId);

    function openChinglishHandbookModal() {
      const fallbackRules = [
        { lowBand: 'with the development of science and technology', replacements: ['as online services expand', 'as factories automate routine work'], explanation: '用具体变化解释背景，检查和本题是否直接相关。', category: '开头' },
        { lowBand: 'every coin has two sides', replacements: ['this saves time but increases costs'], explanation: '直接说明两种影响，避免一句话可以套用到任何题目。', category: '论证' },
        { lowBand: 'more and more', replacements: ['increasingly (+ adj.)', 'a growing proportion of'], explanation: '注意是形容词程度加深，还是人数或占比上升。', category: '数量' },
        { lowBand: 'a lot of / lots of', replacements: ['many', 'much'], explanation: '先检查后面的名词是否可数。', category: '数量' },
        { lowBand: 'in a word / all in all', replacements: ['On balance,', 'In conclusion,'], explanation: '平衡利弊时可以用 on balance，概括结论也可直接写判断。', category: '结尾' }
      ];
      const rules = (rawChinglish.length ? rawChinglish : fallbackRules).map(function (r) {
        const reps = r.replacements || r.highBand || r.band8 || r.upgrades || r.alternatives || [];
        return {
          lowBand: r.lowBand || r.chinglish || r.wrong || r.basic || r.pattern || '',
          replacements: Array.isArray(reps) ? reps : [String(reps)],
          explanation: r.explanation || r.reasonZh || r.why || r.note || r.reason || '',
          category: r.category || r.level || r.type || '表达选择',
          badExample: r.badExample || '',
          band8Example: r.band8Example || ''
        };
      }).filter(function (r) { return r.lowBand; });

      App.openModal('写作表达速查手册 (' + rules.length + ' 条)', (
        '<div class="mb-md">' +
          '<p class="text-sm mb-sm">原句和选项都需要结合上下文判断。示例的分数标签只为区分写法，替换单词不保证得分。</p><input id="ch-manual-search" type="text" class="input" placeholder="输入表达检索（如 more and more / development / opinion / coin）..." />' +
        '</div>' +
        '<div id="ch-manual-list" class="flex-col gap-sm" style="max-height:56vh;overflow-y:auto;"></div>'
      ), {
        size: 'lg',
        onOpen: function (bodyEl) {
          const inp = bodyEl.querySelector('#ch-manual-search');
          const listEl = bodyEl.querySelector('#ch-manual-list');
          function renderFiltered(q) {
            const kw = String(q || '').trim().toLowerCase();
            const hits = !kw ? rules : rules.filter(function (r) {
              return r.lowBand.toLowerCase().includes(kw) ||
                r.replacements.join(' ').toLowerCase().includes(kw) ||
                r.explanation.toLowerCase().includes(kw) ||
                r.category.toLowerCase().includes(kw);
            });
            if (!hits.length) {
              listEl.innerHTML = '<div class="empty-state">未找到匹配规则，请尝试其他关键词</div>';
              return;
            }
            listEl.innerHTML = hits.map(function (r) {
              return (
                '<div class="upgrade-card">' +
                  '<div class="flex-between flex-wrap gap-xs mb-xs">' +
                    '<span class="chinglish-mark">' + esc(r.lowBand) + '</span>' +
                    '<span class="badge badge-gold">' + esc(r.category) + '</span>' +
                  '</div>' +
                  '<div class="text-sm mb-xs"><strong>备选写法：</strong>' +
                    r.replacements.map(function (rep) {
                      return '<span class="badge badge-emerald" style="margin:2px;">' + esc(rep) + '</span>';
                    }).join(' ') +
                  '</div>' +
                  '<div class="text-xs text-secondary">' + esc(r.explanation) + '</div>' +
                  (r.badExample ? '<div class="text-xs text-muted mt-xs font-serif">原句：' + esc(r.badExample) + '</div>' : '') +
                  (r.band8Example ? '<div class="text-xs mt-xs font-serif" style="color:var(--emerald);">改写示例：' + esc(r.band8Example) + '</div>' : '') +
                '</div>'
              );
            }).join('');
          }
          renderFiltered('');
          if (inp) {
            inp.focus();
            inp.addEventListener('input', function () { renderFiltered(inp.value); });
          }
        }
      });
    }

    function updateWritingTimerDom() {
      const el = document.getElementById('wr-timer-digits');
      const btn = document.getElementById('wr-timer-toggle');
      if (el) {
        el.textContent = formatMMSS(state.wrRemainingSec);
        el.classList.toggle('urgent', state.wrRemainingSec <= 180 && state.wrRemainingSec > 0);
      }
      if (btn) {
        btn.textContent = state.wrTimerRunning ? '暂停' : '开始计时';
      }
    }

    function updateWordCountDom(text) {
      const wc = countEnglishWords(text);
      const target = state.taskType === 'task1' ? 150 : 250;
      const pct = Math.min(100, Math.round((wc / target) * 100));
      const counterEl = document.getElementById('wr-word-counter');
      const barEl = document.getElementById('wr-word-bar');
      if (counterEl) {
        counterEl.innerHTML = '当前字数：<strong style="color:' + (wc >= target ? 'var(--emerald)' : 'var(--gold)') + ';">' + wc + '</strong> / 目标 ' + target + '+ 词';
      }
      if (barEl) {
        barEl.style.width = pct + '%';
        barEl.className = 'progress-fill ' + (wc >= target ? 'emerald' : 'gold');
      }
    }

    function formatPromptOutlineHtml(outlineVal) {
      if (!outlineVal) return '';
      if (typeof outlineVal === 'string') return esc(outlineVal);
      if (Array.isArray(outlineVal)) {
        return '<ul style="margin:0 0 0 18px;padding:0;">' +
          outlineVal.map(function (line) { return '<li class="mb-xs">' + esc(line) + '</li>'; }).join('') +
        '</ul>';
      }
      if (typeof outlineVal === 'object') {
        const OUTLINE_LABELS = {
          intro: '首段引入与立场 (Introduction)',
          introduction: '首段引入与立场 (Introduction)',
          overview: '宏观趋势概述 (Overview)',
          body1: '主体段一 (Body Paragraph 1)',
          body2: '主体段二 (Body Paragraph 2)',
          body3: '主体段三 (Body Paragraph 3)',
          concession: '让步反驳与辩证融合 (Concession & Synthesis)',
          conclusion: '结论收束段 (Conclusion)'
        };
        return '<div class="flex-col gap-xs">' +
          Object.keys(outlineVal).map(function (k) {
            return '<div><strong style="color:var(--navy);">' + esc(OUTLINE_LABELS[k] || k) + '：</strong>' + esc(outlineVal[k]) + '</div>';
          }).join('') +
        '</div>';
      }
      return '';
    }

    function pickSpeakingBandAnswer(item, wantHigh) {
      if (!item || typeof item !== 'object') return '';
      const keys = wantHigh
        ? ['band80', 'band8', 'band85', 'answerBand80', 'answerBand8', 'band80Answer', 'band8Answer', 'answer80', 'answer8', 'sample80', 'sample8', 'modelBand80', 'modelBand8', 'advancedAnswer', 'highBand']
        : ['band65', 'band6', 'band60', 'answerBand65', 'answerBand6', 'band65Answer', 'band6Answer', 'answer65', 'answer6', 'sample65', 'sample6', 'modelBand65', 'modelBand6', 'practicalAnswer', 'basicAnswer', 'lowBand'];
      for (let i = 0; i < keys.length; i++) {
        if (item[keys[i]]) return item[keys[i]];
      }
      return '';
    }

    function rewriteState(prompt) {
      if (!rewrites.has(prompt.id)) {
        rewrites.set(prompt.id, {
          text: '', attempts: [], phase: 'write',
          remaining: 240, runningAt: null, decision: ''
        });
      }
      return rewrites.get(prompt.id);
    }

    function renderRewrite(prompt) {
      const exercise = prompt.revisionExercise;
      const draft = rewriteState(prompt);
      const reviewing = draft.phase !== 'write';
      const done = draft.phase === 'done';
      return `<article class="card prod-rewrite">
        <header class="card-header">
          <h2 class="card-title">${reviewing ? '核对你的改写' : '把原句改成一小段'}</h2>
          ${reviewing ? '<span class="badge badge-outline">自评练习</span>' :
            '<span class="text-sm">建议用时 <strong id="wr-short-clock" role="timer">' + formatMMSS(draft.remaining) + '</strong></span>'}
        </header>
        <div class="card-body">
          <div class="prod-source">
            <p class="text-xs text-secondary">待改原句 · 摘自本题基础教学稿</p>
            <blockquote lang="en">${esc(exercise.source)}</blockquote>
            <p><strong>改写目标</strong>　${esc(exercise.goal)}</p>
            <details><summary>查看题目${prompt.chartData ? '与图表' : ''}</summary>
              <p lang="en">${esc(prompt.promptEn)}</p>
              ${prompt.chartData ? renderTask1ChartVisual(prompt.chartData, prompt) : ''}
            </details>
          </div>
          ${reviewing ? `
            <section class="prod-split" id="wr-short-result" tabindex="-1">
              <div>
                <h3>你的改写</h3><p lang="en">${esc(draft.text)}</p>
                ${draft.attempts.length > (done ? 1 : 0) ? '<details><summary>回看第一次尝试</summary><p lang="en">' +
                  esc(draft.attempts[0]) + '</p></details>' : ''}
              </div>
              <div>
                <h3>一种参考写法</h3><p lang="en">${esc(exercise.example)}</p>
                <p class="text-sm text-secondary">${esc(exercise.why)}</p>
              </div>
            </section>
            <div class="prod-review">
              <p>${esc(exercise.check)}</p>
              <p class="text-xs text-muted">按这条标准自评。参考段落另行编写，没有分数标签，不必和它用相同的词。</p>
              <div class="prod-actions mt-sm">
                ${done ? `<strong>${esc(draft.decision)}</strong>
                  <button class="btn btn-secondary" id="wr-short-again">合上示例再写</button>
                  <button class="btn btn-primary" data-wr-mode="full">写本题全文</button>` :
                `<button class="btn btn-primary" data-wr-rate="yes">我做到了</button>
                  <button class="btn btn-secondary" data-wr-rate="again">还要再练</button>`}
              </div>
            </div>` : `
            <label for="wr-short-text">用自己的话写两三句英文</label>
            <textarea class="textarea mt-xs" id="wr-short-text" maxlength="1500" lang="en" spellcheck="false"
              placeholder="${draft.attempts.length ? 'Try another way to explain your point…' : 'Start writing here…'}">${esc(draft.text)}</textarea>
            <div class="flex-between flex-wrap gap-sm">
              <span class="text-sm" id="wr-short-count">${countEnglishWords(draft.text)} 词</span>
              <button class="btn btn-primary" id="wr-short-compare">看注释与对照</button>
            </div>
            <p role="status" id="wr-short-hint" class="text-xs text-muted mt-xs">开始输入后计时，时间到仍可继续。短练内容只留在当前页面，全文草稿不受影响。</p>`}
        </div>
      </article>`;
    }

    function bindRewrite(prompt) {
      const draft = rewriteState(prompt);
      const exercise = prompt.revisionExercise;
      const input = container.querySelector('#wr-short-text');
      const hint = container.querySelector('#wr-short-hint');
      const clock = container.querySelector('#wr-short-clock');
      const count = container.querySelector('#wr-short-count');
      function startClock() {
        if (draft.runningAt !== null || !draft.remaining) return;
        draft.runningAt = Date.now();
        const duration = draft.remaining;
        writingTimerId = setInterval(() => {
          draft.remaining = Math.max(0, duration - Math.floor((Date.now() - draft.runningAt) / 1000));
          clock.textContent = formatMMSS(draft.remaining);
          if (!draft.remaining) {
            clearInterval(writingTimerId);
            writingTimerId = null;
            draft.runningAt = null;
            hint.textContent = '建议时间已到，可以继续完成段落，再查看对照。';
          }
        }, 500);
      }
      if (input) {
        input.addEventListener('input', () => {
          draft.text = input.value;
          count.textContent = countEnglishWords(draft.text) + ' 词';
          hint.textContent = '短练只保留在当前页面。先写完自己的段落，再看参考写法。';
          startClock();
        });
        container.querySelector('#wr-short-compare').addEventListener('click', () => {
          const key = writingKey(draft.text);
          const originalWords = new Set(writingKey(exercise.source).split(' '));
          const words = key.split(' ');
          const edits = new Set(words.filter(w => !originalWords.has(w)));
          if (countEnglishWords(draft.text) < 12 || edits.size < 2 || new Set(words).size < 7) {
            hint.textContent = '先写满 12 个英文单词。不要只抄原句，试着加一个具体细节。';
            return;
          }
          const copied = [exercise.example, prompt.promptEn, ...Object.values(prompt.modelEssays).map(m => m.text)]
            .some(model => writingKey(model).includes(key));
          if (copied || draft.attempts.some(text => writingKey(text) === key)) {
            hint.textContent = '试着换个例子或角度，写一段自己的话再来对照。';
            return;
          }
          draft.runningAt = null;
          clearWritingTimers();
          draft.phase = 'compare';
          renderStudioFull();
          container.querySelector('#wr-short-result').focus();
        });
      }
      container.querySelectorAll('[data-wr-rate]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (draft.phase !== 'compare') return;
          const retry = draft.attempts.length > 0;
          draft.attempts.push(draft.text);
          draft.phase = 'done';
          draft.decision = btn.dataset.wrRate === 'yes' ? '自评已做到' : '自评还要再练';
          if (App.recordPractice) App.recordPractice({
            skill: 'writing', unitId: prompt.id, tag: (state.taskType === 'task1' ? 'Task 1' : 'Task 2') + ' · 改写',
            words: countEnglishWords(draft.text), retry, focus: (draft.decision + ' · ' + exercise.check).slice(0, 50)
          });
          renderStudioFull();
        });
      });
      const again = container.querySelector('#wr-short-again');
      if (again) again.addEventListener('click', () => {
        Object.assign(draft, { text: '', phase: 'write', remaining: 240, runningAt: null });
        renderStudioFull();
        container.querySelector('#wr-short-text').focus();
      });
    }

    function renderWritingTabHtml() {
      const promptList = getActivePromptList();
      const curPrompt = promptList.find(function (x) { return x.id === state.promptId; }) || promptList[0] || null;
      const models = normalizeModelEssays(curPrompt);
      const targetWords = state.taskType === 'task1' ? 150 : 250;
      const curWords = countEnglishWords(state.essayText);
      const wordPct = Math.min(100, Math.round((curWords / targetWords) * 100));

      const promptTextEn = curPrompt
        ? (curPrompt.prompt || curPrompt.question || curPrompt.promptEn || curPrompt.instruction || '')
        : (state.taskType === 'task1'
            ? 'Summarize the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.'
            : 'Write about a contemporary academic or social issue. Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.');
      const promptTextZh = curPrompt ? (curPrompt.promptZh || curPrompt.questionZh || curPrompt.zh || '') : '';
      const outlineZh = curPrompt ? (curPrompt.outlineZh || curPrompt.keyFeatures || curPrompt.logicBreakdown || curPrompt.strategyZh || '') : '';
      const rawCols = curPrompt && (curPrompt.band8Collocations || curPrompt.usefulExpressions || curPrompt.collocations || curPrompt.vocabBank);
      const collocations = Array.isArray(rawCols) ? rawCols : [];

      const safeModelIdx = Math.min(Math.max(0, state.modelTabIdx), Math.max(0, models.length - 1));
      const activeModel = models[safeModelIdx] || null;
      const band6Model = models[0] || null;
      const band85Model = models[models.length - 1] || null;

      const hasExercise = curPrompt && curPrompt.revisionExercise;
      const common = (
        (hasExercise ? `<div class="tabs-bar no-lookup">
          <button class="tab-btn${!state.rewrite ? ' active' : ''}" data-wr-mode="full" aria-pressed="${!state.rewrite}">全文写作</button>
          <button class="tab-btn${state.rewrite ? ' active' : ''}" data-wr-mode="rewrite" aria-pressed="${state.rewrite}">4 分钟段落改写</button>
        </div>` : '') +
        /* Sub-mode Switch & Chinglish Handbook Trigger */
        '<div class="flex-between flex-wrap gap-sm mb-md no-lookup">' +
          '<div class="pill-group">' +
            '<button type="button" class="pill-btn' + (state.taskType === 'task1' ? ' active' : '') + '" data-wr-task="task1">' +
              'Task 1 图表/流程/地图小作文 (' + task1Prompts.length + '题)' +
            '</button>' +
            '<button type="button" class="pill-btn' + (state.taskType === 'task2' ? ' active' : '') + '" data-wr-task="task2">' +
              'Task 2 议论文大作文 (' + task2Prompts.length + '题)' +
            '</button>' +
          '</div>' +
          '<button type="button" class="btn btn-gold btn-sm" id="wr-open-chinglish-btn">' +
            '表达速查 (' + (rawChinglish.length || 5) + ' 条)' +
          '</button>' +
        '</div>' +

        /* Prompt Selector Bar */
        (promptList.length
          ? '<div class="card mb-md no-lookup">' +
              '<div class="card-body" style="padding:14px 18px;">' +
                '<label class="text-xs font-bold text-muted" for="wr-prompt-select">选择写作题目</label>' +
                '<select id="wr-prompt-select" class="select mt-xs">' +
                  promptList.map(function (pr, idx) {
                    const tag = pr.chartType || pr.questionType || pr.category || pr.topic || '';
                    const title = pr.title || pr.topic || ('Prompt ' + (idx + 1));
                    return '<option value="' + esc(pr.id) + '"' + (pr.id === (curPrompt && curPrompt.id) ? ' selected' : '') + '>' +
                      '[' + (idx + 1) + '] ' + (tag ? '【' + esc(tag) + '】 ' : '') + esc(title) +
                    '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
            '</div>'
          : '<div class="callout callout-info mb-md">题库暂时不可用，可以自由写作并检查表达。</div>')
      );
      if (state.rewrite && hasExercise) return common + renderRewrite(curPrompt);

      return common + (
        /* 2-Column Writing Studio Workspace */
        '<div class="writing-workspace">' +

          /* Left Column: Prompt + Pure-SVG Chart + Outline & Collocations */
          '<div class="flex-col gap-md">' +
            '<div class="card">' +
              '<div class="card-header">' +
                '<div class="flex items-center gap-xs flex-wrap">' +
                  '<span class="badge badge-navy">' + (state.taskType === 'task1' ? 'ACADEMIC TASK 1' : 'ACADEMIC TASK 2') + '</span>' +
                  (curPrompt && (curPrompt.chartType || curPrompt.questionType)
                    ? '<span class="badge badge-gold">' + esc(curPrompt.chartType || curPrompt.questionType) + '</span>'
                    : '') +
                  (curPrompt && curPrompt.topic
                    ? '<span class="badge badge-purple">' + esc(curPrompt.topic) + '</span>'
                    : '') +
                '</div>' +
                '<span class="text-xs text-muted">最低 ' + targetWords + ' 词 · 建议 ' + (state.taskType === 'task1' ? '20' : '40') + ' 分钟</span>' +
              '</div>' +
              '<div class="card-body">' +
                (curPrompt && curPrompt.title ? '<h3 class="mb-xs" style="font-size:17px;">' + esc(curPrompt.title) + '</h3>' : '') +
                '<div class="callout callout-info" style="font-family:var(--font-serif);font-size:15.2px;line-height:1.7;">' +
                  esc(promptTextEn) +
                  (promptTextZh ? '<div class="text-xs text-secondary mt-xs" style="font-family:var(--font-sans);"> 题意审读：' + esc(promptTextZh) + '</div>' : '') +
                '</div>' +

                /* Inline Pure-SVG Visual Chart for Task 1 */
                (state.taskType === 'task1' && curPrompt && curPrompt.chartData
                  ? renderTask1ChartVisual(curPrompt.chartData, curPrompt)
                  : '') +

                /* Outline & Band 8 Collocations */
                (outlineZh
                  ? '<details class="mt-md">' +
                      '<summary style="cursor:pointer;font-weight:700;color:var(--navy);font-size:14px;">审题提示与大纲示例</summary>' +
                      '<div class="text-sm text-secondary mt-xs" style="background:var(--bg-surface-alt);padding:11px 14px;border-radius:8px;white-space:pre-line;">' +
                        formatPromptOutlineHtml(outlineZh) +
                      '</div>' +
                    '</details>'
                  : '') +

                (collocations.length
                  ? '<details class="mt-md">' +
                      '<summary>本题常用表达 · 点击听读音</summary>' +
                      '<div class="flex flex-wrap gap-xs no-lookup">' +
                        collocations.map(function (col, cIdx) {
                          const en = typeof col === 'string' ? col : (col.en || col.phrase || col.collocation || '');
                          const zh = typeof col === 'object' ? (col.zh || col.meaning || '') : '';
                          return (
                            '<button type="button" class="badge badge-navy" style="cursor:pointer;padding:4px 9px;" data-wr-col-tts="' + esc(en) + '" title="' + esc(zh) + '">' +
                              '' + esc(en) + (zh ? ' · ' + esc(zh) : '') +
                            '</button>'
                          );
                        }).join('') +
                      '</div>' +
                    '</details>'
                  : '') +
              '</div>' +
            '</div>' +

            /* Three-Tier Model Essays Comparison Card */
            (models.length
              ? '<details id="wr-model-details" class="card card-body"' + (state.modelOpen ? ' open' : '') + '>' +
                  '<summary>同题范文与点评</summary>' +
                  '<div class="card-header">' +
                    '<p class="text-xs text-secondary">这些是项目编写或改编的教学稿，分档供对照写法，未经官方评分。基础稿包含刻意保留的待改表达。</p>' +
                    (models.length >= 2
                      ? '<button type="button" class="btn btn-secondary btn-sm no-lookup" id="wr-compare-mode-btn">' +
                          (state.compareSideBySide ? '切回单篇精读标签' : '基础稿与进阶稿并排对比') +
                        '</button>'
                      : '') +
                  '</div>' +
                  '<div class="card-body">' +
                    (state.compareSideBySide && band6Model && band85Model
                      ? '<div class="band-compare-grid">' +
                          '<div class="band-col-65">' +
                            '<div class="flex-between mb-xs"><span class="badge badge-outline">' + esc(band6Model.label) + '</span><span class="text-xs text-muted">' + countEnglishWords(band6Model.text) + ' 词</span></div>' +
                            '<div class="font-serif text-sm" style="white-space:pre-line;line-height:1.72;">' + esc(band6Model.text) + '</div>' +
                            (band6Model.critiqueZh ? '<div class="callout callout-gold mt-sm text-xs">' + esc(band6Model.critiqueZh) + '</div>' : '') +
                          '</div>' +
                          '<div class="band-col-80">' +
                            '<div class="flex-between mb-xs"><span class="badge badge-emerald">' + esc(band85Model.label) + '</span><span class="text-xs text-muted">' + countEnglishWords(band85Model.text) + ' 词</span></div>' +
                            '<div class="font-serif text-sm" style="white-space:pre-line;line-height:1.72;">' + esc(band85Model.text) + '</div>' +
                            (band85Model.critiqueZh ? '<div class="callout callout-emerald mt-sm text-xs">' + esc(band85Model.critiqueZh) + '</div>' : '') +
                          '</div>' +
                        '</div>'
                      : '<div>' +
                          '<div class="pill-group mb-md no-lookup">' +
                            models.map(function (m, mIdx) {
                              return (
                                '<button type="button" class="pill-btn' + (mIdx === safeModelIdx ? ' active' : '') + '" data-wr-model-tab="' + mIdx + '">' +
                                  esc(m.label) +
                                '</button>'
                              );
                            }).join('') +
                          '</div>' +
                          (activeModel
                            ? '<div id="wr-model-reader">' +
                                '<div class="flex-between flex-wrap gap-xs mb-sm no-lookup">' +
                                  '<div class="flex items-center gap-xs">' +
                                    '<span class="badge ' + (activeModel.band >= 8 ? 'badge-emerald' : activeModel.band >= 7 ? 'badge-navy' : 'badge-gold') + '">Band ' + activeModel.band.toFixed(1) + '</span>' +
                                    '<span class="badge badge-outline">' + countEnglishWords(activeModel.text) + ' 词</span>' +
                                  '</div>' +
                                  '<div class="flex gap-xs">' +
                                    '<button type="button" class="tts-btn" id="wr-model-tts-btn">UK 朗读本篇范文</button>' +
                                    '<button type="button" class="btn btn-ghost btn-sm" id="wr-model-copy-btn">复制</button>' +
                                  '</div>' +
                                '</div>' +
                                '<div class="font-serif" style="white-space:pre-line;font-size:15.2px;line-height:1.82;padding:14px 16px;background:var(--bg-surface-alt);border-radius:var(--radius-md);border:1px solid var(--border-color);">' +
                                  esc(activeModel.text) +
                                '</div>' +
                                (activeModel.critiqueZh
                                  ? '<div class="callout callout-gold mt-sm text-sm"><strong>中文点评：</strong>' + esc(activeModel.critiqueZh) + '</div>'
                                  : '') +
                                ((activeModel.trNote || activeModel.ccNote || activeModel.lrNote || activeModel.graNote)
                                  ? '<div class="grid-2 mt-sm text-xs">' +
                                      (activeModel.trNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>TR/TA：</strong>' + esc(activeModel.trNote) + '</div>' : '') +
                                      (activeModel.ccNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>CC：</strong>' + esc(activeModel.ccNote) + '</div>' : '') +
                                      (activeModel.lrNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>LR：</strong>' + esc(activeModel.lrNote) + '</div>' : '') +
                                      (activeModel.graNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>GRA：</strong>' + esc(activeModel.graNote) + '</div>' : '') +
                                    '</div>'
                                  : '') +
                              '</div>'
                            : '') +
                        '</div>') +
                  '</div>' +
                '</details>'
              : '') +
          '</div>' +

          /* Right column. The first review freezes a comparison draft. */
          `<div>
            <div class="card no-lookup">
              <div class="card-header">
                <div><strong>${state.demoReturn ? '范文试改' : state.firstDraft ? '修改第二稿' : '写初稿'}</strong>
                <div id="wr-draft-status" role="status" class="text-xs text-muted">${state.demoReturn ? '试改不会覆盖自己的草稿' : state.essayText.length > 30000 ? '超过 30,000 字符，暂未保存' : '草稿自动保存至当前站点'}</div></div>
                <div class="prod-actions">
                  <strong id="wr-timer-digits">${formatMMSS(state.wrRemainingSec)}</strong>
                  <button class="btn btn-sm btn-secondary" id="wr-timer-toggle">${state.wrTimerRunning ? '暂停' : '开始计时'}</button>
                  <button class="btn btn-sm btn-ghost" id="wr-timer-reset">重置</button>
                </div>
              </div>
              <div class="card-body">
                ${state.demoReturn ? '<div class="callout callout-gold mb-sm">当前是范文试改。切题或离开时丢弃试改内容。 <button class="btn btn-sm btn-secondary" id="wr-exit-demo">回到我的草稿</button></div>' : ''}
                ${state.firstDraft ? `<details class="prod-review mb-sm">
                  <summary>初稿 · ${countEnglishWords(state.firstDraft)} 词</summary>
                  <p class="prod-first" lang="en">${esc(state.firstDraft)}</p>
                  <button class="btn btn-sm btn-secondary" id="wr-restore">恢复这版</button>
                </details>` : ''}
                <p id="wr-rewrite-target" class="prod-prompt" role="status">${state.rewriteGoal ? '本次目标 · ' + esc(state.rewriteGoal.action) : ''}</p>
                <label class="text-sm" for="wr-essay-textarea">${state.firstDraft ?
                  '先改一处，检查后对照两稿。' : state.taskType === 'task1' ?
                  '先写主要特征，再选细节或步骤支持概述。' : '先用一句话回答问题，再展开理由和具体例子。'}</label>
                <textarea id="wr-essay-textarea" class="textarea font-serif mt-sm" spellcheck="false" lang="en"
                  placeholder="Start writing here…">${esc(state.essayText)}</textarea>
                <div class="flex-between flex-wrap gap-xs text-xs mb-xs">
                  <span id="wr-word-counter">当前字数：<strong>${curWords}</strong> / 目标 ${targetWords}+ 词</span>
                  ${state.demoReturn ? '' : `<div class="prod-actions">
                    <button class="btn btn-ghost btn-sm" id="wr-save-draft-btn">保存草稿</button>
                    <button class="btn btn-ghost btn-sm" id="wr-clear-draft-btn">清空</button>
                  </div>`}
                </div>
                <div class="progress-track"><div id="wr-word-bar" class="progress-fill ${curWords >= targetWords ? 'emerald' : 'gold'}" style="width:${wordPct}%;"></div></div>
                <button class="btn btn-primary btn-lg mt-md" id="wr-analyze-btn" ${state.analyzing ? 'disabled' : ''}>
                  ${state.analyzing ? '正在检查…' : state.demoReturn ? '查看范文反馈' : state.firstDraft ? '检查修订稿并对照初稿' : '检查初稿，开始二稿练习'}
                </button>
                <p class="text-xs text-secondary mt-xs">规则检查只提示文本线索，不预测雅思成绩。词数按英文单词估算，数字不计入。</p>
                <details class="mt-sm"><summary>用范文体验反馈</summary>
                  <div class="prod-actions mt-xs">
                    <button class="btn btn-secondary btn-sm" id="wr-demo-60-btn">试改基础范文</button>
                    <button class="btn btn-secondary btn-sm" id="wr-demo-85-btn">试改进阶范文</button>
                  </div>
                </details>
              </div>
            </div>
            ${renderDiagnosticReportHtml(state)}
          </div></div>`
      );
    }

    const ORAL_FOCUS = {
      flow: {
        title: '流利与连贯', question: '哪个地方停住了，或又从头说了一遍？',
        action: '只记三个关键词，卡住时停一拍，接着讲下一件事。',
        check: '听同一处转折，这次有没有接着讲完而不重启句子？'
      },
      words: {
        title: '词汇', question: '哪里连续用了 good、thing 等笼统的词？',
        action: '挑一个泛泛的词换成具体动作，例如把 help me 说成 showed me how to fix it。',
        check: '比较两遍用的动词，听者能更清楚地想象当时的动作吗？'
      },
      grammar: {
        title: '语法', question: '哪句说到过去却用了现在时，或漏了复数词尾？',
        action: '先慢说那一句，确认主语和时间，再把它放回完整回答。',
        check: '重听你改的那个动词和前后两句，时态和单复数能对上吗？'
      },
      sound: {
        title: '发音', question: '哪一处需要重听才能听清，或每个词都一样重？',
        action: '在意群之间停顿，每组只重读一两个关键词。先慢说，再用自然语速复述。',
        check: '不看笔记听一遍，第一次就能听清那几个关键词吗？'
      }
    };
    const RATINGS = { yes: '有改善', partial: '改善了一部分', again: '还要再练' };

    function oralTasks(topic) {
      const make = (item, part, index) => ({
        key: part + '-' + index, part, index, item,
        label: 'Part ' + part + (part === 2 ? ' · 题卡' : ' · 第 ' + (index + 1) + ' 题'),
        title: item.cueCardPrompt || item.q || item.question || item.topic || item.prompt || '',
        zh: item.cueCardPromptZh || item.qZh || '',
        bullets: item.bulletPoints || item.bullets || [],
        duration: part === 2 ? 120 : part === 1 ? 30 : 60
      });
      return [
        ...(topic.part1 || topic.part1Questions || []).map((item, i) => make(item, 1, i)),
        make(topic.part2 || topic.cueCard || {}, 2, 0),
        ...(topic.part3 || topic.part3Questions || []).map((item, i) => make(item, 3, i))
      ].filter(t => t.title);
    }

    function newOral(task) {
      return {
        task, stage: 'ready', rounds: [], notes: '', focus: '', rating: '',
        observation: '', change: '', remaining: task.duration, notice: '',
        timer: null, recorder: null, stream: null, request: null
      };
    }

    function renderOralModels(tasks) {
      function answer(item, advanced) {
        const english = item[advanced ? 'band80En' : 'band65En'];
        const chinese = item[advanced ? 'band80Zh' : 'band65Zh'];
        const fallback = pickSpeakingBandAnswer(item, advanced);
        const en = english || fallback.en || fallback;
        const zh = chinese || fallback.zh;
        if (!en) return '';
        return `<div class="${advanced ? 'band-col-80' : 'band-col-65'}">
          <div class="flex-between flex-wrap gap-xs mb-xs">
            <h4>${advanced ? '8.0 回答示例' : '6.5 回答示例'}</h4>
            <button class="tts-btn" data-sp-say="${esc(en)}">听示范</button>
          </div>
          <p class="font-serif" lang="en">${esc(en)}</p>
          ${zh ? '<details><summary>参考译文</summary><p>' + esc(zh) + '</p></details>' : ''}
        </div>`;
      }
      return `<section class="card card-body mt-md prod-models">
        <div class="flex-between flex-wrap gap-sm">
          <h2 class="card-title">同套问题与示范回答</h2>
          <button class="btn btn-secondary btn-sm" id="sp-reveal-all-qa-btn" aria-expanded="false">展开全部回答</button>
        </div>
        <p class="text-xs text-muted">先试着回答，再参考例子里的具体细节。档次是教材标注，文字无法体现真实发音。</p>
        ${tasks.map(task => {
          const item = task.item;
          const chunks = item.keyChunks || item.vocabHighlights || item.collocations || [];
          const tips = item.pronunciationTips || [item.pronunciationTip || item.intonationTip].filter(Boolean);
          return `<details class="prod-question">
            <summary><span class="text-xs text-muted">${esc(task.label)}</span> ${esc(task.title)}</summary>
            <div class="prod-actions">
              <button class="btn btn-sm btn-secondary" data-sp-practice="${task.key}">计时练这题</button>
              <button class="tts-btn" data-sp-say="${esc(task.title)}">听提问</button>
            </div>
            <p>${esc(task.zh)}</p>
            ${item.thinkingAngleZh ? '<p>' + esc(item.thinkingAngleZh) + '</p>' : ''}
            ${item.prepNotesBand8 ? '<details><summary>构思示例</summary>' +
              item.prepNotesBand8.map(note => '<p>' + esc(note) + '</p>').join('') + '</details>' : ''}
            <div class="band-compare-grid">${answer(item, false)}${answer(item, true)}</div>
            ${chunks.length ? '<div class="prod-actions mt-sm">' + chunks.map(c => {
              const text = c.en || c.phrase || c;
              return '<button class="badge badge-outline" data-sp-say="' + esc(text) + '">' +
                esc(text) + (c.zh ? ' · ' + esc(c.zh) : '') + '</button>';
            }).join('') + '</div>' : ''}
            ${tips.length ? '<details><summary>发音与停顿</summary>' +
              tips.map(t => '<p>' + esc(t) + '</p>').join('') + '</details>' : ''}
          </details>`;
        }).join('')}
      </section>`;
    }

    const TRANSFER_RATINGS = { yes: '清楚回应新题', partial: '有联系但不够具体', again: '还在复述原题' };

    function newTransfer(topic) {
      const pair = topic.transfer;
      const next = pair && topicSets.find(t => t.id === pair.targetId);
      if (!next || !topic.part2 || !next.part2) return null;
      const cards = [topic, next].map((t, idx) => ({
        key: 'transfer-' + idx, part: 2, title: t.part2.cueCardPrompt, zh: t.part2.cueCardPromptZh,
        bullets: t.part2.bulletPoints.slice(-1), label: idx ? 'B · 换话题' : 'A · 起始题', duration: 45
      }));
      return { ...newOral(cards[0]), pair, cards };
    }

    function renderTransferReview(playback) {
      const { rounds, stage, rating, observation, change, pair, cards } = oral;
      const retry = rounds.length === 2;
      const take = rounds.at(-1);
      if (stage === 'done') return `
        <h3>迁移自评 · ${esc(TRANSFER_RATINGS[rating])}</h3>
        ${playback}
        <div class="prod-review"><p>A　${esc(observation)}</p><p>B　${esc(change)}</p></div>
        <details class="prod-review">
          <summary>看一个换角度的例子</summary>
          <p><strong>A</strong>　<span lang="en">${esc(pair.first)}</span></p>
          <p><strong>B</strong>　<span lang="en">${esc(pair.second)}</span></p>
          <p>${esc(pair.why)}</p>
        </details>
        <div class="prod-actions"><button class="btn btn-primary" id="sp-next">练下一组</button>
          <button class="btn btn-secondary" id="sp-reset">重练这组</button></div>`;
      return `<h3>${retry ? 'B 回答了新的问题吗？' : '从 A 选出一个真实细节'}</h3>
        ${playback}
        <p id="sp-replay-help" class="text-xs text-secondary">${take.url ?
          '请先回听刚才的回答。' : '没有录音，先凭记忆复述刚才的原话。'}</p>
        ${retry ? `<div class="prod-review"><p>A · ${esc(cards[0].title)}</p><p>${esc(observation)}</p></div>
          <fieldset><legend>哪种描述最接近第二次回答？</legend>
          ${Object.entries(TRANSFER_RATINGS).map(([id, title]) => `<label class="prod-choice">
            <input type="radio" name="sp-rating" value="${id}" ${rating === id ? 'checked' : ''}> ${title}
          </label>`).join('')}</fieldset>` : ''}
        <label for="sp-observation">${retry ? 'B 里新加了什么，或还缺少什么？' : '记一个人物、动作或画面。下一题会换角度。'}</label>
        <textarea class="textarea mt-xs" id="sp-observation" maxlength="240">${esc(retry ? change : observation)}</textarea>
        <div class="prod-actions">
          <button id="sp-save-review" class="btn btn-primary">${retry ? '完成迁移自评' : '揭开 B 题'}</button>
          <button id="sp-redo" class="btn btn-secondary">重答这一题</button>
        </div>`;
    }

    function renderOralReview() {
      const { rounds, stage, focus, rating, observation, change } = oral;
      const retry = rounds.length === 2;
      const goal = ORAL_FOCUS[focus];
      const active = rounds.at(-1);
      const playback = rounds.map((attempt, i) => `
        <div class="prod-playback">
          <div class="flex-between flex-wrap gap-xs"><strong>${i ? '第二遍' : '首答'} · ${formatMMSS(attempt.seconds)}</strong>
          ${attempt.url ? '<a href="' + esc(attempt.url) + '" download="ielts-part-' + oral.task.part +
            '-take-' + (i + 1) + '.' + attempt.ext + '">下载到本机</a>' : '<span class="text-xs text-muted">计时练习</span>'}</div>
          ${attempt.url ? '<audio aria-label="' + (i ? '第二遍' : '首答') + '回放" controls preload="metadata" data-sp-audio="' +
            i + '" src="' + esc(attempt.url) + '"></audio>' : ''}
        </div>`).join('');
      if (active.seconds < 3) return playback +
        '<p>这次不足 3 秒。请至少说完一句再复盘，这次不会记为练习。</p>' +
        '<button id="sp-redo" class="btn btn-secondary">重答这一遍</button>';
      if (oral.pair) return renderTransferReview(playback);
      if (stage === 'done') return `
        <h3>复盘完成 · ${esc(goal.title)} · ${esc(RATINGS[rating])}</h3>
        ${playback}
        <div class="prod-review"><p>首答　${esc(observation)}</p><p>第二遍　${esc(change)}</p></div>
        <p>${rating === 'yes' ? '换一道题，用同样的方法再说一遍。' : esc(goal.action)}</p>
        <div class="prod-actions"><button class="btn btn-primary" id="sp-next">练下一题</button>
          <button class="btn btn-secondary" id="sp-reset">清除本轮并重练</button></div>`;

      return `<h3>${retry ? '比较两遍' : '回听首答，选一处改进'}</h3>
        ${playback}
        <p id="sp-replay-help" class="text-xs text-secondary">${active.url ?
          '请先播放这一遍的录音，留意可以改进的几秒。' : '本遍没有录音。按记忆还原一句刚才说过的话，再大声复述一遍。'}</p>
        ${retry ? `
          <div class="prod-review"><strong>${esc(goal.title)} · 首答记录</strong><p>${esc(observation)}</p>
            <p>${esc(goal.check)}</p></div>
          <fieldset><legend>这次有什么变化？</legend><div class="prod-actions">
          ${Object.entries(RATINGS).map(([id, title]) => `<label class="prod-choice">
            <input type="radio" name="sp-rating" value="${id}" ${rating === id ? 'checked' : ''}> ${title}
          </label>`).join('')}
          </div></fieldset>` : `
          <fieldset><legend>第二遍只练一项</legend>
          ${Object.entries(ORAL_FOCUS).map(([id, item]) => `<label class="prod-choice">
            <input type="radio" name="sp-focus" value="${id}" ${focus === id ? 'checked' : ''}>
            <span><strong>${item.title}</strong>　${item.question}</span>
          </label>`).join('')}
          </fieldset><p class="prod-prompt" id="sp-goal">${goal ? esc(goal.action) : ''}</p>`}
        <label for="sp-observation">${retry ? '写下改过的那句话，或仍需练习的地方' : '记下一个具体片段，稍后和第二遍比较'}</label>
        <textarea class="textarea mt-xs" id="sp-observation" maxlength="240"
          placeholder="${retry ? '例如：第二次说成 she helped me，过去时更清楚了。' : '例如：第 15 秒说成 she help me，讲的是昨天的事。'}">${esc(retry ? change : observation)}</textarea>
        <div class="prod-actions">
          <button id="sp-save-review" class="btn btn-primary">${retry ? '完成自评' : '带着这个目标再说一遍'}</button>
          <button id="sp-redo" class="btn btn-secondary">重答这一遍</button>
        </div>`;
    }

    function renderOralStudio() {
      const topic = topicSets[state.selectedTopicIdx];
      const tasks = oralTasks(topic);
      if (!tasks.length) return '<p>暂无可练习的题目。</p>';
      if (!oral) {
        const requested = initialTopic === state.selectedTopicIdx && tasks.find(t => t.label === p.tag);
        oral = state.spSubTab === 'transfer' ? newTransfer(topic) : newOral(requested || tasks.find(t => t.part === 2) || tasks[0]);
        if (!oral) return '<p>暂时没有可用的配对题，请先进入限时口语练习。</p>';
      }
      const { task, stage, rounds, focus, remaining, recorder, pair } = oral;
      const retry = rounds.length === 1;
      const recordingAvailable = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
      const busy = ['requesting', 'speaking', 'saving', 'prep'].includes(stage);
      const ready = stage === 'ready' || stage === 'prep';
      const stageText = {
        ready: retry ? '第二遍' : '首答', prep: '准备中', requesting: '等待麦克风权限',
        speaking: recorder ? '录音中' : '计时中', saving: '正在生成回放', review: '自评', done: '两遍练习完成'
      };
      return `<section class="card prod-oral${busy ? ' is-busy' : ''}">
        <div class="card-header prod-pickers">
          <div><label for="sp-topic-select">${pair ? '起始话题' : '话题'}</label>
            <select id="sp-topic-select" class="select">
              ${topicSets.map((t, i) => '<option value="' + i + '"' + (i === state.selectedTopicIdx ? ' selected' : '') +
                '>' + (i + 1) + '. ' + esc(t.title || t.topic) + '</option>').join('')}
            </select></div>
          ${pair ? '<p class="text-sm">两道 Part 2 题，各练 45 秒。选一个真实细节，再试着换个角度讲。</p>' : `<div><label for="sp-item-select">题目</label>
            <select id="sp-item-select" class="select">
              ${tasks.map(t => '<option value="' + t.key + '"' + (t.key === task.key ? ' selected' : '') + '>' + esc(t.label) + '</option>').join('')}
            </select></div>`}
        </div>
        <div class="card-body prod-split">
          <section class="cue-card-sheet">
            <div class="flex-between flex-wrap gap-xs">
              <span class="badge badge-navy">${esc(task.label)}</span>
              <button class="tts-btn" data-sp-say="${esc(task.title)}" ${busy ? 'disabled' : ''}>听提问</button>
            </div>
            <h2 lang="en">${esc(task.title)}</h2>
            ${task.bullets.length ? '<p>You should say</p><ul lang="en">' +
              task.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' : ''}
            ${task.zh ? '<details><summary>查看中文题意</summary><p>' + esc(task.zh) + '</p></details>' : ''}
            <label for="sp-p2-scratchpad">关键词笔记 · 不写完整答案</label>
            <textarea id="sp-p2-scratchpad" class="textarea mt-xs" maxlength="400" placeholder="${task.part === 2 ?
              '人物 / 事件 / 转折 / 意义' : task.part === 1 ? '直接回答 / 一个细节' : '观点 / 原因 / 具体例子'}">${esc(oral.notes)}</textarea>
          </section>
          <section class="prod-round no-lookup" id="sp-round" tabindex="-1">
            <div class="flex-between flex-wrap gap-xs">
              <span class="badge ${recorder ? 'badge-gold' : 'badge-navy'}" role="status">${stageText[stage]}</span>
              ${ready || busy ? '<strong id="sp-timer-display" role="timer">' + formatMMSS(remaining) + '</strong>' : ''}
            </div>
            ${oral.notice ? '<p role="status" class="callout callout-gold">' + esc(oral.notice) + '</p>' : ''}
            ${stage === 'review' || stage === 'done' ? renderOralReview() : `
              ${pair ? (retry ?
                '<div class="prod-review"><h3>换一个角度</h3><p>A 的细节　' + esc(oral.observation) +
                '</p><p>' + esc(pair.goal) + '</p><p>只保留相关的内容。如果不合适，可以换一段真实经历。</p></div>' :
                '<h3>先答 A，再看 B</h3><p>选一件小事，直接回答题目最后一问。答完才会出现另一道题。</p>') :
                retry ? '<div class="prod-review"><h3>这遍练' + esc(ORAL_FOCUS[focus].title) +
                '</h3><p>首答　' + esc(oral.observation) + '</p><p>' + esc(ORAL_FOCUS[focus].action) + '</p></div>' :
                '<h3>先独立回答，再听一遍</h3><p>说完后选一个具体问题，带着目标再答一次。</p>'}
              ${ready ? `
                <p class="text-sm">${task.part === 2 && !pair ? '可以先准备 1 分钟。准备结束后自动进入 2 分钟纯计时，也可以直接开口。' :
                   '本页练习限时 ' + task.duration + ' 秒，可提前结束。'}</p>
                <div class="prod-actions">
                  ${task.part === 2 && !pair && stage !== 'prep' ? '<button class="btn btn-secondary" id="sp-start-prep-btn">准备 1 分钟</button>' : ''}
                  ${recordingAvailable ? '<button class="btn btn-primary" id="sp-rec-start-btn">录音并计时</button>' : ''}
                  <button class="btn ${recordingAvailable ? 'btn-secondary' : 'btn-primary'}" id="sp-start-speak-btn">只计时，不录音</button>
                  ${stage === 'prep' ? '<button class="btn btn-ghost" id="sp-stop-timer-btn">取消准备</button>' : ''}
                </div>
                ${!recordingAvailable ? '<p class="text-sm">当前环境无法录音。可照常开口计时，并凭记忆完成两轮自评。</p>' : ''}` : ''}
              ${stage === 'speaking' ? '<p>' + (recorder ? '麦克风已开启。' : '正在计时，没有录音。') +
                  '时间到或离开前台会自动结束。</p><button id="sp-rec-stop-btn" class="btn btn-primary">结束本遍并自评</button>' : ''}
              ${stage === 'requesting' ? '<button class="btn btn-secondary" id="sp-cancel-mic">取消录音请求</button>' : ''}
            `}
            <p class="text-xs text-muted prod-privacy">录音和笔记只留在当前页面，换题或离开即清除。自评后只记录题号、时长和所选练习目标。没有自动判分。</p>
          </section>
        </div>
      </section>${!busy && !pair ? renderOralModels(tasks) : ''}`;
    }

    function renderSpeakingTabHtml() {
      let bodyHtml = '';

      if (state.spSubTab === 'anchors') {
        if (!storyAnchors.length) {
          bodyHtml =
            '<div class="empty-state">' +
              '<h3>故事素材暂时不可用</h3>' +
              '<p class="mt-xs">请稍后重试。</p>' +
            '</div>';
        } else {
          const safeIdx = Math.min(Math.max(0, state.selectedAnchorIdx), storyAnchors.length - 1);
          const anchor = storyAnchors[safeIdx];
          const title = anchor.title || anchor.anchorTitle || anchor.name || ('母题 #' + (safeIdx + 1));
          const personaZh = anchor.corePersonaZh || anchor.personaZh || anchor.adultPersona || anchor.summaryZh || anchor.rationaleZh || '';
          const cueCards = Array.isArray(anchor.applicableCueCards || anchor.cueCards || anchor.coveredTopics)
            ? (anchor.applicableCueCards || anchor.cueCards || anchor.coveredTopics)
            : [];
          const storyEn = anchor.storyEnglishBand8 || anchor.storyEn || anchor.englishStory || anchor.band8Story || anchor.story || '';
          const storyZh = anchor.storyChinese || anchor.storyZh || anchor.translationZh || anchor.zh || '';
          const chunks = Array.isArray(anchor.reusableChunks || anchor.lexicalChunks || anchor.band8Chunks)
            ? (anchor.reusableChunks || anchor.lexicalChunks || anchor.band8Chunks)
            : [];
          const adaptRaw = anchor.adaptationGuide || anchor.pivotGuide || anchor.adaptations || [];

          bodyHtml =
            '<div class="callout callout-gold mb-md">' +
              '<div class="callout-title">用自己的经历替换故事细节</div>' +
              '<p class="text-sm">挑一个熟悉的话题。合上故事后，换成人生中真实遇到的人、说过的话和结果。回看题卡，确认自己回答了最后一问。</p>' +
            '</div>' +

            /* 8 Anchor Selector Cards */
            '<div class="sim-selector-grid mb-md no-lookup">' +
              storyAnchors.map(function (anc, idx) {
                const isAct = idx === safeIdx;
                const aTitle = anc.title || anc.anchorTitle || ('万能母题 #' + (idx + 1));
                const cardsLen = Array.isArray(anc.applicableCueCards || anc.cueCards) ? (anc.applicableCueCards || anc.cueCards).length : 0;
                return (
                  '<button type="button" class="sim-select-card' + (isAct ? ' active' : '') + '" data-sp-anchor="' + idx + '">' +
                    '<div class="flex-between items-center gap-xs">' +
                      '<span class="badge badge-navy">母题 #' + (idx + 1) + '</span>' +
                      (cardsLen ? '<span class="badge badge-emerald">可串讲 ' + cardsLen + '+ 题卡</span>' : '') +
                    '</div>' +
                    '<div class="font-bold text-sm">' + esc(aTitle) + '</div>' +
                    '<div class="text-xs text-muted">' + esc((anc.corePersonaZh || anc.personaZh || '').slice(0, 48)) + '...</div>' +
                  '</button>'
                );
              }).join('') +
            '</div>' +

            /* Active Story Anchor Detail Card */
            '<div class="card">' +
              '<div class="card-header">' +
                '<div>' +
                  '<span class="badge badge-gold mb-xs">母题 #' + (safeIdx + 1) + ' · 生活故事示例</span>' +
                  '<h2 class="card-title" style="font-size:19px;">' + esc(title) + '</h2>' +
                '</div>' +
                '<div class="flex gap-xs flex-wrap no-lookup">' +
                  '<button type="button" class="tts-btn" data-sp-anc-tts="en-GB" data-rate="1">UK 英音示范</button>' +
                  '<button type="button" class="tts-btn" data-sp-anc-tts="en-US" data-rate="1">US 美音示范</button>' +
                  '<button type="button" class="tts-btn" data-sp-anc-tts="en-GB" data-rate="0.85">0.85x 跟读</button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" id="sp-anc-stop-tts">停止朗读</button>' +
                  '<button type="button" class="btn ' + (state.anchorShowZh ? 'btn-primary' : 'btn-secondary') + ' btn-sm" id="sp-anc-zh-btn">' +
                    (state.anchorShowZh ? ' 隐藏译文' : ' 显示译文') +
                  '</button>' +
                '</div>' +
              '</div>' +

              '<div class="card-body">' +
                (personaZh
                  ? '<div class="callout callout-info mb-md"><strong>如何选材：</strong>' + esc(personaZh) + '</div>'
                  : '') +

                (cueCards.length
                  ? '<div class="mb-md no-lookup">' +
                      '<div class="text-xs font-bold text-muted mb-xs">先选一道题，再到下方查看对应的改写角度。</div>' +
                      '<div class="flex flex-wrap gap-xs">' +
                        cueCards.map(function (cc, ccIdx) {
                          const lbl = typeof cc === 'string' ? cc : (cc.topic || cc.title || cc.cueCard || '');
                          return '<button type="button" class="badge badge-emerald" style="cursor:pointer;padding:4px 10px;" data-sp-cue-badge="' + ccIdx + '">' + esc(lbl) + '</button>';
                        }).join('') +
                      '</div>' +
                    '</div>'
                  : '') +

                '<div id="sp-anchor-story-box" class="font-serif" style="white-space:pre-line;font-size:16px;line-height:1.88;padding:16px 18px;background:var(--bg-surface-alt);border:1px solid var(--border-color);border-radius:var(--radius-md);">' +
                  esc(storyEn) +
                '</div>' +

                (state.anchorShowZh && storyZh
                  ? '<div class="cd-para-zh mt-sm" style="white-space:pre-line;"><strong> 中文自然对照：</strong>' + esc(storyZh) + '</div>'
                  : '') +

                /* Reusable Band 8 Chunks */
                (chunks.length
                  ? '<div class="mt-md">' +
                      '<h3 class="text-sm font-bold mb-xs">可复用的口语表达</h3>' +
                      '<div class="grid-2">' +
                        chunks.map(function (ch) {
                          const en = typeof ch === 'string' ? ch : (ch.en || ch.chunk || ch.phrase || '');
                          const zh = typeof ch === 'object' ? (ch.zh || ch.meaning || '') : '';
                          const note = typeof ch === 'object' ? (ch.note || ch.usage || ch.usageNote || '') : '';
                          return (
                            '<div class="card card-body" style="padding:11px 14px;background:var(--bg-surface-alt);">' +
                              '<div class="flex-between items-center">' +
                                '<strong class="font-serif" style="color:var(--navy);">' + esc(en) + '</strong>' +
                                '<button type="button" class="tts-btn no-lookup" style="padding:1px 7px;font-size:11px;" data-sp-chunk-tts="' + esc(en) + '">朗读</button>' +
                              '</div>' +
                              (zh ? '<div class="text-xs text-secondary mt-xs">' + esc(zh) + '</div>' : '') +
                              (note ? '<div class="text-xs text-muted mt-xs">' + esc(note) + '</div>' : '') +
                            '</div>'
                          );
                        }).join('') +
                      '</div>' +
                    '</div>'
                  : '') +

                /* Adaptation Guide */
                (adaptRaw && ((Array.isArray(adaptRaw) && adaptRaw.length) || typeof adaptRaw === 'string' || typeof adaptRaw === 'object')
                  ? '<div id="sp-adapt-guide-section" class="mt-md">' +
                      '<h3 class="text-sm font-bold mb-xs">用同一经历回答不同问题</h3>' +
                      (typeof adaptRaw === 'string'
                        ? '<div class="text-sm">' + adaptRaw.split('\n').map((line, i) =>
                            '<div class="prod-review" id="sp-adapt-item-' + i + '">' + esc(line) + '</div>').join('') + '</div>'
                        : Array.isArray(adaptRaw)
                          ? '<div class="flex-col gap-xs">' +
                              adaptRaw.map(function (ad, adIdx) {
                                if (typeof ad === 'string') {
                                  return '<div class="upgrade-card text-sm" id="sp-adapt-item-' + adIdx + '">' + esc(ad) + '</div>';
                                }
                                const targetTopic = ad.cueCard || ad.topic || ad.prompt || ad.whenAsked || ('题卡变体 #' + (adIdx + 1));
                                const howTo = ad.adaptationZh || ad.howToAdapt || ad.pivotTip || ad.tip || ad.strategy || '';
                                const sampleLine = ad.openingSentence || ad.pivotSentenceEn || ad.sampleEn || ad.en || '';
                                return (
                                  '<div class="upgrade-card" id="sp-adapt-item-' + adIdx + '">' +
                                    '<div class="font-bold text-sm" style="color:var(--navy);">当抽到题卡：' + esc(targetTopic) + '</div>' +
                                    (howTo ? '<div class="text-xs text-secondary mt-xs">调整重点：' + esc(howTo) + '</div>' : '') +
                                    (sampleLine ? '<div class="font-serif text-sm mt-xs" style="color:var(--emerald);">扣题点睛句："' + esc(sampleLine) + '"</div>' : '') +
                                  '</div>'
                                );
                              }).join('') +
                            '</div>'
                          : '<div class="flex-col gap-xs">' +
                              Object.keys(adaptRaw).map(function (k, adIdx) {
                                return (
                                  '<div class="upgrade-card" id="sp-adapt-item-' + adIdx + '">' +
                                    '<div class="font-bold text-sm" style="color:var(--navy);">' + esc(k) + '</div>' +
                                    '<div class="text-xs text-secondary mt-xs">' + esc(adaptRaw[k]) + '</div>' +
                                  '</div>'
                                );
                              }).join('') +
                            '</div>') +
                    '</div>'
                  : '') +
              '</div>' +
            '</div>';
        }
      } else if (state.spSubTab === 'simulator' || state.spSubTab === 'transfer') {
        bodyHtml = topicSets.length ? renderOralStudio() : '<div class="empty-state">口语题库暂时不可用，请稍后重试。</div>';
      } else {
        /* Sub-tab 3: GitHub Open-Source Examiner Samples */
        if (!examinerSamples.length) {
          bodyHtml =
            '<div class="empty-state">' +
              '<h3>样本库暂时不可用</h3>' +
              '<p class="mt-xs">请稍后重试。</p>' +
            '</div>';
        } else {
          const filteredSamples = examinerSamples.filter(function (s) {
            const b = Number(s.publishedBand ?? s.band ?? s.officialBand ?? 0);
            if (state.sampleBandFilter === 'LOW') return b <= 6.0;
            if (state.sampleBandFilter === 'MID') return b > 6.0 && b <= 7.0;
            if (state.sampleBandFilter === 'HIGH') return b >= 7.5;
            return true;
          });

          bodyHtml =
            '<div class="callout callout-info mb-md flex-between flex-wrap gap-sm">' +
              '<div>' +
                '<div class="callout-title">口语样本与点评 (CC BY 4.0)</div>' +
                '<p class="text-xs">数据源：<code>adrianfacerr/ielts-speaking-ai-accuracy</code> · 对照样本的分档和中文点评，文字转写无法还原实际发音。</p>' +
              '</div>' +
              '<div class="pill-group no-lookup">' +
                '<button type="button" class="pill-btn' + (state.sampleBandFilter === 'ALL' ? ' active' : '') + '" data-sp-sband="ALL">全部 (' + examinerSamples.length + ')</button>' +
                '<button type="button" class="pill-btn' + (state.sampleBandFilter === 'LOW' ? ' active' : '') + '" data-sp-sband="LOW">5.0–6.0分</button>' +
                '<button type="button" class="pill-btn' + (state.sampleBandFilter === 'MID' ? ' active' : '') + '" data-sp-sband="MID">6.5–7.0分</button>' +
                '<button type="button" class="pill-btn' + (state.sampleBandFilter === 'HIGH' ? ' active' : '') + '" data-sp-sband="HIGH">7.5–8.5分</button>' +
              '</div>' +
            '</div>' +

            '<div class="flex-col gap-md">' +
              filteredSamples.map(function (smp, sIdx) {
                const band = smp.publishedBand ?? smp.band ?? smp.officialBand ?? '—';
                const numBand = Number(band) || 0;
                const badgeCls = numBand >= 7.5 ? 'badge-emerald' : numBand >= 6.5 ? 'badge-navy' : 'badge-gold';
                const transcriptText = smp.transcript || smp.english || smp.response || smp.excerpt || smp.sampleAnswer || '';
                const transcriptZh = smp.transcriptZh || smp.zh || smp.translationZh || '';
                const cnAnalysis = smp.chineseAnalysis || smp.examinerAnalysisZh || smp.analysisZh || smp.commentaryZh || '';
                const vHighlights = Array.isArray(smp.vocabHighlights || smp.highlights) ? (smp.vocabHighlights || smp.highlights) : [];
                const upTip = smp.upgradeTipZh || smp.improvementTipZh || smp.upgradeAdviceZh || '';

                return (
                  '<div class="card">' +
                    '<div class="card-header">' +
                      '<div class="flex items-center gap-xs flex-wrap">' +
                        '<span class="badge ' + badgeCls + '" style="font-size:13px;">样本标注 Band ' + esc(band) + '</span>' +
                        '<span class="badge badge-outline">' + esc(smp.part || 'Speaking Sample') + '</span>' +
                        (smp.source ? '<span class="badge badge-purple">' + esc(smp.source) + '</span>' : '') +
                        (smp.kahoyoRun1 !== undefined
                          ? '<span class="text-xs text-muted">AI 盲测校准: ' + esc(smp.kahoyoRun1) + ' / ' + esc(smp.kahoyoRun2) + '</span>'
                          : '') +
                      '</div>' +
                      '<div class="flex items-center gap-xs no-lookup">' +
                        (transcriptText
                          ? '<button type="button" class="tts-btn" data-sp-say="' + esc(transcriptText) + '">UK 朗读样本实录</button>'
                          : '') +
                        (smp.sourceUrl
                          ? '<a href="' + esc(smp.sourceUrl) + '" target="_blank" rel="noopener noreferrer" class="text-xs">查看来源</a>'
                          : '') +
                      '</div>' +
                    '</div>' +
                    '<div class="card-body">' +
                      (smp.question || smp.topic || smp.prompt
                        ? '<div class="font-bold text-sm mb-xs" style="color:var(--navy);">问题 / 话题：' + esc(smp.question || smp.topic || smp.prompt) + '</div>'
                        : '') +
                      (transcriptText
                        ? '<div class="font-serif" style="white-space:pre-line;font-size:15.2px;line-height:1.78;padding:13px 15px;background:var(--bg-surface-alt);border-radius:var(--radius-md);border:1px solid var(--border-color);">' +
                            esc(transcriptText) +
                          '</div>'
                        : '') +
                      (transcriptZh
                        ? '<div class="text-xs text-secondary mt-xs"> 参考译文：' + esc(transcriptZh) + '</div>'
                        : '') +
                      (cnAnalysis
                        ? '<div class="callout callout-info mt-sm text-sm"><strong>样本点评：</strong>' + esc(cnAnalysis) + '</div>'
                        : '') +
                      (vHighlights.length
                        ? '<div class="mt-sm text-xs"><strong>样本亮点表达：</strong>' +
                            vHighlights.map(function (vh) {
                              const txt = typeof vh === 'string' ? vh : ((vh.en || vh.word || vh.phrase || '') + (vh.zh || vh.meaning ? ' (' + (vh.zh || vh.meaning) + ')' : ''));
                              return '<span class="badge badge-emerald" style="margin:2px;">' + esc(txt) + '</span>';
                            }).join('') +
                          '</div>'
                        : '') +
                      (upTip
                        ? '<div class="callout callout-gold mt-sm text-xs"><strong>练习建议：</strong>' + esc(upTip) + '</div>'
                        : '') +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>';
        }
      }

      return (
        '<div class="tabs-bar no-lookup">' +
          '<button type="button" class="tab-btn' + (state.spSubTab === 'anchors' ? ' active' : '') + '" data-sp-subtab="anchors">' +
            '故事素材 (' + storyAnchors.length + ')' +
          '</button>' +
          '<button type="button" class="tab-btn' + (state.spSubTab === 'simulator' ? ' active' : '') + '" data-sp-subtab="simulator">' +
            '限时口语练习 (' + topicSets.length + '套)' +
          '</button>' +
          '<button type="button" class="tab-btn' + (state.spSubTab === 'transfer' ? ' active' : '') + '" data-sp-subtab="transfer">跨题短练</button>' +
          '<button type="button" class="tab-btn' + (state.spSubTab === 'samples' ? ' active' : '') + '" data-sp-subtab="samples">' +
            '样本分析 (' + examinerSamples.length + ')' +
          '</button>' +
        '</div>' +
        bodyHtml
      );
    }

    function renderStudioFull() {
      if (!validSession()) return;
      container.querySelectorAll('[data-sp-audio]').forEach(audio => audio.pause());
      container.innerHTML =
        '<div class="productive"><div class="page-header">' +
          '<div>' +
            '<h1 class="page-title">写作与口语练习</h1>' +
            '<p class="page-subtitle">' + (state.mainTab === 'writing' ? (state.rewrite ? '先写两三句，再看注释和改写示例。' : '先独立成文，再对照原句修改第二稿。') : (state.spSubTab === 'transfer' ? '同一个细节，可以回答另一个问题吗？' : '限时开口，找出一个具体问题，再回答同一题。')) + '</p>' +
          '</div>' +
          '<div class="pill-group no-lookup" style="padding:5px;">' +
            '<button type="button" class="pill-btn' + (state.mainTab === 'writing' ? ' active' : '') + '" style="padding:8px 18px;font-size:14px;" data-ws-maintab="writing">' +
              '写作' +
            '</button>' +
            '<button type="button" class="pill-btn' + (state.mainTab === 'speaking' ? ' active' : '') + '" style="padding:8px 18px;font-size:14px;" data-ws-maintab="speaking">' +
              '口语' +
            '</button>' +
          '</div>' +
        '</div>' +

        (state.mainTab === 'writing' ? renderWritingTabHtml() : renderSpeakingTabHtml()) + '</div>';

      /* Top Segmented Switch Bindings */
      container.querySelectorAll('[data-ws-maintab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const nextTab = btn.getAttribute('data-ws-maintab');
          if (nextTab === state.mainTab) return;
          if (!allowOralSwitch()) return;
          App.stopSpeaking();
          clearWritingTimers();
          discardOral();
          state.wrTimerRunning = false;
          state.analyzing = false;
          state.mainTab = nextTab;
          renderStudioFull();
        });
      });

      if (state.mainTab === 'writing') {
        bindWritingEvents();
      } else {
        bindSpeakingEvents();
      }
    }

    function bindWritingEvents() {
      const promptList = getActivePromptList();
      const curPrompt = promptList.find(function (x) { return x.id === state.promptId; }) || promptList[0] || null;
      const models = normalizeModelEssays(curPrompt);

      const modelReader = document.getElementById('wr-model-reader');
      if (modelReader) enableSingleClickWordLookup(modelReader);

      container.querySelectorAll('[data-wr-task]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const nextTask = btn.getAttribute('data-wr-task');
          if (nextTask && nextTask !== state.taskType) {
            selectWritingPrompt(nextTask, '');
            renderStudioFull();
          }
        });
      });

      const promptSel = document.getElementById('wr-prompt-select');
      if (promptSel) {
        promptSel.addEventListener('change', function () {
          selectWritingPrompt(state.taskType, promptSel.value);
          renderStudioFull();
        });
      }

      const chBtn = document.getElementById('wr-open-chinglish-btn');
      if (chBtn) chBtn.addEventListener('click', openChinglishHandbookModal);
      container.querySelectorAll('[data-wr-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          const rewrite = btn.dataset.wrMode === 'rewrite';
          if (state.rewrite === rewrite) return;
          App.stopSpeaking();
          clearWritingTimers();
          state.analyzing = false;
          state.wrTimerRunning = false;
          state.rewrite = rewrite;
          renderStudioFull();
        });
      });
      if (state.rewrite && curPrompt && curPrompt.revisionExercise) return bindRewrite(curPrompt);

      container.querySelectorAll('[data-wr-col-tts]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const phrase = btn.getAttribute('data-wr-col-tts');
          if (phrase) App.speak(phrase);
        });
      });

      container.querySelectorAll('[data-wr-model-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.modelTabIdx = Number(btn.getAttribute('data-wr-model-tab')) || 0;
          renderStudioFull();
        });
      });

      const cmpBtn = document.getElementById('wr-compare-mode-btn');
      if (cmpBtn) {
        cmpBtn.addEventListener('click', function () {
          state.compareSideBySide = !state.compareSideBySide;
          renderStudioFull();
        });
      }

      const safeModelIdx = Math.min(Math.max(0, state.modelTabIdx), Math.max(0, models.length - 1));
      const activeModel = models[safeModelIdx] || null;

      const modelTtsBtn = document.getElementById('wr-model-tts-btn');
      if (modelTtsBtn && activeModel) {
        modelTtsBtn.addEventListener('click', function () {
          App.speak(activeModel.text);
        });
      }

      const modelCopyBtn = document.getElementById('wr-model-copy-btn');
      if (modelCopyBtn && activeModel) {
        modelCopyBtn.addEventListener('click', function () {
          copyTextToClipboard(activeModel.text, '已复制教学范文');
        });
      }

      /* Writing Timer */
      const wrTimerToggle = document.getElementById('wr-timer-toggle');
      if (wrTimerToggle) {
        wrTimerToggle.addEventListener('click', function () {
          if (state.wrTimerRunning) {
            if (writingTimerId) { clearInterval(writingTimerId); writingTimerId = null; }
            state.wrTimerRunning = false;
            updateWritingTimerDom();
          } else {
            if (state.wrRemainingSec <= 0) state.wrRemainingSec = state.wrInitialSec;
            state.wrTimerRunning = true;
            updateWritingTimerDom();
            const deadline = Date.now() + state.wrRemainingSec * 1000;
            writingTimerId = setInterval(function () {
              state.wrRemainingSec = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
              if (state.wrRemainingSec > 0) {
                updateWritingTimerDom();
              } else {
                clearInterval(writingTimerId);
                writingTimerId = null;
                state.wrTimerRunning = false;
                updateWritingTimerDom();
                App.toast('写作计时结束。现在可以检查正文。', 'info');
              }
            }, 1000);
          }
        });
      }

      const wrTimerReset = document.getElementById('wr-timer-reset');
      if (wrTimerReset) {
        wrTimerReset.addEventListener('click', function () {
          if (writingTimerId) { clearInterval(writingTimerId); writingTimerId = null; }
          state.wrTimerRunning = false;
          state.wrRemainingSec = state.wrInitialSec;
          updateWritingTimerDom();
        });
      }

      const modelDetails = container.querySelector('#wr-model-details');
      if (modelDetails) modelDetails.addEventListener('toggle', () => { state.modelOpen = modelDetails.open; });

      const ta = container.querySelector('#wr-essay-textarea');
      const analyzeBtn = container.querySelector('#wr-analyze-btn');

      function editDraft() {
        state.essayText = ta.value;
        updateWordCountDom(ta.value);
        const changed = state.resultText !== ta.value;
        const warning = container.querySelector('#wr-stale');
        if (warning) warning.hidden = !changed;
        container.querySelectorAll('[data-wr-revise], [data-wr-apply-up]').forEach(btn => { btn.disabled = changed; });
        if (state.demoReturn) return;
        draftDirty = true;
        if (draftSaveDebounceId) clearTimeout(draftSaveDebounceId);
        if (ta.value.length > 30000) {
          updateDraftStatus('超过 30,000 字符，暂未保存');
          return;
        }
        updateDraftStatus('正在编辑…');
        draftSaveDebounceId = setTimeout(() => persistDraftNow(false), 1000);
      }
      ta.addEventListener('input', editDraft);

      function focusDraft(evidence) {
        const box = container.querySelector('#wr-essay-textarea');
        box.focus();
        if (evidence && box.value.slice(evidence.index, evidence.index + evidence.text.length) === evidence.text) {
          box.setSelectionRange(evidence.index, evidence.index + evidence.text.length);
        }
        box.scrollIntoView({ block: 'center' });
      }

      const saveBtn = container.querySelector('#wr-save-draft-btn');
      if (saveBtn) saveBtn.addEventListener('click', () => persistDraftNow(true));

      const clearBtn = container.querySelector('#wr-clear-draft-btn');
      if (clearBtn) clearBtn.addEventListener('click', function () {
        if ((state.essayText || state.firstDraft) && !window.confirm('清空本题的作文和初稿对照？其他题目的草稿会保留。')) return;
        reviewSerial++;
        Object.assign(state, { essayText: '', resultText: '', firstDraft: '', firstDiag: null, rewriteGoal: null, diagnosticResult: null, analyzing: false });
        persistDraftNow(false);
        renderStudioFull();
        focusDraft();
      });

      const restore = container.querySelector('#wr-restore');
      if (restore) restore.addEventListener('click', function () {
        if (state.essayText !== state.firstDraft && !window.confirm('恢复初稿会替换当前修订稿，确定继续？')) return;
        ta.value = state.firstDraft;
        editDraft();
        focusDraft();
      });

      function previewModel(high) {
        if (!state.demoReturn) {
          if (draftDirty) persistDraftNow(false);
          state.demoReturn = {
            essayText: state.essayText, firstDraft: state.firstDraft, firstDiag: state.firstDiag,
            diagnosticResult: state.diagnosticResult, resultText: state.resultText, rewriteGoal: state.rewriteGoal
          };
        }
        reviewSerial++;
        const model = high ? models[models.length - 1] : models[0];
        const essayText = model ? model.text : DEMO_FALLBACK_ESSAYS[state.taskType + (high ? '_85' : '_60')];
        Object.assign(state, { essayText, firstDraft: '', firstDiag: null, rewriteGoal: null, resultText: '', diagnosticResult: null, analyzing: false });
        renderStudioFull();
        focusDraft();
      }
      container.querySelector('#wr-demo-60-btn').addEventListener('click', () => previewModel(false));
      container.querySelector('#wr-demo-85-btn').addEventListener('click', () => previewModel(true));
      const exitDemo = container.querySelector('#wr-exit-demo');
      if (exitDemo) exitDemo.addEventListener('click', function () {
        reviewSerial++;
        Object.assign(state, state.demoReturn, { demoReturn: null, analyzing: false });
        renderStudioFull();
        focusDraft();
      });

      analyzeBtn.addEventListener('click', async function () {
        if (state.analyzing) return;
        if (!countEnglishWords(state.essayText)) return App.toast('请先写一段英文。', 'warning');
        if (state.essayText.length > 30000) return App.toast('请把正文缩短到 30,000 字符以内。', 'warning');
        const ticket = ++reviewSerial;
        const live = () => validSession() && ticket === reviewSerial;
        const body = snapshot();
        body.preview = !!state.demoReturn;
        body.firstDraft = body.firstDraft || body.text;
        state.analyzing = true;
        analyzeBtn.disabled = true;
        analyzeBtn.textContent = '正在检查…';
        if (draftSaveDebounceId) clearTimeout(draftSaveDebounceId);
        draftSaveDebounceId = null;
        try {
          const pending = saveSerial.then(() => {
            if (live()) return App.apiPost('/api/writing/analyze', body);
          });
          saveSerial = pending.catch(() => {});
          const result = await pending;
          if (!live()) return;
          if (!result || !result.assessment) throw new Error('未收到完整的规则检查结果');
          if (state.essayText !== body.text) {
            App.toast('检查期间正文有变化，请重新检查。', 'info');
            return;
          }
          state.firstDraft = body.firstDraft;
          if (state.firstDraft === body.text) state.firstDiag = result;
          else if (!state.firstDiag) {
            // On reload the stored first version supplies the same baseline.
            const first = await App.apiPost('/api/writing/analyze', {
              taskType: body.taskType, promptId: body.promptId, text: body.firstDraft, preview: true
            }).catch(() => null);
            if (!live() || state.essayText !== body.text) return;
            state.firstDiag = first && first.assessment ? first : null;
          }
          state.resultText = body.text;
          state.diagnosticResult = result;
          if (!body.preview) {
            draftDirty = false;
            const draft = snapshot();
            localDrafts.set(body.promptId, draft);
            const user = App.state.userState;
            if (user) {
              user.essayDrafts = user.essayDrafts || {};
              user.essayDrafts[body.promptId] = draft;
            }
            const key = body.promptId + ':' + writingKey(body.text);
            if (App.recordPractice && result.assessment.allowPractice && !creditedDrafts.has(key)) {
              creditedDrafts.add(key);
              App.recordPractice({
                skill: 'writing', unitId: body.promptId, tag: body.taskType === 'task1' ? 'Task 1' : 'Task 2',
                retry: writingKey(body.text) !== writingKey(body.firstDraft), words: result.metrics.wordCount,
                focus: result.assessment.issues[0].action.slice(0, 50)
              });
            }
          }
        } catch (err) {
          if (live()) {
            App.toast('检查请求失败，请稍后重试。', 'error');
            if (draftDirty) persistDraftNow(false);
          }
        } finally {
          if (live()) {
            state.analyzing = false;
            renderStudioFull();
            const report = container.querySelector('#wr-report');
            if (report && state.resultText === state.essayText) {
              report.focus({ preventScroll: true });
              report.scrollIntoView({ block: 'start' });
            }
          }
        }
      });

      container.querySelectorAll('[data-wr-lookup]').forEach(btn => {
        btn.addEventListener('click', () => App.lookupWord(btn.dataset.wrLookup, btn));
      });
      container.querySelectorAll('[data-wr-revise]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = state.diagnosticResult.assessment.issues[Number(btn.dataset.wrRevise)];
          if (!item) return;
          state.rewriteGoal = item;
          container.querySelector('#wr-rewrite-target').textContent = '本次目标 · ' + item.action;
          focusDraft(item.evidence);
        });
      });
      container.querySelectorAll('[data-wr-apply-up]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = state.diagnosticResult.upgradeSuggestions[Number(btn.dataset.wrApplyUp)];
          if (!item || state.resultText !== ta.value || ta.value.slice(item.index, item.index + item.length) !== item.matchedText) return;
          let replacement = btn.dataset.wrRep.replace(/\s*\([^)]*\)\s*/g, '').replace(/,\s*$/, '').trim();
          if (!replacement) return;
          if (/^[A-Z]/.test(item.matchedText)) replacement = replacement[0].toUpperCase() + replacement.slice(1);
          ta.setRangeText(replacement, item.index, item.index + item.length, 'select');
          editDraft();
          focusDraft();
          App.toast('请核对新句的搭配，再检查修订稿。', 'info');
        });
      });
    }

    function stopTracks(stream) {
      if (stream) stream.getTracks().forEach(track => track.stop());
    }

    function discardOral() {
      const current = oral;
      if (!current) return;
      oral = null;
      current.request = null;
      clearInterval(current.timer);
      if (current.recorder && current.recorder.state !== 'inactive') {
        try { current.recorder.stop(); } catch (_) { /* stream may already have ended */ }
      }
      stopTracks(current.stream);
      for (const take of current.rounds) if (take.url) URL.revokeObjectURL(take.url);
    }

    function allowOralSwitch() {
      return !oral || (oral.stage === 'ready' && !oral.notes && !oral.rounds.length) ||
        window.confirm('切换后会清除本轮的临时录音和笔记。确定切换吗？');
    }

    function pauseHiddenOral(event) {
      if (!oral || (!document.hidden && event.type !== 'pagehide')) return;
      if (oral.stage === 'speaking') finishAnswer();
      else if (oral.stage === 'prep' || oral.stage === 'requesting') cancelOralStart();
    }

    function cancelOralStart(notice = '') {
      clearInterval(oral.timer);
      oral.request = null;
      oral.stage = 'ready';
      oral.remaining = oral.task.duration;
      oral.notice = notice;
      renderStudioFull();
    }

    function changeOralTask(topicIdx, key) {
      const topic = topicSets[topicIdx];
      const tasks = oralTasks(topic);
      const task = tasks.find(item => item.key === key) || tasks[0];
      const transferring = state.spSubTab === 'transfer';
      if (!task) return;
      if (oral && oral.task.key === task.key && topicIdx === state.selectedTopicIdx) {
        container.querySelector('.prod-oral').scrollIntoView({ block: 'start' });
        return;
      }
      if (!allowOralSwitch()) {
        container.querySelector('#sp-topic-select').value = state.selectedTopicIdx;
        if (!transferring) container.querySelector('#sp-item-select').value = oral.task.key;
        return;
      }
      App.stopSpeaking();
      discardOral();
      state.selectedTopicIdx = topicIdx;
      oral = transferring ? newTransfer(topic) : newOral(task);
      renderStudioFull();
      container.querySelector('.prod-oral').scrollIntoView({ block: 'start' });
    }

    function startOralTimer(preparing) {
      const practice = oral;
      clearInterval(practice.timer);
      App.stopSpeaking();
      practice.stage = preparing ? 'prep' : 'speaking';
      practice.remaining = preparing ? 60 : practice.task.duration;
      practice.startedAt = Date.now();
      const end = practice.startedAt + practice.remaining * 1000;
      renderStudioFull();
      if (!preparing) container.querySelector('#sp-round').focus({ preventScroll: true });
      container.querySelector('#sp-round').scrollIntoView({ block: 'nearest' });
      practice.timer = setInterval(() => {
        if (oral !== practice) return;
        const next = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        if (next !== practice.remaining) {
          practice.remaining = next;
          const clock = container.querySelector('#sp-timer-display');
          if (clock) clock.textContent = formatMMSS(next);
        }
        if (next) return;
        clearInterval(practice.timer);
        if (preparing) {
          practice.notice = '准备结束，已开始纯计时。';
          startOralTimer(false);
        } else finishAnswer();
      }, 250);
    }

    function addTake(practice, seconds, audio = {}) {
      if (oral !== practice || !validSession()) {
        if (audio.url) URL.revokeObjectURL(audio.url);
        return;
      }
      practice.recorder = null;
      practice.stream = null;
      practice.stage = 'review';
      practice.remaining = practice.task.duration;
      practice.rounds.push({ seconds, listened: false, ...audio });
      renderStudioFull();
      const round = container.querySelector('#sp-round');
      round.focus({ preventScroll: true });
      round.scrollIntoView({ block: 'nearest' });
    }

    function finishAnswer() {
      const practice = oral;
      if (!practice || practice.stage !== 'speaking') return;
      clearInterval(practice.timer);
      practice.notice = '';
      const elapsed = Math.floor((Date.now() - practice.startedAt) / 1000);
      practice.seconds = Math.min(practice.task.duration, Math.max(0, elapsed));
      const recorder = practice.recorder;
      if (recorder && recorder.state !== 'inactive') {
        practice.stage = 'saving';
        try {
          recorder.stop();
          stopTracks(practice.stream);
          renderStudioFull();
          return; // MediaRecorder.onstop collects the final dataavailable event.
        } catch (_) {
          practice.notice = '回放生成失败，可以凭记忆自评，或再回答一次。';
        }
      }
      stopTracks(practice.stream);
      addTake(practice, practice.seconds);
    }

    async function startOralRecording() {
      const practice = oral;
      if (practice.stage !== 'ready' && practice.stage !== 'prep') return;
      clearInterval(practice.timer);
      App.stopSpeaking();
      practice.notice = '';
      practice.stage = 'requesting';
      practice.remaining = practice.task.duration;
      const request = {};
      practice.request = request;
      const current = () => oral === practice && practice.request === request && validSession();
      renderStudioFull();
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!current()) return stopTracks(stream);
        const recorder = new window.MediaRecorder(stream);
        const chunks = [];
        practice.stream = stream;
        practice.recorder = recorder;
        recorder.ondataavailable = event => {
          if (current() && event.data && event.data.size) chunks.push(event.data);
        };
        recorder.onerror = () => {
          if (!current()) return;
          practice.request = null;
          practice.recorder = null;
          practice.stream = null;
          stopTracks(stream);
          cancelOralStart('录音中断，请重试或选择只计时。');
        };
        recorder.onstop = () => {
          stopTracks(stream);
          if (!current() || practice.recorder !== recorder) return;
          practice.request = null;
          clearInterval(practice.timer);
          const elapsed = Math.floor((Date.now() - practice.startedAt) / 1000);
          const seconds = practice.stage === 'saving' ? practice.seconds : Math.min(practice.task.duration, Math.max(0, elapsed));
          const mime = recorder.mimeType || (chunks[0] && chunks[0].type) || 'audio/webm';
          const ext = /mp4|aac/i.test(mime) ? 'm4a' : /ogg/i.test(mime) ? 'ogg' : 'webm';
          let url;
          try {
            if (chunks.length) url = URL.createObjectURL(new Blob(chunks, { type: mime }));
          } catch (_) { /* A timer-only review remains available. */ }
          if (!url) practice.notice = '没有可回放的音频。可以凭记忆自评，或重新作答。';
          addTake(practice, seconds, { url, ext });
        };
        recorder.start();
        startOralTimer(false);
      } catch (_) {
        stopTracks(stream);
        if (!current()) return;
        practice.stream = null;
        practice.recorder = null;
        cancelOralStart('麦克风不可用或未获授权。选择“只计时”即可继续。');
      }
    }

    function saveOralReview() {
      if (oral.stage !== 'review') return;
      const take = oral.rounds.at(-1);
      const retry = oral.rounds.length === 2;
      if (take.seconds < 3) return;
      if (take.url && !take.listened && !take.failed) return App.toast('请先播放这一遍的录音，再做自评。', 'info');
      const ratings = oral.pair ? TRANSFER_RATINGS : RATINGS;
      if ((!oral.pair && !ORAL_FOCUS[oral.focus]) || (retry && !ratings[oral.rating])) return App.toast('请选择一项自评。', 'info');
      const note = retry ? oral.change : oral.observation;
      if (note.trim().length < 2) return App.toast('记下一个能回想起来的具体片段。', 'info');
      if (oral.pair && retry && oral.observation.trim() === note.trim()) {
        return App.toast('写一个和第一题不同的细节，或指出还需要补什么。', 'info');
      }
      const focus = oral.pair ? { title: '跨题练习', action: oral.pair.goal } : ORAL_FOCUS[oral.focus];
      const topic = topicSets[state.selectedTopicIdx];
      if (oral.pair && !retry) {
        oral.task = oral.cards[1];
        oral.notes = '';
      }
      oral.stage = retry ? 'done' : 'ready';
      oral.notice = '';
      if (App.recordPractice) App.recordPractice({
        skill: 'speaking', unitId: topic.id, tag: oral.pair ? 'Part 2 · 迁移' : oral.task.label,
        seconds: take.seconds, retry,
        focus: (focus.title + ' · ' + (retry ? ratings[oral.rating] : focus.action)).slice(0, 50)
      });
      renderStudioFull();
      if (oral.pair && !retry) container.querySelector('.prod-oral').scrollIntoView({ block: 'start' });
      else container.querySelector('#sp-round').scrollIntoView({ block: 'nearest' });
    }

    function bindOralEvents() {
      if (!oral) return;
      const practice = oral;
      const topic = topicSets[state.selectedTopicIdx];
      const on = (selector, event, listener) => {
        const el = container.querySelector(selector);
        if (el) el.addEventListener(event, listener);
      };
      const click = (id, fn) => on('#' + id, 'click', fn);
      on('#sp-topic-select', 'change', e => changeOralTask(Number(e.target.value), '2-0'));
      on('#sp-item-select', 'change', e => changeOralTask(state.selectedTopicIdx, e.target.value));
      on('#sp-p2-scratchpad', 'input', e => { practice.notes = e.target.value; });
      click('sp-reveal-all-qa-btn', e => {
        const btn = e.currentTarget;
        const expand = btn.getAttribute('aria-expanded') !== 'true';
        container.querySelectorAll('.prod-question').forEach(el => { el.open = expand; });
        btn.setAttribute('aria-expanded', String(expand));
        btn.textContent = expand ? '收起全部回答' : '展开全部回答';
      });
      container.querySelectorAll('[data-sp-practice]').forEach(btn => {
        btn.addEventListener('click', () => changeOralTask(state.selectedTopicIdx, btn.dataset.spPractice));
      });
      click('sp-start-prep-btn', () => { practice.notice = ''; startOralTimer(true); });
      click('sp-stop-timer-btn', () => cancelOralStart());
      click('sp-start-speak-btn', () => { practice.notice = ''; startOralTimer(false); });
      click('sp-rec-start-btn', startOralRecording);
      click('sp-rec-stop-btn', finishAnswer);
      click('sp-cancel-mic', () => cancelOralStart());
      container.querySelectorAll('[data-sp-audio]').forEach(audio => {
        const take = practice.rounds[Number(audio.dataset.spAudio)];
        audio.addEventListener('play', () => {
          App.stopSpeaking();
          container.querySelectorAll('[data-sp-audio]').forEach(other => { if (other !== audio) other.pause(); });
        });
        audio.addEventListener('timeupdate', () => {
          if (!audio.paused && audio.currentTime >= 1) take.listened = true;
        });
        audio.addEventListener('ended', () => { take.listened = true; });
        audio.addEventListener('error', () => {
          take.failed = true;
          const help = container.querySelector('#sp-replay-help');
          if (oral === practice && help) help.textContent = '设备无法回放这段录音。请复述原句，凭记忆自评。';
        });
      });
      container.querySelectorAll('input[name="sp-focus"]').forEach(el => {
        el.addEventListener('change', () => {
          practice.focus = el.value;
          container.querySelector('#sp-goal').textContent = ORAL_FOCUS[el.value].action;
        });
      });
      container.querySelectorAll('input[name="sp-rating"]').forEach(el => {
        el.addEventListener('change', () => { practice.rating = el.value; });
      });
      on('#sp-observation', 'input', e => {
        if (practice.rounds.length === 2) practice.change = e.target.value;
        else practice.observation = e.target.value;
      });
      click('sp-save-review', saveOralReview);
      click('sp-redo', () => {
        const take = practice.rounds.at(-1);
        if (take.url && !window.confirm('重答将清除这一遍的临时录音，确定吗？')) return;
        practice.rounds.pop();
        if (take.url) URL.revokeObjectURL(take.url);
        if (!practice.rounds.length) { practice.focus = ''; practice.observation = ''; }
        practice.rating = '';
        practice.change = '';
        cancelOralStart();
      });
      click('sp-next', () => {
        if (practice.pair) return changeOralTask((state.selectedTopicIdx + 1) % topicSets.length, '2-0');
        const tasks = oralTasks(topic);
        const idx = tasks.findIndex(task => task.key === practice.task.key);
        const next = tasks[(idx + 1) % tasks.length];
        changeOralTask(state.selectedTopicIdx, next.key);
      });
      click('sp-reset', () => {
        if (!allowOralSwitch()) return;
        discardOral();
        oral = practice.pair ? newTransfer(topic) : newOral(practice.task);
        renderStudioFull();
      });
    }

    function bindSpeakingEvents() {
      container.querySelectorAll('[data-sp-subtab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const next = btn.getAttribute('data-sp-subtab');
          if (next === state.spSubTab) return;
          if (!allowOralSwitch()) return;
          App.stopSpeaking();
          discardOral();
          state.spSubTab = next;
          renderStudioFull();
        });
      });

      /* Generic TTS buttons across Speaking sub-tabs */
      container.querySelectorAll('[data-sp-say]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const txt = btn.getAttribute('data-sp-say');
          if (txt) App.speak(txt);
        });
      });

      if (state.spSubTab === 'anchors') {
        const storyBox = document.getElementById('sp-anchor-story-box');
        if (storyBox) enableSingleClickWordLookup(storyBox);

        container.querySelectorAll('[data-sp-anchor]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            App.stopSpeaking();
            state.selectedAnchorIdx = Number(btn.getAttribute('data-sp-anchor')) || 0;
            renderStudioFull();
          });
        });

        const curAnc = storyAnchors[Math.min(Math.max(0, state.selectedAnchorIdx), Math.max(0, storyAnchors.length - 1))];
        const storyEn = curAnc ? (curAnc.storyEnglishBand8 || curAnc.storyEn || curAnc.englishStory || curAnc.story || '') : '';

        container.querySelectorAll('[data-sp-anc-tts]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const acc = btn.getAttribute('data-sp-anc-tts') || 'en-GB';
            const rate = Number(btn.getAttribute('data-rate')) || 1.0;
            if (storyEn) App.speak(storyEn, { accent: acc, rate: rate });
          });
        });

        const stopBtn = document.getElementById('sp-anc-stop-tts');
        if (stopBtn) stopBtn.addEventListener('click', function () { App.stopSpeaking(); });

        const zhBtn = document.getElementById('sp-anc-zh-btn');
        if (zhBtn) {
          zhBtn.addEventListener('click', function () {
            state.anchorShowZh = !state.anchorShowZh;
            renderStudioFull();
          });
        }

        container.querySelectorAll('[data-sp-chunk-tts]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const ch = btn.getAttribute('data-sp-chunk-tts');
            if (ch) App.speak(ch);
          });
        });

        container.querySelectorAll('[data-sp-cue-badge]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const idx = Number(btn.getAttribute('data-sp-cue-badge')) || 0;
            const itemEl = document.getElementById('sp-adapt-item-' + idx) || document.getElementById('sp-adapt-guide-section');
            if (itemEl) {
              itemEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
              itemEl.style.outline = '2px solid var(--emerald)';
              setTimeout(function () { itemEl.style.outline = ''; }, 1400);
            }
          });
        });
      } else if (state.spSubTab === 'simulator' || state.spSubTab === 'transfer') {
        bindOralEvents();
      } else {
        /* Examiner Samples Filters */
        container.querySelectorAll('[data-sp-sband]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            App.stopSpeaking();
            state.sampleBandFilter = btn.getAttribute('data-sp-sband') || 'ALL';
            renderStudioFull();
          });
        });
      }
    }

    document.addEventListener('visibilitychange', pauseHiddenOral);
    window.addEventListener('pagehide', pauseHiddenOral);
    renderStudioFull();
  };
})();
