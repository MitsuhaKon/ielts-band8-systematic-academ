/* ==========================================================================
   IELTS 8.0 学术重塑院 — Core Frontend Engine (app.js)
   100% Zero-Dependency, Offline-Ready SPA Router, TTS, Word Lookup & Markdown
   ========================================================================== */

(function () {
  'use strict';

  window.Views = window.Views || {};

  const STORAGE_KEYS = {
    ACCENT: 'ielts8_accent',
    THEME: 'ielts8_theme',
    AUTH_TOKEN: 'ielts8_auth_token',
    AUTH_USER: 'ielts8_auth_user',
    GUEST_ID: 'ielts8_guest_id'
  };

  let _cleanups = [];
  let _suppressHashChange = false;
  let _activeUtterance = null;
  let _activeSequence = null;
  let _cachedVoices = [];
  let _modalOnClose = null;
  let _lastAutoLookup = { word: '', ts: 0 };
  let _ttsWarnedOnce = false;

  const savedAccent = safeStorageGet(STORAGE_KEYS.ACCENT) || 'en-GB';
  const savedTheme = safeStorageGet(STORAGE_KEYS.THEME) || 'light';

  function safeStorageSet(key, val) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, val);
    } catch (_) {
      /* ignore private mode quota errors */
    }
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageRemove(key) {
    try {
      if (window.localStorage) window.localStorage.removeItem(key);
    } catch (_) {
      /* ignore */
    }
  }

  function getOrCreateGuestId() {
    let gid = safeStorageGet(STORAGE_KEYS.GUEST_ID);
    if (gid && /^guest_[a-f0-9]{12,48}$/.test(gid)) return gid;
    const hexChars = '0123456789abcdef';
    let rand = '';
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      const arr = new Uint8Array(12);
      window.crypto.getRandomValues(arr);
      for (let i = 0; i < arr.length; i++) {
        rand += arr[i].toString(16).padStart(2, '0');
      }
    } else {
      for (let j = 0; j < 24; j++) {
        rand += hexChars[Math.floor(Math.random() * 16)];
      }
    }
    gid = 'guest_' + rand;
    safeStorageSet(STORAGE_KEYS.GUEST_ID, gid);
    return gid;
  }

  const browserGuestId = getOrCreateGuestId();

  function buildAuthHeaders(baseHeaders) {
    const headers = Object.assign({}, baseHeaders || {});
    headers['X-IELTS-Guest-Id'] = browserGuestId;
    const user = window.App?.state?.currentUser;
    headers['X-IELTS-Profile'] = user ? 'u:' + encodeURIComponent(user.userKey) : 'guest';
    return headers;
  }

  /* ------------------------------------------------------------------------
     HTML Escaping & Zero-Dependency Markdown Renderer
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInlineMarkdown(text) {
    if (!text) return '';
    const codeTokens = [];
    // 1. Protect inline code spans first
    let escaped = escapeHtml(text).replace(/`([^`]+)`/g, function (_, code) {
      const token = '\x00CODE' + codeTokens.length + '\x00';
      codeTokens.push('<code>' + code + '</code>');
      return token;
    });

    // 2. Links [label](url) - block javascript: / data: schemes
    escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, label, rawUrl) {
      const trimmed = rawUrl.trim();
      if (/^(javascript|data|vbscript):/i.test(trimmed)) {
        return label;
      }
      return '<a href="' + trimmed + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    });

    // 3. Bold + Italic, Bold, Italic, Strikethrough
    escaped = escaped
      .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>');

    // 4. Restore inline code tokens
    escaped = escaped.replace(/\x00CODE(\d+)\x00/g, function (_, idx) {
      return codeTokens[Number(idx)] || '';
    });

    return escaped;
  }

  function parseTableRow(line) {
    let trimmed = line.trim();
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
    if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
    return trimmed.split('|').map(function (cell) {
      return cell.trim();
    });
  }

  function isTableSeparator(line) {
    if (!line || line.indexOf('|') === -1) return false;
    const cells = parseTableRow(line);
    if (!cells.length) return false;
    return cells.every(function (c) {
      return /^:?-{2,}:?$/.test(c);
    });
  }

  function renderMarkdown(md) {
    if (!md) return '';
    const lines = String(md).replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      // Blank line
      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced code block ```
      if (trimmed.startsWith('```')) {
        const lang = trimmed.slice(3).trim();
        const codeLines = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++; // skip closing ```
        const langAttr = lang ? ' data-lang="' + escapeHtml(lang) + '"' : '';
        out.push('<pre' + langAttr + '><code>' + escapeHtml(codeLines.join('\n')) + '</code></pre>');
        continue;
      }

      // Horizontal Rule
      if (/^(---|\*\*\*|___)\s*$/.test(trimmed)) {
        out.push('<hr />');
        i++;
        continue;
      }

      // Headings # .. ####
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        out.push('<h' + level + '>' + formatInlineMarkdown(headingMatch[2].trim()) + '</h' + level + '>');
        i++;
        continue;
      }

      // GFM Pipe Table
      if (
        trimmed.indexOf('|') !== -1 &&
        i + 1 < lines.length &&
        isTableSeparator(lines[i + 1])
      ) {
        const headers = parseTableRow(trimmed);
        const aligns = parseTableRow(lines[i + 1]).map(function (sep) {
          if (sep.startsWith(':') && sep.endsWith(':')) return 'center';
          if (sep.endsWith(':')) return 'right';
          return 'left';
        });
        i += 2;
        const rowsHtml = [];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') !== -1) {
          const rowCells = parseTableRow(lines[i]);
          const tds = headers.map(function (_, colIdx) {
            const alignStyle = aligns[colIdx] && aligns[colIdx] !== 'left'
              ? ' style="text-align:' + aligns[colIdx] + '"'
              : '';
            return '<td' + alignStyle + '>' + formatInlineMarkdown(rowCells[colIdx] || '') + '</td>';
          }).join('');
          rowsHtml.push('<tr>' + tds + '</tr>');
          i++;
        }
        const ths = headers.map(function (h, colIdx) {
          const alignStyle = aligns[colIdx] && aligns[colIdx] !== 'left'
            ? ' style="text-align:' + aligns[colIdx] + '"'
            : '';
          return '<th' + alignStyle + '>' + formatInlineMarkdown(h) + '</th>';
        }).join('');
        out.push(
          '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          ths +
          '</tr></thead><tbody>' +
          rowsHtml.join('') +
          '</tbody></table></div>'
        );
        continue;
      }

      // Blockquote >
      if (trimmed.startsWith('>')) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        const firstLine = quoteLines[0] || '';
        const alertMatch = firstLine.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
        if (alertMatch) {
          const kind = alertMatch[1].toUpperCase();
          const restFirst = alertMatch[2];
          const bodyLines = (restFirst ? [restFirst] : []).concat(quoteLines.slice(1));
          const calloutClass =
            kind === 'TIP' ? 'callout-emerald'
              : (kind === 'WARNING' || kind === 'CAUTION') ? 'callout-rose'
              : kind === 'IMPORTANT' ? 'callout-gold'
              : 'callout-info';
          out.push(
            '<div class="callout ' + calloutClass + ' mb-sm">' +
            bodyLines.map(formatInlineMarkdown).join('<br />') +
            '</div>'
          );
        } else {
          out.push('<blockquote>' + quoteLines.map(formatInlineMarkdown).join('<br />') + '</blockquote>');
        }
        continue;
      }

      // Unordered List (- / * / +)
      if (/^[-*+]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push('<li>' + formatInlineMarkdown(lines[i].replace(/^\s*[-*+]\s+/, '')) + '</li>');
          i++;
        }
        out.push('<ul>' + items.join('') + '</ul>');
        continue;
      }

      // Ordered List (1. 2.)
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push('<li>' + formatInlineMarkdown(lines[i].replace(/^\s*\d+\.\s+/, '')) + '</li>');
          i++;
        }
        out.push('<ol>' + items.join('') + '</ol>');
        continue;
      }

      // Paragraph (accumulate consecutive plain lines)
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !lines[i].trim().startsWith('```') &&
        !lines[i].trim().startsWith('>') &&
        !/^(#{1,4})\s+/.test(lines[i].trim()) &&
        !/^(---|\*\*\*|___)\s*$/.test(lines[i].trim()) &&
        !/^\s*[-*+]\s+/.test(lines[i]) &&
        !/^\s*\d+\.\s+/.test(lines[i]) &&
        !(lines[i].indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        paraLines.push(formatInlineMarkdown(lines[i].trim()));
        i++;
      }
      if (paraLines.length) {
        out.push('<p>' + paraLines.join('<br />') + '</p>');
      } else {
        i++;
      }
    }

    return out.join('\n');
  }

  /* ------------------------------------------------------------------------
     API Fetch Helpers (Automatically carries Multi-User Auth & Guest Isolation)
     ------------------------------------------------------------------------ */
  async function apiGet(url) {
    const res = await fetch(url, {
      method: 'GET',
      headers: buildAuthHeaders({ Accept: 'application/json' })
    });
    let data = null;
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = null;
      }
    }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || ('请求失败 (HTTP ' + res.status + ')');
      throw new Error(msg);
    }
    return data;
  }

  async function apiPost(url, bodyObj) {
    const res = await fetch(url, {
      method: 'POST',
      headers: buildAuthHeaders({
        Accept: 'application/json',
        'Content-Type': 'application/json'
      }),
      body: JSON.stringify(bodyObj || {})
    });
    let data = null;
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = null;
      }
    }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || ('提交失败 (HTTP ' + res.status + ')');
      throw new Error(msg);
    }
    return data;
  }

  /* ------------------------------------------------------------------------
     Web Speech API Engine (Single Utterance + Multi-Speaker Sequence)
     ------------------------------------------------------------------------ */
  function loadVoices() {
    if (!('speechSynthesis' in window)) return [];
    const list = window.speechSynthesis.getVoices() || [];
    if (list.length) _cachedVoices = list;
    return _cachedVoices;
  }

  if ('speechSynthesis' in window) {
    loadVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  function pickVoice(accent, speakerIndex) {
    const voices = loadVoices();
    if (!voices.length) return null;
    const targetLang = (accent || 'en-GB').toLowerCase();
    const isUK = targetLang.includes('gb') || targetLang.includes('uk');

    // Filter matching English voices
    let exact = voices.filter(function (v) {
      const lang = (v.lang || '').toLowerCase().replace('_', '-');
      return isUK ? (lang.startsWith('en-gb') || lang.includes('uk')) : lang.startsWith('en-us');
    });

    if (!exact.length) {
      exact = voices.filter(function (v) {
        return (v.lang || '').toLowerCase().startsWith('en');
      });
    }
    if (!exact.length) return null;

    // Sort natural / enhanced voices first
    const scored = exact.slice().sort(function (a, b) {
      const scoreVoice = function (v) {
        const name = (v.name || '').toLowerCase();
        let s = 0;
        if (name.includes('natural') || name.includes('neural') || name.includes('online')) s += 4;
        if (name.includes('google') || name.includes('microsoft')) s += 2;
        if (isUK && (name.includes('sonia') || name.includes('ryan') || name.includes('libby') || name.includes('daniel'))) s += 3;
        if (!isUK && (name.includes('jenny') || name.includes('aria') || name.includes('guy') || name.includes('samantha'))) s += 3;
        return s;
      };
      return scoreVoice(b) - scoreVoice(a);
    });

    const idx = typeof speakerIndex === 'number' && speakerIndex >= 0
      ? (speakerIndex % scored.length)
      : 0;
    return scored[idx] || scored[0];
  }

  function stopSpeaking() {
    if (_activeSequence) {
      const seq = _activeSequence;
      _activeSequence = null;
      seq._internalStop();
    }
    _activeUtterance = null;
    if ('speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.cancel();
      } catch (_) {
        /* ignore */
      }
    }
  }

  function speak(text, options) {
    const opts = options || {};
    const cleanText = String(text || '').trim();
    if (!cleanText) {
      if (typeof opts.onEnd === 'function') opts.onEnd();
      return;
    }

    stopSpeaking();

    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance === 'undefined') {
      if (!_ttsWarnedOnce) {
        _ttsWarnedOnce = true;
        toast('当前浏览器环境不支持本地语音朗读 (Web Speech API)', 'warning');
      }
      if (typeof opts.onEnd === 'function') opts.onEnd();
      return;
    }

    const accent = opts.accent || App.state.accent || 'en-GB';
    const rate = Math.max(0.5, Math.min(2.0, Number(opts.rate) || 1.0));
    const pitch = Math.max(0.5, Math.min(1.6, Number(opts.pitch) || 1.0));

    const utter = new window.SpeechSynthesisUtterance(cleanText);
    utter.lang = accent;
    utter.rate = rate;
    utter.pitch = pitch;

    const voice = pickVoice(accent, opts.speakerIndex || 0);
    if (voice) utter.voice = voice;

    _activeUtterance = utter;

    utter.onstart = function () {
      if (typeof opts.onStart === 'function') opts.onStart();
    };
    utter.onend = function () {
      if (_activeUtterance === utter) _activeUtterance = null;
      if (typeof opts.onEnd === 'function') opts.onEnd();
    };
    utter.onerror = function (ev) {
      if (_activeUtterance === utter) _activeUtterance = null;
      if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) {
        return;
      }
      if (typeof opts.onEnd === 'function') opts.onEnd();
    };

    try {
      window.speechSynthesis.speak(utter);
    } catch (_) {
      _activeUtterance = null;
      if (typeof opts.onEnd === 'function') opts.onEnd();
    }
  }

  function speakSequence(segments, options) {
    const opts = options || {};
    const list = Array.isArray(segments) ? segments : [];

    // Stop any existing speech before initializing sequence
    stopSpeaking();

    const speakerMap = Object.create(null);
    let speakerCounter = 0;
    const pitchVariations = [1.0, 0.92, 1.08, 0.96, 1.04];

    function getSpeakerProfile(speakerName) {
      const key = String(speakerName || 'Narrator').trim().toLowerCase();
      if (!(key in speakerMap)) {
        speakerMap[key] = speakerCounter++;
      }
      const idx = speakerMap[key];
      return {
        voiceIndex: idx,
        pitchOffset: pitchVariations[idx % pitchVariations.length]
      };
    }

    if (Array.isArray(opts.speakerOrder)) opts.speakerOrder.forEach(getSpeakerProfile);
    const state = {
      playing: false,
      paused: false,
      stopped: true,
      currentIndex: 0,
      total: list.length,
      rate: Math.max(0.5, Math.min(2.0, Number(opts.rate) || 1.0))
    };

    let currentUtter = null;
    let sessionToken = 0;
    let autoPlayTimer = null;

    function snapshotState() {
      return {
        playing: state.playing,
        paused: state.paused,
        stopped: state.stopped,
        isPlaying: state.playing && !state.paused,
        isPaused: state.paused,
        status: state.paused ? 'paused' : (state.playing ? 'playing' : 'stopped'),
        currentIndex: state.currentIndex,
        total: state.total,
        rate: state.rate
      };
    }

    function emitState() {
      if (typeof opts.onStateChange === 'function') {
        opts.onStateChange(snapshotState());
      }
    }

    function cancelSynthOnly() {
      currentUtter = null;
      if ('speechSynthesis' in window) {
        try {
          if (window.speechSynthesis.paused) window.speechSynthesis.resume();
          window.speechSynthesis.cancel();
        } catch (_) {
          /* ignore */
        }
      }
    }

    function speakAtIndex(index, token) {
      if (token !== sessionToken) return;
      if (!list.length || index >= list.length) {
        state.playing = false;
        state.paused = false;
        state.stopped = true;
        if (_activeSequence === controller) _activeSequence = null;
        emitState();
        if (typeof opts.onComplete === 'function') opts.onComplete();
        return;
      }

      state.currentIndex = index;
      state.playing = true;
      state.paused = false;
      state.stopped = false;
      emitState();

      const seg = list[index] || {};
      const segText = String(seg.text || seg.en || '').trim();

      if (typeof opts.onSegmentStart === 'function') {
        opts.onSegmentStart(index, seg);
      }

      if (!segText) {
        setTimeout(function () {
          speakAtIndex(index + 1, token);
        }, 120);
        return;
      }

      if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance === 'undefined') {
        if (!_ttsWarnedOnce) {
          _ttsWarnedOnce = true;
          toast('当前浏览器不支持本地语音合成，已切换为静音字幕推进模式', 'warning');
        }
        // Fallback timed caption progression so UI still works offline without TTS
        const approxMs = Math.max(1200, Math.min(7000, (segText.length * 62) / state.rate));
        setTimeout(function () {
          if (token === sessionToken && state.playing && !state.paused) {
            speakAtIndex(index + 1, token);
          }
        }, approxMs);
        return;
      }

      const profile = getSpeakerProfile(seg.speaker);
      const accent = seg.accent || opts.accent || App.state.accent || 'en-GB';
      const segRate = Math.max(0.5, Math.min(2.0, Number(seg.rate) || state.rate));
      const segPitch = Math.max(0.6, Math.min(1.5, Number(seg.pitch) || profile.pitchOffset));

      const utter = new window.SpeechSynthesisUtterance(segText);
      utter.lang = accent;
      utter.rate = segRate;
      utter.pitch = segPitch;

      const voice = pickVoice(accent, profile.voiceIndex);
      if (voice) utter.voice = voice;

      currentUtter = utter;
      _activeUtterance = utter;

      utter.onend = function () {
        if (token !== sessionToken) return;
        if (typeof opts.onSegmentEnd === 'function') {
          opts.onSegmentEnd(index, seg);
        }
        speakAtIndex(index + 1, token);
      };

      utter.onerror = function (ev) {
        if (token !== sessionToken) return;
        if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) {
          return;
        }
        speakAtIndex(index + 1, token);
      };

      try {
        window.speechSynthesis.speak(utter);
      } catch (_) {
        speakAtIndex(index + 1, token);
      }
    }

    const controller = {
      play: function (startIndex) {
        if (autoPlayTimer) {
          clearTimeout(autoPlayTimer);
          autoPlayTimer = null;
        }
        const targetIdx = typeof startIndex === 'number'
          ? Math.max(0, Math.min(list.length - 1, startIndex))
          : (state.stopped ? 0 : state.currentIndex);

        // If already playing at this exact index and not paused, avoid double restart
        if (state.playing && !state.paused && state.currentIndex === targetIdx && currentUtter) {
          return;
        }

        if (_activeSequence && _activeSequence !== controller) {
          _activeSequence._internalStop();
        }
        _activeSequence = controller;
        sessionToken++;
        cancelSynthOnly();
        speakAtIndex(targetIdx, sessionToken);
      },

      pause: function () {
        if (!state.playing || state.paused) return;
        state.paused = true;
        if ('speechSynthesis' in window) {
          try {
            window.speechSynthesis.pause();
          } catch (_) {
            /* ignore */
          }
        }
        emitState();
      },

      resume: function () {
        if (!state.playing || !state.paused) return;
        state.paused = false;
        if ('speechSynthesis' in window && window.speechSynthesis.paused) {
          try {
            window.speechSynthesis.resume();
            emitState();
            return;
          } catch (_) {
            /* fallback to re-speak current segment */
          }
        }
        sessionToken++;
        cancelSynthOnly();
        speakAtIndex(state.currentIndex, sessionToken);
      },

      stop: function () {
        controller._internalStop();
      },

      _internalStop: function () {
        if (autoPlayTimer) {
          clearTimeout(autoPlayTimer);
          autoPlayTimer = null;
        }
        sessionToken++;
        cancelSynthOnly();
        state.playing = false;
        state.paused = false;
        state.stopped = true;
        if (_activeSequence === controller) _activeSequence = null;
        emitState();
      },

      seek: function (index) {
        if (!list.length) return;
        const clamped = Math.max(0, Math.min(list.length - 1, Number(index) || 0));
        if (autoPlayTimer) {
          clearTimeout(autoPlayTimer);
          autoPlayTimer = null;
        }
        _activeSequence = controller;
        sessionToken++;
        cancelSynthOnly();
        speakAtIndex(clamped, sessionToken);
      },

      setRate: function (newRate) {
        const parsed = Math.max(0.5, Math.min(2.0, Number(newRate) || 1.0));
        state.rate = parsed;
        if (state.playing && !state.paused) {
          sessionToken++;
          cancelSynthOnly();
          speakAtIndex(state.currentIndex, sessionToken);
        } else {
          emitState();
        }
      },

      getState: snapshotState
    };

    _activeSequence = controller;

    // Auto-play on next macrotask unless autoPlay: false, while remaining idempotent with immediate .play()
    if (opts.autoPlay !== false && list.length > 0) {
      autoPlayTimer = setTimeout(function () {
        autoPlayTimer = null;
        if (_activeSequence === controller && state.stopped) {
          controller.play(typeof opts.startIndex === 'number' ? opts.startIndex : 0);
        }
      }, 0);
    }

    return controller;
  }

  /* ------------------------------------------------------------------------
     User State & Overview Synchronization
     ------------------------------------------------------------------------ */
  function extractUserState(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.userState && typeof raw.userState === 'object') return raw.userState;
    if (raw.state && typeof raw.state === 'object') return raw.state;
    return raw;
  }

  function isLessonCompleted(lessonId) {
    if (!lessonId) return false;
    const us = App.state.userState;
    const ov = App.state.overview;
    const sources = [
      us && us.completedLessons,
      ov && ov.completedLessons,
      ov && ov.userState && ov.userState.completedLessons
    ];
    for (let i = 0; i < sources.length; i++) {
      const cl = sources[i];
      if (Array.isArray(cl) && cl.includes(lessonId)) return true;
      if (cl && typeof cl === 'object' && !Array.isArray(cl) && cl[lessonId]) return true;
    }
    return false;
  }

  function isWordInNotebook(word, listType) {
    if (!word) return false;
    const target = String(word).trim().toLowerCase();
    const us = App.state.userState || (App.state.overview && App.state.overview.userState) || {};
    const isMistake = listType === 'mistake' || listType === 'mistakes';
    const candidates = isMistake
      ? [us.mistakeWords, us.mistakes, us.notebook && us.notebook.mistakes, us.notebook && us.notebook.mistake]
      : [us.starredWords, us.starred, us.notebook && us.notebook.starred];

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (Array.isArray(c)) {
        const hit = c.some(function (item) {
          if (typeof item === 'string') return item.toLowerCase() === target;
          return item && typeof item.word === 'string' && item.word.toLowerCase() === target;
        });
        if (hit) return true;
      } else if (c && typeof c === 'object') {
        if (c[target] || c[word]) return true;
      }
    }
    return false;
  }

  function countListItems(val) {
    if (typeof val === 'number') return val;
    if (Array.isArray(val)) return val.length;
    if (val && typeof val === 'object') return Object.keys(val).length;
    return null;
  }

  function updateHeaderAndSidebarBadges() {
    const ov = App.state.overview || {};
    const us = App.state.userState || ov.userState || {};
    const summary = ov.userSummary || ov.userStats || ov.stats || {};

    // Streak count
    const statsObj = ov.stats || {};
    const streakVal =
      statsObj.streakDays ??
      summary.streakDays ??
      us.streakDays ??
      us.streak ??
      ov.streakDays ??
      ov.streak ??
      (Array.isArray(us.studyDays) ? us.studyDays.length : 0);

    const streakCountEl = document.getElementById('streak-count');
    if (streakCountEl) streakCountEl.textContent = String(Math.max(0, Number(streakVal) || 0));

    // Due review count
    const dueVal =
      statsObj.dueReviewsCount ??
      ov.dueReviewsCount ??
      ov.dueCount ??
      ov.dueToday ??
      ov.dueReviews ??
      summary.dueReviewsCount ??
      summary.dueCount ??
      summary.dueToday ??
      (ov.vocabStats && (ov.vocabStats.dueCount ?? ov.vocabStats.due)) ??
      0;

    const dueCountEl = document.getElementById('due-count');
    if (dueCountEl) dueCountEl.textContent = String(Math.max(0, Number(dueVal) || 0));

    // Notebook Starred & Mistakes count
    const starredCount =
      countListItems(us.starredWords) ??
      statsObj.notebookCount ??
      countListItems(us.notebook && us.notebook.starred) ??
      ov.starredCount ??
      summary.starredCount ??
      0;

    const mistakeCount =
      countListItems(us.mistakeWords) ??
      statsObj.mistakeCount ??
      countListItems(us.mistakes) ??
      countListItems(us.notebook && us.notebook.mistakes) ??
      ov.mistakesCount ??
      ov.mistakeCount ??
      summary.mistakesCount ??
      0;

    const starEl = document.getElementById('sidebar-starred-count');
    const errEl = document.getElementById('sidebar-mistake-count');
    if (starEl) starEl.textContent = String(starredCount);
    if (errEl) errEl.textContent = String(mistakeCount);
  }

  let syncSequence = 0;
  let practiceQueue = Promise.resolve();
  const sameQuestion = (row, skill, unit, id) => row.skill === skill &&
    row.unitId === String(unit) && row.id === String(id);

  function hasAttempt(skill, unitId, questionId) {
    return (App.state.userState?.learning?.attempts || []).some(row => sameQuestion(row, skill, unitId, questionId));
  }

  function recordPractice(entry) {
    const id = window.crypto?.randomUUID?.() || (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
    const owner = App.state.profileVersion;
    const payload = { ...entry, id };
    practiceQueue = practiceQueue.then(async () => {
      if (App.state.profileVersion !== owner) return null;
      const res = await apiPost('/api/user/practice', payload);
      if (App.state.profileVersion !== owner) return null;
      if (App.state.userState) App.state.userState.learning = res.learning;
      return res.learning;
    }).catch(err => {
      toast('本次记录未同步：' + err.message, 'warning');
      return null;
    });
    return practiceQueue;
  }

  async function refreshOverview() {
    const seq = ++syncSequence;
    const owner = App.state.profileVersion;
    await practiceQueue;
    try {
      const [ovRes, stateRes] = await Promise.all([
        apiGet('/api/overview'),
        apiGet('/api/user/state?view=app')
      ]);
      if (seq !== syncSequence || owner !== App.state.profileVersion) return App.state.overview;
      if (ovRes) App.state.overview = ovRes;
      if (stateRes) {
        App.state.userState = extractUserState(stateRes);
      } else if (ovRes && ovRes.userState) {
        App.state.userState = ovRes.userState;
      }
      updateHeaderAndSidebarBadges();
      return App.state.overview;
    } catch (err) {
      console.warn('[App.refreshOverview]', err);
      return App.state.overview;
    }
  }

  async function saveProgress(action, payload) {
    const body = Object.assign({ action: action }, payload || {});
    const owner = App.state.profileVersion;
    const res = await apiPost('/api/user/progress?view=app', body);
    if (owner !== App.state.profileVersion) return res;
    const extracted = extractUserState(res);
    if (extracted && (res.userState || res.state || extracted.completedLessons || extracted.dailyTasks)) {
      App.state.userState = extracted;
    }
    refreshOverview();
    return res;
  }

  async function toggleNotebookWord(word, listType, action, bookId) {
    const cleanWord = String(word || '').trim();
    if (!cleanWord) return null;
    const normalizedList = (listType === 'mistake' || listType === 'mistakes') ? 'mistakes' : 'starred';
    const act = action || 'toggle';

    const res = await apiPost('/api/vocab/notebook', {
      word: cleanWord,
      listType: normalizedList,
      type: normalizedList,
      list: normalizedList,
      action: act,
      bookId: bookId || ''
    });

    if (res && (res.userState || res.state)) {
      App.state.userState = extractUserState(res);
    }
    await refreshOverview();

    const label = normalizedList === 'mistakes' ? '错词本' : '生词本';
    const added =
      normalizedList === 'mistakes'
        ? (res && typeof res.isMistake === 'boolean' ? res.isMistake : isWordInNotebook(cleanWord, 'mistakes'))
        : (res && typeof res.isStarred === 'boolean' ? res.isStarred : isWordInNotebook(cleanWord, 'starred'));

    toast(
      added ? ('已将 "' + cleanWord + '" 加入' + label) : ('已将 "' + cleanWord + '" 从' + label + '移除'),
      added ? 'success' : 'info'
    );
    return res;
  }

  /* ------------------------------------------------------------------------
     Global Word-Lookup Floating Popover
     ------------------------------------------------------------------------ */
  function closeWordPopover() {
    const pop = document.getElementById('word-popover');
    if (pop) pop.classList.add('hidden');
  }

  function positionPopover(pop, anchorElOrRect) {
    let rect = null;
    if (anchorElOrRect && typeof anchorElOrRect.getBoundingClientRect === 'function') {
      rect = anchorElOrRect.getBoundingClientRect();
    } else if (anchorElOrRect && typeof anchorElOrRect.top === 'number') {
      rect = anchorElOrRect;
    } else {
      rect = { top: 76, bottom: 84, left: Math.max(20, window.innerWidth / 2 - 190), width: 100 };
    }

    const popWidth = Math.min(380, window.innerWidth - 24);
    pop.style.width = popWidth + 'px';

    let left = (rect.left || 24) + ((rect.width || 0) / 2) - (popWidth / 2);
    left = Math.max(12, Math.min(window.innerWidth - popWidth - 12, left));

    const popHeight = pop.offsetHeight || 290;
    let top = (rect.bottom || rect.top || 80) + 10;
    if (top + popHeight > window.innerHeight - 16 && (rect.top || 0) > popHeight + 20) {
      top = rect.top - popHeight - 10;
    }
    top = Math.max(12, Math.min(window.innerHeight - Math.min(popHeight, 480) - 12, top));

    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function normalizeLookupData(raw, fallbackWord) {
    const d = raw || {};
    const primary = d.entry || d.match || (Array.isArray(d.entries) && d.entries[0]) || (Array.isArray(d.matches) && d.matches[0]) || d;
    const found =
      typeof d.found === 'boolean'
        ? d.found
        : Boolean(primary && (primary.trans || primary.meaning || primary.ukphone || primary.usphone));

    const matchedWord = primary.matchedWord || d.matchedWord || primary.word || d.word || fallbackWord;
    const ukphone = primary.ukphone || d.ukphone || '';
    const usphone = primary.usphone || d.usphone || '';
    const pos = primary.pos || d.pos || '';

    let transList = [];
    const rawTrans = primary.trans || d.trans || primary.translations || primary.meaning || [];
    if (Array.isArray(rawTrans)) {
      transList = rawTrans.filter(Boolean).map(String);
    } else if (typeof rawTrans === 'string' && rawTrans.trim()) {
      transList = [rawTrans.trim()];
    }

    const rawPhrases = primary.phrases || d.phrases || [];
    const phrases = Array.isArray(rawPhrases)
      ? rawPhrases.slice(0, 4).map(function (p) {
          if (typeof p === 'string') return { en: p, zh: '' };
          return { en: p.en || p.phrase || '', zh: p.zh || p.cn || p.meaning || '' };
        }).filter(function (p) { return p.en; })
      : [];

    const rawSentences = primary.sentences || d.sentences || primary.examples || [];
    const sentences = Array.isArray(rawSentences)
      ? rawSentences.slice(0, 2).map(function (s) {
          if (typeof s === 'string') return { en: s, zh: '' };
          return { en: s.en || s.sentence || '', zh: s.zh || s.cn || '' };
        }).filter(function (s) { return s.en; })
      : [];

    const syn =
      d.synonymGroup ||
      d.synonym ||
      (Array.isArray(d.synonyms) ? d.synonyms[0] : d.synonyms) ||
      primary.synonymGroup ||
      null;

    const books = d.books || primary.books || (primary.bookTitle ? [primary.bookTitle] : []);
    const primaryBookId =
      primary.primaryBookId ||
      primary.bookId ||
      d.primaryBookId ||
      d.bookId ||
      (Array.isArray(books) && books[0] && (books[0].bookId || books[0].id)) ||
      '';

    const isStarred = typeof d.isStarred === 'boolean' ? d.isStarred : isWordInNotebook(matchedWord, 'starred');
    const isMistake = typeof d.isMistake === 'boolean' ? d.isMistake : isWordInNotebook(matchedWord, 'mistakes');

    return {
      found: found,
      queriedWord: fallbackWord,
      word: matchedWord,
      ukphone: ukphone,
      usphone: usphone,
      pos: pos,
      transList: transList,
      phrases: phrases,
      sentences: sentences,
      synonym: syn && typeof syn === 'object' ? syn : null,
      books: Array.isArray(books) ? books : [],
      bookId: primaryBookId,
      isStarred: isStarred,
      isMistake: isMistake,
      suggestions: Array.isArray(d.suggestions) ? d.suggestions : []
    };
  }

  async function lookupWord(word, anchorElOrRect) {
    const cleaned = String(word || '')
      .trim()
      .replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
    if (!cleaned || cleaned.length < 2) return;

    const pop = document.getElementById('word-popover');
    const inner = document.getElementById('word-popover-content');
    if (!pop || !inner) return;

    inner.innerHTML =
      '<div class="flex-between">' +
        '<span class="popover-word">' + escapeHtml(cleaned) + '</span>' +
        '<button type="button" class="icon-btn btn-sm" data-pop-close="1" aria-label="关闭">✕</button>' +
      '</div>' +
      '<div class="flex items-center gap-sm mt-sm text-muted text-sm">' +
        '<span class="loading-spinner" style="width:18px;height:18px;border-width:2px;"></span>' +
        '<span>正在跨 13 本开源词库检索...</span>' +
      '</div>';

    pop.classList.remove('hidden');
    positionPopover(pop, anchorElOrRect);

    const closeBtnInit = inner.querySelector('[data-pop-close]');
    if (closeBtnInit) closeBtnInit.onclick = closeWordPopover;

    try {
      const raw = await apiGet('/api/vocab/lookup?word=' + encodeURIComponent(cleaned));
      const info = normalizeLookupData(raw, cleaned);
      renderPopoverContent(pop, inner, info, anchorElOrRect);
    } catch (err) {
      inner.innerHTML =
        '<div class="popover-head">' +
          '<span class="popover-word">' + escapeHtml(cleaned) + '</span>' +
          '<button type="button" class="icon-btn" data-pop-close="1">✕</button>' +
        '</div>' +
        '<div class="popover-phonetics">' +
          '<button type="button" class="tts-btn" data-pop-tts="en-GB">UK 英音</button>' +
          '<button type="button" class="tts-btn" data-pop-tts="en-US">US 美音</button>' +
        '</div>' +
        '<p class="text-sm text-muted">词库查询暂不可用：' + escapeHtml(err.message) + '</p>';
      bindPopoverInteractive(inner, { word: cleaned, bookId: '', isStarred: false, isMistake: false });
      positionPopover(pop, anchorElOrRect);
    }
  }

  function renderPopoverContent(pop, inner, info, anchorElOrRect) {
    const bookBadges = info.books.slice(0, 3).map(function (b) {
      const label = typeof b === 'string' ? b : (b.title || b.id || '');
      return label ? '<span class="badge badge-navy">' + escapeHtml(label) + '</span>' : '';
    }).join(' ');

    const lemmaNote =
      info.queriedWord.toLowerCase() !== info.word.toLowerCase()
        ? '<span class="text-xs text-muted">（原词查询：' + escapeHtml(info.queriedWord) + '）</span>'
        : '';

    let transHtml = '';
    if (info.transList.length) {
      transHtml =
        '<div class="popover-trans-list">' +
          (info.pos ? '<span class="badge badge-outline mr-xs">' + escapeHtml(info.pos) + '</span> ' : '') +
          info.transList.map(function (t) { return '<div>' + escapeHtml(t) + '</div>'; }).join('') +
        '</div>';
    } else {
      transHtml =
        '<div class="popover-trans-list text-muted">' +
          '13本核心词库暂未收录该变形词条，您仍可一键听取地道英/美发音或加入生词本。' +
          (info.suggestions.length
            ? '<div class="mt-xs">相近词建议：' +
              info.suggestions.slice(0, 4).map(function (s) {
                const w = typeof s === 'string' ? s : s.word;
                return '<button type="button" class="btn btn-ghost btn-sm" data-pop-suggest="' + escapeHtml(w) + '">' + escapeHtml(w) + '</button>';
              }).join('') +
              '</div>'
            : '') +
        '</div>';
    }

    let phrasesHtml = '';
    if (info.phrases.length) {
      phrasesHtml =
        '<div class="popover-section-label">高频搭配词伙</div>' +
        '<div class="text-sm">' +
        info.phrases.map(function (p) {
          return '<div class="mb-xs"><strong>' + escapeHtml(p.en) + '</strong> <span class="text-muted">' + escapeHtml(p.zh) + '</span></div>';
        }).join('') +
        '</div>';
    }

    let sentencesHtml = '';
    if (info.sentences.length) {
      sentencesHtml =
        '<div class="popover-section-label">真题级双语例句</div>' +
        info.sentences.map(function (s, idx) {
          return (
            '<div class="text-sm mb-xs" style="padding:6px 8px;background:var(--bg-surface-alt);border-radius:6px;">' +
              '<div class="font-serif">' + escapeHtml(s.en) +
              ' <button type="button" class="tts-btn" style="padding:1px 7px;font-size:11px;" data-pop-sent="' + idx + '">朗读</button></div>' +
              (s.zh ? '<div class="text-xs text-muted mt-xs">' + escapeHtml(s.zh) + '</div>' : '') +
            '</div>'
          );
        }).join('');
    }

    let synHtml = '';
    if (info.synonym && (info.synonym.band6 || info.synonym.band75 || info.synonym.band85)) {
      const s = info.synonym;
      const b6 = Array.isArray(s.band6) ? s.band6.join(', ') : (s.band6 || '');
      const b75 = Array.isArray(s.band75) ? s.band75.join(', ') : (s.band75 || '');
      const b85 = Array.isArray(s.band85) ? s.band85.join(', ') : (s.band85 || '');
      synHtml =
        '<div class="popover-syn-chain">' +
          '<div class="font-bold mb-xs">雅思同义替换升格链 (' + escapeHtml(s.basicWord || info.word) + ')</div>' +
          (b6 ? '<div><span class="badge badge-outline">6.0</span> ' + escapeHtml(b6) + '</div>' : '') +
          (b75 ? '<div class="mt-xs"><span class="badge badge-navy">7.5</span> ' + escapeHtml(b75) + '</div>' : '') +
          (b85 ? '<div class="mt-xs"><span class="badge badge-gold">8.5</span> <strong>' + escapeHtml(b85) + '</strong></div>' : '') +
          (s.usageNote ? '<div class="text-xs text-muted mt-xs">' + escapeHtml(s.usageNote) + '</div>' : '') +
        '</div>';
    }

    inner.innerHTML =
      '<div class="popover-head">' +
        '<div>' +
          '<div class="flex items-center gap-xs flex-wrap">' +
            '<span class="popover-word">' + escapeHtml(info.word) + '</span>' +
            lemmaNote +
          '</div>' +
          (bookBadges ? '<div class="flex flex-wrap gap-xs mt-xs">' + bookBadges + '</div>' : '') +
        '</div>' +
        '<button type="button" class="icon-btn" style="width:28px;height:28px;" data-pop-close="1" aria-label="关闭">✕</button>' +
      '</div>' +
      '<div class="popover-phonetics">' +
        '<button type="button" class="tts-btn" data-pop-tts="en-GB">UK ' + escapeHtml(info.ukphone || '英音') + '</button>' +
        '<button type="button" class="tts-btn" data-pop-tts="en-US">US ' + escapeHtml(info.usphone || '美音') + '</button>' +
      '</div>' +
      transHtml +
      phrasesHtml +
      sentencesHtml +
      synHtml +
      '<div class="popover-actions">' +
        '<button type="button" class="btn btn-sm ' + (info.isStarred ? 'btn-primary' : 'btn-secondary') + '" data-pop-notebook="starred">' +
          (info.isStarred ? '已收藏生词' : '收藏生词') +
        '</button>' +
        '<button type="button" class="btn btn-sm ' + (info.isMistake ? 'btn-rose' : 'btn-secondary') + '" data-pop-notebook="mistakes">' +
          (info.isMistake ? '已在错词本' : '记入错词本') +
        '</button>' +
      '</div>';

    bindPopoverInteractive(inner, info, anchorElOrRect);
    positionPopover(pop, anchorElOrRect);
  }

  function bindPopoverInteractive(inner, info, anchorElOrRect) {
    const closeBtn = inner.querySelector('[data-pop-close]');
    if (closeBtn) closeBtn.onclick = closeWordPopover;

    inner.querySelectorAll('[data-pop-tts]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const acc = btn.getAttribute('data-pop-tts') || 'en-GB';
        speak(info.word, { accent: acc });
      });
    });

    inner.querySelectorAll('[data-pop-sent]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-pop-sent')) || 0;
        const sent = info.sentences && info.sentences[idx];
        if (sent && sent.en) speak(sent.en);
      });
    });

    inner.querySelectorAll('[data-pop-suggest]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const w = btn.getAttribute('data-pop-suggest');
        if (w) lookupWord(w, anchorElOrRect);
      });
    });

    inner.querySelectorAll('[data-pop-notebook]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const listType = btn.getAttribute('data-pop-notebook');
        btn.disabled = true;
        try {
          await toggleNotebookWord(info.word, listType, 'toggle', info.bookId);
          if (listType === 'starred') {
            info.isStarred = !info.isStarred;
            btn.className = 'btn btn-sm ' + (info.isStarred ? 'btn-gold' : 'btn-secondary');
            btn.textContent = info.isStarred ? '已在生词本' : '加入生词本';
          } else {
            info.isMistake = !info.isMistake;
            btn.className = 'btn btn-sm ' + (info.isMistake ? 'btn-rose' : 'btn-secondary');
            btn.textContent = info.isMistake ? '已在错词本' : '加入错词本';
          }
        } catch (err) {
          toast(err.message || '操作失败', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function setupGlobalSelectionLookup() {
    const mainEl = document.getElementById('main-view');
    if (!mainEl) return;

    function shouldSkipTarget(target) {
      if (!target || !target.closest) return true;
      return Boolean(
        target.closest('input, textarea, select, button, a, .no-lookup, [contenteditable="true"]')
      );
    }

    function handleSelectionEvent(ev) {
      if (shouldSkipTarget(ev.target)) return;
      const sel = window.getSelection ? window.getSelection() : null;
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;

      const rawText = sel.toString().trim();
      if (!rawText || rawText.length < 2 || rawText.length > 28) return;

      const cleaned = rawText.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
      if (!/^[A-Za-z][A-Za-z'-]{1,27}$/.test(cleaned)) return;

      const now = Date.now();
      if (_lastAutoLookup.word.toLowerCase() === cleaned.toLowerCase() && now - _lastAutoLookup.ts < 320) {
        return;
      }
      _lastAutoLookup = { word: cleaned, ts: now };

      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      lookupWord(cleaned, rect);
    }

    mainEl.addEventListener('dblclick', handleSelectionEvent);
    mainEl.addEventListener('mouseup', function (ev) {
      // Slight delay lets browser finalize double-click or drag selection cleanly
      setTimeout(function () {
        handleSelectionEvent(ev);
      }, 15);
    });
    mainEl.addEventListener('touchend', function (ev) {
      // Let mobile long-press word selection settle before checking selection range
      setTimeout(function () {
        handleSelectionEvent(ev);
      }, 180);
    }, { passive: true });

    function handleOutsideDismiss(ev) {
      const pop = document.getElementById('word-popover');
      if (!pop || pop.classList.contains('hidden')) return;
      if (!pop.contains(ev.target) && !ev.target.closest('#global-word-search-form')) {
        closeWordPopover();
      }
    }

    document.addEventListener('mousedown', handleOutsideDismiss);
    document.addEventListener('touchstart', handleOutsideDismiss, { passive: true });
  }

  /* ------------------------------------------------------------------------
     Toast Notifications & Reusable Modal
     ------------------------------------------------------------------------ */
  function toast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container || !message) return;
    const kind = type || 'info';
    const cleanMsg = String(message).replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\s]+/u, '').trim() || String(message);

    const el = document.createElement('div');
    el.className = 'toast-item toast-' + kind;
    el.innerHTML = '<span class="toast-dot" aria-hidden="true"></span><span style="flex:1;">' + escapeHtml(cleanMsg) + '</span>';
    container.appendChild(el);

    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateX(16px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
    }, 3400);
  }

  function openModal(title, bodyHtml, options) {
    let resolvedTitle = title;
    let resolvedBody = bodyHtml;
    let opts = options || {};
    if (title && typeof title === 'object') {
      opts = title;
      resolvedTitle = opts.title || '详情';
      resolvedBody = opts.bodyHtml || opts.html || opts.content || '';
    }
    const overlay = document.getElementById('app-modal');
    const dialog = document.getElementById('app-modal-dialog');
    const titleEl = document.getElementById('app-modal-title');
    const bodyEl = document.getElementById('app-modal-body');
    const footerEl = document.getElementById('app-modal-footer');
    if (!overlay || !titleEl || !bodyEl) return;

    titleEl.textContent = resolvedTitle || '详情';
    bodyEl.innerHTML = resolvedBody || '';

    if (dialog) {
      const maxW =
        opts.maxWidth ||
        (opts.size === 'xl' ? '980px' : opts.size === 'lg' ? '820px' : opts.size === 'sm' ? '460px' : '680px');
      dialog.style.maxWidth = maxW;
    }

    if (footerEl) {
      if (opts.footerHtml) {
        footerEl.innerHTML = opts.footerHtml;
        footerEl.classList.remove('hidden');
      } else {
        footerEl.innerHTML = '';
        footerEl.classList.add('hidden');
      }
    }

    _modalOnClose = typeof opts.onClose === 'function' ? opts.onClose : null;
    overlay.classList.remove('hidden');

    if (typeof opts.onOpen === 'function') {
      opts.onOpen(bodyEl, footerEl);
    }
  }

  function closeModal() {
    const overlay = document.getElementById('app-modal');
    if (overlay && !overlay.classList.contains('hidden')) {
      overlay.classList.add('hidden');
      if (typeof _modalOnClose === 'function') {
        const fn = _modalOnClose;
        _modalOnClose = null;
        try { fn(); } catch (_) { /* ignore */ }
      }
    }
  }

  /* ------------------------------------------------------------------------
     SPA Router & Lifecycle Cleanups
     ------------------------------------------------------------------------ */
  function registerCleanup(fn) {
    if (typeof fn === 'function') {
      _cleanups.push(fn);
    }
  }

  function runCleanups() {
    const pending = _cleanups.slice();
    _cleanups = [];
    for (let i = 0; i < pending.length; i++) {
      try {
        pending[i]();
      } catch (err) {
        console.warn('[App.runCleanups]', err);
      }
    }
  }

  function serializeHash(viewId, params) {
    const cleanParams = {};
    if (params && typeof params === 'object') {
      Object.keys(params).forEach(function (k) {
        const v = params[k];
        if (v !== undefined && v !== null && v !== '' && typeof v !== 'object') {
          cleanParams[k] = String(v);
        }
      });
    }
    const qs = new URLSearchParams(cleanParams).toString();
    return '#' + viewId + (qs ? '?' + qs : '');
  }

  function parseHash(hashStr) {
    const raw = String(hashStr || '').replace(/^#\/?/, '').trim();
    if (!raw) return { viewId: 'dashboard', params: {} };
    const qIdx = raw.indexOf('?');
    const viewId = (qIdx === -1 ? raw : raw.slice(0, qIdx)).trim() || 'dashboard';
    const params = {};
    if (qIdx !== -1) {
      const usp = new URLSearchParams(raw.slice(qIdx + 1));
      usp.forEach(function (val, key) {
        params[key] = val;
      });
    }
    return { viewId: viewId, params: params };
  }

  function resolveViewMapping(viewId, rawParams) {
    const p = Object.assign({}, rawParams || {});
    switch (viewId) {
      case 'dashboard':
        return { navId: 'dashboard', renderName: 'renderDashboard', params: p };
      case 'checkpoints':
        return { navId: 'checkpoints', renderName: 'renderCheckpoints', params: p };
      case 'practice':
        return { navId: 'practice', renderName: 'renderPractice', params: p };
      case 'diagnostic':
      case 'placement':
        return { navId: 'diagnostic', renderName: 'renderDiagnostic', params: p };
      case 'curriculum':
      case 'course':
        return { navId: 'curriculum', renderName: 'renderCurriculum', params: p };
      case 'vocab':
      case 'vocabulary':
        return { navId: 'vocab', renderName: 'renderVocab', params: p };
      case 'sentence-surgery':
      case 'surgery':
        return { navId: 'sentence-surgery', renderName: 'renderSentenceSurgery', params: p };
      case 'reading':
        return { navId: 'reading', renderName: 'renderReading', params: p };
      case 'listening':
        return { navId: 'listening', renderName: 'renderListening', params: p };
      case 'writing-speaking':
        return { navId: 'writing-speaking', renderName: 'renderWritingSpeaking', params: p };
      case 'writing':
        return {
          navId: 'writing-speaking',
          renderName: 'renderWritingSpeaking',
          params: Object.assign({}, p, { tab: 'writing' })
        };
      case 'speaking':
        return {
          navId: 'writing-speaking',
          renderName: 'renderWritingSpeaking',
          params: Object.assign({}, p, { tab: 'speaking' })
        };
      default:
        return { navId: 'dashboard', renderName: 'renderDashboard', params: p };
    }
  }

  function closeMobileSidebar() {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (sb) sb.classList.remove('is-open');
    if (bd) bd.classList.remove('is-open');
  }

  async function navigate(viewId, params, fromHashEvent) {
    runCleanups();
    stopSpeaking();
    closeWordPopover();
    closeMobileSidebar();

    const resolved = resolveViewMapping(viewId || 'dashboard', params);
    App.state.currentView = resolved.navId;
    App.state.currentParams = resolved.params;

    // Highlight active sidebar button
    document.querySelectorAll('#sidebar .nav-item').forEach(function (btn) {
      const btnView = btn.getAttribute('data-view');
      btn.classList.toggle('active', btnView === resolved.navId);
    });

    // Sync URL hash without loop
    if (!fromHashEvent) {
      const targetHash = serializeHash(resolved.navId, resolved.params);
      if (window.location.hash !== targetHash) {
        _suppressHashChange = true;
        window.location.hash = targetHash;
        setTimeout(function () { _suppressHashChange = false; }, 30);
      }
    }

    const container = document.getElementById('main-view');
    if (!container) return;

    // Scroll to top
    window.scrollTo(0, 0);
    container.scrollTop = 0;

    const renderFn = window.Views && window.Views[resolved.renderName];
    if (typeof renderFn !== 'function') {
      container.innerHTML =
        '<div class="empty-state">' +
          '<h3>模块正在就绪 (' + escapeHtml(resolved.navId) + ')</h3>' +
          '<p class="mt-xs">视图渲染组件 <code>Views.' + escapeHtml(resolved.renderName) + '</code> 尚未加载，请刷新页面重试。</p>' +
          '<button type="button" class="btn btn-primary mt-md" id="reload-missing-view">刷新重试</button>' +
        '</div>';
      document.getElementById('reload-missing-view').onclick = () => window.location.reload();
      return;
    }

    try {
      await renderFn(container, resolved.params);
    } catch (err) {
      console.error('[App.navigate error]', err);
      container.innerHTML =
        '<div class="card">' +
          '<div class="card-body">' +
            '<div class="callout callout-rose">' +
              '<div class="callout-title">加载模块时遇到问题</div>' +
              '<p>' + escapeHtml(err && err.message ? err.message : String(err)) + '</p>' +
              '<div class="mt-md flex gap-sm">' +
                '<button type="button" class="btn btn-primary btn-sm" id="retry-view-btn">重试加载</button>' +
                '<button type="button" class="btn btn-secondary btn-sm" id="back-dash-btn">返回总控台</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      const retryBtn = document.getElementById('retry-view-btn');
      const dashBtn = document.getElementById('back-dash-btn');
      if (retryBtn) retryBtn.onclick = function () { navigate(resolved.navId, resolved.params); };
      if (dashBtn) dashBtn.onclick = function () { navigate('dashboard'); };
    }
  }

  /* ------------------------------------------------------------------------
     Theme & Accent Controls + Shell Event Bindings
     ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    App.state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    safeStorageSet(STORAGE_KEYS.THEME, t);

    const sun = document.getElementById('theme-icon-sun');
    const moon = document.getElementById('theme-icon-moon');
    if (sun && moon) {
      sun.classList.toggle('hidden', t !== 'dark');
      moon.classList.toggle('hidden', t === 'dark');
    }
  }

  function applyAccent(accent) {
    const acc = accent === 'en-US' ? 'en-US' : 'en-GB';
    App.state.accent = acc;
    safeStorageSet(STORAGE_KEYS.ACCENT, acc);

    const lbl = document.getElementById('accent-label');
    if (lbl) {
      lbl.textContent = acc === 'en-US' ? 'US 美音' : 'UK 英音';
    }
  }

  function initShellBindings() {
    applyTheme(App.state.theme);
    applyAccent(App.state.accent);

    // Sidebar navigation buttons
    document.querySelectorAll('#sidebar .nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeMobileSidebar();
        const view = btn.getAttribute('data-view');
        if (view) navigate(view);
      });
    });

    // Sidebar notebook shortcut
    const nbBtn = document.getElementById('sidebar-notebook-btn');
    if (nbBtn) {
      nbBtn.addEventListener('click', function () {
        closeMobileSidebar();
        navigate('vocab', { tab: 'notebook' });
      });
    }

    // Mobile drawer open/close
    const sbToggle = document.getElementById('sidebar-toggle');
    const sbClose = document.getElementById('sidebar-close-btn');
    const sbBackdrop = document.getElementById('sidebar-backdrop');
    const sb = document.getElementById('sidebar');

    if (sbToggle && sb) {
      sbToggle.addEventListener('click', function () {
        sb.classList.add('is-open');
        if (sbBackdrop) sbBackdrop.classList.add('is-open');
      });
    }
    if (sbClose) sbClose.addEventListener('click', closeMobileSidebar);
    if (sbBackdrop) sbBackdrop.addEventListener('click', closeMobileSidebar);

    // Global word lookup search bar
    const searchForm = document.getElementById('global-word-search-form');
    const searchInput = document.getElementById('global-word-search');
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const q = searchInput.value.trim();
        if (!q) return;
        lookupWord(q, searchForm);
      });
    }

    // Accent toggle
    const authBtn = document.getElementById('user-auth-btn');
    if (authBtn) {
      authBtn.addEventListener('click', function () {
        openAuthModal();
      });
    }

    const accentBtn = document.getElementById('accent-toggle');
    if (accentBtn) {
      accentBtn.addEventListener('click', function () {
        const next = App.state.accent === 'en-GB' ? 'en-US' : 'en-GB';
        applyAccent(next);
        toast('默认发音已切换为：' + (next === 'en-GB' ? '英式发音 (RP)' : '美式发音 (GA)'), 'info');
      });
    }

    // Due reviews button -> vocab FSRS tab
    const dueBtn = document.getElementById('due-badge');
    if (dueBtn) {
      dueBtn.addEventListener('click', function () {
        navigate('vocab', { tab: 'fsrs' });
      });
    }

    // Theme toggle
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        applyTheme(App.state.theme === 'dark' ? 'light' : 'dark');
      });
    }

    // Modal close handlers
    const modalOverlay = document.getElementById('app-modal');
    const modalClose = document.getElementById('app-modal-close');
    if (modalClose) modalClose.addEventListener('click', closeModal);
    if (modalOverlay) {
      modalOverlay.addEventListener('click', function (ev) {
        if (ev.target === modalOverlay) closeModal();
      });
    }

    // Global Escape key
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        closeWordPopover();
        closeModal();
      }
    });

    // Hash change listener
    window.addEventListener('hashchange', function () {
      if (_suppressHashChange) return;
      const parsed = parseHash(window.location.hash);
      navigate(parsed.viewId, parsed.params, true);
    });

    setupGlobalSelectionLookup();
  }

  /* ------------------------------------------------------------------------
     Multi-User Profile Switcher & Passcode Isolation UI
     ------------------------------------------------------------------------ */
  function updateAuthHeaderBadge() {
    const btn = document.getElementById('user-auth-btn');
    const lbl = document.getElementById('user-auth-label');
    if (!btn || !lbl) return;
    const u = App.state.currentUser;
    if (u && u.displayName) {
      btn.classList.remove('is-guest');
      btn.classList.add('is-logged-in');
      lbl.textContent = u.displayName + ' · 专属档案';
    } else {
      btn.classList.remove('is-logged-in');
      btn.classList.add('is-guest');
      lbl.textContent = '访客 · 登录同步';
    }
  }

  async function syncAuthSessionOnBoot() {
    try {
      const legacy = safeStorageGet(STORAGE_KEYS.AUTH_TOKEN);
      if (legacy) {
        const migration = await fetch('/api/auth/me', {
          headers: { 'X-IELTS-Token': legacy, 'X-IELTS-Migrate': '1' }
        });
        if (!migration.ok) throw new Error('请刷新后重试。');
        safeStorageRemove(STORAGE_KEYS.AUTH_TOKEN);
      }
      safeStorageRemove(STORAGE_KEYS.AUTH_USER);
      const me = await apiGet('/api/auth/me');
      App.state.currentUser = me.authenticated ? me.user : null;
    } catch (_) {
      toast('暂时无法确认学习档案，请检查网络后刷新。', 'warning');
    }
    updateAuthHeaderBadge();
  }

  async function finishPendingWork() {
    await practiceQueue;
    if (App.beforeProfileChange && !await App.beforeProfileChange()) {
      throw new Error('请先保存当前练习后再切换。');
    }
  }

  function openAuthModal() {
    const cur = App.state.currentUser;
    const ovStats = (App.state.overview && App.state.overview.stats) || {};
    const mastered = Number(ovStats.masteredWordsCount || 0) + Number(ovStats.learningWordsCount || 0);
    const doneLessons = Number(ovStats.completedLessonsCount || 0);

    const currentCardHtml = cur
      ? '<div class="callout callout-emerald mb-md">' +
          '<div class="flex-between flex-wrap gap-sm">' +
            '<div>' +
              '<div class="callout-title">当前已登录专属空间：' + escapeHtml(cur.displayName) + '</div>' +
              '<p class="text-xs text-secondary">您的背词记忆曲线（' + mastered + ' 词）、完课记录（' + doneLessons + ' 课）、生词错词本与作文草稿会按账号分开保存。在手机、Mac mini 或其他电脑输入相同昵称和口令即可实时同步。</p>' +
            '</div>' +
            '<button type="button" id="auth-logout-btn" class="btn btn-rose btn-sm">退出当前账号</button>' +
          '</div>' +
        '</div>'
      : '<div class="callout mb-md">' +
          '<div class="callout-title">一人一档 · 多用户进度隔离与多端同步</div>' +
          '<p class="text-sm text-secondary">多人共用本平台时，输入您的<strong>学习昵称和口令（新账号至少 8 位）</strong>即可进入独立空间，互不干扰。<br/>• <strong>新学习者</strong>：首次输入未注册昵称将自动创建专属档案，并继承当前浏览器的临时进度。<br/>• <strong>跨端同步</strong>：在 Windows、Mac mini M4、iPad 或手机输入相同昵称与口令即可接续学习。</p>' +
        '</div>';

    const formHtml =
      currentCardHtml +
      '<form id="auth-login-form">' +
        '<div class="mb-sm">' +
          '<label class="font-bold text-sm" for="auth-nickname-input">' + (cur ? '切换其他学习昵称' : '学习昵称') + '</label>' +
          '<input id="auth-nickname-input" autocomplete="username" type="text" class="input mt-xs" maxlength="24" placeholder="例如：小明 / Leon / 王姐（支持中英文与数字）" required />' +
        '</div>' +
        '<div class="mb-md">' +
          '<label class="font-bold text-sm" for="auth-passcode-input">口令（新账号 8～32 位，老账号可沿用原口令）</label>' +
          '<input id="auth-passcode-input" autocomplete="current-password" type="password" class="input mt-xs" minlength="4" maxlength="32" placeholder="输入专属口令" required />' +
        '</div>' +
        '<div id="auth-error-msg" class="callout callout-rose mb-md hidden" style="padding:10px 14px;font-size:13.5px;"></div>' +
        '<div class="flex gap-sm" style="justify-content:flex-end;">' +
          '<button type="button" id="auth-cancel-btn" class="btn btn-secondary">取消</button>' +
          '<button type="submit" id="auth-submit-btn" class="btn btn-primary">' + (cur ? '切换 / 登录该档案' : '进入专属学习档案') + '</button>' +
        '</div>' +
      '</form>';

    openModal('学习者专属档案', formHtml, { maxWidth: '500px' });

    const cancelBtn = document.getElementById('auth-cancel-btn');
    if (cancelBtn) cancelBtn.onclick = closeModal;

    const logoutBtn = document.getElementById('auth-logout-btn');
    if (logoutBtn) {
      logoutBtn.onclick = async function () {
        logoutBtn.disabled = true;
        try {
          await finishPendingWork();
          await apiPost('/api/auth/logout', {});
        } catch (e) {
          logoutBtn.disabled = false;
          toast(e.message || '退出失败，请稍后重试。', 'error');
          return;
        }
        App.state.profileVersion++;
        App.state.userState = App.state.overview = null;
        App.state.currentUser = null;
        safeStorageRemove(STORAGE_KEYS.AUTH_TOKEN);
        safeStorageRemove(STORAGE_KEYS.AUTH_USER);
        updateAuthHeaderBadge();
        closeModal();
        await refreshOverview();
        await navigate(App.state.currentView || 'dashboard', App.state.currentParams || {}, true);
        toast('已退出账号，当前切回本浏览器独立访客空间。', 'info');
      };
    }

    const form = document.getElementById('auth-login-form');
    const nickInput = document.getElementById('auth-nickname-input');
    const passInput = document.getElementById('auth-passcode-input');
    const errBox = document.getElementById('auth-error-msg');
    const submitBtn = document.getElementById('auth-submit-btn');

    if (nickInput) setTimeout(function () { nickInput.focus(); }, 40);

    if (form) {
      form.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (errBox) errBox.classList.add('hidden');
        const nickname = nickInput ? nickInput.value.trim() : '';
        const passcode = passInput ? passInput.value.trim() : '';
        if (!nickname || passcode.length < 4) {
          if (errBox) {
            errBox.textContent = '请检查昵称和口令，新账号至少需要 8 位口令。';
            errBox.classList.remove('hidden');
          }
          return;
        }
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = '正在验证并加载档案...';
        }
        try {
          await finishPendingWork();
          const res = await apiPost('/api/auth/login', { nickname, passcode, sessionMode: 'browser' });
          const me = await apiGet('/api/auth/me');
          if (!me.authenticated || me.user.userKey !== res.user.userKey) {
            throw new Error('未能保存会话，请确认浏览器允许本站使用 Cookie。');
          }
          App.state.userState = App.state.overview = null;
          App.state.profileVersion++;
          App.state.currentUser = me.user;
          passInput.value = '';
          updateAuthHeaderBadge();
          closeModal();
          await refreshOverview();
          await navigate(App.state.currentView || 'dashboard', App.state.currentParams || {}, true);
          toast(
            res.isNewAccount
              ? ('已创建专属隔离学习档案：「' + App.state.currentUser.displayName + '」！记住口令即可多设备同步。')
              : ('欢迎回来，' + App.state.currentUser.displayName + '！已为您加载专属学习进度。'),
            'success'
          );
        } catch (err) {
          if (errBox) {
            errBox.textContent = err && err.message ? err.message : '登录失败，请重试';
            errBox.classList.remove('hidden');
          }
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '' + (cur ? '切换 / 登录该档案' : '创建 / 登录专属档案');
          }
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Public Global App Contract
     ------------------------------------------------------------------------ */
  const App = {
    state: {
      overview: null,
      userState: null,
      profileVersion: 0,
      currentUser: null,
      guestId: browserGuestId,
      accent: savedAccent,
      theme: savedTheme,
      currentView: 'dashboard',
      currentParams: {}
    },
    apiGet: apiGet,
    apiPost: apiPost,
    navigate: navigate,
    registerCleanup: registerCleanup,
    runCleanups: runCleanups,
    speak: speak,
    speakSequence: speakSequence,
    stopSpeaking: stopSpeaking,
    lookupWord: lookupWord,
    closeWordPopover: closeWordPopover,
    toggleNotebookWord: toggleNotebookWord,
    beforeProfileChange: null,
    recordPractice,
    hasAttempt,
    saveProgress: saveProgress,
    refreshOverview: refreshOverview,
    openAuthModal: openAuthModal,
    escapeHtml: escapeHtml,
    renderMarkdown: renderMarkdown,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    isLessonCompleted: isLessonCompleted,
    isWordInNotebook: isWordInNotebook
  };

  window.App = App;

  document.addEventListener('DOMContentLoaded', async function () {
    initShellBindings();
    updateAuthHeaderBadge();
    await syncAuthSessionOnBoot();
    const initial = parseHash(window.location.hash);
    if (!['dashboard','practice'].includes(initial.viewId)) await refreshOverview();
    await navigate(initial.viewId, initial.params, true);
  });
})();
