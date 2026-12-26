/* One media element per listening run. The ended event, not elapsed time,
   supplies credit for each complete turn, including replays at other speeds. */
(function (root) {
  'use strict';

  function recordedSequence(segments, options, makeAudio = () => new Audio()) {
    const player = makeAudio();
    let rate = Number(options.rate) || 1;
    let index = 0;
    let state = 'stopped';
    let version = 0;
    const change = status => {
      state = status;
      options.onStateChange?.({ status, currentIndex: index });
    };

    function clear() {
      version++;
      player.onended = player.onerror = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
    }

    function fail(expected) {
      if (version !== expected || state === 'stopped') return;
      clear();
      change('stopped');
      options.onFailure?.(index);
    }

    function resume() {
      const current = version;
      change('playing');
      player.playbackRate = rate;
      try {
        player.play()?.catch(() => {
          if (state === 'playing') fail(current);
        });
      } catch (_) { fail(current); }
    }

    function play(at = 0) {
      if (at < 0 || at >= segments.length) return;
      const current = ++version;
      index = at;
      player.onended = () => {
        if (version !== current || state !== 'playing') return;
        options.onSegmentEnd?.(index, segments[index]);
        if (version !== current) return;
        if (index + 1 < segments.length) play(index + 1);
        else {
          clear();
          change('stopped');
          options.onComplete?.();
        }
      };
      player.onerror = () => fail(current);
      player.src = segments[index].audio;
      player.defaultPlaybackRate = rate;
      options.onSegmentStart?.(index, segments[index]);
      resume();
    }

    return {
      play,
      pause() {
        if (state !== 'playing') return;
        player.pause();
        change('paused');
      },
      resume() { if (state === 'paused') resume(); },
      stop() { clear(); state = 'stopped'; },
      setRate(next) {
        rate = Math.max(0.5, Math.min(2, Number(next) || 1));
        player.playbackRate = rate;
      }
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = recordedSequence;
  else root.recordedSequence = recordedSequence;
})(typeof window === 'undefined' ? {} : window);
