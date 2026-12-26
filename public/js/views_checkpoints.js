(function () {
  'use strict';
  const { App, Views } = window;
  const esc = App.escapeHtml;
  const endpoint = '/api/user/checkpoints';
  const clock = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const dim = { '阅读判断':'reading_logic', '定位填空':'long_sentence', '同义改写':'paraphrase', '语法结构':'grammar', '词汇搭配':'vocabulary' };
  const drafts = new Map();
  let draftOwner = null;

  function index(container, forms) {
    const done = forms.filter(f => f.date);
    const next = forms.find(f => !f.date);
    const today = App.state.overview?.userSummary?.today;
    const last = done.slice().sort((a,b) => a.date.localeCompare(b.date)).at(-1);
    const gap = last ? Math.round((Date.parse(today) - Date.parse(last.date)) / 86400000) : 7;
    const notice = last && gap < 7 && next
      ? '距上套提交 ' + gap + ' 天。建议先练薄弱项，约 ' + (7 - gap) + ' 天后再换新卷。'
      : next ? '有新卷可做。先不查词，用相近的时间独立完成。' : '已完成全部八套。建议对照不同周的错题，先复习反复出现的题型。';
    container.innerHTML = `
      <div class="learn-heading">
        <div><p class="learn-kicker">WEEKLY CHECK</p><h1>每周小测</h1></div>
        <button type="button" class="btn btn-secondary" data-history>查看复测清单</button>
      </div>
      <section class="learn-panel">
        <div class="learn-row"><h2>换一篇没见过的短文</h2><span>已完成 ${done.length} / ${forms.length} 套</span></div>
        <p class="exam-info">每套 6 题，建议用时 6 分钟。先判断两条陈述，再完成定位、改写、语法和搭配。提交后才能看解析，首次成绩保留。</p>
        <p class="learn-note">${notice} 这些是原创英语练习，难度未经等值校准，不能据此推算雅思分数。</p>
        <div class="exam-list">
        ${forms.map(f => `
          <button type="button" class="exam-item ${f.id === next?.id ? 'is-next' : ''}" data-form="${f.id}">
            <strong>${f.id}</strong>
            <span>${esc(f.topic)}<small lang="en">${esc(f.title)}</small></span>
            <span>${f.date ? f.score + ' / 6<small>' + esc(f.date) + ' · ' + clock(f.seconds) + '</small>' : '未测'}</span>
            <span>${f.date ? '看解析' : '开始'} →</span>
          </button>`).join('')}
        </div>
      </section>
      <section id="benchmarks" aria-label="整卷和外部成绩"></section>`;
    window.Benchmarks.mount(container.querySelector('#benchmarks'));
    container.querySelector('[data-history]').onclick = () => App.navigate('practice', { mode: 'review' });
    container.querySelectorAll('[data-form]').forEach(b => b.onclick = () => App.navigate('checkpoints', { id:b.dataset.form }));
  }

  function label(q, i) {
    const hint = q.tag === '定位填空' ? ' · 从原文抄一个词' : i >= 4 ? ' · 独立应用' : '';
    return `<span class="exam-label">${i + 1}　${esc(q.tag)}${hint}</span>
            <span class="exam-question">${esc(q.prompt)}</span>`;
  }
  function showResult(container, paper) {
    const errors = paper.tasks.filter(q => !q.correct);
    const first = errors[0];
    const focus = first && dim[first.tag];
    const retained = log => log.attempts.filter(q => q.skill === 'checkpoint' && q.unitId === paper.id && q.due).length;
    const n = retained(App.state.userState?.learning || { attempts:[] });
    container.innerHTML = `
      <div class="learn-heading"><div><p class="learn-kicker">CHECK ${paper.id} · ${esc(paper.date)}</p>
        <h1>首次答对 ${paper.score} / 6 题</h1></div>
        <button type="button" class="btn btn-secondary" data-home>所有小测</button>
      </div>
      <section class="learn-panel">
        <div class="learn-row"><h2>${esc(paper.title)}</h2><span>用时 ${clock(paper.seconds)}</span></div>
        <p class="exam-reading" lang="en">${esc(paper.passage)}</p>
        <p class="exam-info">${first ? '先练「' + esc(first.tag) + '」。对照材料，试着解释自己的答案比原文多了或少了什么。' : '试着合上原文，用两句话概括短文，并保留其中一个限制条件。'}</p>
        <div class="learn-actions">
          <button type="button" class="btn btn-primary" data-next>${first ? '练习相近题型' : '继续今日学习'}</button>
          <button type="button" class="learn-link" data-history>${n ? n + ' 道题在复测清单中' : '复测清单'}</button>
        </div>
      </section>
      ${paper.tasks.map((q,i) => `
        <section class="learn-panel exam-review ${q.correct ? 'correct' : 'missed'}">
          ${label(q,i)}
          <p><strong>${q.correct ? '答对' : '待复习'}</strong>　你的答案　${esc(q.response === '?' ? '暂时不会' : q.response)}</p>
          ${q.correct ? '' : '<p>参考答案　<strong>' + esc([q.answer,...(q.accept || [])].join(' / ')) + '</strong></p>'}
          ${i < 4 ? '<blockquote lang="en">' + esc(q.evidence) + '</blockquote>' : ''}
          <p>${esc(q.why)}</p>
        </section>`).join('')}`;
    container.querySelector('[data-next]').onclick = () => focus ? App.navigate('practice', { dimension: focus }) : App.navigate('dashboard');
    container.querySelector('[data-home]').onclick = () => App.navigate('checkpoints');
    container.querySelector('[data-history]').onclick = () => App.navigate('practice', { mode:'review' });
    window.scrollTo(0, 0);
  }

  function run(container, paper) {
    const owner = App.state.profileVersion;
    if (draftOwner !== owner) { drafts.clear(); draftOwner = owner; }
    const key = (App.state.currentUser?.userKey || 'guest') + ':' + paper.id;
    const draft = drafts.get(key) || { answers: [], began:Date.now() };
    drafts.set(key, draft);
    let disposed = false;
    const elapsed = () => Math.max(0, Math.floor((Date.now() - draft.began) / 1000));
    const fields = paper.tasks.map((q,i) => {
      const choices = q.options ? q.options.map((option, k) => `
        <label class="learn-option"><input type="radio" name="answer-${i}" value="${k}" ${draft.answers[i] === option ? 'checked' : ''}>
        <span>${esc(option)}</span></label>`).join('') : '';
      return `<fieldset class="exam-task">
        <legend>${label(q,i)}</legend>
        ${q.options ? '<div class="learn-options">' + choices + '</div>' :
          '<input class="input" aria-label="第 ' + (i+1) + ' 题答案" lang="en" maxlength="100" placeholder="填写英文" spellcheck="false" autocomplete="off" autocapitalize="off" value="' +
          esc(draft.answers[i] === '?' ? '' : draft.answers[i] || '') + '">'}
        <label class="exam-skip"><input type="checkbox" ${draft.answers[i] === '?' ? 'checked' : ''}> 暂时不会</label>
      </fieldset>`;
    }).join('');
    container.innerHTML = `
      <div class="learn-heading">
        <div><p class="learn-kicker">CHECK ${paper.id} · 原创练习</p><h1>${esc(paper.topic)}</h1></div>
        <button class="btn btn-secondary" type="button" data-home>所有小测</button>
      </div>
      <div class="exam-work no-lookup">
        <section class="learn-panel exam-passage">
          <div class="learn-row"><h2 lang="en">${esc(paper.title)}</h2><span id="exam-clock">${clock(elapsed())}</span></div>
          <p class="exam-reading" lang="en">${esc(paper.passage)}</p>
          <p class="learn-note">前两题只根据原文判断。True 表示一致，False 表示矛盾，Not Given 表示信息不足。</p>
          <p class="learn-note">建议 6 分钟，超时仍可作答。离开本页计时继续，刷新会清除未交卷的内容。</p>
        </section>
        <form id="exam-form" class="learn-panel">
          ${fields}
          <div class="learn-row exam-controls">
            <span data-count></span>
            <button type="button" class="learn-link" data-read>回看原文</button>
            <button type="submit" class="btn btn-primary">提交首次答案</button>
          </div>
          <p class="learn-note" role="status"></p>
        </form>
      </div>`;
    const form = container.querySelector('#exam-form');
    const groups = [...form.querySelectorAll('fieldset')];
    const updateCount = () => { form.querySelector('[data-count]').textContent = '已答 ' + draft.answers.filter(Boolean).length + ' / 6'; };
    const tick = container.querySelector('#exam-clock');
    const timer = setInterval(() => { tick.textContent = '已用 ' + clock(elapsed()); }, 1000);
    App.registerCleanup(() => { disposed = true; clearInterval(timer); });
    groups.forEach((group, i) => {
      const skip = group.querySelector('input[type=checkbox]');
      const response = group.querySelector('.input');
      group.oninput = event => {
        if (event.target === skip && skip.checked) {
          group.querySelectorAll('input[type=radio]').forEach(radio => { radio.checked = false; });
          if (response) response.value = '';
          draft.answers[i] = '?';
        } else {
          skip.checked = false;
          const selected = group.querySelector('input:checked');
          draft.answers[i] = response ? response.value.trim() : selected ? paper.tasks[i].options[Number(selected.value)] : '';
        }
        updateCount();
      };
    });
    updateCount();
    container.querySelector('[data-home]').onclick = () => App.navigate('checkpoints');
    form.querySelector('[data-read]').onclick = () => container.querySelector('.exam-passage').scrollIntoView({block:'start'});
    form.onsubmit = async event => {
      event.preventDefault();
      const missing = groups.findIndex((_, i) => !draft.answers[i]);
      const msg = form.querySelector('[role=status]');
      if (missing >= 0) {
        msg.textContent = '第 ' + (missing + 1) + ' 题还没完成，拿不准可以选「暂时不会」。';
        groups[missing].querySelector('input').focus();
        App.toast(msg.textContent, 'warning');
        return;
      }
      const submit = form.querySelector('[type=submit]');
      if (submit.disabled) return;
      submit.disabled = true;
      groups.forEach(g => { g.disabled = true; });
      msg.textContent = '正在核对答案…';
      try {
        const result = await App.apiPost(endpoint, { id: paper.id, seconds: elapsed(), answers: draft.answers });
        clearInterval(timer);
        drafts.delete(key);
        if (owner !== App.state.profileVersion) return;
        await App.refreshOverview();
        if (!disposed && owner === App.state.profileVersion) showResult(container, result);
      } catch (err) {
        msg.textContent = err.message;
        groups.forEach(g => { g.disabled = false; });
        submit.disabled = false;
      }
    };
  }

  Views.renderCheckpoints = async (container, params = {}) => {
    let disposed = false;
    App.registerCleanup(() => { disposed = true; });
    container.innerHTML = '<div class="initial-loading">正在读取本周练习…</div>';
    const data = await App.apiGet(endpoint + (params.id ? '?id=' + encodeURIComponent(params.id) : ''));
    if (disposed) return;
    if (!params.id) return index(container, data.forms);
    if (data.date) showResult(container, data);
    else run(container, data);
  };
})();
