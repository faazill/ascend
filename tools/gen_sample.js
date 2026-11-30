// Makes the made-up demo bills, usage and outcome files (deterministic). Run: node gen_demo.js
'use strict';
const fs = require('fs'), path = require('path');
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const r = rng(2026);
const noise = (p) => 1 + (r()*2-1)*p;
const dir = path.join(__dirname, 'data');
const prices = {};
fs.readFileSync(path.join(dir,'prices.csv'),'utf8').trim().split('\n').slice(1).forEach(l=>{const c=l.split(',');prices[c[0]]={price:+c[6],out:+c[7],vendor:c[4],item:c[3]}});
const setup = JSON.parse(fs.readFileSync(path.join(dir,'company_setup.json'),'utf8'));
const months = ['2026-06','2026-07','2026-08','2026-09','2026-10','2026-11'];
const tasks = [
  { id:'support',   model:'M07', nov:160000, g:0.06, inT:2000,  outT:400,  outc:0.31 },
  { id:'docsearch', model:'M09', nov:108000, g:0.09, inT:6000,  outT:300,  outc:0.93 },
  { id:'loandocs',  model:'M02', nov:26000,  g:0.04, inT:12000, outT:1500, outc:0.98 },
  { id:'assistant', model:'M10', nov:85000,  g:0.07, inT:3000,  outT:500,  outc:1.0 }
];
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
