'use strict';
const byId=id=>document.getElementById(id);
const tag=(v,cls='')=>element('span',v,'tag '+cls);
const btn=(v,fn)=>{const b=element('button',v,'btn');b.type='button';b.onclick=fn;return b;};
const layers=['Models','Infra','Tooling','Data and storage','People and other'];
function line(a,b){const el=element('div',null,'line');el.append(element('span',a),b instanceof Node?b:element('span',b));return el;}
function grid(host,items){const m=element('div',null,'metrics');for(const [label,value,note] of items){const d=element('div',null,'metric');d.append(element('div',label,'metric-label'),element('div',value,'metric-value'),tag(note));m.append(d);}host.append(m);return m;}
function table(head,rows){
 const scroll=element('div',null,'scroll'),t=element('table');scroll.append(t);
 const tr=t.createTHead().insertRow();head.forEach(h=>tr.append(element('th',h)));const body=t.createTBody();
 for(const row of rows){const tr=body.insertRow();row.forEach((v,i)=>{const td=tr.insertCell();td.dataset.label=head[i];td.append(v??'Unavailable');});}
 return scroll;
}
function riskText(r){return percent(r.pOver*100);}
function reading(host,r){host.replaceChildren();if(!r)return;
 const tasks=r.tasks;let selected=tasks.find(t=>t.id===host.dataset.task)||tasks[0];
 const render=()=>{
 host.replaceChildren();const m=grid(host,[['Total AI spend',lakh(r.spend.total),'monthly forecast'],['Monthly budget',lakh(r.spend.budget),'per month'],['Cost per outcome',inr(selected?.perOutcomeBefore),selected?.unit==='ticket resolved'?'per resolved ticket':'per '+(selected?.unit||'outcome')],['Possible reduction',r.totals.saving?lakh(r.totals.saving):'None, plan is optimized',percent(r.totals.savingPct)+' per month'],['Chance of going over budget',riskText(r.risk.before),'current plan']]);
 if(tasks.length>1){const pick=element('select');pick.setAttribute('aria-label','Cost per outcome task');tasks.forEach(t=>pick.add(new Option(t.name,t.id)));pick.value=selected.id;pick.onchange=()=>{host.dataset.task=pick.value;selected=tasks.find(t=>t.id===pick.value);render();};m.children[2].append(pick);}
 };render();
}
function outcomes(r){return table(['Service','Outcome','Before','After'],r.tasks.map(t=>[t.name,t.unit,inr(t.perOutcomeBefore),inr(t.perOutcomeAfter)]));}
function exportReport(r){download('ascend-report.json',JSON.stringify(r,null,2),'application/json');}
function overview(r){
 const open=element('a','Recommended plan','btn black');open.href='recommended-plan.html';document.querySelector('.actions').replaceChildren(btn('Export',()=>exportReport(r)),open);
 const host=byId('report');host.replaceChildren();const metrics=element('div');host.append(metrics);reading(metrics,r);
 const split=element('div',null,'split'),left=element('section'),right=element('section');host.append(split);split.append(left,right);
 left.append(element('h3','Cost by layer'));
 for(const l of layers){const amount=r.spend.byLayer[l]??0;const row=line(l,lakh(amount));const track=element('span',null,'track'),fill=element('i');fill.style.width=100*amount/(r.spend.total||1)+'%';track.append(fill);row.insertBefore(track,row.lastChild);left.append(row);}
 left.append(line('ML engineer',inr(r.spend.peopleExcluded)),tag('not counted in AI spend'));
 right.append(element('h3','Monthly bills'),chart(r.billedMonths,null,r.spend.budget));
 host.append(element('p','Bills vs model: '+lakh(r.spend.billedAvg)+' billed average, '+lakh(r.spend.total)+' modeled, '+percent(r.gapPct)+' difference.','footnote'));
}
function chart(series,after,budget){
 const ns='http://www.w3.org/2000/svg',make=(type,attrs)=>{const n=document.createElementNS(ns,type);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
 const fig=element('figure'),svg=make('svg',{viewBox:'0 0 600 210',role:'img','aria-label':after?'Before and after monthly cost distributions with budget line':'Monthly bills and budget'});fig.append(svg);
 const bar=(x,y,w,h,color)=>svg.append(make('rect',{x,y,width:w,height:h,fill:color}));
 let budgetLine,caption;
 if(after){
 const low=Math.min(series[0],after[0],budget),high=Math.max(series.at(-1),after.at(-1),budget),span=high-low||1,bins=32;
 const bin=arr=>{const freq=Array(bins).fill(0);for(const value of arr)freq[Math.min(bins-1,Math.floor((value-low)/span*bins))]++;return freq;};
 const a=bin(series),b=bin(after),peak=Math.max(...a,...b,1);
 for(let i=0;i<bins;i++){const x=i*600/bins;bar(x,190-a[i]/peak*175,600/bins-1,a[i]/peak*175,'#bbc5d4');bar(x+3,190-b[i]/peak*175,600/bins-7,b[i]/peak*175,'#2863e9');}
 const x=Math.min(598,Math.max(2,(budget-low)/span*600));budgetLine={x1:x,x2:x,y1:4,y2:193};caption=lakh(low)+' to '+lakh(high)+' · Grey: current plan · Blue: after the moves';
 }else{
 const rows=Object.entries(series).sort(),max=Math.max(...rows.map(r=>r[1]),budget,1);
 rows.forEach(([m,v],i)=>{const w=600/rows.length;bar(i*w+5,180-160*v/max,w-10,160*v/max,'#2863e9');const t=make('text',{x:(i+.5)*w,y:203,'text-anchor':'middle','font-size':14});t.textContent=m;svg.append(t);});
 const y=180-budget/max*160;budgetLine={x1:0,x2:600,y1:y,y2:y};caption='Monthly billed spend';
 }
 svg.append(make('line',{...budgetLine,stroke:'#151515','stroke-dasharray':'5 4','stroke-width':2}));fig.append(element('figcaption',caption+' · Budget line '+lakh(budget)));return fig;
}
function riskView(r){document.querySelector('.actions').replaceChildren(btn('Export',()=>exportReport(r)));const root=byId('report');root.replaceChildren();grid(root,[['Chance of going over budget',riskText(r.risk.before),'current plan'],['Chance of going over budget',riskText(r.risk.after),'after the moves'],['Forecast average',lakh(r.risk.before.forecast),'per month'],['Monthly budget',lakh(r.spend.budget),'workspace']]);root.append(element('h3','Monthly spend distribution'),chart(r.risk.before.draws,r.risk.after.draws,r.spend.budget));}
function planScreen(r,refreshDiagram=true){
 const m=byId('metrics');m.replaceChildren();grid(m,[['Possible reduction',r.totals.saving?lakh(r.totals.saving):'None, plan is optimized',percent(r.totals.savingPct)],['Current spend',lakh(r.spend.total),riskText(r.risk.before)+' chance of going over budget'],['After the moves',lakh(r.totals.after),riskText(r.risk.after)+' chance of going over budget']]);
 const host=byId('moves');host.replaceChildren();
 for(const v of r.moves){const detail=element('details'),summary=element('summary'),shares=r.moveShares[v.id];
 summary.append(element('span',v.title),tag(inr(v.saving)+' / month','green'),tag(v.confidence));detail.append(summary,element('p',percent(shares.item)+' of this item · '+percent(shares.total)+' of total spend'),element('p',number(v.effortDays)+' days of work · '+inr(v.oneTime)+' once · pays back in '+Math.ceil(v.paybackDays)+' '+(Math.ceil(v.paybackDays)===1?'day':'days')),tag('estimate'));
 if(v.qualityBefore!=null)detail.append(element('p','Quality '+number(v.qualityBefore)+' to '+number(v.qualityAfter)),tag('estimate'));detail.append(element('p',v.notes));host.append(detail);}
 host.append(element('h3','Locked items'));for(const l of r.locked){const a=r.assets.find(a=>a.id===l.id);host.append(line(l.name,lakh(l.monthly)),tag('LOCKED'),element('p',a?.measured_util!=null?'Measured use '+percent(a.measured_util*100):'Measured use not supplied'),element('p',r.contracts.find(c=>c.id===l.id)?.note||'Committed until '+a?.committed_until));}
 host.append(element('h3','Cost per outcome'),element('p','Task-level model and cache costs. Shared commitments are billed separately.'),outcomes(r));
 const weights=byId('weights');weights.replaceChildren();for(const k of ['quality','cost','risk']){
 const label=element('label',k+' '),out=element('output',percent(r.config.weights[k]*100)),input=element('input');input.type='range';input.min=0;input.max=1;input.step=.01;input.value=r.config.weights[k];label.append(out,input);weights.append(label);
 input.oninput=()=>{out.textContent=percent(+input.value*100);scheduleOption(['config','weights',k],+input.value);};}
 const tab=diagram=>{byId('diagram').hidden=!diagram;host.hidden=diagram;byId('moves-tab').setAttribute('aria-pressed',!diagram);byId('diagram-tab').setAttribute('aria-pressed',diagram);if(diagram)startDiagram();};
 byId('moves-tab').onclick=()=>tab(false);byId('diagram-tab').onclick=()=>tab(true);if(refreshDiagram&&!byId('diagram').hidden)startDiagram();
}
function priceRecords(){
 const host=byId('report');host.replaceChildren();const controls=element('div',null,'filters'),layer=element('select'),q=element('input'),list=element('div');q.type='search';q.placeholder='Search items or vendors';q.setAttribute('aria-label','Search prices');layer.setAttribute('aria-label','Filter layer');
 layer.add(new Option('All layers',''));layers.forEach(l=>layer.add(new Option(l,l)));controls.append(layer,q);host.append(controls,list);
 const rows=state.inputs.prices,hasSource=rows.some(r=>'source' in r);
 function render(){const header=['Item','Layer','Category','Vendor','Unit','Price','Output','Quality','Confidence'];if(hasSource)header.push('Source');
 const values=rows.filter(r=>(!layer.value||layer.value===r.layer)&&[r.item,r.vendor,r.id,r.category].join(' ').toLowerCase().includes(q.value.toLowerCase())).map(r=>{
 const quality=element('span',r.quality===''?'–':r.quality);if(r.quality&&r.confidence!=='verified')quality.append(' ',tag('estimate'));const v=[r.item,r.layer,r.category,r.vendor,r.unit,r.price_inr===''?'Price unknown':inr(+r.price_inr),r.out_inr===''?'–':inr(+r.out_inr),quality,tag(r.confidence)];
 if(hasSource){const a=element('a','Source');if(/^https?:\/\//i.test(r.source||'')){a.href=r.source;a.rel='noreferrer';v.push(a);}else v.push('–');}return v;});
 list.replaceChildren(table(header,values));list.querySelector('table').id='records';if(!values.length)list.append(element('p','No matching prices.'));}
 q.oninput=layer.onchange=render;render();
}
function analyst(r){
 const log=byId('messages');log.replaceChildren();
 const top=r.moves[0],pairs=[['Which move saves money first?',top?top.title+' saves '+inr(top.saving)+' per month.':'None, plan is optimized.',/top|first|move|why/i],['How much could we save?',lakh(r.totals.saving)+' per month, '+percent(r.totals.savingPct)+' of spend.',/sav|reduc|cost/i],['What is the chance of going over budget?',riskText(r.risk.before)+' today and '+riskText(r.risk.after)+' after the moves.',/risk|budget|volume/i]];
 function exchange(q,a,delay){log.append(element('div',q,'question'));const reply=element('div',null,'answer');log.append(reply);const fill=()=>reply.append(element('h3',a));delay?setTimeout(fill,350):fill();}
 pairs.slice(0,2).forEach(p=>exchange(p[0],p[1]));byId('chat-form').onsubmit=e=>{e.preventDefault();const input=byId('question'),q=input.value.trim();if(!q)return;exchange(q,pairs.find(p=>p[2].test(q))?.[1]||'The available data covers the spend increase, volume growth and savings on the recommended plan.',true);input.value='';};
}
let timer,pendingOptions;
function scheduleOption(keys,value){
 const opts=pendingOptions??=structuredClone(state.options||{});let dest=opts;for(const k of keys.slice(0,-1))dest=dest[k]??={};dest[keys.at(-1)]=value;
 clearTimeout(timer);timer=setTimeout(async()=>{const options=structuredClone(opts);try{if(await analyzeSet(state.inputs,options)){Store.set(optionKey(state.inputs.setup),options);pendingOptions=null;renderPage();}}catch(e){showError(e);}},240);
}
function settings(r){
 const host=byId('report');host.replaceChildren();const form=element('form');form.id='settings';host.append(form);
 function field(label,value,type='number'){const l=element('label',label),i=element('input');i.type=type;i.required=true;if(type==='number'){i.step='any';i.min=0;}i.value=value;l.append(i);form.append(l);return i;}
 const workspace=field('Workspace name',state.options.workspace||companyLabel(r.company),'text'),budget=field('Monthly budget (₹)',r.spend.budget);const save=element('button','Save','btn black');document.querySelector('.actions').replaceChildren(save);save.setAttribute('form','settings');
 const status=element('small',sessionStorage.getItem('ascend_saved')||'');sessionStorage.removeItem('ascend_saved');form.append(status);
 form.onsubmit=async e=>{e.preventDefault();const o={...state.options,workspace:workspace.value.trim(),budget:+budget.value};if(await analyzeSet(state.inputs,o)){Store.set(optionKey(state.inputs.setup),o);status.textContent='Saved';sidebar();}};
 form.append(element('h3','Assumptions'),element('p','These are estimates. Validate them against your own measurements.'));
 function assumption(label,value,keys,scale=1,max){const i=field(label,value*scale);if(keys.at(-1)!=='seed')i.parentElement.insertBefore(tag('estimate'),i);if(max!=null)i.max=max;i.onchange=()=>{if(i.reportValidity())scheduleOption(keys,Number(i.value)/scale);};}
 for(const [k,l,scale,max] of [['qualityTolerance','Quality tolerance'],['easyUplift','Easy-query uplift'],['batchDiscount','Batch discount (%)',100,100],['cacheCapture','Cache capture (%)',100,100],['cacheInfraInr','Monthly cache cost (₹)'],['seed','Simulation seed']])assumption(l,r.config[k],['config',k],scale,max);
 assumption('Engineer day rate (₹)',r.dayRate,['dayRate']);for(const a of r.assets.filter(a=>a.hosts?.length)){assumption(a.name+' safe load (%)',a.max_util,['hardware',a.id,'max_util'],100,100);assumption(a.name+' tokens per second',a.tokens_per_sec,['hardware',a.id,'tokens_per_sec']);}
 for(const [k,v] of Object.entries(r.config.weights))assumption(k+' weight',v,['config','weights',k],1,1);
 form.append(btn('Reset assumptions',async()=>{const o={workspace:state.options.workspace,budget:state.options.budget};await analyzeSet(state.inputs,o);Store.set(optionKey(state.inputs.setup),o);renderPage();}));
 const link=element('a','Engine test','btn');link.href='test.html';form.append(link,btn('Delete workspace',()=>{
 if(!confirm('Remove this local workspace and restore the default company?'))return;
 for(const key of [optionKey(state.inputs.setup),'ascend_layout_v1:'+state.inputs.setup.company,storageKey])Store.set(key,null);
 location.href='data-import.html';
 }));
}
