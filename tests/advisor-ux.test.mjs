import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const engine=require('../assets/advisor-engine-inline-v2.js');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=fs.readFileSync(new URL('../assets/website-advisor-chat-v11.js',import.meta.url),'utf8');

// Deliberately small DOM adapter for controller integration. It exercises logic against
// actual HTML identifiers, but does not claim to test browser rendering or CSS.
class Element {
  constructor(tag,attrs={},text=''){
    this.tagName=tag.toUpperCase();this.attrs={...attrs};this.children=[];this.handlers={};this.style={};
    this.hidden=Object.hasOwn(attrs,'hidden');this.disabled=Object.hasOwn(attrs,'disabled');this.checked=Object.hasOwn(attrs,'checked');this.open=Object.hasOwn(attrs,'open');
    this.initialChecked=this.checked;this.value=attrs.value||'';this.initialValue=this.value;this._text=text;
    this.className=attrs.class||'';this.dataset={};
    for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;
    this.classList={toggle:(name,on)=>{let classes=this.className.split(/\s+/).filter(Boolean);const yes=on===undefined?!classes.includes(name):!!on;classes=classes.filter(c=>c!==name);if(yes)classes.push(name);this.className=classes.join(' ');return yes;}};
  }
  get id(){return this.attrs.id||'';}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  set textContent(t){this._text=String(t);this.children=[];}
  get lastChild(){return this.children.at(-1);}
  append(...els){els.forEach(e=>{e.parent=this;this.children.push(e);});}
  replaceChildren(...els){this._text='';this.children=[];this.append(...els);}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(type,fn){(this.handlers[type]||=[]).push(fn);}
  dispatchEvent(event){return this.fire(event.type);}
  async fire(type){for(const fn of this.handlers[type]||[])await fn({target:this,preventDefault(){}});}
  focus(){} scrollIntoView(){}
  getBoundingClientRect(){return {top:20};}
  checkValidity(){return !(Object.hasOwn(this.attrs,'required')&&!this.value.trim())&&(this.attrs.type!=='email'||/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.value));}
  reset(){for(const el of this.descendants()){el.value=el.initialValue;el.checked=el.initialChecked;}}
  descendants(){return this.children.flatMap(c=>[c,...c.descendants()]);}
  matches(selector){
    if(selector.includes(' ')){const [ancestor,child]=selector.split(/\s+/);if(!this.matches(child))return false;for(let p=this.parent;p;p=p.parent)if(p.matches(ancestor))return true;return false;}
    if(selector.startsWith('#'))return this.id===selector.slice(1);
    const attr=selector.match(/^\[([\w-]+)(?:=([^\]]+))?\]$/);
    if(attr)return Object.hasOwn(this.attrs,attr[1])&&(attr[2]===undefined||this.attrs[attr[1]]===attr[2]);
    return this.tagName===selector.toUpperCase();
  }
  querySelectorAll(s){return this.descendants().filter(e=>s.split(',').some(sel=>e.matches(sel.trim())));}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
function parseAdvisor(){
  const fragment=html.slice(html.indexOf('<section id="website-berater"'),html.indexOf('<section class="section" id="faq"'));
  const root=new Element('root');const stack=[root],voidTags=new Set(['input','img','br','hr','meta','link','wbr']);
  for(const match of fragment.matchAll(/<!--[^]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+/g)){
    const tok=match[0];if(tok.startsWith('<!--'))continue;
    if(tok.startsWith('</')){const tag=tok.match(/^<\/([\w-]+)/)?.[1];while(stack.length>1){const curr=stack.pop();if(curr.tagName===tag.toUpperCase())break;}continue;}
    if(tok[0]!=='<'){stack.at(-1).append(new Element('#text',{},tok));continue;}
    const tag=tok.match(/^<([\w-]+)/)?.[1];if(!tag)continue;const attrs={};
    for(const a of tok.slice(tag.length+1,-1).matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))attrs[a[1]]=a[2]??a[3]??a[4]??'';
    const node=new Element(tag,attrs);stack.at(-1).append(node);if(!voidTags.has(tag))stack.push(node);
  }
  for(const select of root.querySelectorAll('select')){const opt=select.querySelector('option');select.value=select.initialValue=opt?.value||'';}
  const ids=root.descendants().map(el=>el.id).filter(Boolean);assert.equal(ids.length,new Set(ids).size,'duplicate ids in advisor');
  return root;
}
class MockFormData extends Map{
  constructor(form){super();for(const el of form.descendants())if(el.attrs.name&&(!['checkbox','radio'].includes(el.attrs.type)||el.checked))this.set(el.attrs.name,el.value);}
}
const sample={industry:'craft',project:'relaunch',pages:'3',features:['qualify','quote'],custom:[],goals:['Telefonaufwand reduzieren'],summary:'Eine geführte Renovierungsanfrage erfasst notwendige Eckdaten.',question:'',options:[],feature_notes:[{feature:'qualify',detail:'Flächen und gewünschte Malerarbeiten erfassen.'},{feature:'quote',detail:'Ersten Kostenrahmen nach Preisregeln vorbereiten.'}]};
function setup(responses=[],search=""){
  const root=parseAdvisor(),calls=[],submits=[],metrics=[],documentHandlers={};
  const $=id=>root.querySelector('#'+id);
  const win={location:{search},BilgeryMetrics:{record:event=>metrics.push(event)},BilgeryAdvisorEngine:engine,innerHeight:900,matchMedia:()=>({matches:true}),submitWeb3Forms:async(_form,data)=>{submits.push(data);}};
  const ctx=vm.createContext({window:win,document:{getElementById:$,querySelectorAll:s=>root.querySelectorAll(s),createElement:t=>new Element(t),createTextNode:t=>new Element('#text',{},t),addEventListener:(type,fn)=>{documentHandlers[type]=fn;}},Event:class{constructor(type){this.type=type;}},console,AbortController,URLSearchParams,setTimeout,clearTimeout,FormData:MockFormData,
    fetch:async(_url,opt)=>{calls.push(JSON.parse(opt.body));const response=responses.shift();if(!response)throw Error('unexpected network request');return {ok:!response.status,status:response.status||200,json:async()=>({analysis:response})};}});
  vm.runInContext(script,ctx);
  async function fill(id,value){$(id).value=value;await $(id).fire('input');}
  async function click(id){await $(id).fire('click');await settle();}
  async function change(id,value){const el=$(id);if(el.attrs.type==='checkbox')el.checked=value;else el.value=value;await el.fire('change');}
  async function start(text='Wir sind ein Malerbetrieb in Stuttgart und möchten mehr passende Anfragen.',agree=true){await fill('advisorDescription',text);await change('advisorAiConsent',agree);await click('advisorNext');}
  return {$,calls,submits,metrics,fill,click,change,start,root,prefill:description=>documentHandlers['bilgery:live-demo-plan']({detail:{description}})};
}
async function settle(){await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));}
function actualStage(app,index){assert.equal(app.$('advisorStageCount').textContent,index+' / 3');assert.equal(app.root.querySelectorAll('[data-advisor-step]').filter(x=>!x.hidden).length,1);}

test('no transmission before consent; direct manual proposal; contact validation',async()=>{
  const a=setup();
  await a.start('Wir möchten einen Onepager mit Kontaktformular.',false);
  assert.equal(a.calls.length,0);assert.equal(a.$('advisorConsentPanel').hidden,false);
  await a.click('advisorConfirmConsent');assert.equal(a.calls.length,0);assert.match(a.$('advisorError').textContent,/KI-Verarbeitung/);
  await a.click('advisorManual');actualStage(a,2);
  assert.equal(a.$('advisorCustomize').open,true);
  assert.match(a.$('advisorTotalSetup').textContent,/1\.290/);
  await a.click('advisorNext');actualStage(a,3);
  await a.click('advisorNext');assert.equal(a.submits.length,0);
  assert.match(a.$('advisorError').textContent,/gültige E-Mail-Adresse/);
});
test('direct AI recommendation skips manual configuration and contacts only after explicit submission',async()=>{
  const a=setup([sample]);await a.start();actualStage(a,2);
  assert.equal(a.$('advisorCustomize').open,false);
  assert.match(a.$('advisorTotalSetup').textContent,/2\.870/);
  assert.match(a.$('advisorTotalMonthly').textContent,/34/);
  assert.match(a.$('advisorDeliverables').textContent,/Flächen und gewünschte Malerarbeiten/);
  assert.equal(a.calls.length,1);assert.deepEqual(Object.keys(a.calls[0]).sort(),['description','history']);
  await a.click('advisorNext');actualStage(a,3);
  await a.fill('advisorName','Testperson');await a.fill('advisorEmail','test@example.invalid');await a.click('advisorNext');
  assert.equal(a.calls.length,1);assert.equal(a.submits.length,1);
  assert.equal(a.submits[0].get('email'),'test@example.invalid');
  assert.match(a.submits[0].get('Kosteneinschätzung'),/2\.870/);
  assert.equal(a.$('advisorSuccessTitle').textContent.trim(),'Vielen Dank für Ihre Anfrage.');
});
test('follow-up option sends answer with one click, then automatically opens proposal',async()=>{
  const a=setup([{...sample,pages:null,features:['qualify'],question:'Was sollen Kunden bei ihrer Anfrage angeben?',options:['Fläche und Fotos','Nur Kontaktdaten']},sample]);
  await a.start();actualStage(a,1);
  assert.equal(a.$('advisorInputPane').hidden,true);
  assert.equal(a.$('advisorConversation').hidden,false);
  await a.$('advisorAiOptions').querySelector('button').fire('click');await settle();
  actualStage(a,2);assert.equal(a.calls.length,2);
  assert.equal(a.calls[1].history[0].answer,'Fläche und Fotos');
  assert.equal(a.calls[1].history[0].context,sample.summary);
  assert.match(a.$('advisorTotalSetup').textContent,/2\.870/);
  await a.click('advisorNext');await a.fill('advisorName','Testperson');await a.fill('advisorEmail','test@example.invalid');await a.click('advisorNext');
  assert.match(a.submits[0].get('Details aus dem Beratungsgespräch'),/Fläche und Fotos/);
});
test('skipping follow-up does not consume another model call and preserves known information',async()=>{
  const a=setup([{...sample,question:'Noch eine Frage?',options:[]}]);await a.start();
  await a.click('advisorAiSkip');actualStage(a,2);assert.equal(a.calls.length,1);
  assert.equal(a.$('advisorPages').value,'3');
});
test('edit scope changes quote in place, stale summary and removed features disappear',async()=>{
  const a=setup([sample]);await a.start();actualStage(a,2);
  await a.change('advisorPages','2');
  const quote=a.root.querySelectorAll('[data-advisor-feature]').find(e=>e.value==='quote');
  quote.checked=false;await quote.fire('change');
  assert.match(a.$('advisorTotalSetup').textContent,/2\.680/);
  assert.doesNotMatch(a.$('advisorDeliverables').textContent,/Kostenrahmen/);
  assert.notEqual(a.$('advisorResultIntro').textContent,sample.summary);
  await a.change('advisorCustom',true);
  assert.equal(a.$('advisorReviewNotice').hidden,false);
  assert.match(a.$('advisorReviewNotice').textContent,/offen/);
});
test('API failure preserves manual path and never pretends that local rules are AI',async()=>{
  const a=setup([{status:429}]);await a.start();
  assert.match(a.$('advisorAiStatusText').textContent,/Nutzungslimit/);
  await a.click('advisorManual');actualStage(a,2);assert.equal(a.calls.length,1);assert.equal(a.$('advisorCustomize').open,true);
});
test('AI-generated monetary claims do not replace the deterministic price',async()=>{
  const a=setup([{...sample,summary:'Sonderpreis: 1 €',feature_notes:[{feature:'qualify',detail:'Alles nur 2 Euro'}]}]);
  await a.start();actualStage(a,2);assert.match(a.$('advisorTotalSetup').textContent,/2\.870/);
  assert.doesNotMatch(a.$('advisorResultIntro').textContent,/Sonderpreis/);
  assert.doesNotMatch(a.$('advisorDeliverables').textContent,/2 Euro/);
});

test('chat keeps messages visible through questions and proposal; revision recalculates without sending contact details',async()=>{
  const question={...sample,pages:null,question:'Wie viele Seiten benötigen Sie?',options:['Drei Seiten']};
  const revised={...sample,pages:'4',features:['qualify','quote','appointment'],summary:'Eine Terminwunsch-Funktion ergänzt die Projektanfrage.'};
  const a=setup([question,sample,revised]);await a.start();actualStage(a,1);
  assert.match(a.$('advisorThread').textContent,/Malerbetrieb/);
  await a.$('advisorAiOptions').querySelector('button').fire('click');await settle();actualStage(a,2);
  assert.match(a.$('advisorThread').textContent,/Wie viele Seiten benötigen Sie/);
  assert.match(a.$('advisorThread').textContent,/Drei Seiten/);
  assert.equal(a.$('advisorRevisionPanel').hidden,false);
  await a.fill('advisorRevision','Bitte vier Seiten und eine Möglichkeit, Terminwünsche zu erfassen.');
  await a.click('advisorSendRevision');actualStage(a,2);
  assert.equal(a.calls.length,3);assert.equal(a.calls[2].history.length,0);
  assert.match(a.calls[2].description,/Drei Seiten/);assert.match(a.calls[2].description,/Neue Anforderung.*vier Seiten/);
  assert.match(a.$('advisorThread').textContent,/Bitte vier Seiten/);
  assert.equal(a.$('advisorPages').value,'4');assert.match(a.$('advisorTotalMonthly').textContent,/44/);
  assert.equal(a.submits.length,0);
  await a.click('advisorNewChat');actualStage(a,1);
  assert.equal(a.$('advisorThread').textContent,'');assert.equal(a.$('advisorAiConsent').checked,false);
});

test('failed revision leaves planning available without repeating the message in the transcript',async()=>{
  const a=setup([sample,{status:429},sample]);await a.start();await a.fill('advisorRevision','Bitte eine zusätzliche Seite ergänzen.');
  await a.click('advisorSendRevision');actualStage(a,1);
  assert.match(a.$('advisorAiStatusText').textContent,/Nutzungslimit/);
  assert.equal(a.$('advisorInputPane').hidden,false);
  await a.click('advisorSendDescription');actualStage(a,2);
  assert.equal((a.$('advisorThread').textContent.match(/Bitte eine zusätzliche Seite ergänzen/g)||[]).length,1);
});

test('compact chat opens explicit consent only on send; cancellation retains draft and sends no text',async()=>{
  const a=setup([sample]);assert.equal(a.$('advisorConsentPanel').hidden,true);
  await a.fill('advisorDescription','Wir sind ein Malerbetrieb in Stuttgart und möchten mehr passende Anfragen.');
  await a.click('advisorSendDescription');assert.equal(a.$('advisorConsentPanel').hidden,false);assert.equal(a.calls.length,0);
  await a.click('advisorCancelConsent');assert.equal(a.$('advisorConsentPanel').hidden,true);assert.match(a.$('advisorDescription').value,/Malerbetrieb/);
  await a.click('advisorSendDescription');await a.change('advisorAiConsent',true);assert.equal(a.calls.length,0);
  await a.click('advisorConfirmConsent');actualStage(a,2);assert.equal(a.calls.length,1);
  assert.equal(a.$('advisorInputPane').hidden,true);assert.equal(a.$('advisorAnswerComposer').hidden,true);assert.equal(a.$('advisorRevisionPanel').hidden,false);
  await a.click('advisorManual');assert.equal(a.$('advisorAiConsent').checked,false);
  assert.equal(a.$('advisorRevisionPanel').hidden,true);assert.equal(a.calls.length,1);
  assert.match(a.$('advisorTotalSetup').textContent,/2\.870/);
  await a.click('advisorNext');actualStage(a,3);assert.equal(a.$('advisorDock').hidden,true);
});

test('one visible message composer follows the actual conversation stage',async()=>{
  const a=setup([{...sample,question:'Wie viele Seiten?',options:['Drei Seiten']},sample]);
  assert.equal(a.$('advisorInputPane').hidden,false);assert.equal(a.$('advisorAnswerComposer').hidden,true);
  await a.start();actualStage(a,1);assert.equal(a.$('advisorStarterExamples').hidden,true);
  assert.equal(a.$('advisorInputPane').hidden,true);assert.equal(a.$('advisorAnswerComposer').hidden,false);
  await a.$('advisorAiOptions').querySelector('button').fire('click');await settle();
  actualStage(a,2);assert.equal(a.$('advisorAnswerComposer').hidden,true);assert.equal(a.$('advisorRevisionPanel').hidden,false);
});


test('advisor statistics contain only predefined event names and confirmed sending counts',async()=>{
  const a=setup([sample]);await a.start();actualStage(a,2);
  assert.ok(a.metrics.includes('advisor_start'));assert.ok(a.metrics.includes('advisor_proposal'));
  assert.ok(!a.metrics.includes('advisor_contact_sent'));
  await a.click('advisorNext');assert.ok(a.metrics.includes('advisor_contact_open'));
  await a.click('advisorNext');assert.ok(!a.metrics.includes('advisor_contact_sent'));
  await a.fill('advisorName','Testperson');await a.fill('advisorEmail','test@example.invalid');await a.click('advisorNext');
  assert.ok(a.metrics.includes('advisor_contact_sent'));
  assert.ok(a.metrics.every(v=>['advisor_start','advisor_proposal','advisor_contact_open','advisor_contact_sent'].includes(v)));
});
test('declining AI consent without starting manual planning does not record an advisor start',async()=>{
  const a=setup();await a.start('Eine neue Website für einen Betrieb.',false);
  assert.deepEqual(a.metrics,[]);
  await a.click('advisorManual');
  assert.ok(a.metrics.includes('advisor_start'));assert.ok(a.metrics.includes('advisor_proposal'));
});


test('real-estate landing page opens an editable draft with no automatic consent or network transmission',async()=>{
  const a=setup([],'?beratung=immobilienmakler');
  assert.match(a.$('advisorDescription').value,/Ich bin Immobilienmakler/);
  assert.equal(a.$('advisorAiConsent').checked,false);
  assert.equal(a.calls.length,0);
  assert.deepEqual(a.metrics,[]);
  await a.click('advisorSendDescription');
  assert.equal(a.calls.length,0);assert.equal(a.$('advisorConsentPanel').hidden,false);
  await a.click('advisorCancelConsent');
  assert.equal(a.calls.length,0);
});

test('live demo transfers an editable draft without consenting or sending, preserves existing input',async()=>{const a=setup();a.prefill('Ich plane eine intelligente Website für Handwerk.');assert.equal(a.$('advisorDescription').value,'Ich plane eine intelligente Website für Handwerk.');assert.equal(a.calls.length,0);assert.equal(a.$('advisorAiConsent').checked,false);a.prefill('Anderer Entwurf');assert.equal(a.$('advisorDescription').value,'Ich plane eine intelligente Website für Handwerk.');});

test('Malerwerk arrival offers a relevant editable draft, with no automatic model call, consent or metrics',async()=>{
  const a=setup([],'?beratung=malerwerk');
  assert.match(a.$('advisorStep1').textContent,/eigene intelligente Website/);
  assert.match(a.$('advisorWelcomeCopy').textContent,/Malerwerk-Demo/);
  assert.match(a.$('advisorDescription').value,/Handwerksbetrieb.*Kostenschätzungen.*Angebotsentwürfe/);
  assert.equal(a.$('advisorStarterExamples').hidden,true);
  assert.equal(a.$('advisorAiConsent').checked,false);
  assert.deepEqual(a.calls,[]);
  assert.deepEqual(a.metrics,[]);
  await a.click('advisorSendDescription');
  assert.equal(a.calls.length,0);
  assert.equal(a.$('advisorConsentPanel').hidden,false);
  await a.click('advisorCancelConsent');
  assert.equal(a.calls.length,0);
  await a.fill('advisorDescription','Wir sind ein Malerbetrieb und möchten Kundenanfragen qualifizieren und Angebote vorbereiten.');
  await a.click('advisorManual');
  actualStage(a,2);
  await a.click('advisorNext');
  actualStage(a,3);
  await a.fill('advisorName','Testperson');
  await a.fill('advisorEmail','test@example.invalid');
  await a.click('advisorNext');
  assert.equal(a.submits.length,1);
  assert.equal(a.submits[0].get('Quelle'),'Website-Berater – Einstieg über Malerwerk-Demo');
  assert.match(a.submits[0].get('Projektbeschreibung'),/Malerbetrieb/);
  assert.equal(a.calls.length,0);
  await a.click('advisorNewChat');
  assert.match(a.$('advisorStep1').textContent,/Hallo/);
  assert.equal(a.$('advisorDescription').value,'');
  assert.equal(a.$('advisorStarterExamples').hidden,false);
});

test('Malerwerk route accepts only its fixed public context, not arbitrary prefills from URL',()=>{
  const a=setup([],'?beratung=other&description=untrusted');
  assert.equal(a.$('advisorDescription').value,'');
  assert.doesNotMatch(a.$('advisorWelcomeCopy').textContent,/Malerwerk/);
  assert.deepEqual(a.calls,[]);
});
