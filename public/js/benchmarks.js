/* Voluntary, manually entered results. Never derive a band from practice. */
(function () {
  'use strict';

  const endpoint = '/api/user/benchmarks';
  const sources = {
    paper: {
      label: '新卷原始分', skills: ['listening', 'reading'],
      hint: '只记此前没做过的整卷。按相近的时限独立完成 40 题，填答对题数，不换算分数。'
    },
    teacher: {
      label: '教师评阅', skills: ['writing', 'speaking'],
      hint: '记录老师按雅思标准给出的单项评价。尽量保持评阅标准和任务范围一致。'
    },
    official: {
      label: '正式考试', skills: ['listening', 'reading', 'writing', 'speaking'],
      hint: '按考试日期填写成绩单上的单项分。一次填一科，其他科目可选填。'
    }
  };
  const subjects = {
    listening: '听力', reading: '学术阅读', writing: '写作', speaking: '口语'
  };
  const defaults = {
    listening: ['听力练习', '先盲听一组，回到证据语段判断是漏听、拼错，还是没注意到改口。', 'listening'],
    reading: ['阅读练习', '选一篇没做过的短文，答完再回原文，写出两道题的依据。', 'reading'],
    writing: ['写作练习', '独立写一段理由，参照示例检查例子能否支持你的观点。', 'writing', { mode:'rewrite' }],
    speaking: ['口语练习', '限时回答一道题，选一句难以理解的地方，换个说法再试一次。', 'speaking']
  };
  // Suggestions follow the learner's own observation, never a guessed weakness.
  const practice = {
    listening: {
      spelling: ['拼写与词尾', '常速听写一组，圈出漏掉的词尾，再关掉提示复听。', 'vocab', { tab:'dictation', bookId:'stage2_listening_807' }],
      correction: ['改口与干扰', '盲听时分开写原方案和最终决定，提交后重听发生变化的那一句。', 'listening', { unitId:'list_07' }],
      tracking: ['跟上讲座', '先记每段的转折或举例，再重听漏掉信息的语段。', 'listening', { unitId:'list_10' }]
    },
    reading: {
      evidence: ['定位证据', '选择一篇阅读，提交后逐题标出依据，说明原文如何支持你的答案。', 'reading'],
      scope: ['判断范围', '做一组句意辨析，比较原句和选项的数量、时间与条件。', 'vocab', { tab:'synonyms', mode:'quiz' }],
      pace: ['控制用时', '限时完成一篇，标记花时最长的题，再找一条更直接的定位线索。', 'reading']
    },
    writing: {
      argument: ['论点与例子', '用 4 分钟改写一段，检查例子是否真的解释了观点。', 'writing', { taskType:'task2', mode:'rewrite' }],
      overview: ['图表概述', '先找主要变化，再用两三句概括，核实单位和比较对象。', 'writing', { taskType:'task1', mode:'rewrite' }],
      grammar: ['句子与语法', '独立完成一稿，找出一句主语过长的句子，核对动词形式后再改。', 'writing']
    },
    speaking: {
      example: ['展开细节', '用一个真实经历回答两道不同的问题，第二次调整开头和重点。', 'speaking', { mode:'transfer' }],
      fluency: ['停顿与连贯', '限时回答一道题，找出一次卡住的地方，换个说法再讲一遍。', 'speaking'],
      clarity: ['发音清晰度', '回听一句话，找到需要突出的关键词，按意群停顿后再说一遍。', 'speaking']
    }
  };
  const mounted = new WeakMap();

  function isResult(data) {
    const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
    return date(data?.today) && Array.isArray(data.records) && data.records.every(row =>
      typeof row?.id === 'string' && date(row.date) && Number.isFinite(row.score) &&
      Object.hasOwn(sources, row.source) && sources[row.source].skills.includes(row.skill) &&
      (!row.focus || Object.hasOwn(practice[row.skill], row.focus))
    );
  }

  function groupBySource(records) {
    const buckets = new Map();
    for (const item of records) {
      const key = item.source + '/' + item.skill;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    }
    return [...buckets.values()]
      .map(group => group.sort((a, b) => b.date.localeCompare(a.date)))
      .sort((a, b) => b[0].date.localeCompare(a[0].date));
  }

  function valueLabel(record) {
    return record.source === 'paper' ? record.score + ' / 40' : record.score.toFixed(1) + ' 分';
  }

  function difference(latest, previous) {
    if (!previous || previous.source !== latest.source || previous.skill !== latest.skill) return '—';
    const delta = latest.score - previous.score;
    if (!delta) return '持平';
    return (delta > 0 ? '+' : '−') + Math.abs(delta) + (latest.source === 'paper' ? ' 题' : ' 分');
  }

  function summary(group) {
    const latest = group[0];
    if (group.length === 1) return `<p class="bm-first">${latest.date} 的基线 <strong>${valueLabel(latest)}</strong>。下次录入同来源、同科目的成绩即可对比。</p>`;
    const first = group[group.length - 1];
    const delta = difference(latest, first);
    return `<dl class="bm-compare">
      <div><dt>首次</dt><dd>${valueLabel(first)}</dd><dd>${first.date}</dd></div>
      <div><dt>最近</dt><dd>${valueLabel(latest)}</dd><dd>${latest.date}</dd></div>
      <div><dt>较首次</dt><dd>${delta}</dd><dd>${group.length > 2 ? '较上次 ' + difference(latest, group[1]) : '共 2 次'}</dd></div>
    </dl>`;
  }

  function option(value, label, current) {
    return `<option value="${value}"${current === value ? ' selected' : ''}>${label}</option>`;
  }

  function editor(draft, today) {
    const { source, skill, date, score, focus } = draft;
    const raw = source === 'paper';
    const actual = sources[source];
    return `<form class="bm-editor" autocomplete="off">
      <div class="bm-grid">
        <label>成绩来源<select class="select" name="source" required>
          ${Object.keys(sources).map(key => option(key, sources[key].label, source)).join('')}
        </select></label>
        <label>科目<select class="select" name="skill" required>
          ${actual.skills.map(key => option(key, subjects[key], skill)).join('')}
        </select></label>
        <label>日期<input class="input" type="date" name="date" required max="${today}" value="${date}"></label>
        <label>${raw ? '答对题数' : '单项分'}<input class="input" type="number" name="score" required
          inputmode="${raw ? 'numeric' : 'decimal'}" min="0" max="${raw ? 40 : 9}" step="${raw ? 1 : 0.5}"
          value="${score ?? ''}" placeholder="${raw ? '0 至 40 题' : '0 至 9，间隔 0.5'}"></label>
        <label class="bm-weak">想再练哪一项<select class="select" name="focus">
          ${option('', '暂不选择', focus)}
          ${Object.entries(practice[skill]).map(([key, item]) => option(key, item[0], focus)).join('')}
        </select></label>
      </div>
      <p class="learn-note">${actual.hint} 每日同来源、同科目保留一条，填错可更正。</p>
      <div class="bm-actions">
        <button class="btn btn-primary btn-sm" type="submit">${draft.id ? '保存更正' : '保存记录'}</button>
        <button class="btn btn-secondary btn-sm" type="button" data-bm-cancel>取消</button>
      </div>
    </form>`;
  }

  function history(group, open) {
    return `<details class="bm-history"${open ? ' open' : ''}>
      <summary>本组历史 · ${group.length} 条</summary>
      <ul>${group.map((row, i) => `
        <li>
          <span>${row.date}</span><strong>${valueLabel(row)}</strong>
          <span>${practice[row.skill][row.focus]?.[0] || '未选重点'}</span>
          <div class="bm-actions">
            <button type="button" class="learn-link" data-bm-edit="${i}" aria-label="更正 ${row.date} 的记录">更正</button>
            <button type="button" class="learn-link bm-remove" data-bm-remove="${i}" aria-label="移除 ${row.date} 的记录">移除</button>
          </div>
        </li>`).join('')}</ul>
    </details>`;
  }

  async function mount(element) {
    if (!element) return;
    const { App } = window;
    const owner = App.state.profileVersion;
    const instance = {};
    mounted.set(element, instance);
    element.inert = false;
    const active = () => mounted.get(element) === instance &&
      element.isConnected !== false && App.state.profileVersion === owner;
    App.registerCleanup(() => {
      if (mounted.get(element) === instance) {
        mounted.delete(element);
        element.inert = false;
        element.textContent = '';
      }
    });
    const find = selector => element.querySelector(selector);
    let groups = [];
    let today = '';
    let count = 0;
    let selected = 0;
    let busy = false;
    let draft = null;

    function apply(data, prefer) {
      if (!isResult(data)) throw new Error('无法确认成绩记录，请刷新后核对。');
      const { records } = data;
      today = data.today;
      count = records.length;
      groups = groupBySource(records);
      selected = Math.max(0, groups.findIndex(([row]) =>
        row.source === prefer?.source && row.skill === prefer?.skill));
    }

    async function save(body, prefer) {
      if (!active() || busy) return;
      busy = true;
      element.inert = true;
      find('[data-bm-message]').textContent = '正在保存…';
      try {
        const data = await App.apiPost(endpoint, body);
        if (!active()) return;
        apply(data, prefer);
        draft = null;
        draw(body.action !== 'add');
        find('[data-bm-message]').textContent = body.action === 'remove' ? '已移除记录。' : '已保存记录。';
      } catch (err) {
        if (active()) find('[data-bm-message]').textContent = err.message || '未能保存，请重试。';
      } finally {
        busy = false;
        if (mounted.get(element) === instance) element.inert = false;
      }
    }

    function openEditor(record) {
      if (!active() || busy) return;
      const current = groups[selected]?.[0];
      draft = record ? { ...record } : {
        source: current?.source || 'paper', skill: current?.skill || 'listening',
        date: today, score: null, focus: ''
      };
      draw();
      find('[name="source"]').focus();
    }

    function bindEditor() {
      const form = find('form');
      const fields = form.elements;
      function reselect(event) {
        if (!active() || busy) return;
        const source = fields.source.value;
        const skills = sources[source].skills;
        const skill = skills.includes(fields.skill.value) ? fields.skill.value : skills[0];
        draft = { ...draft, date: fields.date.value, source, skill, focus: '', score: null };
        draw();
        find(`[name="${event.target.name}"]`).focus();
      }
      fields.source.onchange = reselect;
      fields.skill.onchange = reselect;
      form.onsubmit = event => {
        event.preventDefault();
        if (!active() || busy) return;
        const body = {
          ...(draft.id ? { action: 'edit', id: draft.id } : { action: 'add' }),
          source: draft.source, skill: draft.skill,
          date: fields.date.value, score: fields.score.valueAsNumber, focus: fields.focus.value
        };
        save(body, body);
      };
      find('[data-bm-cancel]').onclick = () => {
        const editing = Boolean(draft.id);
        draft = null;
        draw(editing);
      };
    }

    function draw(openHistory = false) {
      if (!active()) return;
      const group = groups[selected];
      const latest = group?.[0];
      const tip = latest && (practice[latest.skill][latest.focus] || defaults[latest.skill]);
      const selector = groups.map(([row], i) =>
        option(i, sources[row.source].label + ' · ' + subjects[row.skill], selected)
      ).join('');
      element.innerHTML = `<section class="learn-panel benchmarks" aria-label="个人成绩对照">
        <div class="learn-row">
          <h2>成绩对照 <small>选填</small></h2>
          ${!draft && count < 100 ? '<button type="button" class="btn btn-secondary btn-sm" data-bm-add>记录成绩</button>' : ''}
        </div>
        <p class="learn-note">自行记录 40 题新卷答对题数、教师评阅或正式考试单项分。站内短练和自动反馈不参与比较。</p>
        ${draft ? editor(draft, today) : !group ? '' : `
          <div class="bm-view">
            <select class="select" data-bm-view aria-label="选择同来源同科目的记录">${selector}</select>
            <span>${count} / 100 条</span>
          </div>
          ${summary(group)}
          ${tip ? `<div class="bm-tip">
            <p><strong>${tip[0]}</strong>　${tip[1]}</p>
            <button type="button" class="learn-link" data-bm-practice>去练习</button></div>` : ''}
          <p class="learn-note">只对比同来源、同科目。尽量保持时限与评阅标准一致，单次变化也可能来自题目难度。</p>
          ${count >= 100 ? '<p class="learn-note">已记录 100 条，移除旧记录后可继续添加。</p>' : ''}
          ${history(group, openHistory)}`}
        <p class="bm-message" role="status" aria-live="polite" data-bm-message></p>
      </section>`;
      if (draft) return bindEditor();
      const add = find('[data-bm-add]');
      if (add) add.onclick = () => openEditor();
      if (!group) return;
      find('[data-bm-view]').onchange = e => {
        if (!active() || busy) return;
        selected = Number(e.target.value);
        draw();
        find('[data-bm-view]').focus();
      };
      if (tip) find('[data-bm-practice]').onclick = () => {
        if (active()) App.navigate(tip[2], tip[3] || {});
      };
      element.querySelectorAll('[data-bm-edit]').forEach(button => {
        button.onclick = () => openEditor(group[Number(button.dataset.bmEdit)]);
      });
      element.querySelectorAll('[data-bm-remove]').forEach(button => {
        button.onclick = () => {
          if (!active() || busy) return;
          const row = group[Number(button.dataset.bmRemove)];
          const label = sources[row.source].label + ' · ' + subjects[row.skill];
          if (window.confirm(`确认移除 ${row.date} 的${label}记录（${valueLabel(row)}）？`)) {
            save({ action: 'remove', id: row.id }, row);
          }
        };
      });
    }

    async function load() {
      if (!active()) return;
      element.innerHTML = '<p class="learn-note" role="status">正在读取成绩对照…</p>';
      try {
        const data = await App.apiGet(endpoint);
        if (!active()) return;
        apply(data);
        draw();
      } catch {
        if (!active()) return;
        element.innerHTML = '<p class="learn-note">成绩对照暂时不可用。<button type="button" class="learn-link">重新读取</button></p>';
        find('button').onclick = load;
      }
    }
    return load();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mount, groupBySource, difference, valueLabel, sources, practice };
  } else {
    window.Benchmarks = { mount };
  }
})();
