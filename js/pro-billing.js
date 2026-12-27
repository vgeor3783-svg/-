(function(){
 'use strict';
 const by=id=>document.getElementById(id),status=by('pro-status'),controls=by('pro-controls'),consent=by('pro-consent');
 const buttons=[...document.querySelectorAll('[data-plan]')],refresh=by('pro-refresh'),cancel=by('pro-cancel');
 let state=null,busy=false;
 const prices={month:149,year:999};
 async function api(route,body){
  const response=await fetch('/api/account/'+route,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
   headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data=await response.json();
  if(!response.ok||!data.ok){const e=Error(data.error||'Сервис оплаты недоступен.');e.code=response.status;throw e;}return data;
 }
 function buttonsState(){
  for(const b of buttons)b.disabled=busy||!state||state.active||state.auto_renew||!consent.checked;
  refresh.disabled=busy;cancel.disabled=busy;
  cancel.hidden=!state||(!state.auto_renew&&!state.pending);
 }
 function show(s){
  if(s.mode!=='test')throw Error('Оплата недоступна.');
  state=s;controls.hidden=false;by('pro-login').hidden=true;
  const period=s.valid_until?new Date(s.valid_until):null;
  status.textContent=s.active?'Тестовый Pro активен до '+(period&&Number.isFinite(period.getTime())?period.toLocaleDateString('ru-RU'):'конца периода')+'. '+(s.auto_renew?'Автопродление включено.':'Автопродление отключено.'):
   s.pending?'Тестовый платёж ожидает подтверждения. Обнови статус или продолжи незавершённую оплату.':'Тестовый Pro не активен.';
  buttonsState();
 }
 async function load(){show(await api('billing-status'));}
 async function task(fn){
  if(busy)return;busy=true;buttonsState();
  try{await fn();}catch(e){status.textContent=e.message||'Не удалось проверить оплату.';if(e.code===401){state=null;controls.hidden=true;by('pro-login').hidden=false;}}finally{busy=false;buttonsState();}
 }
 for(const b of buttons)b.addEventListener('click',()=>task(async()=>{
  if(!state||!consent.checked||state.active||state.auto_renew)return;
  const plan=b.dataset.plan;
  const result=await api('billing-checkout',{plan,amount:prices[plan],consent:true,consentVersion:'test-recurring-v1'});
  consent.checked=false;
  if(result.confirmation_url){
   const u=new URL(result.confirmation_url);
   if(u.protocol!=='https:'||u.username||u.password||u.port||!['yookassa.ru','yoomoney.ru'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d)))throw Error('Недопустимый адрес оплаты.');
   location.assign(u.href);return;
  }
  await load();
  if(result.state==='manual')status.textContent='Не удалось однозначно определить результат. Не создавай повторный платёж; нужна ручная сверка.';
 }));
 consent.addEventListener('change',buttonsState);
 refresh.addEventListener('click',()=>task(async()=>show(await api('billing-refresh',{}))));
 cancel.addEventListener('click',()=>task(async()=>{
  if(!confirm('Отключить автопродление? Текущий оплаченный тестовый период сохранится.'))return;
  consent.checked=false;show(await api('billing-cancel',{}));
 }));
 task(async()=>{try{await load();if(new URLSearchParams(location.search).get('payment')==='return')show(await api('billing-refresh',{}));}
 catch(e){if(e.code===401){status.textContent='Войди, чтобы проверить тестовую подписку.';by('pro-login').hidden=false;}else status.textContent='Тестовая оплата пока недоступна. Реальные платежи отключены.';}});
})();
