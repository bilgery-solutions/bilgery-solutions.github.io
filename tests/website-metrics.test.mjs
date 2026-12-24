import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createMetricsHandler} from '../supabase/functions/website-metrics/metrics.mjs';
function setup(extra={}){
  const calls=[];
  const h=createMetricsHandler({env:k=>({SUPABASE_URL:'https://test.example',SUPABASE_SERVICE_ROLE_KEY:'test-role',...extra})[k],fetcher:async(url,options)=>{calls.push({url,options});return new Response('true',{status:200});}});
  const req=(body={event:'page_view'},headers={},method='POST')=>new Request('https://test.example/functions/v1/website-metrics',{method,headers:{origin:'https://bilgery-solutions.de','content-type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
  return {h,calls,req};
}
test('only approved event reaches the aggregate RPC, no customer/browser headers',async()=>{
  const {h,calls,req}=setup();
  const response=await h(req({event:'advisor_proposal'},{'user-agent':'test','referer':'https://example.test/secret','x-forwarded-for':'192.0.2.1'}));
  assert.equal(response.status,204);assert.equal(calls.length,1);
  assert.deepEqual(JSON.parse(calls[0].options.body),{event_key:'advisor_proposal'});
  assert.equal(calls[0].options.headers.referer,undefined);
  assert.equal(calls[0].options.headers['x-forwarded-for'],undefined);
  assert.match(calls[0].url,/website_record_event$/);
});
test('disallow arbitrary values and additional payload properties before database call',async()=>{
  const {h,calls,req}=setup();
  for(const body of [{event:'test'}, {event:'page_view',email:'test@example.invalid'}, {event:'x'.repeat(200)}, {event:null}, ['page_view']])assert.equal((await h(req(body))).status,400);
  assert.equal((await h(req({event:'page_view'},{origin:'https://another.example'}))).status,403);
  assert.equal((await h(req({event:'page_view'},{'content-type':'text/plain'}))).status,415);
  assert.equal((await h(req({},{} ,'GET'))).status,405);
  assert.equal(calls.length,0);
});
test('respect GPC/DNT and kill switch and return no data',async()=>{
  const {h,calls,req}=setup();
  assert.equal((await h(req({event:'page_view'},{'sec-gpc':'1'}))).status,204);
  assert.equal((await h(req({event:'page_view'},{dnt:'1'}))).status,204);
  assert.equal((await h(req({},{} ,'OPTIONS'))).status,204);
  const disabled=setup({WEBSITE_METRICS_ENABLED:'false'});
  assert.equal((await disabled.h(disabled.req())).status,204);assert.equal(disabled.calls.length,0);
  assert.equal(calls.length,0);
});
test('failed database call is visible to client but never exposes internal data',async()=>{
  const h=createMetricsHandler({env:k=>({SUPABASE_URL:'https://test.example',SUPABASE_SERVICE_ROLE_KEY:'test-role'})[k],fetcher:async()=>new Response('sensitive error',{status:500})});
  const response=await h(setup().req());assert.equal(response.status,503);assert.equal(await response.text(),'');
});
test('browser code sends each approved event once without identifiers or storage',async()=>{
  const code=fs.readFileSync(new URL('../assets/website-metrics-v1.js',import.meta.url),'utf8'),calls=[],win={};
  const link={dataset:{metric:'demo_craft_click'},addEventListener:(_name,fn)=>{link.click=fn}};
  vm.runInContext(code,vm.createContext({window:win,document:{querySelectorAll:()=>[link]},fetch:async(url,options)=>{calls.push({url,options});return {ok:true};}}));
  link.click();link.click();win.BilgeryMetrics.record('advisor_start');win.BilgeryMetrics.record('page_view');win.BilgeryMetrics.record('arbitrary_event');
  assert.deepEqual(calls.map(c=>JSON.parse(c.options.body)),[{event:'page_view'},{event:'demo_craft_click'},{event:'advisor_start'}]);
  assert.ok(calls.every(c=>c.options.credentials==='omit'&&c.options.referrerPolicy==='no-referrer'&&c.options.keepalive===true));
});

test('AI source events reach the aggregate RPC, but raw URL and identifiers do not',async()=>{
  const {h,calls,req}=setup();
  for(const name of ['chatgpt','copilot','perplexity','gemini','claude']){
    assert.equal((await h(req({event:'ai_referral_'+name}))).status,204);
  }
  assert.equal((await h(req({event:'ai_referral_chatgpt',referrer:'https://chatgpt.com/private'}))).status,400);
  assert.deepEqual(calls.map(c=>JSON.parse(c.options.body)),['chatgpt','copilot','perplexity','gemini','claude'].map(name=>({event_key:'ai_referral_'+name})));
});
function browserV2({referrer='',href='https://bilgery-solutions.de/',aiOnly=false,nav={},winPrivacy={}}={}){
  const code=fs.readFileSync(new URL('../assets/website-metrics-v3.js',import.meta.url),'utf8'),calls=[];
  const win={location:{href},...winPrivacy};
  vm.runInContext(code,vm.createContext({window:win,navigator:nav,URL,document:{currentScript:{dataset:{metricsScope:aiOnly?'ai-only':'home'}},referrer,querySelectorAll:()=>[]},fetch:async(url,options)=>{calls.push({url,options});return {ok:true};}}));
  return {calls,events:()=>calls.map(c=>JSON.parse(c.options.body).event),win};
}
test('recognized exact AI hosts only; no referrer or query is transmitted',()=>{
  for(const [host,source] of [['chatgpt.com','chatgpt'],['copilot.microsoft.com','copilot'],['www.perplexity.ai','perplexity'],['gemini.google.com','gemini'],['claude.ai','claude']]){
    const b=browserV2({referrer:'https://'+host+'/private?customer=secret'});
    assert.deepEqual(b.events(),['page_view','ai_referral_'+source]);
    assert.ok(b.calls.every(c=>c.options.referrerPolicy==='no-referrer'&&c.options.credentials==='omit'&&!c.options.body.includes('secret')));
  }
  for(const host of ['chatgpt.com.example.test','www.google.com','www.bing.com','bilgery-solutions.de','example.test'])assert.deepEqual(browserV2({referrer:'https://'+host+'/'}).events(),['page_view']);
});
test('referrerless documented ChatGPT source tag, no arbitrary tags or internal referrals',()=>{
  assert.deepEqual(browserV2({href:'https://bilgery-solutions.de/?utm_source=chatgpt.com&test=private'}).events(),['page_view','ai_referral_chatgpt']);
  assert.deepEqual(browserV2({href:'https://bilgery-solutions.de/?utm_source=gemini'}).events(),['page_view']);
  assert.deepEqual(browserV2({href:'https://bilgery-solutions.de/?utm_source=chatgpt.com',referrer:'https://bilgery-solutions.de/'}).events(),['page_view']);
});
test('branch pages count only recognizable AI sources, honor privacy signals',()=>{
  assert.deepEqual(browserV2({aiOnly:true}).events(),[]);
  const b=browserV2({aiOnly:true,referrer:'https://chatgpt.com/'});
  b.win.BilgeryMetrics.record('page_view');b.win.BilgeryMetrics.record('ai_referral_chatgpt');b.win.BilgeryMetrics.record(null);
  assert.deepEqual(b.events(),['ai_referral_chatgpt']);
  for(const nav of [{globalPrivacyControl:true},{doNotTrack:'1'}])assert.deepEqual(browserV2({nav,referrer:'https://chatgpt.com/'}).events(),[]);
  assert.deepEqual(browserV2({winPrivacy:{doNotTrack:'1'},referrer:'https://chatgpt.com/'}).events(),[]);
});

test("V3: demo event names accepted, only aggregate keys transmitted, deduplicated and excluded on branch pages",async()=>{const {h,calls,req}=setup();const names=["live_demo_start","live_demo_complete","live_demo_concept_open","live_demo_contact_sent"];const b=browserV2();for(const event of names){assert.equal((await h(req({event}))).status,204);b.win.BilgeryMetrics.record(event);b.win.BilgeryMetrics.record(event);}assert.deepEqual(calls.map(c=>JSON.parse(c.options.body)),names.map(event_key=>({event_key})));assert.deepEqual(b.events(),["page_view",...names]);assert.equal((await h(req({event:names[3],company:"x"}))).status,400);const branch=browserV2({aiOnly:true});for(const event of names)branch.win.BilgeryMetrics.record(event);assert.deepEqual(branch.events(),[]);});
