'use strict';
function element(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
function download(name,text,type='text/plain'){const url=URL.createObjectURL(new Blob([text],{type}));const a=element('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function pickers(host,onChange){
 const chosen={};
 Object.entries(files).forEach(([k,name])=>{
 const label=element('label',({prices:'Prices',bills:'Bills',usage:'Usage',outcomes:'Outcomes',setup:'Company setup'})[k],'file-line');
 const input=element('input');input.type='file';input.accept=k==='setup'?'.json,.txt':'.csv,.txt';label.append(input);host.append(label);
 input.onchange=()=>{if(input.files[0])chosen[k]=input.files[0];else delete chosen[k];onChange?.(chosen);};
 label.ondragover=e=>e.preventDefault();label.ondrop=e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f){chosen[k]=f;input.files=e.dataTransfer.files;onChange?.(chosen);}};
 });
 return chosen;
}
function importScreen(){
 let root=document.querySelector('#import-ui');
 if(document.body.dataset.screen==='data-import'){
  const sources=[
   ['FOCUS billing export','Standardised billing and usage charges.','M4 3h12l4 4v14H4z M8 11h8m-8 4h8'],
   ['Cloud billing','Costs from AWS, Google Cloud and Azure.','M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11-1 4.5 4.5 0 0 0 1 9z'],
   ['AI gateway logs','Request volume and routing by service.','M3 6h6v5H3z M15 14h6v5h-6z M9 8h5v8h1'],
   ['Model provider usage','Input and output tokens by model.','M4 20V9m6 11V4m6 16v-8m5 8H2'],
   ['Copilot and software seat reports','Assigned seats and active users.','M5 20v-3a5 5 0 0 1 10 0v3 M10 4a3 3 0 1 0 .01 0 M16 12q5 0 5 5'],
   ['CSV file upload','Load prices, bills, usage, outcomes and company setup.','M4 17v4h16v-4 M12 16V3m-5 5 5-5 5 5']
  ];
  let filesPanel;
  for(const [name,description,path] of sources){
   const row=element('div',null,'connection-row'),icon=element('span',null,'connection-icon'),copy=element('div'),b=element('button','Connect','btn'),content=element('div');
   icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
   copy.append(element('h3',name),element('p',description));row.append(icon,copy,b);root.append(row,content);content.hidden=true;
   if(name==='CSV file upload')filesPanel=content;else content.append(element('p','Coming soon, tell us which you need','connection-note'));
   b.setAttribute('aria-expanded','false');b.onclick=()=>{content.hidden=!content.hidden;b.setAttribute('aria-expanded',String(!content.hidden));};
  }
  root=filesPanel;
 }
 const form=element('div'),actions=element('div',null,'action-row'),output=element('div');output.setAttribute('role','status');
 root.append(form,actions,output);let revision=0;
 const chosen=pickers(form,async picked=>{
 const id=++revision,partial={},issues=[];
 for(const [key,f] of Object.entries(picked))try{
 const text=await f.text();partial[key]=key==='setup'?JSON.parse(text.replace(/^\uFEFF/,'')):parseTable(text,files[key]);
 }catch(e){issues.push({level:'error',file:files[key],text:files[key]+': '+e.message});}
 if(Object.keys(partial).length===Object.keys(files).length)issues.push(...validate(partial));
 if(id===revision)status(partial,issues);
 });
 function status(inputs,issues=[]){
 output.replaceChildren();const t=element('table'),head=t.createTHead().insertRow();
 ['File','Rows','Status'].forEach(x=>head.append(element('th',x)));
 for(const [k,file] of Object.entries(files)){
 const list=issues.filter(i=>i.file===file),row=t.insertRow();
 [file,inputs?.[k]?(k==='setup'?'1':inputs[k].length):'–',list.some(i=>i.level==='error'||!i.level)?'Error':list.length?'Warning':inputs?.[k]?'OK':'Waiting'].forEach(v=>row.insertCell().textContent=v);}
 const scroll=element('div',null,'scroll');scroll.append(t);output.append(scroll);
 issues.forEach(i=>output.append(element('p',i.text)));if(state.time!=null)output.append(element('small','Analysis time: '+number(state.time)+' ms'));
 }
 function button(text,fn){const b=element('button',text,'btn');actions.append(b);b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){status(null,e.issues||[]);output.append(element('p',e.message));}finally{b.disabled=false;}};}
 async function run(isDefault){
 const inputs=await loadInputs(isDefault?'default':Object.keys(chosen).length?chosen:undefined);
 if(!await analyzeSet(inputs))return;Store.set(storageKey,isDefault?null:asRaw(inputs));cachedInputs=inputs;
 Store.set('ascend_runtime',state.time);location.href='overview.html';
 }
 button('Run analysis',()=>run(false));button('Use default company',()=>run(true));
 for(const k of Object.keys(columns))button(k+' template',()=>download(files[k],columns[k]+'\n','text/csv'));
 button('Download current inputs',async()=>download('ascend-inputs.json',JSON.stringify(asRaw(await loadInputs()),null,2),'application/json'));
 status(state.inputs,state.issues);
}
