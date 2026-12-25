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
          '<div class="callout-title">⚠️ 无法加载长难句手术室数据</div>' +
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
          '<h3>✂️ 长难句手术室语料正在准备中</h3>' +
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
              '<h1 class="page-title">✂️ ' + esc((labRes && labRes.title) || '雅思长难句解剖手术室') + '</h1>' +
              '<span class="badge badge-emerald">已攻克 ' + solvedCount + ' / ' + allSentences.length + ' 句</span>' +
            '</div>' +
            '<p class="page-subtitle">' +
              esc((labRes && labRes.description) || '一刀切主干 SVO、二刀剥从句修饰、三刀偷 8.0 写作句模 —— 双击或单击句子任意生词即可跨 13 本词库秒查') +
            '</p>' +
          '</div>' +
          (labRes && labRes.sourceAttribution
            ? '<span class="badge badge-outline" title="' + esc(labRes.sourceAttribution) + '">📚 开源语料精校</span>'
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
              '<button type="button" class="tts-btn" data-ss-speak="en-GB" data-rate="1">🇬🇧 英音朗读</button>' +
              '<button type="button" class="tts-btn" data-ss-speak="en-US" data-rate="1">🇺🇸 美音朗读</button>' +
              '<button type="button" class="tts-btn" data-ss-speak="en-GB" data-rate="0.8">🐢 0.8x 慢速跟读</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="ss-stop-tts">⏹ 停止</button>' +
            '</div>' +
          '</div>' +

          /* Academic Sentence Display */
          '<div id="ss-sentence-display" class="surgery-text" style="padding:14px 16px;background:var(--bg-surface-alt);border-radius:var(--radius-md);border:1px solid var(--border-color);">' +
            buildSurgicalSentenceHtml(sent, state.showTrunk, state.showClauses) +
          '</div>' +
          '<div class="text-xs text-muted mt-xs no-lookup">💡 提示：先盲读找主句谓语动词，再依次打开下方手术开关核对；点击句中任意英文单词可即刻查词并加入生词本。</div>' +

          /* 4 Interactive Surgical Switches */
          '<div class="surgery-toggle-bar mt-md no-lookup">' +
            '<button type="button" class="surgery-toggle-btn' + (state.showTrunk ? ' active' : '') + '" data-ss-toggle="showTrunk">' +
              '🎯 高亮主句主干 SVO' +
            '</button>' +
            '<button type="button" class="surgery-toggle-btn' + (state.showClauses ? ' active' : '') + '" data-ss-toggle="showClauses">' +
              '🧩 拆解从句与修饰语 (' + ((sent.clauses && sent.clauses.length) || 0) + '处)' +
            '</button>' +
            '<button type="button" class="surgery-toggle-btn' + (state.showTranslation ? ' active' : '') + '" data-ss-toggle="showTranslation">' +
              '🇨🇳 查看全文精译' +
            '</button>' +
            '<button type="button" class="surgery-toggle-btn' + (state.showTakeaway ? ' active' : '') + '" data-ss-toggle="showTakeaway">' +
              '✍️ 8分写作句模提炼' +
            '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="ss-toggle-all">' +
              (allToggledOn ? '🙈 收起全部解析（回到盲读）' : '✨ 一键展开四维拆解') +
            '</button>' +
          '</div>' +

          /* Revealed Panel 1: Trunk SVO */
          (state.showTrunk && sent.trunk
            ? '<div class="callout callout-info mt-md">' +
                '<div class="callout-title">🎯 第一刀：剥离修饰，锁定主句核心骨架 (SVO Trunk)</div>' +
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
                '<div class="text-sm font-bold mb-xs">🧩 第二刀：逐层剥离从句与后置修饰成分</div>' +
                '<div class="flex-col gap-sm">' +
                  sent.clauses.map(function (cl, cIdx) {
                    const colorIdx = cIdx % 4;
                    return (
                      '<div class="clause-step-card clause-color-' + colorIdx + '">' +
                        '<div class="flex-between flex-wrap gap-xs mb-xs no-lookup">' +
                          '<span class="badge badge-gold">切分 #' + (cIdx + 1) + ' · ' + esc(cl.type || '修饰结构') + '</span>' +
                          '<button type="button" class="tts-btn" data-ss-clause-tts="' + cIdx + '">🔊 朗读此分句</button>' +
                        '</div>' +
                        '<div class="font-serif font-bold" style="font-size:15.5px;">' + esc(cl.text || '') + '</div>' +
                        '<div class="text-sm text-secondary mt-xs">🇨🇳 ' + esc(cl.zh || '') + '</div>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>' +
              '</div>'
            : '') +

          /* Revealed Panel 3: Full Translation */
          (state.showTranslation && sent.fullTranslation
            ? '<div class="callout callout-emerald mt-md">' +
                '<div class="callout-title">🇨🇳 全文学术信达雅精译</div>' +
                '<p class="text-sm">' + esc(sent.fullTranslation) + '</p>' +
              '</div>'
            : '') +

          /* Revealed Panel 4: Band 8 Writing Takeaway */
          (state.showTakeaway && sent.writingTakeaway
            ? '<div class="callout callout-gold mt-md">' +
                '<div class="flex-between flex-wrap gap-xs mb-xs no-lookup">' +
                  '<div class="callout-title" style="margin-bottom:0;">✍️ 第三刀：反哺雅思写作 8.0 句式模板提炼</div>' +
                  '<button type="button" class="btn btn-secondary btn-sm" id="ss-copy-template">📋 复制写作句模</button>' +
                '</div>' +
                '<div class="text-sm" style="white-space:pre-line;">' + esc(sent.writingTakeaway) + '</div>' +
              '</div>'
            : '') +
        '</div>' +

        /* Interactive Check Question Card */
        (checkQ
          ? '<div class="card no-lookup">' +
              '<div class="card-header">' +
                '<h2 class="card-title">⚡ 随堂主干快检（检验你是否真正抓准了核心结构）</h2>' +
                (hasAnsweredQuiz
                  ? (selectedAnsIdx === correctIdx
                      ? '<span class="badge badge-emerald">✅ 本句已通关</span>'
                      : '<span class="badge badge-rose">⚠️ 请对照解析复盘</span>')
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
                        (selectedAnsIdx === correctIdx ? '🎉 一刀命中主干！' : '💡 别灰心，看人话拆解怎么避坑：') +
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
          '<div class="callout-title">⚠️ 无法加载阅读真题机考数据</div>' +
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
          '<h3>📖 阅读机考篇章正在准备中</h3>' +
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
              App.toast('⏰ 距离建议交卷时间仅剩 3 分钟，请检查未填题号！', 'warning');
            }
          } else {
            stopReadingTimer();
            state.timerRunning = false;
            updateTimerDomOnly();
            App.toast('⏰ 本篇建议计时结束！您可以点击「交卷并查看8.5分精析」。', 'info');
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
            ? '<div class="text-xs text-muted mt-xs no-lookup">📚 ' + esc(passage.sourceAttribution) + ' · 单击/双击任意英文词即查释义，拖选词句后点顶部「荧光笔」可高亮标记</div>'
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
                    ? '<span class="badge badge-emerald" style="margin-left:8px;">🎯 第 ' + esc(state.activeEvidence.qNum) + ' 题原文出题证据句</span>'
                    : '') +
                '</div>' +
                '<div class="flex items-center gap-xs">' +
                  '<button type="button" class="btn btn-ghost btn-sm" style="font-family:var(--font-sans);padding:2px 8px;font-size:11.5px;" data-para-tts="' + esc(lbl) + '">🔊 朗读本段</button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" style="font-family:var(--font-sans);padding:2px 8px;font-size:11.5px;" data-para-note="' + esc(lbl) + '">' +
                    (noteText ? '📝 修改段意批注' : '📝 记段意') +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<div class="cd-para-en">' +
                buildReadingParagraphHtml(para.en, evQuotes, usrHls) +
              '</div>' +
              (noteText
                ? '<div class="cd-para-note no-lookup"><strong>📌 段落笔记 (' + esc(lbl) + ')：</strong>' + esc(noteText) + '</div>'
                : '') +
              (state.showBilingualZh && para.zh
                ? '<div class="cd-para-zh no-lookup"><strong>🇨🇳 精读参考译文：</strong>' + esc(para.zh) + '</div>'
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
          App.openModal('📝 Paragraph ' + lbl + ' 结构与段意速记', (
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
              '<h1 class="page-title">📖 雅思学术阅读 CD-IELTS 全真双栏机考舱</h1>' +
              '<span class="badge badge-navy">' + passages.length + ' 篇 C1/C2 精校模拟篇章</span>' +
            '</div>' +
            '<p class="page-subtitle">1:1 还原雅思机考左文右题同屏体验 · 支持荧光笔划词标记、单词即点即查、交卷后一键滚动定位原文证据句与同义替换表</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm no-lookup" id="cd-toggle-cards-btn">' +
            (state.showSelectorCards ? '🔼 收起题库选篇栏（专注机考）' : '🔽 展开全部 ' + passages.length + ' 篇题库卡片') +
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
                      '<span>⏱ ' + (psg.recommendedMinutes || 20) + ' 分钟 · ' + qLen + ' 题</span>' +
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
              '<span>⏱</span>' +
              '<span id="cd-timer-digits" class="cd-timer-digits' + (state.remainingSec <= 180 ? ' urgent' : '') + '">' + formatMMSS(state.remainingSec) + '</span>' +
              '<button type="button" class="btn btn-gold btn-sm" style="padding:3px 9px;font-size:12px;" id="cd-timer-toggle">' +
                (state.timerRunning ? '⏸ 暂停' : '▶ 开始计时') +
              '</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" style="color:#cbd5e1;padding:3px 7px;font-size:12px;" id="cd-timer-reset" title="重置倒计时">↺</button>' +
            '</div>' +
          '</div>' +

          '<div class="flex items-center gap-xs flex-wrap">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="cd-font-cycle-btn" title="切换阅读区字号">🔤 ' + FONT_SIZES[state.fontSizeIndex].label + '</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="cd-highlight-btn" title="先在左侧文章拖选词句，再点击此按钮涂上荧光笔">🖍️ 荧光笔标记</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#e2e8f0;" id="cd-clear-hl-btn" title="清除本篇荧光笔标记">🧹 清标记</button>' +
            '<button type="button" class="btn ' + (state.showBilingualZh ? 'btn-gold' : 'btn-secondary') + ' btn-sm" id="cd-bilingual-btn">' +
              (state.showBilingualZh ? '🇨🇳 隐藏译文' : '🇨🇳 精读对照开关') +
            '</button>' +
            (!state.submitted
              ? '<button type="button" class="btn btn-emerald btn-sm" id="cd-submit-btn">✅ 交卷并查看8.5分精析 (' + answeredCount + '/' + questions.length + ')</button>'
              : '<button type="button" class="btn btn-rose btn-sm" id="cd-redo-btn">🔄 重做本篇模考</button>') +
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
                      '<h3 style="font-size:18px;">🎯 本篇阅读模考成绩单：答对 <span style="color:var(--emerald);">' + correctCount + ' / ' + questions.length + '</span> 题（正确率 ' + Math.round((correctCount / Math.max(1, questions.length)) * 100) + '%）</h3>' +
                      '<p class="text-sm text-secondary mt-xs">用时 ' + formatMMSS(elapsedSec) + ' · 已为您开启<strong>「🔍 一键定位原文证据」</strong>与<strong>「剑桥同义替换复盘表」</strong>，点击右侧任一题目的定位按钮即可联动左侧高亮脉冲！</p>' +
                    '</div>' +
                  '</div>' +
                  '<div class="flex gap-xs flex-wrap">' +
                    '<button type="button" class="btn btn-secondary btn-sm" id="cd-post-bilingual-btn">' +
                      (state.showBilingualZh ? '隐藏左栏分段精译' : '🇨🇳 展开左栏全文双语对照') +
                    '</button>' +
                  '</div>' +
                '</div>' +

                (paraphraseTable.length
                  ? '<details class="mt-md" open>' +
                      '<summary style="cursor:pointer;font-weight:800;color:var(--navy);font-size:14.5px;padding:8px 0;">' +
                        '🔁 本题剑桥同义替换复盘表（共 ' + paraphraseTable.length + ' 组阅读 8.5 分核心同意改写，点击折叠/展开）' +
                      '</summary>' +
                      '<div class="table-responsive mt-xs" style="border:1px solid var(--border-color);border-radius:var(--radius-md);">' +
                        '<table class="data-table">' +
                          '<thead><tr><th>题干设问表达 (In Question)</th><th>原文同义改写 (In Passage)</th><th>考点释义与记忆锚点</th></tr></thead>' +
                          '<tbody>' +
                            paraphraseTable.map(function (row, rIdx) {
                              return (
                                '<tr>' +
                                  '<td class="font-serif"><strong>' + esc(row.inQuestion || '') + '</strong> <button type="button" class="tts-btn" style="padding:1px 6px;font-size:11px;" data-pt-q="' + rIdx + '">🔊</button></td>' +
                                  '<td class="font-serif" style="color:var(--emerald);"><strong>' + esc(row.inPassage || '') + '</strong> <button type="button" class="tts-btn" style="padding:1px 6px;font-size:11px;" data-pt-p="' + rIdx + '">🔊</button></td>' +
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
                            ? '<span class="badge badge-emerald">✅ 正确</span>'
                            : '<span class="badge badge-rose">❌ 错误</span>') +
                          (q.locateParagraph
                            ? '<button type="button" class="btn btn-primary btn-sm" style="padding:3px 10px;font-size:12px;"' +
                                ' data-cd-locate="' + esc(q.id) + '" data-cd-qnum="' + (qIdx + 1) + '">' +
                                '🔍 定位原文证据 (段 ' + esc(q.locateParagraph) + ')' +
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
                    '✅ 完成作答，立即交卷查看 8.5 分逐题精析' +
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
          fontBtn.textContent = '🔤 ' + FONT_SIZES[state.fontSizeIndex].label;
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
          App.toast('🖍️ 已在 Paragraph ' + lbl + ' 添加荧光笔高亮标记', 'success');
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
        App.toast('🎉 交卷成功！本篇得分 ' + finalCorrect + '/' + questions.length + '（预估 Band ' + band + '）', 'success');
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
        if (sb) sb.textContent = '✅ 交卷并查看8.5分精析 (' + cnt + '/' + questions.length + ')';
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
    if (a.includes('au')) return '🇦🇺 澳音 AU';
    if (a.includes('us')) return '🇺🇸 美音 US';
    return '🇬🇧 英音 UK';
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
          '<div class="callout-title">⚠️ 无法加载听力模考数据</div>' +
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
          '<h3>🎧 听力精听单元正在准备中</h3>' +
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
          ? ('🎙️ ' + curTurn.speaker + ' (' + formatAccentBadge(curTurn.accent) + ')')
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
              '<h1 class="page-title">🎧 雅思听力多角色精听与王陆陷阱模考舱</h1>' +
              '<span class="badge badge-navy">Part 1–4 全场景覆盖 (' + units.length + '套)</span>' +
            '</div>' +
            '<p class="page-subtitle">分角色英/美/澳多口音连续语音合成 · 支持 0.8x–1.5x 变速、盲听模糊开关、单句点读跟读与王陆改口陷阱拆解</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm no-lookup" id="ls-toggle-selector">' +
            (state.showSelector ? '🔼 收起单元卡片' : '🔽 展开 Part 1–4 单元卡片') +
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
                      '<span>🎙️ ' + (Array.isArray(u.transcript) ? u.transcript.length : 0) + ' 句对话 · ' + (Array.isArray(u.questions) ? u.questions.length : 0) + ' 题</span>' +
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
            '<button type="button" class="btn btn-secondary btn-sm" id="ls-replay-turn-btn" title="重听当前高亮句子">🔁 重播当前句</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#e2e8f0;" id="ls-prev-turn-btn" title="上一句">⏮</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#e2e8f0;" id="ls-next-turn-btn" title="下一句">⏭</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#fca5a5;" id="ls-stop-btn" title="停止播放">⏹ 停止</button>' +
          '</div>' +

          '<div style="flex:1;min-width:210px;">' +
            '<div class="flex-between text-xs mb-xs" style="color:#dbeafe;">' +
              '<span id="ls-current-speaker">🎙️ ' + esc(curTurn.speaker ? (curTurn.speaker + ' (' + formatAccentBadge(curTurn.accent) + ')') : '准备就绪') + '</span>' +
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
            '<strong>🎬 场景导读：</strong>' + esc(unit.scenario || unit.title) +
          '</div>' +
          '<div class="pill-group">' +
            '<button type="button" class="pill-btn' + (state.layoutMode === 'split' ? ' active' : '') + '" data-ls-layout="split">🖥️ 双栏联动同屏</button>' +
            '<button type="button" class="pill-btn' + (state.layoutMode === 'exam' ? ' active' : '') + '" data-ls-layout="exam">📝 专注做题模考区</button>' +
            '<button type="button" class="pill-btn' + (state.layoutMode === 'transcript' ? ' active' : '') + '" data-ls-layout="transcript">🎧 沉浸逐句精听区</button>' +
          '</div>' +
        '</div>' +

        /* Coordinated Workspace */
        '<div class="' + (state.layoutMode === 'split' ? 'split-pane' : '') + '">' +

          /* Column 1: 做题模考区 */
          (showExamCol
            ? '<div class="' + (state.layoutMode === 'split' ? 'split-right' : 'card card-body') + '" style="font-family:var(--font-sans);">' +
                '<div class="flex-between flex-wrap gap-xs mb-md no-lookup" style="padding-bottom:10px;border-bottom:1px solid var(--border-color);">' +
                  '<h2 class="card-title">📝 做题模考区 (' + questions.length + ' 题)</h2>' +
                  (!state.submitted
                    ? '<button type="button" class="btn btn-primary btn-sm" id="ls-quick-blind-btn" title="做题时开启右侧英文盲听模糊，模拟真实考场">' +
                        (state.showEn ? '🙈 一键开启盲听模考' : '👁️ 已开启盲听模式') +
                      '</button>'
                    : '<span class="badge badge-emerald">得分 ' + correctCount + ' / ' + questions.length + ' · 预估 Band ' + estBand + '</span>') +
                '</div>' +

                (state.submitted
                  ? '<div class="callout callout-emerald mb-md no-lookup">' +
                      '<div class="callout-title">🎯 听力模考成绩：' + correctCount + ' / ' + questions.length + '（预估听力 Band ' + estBand + '）</div>' +
                      '<p class="text-xs">请重点复盘下方每道题的<strong>「⚠️ 王陆陷阱警示」</strong>——雅思听力 8.5 分不是靠听懂每个生词，而是靠对自我修正、否定排除和单复数的条件反射！</p>' +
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
                          ? (isOk ? '<span class="badge badge-emerald">✅ 正确</span>' : '<span class="badge badge-rose">❌ 失分</span>')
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
                                  '<div class="callout-title" style="font-size:13px;">⚠️ 王陆陷阱警示</div>' +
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
                    ? '<button type="button" class="btn btn-emerald" style="flex:1;" id="ls-submit-btn">✅ 提交答案并查看陷阱精析</button>'
                    : '<button type="button" class="btn btn-rose" style="flex:1;" id="ls-reset-exam-btn">🔄 清空答案重新模考</button>') +
                '</div>' +
              '</div>'
            : '') +

          /* Column 2: 逐句精听与跟读区 */
          (showTransCol
            ? '<div id="ls-transcript-pane" class="' + (state.layoutMode === 'split' ? 'split-left' : 'card card-body') + '" style="font-family:var(--font-sans);font-size:15px;line-height:1.65;">' +
                '<div class="flex-between flex-wrap gap-xs mb-md no-lookup" style="padding-bottom:10px;border-bottom:1px solid var(--border-color);">' +
                  '<h2 class="card-title">🎧 逐句精听与跟读区（点击任意句即刻跳转跟读）</h2>' +
                  '<div class="flex flex-wrap gap-xs">' +
                    '<button type="button" class="btn btn-sm ' + (state.showEn ? 'btn-primary' : 'btn-secondary') + '" id="ls-tog-en">' +
                      (state.showEn ? '👁️ 英文原文：开' : '🙈 盲听模式（英文模糊）') +
                    '</button>' +
                    '<button type="button" class="btn btn-sm ' + (state.showZh ? 'btn-primary' : 'btn-secondary') + '" id="ls-tog-zh">' +
                      (state.showZh ? '🇨🇳 中文译文：开' : '🇨🇳 中文译文：关') +
                    '</button>' +
                    '<button type="button" class="btn btn-sm ' + (state.showSignal ? 'btn-gold' : 'btn-secondary') + '" id="ls-tog-sig">' +
                      (state.showSignal ? '🔔 考点信号解析：开' : '🔔 考点信号：关') +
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
                            '<button type="button" class="tts-btn" data-ls-single="' + tIdx + '" title="仅朗读这一句用于影子跟读">🔊 单句跟读</button>' +
                            '<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;font-size:12px;" data-ls-seek="' + tIdx + '">▶ 从此连播</button>' +
                          '</div>' +
                        '</div>' +
                        '<div class="transcript-en font-serif" style="font-size:15.8px;line-height:1.72;">' + esc(turn.en || '') + '</div>' +
                        (state.showZh && turn.zh
                          ? '<div class="transcript-zh text-sm text-secondary mt-xs">🇨🇳 ' + esc(turn.zh) + '</div>'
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
          App.toast('🎉 听力判分完成！答对 ' + score + '/' + questions.length + '（预估 Band ' + band + '）', 'success');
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

    const isCyclic = Boolean(cd.isCyclic || cd.cyclic || cd.cycle);
    return (
      '<div class="flex-between flex-wrap gap-xs mb-xs">' +
        '<span class="badge badge-navy">⚙️ 工序总步数：' + rawSteps.length + ' Stages</span>' +
        '<span class="badge ' + (isCyclic ? 'badge-emerald' : 'badge-gold') + '">' +
          (isCyclic ? '🔄 闭环循环流程 (Cyclic Process)' : '➡️ 线性生产/自然流程 (Linear Process)') +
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
                '<span class="font-bold" style="color:var(--gold);font-size:15px;">' + (!isLast ? '→' : (isCyclic ? '↺' : '🏁')) + '</span>' +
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
          return slotMap[s.key] || { zone: s.label, text: 'Open Space / Greenbelt', status: '' };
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
            '<span class="badge ' + (isAfter ? 'badge-emerald' : 'badge-navy') + '">🧭 N ↑</span>' +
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
                    (isAfter && cls !== 'map-zone-cell' ? '<span style="color:var(--gold);">★变迁</span>' : '') +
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
            '<strong>🗺️ 核心空间变迁采分点：</strong>' +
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
        (chartTitle ? '<div class="font-bold text-sm mb-xs" style="text-align:center;color:var(--navy);">📊 ' + esc(chartTitle) + '</div>' : '') +
        inner +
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
        label: item.label || item.title || fallbackLabel || ('Band ' + bandNum.toFixed(1) + (bandNum >= 8 ? ' 考官满分级范文' : bandNum >= 7 ? ' 进阶高分版' : ' 基础达标版')),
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
        ['band6', 6.0, '6.0分 基础参照版'],
        ['band60', 6.0, '6.0分 基础参照版'],
        ['basic', 6.0, '6.0分 基础参照版'],
        ['band7', 7.0, '7.0分 进阶版'],
        ['band70', 7.0, '7.0分 进阶版'],
        ['band75', 7.5, '7.5分 稳健高分版'],
        ['intermediate', 7.5, '7.5分 稳健高分版'],
        ['band8', 8.0, '8.0分 考官高分范文'],
        ['band80', 8.0, '8.0分 考官高分范文'],
        ['band85', 8.5, '8.5分 考官满分级范文'],
        ['advanced', 8.5, '8.5分 考官满分级范文']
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

  function renderDiagnosticReportHtml(diag) {
    if (!diag || !diag.scores) return '';
    const sc = diag.scores;
    const met = diag.metrics || {};
    const dims = diag.dimensions || {};
    const upgrades = Array.isArray(diag.upgradeSuggestions) ? diag.upgradeSuggestions : [];
    const warnings = Array.isArray(diag.accuracyWarnings) ? diag.accuracyWarnings : [];
    const repeated = Array.isArray(diag.repeatedWords) ? diag.repeatedWords : [];
    const actionPlan = Array.isArray(diag.nextStepActionPlan) ? diag.nextStepActionPlan : [];
    const awlWords = Array.isArray(met.academicWordsFound) ? met.academicWordsFound : [];
    const markers = Array.isArray(met.discourseMarkersFound) ? met.discourseMarkersFound : [];
    const gramFound = Array.isArray(met.grammarStructuresFound) ? met.grammarStructuresFound : [];
    const gramMissing = Array.isArray(met.grammarStructuresMissing) ? met.grammarStructuresMissing : [];

    const ringColor = sc.overall >= 7.5 ? 'var(--emerald)' : sc.overall >= 6.5 ? 'var(--navy)' : 'var(--gold)';
    const ringBg = sc.overall >= 7.5 ? 'var(--emerald-soft)' : sc.overall >= 6.5 ? 'var(--navy-soft)' : 'var(--gold-soft)';

    const dimOrder = ['tr', 'cc', 'lr', 'gra'];

    return (
      '<div class="card mt-md" style="border-color:var(--navy-border);">' +
        '<div class="card-header" style="background:var(--navy-soft);">' +
          '<div class="flex items-center gap-md flex-wrap">' +
            '<div class="score-ring" style="border-color:' + ringColor + ';background:' + ringBg + ';color:' + ringColor + ';">' +
              '<span>' + Number(sc.overall || 0).toFixed(1) + '</span>' +
              '<span style="font-size:10px;font-weight:700;">Overall</span>' +
            '</div>' +
            '<div>' +
              '<h3 style="font-size:18px;">🩺 雅思官方四维考官智能诊断报告</h3>' +
              '<p class="text-xs text-secondary mt-xs">基于剑桥官方 Writing Band Descriptors 量化评估（总分按四项均分四舍五入至 0.5 分档）</p>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card-body">' +
          /* 4D Score Cards */
          '<div class="score-4d-grid mb-md no-lookup">' +
            dimOrder.map(function (dk) {
              const d = dims[dk] || {};
              const val = sc[dk] !== undefined ? Number(sc[dk]).toFixed(1) : '0.0';
              const shortLabel = dk === 'tr' ? (diag.taskType === 'task1' ? 'TA 任务完成' : 'TR 任务回应')
                : dk === 'cc' ? 'CC 连贯衔接'
                : dk === 'lr' ? 'LR 词汇资源'
                : 'GRA 语法句式';
              return (
                '<div class="stat-card ' + (Number(val) >= 7.5 ? 'stat-emerald' : Number(val) >= 6.5 ? 'stat-indigo' : 'stat-gold') + '" style="padding:13px 15px;">' +
                  '<div class="stat-label">' + esc(shortLabel) + '</div>' +
                  '<div class="stat-value" style="font-size:24px;">' + esc(val) + '</div>' +
                  '<div class="text-xs text-muted">' + esc((d.bandDescriptor || '').slice(0, 26)) + '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +

          /* Priority Next-Step Action Plan */
          (actionPlan.length
            ? '<div class="callout callout-gold mb-md">' +
                '<div class="callout-title">🎯 下一步冲 8.0 优先提分行动清单 (Next-Step Action Plan)</div>' +
                '<ol style="margin:6px 0 0 18px;padding:0;font-size:13.5px;">' +
                  actionPlan.map(function (step) { return '<li class="mb-xs">' + esc(step) + '</li>'; }).join('') +
                '</ol>' +
              '</div>'
            : '') +

          /* Core Quantitative Metrics & AWL / Grammar Badges */
          '<div class="card mb-md" style="background:var(--bg-surface-alt);">' +
            '<div class="card-body" style="padding:14px 16px;">' +
              '<div class="flex flex-wrap gap-sm text-xs mb-sm no-lookup">' +
                '<span class="badge badge-navy">总字数: ' + (met.wordCount || 0) + ' / 最低 ' + (met.minWords || 250) + ' 词</span>' +
                '<span class="badge badge-outline">自然段: ' + (met.paragraphCount || 0) + ' 段</span>' +
                '<span class="badge badge-outline">句子数: ' + (met.sentenceCount || 0) + ' 句</span>' +
                '<span class="badge badge-outline">平均句长: ' + (met.avgSentenceLength || 0) + ' 词 (±' + (met.sentenceLengthStdDev || 0) + ')</span>' +
                '<span class="badge badge-emerald">AWL 学术词占比: ' + (met.academicRatioPercent || 0) + '% (' + (met.academicWordCount || 0) + ' 词)</span>' +
                '<span class="badge badge-purple">词汇多样性: ' + Math.round((met.lexicalDiversity || 0) * 100) + '%</span>' +
              '</div>' +

              '<div class="text-xs mb-xs"><strong>🎓 已检出 AWL 高阶学术词（点击可查词）：</strong>' +
                (awlWords.length
                  ? awlWords.map(function (w) {
                      return '<button type="button" class="badge badge-emerald mr-xs" style="cursor:pointer;margin:2px;" data-wr-lookup="' + esc(w) + '">' + esc(w) + '</button>';
                    }).join('')
                  : '<span class="text-muted">暂未检出 AWL 学术词（建议融入 mitigate, exacerbate, indispensable, viable 等核心词）</span>') +
              '</div>' +

              (markers.length
                ? '<div class="text-xs mb-xs no-lookup"><strong>🔗 已检出逻辑衔接路标：</strong>' +
                    markers.map(function (m) { return '<span class="badge badge-outline" style="margin:2px;">' + esc(m) + '</span>'; }).join('') +
                  '</div>'
                : '') +

              '<div class="text-xs mt-xs no-lookup"><strong>🧱 6大高分句法结构覆盖度 (' + gramFound.length + '/6)：</strong>' +
                '<div class="flex flex-wrap gap-xs mt-xs">' +
                  gramFound.map(function (g) { return '<span class="badge badge-emerald">✅ ' + esc(g) + '</span>'; }).join('') +
                  gramMissing.map(function (g) { return '<span class="badge badge-outline" style="opacity:0.75;">🎯 待融入: ' + esc(g) + '</span>'; }).join('') +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          /* Chinglish Upgrade Suggestions + One-Click Replace */
          (upgrades.length
            ? '<div class="mb-md">' +
                '<div class="font-bold text-sm mb-xs" style="color:var(--rose);">🚨 扫描到 ' + upgrades.length + ' 处中式英语 / 万能套话（点击候选词可一键替换进左侧草稿！）</div>' +
                '<div class="flex-col gap-sm">' +
                  upgrades.map(function (u, uIdx) {
                    const reps = Array.isArray(u.replacements) ? u.replacements : [];
                    return (
                      '<div class="upgrade-card">' +
                        '<div class="flex-between flex-wrap gap-xs mb-xs no-lookup">' +
                          '<div><span class="chinglish-mark">' + esc(u.matchedText) + '</span> <span class="text-muted">→ 推荐升格为 Band 8.0 学术表达：</span></div>' +
                          '<span class="badge badge-gold">' + esc(u.category || '去模板化升格') + '</span>' +
                        '</div>' +
                        '<div class="flex flex-wrap gap-xs mb-xs no-lookup">' +
                          reps.map(function (rep) {
                            return (
                              '<button type="button" class="btn btn-secondary btn-sm" style="padding:3px 10px;font-size:12.2px;border-color:var(--emerald);color:var(--emerald);"' +
                                ' data-wr-apply-up="' + uIdx + '" data-wr-rep="' + esc(rep) + '" title="点击一键替换草稿中的 ' + esc(u.matchedText) + '">' +
                                '⚡ ' + esc(rep) +
                              '</button>'
                            );
                          }).join('') +
                        '</div>' +
                        '<div class="text-xs text-secondary">💡 ' + esc(u.explanation || '') + '</div>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>' +
              '</div>'
            : '<div class="callout callout-emerald mb-md"><div class="callout-title">✨ 零中式万能套话 (Zero Chinglish Clichés)</div><p class="text-xs">未检出诸如 with the development of / every coin has two sides 等低分模板套话，书面语域非常干净！</p></div>') +

          /* Accuracy Warnings & Repeated Words */
          (warnings.length || repeated.length
            ? '<div class="mb-md">' +
                '<div class="font-bold text-sm mb-xs">⚠️ 语法红线与高频重复词预警</div>' +
                '<div class="flex-col gap-xs">' +
                  warnings.map(function (w) {
                    const isHigh = w.severity === 'high';
                    return (
                      '<div class="callout ' + (isHigh ? 'callout-rose' : 'callout-gold') + '" style="padding:10px 14px;font-size:13px;">' +
                        '<div class="font-bold">' + (isHigh ? '🛑 高危语法扣分点：' : '⚠️ 学术书面语规范：') + esc(w.message) + '</div>' +
                        '<div class="text-xs mt-xs">🔧 修正方案：' + esc(w.suggestion || '') + '</div>' +
                      '</div>'
                    );
                  }).join('') +
                  repeated.map(function (rw) {
                    return (
                      '<div class="callout callout-info" style="padding:10px 14px;font-size:13px;">' +
                        '<div>🔁 ' + esc(rw.suggestion || ('单词 "' + rw.word + '" 重复了 ' + rw.count + ' 次')) + '</div>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>' +
              '</div>'
            : '') +

          /* Detailed 4D Breakdown Accordions */
          '<details open>' +
            '<summary style="cursor:pointer;font-weight:800;color:var(--navy);font-size:14.5px;padding:6px 0;">📋 展开四维评分细则逐项点评 (TR / CC / LR / GRA)</summary>' +
            '<div class="flex-col gap-sm mt-xs">' +
              dimOrder.map(function (dk) {
                const d = dims[dk] || {};
                const strengths = Array.isArray(d.strengths) ? d.strengths : [];
                const weaknesses = Array.isArray(d.weaknesses) ? d.weaknesses : [];
                const improvements = Array.isArray(d.improvements) ? d.improvements : [];
                return (
                  '<div class="card" style="background:var(--bg-surface-alt);">' +
                    '<div class="card-body" style="padding:13px 16px;">' +
                      '<div class="flex-between items-center mb-xs">' +
                        '<strong style="color:var(--navy);">' + esc(d.name || dk.toUpperCase()) + '</strong>' +
                        '<span class="badge badge-navy">Band ' + Number(d.score || 0).toFixed(1) + '</span>' +
                      '</div>' +
                      strengths.map(function (s) { return '<div class="text-xs mb-xs" style="color:var(--emerald);">✅ ' + esc(s) + '</div>'; }).join('') +
                      weaknesses.map(function (w) { return '<div class="text-xs mb-xs" style="color:var(--rose);">⚠️ ' + esc(w) + '</div>'; }).join('') +
                      improvements.map(function (im) { return '<div class="text-xs text-secondary mb-xs">💡 ' + esc(im) + '</div>'; }).join('') +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
          '</details>' +
        '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     4C. 写作8分工坊 & 口语模考串题舱 — window.Views.renderWritingSpeaking
     ======================================================================== */

  window.Views.renderWritingSpeaking = async function (container, params) {
    const p = params || {};
    let writingTimerId = null;
    let draftSaveDebounceId = null;
    let speakingTimerId = null;
    let recElapsedTimerId = null;
    let activeMediaRecorder = null;
    let activeMediaStream = null;
    let activeAudioBlobUrl = null;

    function clearWritingTimers() {
      if (writingTimerId) { clearInterval(writingTimerId); writingTimerId = null; }
      if (draftSaveDebounceId) { clearTimeout(draftSaveDebounceId); draftSaveDebounceId = null; }
    }

    function clearSpeakingTimers() {
      if (speakingTimerId) { clearInterval(speakingTimerId); speakingTimerId = null; }
      if (recElapsedTimerId) { clearInterval(recElapsedTimerId); recElapsedTimerId = null; }
    }

    function stopActiveMicrophone() {
      if (recElapsedTimerId) { clearInterval(recElapsedTimerId); recElapsedTimerId = null; }
      if (activeMediaRecorder) {
        try {
          if (activeMediaRecorder.state && activeMediaRecorder.state !== 'inactive') {
            activeMediaRecorder.stop();
          }
        } catch (_) { /* ignore */ }
        activeMediaRecorder = null;
      }
      if (activeMediaStream) {
        try {
          activeMediaStream.getTracks().forEach(function (t) { t.stop(); });
        } catch (_) { /* ignore */ }
        activeMediaStream = null;
      }
    }

    function revokeAudioUrl() {
      if (activeAudioBlobUrl) {
        try { URL.revokeObjectURL(activeAudioBlobUrl); } catch (_) { /* ignore */ }
        activeAudioBlobUrl = null;
      }
    }

    App.registerCleanup(function () {
      clearWritingTimers();
      clearSpeakingTimers();
      stopActiveMicrophone();
      revokeAudioUrl();
      App.stopSpeaking();
    });

    container.innerHTML =
      '<div class="initial-loading">' +
        '<div class="loading-spinner"></div>' +
        '<p class="text-muted mt-sm">正在启动写作 8.0 智能批改工坊与口语串题模考舱...</p>' +
      '</div>';

    const [writingRaw, speakingRaw] = await Promise.all([
      App.apiGet('/api/labs/writing').catch(function () { return { task1Prompts: [], task2Prompts: [], chinglishUpgrades: [] }; }),
      App.apiGet('/api/labs/speaking').catch(function () { return { storyAnchors: [], topicSets: [], samples: [] }; })
    ]);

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

    const initialMainTab = p.tab === 'speaking' ? 'speaking' : 'writing';
    const initialTaskType = p.taskType === 'task1' ? 'task1' : 'task2';

    const state = {
      mainTab: initialMainTab,

      /* Writing State */
      taskType: (initialTaskType === 'task1' && !task1Prompts.length && task2Prompts.length) ? 'task2' : initialTaskType,
      promptId: p.promptId || '',
      essayText: '',
      wrRemainingSec: 40 * 60,
      wrInitialSec: 40 * 60,
      wrTimerRunning: false,
      diagnosticResult: null,
      analyzing: false,
      modelTabIdx: 2, // default Band 8.5
      compareSideBySide: false,

      /* Speaking State */
      spSubTab: p.subTab || 'anchors', // 'anchors' | 'simulator' | 'samples'
      selectedAnchorIdx: 0,
      anchorShowZh: true,
      selectedTopicIdx: 0,
      revealedPart1: {},
      revealedPart3: {},
      showPart2Model: false,
      part2Scratchpad: '',
      spTimerMode: 'idle', // 'idle' | 'prep' | 'speak'
      spRemainingSec: 60,
      spTimerRunning: false,
      isRecording: false,
      recSeconds: 0,
      sampleBandFilter: 'ALL'
    };

    function getActivePromptList() {
      return state.taskType === 'task1' ? task1Prompts : task2Prompts;
    }

    function loadDraftForPrompt(promptId, taskType) {
      const drafts = (App.state && App.state.userState && App.state.userState.essayDrafts) || {};
      const key = promptId || ('free_' + taskType);
      return (drafts[key] && typeof drafts[key].text === 'string') ? drafts[key].text : '';
    }

    function selectWritingPrompt(taskType, promptId) {
      clearWritingTimers();
      state.taskType = taskType === 'task1' ? 'task1' : 'task2';
      const list = getActivePromptList();
      let targetId = promptId;
      if (!targetId || !list.some(function (x) { return x.id === targetId; })) {
        targetId = list[0] ? list[0].id : ('free_' + state.taskType);
      }
      state.promptId = targetId;
      state.wrInitialSec = state.taskType === 'task1' ? 20 * 60 : 40 * 60;
      state.wrRemainingSec = state.wrInitialSec;
      state.wrTimerRunning = false;
      state.diagnosticResult = null;
      state.essayText = loadDraftForPrompt(state.promptId, state.taskType);
    }

    selectWritingPrompt(state.taskType, state.promptId);

    function openChinglishHandbookModal() {
      const fallbackRules = [
        { lowBand: 'with the development of science and technology', replacements: ['amid rapid technological advancement', 'driven by breakthroughs in modern technology'], explanation: '考官最审美疲劳的中国式万能开头，改用介词短语或分词状语立显 8.0 学术质感。', category: '去模板化开头' },
        { lowBand: 'every coin has two sides', replacements: ['this phenomenon entails both merits and drawbacks', 'such a shift yields multifaceted ramifications'], explanation: '谚语式套话会被判为 memorized cliché，直接拉低 LR 与 TR。', category: '去模板化论证' },
        { lowBand: 'more and more', replacements: ['an escalating number of', 'increasingly (+ adj.)', 'a growing proportion of'], explanation: '口语化重复比较级，学术写作应区分修饰可数名词与形容词。', category: '高频低幼词升格' },
        { lowBand: 'a lot of / lots of', replacements: ['numerous (+ 可数)', 'substantial (+ 不可数)', 'a multitude of'], explanation: '口语高频低分词，务必按可数/不可数精准替换。', category: '高频低幼词升格' },
        { lowBand: 'in a word / all in all', replacements: ['On balance,', 'In conclusion,', 'Ultimately,'], explanation: 'In a word 实为“一句话概括”，常被误用作“总之”；结尾段首推 On balance。', category: '逻辑衔接升格' }
      ];
      const rules = (rawChinglish.length ? rawChinglish : fallbackRules).map(function (r) {
        const reps = r.replacements || r.highBand || r.band8 || r.upgrades || r.alternatives || [];
        return {
          lowBand: r.lowBand || r.chinglish || r.wrong || r.basic || r.pattern || '',
          replacements: Array.isArray(reps) ? reps : [String(reps)],
          explanation: r.explanation || r.reasonZh || r.why || r.note || r.reason || '',
          category: r.category || r.level || r.type || '8.0 学术语域升格',
          badExample: r.badExample || '',
          band8Example: r.band8Example || ''
        };
      }).filter(function (r) { return r.lowBand; });

      App.openModal('📕 中式英语去模板化 → 雅思 8.0 学术升格速查手册 (' + rules.length + ' 条)', (
        '<div class="mb-md">' +
          '<input id="ch-manual-search" type="text" class="input" placeholder="输入常见低分表达检索（如 more and more / development / opinion / coin）..." />' +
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
                    '<span class="chinglish-mark">❌ ' + esc(r.lowBand) + '</span>' +
                    '<span class="badge badge-gold">' + esc(r.category) + '</span>' +
                  '</div>' +
                  '<div class="text-sm mb-xs"><strong>✅ Band 8.0 替换：</strong>' +
                    r.replacements.map(function (rep) {
                      return '<span class="badge badge-emerald" style="margin:2px;">' + esc(rep) + '</span>';
                    }).join(' ') +
                  '</div>' +
                  '<div class="text-xs text-secondary">💡 ' + esc(r.explanation) + '</div>' +
                  (r.badExample ? '<div class="text-xs text-muted mt-xs font-serif">⚠️ 低分原句：' + esc(r.badExample) + '</div>' : '') +
                  (r.band8Example ? '<div class="text-xs mt-xs font-serif" style="color:var(--emerald);">🌟 8.0 示范：' + esc(r.band8Example) + '</div>' : '') +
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
        btn.textContent = state.wrTimerRunning ? '⏸ 暂停' : '▶ 开始计时';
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
          intro: '🎯 首段引入与立场 (Introduction)',
          introduction: '🎯 首段引入与立场 (Introduction)',
          overview: '🔭 宏观趋势概述 (Overview)',
          body1: '📌 主体段一 (Body Paragraph 1)',
          body2: '📌 主体段二 (Body Paragraph 2)',
          body3: '📌 主体段三 (Body Paragraph 3)',
          concession: '⚖️ 让步反驳与辩证融合 (Concession & Synthesis)',
          conclusion: '🏁 结论收束段 (Conclusion)'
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

      return (
        /* Sub-mode Switch & Chinglish Handbook Trigger */
        '<div class="flex-between flex-wrap gap-sm mb-md no-lookup">' +
          '<div class="pill-group">' +
            '<button type="button" class="pill-btn' + (state.taskType === 'task1' ? ' active' : '') + '" data-wr-task="task1">' +
              '📊 Task 1 图表/流程/地图小作文 (' + task1Prompts.length + '题)' +
            '</button>' +
            '<button type="button" class="pill-btn' + (state.taskType === 'task2' ? ' active' : '') + '" data-wr-task="task2">' +
              '🏛️ Task 2 议论文大作文 (' + task2Prompts.length + '题)' +
            '</button>' +
          '</div>' +
          '<button type="button" class="btn btn-gold btn-sm" id="wr-open-chinglish-btn">' +
            '📕 中式英语去模板化速查手册 (' + (rawChinglish.length || 45) + '+条)' +
          '</button>' +
        '</div>' +

        /* Prompt Selector Bar */
        (promptList.length
          ? '<div class="card mb-md no-lookup">' +
              '<div class="card-body" style="padding:14px 18px;">' +
                '<label class="text-xs font-bold text-muted" for="wr-prompt-select">选择真题级实战题目（切换题目会自动加载该题保存的本地作文草稿）：</label>' +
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
          : '<div class="callout callout-info mb-md">💡 题库文件正在后台加载中，您当前可直接在自由写作模式下体验完整的<strong>本地四维考官智能批改引擎</strong>与样本范文诊断！</div>') +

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
                  (promptTextZh ? '<div class="text-xs text-secondary mt-xs" style="font-family:var(--font-sans);">🇨🇳 题意审读：' + esc(promptTextZh) + '</div>' : '') +
                '</div>' +

                /* Inline Pure-SVG Visual Chart for Task 1 */
                (state.taskType === 'task1' && curPrompt && curPrompt.chartData
                  ? renderTask1ChartVisual(curPrompt.chartData, curPrompt)
                  : '') +

                /* Outline & Band 8 Collocations */
                (outlineZh
                  ? '<details class="mt-md" open>' +
                      '<summary style="cursor:pointer;font-weight:700;color:var(--navy);font-size:14px;">🧭 8.0分审题逻辑与四段式黄金大纲</summary>' +
                      '<div class="text-sm text-secondary mt-xs" style="background:var(--bg-surface-alt);padding:11px 14px;border-radius:8px;white-space:pre-line;">' +
                        formatPromptOutlineHtml(outlineZh) +
                      '</div>' +
                    '</details>'
                  : '') +

                (collocations.length
                  ? '<div class="mt-md">' +
                      '<div class="text-xs font-bold text-muted mb-xs">💎 本题高分学术词伙弹药库（点击可发音）：</div>' +
                      '<div class="flex flex-wrap gap-xs no-lookup">' +
                        collocations.map(function (col, cIdx) {
                          const en = typeof col === 'string' ? col : (col.en || col.phrase || col.collocation || '');
                          const zh = typeof col === 'object' ? (col.zh || col.meaning || '') : '';
                          return (
                            '<button type="button" class="badge badge-navy" style="cursor:pointer;padding:4px 9px;" data-wr-col-tts="' + esc(en) + '" title="' + esc(zh) + '">' +
                              '🔊 ' + esc(en) + (zh ? ' · ' + esc(zh) : '') +
                            '</button>'
                          );
                        }).join('') +
                      '</div>' +
                    '</div>'
                  : '') +
              '</div>' +
            '</div>' +

            /* Three-Tier Model Essays Comparison Card */
            (models.length
              ? '<div class="card">' +
                  '<div class="card-header">' +
                    '<h3 class="card-title">🏆 三档同题范文升格对比（看懂 6.0 → 7.5 → 8.5 差在哪）</h3>' +
                    (models.length >= 2
                      ? '<button type="button" class="btn btn-secondary btn-sm no-lookup" id="wr-compare-mode-btn">' +
                          (state.compareSideBySide ? '📑 切回单篇精读标签' : '⚖️ 6.0 vs 8.5 同屏并排对比') +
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
                                    '<button type="button" class="tts-btn" id="wr-model-tts-btn">🇬🇧 朗读本篇范文</button>' +
                                    '<button type="button" class="btn btn-ghost btn-sm" id="wr-model-copy-btn">📋 复制</button>' +
                                  '</div>' +
                                '</div>' +
                                '<div class="font-serif" style="white-space:pre-line;font-size:15.2px;line-height:1.82;padding:14px 16px;background:var(--bg-surface-alt);border-radius:var(--radius-md);border:1px solid var(--border-color);">' +
                                  esc(activeModel.text) +
                                '</div>' +
                                (activeModel.critiqueZh
                                  ? '<div class="callout callout-gold mt-sm text-sm"><strong>👨‍⚖️ 中文考官总评：</strong>' + esc(activeModel.critiqueZh) + '</div>'
                                  : '') +
                                ((activeModel.trNote || activeModel.ccNote || activeModel.lrNote || activeModel.graNote)
                                  ? '<div class="grid-2 mt-sm text-xs">' +
                                      (activeModel.trNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>🎯 TR/TA：</strong>' + esc(activeModel.trNote) + '</div>' : '') +
                                      (activeModel.ccNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>🔗 CC：</strong>' + esc(activeModel.ccNote) + '</div>' : '') +
                                      (activeModel.lrNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>💎 LR：</strong>' + esc(activeModel.lrNote) + '</div>' : '') +
                                      (activeModel.graNote ? '<div class="card card-body" style="padding:10px 12px;"><strong>🧱 GRA：</strong>' + esc(activeModel.graNote) + '</div>' : '') +
                                    '</div>'
                                  : '') +
                              '</div>'
                            : '') +
                        '</div>') +
                  '</div>' +
                '</div>'
              : '') +
          '</div>' +

          /* Right Column: Timed Writing Editor + 4D Diagnostic Engine */
          '<div class="flex-col">' +
            '<div class="card no-lookup">' +
              '<div class="card-header" style="background:linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%);color:#fff;">' +
                '<div class="flex items-center gap-sm">' +
                  '<span class="font-bold">⌨️ 实战限时写作舱</span>' +
                  '<span id="wr-draft-status" class="text-xs" style="color:#bfdbfe;">本地草稿自动保存</span>' +
                '</div>' +
                '<div class="cd-timer-box">' +
                  '<span>⏱</span>' +
                  '<span id="wr-timer-digits" class="cd-timer-digits">' + formatMMSS(state.wrRemainingSec) + '</span>' +
                  '<button type="button" class="btn btn-gold btn-sm" style="padding:3px 9px;font-size:12px;" id="wr-timer-toggle">' +
                    (state.wrTimerRunning ? '⏸ 暂停' : '▶ 开始计时') +
                  '</button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" style="color:#e2e8f0;padding:3px 7px;font-size:12px;" id="wr-timer-reset" title="重置计时">↺</button>' +
                '</div>' +
              '</div>' +

              '<div class="card-body">' +
                /* Quick Demo Fill Buttons */
                '<div class="flex flex-wrap items-center justify-between gap-xs mb-sm">' +
                  '<div class="flex flex-wrap gap-xs">' +
                    '<button type="button" class="btn btn-secondary btn-sm" id="wr-demo-60-btn">📋 一键填入6.0分样本体验批改</button>' +
                    '<button type="button" class="btn btn-secondary btn-sm" id="wr-demo-85-btn">🌟 一键填入8.5分范文体验批改</button>' +
                  '</div>' +
                  '<div class="flex gap-xs">' +
                    '<button type="button" class="btn btn-ghost btn-sm" id="wr-save-draft-btn">💾 保存草稿</button>' +
                    '<button type="button" class="btn btn-ghost btn-sm" id="wr-clear-draft-btn">🗑️ 清空</button>' +
                  '</div>' +
                '</div>' +

                '<textarea id="wr-essay-textarea" class="textarea font-serif" style="min-height:290px;font-size:15.5px;line-height:1.78;"' +
                  ' spellcheck="false" placeholder="在此用英文撰写您的 ' + (state.taskType === 'task1' ? 'Task 1 图表报道（建议分 4 段，第二段务必写 Overall 宏观概述，至少 150 词）' : 'Task 2 学术议论文（建议分 4 段，包含让步反驳逻辑与具象例证，至少 250 词）') + '...">' +
                  esc(state.essayText) +
                '</textarea>' +

                /* Live Word Counter & Target Progress Bar */
                '<div class="mt-sm">' +
                  '<div class="flex-between text-xs mb-xs">' +
                    '<span id="wr-word-counter">当前字数：<strong style="color:' + (curWords >= targetWords ? 'var(--emerald)' : 'var(--gold)') + ';">' + curWords + '</strong> / 目标 ' + targetWords + '+ 词</span>' +
                    '<span class="text-muted">黄金篇幅：' + (state.taskType === 'task1' ? '165–195 词' : '265–310 词') + '</span>' +
                  '</div>' +
                  '<div class="progress-track">' +
                    '<div id="wr-word-bar" class="progress-fill ' + (curWords >= targetWords ? 'emerald' : 'gold') + '" style="width:' + wordPct + '%;"></div>' +
                  '</div>' +
                '</div>' +

                '<button type="button" class="btn btn-primary btn-lg mt-md" style="width:100%;" id="wr-analyze-btn"' + (state.analyzing ? ' disabled' : '') + '>' +
                  (state.analyzing ? '⏳ 正在执行 TR/CC/LR/GRA 四维智能扫描...' : '🚀 启动四维考官智能诊断 (TR/TA · CC · LR · GRA)') +
                '</button>' +
              '</div>' +
            '</div>' +

            /* Annotated Essay Highlight Preview (if Chinglish detected) */
            (state.diagnosticResult && Array.isArray(state.diagnosticResult.upgradeSuggestions) && state.diagnosticResult.upgradeSuggestions.length
              ? '<div class="card mt-md">' +
                  '<div class="card-header"><h3 class="card-title">🔍 全文低分套话 / Chinglish 原位荧光标注</h3></div>' +
                  '<div class="card-body">' +
                    buildAnnotatedEssayHtml(state.essayText, state.diagnosticResult.upgradeSuggestions) +
                  '</div>' +
                '</div>'
              : '') +

            /* 4D Diagnostic Report Output */
            renderDiagnosticReportHtml(state.diagnosticResult) +
          '</div>' +
        '</div>'
      );
    }

    function renderSpeakingTabHtml() {
      let bodyHtml = '';

      if (state.spSubTab === 'anchors') {
        if (!storyAnchors.length) {
          bodyHtml =
            '<div class="empty-state">' +
              '<h3>🧬 8大成年人万能串题母题库正在加载中</h3>' +
              '<p class="mt-xs">口语数据文件写入完成后刷新即可查看全部 8 个高分串题故事。</p>' +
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
              '<div class="callout-title">🧬 为什么成年考生绝不能死背 50 篇题卡答案？</div>' +
              '<p class="text-sm">雅思口语每季度 50+ 道 Part 2 题卡，本质都能归结为<strong>「人物、破局经历、认知作品、新技能、治愈空间、旧物情感、难忘旅程、社区环保」8 个真实生活母题</strong>。吃透下面 8 个接地气、不假大空的 Band 8.0 故事核，现场只需改头换尾 2 句话即可无缝串讲！</p>' +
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
                  '<span class="badge badge-gold mb-xs">母题 #' + (safeIdx + 1) + ' · Band 8.0 成年人真实人设核</span>' +
                  '<h2 class="card-title" style="font-size:19px;">' + esc(title) + '</h2>' +
                '</div>' +
                '<div class="flex gap-xs flex-wrap no-lookup">' +
                  '<button type="button" class="tts-btn" data-sp-anc-tts="en-GB" data-rate="1">🇬🇧 英音示范</button>' +
                  '<button type="button" class="tts-btn" data-sp-anc-tts="en-US" data-rate="1">🇺🇸 美音示范</button>' +
                  '<button type="button" class="tts-btn" data-sp-anc-tts="en-GB" data-rate="0.85">🐢 0.85x 跟读</button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" id="sp-anc-stop-tts">⏹</button>' +
                  '<button type="button" class="btn ' + (state.anchorShowZh ? 'btn-primary' : 'btn-secondary') + ' btn-sm" id="sp-anc-zh-btn">' +
                    (state.anchorShowZh ? '🇨🇳 隐藏译文' : '🇨🇳 显示译文') +
                  '</button>' +
                '</div>' +
              '</div>' +

              '<div class="card-body">' +
                (personaZh
                  ? '<div class="callout callout-info mb-md"><strong>🪪 核心人设与真实感立意：</strong>' + esc(personaZh) + '</div>'
                  : '') +

                (cueCards.length
                  ? '<div class="mb-md no-lookup">' +
                      '<div class="text-xs font-bold text-muted mb-xs">🎯 一鱼多吃 · 点击下方题卡标签可定位对应嫁接改口技巧：</div>' +
                      '<div class="flex flex-wrap gap-xs">' +
                        cueCards.map(function (cc, ccIdx) {
                          const lbl = typeof cc === 'string' ? cc : (cc.topic || cc.title || cc.cueCard || '');
                          return '<button type="button" class="badge badge-emerald" style="cursor:pointer;padding:4px 10px;" data-sp-cue-badge="' + ccIdx + '">🏷️ ' + esc(lbl) + '</button>';
                        }).join('') +
                      '</div>' +
                    '</div>'
                  : '') +

                '<div id="sp-anchor-story-box" class="font-serif" style="white-space:pre-line;font-size:16px;line-height:1.88;padding:16px 18px;background:var(--bg-surface-alt);border:1px solid var(--border-color);border-radius:var(--radius-md);">' +
                  esc(storyEn) +
                '</div>' +

                (state.anchorShowZh && storyZh
                  ? '<div class="cd-para-zh mt-sm" style="white-space:pre-line;"><strong>🇨🇳 中文自然对照：</strong>' + esc(storyZh) + '</div>'
                  : '') +

                /* Reusable Band 8 Chunks */
                (chunks.length
                  ? '<div class="mt-md">' +
                      '<h3 class="text-sm font-bold mb-xs">💎 可迁移 8.0 地道口语词伙 (Reusable Lexical Chunks)</h3>' +
                      '<div class="grid-2">' +
                        chunks.map(function (ch) {
                          const en = typeof ch === 'string' ? ch : (ch.en || ch.chunk || ch.phrase || '');
                          const zh = typeof ch === 'object' ? (ch.zh || ch.meaning || '') : '';
                          const note = typeof ch === 'object' ? (ch.note || ch.usage || ch.usageNote || '') : '';
                          return (
                            '<div class="card card-body" style="padding:11px 14px;background:var(--bg-surface-alt);">' +
                              '<div class="flex-between items-center">' +
                                '<strong class="font-serif" style="color:var(--navy);">' + esc(en) + '</strong>' +
                                '<button type="button" class="tts-btn no-lookup" style="padding:1px 7px;font-size:11px;" data-sp-chunk-tts="' + esc(en) + '">🔊</button>' +
                              '</div>' +
                              (zh ? '<div class="text-xs text-secondary mt-xs">' + esc(zh) + '</div>' : '') +
                              (note ? '<div class="text-xs text-muted mt-xs">💡 ' + esc(note) + '</div>' : '') +
                            '</div>'
                          );
                        }).join('') +
                      '</div>' +
                    '</div>'
                  : '') +

                /* Adaptation Guide */
                (adaptRaw && ((Array.isArray(adaptRaw) && adaptRaw.length) || typeof adaptRaw === 'string' || typeof adaptRaw === 'object')
                  ? '<div id="sp-adapt-guide-section" class="mt-md">' +
                      '<h3 class="text-sm font-bold mb-xs">🔀 跨题嫁接指南（遇到不同题卡怎么改开头和结尾？）</h3>' +
                      (typeof adaptRaw === 'string'
                        ? '<div class="callout callout-gold text-sm" style="white-space:pre-line;">' + esc(adaptRaw) + '</div>'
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
                                    '<div class="font-bold text-sm" style="color:var(--navy);">🎯 当抽到题卡：' + esc(targetTopic) + '</div>' +
                                    (howTo ? '<div class="text-xs text-secondary mt-xs">🔧 嫁接思路：' + esc(howTo) + '</div>' : '') +
                                    (sampleLine ? '<div class="font-serif text-sm mt-xs" style="color:var(--emerald);">🗣️ 扣题点睛句："' + esc(sampleLine) + '"</div>' : '') +
                                  '</div>'
                                );
                              }).join('') +
                            '</div>'
                          : '<div class="flex-col gap-xs">' +
                              Object.keys(adaptRaw).map(function (k, adIdx) {
                                return (
                                  '<div class="upgrade-card" id="sp-adapt-item-' + adIdx + '">' +
                                    '<div class="font-bold text-sm" style="color:var(--navy);">🎯 ' + esc(k) + '</div>' +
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
      } else if (state.spSubTab === 'simulator') {
        if (!topicSets.length) {
          bodyHtml =
            '<div class="empty-state">' +
              '<h3>🎙️ 15套全真 Part 1/2/3 口语题库正在加载中</h3>' +
              '<p class="mt-xs">题库文件就绪后刷新即可进入全真计时与麦克风录音模考室。</p>' +
            '</div>';
        } else {
          const tIdx = Math.min(Math.max(0, state.selectedTopicIdx), topicSets.length - 1);
          const ts = topicSets[tIdx];
          const p1List = Array.isArray(ts.part1 || ts.part1Questions) ? (ts.part1 || ts.part1Questions) : [];
          const p2 = ts.part2 || ts.cueCard || {};
          const p3List = Array.isArray(ts.part3 || ts.part3Questions) ? (ts.part3 || ts.part3Questions) : [];
          const bullets = Array.isArray(p2.bullets || p2.points || p2.youShouldSay || p2.prompts)
            ? (p2.bullets || p2.points || p2.youShouldSay || p2.prompts)
            : [];
          const p2Ans65 = pickSpeakingBandAnswer(p2, false);
          const p2Ans80 = pickSpeakingBandAnswer(p2, true);

          bodyHtml =
            /* Topic Set Selector */
            '<div class="card mb-md no-lookup">' +
              '<div class="card-body" style="padding:14px 18px;">' +
                '<div class="flex-between flex-wrap gap-sm">' +
                  '<div style="flex:1;min-width:240px;">' +
                    '<label class="text-xs font-bold text-muted" for="sp-topic-select">选择当季高频全真模考套题 (Part 1 → Part 2 → Part 3 完整串联，共 ' + topicSets.length + ' 套)：</label>' +
                    '<select id="sp-topic-select" class="select mt-xs">' +
                      topicSets.map(function (item, idx) {
                        const cat = item.category || item.theme || '';
                        const ttl = item.title || item.topic || ('Topic Set ' + (idx + 1));
                        return '<option value="' + idx + '"' + (idx === tIdx ? ' selected' : '') + '>[' + (idx + 1) + '] ' + (cat ? '【' + esc(cat) + '】 ' : '') + esc(ttl) + '</option>';
                      }).join('') +
                    '</select>' +
                  '</div>' +
                  '<button type="button" class="btn btn-secondary btn-sm" id="sp-reveal-all-qa-btn">👁️ 一键展开本套全部 6.5 vs 8.0 范答</button>' +
                '</div>' +
              '</div>' +
            '</div>' +

            /* PART 1 */
            '<div class="card mb-md">' +
              '<div class="card-header">' +
                '<h2 class="card-title">💬 Part 1 日常快问快答（自然交流，切忌背书腔 · 3–4句话为佳）</h2>' +
                '<span class="badge badge-navy">' + p1List.length + ' Questions</span>' +
              '</div>' +
              '<div class="card-body flex-col gap-sm">' +
                p1List.map(function (qItem, qIdx) {
                  const key = ts.id + '_p1_' + qIdx;
                  const shown = Boolean(state.revealedPart1[key]);
                  const qText = qItem.question || qItem.q || qItem.prompt || '';
                  const a65 = pickSpeakingBandAnswer(qItem, false);
                  const a80 = pickSpeakingBandAnswer(qItem, true);
                  const tip = qItem.pronunciationTip || qItem.intonationTip || qItem.tipZh || qItem.vocabNote || '';
                  const highs = Array.isArray(qItem.vocabHighlights || qItem.collocations || qItem.chunks)
                    ? (qItem.vocabHighlights || qItem.collocations || qItem.chunks)
                    : [];

                  return (
                    '<div class="cd-question-card">' +
                      '<div class="flex-between flex-wrap gap-xs">' +
                        '<div class="font-bold" style="font-size:15.2px;">' +
                          '<span class="badge badge-navy" style="margin-right:8px;">P1-Q' + (qIdx + 1) + '</span>' +
                          esc(qText) +
                        '</div>' +
                        '<div class="flex gap-xs no-lookup">' +
                          '<button type="button" class="tts-btn" data-sp-say="' + esc(qText) + '">🔊 听考官提问</button>' +
                          '<button type="button" class="btn btn-sm ' + (shown ? 'btn-ghost' : 'btn-primary') + '" data-sp-p1-rev="' + esc(key) + '">' +
                            (shown ? '收起对比答案' : '先自己开口 → 查看 6.5 vs 8.0 回答') +
                          '</button>' +
                        '</div>' +
                      '</div>' +

                      (shown
                        ? '<div class="band-compare-grid">' +
                            '<div class="band-col-65">' +
                              '<div class="flex-between mb-xs no-lookup">' +
                                '<span class="badge badge-navy">6.5分 实用好记版</span>' +
                                '<button type="button" class="tts-btn" data-sp-say="' + esc(typeof a65 === 'object' ? a65.en : a65) + '">🔊 朗读</button>' +
                              '</div>' +
                              '<div class="font-serif text-sm" style="line-height:1.72;">' + esc(typeof a65 === 'object' ? a65.en : a65) + '</div>' +
                              (typeof a65 === 'object' && a65.zh ? '<div class="text-xs text-muted mt-xs">' + esc(a65.zh) + '</div>' : '') +
                            '</div>' +
                            '<div class="band-col-80">' +
                              '<div class="flex-between mb-xs no-lookup">' +
                                '<span class="badge badge-emerald">8.0分 地道高分版</span>' +
                                '<button type="button" class="tts-btn" data-sp-say="' + esc(typeof a80 === 'object' ? a80.en : a80) + '">🔊 朗读</button>' +
                              '</div>' +
                              '<div class="font-serif text-sm" style="line-height:1.72;">' + esc(typeof a80 === 'object' ? a80.en : a80) + '</div>' +
                              (typeof a80 === 'object' && a80.zh ? '<div class="text-xs text-muted mt-xs">' + esc(a80.zh) + '</div>' : '') +
                            '</div>' +
                          '</div>' +
                          (highs.length || tip
                            ? '<div class="mt-xs text-xs text-secondary">' +
                                (highs.length
                                  ? '<div>💎 <strong>高分习语词伙：</strong>' + highs.map(function (h) {
                                      return '<span class="badge badge-outline" style="margin:2px;">' + esc(typeof h === 'string' ? h : (h.en || h.phrase || '') + (h.zh ? ' ' + h.zh : '')) + '</span>';
                                    }).join('') + '</div>'
                                  : '') +
                                (tip ? '<div class="mt-xs">🎙️ <strong>发音与语调提示：</strong>' + esc(tip) + '</div>' : '') +
                              '</div>'
                            : '')
                        : '') +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>' +

            /* PART 2 CUE CARD SIMULATOR + REAL MICROPHONE RECORDER */
            '<div class="card mb-md">' +
              '<div class="card-header" style="background:linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%);color:#fff;">' +
                '<h2 class="card-title" style="color:#fff;">🎙️ Part 2 个人陈述题卡模考 &amp; 真实麦克风录音自评室</h2>' +
                '<span class="badge badge-gold">1分钟准备 + 2分钟独白</span>' +
              '</div>' +
              '<div class="card-body">' +
                '<div class="grid-2">' +
                  /* Cue Card Sheet */
                  '<div class="cue-card-sheet">' +
                    '<div class="flex-between items-center mb-xs">' +
                      '<span class="badge badge-gold">CANDIDATE TASK CARD</span>' +
                      (p2.linkedAnchorId || p2.anchorHint
                        ? '<span class="badge badge-emerald">🧬 可套用母题: ' + esc(p2.anchorHint || p2.linkedAnchorId) + '</span>'
                        : '') +
                    '</div>' +
                    '<h3 class="font-serif mb-sm" style="font-size:18px;">' + esc(p2.topic || p2.prompt || p2.title || ts.title || 'Describe an unforgettable experience') + '</h3>' +
                    (bullets.length
                      ? '<div class="text-xs font-bold text-muted mb-xs">You should say:</div>' +
                        '<ul class="font-serif text-sm" style="margin:0 0 10px 18px;line-height:1.7;">' +
                          bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') +
                        '</ul>'
                      : '') +
                    '<label class="text-xs font-bold text-muted no-lookup" for="sp-p2-scratchpad">📝 1分钟英文关键词草稿纸（只记动词词伙与转折词，切忌写整句！）：</label>' +
                    '<textarea id="sp-p2-scratchpad" class="textarea mt-xs no-lookup" style="min-height:90px;font-size:13.5px;" placeholder="e.g. initially overwhelmed -> sought guidance -> turning point -> lasting impact...">' +
                      esc(state.part2Scratchpad) +
                    '</textarea>' +
                  '</div>' +

                  /* Timers & MediaRecorder Studio */
                  '<div class="card" style="background:var(--bg-surface-alt);">' +
                    '<div class="card-body flex-col justify-between" style="height:100%;">' +
                      '<div class="no-lookup">' +
                        '<div class="flex-between items-center mb-sm">' +
                          '<span class="font-bold text-sm">⏱ 考场计时器：' +
                            (state.spTimerMode === 'prep' ? '【1分钟构思准备】'
                              : state.spTimerMode === 'speak' ? '【2分钟正式陈述】'
                              : '待启动') +
                          '</span>' +
                          '<span id="sp-timer-display" class="font-mono font-bold" style="font-size:26px;color:var(--navy);">' + formatMMSS(state.spRemainingSec) + '</span>' +
                        '</div>' +
                        '<div class="flex flex-wrap gap-xs mb-md">' +
                          '<button type="button" class="btn btn-gold btn-sm" id="sp-start-prep-btn">⏱️ 启动 1:00 准备倒计时</button>' +
                          '<button type="button" class="btn btn-primary btn-sm" id="sp-start-speak-btn">🗣️ 启动 2:00 答题倒计时</button>' +
                          '<button type="button" class="btn btn-ghost btn-sm" id="sp-stop-timer-btn">⏹ 停止/重置</button>' +
                        '</div>' +

                        '<hr style="border:none;border-top:1px solid var(--border-color);margin:14px 0;" />' +

                        '<div class="flex-between items-center mb-sm">' +
                          '<span class="font-bold text-sm">🎤 本地麦克风真实录音回放</span>' +
                          '<span id="sp-rec-badge" class="' + (state.isRecording ? 'recording-indicator' : 'hidden') + '">' +
                            '正在录音 <span id="sp-rec-time">' + formatMMSS(state.recSeconds) + '</span>' +
                          '</span>' +
                        '</div>' +

                        '<div class="flex flex-wrap gap-xs mb-sm">' +
                          '<button type="button" class="btn ' + (state.isRecording ? 'btn-secondary' : 'btn-rose') + ' btn-sm" id="sp-rec-start-btn"' + (state.isRecording ? ' disabled' : '') + '>' +
                            '🔴 开始麦克风录音' +
                          '</button>' +
                          '<button type="button" class="btn btn-primary btn-sm" id="sp-rec-stop-btn"' + (!state.isRecording ? ' disabled' : '') + '>' +
                            '⏹ 停止并生成回放' +
                          '</button>' +
                        '</div>' +

                        '<div id="sp-audio-playback-wrap" class="' + (activeAudioBlobUrl ? '' : 'hidden') + ' mt-sm">' +
                          '<audio id="sp-audio-player" controls src="' + esc(activeAudioBlobUrl || '') + '" style="width:100%;height:38px;"></audio>' +
                          '<div class="flex-between text-xs text-muted mt-xs">' +
                            '<span>🎧 自己听一遍：重点检查过去时态一致、he/she单三与停顿填充词！</span>' +
                            (activeAudioBlobUrl
                              ? '<a href="' + esc(activeAudioBlobUrl) + '" download="ielts_part2_practice.webm" class="font-bold">💾 下载录音</a>'
                              : '') +
                          '</div>' +
                        '</div>' +
                      '</div>' +

                      '<div class="text-xs text-muted mt-md no-lookup">' +
                        '💡 录音数据 100% 仅保存在您当前浏览器的本地内存中，绝不上传任何外部服务器。' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +

                /* Part 2 Model Monologues Toggle */
                ((p2Ans65 || p2Ans80)
                  ? '<div class="mt-md">' +
                      '<button type="button" class="btn btn-secondary btn-sm no-lookup" id="sp-toggle-p2-model-btn">' +
                        (state.showPart2Model ? '🙈 收起 Part 2 示范独白' : '🌟 展开本卡 6.5分 vs 8.0分 完整 2 分钟示范独白') +
                      '</button>' +
                      (state.showPart2Model
                        ? '<div class="band-compare-grid mt-sm">' +
                            (p2Ans65
                              ? '<div class="band-col-65">' +
                                  '<div class="flex-between mb-xs no-lookup"><span class="badge badge-navy">Part 2 · 6.5分实用版</span><button type="button" class="tts-btn" data-sp-say="' + esc(typeof p2Ans65 === 'object' ? p2Ans65.en : p2Ans65) + '">🔊 朗读</button></div>' +
                                  '<div class="font-serif text-sm" style="white-space:pre-line;line-height:1.76;">' + esc(typeof p2Ans65 === 'object' ? p2Ans65.en : p2Ans65) + '</div>' +
                                '</div>'
                              : '') +
                            (p2Ans80
                              ? '<div class="band-col-80">' +
                                  '<div class="flex-between mb-xs no-lookup"><span class="badge badge-emerald">Part 2 · 8.0分地道故事版</span><button type="button" class="tts-btn" data-sp-say="' + esc(typeof p2Ans80 === 'object' ? p2Ans80.en : p2Ans80) + '">🔊 朗读</button></div>' +
                                  '<div class="font-serif text-sm" style="white-space:pre-line;line-height:1.76;">' + esc(typeof p2Ans80 === 'object' ? p2Ans80.en : p2Ans80) + '</div>' +
                                '</div>'
                              : '') +
                          '</div>'
                        : '') +
                    '</div>'
                  : '') +
              '</div>' +
            '</div>' +

            /* PART 3 DEEP DIALECTICAL Q&As */
            '<div class="card">' +
              '<div class="card-header">' +
                '<h2 class="card-title">🧠 Part 3 深度辩证追问（冲 7.5–8.0 决胜场：跳出个人经历，谈社会结构与分情况讨论）</h2>' +
                '<span class="badge badge-purple">' + p3List.length + ' Questions</span>' +
              '</div>' +
              '<div class="card-body flex-col gap-sm">' +
                p3List.map(function (qItem, qIdx) {
                  const key = ts.id + '_p3_' + qIdx;
                  const shown = Boolean(state.revealedPart3[key]);
                  const qText = qItem.question || qItem.q || qItem.prompt || '';
                  const angleZh = qItem.thinkingAngleZh || qItem.dialecticalAngleZh || qItem.logicZh || qItem.strategyZh || '';
                  const a65 = pickSpeakingBandAnswer(qItem, false);
                  const a80 = pickSpeakingBandAnswer(qItem, true);
                  const tip = qItem.pronunciationTip || qItem.intonationTip || qItem.tipZh || '';

                  return (
                    '<div class="cd-question-card">' +
                      '<div class="flex-between flex-wrap gap-xs">' +
                        '<div class="font-bold" style="font-size:15.2px;">' +
                          '<span class="badge badge-purple" style="margin-right:8px;">P3-Q' + (qIdx + 1) + '</span>' +
                          esc(qText) +
                        '</div>' +
                        '<div class="flex gap-xs no-lookup">' +
                          '<button type="button" class="tts-btn" data-sp-say="' + esc(qText) + '">🔊 听追问</button>' +
                          '<button type="button" class="btn btn-sm ' + (shown ? 'btn-ghost' : 'btn-primary') + '" data-sp-p3-rev="' + esc(key) + '">' +
                            (shown ? '收起辩证解析' : '揭晓思辨角度 & 6.5 vs 8.0 回答') +
                          '</button>' +
                        '</div>' +
                      '</div>' +

                      (shown
                        ? (angleZh
                            ? '<div class="callout callout-gold mt-sm text-xs"><strong>🧭 成年人高维破题角度：</strong>' + esc(angleZh) + '</div>'
                            : '') +
                          '<div class="band-compare-grid">' +
                            '<div class="band-col-65">' +
                              '<div class="flex-between mb-xs no-lookup"><span class="badge badge-navy">6.5分 稳健说理版</span><button type="button" class="tts-btn" data-sp-say="' + esc(typeof a65 === 'object' ? a65.en : a65) + '">🔊 朗读</button></div>' +
                              '<div class="font-serif text-sm" style="line-height:1.72;">' + esc(typeof a65 === 'object' ? a65.en : a65) + '</div>' +
                            '</div>' +
                            '<div class="band-col-80">' +
                              '<div class="flex-between mb-xs no-lookup"><span class="badge badge-emerald">8.0分 辩证学术版</span><button type="button" class="tts-btn" data-sp-say="' + esc(typeof a80 === 'object' ? a80.en : a80) + '">🔊 朗读</button></div>' +
                              '<div class="font-serif text-sm" style="line-height:1.72;">' + esc(typeof a80 === 'object' ? a80.en : a80) + '</div>' +
                            '</div>' +
                          '</div>' +
                          (tip ? '<div class="text-xs text-secondary mt-xs">🎙️ <strong>语调重音提示：</strong>' + esc(tip) + '</div>' : '')
                        : '') +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>';
        }
      } else {
        /* Sub-tab 3: GitHub Open-Source Examiner Samples */
        if (!examinerSamples.length) {
          bodyHtml =
            '<div class="empty-state">' +
              '<h3>🏆 GitHub 开源考官真实评分样本库正在加载中</h3>' +
              '<p class="mt-xs">源自 adrianfacerr/ielts-speaking-ai-accuracy (CC BY 4.0) 的考官实测样本写入后即可查看。</p>' +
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
                '<div class="callout-title">🏆 GitHub 开源真实考官定级样本校准库 (CC BY 4.0)</div>' +
                '<p class="text-xs">数据源：<code>adrianfacerr/ielts-speaking-ai-accuracy</code> · 对比官方公布的 Band 5.0 → Band 8.5 真实口语作答录音转写与中文考官四维提分拆解。</p>' +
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
                        '<span class="badge ' + badgeCls + '" style="font-size:13px;">官方定级 Band ' + esc(band) + '</span>' +
                        '<span class="badge badge-outline">' + esc(smp.part || 'Speaking Sample') + '</span>' +
                        (smp.source ? '<span class="badge badge-purple">' + esc(smp.source) + '</span>' : '') +
                        (smp.kahoyoRun1 !== undefined
                          ? '<span class="text-xs text-muted">AI 盲测校准: ' + esc(smp.kahoyoRun1) + ' / ' + esc(smp.kahoyoRun2) + '</span>'
                          : '') +
                      '</div>' +
                      '<div class="flex items-center gap-xs no-lookup">' +
                        (transcriptText
                          ? '<button type="button" class="tts-btn" data-sp-say="' + esc(transcriptText) + '">🇬🇧 朗读样本实录</button>'
                          : '') +
                        (smp.sourceUrl
                          ? '<a href="' + esc(smp.sourceUrl) + '" target="_blank" rel="noopener noreferrer" class="text-xs">官方出处 ↗</a>'
                          : '') +
                      '</div>' +
                    '</div>' +
                    '<div class="card-body">' +
                      (smp.question || smp.topic || smp.prompt
                        ? '<div class="font-bold text-sm mb-xs" style="color:var(--navy);">❓ 考官问题 / 话题：' + esc(smp.question || smp.topic || smp.prompt) + '</div>'
                        : '') +
                      (transcriptText
                        ? '<div class="font-serif" style="white-space:pre-line;font-size:15.2px;line-height:1.78;padding:13px 15px;background:var(--bg-surface-alt);border-radius:var(--radius-md);border:1px solid var(--border-color);">' +
                            esc(transcriptText) +
                          '</div>'
                        : '') +
                      (transcriptZh
                        ? '<div class="text-xs text-secondary mt-xs">🇨🇳 参考译文：' + esc(transcriptZh) + '</div>'
                        : '') +
                      (cnAnalysis
                        ? '<div class="callout callout-info mt-sm text-sm"><strong>👨‍⚖️ 考官评分依据拆解：</strong>' + esc(cnAnalysis) + '</div>'
                        : '') +
                      (vHighlights.length
                        ? '<div class="mt-sm text-xs"><strong>💎 样本亮点表达：</strong>' +
                            vHighlights.map(function (vh) {
                              const txt = typeof vh === 'string' ? vh : ((vh.en || vh.word || vh.phrase || '') + (vh.zh || vh.meaning ? ' (' + (vh.zh || vh.meaning) + ')' : ''));
                              return '<span class="badge badge-emerald" style="margin:2px;">' + esc(txt) + '</span>';
                            }).join('') +
                          '</div>'
                        : '') +
                      (upTip
                        ? '<div class="callout callout-gold mt-sm text-xs"><strong>🚀 冲 8.0 升格锦囊：</strong>' + esc(upTip) + '</div>'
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
            '🧬 8大成年人万能串题母题 (' + storyAnchors.length + ')' +
          '</button>' +
          '<button type="button" class="tab-btn' + (state.spSubTab === 'simulator' ? ' active' : '') + '" data-sp-subtab="simulator">' +
            '🎙️ Part 1 / 2 / 3 全真模考与录音室 (' + topicSets.length + '套)' +
          '</button>' +
          '<button type="button" class="tab-btn' + (state.spSubTab === 'samples' ? ' active' : '') + '" data-sp-subtab="samples">' +
            '🏆 GitHub 开源考官真实评分样本库 (' + examinerSamples.length + ')' +
          '</button>' +
        '</div>' +
        bodyHtml
      );
    }

    function renderStudioFull() {
      container.innerHTML =
        '<div class="page-header">' +
          '<div>' +
            '<h1 class="page-title">✍️ 雅思写作 8.0 智能工坊 &amp; 🗣️ 口语串题模考舱</h1>' +
            '<p class="page-subtitle">输出项稳 7.5 冲 8.0 双引擎：本地四维写作考官批改 + 纯 SVG 图表渲染 + 8大成年人串题母题 + Web 真实麦克风录音自评</p>' +
          '</div>' +
          '<div class="pill-group no-lookup" style="padding:5px;">' +
            '<button type="button" class="pill-btn' + (state.mainTab === 'writing' ? ' active' : '') + '" style="padding:8px 18px;font-size:14px;" data-ws-maintab="writing">' +
              '✍️ 写作 8.0 智能工坊' +
            '</button>' +
            '<button type="button" class="pill-btn' + (state.mainTab === 'speaking' ? ' active' : '') + '" style="padding:8px 18px;font-size:14px;" data-ws-maintab="speaking">' +
              '🗣️ 口语模考与串题舱' +
            '</button>' +
          '</div>' +
        '</div>' +

        (state.mainTab === 'writing' ? renderWritingTabHtml() : renderSpeakingTabHtml());

      /* Top Segmented Switch Bindings */
      container.querySelectorAll('[data-ws-maintab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const nextTab = btn.getAttribute('data-ws-maintab');
          if (nextTab === state.mainTab) return;
          App.stopSpeaking();
          clearWritingTimers();
          clearSpeakingTimers();
          state.wrTimerRunning = false;
          state.spTimerRunning = false;
          if (state.isRecording) {
            stopActiveMicrophone();
            state.isRecording = false;
          }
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
          copyTextToClipboard(activeModel.text, '已复制高分范文');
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
            writingTimerId = setInterval(function () {
              if (state.wrRemainingSec > 0) {
                state.wrRemainingSec -= 1;
                updateWritingTimerDom();
              } else {
                clearInterval(writingTimerId);
                writingTimerId = null;
                state.wrTimerRunning = false;
                updateWritingTimerDom();
                App.toast('⏰ 写作计时结束！请点击「启动四维考官智能诊断」获取评分报告。', 'info');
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

      /* Editor & Auto-Save Draft */
      const ta = document.getElementById('wr-essay-textarea');
      const statusEl = document.getElementById('wr-draft-status');

      function persistDraftNow(showToast) {
        if (!App.state.userState) App.state.userState = { essayDrafts: {} };
        if (!App.state.userState.essayDrafts) App.state.userState.essayDrafts = {};
        App.state.userState.essayDrafts[state.promptId] = {
          promptId: state.promptId,
          taskType: state.taskType,
          text: state.essayText
        };
        saveUserProgress('saveEssayDraft', {
          promptId: state.promptId,
          taskType: state.taskType,
          text: state.essayText
        }).then(function () {
          if (statusEl) statusEl.textContent = '✓ 草稿已自动保存';
          if (showToast) App.toast('💾 作文草稿已保存至本地', 'success');
        });
      }

      if (ta) {
        ta.addEventListener('input', function () {
          state.essayText = ta.value;
          updateWordCountDom(state.essayText);
          if (statusEl) statusEl.textContent = '正在编辑...';
          if (draftSaveDebounceId) clearTimeout(draftSaveDebounceId);
          draftSaveDebounceId = setTimeout(function () {
            persistDraftNow(false);
          }, 1200);
        });
      }

      const saveBtn = document.getElementById('wr-save-draft-btn');
      if (saveBtn) saveBtn.addEventListener('click', function () { persistDraftNow(true); });

      const clearBtn = document.getElementById('wr-clear-draft-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          state.essayText = '';
          state.diagnosticResult = null;
          persistDraftNow(false);
          renderStudioFull();
        });
      }

      const demo60Btn = document.getElementById('wr-demo-60-btn');
      if (demo60Btn) {
        demo60Btn.addEventListener('click', function () {
          const lowModel = models.find(function (m) { return m.band <= 6.5; });
          // Prefer a sample containing real Chinglish patterns so the user experiences live Chinglish upgrade scanning!
          state.essayText = (lowModel && lowModel.text)
            ? lowModel.text
            : (state.taskType === 'task1' ? DEMO_FALLBACK_ESSAYS.task1_60 : DEMO_FALLBACK_ESSAYS.task2_60);
          state.diagnosticResult = null;
          renderStudioFull();
          App.toast('已填入 6.0 分典型考生样本，点击下方「🚀 启动四维考官智能诊断」即可查看批改效果！', 'info');
        });
      }

      const demo85Btn = document.getElementById('wr-demo-85-btn');
      if (demo85Btn) {
        demo85Btn.addEventListener('click', function () {
          const highModel = models.slice().reverse().find(function (m) { return m.band >= 8.0; }) || models[models.length - 1];
          state.essayText = (highModel && highModel.text)
            ? highModel.text
            : (state.taskType === 'task1' ? DEMO_FALLBACK_ESSAYS.task1_85 : DEMO_FALLBACK_ESSAYS.task2_85);
          state.diagnosticResult = null;
          renderStudioFull();
          App.toast('已填入 8.5 分考官级范文，点击「🚀 启动四维考官智能诊断」查看高分指标拆解！', 'success');
        });
      }

      const analyzeBtn = document.getElementById('wr-analyze-btn');
      if (analyzeBtn) {
        analyzeBtn.addEventListener('click', async function () {
          if (!state.essayText.trim()) {
            App.toast('请先输入英文作文（或点击上方「一键填入样本体验批改」）', 'warning');
            return;
          }
          state.analyzing = true;
          renderStudioFull();
          try {
            const res = await App.apiPost('/api/writing/analyze', {
              taskType: state.taskType,
              promptId: state.promptId,
              text: state.essayText
            });
            state.diagnosticResult = res;
            if (res && res.scores) {
              saveUserProgress('savePracticeResult', {
                module: 'writing',
                itemId: state.promptId,
                title: (state.taskType === 'task1' ? 'Task 1' : 'Task 2') + ' 写作诊断',
                score: res.scores.overall,
                total: 9.0,
                band: res.scores.overall
              });
            }
            App.toast('🎉 四维考官智能诊断完成！预估总分 Band ' + (res && res.scores ? Number(res.scores.overall).toFixed(1) : ''), 'success');
          } catch (err) {
            App.toast('诊断请求失败：' + (err.message || err), 'error');
          } finally {
            state.analyzing = false;
            renderStudioFull();
          }
        });
      }

      /* Diagnostic Report Interactive Actions */
      container.querySelectorAll('[data-wr-lookup]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const w = btn.getAttribute('data-wr-lookup');
          if (w) App.lookupWord(w, btn);
        });
      });

      container.querySelectorAll('[data-wr-apply-up]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const uIdx = Number(btn.getAttribute('data-wr-apply-up'));
          const rep = btn.getAttribute('data-wr-rep') || '';
          const ups = state.diagnosticResult && state.diagnosticResult.upgradeSuggestions;
          const u = ups && ups[uIdx];
          if (!u || !rep) return;

          const start = Number(u.index);
          const len = Number(u.length) || (u.matchedText ? u.matchedText.length : 0);
          let replacementText = rep.replace(/\s*\([^)]*\)\s*/g, '').replace(/,\s*$/, '').trim();
          if (u.matchedText && /^[A-Z]/.test(u.matchedText) && /^[a-z]/.test(replacementText)) {
            replacementText = replacementText.charAt(0).toUpperCase() + replacementText.slice(1);
          }

          if (Number.isFinite(start) && len > 0 && state.essayText.slice(start, start + len).toLowerCase() === String(u.matchedText).toLowerCase()) {
            state.essayText = state.essayText.slice(0, start) + replacementText + state.essayText.slice(start + len);
          } else if (u.matchedText) {
            state.essayText = state.essayText.replace(u.matchedText, replacementText);
          }

          persistDraftNow(false);
          // Re-run instant diagnostic so positions & LR score refresh live!
          App.apiPost('/api/writing/analyze', {
            taskType: state.taskType,
            promptId: state.promptId,
            text: state.essayText
          }).then(function (newDiag) {
            state.diagnosticResult = newDiag;
            renderStudioFull();
            App.toast('⚡ 已替换为 "' + replacementText + '" 并实时刷新评分！', 'success');
          }).catch(function () {
            renderStudioFull();
          });
        });
      });
    }

    function bindSpeakingEvents() {
      container.querySelectorAll('[data-sp-subtab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const next = btn.getAttribute('data-sp-subtab');
          if (next === state.spSubTab) return;
          App.stopSpeaking();
          clearSpeakingTimers();
          state.spTimerRunning = false;
          if (state.isRecording) {
            stopActiveMicrophone();
            state.isRecording = false;
          }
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
      } else if (state.spSubTab === 'simulator') {
        const topicSel = document.getElementById('sp-topic-select');
        if (topicSel) {
          topicSel.addEventListener('change', function () {
            App.stopSpeaking();
            clearSpeakingTimers();
            state.selectedTopicIdx = Number(topicSel.value) || 0;
            state.showPart2Model = false;
            state.spTimerMode = 'idle';
            state.spRemainingSec = 60;
            renderStudioFull();
          });
        }

        const revAllBtn = document.getElementById('sp-reveal-all-qa-btn');
        if (revAllBtn) {
          revAllBtn.addEventListener('click', function () {
            const ts = topicSets[state.selectedTopicIdx] || {};
            const p1 = Array.isArray(ts.part1 || ts.part1Questions) ? (ts.part1 || ts.part1Questions) : [];
            const p3 = Array.isArray(ts.part3 || ts.part3Questions) ? (ts.part3 || ts.part3Questions) : [];
            p1.forEach(function (_, i) { state.revealedPart1[ts.id + '_p1_' + i] = true; });
            p3.forEach(function (_, i) { state.revealedPart3[ts.id + '_p3_' + i] = true; });
            state.showPart2Model = true;
            renderStudioFull();
          });
        }

        container.querySelectorAll('[data-sp-p1-rev]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const k = btn.getAttribute('data-sp-p1-rev');
            state.revealedPart1[k] = !state.revealedPart1[k];
            renderStudioFull();
          });
        });

        container.querySelectorAll('[data-sp-p3-rev]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const k = btn.getAttribute('data-sp-p3-rev');
            state.revealedPart3[k] = !state.revealedPart3[k];
            renderStudioFull();
          });
        });

        const scratch = document.getElementById('sp-p2-scratchpad');
        if (scratch) {
          scratch.addEventListener('input', function () {
            state.part2Scratchpad = scratch.value;
          });
        }

        const togP2Model = document.getElementById('sp-toggle-p2-model-btn');
        if (togP2Model) {
          togP2Model.addEventListener('click', function () {
            state.showPart2Model = !state.showPart2Model;
            renderStudioFull();
          });
        }

        /* Part 2 1m Prep & 2m Speak Countdown */
        function startPart2Countdown(mode, seconds) {
          if (speakingTimerId) { clearInterval(speakingTimerId); speakingTimerId = null; }
          state.spTimerMode = mode;
          state.spRemainingSec = seconds;
          state.spTimerRunning = true;
          const disp = document.getElementById('sp-timer-display');
          if (disp) disp.textContent = formatMMSS(state.spRemainingSec);

          speakingTimerId = setInterval(function () {
            if (state.spRemainingSec > 0) {
              state.spRemainingSec -= 1;
              const d = document.getElementById('sp-timer-display');
              if (d) {
                d.textContent = formatMMSS(state.spRemainingSec);
                d.style.color = state.spRemainingSec <= 15 ? 'var(--rose)' : 'var(--navy)';
              }
            } else {
              clearInterval(speakingTimerId);
              speakingTimerId = null;
              state.spTimerRunning = false;
              if (mode === 'prep') {
                App.toast('⏰ 1分钟准备结束！现在自动进入 2:00 正式开口陈述计时！', 'info');
                startPart2Countdown('speak', 120);
              } else {
                App.toast('⏰ 2分钟 Part 2 陈述时间到！考官将在真实考场礼貌打断并进入 Part 3。', 'success');
              }
            }
          }, 1000);
        }

        const prepBtn = document.getElementById('sp-start-prep-btn');
        if (prepBtn) prepBtn.addEventListener('click', function () { startPart2Countdown('prep', 60); });

        const speakBtn = document.getElementById('sp-start-speak-btn');
        if (speakBtn) speakBtn.addEventListener('click', function () { startPart2Countdown('speak', 120); });

        const stopTBtn = document.getElementById('sp-stop-timer-btn');
        if (stopTBtn) {
          stopTBtn.addEventListener('click', function () {
            if (speakingTimerId) { clearInterval(speakingTimerId); speakingTimerId = null; }
            state.spTimerMode = 'idle';
            state.spRemainingSec = 60;
            state.spTimerRunning = false;
            const d = document.getElementById('sp-timer-display');
            if (d) { d.textContent = '01:00'; d.style.color = 'var(--navy)'; }
          });
        }

        /* Web MediaRecorder Real Microphone Recording */
        const recStartBtn = document.getElementById('sp-rec-start-btn');
        const recStopBtn = document.getElementById('sp-rec-stop-btn');

        if (recStartBtn) {
          recStartBtn.addEventListener('click', async function () {
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof window.MediaRecorder === 'undefined') {
              App.toast('当前浏览器或设备不支持 Web MediaRecorder 麦克风录音，您仍可使用考场计时器开口模考', 'warning');
              return;
            }
            try {
              stopActiveMicrophone();
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              activeMediaStream = stream;
              const chunks = [];
              const recorder = new window.MediaRecorder(stream);
              activeMediaRecorder = recorder;

              recorder.ondataavailable = function (ev) {
                if (ev.data && ev.data.size > 0) chunks.push(ev.data);
              };

              recorder.onstop = function () {
                const mime = recorder.mimeType || 'audio/webm';
                const blob = new Blob(chunks, { type: mime });
                revokeAudioUrl();
                activeAudioBlobUrl = URL.createObjectURL(blob);
                state.isRecording = false;
                if (activeMediaStream) {
                  activeMediaStream.getTracks().forEach(function (t) { t.stop(); });
                  activeMediaStream = null;
                }
                const ts = topicSets[state.selectedTopicIdx] || {};
                saveUserProgress('savePracticeResult', {
                  module: 'speaking',
                  itemId: ts.id || 'part2_recording',
                  title: '口语模考录音 · ' + (ts.title || 'Part 2'),
                  score: 1,
                  total: 1
                });
                renderStudioFull();
                App.toast('🎧 录音已生成！点击播放器即可回听自检流利度与语法时态。', 'success');
              };

              recorder.start();
              state.isRecording = true;
              state.recSeconds = 0;

              const badgeEl = document.getElementById('sp-rec-badge');
              if (badgeEl) badgeEl.className = 'recording-indicator';
              recStartBtn.disabled = true;
              if (recStopBtn) recStopBtn.disabled = false;

              if (recElapsedTimerId) clearInterval(recElapsedTimerId);
              recElapsedTimerId = setInterval(function () {
                state.recSeconds += 1;
                const rt = document.getElementById('sp-rec-time');
                if (rt) rt.textContent = formatMMSS(state.recSeconds);
              }, 1000);
            } catch (err) {
              stopActiveMicrophone();
              state.isRecording = false;
              App.toast('未检测到可用麦克风或录音权限被拒绝（' + (err && err.name ? err.name : 'Permission Denied') + '），您仍可使用计时器开口练习', 'warning');
            }
          });
        }

        if (recStopBtn) {
          recStopBtn.addEventListener('click', function () {
            if (recElapsedTimerId) { clearInterval(recElapsedTimerId); recElapsedTimerId = null; }
            if (activeMediaRecorder && activeMediaRecorder.state !== 'inactive') {
              activeMediaRecorder.stop();
            } else {
              stopActiveMicrophone();
              state.isRecording = false;
              renderStudioFull();
            }
          });
        }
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

    renderStudioFull();
  };
})();
