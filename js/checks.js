'use strict';
function sanity(result,inputs){
 const r=result,sum=r.moves.reduce((s,m)=>s+m.saving,0),checks=[];
 const add=(name,ok,actual)=>checks.push({name,ok,actual});
 add('Reduction within current spend',r.totals.saving>=0&&r.totals.saving<=r.spend.total,inr(r.totals.saving)+' of '+inr(r.spend.total));
 add('Move savings reconcile',Math.abs(sum-r.totals.saving)<.01,inr(sum)+' vs '+inr(r.totals.saving));
 const locked=new Set(r.locked.map(l=>l.id));
 const changed=r.moves.filter(m=>locked.has(m.id)||m.affected?.some(id=>locked.has(id)));
 add('Locked commitments retained',!changed.length&&r.locked.every(l=>l.kept&&l.monthly===r.assets.find(a=>a.id===l.id)?.monthly),r.locked.map(l=>l.name+' '+inr(l.monthly)).join(', ')||'No locked items');
 add('Modeled spend within '+percent(PUBLIC_SITE.reconciliationTolerance)+' of bills',Number.isFinite(r.gapPct)&&Math.abs(r.gapPct)<=PUBLIC_SITE.reconciliationTolerance,percent(r.gapPct)+' · '+inr(r.spend.total)+' vs '+inr(r.spend.billedAvg));
 add('Task quality meets floors',r.tasks.every(t=>t.qualityAfter>=t.floor-1e-8),r.tasks.map(t=>t.id+' '+number(t.qualityAfter)+' / '+number(t.floor)).join(', '));
 add('GPU load within safe capacity',r.gpu.useAfter<=r.gpu.capacityTokens+1,number(r.gpu.useAfter)+' / '+number(r.gpu.capacityTokens)+' tokens');
 const price=id=>inputs.prices.find(p=>p.id===id);
 const low=r.tasks.flatMap(t=>[t.plan.primary,t.plan.easy]).filter(id=>id&&Number(price(id)?.quality)<80);
 const retired=new Set(r.moves.flatMap(m=>m.affected||[]));
 const obs=r.assets.filter(a=>!retired.has(a.id)&&price(a.price_id)?.category==='Observability').map(a=>a.name);
 r.moves.filter(m=>price(m.newPriceId)?.category==='Observability').forEach(m=>obs.push(price(m.newPriceId).item));
 add('Observability for low-rated models',!low.length||obs.length>0,obs.join(', ')||'No low-rated models in plan');
 return checks;
}
function edgeCases(inputs){
 const cases=[];
 function add(name,change){const data=structuredClone(inputs);change(data);cases.push({name,data});}
 add('No owned GPUs',d=>{const hosted=new Set(d.setup.assets.flatMap(a=>a.hosts||[]));d.setup.assets=d.setup.assets.filter(a=>!a.hosts?.length&&d.prices.find(p=>p.id===a.price_id)?.category!=='GPU');d.usage=d.usage.filter(u=>!hosted.has(u.model));});
 add('Blank price',d=>{const row=d.prices.find(p=>p.category==='LLM API');if(row)row.price_inr='';});
 add('Zero usage task',d=>{const id=d.setup.tasks[0]?.id;d.usage.filter(u=>u.task===id).forEach(u=>Object.assign(u,{requests:'0',in_mtok:'0',out_mtok:'0'}));});
 add('Single month',d=>{const m=d.usage.map(u=>u.month).sort().at(-1);for(const k of ['usage','outcomes','bills'])d[k]=d[k].filter(v=>v.month===m);});return cases;
}
