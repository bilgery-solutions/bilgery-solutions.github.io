import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const E=createRequire(import.meta.url)('../demos/immobilienmakler/engine.js');
const run=(texts,start={})=>texts.reduce((d,t)=>{const r=E.answer(d,t);assert.equal(r.accepted,true,t);return r.data},start);
test('free text populates multiple fields and only asks for missing information',()=>{
 const r=E.answer({},'Ich möchte mein Einfamilienhaus in Stuttgart-Degerloch verkaufen, ca. 160 m².');
 assert.deepEqual(r.data,{goal:'Verkauf',type:'Haus',location:'Stuttgart-Degerloch',size:'160 m²'});
 assert.equal(r.next,'condition');
 const data=run(['Gepflegt','Selbst genutzt','Zeitnah (0–3 Monate)'],r.data);
 assert.equal(E.next(data),null);assert.equal(E.priority(data),'Zeitnaher Rückruf sinnvoll');assert.equal(E.activeFields(data).length,7);
});
test('all offered answers are recognized, including orientation and unknown values',()=>{
 const d=run(['Erst einmal orientieren','Eigentumswohnung','Stuttgart-West','75 m²','Modernisierungsbedarf','Vermietet','Flexibel / offen']);
 assert.equal(E.next(d),null);assert.ok(E.checklist(d).some(x=>x.startsWith('Mietvertrag')));
 const u=run(['Den Wert einschätzen','Anderes Objekt','Noch offen','Noch offen','Noch offen','Überspringen','Überspringen']);
 assert.equal(E.next(u),null);assert.equal(u.location,E.skipped);
});
test('land inquiry skips dwelling questions and provides relevant checklist',()=>{
 const d=run(['Ich möchte verkaufen','Grundstück','Esslingen','600 m²','In 3–6 Monaten']);
 assert.equal(E.next(d),null);assert.equal(E.activeFields(d).length,5);
 assert.equal(d.condition,undefined);assert.equal(d.occupancy,undefined);assert.ok(E.checklist(d).some(x=>x.includes('Bebaubarkeit')));
});
test('editing existing answers recalculates next question and checklist',()=>{
 const d=run(['Ich möchte verkaufen','Einfamilienhaus','Stuttgart-Degerloch','160 m²','Gepflegt','Selbst genutzt','In 6–12 Monaten oder später']);
 let r=E.answer(d,'Modernisiert / neuwertig','condition');assert.equal(r.data.condition,'Modernisiert / neuwertig');assert.equal(r.next,null);
 r=E.answer(r.data,'Grundstück','type');assert.equal(r.data.condition,undefined);assert.equal(E.activeFields(r.data).length,5);
 r=E.answer(r.data,'Einfamilienhaus','type');assert.equal(r.next,'condition');
});
test('unknown or nonpositive area stays unanswered; no exact addresses requested',()=>{
 let r=E.answer({goal:'Verkauf',type:'Haus',location:'Stuttgart'},'0');assert.equal(r.accepted,false);assert.equal(r.next,'size');
 r=E.answer({goal:'Verkauf',type:'Haus'},'me@example.com');assert.equal(r.accepted,false);assert.equal(r.next,'location');
});
test('static demo is excluded from search and does not send or store customer data',()=>{
 const html=fs.readFileSync(new URL('../demos/immobilienmakler/index.html',import.meta.url),'utf8');
 const js=fs.readFileSync(new URL('../demos/immobilienmakler/makler.js',import.meta.url),'utf8');
 const engine=fs.readFileSync(new URL('../demos/immobilienmakler/engine.js',import.meta.url),'utf8');
 assert.match(html,/name="robots" content="noindex,nofollow"/);
 assert.doesNotMatch(js+engine,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|sendBeacon)\b/);
 assert.doesNotMatch(js,/\.innerHTML\s*=/);
 assert.match(html,/regelbasierte Beratung/);
});
