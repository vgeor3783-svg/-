'use strict';
const crypto=require('node:crypto');
const modes=new Set(['test','chat','plan','report']);
const languages=new Set(['ru','en','es']);
const response=(status,body)=>({statusCode:status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'},body:JSON.stringify(body)});
function equal(a,b){const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&crypto.timingSafeEqual(x,y);}
exports.handler=async(event)=>{
 // No network access or paid calls until explicitly deployed with durable authentication and quota controls.
 if(process.env.AI_ENABLED!=='true')return response(503,{error:'disabled'});
 if(event.httpMethod!=='POST')return response(405,{error:'method'});
 // This gateway is a server-side smoke test, not a public user endpoint.
 const secret=process.env.SMOKE_TEST_TOKEN;
 if(!secret||secret.length<32)return response(503,{error:'not_configured'});
 const headers=Object.fromEntries(Object.entries(event.headers||{}).map(([k,v])=>[k.toLowerCase(),v]));
 if(!equal(headers.authorization,'Bearer '+secret))return response(401,{error:'unauthorized'});
 let input;
 try{const raw=event.isBase64Encoded?Buffer.from(event.body||'','base64').toString('utf8'):event.body||'';if(raw.length>16000)return response(413,{error:'too_large'});input=JSON.parse(raw);}catch{return response(400,{error:'invalid_json'});}
 if(!input||!modes.has(input.mode)||!languages.has(input.lang))return response(400,{error:'invalid_request'});
 // Until durable quotas and user authentication are configured, only a fixed synthetic probe is allowed.
 if(input.mode!=='test'||input.text!==''||Object.keys(input.context||{}).length)return response(403,{error:'synthetic_test_only'});
 if(process.env.ALLOW_PAID_SMOKE_TEST!=='true')return response(503,{error:'paid_test_disabled'});
 const model=process.env.YANDEX_MODEL_URI,folder=process.env.YANDEX_FOLDER_ID,iam=event.requestContext?.identity?.iamToken;
 // Prefer short-lived service account token supplied by Cloud Functions context.
 const token=iam||process.env.YANDEX_IAM_TOKEN;
 if(!model||!folder||!token||!model.startsWith('gpt://'+folder+'/'))return response(503,{error:'upstream_not_configured'});
 try{
  const r=await fetch('https://llm.api.cloud.yandex.net/foundationModels/v1/completion',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','x-folder-id':folder,'x-data-logging-enabled':'false'},body:JSON.stringify({modelUri:model,completionOptions:{stream:false,temperature:0,maxTokens:16},messages:[{role:'system',text:'Reply with exactly OK.'},{role:'user',text:'Synthetic connectivity test.'}]}),signal:AbortSignal.timeout(20000)});
  if(!r.ok)return response(502,{error:'upstream_'+r.status});
  const data=await r.json();const answer=data.result?.alternatives?.[0]?.message?.text;
  return typeof answer==='string'?response(200,{answer:answer.slice(0,200)}):response(502,{error:'invalid_upstream'});
 }catch{return response(502,{error:'upstream_unavailable'});}
};
