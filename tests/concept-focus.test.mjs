import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";import vm from "node:vm";import {createRequire} from "node:module";
const require=createRequire(import.meta.url),core=require("../assets/concept-focus-v1.js");
const html=fs.readFileSync(new URL("../index.html",import.meta.url),"utf8"),js=fs.readFileSync(new URL("../assets/concept-focus-v1.js",import.meta.url),"utf8");
test("proof, offers and consultation are presented in that order; check is optional",()=>{
 const sequence=['id="demos"','id="angebot"','id="wirtschaftlichkeit"','id="ablauf"','id="website-berater"','id="website-check"','id="faq"','id="kontakt"'].map(x=>html.indexOf(x));
 assert.ok(sequence.every((v,i)=>v>=0&&(i===0||v>sequence[i-1])));
 assert.match(html,/<details class="wc-shell focus-check-disclosure" id="wc-disclosure">/);
 assert.ok(!html.includes('id="wc-preview"'));
 assert.match(html,/<a class="hero-btn" href="#website-berater">/);
 assert.match(html,/<a class="hero-link" href="#demos">/);
});
test("calculator compares difference of actual basis offers and does not invent a revenue estimate",()=>{
 const c=core.calculate();assert.equal(c.hours,2.5);assert.equal(c.annualValue,1500);assert.equal(c.annualCost,1380);assert.equal(c.payback,11);
 assert.equal(core.calculate({volume:0,minutes:10,rate:50}).payback,null);
 assert.equal(core.calculate({volume:3,minutes:6,rate:50}).payback,null);
 assert.equal(core.calculate({volume:10,minutes:6,rate:50}).payback,35);
 assert.equal(core.calculate({volume:999,minutes:999,rate:999}).volume,200);
 assert.equal(core.calculate({volume:-10,minutes:-10,rate:-10}).annualValue,0);
 assert.match(core.draft(c),/unverbindlichen Rechenannahmen/);
 assert.match(core.draft(c),/1.500 €/);
});
test("local controls update, reset and transfer a draft only upon explicit contact click",()=>{
 const nodes=new Map();
 class Node{constructor(){this.value="";this.textContent="";this.open=false;this.handlers={}}addEventListener(e,fn){this.handlers[e]=fn}dispatchEvent(){}fire(e){this.handlers[e]?.()}}
 const $=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)};
 $("roi-volume").value="15";$("roi-minutes").value="10";$("roi-rate").value="50";
 const window={location:{hash:"#website-check"},addEventListener(){}};
 vm.runInContext(js,vm.createContext({window,document:{getElementById:$},Event:class{}}));
 assert.equal($("wc-disclosure").open,true);assert.match($("roi-annual").textContent,/1.500/);
 $("roi-volume").value="30";$("roi-volume").fire("input");assert.match($("roi-annual").textContent,/3.000/);
 assert.equal($("simpleMessage").value,"");$("roi-contact").fire("click");assert.match($("simpleMessage").value,/30 Vorgänge/);
 $("simpleMessage").value="Vorhandener Entwurf";$("roi-contact").fire("click");assert.equal($("simpleMessage").value,"Vorhandener Entwurf");
 $("roi-reset").fire("click");assert.equal($("roi-volume").value,15);
});

test("homepage previews use actual hero artwork and primary content is visible without animation",()=>{
 assert.match(html,/class="demo-preview demo-preview--paint"[\s\S]*?src="\/demos\/assets\/malerwerk-hero\.webp"/);
 assert.match(html,/class="demo-preview demo-preview--property"[\s\S]*?src="\/demos\/assets\/makler-hero\.webp"/);
 const body=html.slice(html.indexOf("<body>"));
 assert.doesNotMatch(body,/class="[^"]*\breveal\b[^"]*"/);
 assert.doesNotMatch(body,/new IntersectionObserver\(/);
 const process=body.slice(body.indexOf('id="ablauf"'),body.indexOf('<section id="website-berater"'));
 assert.equal((process.match(/class="flow-step"/g)||[]).length,3);
 assert.match(body,/class="contact-person"[\s\S]*?Dominik Bilgery/);
});
