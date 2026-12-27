// Test-mode billing only. Never bundle into public assets.
export const PLANS=Object.freeze({month:149,year:999});
export const CONSENT='test-recurring-v1';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRODUCTION_DB='https://emlavpalglgxtstugkjb.supabase.co';
const error=(status,message)=>({status,data:{ok:false,error:message}});
const success=data=>({status:200,data:{ok:true,...data}});
function config(env,origin){
 const db=String(env.SUPABASE_URL||'').replace(/\/$/,'');
 const site=String(env.PRO_TEST_ORIGIN||'');
 const key=String(env.SUPABASE_BILLING_SECRET||'');
 const shop=String(env.YOO_TEST_SHOP_ID||''),secret=String(env.YOO_TEST_SECRET||'');
 if(env.PRO_PAYMENT_MODE!=='test'||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(db)||db===PRODUCTION_DB||
    !/^https:\/\/neopozdai-pro-test\.[a-z0-9-]+\.workers\.dev$/.test(site)||origin!==site||
    !/^(?:sb_secret_[A-Za-z0-9_-]+|[\w-]+\.[\w-]+\.[\w-]+)$/.test(key)||
    !/^\d{1,15}$/.test(shop)||!/^test_[\w-]+$/.test(secret)||
    !/^[a-f0-9]{64}$/.test(String(env.PRO_WEBHOOK_TOKEN||'')))return null;
 return {db,site,key,shop,secret};
}
async function request(url,options){
 const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('upstream');
 return await r.json();
}
function db(c,fn,body={}){
 return request(c.db+'/rest/v1/rpc/'+fn,{method:'POST',
  headers:{apikey:c.key,...(c.key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+c.key}),'Content-Type':'application/json'},
  body:JSON.stringify(body)});
}
function yoo(c,path,body,id){
 return request('https://api.yookassa.ru/v3/payments'+path,{method:body?'POST':'GET',
  headers:{Authorization:'Basic '+btoa(c.shop+':'+c.secret),Accept:'application/json',
   ...(body?{'Content-Type':'application/json','Idempotence-Key':id}:{})},
  ...(body?{body:JSON.stringify(body)}:{})});
}
const amount=o=>({value:String(o.amount)+'.00',currency:'RUB'});
function verified(c,o,p){
 if(!o||!UUID.test(o.id)||!p||!UUID.test(p.id)||p.test!==true||p.metadata?.np_order!==o.id||
    String(p.recipient?.account_id)!==c.shop||p.amount?.value!==amount(o).value||p.amount?.currency!=='RUB'||
    (o.provider_id&&o.provider_id!==p.id)||!['pending','waiting_for_capture','succeeded','canceled'].includes(p.status)||
    (p.status==='succeeded'&&p.paid!==true)||
    (o.kind==='renewal'&&p.status==='succeeded'&&p.payment_method?.id!==o.method_id))throw Error('unverified');
}
function redirect(p){
 const raw=String(p.confirmation?.confirmation_url||'');
 if(!raw)return null;const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.port||
    !(u.hostname==='yookassa.ru'||u.hostname.endsWith('.yookassa.ru')||u.hostname==='yoomoney.ru'||u.hostname.endsWith('.yoomoney.ru')))throw Error('redirect');
 return u.href;
}
async function finalize(c,o,p){
 verified(c,o,p);
 const state=p.status==='waiting_for_capture'?'pending':p.status;
 const saved=p.payment_method?.saved===true&&UUID.test(p.payment_method?.id||'');
 const result=await db(c,'np_pro_finalize',{p_order:o.id,p_provider:p.id,p_state:state,
  p_method:saved?p.payment_method.id:null,p_saved:saved});
 if(!result||result.error)throw Error('finalize');
 return {state:result.state,confirmation_url:result.state==='pending'&&state==='pending'&&o.kind==='initial'?redirect(p):null};
}
async function processOrder(c,o){
 if(o.provider_id){if(!UUID.test(o.provider_id))throw Error('id');return finalize(c,o,await yoo(c,'/'+o.provider_id));}
 const dispatched=await db(c,'np_pro_dispatch',{p_order:o.id});
 if(!dispatched||dispatched.error)return {state:'manual',confirmation_url:null};
 if(dispatched.provider_id)return finalize(c,dispatched,await yoo(c,'/'+dispatched.provider_id));
 if(dispatched.state!=='creating')return {state:dispatched.state,confirmation_url:null};
 const body={amount:amount(dispatched),capture:true,description:'Неопоздай Pro (тест) '+(dispatched.plan==='month'?'месяц':'год'),
  metadata:{np_order:dispatched.id},
  ...(dispatched.kind==='renewal'?{payment_method_id:dispatched.method_id}:
   {save_payment_method:true,confirmation:{type:'redirect',return_url:c.site+'/pro.html?payment=return'}})};
 return finalize(c,dispatched,await yoo(c,'',body,dispatched.id));
}
function safeState(s){
 if(!s||typeof s.active!=='boolean')throw Error('state');
 return {active:s.active,valid_until:s.valid_until||null,auto_renew:s.auto_renew===true,plan:s.plan||null,
  amount:s.amount||null,pending:s.pending||null};
}
export async function accountBilling(env,origin,userId,route,body){
 const c=config(env,origin);
 if(!c)return error(503,'Тестовая оплата пока не подключена.');
 if(!UUID.test(userId))return error(401,'Войди снова.');
 try{
  if(route==='billing-status')return success({mode:'test',plans:PLANS,consent:CONSENT,...safeState(await db(c,'np_pro_state',{p_user:userId}))});
  if(route==='billing-cancel')return success({mode:'test',...safeState(await db(c,'np_pro_stop',{p_user:userId}))});
  if(route==='billing-checkout'){
   if(!body||typeof body.plan!=='string'||!Object.hasOwn(PLANS,body.plan)||body.consent!==true||body.consentVersion!==CONSENT||
      body.amount!==PLANS[body.plan])return error(400,'Подтверди тестовый тариф и автопродление.');
   const o=await db(c,'np_pro_start',{p_user:userId,p_plan:body.plan,p_amount:PLANS[body.plan],p_consent:CONSENT});
   if(o?.error)return error(409,'Есть активная подписка или незавершённый платёж.');
   if(!o||o.user_id!==userId)throw Error('order');
   return success({mode:'test',...await processOrder(c,o)});
  }
  if(route==='billing-refresh'){
   const s=await db(c,'np_pro_state',{p_user:userId});
   if(s?.order_id){
    const o=await db(c,'np_pro_get_order',{p_order:s.order_id});
    if(!o||o.user_id!==userId)throw Error('order');
    // No implicit creation during refresh; user can resume initial checkout explicitly.
    if(o.provider_id)await processOrder(c,o);
   }
   return success({mode:'test',...safeState(await db(c,'np_pro_state',{p_user:userId}))});
  }
  return error(404,'Не найдено.');
 }catch{return error(503,'Проверка платежа не завершена. Не создавай новый платёж; обнови статус позже.');}
}
function hookResponse(status){return new Response(null,{status,headers:{'Cache-Control':'no-store'}});}
export async function billingWebhook(req,env){
 const url=new URL(req.url),c=config(env,url.origin);
 if(!c||url.pathname!=='/api/billing/webhook/'+env.PRO_WEBHOOK_TOKEN)return hookResponse(404);
 if(req.method!=='POST')return hookResponse(405);
 // Read only a bounded body. The notification itself never grants Pro.
 try{
  const reader=req.body?.getReader();if(!reader)return hookResponse(400);
  const dec=new TextDecoder();let size=0,raw='';
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
   if(size>16384){await reader.cancel();return hookResponse(413);}raw+=dec.decode(value,{stream:true});}
  const msg=JSON.parse(raw+dec.decode());
  if(!['payment.succeeded','payment.canceled'].includes(msg?.event))return hookResponse(200);
  const id=msg.object?.id;if(typeof id!=='string'||!UUID.test(id))return hookResponse(400);
  const p=await yoo(c,'/'+id);
  if(p.id!==id||!UUID.test(p.metadata?.np_order||''))return hookResponse(400);
  const o=await db(c,'np_pro_get_order',{p_order:p.metadata.np_order});
  if(!o)return hookResponse(200);
  await finalize(c,o,p);
  return hookResponse(200);
 }catch{return hookResponse(503);}
}
export async function billingScheduled(env){
 const c=config(env,env.PRO_TEST_ORIGIN);
 if(!c)return {checked:0,failed:0};
 const orders=await db(c,'np_pro_due_orders');
 let checked=0,failed=0;
 for(const o of orders){try{await processOrder(c,o);checked++;}catch{failed++;}}
 return {checked,failed};
}
