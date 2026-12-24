(function(root){
"use strict";
const PRICE={setup:2490,monthly:34};
const defaults={volume:25,minutes:15,rate:60};
const number=(n,min,max,fallback)=>Number.isFinite(Number(n))&&n!==null&&n!==""?Math.min(max,Math.max(min,Number(n))):fallback;
function calculate(input=defaults){const volume=number(input.volume,0,200,25),minutes=number(input.minutes,0,60,15),rate=number(input.rate,20,150,60),hours=volume*minutes/60,monthlyValue=hours*rate,annual=monthlyValue*12,annualCost=PRICE.setup+PRICE.monthly*12;return {volume,minutes,rate,hours,monthlyValue,annual,annualCost,payback:monthlyValue>PRICE.monthly?Math.ceil(PRICE.setup/(monthlyValue-PRICE.monthly)):null};}
function breakEvenMinutes(calc){return calc.volume>0&&calc.rate>0?Math.ceil(calc.annualCost*60/(12*calc.volume*calc.rate)):null;}
function formatNumber(x,max=2){return x.toLocaleString("de-DE",{maximumFractionDigits:max});}
function eur(x){return formatNumber(Math.round(x),0)+" €";}
function paybackText(r){return r.payback===null?"Nicht erreicht":r.payback>120?"Mehr als 10 Jahre":r.payback+(r.payback===1?" Monat":" Monate");}
function template(industry,task){
 const i=industry.toLowerCase(),t=task.toLowerCase();
 let design;
 if(/makler|immobili|vermarkt/.test(i)&&!/hausverwaltung/.test(i))design={theme:"property",kicker:"Immobilien & Beratung",headline:"Immobilien. Mit Perspektive.",sub:"Persönliche Beratung für Ihren nächsten Schritt.",image:"/demos/assets/makler-hero.webp"};
 else if(/hausverwaltung|vermiet/.test(i))design={theme:"property",kicker:"Immobilien & Verwaltung",headline:"Ihre Immobilie. Bestens betreut.",sub:"Verlässlich organisiert, persönlich erreichbar.",image:"/demos/assets/hausverwaltung.jpg"};
 else if(/maler|lackier|stuck|renovier/.test(i))design={theme:"paint",kicker:"Handwerk & Gestaltung",headline:"Ihr Zuhause. Neu gedacht.",sub:"Saubere Arbeit, individuelle Lösungen.",image:"/demos/assets/malerwerk-hero.webp"};
 else if(/metall|schloss|stahl/.test(i))design={theme:"metal",kicker:"Metallbau & Handwerk",headline:"Präzision, die bleibt.",sub:"Individuelle Lösungen für Ihr nächstes Projekt.",image:""};
 else if(/handwerk|bau|dach|elektr|schrein|sanitär/.test(i))design={theme:"craft",kicker:"Handwerk & Service",headline:"Gute Arbeit beginnt hier.",sub:"Ihr Projekt in erfahrenen Händen.",image:""};
 else design={theme:"service",kicker:"Leistungen & Beratung",headline:"Wir machen es Ihnen einfach.",sub:"Persönlich beraten, unkompliziert anfragen.",image:""};
 design.cta=/termin|buchung|reservier/.test(t)?"Termin anfragen":/angebot|kalkul|kostenschätz/.test(t)?"Projekt anfragen":/service|schad|stör|defekt/.test(t)?"Anliegen schildern":"Jetzt anfragen";
 return design;
}
function concept(spec,demo,answers=[],handed=false){
 // Model's questions and handover become a concrete scope, without inventing features.
 return {industry:spec.industry,task:spec.task,title:demo.title,benefit:demo.benefit,record:demo.handover_label,next:demo.business_summary,customerMessage:demo.customer_message,question:demo.questions[0].question,fields:demo.questions.map((q,i)=>({label:q.label,answer:typeof answers[i]==="string"&&q.options.includes(answers[i])?answers[i]:""})),handed,design:template(spec.industry,spec.task),steps:[
 {title:demo.title,detail:"Ihre Website erkennt das Anliegen und führt die Anfrage in einem klaren Ablauf."},
 {title:"Wichtige Angaben gezielt erfassen",detail:demo.questions.map(q=>q.label).join(" · ") + ". Die Website würde diese Angaben im Dialog abfragen."},
 {title:demo.handover_label,detail:demo.business_summary}
 ]};
}
function requestMessage(c,calc,source,company=""){return [
 "Interesse an einer intelligenten Website – unverbindliche Anfrage aus dem Live-Demo-Konzept.",
 "Branche: "+c.industry,"Aufgabe: "+c.task,company?"Firmenname (Vorschau): "+company:"",
 "Demo: "+c.title+" ("+source+")","Mögliche Funktionen: "+c.steps.map(s=>s.title+" – "+s.detail).join(" | "),
 "Nutzen: "+c.benefit,"Beispielantworten (fiktiv, keine echten Kundendaten): "+c.fields.map(f=>f.label+": "+(f.answer||"nicht ausgewählt")).join(" | "),
 "Modellrechnung (Annahmen, keine Zusage): "+calc.volume+" Vorgänge/Monat, "+calc.minutes+" Min. Zeitgewinn/Vorgang, "+eur(calc.rate)+"/Std.; "+formatNumber(calc.hours)+" Std./Monat, "+eur(calc.annual)+" Zeitwert/Jahr; Amortisation Basisangebot: "+paybackText(calc)+"."
 ].filter(Boolean).join("\n");}
const api={PRICE,defaults,calculate,breakEvenMinutes,formatNumber,eur,paybackText,template,concept,requestMessage};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.BilgeryDemoConcept=api;
})(typeof window==="undefined"?globalThis:window);
