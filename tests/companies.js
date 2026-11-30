'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{performance}=require('node:perf_hooks');
const root=path.join(__dirname,'..'),E=require('../js/engine.js');
const context=vm.createContext({PUBLIC_SITE:JSON.parse(fs.readFileSync(path.join(root,"data/site.json"),"utf8")),ASCEND_ENGINE:E,performance,structuredClone,Intl,console});
for(const name of ['format','bridge','checks'])vm.runInContext(fs.readFileSync(path.join(root,'js/'+name+'.js'),'utf8'),context);
let failed=false;
for(const name of ['lender','startup','heavy-gpu']){
 const inputs=E.loadInputs(path.join(root,'data/samples',name));inputs.prices=E.parseCSV(inputs.pricesCsv);
 const times=[],ranked=new Set();let result;
 for(let run=0;run<20;run++){const out=context.executeAnalysis(inputs);result=out.result;times.push(out.time);ranked.add(JSON.stringify(result.moves));}
 times.sort((a,b)=>a-b);
 const checks=context.sanity(result,inputs);
 checks.push({name:'Determinism',ok:ranked.size===1,actual:ranked.size+' distinct ranked lists'});
 for(const {name,data} of context.edgeCases(inputs)){try{const r=context.executeAnalysis(data).result;checks.push({name,ok:Number.isFinite(r.spend.total),actual:E.inr(r.spend.total)});}catch(e){checks.push({name,ok:false,actual:e.message});}}
 checks.push({name:'Performance',ok:times.at(-1)<2000,actual:[times[0],(times[9]+times[10])/2,times.at(-1)].map(n=>n.toFixed(1)).join(' / ')+' ms'});
 console.log(name, E.inr(result.spend.total), E.inr(result.totals.saving),result.moves[0]?.title);
 for(const c of checks){console.log(c.ok?'PASS':'FAIL',c.name,c.actual);if(!c.ok)failed=true;}
}
process.exitCode=Number(failed);
