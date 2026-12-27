import assert from 'node:assert/strict';
import fs from 'node:fs';
import {accountBilling,billingWebhook,billingScheduled} from '../web/billing.mjs';
import {onRequest} from '../functions/api/account/[[path]].js';
const origin='https://neopozdai-pro-test.example.workers.dev',uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
orderId='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',payId='cccccccc-cccc-4ccc-8ccc-cccccccccccc',
methodId='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const allow={limit:async()=>({success:true})};
const env={PRO_PAYMENT_MODE:'test',PRO_TEST_ORIGIN:origin,SUPABASE_URL:'https://test-db.supabase.co',
 SUPABASE_BILLING_SECRET:'sb_secret_mock',YOO_TEST_SHOP_ID:'123456',YOO_TEST_SECRET:'test_mock',
 PRO_WEBHOOK_TOKEN:'a'.repeat(64),ACCOUNT_ENABLED:'true',ACCOUNT_LIMITS_READY:'true',
 SUPABASE_PUBLISHABLE_KEY:'sb_publishable_mock',ACCOUNT_GENERAL_LIMIT:allow,ACCOUNT_CODE_LIMIT:allow,ACCOUNT_VERIFY_LIMIT:allow};
const initial={id:orderId,user_id:uid,plan:'month',amount:149,kind:'initial',state:'creating',provider_id:null};
const pending={id:payId,status:'pending',paid:false,test:true,amount:{value:'149.00',currency:'RUB'},
 metadata:{np_order:orderId},recipient:{account_id:'123456'},confirmation:{confirmation_url:'https://yookassa.ru/test'}};
let o={...initial},p={...pending},calls=[],finalized=0;
let state={active:false,auto_renew:false,valid_until:null,plan:null,amount:null,pending:null,order_id:null};
let mockDue=[],dispatchError=false;
globalThis.fetch=async (url,opts)=>{
 const b=opts.body?JSON.parse(opts.body):null;calls.push({url,opts,b});
 if(url.endsWith('/auth/v1/user'))return Response.json({id:uid,email:'test@example.com',email_confirmed_at:'2026-12-27'});
 const name=url.split('/').at(-1);
 switch(name){
  case 'np_pro_state':return Response.json(state);
  case 'np_pro_start':assert.equal(b.p_user,uid);assert.equal(b.p_amount,149);assert.equal(b.p_consent,'test-recurring-v1');return Response.json(o);
  case 'np_pro_dispatch':return Response.json(dispatchError?{error:'manual'}:o);
  case 'np_pro_get_order':return Response.json(o);
  case 'np_pro_finalize':
   assert.equal(b.p_order,orderId);assert.equal(b.p_provider,payId);
   if(o.state!=='succeeded'&&b.p_state==='succeeded'){finalized++;state={...state,active:true,auto_renew:b.p_saved,valid_until:'2027-01-27T00:00:00Z'};}
   o={...o,state:b.p_state,provider_id:payId};return Response.json(o);
  case 'np_pro_stop':state={...state,auto_renew:false};return Response.json(state);
  case 'np_pro_due_orders':return Response.json(mockDue);
  case 'payments':case payId:return Response.json(p);
  default:throw Error(url);
 }
};
const body={plan:'month',amount:149,consent:true,consentVersion:'test-recurring-v1'};
const call=(route,b=body,e=env,site=origin)=>accountBilling(e,site,uid,route,b);
function hook(evt='payment.succeeded',id=payId,url=origin+'/api/billing/webhook/'+env.PRO_WEBHOOK_TOKEN){
 return billingWebhook(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:evt,object:{id,status:'succeeded',paid:true}})}),env);
}
assert.equal((await call('billing-checkout',body,{...env,PRO_PAYMENT_MODE:'live'})).status,503);
assert.equal((await call('billing-checkout',body,{...env,YOO_TEST_SECRET:'live_mock'})).status,503);
assert.equal((await call('billing-checkout',body,{...env,SUPABASE_URL:'https://emlavpalglgxtstugkjb.supabase.co'})).status,503);
assert.equal((await call('billing-checkout',body,env,'https://evil.example')).status,503);
assert.equal((await call('billing-checkout',{...body,amount:1})).status,400);
assert.equal((await call('billing-checkout',{...body,consent:false})).status,400);
assert.equal((await call('billing-checkout',{...body,consentVersion:'old'})).status,400);
assert.equal((await call('billing-checkout',{...body,plan:'constructor'})).status,400);
assert.equal(calls.length,0);
let r=await call('billing-checkout');assert.equal(r.data.confirmation_url,'https://yookassa.ru/test');assert.equal(r.data.state,'pending');
let create=calls.find(c=>c.url==='https://api.yookassa.ru/v3/payments');
assert.equal(create.opts.headers['Idempotence-Key'],orderId);assert.equal(create.b.save_payment_method,true);
assert.equal(create.b.confirmation.return_url,origin+'/pro.html?payment=return');assert.equal(create.b.amount.value,'149.00');
assert.equal(finalized,0);
assert.equal((await hook()).status,200);assert.equal(finalized,0); // forged success: provider says pending
p={...pending,status:'succeeded',paid:true,payment_method:{id:methodId,saved:true}};
assert.equal((await hook('payment.succeeded',payId,origin+'/api/billing/webhook/wrong')).status,404);
const verified=p;
for(const wrong of [{...p,test:false},{...p,amount:{value:'1.00',currency:'RUB'}},{...p,recipient:{account_id:'987'}},{...p,paid:false}]){
 p=wrong;assert.equal((await hook()).status,503);assert.equal(finalized,0);
}
p=verified;assert.equal((await hook()).status,200);assert.equal(finalized,1);
assert.equal((await hook()).status,200);assert.equal(finalized,1);
r=await call('billing-status');assert.equal(r.data.active,true);assert.equal(r.data.auto_renew,true);
assert.doesNotMatch(JSON.stringify(r.data),/sb_secret|test_mock|dddddddd/);
r=await call('billing-cancel');assert.equal(r.data.active,true);assert.equal(r.data.auto_renew,false);
o={...initial,kind:'renewal',method_id:methodId};p=verified;mockDue=[o];calls=[];
assert.deepEqual(await billingScheduled(env),{checked:1,failed:0});
create=calls.find(c=>c.url==='https://api.yookassa.ru/v3/payments');
assert.equal(create.b.payment_method_id,methodId);assert.equal(create.b.confirmation,undefined);assert.equal(create.b.save_payment_method,undefined);
o={...initial};dispatchError=true;calls=[];r=await call('billing-checkout');assert.equal(r.data.state,'manual');assert.ok(!calls.some(c=>c.url.includes('yookassa')));
dispatchError=false;
const req=(headers={},payload=body)=>onRequest({env,request:new Request(origin+'/api/account/billing-checkout',
 {method:'POST',headers:{'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json',Origin:origin,...headers},body:JSON.stringify(payload)})});
assert.equal((await req()).status,401);
assert.equal((await req({Origin:'https://evil.example',Cookie:'__Host-np_session=aaa.bbb.ccc'})).status,403);
assert.equal((await req({Cookie:'__Host-np_session=aaa.bbb.ccc'},{...body,amount:1})).status,400);
const sql=fs.readFileSync('supabase/migrations/202612270001_pro_test.sql','utf8');
assert.match(sql,/enable row level security/g);assert.match(sql,/revoke all[\s\S]+from public,anon,authenticated/);
assert.match(sql,/unique index np_pro_one_open/);assert.match(sql,/23 hours/);
assert.match(sql,/if o.state in \('succeeded','canceled'\) then return/);
assert.match(sql,/where user_id=p_user and kind='renewal' and state='creating' and dispatched_at is null/);
console.log('Pro mocked provider/DB tests: test-only guard, auth, consent, fixed prices, payment redirect, webhook verification, duplicate delivery, cancellation, renewal and ambiguous payment checks passed.');
