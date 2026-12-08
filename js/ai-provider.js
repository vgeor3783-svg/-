(function(w){
'use strict';
var NP=w.NP,pending=null,serial=0;
function available(){try{return !!(w.NPQwen&&w.NPQwen.ready());}catch(e){return false;}}
function cancel(reason){if(!pending)return;var p=pending;pending=null;p.clean();try{w.NPQwen.cancel();}catch(e){}p.reject(Error(typeof reason==='string'?reason:'Отменено пользователем'));}
w.__npQwenProgress=function(id,stage,done,total){if(!pending||pending.id!==id)return;pending.touch();if(pending.onProgress)pending.onProgress({stage:stage,done:done,total:total});};
w.__npQwenResult=function(id,value,error){if(!pending||pending.id!==id)return;var p=pending;pending=null;p.clean();if(error)p.reject(Error(error));else p.resolve(value);};
function generate(prompt,opts){
 opts=opts||{};if(!available()||pending)return Promise.reject(Error('Qwen недоступна или занята'));
 return new Promise(function(resolve,reject){
  var id=String(++serial),sig=opts.signal;if(sig&&sig.aborted){reject(Error('Отменено'));return;}
  var timer, deadline=setTimeout(function(){cancel('Превышено общее время генерации');},240000);
  function touch(){clearTimeout(timer);timer=setTimeout(function(){cancel('Qwen не сообщает прогресс более 90 секунд');},90000);}
  var clean=function(){clearTimeout(timer);clearTimeout(deadline);if(sig)sig.removeEventListener('abort',cancel);};
  pending={id:id,resolve:resolve,reject:reject,clean:clean,touch:touch,onProgress:opts.onProgress};touch();
  if(sig)sig.addEventListener('abort',cancel,{once:true});
  try{w.NPQwen.generate(id,prompt);}catch(e){pending=null;clean();reject(e);}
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
function gaps(){var cursor=NP.nowMin(),end=limit(),out=[];NP.sorted(NP.state.tasks.filter(function(t){return t.status!=='done'&&t.end>cursor;})).forEach(function(t){if(cursor<end&&t.start>cursor)out.push([cursor,Math.min(end,t.start)]);cursor=Math.max(cursor,t.end);});if(cursor<end)out.push([cursor,end]);return out;}
function readOnly(q){
 if(/завтра|на следующ|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье/.test(q))return null;
 if(/^(когда|во сколько|найди|покажи|есть ли|сколько)/.test(q)&&/свобод|окно/.test(q)&&!/добав|перенес|запланир|недел/.test(q)){var g=gaps();return g.length?'Свободные промежутки сегодня: '+g.map(function(x){return NP.fmt(x[0])+'–'+NP.fmt(x[1]);}).join(', ')+'.':'До отбоя свободных промежутков нет.';}
 return null;
}
function context(q){var data={now:NP.fmt(NP.nowMin()),bed:NP.fmt(limit()%1440)};if(/привет|что ты умеешь|кто ты|как дела/.test(q)&&q.length<45&&!/задач|план|расписан/.test(q))return {};var tasks=NP.sorted(NP.state.tasks.filter(function(t){return t.status!=='done'&&t.end>NP.nowMin();}));data.tasks=tasks.slice(0,24).map(function(t){return [t.id,title(t).slice(0,45),NP.fmt(t.start),NP.fmt(t.end),t.cat];});data.free=gaps().slice(0,12).map(function(g){return [NP.fmt(g[0]),NP.fmt(g[1])];});if(/экзамен/.test(q))data.exams=NP.examList().slice(0,5);if(/недел|истори|успева|опаздыва|привыч/.test(q))data.week=NP.weekStats().map(function(d){return [d.done,d.total];});return data;}
function parsed(s){return JSON.parse(s.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));}
async function respond(text,opts){
 opts=opts||{};var q=norm(text),answer=readOnly(q);
 if(answer!==null)return {answer:answer,source:'local'};
 if(/(анализ|проанализируй|отчет|статистика)/.test(q)&&/недел|7 дней/.test(q))return {answer:await report(7),source:'local'};
 if(/удали|отмени|отметь.*готов|завтра|на следующую неделю|скан|фото/.test(q))return {answer:'В этой версии могу менять только сегодняшние задачи: добавлять и переносить. Удаление, сканы и изменение других дней пока не подключены.',source:'local'};
 var base=snapshot();
 try{
  var simple=/^(привет|здравствуй|что ты умеешь|кто ты|как дела)[!?.\s]*$/i.test(q);
  var prompt=simple?'Ты НеОпоздай, помощник по расписанию и задачам. Кратко ответь на русском. JSON {"answer":"текст","actions":[]}. Запрос: '+text:
  'Ты НеОпоздай. Кратко отвечай по-русски. JSON {"answer":"текст","actions":[]}. Для добавления дела actions=[{"type":"add","title":"Физика","cat":"homework","start":"16:00","end":"16:40"}], для переноса [{"type":"move","id":"id задачи","start":"18:00","end":"18:40"}]. Только сегодня, без пересечений, сохраняй длительность. Не меняй школу, экзамены, начатые дела. cat: homework,exam,rest,other. Для вопроса actions=[]. Данные tasks=[id,название,начало,конец,категория]: '+JSON.stringify(context(q))+'\nПоследний диалог: '+JSON.stringify((opts.history||[]).slice(-2).map(function(x){return [x.role,String(x.text).slice(0,160)];}))+'\nЗапрос: '+text;
  var raw=parsed(await generate(prompt.replace(/<\|[^>]*\|>/g,''),opts));
  if(!raw||typeof raw.answer!=='string'||!raw.answer.trim()||!Array.isArray(raw.actions))throw Error('Неверный формат');
  if(snapshot()!==base)throw Error('Расписание изменилось');
  if(!raw.actions.length)return {answer:raw.answer.slice(0,1200),source:'qwen'};
  if(!/добав|перенес|перенос|сдвин|освободи|запланир|поставь|состав|распредел|распланир|оптимизир|планируй/.test(q))return {answer:'Модель предложила изменение без явной команды. Расписание оставлено без изменений.',source:'local'};
  var p=propose(raw.actions);
  return {answer:raw.answer.slice(0,1200),source:'qwen',proposal:p};
 }catch(e){
  if(opts.signal&&opts.signal.aborted)throw e;
  // Never run the additive planner as fallback for arbitrary questions or move requests.
  if(/^(добавь|запланируй|поставь|распланир(?:уй|овать)|составь)/.test(q)&&!/перенес|сдвин|освободи|завтра|недел|удали/.test(q)&&snapshot()===base){
   try{var r=NP.localPlan(text.replace(/^(?:добавь|запланируй|поставь|распланир(?:уй|овать)|составь)\s+(?:(?:мне\s+)?(?:день|план)(?:\s+на\s+сегодня)?\s*[:.,-]?\s*)?/i,''));var skipped=r.tasks.filter(function(t){return t.start<NP.nowMin()||t.cat==='school';});var acts=r.tasks.filter(function(t){return t.start>=NP.nowMin()&&t.cat!=='school';}).map(function(t){return {type:'add',title:t.title,cat:t.cat,start:NP.fmt(t.start),end:NP.fmt(t.end)};});return {answer:'Qwen не вернула проверяемый ответ. Локальный алгоритм нашёл вариант. '+(r.note||'')+(skipped.length?' Прошедшие и школьные блоки не изменены.':''),source:'local',proposal:propose(acts)};}catch(ignore){}
  }
  return {answer:'Не удалось найти проверяемое решение: '+String(e.message||e).slice(0,180)+'. Расписание не изменено.',source:'local'};
 }
}
NP.aiProvider={available:available,respond:respond,apply:apply,propose:propose,report:report,generate:generate,chat:async function(t,o){return (await respond(t,o)).answer;},test:async function(o){return (await generate('Верни только JSON {"answer":"Qwen работает","actions":[]}',o)).slice(0,500);},consent:function(){return false;},eligible:function(){return false;},setConsent:function(){cancel();},model:{id:'Qwen3 0.6B'},cloudEnabled:false};
})(window);
