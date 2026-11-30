'use strict';
const files={prices:'prices.csv',bills:'bills.csv',usage:'usage.csv',outcomes:'outcomes.csv',setup:'company_setup.json'};
const columns={
 prices:'id,layer,category,item,vendor,unit,price_inr,out_inr,quality,confidence',
 bills:'month,line_id,vendor,layer,description,amount_inr',usage:'month,task,model,requests,in_mtok,out_mtok',
 outcomes:'month,task,outcomes'};
const storageKey='ascend_inputs_v1';
const dataRoot=new URL('../data/',document.querySelector('script[src$="/data.js"]').src);
const fileSession='ascend-files:'+dataRoot.pathname+'|';
const Store={
 get(key){try{if(location.protocol==='file:'&&window.name.startsWith(fileSession)){
 const values=JSON.parse(window.name.slice(fileSession.length));if(key in values)return values[key];
 }return JSON.parse(localStorage.getItem(key));}catch{return null;}},
 set(key,value){if(location.protocol==='file:'){
 const values=window.name.startsWith(fileSession)?JSON.parse(window.name.slice(fileSession.length)):{};
 values[key]=value;window.name=fileSession+JSON.stringify(values);}
 try{localStorage.setItem(key,JSON.stringify(value));}catch(e){if(location.protocol!=='file:')throw Error('Browser storage could not save this data.');}}
};
function parseTable(text,file){
 const rows=[];let row=[],cell='',quoted=false,closed=false,line=1,start=1;
 const finish=()=>{row.push(cell.trim());if(row.some(Boolean))rows.push({cells:row,line:start});row=[];cell='';closed=false;start=line+1;};
 const input=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<input.length;i++){
  const ch=input[i];
  if(quoted){if(ch==='"'){if(input[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=ch;}
  else if(ch===','){row.push(cell.trim());cell='';closed=false;}
  else if(ch==='\n')finish();
  else if(ch==='"'&&!closed&&!cell.trim()){cell='';quoted=true;}
  else if((closed&&ch.trim())||ch==='"')throw Error(file+', row '+line+': invalid quotation.');
  else cell+=ch;
  if(ch==='\n')line++;
 }
 if(quoted)throw Error(file+', row '+start+': unclosed quoted field.');
 finish();const header=rows.shift()?.cells||[];
 const required=columns[Object.keys(files).find(k=>files[k]===file)].split(',');
 for(const key of required)if(!header.includes(key))throw Error(file+', row 1: missing column '+key+'.');
 if(new Set(header).size!==header.length)throw Error(file+', row 1: duplicate column.');
 return rows.map(({cells,line})=>{if(cells.length!==header.length)throw Error(file+', row '+line+': unexpected column count.');
 return {...Object.fromEntries(header.map((k,i)=>[k,cells[i]])),_line:line};});
}
function decode(raw){
 const inputs={},errors=[];
 for(const [k,file] of Object.entries(files))try{
  if(typeof raw[k]!=='string')throw Error(file+': missing file.');
  inputs[k]=k==='setup'?JSON.parse(raw[k].replace(/^\uFEFF/,'')):parseTable(raw[k],file);
 }catch(e){errors.push({file,text:file+': '+e.message});}
 if(errors.length)throw Object.assign(Error(errors.map(e=>e.text).join('\n')),{issues:errors});
 return inputs;
}
let cachedInputs;
async function loadInputs(source){
 if(!source&&cachedInputs)return cachedInputs;
 let raw={};
 if(!source)raw=Store.get(storageKey);
 if(source&&source!=='default'){
  for(const [key,f] of Object.entries(source))raw[key]=typeof f==='string'?f:await f.text();
 }else if(!raw||source==='default'){
  if(location.protocol==='file:')raw=ASCEND_FALLBACK;
  else {raw={};await Promise.all(Object.entries(files).map(async([key,f])=>{
    const response=await fetch(new URL(f,dataRoot),{cache:'no-cache'});if(!response.ok)throw Error(f+': could not load file.');raw[key]=await response.text();
  }));}
 }
 const result=decode(raw);if(!source)cachedInputs=result;return result;
}
function asRaw(inputs){
 const escape=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 const raw={setup:JSON.stringify(inputs.setup,null,2)};
 for(const key of Object.keys(columns)){
 const head=[...new Set([...columns[key].split(','),...inputs[key].flatMap(r=>Object.keys(r))])].filter(k=>k!=='_line');
 raw[key]=[head.join(','),...inputs[key].map(r=>head.map(k=>escape(r[k])).join(','))].join('\n')+'\n';}
 return raw;
}
