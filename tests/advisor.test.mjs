import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,normalizeModel} from '../supabase/functions/website-advisor/advisor.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),engine=require('../assets/advisor-engine-inline-v2.js');
const input={description:"Wir sind ein Malerbetrieb in Stuttgart. Kunden sollen ihre Aufträge online beschreiben.",history:[]};
const model={industry:"craft",project:"relaunch",pages:"3",features:["qualify","quote"],goals:["Vorqualifizierte Anfragen"],custom:[],summary:"Ihre Kunden können die Fläche und den gewünschten Anstrich beschreiben.",question:"Möchten Sie auch eine erste Kostenschätzung anbieten?",options:["Ja","Nein"],feature_notes:[{feature:"qualify",detail:"Fläche und gewünschte Arbeiten erfassen."}]};
const envBase={ADVISOR_PUBLIC_ENABLED:"true",OPENAI_API_KEY:"fake-key-for-test",SUPABASE_SERVICE_ROLE_KEY:"fake-role",SUPABASE_URL:"https://example.test"};
const req=(body=input,origin="https://bilgery-solutions.de",headers={})=>new Request("https://example.test/functions/v1/website-advisor",{method:"POST",headers:{origin,"Content-Type":"application/json",...headers},body:JSON.stringify(body)});
function setup({env={},quota=true,upstream=200,raw=model}={}){
  const calls=[];
  const handler=createHandler({env:k=>({...envBase,...env})[k],fetcher:async(url,opt)=>{
    calls.push({url,opt});
    if(url.includes("/rpc/"))return new Response(JSON.stringify(quota),{status:200});
    return new Response(JSON.stringify({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify(raw)}]}]}),{status:upstream});
  }});
  return {handler,calls};
}
test("genuine-model adapter sends structured response request only after reserving quota",async()=>{
  const {handler,calls}=setup();
  const response=await handler(req());assert.equal(response.status,200);
  const a=(await response.json()).analysis;assert.equal(a.question,model.question);
  assert.deepEqual(a.features,["qualify","quote"]);assert.equal(calls.length,2);
  assert.match(calls[0].url,/advisor_reserve_call/);
  const body=JSON.parse(calls[1].opt.body);assert.equal(body.store,false);assert.equal(body.text.format.strict,true);assert.equal(body.model,"gpt-6.1-terra");
  assert.equal(JSON.parse(body.input).description,input.description);
  const quote=engine.evaluate({industry:a.industry,project:a.project,pages:a.pages,features:a.features,custom:!!a.custom.length});
  assert.equal(quote.total.setup,2870);assert.equal(quote.total.monthly,34);
});
test("no key means no upstream quota or model request",async()=>{const {handler,calls}=setup({env:{OPENAI_API_KEY:undefined}});assert.equal((await handler(req())).status,503);assert.equal(calls.length,0);});
test("quota rejection prevents model charges",async()=>{const {handler,calls}=setup({quota:false});assert.equal((await handler(req())).status,429);assert.equal(calls.length,1);});
test("unapproved origins and invalid input rejected without model call",async()=>{const {handler,calls}=setup();assert.equal((await handler(req(input,"https://other.example"))).status,403);assert.equal((await handler(req({...input,description:"x"}))).status,400);assert.equal((await handler(req({...input,description:"x".repeat(1501)}))).status,400);assert.equal(calls.length,0);});
test("model cannot add prices or extra categories to canonical output",()=>{const a=normalizeModel({...model,price:1,features:["qualify","made_up"]},2);assert.equal(a.price,undefined);assert.deepEqual(a.features,["qualify"]);assert.equal(a.question,"");assert.deepEqual(a.options,[]);});
test("internal test token bypasses quota only when configured correctly",async()=>{const {handler,calls}=setup({env:{ADVISOR_TEST_TOKEN:"test-only"}});assert.equal((await handler(req(input,"https://other.example",{"x-advisor-test-token":"bad"}))).status,403);assert.equal((await handler(req(input,"https://other.example",{"x-advisor-test-token":"test-only"}))).status,200);assert.equal(calls.length,1);});
test("upstream errors use customer-safe response",async()=>{const {handler}=setup({upstream:401});const response=await handler(req());assert.equal(response.status,502);assert.deepEqual(await response.json(),{error:"model_unavailable"});});
test("basic offering, additional independent processes and custom review still use fixed tariff",()=>{const basic=engine.evaluate({pages:"1",features:[]});assert.equal(basic.total.setup,1290);assert.equal(basic.total.monthly,19);const expanded=engine.evaluate({pages:"2",features:["qualify","quote","appointment"],custom:true});assert.equal(expanded.total.setup,3370);assert.equal(expanded.total.monthly,44);assert.equal(expanded.pending,true);});

test("public activation switch fails closed before any external request",async()=>{const {handler,calls}=setup({env:{ADVISOR_PUBLIC_ENABLED:undefined}});assert.equal((await handler(req())).status,503);assert.equal(calls.length,0);});

test("natural short greeting is accepted; legacy and new history context work",async()=>{
  const {handler,calls}=setup();
  assert.equal((await handler(req({description:"Hi",history:[]}))).status,200);
  const oldHistory=[{question:"Möchten Sie eine geführte Kundenanfrage?",answer:"Ja"}];
  assert.equal((await handler(req({...input,history:oldHistory}))).status,200);
  assert.deepEqual(JSON.parse(JSON.parse(calls.at(-1).opt.body).input).history,oldHistory);
  const newHistory=[{...oldHistory[0],context:"Ich empfehle, Flächen und Anstrich vorab zu erfassen."}];
  assert.equal((await handler(req({...input,history:newHistory}))).status,200);
  assert.deepEqual(JSON.parse(JSON.parse(calls.at(-1).opt.body).input).history,newHistory);
  const count=calls.length;
  assert.equal((await handler(req({...input,history:[{...oldHistory[0],context:"x".repeat(501)}]}))).status,400);
  assert.equal(calls.length,count);
});
