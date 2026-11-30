'use strict';
async function companyFiles(name){
 if(location.protocol==='file:')return decode(COMPANY_FIXTURES[name]);
 const source={};await Promise.all(Object.entries(files).map(async([k,f])=>{const res=await fetch(new URL('samples/'+name+'/'+f,dataRoot));if(!res.ok)throw Error(f+' unavailable');source[k]=await res.text();}));return decode(source);
}
function testScreen(){
 const root=byId('test-ui');root.replaceChildren();let current=state.inputs,opts=structuredClone(state.options),last=state.result,reportText=state.report;
 const pick=element('div'),chosen=pickers(pick),seed=element('input'),label=element('label','Simulation seed');seed.type='number';seed.step=1;seed.value=last.config.seed;label.append(seed);
 const actions=element('div',null,'action-row'),output=element('div');output.setAttribute('role','status');
 root.append(pick,label,actions,output);
 const choose=()=>{const s=element('select');s.setAttribute('aria-label','Company');Object.keys(COMPANY_FIXTURES).forEach(k=>s.add(new Option(companyLabel(JSON.parse(COMPANY_FIXTURES[k].setup).company),k)));return s;};
 const fixture=choose();actions.append(fixture);
 function button(name,fn){const b=btn(name,async()=>{b.disabled=true;try{await fn();}catch(e){output.replaceChildren(element('p',e.message));}finally{b.disabled=false;}});actions.append(b);}
 button('Use default company',async()=>{current=await loadInputs('default');pick.querySelectorAll('input').forEach(i=>i.value='');Object.keys(chosen).forEach(k=>delete chosen[k]);opts={};await run(1);});
 button('Load company',async()=>{current=await companyFiles(fixture.value);Object.keys(chosen).forEach(k=>delete chosen[k]);pick.querySelectorAll('input').forEach(i=>i.value='');opts={};await run(1);});
 async function run(n){
 if(Object.keys(chosen).length)current=await loadInputs(chosen);
 const issues=validate(current);if(issues.some(i=>i.level==='error'))throw Error(issues.map(i=>i.text).join('\n'));
 if(!seed.value.trim()||!Number.isInteger(+seed.value))throw Error('Enter an integer simulation seed.');
 const data=structuredClone(current);if(opts.budget!=null)data.setup.budget_monthly_inr=opts.budget;
 const settings={...opts,config:{...opts.config,seed:+seed.value}};
 const times=[],hashes=new Set();output.replaceChildren(element('p','Running analysis…'));
 for(let i=0;i<n;i++){const {result,time,report}=await runEngine(data,settings);last=result;reportText=report;times.push(time);hashes.add(JSON.stringify(result.moves));}
 times.sort((a,b)=>a-b);const mid=Math.floor(n/2),median=n%2?times[mid]:(times[mid-1]+times[mid])/2;
 const checks=sanity(last,data);
 if(n>1)checks.unshift({name:'Same seed gives identical ranked moves',ok:hashes.size===1,actual:number(hashes.size)+' distinct lists in '+number(n)+' runs'});
 checks.unshift({name:'Performance under two seconds',ok:times.at(-1)<PUBLIC_SITE.performanceLimitMs,actual:'Fastest '+number(times[0])+' ms · median '+number(median)+' ms · slowest '+number(times.at(-1))+' ms'});
 for(const {name,data:d} of edgeCases(data)){try{const out=await runEngine(d,settings);checks.push({name,ok:Number.isFinite(out.result.spend.total),actual:inr(out.result.spend.total)});}catch(e){checks.push({name,ok:false,actual:e.message});}}
 output.replaceChildren(table(['Check','Status','Actual'],checks.map(x=>[x.name,x.ok?'PASS':'FAIL',x.actual])));
 const report=element('pre',reportText.replace(last.company,companyLabel(last.company)));output.append(report);
 }
 button('Run',()=>run(1));button('Run '+number(PUBLIC_SITE.benchmarkRuns)+' times',()=>run(PUBLIC_SITE.benchmarkRuns));button('Download result JSON',()=>download('ascend-result.json',JSON.stringify(last,null,2),'application/json'));
 const compare=element('details'),summary=element('summary','Compare companies'),pair=element('div',null,'compare');
 const choices=[0,1].map((_,i)=>{const box=element('section'),select=choose();select.selectedIndex=i;box.append(select);const own=pickers(box);pair.append(box);return {select,own};});
 const dest=element('div');compare.append(summary,pair,btn('Compare',async()=>{try{const results=[];for(const {select,own} of choices){const d=Object.keys(own).length?await loadInputs(own):await companyFiles(select.value);const errors=validate(d).filter(i=>i.level==='error');if(errors.length)throw Error(errors.map(i=>i.text).join('\n'));results.push((await runEngine(d,{config:{seed:+seed.value}})).result);}
 dest.replaceChildren(table(['Company','Spend','Reduction','Top moves'],results.map(r=>[companyLabel(r.company),lakh(r.spend.total),lakh(r.totals.saving)+' · '+percent(r.totals.savingPct),r.moves.slice(0,3).map(m=>m.title).join(' · ')])));}catch(e){dest.textContent=e.message;}}),dest);root.append(compare);
}
