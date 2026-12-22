(function(){
  'use strict';
  const engine=window.BilgeryAdvisorEngine;
  const form=document.getElementById('advisorForm');
  if(!engine||!form)return;
  const $=id=>document.getElementById(id);
  const card=$('advisorCard'),steps=[...form.querySelectorAll('[data-advisor-step]')],success=form.querySelector('[data-advisor-success]');
  const fields=[...form.querySelectorAll('[data-advisor-feature]')],next=$('advisorNext'),back=$('advisorBack'),actions=$('advisorActions'),description=$('advisorDescription'),error=$('advisorError');
  const stageNames=['Ihr Vorhaben','Ihre Anforderungen','Ihr Vorschlag','Ihre Anfrage'];
  const actionNames=['KI-Beratung starten','Vorschlag erstellen','Individuelles Angebot anfragen','Anfrage senden'];
  const examples={
    craft:'Wir sind ein Malerbetrieb in Stuttgart und möchten unsere bestehende Website modernisieren. Kunden sollen ihre Projektanfragen mit Fläche und Fotos übermitteln können. Wir möchten eine Kostenschätzung und Angebotsentwürfe vorbereiten. Unsere Website soll drei Inhaltsseiten haben.',
    property:'Wir sind ein Immobilienmakler und möchten eine neue Website erstellen. Eigentümer sollen eine Bewertungsanfrage mit Objektangaben stellen können. Außerdem möchten wir unsere Leistungen und Immobilien professionell präsentieren und Besichtigungstermine anfragen lassen. Wir planen drei Inhaltsseiten.',
    service:'Wir bieten Beratungsdienstleistungen an und möchten eine neue Website erstellen. Potenzielle Kunden sollen qualifizierte Anfragen stellen und Terminwünsche übermitteln können. Die Website soll bei Google besser gefunden werden. Wir benötigen einen Onepager.'
  };
  const ENDPOINT='https://eaqotuwihnagwthhnqqq.supabase.co/functions/v1/website-advisor';
  const GATEWAY_ANON_JWT='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhcW90dXdpaG5hZ3d0aGhucXFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NjE3MDcsImV4cCI6MjExMzUzNzcwN30.2IGZLfjCeJH_zx0hcZ-LPMNZNE0jYcKTkVFlPvZkZQE';
  const PUBLISHABLE_KEY='sb_publishable_3I-w6e0CWlacZhzDcjYxwg_z8c77zGr';
  let step=0,analysis=null,analyzedText='',sending=false,completed=false,preferred='';
  let aiAnalysis=null,history=[],aiBusy=false;
  const aiPanel=$('advisorAiPanel'),questionPanel=$('advisorAiQuestionPanel'),answer=$('advisorAiAnswer'),aiStatus=$('advisorAiStatus');
  function aiMessage(text){aiStatus.textContent=text;aiStatus.hidden=!text;}
  function resetAI(){aiAnalysis=null;history=[];aiPanel.hidden=true;questionPanel.hidden=true;answer.value='';aiMessage('');}
  function proceed(ai){applyAnalysis(ai);step=1;render();}
  function setNextText(text){next.replaceChildren(document.createTextNode(text+' '));const arrow=create('span','→');arrow.setAttribute('aria-hidden','true');next.append(arrow);}
  function renderAI(data){
    aiAnalysis=data;aiPanel.hidden=false;setText('advisorAiSummary',data.summary);
    questionPanel.hidden=!data.question;
    setText('advisorAiQuestion',data.question||'');
    const options=$('advisorAiOptions');options.replaceChildren();
    (data.options||[]).forEach(option=>{const btn=create('button',option,'advisor-example');btn.type='button';btn.addEventListener('click',()=>{answer.value=option;answer.focus();});options.append(btn);});
    answer.value='';
    setNextText(data.question?'Antwort auswerten':'Vorschlag ansehen');
    if(data.question)answer.focus({preventScroll:true});
  }
  async function askAI(){
    if(aiBusy)return;
    const raw=description.value.trim();
    if(raw.length<12){showError('Bitte beschreiben Sie Ihr Vorhaben in mindestens einem kurzen Satz.');description.setAttribute('aria-invalid','true');description.focus();return;}
    if(!$('advisorAiConsent').checked){showError('Bitte bestätigen Sie die Hinweise zur KI-Verarbeitung oder nutzen Sie die Beratung ohne KI.');$('advisorAiConsent').focus();return;}
    if(aiAnalysis&&!aiAnalysis.question){proceed(aiAnalysis);return;}
    if(aiAnalysis&&aiAnalysis.question&&!answer.value.trim()){showError('Bitte beantworten Sie die Rückfrage oder fahren Sie ohne weitere Rückfrage fort.');answer.focus();return;}
    const pending=aiAnalysis?.question?[...history,{question:aiAnalysis.question,answer:answer.value.trim()}]:[];
    aiBusy=true;next.disabled=true;description.disabled=true;answer.disabled=true;$('advisorAiConsent').disabled=true;$('advisorAiSkip').disabled=true;$('advisorManual').disabled=true;
    form.querySelectorAll('[data-example], #advisorAiOptions button').forEach(el=>el.disabled=true);
    next.textContent='Wird analysiert …';aiMessage('Wir prüfen, welche Funktionen für Ihr Vorhaben sinnvoll sind.');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const response=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json','apikey':PUBLISHABLE_KEY,'Authorization':'Bearer '+GATEWAY_ANON_JWT,'x-region':'eu-central-1'},body:JSON.stringify({description:raw,history:pending}),signal:controller.signal});
      if(!response.ok)throw new Error(response.status===429?'limit':'unavailable');
      const data=(await response.json()).analysis;
      if(!data||typeof data.summary!=='string'||!Array.isArray(data.features)||!Array.isArray(data.goals)||!Array.isArray(data.custom)||!Array.isArray(data.options)||!Array.isArray(data.feature_notes)||!engine.industries[data.industry]||!engine.projects[data.project])throw new Error('invalid');
      history=pending;aiMessage('');renderAI(data);
    }catch(err){
      aiMessage(err.message==='limit'?'Die KI-Beratung hat ihr aktuelles Nutzungslimit erreicht. Sie können ohne KI fortfahren und Ihre Anforderungen selbst ergänzen.':'Die KI-Beratung ist momentan nicht verfügbar. Sie können ohne KI fortfahren und Ihre Anforderungen selbst ergänzen.');
      setNextText(aiAnalysis?.question?'Antwort erneut auswerten':'KI-Beratung erneut starten');
    }finally{
      clearTimeout(timeout);aiBusy=false;next.disabled=false;description.disabled=false;answer.disabled=false;$('advisorAiConsent').disabled=false;$('advisorAiSkip').disabled=false;$('advisorManual').disabled=false;
      form.querySelectorAll('[data-example], #advisorAiOptions button').forEach(el=>el.disabled=false);
    }
  }
  function chosen(){return {description:description.value.trim(),project:$('advisorProject').value,industry:$('advisorIndustry').value,pages:$('advisorPages').value,features:fields.filter(f=>f.checked).map(f=>f.value),custom:$('advisorCustom').checked};}
  function result(){return engine.evaluate(chosen());}
  function showError(text){error.textContent=text;error.hidden=!text;}
  function clearErrors(){showError('');form.querySelectorAll('[aria-invalid=true]').forEach(x=>x.removeAttribute('aria-invalid'));}
  function create(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
  function setText(id,text){$(id).textContent=text;}
  function presentAnalysis(){
    if(!analysis)return;
    const known=[];
    if(analysis.industry!=='undecided')known.push(engine.industries[analysis.industry]);
    if(analysis.project!=='undecided')known.push(engine.projects[analysis.project]);
    if(analysis.pages)known.push(analysis.pages==='custom'?'Individueller Seitenumfang':analysis.pages+' Inhaltsseite'+(analysis.pages==='1'?'':'n'));
    const findings=[...known,...analysis.goals,...analysis.features.map(f=>engine.features[f].title),...analysis.custom];
    const tags=$('advisorDetectedTags');tags.replaceChildren();
    [...new Set(findings)].forEach(t=>tags.append(create('span',t,'advisor-tag')));
    let insight='';
    if(analysis.summary)insight=analysis.summary;
    else if(analysis.features.length)insight='Ihre Beschreibung enthält konkrete Aufgaben, die ein digitaler Ablauf vorbereiten kann. Wir haben passende Funktionen ausgewählt. Prüfen Sie, ob diese zu Ihrem Vorhaben passen.';
    else if(analysis.goals.length)insight='Sie möchten '+analysis.goals[0].toLowerCase()+'. Wir schlagen zunächst einen professionellen Auftritt vor. Falls Sie zusätzliche Arbeitsabläufe vereinfachen möchten, ergänzen Sie diese unten.';
    else insight='Aus Ihrer Beschreibung lassen sich noch nicht alle Anforderungen eindeutig ableiten. Ergänzen Sie die Angaben unten – so vermeiden wir unnötige Leistungen.';
    setText('advisorInsightText',insight);
  }
  function applyAnalysis(ai){
    const raw=description.value.trim();
    if(raw===analyzedText&&analysis&&!ai&&!aiAnalysis)return;
    analysis=ai||engine.analyze(raw);analyzedText=raw;
    $('advisorIndustry').value=analysis.industry;$('advisorProject').value=analysis.project;$('advisorPages').value=analysis.pages||'1';
    fields.forEach(f=>{f.checked=analysis.features.includes(f.value);});
    $('advisorCustom').checked=analysis.custom.length>0;
    presentAnalysis();updateContext();
  }
  function updateContext(){
    const industry=$('advisorIndustry').value;
    setText('advisorFeatureQualify',industry==='property'?'Eigentümer- und Interessentenanfragen':engine.features.qualify.title);
    setText('advisorFeatureQuote',industry==='property'?'Bewertungsanfragen vorbereiten':engine.features.quote.title);
    form.querySelectorAll('[data-description]').forEach(el=>{const note=industry===analysis?.industry?analysis.feature_notes?.find(n=>n.feature===el.dataset.description)?.detail:null;el.textContent=note||engine.featureDescription(el.dataset.description,industry);});
    const message={craft:'Für Handwerksbetriebe sind strukturierte Projektanfragen und Preisorientierungen oft besonders hilfreich. Wählen Sie nur, was Sie wirklich brauchen.',property:'Für Immobilienmakler bietet sich eine geführte Eigentümeranfrage an. Eine fachliche Immobilienbewertung bleibt Ihre Aufgabe.',services:'Geführte Beratungsanfragen und Terminwünsche können Ihr Erstgespräch vorbereiten.'};
    setText('advisorRelevant',message[industry]||(preferred==='intelligent'?'Für eine intelligente Website wählen Sie mindestens einen Ablauf, der Ihnen Arbeit abnehmen soll.':'Ein normaler Internetauftritt mit Kontaktformular ist bereits in der Website-Basis enthalten.'));
    setText('advisorPagesHint',analysis?.pages?'Die Seitenanzahl wurde aus Ihrer Beschreibung übernommen; Sie können sie jederzeit ändern.':'Mit einer Inhaltsseite starten wir klein. Weitere Seiten werden zusätzlich kalkuliert.');
    const hint=$('advisorCustomHint');hint.hidden=!$('advisorCustom').checked;
    hint.textContent=analysis?.custom.length?'Aus Ihrer Beschreibung: '+analysis.custom.join(' · ')+'. Diese Anforderungen sind nicht automatisch kalkulierbar und werden im Angebot separat geprüft.':'Wir prüfen die Anforderungen und mögliche laufende Kosten separat.';
  }
  function renderQuote(){
    const r=result(),host=$('advisorQuoteRows');host.replaceChildren();
    setText('advisorResultIntro',r.why+' Aus Ihren Angaben ergibt sich folgender Leistungsumfang.');
    setText('advisorResultProject',r.projectLabel+' · '+r.industryLabel);
    setText('advisorResultPlan',r.plan.title+(r.groups.length>1?' + Erweiterungen':''));
    r.lines.forEach(line=>{
      const row=create('div',undefined,'advisor-quote-row'),left=create('div'),right=create('div',undefined,'advisor-line-price');
      left.append(create('strong',line.title),create('small',line.detail));
      if(analysis?.feature_notes&&r.industry===analysis.industry){
        const relevant=analysis.feature_notes.filter(n=>r.features.includes(n.feature)&&engine.features[n.feature]?.group===line.id);
        relevant.forEach(n=>left.append(create('small','Für Ihr Projekt: '+n.detail,'advisor-quote-specific')));
      }
      if(line.id==='custom'&&analysis?.custom?.length)left.append(create('small','Zu prüfen: '+analysis.custom.join(' · '),'advisor-quote-specific'));
      right.append(create('strong',line.setup===null?'Nach Prüfung':engine.money(line.setup)));
      if(line.monthly===null)right.append(create('small','Betrieb nach Prüfung'));
      else if(line.monthly>0)right.append(create('small','+ '+engine.money(line.monthly)+'/Monat'));
      else right.append(create('small','Kein zusätzlicher Monatspreis'));
      if(line.status==='estimate')right.append(create('small','Richtpreis'));
      row.append(left,right);host.append(row);
    });
    setText('advisorTotalTitle',r.pending?'Kalkulierbare Einmalkosten':r.indicative?'Voraussichtliche Einmalkosten':'Einmalkosten im Standardumfang');
    setText('advisorTotalSetup',engine.money(r.total.setup));
    setText('advisorMonthlyTitle',r.pending?'Kalkulierbarer monatlicher Betrieb':'Monatlicher technischer Betrieb');
    setText('advisorTotalMonthly',engine.money(r.total.monthly));
    const notice=$('advisorReviewNotice');
    notice.hidden=!r.pending&&!r.indicative;
    notice.textContent=r.pending?'Der Preis umfasst nur die berechenbaren Positionen. Offene Leistungen und mögliche externe Gebühren werden individuell geprüft.':'Zusatzleistungen sind als Richtpreise kalkuliert. Wir bestätigen den genauen Preis nach Abstimmung Ihres Projekts.';
  }
  function renderSummary(){
    const r=result(),host=$('advisorRequestSummary');host.replaceChildren();
    host.append(create('strong',r.plan.title),create('span',r.projectLabel+' · '+r.industryLabel));
    host.append(create('span',r.pages==='custom'?'Individueller Seitenumfang':r.pages+' Inhaltsseite'+(r.pages===1?'':'n')));
    if(r.features.length)host.append(create('span',r.features.map(f=>f==='quote'&&r.industry==='property'?'Bewertungsanfragen vorbereiten':engine.features[f].title).join(' · ')));
    host.append(create('span',(r.pending?'Bisher kalkuliert: ':r.indicative?'Richtpreis: ':'Standardpreis: ')+engine.money(r.total.setup)+' einmalig + '+engine.money(r.total.monthly)+'/Monat netto'+(r.pending?' · weitere Positionen offen':'')));
  }
  function scrollToCard(){
    const y=card.getBoundingClientRect().top;
    if(y<8||y>window.innerHeight*.55){
      card.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    }
  }
  function render(focus=true){
    clearErrors();completed=false;
    steps.forEach((el,i)=>el.hidden=i!==step);
    success.hidden=true;actions.hidden=false;back.hidden=step===0;
    setText('advisorStageLabel',stageNames[step]);setText('advisorStageCount',(step+1)+' / 4');
    $('advisorProgress').setAttribute('aria-valuenow',String(step+1));$('advisorProgressBar').style.width=(25*(step+1))+'%';
    setNextText(step===0&&aiAnalysis?(aiAnalysis.question?'Antwort auswerten':'Vorschlag ansehen'):actionNames[step]);
    if(step===1){presentAnalysis();updateContext();}
    if(step===2)renderQuote();
    if(step===3)renderSummary();
    if(focus){steps[step].querySelector('h3')?.focus({preventScroll:true});scrollToCard();}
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
    data.set('Erkannte Ziele',analysis?.goals.join(' · ')||'Noch offen');
    if(analysis?.summary){data.set('KI-Projektzusammenfassung',analysis.summary);data.set('Details aus dem Beratungsgespräch',history.map(q=>q.question+' '+q.answer).join('\n'));data.set('Projektbezogene Funktionsvorschläge',analysis.feature_notes.filter(n=>r.features.includes(n.feature)).map(n=>n.detail).join(' · '));}
    data.set('Gewünschte digitale Abläufe',r.features.map(x=>engine.featureDescription(x,r.industry)).join(' · ')||'Kein zusätzlicher digitaler Ablauf');
    data.set('Individuelle Zusatzanforderung',input.custom?'Persönlich prüfen':'Keine ausgewählt');
    data.set('Empfohlene Lösung',r.plan.title);
    data.set('Kosteneinschätzung',b.price+' zzgl. gesetzlicher Umsatzsteuer');
    data.set('Individueller Angebotsentwurf (intern, unverbindlich)',b.scope+(analysis?.summary?'\n\nKI-Auswertung (fachlich prüfen): '+analysis.summary+'\nProjektbezogene Vorschläge: '+analysis.feature_notes.filter(n=>r.features.includes(n.feature)).map(n=>n.detail).join('; ')+'\nWeitere Anforderungen: '+(input.custom?analysis.custom.join('; '):'Nicht ausgewählt'):''));
    data.set('Vorbereitete Rückmeldung (intern)',b.reply);
    data.set('Quelle','Integrierter digitaler Website-Berater');
    return data;
  }
  async function advance(){
    if(sending||completed||aiBusy)return;clearErrors();
    if(step===0){
      if(description.value.trim().length<12){showError('Bitte beschreiben Sie Ihr Vorhaben in mindestens einem kurzen Satz.');description.setAttribute('aria-invalid','true');description.focus();return;}
      await askAI();return;
    }
    if(step<3){step++;render();return;}
    if(!validContact())return;
    sending=true;next.disabled=true;back.disabled=true;next.textContent='Wird gesendet …';
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
    try{
      await window.submitWeb3Forms(form,payload(),controller.signal);
      completed=true;steps.forEach(el=>el.hidden=true);success.hidden=false;actions.hidden=true;
      setText('advisorStageLabel','Anfrage gesendet');setText('advisorStageCount','4 / 4');
      $('advisorProgress').setAttribute('aria-valuenow','4');$('advisorProgressBar').style.width='100%';
      $('advisorSuccessTitle').focus({preventScroll:true});scrollToCard();
    }catch(err){
      next.textContent='Anfrage senden';
      showError('Der Versand konnte nicht bestätigt werden. Bitte versuchen Sie es erneut oder nutzen Sie das direkte Kontaktformular.');
    }finally{clearTimeout(timeout);sending=false;next.disabled=false;back.disabled=false;}
  }
  next.addEventListener('click',advance);
  $('advisorAiConsent').addEventListener('change',()=>{if(!$('advisorAiConsent').checked){resetAI();analysis=null;analyzedText='';setNextText(actionNames[0]);}clearErrors();});
  $('advisorAiSkip').addEventListener('click',()=>{if(!aiBusy&&aiAnalysis)proceed(aiAnalysis);});
  $('advisorManual').addEventListener('click',()=>{if(aiBusy)return;if(description.value.trim().length<12){showError('Bitte beschreiben Sie Ihr Vorhaben in mindestens einem kurzen Satz.');description.focus();return;}resetAI();analysis=null;proceed(null);});
  back.addEventListener('click',()=>{if(step>0&&!sending){step--;render();}});
  form.addEventListener('submit',e=>{e.preventDefault();advance();});
  description.addEventListener('input',()=>{resetAI();analysis=null;setNextText(actionNames[0]);setText('advisorCharCount',description.value.length+' / 1500');description.removeAttribute('aria-invalid');showError('');});
  form.querySelectorAll('[data-example]').forEach(btn=>btn.addEventListener('click',()=>{description.value=examples[btn.dataset.example]||'';resetAI();analysis=null;setNextText(actionNames[0]);setText('advisorCharCount',description.value.length+' / 1500');clearErrors();description.focus({preventScroll:true});}));
  ['advisorIndustry','advisorProject','advisorPages','advisorCustom'].forEach(id=>$(id).addEventListener('change',updateContext));
  form.addEventListener('input',event=>{event.target.removeAttribute('aria-invalid');if(step===3)showError('');});
  document.querySelectorAll('[data-advisor-preference]').forEach(link=>link.addEventListener('click',()=>{preferred=link.dataset.advisorPreference;if(step===1)updateContext();if(step===0&&!description.value.trim()){description.placeholder=preferred==='intelligent'?'Welche Aufgaben soll Ihre intelligente Website für Sie vorbereiten? Beschreiben Sie Ihr Unternehmen und Ihr Ziel.':'Beschreiben Sie Ihr Unternehmen und was Ihre neue Website zeigen und erreichen soll.';}}));
  $('advisorRestart').addEventListener('click',()=>{form.reset();resetAI();step=0;analysis=null;analyzedText='';preferred='';setText('advisorCharCount','0 / 1500');render();});
  render(false);
})();
