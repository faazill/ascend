// Boundary tests for the hosted loader, direct-file fallback and validation.
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const kv=new Map(),requests=[];
const ctx=vm.createContext({URL,structuredClone,console,location:{protocol:'https:'},window:{name:''},document:{querySelector:()=>({src:'https://example.org/repo/js/data.js'})},localStorage:{getItem:k=>kv.get(k)||null,setItem:(k,v)=>kv.set(k,v)},fetch:async url=>{requests.push(url.pathname);return {ok:true,text:async()=>read(url.pathname.replace('/repo/',''))};}});
for(const n of ['data-fallback','data','validate','format'])vm.runInContext(read('js/'+n+'.js'),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
 const hosted=await run('loadInputs()');assert.equal(requests.length,5);assert.equal(requests.every(s=>s.startsWith('/repo/data/')),true);
 assert.equal(ctx.validate(hosted).some(i=>i.level==='error'),false);
 const copy=structuredClone(hosted);copy.usage[0].in_mtok='-1';
 assert.ok(ctx.validate(copy).some(i=>i.text.includes('usage.csv, row 2, in_mtok')));
 const csv='\uFEFF month, line_id, vendor, layer, description, amount_inr\r\n 2026-11, M02, "ACME, Ltd.", Models, "two ""quoted""\r\nlines", 102.5\r\n\r\n';
 const row=ctx.parseTable(csv,'bills.csv')[0];assert.equal(row.vendor,'ACME, Ltd.');assert.equal(row.description,'two "quoted"\nlines');
 assert.throws(()=>ctx.parseTable('month,vendor\n2026-10,X','bills.csv'),/missing column line_id/);
 await assert.rejects(run("loadInputs({setup:'{}'})"),/prices.csv: missing file/);
 ctx.location.protocol='file:';requests.length=0;
 const direct=await run("loadInputs('default')");assert.deepEqual(direct,hosted);assert.equal(requests.length,0);
 const alt=structuredClone(direct);alt.setup.company='Uploaded company';ctx.raw=ctx.asRaw(alt);run("Store.set(storageKey,raw);cachedInputs=null");
 assert.equal((await run('loadInputs()')).setup.company,'Uploaded company');
 assert.equal(await run('lakh(-12345678)'),'-₹1.23 crore');assert.equal(await run('inr(0)'),'₹0');
 console.log('PASS hosted subfolder fetch, offline fallback, persistent imports, CSV quotation, BOM, row/column validation, missing files and INR formatting.');
})().catch(e=>{console.error(e);process.exitCode=1;});
