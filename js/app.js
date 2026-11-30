'use strict';
(() => {
  const data = SAMPLE;
  const screen = document.body.dataset.screen;
  const find = id => document.getElementById(id);
  const num = n => n.toLocaleString('en-US');
  const money = n => '₹' + num(n);
  const lakh = (n, digits = 2) => '₹' + Number((n / 100000).toFixed(digits)) + ' lakh';
  const sum = list => list.reduce((a,b) => a + b, 0);
  const spend = sum(data.layers.map(row => row[1]));
  const savings = sum(data.plan.map(row => row[3]));
  const recommended = spend - savings;
  const annual = lakh(savings * data.annualMonths);
  const increase = Math.round((spend / data.priorSpend - 1) * 100);
  const replayCount = sum(data.risk.counts);
  const worst = lakh(recommended * (1 + data.risk.over / 100), 1);
  const sitePath = new URL('../', document.querySelector('script[src$="app.js"]').src).pathname;
  const key = 'ascend:' + sitePath;
  const localFile = location.protocol === 'file:';
  // Some browsers isolate file storage per HTML document. Keep same-tab
  // navigation working in that case. Only demo settings travel between pages.
  function readState() {
    try {
      if (localFile && window.name.startsWith(key + '|')) {
        return JSON.parse(window.name.slice(key.length + 1));
      }
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch { return {}; }
  }
  let state = readState();
  function save(patch) {
    state = {...state, ...patch};
    const json = JSON.stringify(state);
    if (localFile) window.name = key + '|' + json;
    try { localStorage.setItem(key,json); } catch { /* Storage may be disabled. */ }
  }
  if (localFile) save({});
  const budget = state.budget ?? data.budget;
  const workspace = state.workspace ?? data.workspace;
  const values = {...data, budget: money(budget), workspace, period: data.month + ' ' + data.year,
    replays:num(replayCount), starter:money(data.starter), team:money(data.team)};
  document.querySelectorAll('[data-value]').forEach(el => el.textContent = values[el.dataset.value]);
  document.querySelectorAll('[data-input]').forEach(el => el.value = values[el.dataset.input]);
  const password = document.querySelector('[data-password]');
  if (password) password.value = 'x'.repeat(data.minimumPassword);
  const hint = document.querySelector('[data-password-hint]');
  if (hint) hint.placeholder = 'At least ' + data.minimumPassword + ' characters';

  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  const tag = (label, tone = '') => node('span', label, 'tag ' + tone);
  function row(label, value) {
    const el = node('div', undefined, 'line');
    el.append(node('span',label),value);
    return el;
  }
  const menu = document.querySelector('.menu');
  if (menu) menu.onclick = () => {
    const open = document.querySelector('aside').classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  };

  const riskText = '1 in ' + data.risk.oneIn;
  const spendMetric = ['Total AI spend',money(spend),'▲ ' + increase + '% vs ' + data.previous,'red'];
  const riskMetric = ['Bad-month risk',riskText,'months run over plan','amber'];
  const savingsMetric = ['Potential savings',annual,'per year','green'];
  const ticketMetric = ['Cost per ticket',money(data.ticketCost),data.history + '-month trend'];
  const delta = spend - budget;
  const budgetMetric = ['Monthly budget',money(budget),delta ? money(Math.abs(delta)) + (delta > 0 ? ' over' : ' under') : 'On budget', delta > 0 ? 'amber' : ''];
  const metrics = {
    home:[spendMetric,ticketMetric,savingsMetric,riskMetric],
    overview:[spendMetric,budgetMetric,ticketMetric,savingsMetric,riskMetric],
    'recommended-plan':[['Now',lakh(spend),'per month'],['Recommended',lakh(recommended),'per month','green'],
      ['Saving',annual,'per year','green'],['Quality change','None','tested on ' + num(data.tested) + ' tickets','blue']],
    'risk-view':[riskMetric,['Plan',lakh(recommended),'per month'],[data.risk.over + '% over plan',worst,'worst typical month','red'],
      ['Safety cushion',lakh(data.risk.cushion),'covers ' + (data.risk.oneIn - 1) + ' in ' + data.risk.oneIn + ' months','blue']]
  };
  if (find('metrics')) {
    for (const [label,value,note,tone] of metrics[screen]) {
      const metric = node('div',undefined,'metric');
      metric.append(node('div',label,'metric-label'),node('div',value,'metric-value'),tag(note,tone));
      find('metrics').append(metric);
    }
  }
  if (screen === 'overview') {
    for (const [label,amount] of data.layers) {
      const bar = node('span',undefined,'track');
      const fill = node('i');
      fill.style.width = amount / spend * 100 + '%';
      bar.append(fill);
      const line = row(label,bar);
      line.append(node('span','₹' + (amount / 100000).toFixed(1) + ' lakh'));
      find('layers').append(line);
    }
    for (const [label,change] of data.changes) {
      const percent = label === 'Ticket volume';
      const value = percent ? change + '%' : money(Math.abs(change));
      find('changes').append(row(label,tag((change < 0 ? '▼ ' : '▲ ') + value, percent ? '' : change < 0 ? 'green' : 'red')));
    }
  }
  function table(headers,rows) {
    const el = find('records');
    el.replaceChildren();
    const tr = el.createTHead().insertRow();
    headers.forEach(label => { const th = node('th',label); th.scope = 'col'; tr.append(th); });
    const body = el.createTBody();
    for (const values of rows) {
      const line = body.insertRow();
      values.forEach(value => line.insertCell().textContent = value);
    }
  }
  if (screen === 'recommended-plan') {
    table(['Layer','Now','Recommended','Saving / month'],data.plan.map(([label,now,plan,amount]) => [label,now,plan,amount ? money(amount) : '–']));
    const apply = find('apply');
    if (state.applied) apply.textContent = 'Applied';
    apply.onclick = () => { save({applied:true}); apply.textContent = 'Applied'; };
  }
  if (screen === 'risk-view') {
    const peak = Math.max(...data.risk.counts);
    data.risk.counts.forEach((count,index) => {
      const bar = node('i',undefined,data.risk.colors[index]);
      bar.title = num(count) + ' months';
      bar.style.height = count / peak * 100 + '%';
      find('histogram').append(bar);
    });
    find('histogram').setAttribute('role','img');
    find('histogram').setAttribute('aria-label','Replayed months by spend, low to high: ' + data.risk.counts.join(', '));
    [lakh(data.risk.minimum),lakh(recommended) + ' plan',worst].forEach(label => find('axis').append(node('span',label)));
  }
  if (find('export')) find('export').onclick = () => {
    const rows = screen === 'overview'
      ? [['Metric','Value'],...metrics.overview.map(m => m.slice(0,2)),[],['Layer','Cost'],...data.layers]
      : [['Metric','Value'],...metrics['risk-view'].map(m => m.slice(0,2)),[],['Spend bin','Months'],...data.risk.counts.map((n,i) => [i+1,n])];
    const csv = rows.map(r => r.map(x => '"' + String(x).replaceAll('"','""') + '"').join(',')).join('\r\n');
    const href = URL.createObjectURL(new Blob(['\uFEFF' + csv],{type:'text/csv;charset=utf-8'}));
    const a = node('a'); a.href = href; a.download = 'ascend-' + screen + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(href),1000);
  };

  if (screen === 'price-records') {
    const dollar = n => n == null ? '–' : '$' + (n > 0 && n < 1 ? n.toFixed(2) : n);
    const render = () => table(['Model','In','Out','Checked'],[...data.prices,...(state.records || [])].map(([m,i,o,date]) => [m,dollar(i),dollar(o),date]));
    render();
    const dialog = document.querySelector('dialog');
    find('add').onclick = () => dialog.showModal();
    find('cancel').onclick = () => dialog.close();
    find('record-form').onsubmit = event => {
      event.preventDefault();
      const date = new Date(find('checked').value + 'T12:00:00');
      const record = [find('model').value.trim(),Number(find('in-price').value),find('out-price').value === '' ? null : Number(find('out-price').value),date.toLocaleDateString('en-US',{month:'short',day:'numeric'})];
      save({records:[...(state.records || []),record]}); render(); dialog.close(); event.target.reset();
    };
  }
  if (find('budget')) {
    const input = find('budget');
    input.value = money(budget);
    input.oninput = () => input.setCustomValidity('');
    function readBudget() {
      const raw = input.value.trim().replace(/^₹\s*/, '').replaceAll(',','');
      const n = Number(raw);
      if (!/^\d+(\.\d{1,2})?$/.test(raw) || !Number.isSafeInteger(Math.round(n * 100))) {
        input.setCustomValidity('Enter a valid monthly budget.'); input.reportValidity(); return null;
      }
      return n;
    }
    if (screen === 'settings') {
      find('workspace').value = workspace;
      find('alert').value = state.alert ?? data.alert + '% of budget';
      find('settings').onsubmit = event => {
        event.preventDefault();
        const n = readBudget();
        if (n === null) return;
        const name = find('workspace').value.trim();
        if (!name) { find('workspace').focus(); return; }
        save({budget:n,workspace:name,alert:find('alert').value.trim()});
        input.value = money(n);
        document.querySelector('[data-value="workspace"]').textContent = name;
        find('status').textContent = 'Saved';
      };
      find('delete').onclick = () => {
        if (!confirm('Delete this local workspace and restore the sample data?')) return;
        state = {}; save({}); location.reload();
      };
    } else {
      for (let i = 0; i < data.onboardingSteps; i++) find('steps').append(node('i',undefined,i < data.onboardingStep ? 'done' : ''));
      find('csv').onchange = event => find('filename').textContent = event.target.files[0]?.name || 'Recommended';
      document.querySelectorAll('[data-connect]').forEach(button => button.onclick = () => {
        const pressed = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed',String(pressed)); button.lastElementChild.textContent = pressed ? 'Selected' : 'Connect';
      });
      find('onboarding').onsubmit = event => {
        event.preventDefault(); const n = readBudget();
        if (n !== null) { save({budget:n}); location.assign(event.target.action); }
      };
    }
  }
  if (screen === 'ask-the-analyst') {
    const forecast = recommended * (1 + data.growth / 100);
    const questions = [
      {question:'Why did spend go up in ' + data.month + '?', match:/why|increase|went up|go up|rose/i,
       title:'Spend rose ' + lakh(spend - data.priorSpend) + ', ' + increase + '%',
       rows:[['Answering model change',data.changes[0][1]],data.changes[1],['More tickets',data.ticketIncrease]],
       tags:[['Spend data, ' + data.month.slice(0,3)],['Price records']]},
      {question:'What if volume grows ' + data.growth + '%?',match:/volume|growth|grows/i,
       title:'About ' + lakh(forecast) + ' a month on the recommended plan',
       tags:[[(forecast > budget ? 'Over' : 'Within') + ' the ' + lakh(budget) + ' budget', forecast > budget ? 'amber' : '']]},
      {question:'How much can we save?',match:/sav(e|ing)|cheaper|recommend/i,
       title:'The recommended plan saves ' + money(savings) + ' per month.', tags:[[annual + ' per year','green']]}
    ];
    function answer(el, item) {
      el.append(node('h3',item.title));
      (item.rows || []).forEach(([label,value]) => el.append(row(label,node('span',money(value)))));
      (item.tags || []).forEach(([label,tone]) => el.append(tag(label,tone),' '));
    }
    function exchange(question,item,delayed) {
      const reply = node('div',undefined,'answer');
      find('messages').append(node('div',question,'question'),reply);
      if (delayed) setTimeout(() => { answer(reply,item); reply.scrollIntoView({block:'nearest'}); },400);
      else answer(reply,item);
    }
    questions.slice(0,2).forEach(item => exchange(item.question,item,false));
    find('chat-form').onsubmit = event => {
      event.preventDefault(); const input = find('question'); const q = input.value.trim();
      if (!q) return;
      const item = questions.find(item => item.match.test(q)) || {title:'The sample data covers the spend increase, volume growth and savings on the recommended plan.'};
      exchange(q,item,true); input.value = ''; input.focus();
    };
  }
})();
