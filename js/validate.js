'use strict';
function validate(data){
 const issues=[];
 const record=(level,file,row,col,msg)=>issues.push({level,file:files[file],text:files[file]+', row '+row+', '+col+': '+msg});
 const error=(...args)=>record('error',...args), warn=(...args)=>record('warning',...args);
 const check=(f,row,k,v,max=Infinity,min=0)=>{
 if(v==null||v===''||!['number','string'].includes(typeof v)||!Number.isFinite(+v)||+v<min||+v>max)error(f,row,k,'expected a number between '+min+' and '+(max===Infinity?'a finite upper limit':max)+'.');};
 const s=data.setup,prices=new Map(data.prices.map(p=>[p.id,p]));
 for(const [k,nums] of Object.entries({prices:['price_inr','out_inr','quality'],bills:['amount_inr'],usage:['requests','in_mtok','out_mtok'],outcomes:['outcomes']})){
  const seen=new Set();
  for(const r of data[k]){
   for(const n of nums){
    if(k==='prices'&&r[n]===''){if(n==='price_inr'||r.category==='LLM API')warn(k,r._line,n,'unknown for '+r.id+'; incomplete prices are excluded.');continue;}
    check(k,r._line,n,r[n],n==='quality'?100:Infinity);
   }
   for(const col of columns[k].split(',').filter(v=>!nums.includes(v)))if(!r[col])error(k,r._line,col,'required.');
   if(k==='prices'){if(r.id in Object.prototype)error(k,r._line,'id','reserved ID.');if(seen.has(r.id))error(k,r._line,'id','duplicate '+r.id);seen.add(r.id);}
   if(k!=='prices'&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month))error(k,r._line,'month','expected YYYY-MM.');
   if(k==='bills'&&!prices.has(r.line_id))warn(k,r._line,'line_id','no price for '+r.line_id);
  }
 }
 if(!s||typeof s!=='object'){error('setup',1,'setup','expected an object.');return issues;}
 if(!s.company?.trim?.())error('setup',1,'company','required.');
 check('setup',1,'budget_monthly_inr',s.budget_monthly_inr);
 for(const k of ['tasks','assets','people'])if(!Array.isArray(s[k]))error('setup',1,k,'expected a list.');
 if(!s.team||typeof s.team!=='object')error('setup',1,'team','required.');
 if(issues.some(i=>i.level==='error'))return issues;
 check('setup',1,'team.ml_engineers',s.team.ml_engineers);check('setup',1,'team.working_days_per_month',s.team.working_days_per_month,Infinity,1);
 const eng=prices.get(s.team.engineer_cost_price_id);
 if(!eng||eng.price_inr==='')error('setup',1,'team.engineer_cost_price_id','a priced engineer is required.');
 for(const k of ['tasks','assets','people']){
  const ids=new Set();
  s[k].forEach((r,i)=>{
   const path=k+'['+i+']',err=(field,msg)=>error('setup',i+1,path+'.'+field,msg);
   if(!r||typeof r!=='object'){err(k,'invalid entry');return;}
   if(k!=='people'){if(!r.id||ids.has(r.id))err('id','missing or duplicated ID');ids.add(r.id);}
   if(r.id in Object.prototype)err('id','reserved ID.');
   if(k==='assets'&&(!r.name||!r.layer))err('name / layer','required.');
   if(k==='tasks'){
    for(const field of ['name','outcome','outcome_unit'])if(!r[field])err(field,'required.');
    if(typeof r.realtime!=='boolean')err('realtime','expected true or false.');
    for(const n of ['easy_share','repeat_rate','trim_potential','min_quality'])check('setup',i+1,path+'.'+n,r[n],n==='min_quality'?100:1);
   }else{
    check('setup',i+1,path+'.qty',r.qty);
    if(k==='assets'&&typeof r.locked!=='boolean')err('locked','expected true or false.');
    if(r.locked&&!r.committed_until)err('committed_until','required for a locked asset.');
    const p=prices.get(r.price_id);
    if(!p||p.price_inr===''){warn('setup',i+1,path+'.price_id','unknown price '+r.price_id);if(k==='people')err('price_id','engine requires a priced people row.');}
    if(r.hours!=null||p?.unit==='hour')check('setup',i+1,path+'.hours',r.hours,Infinity,Number.MIN_VALUE);
    if(r.hosts!=null&&!Array.isArray(r.hosts))err('hosts','expected a list.');
    if(r.hosts?.length){check('setup',i+1,path+'.tokens_per_sec',r.tokens_per_sec,Infinity,Number.MIN_VALUE);check('setup',i+1,path+'.max_util',r.max_util,1);}
    if(r.hosts?.length&&!r.hours)err('hours','required for a hosting GPU.');
    if(r.measured_util!=null)check('setup',i+1,path+'.measured_util',r.measured_util,1);
    if(r.id==='seats')check('setup',i+1,path+'.active_users_30d',r.active_users_30d);
   }
  });
 }
 if(issues.some(i=>i.level==='error'))return issues;
 const months=[...new Set(data.usage.map(r=>r.month))].sort().slice(-3);
 if(!months.length)error('usage',1,'month','no usage records.');
 else if(months.length<3)warn('usage',1,'month','forecast uses fewer months.');
 for(const [category,need] of Object.entries(s.tool_needs||{})){
  check('setup',1,'tool_needs.'+category+'.min_level',need?.min_level);
  if(!s.tool_levels||typeof s.tool_levels!=='object')error('setup',1,'tool_levels','required for tool needs.');
 }
 for(const [id,v] of Object.entries(s.tool_levels||{}))check('setup',1,'tool_levels.'+id,v);
 for(const t of s.tasks){
 const rows=data.usage.filter(r=>r.task===t.id&&months.includes(r.month));
 if(!rows.some(r=>+r.requests>0))warn('usage',rows[0]?._line||1,'requests',t.id+' has no active forecast usage; task omitted.');
 if(!data.outcomes.some(r=>r.task===t.id&&months.includes(r.month)&&+r.outcomes>0))warn('outcomes',1,'outcomes',t.id+' has no positive outcome count; unit cost unavailable.');
 }
 for(const r of data.usage){
 if(!s.tasks.some(t=>t.id===r.task))warn('usage',r._line,'task',r.task+' is absent from setup.');
 if(!prices.has(r.model))warn('usage',r._line,'model','unknown model '+r.model);
 }
 return issues;
}
