async function startReports(ui) {
  const {screen,state,budget,save,money,lakh,num,tag,node,row,find}=ui;
  let catalog=Planner.parse(PRICE_CSV);
  if(location.protocol!=='file:') {
    try {
      const res=await fetch('../data/prices.csv');
      if(res.ok) catalog=Planner.parse(await res.text());
    } catch { /* Bundled catalog is available offline. */ }
  }
  Object.assign(catalog,state.localPrices || {});
  const plan=state.circuit || Planner.initial(catalog);
  const draws=Planner.shocks();
  function metrics(items) {
    const group=find('metrics');
    group.replaceChildren();
    for(const [label,value,caption,tone] of items) {
      const metric=node('div',undefined,'metric');
      metric.append(node('div',label,'metric-label'),node('div',value,'metric-value'),tag(caption,tone));
      group.append(metric);
    }
  }
  if(screen==='recommended-plan')return startPlayground({...ui,catalog,plan,metrics});
  if(screen==='price-records') {
    const filter=find('filter-layer'),query=find('search-prices'),table=find('records');
    Planner.layers.forEach(l=>filter.add(new Option(l,l)));
    const labels=['ID','Layer','Category','Item','Vendor','Unit','Price','Output','Quality','Confidence'];
    const header=table.createTHead().insertRow();
    labels.forEach(l=>header.append(node('th',l)));
    const body=table.createTBody();
    function render() {
      body.replaceChildren();
      for(const r of Object.values(catalog)) {
        if(filter.value && r.layer!==filter.value)continue;
        if(![r.id,r.layer,r.item,r.vendor,r.category].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))continue;
        const tr=body.insertRow();
        [r.id,r.layer,r.category,r.item,r.vendor,r.unit,r.price_inr===null?'Check price':money(r.price_inr),r.out_inr===null?'–':money(r.out_inr),r.quality??'–',tag(r.confidence)].forEach((v,i)=>{
          const cell=tr.insertCell();cell.dataset.label=labels[i];cell.append(v);
        });
      }
      if(!body.rows.length){const td=body.insertRow().insertCell();td.colSpan=labels.length;td.textContent='No matching prices.';}
    }
    render();filter.onchange=render;query.oninput=render;
    const dialog=document.querySelector('dialog');
    find('add').onclick=()=>dialog.showModal();find('cancel').onclick=()=>dialog.close();
    find('record-form').onsubmit=e=>{
      e.preventDefault();const id='U'+Date.now().toString(36);
      const entry={id,layer:'Models',category:'LLM API',item:find('model').value,vendor:'Workspace',unit:'1M tokens',price_inr:Number(find('in-price').value),out_inr:find('out-price').value?Number(find('out-price').value):null,quality:null,confidence:'assumption',checked:find('checked').value};
      catalog[id]=entry;state.localPrices={...state.localPrices,[id]:entry};save({localPrices:state.localPrices});dialog.close();e.target.reset();render();
    };
    return;
  }
  const s=Planner.summary(plan,catalog), d=Planner.distribution(s,budget,draws);
  const unknown=s.unknown.length>0;
  const risk=unknown?'Unknown':num(d.risk*100)+'%';
  const caption=unknown?'Unpriced items excluded':'per month';
  const rows=[['Layer','Monthly cost (INR)'],...Object.entries(s.totals)];
  if(screen==='overview') {
    const annualSaving=plan.result?Math.max(0,plan.result.before.total-plan.result.after.total)*12:null;
    metrics([['Total AI spend',lakh(s.total),caption],['Monthly budget',lakh(budget),lakh(Math.abs(s.total-budget))+(s.total>budget?' over':' available'),s.total>budget?'amber':''],['Cost per ticket',s.requests?money(s.total/s.requests):'–','per request'],['Potential savings',annualSaving===null?'–':lakh(annualSaving),annualSaving===null?'Run optimizer':'per year',annualSaving>0?'green':''],['Bad-month risk',risk,'months over budget',d.risk?'amber':'']]);
    for(const [label,amount] of Object.entries(s.totals)) {
      const bar=node('span',undefined,'track'),fill=node('i');fill.style.width=(s.total?amount/s.total*100:0)+'%';bar.append(fill);
      const line=row(label,bar);line.append(node('span',lakh(amount)));find('layers').append(line);
    }
    for(const [label,change] of WORKSPACE_DEFAULTS.changes) {
      const percent=label==='Ticket volume';
      const value=percent?num(change)+'%':money(Math.abs(change));
      find('changes').append(row(label,tag((change<0?'▼ ':'▲ ')+value,percent?'':change<0?'green':'red')));
    }
  } else {
    metrics([['Bad-month risk',risk,'months over budget',d.risk?'amber':''],['Plan',lakh(s.total),caption],['90th percentile',lakh(d.p90),'monthly spend'],['Safety cushion',lakh(Math.max(0,d.p90-s.total)),'above forecast']]);
    rows.length=0;rows.push(['From INR','To INR','Months']);
    const peak=Math.max(...d.counts);
    d.counts.forEach((count,i)=>{
      const lo=d.min+i*d.width,hi=lo+d.width;
      const bar=node('i',undefined,lo>budget?'red':hi>budget?'amber':'blue');
      bar.title=lakh(lo)+' to '+lakh(hi)+': '+num(count)+' months';
      bar.style.height=(100*count/peak)+'%';find('histogram').append(bar);rows.push([lo,hi,count]);
    });
    find('histogram').setAttribute('role','img');find('histogram').setAttribute('aria-label',d.counts.join(', ')+' months by increasing spend');
    [lakh(d.min),lakh((d.min+d.max)/2),lakh(d.max)].forEach(v=>find('axis').append(node('span',v)));
  }
  find('export').onclick=()=>{
    const csv=rows.map(r=>r.join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));
    const a=node('a');a.href=url;a.download='ascend-'+screen+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  };
}
