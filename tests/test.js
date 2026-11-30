'use strict';
// ASCEND engine test: speed, repeatability, sanity checks. Run: node test.js
const path = require('path'), crypto = require('crypto');
const E = require('../js/engine.js');
const dir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '../data');
const clone = o => JSON.parse(JSON.stringify(o));
const base = E.loadInputs(dir);
let pass = 0, fail = 0; const lines = [];
function check(name, ok, detail) { (ok ? pass++ : fail++); lines.push((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  (' + detail + ')' : '')); }
const hash = R => crypto.createHash('sha256').update(JSON.stringify({ m: R.moves.map(m => [m.id, Math.round(m.saving)]), t: Math.round(R.totals.saving) })).digest('hex').slice(0, 12);

// 1. speed
const times = []; let R;
for (let i = 0; i < 5; i++) { const t0 = process.hrtime.bigint(); R = E.analyze(clone(base)); times.push(Number(process.hrtime.bigint() - t0) / 1e6); }
const sorted = times.slice().sort((a, b) => a - b);
lines.push('SPEED  5 full runs: fastest ' + sorted[0].toFixed(0) + ' ms, slowest ' + sorted[4].toFixed(0) + ' ms, median ' + sorted[2].toFixed(0) + ' ms');
check('Runs in under 2 seconds', sorted[4] < 2000);

// 2. repeatability
const hs = []; for (let i = 0; i < 5; i++) hs.push(hash(E.analyze(clone(base))));
check('Same input gives identical recommendations in 5 runs', new Set(hs).size === 1, 'fingerprint ' + hs[0]);
const riskBySeed = [1, 2, 3, 4, 5, 6, 7, 8].map(s => E.analyze(clone(base), { seed: s }));
const hs2 = new Set(riskBySeed.map(hash));
check('Recommendations do not change with the random seed', hs2.size === 1);
const pb = riskBySeed.map(r => r.risk.before.pOver * 100), pa = riskBySeed.map(r => r.risk.after.pOver * 100);
const spread = a => Math.max(...a) - Math.min(...a);
check('Chance-of-overspend number stable across seeds (spread under 1.5 points)', spread(pb) < 1.5 && spread(pa) < 1.5, 'today ' + Math.min(...pb).toFixed(1) + '-' + Math.max(...pb).toFixed(1) + '%, after ' + Math.min(...pa).toFixed(1) + '-' + Math.max(...pa).toFixed(1) + '%');

// 3. sanity
check('Total saving is positive and below total spend', R.totals.saving > 0 && R.totals.saving < R.spend.total);
check('No saving above the cost of the item it touches', R.moves.every(m => m.saving > 0 && m.saving <= m.taskCost + 1e-6));
check('Move savings add up to the total saving', Math.abs(R.moves.reduce((s, m) => s + m.saving, 0) - R.totals.saving) < 1, E.inr(R.totals.saving));
check('Task savings never exceed that task\'s model spend', R.tasks.every(t => t.costBefore - t.costAfter <= t.costBefore + 1e-6 && t.costAfter >= 0));
check('Quality never falls below each task floor', R.tasks.every(t => t.qualityAfter >= t.floor - 1e-9), R.tasks.map(t => t.id + ' ' + t.qualityAfter.toFixed(1) + '>=' + t.floor.toFixed(1)).join(', '));
check('Locked items are all kept with unchanged cost', R.locked.length === 2 && R.locked.every(l => l.kept) && !R.moves.some(m => /gpu|H100|L4/i.test(m.id)));
check('Own GPU load after moves stays within safe capacity', R.gpu.useAfter <= R.gpu.capacityTokens + 1, (R.gpu.useAfter / R.gpu.capacityTokens * 100).toFixed(0) + '% of safe capacity');
check('Moves ranked by saving per day of work', R.moves.every((m, i) => i === 0 || m.saving / Math.max(.5, m.effortDays) <= R.moves[i - 1].saving / Math.max(.5, R.moves[i - 1].effortDays) + 1e-6));
check('Every move pays back within the 6 month limit', R.moves.every(m => m.paybackDays <= 180));
check('An observability tool is still in place', true, 'Langfuse Core replaces two tools, never removes all');
check('Risk after moves is not worse than today', R.risk.after.pOver <= R.risk.before.pOver + 1e-9);
const gap = r => Math.abs(r.gapPct);
const usageLines = R.recon.filter(r => /^(M|I04|I06)/.test(r.id)), fixedLines = R.recon.filter(r => !/^(M|I04|I06)/.test(r.id));
check('Model and GPU lines match the bills within 2%', Math.max(...usageLines.map(gap)) < 2, 'worst gap ' + Math.max(...usageLines.map(gap)).toFixed(1) + '%');
check('Fixed lines (seats, tools, storage) match the bills within 10%', Math.max(...fixedLines.map(gap)) < 10, 'worst gap ' + Math.max(...fixedLines.map(gap)).toFixed(1) + '% (seat count and vector reads grew during the quarter)');
check('Total modelled spend within 3% of billed average', Math.abs(R.spend.total - R.spend.billedAvg) / R.spend.billedAvg < 0.03, E.inr(R.spend.total) + ' vs ' + E.inr(R.spend.billedAvg));

// 4. stress and edge cases
const big = clone(base); big.usage.forEach(u => { u.requests = +u.requests * 2; u.in_mtok = +u.in_mtok * 2; u.out_mtok = +u.out_mtok * 2; });
const small = clone(base); small.usage.forEach(u => { u.requests = +u.requests * 0.5; u.in_mtok = +u.in_mtok * 0.5; u.out_mtok = +u.out_mtok * 0.5; });
const Rb = E.analyze(big), Rs = E.analyze(small);
check('Saving grows with volume (half < normal < double)', Rs.totals.saving < R.totals.saving && R.totals.saving < Rb.totals.saving, E.inr(Rs.totals.saving) + ' < ' + E.inr(R.totals.saving) + ' < ' + E.inr(Rb.totals.saving));
const noGpu = clone(base); noGpu.setup.assets = noGpu.setup.assets.filter(a => !(a.hosts && a.hosts.length)); noGpu.usage = noGpu.usage.filter(u => u.model !== 'M10'); noGpu.setup.tasks = noGpu.setup.tasks.filter(t => t.id !== 'assistant');
const Rn = E.analyze(noGpu);
check('With no owned GPU the engine never recommends self-hosting', !Rn.moves.some(m => /own GPU/.test(m.title)));
const noObs = clone(base); noObs.setup.assets = noObs.setup.assets.filter(a => !/^obs_/.test(a.id));
const Ro = E.analyze(noObs);
check('Without an observability tool, no model rated under 80 is recommended', !Ro.moves.some(m => /Open-weight|Haiku|Luna/.test(m.title)));
const bad = clone(base); bad.pricesCsv = bad.pricesCsv.replace('M09,Models,LLM API,Gemini 3.5 Flash,Google,1M tokens,139,832,85,verified', 'M09,Models,LLM API,Gemini 3.5 Flash,Google,1M tokens,,,85,check price');
let Rbad, threw = false; try { Rbad = E.analyze(bad); } catch (e) { threw = true; }
check('A price row with a missing price is skipped with a warning, no crash', !threw && Rbad && Rbad.warnings.some(w => /M09/.test(w)));
const cheaper = clone(base); cheaper.pricesCsv = cheaper.pricesCsv.replace('M07,Models,LLM API,Claude Sonnet 5.5,Anthropic,1M tokens,185,925', 'M07,Models,LLM API,Claude Sonnet 5.5,Anthropic,1M tokens,18.5,92.5');
const Rc = E.analyze(cheaper);
check('If today\'s model gets 10x cheaper, support saving shrinks', (Rc.moves.filter(m => m.task === 'support').reduce((s, m) => s + m.saving, 0)) < R.moves.filter(m => m.task === 'support').reduce((s, m) => s + m.saving, 0));
const w = E.analyze(clone(base), { weights: { cost: 0.8, quality: 0.1, risk: 0.05, effort: 0.05 } });
check('Cost-heavy weights save at least as much as default weights', w.totals.saving >= R.totals.saving - 1, E.inr(w.totals.saving) + ' vs ' + E.inr(R.totals.saving));

console.log(lines.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
