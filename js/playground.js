'use strict';
let disposeDiagram;
function startDiagram(){
 disposeDiagram?.();
 const listeners=new AbortController(),opts={signal:listeners.signal},find=byId,view=find('viewport'),world=find('world');
 let model=state.inputs,r=state.result,c=Object.fromEntries(model.prices.map(p=>[p.id,p]));
 const key='ascend_layout_v1:'+model.setup.company,initialLayout=()=>{
 // Only draw relationships explicitly present in workload or host records.
 const edges=[],seen=new Set();
 for(const u of model.usage){const id=u.task+'/'+u.model;if(seen.has(id))continue;seen.add(id);
 edges.push([u.task+'/router',id]);for(const a of model.setup.assets)if(a.hosts?.includes(u.model))edges.push([id,'asset/'+a.id]);}
 return {pos:{},offset:{},edges,hidden:[],extra:[],names:{},optimized:false};};
 let diagram=Store.get(key)||initialLayout(),plan={nodes:[],edges:[]},selected=new Set(),service=model.setup.tasks[0]?.id,scale=1,pan={x:0,y:0},mode=false;
 let history=[],future=[],gesture=null,diagramWidth=1700,diagramHeight=600,frames=[],editSerial=0;
 const pointers=new Map(),snap=x=>Math.round(x/20)*20,clone=structuredClone;
 const message=t=>find('notice').textContent=t;
 const svg=(type,attrs)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',type);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
 const lanes=['Users and traffic','App and gateway','Models','GPUs and compute','Data','Tooling','People'];
 const lane=n=>({traffic:0,router:1,model:2,gpu:3,compute:3,data:4,tool:5,people:6})[n.role];
 function assetRole(p){if(p?.category==='GPU')return 'gpu';if(p?.layer==='Models')return 'model';if(p?.layer==='Data and storage'||p?.category==='Vector database'||p?.id==='I02')return 'data';if(p?.layer==='People and other')return 'people';return p?.layer==='Tooling'?'tool':'compute';}
 function build(){
 const nodes=[],groups=[...model.setup.tasks.map(t=>({id:t.id,name:t.name})),{id:'shared',name:'Shared'}];
 let y=60;frames=[];
 for(const g of groups){
 const items=[],t=r.tasks.find(t=>t.id===g.id),after=diagram.optimized,rows=Array(lanes.length).fill(0),off=diagram.offset[g.id]||{x:0,y:0};
 const add=(id,role,name,props={})=>items.push({id,g:g.id,role,name,...props});
 if(g.id!=='shared'){
 add(g.id+'/traffic','traffic','Traffic');add(g.id+'/router','router','Router');
 const parts=t?(after?t.partsAfter:t.partsBefore):[];
 const ids=new Set(parts.map(p=>p.model));
 if(!after)model.usage.filter(u=>u.task===g.id).forEach(u=>ids.add(u.model));
 for(const id of ids){
 const part=parts.find(p=>p.model===id),mov=r.moves.find(m=>m.task===g.id&&m.id===g.id+':model');
 add(g.id+'/'+id,'model',c[id]?.item||id,{price:id,cost:part?.monthly,score:part?.quality,move:mov,task:t,usage:part,locked:false});
 }
 if(after&&t?.cacheAfter)add(g.id+'/cache','tool','Cache',{cost:t.cacheAfter});
 }
 for(const a of r.assets.filter(a=>(a.task||'shared')===g.id)){
 const p=c[a.price_id],m=r.moves.find(m=>m.id===a.id||m.affected?.includes(a.id));
 let cost=a.monthly,name=a.name,move=m;
 if(after&&m?.affected){const retained=m.affected[0]===a.id;cost=retained?m.newMonthly:0;if(retained)name=c[m.newPriceId]?.item||name;}
 else if(after&&m)cost=a.monthly-m.saving;
 if(m?.affected?.length>1)move=null;
 add('asset/'+a.id,assetRole(p),name,{asset:a,price:a.price_id,cost,score:p?.quality?+p.quality:null,locked:a.locked,move,groupMove:m?.affected?.length>1?m:null});
 }
 if(g.id==='shared')for(const a of r.people)add('person/'+a.price_id,'people',a.name,{cost:a.monthly,excluded:true});
 for(const b of diagram.extra.filter(b=>b.g===g.id))add(b.id,assetRole(c[b.price]),c[b.price]?.item||b.price,{price:b.price});
 for(const n of items.filter(n=>!diagram.hidden.includes(n.id))){
 const l=lane(n),i=rows[l]++,pos=diagram.pos[n.id];n.x=(pos?.x??(20+l*240))+off.x;n.y=(pos?.y??(y+80+i*160))+off.y;nodes.push(n);
 }
 const h=120+Math.max(1,...rows)*160;
 frames.push({...g,t,x:off.x,y:y+off.y,h});y+=h+60;
 }
 plan={nodes,edges:diagram.edges.filter(e=>nodes.some(n=>n.id===e[0])&&nodes.some(n=>n.id===e[1]))};
 }
 function snapshot(){return {diagram:clone(diagram),model:clone(model)};}
 function remember(){history.push(snapshot());if(history.length>40)history.shift();future=[];}
 function persist(){Store.set(key,diagram);}
 function change(fn){remember();fn();persist();render();}
 async function applyData(next,log=true){
 const serial=++editSerial;
 const issues=validate(next);if(issues.some(i=>i.level==='error')){message(issues.map(i=>i.text).join(' '));return false;}
 try{if(!await analyzeSet(next,state.options)||serial!==editSerial)return false;
 if(log)remember();model=next;r=state.result;cachedInputs=model;Store.set(storageKey,asRaw(model));diagram.optimized=false;persist();planScreen(r,false);render();return true;
 }catch(e){message(e.message);return false;}
 }
 async function restore(from,to){if(!from.length)return;const old=from.pop();to.push(snapshot());await applyData(old.model,false);diagram=old.diagram;persist();selected.clear();render();}
 function selector(){for(const el of find('blocks').children)el.classList.toggle('selected',selected.has(el.dataset.id));find('remove-block').disabled=!selected.size;}
 function transform(){world.style.transform='translate('+pan.x+'px,'+pan.y+'px) scale('+scale+')';}
 function point(e){const rect=view.getBoundingClientRect();return {x:(e.clientX-rect.left-pan.x)/scale,y:(e.clientY-rect.top-pan.y)/scale};}
 function zoom(f,x,y){const old=scale;scale=Math.max(.32,Math.min(2,scale*f));pan={x:x-(x-pan.x)*scale/old,y:y-(y-pan.y)*scale/old};transform();}
 function fit(){scale=Math.max(.64,Math.min(1,view.clientWidth/diagramWidth,view.clientHeight/diagramHeight));pan={x:0,y:0};transform();}
 function layout(){
 diagramHeight=Math.max(...frames.map(f=>f.y+f.h+40),...plan.nodes.map(n=>n.y+140));diagramWidth=Math.max(1710,...plan.nodes.map(n=>n.x+220));
 world.style.width=diagramWidth+'px';world.style.height=diagramHeight+'px';
 find('lanes').replaceChildren(...lanes.map((l,i)=>{const s=element('span',l);s.style.left=20+i*240+'px';return s;}));
 find('frames').replaceChildren(...frames.map(f=>{const box=element('div',null,'service-frame');box.style.cssText='left:'+f.x+'px;top:'+f.y+'px;width:1690px;height:'+f.h+'px';
 const t=f.t,after=diagram.optimized,title=element('button',diagram.names[f.id]||f.name,'frame-title');title.dataset.group=f.id;
 box.append(title);if(t)box.append(element('span',' · '+lakh(after?t.fullAfter:t.fullBefore)+' / month · '+inr(after?t.perOutcomeAfter:t.perOutcomeBefore)+' per '+t.unit+' · Quality '+number(after?t.qualityAfter:t.qualityBefore)),tag('estimate'));return box;}));transform();
 }
 function nodes(){const group=find('blocks');group.replaceChildren();
 for(const n of plan.nodes){const el=element('div',null,'block');el.tabIndex=0;el.dataset.id=n.id;el.style.left=n.x+'px';el.style.top=n.y+'px';
 el.append(element('small',n.locked?'▣ LOCKED · '+n.asset.committed_until:'FLEXIBLE'),element('strong',n.name),element('span',n.cost!=null?lakh(n.cost)+' / month':'Cost unavailable'));
 if(n.score==null)el.append(element('small','Unscored'));if(n.excluded)el.append(tag('not counted in AI spend'));else if(n.cost!=null)el.append(element('small',percent(n.cost/r.spend.total*100)+' of spend'+(n.score!=null?' · Score '+number(n.score)+' (estimate)':'')));
 if(!plan.edges.some(e=>e.includes(n.id)))el.append(tag('not connected'));
 if(!n.locked&&n.price)el.append(element('small',n.move?'Swap saves '+lakh(n.move.saving)+' a month':n.groupMove?'See combined tool move':'No swap'));
 for(const dir of ['in','out']){const port=element('button',null,'port '+dir);port.dataset.port=dir;port.setAttribute('aria-label',dir+' port for '+n.name);el.append(port);}
 el.onkeydown=e=>{if(e.key==='Enter'){service=n.g;selected=new Set([n.id]);selector();inputs();}};group.append(el);
 }selector();}
 function wires(){
 const host=find('wires');host.replaceChildren();let allocated=0;const labels=[];
 for(const [a,b] of plan.edges){const n=plan.nodes.find(n=>n.id===a),m=plan.nodes.find(n=>n.id===b);
 const attributed=plan.edges.find(e=>e[1]===b)?.[0]===a;const value=m.excluded||!attributed?0:m.cost??0;allocated+=value;
 const x=n.x+184,y=n.y+60,tx=m.x,ty=m.y+60,via=Math.min(n.y,m.y)-12;
 let labelY=via;const lx=(x+tx)/2;while(labels.some(l=>Math.abs(l.x-lx)<140&&Math.abs(l.y-labelY)<20)||frames.some(f=>labelY>=f.y&&labelY<f.y+34)||labelY<40){labelY+=22;}
 labels.push({x:lx,y:labelY});const path='M'+x+' '+y+'h12 V'+labelY+' H'+(tx-12)+' V'+ty+' H'+tx;
 const g=svg('g',{});g.dataset.a=a;g.dataset.b=b;const shares=Math.sqrt(value/(r.spend.total||1));
 g.append(svg('path',{d:path,class:'wire-hit'}),svg('path',{d:path,class:'wire','stroke-width':1+4*shares}),svg('circle',{cx:x+12,cy:labelY,r:2.5}));
 const dot=svg('circle',{r:2.5,class:'moving-dot'});dot.append(svg('animateMotion',{path,dur:(5-3*Math.min(1,shares))+'s',repeatCount:'indefinite'}));g.append(dot);
 const text=svg('text',{x:lx,y:labelY+3,'text-anchor':'middle'});text.textContent=inr(value)+'/month';g.append(svg('rect',{x:lx-68,y:labelY-9,width:136,height:15,fill:'white'}),text);
 function related(id,dir,set){if(set.has(id))return;set.add(id);for(const e of plan.edges)if(e[dir]===id)related(e[1-dir],dir,set);}
 g.onpointerenter=()=>{const seen=new Set();related(a,1,seen);related(b,0,seen);for(const el of find('blocks').children)el.classList.toggle('lit',seen.has(el.dataset.id));for(const el of host.children)el.classList.toggle('lit',seen.has(el.dataset.a)&&seen.has(el.dataset.b));};
 g.onpointerleave=()=>world.querySelectorAll('.lit').forEach(el=>el.classList.remove('lit'));host.append(g);
 }const total=diagram.optimized?r.totals.after:r.spend.total;
 find('flow-check').textContent='Connected cost '+lakh(allocated)+' of '+lakh(total)+(Math.abs(total-allocated)<.01?' ✓':'');
 }
 function inputs(){
 const host=find('inspector'),n=plan.nodes.find(n=>selected.has(n.id));host.replaceChildren();host.parentElement.hidden=!n;
 find('viewport').parentElement.classList.toggle('no-selection',!n);
 if(!n)return;if(selected.size>1){host.append(element('p',number(selected.size)+' blocks selected'));return;}service=n.g;topBar();host.append(element('h4',n.name),tag(n.locked?'LOCKED':'FLEXIBLE'));
 if(n.asset?.committed_until)host.append(element('p','Committed until '+n.asset.committed_until));
 function field(name,value,fn,locked){const label=element('label',name),input=element('input');input.type='number';input.min=0;input.step='any';input.value=value;input.readOnly=!!locked;label.append(input);host.append(label);input.onchange=async()=>{if(input.value!==''&&input.reportValidity())await fn(+input.value);};}
 if(diagram.extra.some(b=>b.id===n.id)&&n.role==='model'){
 const chosen=model.setup.tasks.find(t=>t.id===n.g);
 if(chosen){const fields={};for(const [k,v] of [['month','Usage month (YYYY-MM)'],['requests','Monthly requests'],['in_mtok','Input million tokens'],['out_mtok','Output million tokens']]){
 const l=element('label',v),i=element('input');i.type=k==='month'?'month':'number';i.min=0;i.step='any';l.append(i);host.append(l);fields[k]=i;}
 host.append(btn('Apply workload',async()=>{if(Object.values(fields).some(i=>!i.value||!i.reportValidity()))return message('Enter the complete workload.');const next=clone(model);
 next.usage.push({task:n.g,model:n.price,...Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value]))});
 if(await applyData(next)){diagram.extra=diagram.extra.filter(b=>b.id!==n.id);persist();render();}}));}else host.append(element('p','Select a service when adding a model workload.'));
 }
 if(n.asset){for(const k of ['qty','hours'].filter(k=>n.asset[k]!=null))field(k==='qty'?'Quantity':'Monthly hours',n.asset[k],v=>{const next=clone(model);next.setup.assets.find(a=>a.id===n.asset.id)[k]=v;return applyData(next);},n.locked);
 host.append(element('p','Unit price '+inr(+c[n.price]?.price_inr)));if(n.locked)host.append(element('p',r.contracts.find(v=>v.id===n.asset.id)?.note));}
 if(n.usage&&!diagram.optimized){
 const entries=model.usage.filter(u=>u.task===n.g&&u.model===n.price).sort((a,b)=>b.month.localeCompare(a.month)),latest=entries[0];
 if(latest)for(const k of ['requests','in_mtok','out_mtok'])field(latest.month+' '+({requests:'requests',in_mtok:'input million tokens',out_mtok:'output million tokens'})[k],latest[k],v=>{const next=clone(model);next.usage[model.usage.indexOf(latest)][k]=String(v);return applyData(next);});
 }
 if(n.groupMove)host.append(element('p','Combined move: '+n.groupMove.title+' · '+inr(n.groupMove.saving)+' per month.'));
 if(n.task){const label=id=>c[id]?.item||id;host.append(element('p','Recommended: '+[n.task.plan.primary,n.task.plan.easy].filter(Boolean).map(label).join(' + ')));
 r.moves.filter(v=>v.task===n.g).forEach(v=>host.append(element('p',v.notes)));}
 }
 function valid(a,b){const n=plan.nodes.find(x=>x.id===a),m=plan.nodes.find(x=>x.id===b);
 if(!n||!m||a===b||n.g!==m.g&&n.g!=='shared'&&m.g!=='shared'||plan.edges.some(e=>e[0]===a&&e[1]===b))return false;
 const types={traffic:['router'],router:['model','compute','data','tool'],model:['gpu','data','tool','people'],data:['tool','people'],compute:['tool','gpu','data'],tool:['people']};return !!types[n.role]?.includes(m.role);}
 async function remove(){if(!selected.size)return;if(plan.nodes.some(n=>selected.has(n.id)&&n.locked)){message('Locked items must stay in the plan.');return;}
 const chosen=plan.nodes.filter(n=>selected.has(n.id)),assets=new Set(chosen.filter(n=>n.asset).map(n=>n.asset.id));
 const modelSlots=chosen.filter(n=>n.task&&n.price),next=clone(model);
 next.setup.assets=next.setup.assets.filter(a=>!assets.has(a.id));
 next.usage=next.usage.filter(u=>!modelSlots.some(n=>u.task===n.g&&u.model===n.price));
 if(assets.size||modelSlots.length){if(!await applyData(next))return;}else remember();
 diagram.hidden.push(...selected);diagram.extra=diagram.extra.filter(n=>!selected.has(n.id));diagram.edges=diagram.edges.filter(e=>!selected.has(e[0])&&!selected.has(e[1]));selected.clear();persist();render();}
 function topBar(){
 const bar=find('diagram-stats');bar.replaceChildren();const t=r.tasks.find(t=>t.id===service)||r.tasks[0],after=diagram.optimized;
 const choose=element('select');choose.setAttribute('aria-label','Service for editing and outcome cost');
 for(const f of frames)choose.add(new Option(f.name,f.id));
 choose.value=service||t?.id||'shared';choose.onchange=()=>{service=choose.value;selected.clear();selector();inputs();topBar();};
 bar.append(choose,tag(lakh(after?r.totals.after:r.spend.total)+' per month'));
 if(t&&service!=='shared')bar.append(tag(inr(after?t.perOutcomeAfter:t.perOutcomeBefore)+' per '+t.unit));
 }
 function render(){build();layout();nodes();wires();inputs();topBar();find('undo').disabled=!history.length;find('redo').disabled=!future.length;
 find('plan-mode').textContent=diagram.optimized?'Optimized plan':'Current plan';
 const result=find('result');result.replaceChildren();
 if(diagram.optimized){
 const rows=r.tasks.map(t=>[t.name,lakh(t.fullBefore),lakh(t.fullAfter),number(t.qualityBefore)+' → '+number(t.qualityAfter),tag(lakh(t.fullBefore-t.fullAfter),'green')]);
 for(const t of r.tasks){for(const id of new Set([...t.partsBefore,...t.partsAfter].map(b=>b.model))){const before=t.partsBefore.find(p=>p.model===id),after=t.partsAfter.find(p=>p.model===id);const diff=(before?.monthly||0)-(after?.monthly||0);rows.push([t.name+' / '+(c[id]?.item||id),lakh(before?.monthly||0),lakh(after?.monthly||0),number((after||before).quality),tag(lakh(diff),diff<0?'red':'green')]);}}
 for(const a of r.assets){const n=plan.nodes.find(n=>n.asset?.id===a.id);rows.push([a.name,lakh(a.monthly),lakh(n?.cost),'Unscored',n?lakh(a.monthly-n.cost):'Unavailable']);}
 for(const t of r.tasks){const routes=[t.plan.primary,t.plan.easy].filter(Boolean).map(id=>(c[id]?.category==='Self-hosted model'?'Own GPU: ':'API: ')+(c[id]?.item||id));
 result.append(line(t.name,routes.join(' + ')));
 const notes=r.moves.filter(m=>m.task===t.id).map(m=>m.notes);
 result.append(element('p',notes.length?notes.join(' '):'No change recommended.'));
 }
 result.append(table(['Service or block','Before','After','Quality (estimate)','Saving'],rows));}
 }
 find('run').onclick=async()=>{try{await analyzeSet(model,state.options);r=state.result;change(()=>diagram.optimized=true);world.classList.remove('updated');void world.offsetWidth;world.classList.add('updated');}catch(e){message(e.message);}};
 find('undo').onclick=()=>restore(history,future);find('redo').onclick=()=>restore(future,history);find('remove-block').onclick=remove;
 find('arrange').onclick=()=>{change(()=>{diagram.pos={};diagram.offset={};});fit();};
 find('reset').onclick=()=>{change(()=>diagram=initialLayout());fit();};find('fit').onclick=fit;
 find('select-mode').onclick=e=>{mode=!mode;e.currentTarget.setAttribute('aria-pressed',mode);};
 find('zoom-in').onclick=()=>zoom(1.25,view.clientWidth/2,view.clientHeight/2);find('zoom-out').onclick=()=>zoom(.8,view.clientWidth/2,view.clientHeight/2);
 find('add-service').onclick=async()=>{const template=model.setup.tasks.find(t=>t.id===service)||model.setup.tasks[0];if(!template){message('Import task assumptions first.');return;}
 const name=prompt('New service name. Copy workload and assumptions from '+template.name+'?');if(!name?.trim())return;
 const next=clone(model),id='service-'+Date.now().toString(36);next.setup.tasks.push({...template,name:name.trim(),id});
 for(const k of ['usage','outcomes'])next[k].push(...next[k].filter(u=>u.task===template.id).map(u=>({...u,task:id})));await applyData(next);};
 find('rename-service').onclick=async()=>{const next=clone(model),t=next.setup.tasks.find(t=>t.id===service);if(!t)return message('Select a service first.');const name=prompt('Service name',t.name);if(name?.trim()){t.name=name.trim();await applyData(next);}};
 find('delete-service').onclick=async()=>{const t=model.setup.tasks.find(t=>t.id===service);if(!t)return message('Select a service first.');if(model.setup.tasks.length<=1)return message('Keep at least one service.');if(!confirm('Delete '+t.name+' and its task workload?'))return;
 const next=clone(model);next.setup.tasks=next.setup.tasks.filter(t=>t.id!==service);for(const k of ['usage','outcomes'])next[k]=next[k].filter(u=>u.task!==service);for(const a of next.setup.assets)if(a.task===service)delete a.task;await applyData(next);};
 function menu(){const host=find('catalog-menu'),q=find('block-search').value.toLowerCase();host.replaceChildren();for(const l of layers){const rows=model.prices.filter(p=>p.layer===l&&(p.item+' '+p.vendor).toLowerCase().includes(q));if(!rows.length)continue;host.append(element('h4',l));rows.forEach(p=>host.append(btn(p.item,async()=>{
 const g=service||'shared';if(p.layer==='Models'&&plan.nodes.some(n=>n.g===g&&n.price===p.id)){message('This service already contains that model.');find('palette').close();return;}
 const id='block-'+Date.now().toString(36);if(p.layer!=='Models'&&p.price_inr!==''){
 const amount=prompt('Quantity in '+p.unit);if(amount==null||!amount.trim()||!Number.isFinite(+amount)||+amount<=0)return;
 const asset={id,name:p.item,layer:p.layer,price_id:p.id,qty:+amount,locked:false,task:g};
 if(p.unit==='hour'){const hours=prompt('Hours per month');if(!hours||!Number.isFinite(+hours)||+hours<=0)return;asset.hours=+hours;}
 const next=clone(model);next.setup.assets.push(asset);await applyData(next);
 }else change(()=>diagram.extra.push({id,price:p.id,g}));find('palette').close();
 })));}}
 find('add-block').onclick=()=>{menu();find('palette').showModal();};find('block-search').oninput=menu;find('close-palette').onclick=()=>find('palette').close();
  view.addEventListener('wheel',e=>{
    e.preventDefault();const r=view.getBoundingClientRect();
    if(e.shiftKey || Math.abs(e.deltaX)>Math.abs(e.deltaY)){pan.x-=e.deltaX||e.deltaY;pan.y-=e.deltaX?e.deltaY:0;transform();}
    else zoom(Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top);
  },{passive:false,signal:listeners.signal});
  const dist=([a,b])=>Math.hypot(a.x-b.x,a.y-b.y);
  const center=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  view.onpointerdown=e=>{
    if(e.button!==0 && e.button!==1)return;
    e.preventDefault();view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){
      if(gesture?.saved)persist();
      find('marquee').hidden=true;find('preview-wire')?.remove();
      const pts=[...pointers.values()];gesture={type:'pinch',distance:dist(pts),center:center(pts)};return;
    }
    const start=point(e),block=e.target.closest('.block'),port=e.target.closest('.port');
    const frame=e.target.closest('.frame-title');if(frame){selected.clear();selector();inputs();service=frame.dataset.group;topBar();gesture={type:'frame',id:service,start,orig:clone(diagram.offset[service]||{x:0,y:0})};return;}
    if(port){gesture={type:'wire',from:block.dataset.id,dir:port.dataset.port,start};return;}
    if(block){
      if(e.shiftKey && selected.has(block.dataset.id))selected.delete(block.dataset.id);
      else if(e.shiftKey)selected.add(block.dataset.id);
      else if(!selected.has(block.dataset.id))selected=new Set([block.dataset.id]);
      selector();inputs();
      gesture={type:'move',start,orig:plan.nodes.filter(n=>selected.has(n.id)).map(n=>[n,n.x,n.y])};return;
    }
    if(mode||e.shiftKey){gesture={type:'box',start};find('marquee').hidden=false;}
    else gesture={type:'pan',x:e.clientX,y:e.clientY,orig:{...pan}};
  };
  view.onpointermove=e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const g=gesture;
    if(g.type==='pinch' && pointers.size===2){
      const pts=[...pointers.values()],mid=center(pts),d=dist(pts),rect=view.getBoundingClientRect();
      zoom(d/Math.max(1,g.distance),g.center.x-rect.left,g.center.y-rect.top);
      pan.x+=mid.x-g.center.x;pan.y+=mid.y-g.center.y;g.center=mid;g.distance=d;transform();return;
    }
    const pt=point(e);
    if(g.type==='pan'){pan={x:g.orig.x+e.clientX-g.x,y:g.orig.y+e.clientY-g.y};transform();}
    if(g.type==='frame'){if(!g.saved){remember();g.saved=true;}diagram.offset[g.id]={x:snap(g.orig.x+pt.x-g.start.x),y:snap(g.orig.y+pt.y-g.start.y)};build();layout();nodes();wires();}
    if(g.type==='move'){
      const dx=snap(pt.x-g.start.x),dy=snap(pt.y-g.start.y);if(!dx&&!dy&&!g.saved)return;
      if(!g.saved){remember();g.saved=true;}
      for(const [n,x,y] of g.orig){n.x=Math.max(0,x+dx);n.y=Math.max(40,y+dy);const off=diagram.offset[n.g]||{x:0,y:0};diagram.pos[n.id]={x:n.x-off.x,y:n.y-off.y};}
      layout();nodes();wires();
    }
    if(g.type==='box'){
      const x=Math.min(pt.x,g.start.x),y=Math.min(pt.y,g.start.y),w=Math.abs(pt.x-g.start.x),h=Math.abs(pt.y-g.start.y);
      Object.assign(find('marquee').style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      selected=new Set(plan.nodes.filter(n=>n.x<x+w&&n.x+184>x&&n.y<y+h&&n.y+102>y).map(n=>n.id));selector();
    }
    if(g.type==='wire'){
      find('preview-wire')?.remove();
      const p=svg('path',{id:'preview-wire',class:'wire',d:'M'+g.start.x+' '+g.start.y+' H'+pt.x+' V'+pt.y});find('wires').append(p);
    }
  };
  function finish(e){
    if(!gesture)return;
    const g=gesture;pointers.delete(e.pointerId);
    if(g.type==='wire' && e.type==='pointerup'){
      const port=document.elementFromPoint(e.clientX,e.clientY)?.closest('.port');
      if(port && port.dataset.port!==g.dir){
        const id=port.closest('.block').dataset.id;
        const edge=g.dir==='out'?[g.from,id]:[id,g.from];
        if(valid(...edge)){change(()=>diagram.edges.push(edge));message('Connection added.');}
        else message('These ports cannot be connected.');
      }else message('Connect an output port to a compatible input port.');
    }
    find('preview-wire')?.remove();find('marquee').hidden=true;
    if(g.saved)persist();gesture=null;
    if(pointers.size===1){
      const p=[...pointers.values()][0];gesture={type:'pan',orig:{...pan},x:p.x,y:p.y};
    }
    selector();inputs();find('undo').disabled=!history.length;find('redo').disabled=!future.length;
  }
  view.onpointerup=finish;view.onpointercancel=finish;
  view.onkeydown=e=>{
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?find('redo'):find('undo')).click();}
  };
  disposeDiagram=()=>listeners.abort();render();fit();message('Drag ports to connect. Move a service by its name.');
}
