(function (w) {
  'use strict';
  var NP = w.NP, serial = 0, pending = null;
  function available() { return !!(w.NPQwen && typeof w.NPQwen.generate === 'function'); }
  function overlaps(a,b) { return a.start < b.end && b.start < a.end; }
  function limit() { var b = NP.bedtime(); return b >= 1080 ? b : 1380; }
  function minute(s) {
    if (typeof s !== 'string' || !/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(s)) throw Error('invalid time');
    return NP.toMin(s);
  }
  // Reject entire proposal rather than silently omitting invalid tasks.
  function validate(raw, fromModel) {
    if (!raw || !Array.isArray(raw.tasks) || !raw.tasks.length || raw.tasks.length > 12) throw Error('invalid tasks');
    var earliest = NP.nowMin(), busy = NP.state.tasks.filter(function(t){return t.status !== 'done';});
    var out = raw.tasks.map(function(t){
      if (!t || typeof t.title !== 'string' || !t.title.trim() || t.title.length > 60) throw Error('invalid title');
      var start = fromModel ? minute(t.start) : t.start, end = fromModel ? minute(t.end) : t.end;
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < earliest || end > limit() || end <= start) throw Error('invalid range');
      if (['homework','exam','rest','other','school'].indexOf(t.cat) < 0) throw Error('invalid category');
      var task = {title:t.title.trim(),start:start,end:end,cat:t.cat};
      if (busy.some(function(b){return overlaps(b,task);})) throw Error('conflict');
      busy.push(task); return task;
    });
    return {tasks:NP.sorted(out),note:typeof raw.note === 'string' ? raw.note.slice(0,240) : ''};
  }
  function readOnly(text) {
    var q = text.toLowerCase().replace(/ё/g,'е');
    if (/^(когда|во сколько|найди|покажи|есть ли|сколько)/.test(q) && /свобод|свободн|окн[оа]/.test(q) && !/завтра|недел|месяц|пятниц|понедельник|вторник|сред[ау]|четверг|суббот|воскрес/.test(q)) {
      var cursor = NP.nowMin(), end = limit(), gaps = [];
      NP.sorted(NP.state.tasks.filter(function(t){return t.status !== 'done' && t.end > cursor;})).forEach(function(t){
        if (t.start > cursor && cursor < end) gaps.push([cursor,Math.min(t.start,end)]);
        cursor = Math.max(cursor,t.end);
      });
      if (cursor < end) gaps.push([cursor,end]);
      var duration = /(\d+)\s*(час|ч\b|мин)/.exec(q);
      var min = duration ? Number(duration[1]) * (/час|^ч$/.test(duration[2]) ? 60 : 1) : 1;
      gaps = gaps.filter(function(g){return g[1]-g[0]>=min;});
      return gaps.length ? 'Свободное время сегодня: ' + gaps.map(function(g){return NP.fmt(g[0])+'–'+NP.fmt(g[1]);}).join(', ') + '.' : 'До отбоя подходящих свободных промежутков нет.';
    }
    if (/^(проанализируй|анализ|статистика|отчет|сколько задач)/.test(q) && /недел|7 дней/.test(q)) {
      var days = NP.weekStats(), known = days.filter(function(d){return d.known;});
      var done=0,total=0; known.forEach(function(d){done+=d.done;total+=d.total;});
      return known.length ? 'За 7 дней: выполнено '+done+' из '+total+' задач'+(total?' ('+Math.round(100*done/total)+'%)':'')+'. Дней с данными: '+known.length+'.':'За последние 7 дней нет записей.';
    }
    if (/^(сколько|что|какие)/.test(q) && /выполнил|не успел|просроч|осталось/.test(q) && !/завтра|недел|месяц/.test(q)) {
      var tasks=NP.state.tasks, done=tasks.filter(function(t){return t.status==='done';}), left=tasks.filter(function(t){return t.status!=='done';}), late=left.filter(function(t){return t.end<=NP.nowMin();});
      return 'Сегодня выполнено '+done.length+' из '+tasks.length+'. Осталось '+left.length+'. Просрочено '+late.length+(late.length?': '+late.map(function(t){return t.title;}).join(', '):'')+'.';
    }
    return null;
  }
  function plan(text) {
    if (!available() || pending) return Promise.reject(Error('offline engine busy'));
    if (/перенес|перенос|сдвинь|удали|отмени|освободи|замени|завтра|на неделю|экспорт|импорт|фото|скан/i.test(text)) return Promise.reject(Error('unsupported action'));
    // Explicit schema, no tool execution; tags in untrusted data are neutralized.
    var prompt=NP.aiPrompt(text).replace(/<\|[^>]*\|>/g,'')+'\nВерни только JSON. Не создавай задачи, которых пользователь не просил.';
    return new Promise(function(resolve,reject){
      var id=String(++serial);
      var timeout=setTimeout(function(){if(pending && pending.id===id){cancel();}},120000);
      pending={id:id,resolve:resolve,reject:reject,timer:timeout};
      try { w.NPQwen.generate(id,prompt); } catch(e){clearTimeout(timeout);pending=null;reject(e);}
    }).then(function(s){
      var parsed=JSON.parse(s.replace(/^\s*<think>[\s\S]*?<\/think>\s*/,'').trim());
      var result=validate(parsed,true);
      result.note='Qwen: план проверен на пересечения. '+result.note;
      return result;
    });
  }
  function cancel(){
    if(!pending)return;
    var p=pending;pending=null;clearTimeout(p.timer);
    try{w.NPQwen.cancel();}catch(e){}
    p.reject(Error('cancelled'));
  }
  w.__npQwenResult=function(id,value,error){
    if(!pending || pending.id!==id)return;
    var p=pending;pending=null;clearTimeout(p.timer);
    if(error)p.reject(Error(error));else p.resolve(value);
  };
  NP.qwen={available:available,plan:plan,cancel:cancel,validate:validate,readOnly:readOnly};
})(window);
