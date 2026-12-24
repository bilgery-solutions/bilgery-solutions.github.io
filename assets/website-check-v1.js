(function(){
"use strict";
const $=id=>document.getElementById(id),root=$("website-check");if(!root)return;
const form=$("wc-form"),url=$("wc-url"),agree=$("wc-agree"),submit=$("wc-submit"),report=$("wc-report"),status=$("wc-status"),contact=$("wc-contact-form"),contactStatus=$("wc-contact-status");
const endpoint="https://eaqotuwihnagwthhnqqq.supabase.co/functions/v1/website-check",publicKey="sb_publishable_3I-w6e0CWlacZhzDcjYxwg_z8c77zGr",jwt="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhcW90dXdpaG5hZ3d0aGhucXFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NjE3MDcsImV4cCI6MjExMzUzNzcwN30.2IGZLfjCeJH_zx0hcZ-LPMNZNE0jYcKTkVFlPvZkZQE";
let busy=false,current=null,sending=false,sent=false;
const text=(id,value)=>{$(id).textContent=value;};
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;};
const scroll=n=>n.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
function normalizeDomain(v){try{let raw=v.trim();if(!/^(?:https?:\/\/)?[^\/:]+\/?$/i.test(raw)||!raw||raw.length>253||/[\s\\%?#@]/.test(raw))return null;if(!/^https?:\/\//i.test(raw))raw="https://"+raw;const u=new URL(raw),h=u.hostname.toLowerCase(),parts=h.split(".");if(!["http:","https:"].includes(u.protocol)||u.username||u.password||u.port||u.pathname!=="/"||u.search||u.hash||parts.length<2||parts.some(p=>!p||p.length>63||! /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(p)||["localhost","local","internal","test","example","invalid","onion","home","lan","arpa","corp"].includes(p))||! /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(parts.at(-1)))return null;return h;}catch{return null;}}
function validLink(value,host){try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hostname.replace(/^www\./,"")!==host.replace(/^www\./,""))return null;u.search="";u.hash="";return u.href;}catch{return null;}}
function unavailable(parent,msg){parent.append(el("p",msg,"wc-unavailable"));}
function validScore(x){return typeof x==="number"&&x>=0&&x<=100;}
function normalize(data,host){if(!data||data.host!==host)return null;const technical=data.technical&&data.technical.scores&&Object.values(data.technical.scores).some(validScore)?data.technical:null,raw=data.content;
 let content=null;if(raw&&Array.isArray(raw.findings)){const findings=raw.findings.filter(f=>f&&typeof f.observation==="string"&&typeof f.recommendation==="string"&&validLink(f.source,host)).slice(0,3);if(findings.length)content={industry:typeof raw.industry==="string"?raw.industry:"Andere Branche",summary:typeof raw.summary==="string"?raw.summary:"",findings,ideas:Array.isArray(raw.ideas)?raw.ideas.filter(i=>i&&typeof i.title==="string"&&typeof i.description==="string"&&typeof i.benefit==="string").slice(0,3):[]};}
 return {host,technical,content};
}
function render(result){
 const {host,technical,content}=result;
 text("wc-host",host);text("wc-summary",content?.summary|| (technical?"Für diese Domain liegen technische Messwerte vor. Öffentliche Inhalte konnten nicht ausreichend belegt werden.":"Die Website konnte aktuell nicht zuverlässig analysiert werden."));
 const scores=$("wc-scores"),notes=$("wc-technical-notes");scores.replaceChildren();notes.replaceChildren();
 if(technical){
  for(const [key,label] of [["performance","Ladeleistung"],["seo","SEO-Grundlagen"],["accessibility","Zugänglichkeit"]]){
   const value=technical.scores[key],card=el("div",undefined,"wc-score");card.append(el("small",label));const number=el("strong",validScore(value)?value+"/100":"—");const tone=validScore(value)?value>=90?"good":value>=50?"medium":"low":"";number.dataset.tone=tone;card.append(number);
   if(validScore(value)){const track=el("div",undefined,"wc-score-track"),bar=el("span");bar.dataset.tone=tone;bar.style.width=value+"%";track.setAttribute("aria-hidden","true");track.append(bar);card.append(track);}
   scores.append(card);
  }
  if(typeof technical.metrics?.lcp==="number"&&Number.isFinite(technical.metrics.lcp)){const d=el("div");d.append(el("strong","Hauptinhalt geladen: "),document.createTextNode(technical.metrics.lcp.toLocaleString("de-DE")+" Sek. (Largest Contentful Paint)"));notes.append(d);}
  for(const item of (Array.isArray(technical.issues)?technical.issues:[]).slice(0,4)){if(typeof item.title!=="string"||typeof item.recommendation!=="string")continue;const d=el("div");d.append(el("strong",item.title+": "),document.createTextNode(item.recommendation));notes.append(d);}
 }else unavailable(scores,"Google PageSpeed Insights hat aktuell keine verwertbaren Messwerte zurückgegeben. Es wird keine technische Bewertung geschätzt.");
 const findings=$("wc-findings");findings.replaceChildren();
 if(content){for(const f of content.findings){const card=el("article",undefined,"wc-finding"),observed=el("div"),recommended=el("div");observed.append(el("span","Beobachteter Inhalt"),el("strong",f.observation));const a=el("a","Quelle auf Ihrer Website ↗");a.href=validLink(f.source,host);a.target="_blank";a.rel="noopener noreferrer";observed.append(a);recommended.append(el("span","Verbesserungsidee"),el("p",f.recommendation));card.append(observed,recommended);findings.append(card);}}
 else unavailable(findings,"Wir konnten keine ausreichend belegten öffentlichen Inhalte abrufen. Eine inhaltliche Bewertung wäre daher unseriös.");
 const ideas=$("wc-ideas");ideas.replaceChildren();$("wc-ideas-block").hidden=!content||!content.ideas.length;$("wc-preview").hidden=true;
 if(content?.ideas.length){for(const o of content.ideas){const card=el("article",undefined,"wc-idea");card.append(el("span","✦"),el("strong",o.title),el("p",o.description),el("small",o.benefit));ideas.append(card);}
  const engine=window.BilgeryDemoConcept;if(engine){const template=engine.template(content.industry,content.ideas[0].title);text("wc-mock-brand",host.replace(/^www\./,""));text("wc-mock-kicker",template.kicker);text("wc-mock-headline",template.headline);text("wc-mock-sub",template.sub);text("wc-mock-feature",content.ideas[0].title);const img=$("wc-mock-image");if(template.image){img.src=template.image;img.hidden=false;}else{img.removeAttribute("src");img.hidden=true;}$("wc-preview").hidden=false;}
 }
 report.hidden=false;report.focus({preventScroll:true});scroll(report);
}
form.addEventListener("submit",async e=>{
 e.preventDefault();if(busy||sending)return;
 const host=normalizeDomain(url.value);if(!host){status.textContent="Bitte geben Sie nur eine öffentliche Unternehmensdomain ein, ohne Unterseite, Parameter oder Zugangsdaten.";url.focus();return;}
 if(!agree.checked){status.textContent="Bitte bestätigen Sie die Datenübermittlung, um den Website-Check zu starten.";agree.focus();return;}
 busy=true;current=null;sent=false;report.hidden=true;$("wc-contact-success").hidden=true;contact.hidden=false;contactStatus.textContent="";$("wc-contact-submit").disabled=false;text("wc-contact-submit","Kostenlose Einschätzung anfragen →");
 $("wc-loading").hidden=false;status.textContent="";submit.disabled=true;url.disabled=true;agree.disabled=true;submit.textContent="Website wird geprüft …";
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),60000);
 try{
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",apikey:publicKey,Authorization:"Bearer "+jwt,"x-region":"eu-central-1"},body:JSON.stringify({website:host}),signal:controller.signal});
  if(!response.ok)throw Error(response.status===429?"limit":"unavailable");
  const result=normalize(await response.json(),host);
  if(!result)throw Error("unavailable");
  if(!result.technical&&!result.content){status.textContent="Derzeit konnten keine zuverlässigen Daten zu dieser Website abgerufen werden. Versuchen Sie die Demo oder nutzen Sie die persönliche Beratung.";return;}
  current=result;$("wc-loading").hidden=true;render(result);
 }catch(e){status.textContent=e.message==="limit"?"Das kostenlose Analyse-Kontingent ist aktuell erreicht. Sie können die Demo und persönliche Beratung weiterhin nutzen.":"Die Analyse ist momentan nicht verfügbar. Nutzen Sie unsere Demo oder sprechen Sie uns direkt an.";}
 finally{clearTimeout(timeout);busy=false;$("wc-loading").hidden=true;url.disabled=false;agree.disabled=false;submit.disabled=false;submit.replaceChildren(document.createTextNode("Meine Website analysieren "),el("span","→"));}
});
$("wc-advisor").addEventListener("click",()=>{if(!current?.content)return;const c=current.content,description="Ich bin im Bereich "+c.industry+" tätig und möchte meine bestehende Website verbessern. Für meinen Betrieb interessieren mich insbesondere: "+c.ideas.map(x=>x.title).join(", ")+". Bitte geben Sie mir eine individuelle Empfehlung und einen Preisrahmen.";document.dispatchEvent(new CustomEvent("bilgery:live-demo-plan",{detail:{description:description.slice(0,1500)}}));});
function contactMessage(r){const lines=["Website-Check – persönliche Einschätzung gewünscht","Domain: "+r.host];if(r.technical){lines.push("Mobile Lighthouse-Labormessung: "+Object.entries(r.technical.scores).filter(([k,v])=>validScore(v)).map(([k,v])=>k+" "+v+"/100").join(", "));for(const x of (r.technical.issues||[]))lines.push("Technischer Hinweis: "+x.title+" – "+x.recommendation);}
 if(r.content){lines.push("KI-Einschätzung: "+r.content.summary);for(const x of r.content.findings)lines.push("Beobachtung: "+x.observation+" | Verbesserung: "+x.recommendation+" | Quelle: "+x.source);for(const i of r.content.ideas)lines.push("Idee: "+i.title+" – "+i.description+" | Nutzen: "+i.benefit);}return lines.join("\n").slice(0,6000);}
contact.addEventListener("submit",async e=>{
 e.preventDefault();if(!current||sending||sent)return;const name=$("wc-name"),email=$("wc-email"),button=$("wc-contact-submit");
 name.value=name.value.trim();email.value=email.value.trim();
 if(!contact.checkValidity()){contact.reportValidity();return;}
 if(contact.elements.botcheck?.checked){contactStatus.textContent="Die Anfrage konnte nicht gesendet werden.";return;}
 const key=document.querySelector("#contactForm input[name=access_key]")?.value;
 if(!key||typeof window.submitWeb3Forms!=="function"){contactStatus.textContent="Bitte nutzen Sie unser Kontaktformular am Ende der Seite.";return;}
 const data=new FormData(contact);data.delete("botcheck");data.set("access_key",key);data.set("subject","Website-Check – persönliche Einschätzung angefragt");data.set("from_name","Bilgery Solutions Website");data.set("Nachricht",contactMessage(current));sending=true;button.disabled=true;button.textContent="Anfrage wird gesendet …";contactStatus.textContent="";
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
 try{await window.submitWeb3Forms(contact,data,controller.signal);sent=true;contact.hidden=true;$("wc-contact-success").hidden=false;contact.reset();window.BilgeryMetrics?.record("contact_form_sent");}
 catch(e){contactStatus.textContent="Der Versand konnte nicht bestätigt werden. Bitte versuchen Sie es erneut oder schreiben Sie an info@bilgery-solutions.de.";}
 finally{clearTimeout(timeout);sending=false;if(!sent){button.disabled=false;button.replaceChildren(document.createTextNode("Kostenlose Einschätzung anfragen "),el("span","→"));}}
});
})();