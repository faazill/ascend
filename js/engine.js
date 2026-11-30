'use strict';
/*
 ASCEND recommendation engine (standalone, no UI, no dependencies).
 Node:     node engine.js [dataDir] [--seed N]
 Browser:  ASCEND_ENGINE.analyze(inputs, config)  (inputs = parsed data, see loadInputs)
 Only bills, usage numbers, outcome counts, setup and contracts go in. No customer text.
*/

const DEFAULTS = {
  qualityTolerance: 3,        // plan may lose up to this many quality points vs today (never below the task floor)
  easyUplift: 8,              // ASSUMPTION: easy queries score this many points higher than a model's headline score
  batchDiscount: 0.5,         // ASSUMPTION: API batch jobs cost half price
  cacheCapture: 0.7,          // ASSUMPTION: a cache catches 70% of repeat questions
  cacheInfraInr: 6000,        // ASSUMPTION: monthly cost to run a cache
  trimQualityPenalty: 1.5,    // ASSUMPTION: quality points lost by trimming context
  paybackMaxMonths: 6,        // moves that take longer than this to pay back are dropped
  weights: { cost: 0.40, quality: 0.35, risk: 0.10, effort: 0.15 },
  sigmaCommon: 0.25, sigmaTask: 0.20, // monthly volume swings used by the risk replay
  replayRuns: 20000,
  seed: 42,
  effortDays: { swap: 3, routeApi: 6, routeSelf: 9, cache: 4, trim: 4, batch: 3, seat: 1, tool: 2 }
};

// ---------- helpers ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/); const head = lines[0].split(',');
  return lines.slice(1).filter(Boolean).map(l => { const c = l.split(','); const o = {}; head.forEach((h, i) => o[h.trim()] = (c[i] === undefined ? '' : c[i].trim())); return o; });
}
function inr(n) {
  const neg = n < 0; n = Math.abs(Math.round(n));
  if (n >= 1e7) return (neg ? '-' : '') + '₹' + (n / 1e7).toFixed(2) + ' crore';
  if (n >= 1e5) return (neg ? '-' : '') + '₹' + (n / 1e5).toFixed(2) + ' lakh';
  let s = String(n), last = s.slice(-3), rest = s.slice(0, -3);
  if (rest) last = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last;
  return (neg ? '-' : '') + '₹' + last;
}
const isNum = x => typeof x === 'number' && isFinite(x);
const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);

function loadInputs(dir) {
  const fs = require('fs'), path = require('path');
  const rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
  return { pricesCsv: rd('prices.csv'), setup: JSON.parse(rd('company_setup.json')), bills: parseCSV(rd('bills.csv')), usage: parseCSV(rd('usage.csv')), outcomes: parseCSV(rd('outcomes.csv')) };
}

// ---------- prices ----------
function loadPrices(csv, warnings) {
  const P = {};
  (Array.isArray(csv) ? csv : parseCSV(csv)).forEach(r => {
    const row = { id: r.id, layer: r.layer, category: r.category, item: r.item, vendor: r.vendor, unit: r.unit, price: parseFloat(r.price_inr), out: parseFloat(r.out_inr), quality: parseFloat(r.quality), confidence: r.confidence };
    if (row.category === 'LLM API' && !(isNum(row.price) && isNum(row.out) && isNum(row.quality))) { warnings.push('Skipped price row ' + r.id + ' (' + r.item + '): missing price or quality.'); return; }
    P[r.id] = row;
  });
  return P;
}
const isApi = (P, id) => P[id] && P[id].category === 'LLM API';
const isSelf = (P, id) => P[id] && P[id].category === 'Self-hosted model';
function assetCost(P, a) { const p = P[a.price_id]; if (!p || !isNum(p.price)) return 0; return p.price * a.qty * (a.hours || 1); }

// ---------- plan evaluation ----------
function evalPlan(T, plan, cur, ctx, trace) {
  const { P, cfg } = ctx, E = cfg.effortDays;
  const cacheCut = plan.cache ? T.repeat_rate * cfg.cacheCapture : 0;
  const req = T.req * (1 - cacheCut);
  const inTok = T.inTok * (plan.trim ? 1 - T.trim_potential : 1);
  const easy = plan.easy ? T.easy_share : 0;
  const parts = [{ model: plan.primary, share: 1 - easy, easy: false }];
  if (plan.easy) parts.push({ model: plan.easy, share: easy, easy: true });
  let variable = 0, gpuTokens = 0, quality = 0;
  parts.forEach(pt => {
    const m = P[pt.model], n = req * pt.share, priorVariable = variable;
    if (isApi(P, pt.model)) variable += n * (inTok * m.price + T.outTok * m.out) / 1e6 * (plan.batch ? 1 - cfg.batchDiscount : 1);
    else gpuTokens += n * (inTok + T.outTok);
    if (trace) trace.push({model:pt.model,requests:n,monthly:variable-priorVariable,quality:m.quality,inputMtok:n*inTok/1e6,outputMtok:n*T.outTok/1e6});
    quality += pt.share * Math.min(98, m.quality + (pt.easy ? cfg.easyUplift : 0));
  });
  if (plan.trim) quality -= cfg.trimQualityPenalty;
  const fixed = plan.cache ? cfg.cacheInfraInr : 0;
  let days = 0;
  if (plan.primary !== cur.primary) days += E.swap;
  if (plan.easy && plan.easy !== cur.easy) days += isSelf(P, plan.easy) ? E.routeSelf : E.routeApi;
  if (plan.cache && !cur.cache) days += E.cache;
  if (plan.trim && !cur.trim) days += E.trim;
  if (plan.batch && !cur.batch) days += E.batch;
  const s = Math.sqrt(cfg.sigmaCommon ** 2 + cfg.sigmaTask ** 2);
  const risk = variable * (Math.exp(1.645 * s - s * s / 2) - 1);
  return { cost: variable + fixed, variable, fixed, quality, days, risk, gpuTokens };
}
const sameDims = (a, b) => a.primary === b.primary && a.easy === b.easy && a.cache === b.cache && a.trim === b.trim && a.batch === b.batch;

function enumerate(T, cur, ctx, gpuFree) {
  const { P, cfg } = ctx; const out = [];
  const curEval = evalPlan(T, cur, cur, ctx);
  const apis = Object.keys(P).filter(id => isApi(P, id));
  const primaries = isSelf(P, cur.primary) ? [cur.primary] : Array.from(new Set(apis.concat([cur.primary])));
  const floor = Math.max(T.min_quality, curEval.quality - cfg.qualityTolerance);
  for (const prim of primaries) {
    const easies = [null];
    Object.keys(P).forEach(id => {
      if (id === prim || !(isApi(P, id) || isSelf(P, id))) return;
      if (isApi(P, id) && !(P[id].price < P[prim].price)) return;
      if (isSelf(P, id)) { if (!ctx.canSelfHost) return; }
      easies.push(id);
    });
    for (const easy of easies) for (const cache of (T.repeat_rate > 0 ? [false, true] : [false])) for (const trim of (T.trim_potential > 0 ? [false, true] : [false])) for (const batch of (T.realtime ? [false] : [true, false])) {
      if (cur.cache && !cache) continue; if (cur.trim && !trim) continue; if (cur.batch && !batch) continue;
      const plan = { primary: prim, easy, cache, trim, batch };
      const ev = evalPlan(T, plan, cur, ctx);
      if (ev.quality < floor - 1e-9) continue;
      // rule: any model scoring under 80 on a task needs an observability tool in place
      const lowQ = [prim, easy].some(m => m && P[m].quality < 80);
      if (lowQ && !ctx.hasObservability) continue;
      // rule: self-hosting needs GPU headroom (beyond what this task already uses) and an engineer
      if (ev.gpuTokens - curEval.gpuTokens > gpuFree + 1) continue;
      out.push({ plan, ev });
    }
  }
  if (!out.some(c => sameDims(c.plan, cur))) out.push({ plan: cur, ev: curEval });
  return { cands: out, floor, curEval };
}

function pareto(c) {
  return c.filter((a, i) => !c.some((b, j) => j !== i &&
    b.ev.cost <= a.ev.cost && b.ev.quality >= a.ev.quality && b.ev.risk <= a.ev.risk && b.ev.days <= a.ev.days &&
    (b.ev.cost < a.ev.cost || b.ev.quality > a.ev.quality || b.ev.risk < a.ev.risk || b.ev.days < a.ev.days)));
}
function pick(set, curEval, floor, cfg) {
  const w = cfg.weights;
  const minC = Math.min(...set.map(x => x.ev.cost)), minR = Math.min(...set.map(x => x.ev.risk)), maxR = Math.max(...set.map(x => x.ev.risk));
  const maxD = Math.max(...set.map(x => x.ev.days), 1);
  const scored = set.map(x => {
    const nc = curEval.cost > minC ? (curEval.cost - x.ev.cost) / (curEval.cost - minC) : 0;
    const nq = curEval.quality > floor ? Math.min(1, (x.ev.quality - floor) / (curEval.quality - floor)) : 1;
    const nr = maxR > minR ? (maxR - x.ev.risk) / (maxR - minR) : 1;
    const ne = 1 - x.ev.days / maxD;
    return { x, u: w.cost * nc + w.quality * nq + w.risk * nr + w.effort * ne };
  });
  scored.sort((a, b) => b.u - a.u || a.x.ev.days - b.x.ev.days || JSON.stringify(a.x.plan).localeCompare(JSON.stringify(b.x.plan)));
  return scored[0].x;
}

function diffMoves(cur, plan) {
  const m = [];
  if (plan.primary !== cur.primary) m.push('model');
  if (plan.easy !== cur.easy) m.push('route');
  if (plan.cache && !cur.cache) m.push('cache');
  if (plan.trim && !cur.trim) m.push('trim');
  if (plan.batch && !cur.batch) m.push('batch');
  return m;
}
function withMoves(cur, plan, moves) {
  const p = Object.assign({}, cur);
  if (moves.includes('model')) p.primary = plan.primary;
  if (moves.includes('route')) p.easy = plan.easy;
  if (moves.includes('cache')) p.cache = true;
  if (moves.includes('trim')) p.trim = true;
  if (moves.includes('batch')) p.batch = true;
  return p;
}

// Order moves by saving per day of effort, count each saving once, drop slow-payback moves.
function sequenceMoves(T, cur, target, ctx, dayCost, floor) {
  const cfg = ctx.cfg; let keep = diffMoves(cur, target);
  for (;;) {
    const base = evalPlan(T, cur, cur, ctx);
    const solo = keep.map(mv => { const e = evalPlan(T, withMoves(cur, target, [mv]), cur, ctx); return { mv, s: (base.cost - e.cost), d: Math.max(0.5, withDays(T, cur, target, mv, ctx)) }; });
    solo.sort((a, b) => (b.s / b.d) - (a.s / a.d) || a.mv.localeCompare(b.mv));
    let applied = [], prev = base, rows = [], bad = null;
    for (const s of solo) {
      applied.push(s.mv);
      const plan = withMoves(cur, target, applied), e = evalPlan(T, plan, cur, ctx);
      const days = withDays(T, cur, target, s.mv, ctx), saving = prev.cost - e.cost, oneTime = days * dayCost;
      const paybackDays = saving > 0 ? oneTime / saving * 30 : Infinity;
      rows.push({ mv: s.mv, saving, days, oneTime, paybackDays, qBefore: prev.quality, qAfter: e.quality, plan, ev: e });
      if ((saving <= 0 || paybackDays > cfg.paybackMaxMonths * 30) && !bad) bad = s.mv;
      prev = e;
    }
    const final = evalPlan(T, withMoves(cur, target, keep), cur, ctx);
    if (bad) { keep = keep.filter(k => k !== bad); continue; }
    if (final.quality < floor - 1e-9) { keep = keep.filter(k => k !== keep[keep.length - 1]); continue; }
    return { rows, final, plan: withMoves(cur, target, keep) };
  }
}
function withDays(T, cur, target, mv, ctx) {
  const E = ctx.cfg.effortDays;
  if (mv === 'model') return E.swap;
  if (mv === 'route') return isSelf(ctx.P, target.easy) ? E.routeSelf : E.routeApi;
  return E[mv];
}

// ---------- risk replay ----------
function replay(fixed, vars, budget, cfg) {
  const rnd = mulberry32(cfg.seed), N = cfg.replayRuns; let over = 0; const costs = new Float64Array(N);
  const gauss = () => { let u = 0, v = 0; while (u === 0) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const sc = cfg.sigmaCommon, st = cfg.sigmaTask, adj = (sc * sc + st * st) / 2;
  for (let n = 0; n < N; n++) {
    const z0 = gauss(); let c = fixed;
    for (let i = 0; i < vars.length; i++) c += vars[i] * Math.exp(sc * z0 + st * gauss() - adj);
    costs[n] = c; if (c > budget) over++;
  }
  const s = Array.from(costs).sort((a, b) => a - b);
  return { ...(cfg.presentation ? { draws:s, forecast:fixed + vars.reduce((a,b)=>a+b,0) } : {}), pOver: over / N, p50: s[Math.floor(N * 0.5)], p95: s[Math.floor(N * 0.95)] };
}

// ---------- main ----------
function analyze(inputs, userCfg) {
  const cfg = Object.assign({}, DEFAULTS, userCfg || {}); cfg.weights = Object.assign({}, DEFAULTS.weights, (userCfg || {}).weights);
  cfg.effortDays = Object.assign({}, DEFAULTS.effortDays, (userCfg || {}).effortDays);
  const warnings = [], assumptions = [];
  const P = loadPrices(inputs.pricesCsv, warnings), S = inputs.setup;
  const ctxBase = { P, cfg };
  const dayCost = (P[S.team.engineer_cost_price_id].price) / S.team.working_days_per_month;

  // volumes: average of the last 3 months of usage
  const months = Array.from(new Set(inputs.usage.map(u => u.month))).sort(), last3 = months.slice(-3);
  const tasks = S.tasks.map(t => {
    const rows = inputs.usage.filter(u => u.task === t.id && last3.includes(u.month));
    const reqByModel = {}; let inM = 0, outM = 0, req = 0;
    rows.forEach(r => { reqByModel[r.model] = (reqByModel[r.model] || 0) + +r.requests; inM += +r.in_mtok; outM += +r.out_mtok; req += +r.requests; });
    const models = Object.keys(reqByModel).sort((a, b) => reqByModel[b] - reqByModel[a]);
    if (!P[models[0]]) { warnings.push('Task ' + t.id + ' skipped: no usable price for its current model ' + models[0] + '.'); return null; }
    if (models.length > 1) warnings.push('Task ' + t.id + ' uses several models today; the engine treats the biggest one as the current model.');
    const oc = inputs.outcomes.filter(o => o.task === t.id && last3.includes(o.month)).reduce((s, o) => s + +o.outcomes, 0) / last3.length;
    return Object.assign({}, t, { req: req / last3.length, inTok: inM * 1e6 / req, outTok: outM * 1e6 / req, curModel: models[0], outcomes: oc });
  }).filter(Boolean);

  // owned GPUs and capacity
  const gpus = S.assets.filter(a => a.hosts && a.hosts.length);
  const gpuCap = gpus.reduce((s, g) => s + g.tokens_per_sec * 3600 * g.hours * g.qty * g.max_util, 0);
  const gpuCurUse = tasks.filter(t => isSelf(P, t.curModel)).reduce((s, t) => s + t.req * (t.inTok + t.outTok), 0);
  const canSelfHost = gpus.length > 0 && S.team.ml_engineers >= 1 && Object.keys(P).some(id => isSelf(P, id) && gpus.some(g => g.hosts.includes(id)));
  const hasObservability = S.assets.some(a => P[a.price_id] && P[a.price_id].category === 'Observability');
  const ctx = Object.assign({}, ctxBase, { canSelfHost, hasObservability });
  assumptions.push('Quality scores are public-benchmark style ratings from the price file, not measured on your answers.');
  assumptions.push('Easy queries are assumed to score ' + cfg.easyUplift + ' points higher than a model\'s headline score.');
  assumptions.push('Batch jobs are assumed to cost ' + Math.round(cfg.batchDiscount * 100) + '% less; a cache is assumed to catch ' + Math.round(cfg.cacheCapture * 100) + '% of repeat questions and cost ' + inr(cfg.cacheInfraInr) + ' a month.');
  assumptions.push('Own H100 is assumed to serve about ' + (gpus[0] ? gpus[0].tokens_per_sec : 0) + ' tokens a second at ' + (gpus[0] ? gpus[0].max_util * 100 : 0) + '% safe load. Check this on your own hardware.');
  assumptions.push('Engineer time is priced at ' + inr(dayCost) + ' a day (loaded cost).');

  // pass 1: unconstrained best per task, to decide who gets GPU headroom first
  const results = {}, curPlans = {};
  tasks.forEach(t => curPlans[t.id] = { primary: t.curModel, easy: null, cache: false, trim: false, batch: false });
  const solve = (t, free) => {
    const cur = curPlans[t.id], { cands, floor, curEval } = enumerate(t, cur, ctx, free);
    const set = pareto(cands), best = pick(set, curEval, floor, cfg);
    const seq = sequenceMoves(t, cur, best.plan, ctx, dayCost, floor);
    return { t, cur, curEval, floor, paretoSize: set.length, candidates: cands.length, seq };
  };
  const free0 = Math.max(0, gpuCap - gpuCurUse);
  const pass1 = tasks.map(t => solve(t, free0));
  const gain = r => { const dg = r.seq.final.gpuTokens - r.curEval.gpuTokens; return (r.curEval.cost - r.seq.final.cost) / Math.max(dg, 1); };
  const order = pass1.slice().sort((a, b) => gain(b) - gain(a) || a.t.id.localeCompare(b.t.id));
  let free = free0;
  order.forEach(o => {
    const r = solve(o.t, free); results[o.t.id] = r;
    free -= Math.max(0, r.seq.final.gpuTokens - r.curEval.gpuTokens);
  });

  // moves
  const total = { tasks: 0 };
  const moves = [];
  const modelName = id => P[id] ? P[id].item : id;
  tasks.forEach(t => {
    const r = results[t.id], cur = r.cur, target = r.seq.plan;
    r.seq.rows.forEach(row => {
      if (!r.seq.rows.length) return;
      let title, notes;
      if (row.mv === 'model') { title = 'Switch ' + t.name + ' from ' + modelName(cur.primary) + ' to ' + modelName(target.primary); notes = 'Quality rating ' + P[cur.primary].quality + ' to ' + P[target.primary].quality + '. Run a small test on your own data first.'; }
      if (row.mv === 'route') { const self = isSelf(P, target.easy); title = 'Send the easy ' + Math.round(t.easy_share * 100) + '% of ' + t.name + ' to ' + (self ? 'your own GPU (' + modelName(target.easy) + ')' : modelName(target.easy)); notes = (self ? 'Uses spare room on a GPU you already pay for, so the extra cost is zero. ' : '') + 'Needs a simple router that sends easy questions to the cheaper model. Easy-query quality is our estimate.'; }
      if (row.mv === 'cache') { title = 'Cache repeated questions in ' + t.name; notes = 'About ' + Math.round(t.repeat_rate * 100) + '% of requests repeat (from your setup input); we assume the cache catches ' + Math.round(cfg.cacheCapture * 100) + '%. Cache costs ' + inr(cfg.cacheInfraInr) + ' a month, already subtracted.'; }
      if (row.mv === 'trim') { title = 'Trim the context sent with each ' + t.name + ' request by ' + Math.round(t.trim_potential * 100) + '%'; notes = 'Send fewer retrieved chunks or shorter history. Assumed quality cost ' + cfg.trimQualityPenalty + ' points.'; }
      if (row.mv === 'batch') { title = 'Run ' + t.name + ' as batch jobs at ' + Math.round((1 - cfg.batchDiscount) * 100) + '% of the price'; notes = 'Only for work that can wait hours. Discount level is our assumption; confirm with your vendor.'; }
      moves.push({ id: t.id + ':' + row.mv, kind: 'task', task: t.id, title, saving: row.saving, taskCost: r.curEval.cost, effortDays: row.days, oneTime: row.oneTime, paybackDays: row.paybackDays, qualityBefore: row.qBefore, qualityAfter: row.qAfter, notes, confidence: row.mv === 'model' ? 'medium' : 'medium-low' });
    });
  });
  // portfolio moves (fixed items)
  const assetCostNow = a => assetCost(P, a);
  const seats = S.assets.find(a => a.id === 'seats');
  if (seats) {
    const keepN = Math.ceil(seats.active_users_30d * 1.1), cut = Math.max(0, seats.qty - keepN);
    if (cut > 0) moves.push({ id: 'seats', kind: 'fixed', title: 'Cancel ' + cut + ' unused copilot seats (' + seats.active_users_30d + ' of ' + seats.qty + ' used in 30 days, keep 10% spare)', saving: cut * P[seats.price_id].price, taskCost: assetCostNow(seats), effortDays: cfg.effortDays.seat, oneTime: cfg.effortDays.seat * dayCost, paybackDays: 1, notes: 'Seat counts are from your usage input.', confidence: 'high' });
  }
  Object.keys(S.tool_needs || {}).forEach(cat => {
    const need = S.tool_needs[cat], have = S.assets.filter(a => P[a.price_id] && P[a.price_id].category === cat);
    if (!have.length) return;
    const haveCost = have.reduce((s, a) => s + assetCostNow(a), 0);
    const alts = Object.values(P).filter(p => p.category === cat && isNum(p.price) && (S.tool_levels[p.id] || 0) >= need.min_level).sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
    if (!alts.length) return;
    const alt = alts[0], saving = haveCost - alt.price;
    if (saving > 0) moves.push({ id: 'tool:' + cat, ...(cfg.presentation ? {affected:have.map(a=>a.id),newPriceId:alt.id,newMonthly:alt.price} : {}), kind: 'fixed', title: 'Move ' + cat.toLowerCase() + ' from ' + have.map(a => P[a.price_id].item).join(' + ') + ' to ' + alt.item, saving, taskCost: haveCost, effortDays: cfg.effortDays.tool, oneTime: cfg.effortDays.tool * dayCost, paybackDays: saving > 0 ? cfg.effortDays.tool * dayCost / saving * 30 : Infinity, notes: 'Your setup says you need ' + need.note + '. Check you do not use features of the bigger plan.', confidence: 'medium' });
  });
  const keptMoves = moves.filter(m => m.saving > 0 && m.paybackDays <= cfg.paybackMaxMonths * 30);
  keptMoves.sort((a, b) => (b.saving / Math.max(0.5, b.effortDays)) - (a.saving / Math.max(0.5, a.effortDays)) || a.id.localeCompare(b.id));

  // spend baseline
  const spendBy = {}; let totalSpend = 0;
  const addSpend = (layer, v) => { spendBy[layer] = (spendBy[layer] || 0) + v; totalSpend += v; };
  S.assets.forEach(a => addSpend(a.layer, assetCostNow(a)));
  tasks.forEach(t => { const e = results[t.id].curEval; addSpend('Models', e.variable); });
  // bills reconciliation (last 3 months average vs modelled)
  const billAvg = {}; inputs.bills.filter(b => last3.includes(b.month)).forEach(b => billAvg[b.line_id] = (billAvg[b.line_id] || 0) + +b.amount_inr / last3.length);
  const modelled = {};
  S.assets.forEach(a => modelled[a.price_id] = (modelled[a.price_id] || 0) + assetCostNow(a));
  tasks.forEach(t => { if (isApi(P, t.curModel)) modelled[t.curModel] = (modelled[t.curModel] || 0) + results[t.id].curEval.variable; });
  const recon = Object.keys(billAvg).map(id => ({ id, billed: billAvg[id], modelled: modelled[id] || 0, gapPct: modelled[id] ? (modelled[id] - billAvg[id]) / billAvg[id] * 100 : NaN }));
  const billedTotal = Object.values(billAvg).reduce((s, x) => s + x, 0);

  // after plan
  const taskAfter = tasks.map(t => { const r = results[t.id]; return { id: t.id, before: r.curEval, after: r.seq.final, plan: r.seq.plan }; });
  const taskSaving = taskAfter.reduce((s, x) => s + (x.before.cost - x.after.cost), 0);
  const fixedSaving = keptMoves.filter(m => m.kind === 'fixed').reduce((s, m) => s + m.saving, 0);
  const totalSaving = taskSaving + fixedSaving;
  const fixedNow = totalSpend - tasks.reduce((s, t) => s + results[t.id].curEval.variable, 0);
  const varsBefore = taskAfter.map(x => x.before.variable), varsAfter = taskAfter.map(x => x.after.variable);
  const fixedAfter = totalSpend - totalSaving - varsAfter.reduce((s, x) => s + x, 0);
  const riskBefore = replay(fixedNow, varsBefore, S.budget_monthly_inr, cfg), riskAfter = replay(fixedAfter, varsAfter, S.budget_monthly_inr, cfg);

  // GPU use after
  const gpuUseAfter = taskAfter.reduce((s, x) => s + x.after.gpuTokens, 0);
  const gpuCost = gpus.reduce((s, g) => s + assetCostNow(g), 0);
  const perTask = tasks.map(t => {
    const x = taskAfter.find(y => y.id === t.id);
    const b = x.before.variable + x.before.fixed, a = x.after.variable + x.after.fixed;
    const partsBefore=[],partsAfter=[];
    if(cfg.presentation){evalPlan(t,curPlans[t.id],curPlans[t.id],ctx,partsBefore);evalPlan(t,x.plan,curPlans[t.id],ctx,partsAfter);}
    return { ...(cfg.presentation ? {partsBefore,partsAfter,cacheAfter:x.after.fixed,currentModel:t.curModel, fullBefore:b, fullAfter:a, volume:t.req, inputPerRequest:t.inTok, outputPerRequest:t.outTok} : {}), id: t.id, name: t.name, outcome: t.outcome, unit: t.outcome_unit, outcomes: t.outcomes, costBefore: x.before.variable, costAfter: x.after.variable, perOutcomeBefore: b / t.outcomes, perOutcomeAfter: a / t.outcomes, qualityBefore: x.before.quality, qualityAfter: x.after.quality, floor: results[t.id].floor, plan: x.plan, paretoSize: results[t.id].paretoSize, candidates: results[t.id].candidates };
  });

  // contract notes (advice only, nothing is removed)
  const contracts = gpus.concat(S.assets.filter(a => a.id === 'gpu_l4')).filter((g, i, arr) => arr.indexOf(g) === i).map(g => {
    const cost = assetCostNow(g); const note = g.hosts.length ? 'Locked until ' + g.committed_until + '. Use rises from ' + (gpuCurUse / (g.tokens_per_sec * 3600 * g.hours * g.qty) * 100).toFixed(0) + '% to ' + (gpuUseAfter / (g.tokens_per_sec * 3600 * g.hours * g.qty) * 100).toFixed(0) + '% of full capacity after the moves. Renew only if you expect more volume.' : 'Locked until ' + g.committed_until + ', measured use ' + Math.round((g.measured_util || 0) * 100) + '%. At renewal, shrink or drop (' + inr(cost) + ' a month). Nothing changes before then.';
    return { id: g.id, name: g.name, monthly: cost, note };
  });

  return {
    ...(cfg.presentation ? { assets:S.assets.map(a=>({...a,monthly:assetCostNow(a),sharePct:totalSpend?assetCostNow(a)/totalSpend*100:null})), people:S.people.map(p=>({...p,monthly:P[p.price_id].price*p.qty})), dayRate:dayCost,
      billedMonths:inputs.bills.reduce((acc,b)=>{acc[b.month]=(acc[b.month]||0)+Number(b.amount_inr);return acc;},{}),
      gapPct:billedTotal?(totalSpend-billedTotal)/billedTotal*100:null,
      moveShares:Object.fromEntries(keptMoves.map(m=>[m.id,{item:m.saving/m.taskCost*100,total:m.saving/totalSpend*100}])) } : {}),
    company: S.company, config: cfg, months: last3, warnings, assumptions,
    spend: { total: totalSpend, byLayer: spendBy, billedAvg: billedTotal, peopleExcluded: S.people.reduce((s, p) => s + P[p.price_id].price * p.qty, 0), budget: S.budget_monthly_inr },
    recon, tasks: perTask, moves: keptMoves,
    totals: { saving: totalSaving, savingPct: totalSaving / totalSpend * 100, after: totalSpend - totalSaving, taskSaving, fixedSaving },
    risk: { before: riskBefore, after: riskAfter },
    gpu: { capacityTokens: gpuCap, useBefore: gpuCurUse, useAfter: gpuUseAfter, cost: gpuCost },
    locked: S.assets.filter(a => a.locked).map(a => ({ id: a.id, name: a.name, monthly: assetCostNow(a), kept: true })),
    contracts
  };
}

// ---------- text report ----------
function report(R) {
  const pc = x => x < 0.005 ? 'under 1%' : Math.round(x * 100) + '%';
  const L = []; const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
  L.push('ASCEND RECOMMENDATIONS');
  L.push(R.company);
  L.push('Volumes: average of ' + R.months.join(', ') + '.');
  L.push('');
  L.push('MONTHLY AI SPEND TODAY: ' + inr(R.spend.total) + '   (billed average ' + inr(R.spend.billedAvg) + ', budget ' + inr(R.spend.budget) + ')');
  Object.keys(R.spend.byLayer).forEach(k => L.push('  ' + pad(k, 20) + inr(R.spend.byLayer[k])));
  L.push('  (ML engineer ' + inr(R.spend.peopleExcluded) + ' a month is not counted)');
  L.push('');
  L.push('POSSIBLE REDUCTION: ' + inr(R.totals.saving) + ' a month (' + R.totals.savingPct.toFixed(1) + '%), from ' + inr(R.spend.total) + ' to ' + inr(R.totals.after) + '.');
  L.push('Chance of going over the ' + inr(R.spend.budget) + ' budget in a month: ' + pc(R.risk.before.pOver) + ' today, ' + pc(R.risk.after.pOver) + ' after the moves.');
  L.push('');
  L.push('RANKED MOVES (best saving per day of work first)');
  R.moves.forEach((m, i) => {
    L.push((i + 1) + '. ' + m.title);
    L.push('   Saves ' + inr(m.saving) + ' a month (' + (m.saving / m.taskCost * 100).toFixed(0) + '% of that item, ' + (m.saving / R.spend.total * 100).toFixed(1) + '% of total spend)');
    L.push('   Effort ' + m.effortDays + (m.effortDays === 1 ? ' day' : ' days') + ' (about ' + inr(m.oneTime) + ' one time), pays back in ' + (m.paybackDays <= 1.5 ? 'about a day' : m.paybackDays < 60 ? Math.round(m.paybackDays) + ' days' : (m.paybackDays / 30).toFixed(1) + ' months'));
    if (m.kind === 'task') L.push('   Quality rating ' + m.qualityBefore.toFixed(1) + ' to ' + m.qualityAfter.toFixed(1) + '. Confidence: ' + m.confidence);
    L.push('   ' + m.notes);
  });
  L.push('');
  L.push('COST PER OUTCOME (model API cost only, own GPU is already paid for)');
  R.tasks.forEach(t => L.push('  ' + pad(t.name, 36) + '₹' + t.perOutcomeBefore.toFixed(2) + ' to ₹' + t.perOutcomeAfter.toFixed(2) + ' per ' + t.unit));
  L.push('');
  L.push('LOCKED ITEMS (never replaced)');
  R.contracts.forEach(c => L.push('  ' + c.name + ', ' + inr(c.monthly) + ' a month. ' + c.note));
  L.push('');
  L.push('WHAT IS ESTIMATED, NOT MEASURED');
  R.assumptions.forEach(a => L.push('  - ' + a));
  if (R.warnings.length) { L.push(''); L.push('WARNINGS'); R.warnings.forEach(w => L.push('  - ' + w)); }
  return L.join('\n');
}

const API = { analyze, report, parseCSV, loadInputs, inr, DEFAULTS };
if (typeof module !== 'undefined') module.exports = API; else if (typeof window !== 'undefined') window.ASCEND_ENGINE = API;

if (typeof require !== 'undefined' && require.main === module) {
  const path = require('path'); const args = process.argv.slice(2);
  const si = args.indexOf('--seed'); const cfg = si >= 0 ? { seed: +args[si + 1] } : {};
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--seed') || path.join(__dirname, 'data');
  const R = analyze(loadInputs(dir), cfg);
  console.log(report(R));
}
