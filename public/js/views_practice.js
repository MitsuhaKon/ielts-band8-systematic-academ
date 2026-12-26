/* Daily plan, evidence of retention and short, paired practice. */
(function () {
  'use strict';
  const { App, LearningPlan: Plan } = window;
  const esc = App.escapeHtml;
  const icons = {
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    check: 'M5 12.5 10 17l9-10',
    speak: 'M4 9h4l5-4v14l-5-4H4z M17 9q3 3 0 6 M19.5 6q6 6 0 12',
    undo: 'M3 11a9 9 0 1 1 2.7 7.5M3 5v6h6',
    back: 'M20 12H5m6-6-6 6 6 6'
  };
  const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" width="17" height="17"><path d="' + icons[key] + '"/></svg>';
  const go = (target) => App.navigate(...target);
  const today = () => App.state.overview?.userSummary?.today || new Date().toISOString().slice(0, 10);
  const logNow = () => App.state.userState?.learning || { events: [], attempts: [], minutes: 30 };
  const fraction = (n, total) => total ? `<b>${n}</b><span> / ${total}</span>` : '<b>—</b>';
  const names = Plan.dimensions;
  const pad = n => String(n).padStart(2, '0');
  const percent = (n, total) => total ? Math.round(n * 100 / total) : 0;

  function mountDesk(root, stages) {
    const log = logNow();
    const date = today();
    const level = App.state.userState?.diagnosticResult;
    const focus = Plan.nextFocus(log, date, level);
    const weak = focus.dimension;
    const lessons = stages.flatMap(st => (st.modules || []).flatMap(m => m.lessons || []));
    const recommended = lessons.find(l => l.lessonId === focus.lessonId && !l.completed) ||
      lessons.find(l => l.lessonId.startsWith('s' + (level?.recommendedStage || 0) + '_') && !l.completed) ||
      lessons.find(l => !l.completed) || lessons[0];
    const courseTarget = recommended ? { lessonId: recommended.lessonId, mode: 'apply' } : {};
    const tests = Object.values(App.state.userState?.checkpoints || {}).sort((a,b) => a.date.localeCompare(b.date));
    const lastTest = tests.at(-1);
    const daysSince = lastTest ? Math.max(0,Math.round((Date.parse(date)-Date.parse(lastTest.date))/86400000)) : 7;
    const testCall = tests.length === 8 ? '对照八套首答' : daysSince < 7 ? '查看本周解析' : '做一套新题';
    const testDetail = lastTest ? '上次答对 ' + lastTest.score + ' / 6 题' : '独立作答 · 建议 6 分钟';
    const nudge = focus.misses ? '近两周有 ' + focus.misses + ' 道相关错题' :
      weak ? '根据摸底结果推荐' : '任选一个易错点';
    const targetLabel = weak ? '巩固' + focus.label : '辨析同义改写';
    const { report, rows } = Plan.schedule(log, date, App.state.overview?.stats?.dueReviewsCount || 0);
    const completed = rows.filter(r => r.done).length;
    const next = rows.find(r => !r.done);
    const first = next || { title: '今天的计划已完成', hint: '可以回看练习记录，或选一道错题再试一次。', target: ['practice', { mode: 'review' }] };
    const [year, month, day] = date.split('-');
    const max = Math.max(...report.perDay.map(d => d.count + d.outputs), 1);
    const days = report.perDay.filter(d => d.count || d.outputs).length;
    const week = report.perDay.map(d => {
      const n = d.count + d.outputs;
      return `<div class="learn-bar ${d.key === date ? 'is-today' : ''}" title="${d.key} · 作答 ${d.count} 题，表达练习 ${d.outputs} 次">
        <span>${n || ''}</span><div><i style="height:${Math.max(3, percent(n, max))}%"></i></div><span>${d.key === date ? '今' : d.label}</span>
      </div>`;
    }).join('');
    const reviewing = next?.target[1]?.reviewId;
    const heading = reviewing ? '先回到上次的错题' : !next ? first.title : weak && first.target[0] === 'practice'
      ? '从' + names[weak] + '开始' : first.title;
    root.innerHTML = `
      <div class="learn-heading">
        <div>
          <p class="learn-kicker">${year} / ${month} / ${day} <span>·</span> DAILY PRACTICE</p>
          <h1>今日学习</h1>
        </div>
        <div class="learn-minutes" role="group" aria-label="今天可用的时间">
          ${[15, 30, 60].map(m => `<button type="button" aria-pressed="${log.minutes === m}" data-minute="${m}">${m} 分钟</button>`).join('')}
        </div>
      </div>
      <div class="learn-desk">
        <section class="learn-plan">
          <div class="learn-intro">
            <div>
              <p class="learn-kicker">${next ? '下一步' : '今日回顾'} <span>·</span> 已完成 ${completed} / ${rows.length} 项</p>
              <h2>${esc(heading)}</h2>
              <p>${esc(first.hint)}</p>
            </div>
            <button type="button" class="btn btn-primary btn-lg" data-start>${next ? (reviewing ? '开始复测' : '开始练习') : '查看记录'} ${icon('arrow')}</button>
          </div>
          <div class="learn-list">
            ${rows.map((row, i) => `<button class="learn-line ${row.done ? 'is-done' : ''}" type="button" data-step="${i}">
              <span class="learn-number">${row.done ? icon('check') : pad(i + 1)}</span>
              <span><strong>${esc(row.title)}</strong>${row.done ? '<small>已完成</small>' : ''}</span>
              <span class="learn-count">${esc(row.count)}</span>${icon('arrow')}
            </button>`).join('')}
          </div>
          <p class="learn-foot">按可用时间安排练习，完成后自动记录。<button type="button" class="learn-link" data-report>${level ? '查看摸底报告' : '先做入学摸底'}</button></p>
        </section>
        <section class="learn-report">
          <div class="learn-row"><h2>近 7 天</h2><span>练习 ${days} 天</span></div>
          <div class="learn-week" aria-label="按日统计客观题作答和口写次数">${week}</div>
          <p class="learn-note">每天的答题数与口写练习次数之和</p>
          <div class="learn-stats">
            <div>新题首答正确<strong>${fraction(report.firstHits, report.first)}</strong></div>
            <div>到期复测正确<strong>${fraction(report.delayedHits, report.delayed)}</strong></div>
          </div>
          <button class="learn-link learn-history" type="button" data-history>
            错题与练习记录 <span>${report.due.length ? report.due.length + ' 题到期' : report.later.length ? report.later.length + ' 题待复测' : ''} ${icon('arrow')}</span>
          </button>
        </section>
      </div>
      <section class="desk-more" aria-label="延伸练习">
        <button type="button" data-lesson><small>课堂表达 · 3 分钟</small><strong>${esc(recommended?.title?.replace(/^第\d+课[：:]\s*/, '') || '继续课程')}</strong>${icon('arrow')}</button>
        <button type="button" data-skill><small>${esc(nudge)}</small><strong>${esc(targetLabel)}</strong>${icon('arrow')}</button>
        <button type="button" data-bench><small>${esc(testDetail)}</small><strong>周测 · ${esc(testCall)}</strong>${icon('arrow')}</button>
      </section>`;
    root.querySelector('[data-lesson]').onclick = () => App.navigate('curriculum', courseTarget);
    root.querySelector('[data-skill]').onclick = () => weak ? App.navigate('practice', { dimension: weak }) : App.navigate('vocab', { tab:'synonyms', mode:'quiz' });
    root.querySelector('[data-bench]').onclick = () => App.navigate('checkpoints');
    root.querySelector('[data-start]').onclick = () => go(first.target);
    root.querySelector('[data-report]').onclick = () => App.navigate('diagnostic');
    root.querySelector('[data-history]').onclick = () => App.navigate('practice', { mode: 'review' });
    root.querySelectorAll('[data-step]').forEach(b => b.onclick = () => go(rows[Number(b.dataset.step)].target));
    root.querySelectorAll('[data-minute]').forEach(b => b.onclick = async function () {
      if (Number(b.dataset.minute) === log.minutes) return;
      const owner = App.state.profileVersion;
      root.querySelectorAll('[data-minute]').forEach(el => { el.disabled = true; });
      try {
        const res = await App.apiPost('/api/user/practice', { action: 'minutes', minutes: Number(b.dataset.minute) });
        if (App.state.profileVersion !== owner || !root.isConnected) return;
        App.state.userState.learning = res.learning;
        mountDesk(root, stages);
      } catch (e) {
        App.toast('未能更新计划，' + e.message, 'warning');
        root.querySelectorAll('[data-minute]').forEach(el => { el.disabled = false; });
      }
    });
  }

  function reviewPage(container) {
    const log = logNow();
    const date = today();
    const report = Plan.stats(log, date);
    const { due, later, events, transfer, outputs } = report;
    const upcoming = due.concat(later);
    const firstTransfer = transfer.filter(item => item.firstCorrect).length;
    const activeSkills = Object.entries(Plan.skills).filter(([s]) => events.some(e => e.skill === s));
    const revised = outputs.filter(e => e.retry).length;
    const metrics = [
      ['新题首答正确', fraction(report.firstHits, report.first), '仅计每道客观题首次独立作答。'],
      ['换语境首答正确', fraction(firstTransfer, transfer.length), '仅统计短练习的第二个语境。'],
      ['到期复测正确', fraction(report.delayedHits, report.delayed), '同日订正不计入。通过三轮的题有 ' + report.retained + ' 道。'],
      ['口写再次练习', fraction(revised, outputs.length), '记录改稿和二次表达，不折算分数。']
    ];
    container.innerHTML = `
      <div class="learn-heading">
        <div><p class="learn-kicker">PRACTICE LOG</p><h1>错题与练习记录</h1></div>
        <button type="button" class="btn btn-secondary" data-desk>${icon('back')} 今日学习</button>
      </div>
      <div class="learn-facts">${metrics.map(([title, value, note]) => `<div><p>${title} · 近 7 天</p><strong>${value}</strong><small>${note}</small></div>`).join('')}</div>
      <section class="learn-panel">
        <div class="learn-row"><h2>复测清单</h2><span>${due.length} 题到期 · ${later.length} 题已安排</span></div>
        <p class="learn-note">答错后隔天再试。到期答对后依次间隔 3 天、7 天再测。提前练习不会缩短间隔，词卡按自己的计划复习。</p>
        <div class="learn-row learn-filter">
          <label>专项 <select aria-label="筛选练习" class="input" id="learn-filter"><option value="">全部</option>
            ${Object.entries(Plan.skills).filter(([s]) => upcoming.some(row => row.skill === s)).map(([s,name]) => `<option value="${s}">${name}</option>`).join('')}
          </select></label>
          <button type="button" class="learn-link" data-fsrs>复习到期词卡 ${icon('arrow')}</button>
        </div>
        <div id="learn-due" aria-live="polite"></div>
      </section>
      <section class="learn-panel">
        <div class="learn-row"><h2>七日练习明细</h2><span>按专项统计</span></div>
        ${activeSkills.map(([s,name]) => {
          const subset = events.filter(e => e.skill === s);
          const sum = k => subset.reduce((n,e) => n + (e[k] || 0), 0);
          const output = ['writing', 'speaking', 'application'].includes(s);
          const last = subset.at(-1);
          const summary = s === 'application' ? subset.length + ' 次对照改写 · ' + sum('words') + ' 词' : output ? subset.length + ' 次练习 · ' + subset.filter(e => e.retry).length + ' 次再练'
            : s === 'vocab' ? '拼写与听写答对 ' + sum('hits') + ' / ' + sum('total')
            : '首答正确 ' + sum('firstHits') + ' / ' + sum('first') + ' · 共作答 ' + sum('total') + ' 题次';
          return `<div class="learn-history-row"><strong>${name}</strong><div>${esc(summary)}${last.focus ? '<small>' + esc(last.focus) + '</small>' : ''}</div>
            ${output ? '<button type="button" class="learn-link" data-output="' + s + '">继续练习</button>' : '<small>' + esc(last.date.slice(5)) + '</small>'}</div>`;
        }).join('') || '<p class="learn-note">还没有作答记录。完成一组短练习后，这里会显示结果。</p>'}
        <p class="learn-note">依据最近 400 条练习记录统计。反复练习不增加新题数。这些指标只反映本站练习表现。</p>
      </section>
      <button class="btn btn-primary" type="button" data-mix>开始新一组短练习 ${icon('arrow')}</button>`;
    container.querySelector('[data-desk]').onclick = () => App.navigate('dashboard');
    container.querySelector('[data-mix]').onclick = () => App.navigate('practice');
    container.querySelector('[data-fsrs]').onclick = () => App.navigate('vocab', { tab: 'fsrs', bookId: '_all' });
    container.querySelectorAll('[data-output]').forEach(btn => btn.onclick = () => {
      const latest = events.filter(e => e.skill === btn.dataset.output).at(-1);
      if (latest.skill === 'application') return App.navigate('curriculum', { lessonId: latest.unitId, mode: 'apply' });
      App.navigate(latest.skill, { unitId: latest.unitId, tag: latest.tag });
    });
    const filter = container.querySelector('#learn-filter');
    const box = container.querySelector('#learn-due');
    function showQueue(limit = 10) {
      const rows = upcoming.filter(row => !filter.value || row.skill === filter.value);
      box.innerHTML = rows.slice(0,limit).map((row, i) => {
        const late = row.due <= date;
        const unit = row.unitId.match(/_(\d+)$/)?.[1];
        const label = Plan.skills[row.skill] + (row.skill === 'checkpoint' ? ' ' + row.unitId : unit ? ' ' + unit : '') + ' · ' + (names[row.tag] || row.tag || '练习');
        const nth = row.id.match(/(?:_q|_)(\d+)$/)?.[1];
        return `<div class="learn-history-row">
          <strong class="${late ? 'learn-now' : ''}">${late ? '已到期' : esc(row.due.slice(5))}</strong>
          <div>${esc(label)}${nth && row.skill !== 'sentence' ? ' · 第 ' + Number(nth) + ' 题' : ''}
            <small>错于 ${esc(row.lastMiss)} · 已通过 ${row.step} / 3 轮</small></div>
          <button class="btn ${late ? 'btn-primary' : 'btn-secondary'} btn-sm" type="button" data-review="${i}">${late ? '复测' : '提前练'}</button></div>`;
      }).join('') || '<p class="learn-note">目前没有待复测的错题。试试在新语境里用英语。</p>';
      if (limit < rows.length) {
        box.insertAdjacentHTML('beforeend', '<button class="learn-link" type="button" data-more>再看 10 道</button>');
        box.querySelector('[data-more]').onclick = () => showQueue(limit + 10);
      }
      box.querySelectorAll('[data-review]').forEach(b => b.onclick = () => go(Plan.reviewLink(rows[Number(b.dataset.review)])));
    }
    filter.onchange = () => showQueue();
    showQueue();
  }

  const normal = value => String(value || '').toLowerCase().normalize('NFKC')
    .replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ').replace(/[.?!]+$/, '');
  const tfng = ['True', 'False', 'Not Given'];

  function makeTask(set, q, stage) {
    const logical = set.dimension === 'reading_logic';
    return {
      id: q.id, skill: 'drill', unitId: 'foundation', tag: set.tag, prompt: q.prompt,
      cue: q.cue, options: logical ? tfng : null, answers: q.answers, why: q.why, rule: set.rule,
      stage, dimension: set.dimension, audio: q.prompt.replace('___', q.answers[0])
    };
  }

  async function singleTask(params) {
    if (!['lesson','diagnostic','drill','checkpoint'].includes(params.skill)) return null;
    const item = logNow().attempts.find(r => r.skill === params.skill &&
      r.unitId === params.unitId && r.id === params.reviewId);
    if (!item) return null;
    if (params.skill === 'checkpoint') {
      const paper = await App.apiGet('/api/user/checkpoints?id=' + encodeURIComponent(item.unitId));
      const raw = paper.tasks.find(q => q.id === item.id);
      if (!raw?.answer) return null;
      return {
        ...item, prompt: paper.passage, cue: raw.prompt,
        options: raw.options, answers: [raw.answer, ...(raw.accept || [])],
        why: raw.why, stage: '周测复习', rule: raw.evidence
      };
    }
    if (params.skill === 'drill') {
      const { sets } = await App.apiGet('/api/labs/practice-sets');
      const set = sets.find(s => s.tasks.some(t => t.id === item.id));
      return set && makeTask(set, set.tasks.find(t => t.id === item.id), '错题复测');
    }
    let raw;
    let lesson;
    if (params.skill === 'lesson') {
      const stage = item.unitId.match(/^s(\d+)_/)?.[1];
      if (!stage) return null;
      const source = await App.apiGet('/api/curriculum/stage/' + stage);
      lesson = source.modules.flatMap(m => m.lessons).find(l => l.lessonId === item.unitId);
      raw = lesson?.quiz?.find(q => (q.qId || q.id) === item.id);
    } else {
      const source = await App.apiGet('/api/labs/diagnostic');
      raw = source.questions.find(q => q.id === item.id);
    }
    if (!raw) return null;
    return {
      skill: item.skill, unitId: item.unitId, id: item.id, tag: item.tag,
      prompt: raw.question, options: raw.options, answers: [raw.options[raw.answerIndex]],
      why: raw.explanation || raw.explanationZh, stage: '错题复测',
      rule: lesson ? lesson.title : '', cue: '选出最合适的一项。'
    };
  }

  function renderQuestionSeries(container, tasks, review, batch = '') {
    let cursor = 0;
    let disposed = false;
    const results = [];
    App.registerCleanup(() => { disposed = true; App.stopSpeaking(); });
    const leave = () => App.navigate('practice', { mode: 'review' });
    function draw() {
      if (disposed) return;
      App.stopSpeaking();
      const current = tasks[cursor];
      const previous = logNow().attempts.find(a => a.id === current.id && a.skill === current.skill && a.unitId === current.unitId);
      const heading = review ? '错题复测' : '换个语境再试一次';
      const options = current.options;
      const cue = current.cue || '';
      const text = esc(current.prompt).replace('___', '<span class="learn-blank" aria-label="填空处"></span>');
      container.innerHTML = `
        <div class="learn-heading">
          <div><p class="learn-kicker">ACTIVE RECALL</p><h1>${heading}</h1></div>
          <button class="btn btn-secondary" type="button" data-log>练习记录</button>
        </div>
        <section class="learn-exercise" aria-label="练习区">
          <div class="learn-row"><span class="learn-kicker">${esc(current.stage)} · ${esc(names[current.dimension] || Plan.skills[current.skill])}</span><span>${cursor + 1} / ${tasks.length}</span></div>
          <div class="learn-progress"><i style="width:${percent(cursor, tasks.length)}%"></i></div>
          <div class="learn-body">
            ${review && previous?.due > today() ? '<p class="learn-note">提前练习。答对后仍按原计划复测。</p>' : ''}
            <p class="learn-prompt" lang="en">${text}</p>
            <p class="learn-cue">${esc(cue)}</p>
            <form id="learn-form" class="no-lookup">
            ${options
              ? '<div class="learn-options">' + options.map((o,i) => `<label class="learn-option"><input type="radio" name="choice" value="${i}"><span>${esc(o)}</span></label>`).join('') + '</div>'
              : '<label for="learn-answer" class="learn-note">英文答案</label><input id="learn-answer" class="input" type="text" lang="en" autocomplete="off" autocapitalize="off" maxlength="120" spellcheck="false" placeholder="输入单词或短语">'}
              <div class="learn-actions">
                <button type="submit" class="btn btn-primary">核对答案 ${icon('arrow')}</button>
                <button type="button" class="btn btn-ghost" data-skip>想不起来</button>
              </div>
            </form>
            <div role="status" id="learn-feedback" aria-live="polite"></div>
          </div>
        </section>`;
      const form = container.querySelector('#learn-form');
      const field = form.querySelector('#learn-answer');
      const panel = container.querySelector('#learn-feedback');
      container.querySelector('[data-log]').onclick = leave;
      const started = Date.now();
      let locked = false;
      async function grade(skip) {
        if (locked || disposed) return;
        const answer = skip ? '' : options ? options[form.querySelector('input:checked')?.value] : field.value.trim();
        if (!answer && !skip) {
          App.toast('请先作答，或选「想不起来」加入复测。', 'warning');
          (field || form.querySelector('input')).focus();
          return;
        }
        locked = true;
        const correct = !skip && current.answers.some(a => normal(a) === normal(answer));
        const payload = {
          skill: current.skill, unitId: current.unitId, retry: review, review, batch, seconds: Math.round((Date.now() - started) / 1000),
          items: [{ id: current.id, tag: current.tag, dimension: current.dimension, correct }]
        };
        results.push({ correct, current });
        form.querySelectorAll('input,button').forEach(el => el.disabled = true);
        form.querySelector('.learn-actions').hidden = true;
        const correctText = current.answers.join(' / ');
        const line = current.prompt.includes('___') ? current.audio : null;
        const match = answer && normal(answer) === normal(current.answers[0]) ? answer : current.answers[0];
        panel.innerHTML = `
          <div class="learn-feedback ${correct ? 'is-right' : ''}">
            <div class="learn-row"><h2>${correct ? '答对了' : '再看一遍'} · ${esc(current.tag && Object.hasOwn(names,current.tag) ? names[current.tag] : current.tag)}</h2>
              ${current.audio ? `<button type="button" class="btn btn-secondary btn-sm" data-audio>${icon('speak')} 跟读</button>` : ''}
            </div>
            <p><strong>${correct ? '答案' : '参考答案'}</strong>　${esc(correctText)}</p>
            ${line ? '<p class="learn-example" lang="en">' + esc(current.prompt.replace('___', match)) + '</p>' : ''}
            <p>${esc(current.why || '')}</p>
            ${current.rule ? '<p class="learn-rule">' + esc(current.rule) + '</p>' : ''}
          </div>
          <div class="learn-actions"><button class="btn btn-primary" type="button" data-next>${cursor + 1 === tasks.length ? '查看本轮结果' : '下一题'} ${icon('arrow')}</button>
          <span class="learn-note" data-save>记录中…</span></div>`;
        const speaker = panel.querySelector('[data-audio]');
        if (speaker) speaker.onclick = () => App.speak(current.audio);
        const next = panel.querySelector('[data-next]');
        const pending = App.recordPractice(payload);
        next.onclick = async () => {
          next.disabled = true;
          await pending;
          if (disposed) return;
          cursor++;
          if (cursor === tasks.length) finish();
          else draw();
        };
        next.focus({preventScroll:true});
        panel.scrollIntoView({block: 'nearest'});
        const saved = await pending;
        if (disposed) return;
        const due = saved?.attempts.find(a => a.id === current.id && a.skill === current.skill && a.unitId === current.unitId)?.due;
        panel.querySelector('[data-save]').textContent = saved ? (due ? '下次复测 ' + due : '已记录') : '未同步';
        if (results[cursor]) results[cursor].saved = !!saved;
      }
      form.onsubmit = ev => { ev.preventDefault(); grade(false); };
      form.querySelector('[data-skip]').onclick = () => grade(true);
      window.scrollTo(0,0);
      if (field && window.matchMedia('(pointer:fine)').matches) field.focus({preventScroll:true});
    }
    function finish() {
      App.stopSpeaking();
      const hits = results.filter(r => r.correct).length;
      const newContext = results.filter(r => r.current.stage === '换语境');
      const errors = results.filter(r => !r.correct);
      const weak = [...new Set(errors.map(r => r.current.tag))];
      const due = Plan.stats(logNow(), today()).due;
      const failed = results.some(r => !r.saved);
      container.innerHTML = `
        <section class="learn-exercise learn-summary">
          <p class="learn-kicker">SESSION REVIEW</p>
          <h1>本轮答对 ${hits} / ${results.length} 题</h1>
          ${newContext.length ? `<p>换语境的 ${newContext.length} 道题，答对了 ${newContext.filter(r => r.correct).length} 道。</p>` : ''}
          <p>${weak.length ? '重点回顾' + weak.map(t => '「' + esc(Object.hasOwn(names,t) ? names[t] : t) + '」').join('、') + '。' : '合上答案，用自己的经历再造一个句子。'}</p>
          <p class="learn-note">${failed ? '部分记录未同步，请检查网络。' : errors.length ? '错题已安排在明天复测。' : '本轮已记录。'}</p>
          ${errors.map(({current:q}) => `<div class="learn-recap"><p>${esc(q.prompt)}</p><strong>${esc(q.answers[0])}</strong> · ${esc(q.why)}</div>`).join('')}
          <div class="learn-actions">
            <button class="btn btn-primary" data-finish type="button">${due.length ? '下一道到期题' : '回到今日学习'} ${icon('arrow')}</button>
            <button class="btn btn-secondary" data-log type="button">查看复测安排</button>
            ${!review ? '<button type="button" class="learn-link" data-again>再练一组</button>' : ''}
          </div>
        </section>`;
      container.querySelector('[data-finish]').onclick = () => due.length ? go(Plan.reviewLink(due[0])) : App.navigate('dashboard');
      container.querySelector('[data-log]').onclick = leave;
      const more = container.querySelector('[data-again]');
      if (more) more.onclick = () => App.navigate('practice', { mode: 'mix' });
      window.scrollTo(0,0);
    }
    draw();
  }

  window.Views.renderPractice = async function (container, params = {}) {
    let cancelled = false;
    App.registerCleanup(() => { cancelled = true; });
    container.innerHTML = '<div class="initial-loading">正在准备练习…</div>';
    await App.refreshOverview();
    if (cancelled) return;
    if (params.mode === 'review') {
      if (!params.reviewId) return reviewPage(container);
      const question = await singleTask(params);
      if (cancelled) return;
      if (question) renderQuestionSeries(container, [question], true);
      else reviewPage(container);
      return;
    }
    const { sets } = await App.apiGet('/api/labs/practice-sets');
    if (cancelled) return;
    const preferred = Object.hasOwn(names, params.dimension) ? params.dimension : Plan.nextFocus(logNow(), today(), App.state.userState?.diagnosticResult, sets).dimension;
    const { chosen, done } = Plan.planDrill(sets, logNow(), today(), preferred, Object.hasOwn(names, params.dimension));
    const tasks = [0,1].flatMap(i => chosen.map(set => makeTask(set, set.tasks[i], i ? '换语境' : '独立作答')))
      .filter(task => !done.has(task.id));
    renderQuestionSeries(container, tasks, false, chosen.map(set => set.id).join('.'));
  };
  window.LearningDesk = { mountDesk };
})();
