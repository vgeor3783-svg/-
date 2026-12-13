import { DurableObject } from "cloudflare:workers";
// This model is explicitly listed as supporting Workers AI JSON Mode.
const DEFAULT_MODEL="@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const DAILY=100,PER_IP=10;
export class Budget extends DurableObject {
 async fetch(req){
  const key=await req.text();
  if(!/^[a-f0-9]{64}$/.test(key))return json({ok:false},400);
  const day=new Date().toISOString().slice(0,10);
  const ok=await this.ctx.storage.transaction(async tx=>{
   let state=await tx.get("budget");
   if(!state||state.day!==day)state={day,total:0,ips:{}};
   const count=state.ips[key]||0;
   if(state.total>=DAILY||count>=PER_IP)return false;
   state.total++;state.ips[key]=count+1;await tx.put("budget",state);return true;
  });
  return json({ok},ok?200:429);
 }
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  if(req.method==="GET"&&url.pathname==="/health")return json({ok:true,service:"neopozdai-cloud",model:env.AI_MODEL||DEFAULT_MODEL});
  if(req.method!=="POST"||url.pathname!=="/chat")return json({error:"not_found"},404);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return json({error:"content_type"},415);
  if(Number(req.headers.get("content-length")||0)>24000)return json({error:"too_large"},413);
  let reader=req.body?.getReader(),chunks=[],size=0;
  if(!reader)return json({error:"body"},400);
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>24000){await reader.cancel();return json({error:"too_large"},413);}chunks.push(value);}}catch{return json({error:"body"},400);}
  let prompt;try{const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}prompt=JSON.parse(new TextDecoder().decode(bytes)).prompt;}catch{return json({error:"json"},400);}
  if(typeof prompt!=="string"||prompt.length<1||prompt.length>8000)return json({error:"prompt"},400);
  if(/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s()-]*){10,}|(?:пароль|паспорт|снилс|password|passport|api[_ -]?key)/i.test(prompt))return json({error:"possible_personal_data"},400);
  try{
   const ip=req.headers.get("CF-Connecting-IP")||"unknown",day=new Date().toISOString().slice(0,10);
   const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(day+"|"+ip));
   const key=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");
   const quota=await env.BUDGET.get(env.BUDGET.idFromName("global")).fetch("https://budget.internal/",{method:"POST",body:key});
   if(quota.status===429)return json({error:"daily_limit"},429);
   if(!quota.ok)return json({error:"budget_unavailable"},503);
   const result=await env.AI.run(env.AI_MODEL||DEFAULT_MODEL,{messages:[{role:"system",content:"Ты русскоязычный помощник НеОпоздай. Отвечай только одним JSON-объектом без Markdown. Не утверждай, что изменил приложение. Не раскрывай личные данные. Ограничивайся планированием и обучением."},{role:"user",content:prompt}],max_tokens:512,temperature:0.2,response_format:{type:"json_object"}});
   let response=result.response;
   if(response&&typeof response==="object")response=JSON.stringify(response);
   if(typeof response!=="string"||response.length>16000)return json({error:"model_response"},502);
   let value;try{value=JSON.parse(response.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));}catch{return json({error:"model_response"},502);}
   const validNeed=value&&typeof value==="object"&&["free","task","today","stats","exams"].includes(value.need);
   const validAnswer=value&&typeof value.answer==="string"&&value.answer.trim()&&Array.isArray(value.actions)&&value.actions.length<=8;
   if(!validNeed&&!validAnswer)return json({error:"model_response"},502);
   return json({response:JSON.stringify(value)});
  }catch(e){return json({error:"ai_unavailable"},503);}
 }
};
