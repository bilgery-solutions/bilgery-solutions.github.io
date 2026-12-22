'use strict';
const $=id=>document.getElementById(id);
const packages={
 fresh:{label:'Wände streichen',rate:1050},
 room:{label:'Wände & Decken streichen',rate:1350},
 prep:{label:'Vorbereitung & Anstrich',rate:1850}
};
const surfaces={good:'Gut',medium:'Kleinere Unebenheiten / Löcher',rough:'Stärker renovierungsbedürftig'};
const euro=cents=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(cents/100);
const wholeEuro=euros=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(euros);
const form=$('projectForm');
let currentStep=1,lead=null,mailCustomized=false;
const validArea=value=>value!==''&&Number.isInteger(Number(value))&&Number(value)>=20&&Number(value)<=300;
function project(){
 return {package:form.querySelector('input[name=package]:checked').value,area:Number($('areaNum').value),surface:$('surface').value,time:$('time').value,notes:$('notes').value.trim(),name:$('name').value.trim(),postcode:$('postcode').value.trim(),email:$('email').value.trim()};
}
function lineItems(p){
 const items=[{label:packages[p.package].label,qty:p.area,unit:'m²',rate:packages[p.package].rate}];
 if(p.surface==='medium'&&p.package!=='prep')items.push({label:'Kleine Untergrundarbeiten',qty:p.area,unit:'m²',rate:250});
 items.push({label:'Anfahrt & Einrichtung',qty:1,unit:'pauschal',rate:9500});
 return items;
}
function totals(items){const net=items.reduce((sum,row)=>sum+row.qty*row.rate,0),tax=Math.round(net*.19);return{net,tax,gross:net+tax};}
function updateSummary(){
 const p=project(),valid=validArea($('areaNum').value);
 $('summaryService').textContent=packages[p.package].label;
 $('summaryArea').textContent=valid?p.area+' m²':'Bitte Fläche angeben';
 $('summarySurface').textContent=surfaces[p.surface];
 $('estimate').textContent=!valid?'–':p.surface==='rough'?'Prüfung nötig':(()=>{const gross=totals(lineItems(p)).gross/100;return wholeEuro(Math.floor(gross*.9/10)*10)+' – '+wholeEuro(Math.ceil(gross*1.12/10)*10);})();
 $('estimateCaption').textContent=p.surface==='rough'?'Keine verlässliche Kostenschätzung ohne Prüfung.':'Inklusive MwSt. · fiktive Demo-Kalkulation';
 $('priceNote').textContent=p.surface==='rough'?'Der Betrieb muss zusätzlich notwendige Vorarbeiten erst prüfen.':'Der Betrieb prüft Ihr Projekt vor einem verbindlichen Angebot.';
 $('areaError').hidden=valid;
 $('areaNum').setAttribute('aria-invalid',String(!valid));
}
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function reveal(el){el.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});}
function goStep(step,focus=true){
 currentStep=step;
 for(let i=1;i<=3;i++)$('step'+i).hidden=step!==i;
 form.hidden=step===4;
 $('stepDone').hidden=step!==4;
 const n=Math.min(step,3);
 $('stepLabel').textContent=step===4?'Demo-Anfrage erstellt':'Schritt '+step+' von 3 · '+['','Projekt','Details','Kontakt'][step];
 $('progressCount').textContent=n+' / 3';
 $('progress').setAttribute('aria-valuenow',String(n));
 $('progressBar').style.width=(n/3*100)+'%';
 $('formError').hidden=true;
 if(focus){
  const title=$(step===4?'doneTitle':'stepTitle'+step);
  title.focus({preventScroll:true});
  if($('formPanel').getBoundingClientRect().top<110)reveal($('formPanel'));
 }
 updateSummary();
}
function reset(){
 form.reset();lead=null;mailCustomized=false;$('leadDot').hidden=true;goStep(1,false);renderOwner();
}
function closeMenu(){$('customerNav').classList.remove('open');$('menuToggle').setAttribute('aria-expanded','false');$('menuToggle').setAttribute('aria-label','Menü öffnen');}
function showView(view,top=true){
 const owner=view==='owner';
 $('customerView').hidden=owner;$('ownerView').hidden=!owner;
 $('customerTab').setAttribute('aria-pressed',String(!owner));$('ownerTab').setAttribute('aria-pressed',String(owner));
 closeMenu();
 if(owner)renderOwner();
 if(top)window.scrollTo({top:0,behavior:'instant'});
}
function newLead(p){lead={...p,items:lineItems(p),sent:false,reviewed:false,mail:'',mailCustomized:false};$('leadDot').hidden=false;mailCustomized=false;lead.mail=composeMail();renderOwner(true);}
function composeMail(){
 if(!lead)return '';
 const words=lead.surface==='rough'?'Die angegebenen Flächen benötigen zusätzliche Prüfung. Gerne stimmen wir die Vorarbeiten persönlich mit Ihnen ab.':'Der vorläufige Angebotsentwurf liegt bei '+euro(totals(lead.items).gross)+' inkl. MwSt. Die endgültige Kalkulation erfolgt nach Prüfung der Projektangaben.';
 return 'Guten Tag '+lead.name+',\n\nvielen Dank für Ihre Anfrage für '+packages[lead.package].label.toLowerCase()+' auf '+lead.area+' m². '+words+'\n\nGerne klären wir mit Ihnen die weiteren Details und den gewünschten Termin.\n\nFreundliche Grüße\nIhr Team von Malerwerk am Park';
}
function renderOwner(force=false){
 $('ownerEmpty').hidden=!!lead;$('ownerDetails').hidden=!lead;if(!lead)return;
 $('leadName').textContent=lead.name;
 $('leadMeta').replaceChildren();
 const fields=[['E-Mail',lead.email],['PLZ',lead.postcode],['Leistung',packages[lead.package].label],['Fläche',lead.area+' m²'],['Zustand',surfaces[lead.surface]],['Zeitraum',lead.time],['Wünsche',lead.notes||'Keine besonderen Wünsche']];
 for(const [label,value] of fields){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;div.append(dt,dd);$('leadMeta').append(div);}
 $('quoteWarning').textContent=lead.surface==='rough'?'Vorarbeiten nicht kalkuliert: Diese Positionen sind nur ein Grundentwurf. Umfang und Preis müssen vor dem Versand geklärt werden.':'Preisregeln angewendet. Prüfen und passen Sie die Positionen vor dem Versand an.';
 $('quoteWarning').classList.toggle('warning',lead.surface==='rough');
 $('quoteRows').replaceChildren();
 lead.items.forEach((item,index)=>{
  const tr=document.createElement('tr');
  const label=document.createElement('td');label.textContent=item.label;
  const qty=document.createElement('td');qty.dataset.label='Menge';qty.textContent=item.qty+' '+item.unit;
  const rate=document.createElement('td');rate.dataset.label='Einzelpreis netto';
  const input=document.createElement('input');input.type='number';input.inputMode='decimal';input.min='0';input.max='100000';input.step='.01';input.required=true;input.value=(item.rate/100).toFixed(2);input.setAttribute('aria-label','Einzelpreis netto: '+item.label);rate.append(input);
  const sum=document.createElement('td');sum.dataset.label='Gesamt netto';sum.id='sum-'+index;
  input.addEventListener('input',()=>{
   lead.reviewed=false;lead.sent=false;
   if(input.checkValidity())item.rate=Math.round(Number(input.value)*100);
   updateTotals();
   if(!lead.mailCustomized){lead.mail=composeMail();$('mailDraft').value=lead.mail;}
   else $('copyStatus').textContent='Preise geändert. Bitte prüfen Sie auch Ihren bearbeiteten Nachrichtentext.';
  });
  input.addEventListener('change',()=>{if(input.checkValidity())input.value=(item.rate/100).toFixed(2);});
  tr.append(label,qty,rate,sum);$('quoteRows').append(tr);
 });
 $('mailDraft').value=lead.mail;
 $('copyStatus').textContent='Der Text kann vor der Übernahme individuell angepasst werden.';
 updateTotals();
}
function validRates(){return Array.from($('quoteRows').querySelectorAll('input')).every(input=>input.checkValidity());}
function updateTotals(){
 const valid=validRates(),t=totals(lead.items);
 lead.items.forEach((row,i)=>$('sum-'+i).textContent=valid?euro(row.qty*row.rate):'–');
 for(const [id,value] of [['quoteNet',t.net],['quoteTax',t.tax],['quoteTotal',t.gross]])$(id).textContent=valid?euro(value):'–';
 $('leadBadge').textContent=lead.sent?'Bearbeitet':'Neu';
 $('quoteBadge').textContent=lead.sent?'Versand simuliert':!valid?'Preis prüfen':'Zu prüfen';
 $('quoteBadge').classList.toggle('review',!lead.sent);
 $('reviewCheck').disabled=!valid||lead.sent;
 $('reviewCheck').checked=lead.reviewed;
 $('markSent').disabled=!valid||!lead.reviewed||lead.sent;
 $('downloadQuote').disabled=!valid;
 $('ownerMessage').hidden=!lead.sent;
}
form.addEventListener('change',updateSummary);
$('area').addEventListener('input',()=>{$('areaNum').value=$('area').value;updateSummary();});
$('areaNum').addEventListener('input',()=>{if(validArea($('areaNum').value))$('area').value=$('areaNum').value;updateSummary();});
document.querySelectorAll('[data-next]').forEach(button=>button.addEventListener('click',()=>{
 const next=Number(button.dataset.next);
 if(next>1&&!validArea($('areaNum').value)){goStep(1);$('areaNum').focus();return;}
 goStep(next);
}));
form.addEventListener('submit',e=>{
 e.preventDefault();
 if(currentStep!==3)return;
 if(!validArea($('areaNum').value)){goStep(1);$('areaNum').focus();return;}
 const p=project();
 const bad=[$('name'),$('postcode'),$('email')].find(el=>!el.value.trim()||!el.checkValidity());
 if(bad){$('formError').hidden=false;bad.focus();return;}
 newLead(p);goStep(4);
});
$('menuToggle').addEventListener('click',()=>{const open=!$('customerNav').classList.contains('open');$('customerNav').classList.toggle('open',open);$('menuToggle').setAttribute('aria-expanded',String(open));$('menuToggle').setAttribute('aria-label',open?'Menü schließen':'Menü öffnen');});
$('customerNav').querySelectorAll('a').forEach(el=>el.addEventListener('click',closeMenu));
document.querySelectorAll('[data-start],[data-package]').forEach(el=>el.addEventListener('click',ev=>{
 ev.preventDefault();if(currentStep===4)reset();
 if(el.dataset.package)form.querySelector('input[name=package][value="'+el.dataset.package+'"]').checked=true;
 goStep(1,false);reveal($('angebot'));
}));
$('customerTab').addEventListener('click',()=>showView('customer'));
$('ownerTab').addEventListener('click',()=>showView('owner'));
$('toCustomer').addEventListener('click',()=>showView('customer'));
$('openOwner').addEventListener('click',()=>showView('owner'));
$('goToPlanner').addEventListener('click',()=>{showView('customer',false);reveal($('angebot'));});
$('restartCustomer').addEventListener('click',()=>{reset();reveal($('formPanel'));});
$('resetOwner').addEventListener('click',reset);
$('loadExample').addEventListener('click',()=>{
 form.reset();$('area').value=$('areaNum').value=100;$('notes').value='Wände in warmem Weiß, eine Akzentwand in Sand.';
 newLead(project());goStep(4,false);
});
$('reviewCheck').addEventListener('change',()=>{if(lead){lead.reviewed=$('reviewCheck').checked;updateTotals();}});
$('markSent').addEventListener('click',()=>{if(lead&&lead.reviewed&&validRates()){lead.sent=true;updateTotals();}});
$('mailDraft').addEventListener('input',()=>{if(lead){lead.mailCustomized=true;lead.mail=$('mailDraft').value;}});
$('copyMail').addEventListener('click',async()=>{
 const draft=$('mailDraft');
 try{await navigator.clipboard.writeText(draft.value);$('copyStatus').textContent='Text kopiert.';}
 catch{draft.focus();draft.select();let copied=false;try{copied=document.execCommand('copy');}catch{}$('copyStatus').textContent=copied?'Text kopiert.':'Text markiert. Bitte manuell kopieren.';}
});
$('downloadQuote').addEventListener('click',()=>{
 if(!lead||!validRates())return;
 const t=totals(lead.items),rows=lead.items.map(r=>r.label+' | '+r.qty+' '+r.unit+' | '+euro(r.rate)+' netto | '+euro(r.qty*r.rate));
 const content=['MALERWERK AM PARK · FIKTIVE DEMO','AN-DEMO-001 · Unverbindlicher Angebotsentwurf','',lead.name,lead.email,'PLZ: '+lead.postcode,'Zeitraum: '+lead.time,'Wünsche: '+(lead.notes||'–'),'Zustand: '+surfaces[lead.surface],'',...rows,'','Netto: '+euro(t.net),'MwSt. (19 %): '+euro(t.tax),'Gesamt: '+euro(t.gross),'',lead.surface==='rough'?'ACHTUNG: Zusätzliche Vorarbeiten sind noch nicht kalkuliert.':'','Nur eine Demo. Kein verbindliches Angebot. Es wurde nichts versendet.'].join('\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Malerwerk-Demo-Angebotsentwurf.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
goStep(1,false);
