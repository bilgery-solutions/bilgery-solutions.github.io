(function(){
"use strict";
const $=id=>document.getElementById(id),panel=$("ld-concept"),engine=window.BilgeryDemoConcept;
if(!panel||!engine)return;
const form=$("lc-form"),company=$("lc-company"),email=$("lc-email"),name=$("lc-name"),submit=$("lc-submit"),status=$("lc-status");
let current=null,source="",sending=false,sent=false;
const text=(id,value)=>{$(id).textContent=value;};
const el=(tag,value,cls)=>{let n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;};
const metrics=event=>window.BilgeryMetrics?.record(event);
function updateCalc(){
 const r=engine.calculate({volume:$("lc-volume").value,minutes:$("lc-minutes").value,rate:$("lc-rate").value});
 text("lc-volume-out",r.volume);text("lc-minutes-out",r.minutes+" Min.");text("lc-rate-out",engine.eur(r.rate));text("lc-hours",engine.formatNumber(r.hours)+" Std.");text("lc-annual",engine.eur(r.annual));text("lc-annual-bar-label",engine.eur(r.annual));text("lc-payback",engine.paybackText(r));text("lc-payback-icon",r.payback===null?"–":"↗");
 const threshold=engine.breakEvenMinutes(r);
 text("lc-break-even",threshold===null?"Ohne Vorgänge entsteht in dieser Rechnung kein Zeitwert.":threshold>60?"Bei diesen Annahmen wäre mehr als eine Stunde Zeitgewinn pro Vorgang nötig, um den Basispreis im ersten Jahr rechnerisch auszugleichen.":"Bereits "+threshold+" Min. Zeitgewinn pro Vorgang würden bei diesen Annahmen den Basispreis im ersten Jahr rechnerisch ausgleichen.");
 const max=Math.max(r.annual,r.annualCost,1);$("lc-value-bar").style.width=(r.annual/max*100)+"%";$("lc-cost-bar").style.width=(r.annualCost/max*100)+"%";
 return r;
}
["lc-volume","lc-minutes","lc-rate"].forEach(id=>$(id).addEventListener("input",updateCalc));
$("lc-reset-calc").addEventListener("click",()=>{$("lc-volume").value=engine.defaults.volume;$("lc-minutes").value=engine.defaults.minutes;$("lc-rate").value=engine.defaults.rate;updateCalc();});
function render(){
 if(!current)return;
 text("lc-industry",current.industry+" · Individueller Konzeptvorschlag");
 text("lc-title","So könnte Ihre Website für Sie arbeiten.");
 text("lc-intro",current.task+" – vom ersten Kundenkontakt bis zur vorbereiteten Anfrage.");
 const list=$("lc-functions");list.replaceChildren();current.steps.forEach(step=>{const li=el("li"),check=el("span","✓","lc-function-check"),content=el("div");check.setAttribute("aria-hidden","true");content.append(el("strong",step.title),el("p",step.detail));li.append(check,content);list.append(li);});
 text("lc-benefit",current.benefit);
 text("lc-before-message","„"+current.customerMessage+"“");
 text("lc-after-title",current.record);
 const fields=$("lc-after-fields");fields.replaceChildren();
 current.fields.forEach(f=>{const row=el("div");row.append(el("dt",f.label),el("dd",f.answer||"Wird im Dialog abgefragt",f.answer?"":"lc-field-pending"));fields.append(row);});
 text("lc-after-next",current.next);
 const d=current.design,img=$("lc-mock-image");$("lc-mock").dataset.theme=d.theme;
 if(d.image){if(img.getAttribute("src")!==d.image)img.src=d.image;img.hidden=false;}else{img.removeAttribute("src");img.hidden=true;}
 text("lc-mock-brand",company.value.trim()||current.industry);text("lc-mock-kicker",d.kicker);text("lc-mock-headline",d.headline);text("lc-mock-sub",d.sub);text("lc-mock-cta",d.cta+" →");text("lc-mock-assistant-title",current.title);text("lc-mock-question",current.question);text("lc-send-summary",current.industry+" · "+current.task);
 updateCalc();
}
company.addEventListener("input",()=>{if(current)text("lc-mock-brand",company.value.trim()||current.industry);});
function show(details,scroll){
 current=engine.concept(details.spec,details.demo,details.answers,details.handed);source=details.source;
 panel.hidden=false;render();metrics("live_demo_concept_open");
 if(scroll){panel.focus({preventScroll:true});panel.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
}
document.addEventListener("bilgery:live-demo-concept",event=>show(event.detail,true));
document.addEventListener("bilgery:live-demo-updated",event=>{if(!panel.hidden&&current){current=engine.concept(event.detail.spec,event.detail.demo,event.detail.answers,event.detail.handed);source=event.detail.source;render();}});
document.addEventListener("bilgery:live-demo-reset",()=>{panel.hidden=true;current=null;status.textContent="";});
$("lc-advisor-link").addEventListener("click",()=>{if(!current)return;document.dispatchEvent(new CustomEvent("bilgery:live-demo-plan",{detail:{description:("Ich bin im Bereich "+current.industry+" tätig und möchte eine intelligente Website: "+current.task+". Demo-Konzept: "+current.title+". Wichtige Angaben: "+current.fields.map(f=>f.label).join(", ")+". Übergabe: "+current.record+". Ich wünsche eine individuelle Kosteneinschätzung.").slice(0,1500)}}));});
form.addEventListener("submit",async e=>{
 e.preventDefault();if(!current||sending||sent)return;
 name.value=name.value.trim();email.value=email.value.trim();
 if(!form.checkValidity()){form.reportValidity();return;}
 if(form.elements.botcheck?.checked){status.textContent="Die Anfrage konnte nicht gesendet werden.";return;}
 const key=document.querySelector("#contactForm input[name=access_key]")?.value;
 if(!key||typeof window.submitWeb3Forms!=="function"){status.textContent="Bitte nutzen Sie das Kontaktformular am Ende der Seite.";return;}
 // Capture exactly the displayed state. No contact data goes to the LLM or metrics endpoint.
 const data=new FormData(form);data.delete("botcheck");
 data.set("access_key",key);data.set("subject","Live-Demo – persönliche Einschätzung angefragt");data.set("from_name","Bilgery Solutions Website");data.set("Nachricht",engine.requestMessage(current,updateCalc(),source,company.value.trim()));
 if(company.value.trim())data.set("Unternehmen",company.value.trim());
 sending=true;submit.disabled=true;submit.textContent="Anfrage wird gesendet …";status.textContent="";
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),25000);
 try{
  await window.submitWeb3Forms(form,data,abort.signal);
  sent=true;form.hidden=true;$("lc-success").hidden=false;form.reset();metrics("live_demo_contact_sent");
 }catch(err){
  status.textContent=err?.name==="AbortError"?"Die Versandbestätigung fehlt. Bitte schreiben Sie im Zweifel an info@bilgery-solutions.de.":"Die Anfrage konnte leider nicht gesendet werden. Bitte versuchen Sie es erneut oder schreiben Sie an info@bilgery-solutions.de.";
 }finally{clearTimeout(timeout);sending=false;if(!sent){submit.disabled=false;submit.replaceChildren(document.createTextNode("Kostenlose Einschätzung anfragen "),el("span","→"));}}
});
updateCalc();
})();
