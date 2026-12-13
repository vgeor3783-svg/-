(function(w){
'use strict';
var NP=w.NP,pending=null,serial=0,consentKey='np-gigachat-consent-v1';
function eligible(){return !!(NP.state.profile&&NP.state.profile.age>=18);}
function consent(){try{return eligible()&&w.localStorage.getItem(consentKey)==='yes';}catch(e){return false;}}
function setConsent(value){if(value&&!eligible())throw Error('Закрытая бета 18+');if(value)w.localStorage.setItem(consentKey,'yes');else{w.localStorage.removeItem(consentKey);cancel();}}
function configured(){try{return !!(w.NPCloud&&w.NPCloud.ready());}catch(e){return false;}}
function available(){return configured()&&consent();}
function cancel(reason){if(!pending)return;var p=pending;pending=null;p.clean();try{w.NPCloud.cancel();}catch(e){}p.reject(Error(typeof reason==='string'?reason:'Отменено пользователем'));}
w.__npCloudResult=function(id,value,error){if(!pending||pending.id!==id)return;var p=pending;pending=null;p.clean();if(error)p.reject(Error(error));else p.resolve(value);};
function generate(prompt,opts){
 opts=opts||{};if(!consent())return Promise.reject(Error('Облачный ИИ отключён. Включите его в чате.'));
 if(!configured()||pending)return Promise.reject(Error('Облачный шлюз не настроен или занят'));
 if(prompt.length>8000)return Promise.reject(Error('Слишком большой запрос'));
 if(/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s()-]*){10,}|(?:пароль|паспорт|снилс|password|passport|api[_ -]?key)/i.test(prompt))return Promise.reject(Error('В запросе могут быть личные данные. Уберите их.'));
 return new Promise(function(resolve,reject){
  var id=String(++serial),sig=opts.signal;if(sig&&sig.aborted){reject(Error('Отменено'));return;}
  var timer=setTimeout(function(){cancel('Сервер не ответил вовремя');},45000);
  var clean=function(){clearTimeout(timer);if(sig)sig.removeEventListener('abort',cancel);};
  pending={id:id,resolve:resolve,reject:reject,clean:clean};
  if(sig)sig.addEventListener('abort',cancel,{once:true});
  if(opts.onProgress)opts.onProgress({stage:'cloud',done:0,total:0});
  try{w.NPCloud.generate(id,prompt);}catch(e){pending=null;clean();reject(e);}
 });
}
function norm(s){return String(s||'').toLowerCase().replace(/ё/g,'е');}
function limit(){var b=NP.bedtime();return b>=1080?b:1440;}
function minutes(s){if(typeof s!=='string'||!/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Некорректное время');return NP.toMin(s);}
function title(t){return NP.taskTitle(t);}
function snapshot(){return JSON.stringify([NP.state.date,NP.state.tasks]);}
function overlap(a,b){return a.start<b.end&&b.start<a.end;}
function validate(actions){
 if(!Array.isArray(actions)||!actions.length||actions.length>8)throw Error('Нет допустимых изменений');
 var next=JSON.parse(JSON.stringify(NP.state.tasks)),changes=[],moved=new Set(),now=NP.nowMin();
 actions.forEach(function(a){
  if(!a||!['add','move'].includes(a.type))throw Error('Неподдерживаемое действие');
  var start=minutes(a.start),end=minutes(a.end);
  if(start<now||end<=start||end>limit())throw Error('Время вне сегодняшнего доступного периода');
  if(a.type==='move'){
   var t=next.find(function(x){return x.id===a.id;});
   if(!t||t.cat==='school'||t.cat==='exam'||t.status==='done'||t.start<=now||t.actualStart!=null||moved.has(t.id))throw Error('Эту задачу нельзя перенести');
   if(t.end-t.start!==end-start)throw Error('Длительность задачи не сохранена');
   changes.push({id:t.id,title:title(t),before:{start:t.start,end:t.end},start:start,end:end});
   t.start=start;t.end=end;t.shiftedBy=Math.max(0,(t.shiftedBy||0)+start-changes[changes.length-1].before.start);moved.add(t.id);
  }else{
   if(typeof a.title!=='string'||!a.title.trim()||a.title.length>60||!['homework','exam','rest','other'].includes(a.cat))throw Error('Некорректная задача');
   var id=NP.newId('u');next.push({id:id,title:a.title.trim(),start:start,end:end,cat:a.cat,status:'pending',shiftedBy:0,originalStart:start,originalEnd:end,imgs:[],stages:[],progress:0});
   changes.push({id:id,title:a.title.trim(),start:start,end:end});
  }
 });
 var affected=new Set(changes.map(function(c){return c.id;}));
 next.forEach(function(a,i){if(!affected.has(a.id))return;next.forEach(function(b,j){if(i!==j&&b.status!=='done'&&overlap(a,b))throw Error('Пересечение с задачей «'+title(b)+'»');});});
 return {next:next,changes:changes};
}
function propose(actions){var r=validate(actions);return {base:snapshot(),actions:actions,changes:r.changes};}
function apply(p){if(!p||snapshot()!==p.base)throw Error('Расписание уже изменилось. Нужен новый расчёт.');return validate(p.actions).next;}
function report(days){var s=NP.aiInsights.summary(days||7);return Promise.resolve('За '+s.days+' дней: выполнено '+s.done+' из '+s.total+' задач. '+(s.total?'Доля выполнения — '+Math.round(s.done/s.total*100)+'%. ':'')+'Измеренных задач: '+s.measured+'. Превышений времени: '+s.measuredOverruns+'.');}
function gaps(except){var cursor=NP.nowMin(),end=limit(),out=[];NP.sorted(NP.state.tasks.filter(function(t){return t.status!=='done'&&t.end>cursor&&t.id!==except;})).forEach(function(t){if(cursor<end&&t.start>cursor)out.push([cursor,Math.min(end,t.start)]);cursor=Math.max(cursor,t.end);});if(cursor<end)out.push([cursor,end]);return out;}
function readOnly(q){
 if(/завтра|на следующ|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье/.test(q))return null;
 if(/^(когда|во сколько|найди|покажи|есть ли|сколько)/.test(q)&&/свобод|окно/.test(q)&&!/добав|перенес|запланир|недел/.test(q)){var g=gaps();return g.length?'Свободные промежутки сегодня: '+g.map(function(x){return NP.fmt(x[0])+'–'+NP.fmt(x[1]);}).join(', ')+'.':'До отбоя свободных промежутков нет.';}
 return null;
}
// Read-only tools: never expose the complete state, profile, or raw history.
var TOOL_NAMES={free:'Свободное время',task:'Подходящие задачи',today:'План на сегодня',stats:'Сводная статистика',exams:'Ближайшие экзамены'};
function taskRow(t){return [t.id,title(t).slice(0,45),NP.fmt(t.start),NP.fmt(t.end),t.cat];}
function upcoming(){return NP.sorted(NP.state.tasks.filter(function(t){return t.status!=='done'&&t.end>NP.nowMin();}));}
function words(s){return norm(s).match(/[а-яa-z]{3,}/g)||[];}
function matching(q){var wds=words(q);return upcoming().filter(function(t){return words(title(t)).some(function(w){return wds.some(function(qw){return qw===w||(w.length>=4&&qw.length>=4&&w.slice(0,4)===qw.slice(0,4));});});});}
function slots(except){return gaps(except).slice(0,16).map(function(g){return [NP.fmt(g[0]),NP.fmt(g[1])];});}
function readTool(name,q){
 switch(name){
  case 'free':return {now:NP.fmt(NP.nowMin()),bed:NP.fmt(limit()%1440),slots:slots()};
  case 'task':{
   var matches=matching(q), candidates=matches.slice(0,8);
   return {matches:candidates.map(taskRow),candidates:matches.length?undefined:upcoming().slice(0,16).map(function(t){return [t.id,title(t).slice(0,45)];}),available:matches.length===1?slots(matches[0].id):slots()};
  }
  case 'today':return {now:NP.fmt(NP.nowMin()),bed:NP.fmt(limit()%1440),tasks:upcoming().slice(0,24).map(taskRow),slots:slots()};
  case 'stats':{
   var s=NP.aiInsights.summary(/месяц|30 дней/.test(q)?30:7);
   return {days:s.days,total:s.total,done:s.done,measured:s.measured,overruns:s.measuredOverruns,categories:Object.entries(s.categories||{}).slice(0,6).map(function(e){return [e[0],e[1].count,e[1].measuredCount,e[1].overruns];})};
  }
  case 'exams':return NP.examList().slice(0,8).map(function(e){return [e.subject,e.date,e.left];});
  default:throw Error('Неизвестный инструмент');
 }
}
function selectTools(q){
 q=norm(q);
 if(/перенес|перенос|сдвин|перестав/.test(q))return ['task'];
 if(/распланир|состав.*(?:план|день)|оптимизир|распредел|освободи|план.*сегодня|расписани.*сегодня|что.*сегодня/.test(q))return ['today'];
 if(/добав|запланир|поставь|найди.*время/.test(q))return /экзамен/.test(q)?['free','exams']:['free'];
 if(/экзамен/.test(q))return ['exams'];
 if(/недел|месяц|истори|успева|опаздыва|привыч|продуктив|статистик|отчет|нагрузк/.test(q))return ['stats'];
 if(/когда|во сколько|сколько.*времени/.test(q)&&matching(q).length)return ['task'];
 return [];
}
function getData(names,q){var data={};names.forEach(function(n){data[n]=readTool(n,q);});return data;}
function controlIntent(q){return /открой|покажи|включ|выключ|отключ|установ|поменя|измени|настрой|запуст|останов|начн|начат|заверш|закончи|отметь|удал|сброс|верни|отмен|сохран|назнач|создай|создат|добав|переключ|постав|сдвин|продолж|пауза|приостанов|подготов|закрой|сделал|готов|прогресс|поставь|сделай/.test(q);}
function followControl(q,history){
 if(!history||history.length<2||/^(привет|спасибо|пока|забудь|отмена)/.test(q))return false;
 var user=history[history.length-2],reply=history[history.length-1];
 return user.role==='user'&&reply.role==='assistant'&&controlIntent(norm(user.text))&&(/(?:имя|название|время|дата|данн|уточн|како|каки|что|параметр|расписан)/.test(norm(reply.text)))&&(/имя|название|уроки|школа|^\d|с \d|до \d|^\s*["«]|^\s*(да|нет)\b/.test(q));
}
function buildPrompt(text,q,names,history,allowTool){
 var action=/добав|перенес|перенос|сдвин|освободи|запланир|поставь|состав|распредел|распланир|оптимизир|планируй/.test(q);
 var simple=/^(привет|здравствуй|что ты умеешь|кто ты|как дела)[!?.\s]*$/i.test(q);
 if(simple)return 'Ты НеОпоздай, помощник по расписанию и задачам. Кратко ответь на русском. JSON {"answer":"текст","actions":[]}. Запрос: '+text;
 var p='Ты НеОпоздай. Ответь кратко по-русски, только по данным. JSON {"answer":"текст","actions":[]}.';
 if(action)p+=' Добавить: {"type":"add","title":"Название задачи","cat":"homework","start":"16:00","end":"16:40"}; перенести: {"type":"move","id":"id","start":"18:00","end":"18:40"}. Только сегодня, без пересечений, не меняй школу/экзамены/начатое, сохраняй длительность. cat homework,exam,rest,other.';
 if(allowTool)p+=' Если нужны недостающие данные, вместо ответа верни {"need":"free"}; допустимые need: free (окна), task (совпадающая задача), today (план), stats (статистика), exams (экзамены). Запроси только один инструмент.';
 var follow=followControl(q,history);
 if(NP.appControl&&(controlIntent(q)||follow))p+=NP.appControl.prompt(follow?norm(history[history.length-2].text)+' '+q:q);
 if(names.length)p+='\nДанные (tasks/matches: id,название,начало,конец,категория; slots: начало,конец): '+JSON.stringify(getData(names,q));
 // Only include history for explicit follow-up references, not every request.
 if((follow||/^(а\s|и\s|тогда|еще|её|ее|его|это|так же|давай|перенеси ее|перенеси его)/.test(q))&&history&&history.length)p+='\nПоследние реплики: '+JSON.stringify(history.slice(-2).map(function(x){return [x.role,String(x.text).slice(0,400)];}));
 return p+'\nЗапрос: '+text;
}
function parsed(s){return JSON.parse(s.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));}
async function respond(text,opts){
 opts=opts||{};var q=norm(text),answer=readOnly(q);
 if(answer!==null)return {answer:answer,source:'local'};
 if(/(анализ|проанализируй|отчет|статистика)/.test(q)&&/недел|7 дней/.test(q))return {answer:await report(7),source:'local'};
 if(!NP.appControl&&/удали|отмени|отметь.*готов|завтра|на следующую неделю|скан|фото/.test(q))return {answer:'В этой версии могу менять только сегодняшние задачи: добавлять и переносить. Удаление, сканы и изменение других дней пока не подключены.',source:'local'};
 var base=snapshot();
 try{
  var names=selectTools(q),history=opts.history||[];
  function ask(allowTool){return generate(buildPrompt(text,q,names,history,allowTool).replace(/<\|[^>]*\|>/g,''),opts).then(parsed);}
  // Known intents use a single inference; unclear requests may request one extra tool.
  var raw=await ask(true);
  if(raw&&typeof raw.need==='string'){
   if(!Object.prototype.hasOwnProperty.call(TOOL_NAMES,raw.need)||names.includes(raw.need))throw Error('Неверный запрос данных');
   names=names.concat(raw.need);
   if(snapshot()!==base)throw Error('Расписание изменилось');
   raw=await ask(false);
  }
  var used=names.map(function(n){return TOOL_NAMES[n];});
  if(!raw||typeof raw.answer!=='string'||!raw.answer.trim()||!Array.isArray(raw.actions))throw Error('Неверный формат');
  if(snapshot()!==base)throw Error('Расписание изменилось');
  if(raw.actions.some(function(a){return a&&a.type==='control';})){if(!NP.appControl||!(controlIntent(q)||followControl(q,history))||raw.actions.length!==1)throw Error('Команда приложения не разрешена');return {answer:'Предлагаю выполнить команду. Проверь и подтверди.',source:'cloud',proposal:NP.appControl.propose(raw.actions[0]),dataUsed:used};}
  if(!raw.actions.length)return {answer:raw.answer.slice(0,1200),source:'cloud',dataUsed:used};
  if(!/добав|перенес|перенос|сдвин|освободи|запланир|поставь|состав|распредел|распланир|оптимизир|планируй/.test(q))return {answer:'Модель предложила изменение без явной команды. Расписание оставлено без изменений.',source:'local'};
  var p=propose(raw.actions);
  return {answer:raw.answer.slice(0,1200),source:'cloud',proposal:p,dataUsed:used};
 }catch(e){
  if(opts.signal&&opts.signal.aborted)throw e;
  // Never run the additive planner as fallback for arbitrary questions or move requests.
  if(/^(добавь|запланируй|поставь|распланир(?:уй|овать)|составь)/.test(q)&&!/перенес|сдвин|освободи|завтра|недел|удали/.test(q)&&snapshot()===base){
   try{var r=NP.localPlan(text.replace(/^(?:добавь|запланируй|поставь|распланир(?:уй|овать)|составь)\s+(?:(?:мне\s+)?(?:день|план)(?:\s+на\s+сегодня)?\s*[:.,-]?\s*)?/i,''));var skipped=r.tasks.filter(function(t){return t.start<NP.nowMin()||t.cat==='school';});var acts=r.tasks.filter(function(t){return t.start>=NP.nowMin()&&t.cat!=='school';}).map(function(t){return {type:'add',title:t.title,cat:t.cat,start:NP.fmt(t.start),end:NP.fmt(t.end)};});return {answer:'Облачный ИИ не вернул проверяемый ответ. Локальный алгоритм нашёл вариант. '+(r.note||'')+(skipped.length?' Прошедшие и школьные блоки не изменены.':''),source:'local',proposal:propose(acts)};}catch(ignore){}
  }
  return {answer:'Не удалось найти проверяемое решение: '+String(e.message||e).slice(0,180)+'. Расписание не изменено.',source:'local'};
 }
}
NP.aiProvider={available:available,selectTools:selectTools,respond:respond,apply:apply,propose:propose,report:report,generate:generate,chat:async function(t,o){return (await respond(t,o)).answer;},test:async function(o){return (await generate('Верни только JSON {"answer":"Облачный ИИ работает","actions":[]}',o)).slice(0,500);},consent:consent,eligible:eligible,setConsent:setConsent,configured:configured,model:{id:'GigaChat AI Studio'},cloudEnabled:true};
})(window);
