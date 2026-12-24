const origins=new Set(["https://bilgery-solutions.de","https://www.bilgery-solutions.de"]);
const events=new Set(["page_view","demo_craft_click","demo_property_click","advisor_start","advisor_proposal","advisor_contact_open","advisor_contact_sent","contact_form_sent","ai_referral_chatgpt","ai_referral_copilot","ai_referral_perplexity","ai_referral_gemini","ai_referral_claude","live_demo_start","live_demo_complete","live_demo_concept_open","live_demo_contact_sent"]);
async function readEvent(request){
  if(Number(request.headers.get("content-length"))>128)throw Error("size");
  const reader=request.body?.getReader();
  if(!reader)throw Error("empty");
  let len=0;const chunks=[];
  try{while(true){
    const {value,done}=await reader.read();if(done)break;
    len+=value.length;if(len>128){await reader.cancel();throw Error("size");}chunks.push(value);
  }}finally{reader.releaseLock();}
  const b=new Uint8Array(len);let offset=0;
  for(const chunk of chunks){b.set(chunk,offset);offset+=chunk.length;}
  const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b));
  if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).length!==1||!events.has(data.event))throw Error("event");
  return data.event;
}
export function createMetricsHandler({env,fetcher=fetch}){
  return async request=>{
    const origin=request.headers.get("origin")||"";
    const cors=origins.has(origin)?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type, authorization, apikey","Vary":"Origin"}:{};
    const reply=status=>new Response(null,{status,headers:{...cors,"Cache-Control":"no-store"}});
    if(!origins.has(origin))return reply(403);
    if(request.method==="OPTIONS")return reply(204);
    if(request.method!=="POST")return reply(405);
    // Browser privacy signals, when provided, suppress even the aggregate write.
    if(request.headers.get("sec-gpc")==="1"||request.headers.get("dnt")==="1")return reply(204);
    if(env("WEBSITE_METRICS_ENABLED")==="false")return reply(204);
    if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply(415);
    let event;try{event=await readEvent(request);}catch{return reply(400);}
    const url=env("SUPABASE_URL"),key=env("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!key)return reply(503);
    try{
      // Do not forward browser headers, addresses, identifiers or raw request bodies.
      const res=await fetcher(url+"/rest/v1/rpc/website_record_event",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({event_key:event}),signal:AbortSignal.timeout(3500)});
      return reply(res.ok?204:503);
    }catch{return reply(503);}
  };
}
