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
