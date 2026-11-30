'use strict';
let originalInputs;
const workspaceKey=(company)=>'ascend_planning_ui_v2:'+company;
function workspacePreferences(company=state.inputs.setup.company){
 return {limits:{},edits:{},placements:{},names:{},locks:{},services:[],wires:[],...Store.get(workspaceKey(company))};
}
function saveWorkspace(prefs){Store.set(workspaceKey(originalInputs.setup.company),prefs);}
function planningInputs(inputs,prefs){
 const data=structuredClone(inputs);
 data.setup.assets=data.setup.assets.filter(a=>!prefs.edits['asset:'+a.id]?.removed).map(a=>{
  const edit=prefs.edits['asset:'+a.id]||{};
  for(const k of ['qty','hours','price_id'])if(edit[k]!=null)a[k]=edit[k];
  if(prefs.locks['asset:'+a.id]){a.locked=true;a.committed_until=prefs.locks['asset:'+a.id];}
  return a;
 });
 data.usage=data.usage.filter(row=>!prefs.edits['task:'+row.task+':'+row.model]?.removed).map(row=>{
  const edit=prefs.edits['task:'+row.task+':'+row.model]||{};
  for(const [key,field] of [['inputFactor','in_mtok'],['outputFactor','out_mtok']])if(edit[key]!=null)row[field]=String(Number(row[field])*edit[key]);
  return row;
 });return data;
}
function taskLocked(task,prefs=workspacePreferences()){return Object.keys(prefs.locks).some(id=>id.startsWith('task:'+task+':')&&prefs.locks[id]);}
function visibleMoves(r){
 const prefs=workspacePreferences();return r.moves.filter(m=>!m.task||!taskLocked(m.task,prefs));
}
function visibleSaving(r){return r.totals.saving-r.moves.filter(m=>m.task&&taskLocked(m.task)).reduce((sum,m)=>sum+m.saving,0);}
function serviceFrames(r,prefs=workspacePreferences()){
 const catalog=new Map(state.inputs.prices.map(p=>[p.id,p]));
 const frames=r.tasks.map(t=>({id:t.id,name:t.name,unit:t.unit,unitCost:t.perOutcomeBefore,cards:t.partsBefore.map(part=>{
  const p=catalog.get(part.model),id='task:'+t.id+':'+part.model;
  return {id,task:t.id,title:prefs.names[id]||t.outcome||t.name,resource:p?.item||part.model,p,monthly:part.monthly,score:part.quality,part,locked:!!prefs.locks[id]};
 })}));
 const assets=r.assets.map(a=>{
  const id='asset:'+a.id,p=catalog.get(a.price_id);
  return {id,title:prefs.names[id]||p?.category||a.name,resource:p?.item||a.name,p,asset:a,monthly:a.monthly,score:p?.quality!==''&&p?.quality!=null?Number(p.quality):null,locked:a.locked||!!prefs.locks[id]};
 });
 if(assets.length)frames.push({id:'shared:assets',name:'Shared resources',cards:assets});
 for(const user of prefs.services)frames.push({...user,cards:[]});
 const shared=frames.find(f=>f.id==='shared:assets');
 if(shared)for(const card of [...shared.cards]){
  const target=frames.find(f=>f.id===prefs.placements[card.id]);
  if(target&&target!==shared){shared.cards.splice(shared.cards.indexOf(card),1);target.cards.push(card);}
 }
 return frames;
}
function periodAmount(card,period){
 if(period!=='year')return card.monthly*(period==='week'?7/30:1);
 const data=originalInputs,rows=card.asset?data.bills:data.usage;
 const months=[...new Set(rows.map(row=>row.month))].sort().slice(-6);
 if(months.length!==6)return null;
 if(card.asset&&data.setup.assets.filter(a=>a.price_id===card.p.id).length!==1)return null;
 let total=0;
 for(const month of months){
  const found=rows.filter(row=>row.month===month&&(card.asset?row.line_id===card.p.id:row.task===card.task&&row.model===card.p.id));
  if(!found.length)return null;
  total+=found.reduce((n,row)=>n+(card.asset?Number(row.amount_inr):Number(row.in_mtok)*Number(card.p.price_inr)+Number(row.out_mtok)*Number(card.p.out_inr)),0);
 }
 return total/months.length*12;
}
function budgetScreen(r){
 const prefs=workspacePreferences(),frames=serviceFrames(r,prefs),root=byId('report'),form=element('form');
 root.replaceChildren(form);form.className='budget-form';const inputs=new Map();
 function field(label,value,type='number'){
  const row=element('label',label),input=element('input');input.type=type;input.value=value??'';
  if(type==='number'){input.min=0;input.step='any';}row.append(input);form.append(row);return input;
 }
 const name=field('Workspace name',state.options.workspace||companyLabel(r.company),'text'),budget=field('Monthly budget (₹)',r.spend.budget);
 name.required=budget.required=true;
 const summary=element('p'),warning=element('p',null,'budget-warning');warning.setAttribute('role','status');form.append(summary,warning);
 function limit(key,label){inputs.set(key,field(label,prefs.limits[key]));}
 for(const f of frames){
  form.append(element('h3',f.name));limit('service:'+f.id,'Service limit (₹)');
  for(const c of f.cards)limit(c.id,c.resource+' (₹)');
 }
 function figures(){
  let allocated=0;const exceeded=[];
  for(const f of frames){
   const value=inputs.get('service:'+f.id).value,children=f.cards.reduce((sum,c)=>sum+Number(inputs.get(c.id).value),0);
   allocated+=Math.max(Number(value),children);
   if(value!==''&&children>Number(value))exceeded.push(f.name);
  }
  summary.textContent='Allocated '+lakh(allocated)+' · Unallocated '+lakh(Math.max(0,Number(budget.value)-allocated));
  warning.textContent=[allocated>Number(budget.value)?'Allocations exceed the monthly budget by '+lakh(allocated-Number(budget.value))+'.':'',exceeded.length?'Card limits exceed the service limit for '+exceeded.join(', ')+'.':''].filter(Boolean).join(' ');
 }
 form.oninput=figures;figures();
 form.id='budget-form';const save=element('button','Save','btn black');save.setAttribute('form',form.id);document.querySelector('.actions').replaceChildren(save);
 const status=element('small');status.setAttribute('role','status');form.prepend(status);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;
  try{const opts={...state.options,workspace:name.value.trim(),budget:Number(budget.value)};
   if(!await analyzeSet(state.inputs,opts))return;
   const next=workspacePreferences();for(const [key,input] of inputs){if(input.value==='')delete next.limits[key];else next.limits[key]=Number(input.value);}
   saveWorkspace(next);Store.set(optionKey(state.inputs.setup),opts);sidebar();status.textContent='Saved';
  }catch(err){showError(err);}finally{save.disabled=false;}
 };
}
