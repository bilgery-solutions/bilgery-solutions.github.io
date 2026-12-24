import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),engine=require("../assets/live-demo-concept-engine-v2.js"),demoEngine=require("../assets/live-demo-engine-v2.js");
const script=fs.readFileSync(new URL("../assets/live-demo-concept-v2.js",import.meta.url),"utf8"),html=fs.readFileSync(new URL("../index.html",import.meta.url),"utf8");
class El {
 constructor(tag="div"){this.tag=tag;this.textContent="";this.children=[];this.handlers={};this.style={};this.dataset={};this.attrs={};this.value="";this.hidden=false;this.disabled=false;}
 addEventListener(type,fn){this.handlers[type]=fn;}
 async fire(type){return this.handlers[type]?.({target:this,preventDefault(){}});}
 append(...elems){this.children.push(...elems);}
 replaceChildren(...elems){this.children=[...elems];}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];}
 focus(){}scrollIntoView(){}
}
function setup(send=async()=>({success:true})){
 const nodes=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new El()]));
 const $=id=>{assert.ok(nodes.has(id),"missing HTML ID "+id);return nodes.get(id);},events=[],calls=[],handlers={};
 $("ld-concept").hidden=true;$("lc-success").hidden=true;$("lc-volume").value="25";$("lc-minutes").value="15";$("lc-rate").value="60";
 const form=$("lc-form");form.elements={botcheck:{checked:false}};
 form.checkValidity=()=>!!$("lc-name").value&&/^[^@]+@[^@]+\.[^@]+$/.test($("lc-email").value);form.reportValidity=()=>{};form.reset=()=>{$("lc-name").value="";$("lc-email").value="";};
 class Data{constructor(){this.map=new Map([["Name",$("lc-name").value],["email",$("lc-email").value]]);}set(k,v){this.map.set(k,v);}delete(k){this.map.delete(k);}get(k){return this.map.get(k);}}
 const document={getElementById:$,createElement:t=>new El(t),createTextNode:t=>Object.assign(new El("#text"),{textContent:t}),addEventListener:(type,fn)=>handlers[type]=fn,querySelector:()=>({value:"test-public-contact-key"}),dispatchEvent:e=>handlers[e.type]?.(e)};
 const win={BilgeryDemoConcept:engine,BilgeryMetrics:{record:e=>events.push(e)},matchMedia:()=>({matches:true}),submitWeb3Forms:async(...a)=>{calls.push(a[1]);return await send();}};
 vm.runInContext(script,vm.createContext({window:win,document,FormData:Data,AbortController,setTimeout,clearTimeout,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}}}));
 const spec={industry:"Immobilienmakler",task:"Kundenanfragen qualifizieren"},demo=demoEngine.local(spec.industry,spec.task),detail={spec,demo,answers:[demo.questions[0].options[0]],handed:false,source:"Regelbasiertes Beispiel"};
 const open=()=>handlers["bilgery:live-demo-concept"]({detail});
 return {$,events,calls,open,handlers,detail};
}
test("concept and company preview remain local until explicit valid form submission",async()=>{
 const a=setup();a.open();assert.equal(a.$("ld-concept").hidden,false);assert.equal(a.$("lc-mock-brand").textContent,"Immobilienmakler");
 a.$("lc-company").value="Fiktives Unternehmen";await a.$("lc-company").fire("input");assert.equal(a.$("lc-mock-brand").textContent,"Fiktives Unternehmen");
 a.$("lc-volume").value="50";await a.$("lc-volume").fire("input");assert.equal(a.$("lc-annual").textContent,"9.000 €");
 await a.$("lc-form").fire("submit");assert.equal(a.calls.length,0);assert.ok(!a.events.includes("live_demo_contact_sent"));
 a.$("lc-name").value="Test";a.$("lc-email").value="test@example.invalid";await a.$("lc-form").fire("submit");
 assert.equal(a.calls.length,1);assert.equal(a.calls[0].get("email"),"test@example.invalid");assert.equal(a.calls[0].get("Unternehmen"),"Fiktives Unternehmen");assert.match(a.calls[0].get("Nachricht"),/50 Vorgänge\/Monat/);assert.match(a.calls[0].get("Nachricht"),/fiktiv/);assert.equal(a.$("lc-success").hidden,false);assert.ok(a.events.includes("live_demo_contact_sent"));await a.$("lc-form").fire("submit");assert.equal(a.calls.length,1);
});
test("failed contact submission retains draft and never records success",async()=>{const a=setup(async()=>{throw Error("mock failure");});a.open();a.$("lc-name").value="Test";a.$("lc-email").value="test@example.invalid";await a.$("lc-form").fire("submit");assert.equal(a.$("lc-success").hidden,true);assert.equal(a.$("lc-form").hidden,false);assert.equal(a.$("lc-submit").disabled,false);assert.equal(a.$("lc-email").value,"test@example.invalid");assert.ok(!a.events.includes("live_demo_contact_sent"));});
test("new scenario hides old concept and updates contact context on next open",()=>{const a=setup();a.open();a.handlers["bilgery:live-demo-reset"]({});assert.equal(a.$("ld-concept").hidden,true);const spec={industry:"Malerbetrieb",task:"Angebote vorbereiten"};a.handlers["bilgery:live-demo-concept"]({detail:{spec,demo:demoEngine.local(spec.industry,spec.task),answers:[],source:"Beispieldemo"}});assert.equal(a.$("lc-mock-brand").textContent,"Malerbetrieb");assert.match(a.$("lc-send-summary").textContent,/Malerbetrieb/);});

test("proof shows exact selected example answers and never invents missing values",()=>{const a=setup();a.open();assert.equal(a.$("lc-before-message").textContent,"„"+a.detail.demo.customer_message+"“");const fields=a.$("lc-after-fields").children;assert.equal(fields[0].children[1].textContent,a.detail.answers[0]);assert.equal(fields[1].children[1].textContent,"Wird im Dialog abgefragt");assert.match(a.$("lc-break-even").textContent,/10 Min\./);});
