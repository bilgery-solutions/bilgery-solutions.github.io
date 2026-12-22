(function () {
  'use strict';
  const engine = window.BilgeryAdvisorEngine;
  const dialog = document.getElementById('projectWizard');
  if (!engine || !dialog || typeof dialog.showModal !== 'function') return;
  const $ = id => document.getElementById(id);
  const form = $('wizardForm');
  const body = dialog.querySelector('.wizard-body');
  const next = form.querySelector('[data-wizard-next]');
  const back = form.querySelector('[data-wizard-back]');
  const closeButtons = [...form.querySelectorAll('[data-close-wizard]')];
  const steps = [...form.querySelectorAll('.wizard-step:not([data-success])')];
  const success = form.querySelector('[data-success]');
  const error = $('wizardError');
  const progress = $('advisorProgress');
  const summary = $('wizardSummary');
  let current = 0, selectedPlan = '', preferredPlan = '', manualPlan = false, sending = false, opener = null;
  let completed = false;
  const checked = name => form.querySelector('input[name="'+name+'"]:checked')?.value || '';
  const getInput = () => ({
    project:checked('advisorProject'),industry:$('advisorIndustry').value,need:checked('advisorNeed'),plan:selectedPlan||undefined
  });
  const result = () => engine.evaluate(getInput());
  function setText(el,text){el.textContent=text;}
  function showError(text) { error.textContent = text; }
  function clearField(input) {
    input.removeAttribute('aria-invalid');
    const field = input.closest('.field');
    field?.classList.remove('has-error');
    field?.querySelector('.field-error')?.remove();
  }
  function clearErrors() {
    showError('');
    form.querySelectorAll('[aria-invalid=true]').forEach(clearField);
  }
  function fieldError(input, text) {
    clearField(input);
    input.setAttribute('aria-invalid','true');
    const field = input.closest('.field');
    field?.classList.add('has-error');
    const msg = document.createElement('span');
    msg.className = 'field-error';
    msg.textContent = text;
    field?.querySelector('label')?.append(msg);
  }
  function syncPlan(){
    if(!manualPlan){
      const recommendation = engine.evaluate({...getInput(),plan:undefined}).recommended.id;
      selectedPlan = preferredPlan || recommendation;
    }
  }
  function renderRecommendation(){
    syncPlan();
    const r = result();
    setText($('advisorRecommendation'),'Unsere Empfehlung: '+r.recommended.title);
    setText($('advisorReason'),r.reason);
    $('advisorWorkflow').hidden=!r.suggested;
    setText($('advisorWorkflowText'),r.suggested);
    $('advisorProfessionalBadge').hidden=r.recommended.id!=='professional';
    $('advisorIntelligentBadge').hidden=r.recommended.id!=='intelligent';
    $('advisorProfessional').checked=r.plan.id==='professional';
    $('advisorIntelligent').checked=r.plan.id==='intelligent';
    const chosen=r.plan;
    setText($('advisorSelectedScope'),chosen.scope);
    $('advisorMismatch').hidden=!r.mismatch;
  }
  function renderRecap(){
    const r = result();
    summary.replaceChildren();
    const title = document.createElement('strong');
    title.textContent=r.plan.title;
    const price = document.createElement('span');
    price.textContent=engine.money(r.plan.setup)+' einmalig + '+engine.money(r.plan.monthly)+'/Monat · netto';
    const context=document.createElement('span');
    context.textContent=r.project+' · '+r.industry;
    const goal=document.createElement('span');
    goal.textContent='Ihr Ziel: '+r.need;
    summary.append(title,price,context,goal);
    if(r.includedWorkflow){
      const line=document.createElement('span');
      line.textContent='Vorgeschlagener Ablauf: '+r.includedWorkflow;
      summary.append(line);
    }
    if(r.mismatch){
      const line=document.createElement('span');
      line.textContent='Hinweis: Der gewünschte digitale Prozess wird separat besprochen.';
      summary.append(line);
    }
  }
  function render(focus = true) {
    clearErrors();
    steps.forEach((step,i)=>{
      step.hidden=i!==current;
      step.classList.toggle('active',i===current);
    });
    success.hidden=true;
    success.classList.remove('active');
    back.hidden=current===0;
    back.disabled=sending;
    next.hidden=false;
    next.disabled=sending;
    next.textContent=['Weiter','Empfehlung ansehen','Unverbindlich anfragen','Anfrage senden'][current];
    progress.setAttribute('aria-valuenow',String(current+1));
    $('wizardProgress').style.width=((current+1)/steps.length*100)+'%';
    if(current===2)renderRecommendation();
    if(current===3)renderRecap();
    body.scrollTop=0;
    if(focus){
      const heading=steps[current].querySelector('h3');
      heading?.focus({preventScroll:true});
    }
  }
  function validateStep() {
    if(current===0&&!checked('advisorProject')) {
      showError('Bitte wählen Sie eine Projektart.');return false;
    }
    if(current===1&&!checked('advisorNeed')) {
      showError('Bitte wählen Sie Ihr wichtigstes Ziel.');return false;
    }
    return true;
  }
  function open(event){
    event.preventDefault();
    if(sending)return;
    opener=event.currentTarget;
    current=0;selectedPlan='';manualPlan=false;completed=false;preferredPlan='';
    const requested=opener.dataset.package;
    if(Object.hasOwn(engine.plans,requested))preferredPlan=requested;
    form.reset();
    closeButtons.forEach(btn=>btn.disabled=false);
    render(false);
    if(!dialog.open)dialog.showModal();
    steps[0].querySelector('h3')?.focus({preventScroll:true});
  }
  function close(){
    if(!sending&&dialog.open)dialog.close();
  }
  function showSuccess(){
    completed=true;
    steps.forEach(step=>{step.hidden=true;step.classList.remove('active');});
    success.hidden=false;
    success.classList.add('active');
    next.hidden=true;back.hidden=true;
    progress.setAttribute('aria-valuenow','4');
    $('wizardProgress').style.width='100%';
    body.scrollTop=0;
    $('advisorSuccessTitle').focus({preventScroll:true});
  }
  function makePayload(){
    const briefing = engine.prepareBriefing(getInput(),{name:$('contactName').value});
    const r = briefing.result;
    const data = new FormData(form);
    ['advisorProject','advisorIndustry','advisorNeed','advisorPlan'].forEach(name=>data.delete(name));
    data.set('subject','Website-Berater – Anfrage '+r.plan.title);
    data.set('Projektart',r.project);
    data.set('Branche',r.industry);
    data.set('Wichtigstes Ziel',r.need);
    data.set('Empfohlenes Paket',r.recommended.title);
    data.set('Gewähltes Paket',r.plan.title);
    data.set('Standardpreis',briefing.price+' zzgl. gesetzlicher Umsatzsteuer');
    data.set('Gewünschter digitaler Prozess',r.suggested||'Noch offen / keiner ausgewählt');
    data.set('Angebotsentwurf (intern, unverbindlich)',briefing.scope);
    data.set('Rückmeldungsentwurf (intern, vor Versand prüfen)',briefing.reply);
    data.set('Quelle','Digitaler Website-Berater auf bilgery-solutions.de');
    return data;
  }
  async function advance(){
    if(sending||completed)return;
    clearErrors();
    if(current<steps.length-1){
      if(!validateStep())return;
      current++;
      render();
      return;
    }
    const name=$('contactName'),email=$('contactEmail');
    let first=null;
    if(!name.value.trim()||!name.checkValidity()){fieldError(name,'Bitte geben Sie Ihren Namen an.');first=name;}
    if(!email.value.trim()||!email.checkValidity()){fieldError(email,'Bitte geben Sie eine gültige E-Mail-Adresse an.');first=first||email;}
    if(first){
      first.focus({preventScroll:true});
      first.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      return;
    }
    // Data goes through the site's pre-existing form service only after an explicit submit.
    const data=makePayload();
    sending=true;
    next.disabled=true;back.disabled=true;closeButtons.forEach(btn=>btn.disabled=true);
    next.textContent='Wird gesendet …';
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),20000);
    try {
      await window.submitWeb3Forms(form,data,controller.signal);
      showSuccess();
    } catch (err) {
      next.textContent='Anfrage senden';
      showError('Der Versand konnte nicht bestätigt werden. Bitte versuchen Sie es erneut oder nutzen Sie das Kontaktformular.');
    } finally {
      clearTimeout(timeout);
      sending=false;
      next.disabled=false;back.disabled=false;closeButtons.forEach(btn=>btn.disabled=false);
    }
  }
  document.querySelectorAll('[data-open-wizard]').forEach(btn=>btn.addEventListener('click',open));
  closeButtons.forEach(btn=>btn.addEventListener('click',close));
  next.addEventListener('click',advance);
  back.addEventListener('click',()=>{if(current>0&&!sending){current--;render();}});
  form.addEventListener('submit',event=>{event.preventDefault();advance();});
  form.addEventListener('change',event=>{
    if(event.target.name==='advisorPlan'){
      selectedPlan=event.target.value;
      manualPlan=true;
      renderRecommendation();
    } else if(event.target.name==='advisorNeed'||event.target.name==='advisorProject'||event.target.name==='advisorIndustry'){
      showError('');
    }
  });
  form.addEventListener('input',event=>{if(event.target.matches('input,textarea'))clearField(event.target);showError('');});
  dialog.addEventListener('cancel',e=>{if(sending)e.preventDefault();});
  dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
  dialog.addEventListener('close',()=>{opener?.focus({preventScroll:true});});
  render(false);
})();
