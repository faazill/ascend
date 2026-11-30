'use strict';
(() => {
  const data = WORKSPACE_DEFAULTS;
  const screen = document.body.dataset.screen;
  const find = id => document.getElementById(id);
  const num = n => n.toLocaleString('en-IN',{maximumFractionDigits:2});
  const money = n => '₹' + num(n);
  const lakh = (n, digits = 2) => (n >= 1e7 ? '₹' + num(Number((n / 1e7).toFixed(digits))) + ' crore' : n >= 1e5 ? '₹' + num(Number((n / 1e5).toFixed(digits))) + ' lakh' : money(n));
  const sum = list => list.reduce((a,b) => a + b, 0);
  const spend = sum(data.layers.map(row => row[1]));
  const savings = sum(data.plan.map(row => row[3]));
  const recommended = spend - savings;
  const annual = lakh(savings * data.annualMonths);
  const increase = Math.round((spend / data.priorSpend - 1) * 100);
  const replayCount = sum(data.risk.counts);
  const sitePath = new URL('../', document.querySelector('script[src$="app.js"]').src).pathname;
  const key = 'ascend:' + sitePath;
  const localFile = location.protocol === 'file:';
  // Some browsers isolate file storage per HTML document. Keep same-tab
  // navigation working across those pages.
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
    state = {...readState(), ...patch};
    const json = JSON.stringify(state);
    if (localFile) window.name = key + '|' + json;
    try { localStorage.setItem(key,json); } catch { /* Storage may be disabled. */ }
  }
  if (localFile) save({});
  if (typeof startReports === 'function') {
    window.addEventListener('pageshow', e => {if(e.persisted)location.reload();});
    if(screen!=='recommended-plan')window.addEventListener('storage', e => {
      if(e.key===key && e.oldValue!==e.newValue)location.reload();
    });
  }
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
  const metrics = {
    home:[spendMetric,ticketMetric,savingsMetric,riskMetric],
  };
  if (screen === 'home') {
    for (const [label,value,note,tone] of metrics.home) {
      const metric = node('div',undefined,'metric');
      metric.append(node('div',label,'metric-label'),node('div',value,'metric-value'),tag(note,tone));
      find('metrics').append(metric);
    }
  }
  if (typeof startReports === 'function') {
    startReports({screen,state,budget,save,money,lakh,num,tag,node,row,find}).catch(error => {
      const message = node('p',error.message);
      message.setAttribute('role','alert');
      document.querySelector('main').prepend(message);
    });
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
        if (!confirm('Delete this local workspace and restore the defaults?')) return;
        if (localFile) window.name = ""; try { localStorage.removeItem(key); } catch {} state = {}; location.reload();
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
      const item = questions.find(item => item.match.test(q)) || {title:'The available data covers the spend increase, volume growth and savings on the recommended plan.'};
      exchange(q,item,true); input.value = ''; input.focus();
    };
  }
})();
