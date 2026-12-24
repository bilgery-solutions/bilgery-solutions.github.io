(function(){
"use strict";
const $=id=>document.getElementById(id),root=$("live-demo"),engine=window.BilgeryLiveDemo;
if(!root||!engine)return;
const form=$("ld-form"),industry=$("ld-industry"),task=$("ld-task"),custom=$("ld-custom"),status=$("ld-config-status"),generate=$("ld-generate"),confirm=$("ld-confirm"),local=$("ld-local"),agree=$("ld-agree"),consent=$("ld-consent"),preview=$("ld-preview"),chats=$("ld-conversation"),actions=$("ld-actions");
const tasks={angebot:"Angebote vorbereiten",anfrage:"Kundenanfragen qualifizieren",termin:"Termine vorbereiten",service:"Serviceanfragen bearbeiten"};
const ENDPOINT="https://eaqotuwihnagwthhnqqq.supabase.co/functions/v1/website-live-demo";
const GATEWAY_ANON_JWT='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhcW90dXdpaG5hZ3d0aGhucXFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NjE3MDcsImV4cCI6MjExMzUzNzcwN30.2IGZLfjCeJH_zx0hcZ-LPMNZNE0jYcKTkVFlPvZkZQE';
const PUBLISHABLE_KEY='sb_publishable_3I-w6e0CWlacZhzDcjYxwg_z8c77zGr';
const metric=event=>window.BilgeryMetrics?.record(event);
let spec={industry:"Malerbetrieb",task:tasks.angebot},demo=engine.local(spec.industry,spec.task),answers=[],handed=false,busy=false,source="Beispieldemo";
const text=(id,value)=>{$(id).textContent=value;};
function el(tag,content,cls){const node=document.createElement(tag);if(content!==undefined)node.textContent=content;if(cls)node.className=cls;return node;}
function bubble(message,role){chats.append(el("p",message,"ld-bubble ld-bubble-"+role));}
function button(label,callback,cls=""){const b=el("button",label,"ld-choice "+cls);b.type="button";b.addEventListener("click",callback);return b;}
function updateChoices(){root.querySelectorAll("[data-ld-industry]").forEach(b=>b.setAttribute("aria-pressed",String(spec.industry.toLowerCase()===b.dataset.ldIndustry.toLowerCase()&&spec.task===tasks[b.dataset.ldTask])));}
function detail(){return {spec,demo,answers:[...answers],handed,source};}
function openConcept(){document.dispatchEvent(new CustomEvent("bilgery:live-demo-concept",{detail:detail()}));}
function render(focus=false){
 text("ld-scenario-title",demo.title);text("ld-source",source);updateChoices();
 chats.replaceChildren();actions.replaceChildren();bubble(demo.customer_message,"user");
 for(let i=0;i<demo.questions.length;i++){
   bubble(demo.questions[i].question,"assistant");
   if(i<answers.length)bubble(answers[i],"user");else break;
 }
 if(answers.length<2){
   const q=demo.questions[answers.length];
   q.options.forEach(o=>actions.append(button(o,()=>{metric("live_demo_start");answers.push(o);render(true);})));
 }else if(!handed){bubble("Vielen Dank. Damit sind die wichtigsten Angaben vorbereitet.","assistant");actions.append(button("Mein Konzept & Nutzen ansehen →",()=>{handed=true;metric("live_demo_complete");render(false);openConcept();},"ld-submit"));}
 else{bubble("So würde die fertige Beispielanfrage in Ihrem Unternehmen ankommen.","assistant");actions.append(button("Beispiel erneut ausprobieren",()=>{answers=[];handed=false;document.dispatchEvent(new CustomEvent("bilgery:live-demo-reset"));render(true);}));}
 if(focus){actions.querySelector("button")?.focus({preventScroll:true});chats.scrollTop=chats.scrollHeight;}else chats.scrollTop=0;
 text("ld-action-hint",handed?"":answers.length===2?"Fertig! Sehen Sie jetzt, wie das für Ihren Betrieb aussehen könnte.":answers.length===0?"Sie sind jetzt Ihr eigener Kunde. Wählen Sie eine Antwort.":"Noch eine Antwort – beobachten Sie, wie Ihre Anfrage vorbereitet wird.");$("ld-action-hint").hidden=handed;$("ld-plan").hidden=answers.length===2&&!handed;text("ld-plan-label",handed?"Mein Konzept ansehen":"Direkt zum Konzept");text("ld-step-count",handed?"Abgeschlossen":answers.length===2?"Bereit":(answers.length+1)+" von 2");text("ld-field-count",answers.length+"/2 Angaben");$("ld-progress-bar").style.width=(handed?100:answers.length*42)+"%";
 const record=$("ld-record-status");record.replaceChildren(el("span"),document.createTextNode(handed?" Beispiel übergeben":answers.length===2?" Bereit zur Übergabe":" Wird vorbereitet"));record.classList.toggle("ready",handed||answers.length===2);
 text("ld-record-title",demo.handover_label);
 const fields=$("ld-fields");fields.replaceChildren();
 demo.questions.forEach((q,i)=>{const d=el("div");d.append(el("dt",q.label),el("dd",answers[i]||"Noch offen",answers[i]?"":"pending"));fields.append(d);});
 text("ld-next-text",answers.length===2?demo.business_summary:"Weitere Angaben werden während des Gesprächs ergänzt.");
 text("ld-result-title",handed?"Die Anfrage ist vorbereitet.":answers.length===2?"Die wichtigsten Angaben sind vollständig.":"Hier sehen Sie, was während des Dialogs in Ihrem Betrieb ankommt.");
 text("ld-benefit",demo.benefit);
 document.dispatchEvent(new CustomEvent("bilgery:live-demo-updated",{detail:detail()}));
}
function getInput(){
 const i=industry.value.trim(),t=task.value==="custom"?custom.value.trim():tasks[task.value];const personal=/@|https?:|www\.|(?:\d[\s()+./-]*){7,}/i;
 if(!i||!t||i.length>80||t.length>160||/[<>]/.test(i+t)||personal.test(i+" "+t)){status.textContent="Bitte geben Sie eine allgemeine Branche und Aufgabe ohne Namen, Kontaktdaten oder Links ein.";return null;}
 return {industry:i,task:t};
}
function setDemo(input,result,label){document.dispatchEvent(new CustomEvent("bilgery:live-demo-reset"));spec=input;demo=result;source=label;answers=[];handed=false;metric("live_demo_start");render();if(window.matchMedia("(max-width: 580px)").matches)preview.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
function closeConsent(){consent.hidden=true;agree.checked=false;}
function setBusy(on){busy=on;[industry,task,custom,generate,local,confirm,agree,...root.querySelectorAll("[data-ld-industry]")].forEach(b=>b.disabled=on);preview.setAttribute("aria-busy",String(on));}
function inputChanged(){closeConsent();status.textContent="";$("ld-custom-wrap").hidden=task.value!=="custom";updateChoices();}
industry.addEventListener("input",inputChanged);task.addEventListener("change",inputChanged);custom.addEventListener("input",inputChanged);
root.querySelectorAll("[data-ld-industry]").forEach(b=>b.addEventListener("click",()=>{if(busy)return;industry.value=b.dataset.ldIndustry;task.value=b.dataset.ldTask;inputChanged();const input=getInput();if(!input)return;setDemo(input,engine.local(input.industry,input.task),"Beispieldemo");status.textContent="Beispiel geladen. Spielen Sie die Anfrage durch."; }));
form.addEventListener("submit",e=>{e.preventDefault();if(busy||!getInput())return;consent.hidden=false;status.textContent="";agree.focus();});
local.addEventListener("click",()=>{if(busy)return;const input=getInput();if(!input)return;closeConsent();setDemo(input,engine.local(input.industry,input.task),"Regelbasiertes Beispiel");status.textContent="Beispiel geladen. Spielen Sie die Kundenanfrage durch.";});
confirm.addEventListener("click",async()=>{
 if(busy)return;const input=getInput();if(!input)return;if(!agree.checked){status.textContent="Bitte bestätigen Sie die Datenübermittlung oder wählen Sie die Demo ohne KI.";agree.focus();return;}
 closeConsent();setBusy(true);status.textContent="Ihre persönliche Demo wird erstellt …";text("ld-source","KI erstellt Beispiel …");
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
 try{
 const response=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json",apikey:PUBLISHABLE_KEY,Authorization:"Bearer "+GATEWAY_ANON_JWT,"x-region":"eu-central-1"},body:JSON.stringify(input),signal:controller.signal});
 if(!response.ok)throw Error(response.status===429?"limit":"unavailable");
 const data=await response.json();if(!engine.verify(data.demo))throw Error("invalid");
 setDemo(input,data.demo,"Mit KI erstellt");status.textContent="Ihre individuelle Demo ist bereit. Wählen Sie eine Antwort in der Kundensicht.";
 }catch(e){setDemo(input,engine.local(input.industry,input.task),"Regelbasiertes Beispiel");status.textContent=e.message==="limit"?"Das KI-Kontingent ist zurzeit erreicht. Sie können das regelbasierte Beispiel trotzdem nutzen.":"Die KI ist gerade nicht verfügbar. Sie können das regelbasierte Beispiel trotzdem nutzen.";}
 finally{clearTimeout(timeout);setBusy(false);}
});
$("ld-plan").addEventListener("click",event=>{if(!window.BilgeryDemoConcept)return;event.preventDefault();metric("live_demo_start");openConcept();});
updateChoices();render();
})();
