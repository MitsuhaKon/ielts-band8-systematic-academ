/* Shared, deterministic planning rules. The server supplies the learner's calendar date. */
(function (root) {
  'use strict';

  const dimensions = {
    grammar: '语法结构', vocabulary: '词汇搭配', long_sentence: '句子主干',
    paraphrase: '同义改写', reading_logic: '阅读判断'
  };
  const skills = {
    reading: '阅读', listening: '听力', sentence: '长难句', lesson: '随堂题',
    diagnostic: '摸底题', checkpoint: '周测', drill: '短练', application: '课堂表达', writing: '写作', speaking: '口语', vocab: '词汇'
  };
  const names = ['日', '一', '二', '三', '四', '五', '六'];
  const total = (rows, field) => rows.reduce((sum, row) => sum + (Number(row[field]) || 0), 0);
  const day = date => Date.parse(date + 'T00:00:00Z') / 86400000;

  function datesEnding(today, days) {
    return Array.from({ length: days }, (_, i) => {
      const date = new Date((day(today) - days + 1 + i) * 86400000);
      return { key: date.toISOString().slice(0, 10), label: names[date.getUTCDay()] };
    });
  }

  function stats(log, today) {
    const dates = datesEnding(today, 7);
    const events = log.events.filter(e => e.date >= dates[0].key && e.date <= today);
    const perDay = dates.map(d => {
      const list = events.filter(e => e.date === d.key);
      return { ...d, count: total(list, 'total'), outputs: list.filter(e => ['speaking','writing','application'].includes(e.skill)).length };
    });
    const queue = log.attempts.filter(row => row.due).sort((a, b) => a.due.localeCompare(b.due));
    const due = queue.filter(row => row.due <= today);
    const later = queue.slice(due.length);
    const outputs = events.filter(e => e.skill === 'speaking' || e.skill === 'writing');
    const transfer = log.attempts.filter(r => r.skill === 'drill' && r.id.endsWith('b') && r.firstDate >= dates[0].key);
    return {
      perDay, due, later, events, outputs, transfer,
      first: total(events, 'first'), firstHits: total(events, 'firstHits'),
      delayed: total(events, 'delayed'), delayedHits: total(events, 'delayedHits'),
      retained: log.attempts.filter(row => row.retained && row.retained >= dates[0].key).length
    };
  }

  function weakest(report) {
    return Object.entries(report?.dimensions || {}).filter(([name, value]) =>
      Object.hasOwn(dimensions, name) && value.total && value.correct < value.total
    ).sort((a,b) => a[1].correct / a[1].total - b[1].correct / b[1].total)[0]?.[0] || '';
  }

  const topics = {
    '词汇搭配':'vocabulary', '语法结构':'grammar', '同义改写':'paraphrase',
    '阅读判断':'reading_logic', '定位填空':'long_sentence', TFNG:'reading_logic', HEADING:'reading_logic'
  };

  function nextFocus(log, today, diagnostic, sets) {
    const links = {
      vocabulary: 's1_m3_l2', grammar: 's0_m2_l2', long_sentence: 's1_m1_l1',
      paraphrase: 's3_m1_l1', reading_logic:'s2_m2_l2'
    };
    const areaByTag = { ...topics };
    for (const set of sets || []) areaByTag[set.tag] = set.dimension;
    const tally = {};
    for (const row of log.attempts) {
      if (!row.lastMiss || row.lastMiss >= today || day(today) - day(row.lastMiss) > 14 || row.retained) continue;
      const area = Object.hasOwn(dimensions, row.dimension) ? row.dimension : Object.hasOwn(dimensions, row.tag) ? row.tag :
        row.skill === 'sentence' ? 'long_sentence' : areaByTag[row.tag];
      if (!Object.hasOwn(dimensions, area)) continue;
      tally[area] = (tally[area] || 0) + 1;
    }
    const recent = Object.keys(tally).sort((a,b) => tally[b] - tally[a])[0];
    const dimension = recent || weakest(diagnostic);
    const label = dimension ? dimensions[dimension] : '';
    return { dimension, label, lessonId: links[dimension], misses: tally[dimension] || 0 };
  }

  // Count unique questions from the same three complete pairs. A reload or an
  // interrupted run must never turn three repeated A tasks into six successes.
  function drillBatches(events, today) {
    const batches = new Map();
    for (const e of events) {
      if (e.date !== today || e.skill !== 'drill' || !e.batch || !e.taskId || e.retry) continue;
      const set = batches.get(e.batch) || new Set();
      set.add(e.taskId);
      batches.delete(e.batch);
      batches.set(e.batch, set);
    }
    return Array.from(batches, ([key, done]) => ({ sets:key.split('.'), done })).reverse();
  }

  function planDrill(sets, log, today, preferred, focused) {
    const active = drillBatches(log.events, today).find(row => row.done.size < 6 &&
      row.sets.every(id => sets.some(set => set.id === id && (!focused || set.dimension === preferred))));
    return {
      chosen: active ? active.sets.map(id => sets.find(s => s.id === id)) : choosePairs(sets, log, today, preferred, 3, focused),
      done: active?.done || new Set()
    };
  }

  function coreEvent(e) {
    if (e.review) return false;
    if (['reading','listening'].includes(e.skill)) return e.total === e.unitSize || e.first > 0;
    return true;
  }

  function nextCoreSkill(events, today, minutes) {
    // Keep today's assignment stable as each part gets completed.
    const prior = events.filter(e => e.date < today && coreEvent(e));
    const candidates = minutes === 15 ? ['speaking', 'sentence', 'writing']
      : minutes === 30 ? ['listening', 'reading', 'writing', 'speaking'] : ['writing', 'listening', 'reading', 'speaking'];
    const last = skill => prior.map(e => e.skill).lastIndexOf(skill);
    return candidates.sort((a, b) => last(a) - last(b))[0];
  }

  function nextUnit(events, skill, prefix, size, today) {
    const past = events.filter(e => e.skill === skill && coreEvent(e) && e.date < today);
    const ids = past.map(e => e.unitId);
    return Array.from({length:size}, (_, i) => prefix + String(i + 1).padStart(2, '0'))
      .sort((a, b) => ids.lastIndexOf(a) - ids.lastIndexOf(b))[0];
  }

  function schedule(log, today, dueWords) {
    const report = stats(log, today);
    const { events, minutes } = log;
    const todayEvents = events.filter(e => e.date === today);
    const rows = [];
    const completed = skill => todayEvents.some(e => e.skill === skill && !e.retry);
    const batches = drillBatches(todayEvents, today);
    const drillCount = batches.some(b => b.done.size === 6) ? 6 : (batches[0]?.done.size || 0);
    const reviewCount = total(todayEvents, 'delayed');
    const reviewGoal = Math.min(report.due.length + reviewCount, minutes / 5);
    const firstDue = reviewCount < reviewGoal ? report.due[0] : null;
    if (firstDue || reviewCount) {
      rows.push({
        title: '到期错题复测', hint: firstDue ? '先独立答题，再对照上次出错的地方。' : '已完成计划内的错题练习。',
        done: !firstDue, count: Math.min(reviewCount, reviewGoal) + ' / ' + reviewGoal + ' 题',
        target: firstDue ? reviewLink(firstDue) : ['practice', { mode: 'review' }]
      });
    }
    if (!(reviewCount || firstDue) || minutes > 15 || drillCount) {
      rows.push({
        title: '换个语境再试一次', hint: '先做三道短题，再把相同的知识点用在新句子里。',
        done: drillCount >= 6, count: Math.min(drillCount, 6) + ' / 6 题',
        target: ['practice', { mode: 'mix' }]
      });
    }
    if (minutes >= 30 || dueWords || completed('vocab')) {
      rows.push({
        title: dueWords ? '到期单词回忆' : '拼写与搭配',
        hint: dueWords ? '先拼写到期词，再核对例句。' : '先根据释义写出单词，再看词卡。',
        done: completed('vocab'), count: completed('vocab') ? '已练 1 组' : dueWords ? dueWords + ' 词到期' : '1 组',
        target: ['vocab', { tab: 'fsrs', bookId: dueWords ? '_all' : '_contexts' }]
      });
    }
    const core = nextCoreSkill(events, today, minutes);
    const coreOptions = {
      listening: ['听力定位', '先盲听，再回到答案所在的语段找干扰信息。', 'list_', 10],
      reading: ['阅读证据', '完成一篇练习，找出能证明答案的原句。', 'read_', 9],
      writing: ['写作二稿', '写一篇短文，针对一个反馈改写，再对照初稿。', 't2_', 10],
      speaking: ['口语复述', '限时回答一道题，回听后换种说法再讲一遍。', 'ts_', 15],
      sentence: ['长句拆解', '先找主句谓语，再核对从句边界。', 'ss_', 28]
    };
    const [title, hint, prefix, n] = coreOptions[core];
    const unitId = nextUnit(events, core, prefix, n, today);
    const receptive = core === 'reading' || core === 'listening';
    const shortWrite = core === 'writing' && minutes < 60;
    const attempts = todayEvents.filter(e => e.skill === core && coreEvent(e) &&
      (core !== 'writing' || shortWrite || !e.tag?.includes('改写')));
    const pending = attempts.at(-1);
    // A second draft may legitimately follow a draft begun on a previous day.
    const completedPair = attempts.some(event => event.retry);
    // Continue a partially answered set without giving away any remaining answers.
    const units = events.filter(e => e.skill === core && !e.review && e.unitSize);
    const seen = id => log.attempts.filter(q => q.skill === core && q.unitId === id).length;
    const incomplete = receptive && units.find(e => seen(e.unitId) < e.unitSize);
    const finished = receptive && attempts.some(e => e.unitSize &&
      (e.total === e.unitSize || (e.first && seen(e.unitId) >= e.unitSize)));
    const done = receptive ? finished : core === 'speaking' || (core === 'writing' && !shortWrite) ?
      completedPair : attempts.length > 0;
    const target = incomplete && !done ? incomplete : pending;
    rows.push({
      title: shortWrite ? '写作段落改写' : title,
      hint: shortWrite ? '用自己的话重写一段，再和参考表达逐点对照。' : hint, done,
      count: core === 'sentence' ? '1 句' : shortWrite ? '1 段' :
        receptive ? (incomplete && !done ? '余 ' + (incomplete.unitSize - seen(incomplete.unitId)) + ' 题' : '1 组') : '2 遍',
      target: [core === 'sentence' ? 'sentence-surgery' : core, {
        unitId: target?.unitId || unitId, tag: target?.tag,
        remaining: receptive ? '1' : undefined, mode: shortWrite ? 'rewrite' : undefined
      }]
    });
    return { rows, report };
  }

  function reviewLink(row) {
    const params = { unitId: row.unitId, reviewId: row.id };
    if (['reading','listening','sentence'].includes(row.skill)) {
      return [row.skill === 'sentence' ? 'sentence-surgery' : row.skill, params];
    }
    return ['practice', { mode: 'review', skill: row.skill, ...params }];
  }

  function choosePairs(sets, log, today, preferred = '', count = 3, focused = false) {
    if (focused && preferred && sets.filter(s => s.dimension === preferred).length >= count) {
      sets = sets.filter(s => s.dimension === preferred);
    }
    const seen = new Map(log.attempts.filter(q => q.skill === 'drill').map(q => [q.id, q]));
    const pool = sets.map((set, i) => {
      const [a, b] = set.tasks.map(q => seen.get(q.id));
      const last = [a?.lastDate, b?.lastDate].filter(Boolean).sort().pop() || '';
      const open = a && !b;
      // Complete unfinished pairs first. New contexts precede repeating full sets.
      const priority = open ? 0 : !a && !b ? 1 : 2;
      const offset = ((focused ? i : (i % 8) * 5 + Math.floor(i / 8)) + day(today)) % sets.length;
      return { set, priority, last, offset };
    });
    const groups = new Set();
    const chosen = [];
    while (pool.length && chosen.length < count) {
      const rank = e => e.priority * 8 + (groups.has(e.set.dimension) ? 4 : 0) +
        (e.set.dimension === preferred ? 0 : 1);
      pool.sort((a,b) => rank(a) - rank(b) || a.last.localeCompare(b.last) || a.offset - b.offset);
      const chosenSet = pool.shift().set;
      groups.add(chosenSet.dimension);
      chosen.push(chosenSet);
    }
    return chosen;
  }

  const api = { skills, dimensions, planDrill, drillBatches, stats, weakest, nextFocus, schedule, choosePairs, reviewLink, datesEnding };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LearningPlan = api;
})(typeof window === 'undefined' ? {} : window);
