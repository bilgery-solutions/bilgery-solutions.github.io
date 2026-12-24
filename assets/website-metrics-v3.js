(function(){
  'use strict';
  // Counts only predefined events, at most once per currently loaded document.
  // No cookies, local/session storage, fingerprinting or unique visitors. Only known AI source classes, never raw referrers.
  const allowed=new Set(['page_view','demo_craft_click','demo_property_click','advisor_start','advisor_proposal','advisor_contact_open','advisor_contact_sent','contact_form_sent','ai_referral_chatgpt','ai_referral_copilot','ai_referral_perplexity','ai_referral_gemini','ai_referral_claude','live_demo_start','live_demo_complete','live_demo_concept_open','live_demo_contact_sent']);
  const seen=new Set();
  const endpoint='https://eaqotuwihnagwthhnqqq.supabase.co/functions/v1/website-metrics';
  const publicKey='sb_publishable_3I-w6e0CWlacZhzDcjYxwg_z8c77zGr', publicJwt='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhcW90dXdpaG5hZ3d0aGhucXFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NjE3MDcsImV4cCI6MjExMzUzNzcwN30.2IGZLfjCeJH_zx0hcZ-LPMNZNE0jYcKTkVFlPvZkZQE';
  const sourceHosts=new Map([
    ['chatgpt.com','ai_referral_chatgpt'],['www.chatgpt.com','ai_referral_chatgpt'],['chat.openai.com','ai_referral_chatgpt'],
    ['copilot.microsoft.com','ai_referral_copilot'],
    ['perplexity.ai','ai_referral_perplexity'],['www.perplexity.ai','ai_referral_perplexity'],
    ['gemini.google.com','ai_referral_gemini'],['claude.ai','ai_referral_claude'],['www.claude.ai','ai_referral_claude']
  ]);
  const aiOnly=document.currentScript?.dataset.metricsScope==='ai-only';
  const privacyOptOut=()=>typeof navigator!=='undefined'&&(navigator.globalPrivacyControl===true||navigator.doNotTrack==='1')||window.doNotTrack==='1';
  function sourceEvent(){
    try{
      if(document.referrer){
        const source=new URL(document.referrer);
        return source.protocol==='https:'?sourceHosts.get(source.hostname):undefined;
      }
      // ChatGPT's documented link tag also works when an app omits the referrer.
      if(new URL(window.location.href).searchParams.get('utm_source')==='chatgpt.com')return 'ai_referral_chatgpt';
      return undefined;
    }catch{return undefined;}
  }
  function record(event){
    if(!allowed.has(event)||seen.has(event)||privacyOptOut()||(aiOnly&&!event.startsWith('ai_referral_')))return;
    seen.add(event);
    try{
      fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','apikey':publicKey,'Authorization':'Bearer '+publicJwt},body:JSON.stringify({event}),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store'}).catch(()=>{});
    }catch{}
  }
  window.BilgeryMetrics=Object.freeze({record});
  if(!aiOnly)record('page_view');
  const source=sourceEvent();
  if(source)record(source);
  document.querySelectorAll('[data-metric]').forEach(link=>link.addEventListener('click',()=>record(link.dataset.metric)));
})();
