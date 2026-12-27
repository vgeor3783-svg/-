import {accountBilling} from '../../../web/billing.mjs';
// Supabase Auth is the only identity store. No passwords, refresh tokens or privileged key.
const COOKIE='__Host-np_session';
const safeHeaders={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
function reply(status,data,cookie){return new Response(JSON.stringify(data),{status,headers:{...safeHeaders,...(cookie?{'Set-Cookie':cookie}:{})}});}
function bad(status,error){return reply(status,{ok:false,error});}
function config(env){if(env.ACCOUNT_ENABLED!=='true'||env.ACCOUNT_LIMITS_READY!=='true'||!['ACCOUNT_GENERAL_LIMIT','ACCOUNT_CODE_LIMIT','ACCOUNT_VERIFY_LIMIT'].every(k=>typeof env[k]?.limit==='function'))return null;const host=String(env.SUPABASE_URL||'').replace(/\/$/,'');const key=String(env.SUPABASE_PUBLISHABLE_KEY||'');if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(host)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return null;return {host,key};}
function tokenFrom(req){const cookies=(req.headers.get('Cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));if(cookies.length!==1)return '';const t=cookies[0].slice(COOKIE.length+1);return t.length<=3500&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(t)?t:'';}
function cookie(token,age){return COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;}
async function json(req){if((req.headers.get('Content-Type')||'').split(';')[0]!=='application/json')throw Error('body');const reader=req.body?.getReader();if(!reader)throw Error('body');let bytes=0,parts=[];for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>4096){await reader.cancel();throw Error('size');}parts.push(value);}const all=new Uint8Array(bytes);let n=0;for(const p of parts){all.set(p,n);n+=p.length;}const o=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));if(!o||Array.isArray(o)||typeof o!=='object')throw Error('body');return o;}
async function auth(c,path,method='GET',body,token){const res=await fetch(c.host+'/auth/v1/'+path,{method,headers:{apikey:c.key,Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error'});let d={};try{d=await res.json();}catch{}return {status:res.status,ok:res.ok,data:d};}
async function allowedByLimit(binding,key){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 const result=await binding.limit({key:'np-account-v1:'+hash});return result?.success===true;
}
function validEmail(email){return typeof email==='string'&&email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);}
function publicUser(c,u){const email=String(u?.email||'').toLowerCase();if(!u?.id||u.is_anonymous===true||!u.email_confirmed_at||!validEmail(email))return null;return {email,name:typeof u.user_metadata?.np_display_name==='string'?u.user_metadata.np_display_name.slice(0,60):''};}
export async function onRequest({request:req,env}){
 const url=new URL(req.url),c=config(env),route=url.pathname.replace(/^\/api\/account\//,'');
 if(url.protocol!=='https:'||!c)return bad(503,'Сервис аккаунтов пока не подключён.');
 if(!['session','request-code','verify-code','profile','logout','billing-status','billing-checkout','billing-cancel','billing-refresh'].includes(route))return bad(404,'Не найдено.');
 const expected=['session','billing-status'].includes(route)?'GET':'POST';
 if(req.method!==expected)return bad(405,'Метод недоступен.');
 if(expected==='POST'&&(req.headers.get('Origin')!==url.origin||(req.headers.get('Sec-Fetch-Site')&&req.headers.get('Sec-Fetch-Site')!=='same-origin')))return bad(403,'Недопустимый источник запроса.');
 try{
  const ip=req.headers.get('CF-Connecting-IP');
  if(!ip||ip.length>64)return bad(503,'Сервис аккаунтов временно недоступен.');
  if(!await allowedByLimit(env.ACCOUNT_GENERAL_LIMIT,ip))return bad(429,'Слишком много запросов. Попробуй позже.');
  let body=null;
  if(expected==='POST'){try{body=await json(req);}catch{return bad(400,'Некорректный запрос.');}}
  if(route==='request-code'||route==='verify-code'){
   const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
   if(body.consent!==true)return bad(400,'Требуется согласие на участие в тесте.');
   if(!await allowedByLimit(route==='request-code'?env.ACCOUNT_CODE_LIMIT:env.ACCOUNT_VERIFY_LIMIT,email.slice(0,254)))return bad(429,'Слишком много попыток. Попробуй позже.');
   if(route==='request-code'){
    if(!validEmail(email))return bad(400,'Проверь адрес почты.');
    {
     const result=await auth(c,'otp','POST',{email,create_user:true});
     if(result.status===429)return bad(429,'Слишком много запросов. Попробуй позже.');
     if(!result.ok)return bad(503,'Не удалось запросить код. Попробуй позже.');
    }
    return reply(200,{ok:true});
   }
   if(!validEmail(email)||typeof body.token!=='string'||!/^\d{6}$/.test(body.token))return bad(401,'Код недействителен или истёк.');
   const v=await auth(c,'verify','POST',{email,token:body.token,type:'email'});
   if(v.status===429)return bad(429,'Слишком много попыток. Попробуй позже.');
   if(v.status>=500)return bad(503,'Сервис авторизации временно недоступен.');
   const u=publicUser(c,v.data.user),t=v.data.access_token,expires=Number(v.data.expires_in);
   if(!v.ok||!u||u.email!==email||typeof t!=='string'||t.length>3500||!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(t)||!Number.isFinite(expires)||expires<=0)return bad(401,'Код недействителен или истёк.');
   return reply(200,{ok:true,user:u},cookie(t,Math.min(3600,Math.floor(expires))));
  }
  const token=tokenFrom(req);
  if(route==='logout'){if(token){try{await auth(c,'logout?scope=local','POST',{},token);}catch{}}return reply(200,{ok:true},cookie('',0));}
  if(!token)return route==='session'?reply(200,{ok:true,user:null}):bad(401,'Войди снова.');
  const checked=await auth(c,'user','GET',undefined,token);if(checked.status>=500||checked.status===429)return bad(503,'Сервис авторизации временно недоступен.');const user=checked.ok?publicUser(c,checked.data):null;
  if(!user)return reply(route==='session'?200:401,{ok:route==='session',user:null,error:'Войди снова.'},cookie('',0));
  if(route==='session')return reply(200,{ok:true,user});
  if(route.startsWith('billing-')){const b=await accountBilling(env,url.origin,checked.data.id,route,body);return reply(b.status,b.data);}
  if(typeof body.name!=='string'||body.name.trim().length>60||/[\u0000-\u001f\u007f]/.test(body.name))return bad(400,'Проверь имя.');
  const updated=await auth(c,'user','PUT',{data:{np_display_name:body.name.trim()}},token),next=updated.ok?publicUser(c,updated.data):null;
  return next?reply(200,{ok:true,user:next}):bad(502,'Не удалось сохранить профиль.');
 }catch{return bad(503,'Запрос не выполнен. Попробуй ещё раз.');}
}