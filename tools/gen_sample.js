// Makes the made-up demo bills, usage and outcome files (deterministic). Run: node gen_demo.js
'use strict';
const fs = require('fs'), path = require('path');
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const baseDir=path.join(__dirname,'../data'), target=process.argv[2]||'all', seed=Number(process.argv[3]||2026);
const names=['lender','startup','heavy-gpu'];
for(const name of target==='all'?names:[target]){
 if(!names.includes(name))throw Error('Choose lender, startup, heavy-gpu or all.');
 const dir=path.join(baseDir,'samples',name);fs.mkdirSync(dir,{recursive:true});
 if(name==='lender'){for(const file of ['prices.csv','bills.csv','usage.csv','outcomes.csv','company_setup.json'])fs.copyFileSync(path.join(baseDir,file),path.join(dir,file));continue;}
 fs.copyFileSync(path.join(baseDir,'prices.csv'),path.join(dir,'prices.csv'));
 const setup=JSON.parse(fs.readFileSync(path.join(baseDir,'company_setup.json'),'utf8'));
 const r=rng(seed),noise=p=>1+(r()*2-1)*p;
const prices = {};
fs.readFileSync(path.join(dir,'prices.csv'),'utf8').trim().split('\n').slice(1).forEach(l=>{const c=l.split(',');prices[c[0]]={price:+c[6],out:+c[7],vendor:c[4],item:c[3]}});

const months = ['2026-06','2026-07','2026-08','2026-09','2026-10','2026-11'];
let tasks = [
  { id:'support',   model:'M07', nov:160000, g:0.06, inT:2000,  outT:400,  outc:0.31 },
  { id:'docsearch', model:'M09', nov:108000, g:0.09, inT:6000,  outT:300,  outc:0.93 },
  { id:'loandocs',  model:'M02', nov:26000,  g:0.04, inT:12000, outT:1500, outc:0.98 },
  { id:'assistant', model:'M10', nov:85000,  g:0.07, inT:3000,  outT:500,  outc:1.0 }
];
if(name==='startup'){
 setup.company='Malabar Support Systems';setup.budget_monthly_inr=155000;
 setup.assets=setup.assets.filter(a=>['app_server','obs_pro','hosting','s3'].includes(a.id));
 setup.tasks=setup.tasks.filter(t=>['support','loandocs'].includes(t.id));
 setup.tasks[1].name='Document summarizer';setup.tasks[1].outcome='summaries delivered';setup.tasks[1].outcome_unit='summary';
 tasks=tasks.filter(t=>setup.tasks.some(s=>s.id===t.id));setup.tool_needs={'Observability':setup.tool_needs.Observability};
 }else{
 setup.company='Deccan Compute Services';setup.budget_monthly_inr=2450000;
 setup.assets=setup.assets.filter(a=>a.id!=='gpu_l4');setup.assets.find(a=>a.id==='gpu_h100').qty=4;
 }
 const fixed=setup.assets.reduce((s,a)=>s+prices[a.price_id].price*a.qty*(a.hours||1),0);
 const api=tasks.filter(t=>t.model!=='M10');
 const before=api.reduce((s,t)=>s+t.nov*(t.inT*prices[t.model].price+t.outT*prices[t.model].out)/1e6/(1+t.g),0);
 const scale=((name==='startup'?150000:2500000)-fixed)/before;api.forEach(t=>t.nov*=scale);
 fs.writeFileSync(path.join(dir,'company_setup.json'),JSON.stringify(setup,null,2)+'\n');
const usage=['month,task,model,requests,in_mtok,out_mtok'], bills=['month,line_id,vendor,layer,description,amount_inr'], outs=['month,task,outcomes'];
months.forEach((m,i)=>{
  tasks.forEach(t=>{
    const req = Math.round(t.nov/Math.pow(1+t.g,5-i)*noise(0.03));
    const inM=+(req*t.inT*noise(0.02)/1e6).toFixed(3), outM=+(req*t.outT*noise(0.02)/1e6).toFixed(3);
    usage.push([m,t.id,t.model,req,inM,outM].join(','));
    outs.push([m,t.id,Math.round(req*t.outc*noise(0.02))].join(','));
    if(t.model!=='M10'){const p=prices[t.model];
      bills.push([m,t.model,p.vendor,'Models',p.item+' API usage',Math.round((inM*p.price+outM*p.out)*noise(0.012))].join(','));}
  });
  setup.assets.forEach(a=>{
    const p=prices[a.price_id]; let qty=a.qty, amt;
    if(a.id==='seats') qty=Math.min(60,50+i*2);
    if(a.id==='vreads') qty=Math.round(a.qty*(0.7+0.06*i));
    amt = p.price*qty*(a.hours||1);
    bills.push([m,a.price_id,p.vendor,a.layer,a.name.replace(/,/g,''),Math.round(amt)].join(','));
  });
});
fs.writeFileSync(path.join(dir,'usage.csv'),usage.join('\n')+'\n');
fs.writeFileSync(path.join(dir,'bills.csv'),bills.join('\n')+'\n');
fs.writeFileSync(path.join(dir,'outcomes.csv'),outs.join('\n')+'\n');
console.log('wrote usage.csv, bills.csv, outcomes.csv');

}
