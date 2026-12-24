(function(root){
"use strict";
const prices=Object.freeze({setup:1200,monthly:15}),defaults=Object.freeze({volume:15,minutes:10,rate:50});
function clamp(value,max,fallback){const n=Number(value);return value!==null&&value!==""&&Number.isFinite(n)?Math.max(0,Math.min(max,n)):fallback;}
function calculate(values=defaults){
 const volume=clamp(values.volume,200,defaults.volume),minutes=clamp(values.minutes,60,defaults.minutes),rate=clamp(values.rate,150,defaults.rate);
 const hours=volume*minutes/60,monthlyValue=hours*rate,annualValue=monthlyValue*12,annualCost=prices.setup+prices.monthly*12;
 return {volume,minutes,rate,hours,annualValue,annualCost,monthlyValue,payback:monthlyValue>prices.monthly?Math.ceil(prices.setup/(monthlyValue-prices.monthly)):null};
}
const fmt=(n,d=1)=>n.toLocaleString("de-DE",{maximumFractionDigits:d});
const eur=n=>fmt(Math.round(n),0)+" €";
const paybackText=n=>n===null?"Nicht erreicht":n>120?"Über 10 Jahre":n===1?"1 Monat":n+" Monate";
function draft(c){return "Ich interessiere mich für eine intelligente Website und möchte prüfen, welche Aufgaben sich sinnvoll automatisieren lassen.\n\nMeine unverbindlichen Rechenannahmen: "+fmt(c.volume)+" Vorgänge/Monat, "+fmt(c.minutes)+" Min. möglicher Zeitgewinn je Vorgang, "+eur(c.rate)+"/Std. Das entspricht "+fmt(c.hours,2)+" Std./Monat und "+eur(c.annualValue)+" rechnerischem Zeitwert/Jahr. Bitte prüfen Sie mit mir, ob das realistisch ist und welche Funktionen dafür infrage kommen.";}
const api={calculate,prices,defaults,paybackText,draft};
if(typeof module!=="undefined"&&module.exports){module.exports=api;return;}
const $=id=>document.getElementById(id);
const disclosure=$("wc-disclosure");
function openCheck(){if(window.location.hash==="#website-check"||window.location.hash.startsWith("#wc-"))disclosure.open=true;}
if(disclosure){openCheck();window.addEventListener("hashchange",openCheck);}
const ids=["volume","minutes","rate"];
if(!$("roi-volume"))return;
let current=calculate();
function render(){
 current=calculate(Object.fromEntries(ids.map(k=>[k,$("roi-"+k).value])));
 $("roi-volume-out").textContent=fmt(current.volume,0);
 $("roi-minutes-out").textContent=fmt(current.minutes,0)+" Min.";
 $("roi-rate-out").textContent=eur(current.rate);
 $("roi-hours").textContent=fmt(current.hours,2)+" Std. / Monat";
 $("roi-annual").textContent=eur(current.annualValue);
 $("roi-payback").textContent=paybackText(current.payback);
 $("roi-note").textContent=current.payback===null?"Unter diesen Annahmen gleicht der Zeitwert die laufenden Mehrkosten nicht aus.":current.annualValue<current.annualCost?"Der rechnerische Zeitwert liegt im ersten Jahr unter dem Mehrpreis.": "Der rechnerische Zeitwert erreicht unter diesen Annahmen den Mehrpreis innerhalb des ersten Jahres.";
}
ids.forEach(k=>$("roi-"+k).addEventListener("input",render));
$("roi-reset").addEventListener("click",()=>{ids.forEach(k=>$("roi-"+k).value=defaults[k]);render();});
$("roi-contact").addEventListener("click",()=>{const field=$("simpleMessage");if(field&&!field.value.trim()){field.value=draft(current);field.dispatchEvent(new Event("input",{bubbles:true}));}});
render();
})(typeof window==="undefined"?globalThis:window);
