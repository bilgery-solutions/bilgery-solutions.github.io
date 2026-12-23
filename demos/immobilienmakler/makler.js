(function(){
'use strict';
const E=window.LindenDemo,$=id=>document.getElementById(id);
const ui=Object.fromEntries(['customerTab','officeTab','leadDot','customerView','officeView','chatLog','quickReplies','chatForm','chatInput','restart','exampleStart','profileFields','progressText','progressPercent','progressTrack','progressFill','summarySubtitle','readyBlock','emptyBlock','nextStep','checklist','handover','handoverStatus','leadFilter','leadList','leadEmpty','leadContent','leadReference','leadTitle','leadPriority','leadStatus','leadFields','leadChecklist','statusSelect','leadNote','saveLead','copyLead','saveStatus','metricNew','metricActive','metricAll','newConsultation'].map(id=>[id,$(id)]));
let data={},editing=null,handedId=null,dirty=true,newCount=0,selectedId='LW-102';
const statusNames={new:'Neu',active:'In Bearbeitung',done:'Abgeschlossen'};
const initialLeads=[
{id:'LW-102',data:{goal:'Verkauf',type:'Eigentumswohnung',location:'Stuttgart-West',size:'89 m²',condition:'Gepflegt',occupancy:'Vermietet',timeline:'In 3–6 Monaten'},status:'new',note:'',source:'Fiktive Beispielanfrage'},
{id:'LW-101',data:{goal:'Wert einschätzen',type:'Haus',location:'Esslingen',size:'148 m²',condition:'Modernisiert / neuwertig',occupancy:'Selbst genutzt',timeline:'Flexibel / offen'},status:'active',note:'Beim Gespräch auch geplante Modernisierungen erfragen.',source:'Fiktive Beispielanfrage'}];
const leads=initialLeads.map(l=>({...l,data:{...l.data}}));
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function message(role,text){const el=node('div','message '+role);if(role==='assistant'){el.append(node('span','mini-avatar','L'));const bubble=node('div','bubble');bubble.append(node('span','message-name','Verkaufsberater'),node('div','message-text',text));el.append(bubble);}else el.textContent=text;ui.chatLog.append(el);ui.chatLog.scrollTop=ui.chatLog.scrollHeight;}
function current(){return editing||E.next(data);}
function addReplies(){const q=E.question(current(),data);ui.quickReplies.replaceChildren();if(!current())return;for(const opt of q.options){const b=node('button','reply',opt);b.type='button';b.addEventListener('click',()=>submit(opt));ui.quickReplies.append(b);}if(current()!=='goal'&&!q.options.includes('Noch offen')){const b=node('button','reply','Überspringen');b.type='button';b.addEventListener('click',()=>submit('Überspringen'));ui.quickReplies.append(b);}}
function ask(prefix=''){const q=E.question(current(),data);message('assistant',(prefix?prefix+' ':'')+q.text);addReplies();}
function fillList(el,items){el.replaceChildren();for(const t of items)el.append(node('li','',t));}
function renderProfile(){
 const fs=E.activeFields(data),done=fs.filter(k=>data[k]).length,pct=Math.round(done/fs.length*100),ready=!E.next(data)&&!editing;
 ui.progressText.textContent=done+' von '+fs.length+' Angaben geklärt';ui.progressPercent.textContent=pct+' %';ui.progressTrack.setAttribute('aria-valuenow',String(pct));ui.progressFill.style.width=pct+'%';
 ui.profileFields.replaceChildren();for(const k of fs){const row=node('div','profile-row');const dt=node('dt','',E.labels[k]);const dd=node('dd',data[k]?'':'unfilled',data[k]||'—');row.append(dt,dd);if(data[k]){const b=node('button','edit-btn','✎');b.type='button';b.setAttribute('aria-label',E.labels[k]+' bearbeiten');b.title=E.labels[k]+' bearbeiten';b.addEventListener('click',()=>{editing=k;renderProfile();ask('Natürlich, wir passen Ihre Angabe an.');ui.chatInput.focus({preventScroll:true});});row.append(b);}else row.append(node('span'));ui.profileFields.append(row);}
 ui.summarySubtitle.textContent=data.type&&data.type!==E.skipped?'Ihre Angaben zu '+(data.location&&data.location!==E.skipped?data.location:'Ihrem Objekt')+'.':'Die Übersicht ergänzt sich mit jeder Antwort.';
 ui.readyBlock.hidden=!ready;ui.emptyBlock.hidden=ready;ui.chatInput.disabled=ready;ui.chatForm.querySelector('button').disabled=ready;ui.chatInput.placeholder=ready?'Profil vollständig – Angaben rechts bearbeiten.':'Beschreiben Sie Ihr Vorhaben …';if(ready){ui.nextStep.textContent=E.priority(data)+'.';fillList(ui.checklist,E.checklist(data));}
 ui.handover.disabled=!dirty;ui.handover.textContent=handedId&&!dirty?'Beispielanfrage übergeben ✓':handedId?'Anfrage aktualisieren →':'Beispielanfrage übergeben →';
 if(dirty)ui.handoverStatus.hidden=true;
}
function submit(value){
 if(!current())return;const text=E.clean(value);if(!text)return;message('user',text);ui.chatInput.value='';const field=current(),result=E.answer(data,text,editing);
 if(!result.accepted){data=result.data;renderProfile();ask('Das konnte ich noch nicht eindeutig zuordnen. Wählen Sie eine passende Antwort oder ergänzen Sie Ihre Angabe.');return;}
 data=result.data;editing=null;dirty=dirty||result.changed.length>0;
 renderProfile();if(!current()){ask(data.goal==='Verkauf'?'Danke, damit kann ein Makler den Verkauf gut vorbereiten.':'Danke, damit haben wir eine gute Grundlage für die persönliche Beratung.');return;}
 let prefix='Danke, das habe ich aufgenommen.';if(result.changed.length>1)prefix='Danke, ich habe '+result.changed.length+' Angaben direkt übernommen.';else if(field==='type'&&data.type==='Grundstück')prefix='Bei einem Grundstück brauchen wir keine Angaben zum Wohnzustand oder zur Nutzung.';
 ask(prefix);
}
function reset(){data={};editing=null;handedId=null;dirty=true;ui.chatLog.replaceChildren();ui.chatInput.value='';ui.handoverStatus.hidden=true;message('assistant','Guten Tag! Schön, dass Sie da sind. Erzählen Sie mir gern in eigenen Worten, was Sie vorhaben – zum Beispiel: „Ich möchte meine Wohnung in Stuttgart verkaufen.“');renderProfile();addReplies();}
function startExample(){reset();submit('Ich möchte mein Einfamilienhaus in Stuttgart-Degerloch verkaufen, ca. 160 m².');}
function showCustomer(scrollTarget){ui.customerView.hidden=false;ui.officeView.hidden=true;ui.customerTab.setAttribute('aria-pressed','true');ui.officeTab.setAttribute('aria-pressed','false');if(scrollTarget){$(scrollTarget).scrollIntoView({block:'start'});}else window.scrollTo({top:0});}
function showOffice(){ui.customerView.hidden=true;ui.officeView.hidden=false;ui.customerTab.setAttribute('aria-pressed','false');ui.officeTab.setAttribute('aria-pressed','true');ui.leadDot.hidden=true;renderOffice();window.scrollTo({top:0});}
function handover(){if(E.next(data)||editing||!dirty)return;let lead=leads.find(l=>l.id===handedId);if(lead){lead.data={...data};lead.status='new';}else{lead={id:'LW-'+(103+newCount++),data:{...data},status:'new',note:'',source:'Aktuelles Demo-Gespräch'};leads.unshift(lead);handedId=lead.id;}
 selectedId=lead.id;ui.leadFilter.value='all';dirty=false;ui.leadDot.hidden=false;renderProfile();
 ui.handoverStatus.replaceChildren(node('strong','','Anfrage im Demo-Posteingang angekommen.'),node('div','','Sehen Sie jetzt, was das Maklerbüro erhält.'));
 const b=node('button','','Zur Makleransicht wechseln →');b.type='button';b.addEventListener('click',showOffice);ui.handoverStatus.append(b);ui.handoverStatus.hidden=false;
}
function badge(status){return node('span','status-badge '+status,statusNames[status]);}
function renderOffice(){
 ui.metricNew.textContent=String(leads.filter(l=>l.status==='new').length);ui.metricActive.textContent=String(leads.filter(l=>l.status==='active').length);ui.metricAll.textContent=String(leads.length);
 const filtered=leads.filter(l=>ui.leadFilter.value==='all'||l.status===ui.leadFilter.value);if(!filtered.some(l=>l.id===selectedId))selectedId=filtered[0]?.id||null;
 ui.leadList.replaceChildren();if(!filtered.length)ui.leadList.append(node('p','','Keine Anfragen für diesen Filter.'));
 for(const l of filtered){const item=node('div','');item.setAttribute('role','listitem');const b=node('button','lead-item');b.type='button';b.setAttribute('aria-pressed',String(l.id===selectedId));b.append(node('small','',l.id+' · '+l.source),node('strong','',E.title(l.data)),node('small','',l.data.goal||'Orientierung'),badge(l.status));b.addEventListener('click',()=>{selectedId=l.id;renderOffice();});item.append(b);ui.leadList.append(item);}
 const l=leads.find(l=>l.id===selectedId);ui.leadEmpty.hidden=!!l;ui.leadContent.hidden=!l;if(!l)return;
 ui.leadReference.textContent=l.id+' · '+l.source;ui.leadTitle.textContent=E.title(l.data);ui.leadPriority.textContent=E.priority(l.data);ui.leadStatus.className='status-badge '+l.status;ui.leadStatus.textContent=statusNames[l.status];ui.leadFields.replaceChildren();for(const k of E.activeFields(l.data)){const item=node('div');item.append(node('dt','',E.labels[k]),node('dd','',l.data[k]||E.skipped));ui.leadFields.append(item);}fillList(ui.leadChecklist,E.checklist(l.data));ui.statusSelect.value=l.status;ui.leadNote.value=l.note;ui.saveStatus.textContent='';
}
ui.chatForm.addEventListener('submit',ev=>{ev.preventDefault();submit(ui.chatInput.value);});ui.chatInput.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing){ev.preventDefault();submit(ui.chatInput.value);}});
ui.restart.addEventListener('click',reset);ui.exampleStart.addEventListener('click',startExample);ui.customerTab.addEventListener('click',()=>showCustomer());ui.officeTab.addEventListener('click',showOffice);ui.handover.addEventListener('click',handover);
document.querySelectorAll('[data-goal]').forEach(a=>a.addEventListener('click',()=>{if(current()==='goal')submit(a.dataset.goal);}));
ui.leadFilter.addEventListener('change',renderOffice);ui.newConsultation.addEventListener('click',()=>{reset();showCustomer('beratung');});
ui.saveLead.addEventListener('click',()=>{const l=leads.find(l=>l.id===selectedId);if(!l)return;l.status=ui.statusSelect.value;l.note=E.clean(ui.leadNote.value);ui.leadFilter.value='all';renderOffice();ui.saveStatus.textContent='Änderungen in dieser Demo übernommen.';});
ui.copyLead.addEventListener('click',async()=>{const l=leads.find(l=>l.id===selectedId);if(!l)return;try{await navigator.clipboard.writeText('Fiktive Demo · '+l.id+'\n'+E.brief(l.data)+(l.note?'\n\nInterne Notiz: '+l.note:''));ui.saveStatus.textContent='Gesprächsbriefing in die Zwischenablage kopiert.';}catch{ui.saveStatus.textContent='Kopieren nicht möglich. Die Angaben sind oben sichtbar.';}});
reset();
})();