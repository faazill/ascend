function startPlayground(ui) {
  const {catalog:c,budget,save,lakh,num,node,find,metrics}=ui;
  const P=Planner, view=find('viewport'),world=find('world');
  let plan=ui.plan,selected=new Set(),scale=.82,pan={x:0,y:0},mode=false;
  let history=[],future=[],worker=null,workerURL='',job=0;
  const pointers=new Map();
  let gesture=null,diagramWidth,diagramHeight;
  const title=n=>c[n.code]?.item || P.structural[n.code][0];
  const role=n=>P.role(n.code,c);
  const snap=x=>Math.round(x/20)*20;
  const message=t=>find('notice').textContent=t;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const svg=(name,attrs={})=>{
    const element=document.createElementNS('http://www.w3.org/2000/svg',name);
    Object.entries(attrs).forEach(([k,v])=>element.setAttribute(k,v));return element;
  };
  function stopJob() {
    job++;
    if(worker)worker.terminate();worker=null;
    if(workerURL)URL.revokeObjectURL(workerURL);workerURL='';
    find('run').disabled=false;
  }
  function remember() {
    stopJob();history.push(clone(plan));if(history.length>60)history.shift();future=[];
  }
  function persist(){save({circuit:plan});}
  function change(action,financial=true) {
    remember();action();
    if(financial)delete plan.result;
    persist();render();
  }
  function traverse(from,forward,visited=new Set()) {
    if(visited.has(from))return visited;visited.add(from);
    for(const [a,b] of plan.edges)if((forward?a:b)===from)traverse(forward?b:a,forward,visited);
    return visited;
  }
  function transform(){
    world.style.transform='translate('+pan.x+'px,'+pan.y+'px) scale('+scale+')';
  }
  function point(e) {
    const r=view.getBoundingClientRect();
    return {x:(e.clientX-r.left-pan.x)/scale,y:(e.clientY-r.top-pan.y)/scale};
  }
  function zoom(factor,x,y) {
    const old=scale;scale=Math.max(.15,Math.min(2,scale*factor));
    pan={x:x-(x-pan.x)*scale/old,y:y-(y-pan.y)*scale/old};transform();
  }
  function layout() {
    diagramWidth=Math.max(1680,...plan.nodes.map(n=>n.x+230));
    diagramHeight=Math.max(490,...plan.nodes.map(n=>n.y+160));
    world.style.width=diagramWidth+'px';world.style.height=diagramHeight+'px';
    find('lanes').replaceChildren(...P.lanes.map((l,i)=>{
      const el=node('span',l);el.style.left=(20+i*240)+'px';return el;
    }));
    transform();
  }
  function fit(){
    scale=Math.min(1.1,(view.clientWidth-12)/diagramWidth,(view.clientHeight-12)/diagramHeight);
    pan={x:5,y:5};transform();
  }
  function highlight(a,b,on) {
    const upstream=traverse(a,false),downstream=traverse(b,true);
    find('blocks').querySelectorAll('.block').forEach(el=>el.classList.toggle('lit',on && (upstream.has(el.dataset.id)||downstream.has(el.dataset.id))));
    find('wires').querySelectorAll('g').forEach(g=>g.classList.toggle('lit',on && ((upstream.has(g.dataset.a)&&upstream.has(g.dataset.b))||(downstream.has(g.dataset.a)&&downstream.has(g.dataset.b))||(g.dataset.a===a&&g.dataset.b===b))));
  }
  function wires() {
    const el=find('wires');el.replaceChildren();
    const nodes=new Map(plan.nodes.map(n=>[n.id,n]));
    const incoming={},outgoing={};
    for(const [a,b] of plan.edges){(outgoing[a]??=[]).push(b);incoming[b]=(incoming[b]||0)+1;}
    const cache={},unpriced=new Set();
    // Allocate shared downstream services equally among their incoming calls.
    function flow(id) {
      if(cache[id]!==undefined)return cache[id];
      const cost=P.charge(nodes.get(id),c);
      const children=outgoing[id]||[];
      const downstream=children.reduce((v,b)=>v+flow(b)/incoming[b],0);
      if(cost===null || children.some(b=>unpriced.has(b)))unpriced.add(id);
      return cache[id]=(cost||0)+downstream;
    }
    const total=P.summary(plan,c).total;
    plan.edges.forEach(([a,b],i)=>{
      const n=nodes.get(a),m=nodes.get(b);if(!n||!m)return;
      const amount=flow(b)/incoming[b],share=total?amount/total:0;
      const x=n.x+184,y=n.y+51,tx=m.x,ty=m.y+51;
      const mid=x+14+(i%3)*7;
      const transit=Math.max(32,Math.min(n.y,m.y)-14-(i%4)*7);
      let path,labelX,labelY;
      if(Math.abs(y-ty)<1 || tx<=x) {
        path='M'+x+' '+y+' H'+mid+' V'+transit+' H'+(tx-12)+' V'+ty+' H'+tx;
        labelX=(mid+tx-12)/2;labelY=transit-4;
      } else {
        path='M'+x+' '+y+' H'+mid+' V'+ty+' H'+tx;
        labelX=mid;labelY=(ty+y)/2-5;
      }
      const g=svg('g');g.dataset.a=a;g.dataset.b=b;
      const stroke=svg('path',{d:path,class:'wire','stroke-width':1+4*Math.sqrt(share)});
      const hit=svg('path',{d:path,class:'wire-hit'});
      const dot=svg('circle',{r:2.4,class:'moving-dot'});
      dot.append(svg('animateMotion',{dur:(5-3.8*Math.min(1,Math.sqrt(share)))+'s',path,repeatCount:'indefinite'}));
      const label=svg('text',{x:labelX,y:labelY,'text-anchor':'middle'});label.textContent=lakh(amount)+'/mo'+(unpriced.has(b)?' + unpriced':'');
      const desc=svg('title');desc.textContent=title(n)+' → '+title(m)+' · '+ui.money(amount)+'/month';
      g.append(desc,hit,stroke,svg('circle',{cx:mid,cy:tx<=x||Math.abs(y-ty)<1?transit:ty,r:2.6}),dot,label);
      g.onpointerenter=()=>highlight(a,b,true);g.onpointerleave=()=>highlight(a,b,false);el.append(g);
    });
  }
  function selector() {
    for(const el of find('blocks').children)el.classList.toggle('selected',selected.has(el.dataset.id));
    find('remove-block').disabled=!selected.size;
  }
  function inputs() {
    const panel=find('inspector');panel.replaceChildren();
    const nodes=plan.nodes.filter(n=>selected.has(n.id));
    if(nodes.length!==1){panel.append(node('p',nodes.length?nodes.length+' blocks selected':'Select a block to edit its usage.'));return;}
    const n=nodes[0],r=c[n.code];panel.append(node('h4',title(n)));
    function field(key,label) {
      const wrap=node('label',label),input=node('input');input.type='number';input.min=key==='qty'?1:0;
      input.step='any';input.value=n[key];wrap.append(input);panel.append(wrap);
      let started=false;
      input.oninput=()=>{
        const v=input.valueAsNumber;
        if(!Number.isFinite(v)||v<Number(input.min))return;
        if(!started){remember();started=true;}
        n[key]=v;delete plan.result;persist();render(false);
      };
      input.onchange=()=>{started=false;input.value=n[key];};
    }
    if(n.task)panel.append(node('p',n.task));
    if(plan.result) {
      const previous=plan.result.previousGains?.[n.id];
      if(previous!==undefined)panel.append(node('p','Best swap before optimization: +'+num(previous)+' score points.'));
      panel.append(node('p','Best swap now: +'+num(plan.result.gains[n.id]||0)+' score points.'));
    }
    if(r || n.code==='traffic')field('qty',n.code==='traffic'?'Requests per month':r.unit==='GPU hours'||r.unit==='hour'?'Quantity':'Quantity ('+r.unit+')');
    if(r?.layer==='Models'){field('input','Input tokens per month');field('output','Output tokens per month');}
    if(r?.unit==='hour')field('hours','Hours per month, per unit');
    if(r?.category==='Self-hosted model')panel.append(node('p','GPU time is billed on the compute block.'));
    if(r)panel.append(node('small',r.quality==null?'Score uses price confidence.':'Score uses catalog quality.'));
  }
  function nodes() {
    const group=find('blocks'),total=P.summary(plan,c).total;
    const keep=new Set();
    for(const n of plan.nodes){
      let el=[...group.children].find(el=>el.dataset.id===n.id);
      if(!el){el=node('div',undefined,'block');el.dataset.id=n.id;el.tabIndex=0;group.append(el);}
      keep.add(el);el.style.left=n.x+'px';el.style.top=n.y+'px';
      const amount=P.charge(n,c);
      el.replaceChildren(node('small',n.task || c[n.code]?.category || 'Routing'),node('strong',title(n)),
        node('span',amount===null?'Check price':lakh(amount)+' / month'),
        node('small',num(total?100*amount/total:0)+'% · Score '+P.grade(n,c)+(plan.result?' · Swap +'+num(plan.result.gains[n.id]||0):'')));
      for(const dir of ['in','out']){
        const port=node('button',undefined,'port '+dir);port.type='button';port.dataset.port=dir;
        port.setAttribute('aria-label',(dir==='in'?'Input':'Output')+' port, '+title(n));el.append(port);
      }
      el.onkeydown=e=>{if(e.key==='Enter'){selected=new Set([n.id]);selector();inputs();}};
    }
    [...group.children].filter(el=>!keep.has(el)).forEach(el=>el.remove());
    selector();
  }
  function result() {
    const el=find('result');el.replaceChildren();const r=plan.result;if(!r)return;
    el.append(node('h3','Optimization result'),node('p',num(r.tested)+' feasible combinations · '+num(r.pareto)+' Pareto outcomes'));
    const scroll=node('div',undefined,'scroll'),table=node('table'),head=table.createTHead().insertRow();['Metric','Before','After'].forEach(l=>head.append(node('th',l)));
    const body=table.createTBody();
    for(const [label,k,format] of [['Monthly cost','total',lakh],['Quality','quality',num],['Over-budget months','risk',v=>num(v*100)+'%'],['Effort','effort',num]]){
      const tr=body.insertRow();[label,format(r.before[k]),format(r.after[k])].forEach(v=>tr.insertCell().textContent=v);
    }
    const diff=r.before.total-r.after.total,tr=body.insertRow();tr.insertCell().textContent=diff>=0?'Monthly saving':'Monthly increase';tr.insertCell().textContent='–';tr.insertCell().append(ui.tag(lakh(Math.abs(diff)),diff>=0?'green':'red'));
    scroll.append(table);el.append(scroll);
  }
  function render(inspect=true) {
    const s=P.summary(plan,c);
    metrics([['Monthly cost',lakh(s.total),s.unknown.length?'Unpriced items excluded':'current plan'],['Cost per 1,000 requests',s.requests?ui.money(s.total*1000/s.requests):'–','forecast'],['Monthly budget',lakh(budget),'workspace']]);
    layout();nodes();wires();if(inspect)inputs();result();
    find('undo').disabled=!history.length;find('redo').disabled=!future.length;
    [...find('weights').querySelectorAll('input')].forEach((input,i)=>{input.value=plan.weights[i];input.previousElementSibling.textContent=plan.weights[i]+'%';});
  }
  function remove(){
    if(!selected.size)return;
    change(()=>{plan.nodes=plan.nodes.filter(n=>!selected.has(n.id));plan.edges=plan.edges.filter(([a,b])=>!selected.has(a)&&!selected.has(b));selected.clear();});
  }
  function restore(from,to) {
    if(!from.length)return;stopJob();to.push(clone(plan));plan=from.pop();selected.clear();persist();render();
  }
  find('undo').onclick=()=>restore(history,future);find('redo').onclick=()=>restore(future,history);
  find('remove-block').onclick=remove;
  find('reset').onclick=()=>{change(()=>{plan=P.initial(c);selected.clear();});fit();};
  find('arrange').onclick=()=>{change(()=>P.arrange(plan,c),false);fit();};
  find('fit').onclick=fit;
  find('zoom-in').onclick=()=>zoom(1.25,view.clientWidth/2,view.clientHeight/2);
  find('zoom-out').onclick=()=>zoom(.8,view.clientWidth/2,view.clientHeight/2);
  find('select-mode').onclick=e=>{mode=!mode;e.currentTarget.setAttribute('aria-pressed',mode);};
  function menu() {
    const list=find('catalog-menu'),query=find('block-search').value.toLowerCase();list.replaceChildren();
    const groups=[['Routing',Object.entries(P.structural).map(([id,[item]])=>({id,item}))],...P.layers.map(l=>[l,Object.values(c).filter(r=>r.layer===l)])];
    for(const [layer,items] of groups) {
      const subset=items.filter(r=>(r.item+' '+layer+' '+(r.vendor||'')).toLowerCase().includes(query));
      if(!subset.length)continue;
      list.append(node('h4',layer));
      for(const r of subset){
        const btn=node('button',r.item);list.append(btn);
        btn.onclick=()=>{
          const id='b'+Date.now().toString(36);
          change(()=>{
            const n=P.block(id,r.id);if(r.id==='traffic')n.qty=500000;
            const lane=P.laneOf[role(n)];n.x=20+lane*240;
            n.y=Math.max(60,...plan.nodes.filter(b=>P.laneOf[role(b)]===lane).map(b=>b.y+180));
            if(r.layer==='Models')n.task='Model task';
            plan.nodes.push(n);
            const parents={api:'router',self:'router',monitor:'api',gpu:'server',server:'self',storage:'vector',vector:'gateway',postgres:'gateway',hosting:'gateway',compute:'gateway',rerank:'vector',people:'monitor',router:'gateway',gateway:'traffic',network:'gateway'};
            const parent=plan.nodes.find(b=>role(b)===parents[role(n)]);
            function link(a,b){if(P.validEdge(plan,a,b,c))plan.edges.push([a,b]);}
            if(parent)link(parent.id,id);
            for(const other of plan.nodes) {
              if(['api','self'].includes(role(n))&&role(other)==='monitor')link(id,other.id);
              if(role(n)==='monitor'&&['api','self'].includes(role(other)))link(other.id,id);
              if(role(n)==='self'&&role(other)==='server')link(id,other.id);
              if(role(n)==='server'&&role(other)==='gpu')link(id,other.id);
            }
            selected=new Set([id]);pan={x:40-n.x*scale,y:75-n.y*scale};
          });
          find('palette').close();
        };
      }
    }
  }
  find('add-block').onclick=()=>{find('block-search').value='';menu();find('palette').showModal();find('block-search').focus();};
  find('block-search').oninput=menu;find('close-palette').onclick=()=>find('palette').close();
  ['Quality','Cost','Risk'].forEach((label,i)=>{
    const wrap=node('label',label+' '),out=node('output'),input=node('input');input.type='range';input.min=0;input.max=100;
    input.value=plan.weights[i];out.textContent=input.value+'%';wrap.append(out,input);find('weights').append(wrap);
    input.oninput=()=>out.textContent=input.value+'%';
    input.onchange=()=>change(()=>{plan.weights[i]=Number(input.value);});
  });
  find('run').onclick=()=>{
    stopJob();if(!plan.weights.some(Boolean)){message('Set at least one weight above zero.');return;}
    const token=job;find('run').disabled=true;message('Evaluating plans and replaying 10,000 months…');
    const code='const P=('+createPlanner.toString()+')();onmessage=e=>{try{postMessage(P.optimize(...e.data))}catch(err){postMessage({error:err.message})}}';
    const finishRun=r=>{
      if(token!==job)return;
      stopJob();if(r.error){message(r.error);return;}
      world.classList.remove('updated');void world.offsetWidth;world.classList.add('updated');
      change(()=>{plan=r.plan;plan.result={before:r.before,after:r.after,gains:r.gains,previousGains:r.previousGains,tested:r.tested,pareto:r.pareto};selected.clear();},false);
      message('Optimized plan saved.');
    };
    function runInChunks() {
      if(worker){worker.terminate();worker=null;}
      const search=P.searchPlans(clone(plan),c,budget);
      function next() {
        if(token!==job)return;
        try {
          const step=search.next();
          if(step.done)finishRun(step.value);else setTimeout(next,0);
        } catch(err){finishRun({error:err.message});}
      }
      setTimeout(next,0);
    }
    try {
      workerURL=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));worker=new Worker(workerURL);
      worker.onmessage=e=>finishRun(e.data);
      worker.onerror=e=>{e.preventDefault();runInChunks();};
      worker.postMessage([plan,c,budget]);
    } catch {runInChunks();}

  };
  view.addEventListener('wheel',e=>{
    e.preventDefault();const r=view.getBoundingClientRect();
    if(e.shiftKey || Math.abs(e.deltaX)>Math.abs(e.deltaY)){pan.x-=e.deltaX||e.deltaY;pan.y-=e.deltaX?e.deltaY:0;transform();}
    else zoom(Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top);
  },{passive:false});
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
    if(g.type==='move'){
      const dx=snap(pt.x-g.start.x),dy=snap(pt.y-g.start.y);if(!dx&&!dy&&!g.saved)return;
      if(!g.saved){remember();g.saved=true;}
      for(const [n,x,y] of g.orig){n.x=Math.max(0,x+dx);n.y=Math.max(40,y+dy);}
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
        if(P.validEdge(plan,...edge,c)){change(()=>plan.edges.push(edge));message('Connection added.');}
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
  render();
  if(!ui.state.circuit)persist();
  message('Drag to pan · Wheel or pinch to zoom · Drag between ports to connect');
}
