'use strict';
const state={result:null,inputs:null,issues:[],time:null};
const optionKey=s=>'ascend_options_v1:'+s?.company;
function runEngine(inputs,options={}){
 return new Promise((resolve,reject)=>{
 const started=performance.now();
 const source='self.window=self;\n'+ENGINE_SOURCE+'\n'+BRIDGE_SOURCE+'\nonmessage=e=>{try{postMessage(executeAnalysis(...e.data))}catch(err){postMessage({error:err.message})}}';
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'})),worker=new Worker(url);
 const finish=()=>{worker.terminate();URL.revokeObjectURL(url);};
 worker.onmessage=e=>{finish();e.data.error?reject(Error(e.data.error)):resolve({...e.data,engineTime:e.data.time,time:performance.now()-started});};
 worker.onerror=e=>{finish();reject(Error(e.message||'Analysis worker unavailable.'));};worker.postMessage([inputs,options]);
 });
}
let generation=0;
async function analyzeSet(inputs,options=Store.get(optionKey(inputs.setup))||{}){
 const current=++generation,issues=validate(inputs);
 if(issues.some(i=>i.level==='error'))throw Object.assign(Error(issues.map(i=>i.text).join('\n')),{issues});
 const effective=structuredClone(inputs);
 if(options.budget!=null)effective.setup.budget_monthly_inr=options.budget;
 document.documentElement.classList.add('running');
 try{
 const out=await runEngine(effective,options);
 if(current!==generation)return false;
 Object.assign(state,out,{inputs,options,issues});
 console.info('ASCEND result fields',Object.fromEntries(Object.entries(out.result).map(([k,v])=>[k,Array.isArray(v)?'array':typeof v==='object'?Object.keys(v):typeof v])));
 return true;
 }finally{if(current===generation)document.documentElement.classList.remove('running');}
}
