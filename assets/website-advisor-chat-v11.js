(function(){
  'use strict';
  const engine=window.BilgeryAdvisorEngine;
  const form=document.getElementById('advisorForm');
  if(!engine||!form)return;
  const $=id=>document.getElementById(id);
  const card=$('advisorCard'),steps=[...form.querySelectorAll('[data-advisor-step]')],success=form.querySelector('[data-advisor-success]');
  const fields=[...form.querySelectorAll('[data-advisor-feature]')],next=$('advisorNext'),back=$('advisorBack'),actions=$('advisorActions'),description=$('advisorDescription'),error=$('advisorError');
  const inputPane=$('advisorInputPane'),conversation=$('advisorConversation'),questionPanel=$('advisorAiQuestionPanel'),answer=$('advisorAiAnswer'),aiStatus=$('advisorAiStatus'),consent=$('advisorAiConsent'),customize=$('advisorCustomize');
  const landingContext=new URLSearchParams(window.location?.search||'').get('beratung');
  const fromMalerwerk=landingContext==='malerwerk';
  const welcomeTitle=$('advisorStep1').textContent,welcomeCopy=$('advisorWelcomeCopy').textContent;
  const stageNames=['Ihr Vorhaben','Ihr Vorschlag','Ihre Anfrage'];
  const actionNames=['Individuellen Vorschlag erstellen','Konzept persönlich besprechen','Unverbindliche Anfrage senden'];
  const examples={
    new:'Ich möchte eine neue Website für mein Unternehmen erstellen lassen.',
    relaunch:'Ich möchte meine bestehende Website modernisieren und mehr Kunden gewinnen.',
    automation:'Ich möchte Kundenanfragen über meine Website automatisieren und Zeit sparen.'
  };
  const ENDPOINT='https://eaqotuwihnagwthhnqqq.supabase.co/functions/v1/website-advisor';
  const GATEWAY_ANON_JWT='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhcW90dXdpaG5hZ3d0aGhucXFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NjE3MDcsImV4cCI6MjExMzUzNzcwN30.2IGZLfjCeJH_zx0hcZ-LPMNZNE0jYcKTkVFlPvZkZQE';
  const PUBLISHABLE_KEY='sb_publishable_3I-w6e0CWlacZhzDcjYxwg_z8c77zGr';
  let step=0,analysis=null,analyzedText='',aiAnalysis=null,history=[],messages=[],revisionMessage='',aiBusy=false,sending=false,completed=false,preferred='',manualMode=false;

  function create(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
  function setText(id,text){$(id).textContent=text;}
  function showError(text){error.textContent=text;error.hidden=!text;}
  function clearErrors(){showError('');form.querySelectorAll('[aria-invalid=true]').forEach(x=>x.removeAttribute('aria-invalid'));}
  function setNextText(text){next.replaceChildren(document.createTextNode(text+' '));const arrow=create('span','→');arrow.setAttribute('aria-hidden','true');next.append(arrow);}
  function modelText(text,fallback=''){
    // The model's prose is advisory only. Numeric prices always come from the deterministic calculator.
    return typeof text==='string'&&text.trim()&&!/(?:\d[\d.,\s]*(?:€|EUR\b|Euro\b|USD\b|Dollar\b)|(?:€|EUR|USD|\$)\s*\d)/i.test(text)?text.trim():fallback;
  }
  function aiMessage(text,loading=false){setText('advisorAiStatusText',text);aiStatus.hidden=!text;aiStatus.classList.toggle('is-loading',loading);}
  function avatar(){const el=create('span','B.','advisor-avatar');el.setAttribute('aria-hidden','true');return el;}
  function renderThread(pending=[]){
    const thread=$('advisorThread');thread.replaceChildren();
    [...messages,...pending].forEach(m=>{
      const row=create('div',undefined,'advisor-chat-message advisor-chat-'+m.role);
      if(m.role==='assistant')row.append(avatar());
      const copy=create('div',undefined,'advisor-message-copy');
      
      copy.append(create('p',m.text));row.append(copy);thread.append(row);
    });
  }
  const dock=$('advisorDock'),chatScroll=$('advisorChatScroll'),answerComposer=$('advisorAnswerComposer'),consentPanel=$('advisorConsentPanel'),starter=$('advisorStarterExamples');
  function resizeComposer(el){
    if(!el)return;
    el.style.height='auto';
    if(typeof el.scrollHeight==='number')el.style.height=Math.min(el.scrollHeight,132)+'px';
  }
  function scrollChat(target){
    if(typeof chatScroll.scrollTo==='function'){
      const box=chatScroll.getBoundingClientRect();
      const top=target?chatScroll.scrollTop+target.getBoundingClientRect().top-box.top-18:chatScroll.scrollHeight;
      chatScroll.scrollTo({top:Math.max(0,top),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    }
  }
  function focusReply(id){
    const target=$(id);if(!target)return;
    target.focus({preventScroll:true});
    scrollChat(target);
  }
  function syncDock(){
    const question=step===0&&!!aiAnalysis?.question;
    const canRevise=step===1&&!manualMode&&consent.checked;
    inputPane.hidden=completed||step!==0||aiBusy||question;
    answerComposer.hidden=completed||!question||aiBusy;
    $('advisorRevisionPanel').hidden=completed||!canRevise||aiBusy;
    starter.hidden=completed||step!==0||aiBusy||question||messages.length>0||(fromMalerwerk&&!!description.value.trim());
    dock.hidden=completed||step===2||(step===1&&!canRevise&&!aiBusy);
    $('advisorLoadingComposer').hidden=!aiBusy;
    $('advisorDockMeta').hidden=completed||step===2||aiBusy;
    $('advisorManual').textContent=consent.checked?'KI deaktivieren':'Ohne KI';
    if(!inputPane.hidden)resizeComposer(description);
    if(!answerComposer.hidden)resizeComposer(answer);
    if(!$('advisorRevisionPanel').hidden)resizeComposer($('advisorRevision'));
  }
  function resetAI(){aiAnalysis=null;history=[];messages=[];revisionMessage='';manualMode=false;answer.value='';$('advisorRevision').value='';renderThread();conversation.hidden=true;consentPanel.hidden=true;aiMessage('');syncDock();}
  function invalidate(){resetAI();analysis=null;analyzedText='';setNextText(actionNames[0]);}
  function validDescription(){
    if(description.value.trim().length>=2)return true;
    showError('Schreiben Sie eine kurze Nachricht, um das Gespräch zu beginnen.');
    description.setAttribute('aria-invalid','true');description.focus();return false;
  }
  function chosen(){return {description:description.value.trim(),project:$('advisorProject').value,industry:$('advisorIndustry').value,pages:$('advisorPages').value,features:fields.filter(f=>f.checked).map(f=>f.value),custom:$('advisorCustom').checked};}
  function result(){return engine.evaluate(chosen());}
  function scrollToCard(){
    const y=card.getBoundingClientRect().top;
    if(y<8||y>window.innerHeight*.55)card.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  function showConversation(data,focus=true){
    conversation.hidden=false;questionPanel.hidden=false;syncDock();
    setText('advisorAiSummary',modelText(data.summary,'Danke. Eine kurze Rückfrage hilft, Ihren Vorschlag genauer zusammenzustellen.'));
    setText('advisorAiQuestion',data.question);
    const options=$('advisorAiOptions');options.replaceChildren();
    data.options.forEach(option=>{
      const value=modelText(option);if(!value)return;
      const btn=create('button',undefined,'advisor-answer-option');btn.type='button';
      btn.append(create('span',value),create('span','↗','advisor-option-arrow'));
      btn.lastChild.setAttribute('aria-hidden','true');
      btn.addEventListener('click',()=>{if(aiBusy)return;answer.value=value;advance();});options.append(btn);
    });
    setNextText('Antwort übernehmen');
    if(focus)focusReply('advisorAiQuestion');
  }
  function goToProposal(ai,manual=false){
    window.BilgeryMetrics?.record('advisor_start');
    const raw=description.value.trim();
    if(analysis!==ai||analyzedText!==raw||!analysis){
      analysis=ai||engine.analyze(raw);analyzedText=raw;
      $('advisorIndustry').value=analysis.industry;$('advisorProject').value=analysis.project;$('advisorPages').value=analysis.pages||'1';
      fields.forEach(f=>{f.checked=analysis.features.includes(f.value);});
      $('advisorCustom').checked=analysis.custom.length>0;
    }
    manualMode=manual;customize.open=manual;$('advisorCostDetails').open=false;
    step=1;render();
    window.BilgeryMetrics?.record('advisor_proposal');
  }
  function lockAI(locked){
    aiBusy=locked;
    [next,description,answer,consent,$('advisorAiSkip'),$('advisorManual'),$('advisorEditDescription'),$('advisorSendDescription'),$('advisorSendAnswer'),$('advisorSendRevision'),$('advisorNewChat'),$('advisorConfirmConsent'),$('advisorCancelConsent')].forEach(el=>el.disabled=locked);
    form.querySelectorAll('[data-example], #advisorAiOptions button').forEach(el=>el.disabled=locked);syncDock();
  }
  async function askAI(){
    if(aiBusy||!validDescription())return;
    if(!consent.checked){const alreadyOpen=!consentPanel.hidden;consentPanel.hidden=false;if(alreadyOpen)showError('Bitte bestätigen Sie die KI-Verarbeitung, um Ihre Nachricht zu senden.');consent.focus({preventScroll:true});consentPanel.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}
    consentPanel.hidden=true;
    if(aiAnalysis&&!aiAnalysis.question){goToProposal(aiAnalysis);return;}
    if(aiAnalysis?.question&&!answer.value.trim()){showError('Wählen Sie eine Antwort aus oder antworten Sie in eigenen Worten.');answer.focus();return;}
    window.BilgeryMetrics?.record('advisor_start');
    const raw=description.value.trim(),pending=aiAnalysis?.question?[...history,{question:aiAnalysis.question,answer:answer.value.trim(),context:modelText(aiAnalysis.summary)}]:[];
    const pendingMessages=aiAnalysis?.question?[
      {role:'assistant',text:[modelText(aiAnalysis.summary),aiAnalysis.question].filter(Boolean).join('\n\n')},
      {role:'user',text:answer.value.trim()}
    ]:[{role:'user',text:revisionMessage||raw}];
    renderThread(pendingMessages);inputPane.hidden=true;conversation.hidden=true;
    lockAI(true);next.textContent='Wird analysiert …';aiMessage('Ich prüfe Ihr Vorhaben …',true);
    scrollChat();
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const response=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json','apikey':PUBLISHABLE_KEY,'Authorization':'Bearer '+GATEWAY_ANON_JWT,'x-region':'eu-central-1'},body:JSON.stringify({description:raw,history:pending}),signal:controller.signal});
      if(!response.ok)throw new Error(response.status===429?'limit':'unavailable');
      const data=(await response.json()).analysis;
      if(!data||typeof data.summary!=='string'||typeof data.question!=='string'||!Array.isArray(data.features)||!Array.isArray(data.goals)||!Array.isArray(data.custom)||!Array.isArray(data.options)||!Array.isArray(data.feature_notes)||!engine.industries[data.industry]||!engine.projects[data.project])throw new Error('invalid');
      if(!data.features.every(f=>Object.hasOwn(engine.features,f)))throw new Error('invalid');
      messages.push(...pendingMessages);renderThread();revisionMessage='';history=pending;aiAnalysis=data;answer.value='';aiMessage('');
      if(data.question&&history.length<2){showConversation(data);}
      else{aiAnalysis={...data,question:'',options:[]};goToProposal(aiAnalysis);}
    }catch(err){
      renderThread();if(aiAnalysis?.question)showConversation(aiAnalysis,false);else inputPane.hidden=false;
      aiMessage(err.message==='limit'?'Die KI-Beratung hat ihr Nutzungslimit erreicht. Sie können ohne KI weiterplanen.':'Die KI-Beratung ist momentan nicht verfügbar. Sie können ohne KI weiterplanen.',false);
      setNextText(aiAnalysis?.question?'Antwort erneut auswerten':'Erneut versuchen');
    }finally{clearTimeout(timeout);lockAI(false);}
  }
  function sameRecommendation(r){
    if(!analysis?.summary)return false;
    return r.industry===analysis.industry&&r.project===analysis.project&&String(r.pages)===String(analysis.pages||'1')&&r.features.length===analysis.features.length&&r.features.every(f=>analysis.features.includes(f))&&chosen().custom===!!analysis.custom.length;
  }
  function featureNotes(r,group){
    if(r.industry!==analysis?.industry||!Array.isArray(analysis.feature_notes))return [];
    return analysis.feature_notes.filter(n=>r.features.includes(n.feature)&&engine.features[n.feature]?.group===group).map(n=>modelText(n.detail)).filter(Boolean);
  }
  function updateContext(){
    const industry=$('advisorIndustry').value;
    setText('advisorFeatureQualify',industry==='property'?'Eigentümer- und Interessentenanfragen':engine.features.qualify.title);
    setText('advisorFeatureQuote',industry==='property'?'Bewertungsanfragen vorbereiten':engine.features.quote.title);
    form.querySelectorAll('[data-description]').forEach(el=>{
      const note=industry===analysis?.industry?analysis.feature_notes?.find(n=>n.feature===el.dataset.description)?.detail:null;
      el.textContent=modelText(note,engine.featureDescription(el.dataset.description,industry));
    });
    setText('advisorRelevant',industry==='property'?'Eine fachliche Immobilienbewertung bleibt Ihre Aufgabe.':'Ein normales Kontaktformular ist bereits in der Website-Basis enthalten.');
    setText('advisorPagesHint',analysis?.pages?'Die Seitenanzahl wurde aus Ihrer Beschreibung übernommen; Sie können sie jederzeit ändern.':'Wir kalkulieren zunächst eine Inhaltsseite. Weitere Seiten können Sie jederzeit ergänzen.');
    const hint=$('advisorCustomHint');hint.hidden=!$('advisorCustom').checked;
    const extra=analysis?.custom?.map(x=>modelText(x)).filter(Boolean)||[];
    hint.textContent=extra.length?'Zu prüfen: '+extra.join(' · ')+'. Diese Anforderungen werden separat abgestimmt.':'Wir prüfen Machbarkeit und mögliche laufende Kosten separat.';
  }
  function renderDeliverables(r){
    const host=$('advisorDeliverables');host.replaceChildren();
    function add(title,detail,review=false){
      const row=create('div',undefined,'advisor-deliverable'+(review?' advisor-deliverable-review':''));
      const marker=create('span',review?'·':'✓','advisor-deliverable-mark');marker.setAttribute('aria-hidden','true');
      const copy=create('div');copy.append(create('strong',title),create('p',detail));row.append(marker,copy);host.append(row);
    }
    const pages=r.pages==='custom'?'Ein individueller Seitenumfang wird persönlich abgestimmt.':r.pages===1?'Eine klar strukturierte Inhaltsseite.':r.pages+' Inhaltsseiten für Ihre Leistungen und Ihr Unternehmen.';
    add('Professioneller Website-Auftritt',pages+' Individuelles Design, Kontaktformular und SEO-Grundlagen.');
    r.lines.filter(l=>r.groups.includes(l.id)).forEach(line=>add(line.title,featureNotes(r,line.id).join(' ')||line.detail));
    if(r.pending){
      const specific=chosen().custom&&analysis?.custom?.map(x=>modelText(x)).filter(Boolean).join(' · ');
      add('Noch individuell abzustimmen',specific?specific+'. Die Kosten werden separat geprüft.':'Seitenumfang und weitere Anforderungen werden persönlich kalkuliert.',true);
    }
    const goals=$('advisorGoals'),goalsPanel=$('advisorGoalsPanel');goals.replaceChildren();
    const useful=r.industry===analysis?.industry?(analysis?.goals||[]).map(g=>modelText(g)).filter(Boolean).slice(0,4):[];
    useful.forEach(g=>goals.append(create('span',g)));
    goalsPanel.hidden=!useful.length;
  }
  function renderProposal(){
    const r=result(),host=$('advisorQuoteRows');host.replaceChildren();
    const matching=sameRecommendation(r);
    setText('advisorResultIntro',matching?modelText(analysis.summary,r.why):r.why);
    setText('advisorResultProject',[r.project!=='undecided'?r.projectLabel:null,r.industry!=='undecided'?r.industryLabel:null,r.pages==='custom'?'Individueller Seitenumfang':r.pages+' Inhaltsseite'+(r.pages===1?'':'n')].filter(Boolean).join(' · '));
    setText('advisorResultPlan',r.plan.title+(r.groups.length>1?' mit Erweiterungen':''));
    r.lines.forEach(line=>{
      const row=create('div',undefined,'advisor-quote-row'),left=create('div'),right=create('div',undefined,'advisor-line-price');
      left.append(create('strong',line.title),create('small',line.detail));
      right.append(create('strong',line.setup===null?'Nach Prüfung':engine.money(line.setup)));
      if(line.monthly===null)right.append(create('small','Betrieb nach Prüfung'));
      else if(line.monthly>0)right.append(create('small','+ '+engine.money(line.monthly)+'/Monat'));
      else right.append(create('small','Kein zusätzlicher Monatspreis'));
      if(line.status==='estimate')right.append(create('small','Richtpreis'));
      row.append(left,right);host.append(row);
    });
    setText('advisorTotalTitle',r.pending?'Kalkulierbare Einmalkosten':r.indicative?'Voraussichtliche Einmalkosten':'Einmalig');
    setText('advisorTotalSetup',engine.money(r.total.setup));
    setText('advisorMonthlyTitle',r.pending?'Kalkulierbarer Betrieb / Monat':'Technischer Betrieb / Monat');
    setText('advisorTotalMonthly',engine.money(r.total.monthly));
    const notice=$('advisorReviewNotice');
    notice.hidden=!r.pending&&!r.indicative;
    notice.textContent=r.pending?'Weitere Positionen sind noch offen. Die angezeigten Preise decken nur die bereits kalkulierbaren Leistungen ab.':'Zusatzleistungen sind als Richtpreise berücksichtigt. Den verbindlichen Preis bestätigen wir persönlich.';
    setText('advisorLiveEstimate',(r.pending?'Kalkulierbarer Umfang: ':'Aktuelle Kosteneinschätzung: ')+engine.money(r.total.setup)+' einmalig · '+engine.money(r.total.monthly)+'/Monat netto'+(r.pending?' · offene Positionen':''));
    setText('advisorProposalAuthor',manualMode?'Website-Planung ohne KI':'Ihr Website-Berater');
    syncDock();
    updateContext();renderDeliverables(r);
  }
  function renderSummary(){
    const r=result(),host=$('advisorRequestSummary');host.replaceChildren();
    host.append(create('strong',r.plan.title),create('span',r.pages==='custom'?'Individueller Seitenumfang':r.pages+' Inhaltsseite'+(r.pages===1?'':'n')));
    if(r.groups.length)host.append(create('span',r.lines.filter(l=>r.groups.includes(l.id)).map(l=>l.title).join(' · ')));
    host.append(create('span',(r.pending?'Kalkuliert: ':r.indicative?'Richtpreis: ':'Standardpreis: ')+engine.money(r.total.setup)+' einmalig + '+engine.money(r.total.monthly)+'/Monat netto'+(r.pending?' · offene Positionen':'')));
  }
  function render(focus=true){
    clearErrors();completed=false;
    steps.forEach((el,i)=>el.hidden=i!==step);
    success.hidden=true;actions.hidden=false;back.hidden=step===0;
    form.setAttribute('data-chat-stage',String(step));
    $('advisorNewChat').disabled=false;
    setText('advisorStageLabel',stageNames[step]);setText('advisorStageCount',(step+1)+' / 3');
    $('advisorProgress').setAttribute('aria-valuenow',String(step+1));$('advisorProgressBar').style.width=((step+1)/3*100)+'%';
    setNextText(step===0&&aiAnalysis?(aiAnalysis.question?'Antwort übernehmen':'Vorschlag ansehen'):actionNames[step]);
    if(step===0){
      if(aiAnalysis?.question){showConversation(aiAnalysis,false);}
      else{inputPane.hidden=false;conversation.hidden=true;}
    }
    if(step===1)renderProposal();
    if(step===2)renderSummary();
    syncDock();
    if(focus)focusReply(step===0&&aiAnalysis?.question?'advisorAiQuestion':['advisorStep1','advisorStep2','advisorStep3'][step]);
  }
  function validContact(){
    const name=$('advisorName'),email=$('advisorEmail');
    let first=null;
    if(!name.value.trim()||!name.checkValidity()){name.setAttribute('aria-invalid','true');first=name;}
    if(!email.value.trim()||!email.checkValidity()){email.setAttribute('aria-invalid','true');first=first||email;}
    if(first){showError('Bitte geben Sie Ihren Namen und eine gültige E-Mail-Adresse an.');first.focus({preventScroll:true});first.scrollIntoView({block:'center',behavior:'smooth'});return false;}
    return true;
  }
  function payload(){
    const data=new FormData(form),input=chosen(),b=engine.prepareBriefing(input,{name:$('advisorName').value}),r=b.result;
    data.set('subject','Website-Berater – individuelles Projekt '+r.plan.title);
    data.set('Projektbeschreibung',input.description);
    data.set('Branche',r.industryLabel);
    data.set('Projektart',r.projectLabel);
    data.set('Seitenumfang',r.pages==='custom'?'Individueller Seitenumfang':r.pages+' Inhaltsseiten');
    data.set('Erkannte Ziele',(analysis?.goals||[]).map(g=>modelText(g)).filter(Boolean).join(' · ')||'Noch offen');
    const notes=r.groups.flatMap(g=>featureNotes(r,g));
    if(analysis?.summary){
      data.set('KI-Projektzusammenfassung',modelText(analysis.summary));
      data.set('Details aus dem Beratungsgespräch',history.map(q=>q.question+' '+q.answer).join('\n'));
      data.set('Projektbezogene Funktionsvorschläge',notes.join(' · '));
      data.set('Hinweis','KI-Auswertung fachlich prüfen; bestätigte Leistungen und Kalkulation sind maßgeblich.');
    }
    data.set('Gewünschte digitale Abläufe',r.features.map(x=>engine.featureDescription(x,r.industry)).join(' · ')||'Kein zusätzlicher digitaler Ablauf');
    data.set('Individuelle Zusatzanforderung',input.custom?'Persönlich prüfen':'Keine ausgewählt');
    data.set('Empfohlene Lösung',r.plan.title);
    data.set('Kosteneinschätzung',b.price+' zzgl. gesetzlicher Umsatzsteuer');
    data.set('Individueller Angebotsentwurf (intern, unverbindlich)',b.scope+(analysis?.summary?'\n\nKI-Auswertung (fachlich prüfen): '+modelText(analysis.summary)+'\nProjektbezogene Vorschläge: '+notes.join('; ')+'\nWeitere Anforderungen: '+(input.custom?analysis.custom.map(x=>modelText(x)).filter(Boolean).join('; '):'Nicht ausgewählt'):''));
    data.set('Vorbereitete Rückmeldung (intern)',b.reply);
    data.set('Quelle',fromMalerwerk?'Website-Berater – Einstieg über Malerwerk-Demo':'Integrierter digitaler Website-Berater');
    return data;
  }
  async function advance(){
    if(sending||completed||aiBusy)return;clearErrors();
    if(step===0){await askAI();return;}
    if(step===1){step=2;render();window.BilgeryMetrics?.record('advisor_contact_open');return;}
    if(!validContact())return;
    sending=true;next.disabled=true;back.disabled=true;next.textContent='Wird gesendet …';
    $('advisorNewChat').disabled=true;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
    try{
      await window.submitWeb3Forms(form,payload(),controller.signal);
      window.BilgeryMetrics?.record('advisor_contact_sent');
      completed=true;steps.forEach(el=>el.hidden=true);success.hidden=false;actions.hidden=true;syncDock();
      setText('advisorStageLabel','Anfrage gesendet');setText('advisorStageCount','3 / 3');
      $('advisorProgress').setAttribute('aria-valuenow','3');$('advisorProgressBar').style.width='100%';
      $('advisorSuccessTitle').focus({preventScroll:true});scrollToCard();
    }catch(err){next.textContent='Anfrage senden';showError('Der Versand konnte nicht bestätigt werden. Bitte versuchen Sie es erneut oder nutzen Sie das direkte Kontaktformular.');}
    finally{clearTimeout(timeout);sending=false;next.disabled=false;back.disabled=false;$('advisorNewChat').disabled=false;}
  }
  function manual(){
    if(aiBusy||sending)return;
    if(step===1&&consent.checked){consent.checked=false;syncDock();return;}
    if(!validDescription())return;
    consent.checked=false;invalidate();messages=[{role:'user',text:description.value.trim()}];renderThread();goToProposal(null,true);
  }
  async function revise(){
    if(step!==1||aiBusy||sending||manualMode||!consent.checked)return;
    clearErrors();const revision=$('advisorRevision'),text=revision.value.trim();
    if(!text){showError('Schreiben Sie kurz, was Sie ergänzen oder ändern möchten.');revision.focus();return;}
    const context=history.map(t=>t.question+' '+t.answer).join(' ');
    const r=result(),scope=r.plan.title+'; '+r.pages+' Inhaltsseite(n); gewählte Funktionen: '+r.features.map(f=>engine.features[f].title).join(', ');
    const combined=[description.value.trim(),context,'Aktueller Umfang: '+scope,'Neue Anforderung (hat Vorrang): '+text].filter(Boolean).join('\n\n');
    if(combined.length>1500){showError('Das Vorhaben ist bereits sehr umfangreich. Bearbeiten Sie die ursprüngliche Beschreibung oder passen Sie den Leistungsumfang direkt an.');return;}
    messages.push({role:'assistant',text:modelText($('advisorResultIntro').textContent,'Hier ist Ihr bisheriger Website-Vorschlag.')+'\nBisheriger Vorschlag: '+r.plan.title+'.'});
    revisionMessage=text;description.value=combined;history=[];analysis=null;aiAnalysis=null;answer.value='';revision.value='';analyzedText='';step=0;
    setText('advisorCharCount',combined.length+' / 1500');render(false);await askAI();
  }
  function restart(){if(aiBusy||sending)return;form.reset();setText('advisorStep1',welcomeTitle);setText('advisorWelcomeCopy',welcomeCopy);invalidate();step=0;preferred='';customize.open=false;$('advisorCostDetails').open=false;setText('advisorCharCount','0 / 1500');render();}
  next.addEventListener('click',advance);
  $('advisorSendDescription').addEventListener('click',advance);
  $('advisorConfirmConsent').addEventListener('click',advance);
  $('advisorCancelConsent').addEventListener('click',()=>{consent.checked=false;consentPanel.hidden=true;clearErrors();syncDock();description.focus({preventScroll:true});});
  $('advisorSendAnswer').addEventListener('click',advance);
  $('advisorSendRevision').addEventListener('click',revise);
  $('advisorNewChat').addEventListener('click',restart);
  function sendWithKeyboard(el,fn){el.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();fn();}});}
  sendWithKeyboard(description,advance);sendWithKeyboard(answer,advance);sendWithKeyboard($('advisorRevision'),revise);
  consent.addEventListener('change',()=>{clearErrors();syncDock();});
  $('advisorAiSkip').addEventListener('click',()=>{if(!aiBusy&&aiAnalysis)goToProposal(aiAnalysis);});
  $('advisorEditDescription').addEventListener('click',()=>{if(!aiBusy){invalidate();clearErrors();description.focus({preventScroll:true});}});
  $('advisorManual').addEventListener('click',manual);
  back.addEventListener('click',()=>{if(step>0&&!sending&&!aiBusy){if(step===1)invalidate();step--;render();}});
  form.addEventListener('submit',e=>{e.preventDefault();advance();});
  description.addEventListener('input',()=>{invalidate();setText('advisorCharCount',description.value.length+' / 1500');clearErrors();resizeComposer(description);});
  [answer,$('advisorRevision')].forEach(el=>el.addEventListener('input',()=>resizeComposer(el)));
  form.querySelectorAll('[data-example]').forEach(btn=>btn.addEventListener('click',()=>{description.value=examples[btn.dataset.example]||'';invalidate();setText('advisorCharCount',description.value.length+' / 1500');clearErrors();resizeComposer(description);description.focus({preventScroll:true});}));
  ['advisorIndustry','advisorProject','advisorPages','advisorCustom'].forEach(id=>$(id).addEventListener('change',()=>{if(step===1)renderProposal();}));
  fields.forEach(el=>el.addEventListener('change',()=>{if(step===1)renderProposal();}));
  form.addEventListener('input',event=>{event.target.removeAttribute('aria-invalid');if(step===2)showError('');});
  document.querySelectorAll('[data-advisor-preference]').forEach(link=>link.addEventListener('click',()=>{preferred=link.dataset.advisorPreference;if(step===0&&!description.value.trim()){description.placeholder=preferred==='intelligent'?'Welche Aufgaben soll Ihre intelligente Website für Sie vorbereiten? Beschreiben Sie Ihr Unternehmen und Ihr Ziel.':'Beschreiben Sie Ihr Unternehmen und was Ihre neue Website zeigen und erreichen soll.';}}));
  $('advisorRestart').addEventListener('click',restart);
  document.addEventListener('bilgery:live-demo-plan',event=>{
    if(step!==0||aiBusy||sending||completed||description.value.trim()||history.length||messages.length)return;
    const draft=event.detail?.description;
    if(typeof draft!=='string'||!draft.trim()||draft.length>1500)return;
    preferred='intelligent';description.value=draft;
    description.dispatchEvent(new Event('input',{bubbles:true}));
  });
  if(landingContext==='immobilienmakler'&&!description.value.trim()){
    description.value='Ich bin Immobilienmakler und möchte eine Website, die Eigentümer überzeugt und mir qualifizierte Verkaufsanfragen ermöglicht.';
    setText('advisorCharCount',description.value.length+' / 1500');
  }
  if(fromMalerwerk&&!description.value.trim()){
    preferred='intelligent';
    setText('advisorStep1','Planen wir Ihre eigene intelligente Website.');
    setText('advisorWelcomeCopy','Sie haben die Malerwerk-Demo entdeckt. Lassen Sie uns herausfinden, wie eine solche Website in Ihrem Betrieb Zeit sparen und Anfragen besser vorbereiten kann. Ergänzen Sie gerne Ihr Gewerk und was Ihnen besonders wichtig ist.');
    description.value='Ich möchte für meinen Handwerksbetrieb eine intelligente Website, die Kundenanfragen erfasst und erste Kostenschätzungen sowie Angebotsentwürfe vorbereitet – wie in der Malerwerk-Demo.';
    setText('advisorCharCount',description.value.length+' / 1500');
  }
  render(false);
})();
