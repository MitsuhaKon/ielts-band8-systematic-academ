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

  function stripAlnumCompact(raw) {
    return normalizeAnswerText(raw).replace(/[\s-]+/g, '');
  }

  function checkQuestionAnswer(q, userRaw) {
    if (!q || userRaw === null || userRaw === undefined) return false;
    const trimmedUser = String(userRaw).trim();
    if (!trimmedUser) return false;

    const qType = String(q.type || '').toUpperCase();
    const candidates = [];
    if (q.answer !== undefined && q.answer !== null && String(q.answer).trim() !== '') {
      candidates.push(String(q.answer));
    }
    if (Array.isArray(q.acceptedAnswers)) {
      q.acceptedAnswers.forEach(function (a) {
        if (a !== undefined && a !== null && String(a).trim() !== '') {
          candidates.push(String(a));
        }
      });
    }

    const normUser = normalizeAnswerText(trimmedUser);
    if (!normUser) return false;

    for (let i = 0; i < candidates.length; i++) {
      const normCand = normalizeAnswerText(candidates[i]);
      if (!normCand) continue;
      if (normUser === normCand) return true;

      // For GAP reference codes / dates with hyphens (e.g. F-R-E-9-9-2 vs FRE992)
      if (qType === 'GAP') {
        if (/\d/.test(normCand) && stripAlnumCompact(normUser) === stripAlnumCompact(normCand)) {
          return true;
        }
      }

      // For MCQ / HEADING if answer is letter/roman prefix vs full option text
      if (qType === 'MCQ' || qType === 'HEADING') {
        const userPrefixMatch = normUser.match(/^([a-z]|[ivx]+)\.\s+/);
        const candPrefixMatch = normCand.match(/^([a-z]|[ivx]+)\.\s+/);
        if (userPrefixMatch && normCand === userPrefixMatch[1]) return true;
        if (candPrefixMatch && normUser === candPrefixMatch[1]) return true;
      }
    }

    if (typeof q.answerIndex === 'number' && Array.isArray(q.options) && q.options[q.answerIndex] !== undefined) {
      if (normUser === normalizeAnswerText(q.options[q.answerIndex])) return true;
    }

    return false;
  }

  function estimateReceptiveBand(correct, total) {
    if (!total || total <= 0) return '5.0';
    const scaled40 = Math.round((correct / total) * 40);
    if (scaled40 >= 39) return '9.0';
    if (scaled40 >= 37) return '8.5';
    if (scaled40 >= 35) return '8.0';
    if (scaled40 >= 33) return '7.5';
    if (scaled40 >= 30) return '7.0';
    if (scaled40 >= 27) return '6.5';
    if (scaled40 >= 23) return '6.0';
    if (scaled40 >= 19) return '5.5';
    if (scaled40 >= 15) return '5.0';
    return '4.5';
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
    App.registerCleanup(function () {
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
    } catch (err) {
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
    const completedRecords = getPracticeRecordMap('sentence-surgery');

    let initialId = p.id || allSentences[0].id;
    if (p.index !== undefined && allSentences[Number(p.index)]) {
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
      quizAnswers: {} // { [sentenceId]: selectedOptionIdx }
    };

    function getFilteredList() {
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

      const solvedCount = allSentences.filter(function (s) {
        return Boolean(completedRecords[s.id] && Number(completedRecords[s.id].score) > 0) ||
          (typeof state.quizAnswers[s.id] === 'number' && s.checkQuestion && state.quizAnswers[s.id] === s.checkQuestion.answerIndex);
      }).length;

      container.innerHTML =
        '<div class="page-header">' +
          '<div>' +
            '<div class="flex items-center gap-sm flex-wrap">' +
              '<h1 class="page-title"> ' + esc((labRes && labRes.title) || '雅思长难句解剖手术室') + '</h1>' +
              '<span class="badge badge-emerald">已攻克 ' + solvedCount + ' / ' + allSentences.length + ' 句</span>' +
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
        '<div class="card mb-md no-lookup">' +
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
                const isDone = Boolean(completedRecords[item.id] && Number(completedRecords[item.id].score) > 0) ||
                  (typeof state.quizAnswers[item.id] === 'number' && item.checkQuestion && state.quizAnswers[item.id] === item.checkQuestion.answerIndex);
                const cls = 'q-nav-dot' + (isCur ? ' current' : (isDone ? ' answered' : ''));
                return (
                  '<button type="button" class="' + cls + '" style="width:36px;height:32px;" data-ss-jump="' + esc(item.id) + '" title="' + esc(item.difficulty + ' · ' + item.sourceTopic) + '">' +
                    origNum +
                  '</button>'
                );
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +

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
              '<button type="button" class="btn btn-ghost btn-sm" id="ss-stop-tts">⏹ 停止</button>' +
            '</div>' +
          '</div>' +

          /* Academic Sentence Display */
          '<div id="ss-sentence-display" class="surgery-text" style="padding:14px 16px;background:var(--bg-surface-alt);border-radius:var(--radius-md);border:1px solid var(--border-color);">' +
            buildSurgicalSentenceHtml(sent, state.showTrunk, state.showClauses) +
          '</div>' +
          '<div class="text-xs text-muted mt-xs no-lookup">提示：先盲读找主句谓语动词，再依次打开下方手术开关核对；点击句中任意英文单词可即刻查词并加入生词本。</div>' +

          /* 4 Interactive Surgical Switches */
          '<div class="surgery-toggle-bar mt-md no-lookup">' +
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
          '</div>' +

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
                '<h2 class="card-title">随堂主干快检（检验你是否真正抓准了核心结构）</h2>' +
                (hasAnsweredQuiz
                  ? (selectedAnsIdx === correctIdx
                      ? '<span class="badge badge-emerald">本句已通关</span>'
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
                      '<button type="button" class="' + cls + '" data-ss-opt="' + oIdx + '">' +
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

      const diffSel = document.getElementById('ss-diff-select');
      if (diffSel) {
        diffSel.addEventListener('change', function () {
          state.difficultyFilter = diffSel.value;
          renderSurgeryWorkspace();
        });
      }

      const topicSel = document.getElementById('ss-topic-select');
      if (topicSel) {
        topicSel.addEventListener('change', function () {
          state.topicFilter = topicSel.value;
          renderSurgeryWorkspace();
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
            state[key] = !state[key];
            renderSurgeryWorkspace();
          }
        });
      });

      const toggleAllBtn = document.getElementById('ss-toggle-all');
      if (toggleAllBtn) {
        toggleAllBtn.addEventListener('click', function () {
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
          const picked = Number(btn.getAttribute('data-ss-opt'));
          state.quizAnswers[sent.id] = picked;
          const isCorrect = picked === correctIdx;
          if (isCorrect) {
            state.showTrunk = true;
            completedRecords[sent.id] = { itemId: sent.id, score: 1, total: 1 };
          }
          saveUserProgress('savePracticeResult', {
            module: 'sentence-surgery',
            itemId: sent.id,
            title: '长难句 ' + sent.id.toUpperCase() + ' · ' + (sent.sourceTopic || ''),
            score: isCorrect ? 1 : 0,
            total: 1,
            correct: isCorrect
          });
          renderSurgeryWorkspace();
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

  window.Views.renderReading = async function (container, params) {
    const p = params || {};
    let timerInterval = null;

    function stopReadingTimer() {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }

    App.registerCleanup(function () {
      stopReadingTimer();
      App.stopSpeaking();
    });

    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在启动 CD-IELTS 阅读双栏机考舱...</p>' +
      '</div>';

    let readRes = null;
    try {
      readRes = await App.apiGet('/api/labs/reading');
    } catch (err) {
      container.innerHTML =
        '<div class="callout callout-rose">' +
          '<div class="callout-title">无法加载阅读真题机考数据</div>' +
          '<p>' + esc(err.message) + '</p>' +
        '</div>';
      return;
    }

    const passages = Array.isArray(readRes)
      ? readRes
      : (Array.isArray(readRes && readRes.passages) ? readRes.passages : []);

    if (!passages.length) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<h3>阅读机考篇章正在准备中</h3>' +
          '<p class="mt-xs">本地阅读模考数据尚未就绪，请稍后刷新重试。</p>' +
        '</div>';
      return;
    }

    const recordMap = getPracticeRecordMap('reading');
    let initialPassageId = p.id || passages[0].id;
    if (!passages.some(function (x) { return x.id === initialPassageId; })) {
      initialPassageId = passages[0].id;
    }

    const state = {
      passageId: initialPassageId,
      showSelectorCards: true,
      fontSizeIndex: 1, // 0: 14.5px, 1: 16.2px, 2: 18.2px
      showBilingualZh: false,
      submitted: false,
      answers: {}, // { [qId]: string }
      userHighlights: {}, // { [paraLabel]: string[] }
      paraNotes: {}, // { [paraLabel]: string }
      activeEvidence: null, // { qId, locateParagraph, evidenceQuote }
      remainingSec: 20 * 60,
      initialSec: 20 * 60,
      timerRunning: false
    };

    const FONT_SIZES = [
      { label: '小号 A-', px: '14.5px' },
      { label: '标准 A', px: '16.2px' },
      { label: '大号 A+', px: '18.2px' }
    ];

    function initPassageSession(newPassageId) {
      stopReadingTimer();
      state.passageId = newPassageId;
      const cur = passages.find(function (x) { return x.id === newPassageId; }) || passages[0];
      const mins = Number(cur.recommendedMinutes) || 20;
      state.initialSec = mins * 60;
      state.remainingSec = state.initialSec;
      state.timerRunning = false;
      state.submitted = false;
      state.showBilingualZh = false;
      state.answers = {};
      state.userHighlights = {};
      state.paraNotes = {};
      state.activeEvidence = null;
    }

    initPassageSession(initialPassageId);

    function updateTimerDomOnly() {
      const digitsEl = document.getElementById('cd-timer-digits');
      const toggleBtn = document.getElementById('cd-timer-toggle');
      if (digitsEl) {
        digitsEl.textContent = formatMMSS(state.remainingSec);
        digitsEl.classList.toggle('urgent', state.remainingSec <= 180 && state.remainingSec > 0);
      }
      if (toggleBtn) {
        toggleBtn.textContent = state.timerRunning ? '⏸ 暂停' : '▶ 开始计时';
      }
    }

    function toggleTimer() {
      if (state.timerRunning) {
        stopReadingTimer();
        state.timerRunning = false;
        updateTimerDomOnly();
      } else {
        if (state.remainingSec <= 0) {
          state.remainingSec = state.initialSec;
        }
        state.timerRunning = true;
        updateTimerDomOnly();
        timerInterval = setInterval(function () {
          if (state.remainingSec > 0) {
            state.remainingSec -= 1;
            updateTimerDomOnly();
            if (state.remainingSec === 180) {
              App.toast('距离建议交卷时间仅剩 3 分钟，请检查未填题号！', 'warning');
            }
          } else {
            stopReadingTimer();
            state.timerRunning = false;
            updateTimerDomOnly();
            App.toast('本篇建议计时结束！您可以点击「交卷并查看8.5分精析」。', 'info');
          }
        }, 1000);
      }
    }

    function renderLeftPassageInner(passage) {
      const leftEl = document.getElementById('cd-reading-left');
      if (!leftEl) return;
      leftEl.style.fontSize = FONT_SIZES[state.fontSizeIndex].px;

      const paras = Array.isArray(passage.paragraphs) ? passage.paragraphs : [];
      leftEl.innerHTML =
        '<div class="mb-md" style="border-bottom:1px solid var(--border-color);padding-bottom:12px;">' +
          '<div class="flex items-center gap-xs flex-wrap mb-xs no-lookup">' +
            '<span class="badge badge-navy">ACADEMIC READING PASSAGE</span>' +
            '<span class="badge badge-gold">目标 Band ' + esc(passage.targetBand || '7.5') + '</span>' +
            '<span class="badge badge-purple">' + esc(passage.topic || '') + '</span>' +
          '</div>' +
          '<h2 style="font-size:21px;font-family:var(--font-serif);">' + esc(passage.title) + '</h2>' +
          (passage.sourceAttribution
            ? '<div class="text-xs text-muted mt-xs no-lookup">' + esc(passage.sourceAttribution) + ' · 单击/双击任意英文词即查释义，拖选词句后点顶部「荧光笔」可高亮标记</div>'
            : '') +
        '</div>' +
        paras.map(function (para) {
          const lbl = String(para.label || '');
          const isEvFocus = Boolean(state.activeEvidence && state.activeEvidence.locateParagraph === lbl);
          const evQuotes = isEvFocus && state.activeEvidence.evidenceQuote ? [state.activeEvidence.evidenceQuote] : [];
          const usrHls = state.userHighlights[lbl] || [];
          const noteText = state.paraNotes[lbl] || '';

          return (
            '<div id="cd-para-' + esc(lbl) + '" class="cd-para-block' + (isEvFocus ? ' evidence-focus' : '') + '" data-para-label="' + esc(lbl) + '">' +
              '<div class="flex-between items-center mb-xs no-lookup">' +
                '<div class="flex items-center">' +
                  '<span class="cd-para-badge">' + esc(lbl) + '</span>' +
                  '<span class="text-xs font-bold text-muted" style="font-family:var(--font-sans);">Paragraph ' + esc(lbl) + '</span>' +
                  (isEvFocus
                    ? '<span class="badge badge-emerald" style="margin-left:8px;">第 ' + esc(state.activeEvidence.qNum) + ' 题原文出题证据句</span>'
                    : '') +
                '</div>' +
                '<div class="flex items-center gap-xs">' +
                  '<button type="button" class="btn btn-ghost btn-sm" style="font-family:var(--font-sans);padding:2px 8px;font-size:11.5px;" data-para-tts="' + esc(lbl) + '">朗读本段</button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" style="font-family:var(--font-sans);padding:2px 8px;font-size:11.5px;" data-para-note="' + esc(lbl) + '">' +
                    (noteText ? '修改段意批注' : '记段意') +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<div class="cd-para-en">' +
                buildReadingParagraphHtml(para.en, evQuotes, usrHls) +
              '</div>' +
              (noteText
                ? '<div class="cd-para-note no-lookup"><strong>段落笔记 (' + esc(lbl) + ')：</strong>' + esc(noteText) + '</div>'
                : '') +
              (state.showBilingualZh && para.zh
                ? '<div class="cd-para-zh no-lookup"><strong> 精读参考译文：</strong>' + esc(para.zh) + '</div>'
                : '') +
            '</div>'
          );
        }).join('');

      enableSingleClickWordLookup(leftEl);

      leftEl.querySelectorAll('[data-para-tts]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const lbl = btn.getAttribute('data-para-tts');
          const found = paras.find(function (x) { return String(x.label) === lbl; });
          if (found && found.en) App.speak(found.en);
        });
      });

      leftEl.querySelectorAll('[data-para-note]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const lbl = btn.getAttribute('data-para-note');
          const prev = state.paraNotes[lbl] || '';
          App.openModal('Paragraph ' + lbl + ' 结构与段意速记', (
            '<p class="text-sm text-muted mb-sm">做 List of Headings 和段落信息匹配题时，养成用 5~10 个字概括本段核心转折的好习惯：</p>' +
            '<textarea id="cd-modal-note-input" class="textarea" placeholder="例如：无损3D CT技术揭开内部30枚齿轮与操作铭文...">' + esc(prev) + '</textarea>'
          ), {
            size: 'sm',
            footerHtml:
              '<button type="button" class="btn btn-ghost btn-sm" id="cd-note-clear">清空批注</button>' +
              '<button type="button" class="btn btn-primary btn-sm" id="cd-note-save">保存批注</button>',
            onOpen: function (bodyEl, footerEl) {
              const inp = bodyEl.querySelector('#cd-modal-note-input');
              if (inp) inp.focus();
              const saveB = footerEl.querySelector('#cd-note-save');
              const clrB = footerEl.querySelector('#cd-note-clear');
              if (saveB) {
                saveB.onclick = function () {
                  const val = inp ? inp.value.trim() : '';
                  if (val) state.paraNotes[lbl] = val;
                  else delete state.paraNotes[lbl];
                  App.closeModal();
                  renderLeftPassageInner(passage);
                };
              }
              if (clrB) {
                clrB.onclick = function () {
                  delete state.paraNotes[lbl];
                  App.closeModal();
                  renderLeftPassageInner(passage);
                };
              }
            }
          });
        });
      });
    }

    function renderReadingFull() {
      const passage = passages.find(function (x) { return x.id === state.passageId; }) || passages[0];
      const questions = Array.isArray(passage.questions) ? passage.questions : [];
      const paraphraseTable = Array.isArray(passage.paraphraseTable) ? passage.paraphraseTable : [];

      let correctCount = 0;
      let answeredCount = 0;
      questions.forEach(function (q) {
        const ans = state.answers[q.id];
        if (ans !== undefined && String(ans).trim() !== '') answeredCount++;
        if (state.submitted && checkQuestionAnswer(q, ans)) correctCount++;
      });
      const estBand = estimateReceptiveBand(correctCount, questions.length);
      const elapsedSec = Math.max(0, state.initialSec - state.remainingSec);

      container.innerHTML =
        '<div class="page-header">' +
          '<div>' +
            '<div class="flex items-center gap-sm flex-wrap">' +
              '<h1 class="page-title">雅思学术阅读 CD-IELTS 全真双栏机考舱</h1>' +
              '<span class="badge badge-navy">' + passages.length + ' 篇 C1/C2 精校模拟篇章</span>' +
            '</div>' +
            '<p class="page-subtitle">1:1 还原雅思机考左文右题同屏体验 · 支持荧光笔划词标记、单词即点即查、交卷后一键滚动定位原文证据句与同义替换表</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm no-lookup" id="cd-toggle-cards-btn">' +
            (state.showSelectorCards ? '收起题库选篇栏（专注机考）' : '展开全部 ' + passages.length + ' 篇题库卡片') +
          '</button>' +
        '</div>' +

        /* Passage Selector Cards */
        (state.showSelectorCards
          ? '<div class="sim-selector-grid mb-md no-lookup">' +
              passages.map(function (psg, idx) {
                const isAct = psg.id === passage.id;
                const rec = recordMap[psg.id];
                const qLen = Array.isArray(psg.questions) ? psg.questions.length : 0;
                return (
                  '<button type="button" class="sim-select-card' + (isAct ? ' active' : '') + '" data-read-pick="' + esc(psg.id) + '">' +
                    '<div>' +
                      '<div class="flex-between items-center gap-xs mb-xs">' +
                        '<span class="badge badge-navy">Passage ' + (idx + 1) + '</span>' +
                        '<div class="flex items-center gap-xs">' +
                          '<span class="badge badge-gold">目标 ' + esc(psg.targetBand || '7.0') + '分</span>' +
                          (rec ? '<span class="badge badge-emerald">最佳 ' + rec.score + '/' + rec.total + '</span>' : '') +
                        '</div>' +
                      '</div>' +
                      '<div class="font-bold text-sm" style="line-height:1.38;">' + esc(psg.title) + '</div>' +
                      '<div class="text-xs text-muted mt-xs">' + esc(psg.topic || '') + '</div>' +
                    '</div>' +
                    '<div class="flex-between text-xs text-muted" style="border-top:1px solid var(--border-color);padding-top:7px;width:100%;">' +
                      '<span>' + (psg.recommendedMinutes || 20) + ' 分钟 · ' + qLen + ' 题</span>' +
                      '<span title="' + esc(psg.sourceAttribution || '') + '">开源精校 ↗</span>' +
                    '</div>' +
                  '</button>'
                );
              }).join('') +
            '</div>'
          : '') +

        /* Top Authentic CD-IELTS Exam Bar */
        '<div class="cd-exam-toolbar no-lookup">' +
          '<div class="flex items-center gap-sm flex-wrap">' +
            '<select id="cd-passage-quick-select" class="select" style="width:auto;max-width:260px;padding:5px 10px;font-size:13px;background:#1e293b;color:#fff;border-color:rgba(255,255,255,0.25);">' +
              passages.map(function (psg, idx) {
                return '<option value="' + esc(psg.id) + '"' + (psg.id === passage.id ? ' selected' : '') + '>P' + (idx + 1) + ': ' + esc(psg.title.slice(0, 32)) + (psg.title.length > 32 ? '...' : '') + '</option>';
              }).join('') +
            '</select>' +

            '<div class="cd-timer-box">' +
              '<span></span>' +
              '<span id="cd-timer-digits" class="cd-timer-digits' + (state.remainingSec <= 180 ? ' urgent' : '') + '">' + formatMMSS(state.remainingSec) + '</span>' +
              '<button type="button" class="btn btn-gold btn-sm" style="padding:3px 9px;font-size:12px;" id="cd-timer-toggle">' +
                (state.timerRunning ? '⏸ 暂停' : '▶ 开始计时') +
              '</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" style="color:#cbd5e1;padding:3px 7px;font-size:12px;" id="cd-timer-reset" title="重置倒计时">↺</button>' +
            '</div>' +
          '</div>' +

          '<div class="flex items-center gap-xs flex-wrap">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="cd-font-cycle-btn" title="切换阅读区字号">' + FONT_SIZES[state.fontSizeIndex].label + '</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="cd-highlight-btn" title="先在左侧文章拖选词句，再点击此按钮涂上荧光笔">荧光笔标记</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#e2e8f0;" id="cd-clear-hl-btn" title="清除本篇荧光笔标记">清标记</button>' +
            '<button type="button" class="btn ' + (state.showBilingualZh ? 'btn-gold' : 'btn-secondary') + ' btn-sm" id="cd-bilingual-btn">' +
              (state.showBilingualZh ? ' 隐藏译文' : ' 精读对照开关') +
            '</button>' +
            (!state.submitted
              ? '<button type="button" class="btn btn-emerald btn-sm" id="cd-submit-btn">交卷并查看8.5分精析 (' + answeredCount + '/' + questions.length + ')</button>'
              : '<button type="button" class="btn btn-rose btn-sm" id="cd-redo-btn">重做本篇模考</button>') +
          '</div>' +
        '</div>' +

        /* Post-Submit Analytics Banner & Paraphrase Table */
        (state.submitted
          ? '<div class="card mb-md no-lookup" style="border-color:var(--emerald);">' +
              '<div class="card-body">' +
                '<div class="flex-between flex-wrap gap-md">' +
                  '<div class="flex items-center gap-md flex-wrap">' +
                    '<div class="score-ring" style="border-color:var(--emerald);background:var(--emerald-soft);color:var(--emerald);">' +
                      '<span>' + estBand + '</span>' +
                      '<span style="font-size:10px;font-weight:700;">预估Band</span>' +
                    '</div>' +
                    '<div>' +
                      '<h3 style="font-size:18px;">本篇阅读模考成绩单：答对 <span style="color:var(--emerald);">' + correctCount + ' / ' + questions.length + '</span> 题（正确率 ' + Math.round((correctCount / Math.max(1, questions.length)) * 100) + '%）</h3>' +
                      '<p class="text-sm text-secondary mt-xs">用时 ' + formatMMSS(elapsedSec) + ' · 已为您开启<strong>「一键定位原文证据」</strong>与<strong>「剑桥同义替换复盘表」</strong>，点击右侧任一题目的定位按钮即可联动左侧高亮脉冲！</p>' +
                    '</div>' +
                  '</div>' +
                  '<div class="flex gap-xs flex-wrap">' +
                    '<button type="button" class="btn btn-secondary btn-sm" id="cd-post-bilingual-btn">' +
                      (state.showBilingualZh ? '隐藏左栏分段精译' : ' 展开左栏全文双语对照') +
                    '</button>' +
                  '</div>' +
                '</div>' +

                (paraphraseTable.length
                  ? '<details class="mt-md" open>' +
                      '<summary style="cursor:pointer;font-weight:800;color:var(--navy);font-size:14.5px;padding:8px 0;">' +
                        '本题剑桥同义替换复盘表（共 ' + paraphraseTable.length + ' 组阅读 8.5 分核心同意改写，点击折叠/展开）' +
                      '</summary>' +
                      '<div class="table-responsive mt-xs" style="border:1px solid var(--border-color);border-radius:var(--radius-md);">' +
                        '<table class="data-table">' +
                          '<thead><tr><th>题干设问表达 (In Question)</th><th>原文同义改写 (In Passage)</th><th>考点释义与记忆锚点</th></tr></thead>' +
                          '<tbody>' +
                            paraphraseTable.map(function (row, rIdx) {
                              return (
                                '<tr>' +
                                  '<td class="font-serif"><strong>' + esc(row.inQuestion || '') + '</strong> <button type="button" class="tts-btn" style="padding:1px 6px;font-size:11px;" data-pt-q="' + rIdx + '">朗读</button></td>' +
                                  '<td class="font-serif" style="color:var(--emerald);"><strong>' + esc(row.inPassage || '') + '</strong> <button type="button" class="tts-btn" style="padding:1px 6px;font-size:11px;" data-pt-p="' + rIdx + '">朗读</button></td>' +
                                  '<td class="text-sm text-secondary">' + esc(row.meaning || '') + '</td>' +
                                '</tr>'
                              );
                            }).join('') +
                          '</tbody>' +
                        '</table>' +
                      '</div>' +
                    '</details>'
                  : '') +
              '</div>' +
            '</div>'
          : '') +

        /* Authentic CD-IELTS Dual-Pane Split Workspace */
        '<div class="split-pane">' +
          /* Left Scrollable Reading Passage Pane */
          '<div id="cd-reading-left" class="split-left"></div>' +

          /* Right Scrollable Questions Pane */
          '<div id="cd-reading-right" class="split-right">' +
            '<div class="flex-between flex-wrap gap-xs mb-md no-lookup" style="padding-bottom:10px;border-bottom:1px solid var(--border-color);">' +
              '<span class="font-bold text-sm">答题卡导航 (Questions 1–' + questions.length + ')</span>' +
              '<div class="flex flex-wrap gap-xs">' +
                questions.map(function (q, qIdx) {
                  const ans = state.answers[q.id];
                  const hasAns = ans !== undefined && String(ans).trim() !== '';
                  let styleStr = 'width:28px;height:28px;font-size:12px;';
                  let cls = 'q-nav-dot';
                  if (state.submitted) {
                    const ok = checkQuestionAnswer(q, ans);
                    styleStr += ok
                      ? 'background:var(--emerald-soft);border-color:var(--emerald);color:var(--emerald);'
                      : 'background:var(--rose-soft);border-color:var(--rose);color:var(--rose);';
                  } else if (hasAns) {
                    cls += ' answered';
                  }
                  return '<button type="button" class="' + cls + '" style="' + styleStr + '" data-cd-qjump="' + esc(q.id) + '">' + (qIdx + 1) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            questions.map(function (q, qIdx) {
              const qType = String(q.type || 'MCQ').toUpperCase();
              const userAns = state.answers[q.id] !== undefined ? String(state.answers[q.id]) : '';
              const isOk = state.submitted ? checkQuestionAnswer(q, userAns) : false;
              const cardCls = 'cd-question-card' + (state.submitted ? (isOk ? ' is-correct' : ' is-wrong') : '');
              const typeBadgeLabel =
                qType === 'TFNG' ? '判断题 TFNG'
                  : qType === 'HEADING' ? '段落标题匹配 HEADING'
                  : qType === 'GAP' ? '原文填空 GAP'
                  : '单选题 MCQ';

              let controlHtml = '';
              if (qType === 'TFNG') {
                const tfngOpts = Array.isArray(q.options) && q.options.length ? q.options : ['TRUE', 'FALSE', 'NOT GIVEN'];
                controlHtml =
                  '<div class="tfng-group no-lookup">' +
                    tfngOpts.map(function (opt) {
                      const isSel = normalizeAnswerText(userAns) === normalizeAnswerText(opt);
                      const isRightOpt = normalizeAnswerText(q.answer) === normalizeAnswerText(opt);
                      let pCls = 'tfng-pill';
                      if (state.submitted) {
                        if (isRightOpt) pCls += ' correct';
                        else if (isSel) pCls += ' wrong';
                      } else if (isSel) {
                        pCls += ' selected';
                      }
                      return (
                        '<button type="button" class="' + pCls + '"' + (state.submitted ? ' disabled' : '') +
                          ' data-cd-choice="' + esc(q.id) + '" data-cd-val="' + esc(opt) + '">' +
                          esc(opt) +
                        '</button>'
                      );
                    }).join('') +
                  '</div>';
              } else if (qType === 'MCQ') {
                const mcqOpts = Array.isArray(q.options) ? q.options : [];
                controlHtml =
                  '<div class="option-list mt-sm no-lookup">' +
                    mcqOpts.map(function (opt, oIdx) {
                      const prefixMatch = String(opt).match(/^([A-Fa-f])\.\s*([\s\S]+)$/);
                      const letter = prefixMatch ? prefixMatch[1].toUpperCase() : String.fromCharCode(65 + oIdx);
                      const displayBody = prefixMatch ? prefixMatch[2] : String(opt);
                      const isSel = normalizeAnswerText(userAns) === normalizeAnswerText(opt);
                      const isRightOpt = checkQuestionAnswer(q, opt);
                      let oCls = 'option-card';
                      if (state.submitted) {
                        if (isRightOpt) oCls += ' correct';
                        else if (isSel) oCls += ' wrong';
                      } else if (isSel) {
                        oCls += ' selected';
                      }
                      return (
                        '<button type="button" class="' + oCls + '" style="padding:9px 12px;"' + (state.submitted ? ' disabled' : '') +
                          ' data-cd-choice="' + esc(q.id) + '" data-cd-val="' + esc(opt) + '">' +
                          '<span class="option-letter">' + esc(letter) + '</span>' +
                          '<span class="text-sm">' + esc(displayBody) + '</span>' +
                        '</button>'
                      );
                    }).join('') +
                  '</div>';
              } else if (qType === 'HEADING') {
                const hOpts = Array.isArray(q.options) ? q.options : [];
                controlHtml =
                  '<div class="mt-sm no-lookup">' +
                    '<select class="select" data-cd-select="' + esc(q.id) + '"' + (state.submitted ? ' disabled' : '') + '>' +
                      '<option value="">— 请选择最契合本段主旨的标题 (List of Headings) —</option>' +
                      hOpts.map(function (opt) {
                        const sel = normalizeAnswerText(userAns) === normalizeAnswerText(opt) ? ' selected' : '';
                        return '<option value="' + esc(opt) + '"' + sel + '>' + esc(opt) + '</option>';
                      }).join('') +
                    '</select>' +
                  '</div>';
              } else {
                // GAP Fill
                controlHtml =
                  '<div class="mt-sm no-lookup">' +
                    '<input type="text" class="input font-mono" autocomplete="off" spellcheck="false"' +
                      ' placeholder="输入原文原词答案（不区分大小写）..."' +
                      ' value="' + esc(userAns) + '"' +
                      ' data-cd-gap="' + esc(q.id) + '"' +
                      (state.submitted ? ' disabled' : '') + ' />' +
                  '</div>';
              }

              return (
                '<div id="cd-qcard-' + esc(q.id) + '" class="' + cardCls + '">' +
                  '<div class="flex-between flex-wrap gap-xs mb-xs no-lookup">' +
                    '<div class="flex items-center gap-xs">' +
                      '<span class="badge badge-navy">Q' + (qIdx + 1) + '</span>' +
                      '<span class="badge badge-outline">' + typeBadgeLabel + '</span>' +
                    '</div>' +
                    (state.submitted
                      ? '<div class="flex items-center gap-xs">' +
                          (isOk
                            ? '<span class="badge badge-emerald">正确</span>'
                            : '<span class="badge badge-rose">错误</span>') +
                          (q.locateParagraph
                            ? '<button type="button" class="btn btn-primary btn-sm" style="padding:3px 10px;font-size:12px;"' +
                                ' data-cd-locate="' + esc(q.id) + '" data-cd-qnum="' + (qIdx + 1) + '">' +
                                '定位原文证据 (段 ' + esc(q.locateParagraph) + ')' +
                              '</button>'
                            : '') +
                        '</div>'
                      : '') +
                  '</div>' +

                  '<div class="font-serif" style="font-size:15.2px;line-height:1.65;">' + esc(q.prompt || '') + '</div>' +
                  controlHtml +

                  (state.submitted
                    ? '<div class="mt-sm pt-xs" style="border-top:1px dashed var(--border-color);">' +
                        '<div class="text-xs mb-xs no-lookup">' +
                          '<span class="text-muted">你的作答：</span>' +
                          '<strong style="color:' + (isOk ? 'var(--emerald)' : 'var(--rose)') + ';">' + esc(userAns || '（未作答）') + '</strong>' +
                          ' <span class="text-muted" style="margin-left:10px;">标准答案：</span>' +
                          '<strong style="color:var(--emerald);">' + esc(q.answer) + '</strong>' +
                        '</div>' +
                        (q.explanationZh
                          ? '<div class="callout callout-info mt-xs" style="padding:11px 14px;font-size:13.2px;">' +
                              renderMd(q.explanationZh) +
                            '</div>'
                          : '') +
                      '</div>'
                    : '') +
                '</div>'
              );
            }).join('') +

            (!state.submitted
              ? '<div class="mt-md no-lookup">' +
                  '<button type="button" class="btn btn-emerald btn-lg" style="width:100%;" id="cd-bottom-submit-btn">' +
                    '完成作答，立即交卷查看 8.5 分逐题精析' +
                  '</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>';

      renderLeftPassageInner(passage);

      /* Bind Toolbar & Selector Events */
      const toggleCardsBtn = document.getElementById('cd-toggle-cards-btn');
      if (toggleCardsBtn) {
        toggleCardsBtn.addEventListener('click', function () {
          state.showSelectorCards = !state.showSelectorCards;
          renderReadingFull();
        });
      }

      container.querySelectorAll('[data-read-pick]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const pid = btn.getAttribute('data-read-pick');
          if (pid && pid !== state.passageId) {
            initPassageSession(pid);
            renderReadingFull();
          }
        });
      });

      const quickSel = document.getElementById('cd-passage-quick-select');
      if (quickSel) {
        quickSel.addEventListener('change', function () {
          if (quickSel.value && quickSel.value !== state.passageId) {
            initPassageSession(quickSel.value);
            renderReadingFull();
          }
        });
      }

      const timerToggleBtn = document.getElementById('cd-timer-toggle');
      if (timerToggleBtn) timerToggleBtn.addEventListener('click', toggleTimer);

      const timerResetBtn = document.getElementById('cd-timer-reset');
      if (timerResetBtn) {
        timerResetBtn.addEventListener('click', function () {
          stopReadingTimer();
          state.timerRunning = false;
          state.remainingSec = state.initialSec;
          updateTimerDomOnly();
        });
      }

      const fontBtn = document.getElementById('cd-font-cycle-btn');
      if (fontBtn) {
        fontBtn.addEventListener('click', function () {
          state.fontSizeIndex = (state.fontSizeIndex + 1) % FONT_SIZES.length;
          fontBtn.textContent = '' + FONT_SIZES[state.fontSizeIndex].label;
          const leftEl = document.getElementById('cd-reading-left');
          if (leftEl) leftEl.style.fontSize = FONT_SIZES[state.fontSizeIndex].px;
        });
      }

      const hlBtn = document.getElementById('cd-highlight-btn');
      if (hlBtn) {
        hlBtn.addEventListener('click', function () {
          const sel = window.getSelection ? window.getSelection() : null;
          const leftEl = document.getElementById('cd-reading-left');
          if (!sel || sel.isCollapsed || !sel.rangeCount || !leftEl) {
            App.toast('请先用鼠标在左侧英文段落内拖选需要标记的词句，再点击「荧光笔标记」', 'info');
            return;
          }
          const range = sel.getRangeAt(0);
          if (!leftEl.contains(range.commonAncestorContainer)) {
            App.toast('请在左侧英文阅读文章区域内选择要高亮的词句', 'warning');
            return;
          }
          const rawSelected = sel.toString().trim();
          if (rawSelected.length < 2) return;
          const paraNode = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement);
          const paraBlock = paraNode && paraNode.closest ? paraNode.closest('[data-para-label]') : null;
          if (!paraBlock) {
            App.toast('请在同一段落内拖选词句进行荧光笔标记', 'info');
            return;
          }
          const lbl = paraBlock.getAttribute('data-para-label');
          if (!state.userHighlights[lbl]) state.userHighlights[lbl] = [];
          if (!state.userHighlights[lbl].includes(rawSelected)) {
            state.userHighlights[lbl].push(rawSelected);
          }
          sel.removeAllRanges();
          renderLeftPassageInner(passage);
          App.toast('已在 Paragraph ' + lbl + ' 添加荧光笔高亮标记', 'success');
        });
      }

      const clearHlBtn = document.getElementById('cd-clear-hl-btn');
      if (clearHlBtn) {
        clearHlBtn.addEventListener('click', function () {
          state.userHighlights = {};
          state.activeEvidence = null;
          renderLeftPassageInner(passage);
          App.toast('已清除本篇所有荧光笔标记', 'info');
        });
      }

      function toggleBilingual() {
        state.showBilingualZh = !state.showBilingualZh;
        renderReadingFull();
      }

      const biBtn = document.getElementById('cd-bilingual-btn');
      if (biBtn) biBtn.addEventListener('click', toggleBilingual);
      const postBiBtn = document.getElementById('cd-post-bilingual-btn');
      if (postBiBtn) postBiBtn.addEventListener('click', toggleBilingual);

      function handleExamSubmit() {
        stopReadingTimer();
        state.timerRunning = false;
        state.submitted = true;
        let finalCorrect = 0;
        questions.forEach(function (q) {
          if (checkQuestionAnswer(q, state.answers[q.id])) finalCorrect++;
        });
        const band = estimateReceptiveBand(finalCorrect, questions.length);
        recordMap[passage.id] = { itemId: passage.id, score: finalCorrect, total: questions.length, band: band };
        saveUserProgress('savePracticeResult', {
          module: 'reading',
          itemId: passage.id,
          title: passage.title,
          score: finalCorrect,
          total: questions.length,
          band: Number(band)
        });
        renderReadingFull();
        App.toast('交卷成功！本篇得分 ' + finalCorrect + '/' + questions.length + '（预估 Band ' + band + '）', 'success');
      }

      const subBtn = document.getElementById('cd-submit-btn');
      if (subBtn) subBtn.addEventListener('click', handleExamSubmit);
      const botSubBtn = document.getElementById('cd-bottom-submit-btn');
      if (botSubBtn) botSubBtn.addEventListener('click', handleExamSubmit);

      const redoBtn = document.getElementById('cd-redo-btn');
      if (redoBtn) {
        redoBtn.addEventListener('click', function () {
          initPassageSession(passage.id);
          renderReadingFull();
        });
      }

      /* Question Input Bindings */
      function refreshSubmitCounterDom() {
        let cnt = 0;
        questions.forEach(function (q) {
          const v = state.answers[q.id];
          if (v !== undefined && String(v).trim() !== '') cnt++;
        });
        const sb = document.getElementById('cd-submit-btn');
        if (sb) sb.textContent = '交卷并查看8.5分精析 (' + cnt + '/' + questions.length + ')';
      }

      container.querySelectorAll('[data-cd-choice]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (state.submitted) return;
          const qId = btn.getAttribute('data-cd-choice');
          const val = btn.getAttribute('data-cd-val');
          state.answers[qId] = val;
          renderReadingFull();
        });
      });

      container.querySelectorAll('[data-cd-select]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          if (state.submitted) return;
          const qId = sel.getAttribute('data-cd-select');
          state.answers[qId] = sel.value;
          const navDot = container.querySelector('[data-cd-qjump="' + qId + '"]');
          if (navDot) navDot.classList.toggle('answered', Boolean(sel.value));
          refreshSubmitCounterDom();
        });
      });

      container.querySelectorAll('[data-cd-gap]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          if (state.submitted) return;
          const qId = inp.getAttribute('data-cd-gap');
          state.answers[qId] = inp.value;
          const navDot = container.querySelector('[data-cd-qjump="' + qId + '"]');
          if (navDot) navDot.classList.toggle('answered', Boolean(inp.value.trim()));
          refreshSubmitCounterDom();
        });
      });

      container.querySelectorAll('[data-cd-qjump]').forEach(function (dot) {
        dot.addEventListener('click', function () {
          const qId = dot.getAttribute('data-cd-qjump');
          const card = document.getElementById('cd-qcard-' + qId);
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      });

      container.querySelectorAll('[data-cd-locate]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const qId = btn.getAttribute('data-cd-locate');
          const qNum = btn.getAttribute('data-cd-qnum');
          const qObj = questions.find(function (x) { return x.id === qId; });
          if (!qObj || !qObj.locateParagraph) return;

          state.activeEvidence = {
            qId: qId,
            qNum: qNum,
            locateParagraph: qObj.locateParagraph,
            evidenceQuote: qObj.evidenceQuote || ''
          };
          renderLeftPassageInner(passage);

          const markEl = document.getElementById('cd-active-evidence-mark');
          const paraEl = document.getElementById('cd-para-' + qObj.locateParagraph);
          const targetEl = markEl || paraEl;
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
      });

      container.querySelectorAll('[data-pt-q]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const row = paraphraseTable[Number(btn.getAttribute('data-pt-q'))];
          if (row && row.inQuestion) App.speak(row.inQuestion.replace(/\.\.\./g, ', '));
        });
      });

      container.querySelectorAll('[data-pt-p]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const row = paraphraseTable[Number(btn.getAttribute('data-pt-p'))];
          if (row && row.inPassage) App.speak(row.inPassage.replace(/\.\.\./g, ', '));
        });
      });
    }

    renderReadingFull();
  };

  /* ========================================================================
     3. 听力精听与模考舱 — window.Views.renderListening(container, params)
     ======================================================================== */

  const PART_NAMES = {
    1: 'Part 1 · 高频生活预约对话',
    2: 'Part 2 · 公共设施与导览独白',
    3: 'Part 3 · 大学导师与学术研讨',
    4: 'Part 4 · 学术专题深度讲座'
  };

  function formatAccentBadge(accent) {
    const a = String(accent || 'en-GB').toLowerCase();
    if (a.includes('au')) return 'AU 澳音 AU';
    if (a.includes('us')) return 'US 美音';
    return 'UK 英音';
  }

  window.Views.renderListening = async function (container, params) {
    const p = params || {};
    let seqController = null;

    function destroySequence() {
      if (seqController) {
        try { seqController.stop(); } catch (_) { /* ignore */ }
        seqController = null;
      }
      App.stopSpeaking();
    }

    App.registerCleanup(function () {
      destroySequence();
    });

    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在初始化多角色语音合成精听舱...</p>' +
      '</div>';

    let listRes = null;
    try {
      listRes = await App.apiGet('/api/labs/listening');
    } catch (err) {
      container.innerHTML =
        '<div class="callout callout-rose">' +
          '<div class="callout-title">无法加载听力模考数据</div>' +
          '<p>' + esc(err.message) + '</p>' +
        '</div>';
      return;
    }

    const units = Array.isArray(listRes)
      ? listRes
      : (Array.isArray(listRes && listRes.units) ? listRes.units : []);

    if (!units.length) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<h3>听力精听单元正在准备中</h3>' +
          '<p class="mt-xs">本地听力模考数据尚未就绪，请稍后刷新重试。</p>' +
        '</div>';
      return;
    }

    const recordMap = getPracticeRecordMap('listening');
    let initialUnitId = p.id || units[0].id;
    if (!units.some(function (u) { return u.id === initialUnitId; })) {
      initialUnitId = units[0].id;
    }

    const state = {
      unitId: initialUnitId,
      showSelector: true,
      layoutMode: 'split', // 'split' | 'exam' | 'transcript'
      rate: 1.0,
      currentTurnIdx: 0,
      playerStatus: 'stopped', // 'stopped' | 'playing' | 'paused'
      showEn: true,
      showZh: false,
      showSignal: true,
      submitted: false,
      answers: {}
    };

    function getCurrentUnit() {
      return units.find(function (u) { return u.id === state.unitId; }) || units[0];
    }

    function ensureSequenceController() {
      const unit = getCurrentUnit();
      const transcript = Array.isArray(unit.transcript) ? unit.transcript : [];
      if (seqController) return seqController;

      seqController = App.speakSequence(transcript, {
        autoPlay: false,
        rate: state.rate,
        onSegmentStart: function (idx) {
          state.currentTurnIdx = idx;
          syncTranscriptActiveTurnDom();
          syncPlayerBarDom();
        },
        onStateChange: function (st) {
          state.playerStatus = st.status || 'stopped';
          if (typeof st.currentIndex === 'number') state.currentTurnIdx = st.currentIndex;
          syncPlayerBarDom();
        },
        onComplete: function () {
          state.playerStatus = 'stopped';
          syncPlayerBarDom();
        }
      });
      return seqController;
    }

    function syncPlayerBarDom() {
      const unit = getCurrentUnit();
      const transcript = Array.isArray(unit.transcript) ? unit.transcript : [];
      const total = transcript.length;
      const curIdx = Math.min(Math.max(0, state.currentTurnIdx), Math.max(0, total - 1));
      const curTurn = transcript[curIdx] || {};

      const playBtn = document.getElementById('ls-play-pause-btn');
      if (playBtn) {
        if (state.playerStatus === 'playing') {
          playBtn.innerHTML = '⏸ 暂停朗读';
          playBtn.className = 'btn btn-gold btn-sm';
        } else if (state.playerStatus === 'paused') {
          playBtn.innerHTML = '▶ 继续播放';
          playBtn.className = 'btn btn-emerald btn-sm';
        } else {
          playBtn.innerHTML = '▶ 播放多角色音频';
          playBtn.className = 'btn btn-emerald btn-sm';
        }
      }

      const turnLabelEl = document.getElementById('ls-turn-counter');
      if (turnLabelEl) {
        turnLabelEl.textContent = 'Turn ' + (total ? curIdx + 1 : 0) + ' / ' + total;
      }

      const speakerEl = document.getElementById('ls-current-speaker');
      if (speakerEl) {
        speakerEl.textContent = curTurn.speaker
          ? ('' + curTurn.speaker + ' (' + formatAccentBadge(curTurn.accent) + ')')
          : '就绪';
      }

      const progEl = document.getElementById('ls-progress-fill');
      if (progEl) {
        const pct = total > 0 ? Math.round(((curIdx + 1) / total) * 100) : 0;
        progEl.style.width = (state.playerStatus === 'stopped' && curIdx === 0 ? 0 : pct) + '%';
      }
    }

    function syncTranscriptActiveTurnDom() {
      container.querySelectorAll('[data-ls-turn]').forEach(function (el) {
        const idx = Number(el.getAttribute('data-ls-turn'));
        const isAct = idx === state.currentTurnIdx;
        el.classList.toggle('active', isAct);
        if (isAct && state.playerStatus === 'playing') {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }

    function switchUnit(newId) {
      destroySequence();
      state.unitId = newId;
      state.currentTurnIdx = 0;
      state.playerStatus = 'stopped';
      state.submitted = false;
      state.answers = {};
      renderListeningFull();
    }

    function renderListeningFull() {
      const unit = getCurrentUnit();
      const transcript = Array.isArray(unit.transcript) ? unit.transcript : [];
      const questions = Array.isArray(unit.questions) ? unit.questions : [];
      const curTurn = transcript[state.currentTurnIdx] || {};

      let correctCount = 0;
      questions.forEach(function (q) {
        if (state.submitted && checkQuestionAnswer(q, state.answers[q.id])) correctCount++;
      });
      const estBand = estimateReceptiveBand(correctCount, questions.length);

      const showExamCol = state.layoutMode === 'split' || state.layoutMode === 'exam';
      const showTransCol = state.layoutMode === 'split' || state.layoutMode === 'transcript';

      container.innerHTML =
        '<div class="page-header">' +
          '<div>' +
            '<div class="flex items-center gap-sm flex-wrap">' +
              '<h1 class="page-title">雅思听力多角色精听与王陆陷阱模考舱</h1>' +
              '<span class="badge badge-navy">Part 1–4 全场景覆盖 (' + units.length + '套)</span>' +
            '</div>' +
            '<p class="page-subtitle">分角色英/美/澳多口音连续语音合成 · 支持 0.8x–1.5x 变速、盲听模糊开关、单句点读跟读与王陆改口陷阱拆解</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm no-lookup" id="ls-toggle-selector">' +
            (state.showSelector ? '收起单元卡片' : '展开 Part 1–4 单元卡片') +
          '</button>' +
        '</div>' +

        /* Unit Selector Cards */
        (state.showSelector
          ? '<div class="sim-selector-grid mb-md no-lookup">' +
              units.map(function (u) {
                const isAct = u.id === unit.id;
                const rec = recordMap[u.id];
                return (
                  '<button type="button" class="sim-select-card' + (isAct ? ' active' : '') + '" data-ls-unit="' + esc(u.id) + '">' +
                    '<div>' +
                      '<div class="flex-between items-center gap-xs mb-xs">' +
                        '<span class="badge badge-navy">' + esc(PART_NAMES[u.part] || ('Part ' + u.part)) + '</span>' +
                        '<div class="flex items-center gap-xs">' +
                          '<span class="badge badge-gold">Band ' + esc(u.targetBand || '7.0') + '</span>' +
                          (rec ? '<span class="badge badge-emerald">' + rec.score + '/' + rec.total + '</span>' : '') +
                        '</div>' +
                      '</div>' +
                      '<div class="font-bold text-sm" style="line-height:1.38;">' + esc(u.title) + '</div>' +
                      '<div class="text-xs text-muted mt-xs">' + esc((u.scenario || '').slice(0, 68)) + ((u.scenario || '').length > 68 ? '...' : '') + '</div>' +
                    '</div>' +
                    '<div class="flex-between text-xs text-muted" style="border-top:1px solid var(--border-color);padding-top:7px;width:100%;">' +
                      '<span>' + (Array.isArray(u.transcript) ? u.transcript.length : 0) + ' 句对话 · ' + (Array.isArray(u.questions) ? u.questions.length : 0) + ' 题</span>' +
                      '<span title="' + esc(u.sourceAttribution || '') + '">王陆陷阱精校</span>' +
                    '</div>' +
                  '</button>'
                );
              }).join('') +
            '</div>'
          : '') +

        /* Multi-Speaker Audio Synthesis Player Bar */
        '<div class="audio-player-bar mb-md no-lookup">' +
          '<div class="flex items-center gap-xs flex-wrap">' +
            '<button type="button" class="btn btn-emerald btn-sm" id="ls-play-pause-btn">▶ 播放多角色音频</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="ls-replay-turn-btn" title="重听当前高亮句子">重播当前句</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#e2e8f0;" id="ls-prev-turn-btn" title="上一句">⏮</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#e2e8f0;" id="ls-next-turn-btn" title="下一句">⏭</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#fca5a5;" id="ls-stop-btn" title="停止播放">⏹ 停止</button>' +
          '</div>' +

          '<div style="flex:1 1 200px;min-width:0;">' +
            '<div class="flex-between text-xs mb-xs" style="color:#dbeafe;">' +
              '<span id="ls-current-speaker">' + esc(curTurn.speaker ? (curTurn.speaker + ' (' + formatAccentBadge(curTurn.accent) + ')') : '准备就绪') + '</span>' +
              '<strong id="ls-turn-counter">Turn ' + (transcript.length ? state.currentTurnIdx + 1 : 0) + ' / ' + transcript.length + '</strong>' +
            '</div>' +
            '<div class="progress-track" id="ls-progress-track" style="background:rgba(255,255,255,0.18);cursor:pointer;" title="点击进度条可跳转对话位置">' +
              '<div id="ls-progress-fill" class="progress-fill gold" style="width:0%;"></div>' +
            '</div>' +
          '</div>' +

          '<div class="flex items-center gap-xs">' +
            '<span class="text-xs" style="color:#cbd5e1;">语速:</span>' +
            [0.8, 1.0, 1.25, 1.5].map(function (spd) {
              const act = Math.abs(state.rate - spd) < 0.01;
              return (
                '<button type="button" class="btn btn-sm ' + (act ? 'btn-gold' : 'btn-ghost') + '"' +
                  ' style="padding:4px 9px;font-size:12px;' + (act ? '' : 'color:#e2e8f0;border-color:rgba(255,255,255,0.2);') + '"' +
                  ' data-ls-rate="' + spd + '">' + spd + 'x</button>'
              );
            }).join('') +
          '</div>' +
        '</div>' +

        /* Scenario Callout & View Mode Switch */
        '<div class="flex-between flex-wrap gap-sm mb-md no-lookup">' +
          '<div class="text-sm text-secondary" style="max-width:780px;">' +
            '<strong>场景导读：</strong>' + esc(unit.scenario || unit.title) +
          '</div>' +
          '<div class="pill-group">' +
            '<button type="button" class="pill-btn' + (state.layoutMode === 'split' ? ' active' : '') + '" data-ls-layout="split">双栏联动同屏</button>' +
            '<button type="button" class="pill-btn' + (state.layoutMode === 'exam' ? ' active' : '') + '" data-ls-layout="exam">专注做题模考区</button>' +
            '<button type="button" class="pill-btn' + (state.layoutMode === 'transcript' ? ' active' : '') + '" data-ls-layout="transcript">沉浸逐句精听区</button>' +
          '</div>' +
        '</div>' +

        /* Coordinated Workspace */
        '<div class="' + (state.layoutMode === 'split' ? 'split-pane' : '') + '">' +

          /* Column 1: 做题模考区 */
          (showExamCol
            ? '<div class="' + (state.layoutMode === 'split' ? 'split-right' : 'card card-body') + '" style="font-family:var(--font-sans);">' +
                '<div class="flex-between flex-wrap gap-xs mb-md no-lookup" style="padding-bottom:10px;border-bottom:1px solid var(--border-color);">' +
                  '<h2 class="card-title">做题模考区 (' + questions.length + ' 题)</h2>' +
                  (!state.submitted
                    ? '<button type="button" class="btn btn-primary btn-sm" id="ls-quick-blind-btn" title="做题时开启右侧英文盲听模糊，模拟真实考场">' +
                        (state.showEn ? '一键开启盲听模考' : '已开启盲听模式') +
                      '</button>'
                    : '<span class="badge badge-emerald">得分 ' + correctCount + ' / ' + questions.length + ' · 预估 Band ' + estBand + '</span>') +
                '</div>' +

                (state.submitted
                  ? '<div class="callout callout-emerald mb-md no-lookup">' +
                      '<div class="callout-title">听力模考成绩：' + correctCount + ' / ' + questions.length + '（预估听力 Band ' + estBand + '）</div>' +
                      '<p class="text-xs">请重点复盘下方每道题的<strong>「王陆陷阱警示」</strong>——雅思听力 8.5 分不是靠听懂每个生词，而是靠对自我修正、否定排除和单复数的条件反射！</p>' +
                    '</div>'
                  : '') +

                questions.map(function (q, qIdx) {
                  const qType = String(q.type || 'GAP').toUpperCase();
                  const userAns = state.answers[q.id] !== undefined ? String(state.answers[q.id]) : '';
                  const isOk = state.submitted ? checkQuestionAnswer(q, userAns) : false;
                  const cardCls = 'cd-question-card' + (state.submitted ? (isOk ? ' is-correct' : ' is-wrong') : '');

                  let inputHtml = '';
                  if (qType === 'MCQ' && Array.isArray(q.options) && q.options.length) {
                    inputHtml =
                      '<div class="option-list mt-sm no-lookup">' +
                        q.options.map(function (opt, oIdx) {
                          const prefixMatch = String(opt).match(/^([A-Fa-f])\.\s*([\s\S]+)$/);
                          const letter = prefixMatch ? prefixMatch[1].toUpperCase() : String.fromCharCode(65 + oIdx);
                          const bodyTxt = prefixMatch ? prefixMatch[2] : String(opt);
                          const isSel = normalizeAnswerText(userAns) === normalizeAnswerText(opt);
                          const isRight = checkQuestionAnswer(q, opt);
                          let oCls = 'option-card';
                          if (state.submitted) {
                            if (isRight) oCls += ' correct';
                            else if (isSel) oCls += ' wrong';
                          } else if (isSel) {
                            oCls += ' selected';
                          }
                          return (
                            '<button type="button" class="' + oCls + '" style="padding:9px 12px;"' + (state.submitted ? ' disabled' : '') +
                              ' data-ls-mcq="' + esc(q.id) + '" data-ls-val="' + esc(opt) + '">' +
                              '<span class="option-letter">' + esc(letter) + '</span>' +
                              '<span class="text-sm">' + esc(bodyTxt) + '</span>' +
                            '</button>'
                          );
                        }).join('') +
                      '</div>';
                  } else {
                    inputHtml =
                      '<div class="mt-sm no-lookup">' +
                        '<input type="text" class="input font-mono" autocomplete="off" spellcheck="false"' +
                          ' placeholder="听音拼写答案（注意单复数与字数限制）..."' +
                          ' value="' + esc(userAns) + '" data-ls-gap="' + esc(q.id) + '"' +
                          (state.submitted ? ' disabled' : '') + ' />' +
                      '</div>';
                  }

                  return (
                    '<div class="' + cardCls + '">' +
                      '<div class="flex-between items-center mb-xs no-lookup">' +
                        '<div class="flex items-center gap-xs">' +
                          '<span class="badge badge-navy">Q' + (qIdx + 1) + '</span>' +
                          '<span class="badge badge-outline">' + (qType === 'MCQ' ? '选择题 MCQ' : '填空题 GAP') + '</span>' +
                        '</div>' +
                        (state.submitted
                          ? (isOk ? '<span class="badge badge-emerald">正确</span>' : '<span class="badge badge-rose">失分</span>')
                          : '') +
                      '</div>' +
                      '<div class="font-serif" style="font-size:15px;">' + esc(q.prompt || '') + '</div>' +
                      inputHtml +

                      (state.submitted
                        ? '<div class="mt-sm pt-xs" style="border-top:1px dashed var(--border-color);">' +
                            '<div class="text-xs mb-xs no-lookup">' +
                              '<span class="text-muted">你的答案：</span>' +
                              '<strong style="color:' + (isOk ? 'var(--emerald)' : 'var(--rose)') + ';">' + esc(userAns || '（未填）') + '</strong>' +
                              ' <span class="text-muted" style="margin-left:10px;">标准答案：</span>' +
                              '<strong style="color:var(--emerald);">' + esc(q.answer) + '</strong>' +
                            '</div>' +
                            (q.trapNote
                              ? '<div class="callout callout-gold mt-xs" style="padding:10px 13px;font-size:13px;">' +
                                  '<div class="callout-title" style="font-size:13px;">王陆陷阱警示</div>' +
                                  '<div>' + esc(q.trapNote) + '</div>' +
                                '</div>'
                              : '') +
                            (q.explanationZh
                              ? '<div class="callout callout-info mt-xs" style="padding:10px 13px;font-size:13px;">' +
                                  '<div>' + esc(q.explanationZh) + '</div>' +
                                '</div>'
                              : '') +
                          '</div>'
                        : '') +
                    '</div>'
                  );
                }).join('') +

                '<div class="flex gap-sm mt-md no-lookup">' +
                  (!state.submitted
                    ? '<button type="button" class="btn btn-emerald" style="flex:1;" id="ls-submit-btn">提交答案并查看陷阱精析</button>'
                    : '<button type="button" class="btn btn-rose" style="flex:1;" id="ls-reset-exam-btn">清空答案重新模考</button>') +
                '</div>' +
              '</div>'
            : '') +

          /* Column 2: 逐句精听与跟读区 */
          (showTransCol
            ? '<div id="ls-transcript-pane" class="' + (state.layoutMode === 'split' ? 'split-left' : 'card card-body') + '" style="font-family:var(--font-sans);font-size:15px;line-height:1.65;">' +
                '<div class="flex-between flex-wrap gap-xs mb-md no-lookup" style="padding-bottom:10px;border-bottom:1px solid var(--border-color);">' +
                  '<h2 class="card-title">逐句精听与跟读区（点击任意句即刻跳转跟读）</h2>' +
                  '<div class="flex flex-wrap gap-xs">' +
                    '<button type="button" class="btn btn-sm ' + (state.showEn ? 'btn-primary' : 'btn-secondary') + '" id="ls-tog-en">' +
                      (state.showEn ? '英文原文：开' : '盲听模式（英文模糊）') +
                    '</button>' +
                    '<button type="button" class="btn btn-sm ' + (state.showZh ? 'btn-primary' : 'btn-secondary') + '" id="ls-tog-zh">' +
                      (state.showZh ? ' 中文译文：开' : ' 中文译文：关') +
                    '</button>' +
                    '<button type="button" class="btn btn-sm ' + (state.showSignal ? 'btn-gold' : 'btn-secondary') + '" id="ls-tog-sig">' +
                      (state.showSignal ? '考点信号解析：开' : '考点信号：关') +
                    '</button>' +
                  '</div>' +
                '</div>' +

                '<div class="transcript-list">' +
                  transcript.map(function (turn, tIdx) {
                    const isAct = tIdx === state.currentTurnIdx;
                    const cls = 'transcript-item' + (isAct ? ' active' : '') + (!state.showEn ? ' blurred' : '');
                    return (
                      '<div class="' + cls + '" data-ls-turn="' + tIdx + '">' +
                        '<div class="flex-between flex-wrap gap-xs mb-xs no-lookup">' +
                          '<div class="flex items-center gap-xs flex-wrap">' +
                            '<span class="badge badge-outline">#' + (tIdx + 1) + '</span>' +
                            '<span class="badge badge-navy">' + esc(turn.speaker || 'Speaker') + '</span>' +
                            '<span class="badge badge-purple">' + formatAccentBadge(turn.accent) + '</span>' +
                          '</div>' +
                          '<div class="flex items-center gap-xs">' +
                            '<button type="button" class="tts-btn" data-ls-single="' + tIdx + '" title="仅朗读这一句用于影子跟读">单句跟读</button>' +
                            '<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;font-size:12px;" data-ls-seek="' + tIdx + '">▶ 从此连播</button>' +
                          '</div>' +
                        '</div>' +
                        '<div class="transcript-en font-serif" style="font-size:15.8px;line-height:1.72;">' + esc(turn.en || '') + '</div>' +
                        (state.showZh && turn.zh
                          ? '<div class="transcript-zh text-sm text-secondary mt-xs"> ' + esc(turn.zh) + '</div>'
                          : '') +
                        (state.showSignal && turn.keySignal
                          ? '<div class="mt-xs no-lookup" style="background:var(--gold-soft);border:1px solid var(--gold-border);border-radius:6px;padding:7px 10px;font-size:12.6px;color:var(--text-primary);">' +
                              esc(turn.keySignal) +
                            '</div>'
                          : '') +
                      '</div>'
                    );
                  }).join('') +
                '</div>' +
              '</div>'
            : '') +

        '</div>';

      syncPlayerBarDom();
      const transPane = document.getElementById('ls-transcript-pane');
      if (transPane) enableSingleClickWordLookup(transPane);

      /* Bind Events */
      const toggleSelBtn = document.getElementById('ls-toggle-selector');
      if (toggleSelBtn) {
        toggleSelBtn.addEventListener('click', function () {
          state.showSelector = !state.showSelector;
          renderListeningFull();
        });
      }

      container.querySelectorAll('[data-ls-unit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const uid = btn.getAttribute('data-ls-unit');
          if (uid && uid !== state.unitId) switchUnit(uid);
        });
      });

      container.querySelectorAll('[data-ls-layout]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.layoutMode = btn.getAttribute('data-ls-layout') || 'split';
          renderListeningFull();
        });
      });

      const playPauseBtn = document.getElementById('ls-play-pause-btn');
      if (playPauseBtn) {
        playPauseBtn.addEventListener('click', function () {
          const ctrl = ensureSequenceController();
          const st = ctrl.getState();
          if (st.isPlaying) {
            ctrl.pause();
          } else if (st.isPaused) {
            ctrl.resume();
          } else {
            ctrl.play(state.currentTurnIdx || 0);
          }
        });
      }

      const replayBtn = document.getElementById('ls-replay-turn-btn');
      if (replayBtn) {
        replayBtn.addEventListener('click', function () {
          const ctrl = ensureSequenceController();
          ctrl.seek(state.currentTurnIdx || 0);
        });
      }

      const prevTurnBtn = document.getElementById('ls-prev-turn-btn');
      if (prevTurnBtn) {
        prevTurnBtn.addEventListener('click', function () {
          const nextIdx = Math.max(0, state.currentTurnIdx - 1);
          state.currentTurnIdx = nextIdx;
          const ctrl = ensureSequenceController();
          ctrl.seek(nextIdx);
        });
      }

      const nextTurnBtn = document.getElementById('ls-next-turn-btn');
      if (nextTurnBtn) {
        nextTurnBtn.addEventListener('click', function () {
          const nextIdx = Math.min(Math.max(0, transcript.length - 1), state.currentTurnIdx + 1);
          state.currentTurnIdx = nextIdx;
          const ctrl = ensureSequenceController();
          ctrl.seek(nextIdx);
        });
      }

      const stopBtn = document.getElementById('ls-stop-btn');
      if (stopBtn) {
        stopBtn.addEventListener('click', function () {
          if (seqController) seqController.stop();
          else App.stopSpeaking();
          state.playerStatus = 'stopped';
          syncPlayerBarDom();
        });
      }

      const progTrack = document.getElementById('ls-progress-track');
      if (progTrack && transcript.length) {
        progTrack.addEventListener('click', function (ev) {
          const rect = progTrack.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(0.999, (ev.clientX - rect.left) / Math.max(1, rect.width)));
          const targetIdx = Math.floor(ratio * transcript.length);
          state.currentTurnIdx = targetIdx;
          ensureSequenceController().seek(targetIdx);
        });
      }

      container.querySelectorAll('[data-ls-rate]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const newRate = Number(btn.getAttribute('data-ls-rate')) || 1.0;
          state.rate = newRate;
          if (seqController) seqController.setRate(newRate);
          renderListeningFull();
        });
      });

      const blindQuickBtn = document.getElementById('ls-quick-blind-btn');
      if (blindQuickBtn) {
        blindQuickBtn.addEventListener('click', function () {
          state.showEn = !state.showEn;
          if (!state.showEn) state.showSignal = false;
          renderListeningFull();
        });
      }

      const togEn = document.getElementById('ls-tog-en');
      if (togEn) togEn.addEventListener('click', function () { state.showEn = !state.showEn; renderListeningFull(); });
      const togZh = document.getElementById('ls-tog-zh');
      if (togZh) togZh.addEventListener('click', function () { state.showZh = !state.showZh; renderListeningFull(); });
      const togSig = document.getElementById('ls-tog-sig');
      if (togSig) togSig.addEventListener('click', function () { state.showSignal = !state.showSignal; renderListeningFull(); });

      container.querySelectorAll('[data-ls-single]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const idx = Number(btn.getAttribute('data-ls-single')) || 0;
          const turn = transcript[idx];
          if (!turn) return;
          destroySequence();
          state.currentTurnIdx = idx;
          state.playerStatus = 'stopped';
          syncTranscriptActiveTurnDom();
          syncPlayerBarDom();
          App.speak(turn.en, { accent: turn.accent || 'en-GB', rate: state.rate });
        });
      });

      container.querySelectorAll('[data-ls-seek]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const idx = Number(btn.getAttribute('data-ls-seek')) || 0;
          state.currentTurnIdx = idx;
          ensureSequenceController().seek(idx);
        });
      });

      container.querySelectorAll('[data-ls-turn]').forEach(function (card) {
        card.addEventListener('click', function (ev) {
          if (ev.target && ev.target.closest && ev.target.closest('button')) return;
          const sel = window.getSelection ? window.getSelection() : null;
          if (sel && !sel.isCollapsed) return;
          const idx = Number(card.getAttribute('data-ls-turn')) || 0;
          state.currentTurnIdx = idx;
          ensureSequenceController().seek(idx);
        });
      });

      container.querySelectorAll('[data-ls-mcq]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (state.submitted) return;
          const qId = btn.getAttribute('data-ls-mcq');
          const val = btn.getAttribute('data-ls-val');
          state.answers[qId] = val;
          renderListeningFull();
        });
      });

      container.querySelectorAll('[data-ls-gap]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          if (state.submitted) return;
          const qId = inp.getAttribute('data-ls-gap');
          state.answers[qId] = inp.value;
        });
      });

      const subBtn = document.getElementById('ls-submit-btn');
      if (subBtn) {
        subBtn.addEventListener('click', function () {
          state.submitted = true;
          state.showEn = true;
          state.showSignal = true;
          let score = 0;
          questions.forEach(function (q) {
            if (checkQuestionAnswer(q, state.answers[q.id])) score++;
          });
          const band = estimateReceptiveBand(score, questions.length);
          recordMap[unit.id] = { itemId: unit.id, score: score, total: questions.length, band: band };
          saveUserProgress('savePracticeResult', {
            module: 'listening',
            itemId: unit.id,
            title: 'Part ' + unit.part + ' · ' + unit.title,
            score: score,
            total: questions.length,
            band: Number(band)
          });
          renderListeningFull();
          App.toast('听力判分完成！答对 ' + score + '/' + questions.length + '（预估 Band ' + band + '）', 'success');
        });
      }

      const resetBtn = document.getElementById('ls-reset-exam-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          state.submitted = false;
          state.answers = {};
          renderListeningFull();
        });
      }
    }

    renderListeningFull();
  };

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
    const session = App.state.authToken;

    function validSession() {
      return !disposed && session === App.state.authToken;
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
        if (session !== App.state.authToken) return;
        const saved = await saveUserProgress('saveEssayDraft', draft);
        if (!validSession() || state.demoReturn || state.promptId !== draft.promptId || state.essayText !== draft.text) return;
        draftDirty = !saved;
        updateDraftStatus(saved ? '草稿已保存' : '保存失败，请重试');
        if (!saved || showToast) App.toast(saved ? '草稿已保存' : '草稿保存失败，请复制备份或稍后再试', saved ? 'success' : 'error');
      });
    }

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
