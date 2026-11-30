'use strict';
let boardSession;
const boardPaths={
 undo:'M9 5 4 10l5 5M5 10h9a5 5 0 0 1 0 10',redo:'m15 5 5 5-5 5m4-5h-9a5 5 0 0 0 0 10',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
 lock:'M6 11h12v10H6z M8 11V8a4 4 0 0 1 8 0v3',close:'m6 6 12 12M18 6 6 18'
};
function boardIcon(key,label,action){
 const b=btn('',action);b.className='icon-control';b.title=label;b.setAttribute('aria-label',label);
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+boardPaths[key]+'"/></svg>';return b;
}
function startDiagram(){
 if(!boardSession)boardSession={undo:[],redo:[],scale:1,period:'month',selected:null,focus:null,optimized:false};
 const ui=boardSession,root=byId('diagram'),prefs=workspacePreferences(),r=state.result,frames=serviceFrames(r,prefs);
 const offset=[root.querySelector('.map-scroll')?.scrollLeft||0,root.querySelector('.map-scroll')?.scrollTop||0];
 root.replaceChildren();
 const top=element('div',null,'map-top'),period=element('details',null,'period-menu'),run=btn('Run optimizer',()=>apply(prefs,'run'));run.classList.add('black');
 const periodNames={week:'7 days',month:'30 days',year:'1 year'},menu=element('div');
 period.append(element('summary',periodNames[ui.period]),menu);
 for(const [key,name] of Object.entries(periodNames))menu.append(btn(name,()=>{ui.period=key;startDiagram();}));
 top.append(period,run);root.append(top);
 const layout=element('div',null,'map-layout'),navWrap=element('div',null,'service-nav-wrap'),nav=element('div',null,'service-nav'),canvas=element('div',null,'map-canvas'),scroll=element('div',null,'map-scroll'),world=element('div',null,'map-world'),panel=element('section',null,'card-panel');
 const status=element('p',null,'map-status');status.setAttribute('role','status');root.append(layout,status);
 if(ui.navOpen===undefined)ui.navOpen=true;
 const navToggle=element('button',null,'service-nav-toggle');navToggle.type='button';
 navToggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 7-5 5 5 5"/></svg>';
 const setNavOpen=open=>{ui.navOpen=open;navWrap.classList.toggle('closed',!open);const label=open?'Hide services list':'Show services list';navToggle.title=label;navToggle.setAttribute('aria-label',label);navToggle.setAttribute('aria-expanded',String(open));};
 navToggle.onclick=()=>setNavOpen(!ui.navOpen);
 navWrap.append(navToggle,nav);layout.append(navWrap,canvas);canvas.append(scroll);scroll.append(world);setNavOpen(ui.navOpen);
 const controls=element('div',null,'map-controls');canvas.append(controls);
 const change=(fn)=>{const next=structuredClone(prefs);fn(next);return apply(next);};
 async function apply(next,mode='change'){
  if(ui.busy)return;ui.busy=true;root.inert=true;
  try{
   if(!await analyzeSet(planningInputs(originalInputs,next),state.options))return;
   if(mode==='change'){ui.undo.push(prefs);ui.redo=[];}
   if(mode==='undo'){ui.redo.push(prefs);ui.undo.pop();}
   if(mode==='redo'){ui.undo.push(prefs);ui.redo.pop();}
   saveWorkspace(next);ui.optimized=mode==='run';planScreen(state.result,false);startDiagram();
  }catch(e){status.textContent=e.message;}finally{ui.busy=false;root.inert=false;}
 }
 for(const [key,label,fn] of [['undo','Undo',()=>apply(ui.undo.at(-1),'undo')],['redo','Redo',()=>apply(ui.redo.at(-1),'redo')],['minus','Zoom out',()=>zoom(ui.scale/1.2)],['plus','Zoom in',()=>zoom(ui.scale*1.2)],['fit','Fit diagram',()=>zoom(Math.min(scroll.clientWidth/world.offsetWidth,scroll.clientHeight/world.offsetHeight))]]){
  const b=boardIcon(key,label,fn);if(key==='undo'||key==='redo')b.disabled=!ui[key].length;controls.append(b);
 }
 function zoom(value){ui.scale=Math.min(2,Math.max(.15,value));world.style.zoom=ui.scale;drawWires();}
 nav.append(btn('Add service',()=>{const name=prompt('Service name')?.trim();if(name)change(p=>p.services.push({id:'user:'+crypto.randomUUID(),name}));}));
 const markers=new Map(),sections=new Map();
 for(const f of frames){
  const section=element('section',null,'map-frame'),header=element('header'),cards=element('div',null,'map-cards');
  sections.set(f.id,section);section.classList.toggle('highlight',ui.focus===f.id);
  nav.append(btn(f.name,()=>{ui.focus=f.id;sections.forEach((n,id)=>n.classList.toggle('highlight',id===f.id));section.scrollIntoView({block:'nearest',inline:'nearest'});}));
  header.append(element('h3',f.name));if(Number.isFinite(f.unitCost))header.append(element('small',inr(f.unitCost)+' per '+f.unit));
  section.append(header,cards);world.append(section);
  for(const c of f.cards){
   const card=element('div',null,'resource-card'),open=element('button',null,'card-open');open.type='button';open.onclick=()=>{ui.selected=c.id;startDiagram();};
   card.dataset.layer=c.p?.layer||'';
   const title=element('strong',c.title),dot=element('i',null,'layer-dot');dot.dataset.layer=c.p?.layer;title.prepend(dot);
   open.append(title,element('small',c.resource));
   const amount=periodAmount(c,ui.period),cap=prefs.limits[c.id],factor=ui.period==='week'?7/30:ui.period==='year'?12:1;
   const spend=element('span',lakh(amount)+(cap!=null?' of '+lakh(cap*factor)+' limit':''),'card-spend');
   if(Number.isFinite(amount))open.append(spend,tag('estimate'));
   else open.append(element('small','Six months of attributable costs required'));
   if(Number.isFinite(c.score))open.append(element('small',number(c.score)+'/100','card-score'));
   if(c.locked){const icon=boardIcon('lock','Locked',()=>{}).firstChild;icon.classList.add('card-lock');open.append(icon);open.setAttribute('aria-label',c.title+', locked');}
   card.append(open);for(const side of ['in','out']){
    const port=element('button',null,'wire-port '+side);port.type='button';port.dataset.id=c.id;port.dataset.side=side;port.setAttribute('aria-label',side+' port for '+c.resource);card.append(port);markers.set(c.id+':'+side,port);
    port.onpointerdown=e=>{e.preventDefault();port.setPointerCapture(e.pointerId);const drag=pathNode();wires.append(drag);
     const start=point(port);port.onpointermove=ev=>route(drag,start,local(ev.clientX,ev.clientY));
     const finish=()=>{drag.remove();port.onpointermove=port.onpointerup=port.onpointercancel=null;};
     port.onpointercancel=finish;port.onpointerup=ev=>{const end=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.wire-port');finish();
      if(!end||end===port||end.dataset.side===side||end.dataset.id===c.id||!section.contains(end))return;
      const link=side==='out'?[c.id,end.dataset.id]:[end.dataset.id,c.id];
      if(!prefs.wires.some(w=>w[0]===link[0]&&w[1]===link[1]))change(p=>p.wires.push(link));
     };
    };
   }
   cards.append(card);
   if(ui.selected===c.id)inspect(c);
  }
 }
 const svgNS='http://www.w3.org/2000/svg',wires=document.createElementNS(svgNS,'svg');wires.classList.add('map-wires');world.append(wires);
 function pathNode(){return document.createElementNS(svgNS,'path');}
 function local(x,y){const rect=world.getBoundingClientRect();return [(x-rect.left)/ui.scale,(y-rect.top)/ui.scale];}
 function point(el){const b=el.getBoundingClientRect();return local(b.left+b.width/2,b.top+b.height/2);}
 function route(path,a,b){const bend=Math.max(36,Math.abs(b[0]-a[0])/2);path.setAttribute('d','M'+a.join(' ')+' C'+(a[0]+bend)+' '+a[1]+','+(b[0]-bend)+' '+b[1]+','+b.join(' '));}
 function drawWires(){wires.replaceChildren();for(const [from,to] of prefs.wires){const a=markers.get(from+':out'),b=markers.get(to+':in');if(a&&b){const p=pathNode();route(p,point(a),point(b));wires.append(p);}}}
 const legend=element('div',null,'map-legend');for(const l of layers){const label=element('span',l),d=element('i',null,'layer-dot');d.dataset.layer=l;label.prepend(d);legend.append(label);}root.append(legend);
 if(ui.optimized){for(const t of r.tasks){const after=taskLocked(t.id)?t.fullBefore:t.fullAfter;root.append(line(t.name,'From '+inr(t.fullBefore)+' to '+inr(after)+' a month'));}}
 world.style.zoom=ui.scale;scroll.scrollTo(...offset);requestAnimationFrame(drawWires);
 ui.observer?.disconnect();ui.observer=new ResizeObserver(drawWires);ui.observer.observe(world);
 function inspect(c){
  layout.append(panel);const end=boardIcon('close','Close card details',()=>{ui.selected=null;startDiagram();});panel.append(end,element('h3',c.resource));
  const form=element('form'),fields={};panel.append(form);
  function field(key,label,value,disabled=false,kind='number'){
   const wrap=element('label',label),input=element('input');input.type=kind;input.value=value??'';input.disabled=disabled;input.required=kind==='number'&&key!=='limit';input.min='0';input.step='any';wrap.append(input);form.append(wrap);fields[key]=input;return input;
  }
  form.append(line('Price item',c.p.id),line(c.p.unit,inr(Number(c.p.price_inr))));
  let placement,price;
  if(c.asset){
   const label=element('label','Service');placement=element('select');
   for(const frame of frames)placement.add(new Option(frame.name,frame.id));
   placement.value=prefs.placements[c.id]||'shared:assets';placement.disabled=c.locked;label.append(placement);form.append(label);
   const priceLabel=element('label','Resource');price=element('select');
   for(const item of state.inputs.prices.filter(p=>p.layer===c.p.layer&&p.category===c.p.category&&p.unit===c.p.unit&&p.price_inr!==''))price.add(new Option(item.item,item.id));
   price.value=c.p.id;price.disabled=c.locked;priceLabel.append(price);form.append(priceLabel);
  }
  if(c.part){form.append(line('Output per '+c.p.unit,inr(Number(c.p.out_inr))));field('inputFactor','Input in millions of tokens',c.part.inputMtok,c.locked||!c.part.inputMtok);field('outputFactor','Output in millions of tokens',c.part.outputMtok,c.locked||!c.part.outputMtok);}
  if(c.asset){field('qty','Quantity',c.asset.qty,c.locked);if(c.asset.hours!=null)field('hours','Hours',c.asset.hours,c.locked);}
  field('limit','Monthly limit (₹)',prefs.limits[c.id]);
  const importedLock=originalInputs.setup.assets.some(a=>'asset:'+a.id===c.id&&a.locked);
  const label=element('label','Lock'),lock=element('input');lock.type='checkbox';lock.checked=c.locked;lock.disabled=importedLock;label.prepend(lock);form.append(label);
  const until=c.asset&&field('until','Commitment ends',c.asset.committed_until||'',importedLock,'date');
  if(until){until.parentElement.hidden=!lock.checked;until.required=lock.checked;}
  lock.onchange=()=>{if(until){until.parentElement.hidden=!lock.checked;until.required=lock.checked;}};
  const save=element('button','Save','btn black');form.append(save);form.onsubmit=e=>{e.preventDefault();change(p=>{
   const edit=p.edits[c.id]||={};
   if(price&&!price.disabled)edit.price_id=price.value;
   if(placement&&!placement.disabled&&placement.value!==(p.placements[c.id]||'shared:assets')){
    p.placements[c.id]=placement.value;p.wires=p.wires.filter(w=>!w.includes(c.id));
   }
   for(const k of ['qty','hours'])if(fields[k]&&!fields[k].disabled)edit[k]=Number(fields[k].value);
   for(const [k,base] of [['inputFactor',c.part?.inputMtok],['outputFactor',c.part?.outputMtok]])if(fields[k]&&!fields[k].disabled&&base)edit[k]=(edit[k]??1)*Number(fields[k].value)/base;
   if(fields.limit.value==='')delete p.limits[c.id];else p.limits[c.id]=Number(fields.limit.value);
   if(!importedLock){if(lock.checked)p.locks[c.id]=until?until.value:true;else delete p.locks[c.id];}
  });};
  const rename=btn('Rename',()=>{const name=prompt('Card name',c.title)?.trim();if(name)change(p=>p.names[c.id]=name);});
  const del=btn('Delete',()=>{if(confirm('Delete this card?'))change(p=>{(p.edits[c.id]||={}).removed=true;delete p.limits[c.id];p.wires=p.wires.filter(w=>!w.includes(c.id));});});rename.disabled=del.disabled=c.locked;panel.append(rename,del);
 }
}
