// Deterministic calculations shared by the editor, reports and optimizer worker.
function createPlanner() {
  const layers = ['Models','Infra','Tooling','Data and storage','People and other'];
  const lanes = ['Users and traffic','App and gateway','Models','GPUs and compute','Data','Tooling','People'];
  const structural = {
    traffic: ['Users and traffic',0], gateway: ['API gateway',1], router: ['Model router',1]
  };
  function parse(text) {
    const [header,...lines] = text.trim().split(/\r?\n/);
    const keys = header.trim().split(',');
    if (keys.join(',') !== 'id,layer,category,item,vendor,unit,price_inr,out_inr,quality,confidence') throw Error('Invalid price catalog');
    return Object.fromEntries(lines.filter(Boolean).map(line => {
      const fields = line.split(',');
      if (fields.length !== keys.length) throw Error('Invalid price row');
      const item = Object.fromEntries(keys.map((k,i) => [k,fields[i].trim()]));
      for (const k of ['price_inr','out_inr','quality']) item[k] = item[k] === '' ? null : Number(item[k]);
      return [item.id,item];
    }));
  }
  function role(code,c) {
    if (structural[code]) return code;
    const r = c[code];
    if (r.layer === 'Models') return r.category === 'LLM API' ? 'api' : 'self';
    if (r.layer === 'People and other') return 'people';
    if (r.layer === 'Data and storage') return 'storage';
    return ({GPU:'gpu','Inference server':'server','Vector database':'vector',Observability:'monitor',Hosting:'hosting',Reranker:'rerank',Network:'network'})[r.category] || (code === 'I02' ? 'postgres' : 'compute');
  }
  const laneOf = {traffic:0,gateway:1,router:1,api:2,self:2,gpu:3,compute:3,server:3,network:1,vector:4,storage:4,postgres:4,monitor:5,rerank:5,hosting:5,people:6};
  const allowed = {
    traffic:['gateway'],gateway:['router','vector','postgres','compute','hosting','network','people','storage'],
    router:['api','self','rerank'],api:['monitor','people'],self:['server','monitor','people'],
    server:['gpu'],vector:['storage','rerank','monitor'],compute:['monitor'],postgres:['storage','monitor'],monitor:['people']
  };
  function validEdge(p,a,b,c) {
    const from=p.nodes.find(n=>n.id===a), to=p.nodes.find(n=>n.id===b);
    return !!(from && to && allowed[role(from.code,c)]?.includes(role(to.code,c)) && !p.edges.some(e=>e[0]===a && e[1]===b));
  }
  function block(id,code,extra={}) {
    return {id,code,x:0,y:0,qty:1,hours:320,input:50000000,output:8000000,...extra};
  }
  function arrange(p,c) {
    const rows=lanes.map(()=>0);
    for(const n of p.nodes) {
      const lane=laneOf[role(n.code,c)];
      n.x=20+lane*240; n.y=60+rows[lane]++*180;
    }
    return p;
  }
  function initial(c) {
    const nodes=[
      block('traffic','traffic',{qty:500000}),block('gateway','gateway'),block('router','router'),
      block('app','I01'),block('complex','M07',{task:'Complex queries',input:240000000,output:45000000}),
      block('easy','M10',{task:'Easy queries',input:160000000,output:20000000}),
      block('inference','I08'),block('gpu','I04',{qty:2}),block('vector','T01'),
      block('storage','D01',{qty:750}),block('monitor','T03'),block('engineer','P01')
    ];
    const edges=[['traffic','gateway'],['gateway','router'],['gateway','app'],['router','complex'],['router','easy'],['easy','inference'],['inference','gpu'],['gateway','vector'],['vector','storage'],['complex','monitor'],['easy','monitor'],['monitor','engineer']];
    return arrange({nodes,edges,weights:[40,40,20]},c);
  }
  function charge(n,c) {
    const r=c[n.code];
    if(!r) return 0;
    if(r.price_inr===null || (r.unit==='1M tokens' && n.output>0 && r.out_inr===null)) return null;
    if(r.unit==='1M tokens') return n.qty*(n.input*r.price_inr+n.output*r.out_inr)/1e6;
    return n.qty*r.price_inr*(r.unit==='hour'?n.hours:1);
  }
  function summary(p,c) {
    const totals=Object.fromEntries(layers.map(l=>[l,0]));
    let variable=0, qualitySum=0, volume=0, effort=0, requests=0;
    const unknown=[];
    for(const n of p.nodes) {
      const r=c[n.code];
      if(n.code==='traffic') requests+=n.qty;
      if(!r) continue;
      const cost=charge(n,c);
      if(cost===null) unknown.push(r.item);
      totals[r.layer]+=cost || 0;
      if(r.unit==='1M tokens') variable+=cost;
      if(r.layer==='Models') {
        const v=n.qty*(n.input+n.output);
        qualitySum+=v*r.quality; volume+=v;
      }
      effort+=effortPoints(n,c);
    }
    const total=Object.values(totals).reduce((a,b)=>a+b,0);
    return {total,fixed:total-variable,variable,quality:volume?qualitySum/volume:0,effort,totals,requests,unknown};
  }
  function effortPoints(n,c) {
    const r=c[n.code];
    if(!r) return 0;
    return r.category==='GPU'?3*n.qty:r.category==='Self-hosted model'?4:r.category==='Engineering'?2:1;
  }
  function shocks() {
    let seed=20261130;
    const uniform=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed+.5)/4294967296;};
    return Array.from({length:10000},()=>Math.exp(.35*Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform())-.35**2/2)).sort((a,b)=>a-b);
  }
  function risk(s,budget,draws) {
    if(!s.variable) return Number(s.fixed>budget);
    const threshold=(budget-s.fixed)/s.variable;
    let lo=0,hi=draws.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(draws[mid]<=threshold)lo=mid+1;else hi=mid;}
    return (draws.length-lo)/draws.length;
  }
  function distribution(s,budget,draws) {
    const values=draws.map(x=>s.fixed+s.variable*x),min=values[0],max=values[values.length-1];
    const counts=Array(12).fill(0),width=(max-min)/counts.length;
    for(const v of values) counts[width?Math.min(counts.length-1,Math.floor((v-min)/width)):0]++;
    return {min,max,width,counts,p90:values[8999],risk:risk(s,budget,draws)};
  }
  function score(s,budget,weights) {
    const norm=weights.reduce((a,b)=>a+b,0)||1;
    return (weights[0]*s.quality+weights[1]*100*(1-s.total/(Math.max(1,budget)+s.total))+weights[2]*100*(1-s.risk))/norm;
  }
  function grade(n,c) {
    const r=c[n.code];
    return r?.quality ?? ({verified:95,estimate:75,assumption:60,'check price':0}[r?.confidence] ?? 100);
  }
  function compatible(p,c) {
    const active=p.nodes.filter(n=>n.qty>0);
    const models=active.filter(n=>c[n.code]?.layer==='Models');
    if(!models.length || active.some(n=>charge(n,c)===null)) return false;
    if(models.some(n=>c[n.code].quality<80) && !active.some(n=>role(n.code,c)==='monitor')) return false;
    if(models.some(n=>role(n.code,c)==='self')) {
      const capacity=active.filter(n=>role(n.code,c)==='gpu' && n.hours>0).reduce((v,n)=>v+n.qty*({I03:640,I04:80,I05:80,I06:24}[n.code]||0),0);
      if(capacity<48 || !active.some(n=>c[n.code]?.category==='Engineering')) return false;
    }
    return true;
  }
  function alternatives(n,c) {
    const r=c[n.code]; if(!r) return [n.code];
    return Object.values(c).filter(x=>x.price_inr!==null && (x.layer!=='Models' || (x.quality!==null && (x.unit!=='1M tokens'||x.out_inr!==null))) && (
      r.layer==='Models'?x.layer==='Models':
      ['Engineering','Support'].includes(r.category)?['Engineering','Support'].includes(x.category):
      r.category==='Compute'?x.id===r.id:x.category===r.category
    )).map(x=>x.id);
  }
  // Keep the application and its data services. Provision shared inference
  // capacity only once, regardless of how many tasks use the open model.
  function wirePlan(source,nodes,c) {
    const p={...source,nodes:nodes.map(n=>({...n})),edges:[]};
    const hasSelf=nodes.some(n=>role(n.code,c)==='self');
    if(!hasSelf) p.nodes=p.nodes.filter(n=>!['gpu','server'].includes(role(n.code,c)));
    const add=(code,id)=>{if(!p.nodes.some(n=>n.code===code)) {
      let uid=id;while(p.nodes.some(n=>n.id===uid))uid+='_';
      const n=block(uid,code);n.x=20+240*laneOf[role(code,c)];n.y=60+180*p.nodes.filter(v=>laneOf[role(v.code,c)]===laneOf[role(code,c)]).length;p.nodes.push(n);
    }};
    if(hasSelf) add('I08','inference');
    const byRole=r=>p.nodes.filter(n=>role(n.code,c)===r);
    const link=(a,b)=>{if(validEdge(p,a,b,c)) p.edges.push([a,b]);};
    source.edges.forEach(([a,b])=>link(a,b));
    for(const m of [...byRole('self'),...byRole('api')]) {
      byRole('router').slice(0,1).forEach(n=>link(n.id,m.id));
      byRole('monitor').forEach(n=>link(m.id,n.id));
      if(role(m.code,c)==='self') byRole('server').slice(0,1).forEach(n=>link(m.id,n.id));
    }
    for(const s of byRole('server')) for(const g of byRole('gpu')) link(s.id,g.id);
    // Give newly provisioned services a parent, keeping existing user wiring.
    for(const n of p.nodes) {
      if(p.edges.some(edge=>edge[1]===n.id))continue;
      const preferred={people:['monitor','gateway'],storage:['vector','gateway'],compute:['gateway'],vector:['gateway'],postgres:['gateway'],hosting:['gateway'],network:['gateway']};
      for(const parent of preferred[role(n.code,c)] || []) {
        const source=byRole(parent)[0];if(source){link(source.id,n.id);break;}
      }
    }
    return p;
  }
  function dominates(a,b) {
    const weak=a.total<=b.total && a.quality>=b.quality && a.risk<=b.risk && a.effort<=b.effort;
    return weak && (a.total<b.total || a.quality>b.quality || a.risk<b.risk || a.effort<b.effort);
  }
  function* searchPlans(p,c,budget,draws=shocks()) {
    const measure=plan=>{const s=summary(plan,c);s.risk=risk(s,budget,draws);s.score=score(s,budget,p.weights);return s;};
    const before=measure(p);
    if(before.unknown.length) return {error:'Set a catalog price for '+before.unknown.join(', ')+' before optimizing.'};
    if(!p.nodes.some(n=>c[n.code]?.layer==='Models'))return {error:'Add a model task before optimizing.'};
    const base=p.nodes.map(n=>({...n}));
    // Catalog options fill the model slots per task and the shared service slots.
    // Preserve usage units: e.g. vector reads cannot replace object storage.
    const ensure=(test,code,extra={})=>{
      if(!base.some(test)) {
        let id='opt-'+code;while(base.some(n=>n.id===id))id+='_';
        base.push(block(id,code,{x:20+240*laneOf[role(code,c)],y:60+180*base.filter(n=>laneOf[role(n.code,c)]===laneOf[role(code,c)]).length,...extra}));
      }
    };
    ensure(n=>role(n.code,c)==='compute','I01');
    ensure(n=>role(n.code,c)==='gpu','I04',{qty:2});
    ensure(n=>role(n.code,c)==='people' && c[n.code].category!=='Software seats','P01');
    ensure(n=>role(n.code,c)==='monitor','T03');
    ensure(n=>c[n.code]?.layer==='Data and storage','D01');
    const choices=base.map(n=>alternatives(n,c));
    const frontier=[];
    let tested=0,visited=0;
    function* visit(i) {
      if(i<base.length) {
        for(const code of choices[i]) {base[i].code=code;yield* visit(i+1);}
        return;
      }
      if(++visited%128===0)yield;
      const candidate=wirePlan(p,base,c);
      if(!compatible(candidate,c))return;
      tested++;
      const s=measure(candidate);
      if(frontier.some(f=>dominates(f.metrics,s) || (f.metrics.total===s.total && f.metrics.quality===s.quality && f.metrics.risk===s.risk && f.metrics.effort===s.effort)))return;
      for(let k=frontier.length-1;k>=0;k--)if(dominates(s,frontier[k].metrics))frontier.splice(k,1);
      frontier.push({plan:candidate,metrics:s});
    }
    yield* visit(0);
    const best=frontier.filter(f=>f.metrics.total<=budget).sort((a,b)=>b.metrics.score-a.metrics.score || a.metrics.effort-b.metrics.effort)[0];
    if(!best)return {error:'No feasible plan fits this budget.',tested};
    function swapGains(source,baseline) {
      const gains={};
      for(const n of source.nodes) {
      let gain=0;
      for(const code of alternatives(n,c)) {
        if(code===n.code)continue;
        const alt=wirePlan(source,source.nodes.map(b=>b.id===n.id?{...b,code}:b),c);
        if(!compatible(alt,c))continue;
        const s=measure(alt);
        if(s.total<=budget)gain=Math.max(gain,s.score-baseline.score);
      }
        gains[n.id]=gain;
      }
      return gains;
    }
    return {plan:best.plan,before,after:best.metrics,gains:swapGains(best.plan,best.metrics),previousGains:swapGains(p,before),tested,pareto:frontier.length};
  }
  function optimize(...args) {
    const search=searchPlans(...args);
    let step;do {step=search.next();}while(!step.done);
    return step.value;
  }
  return {searchPlans,layers,lanes,structural,parse,role,laneOf,validEdge,block,arrange,initial,charge,summary,grade,shocks,risk,distribution,score,optimize};
}
const Planner=createPlanner();
