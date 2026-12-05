(function(global){
'use strict';
var NP=global.NP, endpoint='', token='', consentKey='np-cloud-ai-consent-v1';
var active=new Set();
function consent(){try{return localStorage.getItem(consentKey)==='yes';}catch(e){return false;}}
function eligible(){return !!(NP.state.profile&&NP.state.profile.age>=18);}
function setConsent(value){if(value&&!eligible())throw Error('adult_test_only');try{if(value)localStorage.setItem(consentKey,'yes');else localStorage.removeItem(consentKey);}catch(e){throw Error('consent_storage_error');}if(!value){active.forEach(function(c){c.abort();});token='';}}
function checkText(text){text=String(text||'').trim();if(text.length>600)throw Error('text_too_long');if(/https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s()-]*){10,}|(?:пароль|паспорт|снилс|password|passport|api[_ -]?key)/i.test(text))throw Error('possible_personal_data');return text;}
function aggregate(period){var s=NP.aiInsights.summary(period);return {days:s.days,total:s.total,done:s.done,measured:s.measured,measuredOverruns:s.measuredOverruns,categories:s.categories};}
function context(){var tasks=NP.state.tasks.filter(function(t){return t.status!=='done';}).slice(0,20).map(function(t,i){return {id:i+1,category:['school','homework','exam','rest','other'].includes(t.cat)?t.cat:'other',start:NP.fmt(t.start),end:NP.fmt(t.end)};});return {now:NP.fmt(NP.nowMin()),bed:NP.fmt(NP.bedtime()),tasks:tasks,statistics:aggregate(7)};}
async function request(mode,text,options){
 if(!eligible()||!consent())throw Error('cloud_consent_required');
 if(!endpoint||!token)throw Error('cloud_not_deployed');
 options=options||{};var payload={mode:mode,text:checkText(text),lang:NP.i18n.lang,context:mode==='test'?{}:context()};
 if(mode==='report')payload.context={statistics:aggregate(options.period||7)};
 if(options.signal&&options.signal.aborted)throw Error('aborted');
 var ctl=new AbortController(),cancel=function(){ctl.abort();};active.add(ctl);var timer=setTimeout(cancel,45000);
 if(options.signal)options.signal.addEventListener('abort',cancel,{once:true});
 try{var r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',redirect:'error',signal:ctl.signal});if(!r.ok)throw Error('cloud_http_'+r.status);var j=await r.json();if(typeof j.answer!=='string'||j.answer.length>12000)throw Error('invalid_cloud_response');return j.answer;}
 finally{clearTimeout(timer);active.delete(ctl);if(options.signal)options.signal.removeEventListener('abort',cancel);}
}
NP.aiProvider={
 consent:consent,setConsent:setConsent,eligible:eligible,
 available:function(){return !!(endpoint&&token&&consent()&&eligible());},
 // Deployment configuration is intentionally empty until verified authentication exists.
 configure:function(url,session){var u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)throw Error('invalid_endpoint');endpoint=u.href;token=String(session||'');},
 generate:function(text,options){return request('chat',text,options);},
 chat:function(text,options){return request('chat',text,options);},
 report:function(period){return request('report','', {period:period});},
 test:function(options){return request('test','',options);},
 plan:function(text,options){return request('plan',text,options).then(function(raw){var data=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));if(!data||!Array.isArray(data.tasks))throw Error('bad_json');return NP.aiClean(data);});},
 model:{id:'Alice AI LLM Flash'},cloudEnabled:false
};
})(window);
