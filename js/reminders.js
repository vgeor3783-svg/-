/* reminders.js: напоминания. Что и когда напомнить, уведомления браузера и файл календаря (.ics).
   Два способа дополняют друг друга: пока приложение открыто, уведомления шлёт оно само;
   когда закрыто, напоминает календарь телефона (файл скачивается один раз). */
(function (global) {
  'use strict';
  var NP = global.NP;
  var R = NP.reminders = {};
  NP.hooks.notify = NP.hooks.notify || function () {};

  var WINDOW = 15;           /* уведомление не опаздывает дольше 15 минут, старое не показываем */
  var FIRED_KEY = 'neopozdai-fired';
  var swReg = null, nativePermission='default', nativeResolve=null, nativeLast='', nativeMinute='';
  function nativeSend(action,data){var a=document.createElement('a');a.href='np-reminder://'+action+(data?'?data='+encodeURIComponent(data):'');document.body.appendChild(a);try{a.click();}finally{a.remove();}}
  global.NPAndroidPermission=function(p){nativePermission=p;nativeLast='';if(nativeResolve){var resolve=nativeResolve;nativeResolve=null;resolve(p);}else{nativeSync();if(NP.hooks.syncStatus)NP.hooks.syncStatus();}};
  function nativeEligible(r,at,now){return at>now||(r.id.indexOf('overdue:')===0&&now-at<3600000);}
  R.nativeEligible=nativeEligible;
  function nativeSync(){
    if(!global.NPAndroidNative)return;
    var s=NP.state, st=s.settings, out=[],today=new Date(),now=Date.now();
    var minute=Math.floor(now/60000)+'|'+today.getTimezoneOffset();
    if(s.profile&&st.notify&&nativePermission==='granted'){
      function add(date,r){var at=new Date(date.getFullYear(),date.getMonth(),date.getDate(),0,Math.max(0,Math.min(1439,r.at))).getTime();if(!nativeEligible(r,at,now))return;var k=NP.dayKey(date)+'|'+r.id,id=0;for(var i=0;i<k.length;i++)id=(Math.imul(id,31)+k.charCodeAt(i))|0;out.push({id:(id>>>1)||1,at:at,title:r.title,body:r.body,overdue:r.id.indexOf('overdue:')===0});}
      R.list().forEach(function(r){add(today,r);});
      var t=NP.i18n.t,fmt=NP.fmt;
      for(var d=1;d<=7;d++){var day=new Date(today);day.setDate(day.getDate()+d);var school=NP.schoolFor(day),bed=NP.bedtime();
        add(day,{id:'wake',at:st.wake,title:t('rem.wake.title'),body:t('rem.wake.body')+(school?t('rem.wake.leave',{time:fmt(school.start-st.travel)}):t('rem.wake.plan'))});
        if(school){var leave=school.start-st.travel;add(day,{id:'leave:'+leave,at:leave-10,title:t('rem.leave.title'),body:t('rem.leave.body',{time:fmt(leave)})});}
        if(bed>=1080){add(day,{id:'evening',at:bed-30,title:t('rem.evening.title'),body:t('rem.evening.body',{bed:fmt(bed)})});add(day,{id:'bed',at:bed,title:t('rem.bed.title'),body:t('rem.bed.body')});}
      }
    }
    var json=JSON.stringify(out.slice(0,300));
    if(json!==nativeLast){
      // A synchronous bridge failure must not block saving the planner or suppress the next retry.
      try{nativeSend('schedule',json);}catch(e){nativeMinute='';return;}
      nativeLast=json;
    }
    nativeMinute=minute;
  }
  R.nativeSync=nativeSync;

  /* ---------- что напоминать сегодня ---------- */
  R.list = function () {
    var s = NP.state, st = s.settings, out = [];
    if (!s.profile) return out;
    var fmt = NP.fmt, bed = NP.bedtime(), t = NP.i18n.t;
    var pending = NP.sorted(s.tasks).filter(function (x) { return x.status !== 'done'; });
    var school = pending.filter(function (x) { return x.cat === 'school'; })[0];

    out.push({ id: 'wake', at: st.wake, title: t('rem.wake.title'), body: t('rem.wake.body') + (school ? t('rem.wake.leave', { time: fmt(school.start - st.travel) }) : t('rem.wake.plan')) });
    if (school) {
      var leave = school.start - st.travel;
      out.push({ id: 'leave:' + leave, at: leave - 10, title: t('rem.leave.title'), body: t('rem.leave.body', { time: fmt(leave) }) });
    }
    if (bed >= 18 * 60) {
      out.push({ id: 'evening', at: bed - 30, title: t('rem.evening.title'), body: t('rem.evening.body', { bed: fmt(bed) }) });
      out.push({ id: 'bed', at: bed, title: t('rem.bed.title'), body: t('rem.bed.body') });
    }
    if (st.notifyTasks !== false) {
      pending.filter(function (x) { return x.cat !== 'school'; }).forEach(function (x) {
        out.push({ id: 'task:' + x.id + ':' + x.start, at: Math.max(0, x.start - 5), title: NP.taskTitle(x), body: t('rem.task.body', { time: fmt(x.start) }) });
      });
    }
    if(st.notifyTasks!==false){
      pending.forEach(function(x){
        if(x.end<0||x.end>1439)return;
        var lang=NP.i18n.lang,body=lang==='en'?'You have not completed this task yet.':lang==='es'?'Todavía no has terminado esta tarea.':'Ты ещё не завершил задачу.';
        out.push({id:'overdue:'+x.id+':'+x.end,at:x.end,title:NP.taskTitle(x),body:body+' '+fmt(x.end)});
      });
    }
    /* One proactive risk reminder per day, only during waking hours. */
    if(st.notifyTasks!==false && st.smartNotify!==false && NP.aiInsights){
      var risk=NP.aiInsights.risks(),at=Math.max(st.wake+30,Math.min(18*60,bed>=1080?bed-60:18*60));
      if(at>=st.wake&&at<22*60&&(risk.upcomingOverlap||risk.afterBed||risk.overdue>=2)){
        var lang=NP.i18n.lang,body=lang==='en'?'Review overdue tasks, overlaps and bedtime before continuing.':lang==='es'?'Revisa las tareas atrasadas, los cruces y la hora de dormir.':'Проверь просроченные дела, пересечения и время отбоя.';
        out.push({id:'smart-risk',at:at,title:'НеОпоздай · AI',body:body});
      }
    }
    return out.map(function (r) { r.at = Math.max(0, Math.min(1439, r.at)); return r; });
  };

  /* ---------- уведомления браузера ---------- */
  R.supported = function () { return !!global.NPAndroidNative || typeof global.Notification === 'function'; };
  R.permission = function () { return global.NPAndroidNative?nativePermission:(R.supported() ? global.Notification.permission : 'unsupported'); };
  R.status = function () {
    var perm = R.permission();
    return { supported: perm !== 'unsupported', permission: perm, on: !!NP.state.settings.notify && perm === 'granted' };
  };
  /* вызывать прямо из обработчика нажатия: браузер спрашивает разрешение только после действия пользователя */
  R.request = function () {
    if(global.NPAndroidNative)return new Promise(function(resolve){nativeResolve=resolve;nativeSend('request');});
    return new Promise(function (resolve) {
      try {
        var p = global.Notification.requestPermission(resolve);
        if (p && typeof p.then === 'function') p.then(resolve, function () { resolve('denied'); });
      } catch (e) { resolve('denied'); }
    }).then(function (perm) { if (perm === 'granted') registerWorker(); return perm; });
  };

  /* на телефонах (Android) уведомления показывает только service worker; на компьютере хватает и без него */
  function registerWorker() {
    if (swReg || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('sw.js').then(function (reg) { swReg = reg; }, function () {});
  }

  function deliver(r, force) {
    /* страница на экране: достаточно сообщения внутри приложения; на заднем плане нужно системное уведомление */
    if (document.visibilityState === 'visible' && !force) { NP.hooks.notify(r.title, r.body); return; }
    if (R.permission() !== 'granted') return;
    var opts = { body: r.body, tag: 'neopozdai-' + r.id, lang: 'ru' };
    function plain() {
      try { new global.Notification(r.title, opts); } catch (e) { NP.hooks.notify(r.title, r.body); }
    }
    if (swReg && swReg.showNotification) swReg.showNotification(r.title, opts).catch(plain);
    else plain();
  }
  /* разовое сообщение от других частей приложения (например, таймера фокуса) */
  R.say = function (id, title, body) { deliver({ id: id, title: title, body: body }); };
  R.test = function () { if(global.NPAndroidNative){nativeSend('test');return;} deliver({ id: 'test', title: 'НеОпоздай', body: NP.i18n.t('rem.test.body') }, true); };

  function firedLoad() {
    var today = NP.dayKey(new Date());
    try {
      var f = JSON.parse(localStorage.getItem(FIRED_KEY));
      if (f && f.date === today && f.ids) return f;
    } catch (e) {}
    return { date: today, ids: {} };
  }
  function tick(force) {
    if(global.NPAndroidNative){var d=new Date();if(force===true||nativeMinute!==Math.floor(d.getTime()/60000)+'|'+d.getTimezoneOffset())nativeSync();return;}
    var st = NP.state;
    if (!st.profile || !st.settings.notify || R.permission() !== 'granted') return;
    var now = NP.nowMin(), f = firedLoad(), changed = false;
    R.list().forEach(function (r) {
      if (now >= r.at && now < r.at + WINDOW && !f.ids[r.id]) { f.ids[r.id] = 1; changed = true; deliver(r, false); }
    });
    if (changed) { try { localStorage.setItem(FIRED_KEY, JSON.stringify(f)); } catch (e) {} }
  }
  R.tick = function(){tick(true);};
  R.start = function () {
    if (R.permission() === 'granted') registerWorker();
    setInterval(tick, 20000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(true); });
    tick();
  };

  /* ---------- файл календаря (.ics) ---------- */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  /* «плавающее» местное время без пояса: календарь покажет его по часам телефона */
  function local(date, minutes) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minutes);
    return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + 'T' + p2(d.getHours()) + p2(d.getMinutes()) + '00';
  }
  function stamp() {
    var d = new Date();
    return d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()) + 'T' + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + p2(d.getUTCSeconds()) + 'Z';
  }
  function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  /* строка календаря не длиннее 75 байт: длинные переносим, как требует формат */
  function fold(line) {
    var enc = new TextEncoder(), out = '', cur = '', bytes = 0;
    Array.from(line).forEach(function (ch) {
      var n = enc.encode(ch).length;
      if (bytes + n > 73) { out += cur + '\r\n '; cur = ''; bytes = 1; }
      cur += ch; bytes += n;
    });
    return out + cur;
  }

  /* opts: { daily, school, tasks }; вернёт текст файла или null, если выбирать нечего */
  R.buildIcs = function (opts) {
    var s = NP.state, st = s.settings, bed = NP.bedtime(), fmt = NP.fmt, t = NP.i18n.t;
    var today = new Date(), seq = Math.floor(Date.now() / 60000), dtstamp = stamp();
    var events = [];

    function add(e) { events.push(e); }
    if (opts.daily) {
      add({ uid: 'wake', title: 'НеОпоздай: ' + t('ics.wake'), desc: t('ics.wake.desc'), start: st.wake, end: st.wake + 10, rrule: 'FREQ=DAILY', alarm: 'PT0S' });
      if (bed >= 18 * 60) {
        add({ uid: 'evening', title: 'НеОпоздай: ' + t('ics.evening'), desc: t('ics.evening.desc', { bed: fmt(bed) }), start: bed - 30, end: bed - 20, rrule: 'FREQ=DAILY', alarm: 'PT0S' });
        add({ uid: 'bed', title: 'НеОпоздай: ' + t('ics.bed'), desc: t('ics.bed.desc'), start: bed, end: bed + 10, rrule: 'FREQ=DAILY', alarm: 'PT0S' });
      }
    }
    if (opts.school) {
      var tt = s.timetable;
      if (tt && tt.on) {
        /* расписание по дням: своё событие на каждый учебный день, первое повторение приходится на ближайший такой день */
        var codes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
        NP.DAYS_ORDER.forEach(function (wd) {
          var dd = tt.days[wd];
          if (!dd || !dd.on) return;
          var lv = dd.start - st.travel;
          var first = new Date(today); first.setDate(first.getDate() + ((wd - today.getDay() + 7) % 7));
          events.push({ uid: 'school-' + codes[wd], title: 'НеОпоздай: ' + t('ics.school'), desc: t('ics.school.desc', { leave: fmt(lv), start: fmt(dd.start) }), start: lv, end: lv + 10, rrule: 'FREQ=WEEKLY;BYDAY=' + codes[wd], alarm: '-PT10M', on: first });
        });
      } else {
        var leave = st.schoolStart - st.travel;
        add({ uid: 'school', title: 'НеОпоздай: ' + t('ics.school'), desc: t('ics.school.desc', { leave: fmt(leave), start: fmt(st.schoolStart) }), start: leave, end: leave + 10, rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', alarm: '-PT10M' });
      }
    }
    if (opts.tasks) {
      NP.sorted(s.tasks).filter(function (x) { return x.status !== 'done' && x.cat !== 'school'; }).forEach(function (x) {
        add({ uid: 'task-' + NP.dayKey(today) + '-' + x.id, title: 'НеОпоздай: ' + NP.taskTitle(x), desc: t('ics.task.desc'), start: x.start, end: x.end, alarm: '-PT5M' });
      });
    }
    if (!events.length) return null;

    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//НеОпоздай//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:НеОпоздай'];
    events.forEach(function (e) {
      L.push('BEGIN:VEVENT');
      L.push('UID:neopozdai-' + e.uid + '@neopozdai');
      L.push('DTSTAMP:' + dtstamp);
      L.push('SEQUENCE:' + seq);            /* больше прежнего: повторная загрузка обновляет события, а не дублирует */
      L.push('DTSTART:' + local(e.on || today, e.start));
      L.push('DTEND:' + local(e.on || today, e.end));
      if (e.rrule) L.push('RRULE:' + e.rrule);
      L.push('SUMMARY:' + esc(e.title));
      L.push('DESCRIPTION:' + esc(e.desc));
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.title), 'TRIGGER:' + e.alarm, 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  };
})(window);
