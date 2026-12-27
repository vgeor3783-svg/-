import {onRequest} from '../functions/api/account/[[path]].js';
import {billingWebhook,billingScheduled} from './billing.mjs';
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path.startsWith('/api/billing/webhook/'))return billingWebhook(request,env);
  if(path==='/api/account'||path.startsWith('/api/account/'))return onRequest({request,env});
  if(path==='/api'||path.startsWith('/api/'))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff'}});
  return env.ASSETS.fetch(request);
 },
 async scheduled(_event,env,ctx){ctx.waitUntil(billingScheduled(env));}
};