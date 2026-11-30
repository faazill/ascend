'use strict';
// Adapt validated files to the supplied engine. Do not treat absent usage as a forecast.
function engineInputs(data,options={}) {
 const setup=JSON.parse(JSON.stringify(data.setup));
 const prices=data.prices.filter(r=>r.price_inr!=='').map(r=>({...r}));
 const months=[...new Set(data.usage.map(r=>r.month))].sort().slice(-3);
 setup.tasks=setup.tasks.filter(t=>data.usage.some(r=>r.task===t.id&&months.includes(r.month)&&+r.requests>0));
 // Never quote an asset with an unknown price as a free commitment.
 setup.assets=setup.assets.filter(a=>prices.some(p=>p.id===a.price_id));
 const lockedSeats=setup.assets.find(a=>a.id==='seats'&&a.locked);
 if(lockedSeats)lockedSeats.id='locked:seats';
 for(const a of setup.assets){
  const price=prices.find(p=>p.id===a.price_id);
  if(a.locked&&setup.tool_needs&&price)delete setup.tool_needs[price.category];
  if(a.hosts?.length&&options.hardware?.[a.id])Object.assign(a,options.hardware[a.id]);
 }
 if(options.dayRate!=null){
 const original=prices.find(r=>r.id===setup.team.engineer_cost_price_id);
 const id='__engineer_rate_override';prices.push({...original,id,price_inr:options.dayRate*setup.team.working_days_per_month});setup.team.engineer_cost_price_id=id;
 }
 return {setup,pricesCsv:prices,bills:data.bills,usage:data.usage,outcomes:data.outcomes};
}
function executeAnalysis(data,options={}) {
 const start=performance.now(),inputs=engineInputs(data,options);
 const result=ASCEND_ENGINE.analyze(inputs,{...options.config,presentation:true});
 for(const list of [result.assets,result.locked])for(const a of list)if(a.id==='locked:seats')a.id='seats';
 if(!Number.isFinite(result.spend.total)||!Number.isFinite(result.totals.saving)||result.totals.saving<0||result.totals.saving>result.spend.total)throw Error('Engine returned an unusable spend or reduction. Previous inputs retained.');
 return {result,time:performance.now()-start,report:ASCEND_ENGINE.report(result)};
}
