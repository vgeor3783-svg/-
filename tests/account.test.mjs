import assert from 'node:assert/strict';import fs from 'node:fs';import {onRequest} from '../functions/api/account/[[path]].js';
const origin='https://test.example',env={ACCOUNT_ENABLED:'true',ACCOUNT_LIMITS_READY:'true',SUPABASE_URL:'https://testproject.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',ACCOUNT_INVITES:'person@example.com'};
let calls=[],user={id:'u1',email:'person@example.com',email_confirmed_at:'2026-12-22',user_metadata:{np_display_name:'Test'}};
globalThis.fetch=async (url,options)=>{calls.push({url,options});if(url.endsWith('/verify'))return Response.json({user,access_token:'aaa.bbb.ccc',refresh_token:'not-for-browser',expires_in:3600});if(url.endsWith('/user')){if(options.method==='PUT')user={...user,user_metadata:{np_display_name:JSON.parse(options.body).data.np_display_name}};return Response.json(user);}return Response.json({});};
function req(path,body,options={}){return onRequest({env:options.env||env,request:new Request(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json','Origin':options.origin||origin}),...(options.cookie?{Cookie:options.cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})})});}
let r=await req('session',undefined,{env:{}});assert.equal(r.status,503);assert.equal(calls.length,0);
r=await req('request-code',{email:'person@example.com',consent:true},{origin:'https://evil.example'});assert.equal(r.status,403);
r=await req('request-code',{email:'other@example.com',consent:true});assert.equal(r.status,200);assert.equal(calls.length,0);
r=await req('request-code',{email:'person@example.com',consent:true});assert.equal(JSON.parse(calls.at(-1).options.body).create_user,false);
r=await req('verify-code',{email:'person@example.com',token:'123456',consent:true});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Strict/);assert.doesNotMatch(await r.text(),/aaa\.bbb|not-for-browser/);
r=await req('profile',{name:'No auth'});assert.equal(r.status,401);
r=await req('profile',{name:'New name'},{cookie:'__Host-np_session=aaa.bbb.ccc'});assert.equal((await r.json()).user.name,'New name');
r=await req('logout',{}, {cookie:'__Host-np_session=aaa.bbb.ccc'});assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
for(const p of ['index.html','app.html','pro.html','support.html'])assert.match(fs.readFileSync(p,'utf8'),/href="account.html"/);
assert.match(fs.readFileSync('account.html','utf8'),/account-email-form" hidden/);
console.log('Account fail-closed, invite only, origin, cookies, profile and logout tests passed (mock provider)');