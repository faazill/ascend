'use strict';
const byId=id=>document.getElementById(id);
const tag=(v,cls='')=>element('span',v,'tag '+cls);
const btn=(v,fn)=>{const b=element('button',v,'btn');b.type='button';b.onclick=fn;return b;};
const layers=['Models','Infra','Tooling','Data and storage','People and other'];
function line(a,b){const el=element('div',null,'line');el.append(element('span',a),b instanceof Node?b:element('span',b));return el;}
function grid(host,items){const m=element('div',null,'metrics');for(const [label,value,note] of items){const d=element('div',null,'metric');d.append(element('div',label,'metric-label'),element('div',value,'metric-value'));if(note)d.append(tag(note));m.append(d);}host.append(m);return m;}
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
 host.replaceChildren();const m=grid(host,[['Total AI spend',lakh(r.spend.total),'monthly forecast'],['Monthly budget',lakh(r.spend.budget),'per month'],['Cost per outcome',inr(selected?.perOutcomeBefore),selected?.unit==='ticket resolved'?'per resolved ticket':'per '+(selected?.unit||'outcome')],['Possible reduction',visibleSaving(r)?lakh(visibleSaving(r)):'None, plan is optimized','monthly forecast'],['Chance of going over budget',riskText(r.risk.before),'current plan']]);
 if(tasks.length>1){const pick=element('select');pick.setAttribute('aria-label','Cost per outcome task');tasks.forEach(t=>pick.add(new Option(t.name,t.id)));pick.value=selected.id;pick.onchange=()=>{host.dataset.task=pick.value;selected=tasks.find(t=>t.id===pick.value);render();};m.children[2].append(pick);}
 };render();
}
function outcomes(r){return table(['Service','Outcome','Before','After'],r.tasks.map(t=>[t.name,t.unit,inr(t.perOutcomeBefore),inr(t.perOutcomeAfter)]));}
function exportReport(r){
 const report={company:companyLabel(r.company),monthlySpend:r.spend.total,monthlyBudget:r.spend.budget,
  chanceOverBudget:r.risk.before.pOver,monthlyBills:r.billedMonths,costByLayer:r.spend.byLayer,
  services:r.tasks.map(t=>({name:t.name,outcome:t.unit,costPerOutcome:t.perOutcomeBefore})),
  possibleReduction:visibleSaving(r),moves:visibleMoves(r).map(m=>({title:m.title,monthlySaving:m.saving}))};
 download('ascend-report.json',JSON.stringify(report,null,2),'application/json');
}
function overview(r){
 const button=btn('',()=>exportReport(r));button.classList.add('icon-control');button.setAttribute('aria-label','Download report');button.title='Download report';
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
 document.querySelector('.actions').replaceChildren(button);
 const root=byId('report');root.replaceChildren();
 grid(root,[['Total AI spend',lakh(r.spend.total)],['Monthly budget',lakh(r.spend.budget)],['Chance of going over budget',riskText(r.risk.before)]]);
 root.append(element('h3','Cost by layer'));
 const amounts=r.spend.byLayer;
 for(const [name,value] of [['Models',amounts.Models],['Infra and data',(amounts.Infra||0)+(amounts['Data and storage']||0)],['Tooling',amounts.Tooling],['People and other',amounts['People and other']]]){
  const row=line(name,lakh(value||0));row.title=inr(value||0);root.append(row);
 }
 root.append(element('h3','Monthly bills'),chart(r.billedMonths,null,r.spend.budget),element('h3','Cost per outcome'));
 for(const task of r.tasks)root.append(line(task.name,Number.isFinite(task.perOutcomeBefore)?inr(task.perOutcomeBefore)+' per '+task.unit:'No recorded outcomes'));
}
function chart(series,after,budget){
 const ns='http://www.w3.org/2000/svg',make=(type,attrs)=>{const n=document.createElementNS(ns,type);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
 const fig=element('figure'),svg=make('svg',{viewBox:'0 0 600 210',role:'img','aria-label':after?'Before and after monthly cost distributions with budget line':'Monthly bills and budget'});fig.append(svg);
 const bar=(x,y,w,h,color)=>svg.append(make('rect',{x,y,width:w,height:h,fill:color}));
 let budgetLine,caption;
 if(after){
 const low=Math.min(series[0],after[0]??series[0],budget),high=Math.max(series.at(-1),after.at(-1)??series.at(-1),budget),span=high-low||1,bins=32;
 const bin=arr=>{const freq=Array(bins).fill(0);for(const value of arr)freq[Math.min(bins-1,Math.floor((value-low)/span*bins))]++;return freq;};
 const a=bin(series),b=bin(after),peak=Math.max(...a,...b,1);
 for(let i=0;i<bins;i++){const x=i*600/bins;bar(x,190-a[i]/peak*175,600/bins-1,a[i]/peak*175,'#bbc5d4');bar(x+3,190-b[i]/peak*175,600/bins-7,b[i]/peak*175,'#2863e9');}
 const x=Math.min(598,Math.max(2,(budget-low)/span*600));budgetLine={x1:x,x2:x,y1:4,y2:193};caption=lakh(low)+' to '+lakh(high)+(after.length?' · Grey: current plan · Blue: after the moves':' · Current plan');
 }else{
 const rows=Object.entries(series).sort(),max=Math.max(...rows.map(r=>r[1]),budget,1),w=600/rows.length;
 const pts=rows.map(([m,v],i)=>[(i+.5)*w,180-160*v/max]);
 const smooth=p=>{let d='M'+p[0].join(' ');for(let i=1;i<p.length;i++){const mid=[(p[i-1][0]+p[i][0])/2,(p[i-1][1]+p[i][1])/2];d+=' Q'+p[i-1].join(' ')+' '+mid.join(' ');}return d+' L'+p.at(-1).join(' ');};
 if(pts.length>1){
  const area=make('path',{d:smooth(pts)+' L'+pts.at(-1)[0]+' 180 L'+pts[0][0]+' 180 Z',fill:'#2863e9',opacity:.07,stroke:'none'});svg.append(area);
  svg.append(make('path',{d:smooth(pts),fill:'none',stroke:'#2863e9','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round'}));
  for(const [x,y] of pts)svg.append(make('circle',{cx:x,cy:y,r:3.5,fill:'white',stroke:'#2863e9','stroke-width':2}));
 }else if(pts.length===1)svg.append(make('circle',{cx:pts[0][0],cy:pts[0][1],r:4,fill:'#2863e9'}));
 rows.forEach(([m],i)=>{const t=make('text',{x:(i+.5)*w,y:202,'text-anchor':'middle','font-size':11,fill:'#696969'});t.textContent=m;svg.append(t);});
 const y=180-budget/max*160;budgetLine={x1:0,x2:600,y1:y,y2:y};caption='Monthly billed spend';
 }
 svg.append(make('line',{...budgetLine,stroke:'#151515','stroke-dasharray':'5 4','stroke-width':2}));fig.append(element('figcaption',caption+' · Budget line '+lakh(budget)));return fig;
}
function riskView(r){
 document.querySelector('.actions').replaceChildren(btn('Export',()=>exportReport(r)));const root=byId('report');root.replaceChildren();
 const showAfter=!r.tasks.some(t=>taskLocked(t.id)),items=[['Chance of going over budget',riskText(r.risk.before),'current plan']];
 if(showAfter)items.push(['Chance of going over budget',riskText(r.risk.after),'after the moves']);
 items.push(['Forecast average',lakh(r.risk.before.forecast),'per month'],['Monthly budget',lakh(r.spend.budget),'workspace']);
 grid(root,items);root.append(element('h3','Monthly spend distribution'),chart(r.risk.before.draws,showAfter?r.risk.after.draws:[],r.spend.budget));
}
function planScreen(r,refreshDiagram=true){
 const metrics=byId('metrics'),host=byId('moves');
 metrics.replaceChildren();host.replaceChildren();
 const moves=visibleMoves(r);
 grid(metrics,[['Possible reduction',lakh(visibleSaving(r))],['Current spend',lakh(r.spend.total)]]);
 for(const move of moves){
  const row=element('p',null,'move-line'),task=r.tasks.find(t=>t.id===move.task);
  const price=id=>state.inputs.prices.find(p=>p.id===id)?.item;
  const action=move.id.split(':').at(-1);
  const target=task&&({model:price(task.plan.primary),route:'routing easy requests to '+price(task.plan.easy),cache:'caching repeat requests',trim:'shorter request context',batch:'batch processing'})[action];
  if(move.newPriceId){
   const names=r.assets.filter(a=>move.affected.includes(a.id)).map(a=>a.name).join(' and ');
   row.append('You pay '+inr(move.taskCost)+' a month for '+names+', and switching to '+price(move.newPriceId)+' costs '+inr(move.newMonthly)+' and saves ');
  }else if(task){
   const onlyMove=moves.filter(m=>m.task===task.id).length===1;
   const change=action==='model'?'switching to '+target:target||move.title;
   row.append('You pay '+inr(move.taskCost)+' a month for '+task.name+' using '+price(task.currentModel)+', and '+change+(onlyMove?' brings that to '+inr(task.fullAfter)+' and saves ':' saves '));
  }else if(move.id==='seats'){
   row.append('You pay '+inr(move.taskCost)+' a month for software seats, and keeping the seats in use and the recommended spare seats costs '+inr(move.taskCost-move.saving)+' and saves ');
  }else row.append(move.title+' saves ');
  row.append(element('span',inr(move.saving)+' a month','saving'),'.');host.append(row);
 }
 if(!moves.length)host.append(element('p','No changes recommended.'));
 const tab=diagram=>{byId('diagram').hidden=!diagram;host.hidden=diagram;byId('moves-tab').setAttribute('aria-pressed',!diagram);byId('diagram-tab').setAttribute('aria-pressed',diagram);if(diagram)startDiagram();};
 byId('moves-tab').onclick=()=>tab(false);byId('diagram-tab').onclick=()=>tab(true);if(refreshDiagram&&!byId('diagram').hidden)startDiagram();
}
function priceRecords(){
 const host=byId('report');host.replaceChildren();const controls=element('div',null,'filters'),layer=element('select'),q=element('input'),list=element('div');q.type='search';q.placeholder='Search items or vendors';q.setAttribute('aria-label','Search prices');layer.setAttribute('aria-label','Filter layer');
 layer.add(new Option('All layers',''));layers.forEach(l=>layer.add(new Option(l,l)));controls.append(layer,q);host.append(controls,list);
 const rows=state.inputs.prices,hasSource=rows.some(r=>'source' in r);
 function render(){const header=['Item','Layer','Category','Vendor','Unit','Price','Output','Quality'];if(hasSource)header.push('Source');
 const values=rows.filter(r=>(!layer.value||layer.value===r.layer)&&[r.item,r.vendor,r.id,r.category].join(' ').toLowerCase().includes(q.value.toLowerCase())).map(r=>{
 const text=value=>String(value??'').trim()||'Not provided';
 const money=value=>String(value??'').trim()===''?'Not provided':inr(Number(value));
 const v=[r.item,r.layer,r.category,text(r.vendor),text(r.unit),money(r.price_inr),r.out_inr===''&&r.layer!=='Models'?'Not applicable':money(r.out_inr),text(r.quality)];
 if(hasSource){const a=element('a','Source');if(/^https?:\/\//i.test(r.source||'')){a.href=r.source;a.rel='noreferrer';v.push(a);}else v.push('Not provided');}return v;});
 list.replaceChildren(table(header,values));list.querySelector('table').id='records';if(!values.length)list.append(element('p','No matching prices.'));}
 q.oninput=layer.onchange=render;render();
}
function analyst(r){
 const log=byId('messages');log.replaceChildren();
 const top=visibleMoves(r)[0],pairs=[['Which move saves money first?',top?top.title+' saves '+inr(top.saving)+' per month.':'None, plan is optimized.',/top|first|move|why/i],['How much could we save?',lakh(visibleSaving(r))+' per month.',/sav|reduc|cost/i],['What is the chance of going over budget?',riskText(r.risk.before)+' today'+(r.tasks.some(t=>taskLocked(t.id))?'.':' and '+riskText(r.risk.after)+' after the moves.'),/risk|budget|volume/i]];
 function exchange(q,a,delay){log.append(element('div',q,'question'));const reply=element('div',null,'answer');log.append(reply);const fill=()=>reply.append(element('h3',a));delay?setTimeout(fill,350):fill();}
 pairs.slice(0,2).forEach(p=>exchange(p[0],p[1]));byId('chat-form').onsubmit=e=>{e.preventDefault();const input=byId('question'),q=input.value.trim();if(!q)return;exchange(q,pairs.find(p=>p[2].test(q))?.[1]||'The available data covers the spend increase, volume growth and savings on the recommended plan.',true);input.value='';};
}
function settings(r){
 const host=byId('report');host.replaceChildren();const form=element('form');form.id='settings';host.append(form);
 const link=element('a','Engine test','btn');link.href='test.html';form.append(link,btn('Delete workspace',()=>{
 if(!confirm('Remove this local workspace and restore the default company?'))return;
 for(const key of [workspaceKey(state.inputs.setup.company),optionKey(state.inputs.setup),'ascend_layout_v1:'+state.inputs.setup.company,storageKey])Store.set(key,null);
 location.href='data-import.html';
 }));
}
