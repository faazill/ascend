'use strict';
const screenName=document.body.dataset.screen;
const navKey='ascend_nav_collapsed_v1';
function applyNavState(collapsed){
 document.body.classList.toggle('nav-collapsed',collapsed);
 const t=document.querySelector('.rail-toggle');
 if(t){t.setAttribute('aria-expanded',String(!collapsed));const label=collapsed?'Expand sidebar':'Collapse sidebar';t.title=label;t.setAttribute('aria-label',label);}
 document.querySelectorAll('aside nav a').forEach(a=>{if(collapsed)a.title=a.textContent.trim();else a.removeAttribute('title');});
}
function navToggle(){
 const asideEl=document.querySelector('aside');
 if(!asideEl)return;
 if(Store.get(navKey))document.body.classList.add('nav-collapsed');
 if(asideEl.querySelector('.rail-toggle'))return;
 const t=element('button',null,'rail-toggle');t.type='button';
 t.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>';
 t.onclick=()=>{const collapsed=!document.body.classList.contains('nav-collapsed');Store.set(navKey,collapsed);applyNavState(collapsed);};
 asideEl.append(t);applyNavState(document.body.classList.contains('nav-collapsed'));
}
navToggle();
function showError(e){let box=byId('analysis-error');if(!box){box=element('p');box.id='analysis-error';box.setAttribute('role','alert');document.querySelector('main').prepend(box);}box.textContent=e.message;}
function sidebar(){
 const name=state.options?.workspace||companyLabel(state.result?.company);
 document.querySelectorAll('[data-company],[data-value=workspace]').forEach(e=>e.textContent=name);
 document.querySelectorAll('[data-value=user]').forEach(e=>e.textContent=Store.get('ascend_user')||PUBLIC_SITE.user);
}
function renderPage(){
 const issues=state.issues?.filter(i=>i.level==='warning')||[];
 const main=document.querySelector('main');document.querySelector('#quality-notes')?.remove();
 if(main&&state.result&&issues.length&&['overview','risk-view'].includes(screenName)){
 const details=element('details');details.id='quality-notes';details.append(element('summary','Input warnings'));
 for(const i of issues)details.append(element('p',i.text));main.append(details);}

 sidebar();const r=state.result;
 if(screenName==='home')reading(byId('metrics'),r);
 if(screenName==='overview')overview(r);
 if(screenName==='recommended-plan')planScreen(r);
 if(screenName==='risk-view')riskView(r);
 if(screenName==='price-records')priceRecords();
 if(screenName==='budget')budgetScreen(r);
 if(screenName==='settings')settings(r);
 if(screenName==='ask-the-analyst')analyst(r);
 if(screenName==='test')testScreen();
}
async function boot(){
 for(const el of document.querySelectorAll('[data-value]')){const k=el.dataset.value;if(k in PUBLIC_SITE)el.textContent=['starter','team'].includes(k)?inr(PUBLIC_SITE[k]):PUBLIC_SITE[k];}
 for(const el of document.querySelectorAll('[data-input]'))el.value=PUBLIC_SITE[el.dataset.input]||'';
 const pw=document.querySelector('[data-password]');if(pw)pw.value='x'.repeat(PUBLIC_SITE.minimumPassword);
 const hint=document.querySelector('[data-password-hint]');if(hint)hint.placeholder='At least '+number(PUBLIC_SITE.minimumPassword)+' characters';
 for(const menu of document.querySelectorAll('.menu'))menu.onclick=()=>menu.setAttribute('aria-expanded',menu.parentElement.classList.toggle('open'));
 if(screenName==='signup')document.querySelector('form').onsubmit=()=>{if(byId('name').value.trim())Store.set('ascend_user',byId('name').value.trim());};
 if(['signup','reset-password','login','pricing'].includes(screenName))return;
 try{
  let inputs=await loadInputs();
  if(typeof planningInputs==='function'){
   originalInputs=inputs;
   inputs=planningInputs(inputs,workspacePreferences(inputs.setup.company));
  }
  await analyzeSet(inputs);renderPage();
 }
 catch(e){state.issues=e.issues||[];showError(e);}
 if(byId('import-ui'))importScreen();
}
boot().catch(showError);
