/* ui.js: интерфейс НеОпоздай. Один главный экран со всеми функциями, шторки для решений и настроек.
   Вся логика приходит из core.js через NP, переводы из i18n.js, звуки из fx.js; здесь только показываем и реагируем на нажатия. */
(function () {
  'use strict';
  var NP = window.NP, FX = window.FX;
  var state = NP.state;
  var CATS = NP.CATS, TEMPLATE = NP.TEMPLATE;
  var esc = NP.esc, fmt = NP.fmt, toMin = NP.toMin, nowMin = NP.nowMin;
  var dateLabel = NP.dateLabel, sorted = NP.sorted, dur = NP.dur, taskTitle = NP.taskTitle;
  var buildPlan = NP.buildPlan, planShift = NP.planShift, bedtime = NP.bedtime, pastBed = NP.pastBed;
  var save = NP.save, rollover = NP.rollover;
  var R = NP.reminders;
  var t = NP.i18n.t, te = NP.i18n.te, pl = NP.i18n.pl;

  function newUi() { return { sheet: null, enter: true, pop: null, dayOffset:0, expandedTask:null, exportDays: 30, importData: null, imgTarget: null, cal: { daily: true, school: true, tasks: true } }; }
  var ui = newUi();
  var toastTimer = null;
  function extra(ru,en,es){return NP.i18n.lang==='en'?en:NP.i18n.lang==='es'?es:ru;}
  var legalVersion='2026-12-03-test', legalKey='np-legal-v1', aiPermissionKey='np-ai-permission-v1';
  function readFlag(k){try{return localStorage.getItem(k)===legalVersion;}catch(e){return false;}}
  function writeFlag(k,v){try{if(v)localStorage.setItem(k,legalVersion);else localStorage.removeItem(k);}catch(e){}}
  var legalAccepted=readFlag(legalKey), externalAllowed=false;
  function allowExternal(){return NP.aiProvider.eligible()&&NP.aiProvider.consent();}
  function legalPanel(){
    return '<div class="reg"><h1>'+esc(extra('Правила тестовой версии','Test version terms','Condiciones de prueba'))+'</h1><div class="reg-card glass">'+legalText()+
    '<label><input id="legal-accept" type="checkbox"> '+esc(extra('Принимаю условия лицензии','I accept the license','Acepto la licencia'))+'</label><p><label><input id="privacy-read" type="checkbox"> '+esc(extra('Ознакомился с политикой','I have read the privacy notice','He leído el aviso de privacidad'))+'</label></p><p id="legal-error" class="err"></p><button type="button" class="btn btn-primary btn-block" data-act="acceptLegal">'+esc(extra('Продолжить','Continue','Continuar'))+'</button></div></div>';
  }
  function legalText(){return '<p>'+esc(extra('Тестовый планировщик предоставляется бесплатно для личного использования. Проверяйте расписание и результаты ИИ. Не распространяйте код без разрешения, кроме предусмотренных законом и сторонними лицензиями случаев. Обязательные права пользователя сохраняются.','Free test planner for personal use. Verify schedules and AI output. Do not redistribute code without permission except as allowed by law or third-party licenses. Mandatory user rights remain intact.','Planificador de prueba gratuito para uso personal. Verifica horarios y resultados de IA. No redistribuyas código sin permiso salvo lo permitido por ley o licencias de terceros. Se mantienen los derechos obligatorios.'))+'</p><p>'+esc(extra('Профиль, задачи и расписание хранятся на устройстве; фото — в IndexedDB. QR и экспорт могут содержать личные данные. Внешние сервисы получают запросы, фото или сетевые метаданные при использовании. Не вводите реальные персональные данные. Реквизиты правообладателя и политика для публичного выпуска ещё не утверждены.','Profile, tasks and schedule are stored locally; photos in IndexedDB. QR and exports may contain personal data. External services receive requests, photos or network metadata when used. Do not enter real personal data. Publisher details and public release policy are not finalized.','Perfil, tareas y horario se guardan localmente; fotos en IndexedDB. QR y exportaciones pueden incluir datos personales. Servicios externos reciben solicitudes, fotos o metadatos de red al usarlos. No introduzcas datos personales reales. Los datos del editor y la política pública aún no están aprobados.'))+'</p>';}
  var reportText='',reportBusy=false,reportDays=7,proposal=null;
  var rewardMascots=[{id:'classic',n:0,name:'Claude'},{id:'pixel',n:3,name:'Codex'},{id:'gpt',n:7,name:'ChatGPT'},{id:'orbit',n:14,name:'Gemini'},{id:'spark',n:21,name:'Grok'},{id:'wave',n:30,name:'DeepSeek'},{id:'qwen',n:60,name:'Qwen'},{id:'nova',n:100,name:'Legendary'}];
  function presetsBuilt(){var school=NP.TEMPLATE[0],base=NP.TEMPLATE.map(function(x){return Object.assign({},x,{status:'pending',shiftedBy:0});});function make(id,title,tasks){return {id:id,name:title,tasks:tasks};}return [make('study',extra('Учебный день','Study day','Día de estudio'),base),make('exam',extra('Подготовка к экзаменам','Exam preparation','Preparación de exámenes'),base.map(function(x){return Object.assign({},x,{title:x.cat==='exam'?extra('Подготовка к экзаменам','Exam preparation','Preparación de exámenes'):x.title});})),make('rest',extra('Выходной','Day off','Día libre'),[{id:'r1',title:extra('Отдых','Rest','Descanso'),cat:'rest',start:600,end:720},{id:'r2',title:extra('Личное время','Personal time','Tiempo personal'),cat:'other',start:900,end:1020}])];}
  function presetList(){return presetsBuilt().filter(function(p){return !state.presets.some(function(q){return q.id===p.id;});}).concat(state.presets||[]);}
  function activityBlock(){var x=NP.streak(),by={};x.rows.forEach(function(h){by[h.date]=h;});var cells='';for(var i=83;i>=0;i--){var d=new Date();d.setDate(d.getDate()-i);var k=NP.dayKey(d),h=by[k],n=h&&h.done?Math.min(4,h.done):0;cells+='<span title="'+esc(k+': '+(h?h.done:0))+'" style="aspect-ratio:1;border-radius:3px;background:'+['var(--line, #8883)','#b7e4c7','#74c69d','#40916c','#166534'][n]+'"></span>';}return '<section class="glass" data-tour="beta-activity" style="padding:14px;margin:12px 0"><b>🔥 '+x.current+' · '+esc(extra('дней подряд','day streak','días seguidos'))+'</b><p class="note">'+esc(extra('Рекорд','Record','Récord'))+': '+x.best+'</p><div style="display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,1fr);grid-template-columns:repeat(12,1fr);gap:4px">'+cells+'</div><div class="actions" style="margin-top:10px"><button class="btn btn-ghost" data-act="openPresets">'+esc(extra('Пресеты','Presets','Plantillas'))+'</button><button class="btn btn-ghost" data-act="openReports">'+esc(extra('Отчёты','Reports','Informes'))+'</button><button class="btn btn-ghost" data-act="openRewards">'+esc(extra('Маскоты','Mascots','Mascotas'))+'</button><button class="btn btn-ghost" data-act="openRoutine">'+esc(extra('Календарь','Calendar','Calendario'))+'</button></div></section>';}
  function presetProposal(){var rows=NP.reportRows(30),groups={};rows.forEach(function(h){(h.details||[]).forEach(function(t){if(!t.done||t.cat==='school')return;var k=t.cat+'|'+t.title,g=groups[k]||(groups[k]={n:0,sum:0});var delta=(t.end-t.start)-(t.originalEnd-t.originalStart);g.n++;g.sum+=delta;});});return groups;}
  var alarmDraft=null;
  function alarmDays(){return NP.DAYS_ORDER.filter(function(d){var day=new Date(2024,0,7+d);return state.timetable.on?!!NP.schoolFor(day):d>=1&&d<=5;});}
  function alarmPlan(){
    var days=Array.from(document.querySelectorAll('[data-alarm-day]:checked')).map(function(e){return +e.value;});
    var prep=Number(document.getElementById('alarm-prep').value);
    if(!days.length||!Number.isFinite(prep)||prep<0||prep>180)return null;
    var starts=days.map(function(d){var sf=NP.schoolFor(new Date(2024,0,7+d));return sf?sf.start:null;}).filter(function(x){return x!==null;});
    if(!starts.length)return null;
    return Math.max(0,Math.min.apply(null,starts)-state.settings.travel-prep);
  }
  var examSession=null, examTimer=null;
  function setText(el,value){if(el&&el.textContent!==value)el.textContent=value;}
  function setAttr(el,key,value){if(el&&el.getAttribute(key)!==value)el.setAttribute(key,value);}
  function setStyle(el,key,value){if(el&&el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value);}
  function examRemaining(){return examSession?Math.max(0,Math.ceil((examSession.end?examSession.end-Date.now():examSession.left)/1000)):0;}
  function examDraw(){
    clearTimeout(examTimer);examTimer=null;
    if(!examSession)return;
    var e=document.getElementById('extra-exam-clock'),n=examRemaining();
    if(e&&!document.hidden)setText(e,Math.floor(n/60)+':'+String(n%60).padStart(2,'0'));
    if(examSession.end&&n===0){examSession.end=0;examSession.left=0;FX.play('warn');toast(extra('Время вышло','Time is up','Se acabó el tiempo'),false);}
    if(examSession.end){var left=Math.max(1,examSession.end-Date.now());examTimer=setTimeout(examDraw,e&&!document.hidden?Math.min(1000,left):left);}
  }
  var photoPreview=null;
  function recognizeSchedule(file){toast(extra('Фото не отправляется. Пока введи расписание вручную.','Photos are not uploaded. Enter the schedule manually for now.','No se envían fotos. Introduce el horario manualmente.'),false);}
  var FACES = ['😊', '🙂', '😐', '😕', '😫'];
  var CAT_EMOJI = { school: '🏫', homework: '📘', rest: '🌿', exam: '🎯', other: '✨' };
  var LANG_LABEL = { ru: 'Русский', en: 'English', es: 'Español' };
  /* готовые палитры: оттенок (0–359), остальное считается в CSS */
  /* стили из двух цветов: [фон, акцент] для кружочков в настройках; сами цвета — в style.css */
  var THEME_SW = { acid: ['#0A0A0A', '#B6FF00'], electric: ['#101A46', '#245BFF'], blood: ['#080808', '#C1121F'], rust: ['#24150F', '#C96B27'], blush: ['#292929', '#C88E9B'] };
  var PALETTES = [{ id: 'ocean', h: 215 }, { id: 'violet', h: 262 }, { id: 'rose', h: 335 }, { id: 'sunset', h: 18 }, { id: 'mint', h: 162 }];

  var P = {
    plan: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    checkc: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    bed: '<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.5"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    warn: '<path d="M12 4l10 17H2z"/><path d="M12 10v5M12 18v.5"/>',
    down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    up: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
    send: '<path d="M12 19V6M6 11l6-6 6 6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.5"/>',
    sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
    spark: '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>',
    health: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1-1.7-1-3 0-1.2 1-2 2.2-2H17a4 4 0 0 0 4-4c0-4-4-7-9-7z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    book: '<path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z"/><path d="M5 16a4 4 0 0 1 4-4h10"/>',
    music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4M12 2v3"/>',
    pause: '<path d="M9 6v12M15 6v12"/>',
    play: '<path d="M8 5.5v13l10-6.5z"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
  };
  function I(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>'; }

  /* ---------- цвет: оттенок меняет всю палитру ---------- */
  function hslRgb(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1))); }
    return [f(0), f(8), f(4)];
  }
  function lum(rgb) {
    var c = rgb.map(function (v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) { return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  /* цвет текста на кнопках: белый или тёмный, смотря что читается лучше на обоих концах градиента кнопки
     (для светлых оттенков вроде жёлтого или оранжевого выйдет тёмный) */
  var hueFrame = 0;
  function finishHuePreview() {
    if (hueFrame) { cancelAnimationFrame(hueFrame); hueFrame = 0; }
    document.documentElement.classList.remove('hue-preview');
  }
  function applyTheme() {
    var h = state.settings.hue, root = document.documentElement;
    if(NP.quality)NP.quality.apply();
    if (root.style.getPropertyValue('--h') !== String(h)) root.style.setProperty('--h', h);
    /* стиль из двух цветов: всё берётся из style.css, цвет текста на кнопках задан там же */
    var th = NP.THEMES.indexOf(state.settings.theme) >= 0 ? state.settings.theme : null;
    if (th && root.getAttribute('data-theme') !== th) root.setAttribute('data-theme', th); else if (!th && root.hasAttribute('data-theme')) root.removeAttribute('data-theme');
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      if (!m.dataset.orig) m.dataset.orig = m.content;
      var next = th ? THEME_SW[th][0] : m.dataset.orig;
      if (m.content !== next) m.content = next;
    });
    if (th) { root.style.removeProperty('--on-accent'); return; }
    var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var on = '#0B1020';
    if (!dark) {
      var e1 = lum(hslRgb(h, 82, 45)), e2 = lum(hslRgb(h + 22, 90, 50));
      var white = Math.min(contrast(1, e1), contrast(1, e2));
      var ink = Math.min(contrast(0.0055, e1), contrast(0.0055, e2));
      if (white >= ink) on = '#FFFFFF';
    }
    root.style.setProperty('--on-accent', on);
  }

  /* ---------- изменения, отмена, всплывающие сообщения ---------- */
  function mutate(fn, msg) {
    NP.takeSnapshot();
    fn();
    save();
    render();
    if (msg) toast(msg, true);
  }
  function undo() {
    if (!NP.restoreSnapshot()) return;
    ui.sheet = null;
    save(); render(); toast(t('toast.undone'), false);
  }
  function toast(msg, withUndo) {
    clearTimeout(toastTimer);
    var el = document.getElementById('toast');
    el.innerHTML = '<div class="toast"><span>' + esc(msg) + '</span>' + (withUndo ? '<button type="button" data-act="undo">' + te('common.cancel') + '</button>' : '') + '</div>';
    toastTimer = setTimeout(function () { el.innerHTML = ''; }, 5000);
  }

  /* ---------- состояние поля помощника ---------- */
  var ai = { sample: null, ready: false, checked: false, busy: false, ctl: null, msg: '', draft: '', result: null };
  ai.typing = function () { var a = document.activeElement; return !!a && a.id === 'ai-text'; };

  function aiError(e) {
    var code = e && e.code;
    if (code === 'cancelled') return '';
    if (code === 'not_granted' || code === 'sampling_disabled' || code === 'not_declared' || code === 'capability_disabled' || code === 'capability_removed') { ai.ready = false; return ''; }
    if (code === 'rate_limited') return t('ai.err.rate');
    if (code === 'session_expired') return t('ai.err.session');
    return t('ai.err.claude');
  }

  /* ---------- главный экран: блоки ---------- */
  function greeting() {
    var h = new Date().getHours();
    var key = h < 5 ? 'hi.night' : h < 12 ? 'hi.morning' : h < 18 ? 'hi.day' : 'hi.evening';
    return state.profile.guest?esc(extra('Твой день','Your day','Tu día')):te(key, { name: state.profile.name });
  }

  function ringDot(now){
    var wake=state.settings.wake,span=(((bedtime()-wake)%1440)+1440)%1440||1440;
    var rn=(((now-wake)%1440)+1440)%1440;
    if(rn>span)return null;
    var ang=rn/span*2*Math.PI;
    return {x:(50+42*Math.cos(ang)).toFixed(2),y:(50+42*Math.sin(ang)).toFixed(2)};
  }
  /* кольцо дня: полный круг = от подъёма до отбоя; каждая задача — своя дуга (длина по времени, цвет по типу) */
  function dayRing(tasks, now) {
    var wake = state.settings.wake, bed = bedtime();
    var span = (((bed - wake) % 1440) + 1440) % 1440 || 1440;
    function rel(m) { return (((m - wake) % 1440) + 1440) % 1440; }
    var arcs = '';
    tasks.forEach(function (tk, i) {
      var s = rel(tk.start), e = s + (tk.end - tk.start);
      if (s >= span) return;
      e = Math.min(e, span);
      if (e <= s) return;
      var a = s / span * 100, len = Math.max(0.8, (e - s) / span * 100 - 0.9);
      var cls = 'arc cat-' + tk.cat + (tk.status === 'done' ? ' is-done' : (tk.start <= now && now < tk.end ? ' is-cur' : ''));
      arcs += '<circle data-np-ring-index="' + i + '" class="' + esc(cls) + '" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="' + len.toFixed(2) + ' ' + (100 - len).toFixed(2) +
        '" stroke-dashoffset="' + (-(a + 0.45)).toFixed(2) + '" style="animation-delay:' + (i * 0.07).toFixed(2) + 's"><title>' + esc(fmt(tk.start) + '–' + fmt(tk.end) + ' ' + taskTitle(tk)) + '</title></circle>';
    });
    var dot = '', pos=ringDot(now);
    if(pos)dot='<circle class="now-dot" cx="'+pos.x+'" cy="'+pos.y+'" r="3.6"/>';
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)"><circle class="ring-bg" cx="50" cy="50" r="42"/>' + arcs + dot + '</g></svg>';
  }

  /* "2 ч 5 мин" или "35 мин" */
  function minLabel(m) {
    m = Math.max(0, Math.round(m));
    var h = Math.floor(m / 60), r = m % 60;
    return h ? t('unit.h', { n: h }) + (r ? ' ' + t('unit.min', { n: r }) : '') : t('unit.min', { n: r });
  }
  /* блок «Сейчас»: что идёт в эту минуту (или что дальше) и сколько осталось */
  function nowCard(tasks, now, done) {
    var pending = tasks.filter(function (x) { return x.status !== 'done'; });
    var cur = pending.filter(function (x) { return x.start <= now && now < x.end; })[0];
    var next = pending.filter(function (x) { return x.start > now; })[0];
    var over = pending.filter(function (x) { return x.end <= now; })[0];
    var cat = 'other', title, big = '', pct = 0, sub = '', act = '';
    function nextLine(n) { return '<span>' + (n ? te('now.next', { title: taskTitle(n), time: fmt(n.start) }) : te('now.next.none')) + '</span>'; }
    function doneBtn(tk) { return '<button type="button" class="btn btn-primary" data-act="openDone" data-id="' + esc(tk.id) + '">' + I('check') + te('task.done') + '</button>'; }
    if (!tasks.length) {
      title = te('now.empty');
    } else if (cur) {
      cat = cur.cat; title = esc(taskTitle(cur));
      big = te('now.left', { left: minLabel(cur.end - now) });
      pct = (now - cur.start) / Math.max(1, cur.end - cur.start);
      sub = '<span>' + esc(fmt(cur.start) + '–' + fmt(cur.end)) + '</span>' + nextLine(pending.filter(function (x) { return x.start >= cur.end; })[0]);
      act = doneBtn(cur);
    } else if (over) {
      cat = over.cat; title = esc(taskTitle(over)); big = te('now.over'); pct = 1;
      sub = nextLine(next);
      act = doneBtn(over);
    } else if (next) {
      cat = 'rest'; title = te('now.free');
      big = te('now.left', { left: minLabel(next.start - now) });
      sub = nextLine(next);
    } else {
      cat = 'rest'; title = te('now.alldone');
      sub = '<span>' + te('now.alldone.sub') + '</span>';
    }
    return '<div class="now cat-' + esc(cat) + '"><span class="now-label">' + te('now.label') + '</span><b class="now-title">' + title + '</b>' +
      (big ? '<b class="now-left">' + big + '</b><div class="now-bar" aria-hidden="true"><i style="--p:' + Math.min(1, Math.max(0, pct)).toFixed(3) + '"></i></div>' : '') +
      (sub ? '<div class="now-sub">' + sub + '</div>' : '') +
      '<div class="now-foot"><small>' + te('now.progress', { done: done, total: tasks.length }) + '</small>' + act + '</div></div>';
  }

  function radarData(){return NP.radar.calculate(state.tasks,nowMin(),state.settings.wake,bedtime(),state.settings.travel);}
  function radarTime(m){return m===1440?'24:00':fmt(m);}
  function radarRange(start,end){return radarTime(start)+'–'+radarTime(end);}
  function radarResult(){
    var r=radarData(),minutes=ui.sheet&&ui.sheet.minutes||30,slot=NP.radar.findSlot(r,minutes),span=r.end-r.start;
    var labels={free:extra('Свободное окно','Open slot','Hueco libre'),busy:extra('По плану занято','Scheduled','Programado')};
    var scale=span?'<div class="radar-track" aria-hidden="true">'+r.segments.map(function(seg){return '<i class="'+(seg.free?'radar-free':'radar-busy')+'" style="flex:'+String(seg.end-seg.start)+'" title="'+esc(radarRange(seg.start,seg.end)+' · '+(seg.free?labels.free:labels.busy))+'"></i>';}).join('')+'</div><div class="radar-scale"><span>'+radarTime(r.start)+'</span><span>'+radarTime(r.end)+'</span></div>':'';
    return '<div class="radar-hero"><small>'+esc(extra('По расписанию осталось свободно','Unscheduled time remaining','Tiempo libre restante'))+'</small><strong>'+esc(minLabel(r.free))+'</strong>'+scale+
      '<div class="radar-legend"><span><i class="radar-free"></i>'+esc(labels.free)+'</span><span><i class="radar-busy"></i>'+esc(labels.busy)+'</span></div></div>'+
      '<div class="radar-result-card"><small>'+esc(extra('Ближайшее подходящее окно','Earliest matching slot','Primer hueco adecuado'))+'</small><b>'+esc(slot?radarRange(slot.start,slot.end):extra('Нет подходящего окна','No matching slot','No hay hueco adecuado'))+'</b><span>'+esc(extra('Самое длинное окно','Longest open slot','Hueco más largo')+': '+minLabel(r.longest))+'</span></div>'+
      (r.overdue?'<p class="note radar-warning">'+esc(extra('Просрочено задач: ','Overdue tasks: ','Tareas atrasadas: ')+r.overdue+'. '+extra('Их время нужно выделить отдельно.','Reserve time for them separately.','Reserva tiempo para ellas aparte.'))+'</p>':'')+
      '<div class="radar-capsule"><small>'+esc(extra('Капсула дня','Day capsule','Cápsula del día'))+'</small><b>'+r.done+' / '+r.total+' '+esc(extra('задач выполнено','tasks completed','tareas completadas'))+'</b><label class="sr" for="radar-share-text">'+esc(extra('Итог без названий задач','Summary without task names','Resumen sin nombres de tareas'))+'</label><textarea id="radar-share-text" class="input" rows="2" readonly>'+esc('НеОпоздай · '+r.done+'/'+r.total+' '+extra('задач выполнено','tasks completed','tareas completadas')+' · '+extra('Свободно по плану: ','Unscheduled: ','Libre según el plan: ')+minLabel(r.free))+'</textarea><button type="button" class="btn btn-ghost btn-block" data-act="radarCopy">'+esc(extra('Скопировать итог','Copy summary','Copiar resumen'))+'</button></div>';
  }
  var lastRadarMinute=-1,lastRadarDate='';
  function radarRefresh(force){
    var host=document.getElementById('radar-result');
    if(!host||!ui.sheet||ui.sheet.type!=='radar')return;
    if(!force&&lastRadarMinute===nowMin()&&lastRadarDate===state.date)return;
    lastRadarMinute=nowMin();lastRadarDate=state.date;
    var next=radarResult(),field=document.getElementById('radar-share-text');
    // Do not steal focus or a text selection while the user is copying.
    if(!force&&document.activeElement===field){lastRadarMinute=-1;return;}
    if(host.dataset.markup!==next){host.innerHTML=next;host.dataset.markup=next;}
  }
  function radarSheet(){
    return '<h2>'+esc(extra('Радар времени','Time Radar','Radar de tiempo'))+'</h2><p class="sub">'+esc(extra('Что успеешь сегодня? Найди свободное окно до отбоя или конца суток. Учтена дорога до школы.','What fits today? Find an open slot before bedtime or midnight. School travel is reserved.','¿Qué cabe hoy? Encuentra un hueco hasta la hora de dormir o medianoche. Incluye el viaje a clase.'))+'</p>'+
      '<div class="radar-options" role="group" aria-label="'+esc(extra('Сколько времени нужно','Time needed','Tiempo necesario'))+'">'+[15,30,60].map(function(n){return '<button type="button" class="btn btn-ghost" data-act="radarMinutes" data-n="'+n+'" aria-pressed="'+(ui.sheet.minutes===n)+'">'+esc(minLabel(n))+'</button>';}).join('')+'</div><div id="radar-result">'+radarResult()+'</div><p class="note">'+esc(extra('Это оценка по плану, а не гарантия фактической свободы. Расписание не изменяется.','An estimate from your plan, not a guarantee of actual free time. Your schedule is not changed.','Es una estimación del plan, no una garantía de tiempo libre. No cambia tu horario.'))+'</p>'+closeBtn();
  }

  function heroBlock(tasks) {
    var now = nowMin();
    var done = tasks.filter(function (x) { return x.status === 'done'; }).length;
    var shifted = tasks.filter(function (x) { return x.shiftedBy > 0; }).length;
    var school = tasks.filter(function (x) { return x.cat === 'school' && x.status !== 'done'; })[0];
    var chips = '<span class="pill">' + I('moon').replace('class="ic"', 'class="ic" style="width:13px;height:13px;vertical-align:-2px"') + ' ' + te('chip.bed', { time: fmt(bedtime()) }) + '</span>';
    if (school) chips += '<span class="pill warm">' + te('chip.leave', { time: fmt(school.start - state.settings.travel) }) + '</span>';
    if (shifted) chips += '<span class="pill warm">' + te('chip.shifted', { n: shifted }) + '</span>';
    if(!NP.tour.active())chips+='<button type="button" class="pill radar-entry" data-act="openRadar">'+I('target')+' '+esc(extra('Радар времени','Time Radar','Radar de tiempo'))+'</button>';
    /* во время обучения всегда показываем кольцо: подсказки рассказывают про него */
    var view = NP.tour.active()?'ring':state.settings.homeView;
    function vbtn(v, icon) {
      return '<button type="button" class="vs' + (view === v ? ' on' : '') + '" data-act="setView" data-view="' + v + '" aria-pressed="' + (view === v) + '" aria-label="' + esc(t('view.' + v)) + '">' + I(icon) + '</button>';
    }
    return '<section class="hero glass studio-hero" data-tour="ring"><div class="hero-top"><div style="min-width:0"><h1>' + greeting() + '</h1><div class="date">' + esc(dateLabel(new Date())) + '</div></div>' +
      '<div class="view-switch">'+vbtn('ring','clock')+vbtn('now','plan')+'</div></div>' +
      '<div class="studio-bento '+(view==='now'?'studio-now':'')+'">'+
      (view === 'now' ? nowCard(tasks, now, done)
        : '<div class="ring" role="img" aria-label="' + esc(t('ring.aria', { done: done, total: tasks.length })) + '">' + dayRing(tasks, now) +
          '<div class="ring-num">' + done + '/' + tasks.length + '<small>' + te('ring.done') + '</small></div></div>') +
      '<div class="studio-metrics"><div class="studio-metric"><small>'+esc(extra('Сейчас','Now','Ahora'))+'</small><b>'+fmt(now)+'</b></div><div class="studio-metric"><small>'+esc(extra('Отбой','Bedtime','Dormir'))+'</small><b>'+fmt(bedtime())+'</b></div><div class="studio-metric"><small>'+esc(extra('Осталось задач','Tasks left','Pendientes'))+'</small><b>'+(tasks.length-done)+'</b></div></div></div>'+ 
      '<div class="hero-chips">' + chips + '</div></section><div class="studio-actions"><button class="studio-action" data-act="openAdd">'+I('plus')+'<b>'+esc(extra('Задача','Task','Tarea'))+'</b></button><button class="studio-action" data-act="openPresets">'+I('plan')+'<b>'+esc(extra('Пресеты','Presets','Plantillas'))+'</b></button><button class="studio-action studio-ai" data-act="betaPage" data-page="ai">'+I('spark')+'<b>'+esc(extra('Спросить ИИ','Ask AI','Preguntar'))+'</b></button></div>';
  }

  function weekBlock() {
    var days = NP.weekStats();
    var doneSum = 0, totalSum = 0;
    days.forEach(function (d) { doneSum += d.done; totalSum += d.total; });
    var bars = days.map(function (d) {
      var p = d.total ? Math.max(8, Math.round(d.done / d.total * 100)) : 0;
      return '<div class="wd' + (d.today ? ' today' : '') + (d.known && d.total ? '' : ' none') + '" title="' + esc(t('week.bar', { date: d.date, done: d.done, total: d.total })) + '">' +
        '<div class="wd-bar"><i style="height:' + p + '%"></i></div><span>' + esc(NP.weekdayShort(d.weekday)) + '</span></div>';
    }).join('');
    return '<section class="week glass" data-tour="week"><div class="week-head"><b>' + te('week.title') + '</b><span>' + (totalSum ? te('week.sum', { done: doneSum, total: totalSum }) : te('week.none')) + '</span></div>' +
      '<div class="week-bars">' + bars + '</div>' +
      '<div class="week-foot"><button type="button" class="btn btn-link" data-act="openJournal">' + I('book').replace('class="ic"', 'class="ic" style="width:15px;height:15px;vertical-align:-3px;margin-right:4px"') + te('journal.open') + '</button></div></section>';
  }

  /* короткий итог вчерашнего дня: виден утром, пока день не начался */
  function ydayBlock() {
    var d = new Date(); d.setDate(d.getDate() - 1);
    var key = NP.dayKey(d), rec = state.history.filter(function (h) { return h.date === key; })[0];
    if (!rec) return '';
    var best = rec.total && rec.done === rec.total;
    return '<section class="yday glass">' + sticker(best ? 'party' : rec.fatigue >= 3 ? 'sleepy' : 'classic') +
      '<div style="min-width:0"><div class="yday-head"><b>' + te('yday.title') + '</b></div><p>' + esc(NP.dayText(rec)) + '</p></div></section>';
  }

  /* аватарка: своё фото или первая буква имени */
  function avatarHtml(big) {
    var a = state.settings.avatar, cls = 'avatar' + (big ? ' big' : '');
    if (a && NP.img.supported) return '<i class="' + cls + ' photo"><img data-img-src="' + esc(a) + '" alt=""></i>';
    return '<i class="' + cls + '">' + esc(state.profile.name.charAt(0).toUpperCase()) + '</i>';
  }
  /* свой фон: картинка под стеклянными карточками вместо цветных пятен */
  var bgRequest=null;
  function applyBg() {
    var el = document.querySelector('.bg'), id = state.settings.bg;
    if (!el) return;
    if (!id || !NP.img.supported) { bgRequest=null;delete el.dataset.npBg;el.classList.remove('has-photo'); el.style.removeProperty('--bg-photo'); return; }
    if(el.dataset.npBg===id&&el.classList.contains('has-photo'))return;
    if(bgRequest&&bgRequest.id===id)return;
    var request={id:id};bgRequest=request;
    NP.img.url(id).then(function (url) {
      if(bgRequest!==request||state.settings.bg!==id)return;
      bgRequest=null;
      if (!url) { dropMissingImage(id); return; }
      el.style.setProperty('--bg-photo', 'url("' + url + '")');
      el.dataset.npBg=id;el.classList.add('has-photo');
    }).catch(function () {if(bgRequest===request)bgRequest=null;});
  }
  /* ---------- встроенный плеер ----------
     Живёт в отдельном блоке #player вне главного экрана: перерисовка экрана его не трогает, музыка не прерывается.
     Свернуть = спрятать плеер по высоте (не display:none, иначе некоторые сервисы ставят паузу). */
  var player = { cat: null, url: null, mini: false };
  function playerSize() {
    var dock = document.getElementById('player');
    document.body.style.setProperty('--player-h', dock.hidden ? '0px' : dock.offsetHeight + 'px');
  }
  function playerLabels() {
    var dock = document.getElementById('player');
    if (dock.hidden || !player.url) return;
    dock.querySelector('.player-title').textContent = t('cat.' + player.cat) + ' · ' + NP.musicService(player.url);
    dock.querySelector('.player-out').setAttribute('aria-label', t('player.open'));
    dock.querySelector('[data-act="playerMin"]').setAttribute('aria-label', t(player.mini ? 'player.expand' : 'player.min'));
    dock.querySelector('[data-act="playerClose"]').setAttribute('aria-label', t('player.close'));
    dock.querySelector('iframe').title = t('player.frame');
  }
  function openPlayer(cat) {
    var url = (state.settings.music || {})[cat], em = url && NP.musicEmbed(url);
    var dock = document.getElementById('player');
    if (!em) return;
    if (player.url !== url) {
      dock.innerHTML = '<div class="player-head"><span class="player-ic">' + I('music') + '</span><b class="player-title"></b>' +
        '<a class="icon-btn player-out" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + I('ext') + '</a>' +
        '<button type="button" class="icon-btn player-min" data-act="playerMin">' + I('chev') + '</button>' +
        '<button type="button" class="icon-btn" data-act="playerClose">' + I('x') + '</button></div>' +
        '<div class="player-frame' + (em.video ? ' video' : '') + '"' + (em.h ? ' style="height:' + em.h + 'px"' : '') + '>' +
        '<iframe src="' + esc(em.src) + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
    }
    player.cat = cat; player.url = url; player.mini = false;
    dock.hidden = false;
    dock.classList.remove('mini');
    document.body.classList.add('has-player');
    playerLabels();
    playerSize();
  }
  function closePlayer() {
    var dock = document.getElementById('player');
    dock.innerHTML = ''; dock.hidden = true;
    player.cat = null; player.url = null; player.mini = false;
    document.body.classList.remove('has-player');
    playerSize();
  }

  /* ---------- таймер фокуса (помидор) ----------
     25 минут работы, 5 минут перерыва, по кругу. Блок #focus живёт вне главного экрана, как плеер.
     Время считается от отметки конца фазы, поэтому таймер не сбивается, если вкладка «спала». */
  var FOCUS_WORK = 25, FOCUS_BREAK = 5;
  var focus = { id: null, title: '', phase: 'work', end: 0, left: 0, paused: false, count: 0, timer: null };
  var focusDeadlineTimer=null;
  function focusSize() {
    var dock = document.getElementById('focus');
    document.body.style.setProperty('--focus-h', dock.hidden ? '0px' : dock.offsetHeight + 10 + 'px');
  }
  function focusMs() { return focus.paused ? focus.left : Math.max(0, focus.end - Date.now()); }
  function focusDraw() {
    var dock = document.getElementById('focus');
    if (!focus.id||document.hidden) return;
    var ms = focusMs(), s = Math.ceil(ms / 1000), total = (focus.phase === 'work' ? FOCUS_WORK : FOCUS_BREAK) * 60000;
    setText(dock.querySelector('.focus-time'),Math.floor(s/60)+':'+String(s%60).padStart(2,'0'));
    setText(dock.querySelector('.focus-phase'),t(focus.phase==='work'?'focus.work':'focus.break')+(focus.count?' · 🍅×'+focus.count:''));
    setText(dock.querySelector('.focus-title'),focus.title);
    var pause=dock.querySelector('[data-act="focusPause"]'), icon=focus.paused?'play':'pause';
    if(pause.dataset.npIcon!==icon){pause.innerHTML=I(icon);pause.dataset.npIcon=icon;}
    setAttr(pause,'aria-label',t(focus.paused?'focus.resume':'focus.pause'));
    setAttr(dock.querySelector('[data-act="focusSkip"]'),'aria-label',t(focus.phase==='work'?'focus.skip.work':'focus.skip.break'));
    setAttr(dock.querySelector('[data-act="focusStop"]'),'aria-label',t('focus.stop'));
    dock.classList.toggle('rest',focus.phase!=='work');
    dock.classList.toggle('paused',focus.paused);
    setStyle(dock,'--focus-p',(1-ms/total).toFixed(4));
  }
  function scheduleFocus(){
    clearInterval(focus.timer);focus.timer=null;
    clearTimeout(focusDeadlineTimer);focusDeadlineTimer=null;
    if(!focus.id||focus.paused)return;
    if(document.hidden){
      focusDeadlineTimer=setTimeout(focusTick,Math.max(1,focus.end-Date.now()));
    }else focus.timer=setInterval(focusTick,1000);
  }
  function focusPhase(phase) {
    focus.phase = phase; focus.paused = false;
    focus.end = Date.now() + (phase === 'work' ? FOCUS_WORK : FOCUS_BREAK) * 60000;
    focusDraw();scheduleFocus();
  }
  /* фаза закончилась: сообщаем (внутри приложения или системным уведомлением) и запускаем следующую */
  function focusNext(silent) {
    if (focus.phase === 'work') {
      focus.count++;
      if (!silent) R.say('focus', t('focus.end.work'), t('focus.end.work.body', { n: FOCUS_BREAK }));
      focusPhase('break');
    } else {
      if (!silent) R.say('focus', t('focus.end.break'), t('focus.end.break.body', { n: FOCUS_WORK }));
      focusPhase('work');
    }
  }
  function focusTick() {
    if (focus.id && !focus.paused && Date.now() >= focus.end) focusNext(false);
    else if(document.hidden){scheduleFocus();}
    else focusDraw();
  }
  function openFocus(tk) {
    var dock = document.getElementById('focus');
    dock.innerHTML = '<span class="focus-bar" aria-hidden="true"></span><span class="focus-ic">' + I('timer') + '</span>' +
      '<div class="focus-main"><small class="focus-phase"></small><b class="focus-title"></b></div><b class="focus-time" role="timer"></b>' +
      '<button type="button" class="icon-btn" data-act="focusPause"></button>' +
      '<button type="button" class="icon-btn" data-act="focusSkip">' + I('next') + '</button>' +
      '<button type="button" class="icon-btn" data-act="focusStop">' + I('x') + '</button>';
    focus.id = tk.id; focus.title = taskTitle(tk); focus.count = 0;
    dock.hidden = false;
    document.body.classList.add('has-focus');
    focusPhase('work');
    focusSize();
  }
  function closeFocus() {
    var dock = document.getElementById('focus');
    clearInterval(focus.timer);
    clearTimeout(focusDeadlineTimer);focusDeadlineTimer=null;
    focus.id = null; focus.timer = null;
    dock.innerHTML = ''; dock.hidden = true;
    document.body.classList.remove('has-focus');
    focusSize();
  }

  /* наклейка с Claude для пустых блоков и праздников */
  function sticker(variant, cls) { return '<span class="sticker">' + NP.mascot(variant, cls) + '</span>'; }

  function shortDate(key) { return NP.dateFromKey(key).toLocaleDateString(NP.i18n.locale, { day: 'numeric', month: 'long' }); }
  function leftText(n) { return n === 0 ? t('exam.left.0') : n === 1 ? t('exam.left.1') : t('exam.left', { n: n }); }
  /* ближайшие экзамены: полный список и добавление в шторке */
  function examBlock() {
    var list = NP.examList().slice(0, 3);
    var h = '<div class="section-title"><span>' + te('sec.exams') + '</span><button type="button" class="btn btn-link" data-act="openExams">' + te(list.length ? 'exam.manage' : 'exam.add') + '</button></div>';
    if (!list.length) return h + '<div class="empty">' + sticker('glasses') + te('exam.none') + '</div>';
    return h + '<div class="card glass">' + list.map(function (e) {
      var soon = e.left <= 3;
      return '<div class="exam-row"><span class="cat-ic" aria-hidden="true" style="--cs:var(--s-exam)">' + CAT_EMOJI.exam + '</span><div class="exam-main"><b>' + esc(e.subject) + '</b><small>' + esc(shortDate(e.date)) + '</small></div>' +
        '<span class="pill' + (soon ? ' warm' : '') + '">' + esc(leftText(e.left)) + '</span></div>';
    }).join('') + '</div>';
  }

  var betaChat=[], betaChatMode=false,streamText='';
  function betaInsightsCard(){if(!NP.aiInsights)return '';var risks=NP.aiInsights.risks(),suggestions=NP.aiInsights.suggestions();return '<section class="card glass pad" data-tour="beta-insights"><h2>'+esc(extra('Персональные рекомендации','Personal suggestions','Sugerencias personales'))+'</h2><p>'+esc(extra('Просрочено','Overdue','Atrasadas'))+': '+risks.overdue+'</p>'+(risks.upcomingOverlap?'<p>'+esc(extra('Есть пересечения задач','Tasks overlap','Hay tareas superpuestas'))+'</p>':'')+(risks.afterBed?'<p>'+esc(extra('План выходит за время сна','Plan exceeds bedtime','El plan supera la hora de dormir'))+'</p>':'')+suggestions.map(function(x){return '<p>'+te('cat.'+x.category)+': '+x.planned+' → '+x.suggested+' min ('+x.samples+' '+esc(extra('измерений','measurements','mediciones'))+')</p>';}).join('')+(!suggestions.length?'<p class="note">'+esc(extra('Нужны дополнительные измерения времени.','More timing measurements are needed.','Se necesitan más mediciones.'))+'</p>':'')+'</section>';}
  var quickPrompts=[
 ['plan', 'Спланируй мой день','Plan my day','Planifica mi día','Create a realistic plan with breaks, respecting school and sleep.'],
 ['chat','Почему я опаздываю?','Why am I late?','¿Por qué llego tarde?','Use recorded overruns and reported reasons; separate hypotheses from facts.'],
 ['chat','Проанализируй мою неделю','Analyze my week','Analiza mi semana','Analyze the last seven days only. Give three observations and two actions.'],
 ['chat','Как повысить продуктивность?','Improve productivity','Mejorar productividad','Suggest three small practical changes based on measured history.'],
 ['chat','Подготовка к экзамену','Exam preparation','Preparar examen','Use upcoming exam dates if available; otherwise ask which subject and date. Suggest study blocks and breaks.'],
 ['chat','Оптимизируй режим сна','Optimize sleep schedule','Optimizar sueño','Respect the recorded bedtime and wake time; avoid medical claims.'],
 ['plan','Перераспредели оставшиеся задачи','Reschedule remaining tasks','Reorganiza tareas pendientes','Propose only unfinished tasks, preserve school and completed tasks, avoid overlaps and bedtime conflicts.'],
 ['chat','Проанализируй мои привычки','Analyze my habits','Analiza mis hábitos','Summarize measured patterns; say when evidence is insufficient.']
 ];
 var quickInstruction='';
 function quickPromptButtons(){return '<div class="beta-quick-prompts"><p class="fine">'+esc(extra('Быстрые запросы','Quick prompts','Consultas rápidas'))+'</p>'+quickPrompts.map(function(x,i){return '<button type="button" class="btn btn-ghost" data-act="aiQuick" data-i="'+i+'" '+(ai.busy?'disabled':'')+'>'+esc(extra(x[1],x[2],x[3]))+'</button>';}).join('')+'</div>';}
  function aiCard() {
    var msg=betaChat.map(function(x,i){
      var proposal=x.proposal, changes=proposal&&proposal.changes||[];
      return '<article class="qchat-msg '+(x.role==='user'?'qchat-user':'qchat-assistant')+'"><b>'+esc(x.role==='user'?'Ты':(x.source==='local'?'Локальный алгоритм':'Облачный ИИ'))+'</b><p>'+esc(x.text)+'</p>'+(x.dataUsed&&x.dataUsed.length?'<small class="fine">Данные: '+esc(x.dataUsed.join(', '))+'</small>':'')+
      (changes.length?'<div class="qchat-changes"><b>Предлагаемые изменения</b>'+changes.map(function(c){return '<div class="qchat-change"><span>'+esc(c.title)+'</span><small>'+(c.detail?esc(c.detail):esc(c.before?fmt(c.before.start)+'–'+fmt(c.before.end)+' → ':'Добавить · ')+fmt(c.start)+'–'+fmt(c.end))+'</small></div>';}).join('')+
      (x.status?'<small>'+esc(x.status)+'</small>':'<button type="button" class="btn btn-primary btn-block" data-act="qChatApply" data-i="'+i+'" '+(ai.busy?'disabled':'')+'>Применить изменения</button><button type="button" class="btn btn-ghost btn-block" data-act="qChatDismiss" data-i="'+i+'">Отклонить</button>')+'</div>':'')+'</article>';
    }).join('');
    return '<section class="composer glass qchat" data-tour="ai"><div class="composer-head"><span class="spark">'+I('spark')+'</span><div><h2>НеОпоздай AI</h2><span class="studio-provider">GIGACHAT / CLOUD.RU</span><p class="lead">'+(NP.aiProvider.available()?'Облачный ИИ включён':NP.aiProvider.configured()?'Облачный ИИ выключен':'Ключ GigaChat не подключён')+'</p></div></div>'+
      '<p class="fine">Облачный ИИ передаёт запрос и нужные части расписания в Cloud.ru Foundation Models. Закрытая бета 18+. Не вводите личные данные.</p><button class="btn btn-primary btn-block" data-act="toggleExternal" '+(ai.busy?'disabled':'')+'>'+(NP.aiProvider.consent()?'Отключить облачный ИИ':NP.aiProvider.configured()?'Подключить облачный ИИ':'Настроить GigaChat')+'</button>'+
      '<div class="qchat-tools"><button type="button" class="btn btn-ghost" data-act="aiDiagnostic" '+(ai.busy?'disabled':'')+'>Тест ИИ</button><button type="button" class="btn btn-ghost" data-act="aiClearChat" '+(ai.busy?'disabled':'')+'>Очистить чат</button></div>'+
      '<div class="qchat-log" id="qchat-log" role="log" aria-live="polite">'+(msg||'<p class="fine">Привет! Найду свободное время, проанализирую неделю, добавлю или перенесу задачи.</p>')+
      (ai.busy?'<div class="qchat-msg qchat-assistant"><b>Облачный ИИ</b><p id="qwen-progress">'+esc(ai.progress||'Подготовка запроса…')+'</p></div>':'')+'</div>'+
      '<div class="qchat-tools"><button type="button" class="btn btn-ghost" data-act="aiQuick" data-i="2" '+(ai.busy?'disabled':'')+'>Анализ недели</button><button type="button" class="btn btn-ghost" data-act="qChatFree" '+(ai.busy?'disabled':'')+'>Свободное время</button></div>'+
      '<div class="bubble"><label class="sr" for="ai-text">Сообщение</label><textarea id="ai-text" rows="2" maxlength="600" placeholder="Например, перенеси физику на 18:00" '+(ai.busy?'disabled':'')+'>'+esc(ai.draft)+'</textarea><button type="button" class="send" data-act="aiGo" aria-label="Отправить" '+(ai.busy?'disabled':'')+'>'+I('send')+'</button></div>'+
      (ai.msg?'<p role="status">'+esc(ai.msg)+'</p>':'')+(ai.busy?'<button class="btn btn-ghost btn-block" data-act="aiStop">Остановить</button>':'')+'</section>';
  }

  function taskCard(tk, now, first) {
    var isDone = tk.status === 'done';
    var current = !isDone && tk.start <= now && now < tk.end;
    var late = !isDone && tk.end <= now;
    var chips = '<span class="chip">' + te('cat.' + (CATS[tk.cat] ? tk.cat : 'other')) + '</span>';
    if (current) chips += '<span class="chip now">' + te('chip.now') + '</span>';
    if (tk.shiftedBy > 0) chips += '<span class="chip shift">' + te('chip.shift', { n: tk.shiftedBy }) + '</span>';
    if (late) chips += '<span class="chip late">' + te('chip.late') + '</span>';
    var imgs = tk.imgs || [];
    var cam = NP.img.supported && imgs.length < 3 ? '<button type="button" class="icon-btn" style="margin-top:-4px" data-act="addImg" data-ref="task" data-id="' + esc(tk.id) + '" aria-label="' + esc(t('img.add.aria')) + '">' + I('image') + '</button>' : '';
    var right = '<span class="task-tools">' + cam + (isDone ? '<span class="done-mark">' + I('checkc') + '</span>' : '') + '</span>';
    var actions;
    if (isDone) {
      actions = '<div class="actions"><button type="button" class="btn btn-link" data-act="undone" data-id="' + esc(tk.id) + '">' + te('task.undone') + '</button></div>';
    } else {
      /* ссылка на плейлист для этого типа задач (настраивается в «Музыке для дел») */
      var song = (state.settings.music || {})[tk.cat];
      actions = '<div class="actions"><button type="button" class="btn btn-primary" data-act="openDone" data-id="' + esc(tk.id) + '">' + I('check') + te('task.done') + '</button>' +
        (tk.cat !== 'school' ? '<button type="button" class="btn btn-warn" data-act="openMore" data-id="' + esc(tk.id) + '">' + te('task.more') + '</button>'
          : '<button type="button" class="btn btn-link" data-act="openTimetable">' + te('tt.link') + '</button>') +
        (tk.cat !== 'school' && tk.cat !== 'rest' ? '<button type="button" class="btn btn-ghost" data-act="focusStart" data-id="' + esc(tk.id) + '" aria-label="' + esc(t('focus.aria')) + '">' + I('timer') + te(focus.id === tk.id ? 'focus.on' : 'focus.btn') + '</button>' : '') +
        (song && NP.musicEmbed(song) ? '<button type="button" class="btn btn-ghost" data-act="playMusic" data-cat="' + esc(tk.cat) + '" aria-label="' + esc(t('music.aria.play', { svc: NP.musicService(song) })) + '">' + I('music') + te(player.url === song ? 'music.playing' : 'music.btn') + '</button>'
          : song ? '<a class="btn btn-ghost" href="' + esc(song) + '" target="_blank" rel="noopener noreferrer" data-act="music" aria-label="' + esc(t('music.aria', { svc: NP.musicService(song) })) + '">' + I('music') + te('music.btn') + '</a>' : '') + '</div>';
    }
    if(!isDone&&tk.actualStart)actions+='<button class="btn btn-ghost btn-block" data-act="taskPauseToggle" data-id="'+esc(tk.id)+'">'+(tk.pausedAt?'Продолжить задачу':'Пауза задачи')+'</button>';
    if(!isDone&&!tk.actualStart)actions+='<button class="btn btn-ghost btn-block" data-act="trackStart" data-id="'+esc(tk.id)+'">'+esc(extra('Начать задачу','Start task','Iniciar tarea'))+'</button>';
    if(!isDone&&tk.cat==='exam')actions+='<button type="button" class="btn btn-ghost btn-block" data-act="extraExam" data-id="'+esc(tk.id)+'">'+esc(extra('Пробный экзамен','Mock exam','Simulacro'))+'</button>';
    /* уроки дня из расписания: список предметов под названием школы */
    var lessons = '';
    if (tk.id === 't1') {
      var sf = NP.schoolFor(new Date());
      if (sf && sf.subjects.length) lessons = '<small class="task-sub">' + esc(sf.subjects.join(' · ')) + '</small>';
    }
    if(tk.category) chips += '<span class="chip">'+esc(tk.category)+'</span>';
    if(!isDone) actions += '<button type="button" class="btn btn-ghost btn-block" data-tour="beta-stages" data-act="betaProgress" data-id="'+esc(tk.id)+'">'+esc(extra('Прогресс и этапы','Progress and stages','Progreso y etapas'))+' · '+Math.round(tk.progress||0)+'%</button>';
    actions += '<button type="button" class="btn btn-ghost task-delete btn-block" data-act="confirmDelete" data-id="'+esc(tk.id)+'">'+I('trash')+esc(extra('Удалить задачу','Delete task','Eliminar tarea'))+'</button>';
    var thumbs = imgs.length ? '<div class="thumbs">' + imgs.map(function (i) {
      return '<button type="button" class="thumb" data-act="openImg" data-ref="task" data-id="' + esc(tk.id) + '" data-img="' + esc(i) + '" aria-label="' + esc(t('img.open')) + '"><img data-img-src="' + esc(i) + '" alt=""></button>';
    }).join('') + '</div>' : '';
    return '<div class="slot"><div class="slot-time">' + fmt(tk.start) + '<span>' + fmt(tk.end) + '</span></div>' +
      '<article class="task glass cat-' + esc(tk.cat) + (isDone ? ' done' : '') + (current ? ' current' : '') + (ui.pop === tk.id ? ' pop' : '') + '"' + (first ? ' data-tour="tasks"' : '') + '>' +
      '<div class="task-top"><span class="cat-ic" aria-hidden="true">' + (CAT_EMOJI[tk.cat] || CAT_EMOJI.other) + '</span><div class="task-title">' + esc(taskTitle(tk)) + lessons + '</div>' + right + '</div>' +
      '<div class="chips">' + chips + '</div>' + thumbs + actions + '</article></div>';
  }

  function dayPicker(){
    var h='<div class="studio-days" role="group" aria-label="Дни недели">';
    for(var i=0;i<7;i++){var d=new Date();d.setDate(d.getDate()+i);h+='<button data-act="selectDay" data-offset="'+i+'" aria-pressed="'+(ui.dayOffset===i)+'"><small>'+esc(i===0?extra('Сегодня','Today','Hoy'):i===1?extra('Завтра','Tomorrow','Mañana'):NP.weekdayLong(d.getDay()).slice(0,3))+'</small><b>'+d.getDate()+'</b></button>';}
    return h+'</div>';
  }
  function compactTask(tk,now,first){
    if(ui.expandedTask===tk.id||NP.tour.active())return '<div class="studio-expanded"><button class="btn btn-ghost btn-block" data-act="taskExpand" data-id="'+esc(tk.id)+'">Свернуть задачу</button>'+taskCard(tk,now,first)+'</div>';
    var status=tk.status==='done'?'Готово':tk.pausedAt?'На паузе':tk.actualStart?'В работе':'';
    return '<article class="compact-task glass cat-'+esc(tk.cat)+'"><button class="compact-open" data-act="taskExpand" data-id="'+esc(tk.id)+'"><span class="compact-time">'+fmt(tk.start)+'<small>'+fmt(tk.end)+'</small></span><span class="compact-title"><b>'+esc(taskTitle(tk))+'</b><small>'+esc(status||t('cat.'+tk.cat))+' · '+Math.round(tk.progress||0)+'%</small><i class="compact-progress"><i style="width:'+Math.max(0,Math.min(100,Number(tk.progress)||0))+'%"></i></i></span></button>'+(tk.status==='done'?'<button class="icon-btn" data-act="undone" data-id="'+esc(tk.id)+'" aria-label="Вернуть">'+I('checkc')+'</button>':'<button class="icon-btn" data-act="'+(tk.actualStart?'taskPauseToggle':'trackStart')+'" data-id="'+esc(tk.id)+'" aria-label="'+(tk.actualStart&&!tk.pausedAt?'Пауза':'Начать или продолжить')+'">'+(tk.actualStart&&!tk.pausedAt?'Ⅱ':'▶')+'</button><button class="icon-btn" data-act="betaProgress" data-id="'+esc(tk.id)+'" aria-label="Прогресс">%</button>')+'</article>';
  }
  function futurePlan(){
    var d=new Date();d.setDate(d.getDate()+ui.dayOffset);var tomorrow=ui.dayOffset===1,tasks=sorted(buildPlan(tomorrow?state.tomorrow.removed:[],tomorrow&&state.tomorrow.buffer,d));
    return '<div class="section-title"><span>'+esc(dateLabel(d))+'</span></div><p class="note">Предварительный план по расписанию и пресетам. Для редактирования будущих дней используй пресеты и рутину.</p><div class="glass future-plan">'+(tasks.length?tasks.map(function(tk){return '<div class="mini"><span class="mini-time">'+fmt(tk.start)+'–'+fmt(tk.end)+'</span><span class="mini-title">'+esc(taskTitle(tk))+'</span></div>';}).join(''):'<p class="pad">Нет задач</p>')+'</div><div class="studio-actions"><button class="studio-action" data-act="openPresets">Пресеты</button><button class="studio-action" data-act="openRoutine">Рутина</button><button class="studio-action" data-act="openTimetable">Расписание</button></div>';
  }
  function sleepHint() {
    var a = state.profile ? state.profile.age : 0;
    if (a >= 5 && a <= 13) return '<small>' + te('sleep.kid') + '</small>';
    if (a >= 14 && a <= 17) return '<small>' + te('sleep.teen') + '</small>';
    return '';
  }

  function viewHome(page) {
    var tasks = sorted(state.tasks), now = nowMin();
    var done = tasks.filter(function (x) { return x.status === 'done'; }).length;
    var shifted = tasks.filter(function (x) { return x.shiftedBy > 0; }).length;
    var late = pastBed(tasks);
    var f = state.fatigue;
    var s = state.settings, bed = bedtime();

    var h = ''; if(page==='plan')page='home'; if(page==='home')h=heroBlock(tasks)+dayPicker(); if(page==='ai') return aiCard()+betaInsightsCard(); if(page==='stats') h=weekBlock(); else if(!page) h=heroBlock(tasks)+ydayBlock()+weekBlock()+aiCard();
    if(page==='home'&&ui.dayOffset>0)return h+futurePlan();
    if(page!=='stats'){
    if (late) {
      h += '<div class="banner">' + I('warn') + '<div>' + te('banner.late', { title: taskTitle(late), end: fmt(late.end), bed: fmt(bed) }) + '</div></div>';
    }

    h += '<div class="section-title"><span>' + te('plan.title') + '</span></div>';
    if (!tasks.length) {
      h += '<div class="empty">' + sticker('sleepy') + te(ai.ready ? 'plan.empty.claude' : 'plan.empty.plain') + '</div>';
    } else {
      h += '<div class="day">' + tasks.map(function (x, i) { return page==='home'?compactTask(x,now,i===0):taskCard(x, now, i === 0); }).join('') + '</div>';
    }

    if(state.schoolSkip&&state.schoolSkip.date===state.date)h+='<div class="card glass pad"><p>'+esc(extra('Сегодня без школы','No school today','Hoy sin clases'))+'</p><button class="btn btn-ghost btn-block" data-act="restoreSchool">'+esc(extra('Вернуть школу','Restore school','Restaurar clases'))+'</button></div>';
    h += examBlock();
    if(page==='home') return h+betaPlanLinks()+ydayBlock()+betaHomeLinks();
    }

    /* вечерний итог */
    var total = tasks.length;
    var sub = !total ? 'sub.none' : done === total ? 'sub.all' : done * 2 >= total ? 'sub.half' : done === 0 ? 'sub.zero' : 'sub.some';
    var tipText;
    if (shifted >= 2) tipText = te('tip.shifted', { n: shifted, tasks: pl('task_acc', shifted) });
    else if (f !== null && f >= 3) tipText = te('tip.tired');
    else tipText = te('tip.ok');

    h += '<div class="section-title"><span>' + te('sec.feel') + '</span></div><div class="card glass pad" data-tour="evening"><div class="faces" role="group" aria-label="' + esc(t('face.group')) + '">' +
      FACES.map(function (e, i) { return '<button type="button" class="face" data-act="fatigue" data-i="' + i + '" aria-pressed="' + (f === i) + '" aria-label="' + esc(t('face.' + i)) + '">' + e + '</button>'; }).join('') +
      '</div><div class="face-label">' + (f === null ? te('face.hint') : te('face.' + f)) + '</div></div>';

    h += '<div class="section-title"><span>' + te('sec.evening') + '</span></div>' +
      '<div class="card glass"><div class="stat"><span class="done-mark">' + I('checkc') + '</span><span class="stat-label">' + te('stat.done') + '</span><span class="stat-value">' + te('stat.of', { a: done, b: total }) + '</span></div>' +
      '<div class="stat"><span style="color:var(--warn)">' + I('clock') + '</span><span class="stat-label">' + te('stat.shifted') + '</span><span class="stat-value">' + shifted + '</span></div>' +
      '<div class="daytext"><b>' + te('sec.summary') + '</b><p>' + esc(NP.dayText(NP.journal(0)[0].rec)) + '</p></div></div>' +
      (total && done === total ? '<div class="cheer glass">' + sticker('party', 'hop') + '<p>' + te('cheer.all') + '</p></div>' : '') +
      '<div class="tip"><p><b>' + te(sub) + '</b></p><p style="margin-top:4px">' + tipText + '</p><div class="tip-actions">' +
      '<button type="button" class="btn ' + (state.tomorrow.buffer ? 'btn-ghost' : 'btn-primary') + ' btn-block" data-act="buffer">' + te(state.tomorrow.buffer ? 'buf.on' : 'buf.add') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="openRemove">' + te('remove.btn') + '</button></div></div>';

    if(page==='stats')return h+activityBlock();
    var tm = new Date(Date.now() + 864e5);
    var tPlan = sorted(buildPlan(state.tomorrow.removed, state.tomorrow.buffer, tm));
    var removedCount = state.tomorrow.removed.length;
    h += '<div class="section-title"><span>' + te('sec.tomorrow', { date: dateLabel(tm) }) + '</span></div>';
    if (tPlan.length) {
      h += '<div class="card glass plan-mini">' + tPlan.map(function (x) {
        return '<div class="mini"><span class="mini-time">' + fmt(x.start) + '–' + fmt(x.end) + '</span><span class="mini-title">' + esc(taskTitle(x)) + '</span></div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="empty">' + sticker('sleepy') + te('tomorrow.empty') + '</div>';
    }
    var notes = [];
    var tmSchool = NP.schoolFor(tm);
    if (tmSchool && tmSchool.subjects.length && !state.tomorrow.removed.some(function (id) { return id === 't1'; })) notes.push(t('tomorrow.lessons', { list: tmSchool.subjects.join(', ') }));
    if (state.tomorrow.buffer) notes.push(t('tomorrow.buffer'));
    if (removedCount) notes.push(t('tomorrow.removed', { n: removedCount }));
    if (notes.length) h += '<p class="note">' + esc(notes.join(' ')) + (removedCount ? ' <button type="button" class="btn btn-link" data-act="restoreAll">' + te('tomorrow.restore') + '</button>' : '') + '</p>';

    /* напоминания */
    var school = tasks.filter(function (x) { return x.cat === 'school'; })[0];
    var morning = t('rem.morn.text', { wake: fmt(s.wake), sleep: String(s.sleep).replace('.', ',') });
    if (school) morning += t('rem.morn.leave', { time: fmt(school.start - s.travel) });
    h += '<div class="section-title"><span>' + te('sec.remind') + '</span></div>';
    /* вечерние напоминания считаются только для обычного отбоя (с 18:00), как и в reminders.js */
    if (bed >= 18 * 60) {
      h += '<div class="card glass notif"><div class="notif-ic">' + I('moon') + '</div><div class="notif-body"><div class="notif-head"><b>' + te('rem.eve.card') + '</b><span class="notif-time">' + fmt(bed - 30) + '</span></div>' +
        '<p>' + te('rem.eve.text', { bed: fmt(bed) }) + '</p></div></div>';
    }
    h += '<div class="card glass notif morning"><div class="notif-ic">' + I('sun') + '</div><div class="notif-body"><div class="notif-head"><b>' + te('rem.morn.card') + '</b><span class="notif-time">' + fmt(s.wake) + '</span></div>' +
      '<p>' + esc(morning) + '</p></div></div>';
    var ns = R.status();
    var nsText = !ns.supported ? 'notif.unsupported' : ns.permission === 'denied' ? 'notif.denied' : ns.on ? 'notif.on' : 'notif.off';
    h += '<div class="card glass pad" style="margin-top:10px" data-tour="remind"><div class="row" style="padding:0;min-height:0"><div class="row-label"><b>' + te('notif.title') + '</b><small>' + te(nsText) + '</small></div>' +
      '<button type="button" class="btn ' + (ns.on ? 'btn-ghost' : 'btn-primary') + '" data-act="toggleNotify"' + (ns.supported ? '' : ' disabled') + '>' + te(ns.on ? 'notif.disable' : 'notif.enable') + '</button></div>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="openCalendar" style="margin-top:12px">' + I('plan') + te('notif.cal') + '</button>' +
      '<p class="note" style="margin:10px 0 0;padding:0">' + te('notif.note') + '</p></div>';

    h += '<p class="credit"><button type="button" data-act="credit">' + NP.mascot('classic') + te('credit') + '</button></p>';
    return h;
  }

  /* ---------- знакомство ---------- */
  function langSeg() {
    return '<div class="seg" role="group" aria-label="' + esc(t('set.lang')) + '">' + NP.i18n.langs.map(function (l) {
      return '<button type="button" data-act="setLang" data-l="' + l + '" aria-pressed="' + (state.settings.lang === l) + '">' + LANG_LABEL[l] + '</button>';
    }).join('') + '</div>';
  }
  function readProfile() {
    function g(id) {
      var el = document.getElementById(id);
      return el ? el.value.trim() : '';
    }
    var name = g('pf-name'), nick = g('pf-nick').replace(/^@/, '');
    var age = parseInt(g('pf-age'), 10);
    if (!name) return { err: t('err.name') };
    if (!/^[A-Za-zА-Яа-яЁё0-9_.\-]{3,20}$/.test(nick)) return { err: t('err.nick') };
    if (!(age >= 5 && age <= 99)) return { err: t('err.age') };
    var out = { p: { name: name.slice(0, 30), nick: nick, age: age } };
    var wakeEl = document.getElementById('pf-wake');
    var sleepEl = document.getElementById('pf-sleep');
    if (wakeEl && sleepEl) {
      var wake = toMin(wakeEl.value);
      var sleep = parseFloat(sleepEl.value);
      if (!wakeEl.value) return { err: t('err.wake') };
      if (!(sleep >= 6 && sleep <= 12)) return { err: t('err.sleep') };
      out.regime = { wake: wake, sleep: sleep };
    }
    return out;
  }
  function profileFields(p, opts) {
    p = p || {};
    opts = opts || {};
    function v(x) { return x === undefined || x === null ? '' : esc(x); }
    var h = '<div class="field"><label for="pf-name">' + te('field.name') + '</label><input class="input" id="pf-name" type="text" maxlength="30" autocomplete="given-name" value="' + v(p.name) + '" placeholder="' + esc(t('ph.name')) + '"></div>' +
      '<div class="field"><label for="pf-nick">' + te('field.nick') + '</label><input class="input" id="pf-nick" type="text" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + v(p.nick) + '" placeholder="' + esc(t('ph.nick')) + '"></div>' +
      '<div class="field"><label for="pf-age">' + te('field.age') + '</label><input class="input" id="pf-age" type="text" inputmode="numeric" maxlength="2" value="' + v(p.age) + '" placeholder="' + esc(t('ph.age')) + '"></div>';
    if (opts.regime) {
      var wake = state.settings.wake || 420;
      var sleep = state.settings.sleep || 8;
      var sleepOpts = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11].map(function (x) {
        return '<option value="' + x + '"' + (x === sleep ? ' selected' : '') + '>' + esc(t('unit.h', { n: String(x).replace('.', ',') })) + '</option>';
      }).join('');
      h += '<div class="field"><label for="pf-wake">' + te('field.wake') + '</label><input class="input" id="pf-wake" type="time" value="' + fmt(wake) + '"></div>' +
        '<div class="field"><label for="pf-sleep">' + te('field.sleep') + '</label><select class="input" id="pf-sleep">' + sleepOpts + '</select><p class="note" style="margin:4px 0 0">' + te('reg.sleepnote') + '</p></div>';
    }
    return h;
  }
  function viewRegister() {
    return '<div class="reg"><div class="reg-top">' + NP.mascot('classic', 'running') + langSeg() + '</div><h1>' + te('reg.title') + '</h1>' +
      '<p class="lead">' + te('reg.lead') + '</p>' +
      '<div class="reg-card glass">' + profileFields(null, { regime: true }) +
      '<div class="err" id="form-err" role="alert"></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="register">' + te('reg.create') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="pickFile" style="margin-top:8px">' + I('up') + te('reg.import') + '</button></div>' +
      '<p class="note">' + te('reg.note') + '</p></div>';
  }

  /* ---------- шторки ---------- */
  function findTask(id) { return state.tasks.find(function (x) { return x.id === id; }); }
  function closeBtn() { return '<button type="button" class="btn btn-ghost btn-block" data-act="closeSheet">' + te('common.cancel') + '</button>'; }

  function settingsSheet() {
    var s = state.settings, bed = bedtime(), pr = state.profile;
    
    var sleepOpts = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(function (v) { return '<option value="' + v + '"' + (v === s.sleep ? ' selected' : '') + '>' + esc(t('unit.h', { n: String(v).replace('.', ',') })) + '</option>'; }).join('');
    var travelOpts = [5, 10, 15, 20, 25, 30, 40, 50, 60].map(function (v) { return '<option value="' + v + '"' + (v === s.travel ? ' selected' : '') + '>' + esc(t('unit.min', { n: v })) + '</option>'; }).join('');
    var d = ui.exportDays;
    var rs = R.status();
    var h = '<h2>' + te('set.title') + '</h2><p class="studio-build">DAY STUDIO / 4.4 · CLOUD.RU</p>' +
      '<div class="me" style="margin-top:10px">' +
      (NP.img.supported ? '<button type="button" class="avatar-btn" data-act="addImg" data-ref="avatar" aria-label="' + esc(t('avatar.change')) + '">' + avatarHtml(true) + '<span class="avatar-cam">' + I('image') + '</span></button>' : avatarHtml(true)) +
      '<div style="min-width:0;flex:1"><b>' + esc(pr.guest?extra('Локальный режим','Local mode','Modo local'):pr.name) + '</b><small>'+(pr.guest?esc(extra('Без регистрации · данные на устройстве','No registration · on-device data','Sin registro · datos locales')):'@' + esc(pr.nick) + ' · ' + te('me.age', { age: pr.age, years: pl('year', pr.age) })) + '</small>' +
      (s.avatar ? '<button type="button" class="btn btn-link" style="padding:0;min-height:28px" data-act="clearAvatar">' + te('avatar.clear') + '</button>' : '') + '</div>' +
      (pr.guest?'':'<button type="button" class="btn btn-ghost" data-act="openProfile">' + te('btn.edit') + '</button>')+'</div>';

    /* внешний вид: язык и цвет */
    h += '<div class="set-group"><div class="set-title">' + te('set.look') + '</div><div class="set-card">' +
      '<div class="row" style="display:block"><div class="row-label" style="margin-bottom:10px"><span class="row-ic" style="vertical-align:-4px">' + I('globe') + '</span> ' + te('set.lang') + '</div>' + langSeg().replace('class="seg"', 'class="seg" style="margin:0"') + '</div>' +
      '<div class="row" style="display:block;padding-bottom:0"><div class="row-label"><span class="row-ic" style="vertical-align:-4px">' + I('palette') + '</span> ' + te('set.color') + '</div></div>' +
      '<div class="swatches" role="group" aria-label="' + esc(t('set.color')) + '">' + PALETTES.map(function (p) {
        return '<button type="button" class="sw" style="--sh:' + p.h + '" data-act="setHue" data-h="' + p.h + '" aria-label="' + esc(t('pal.' + p.id)) + '" title="' + esc(t('pal.' + p.id)) + '" aria-pressed="' + (!s.theme && Math.abs(s.hue - p.h) <= 2) + '"></button>';
      }).join('') + '</div>' +
      '<div class="row" style="display:block;padding:10px 14px 0"><div class="row-label" style="font-size:13px">' + te('set.themes') + '</div></div>' +
      '<div class="swatches" role="group" aria-label="' + esc(t('set.themes')) + '">' + NP.THEMES.map(function (id) {
        return '<button type="button" class="sw duo" style="--sa:' + THEME_SW[id][0] + ';--sb:' + THEME_SW[id][1] + '" data-act="setTheme" data-t="' + id + '" aria-label="' + esc(t('pal.' + id)) + '" title="' + esc(t('pal.' + id)) + '" aria-pressed="' + (s.theme === id) + '"></button>';
      }).join('') + '</div>' +
      '<div class="hue-row"><label for="hue-range">' + te('set.hue') + '</label><input class="hue" id="hue-range" type="range" min="0" max="359" value="' + s.hue + '" data-set="hue"></div>' +
      '<div class="row"><label class="row-label" for="set-graphics">'+esc(extra('Качество графики','Graphics quality','Calidad gráfica'))+'<small>'+esc(extra('Авто учитывает устройство и уменьшение движения','Auto adapts to device and reduced motion','Auto se adapta al dispositivo y al movimiento reducido'))+'</small></label><select class="input" id="set-graphics" data-set="graphics">'+['auto','performance','maximum'].map(function(mode,i){return '<option value="'+mode+'"'+((s.graphics||'auto')===mode?' selected':'')+'>'+esc([extra('Автоматический','Automatic','Automático'),extra('Производительный','Performance','Rendimiento'),extra('Максимальный','Maximum','Máximo')][i])+'</option>';}).join('')+'</select></div>' +
      (NP.img.supported ? '<div class="row" style="border-top:1px solid var(--line)"><span class="row-ic">' + I('image') + '</span><div class="row-label">' + te('set.bg') + '<small>' + te(s.bg ? 'set.bg.on' : 'set.bg.off') + '</small></div>' +
        (s.bg ? '<button type="button" class="btn btn-ghost" data-act="clearBg">' + te('bg.clear') + '</button>' : '') +
        '<button type="button" class="btn btn-ghost" data-act="addImg" data-ref="bg">' + te('bg.pick') + '</button></div>' : '') + '</div></div>';

    if(window.NPAndroidNative&&NP.widget)h+='<div class="set-group"><div class="set-title">Виджет Android</div><div class="set-card"><div class="row"><span class="row-ic">'+I('clock')+'</span><div class="row-label">Скрывать названия задач<small>Рабочий стол может быть виден другим людям</small></div><button type="button" class="btn btn-ghost" data-act="widgetPrivacy" aria-pressed="'+NP.widget.privateMode()+'">'+(NP.widget.privateMode()?'Включено':'Выключено')+'</button></div><p class="note pad">Чтобы добавить виджет, удерживай пустое место на рабочем столе Android и выбери «Виджеты» → «Неопоздай».</p></div></div>';
    /* музыка: ссылка на плейлист для каждого типа задач */
    h += '<div class="set-group"><div class="set-title">' + te('set.music') + '</div><div class="set-card">' +
      NP.MUSIC_CATS.map(function (c) {
        var u = (s.music || {})[c] || '';
        return '<div class="row wrap"><span class="row-ic">' + CAT_EMOJI[c] + '</span><label class="row-label" for="mu-' + c + '">' + te('cat.' + c) + (u ? '<small>' + esc(NP.musicService(u)) + '</small>' : '') + '</label>' +
          '<input class="input full" id="mu-' + c + '" type="url" inputmode="url" autocomplete="off" maxlength="500" data-music="' + c + '" value="' + esc(u) + '" placeholder="' + esc(t('music.ph')) + '"></div>';
      }).join('') + '</div><p class="note">' + te('music.note') + '</p></div>';

    h += '<div class="set-group"><div class="set-title">' + te('set.mode') + '</div><div class="set-card">' +
      '<div class="row"><span class="row-ic">' + I('sun') + '</span><label class="row-label" for="set-wake">' + te('set.wake') + '<small>' + te('set.wake.sub') + '</small></label><input class="input" id="set-wake" type="time" data-set="wake" value="' + fmt(s.wake) + '"></div>' +
      '<div class="row"><span class="row-ic">' + I('bed') + '</span><label class="row-label" for="set-sleep">' + te('set.sleep') + sleepHint() + '</label><select class="input" id="set-sleep" data-set="sleep">' + sleepOpts + '</select></div>' +
      (window.NPAndroidNative?'<div class="row"><div class="row-label">'+esc(extra('Системный будильник','System alarm','Alarma del sistema'))+'</div><button type="button" class="btn btn-ghost" data-act="openAlarm">'+esc(extra('Настроить','Set up','Configurar'))+'</button></div>':'') +
      '<div class="row"><span class="row-ic">' + I('next') + '</span><label class="row-label" for="set-travel">' + te('set.travel') + '</label><select class="input" id="set-travel" data-set="travel">' + travelOpts + '</select></div>' +
      '<div class="row"><span class="row-ic">' + I('moon') + '</span><div class="row-label">' + te('set.bed') + '<small>' + te('set.bed.sub', { time: fmt(bed - 30) }) + '</small></div><b class="row-val">' + fmt(bed) + '</b></div></div></div>';

    /* школа: расписание по дням или одно время на все дни; экзамены */
    var tt = state.timetable, nEx = NP.examList().length;
    h += '<div class="set-group"><div class="set-title">' + te('set.school') + '</div><div class="set-card">' +
      '<div class="row"><label class="row-label" for="extra-education">'+esc(extra('Учебное заведение','Education','Centro educativo'))+'</label><select class="input" id="extra-education" data-set="education">'+['school','college','university'].map(function(k,i){return '<option value="'+k+'"'+((s.education||'school')===k?' selected':'')+'>'+esc([extra('Школа','School','Escuela'),extra('Колледж','College','Colegio'),extra('Университет','University','Universidad')][i])+'</option>';}).join('')+'</select></div>' +
      '<div class="row"><span class="row-ic">' + I('plan') + '</span><div class="row-label">' + te('tt.row') + '<small>' + te(tt.on ? 'tt.row.on' : 'tt.row.off') + '</small></div><button type="button" class="btn btn-ghost" data-act="openTimetable">' + te('btn.setup') + '</button></div>' +
      (tt.on ? '' :
        '<div class="row"><span class="row-ic">' + I('plan') + '</span><label class="row-label" for="set-school-start">' + te('set.school.start') + '</label><input class="input" id="set-school-start" type="time" data-set="schoolStart" value="' + fmt(s.schoolStart) + '"></div>' +
        '<div class="row"><span class="row-ic">' + I('plan') + '</span><label class="row-label" for="set-school-end">' + te('set.school.end') + '</label><input class="input" id="set-school-end" type="time" data-set="schoolEnd" value="' + fmt(s.schoolEnd) + '"></div>') +
      '<div class="row"><span class="row-ic">' + I('target') + '</span><div class="row-label">' + te('exam.row') + '<small>' + (nEx ? te('exam.row.n', { n: nEx }) : te('exam.row.none')) + '</small></div><button type="button" class="btn btn-ghost" data-act="openExams">' + te('btn.setup') + '</button></div></div></div>';

    h += '<div class="set-group"><div class="set-title">' + te('set.sound.title') + '</div><div class="set-card"><div class="row"><span class="row-ic">' + I('sound') + '</span><div class="row-label" id="snd-l">' + te('set.sound') + '<small>' + te('set.sound.sub') + '</small></div>' +
      '<button type="button" class="switch" role="switch" aria-checked="' + (s.sound !== false) + '" aria-labelledby="snd-l" data-act="toggleSound"></button></div></div></div>';

    h += '<div class="set-group"><div class="set-title">' + te('set.notif') + '</div><div class="set-card">' +
      '<div class="row"><span class="row-ic">' + I('bell') + '</span><div class="row-label" id="nt-l">' + te('set.notif.tasks') + '<small>' + te('set.notif.tasks.sub') + '</small></div>' +
      '<button type="button" class="switch" role="switch" aria-checked="' + (s.notifyTasks !== false) + '" aria-labelledby="nt-l" data-act="toggleNotifyTasks"></button></div>' +
      '<div class="row"><span class="row-ic">' + I('bell') + '</span><div class="row-label">' + te('set.notif.test') + '<small>' + te(rs.on ? 'set.notif.test.on' : 'set.notif.test.off') + '</small></div>' +
      '<button type="button" class="btn btn-ghost" data-act="testNotify"' + (rs.on ? '' : ' disabled') + '>' + te('btn.test') + '</button></div></div></div>';

    h += '<div class="set-group"><div class="set-title">' + te('set.data') + '</div><div class="set-card"><div class="row wrap" style="display:block">' +
      '<div class="row-label" style="margin-bottom:10px">' + te('data.export') + '<small>' + te('data.export.sub') + '</small></div>' +
      '<div class="seg" role="group" aria-label="' + esc(t('period.group')) + '">' +
      [[7, 'period.7'], [30, 'period.30'], [0, 'period.all']].map(function (x) { return '<button type="button" data-act="expDays" data-d="' + x[0] + '" aria-pressed="' + (d === x[0]) + '">' + te(x[1]) + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="doExport">' + I('down') + te('data.export.btn') + '</button>' +
      (canShareFile() ? '<button type="button" class="btn btn-ghost btn-block" data-act="shareExport" style="margin-top:8px">' + I('send') + te('data.share') + '</button>' : '') + '</div>' +
      '<div class="row" style="display:block"><div class="row-label" style="margin-bottom:10px">' + te('data.import') + '<small>' + te('data.import.sub') + '</small></div>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="pickFile">' + I('up') + te('data.import.btn') + '</button></div>' +
      '<div class="row"><span class="row-ic">' + I('qr') + '</span><div class="row-label">' + te('qr.row') + '<small>' + te('qr.row.sub') + '</small></div>' +
      '<button type="button" class="btn btn-ghost" data-act="openQr">' + te('qr.btn') + '</button></div>' +
      '<div class="row"><span class="row-ic">' + I('plan') + '</span><div class="row-label">' + te('ics.row') + '<small>' + te('ics.row.sub') + '</small></div>' +
      '<button type="button" class="btn btn-ghost" data-act="pickIcs">' + te('ics.btn') + '</button></div></div>' +
      '<p class="note">' + te('data.note') + ' ' + te('store.note') + ' ' + te('img.note') + '</p></div>';

    h += '<div class="set-group"><div class="set-title">Cloud.ru Foundation Models</div><div class="set-card pad"><p>ИИ подключается через личный ключ и интернет. Планировщик работает без подключения к ИИ.</p></div></div>';
    h += '<div class="set-group"><div class="set-title">' + te('set.help') + '</div><div class="set-card"><div class="row"><span class="row-ic">' + I('help') + '</span><div class="row-label">' + te('guide.row') + '<small>' + te('guide.row.sub') + '</small></div>' +
      '<button type="button" class="btn btn-ghost" data-act="openGuide">' + te('btn.show') + '</button></div></div></div>';

    h += '<div class="set-group"><div class="set-title">' + te('set.soon') + '</div><div class="set-card">' +
      '<div class="row"><span class="row-ic">' + I('health') + '</span><div class="row-label">' + te('soon.health') + '</div><span class="pill">' + te('pill.soon') + '</span></div>' +
      '<div class="row"><span class="row-ic">' + I('plan') + '</span><div class="row-label">' + te('soon.school') + '</div><span class="pill">' + te('pill.soon') + '</span></div></div></div>';

    h += '<div class="set-group"><div class="pro-card"><div class="pro-badge">' + te('pill.soon') + '</div>' +
      '<h2 style="font-size:18px">' + te('pro.title') + '</h2>' +
      '<p class="sub" style="margin:6px 0 0">' + te('pro.sub') + '</p>' +
      '<ul class="pro-list"><li>' + te('pro.1') + '</li><li>' + te('pro.2') + '</li><li>' + te('pro.3') + '</li><li>' + te('pro.4') + '</li></ul>' +
      '<p class="pro-price">' + te('pro.price') + '</p>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="proInterest" style="margin-top:12px">' + te(s.proInterest ? 'pro.btn.on' : 'pro.btn.off') + '</button></div></div>';

    h += '<div class="set-group"><div class="set-title">'+esc(extra('Право и конфиденциальность','Legal and privacy','Legal y privacidad'))+'</div><div class="set-card pad"><button type="button" class="btn btn-ghost btn-block" data-act="openLegal">'+esc(extra('Условия и политика','Terms and privacy','Condiciones y privacidad'))+'</button></div></div>';
    h += '<div class="set-group"><div class="set-title">' + te('set.danger') + '</div><div class="set-card pad" style="display:grid;gap:8px">' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="openReset">' + te('btn.reset') + '</button>' +
      '<button type="button" class="btn btn-danger btn-block" data-act="openLogout">' + te('btn.delete') + '</button></div></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="closeSheet" style="margin-top:16px">' + te('common.done') + '</button>';
    return h.replace(/<div class="set-group"><div class="set-title">(.*?)<\/div>/g, function(_,title){return '<div class="set-group beta-fold"><button type="button" class="set-title beta-fold-toggle" aria-expanded="false" data-act="betaFold">'+title+' <span aria-hidden="true">⌄</span></button>';});
  }

  function sheetHtml() {
    var sh = ui.sheet;
    if (!sh) return '';
    var body = '';
    var tk = sh.id ? findTask(sh.id) : null;

    if (sh.type === 'radar') {
      body=radarSheet();
    } else if (sh.type === 'settings') {
      body = settingsSheet();
    } else if (sh.type === 'calendar') {
      var cal = ui.cal;
      var calRows = ['daily', 'school', 'tasks'];
      body = '<h2>' + te('cal.title') + '</h2><p class="sub">' + te('cal.sub') + '</p>' +
        '<div class="set-card">' + calRows.map(function (k) {
          return '<div class="row"><div class="row-label" id="cal-' + k + '">' + te('cal.' + k) + '<small>' + te('cal.' + k + '.sub') + '</small></div>' +
            '<button type="button" class="switch" role="switch" aria-checked="' + !!cal[k] + '" aria-labelledby="cal-' + k + '" data-act="calToggle" data-k="' + k + '"></button></div>';
        }).join('') + '</div>' +
        '<p class="note">' + te('cal.note') + '</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="doIcs" style="margin:12px 0 8px">' + I('down') + te('cal.download') + '</button>' +
        '<div class="set-card" style="margin:8px 0"><div class="row"><span class="row-ic">' + I('up') + '</span><div class="row-label">' + te('ics.row') + '<small>' + te('ics.row.sub') + '</small></div>' +
        '<button type="button" class="btn btn-ghost" data-act="pickIcs">' + te('ics.btn') + '</button></div></div>' + closeBtn();
    } else if (sh.type === 'qr') {
      body = '<h2>' + te('qr.title') + '</h2><p class="sub">' + te('qr.sub') + '</p>';
      if (location.protocol === 'file:') {
        body += '<div class="banner" style="margin:0 0 14px">' + I('warn') + '<div>' + te('qr.file') + '</div></div>';
      } else if (sh.err) {
        body += '<div class="banner" style="margin:0 0 14px">' + I('warn') + '<div>' + te('qr.err') + '</div></div>';
      } else if (!sh.link) {
        body += '<div class="qr-box qr-wait">' + te('qr.loading') + '</div>';
      } else {
        body += '<div class="qr-box">' + sh.svg + '</div>' +
          '<p class="note" style="padding:0;margin:10px 0">' + te(sh.days === 7 ? 'qr.days7' : 'qr.days1') + ' ' + te('qr.note') + '</p>' +
          '<button type="button" class="btn btn-ghost btn-block" data-act="copyQr" style="margin-bottom:8px">' + I('link') + te('qr.copy') + '</button>' +
          (navigator.share ? '<button type="button" class="btn btn-ghost btn-block" data-act="shareQr" style="margin-bottom:8px">' + I('send') + te('qr.share') + '</button>' : '');
      }
      body += closeBtn();
    } else if (sh.type === 'icsImport') {
      var evs = sh.events;
      body = '<h2>' + te('ics.title') + '</h2><p class="sub">' + te(evs.length ? 'ics.sub' : 'ics.none') + (sh.skipped ? ' ' + te('ics.skipped', { n: sh.skipped }) : '') + '</p>' +
        (evs.length ? '<div class="set-card" style="margin-bottom:14px">' + evs.map(function (ev) {
          return '<div class="row"><span class="row-ic">' + CAT_EMOJI[ev.cat] + '</span><div class="row-label"><b>' + esc(ev.title) + '</b><small>' + fmt(ev.start) + '–' + fmt(ev.end) + '</small></div></div>';
        }).join('') + '</div>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="icsAdd" style="margin-bottom:8px">' + I('plus') + te('ics.add') + '</button>'
        : '<p class="note" style="padding:0">' + te('ics.help') + '</p>') + closeBtn();
    } else if (sh.type === 'timetable') {
      var tt = state.timetable;
      body = '<h2>' + te('tt.title') + '</h2><p class="sub">' + te('tt.sub') + '</p>' +
        '<div class="set-card"><div class="row"><div class="row-label" id="tt-use">' + te('tt.use') + '<small>' + te('tt.use.sub') + '</small></div>' +
        '<button type="button" class="switch" role="switch" aria-checked="' + tt.on + '" aria-labelledby="tt-use" data-act="ttToggle"></button></div></div>';
      if (tt.on) {
        body += NP.DAYS_ORDER.map(function (wd) {
          var dd = tt.days[wd];
          return '<div class="tt-day' + (dd.on ? '' : ' off') + '"><div class="row" style="padding:0;min-height:44px"><div class="row-label" id="ttd-' + wd + '"><b>' + esc(NP.weekdayLong(wd)) + '</b>' + (dd.on ? '' : '<small>' + te('tt.day.off') + '</small>') + '</div>' +
            '<button type="button" class="switch" role="switch" aria-checked="' + dd.on + '" aria-labelledby="ttd-' + wd + '" data-act="ttDay" data-d="' + wd + '"></button></div>' +
            (dd.on ? '<div class="two" style="margin-top:8px"><div class="field"><label for="tt-s-' + wd + '">' + te('tt.start') + '</label><input class="input" id="tt-s-' + wd + '" type="time" data-tt="start" data-d="' + wd + '" value="' + fmt(dd.start) + '"></div>' +
              '<div class="field"><label for="tt-e-' + wd + '">' + te('tt.end') + '</label><input class="input" id="tt-e-' + wd + '" type="time" data-tt="end" data-d="' + wd + '" value="' + fmt(dd.end) + '"></div></div>' +
              '<div class="field" style="margin-bottom:0"><label for="tt-p-' + wd + '">' + te('tt.subjects') + '</label><input class="input" id="tt-p-' + wd + '" type="text" maxlength="200" autocomplete="off" data-tt="subjects" data-d="' + wd + '" value="' + esc(dd.subjects.join(', ')) + '" placeholder="' + esc(t('tt.subjects.ph')) + '"></div>' : '') + '</div>';
        }).join('');
      }
      if (NP.img.supported) {
        body += '<div class="set-group" style="margin-top:16px"><div class="set-title">' + te('tt.photo') + '</div>' +
          (tt.photo ? '<button type="button" class="photo-big" data-act="openImg" data-ref="tt" data-img="' + esc(tt.photo) + '" aria-label="' + esc(t('img.open')) + '"><img data-img-src="' + esc(tt.photo) + '" alt=""></button>'
            : '<p class="note" style="margin:0 0 8px;padding:0">' + te('tt.photo.sub') + '</p>') +
          '<button type="button" class="btn btn-ghost btn-block" data-act="addImg" data-ref="tt">' + I('image') + te(tt.photo ? 'tt.photo.replace' : 'tt.photo.add') + '</button></div>';
      }
      body += '<button type="button" class="btn btn-primary btn-block" data-act="closeSheet" style="margin-top:16px">' + te('common.done') + '</button>';
      body+='<label class="btn btn-ghost btn-block" style="margin-top:8px">'+esc(extra('Распознать фото расписания','Read timetable photo','Leer foto del horario'))+'<input type="file" id="extra-photo" accept="image/jpeg,image/png,image/webp" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden"></label>';
    } else if(sh.type==='presets'){
      body='<h2>'+esc(extra('Пресеты','Presets','Plantillas'))+'</h2><p class="sub">'+esc(extra('Выбери шаблон и дни недели. Текущий день меняется только после подтверждения.','Choose a template and weekdays. Today changes only after confirmation.','Elige plantilla y días. Hoy solo cambia tras confirmar.'))+'</p><div class="field"><input id="preset-name" class="input" maxlength="60" placeholder="'+esc(extra('Имя своего пресета','Custom preset name','Nombre de plantilla'))+'"><button class="btn btn-ghost" data-act="savePreset">'+esc(extra('Сохранить сегодняшний план','Save today as preset','Guardar plan de hoy'))+'</button></div>'+presetList().map(function(p){return '<div class="row"><div class="row-label">'+esc(p.name)+'</div><button class="btn btn-ghost" data-act="selectPreset" data-id="'+esc(p.id)+'">'+esc(extra('Выбрать','Select','Elegir'))+'</button></div>';}).join('')+'<button class="btn btn-ghost btn-block" data-act="clearWeek">'+esc(extra('Сбросить шаблоны недели','Reset weekly templates','Restablecer plantillas'))+'</button>'+closeBtn();
    } else if(sh.type==='routine'){
      var today=NP.dayKey(new Date()),end=new Date();end.setDate(end.getDate()+30);
      body='<h2>'+esc(extra('Долгосрочная рутина','Long-term routine','Rutina a largo plazo'))+'</h2><p class="sub">'+esc(extra('Назначь пресет на период до года. Последнее назначение имеет приоритет.','Assign a preset for up to one year. Latest assignment wins.','Asigna una plantilla hasta un año. Prevalece la última.'))+'</p><label>'+esc(extra('Пресет','Preset','Plantilla'))+'<select class="input" id="routine-preset">'+presetList().map(function(p){return '<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>';}).join('')+'</select></label><div class="two"><label>'+esc(extra('Начало','Start','Inicio'))+'<input class="input" type="date" id="routine-from" value="'+today+'"></label><label>'+esc(extra('Конец','End','Fin'))+'<input class="input" type="date" id="routine-to" value="'+NP.dayKey(end)+'"></label></div>'+NP.DAYS_ORDER.map(function(d){return '<label style="display:block"><input type="checkbox" data-routine-day value="'+d+'" checked> '+esc(NP.weekdayLong(d))+'</label>';}).join('')+'<button class="btn btn-ghost btn-block" data-act="routineMonth">'+esc(extra('На месяц','One month','Un mes'))+'</button><button class="btn btn-ghost btn-block" data-act="routineYear">'+esc(extra('На год','One year','Un año'))+'</button><button class="btn btn-primary btn-block" data-act="saveRoutine">'+esc(extra('Назначить период','Assign period','Asignar período'))+'</button><p class="err" id="routine-error"></p><button class="btn btn-ghost btn-block" data-act="previewRoutine">'+esc(extra('Просмотреть календарь','Preview calendar','Ver calendario'))+'</button>'+state.routineRanges.map(function(r,i){var p=state.presets.find(function(p){return p.id===r.preset;});return '<div class="row"><span>'+esc(r.from+' — '+r.to+' · '+(p?p.name:''))+'</span><button class="btn btn-ghost" data-act="removeRoutine" data-i="'+i+'">×</button></div>';}).join('')+closeBtn();
    } else if(sh.type==='routinePreview'){
      body='<h2>'+esc(extra('Календарь рутины','Routine calendar','Calendario de rutina'))+'</h2>'+sh.rows.map(function(r){return '<details><summary>'+esc(r.date+' · '+(r.preset||'—'))+'</summary>'+r.tasks.map(function(t){return '<p>'+esc(fmt(t.start)+'–'+fmt(t.end)+' '+taskTitle(t))+'</p>';}).join('')+'</details>';}).join('')+closeBtn();
    } else if(sh.type==='rewards'){
      var best=NP.streak().best;
      body='<h2>'+esc(extra('Коллекция маскотов','Mascot collection','Colección de mascotas'))+'</h2><p class="sub">'+esc(extra('Выполни хотя бы одну задачу в день. Награды открываются за рекорд серии.','Complete at least one task each day. Rewards unlock at streak milestones.','Completa una tarea al día. Desbloquea premios con tu racha.'))+'</p>'+rewardMascots.map(function(m){return '<div class="row"><span style="width:50px;display:inline-block">'+NP.mascot(m.id,'',true)+'</span><div class="row-label">'+m.name+'<small>'+m.n+' '+esc(extra('дней','days','días'))+'</small></div><button class="btn btn-ghost" data-act="chooseMascot" data-id="'+m.id+'" '+(best<m.n?'disabled':'')+'>'+esc(best<m.n?'🔒':state.mascotChoice===m.id?'✓':extra('Выбрать','Select','Elegir'))+'</button></div>';}).join('')+closeBtn();
    } else if(sh.type==='presetAssign'){
      var pp=presetList().find(function(p){return p.id===sh.id;});
      if(pp)body='<h2>'+esc(pp.name)+'</h2>'+NP.DAYS_ORDER.map(function(d){return '<label style="display:block;padding:8px"><input type="checkbox" data-preset-day value="'+d+'" '+(state.presetWeek[d]===pp.id?'checked':'')+'> '+esc(NP.weekdayLong(d))+'</label>';}).join('')+'<button class="btn btn-primary btn-block" data-act="assignPreset" data-id="'+esc(pp.id)+'">'+esc(extra('Назначить на неделю','Assign weekdays','Asignar días'))+'</button><button class="btn btn-ghost btn-block" data-act="applyPresetToday" data-id="'+esc(pp.id)+'">'+esc(extra('Применить сегодня','Apply today','Aplicar hoy'))+'</button><button class="btn btn-ghost btn-block" data-act="adaptPreset" data-id="'+esc(pp.id)+'">'+esc(extra('Предложить улучшения','Suggest improvements','Sugerir mejoras'))+'</button>'+closeBtn();
    } else if(sh.type==='presetProposal'&&proposal){
      body='<h2>'+esc(extra('Предложения по времени','Time suggestions','Sugerencias de tiempo'))+'</h2>'+proposal.changes.map(function(c,i){return '<label style="display:block;padding:8px"><input type="checkbox" data-adapt value="'+i+'" checked> '+esc(c.title)+' · '+c.old+' → '+c.next+' min</label>';}).join('')+'<button class="btn btn-primary btn-block" data-act="acceptProposal">'+esc(extra('Сохранить выбранное как новый пресет','Save selected as new preset','Guardar selección como plantilla nueva'))+'</button>'+closeBtn();
    } else if(sh.type==='reports'){
      var rows=NP.reportRows(reportDays),done=rows.reduce(function(a,h){return a+h.done;},0),total=rows.reduce(function(a,h){return a+h.total;},0);
      body='<h2>'+esc(extra('Отчёты','Reports','Informes'))+'</h2><div class="actions">'+[1,7,30,'month','year'].map(function(n){return '<button class="btn '+(n===reportDays?'btn-primary':'btn-ghost')+'" data-act="reportPeriod" data-n="'+n+'">'+esc(n===1?extra('День','Day','Día'):n===7?extra('Неделя','Week','Semana'):n===30?extra('30 дней','30 days','30 días'):n==='month'?extra('Месяц','Month','Mes'):extra('Год','Year','Año'))+'</button>';}).join('')+'</div><p><b>'+done+'/'+total+' · '+(total?Math.round(done/total*100):0)+'%</b></p>'+rows.map(function(h){return '<details style="padding:6px 0"><summary>'+esc(h.date)+' · '+h.done+'/'+h.total+'</summary>'+((h.details||[]).map(function(t){var delta=(t.end-t.start)-(t.originalEnd-t.originalStart),actual=t.actualStart&&t.actualEnd?Math.round((t.actualEnd-t.actualStart)/60000):null;return '<p>'+esc(t.title)+' · '+(t.done?'✓':'○')+' · '+fmt(t.originalStart)+'–'+fmt(t.originalEnd)+' → '+fmt(t.start)+'–'+fmt(t.end)+(actual===null?'':' · '+actual+' min')+'</p>';}).join('')||'<p>—</p>')+'</details>';}).join('')+'<button class="btn btn-primary btn-block" data-act="requestReport" '+(reportBusy?'disabled':'')+'>'+esc(reportBusy?extra('Анализ…','Analyzing…','Analizando…'):extra('Запросить анализ ИИ','Request AI analysis','Pedir análisis IA'))+'</button><p style="white-space:pre-wrap">'+esc(reportText)+'</p>'+closeBtn();
    } else if(sh.type==='alarm'&&alarmDraft){
      body='<h2>'+esc(extra('Будильник Android','Android alarm','Alarma Android'))+'</h2><p class="sub">'+esc(extra('Создайте будильник в приложении «Часы». Проверьте время, дни и звук перед сохранением. Старые будильники не изменяются.','Create an alarm in the Clock app. Verify time, days and sound before saving. Existing alarms are not changed.','Crea una alarma en Reloj. Verifica hora, días y sonido antes de guardar. Las alarmas existentes no se modifican.'))+'</p>'+
      '<div class="field"><label for="alarm-time">'+esc(extra('Время подъёма','Wake time','Hora de despertar'))+'</label><input class="input" type="time" id="alarm-time" value="'+fmt(alarmDraft.time)+'"></div>'+
      '<div class="set-card pad">'+NP.DAYS_ORDER.map(function(d){return '<label style="display:flex;gap:12px;padding:6px"><input type="checkbox" data-alarm-day value="'+d+'" '+(alarmDraft.days.indexOf(d)>=0?'checked':'')+'>'+esc(NP.weekdayLong(d))+'</label>';}).join('')+'</div>'+
      '<p class="note">'+esc(extra('Без выбранных дней — разовый будильник.','No days selected — one-time alarm.','Sin días seleccionados: alarma única.'))+'</p>'+
      '<div class="field"><label for="alarm-prep">'+esc(extra('Минут на сборы','Minutes to get ready','Minutos para prepararse'))+'</label><input class="input" type="number" id="alarm-prep" min="0" max="180" value="40"></div>'+
      '<button type="button" class="btn btn-ghost btn-block" data-act="alarmCalc">'+esc(extra('Рассчитать по расписанию','Calculate from schedule','Calcular según horario'))+'</button><p id="alarm-error" class="err"></p>'+
      '<button type="button" class="btn btn-primary btn-block" data-act="setAlarm">'+esc(extra('Открыть системный будильник','Open system alarm','Abrir alarma del sistema'))+'</button>'+closeBtn();
    } else if(sh.type==='legal'){body='<h2>'+esc(extra('Условия и конфиденциальность','Terms and privacy','Condiciones y privacidad'))+'</h2>'+legalText()+closeBtn();
    } else if(sh.type==='photoPreview'&&photoPreview){
      body='<h2>'+esc(extra('Проверь расписание','Review timetable','Revisa el horario'))+'</h2>'+photoPreview.map(function(d){return '<p><b>'+esc(NP.weekdayLong(d.day))+'</b> '+fmt(d.start)+'–'+fmt(d.end)+'<br>'+esc(d.subjects.join(', '))+'</p>';}).join('')+'<button type="button" class="btn btn-primary btn-block" data-act="applyPhoto">'+esc(extra('Применить распознанные дни','Apply recognized days','Aplicar días reconocidos'))+'</button>'+closeBtn();
    } else if(sh.type==='extraExam'&&tk){
      var active=examSession&&examSession.id===tk.id;
      body='<h2>'+esc(extra('Пробный экзамен','Mock exam','Simulacro'))+'</h2><p>'+esc(taskTitle(tk))+'</p>';
      if(!active)body+='<input class="input" id="extra-exam-min" type="number" min="1" max="300" value="90"><button type="button" class="btn btn-primary btn-block" data-act="extraExamStart" data-id="'+esc(tk.id)+'">'+esc(extra('Начать','Start','Empezar'))+'</button>';
      else body+='<div id="extra-exam-clock" style="font-size:56px;text-align:center;font-variant-numeric:tabular-nums"></div><button type="button" class="btn btn-ghost btn-block" data-act="extraExamPause">'+esc(extra('Пауза / продолжить','Pause / resume','Pausa / seguir'))+'</button><button type="button" class="btn btn-primary btn-block" data-act="extraExamFinish" data-id="'+esc(tk.id)+'">'+esc(extra('Завершить','Finish','Terminar'))+'</button>';
      body+=closeBtn();
    } else if (sh.type === 'exams') {
      var exl = NP.examList();
      var wk = new Date(); wk.setDate(wk.getDate() + 7);
      body = '<h2>' + te('exam.title') + '</h2><p class="sub">' + te('exam.sub') + '</p>' +
        (exl.length ? '<div class="set-card" style="margin-bottom:14px">' + exl.map(function (e) {
          return '<div class="row"><span class="row-ic">' + I('target') + '</span><div class="row-label"><b>' + esc(e.subject) + '</b><small>' + esc(shortDate(e.date)) + ' · ' + esc(leftText(e.left)) + '</small></div>' +
            '<button type="button" class="icon-btn" data-act="exDel" data-id="' + esc(e.id) + '" aria-label="' + esc(t('exam.del', { s: e.subject })) + '">' + I('trash') + '</button></div>';
        }).join('') + '</div>' : '<p class="note" style="margin:0 0 14px;padding:0">' + te('exam.list.empty') + '</p>') +
        '<div class="field"><label for="ex-subj">' + te('exam.subject') + '</label><input class="input" id="ex-subj" type="text" maxlength="30" autocomplete="off" placeholder="' + esc(t('exam.subject.ph')) + '"></div>' +
        '<div class="field"><label for="ex-date">' + te('exam.date') + '</label><input class="input" id="ex-date" type="date" min="' + NP.dayKey(new Date()) + '" value="' + NP.dayKey(wk) + '"></div>' +
        '<div class="err" id="sheet-err"></div><button type="button" class="btn btn-primary btn-block" data-act="exAdd" style="margin-bottom:8px">' + te('exam.save') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-act="closeSheet">' + te('common.done') + '</button>';
    } else if (sh.type === 'journal') {
      var jr = NP.journal(30);
      body = '<h2>' + te('journal.title') + '</h2><p class="sub">' + te('journal.sub') + '</p>' +
        jr.map(function (j) {
          return '<div class="jr"><div class="jr-head"><b>' + esc(NP.dateLabel(NP.dateFromKey(j.date))) + '</b>' +
            (j.rec.total ? '<span class="pill">' + te('stat.of', { a: j.rec.done, b: j.rec.total }) + '</span>' : '') + '</div>' +
            (j.today ? '<small class="jr-now">' + te('journal.today') + '</small>' : '') + '<p>' + esc(NP.dayText(j.rec)) + '</p></div>';
        }).join('') + (jr.length < 2 ? '<p class="note">' + te('journal.empty') + '</p>' : '') +
        '<button type="button" class="btn btn-primary btn-block" data-act="closeSheet" style="margin-top:12px">' + te('common.done') + '</button>';
    } else if (sh.type === 'img') {
      body = '<div class="img-view"><img data-img-src="' + esc(sh.img) + '" alt=""></div>' +
        '<button type="button" class="btn btn-ghost btn-block" data-act="delImg" style="margin:12px 0 8px">' + I('trash') + te('img.delete') + '</button>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="closeImg">' + te('common.done') + '</button>';
    } else if (sh.type === 'import' && ui.importData) {
      var inf = ui.importData.info;
      body = '<h2>' + te('import.title') + '</h2><p class="sub">' + te('import.sub', { name: inf.name, nick: inf.nick, days: inf.days }) + (inf.date ? te('import.date', { date: inf.date }) : '') + '</p>' +
        (state.profile ? '<div class="banner" style="margin:0 0 14px">' + I('warn') + '<div>' + te('import.warn') + '</div></div>' : '') +
        '<button type="button" class="btn btn-primary btn-block" data-act="doImport" style="margin-bottom:8px">' + te('import.yes') + '</button>' + closeBtn();
    } else if (sh.type === 'done' && tk) {
      var d = dur(tk);
      var opts = [0, 10, 20, 30].filter(function (x) { return x === 0 || x <= d - 10; });
      body = '<h2>' + te('done.title') + '</h2><p class="sub">' + te('done.sub', { title: taskTitle(tk) }) + '</p>' +
        opts.map(function (x) {
          return '<button type="button" class="opt" data-act="finish" data-id="' + esc(tk.id) + '" data-freed="' + x + '">' + I(x ? 'clock' : 'check') + (x ? te('done.early', { n: x }) : te('done.ontime')) + '</button>';
        }).join('') + [10,20,30].map(function(m){
          var lang=NP.i18n.lang, label=lang==='es'?'Terminé '+m+' min tarde':lang==='en'?'Finished '+m+' min late':'Закончил на '+m+' мин позже';
          return '<button type="button" class="opt" data-act="finishLate" data-id="'+esc(tk.id)+'" data-m="'+m+'">'+I('clock')+esc(label)+'</button>';
        }).join('') + closeBtn();
    } else if (sh.type === 'freed') {
      var next = sorted(state.tasks).filter(function (x) { return x.status !== 'done' && x.start >= sh.slotEnd; })[0];
      body = '<h2>' + te('freed.title', { n: sh.freed, minutes: pl('minute', sh.freed) }) + '</h2><p class="sub">' + te('freed.sub', { start: fmt(sh.slotStart), end: fmt(sh.slotEnd) }) + '</p>' +
        '<button type="button" class="opt" data-act="freedRest">' + I('bed') + te('freed.rest') + '</button>' +
        (next ? '<button type="button" class="opt" data-act="freedNext" data-id="' + esc(next.id) + '">' + I('next') + te('freed.next') + '<small style="color:var(--muted);margin-left:auto">' + te('freed.at', { time: fmt(sh.slotStart) }) + '</small></button>' : '') +
        '<button type="button" class="opt" data-act="freedCustom">' + I('pen') + te('freed.custom') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-act="closeSheet">' + te('freed.keep') + '</button>';
    } else if (sh.type === 'custom') {
      body = '<h2>' + te('custom.title') + '</h2><p class="sub">' + fmt(sh.slotStart) + '–' + fmt(sh.slotEnd) + '</p>' +
        '<div class="field"><label for="custom-title">' + te('field.title') + '</label><input class="input" id="custom-title" type="text" maxlength="60" autocomplete="off" placeholder="' + esc(t('custom.ph')) + '"></div>' +
        '<div class="err" id="sheet-err"></div><button type="button" class="btn btn-primary btn-block" data-act="customSave" style="margin-bottom:8px">' + te('custom.add') + '</button>' + closeBtn();
    } else if (sh.type === 'more' && tk) {
      body = '<h2>' + te('more.title') + '</h2><p class="sub">' + te('more.sub', { title: taskTitle(tk), end: fmt(tk.end) }) + '</p>' +
        [15, 30, 45].map(function (m) { return '<button type="button" class="opt" data-act="pickMore" data-id="' + esc(tk.id) + '" data-m="' + m + '">' + I('clock') + te('more.opt', { n: m }) + '</button>'; }).join('') + closeBtn();
    } else if (sh.type === 'confirm' && tk) {
      var after = planShift(state.tasks, tk.id, sh.m);
      var changes = after.filter(function (a) {
        var o = findTask(a.id);
        return o && (o.start !== a.start || o.end !== a.end);
      });
      var warn = pastBed(after);
      body = '<h2>' + te('confirm.title', { title: taskTitle(tk), end: fmt(tk.end + sh.m) }) + '</h2><p class="sub">' + te('confirm.sub') + '</p><div class="diff">' +
        changes.map(function (a) {
          var o = findTask(a.id);
          return '<div class="diff-row"><b>' + esc(taskTitle(a)) + '</b><span>' + fmt(o.start) + '–' + fmt(o.end) + ' → ' + fmt(a.start) + '–' + fmt(a.end) + '</span></div>';
        }).join('') + '</div>' +
        (warn ? '<div class="banner" style="margin:0 0 14px">' + I('warn') + '<div>' + te('confirm.warn', { title: taskTitle(warn), end: fmt(warn.end), bed: fmt(bedtime()) }) + '</div></div>' : '') +
        '<button type="button" class="btn btn-primary btn-block" data-act="confirmShift" data-id="' + esc(tk.id) + '" data-m="' + sh.m + '" style="margin-bottom:8px">' + te('confirm.yes') + '</button>' + closeBtn();
    } else if(sh.type==='guestAdult'){
      body='<h2>Облачный ИИ · 18+</h2><p class="sub">Планировщик доступен без регистрации. Для подключения Cloud.ru действует ограничение закрытой беты: только совершеннолетние. Возраст не отправляется в облако.</p><label class="row"><input type="checkbox" id="guest-adult-check"><span>Подтверждаю, что мне исполнилось 18 лет</span></label><button class="btn btn-primary btn-block" data-act="guestAdultConfirm">Продолжить</button>'+closeBtn();
    } else if(sh.type==='cloudConsent'){
      body='<h2>Подключение облачного ИИ</h2><p>Закрытая тестовая версия 18+. Текст запроса, выбранные задачи и сводная статистика передаются в Cloud.ru Foundation Models. Не отправляйте имена, адреса, контакты, пароли и фото. Изменения расписания подтверждаются отдельно. Отключить ИИ можно в любой момент.</p><button class="btn btn-primary btn-block" data-act="cloudConsentAccept">Согласен, подключить</button><button class="btn btn-block" data-act="gigaSettings">Изменить или удалить ключ</button>'+closeBtn();
    } else if(sh.type==='betaGuide'){
      body='<h2>'+esc(extra('Обучение','Guide','Guía'))+'</h2><button class="btn btn-primary btn-block" data-act="betaGuideStart">'+esc(extra('Полное обучение','Full guide','Guía completa'))+'</button><button class="btn btn-ghost btn-block" data-act="betaGuideStart" data-mode="updated">'+esc(extra('Что нового в 2.0','What is new in 2.0','Novedades de 2.0'))+'</button>'+NP.tour.catalog().map(function(x){return '<button class="btn btn-ghost btn-block" data-act="betaGuideStart" data-chapter="'+esc(x.id)+'">'+esc(x.title)+'</button>';}).join('')+closeBtn();
    } else if (sh.type === 'betaProgress') {
      var pt=findTask(sh.id); if(!pt)return '';
      body='<h2>'+esc(taskTitle(pt))+'</h2>'+ (pt.stages||[]).map(function(z,i){return '<label class="row"><input type="checkbox" data-beta-stage="'+i+'" '+(z.done?'checked':'')+'><span class="row-label">'+esc(z.title)+'</span><small>'+z.minutes+' min</small></label>';}).join('')+
      '<div class="field"><label for="beta-percent">'+esc(extra('Выполнено, %','Completed, %','Completado, %'))+'</label><input id="beta-percent" class="input" type="number" min="0" max="100" value="'+(pt.progress||0)+'" '+((pt.stages||[]).length?'disabled':'')+'></div>'+((pt.stages||[]).length?'<p class="note">Прогресс рассчитывается по этапам.</p>':'<div class="percent-grid">'+Array.from({length:11},function(_,i){return '<button class="btn btn-ghost" data-act="quickPercent" data-percent="'+(i*10)+'" aria-pressed="'+((pt.progress||0)===i*10)+'">'+(i*10)+'%</button>';}).join('')+'</div>')+'<div class="field"><label for="beta-reason">'+esc(extra('Причина паузы (необязательно)','Pause reason (optional)','Motivo de pausa (opcional)'))+'</label><input id="beta-reason" class="input" maxlength="200" value="'+esc(pt.pauseReason||'')+'"></div><button class="btn btn-primary btn-block" data-act="betaProgressSave">'+te('common.save')+'</button>'+closeBtn();
    } else if (sh.type === 'add') {
      body = '<h2>' + te('add.title') + '</h2><p class="sub">' + te('add.sub') + '</p>' +
        '<div class="field"><label for="add-title">' + te('field.title') + '</label><input class="input" id="add-title" type="text" maxlength="60" autocomplete="off" placeholder="' + esc(t('add.ph')) + '"></div>' +
        '<div class="two"><div class="field"><label for="add-start">' + te('add.start') + '</label><input class="input" id="add-start" type="time" value="' + fmt(Math.min(1380, Math.max(sh.start || 0, 0))) + '"></div>' +
        '<div class="field"><label for="add-end">' + te('add.end') + '</label><input class="input" id="add-end" type="time" value="' + fmt(Math.min(1439, (sh.start || 0) + 45)) + '"></div></div>' +
        '<div class="field"><label for="add-cat">' + te('add.type') + '</label><select class="input" id="add-cat">' +
        ['homework', 'exam', 'rest', 'other'].map(function (k) { return '<option value="' + k + '">' + te('cat.' + k) + '</option>'; }).join('') + '</select></div>' +
        '<details class="set-card" style="padding:12px;margin:12px 0"><summary>'+esc(extra('Дополнительные параметры','Additional options','Opciones adicionales'))+'</summary><div class="field"><label for="add-category">'+esc(extra('Своя категория','Custom category','Categoría propia'))+'</label><input id="add-category" class="input" maxlength="60"></div><div class="field"><label for="add-stages">'+esc(extra('Этапы: каждый с новой строки, через | минуты','Stages: one per line, | minutes','Etapas: una por línea, | minutos'))+'</label><textarea id="add-stages" class="input" rows="4" placeholder="Теория | 15"></textarea></div></details>' +
        '<div class="err" id="sheet-err"></div><button type="button" class="btn btn-primary btn-block" data-act="addSave" style="margin-bottom:8px">' + te('add.save') + '</button>' + closeBtn();
    } else if (sh.type === 'remove') {
      var avail = TEMPLATE.filter(function (x) { return x.cat !== 'school' && state.tomorrow.removed.indexOf(x.id) < 0; });
      body = '<h2>' + te('remove.title') + '</h2><p class="sub">' + te('remove.sub') + '</p>' +
        (avail.length ? avail.map(function (x) { return '<button type="button" class="opt" data-act="removeTomorrow" data-id="' + esc(x.id) + '">' + I('trash') + esc(t('tpl.' + x.id)) + '</button>'; }).join('') : '<p class="sub">' + te('remove.none') + '</p>') + closeBtn();
    } else if (sh.type === 'aiPlan' && ai.result) {
      var r = ai.result;
      var keep = state.tasks.filter(function (x) { return x.status !== 'done'; });
      var confAdd = r.tasks.filter(function (n) { return keep.some(function (o) { return n.start < o.end && o.start < n.end; }); }).length;
      var lateAi = pastBed(r.tasks.map(function (n) { return { title: n.title, start: n.start, end: n.end, status: 'pending' }; }));
      body = '<h2>' + te('aiplan.title') + '</h2><p class="sub">' + esc(r.note || t('aiplan.note')) + '</p><div class="diff">' +
        r.tasks.map(function (n) { return '<div class="diff-row"><b>' + esc(n.title) + '</b><span>' + fmt(n.start) + '–' + fmt(n.end) + '</span></div>'; }).join('') + '</div>' +
        (confAdd ? '<div class="banner" style="margin:0 0 12px">' + I('warn') + '<div>' + te('aiplan.conflict', { n: confAdd }) + '</div></div>' : '') +
        (lateAi ? '<div class="banner" style="margin:0 0 12px">' + I('warn') + '<div>' + te('aiplan.late', { title: lateAi.title, end: fmt(lateAi.end), bed: fmt(bedtime()) }) + '</div></div>' : '') +
        '<button type="button" class="btn btn-primary btn-block" data-act="aiApply" data-mode="add" style="margin-bottom:8px">' + te('aiplan.add') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-act="aiApply" data-mode="replace" style="margin-bottom:8px">' + te('aiplan.replace') + '</button>' + closeBtn();
    } else if (sh.type === 'profile') {
      body = '<h2>' + te('profile.title') + '</h2><p class="sub">' + te('profile.sub') + '</p>' + profileFields(state.profile) +
        '<div class="err" id="form-err" role="alert"></div><button type="button" class="btn btn-primary btn-block" data-act="saveProfile" style="margin-bottom:8px">' + te('common.save') + '</button>' + closeBtn();
    } else if (sh.type === 'logout') {
      body = '<h2>' + te('logout.title') + '</h2><p class="sub">' + te('logout.sub') + '</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="doLogout" style="margin-bottom:8px">' + te('logout.yes') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-act="openSettings" style="margin-bottom:8px">' + te('logout.export') + '</button>' + closeBtn();
    } else if (sh.type === 'reset') {
      body = '<h2>' + te('reset.title') + '</h2><p class="sub">' + te('reset.sub') + '</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="doReset" style="margin-bottom:8px">' + te('reset.yes') + '</button>' + closeBtn();
    } else {
      return '';
    }
    return '<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true">' + body + '</div></div>';
  }

  /* ---------- отрисовка ---------- */
  function autosize() {
    var ta = document.getElementById('ai-text');
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 140) + 'px';
  }
  /* тексты, которые лежат прямо в HTML-странице, а не рисуются скриптом */
  function applyStatic() {
    document.getElementById('brand-tag').textContent = 'DAY STUDIO / 4.4';
    var fab = document.getElementById('fab');
    fab.innerHTML = I('plus') + te('fab');
    fab.setAttribute('aria-label', t('fab.aria'));
    document.getElementById('who').setAttribute('aria-label', t('set.title'));
  }
  function betaNav(){var items=[['home','clock',extra('Главная','Home','Inicio')],['ai','spark','ИИ',''],['stats','target',extra('Статистика','Stats','Estadísticas')]];return '<nav class="beta-nav glass" data-tour="beta-nav" aria-label="'+esc(extra('Разделы','Sections','Secciones'))+'">'+items.map(function(x){return '<button type="button" data-act="betaPage" data-page="'+x[0]+'" aria-current="'+(((ui.page==='plan'?'home':ui.page)||'home')===x[0]?'page':'false')+'">'+I(x[1])+'<span>'+esc(x[0]==='ai'?extra('ИИ','AI','IA'):x[2])+'</span></button>';}).join('')+'<button type="button" data-act="openSettings">'+I('palette')+'<span>'+esc(extra('Настройки','Settings','Ajustes'))+'</span></button></nav>';}
  function betaHomeLinks(){return '<div class="card glass pad beta-shortcuts"><button class="btn btn-ghost btn-block" data-act="betaPage" data-page="ai">'+esc(extra('Спросить ИИ','Ask AI','Preguntar a IA'))+'</button><button class="btn btn-ghost btn-block" data-act="openCalendar">'+esc(extra('Напоминания и календарь','Reminders and calendar','Recordatorios y calendario'))+'</button><button class="btn btn-ghost btn-block" data-act="betaOverview">'+esc(extra('Полный обзор дня','Full day overview','Vista completa del día'))+'</button></div>';}
  function betaPlanLinks(){return '<div class="card glass pad beta-shortcuts"><button class="btn btn-ghost btn-block" data-act="openPresets">'+esc(extra('Пресеты','Presets','Plantillas'))+'</button><button class="btn btn-ghost btn-block" data-act="openRoutine">'+esc(extra('Календарь','Calendar','Calendario'))+'</button><button class="btn btn-ghost btn-block" data-act="openTimetable">'+esc(extra('Расписание занятий','Class timetable','Horario de clases'))+'</button></div>';}
  var lastMainMinute=-1,lastMainDate='';
  function renderMain() {
    lastMainMinute=nowMin();lastMainDate=state.date;
    if(!state.profile){state.profile={guest:true,name:'Гость',nick:'guest',age:0};save();}
    var reg = false;
    var who = document.getElementById('who');
    var main = document.getElementById('main');
    NP.i18n.setLang(state.settings.lang);
    applyTheme();
    applyBg();
    applyStatic();
    if (reg && player.url) closePlayer();
    if (reg && focus.id) closeFocus();
    playerLabels();
    focusDraw();
    FX.setEnabled(state.settings.sound !== false);
    document.getElementById('fab').hidden = reg || !!ui.sheet || (!ui.fullOverview&&['ai','stats'].includes(ui.page)) || ui.dayOffset>0;
    if (reg) who.hidden = true;
    else {
      who.hidden = false;
      who.innerHTML = state.profile.guest?I('palette')+'<span>'+esc(extra('Локально','Local','Local'))+'</span>':avatarHtml(false) + '<span>@' + esc(state.profile.nick) + '</span>';
    }
    main.className = ui.enter ? 'enter' : '';
    if(!legalAccepted){who.hidden=true;document.getElementById('fab').hidden=true;main.innerHTML=legalPanel();return;}
    document.body.classList.toggle('beta-navigation',!reg&&legalAccepted);
    main.innerHTML = reg ? viewRegister() : (ui.fullOverview ? viewHome()+activityBlock()+betaInsightsCard() : viewHome(ui.page||'home'))+betaNav();
    ui.enter = false;
    ui.pop = null;
    autosize();
    hydrateImages();
    var log=document.getElementById('qchat-log');if(log)log.scrollTop=log.scrollHeight;
  }
  function renderSheet() {
    var host = document.getElementById('sheet');
    var old = host.querySelector('.sheet');
    var top = old ? old.scrollTop : 0;
    var folds=old?Array.from(old.querySelectorAll('.beta-fold')).map(function(x){return x.classList.contains('beta-open');}):[];
    var type = ui.sheet ? ui.sheet.type : '';
    var same = host.dataset.type === type && !!old;
    host.innerHTML = sheetHtml();
    host.dataset.type = host.querySelector('.sheet') ? type : '';
    var sh = host.querySelector('.sheet');
    if (sh && same) {
      /* та же шторка перерисована (например, сменили настройку): без повторной анимации появления */
      sh.style.animation = 'none';
      host.querySelector('.scrim').style.animation = 'none';
      sh.querySelectorAll('.beta-fold').forEach(function(x,i){if(folds[i]){x.classList.add('beta-open');x.querySelector('.beta-fold-toggle').setAttribute('aria-expanded','true');}});
      sh.scrollTop = top;
    }
    document.getElementById('fab').hidden = !legalAccepted || !state.profile || !!ui.sheet || ui.dayOffset>0 || (!ui.fullOverview && ['ai','stats'].indexOf(ui.page)>=0);
    if (sh && !same) {
      /* новая шторка: фокус внутрь (в поле ввода или на саму шторку), чтобы клавиатура работала с ней */
      var f = /^(add|custom|profile)$/.test(ui.sheet.type) ? host.querySelector('input[type="text"]') : null;
      if (!f) { sh.setAttribute('tabindex', '-1'); f = sh; }
      f.focus({ preventScroll: true });
    }
    hydrateImages();examDraw();
  }
  function render() { renderMain(); renderSheet(); }

  /* ---------- гид: Claude показывает приложение ---------- */
  function startTour(opts) {
    if (!state.profile || NP.tour.active() || ui.tourStarting) return;
    opts=opts||{};ui.tourStarting=true;
    ui.sheet=null;ui.fullOverview=!opts.chapter&&!opts.updated;render();
    window.scrollTo(0,0);
    setTimeout(function(){
      ui.tourStarting=false;if(!state.profile)return;
      NP.tour.start({chapter:opts.chapter,updated:opts.updated,beforeStep:function(step){
        if(step.page){ui.page=step.page;ui.fullOverview=false;}else ui.fullOverview=true;
        renderMain();
      },onDone:function(finished){
        state.guideSeen=true;save();ui.page='home';ui.fullOverview=false;render();
        window.scrollTo(0,0);FX.play(finished?'cheer':'tap');
      }});
    },250);
  }

  /* ---------- картинки: показ и загрузка ---------- */
  /* <img data-img-src="номер"> получает адрес из базы браузера, когда тот готов */
  var imageRequests=new WeakMap();
  function hydrateImages() {
    [].forEach.call(document.querySelectorAll('img[data-img-src]'), function (el) {
      var id=el.dataset.imgSrc;
      if(imageRequests.get(el)===id||el.dataset.npImage===id)return;
      imageRequests.set(el,id);
      NP.img.url(id).then(function(url){
        imageRequests.delete(el);
        if(!document.contains(el)||el.dataset.imgSrc!==id)return;
        if(url){el.src=url;el.dataset.npImage=id;}else dropMissingImage(id);
      }).catch(function(){imageRequests.delete(el);});
    });
  }
  /* картинки нет в базе (например, пришёл файл с другого устройства): убираем ссылку на неё */
  function dropMissingImage(id) {
    var changed = false;
    state.tasks.forEach(function (x) {
      if (x.imgs && x.imgs.indexOf(id) >= 0) { x.imgs = x.imgs.filter(function (i) { return i !== id; }); changed = true; }
    });
    if (state.timetable.photo === id) { state.timetable.photo = null; changed = true; }
    if (state.settings.bg === id) { state.settings.bg = null; changed = true; }
    if (state.settings.avatar === id) { state.settings.avatar = null; changed = true; }
    if (!changed) return;
    save();
    if (ui.sheet && ui.sheet.type === 'img' && ui.sheet.img === id) ui.sheet = null;
    if (!ai.typing()) render();
  }
  function handleImage(input) {
    var f = input.files && input.files[0], target = ui.imgTarget;
    input.value = '';
    if (!f || !target) return;
    if (target.kind === 'task') {
      var tk = findTask(target.id);
      if (!tk) return;
      if ((tk.imgs || []).length >= 3) { FX.play('warn'); toast(t('img.err.max'), false); return; }
    }
    NP.img.add(f, target.kind === 'avatar' ? 400 : 0).then(function (id) {
      /* фото расписания, фон и аватарка бывают только по одному: старое удаляем */
      var single = { tt: [state.timetable, 'photo'], bg: [state.settings, 'bg'], avatar: [state.settings, 'avatar'] }[target.kind];
      if (single) {
        var old = single[0][single[1]];
        single[0][single[1]] = id;
        if (old) NP.img.remove(old);
      } else {
        var cur = findTask(target.id);
        if (!cur) { NP.img.remove(id); return; }
        cur.imgs = (cur.imgs || []).concat(id).slice(0, 3);
      }
      save(); FX.play('add'); render();
      toast(t(target.kind === 'bg' ? 'toast.bg.set' : target.kind === 'avatar' ? 'toast.avatar.set' : 'toast.img.added'), false);
    }).catch(function (e) {
      var code = e && e.code;
      FX.play('warn');
      toast(t('img.err.' + (['type', 'big', 'read', 'store', 'unsupported'].indexOf(code) >= 0 ? code : 'read')), false);
    });
  }

  /* ---------- файл с данными ---------- */
  function exportFile() {
    return new File([JSON.stringify(NP.exportData(ui.exportDays), null, 2)], 'neopozdai-' + NP.dayKey(new Date()) + '.json', { type: 'application/json' });
  }
  /* на телефоне файл можно сразу отправить себе в мессенджер или на диск */
  function canShareFile() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] })); } catch (e) { return false; }
  }
  function qrLink(code) { return location.origin + location.pathname + '#np=' + code; }
  function openQr() {
    ui.sheet = { type: 'qr' };
    render();
    if (location.protocol === 'file:') return;
    var sh = ui.sheet;
    NP.packData().then(function (p) {
      if (ui.sheet !== sh) return;
      var link = qrLink(p.code), svg = window.QR && QR.svg(link);
      if (!svg) { sh.err = true; renderSheet(); return; }
      sh.link = link; sh.svg = svg; sh.days = p.days;
      renderSheet();
    }).catch(function () { if (ui.sheet === sh) { sh.err = true; renderSheet(); } });
  }
  /* открыли ссылку из QR-кода: убираем данные из адреса и предлагаем загрузить */
  function checkHashImport() {
    var h = location.hash;
    if (h.indexOf('#np=') !== 0) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    NP.unpackData(h.slice(4)).then(function (r) {
      if (!r.ok) { FX.play('warn'); toast(t(r.code === 'unreadable' ? 'import.err.link' : 'import.err.' + r.code), false); return; }
      ui.importData = r;
      ui.sheet = { type: 'import' };
      FX.play('open');
      render();
    });
  }
  function handleIcs(input) {
    var f = input.files && input.files[0];
    if (!f) return;
    input.value = '';
    if (!/\.ics$/i.test(f.name)||f.type&&!['text/calendar','text/plain','application/octet-stream'].includes(f.type)) { toast(t('import.err.read'),false); return; }
    if (f.size > 5 * 1024 * 1024) { FX.play('warn'); toast(t('import.err.size'), false); return; }
    f.text().then(function (text) {
      var r = NP.parseIcs(text, new Date());
      if (!r.ok) { FX.play('warn'); toast(t('ics.err.' + r.code), false); return; }
      // то, что уже есть в плане (то же название и время), второй раз не добавляем
      var have = {};
      state.tasks.forEach(function (x) { have[taskTitle(x).toLowerCase() + '|' + x.start] = true; });
      var fresh = r.events.filter(function (ev) { return !have[ev.title.toLowerCase() + '|' + ev.start]; });
      ui.sheet = { type: 'icsImport', events: fresh, skipped: r.events.length - fresh.length };
      FX.play('open');
      render();
    }).catch(function () { FX.play('warn'); toast(t('import.err.read'), false); });
  }

  function downloadExport() {
    var payload = NP.exportData(ui.exportDays);
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'neopozdai-' + NP.dayKey(new Date()) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function handleFile(input) {
    var f = input.files && input.files[0];
    if (!f) return;
    if (!/\.json$/i.test(f.name)||f.type&&!['application/json','text/plain','application/octet-stream'].includes(f.type)) { input.value=''; toast(t('import.err.read'),false); return; }
    if (f.size > 2 * 1024 * 1024) { input.value = ''; FX.play('warn'); toast(t('import.err.size'), false); return; }
    f.text().then(function (text) {
      input.value = '';
      var r = NP.parseImport(text);
      if (!r.ok) { FX.play('warn'); toast(t('import.err.' + r.code), false); return; }
      ui.importData = r;
      ui.sheet = { type: 'import' };
      FX.play('open');
      render();
    }).catch(function () { input.value = ''; FX.play('warn'); toast(t('import.err.read'), false); });
  }

  /* ---------- действия ---------- */
  /* какой звук играет на какую кнопку; остальные кнопки играют короткий «тап», проверяемые формы звучат сами */
  var SOUND = {
    openSettings: 'open', openDone: 'open', openMore: 'open', openAdd: 'open', openRemove: 'open', openProfile: 'open', openGuide: 'open', openReset: 'open', openLogout: 'open',
    finish: 'done', undone: 'undo', undo: 'undo', del: 'warn', confirmShift: 'shift',
    aiApply: 'add', freedRest: 'add', freedNext: 'add', doLogout: 'warn', doReset: 'warn',
    openCalendar: 'open', toggleNotify: null, doIcs: null, testNotify: null,
    openTimetable: 'open', openExams: 'open', openJournal: 'open', openImg: 'open', delImg: 'warn', exDel: 'warn', exAdd: null, addImg: null, music: 'open', playMusic: null, playerMin: null, playerClose: null, testApi: null, saveApiKey: null,
    focusStart: 'open', focusPause: null, focusSkip: null, focusStop: 'undo',
    register: null, addSave: null, customSave: null, saveProfile: null, doImport: null, credit: null, scrim: null, aiGo: null
  };
  var A = {
    openRadar:function(){ui.sheet={type:'radar',minutes:30};lastRadarMinute=-1;render();},
    radarMinutes:function(d){
      var n=Number(d.n);if(!ui.sheet||ui.sheet.type!=='radar'||[15,30,60].indexOf(n)<0)return;
      ui.sheet.minutes=n;document.querySelectorAll('[data-act="radarMinutes"]').forEach(function(el){setAttr(el,'aria-pressed',String(Number(el.dataset.n)===n));});radarRefresh(true);
    },
    radarCopy:function(){
      var field=document.getElementById('radar-share-text');if(!field)return;
      function fallback(){field.focus();field.select();var ok=false;try{ok=document.execCommand('copy');}catch(e){}toast(ok?extra('Итог скопирован','Summary copied','Resumen copiado'):extra('Выделено — скопируй вручную','Selected — copy manually','Seleccionado: copia manualmente'),false);}
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(field.value).then(function(){toast(extra('Итог скопирован','Summary copied','Resumen copiado'),false);},fallback);
      else fallback();
    },
    acceptLegal:function(){if(!document.getElementById('legal-accept').checked||!document.getElementById('privacy-read').checked){document.getElementById('legal-error').textContent=extra('Отметь оба пункта','Check both boxes','Marca ambas casillas');return;}legalAccepted=true;writeFlag(legalKey,true);render();},
    openLegal:function(){ui.sheet={type:'legal'};render();},
    toggleExternal:function(){if(!NP.aiProvider.eligible()){if(state.profile.guest){ui.sheet={type:'guestAdult'};renderSheet();}else toast('Закрытая бета только 18+',false);return;}if(!NP.aiProvider.configured()){if(window.NPCloud&&window.NPCloud.configure)window.NPCloud.configure();else toast('Настройка доступна в Android APK',false);return;}if(NP.aiProvider.consent()){NP.aiProvider.setConsent(false);betaChat=[];ai.draft='';render();return;}ui.sheet={type:'cloudConsent'};render();},
    gigaSettings:function(){if(!NP.aiProvider.eligible()){if(state.profile.guest){ui.sheet={type:'guestAdult'};renderSheet();}else toast('Закрытая бета только 18+',false);return;}if(window.NPCloud&&window.NPCloud.configure)window.NPCloud.configure();},
    guestAdultConfirm:function(){var ck=document.getElementById('guest-adult-check');if(!ck||!ck.checked)return;NP.aiProvider.confirmGuestAdult();ui.sheet=null;render();A.toggleExternal();},
    cloudConsentAccept:function(){if(!NP.aiProvider.eligible()){toast(extra('Закрытая бета только 18+','Adult-only closed beta','Beta solo adultos'),false);return;}if(!NP.aiProvider.configured()){toast('Ключ GigaChat не подключён',false);return;}NP.aiProvider.setConsent(true);ui.sheet=null;render();},
    applyPhoto:function(){if(!photoPreview)return;photoPreview.forEach(function(d){state.timetable.days[d.day]={on:true,start:d.start,end:d.end,subjects:d.subjects};});state.timetable.on=true;photoPreview=null;NP.refreshToday();save();ui.sheet={type:'timetable'};render();},
    extraExam:function(d){if(examSession&&examSession.id!==d.id&&examRemaining()>0){toast(extra('Сначала заверши текущий экзамен','Finish the current exam first','Termina el examen actual'),false);return;}if(examSession&&examSession.id!==d.id)examSession=null;ui.sheet={type:'extraExam',id:d.id};render();examDraw();},
    extraExamStart:function(d){var m=Number(document.getElementById('extra-exam-min').value);if(!Number.isInteger(m)||m<1||m>300)return;examSession={id:d.id,end:Date.now()+m*60000,left:m*60000};renderSheet();examDraw();},
    extraExamPause:function(){if(!examSession||!examRemaining())return;if(examSession.end){examSession.left=Math.max(0,examSession.end-Date.now());examSession.end=0;}else examSession.end=Date.now()+examSession.left;examDraw();},
    extraExamFinish:function(d){examSession=null;ui.sheet={type:'done',id:d.id};render();},
    openAlarm:function(){alarmDraft={time:state.settings.wake,days:alarmDays()};ui.sheet={type:'alarm'};render();},
    alarmCalc:function(){var m=alarmPlan(),err=document.getElementById('alarm-error');if(m===null){err.textContent=extra('Выбери учебные дни и время сборов от 0 до 180 минут','Choose study days and 0–180 minutes to get ready','Elige días de estudio y 0–180 minutos de preparación');return;}err.textContent='';document.getElementById('alarm-time').value=fmt(m);},
    setAlarm:function(){var input=document.getElementById('alarm-time').value;if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(input)){document.getElementById('alarm-error').textContent=extra('Укажи время','Enter a time','Indica una hora');return;}var days=Array.from(document.querySelectorAll('[data-alarm-day]:checked')).map(function(e){return +e.value+1;});var a=document.createElement('a');a.href='np-reminder://alarm?hour='+Number(input.split(':')[0])+'&minute='+Number(input.split(':')[1])+'&days='+days.join(',');document.body.appendChild(a);a.click();a.remove();},
    openRoutine:function(){ui.sheet={type:'routine'};render();},
    routineMonth:function(){var v=document.getElementById('routine-from').value;if(!v)return;var d=new Date(v+'T12:00:00'),last=new Date(d.getFullYear(),d.getMonth()+1,0);document.getElementById('routine-to').value=NP.dayKey(last);},
    routineYear:function(){var v=document.getElementById('routine-from').value;if(!v)return;var d=new Date(v+'T12:00:00');d.setFullYear(d.getFullYear()+1);d.setDate(d.getDate()-1);document.getElementById('routine-to').value=NP.dayKey(d);},
    saveRoutine:function(){var id=document.getElementById('routine-preset').value,pp=presetList().find(function(p){return p.id===id;});if(!pp)return;var row={preset:id,from:document.getElementById('routine-from').value,to:document.getElementById('routine-to').value,days:Array.from(document.querySelectorAll('[data-routine-day]:checked')).map(function(e){return +e.value;})};var list=state.presets.slice();if(!list.some(function(p){return p.id===id;})){if(list.length>=20)return;list.push(pp);}if(!NP.cleanRoutineRanges([row],list).length){document.getElementById('routine-error').textContent=extra('Проверь даты (до года) и дни недели','Check dates (up to one year) and weekdays','Revisa fechas (hasta un año) y días');return;}state.presets=list;state.routineRanges=NP.cleanRoutineRanges(state.routineRanges.concat(row),list);save();render();},
    removeRoutine:function(d){var i=+d.i;if(Number.isInteger(i)&&i>=0&&i<state.routineRanges.length){state.routineRanges.splice(i,1);save();render();}},
    previewRoutine:function(){var rows=NP.routinePreview(document.getElementById('routine-from').value,document.getElementById('routine-to').value);if(!rows.length){document.getElementById('routine-error').textContent=extra('Проверь даты','Check dates','Revisa fechas');return;}ui.sheet={type:'routinePreview',rows:rows};render();},
    openRewards:function(){ui.sheet={type:'rewards'};render();},
    chooseMascot:function(d){var m=rewardMascots.find(function(m){return m.id===d.id;});if(m&&NP.streak().best>=m.n){state.mascotChoice=m.id;save();render();}},
    openPresets:function(){ui.sheet={type:'presets'};render();},
    savePreset:function(){var name=document.getElementById('preset-name').value.trim();if(!name||state.presets.length>=20)return;state.presets.push({id:NP.newId('p'),name:name,tasks:state.tasks.slice(0,30).map(function(t){return {id:t.id,title:t.id==='t1'?extra('Уроки','Classes','Clases'):taskTitle(t),cat:t.cat,start:t.start,end:t.end,status:'pending',shiftedBy:0};})});save();render();},
    selectPreset:function(d){ui.sheet={type:'presetAssign',id:d.id};render();},
    assignPreset:function(d){var pp=presetList().find(function(p){return p.id===d.id;});if(!pp)return;if(!state.presets.some(function(p){return p.id===pp.id;})){if(state.presets.length>=20)return;state.presets.push(pp);}for(var i=0;i<7;i++)if(state.presetWeek[i]===pp.id)delete state.presetWeek[i];document.querySelectorAll('[data-preset-day]:checked').forEach(function(e){state.presetWeek[+e.value]=pp.id;});save();ui.sheet=null;render();},
    clearWeek:function(){if(confirm(extra('Сбросить назначения недели?','Reset weekly assignments?','¿Restablecer asignaciones?'))){state.presetWeek={};save();render();}},
    applyPresetToday:function(d){var pp=presetList().find(function(p){return p.id===d.id;});if(!pp||!confirm(extra('Заменить незавершённые задачи сегодняшнего дня?','Replace unfinished tasks today?','¿Reemplazar tareas pendientes de hoy?')))return;mutate(function(){var done=state.tasks.filter(function(t){return t.status==='done';});state.tasks=done.concat(NP.presetTasks(pp,new Date()).filter(function(t){return !done.some(function(x){return x.title===t.title&&x.cat===t.cat;});}));},null);ui.sheet=null;render();},
    adaptPreset:function(d){var pp=presetList().find(function(p){return p.id===d.id;});if(!pp)return;var g=presetProposal(),changes=[];pp.tasks.forEach(function(t,i){var x=g[t.cat+'|'+taskTitle(t)];if(x&&x.n>=2){var old=t.end-t.start,next=Math.max(10,Math.min(240,old+Math.round(x.sum/x.n/5)*5));if(next!==old)changes.push({i:i,title:taskTitle(t),old:old,next:next});}});if(!changes.length){toast(extra('Пока недостаточно подробных данных','Not enough detailed history yet','Aún faltan datos'),false);return;}proposal={preset:pp,changes:changes};ui.sheet={type:'presetProposal'};render();},
    acceptProposal:function(){if(!proposal||state.presets.length>=20)return;var p=JSON.parse(JSON.stringify(proposal.preset)),chosen=Array.from(document.querySelectorAll('[data-adapt]:checked')).map(function(e){return proposal.changes[+e.value];});chosen.forEach(function(c){p.tasks[c.i].end=p.tasks[c.i].start+c.next;});p.tasks.sort(function(a,b){return a.start-b.start;});for(var i=1;i<p.tasks.length;i++){var d=p.tasks[i-1].end-p.tasks[i].start;if(d>0){p.tasks[i].start+=d;p.tasks[i].end+=d;}}if(p.tasks.some(function(t){return t.end>1440;})){toast(extra('План выходит за сутки','Plan exceeds one day','El plan supera un día'),false);return;}p.id=NP.newId('p');p.name=(p.name+' · '+extra('адаптация','adapted','adaptada')).slice(0,60);state.presets.push(p);save();proposal=null;ui.sheet={type:'presets'};render();},
    openReports:function(){reportText='';ui.sheet={type:'reports'};render();},
    reportPeriod:function(d){if(reportBusy)return;reportDays=['month','year'].indexOf(d.n)>=0?d.n:[1,7,30].indexOf(+d.n)>=0?+d.n:7;reportText='';render();},
    requestReport:function(){if(reportBusy)return;if(!NP.aiProvider.available()){reportText=extra('Облачный ИИ пока отключён','Cloud AI is disabled','IA desactivada');render();return;}reportBusy=true;render();NP.aiReport(reportDays).then(function(s){reportText=String(s).slice(0,8000);}).catch(function(){reportText=extra('Не удалось получить локальный отчёт','Local report failed','Error de informe local');}).finally(function(){reportBusy=false;render();});},
    selectDay:function(d){var n=Number(d.offset);if(Number.isInteger(n)&&n>=0&&n<=6){ui.dayOffset=n;ui.expandedTask=null;ui.page='home';ui.fullOverview=false;render();}},
    taskExpand:function(d){if(findTask(d.id)){ui.expandedTask=ui.expandedTask===d.id?null:d.id;render();}},
    trackStart:function(d){var t=findTask(d.id);if(t&&t.status!=='done'&&!t.actualStart){t.actualStart=Date.now();t.pausedMs=0;t.pausedAt=null;save();render();}},
    taskPauseToggle:function(d){var t=findTask(d.id);if(!t||!t.actualStart||t.status==='done')return;mutate(function(){NP.taskPause(t,!t.pausedAt);if(focus.id===t.id&&!focus.paused&&t.pausedAt)A.focusPause();},null);},
    quickPercent:function(d){var el=document.getElementById('beta-percent');if(el){el.value=String(Number(d.percent));document.querySelectorAll('[data-act="quickPercent"]').forEach(function(b){b.setAttribute('aria-pressed',String(Number(b.dataset.percent)===Number(d.percent)));});}},
    betaProgress:function(d){ui.sheet={type:'betaProgress',id:d.id};renderSheet();},
    betaProgressSave:function(){var tk=findTask(ui.sheet.id);if(!tk)return;NP.takeSnapshot();var v=Number(document.getElementById('beta-percent').value);if(!Number.isFinite(v))return;(tk.stages||[]).forEach(function(z,i){var c=document.querySelector('[data-beta-stage="'+i+'"]');if(c)z.done=c.checked;});var total=(tk.stages||[]).reduce(function(a,z){return a+z.minutes;},0);tk.progress=total?Math.round(100*tk.stages.reduce(function(a,z){return a+(z.done?z.minutes:0);},0)/total):Math.max(0,Math.min(100,v));tk.pauseReason=document.getElementById('beta-reason').value.trim();if(tk.progress===100){NP.taskFinishClock(tk,Date.now());tk.status='done';}ui.sheet=null;save();render();},
    betaFold:function(d,el){var group=el.parentElement;var open=group.classList.toggle('beta-open');el.setAttribute('aria-expanded',String(open));},
    betaPage:function(d){if(['home','plan','ai','stats'].indexOf(d.page)<0)return;ui.page=d.page==='plan'?'home':d.page;ui.fullOverview=false;ui.sheet=null;ui.dayOffset=0;render();window.scrollTo(0,0);},
    betaOverview:function(){ui.fullOverview=true;render();window.scrollTo(0,0);},
    openSettings: function () { ui.sheet = { type: 'settings' }; render(); },
    closeSheet: function () { ui.sheet = null; render(); },
    scrim: function (d, el, e) { if (e.target === el) { ui.sheet = null; render(); } },

    openDone: function (d) { ui.sheet = { type: 'done', id: d.id }; render(); },
    finish: function (d) {
      var freed = +d.freed, slot = null;
      /* закрываем шторку до перерисовки: карточка перерисуется один раз и «хлопок» не прервётся */
      ui.pop = d.id; ui.sheet = null;
      mutate(function () {
        var tk = findTask(d.id); if (!tk) return;
        if(tk.originalStart==null)tk.originalStart=tk.start;if(tk.originalEnd==null)tk.originalEnd=tk.end;NP.taskFinishClock(tk,Date.now());tk.status = 'done';tk.progress=100;(tk.stages||[]).forEach(function(z){z.done=true;});
        if (freed > 0) { slot = { slotEnd: tk.end, slotStart: tk.end - freed }; tk.end -= freed; }
      }, null);
      FX.haptic(18);
      if (slot) { ui.sheet = { type: 'freed', freed: freed, slotStart: slot.slotStart, slotEnd: slot.slotEnd }; renderSheet(); }
      else {
        toast(t('toast.taskdone'), true);
        var all = state.tasks.length && state.tasks.every(function (x) { return x.status === 'done'; });
        if (all) setTimeout(function () { FX.play('cheer'); }, 450);
      }
    },
    finishLate: function(d) {
      var m=Number(d.m), tk=findTask(d.id);
      if(!tk||tk.status==='done'||[10,20,30].indexOf(m)<0)return;
      var after=planShift(state.tasks,d.id,m);
      if(after.some(function(x){return x.end>2880;})){toast(t('err.time'),false);return;}
      var lang=NP.i18n.lang, msg=lang==='es'?'¿Finalizar y ajustar el horario?':lang==='en'?'Finish and adjust the schedule?':'Завершить задачу и сдвинуть расписание?';
      if(!window.confirm(msg+(pastBed(after)?' ⚠':'')))return;
      ui.pop=d.id;ui.sheet=null;
      mutate(function(){state.tasks=after;var task=findTask(d.id);if(task){task.status='done';task.progress=100;(task.stages||[]).forEach(function(z){z.done=true;});NP.taskFinishClock(task,Date.now());}},null);
      FX.play('done');FX.haptic(18);toast(t('toast.taskdone'),true);
    },
    freedRest: function () {
      var sh = ui.sheet;
      mutate(function () { state.tasks.push({ id: 'u' + Date.now(), title: t('freed.resttitle'), start: sh.slotStart, end: sh.slotEnd, cat: 'rest', status: 'pending', shiftedBy: 0 }); }, null);
      ui.sheet = null; render(); toast(t('toast.rest', { time: fmt(sh.slotStart) }), true);
    },
    freedNext: function (d) {
      var sh = ui.sheet, title = '';
      mutate(function () {
        var n = findTask(d.id); if (!n) return;
        var len = dur(n); n.start = sh.slotStart; n.end = sh.slotStart + len; title = taskTitle(n);
      }, null);
      ui.sheet = null; render(); toast(t('toast.moved', { title: title, time: fmt(sh.slotStart) }), true);
    },
    freedCustom: function () { ui.sheet = { type: 'custom', slotStart: ui.sheet.slotStart, slotEnd: ui.sheet.slotEnd }; render(); },
    customSave: function () {
      var v = document.getElementById('custom-title').value.trim();
      if (!v) { FX.play('warn'); document.getElementById('sheet-err').textContent = t('err.title'); return; }
      var sh = ui.sheet;
      FX.play('add');
      mutate(function () { state.tasks.push({ id: 'u' + Date.now(), title: v, start: sh.slotStart, end: sh.slotEnd, cat: 'other', status: 'pending', shiftedBy: 0 }); }, null);
      ui.sheet = null; render(); toast(t('toast.added', { title: v }), true);
    },

    openMore: function (d) { ui.sheet = { type: 'more', id: d.id }; render(); },
    pickMore: function (d) { ui.sheet = { type: 'confirm', id: d.id, m: +d.m }; render(); },
    confirmShift: function (d) {
      mutate(function () { state.tasks = planShift(state.tasks, d.id, +d.m); }, null);
      ui.sheet = null; render(); toast(t('toast.shifted'), true);
    },

    undone: function (d) { mutate(function () { var tk = findTask(d.id); if (tk) {tk.status = 'pending';tk.progress=0;(tk.stages||[]).forEach(function(z){z.done=false;});tk.actualEnd=null;tk.actualStart=null;tk.pausedAt=null;tk.pausedMs=0;} }, null); },
    undo: undo,
    restoreSchool:function(){try{mutate(function(){NP.restoreSchoolToday();},null);toast(extra('Школа восстановлена','School restored','Clases restauradas'),true);}catch(e){toast(e.message,false);}},
    confirmDelete:function(d){var tk=findTask(d.id);if(!tk)return;if(window.confirm(tk.cat==='school'?extra('Убрать школу только на сегодня? Расписание других дней сохранится.','Remove school for today only?','¿Quitar clases solo hoy?'):extra('Удалить задачу «','Delete task “','¿Eliminar tarea «')+taskTitle(tk)+extra('»?','”?','»?')))A.del(d);},
    del: function (d) {
      var title = '';
      if(focus.id===d.id)closeFocus();if(examSession&&examSession.id===d.id)examSession=null;
      mutate(function () { var tk = findTask(d.id); title = tk ? taskTitle(tk) : ''; if(tk&&tk.cat==='school')NP.skipSchoolToday();else state.tasks = state.tasks.filter(function (x) { return x.id !== d.id; }); }, null);
      toast(t('toast.deleted', { title: title }), true);
    },

    openAdd: function () {
      var last = sorted(state.tasks).filter(function (x) { return x.status !== 'done'; }).pop();
      var start = Math.max(nowMin(), last ? last.end : 0);
      start = Math.ceil(start / 5) * 5;
      ui.sheet = { type: 'add', start: start }; render();
    },
    addSave: function () {
      var title = document.getElementById('add-title').value.trim();
      var s = document.getElementById('add-start').value, e = document.getElementById('add-end').value;
      var err = document.getElementById('sheet-err');
      if (!title) { FX.play('warn'); err.textContent = t('err.addtitle'); return; }
      if (!s || !e) { FX.play('warn'); err.textContent = t('err.addtime'); return; }
      if (toMin(e) <= toMin(s)) { FX.play('warn'); err.textContent = t('err.addorder'); return; }
      var cat = document.getElementById('add-cat').value;
      var category=document.getElementById('add-category').value.trim().slice(0,60);
      var stages=document.getElementById('add-stages').value.split(/\n/).slice(0,40).map(function(line){var a=line.split('|');return {title:a[0].trim().slice(0,100),minutes:Math.max(1,Math.min(1440,Number(a[1])||15)),done:false};}).filter(function(x){return x.title;});
      FX.play('add');
      mutate(function () { state.tasks.push({ id: NP.newId('u'), title: title, start: toMin(s), end: toMin(e), cat: cat, category:category, stages:stages, progress:0, status: 'pending', shiftedBy: 0 }); }, null);
      ui.sheet = null; render(); toast(t('toast.added', { title: title }), true);
    },

    fatigue: function (d) { mutate(function () { state.fatigue = (state.fatigue === +d.i) ? null : +d.i; }, null); },
    buffer: function () { mutate(function () { state.tomorrow.buffer = !state.tomorrow.buffer; }, t(state.tomorrow.buffer ? 'toast.buf.on' : 'toast.buf.off')); },
    openRemove: function () { ui.sheet = { type: 'remove' }; render(); },
    removeTomorrow: function (d) {
      var name = t('tpl.' + d.id);
      mutate(function () { state.tomorrow.removed.push(d.id); }, null);
      ui.sheet = null; render(); toast(t('toast.removed', { title: name }), true);
    },
    restoreAll: function () { mutate(function () { state.tomorrow.removed = []; }, t('toast.restored')); },

    aiQuick:function(d){if(ai.busy)return;var q=quickPrompts[Number(d.i)];if(!q)return;betaChatMode=q[0]==='chat';ai.draft=extra(q[1],q[2],q[3]);quickInstruction=q[4];render();A.aiGo();},
    aiMode:function(d){if(ai.busy)return;betaChatMode=d.mode==='chat';ai.msg='';render();},
    aiClearChat:function(){if(ai.busy)return;betaChat=[];render();},
    aiDiagnostic:function(){if(ai.busy)return;if(!NP.aiProvider.available()){ai.msg=extra('Облачный ИИ не подключён','Cloud AI not connected','IA no conectada');render();return;}var ctl=new AbortController();ai.ctl=ctl;ai.busy=true;ai.msg=extra('Тест движка…','Testing engine…','Probando motor…');render();NP.aiProvider.test({signal:ctl.signal}).then(function(answer){if(ctl.signal.aborted||ai.ctl!==ctl)return;ai.msg='TEST: '+String(answer).slice(0,500);}).catch(function(e){if(ctl.signal.aborted||ai.ctl!==ctl)return;ai.msg='TEST ERROR: '+String(e&&e.message||e).slice(0,800);}).finally(function(){if(ai.ctl===ctl){ai.busy=false;render();}});},
    qChatFree:function(){if(ai.busy)return;ai.draft='Когда я свободен сегодня?';render();A.aiGo();},
    qChatApply:function(d){
      var m=betaChat[Number(d.i)];if(ai.busy||!m||m.status||!m.proposal)return;
      try{
        if(m.proposal.kind==='control'){m.status='Команда обработана. Проверь результат или открытое окно.';NP.appControl.apply(m.proposal);var btn=document.querySelector('[data-act="qChatApply"][data-i="'+Number(d.i)+'"]');if(btn){var box=btn.parentElement;btn.remove();var dismiss=box.querySelector('[data-act="qChatDismiss"]');if(dismiss)dismiss.remove();var status=document.createElement('small');status.textContent=m.status;box.appendChild(status);}return;}
        var next=NP.aiProvider.apply(m.proposal);
        NP.takeSnapshot();state.tasks=next;save();
        m.status='Применено в расписании';render();toast('Расписание обновлено',true);
      }catch(e){m.status='Не применено: '+String(e.message||e);render();}
    },
    qChatDismiss:function(d){var m=betaChat[Number(d.i)];if(m&&m.proposal&&!m.status){m.status='Отклонено';render();}},
    aiGo: function () {
      var ta=document.getElementById('ai-text');if(ta)ai.draft=ta.value;
      var text=ai.draft.trim();if(ai.busy||!text)return;if(NP.aiProvider.configured()&&NP.aiProvider.eligible()&&!NP.aiProvider.consent()){ui.sheet={type:'cloudConsent'};render();return;}
      var history=betaChat.slice(-6).map(function(x){return {role:x.role,text:x.text.slice(0,400)};});
      betaChat.push({role:'user',text:text});betaChat=betaChat.slice(-24);
      ai.draft='';ai.msg='';quickInstruction='';
      var ctl=new AbortController();ai.ctl=ctl;ai.busy=true;ai.progress='Подготовка запроса…';var started=Date.now(),generationStarted=0;render();
      NP.aiProvider.respond(text,{signal:ctl.signal,history:history,onProgress:function(p){if(ctl.signal.aborted||ai.ctl!==ctl)return;var elapsed=Math.round((Date.now()-started)/1000);if(p.stage==='generate'&&!generationStarted)generationStarted=Date.now();var speed=generationStarted&&p.done? ' · '+(p.done/Math.max(1,(Date.now()-generationStarted)/1000)).toFixed(1)+' ток/с':'';ai.progress=(p.stage==='cloud'?'Запрос отправлен в облако':p.stage==='prepare'?'Подготовка файла модели':p.stage==='load'?'Загрузка модели':p.stage==='prompt'?'Читаю запрос: '+p.done+'/'+p.total+' токенов':'Генерирую ответ: '+p.done+' токенов'+speed)+' · '+elapsed+' с';var el=document.getElementById('qwen-progress');setText(el,ai.progress);}}).then(function(r){
        if(ctl.signal.aborted||ai.ctl!==ctl)return;
        betaChat.push({role:'assistant',text:r.answer,source:r.source,proposal:r.proposal||null,dataUsed:r.dataUsed||[]});betaChat=betaChat.slice(-24);
      }).catch(function(e){if(!ctl.signal.aborted&&ai.ctl===ctl)betaChat.push({role:'assistant',source:'local',text:'Не удалось получить ответ: '+String(e.message||e).slice(0,240)+'. Расписание не изменено.'});})
      .finally(function(){if(ai.ctl===ctl){ai.busy=false;render();}});
    },
    aiStop:function(){if(ai.ctl)ai.ctl.abort();ai.busy=false;render();},
    aiApply: function (d) {
      var res = ai.result; if (!res) return;
      mutate(function () {
        if (d.mode === 'replace') state.tasks = state.tasks.filter(function (x) { return x.status === 'done' || x.cat === 'school'; });
        res.tasks.forEach(function (n, i) {
          state.tasks.push({ id: 'u' + Date.now() + '_' + i, title: n.title, start: n.start, end: n.end, cat: n.cat, status: 'pending', shiftedBy: 0 });
        });
      }, null);
      ai.result = null; ai.draft = ''; ui.sheet = null; render(); toast(t('toast.planupdated'), true);
    },

    register: function () {
      if(!legalAccepted)return;
      var r = readProfile(), err = document.getElementById('form-err');
      if (r.err) { FX.play('warn'); err.textContent = r.err; return; }
      state.profile = r.p;
      if (r.regime) {
        state.settings.wake = r.regime.wake;
        state.settings.sleep = r.regime.sleep;
      }
      ui.enter = true; ui.sheet = null;
      save(); render(); window.scrollTo(0, 0);
      FX.play('cheer'); FX.haptic(20);
      if (!state.guideSeen) startTour();
      else toast(t('toast.hello', { name: r.p.name }), false);
    },
    proInterest: function () {
      if (state.settings.proInterest) { toast(t('toast.pro.already'), false); return; }
      state.settings.proInterest = true;
      save();
      render();
      toast(t('toast.pro'), false);
    },
    openProfile: function () { if(state.profile.guest){A.openSettings();return;}ui.sheet = { type: 'profile' }; render(); },
    saveProfile: function () {
      var r = readProfile(), err = document.getElementById('form-err');
      if (r.err) { FX.play('warn'); err.textContent = r.err; return; }
      state.profile = r.p; ui.sheet = null; save(); render(); FX.play('add'); toast(t('toast.saved'), false);
    },
    openLogout: function () { ui.sheet = { type: 'logout' }; render(); },
    doLogout: function () {
      NP.aiProvider.clearGuestAdult();if(ai.ctl)ai.ctl.abort();ai.ctl=null;ai.busy=false;betaChat=[];ai.draft='';examSession=null;photoPreview=null;
      var lang = state.settings.lang, hue = state.settings.hue, theme = state.settings.theme, graphics=state.settings.graphics;
      NP.resetState(); ui = newUi();
      /* язык и цвет остаются: это не данные профиля */
      state.settings.lang = lang; state.settings.hue = hue; state.settings.theme = theme;state.settings.graphics=graphics||'auto';
      NP.i18n.setLang(lang);
      save(); NP.syncFlush(); render(); window.scrollTo(0, 0);
      if (NP.img.supported) NP.img.gc(NP.usedImageIds());
    },
    openReset: function () { ui.sheet = { type: 'reset' }; render(); },
    doReset: function () {
      mutate(function () { state.tasks = buildPlan([], false); state.fatigue = null; state.tomorrow = { buffer: false, removed: [] }; }, null);
      ui.sheet = null; render(); toast(t('toast.reset'), true);
    },

    widgetPrivacy:function(){if(NP.widget){NP.widget.togglePrivacy();render();}},
    setLang: function (d) {
      state.settings.lang = d.l;
      NP.i18n.setLang(d.l);
      save(); render();
    },
    setHue: function (d) {
      state.settings.hue = +d.h; state.settings.theme = null;
      save(); render();
    },
    setTheme: function (d) {
      state.settings.theme = NP.THEMES.indexOf(d.t) >= 0 ? d.t : null;
      save(); render();
    },

    /* уведомления браузера: разрешение нужно спрашивать прямо из нажатия */
    toggleNotify: function () {
      var perm = R.permission();
      if (perm === 'unsupported') { FX.play('warn'); toast(t('toast.notif.unsupported'), false); return; }
      if (state.settings.notify && perm === 'granted') {
        state.settings.notify = false; save(); render(); toast(t('toast.notif.off'), false); return;
      }
      if (perm === 'denied') { FX.play('warn'); toast(t('toast.notif.denied'), false); return; }
      R.request().then(function (p) {
        if (p === 'granted') {
          state.settings.notify = true; save(); render();
          FX.play('cheer'); R.test(); toast(t('toast.notif.on'), false);
        } else {
          FX.play('warn'); toast(t('toast.notif.refused'), false);
        }
      });
    },
    toggleNotifyTasks: function () {
      state.settings.notifyTasks = state.settings.notifyTasks === false;
      save(); render();
    },
    testNotify: function () { R.test(); toast(t('toast.notif.test'), false); },
    openCalendar: function () { ui.sheet = { type: 'calendar' }; render(); },
    calToggle: function (d) { ui.cal[d.k] = !ui.cal[d.k]; render(); },
    doIcs: function () {
      var text = R.buildIcs(ui.cal);
      if (!text) { FX.play('warn'); toast(t('err.calnone'), false); return; }
      var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'neopozdai-calendar.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      FX.play('add');
      toast(t('toast.icsdl'), false);
    },

    toggleSound: function () {
      state.settings.sound = state.settings.sound === false;
      FX.setEnabled(state.settings.sound);
      save(); render();
      if (state.settings.sound) FX.play('add');
    },
    expDays: function (d) { ui.exportDays = +d.d; render(); },
    doExport: function () {
      downloadExport();
      FX.play('add');
      toast(t('toast.exported'), false);
    },
    pickFile: function () { document.getElementById('import-file').click(); },
    shareExport: function () {
      navigator.share({ files: [exportFile()], title: t('data.share.title') }).catch(function (e) {
        if (!e || e.name !== 'AbortError') { downloadExport(); toast(t('toast.exported'), false); }
      });
    },
    openQr: openQr,
    copyQr: function () {
      var link = ui.sheet && ui.sheet.link;
      if (!link) return;
      var done = function () { FX.play('add'); toast(t('toast.qr.copied'), false); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { window.prompt('', link); });
      else window.prompt('', link);
    },
    shareQr: function () {
      var link = ui.sheet && ui.sheet.link;
      if (link) navigator.share({ title: 'НеОпоздай', url: link }).catch(function () {});
    },
    pickIcs: function () { document.getElementById('ics-file').click(); },
    icsAdd: function () {
      var evs = ui.sheet && ui.sheet.events;
      if (!evs || !evs.length) return;
      FX.play('add');
      mutate(function () {
        evs.forEach(function (ev, i) {
          state.tasks.push({ id: 'u' + Date.now() + '_c' + i, title: ev.title, start: ev.start, end: ev.end, cat: ev.cat, status: 'pending', shiftedBy: 0 });
        });
      }, null);
      ui.sheet = null; render(); toast(t('toast.ics.added', { n: evs.length }), true);
    },
    doImport: function () {
      if (!ui.importData) return;
      NP.aiProvider.clearGuestAdult();
      NP.applyImport(ui.importData.data);
      ui.importData = null; ui.sheet = null; ui.enter = true;
      render(); window.scrollTo(0, 0);
      FX.play('cheer'); FX.haptic(20);
      toast(t('toast.imported', { name: state.profile.name }), false);
    },

    /* расписание уроков */
    openTimetable: function () { ui.sheet = { type: 'timetable' }; render(); },
    ttToggle: function () {
      var tt = state.timetable;
      tt.on = !tt.on;
      if (tt.on) {
        /* первое включение: дни, где время ещё стандартное, берут время школы из настроек */
        tt.days.forEach(function (x) {
          if (x.start === TEMPLATE[0].start && x.end === TEMPLATE[0].end) { x.start = state.settings.schoolStart; x.end = state.settings.schoolEnd; }
        });
      }
      NP.refreshToday(); save(); render();
    },
    ttDay: function (d) {
      var x = state.timetable.days[+d.d];
      if (!x) return;
      x.on = !x.on;
      NP.refreshToday(); save(); render();
    },

    /* режим «Экзамен» */
    openExams: function () { ui.sheet = { type: 'exams' }; render(); },
    exAdd: function () {
      var subj = document.getElementById('ex-subj').value.trim(), date = document.getElementById('ex-date').value;
      var err = document.getElementById('sheet-err');
      if (!subj) { FX.play('warn'); err.textContent = t('err.exam.subject'); return; }
      if (!date || date < NP.dayKey(new Date())) { FX.play('warn'); err.textContent = t('err.exam.date'); return; }
      if (state.exams.length >= NP.MAX_EXAMS) { FX.play('warn'); err.textContent = t('err.exam.max'); return; }
      state.exams.push({ id: NP.newId('x'), subject: subj.slice(0, 30), date: date });
      state.exams.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      NP.refreshToday(); save(); FX.play('add'); render();
      toast(t('toast.exam.added', { s: subj }), false);
    },
    exDel: function (d) {
      state.exams = state.exams.filter(function (e) { return e.id !== d.id; });
      NP.refreshToday(); save(); render();
      toast(t('toast.exam.removed'), false);
    },

    /* итоги дней */
    openJournal: function () { ui.sheet = { type: 'journal' }; render(); },

    /* картинки */
    addImg: function (d) {
      ui.imgTarget = d.ref === 'task' ? { kind: 'task', id: d.id } : { kind: d.ref };
      document.getElementById('img-file').click();
    },
    clearBg: function () {
      var old = state.settings.bg;
      state.settings.bg = null; if (old) NP.img.remove(old);
      save(); render(); toast(t('toast.bg.cleared'), false);
    },
    clearAvatar: function () {
      var old = state.settings.avatar;
      state.settings.avatar = null; if (old) NP.img.remove(old);
      save(); render(); toast(t('toast.avatar.cleared'), false);
    },
    music: function () {},
    playMusic: function (d) { openPlayer(d.cat); renderMain(); },
    playerMin: function () {
      player.mini = !player.mini;
      document.getElementById('player').classList.toggle('mini', player.mini);
      playerLabels(); playerSize();
    },
    playerClose: function () { closePlayer(); renderMain(); },
    setView: function (d) {
      state.settings.homeView = d.view === 'now' ? 'now' : 'ring';
      save(); renderMain();
    },
    focusStart: function (d) {
      var tk = findTask(d.id);
      if (!tk) return;
      if (focus.id !== tk.id) { openFocus(tk); toast(t('focus.started', { n: FOCUS_WORK }), false); }
      renderMain();
    },
    focusPause: function () {
      if (focus.paused) { focus.end = Date.now() + focus.left; focus.paused = false; }
      else { focus.left = focusMs(); focus.paused = true; }
      focusDraw();scheduleFocus();
    },
    focusSkip: function () { focusNext(true); },
    focusStop: function () { closeFocus(); renderMain(); },
    openImg: function (d) { ui.sheet = { type: 'img', ref: d.ref, id: d.id, img: d.img }; render(); },
    closeImg: function () { ui.sheet = ui.sheet && ui.sheet.ref === 'tt' ? { type: 'timetable' } : null; render(); },
    delImg: function () {
      var sh = ui.sheet;
      if (!sh) return;
      if (sh.ref === 'tt') state.timetable.photo = null;
      else { var tk = findTask(sh.id); if (tk) tk.imgs = (tk.imgs || []).filter(function (i) { return i !== sh.img; }); }
      NP.img.remove(sh.img);
      save();
      ui.sheet = sh.ref === 'tt' ? { type: 'timetable' } : null;
      render(); toast(t('toast.img.deleted'), false);
    },

    openGuide: function () { ui.sheet={type:'betaGuide'};renderSheet(); },
    betaGuideStart:function(d){startTour(d.chapter?{chapter:d.chapter}:d.mode==='updated'?{updated:true}:{});},
    credit: function () {
      FX.play('cheer'); FX.haptic(20);
      toast(t('toast.credit'), false);
    }
  };


  // Explicit capability registry. No arbitrary DOM clicks, JS evaluation or privileged actions.
  var controlCatalog={
    page:{label:'Открыть раздел home/plan/ai/stats',fields:{page:'string'}},
    open:{label:'Открыть окно settings,timetable,exams,journal,reports,presets,routine,rewards,alarm,calendar,profile,guide,add,remove,radar',fields:{screen:'string'}},
    add_task:{label:"Добавить задачу сегодня",fields:{"title":"string","cat":"string","start":"string","end":"string"}},
    replace_time:{label:"Заменить пересекающиеся неначатые обычные задачи одним блоком",fields:{"title":"string","cat":"string","start":"string","end":"string"}},
    edit_task:{label:"Изменить название, категорию и время задачи",fields:{"id":"string","title":"string","cat":"string","start":"string","end":"string"}},
    task_pause:{label:"Пауза/продолжение учёта задачи",fields:{"id":"string","paused":"boolean"}},
    day:{label:"Показать день 0 сегодня,1 завтра, до 6",fields:{"offset":"number"}},
    overview:{label:"Полный обзор дня",fields:{}},
    close_window:{label:"Закрыть окно",fields:{}},
    travel:{label:"Время дороги в минутах",fields:{"minutes":"number"}},
    education:{label:"Тип обучения school/college/university",fields:{"value":"string"}},
    wake:{label:"Время подъёма HH:MM",fields:{"time":"string"}},
    sleep:{label:"Длительность сна в минутах",fields:{"minutes":"number"}},
    default_school_hours:{label:"Обычное время школы HH:MM",fields:{"start":"string","end":"string"}},
    school_subjects:{label:"Предметы дня через запятую, 0 вс..6 сб",fields:{"day":"number","subjects":"string"}},
    mascot:{label:"Маскот classic/pixel/gpt/orbit/spark/wave/qwen/nova если открыт",fields:{"id":"string"}},
    player_min:{label:"Свернуть/развернуть плеер",fields:{"minimized":"boolean"}},
    clear_background:{label:"Удалить фон",fields:{}},
    clear_avatar:{label:"Удалить аватар",fields:{}},
    notify_test:{label:"Тест уведомления",fields:{}},
    export_data:{label:"Скачать локальную копию данных 7,30 или 0 все дни",fields:{"days":"number"}},
    export_calendar:{label:"Скачать календарь ICS",fields:{"daily":"boolean","school":"boolean","tasks":"boolean"}},
    import_data:{label:"Открыть выбор файла JSON",fields:{}},
    import_calendar:{label:"Открыть выбор файла ICS",fields:{}},
    image_picker:{label:"Открыть выбор фото bg/avatar/tt",fields:{"target":"string"}},
    task_image:{label:"Открыть выбор фото задачи",fields:{"id":"string"}},
    music_set:{label:"HTTPS-ссылка музыки категории или none",fields:{"category":"string","url":"string"}},
    routine_preview:{label:"Просмотр периода YYYY-MM-DD",fields:{"from":"string","to":"string"}},
    report_period:{label:"Отчёт day/week/30days/month/year",fields:{"period":"string"}},
    guide_start:{label:"Начать обучение",fields:{}},
    chat_clear:{label:"Очистить чат",fields:{}},
    reset_plan:{label:"Открыть подтверждение сброса плана",fields:{}},
    delete_data:{label:"Открыть подтверждение удаления данных",fields:{}},
    tomorrow_remove:{label:"Убрать шаблонную задачу завтра",fields:{"id":"string"}},
    task_expand:{label:"Раскрыть карточку задачи",fields:{"id":"string"}},
    task_stage:{label:"Отметить этап задачи по номеру с 1",fields:{"id":"string","index":"number","done":"boolean"}},
    task_rename:{label:'Переименовать обычную задачу',fields:{id:'string',title:'string'}},
    sleep_schedule:{label:'Установить время подъёма и длительность сна в минутах (360–720)',fields:{wake:'string',minutes:'number'}},
    bedtime:{label:'Установить время отбоя HH:MM, сохранив время подъёма',fields:{time:'string'}},
    task_start:{label:'Начать учёт времени задачи',fields:{id:'string'}},
    task_done:{label:'Завершить задачу',fields:{id:'string'}},
    task_early:{label:'Завершить раньше на минуты',fields:{id:'string',minutes:'number'}},
    task_late:{label:'Завершить позже на 10/20/30 минут',fields:{id:'string',minutes:'number'}},
    task_reopen:{label:'Вернуть выполненную задачу',fields:{id:'string'}},
    school_skip:{label:'Убрать школу ТОЛЬКО сегодня, не менять учебную неделю',fields:{}},
    school_restore:{label:'Вернуть школу сегодня',fields:{}},
    task_delete:{label:'Удалить задачу (школу только сегодня)',fields:{id:'string'}},
    task_progress:{label:'Установить процент выполнения без этапов',fields:{id:'string',percent:'number'}},
    task_shift:{label:'Продлить задачу и при необходимости сдвинуть последующие',fields:{id:'string',minutes:'number'}},
    focus_start:{label:'Запустить фокус-таймер',fields:{id:'string'}},
    focus_pause:{label:'Пауза или продолжение фокуса',fields:{paused:'boolean'}},
    focus_skip:{label:'Следующий этап фокуса',fields:{}},
    focus_stop:{label:'Остановить фокус',fields:{}},
    exam_add:{label:'Добавить экзамен, дата YYYY-MM-DD',fields:{subject:'string',date:'string'}},
    exam_delete:{label:'Удалить экзамен',fields:{id:'string'}},
    exam_start:{label:'Запустить таймер экзамена для задачи',fields:{id:'string',minutes:'number'}},
    exam_pause:{label:'Пауза/продолжение экзамена',fields:{paused:'boolean'}},
    exam_finish:{label:'Остановить таймер и открыть завершение экзамена',fields:{id:'string'}},
    theme:{label:'Тема acid/electric/blood/rust/blush/default',fields:{theme:'string'}},
    hue:{label:'Цвет 0–360',fields:{hue:'number'}},
    language:{label:'Язык ru/en/es',fields:{lang:'string'}},
    sound:{label:'Звуки вкл/выкл',fields:{on:'boolean'}},
    notifications:{label:'Уведомления вкл/выкл (разрешение вручную)',fields:{on:'boolean'}},
    task_notifications:{label:'Уведомления задач вкл/выкл',fields:{on:'boolean'}},
    view:{label:'Главный экран now/ring',fields:{view:'string'}},
    school:{label:'Школьное расписание вкл/выкл',fields:{on:'boolean'}},
    school_day:{label:'Учебный день 0=вс,1=пн,...6=сб',fields:{day:'number',on:'boolean'}},
    fatigue:{label:'Усталость: индекс 0..4',fields:{level:'number'}},
    buffer:{label:'Буфер завтра вкл/выкл',fields:{on:'boolean'}},
    restore_tomorrow:{label:'Вернуть удалённые задачи завтра',fields:{}},
    preset_create:{label:'Создать новый пресет с явно заданными блоками, не копировать текущий день',fields:{name:'string',blocks:'blocks'}},
    preset_create_assign:{label:'Создать новый пресет с блоками и назначить дни 0=вс..6=сб',fields:{name:'string',blocks:'blocks',days:'days'}},
    preset_rename:{label:'Переименовать сохранённый пресет',fields:{id:'string',name:'string'}},
    preset_edit:{label:'Заменить блоки сохранённого пресета полным новым списком',fields:{id:'string',blocks:'blocks'}},
    preset_delete:{label:'Удалить сохранённый пресет и его назначения',fields:{id:'string'}},
    preset_today:{label:'Применить пресет сегодня, сохраняя выполненные и начатые задачи',fields:{id:'string'}},
    preset_clear_week:{label:'Сбросить назначения пресетов недели',fields:{}},
    routine_remove:{label:'Удалить период рутины по индексу',fields:{index:'number'}},
    school_hours:{label:'Задать время учебного дня недели, 0=вс..6=сб, HH:MM',fields:{day:'number',start:'string',end:'string'}},
    preset_save:{label:'Сохранить сегодняшний план как пресет',fields:{name:'string'}},
    preset_select:{label:'Открыть назначение пресета',fields:{id:'string'}},
    preset_adapt:{label:'Предложить адаптацию пресета',fields:{id:'string'}},
    preset_assign:{label:'Назначить пресет на дни 0=вс..6=сб',fields:{id:'string',days:'days'}},
    routine_add:{label:'Рутина пресета на период YYYY-MM-DD',fields:{id:'string',from:'string',to:'string',days:'days'}},
    report:{label:'Открыть отчёт за 1,7,30 дней',fields:{days:'number'}},
    alarm:{label:'Подготовить будильник HH:MM, подтверждение в системе вручную',fields:{time:'string',days:'days'}},
    undo:{label:'Отменить последнее изменение плана',fields:{}},
    music:{label:'Открыть настроенный плеер категории',fields:{category:'string'}},
    music_close:{label:'Закрыть плеер',fields:{}}
  };
  var controlScreens={radar:'openRadar',settings:'openSettings',timetable:'openTimetable',exams:'openExams',journal:'openJournal',reports:'openReports',presets:'openPresets',routine:'openRoutine',rewards:'openRewards',alarm:'openAlarm',calendar:'openCalendar',profile:'openProfile',guide:'openGuide',add:'openAdd',remove:'openRemove'};
  function commandFail(s){throw Error(s);}
  function commandTime(s){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))commandFail('Время HH:MM');return toMin(s);}
  function commandDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
  function commandPreset(id){return presetList().find(function(x){return x.id===id;});}
  function commandValidate(n,a){
    var tk,ex,pp;
    if(['add_task','replace_time','edit_task'].includes(n)){
      var st=commandTime(a.start),en=commandTime(a.end);if(st>=en||a.title.length>60||!['homework','exam','rest','other'].includes(a.cat))commandFail('Проверь время, название и категорию');
      var old=n==='edit_task'?findTask(a.id):null;if(n==='edit_task'&&(!old||old.status==='done'||old.actualStart||['school','exam'].includes(old.cat)))commandFail('Эта задача защищена');
      var hits=state.tasks.filter(function(t){return (!old||t.id!==old.id)&&t.start<en&&st<t.end;});
      if(n==='replace_time'){if(hits.some(function(t){return t.status==='done'||t.actualStart||['school','exam'].includes(t.cat);}))commandFail('Интервал содержит выполненную, начатую, школьную или экзаменационную задачу');return 'Заменить '+(hits.length?hits.map(function(t){return taskTitle(t)+' '+fmt(t.start)+'–'+fmt(t.end);}).join('; '):'свободный интервал')+' → '+a.title+' '+a.start+'–'+a.end;}
      if(hits.some(function(t){return t.status!=='done';}))commandFail('Пересечение задач');return (old?'Изменить '+taskTitle(old)+' → ':'Добавить ')+a.title+' '+a.start+'–'+a.end;
    }
    if(n==='day'&&(a.offset<0||a.offset>6))commandFail('День вне недели');
    if(n==='travel'&&(a.minutes<0||a.minutes>180))commandFail('Время дороги 0–180 минут');
    if(n==='education'&&!['school','college','university'].includes(a.value))commandFail('Тип образования неизвестен');
    if(n==='wake')commandTime(a.time);
    if(n==='sleep'&&(a.minutes<360||a.minutes>720))commandFail('Сон 6–12 часов');
    if(n==='default_school_hours'&&commandTime(a.start)>=commandTime(a.end))commandFail('Проверь время школы');
    if(n==='school_subjects'&&(a.day<0||a.day>6))commandFail('Неизвестный день');
    if(n==='mascot'&&!rewardMascots.some(function(m){return m.id===a.id&&NP.streak().best>=m.n;}))commandFail('Маскот недоступен');
    if(n==='player_min'&&!player.url)commandFail('Плеер не запущен');
    if(n==='export_data'&&![0,7,30].includes(a.days))commandFail('Период 0,7,30');
    if(n==='export_calendar'&&!a.daily&&!a.school&&!a.tasks)commandFail('Выбери блоки календаря');
    if(n==='image_picker'&&(!NP.img.supported||!['bg','avatar','tt'].includes(a.target)))commandFail('Неизвестное фото');
    if(n==='music_set'&&(!NP.MUSIC_CATS.includes(a.category)||(a.url!=='none'&&(!NP.cleanUrl(a.url)||!a.url.startsWith('https://')))))commandFail('Нужна корректная HTTPS-ссылка');
    if(n==='routine_preview'&&(!commandDate(a.from)||!commandDate(a.to)||a.from>a.to||Date.parse(a.to)-Date.parse(a.from)>366*86400000))commandFail('Проверь период');
    if(n==='report_period'&&!['day','week','30days','month','year'].includes(a.period))commandFail('Период неизвестен');
    if(n==='tomorrow_remove'&&!NP.TEMPLATE.some(function(t){return t.id===a.id;}))commandFail('Неизвестный шаблон');
    if(/^task_|^focus_start$|^exam_start$|^exam_finish$/.test(n)){
      tk=findTask(a.id);if(!tk)commandFail('Задача не найдена');
      if(n==='task_reopen'){if(tk.status!=='done')commandFail('Задача не завершена');}
      else if(n!=='exam_finish'&&n!=='task_delete'&&tk.status==='done')commandFail('Задача уже завершена');
      if(['task_shift','task_early','task_late'].includes(n)&&(tk.cat==='school'||tk.cat==='exam'))commandFail('Школа и экзамены защищены');
      if(n==='task_delete'&&tk.actualStart&&tk.status!=='done'&&tk.cat!=='school')commandFail('Начатая задача защищена');
      if(n==='task_rename'&&(tk.cat==='school'||tk.cat==='exam'||a.title.length>60))commandFail('Нельзя переименовать эту задачу');
      if(n==='task_pause'&&!tk.actualStart)commandFail('Задача не начата');
      if(n==='task_stage'&&(!tk.stages||a.index<1||a.index>tk.stages.length))commandFail('Этап не найден');
      if(n==='task_image'&&(!NP.img.supported||(tk.imgs||[]).length>=3))commandFail('Фото недоступно или достигнут лимит');
      if(n==='task_start'&&tk.actualStart)commandFail('Учёт уже запущен');
      if(n==='task_early'&&(a.minutes<1||a.minutes>=tk.end-tk.start))commandFail('Недопустимое время');
      if(n==='task_late'&&![10,20,30].includes(a.minutes))commandFail('Выбери 10, 20 или 30 минут');
      if(n==='task_shift'||n==='task_late'){
        if(a.minutes<1||a.minutes>120||n==='task_shift'&&(tk.start<=nowMin()||tk.actualStart))commandFail('Нельзя сдвинуть задачу');
        var shifted=planShift(state.tasks,a.id,a.minutes);
        if(pastBed(shifted)||shifted.some(function(x){var old=findTask(x.id);return x.end>1440||old&&!(n==='task_late'&&old.id===a.id)&&(old.cat==='school'||old.cat==='exam'||old.status==='done'||old.actualStart||old.start<=nowMin())&&(old.start!==x.start||old.end!==x.end);}))commandFail('Сдвиг затрагивает защищённые задачи или выходит за отбой');
      }
      if(n==='task_progress'&&(a.percent<0||a.percent>100||(tk.stages||[]).length))commandFail('Для задачи с этапами используй ручное окно прогресса');
      if(n==='exam_start'&&(tk.cat!=='exam'||a.minutes<1||a.minutes>300||examSession&&examRemaining()>0))commandFail('Нельзя запустить экзамен');
      if(n==='exam_finish'&&(!examSession||examSession.id!==a.id))commandFail('Нет такого активного экзамена');
    }
    if(n==='sleep_schedule'&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.wake)||a.minutes<360||a.minutes>720))commandFail('Проверь время и длительность сна');
    if(n==='bedtime'&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)||((state.settings.wake-toMin(a.time)+1440)%1440)<360||((state.settings.wake-toMin(a.time)+1440)%1440)>720))commandFail('Отбой должен оставлять 6–12 часов сна');
    if(n==='page'&&!['home','plan','ai','stats'].includes(a.page))commandFail('Неизвестная страница');
    if(n==='open'&&!Object.prototype.hasOwnProperty.call(controlScreens,a.screen))commandFail('Неизвестное окно');
    if(/^focus_(pause|skip|stop)$/.test(n)&&!focus.id)commandFail('Фокус не запущен');
    if(n==='exam_pause'&&(!examSession||!examRemaining()))commandFail('Экзамен не запущен');
    if(n==='exam_add'&&(!commandDate(a.date)||a.date<NP.dayKey(new Date())||a.subject.length>30||state.exams.length>=NP.MAX_EXAMS))commandFail('Проверь предмет, дату и лимит экзаменов');
    if(n==='exam_delete'){ex=state.exams.find(function(x){return x.id===a.id;});if(!ex)commandFail('Экзамен не найден');}
    if(n==='theme'&&!NP.THEMES.concat('default').includes(a.theme))commandFail('Неизвестная тема');
    if(n==='hue'&&(a.hue<0||a.hue>360))commandFail('Цвет вне диапазона');
    if(n==='language'&&!['ru','en','es'].includes(a.lang))commandFail('Неизвестный язык');
    if(n==='view'&&!['now','ring'].includes(a.view))commandFail('Неизвестный вид');
    if(n==='school_day'&&(a.day<0||a.day>6||!state.timetable.days[a.day]))commandFail('Неизвестный день');
    if(n==='fatigue'&&(a.level<0||a.level>4))commandFail('Неверный уровень');
    if(n==='school_skip'&&!state.tasks.some(function(x){return x.cat==='school';}))commandFail('Школы сегодня уже нет');
    if(n==='school_restore'&&(!state.schoolSkip||state.schoolSkip.date!==state.date))commandFail('Школа сегодня не удалена');
    if(n==='school_restore'&&state.tasks.some(function(x){var b=state.schoolSkip.task;return x.id===b.id||x.status!=='done'&&x.start<b.end&&b.start<x.end;}))commandFail('Время школы занято');
    if(n==='school_hours'&&(a.day<0||a.day>6||!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.end)||toMin(a.start)>=toMin(a.end)))commandFail('Проверь день и время');
    if(/^(preset_rename|preset_edit|preset_delete)$/.test(n)){pp=state.presets.find(function(x){return x.id===a.id;});if(!pp)commandFail('Сохранённый пресет не найден');}
    if(n==='preset_rename'&&(a.name.length>60||presetList().some(function(x){return x.id!==a.id&&x.name.trim().toLowerCase()===a.name.trim().toLowerCase();})))commandFail('Имя занято или слишком длинное');
    if(n==='routine_remove'&&(a.index<0||a.index>=state.routineRanges.length))commandFail('Период не найден');
    if(n==='preset_create'||n==='preset_create_assign'||n==='preset_edit'){
      if(n!=='preset_edit'&&(a.name.length>60||state.presets.length>=20||presetList().some(function(x){return x.name.trim().toLowerCase()===a.name.trim().toLowerCase();})))commandFail('Имя занято или достигнут лимит пресетов');
      var blocks=a.blocks.map(function(b){if(!['school','homework','exam','rest','other'].includes(b.cat)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.end)||toMin(b.start)>=toMin(b.end))commandFail('Проверь время и категорию');return {start:toMin(b.start),end:toMin(b.end),cat:b.cat};}).sort(function(a,b){return a.start-b.start;});
      if(blocks.filter(function(b){return b.cat==='school';}).length>1||blocks.some(function(b,i){return i&&blocks[i-1].end>b.start;}))commandFail('Блоки пересекаются или больше одного школьного блока');
      return (n==='preset_edit'?'Изменить пресет «'+pp.name:'Создать пресет «'+a.name.trim())+'»: '+a.blocks.map(function(b){return b.title+' '+b.start+'–'+b.end;}).join('; ')+(n==='preset_create_assign'?' · '+a.days.map(NP.weekdayLong).join(', '):'');
    }
    if(n==='preset_save'&&(a.name.length>60||state.presets.length>=20))commandFail('Проверь имя и лимит пресетов');
    if(/^(preset_select|preset_adapt|preset_assign|preset_today|routine_add)$/.test(n)){pp=commandPreset(a.id);if(!pp)commandFail('Пресет не найден');if(!state.presets.some(function(x){return x.id===a.id;})&&state.presets.length>=20&&/assign|routine/.test(n))commandFail('Лимит пресетов');}
    if(n==='routine_add'&&(!commandDate(a.from)||!commandDate(a.to)||a.from>a.to||!NP.cleanRoutineRanges([{preset:a.id,from:a.from,to:a.to,days:a.days}],state.presets.concat([pp])).length))commandFail('Некорректный период рутины');
    if(n==='preset_today'){var retained=state.tasks.filter(function(x){return x.status==='done'||x.actualStart;});var additions=NP.presetTasks(pp,new Date()).filter(function(x){return !retained.some(function(y){return y.id===x.id||y.cat===x.cat&&taskTitle(y)===taskTitle(x);});});if(additions.some(function(x,i){return retained.concat(additions.slice(0,i)).some(function(y){return x.start<y.end&&y.start<x.end;});}))commandFail('Пресет пересекается с существующими или начатыми задачами');}
    if(n==='report'&&![1,7,30].includes(a.days))commandFail('Выбери 1, 7 или 30 дней');
    if(n==='alarm'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time))commandFail('Неверное время');
    if(n==='music'&&!['school','homework','exam','rest','other'].includes(a.category))commandFail('Неизвестная категория');
    var values=Object.keys(a).filter(function(k){return k!=='id';}).map(function(k){return k+': '+String(a[k]);}).join(', ');
    return controlCatalog[n].label+(tk?' — '+taskTitle(tk):ex?' — '+ex.subject:pp?' — '+pp.name:'')+(values?' ('+values+')':'');
  }
  function commandExecute(n,a){
    function call(name,d){return A[name](d||{});}
    function set(id,value){var el=document.getElementById(id);if(!el)commandFail('Поле не найдено: '+id);el.value=value;}
    function days(sel,ds){document.querySelectorAll(sel).forEach(function(e){e.checked=ds.includes(+e.value);});}
    switch(n){
      case 'add_task':case 'edit_task':case 'replace_time':return mutate(function(){var st=toMin(a.start),en=toMin(a.end);if(n==='edit_task'){var tk=findTask(a.id);Object.assign(tk,{title:a.title.trim(),cat:a.cat,start:st,end:en,originalStart:st,originalEnd:en});return;}if(n==='replace_time')state.tasks=state.tasks.filter(function(t){return !(t.start<en&&st<t.end);});state.tasks.push({id:NP.newId('u'),title:a.title.trim(),cat:a.cat,start:st,end:en,status:'pending',progress:0,shiftedBy:0,originalStart:st,originalEnd:en});},null);
      case 'task_pause':if(!!findTask(a.id).pausedAt!==a.paused)return call('taskPauseToggle',a);return;
      case 'task_expand':ui.page='home';ui.dayOffset=0;ui.expandedTask=a.id;render();return;
      case 'task_stage':return mutate(function(){var tk=findTask(a.id);tk.stages[a.index-1].done=a.done;var total=tk.stages.reduce(function(s,z){return s+z.minutes;},0);tk.progress=Math.round(100*tk.stages.reduce(function(s,z){return s+(z.done?z.minutes:0);},0)/total);if(tk.progress===100){NP.taskFinishClock(tk,Date.now());tk.status='done';}},null);
      case 'day':return call('selectDay',a);
      case 'overview':return call('betaOverview');
      case 'close_window':return call('closeSheet');
      case 'travel':state.settings.travel=a.minutes;save();render();return;
      case 'education':state.settings.education=a.value;save();render();return;
      case 'wake':state.settings.wake=toMin(a.time);save();render();return;
      case 'sleep':state.settings.sleep=a.minutes/60;save();render();return;
      case 'default_school_hours':state.settings.schoolStart=toMin(a.start);state.settings.schoolEnd=toMin(a.end);NP.refreshToday();save();render();return;
      case 'school_subjects':state.timetable.days[a.day].subjects=NP.cleanSubjects(a.subjects.split(/[,;]+/));NP.refreshToday();save();render();return;
      case 'mascot':return call('chooseMascot',a);
      case 'player_min':if(player.mini!==a.minimized)return call('playerMin');return;
      case 'clear_background':return call('clearBg');
      case 'clear_avatar':return call('clearAvatar');
      case 'notify_test':return call('testNotify');
      case 'export_data':ui.exportDays=a.days;return call('doExport');
      case 'export_calendar':ui.cal={daily:a.daily,school:a.school,tasks:a.tasks};return call('doIcs');
      case 'import_data':return call('pickFile');
      case 'import_calendar':return call('pickIcs');
      case 'image_picker':return call('addImg',{ref:a.target});
      case 'task_image':return call('addImg',{ref:'task',id:a.id});
      case 'music_set':state.settings.music[a.category]=a.url==='none'?'':NP.cleanUrl(a.url);if(player.cat===a.category)closePlayer();save();render();return;
      case 'routine_preview':call('openRoutine');set('routine-from',a.from);set('routine-to',a.to);return call('previewRoutine');
      case 'report_period':call('openReports');call('reportPeriod',{n:({day:1,week:7,'30days':30,month:'month',year:'year'})[a.period]});return call('requestReport');
      case 'guide_start':return call('betaGuideStart',{});
      case 'chat_clear':return call('aiClearChat');
      case 'reset_plan':return call('openReset');
      case 'delete_data':return call('openLogout');
      case 'tomorrow_remove':if(!state.tomorrow.removed.includes(a.id))return call('removeTomorrow',a);return;
      case 'page':return call('betaPage',{page:a.page});
      case 'open':return call(controlScreens[a.screen]);
      case 'task_rename':return mutate(function(){findTask(a.id).title=a.title.trim();},null);
      case 'sleep_schedule':state.settings.wake=toMin(a.wake);state.settings.sleep=a.minutes/60;save();render();return;
      case 'bedtime':state.settings.sleep=((state.settings.wake-toMin(a.time)+1440)%1440)/60;save();render();return;
      case 'task_start':return call('trackStart',a);
      case 'task_done':return call('finish',{id:a.id,freed:0});
      case 'task_early':return call('finish',{id:a.id,freed:a.minutes});
      case 'task_late':return call('finishLate',{id:a.id,m:a.minutes});
      case 'task_reopen':return call('undone',a);
      case 'school_skip':return call('del',{id:state.tasks.find(function(x){return x.cat==='school';}).id});
      case 'school_restore':return call('restoreSchool');
      case 'task_delete':return call('del',a);
      case 'task_progress':call('betaProgress',a);set('beta-percent',a.percent);return call('betaProgressSave');
      case 'task_shift':return call('confirmShift',{id:a.id,m:a.minutes});
      case 'focus_start':return call('focusStart',a);
      case 'focus_pause':if(focus.paused!==a.paused)return call('focusPause');return;
      case 'focus_skip':return call('focusSkip');
      case 'focus_stop':return call('focusStop');
      case 'exam_add':call('openExams');set('ex-subj',a.subject);set('ex-date',a.date);return call('exAdd');
      case 'exam_delete':return call('exDel',a);
      case 'exam_start':call('extraExam',a);set('extra-exam-min',a.minutes);return call('extraExamStart',a);
      case 'exam_pause':if((!examSession.end)!==a.paused)return call('extraExamPause');return;
      case 'exam_finish':return call('extraExamFinish',a);
      case 'theme':return call('setTheme',{t:a.theme});
      case 'hue':return call('setHue',{h:a.hue});
      case 'language':return call('setLang',{l:a.lang});
      case 'sound':if((state.settings.sound!==false)!==a.on)return call('toggleSound');return;
      case 'notifications':if(!!state.settings.notify!==a.on)return call('toggleNotify');return;
      case 'task_notifications':if((state.settings.notifyTasks!==false)!==a.on)return call('toggleNotifyTasks');return;
      case 'view':return call('setView',a);
      case 'school':if(state.timetable.on!==a.on)return call('ttToggle');return;
      case 'school_day':if(state.timetable.days[a.day].on!==a.on)return call('ttDay',{d:a.day});return;
      case 'fatigue':if(state.fatigue!==a.level)return call('fatigue',{i:a.level});return;
      case 'buffer':if(!!state.tomorrow.buffer!==a.on)return call('buffer');return;
      case 'restore_tomorrow':return call('restoreAll');
      case 'preset_create':
      case 'preset_create_assign':
      case 'preset_edit':
        var tasks=a.blocks.map(function(b){return {id:NP.newId('u'),title:b.title.trim(),cat:b.cat,start:toMin(b.start),end:toMin(b.end),fixedPresetSchool:b.cat==='school',status:'pending',shiftedBy:0};});
        if(n==='preset_edit')state.presets.find(function(x){return x.id===a.id;}).tasks=tasks;
        else{var id=NP.newId('p');state.presets.push({id:id,name:a.name.trim(),tasks:tasks});if(n==='preset_create_assign')a.days.forEach(function(d){state.presetWeek[d]=id;});}
        save();return call('openPresets');
      case 'preset_rename':state.presets.find(function(x){return x.id===a.id;}).name=a.name.trim();save();return call('openPresets');
      case 'preset_delete':state.presets=state.presets.filter(function(x){return x.id!==a.id;});Object.keys(state.presetWeek).forEach(function(d){if(state.presetWeek[d]===a.id)delete state.presetWeek[d];});state.routineRanges=state.routineRanges.filter(function(x){return x.preset!==a.id;});save();return call('openPresets');
      case 'preset_today':var pp=commandPreset(a.id);mutate(function(){var keep=state.tasks.filter(function(x){return x.status==='done'||x.actualStart;});var planned=NP.presetTasks(pp,new Date()).filter(function(x){return !keep.some(function(y){return y.id===x.id||y.cat===x.cat&&taskTitle(y)===taskTitle(x);});});if(!keep.concat(planned).some(function(x){return x.cat==='school';})&&state.tasks.some(function(x){return x.cat==='school';}))NP.skipSchoolToday();state.tasks=keep.concat(planned);});return;
      case 'preset_clear_week':state.presetWeek={};save();return call('openPresets');
      case 'routine_remove':return call('removeRoutine',{i:a.index});
      case 'school_hours':var day=state.timetable.days[a.day];day.start=toMin(a.start);day.end=toMin(a.end);state.timetable.on=true;NP.refreshToday();save();render();return;
      case 'preset_save':call('openPresets');set('preset-name',a.name);return call('savePreset');
      case 'preset_select':return call('selectPreset',a);
      case 'preset_adapt':return call('adaptPreset',a);
      case 'preset_assign':call('selectPreset',a);days('[data-preset-day]',a.days);return call('assignPreset',a);
      case 'routine_add':call('openRoutine');set('routine-preset',a.id);set('routine-from',a.from);set('routine-to',a.to);days('[data-routine-day]',a.days);return call('saveRoutine');
      case 'report':call('openReports');call('reportPeriod',{n:a.days});return call('requestReport');
      case 'alarm':call('openAlarm');set('alarm-time',a.time);days('[data-alarm-day]',a.days);return; // system alarm must be confirmed by user
      case 'undo':return call('undo');
      case 'music':return call('playMusic',{cat:a.category});
      case 'music_close':return call('playerClose');
      default:commandFail('Неизвестная команда');
    }
  }
  NP.appControl=NP.createAppControl({
    catalog:controlCatalog,validate:commandValidate,execute:commandExecute,
    snapshot:function(){return JSON.stringify([state.date,state.schoolSkip,state.tasks,state.timetable,state.exams,state.settings,state.fatigue,state.tomorrow,state.presets,state.presetWeek,state.routineRanges,state.mascotChoice,ui.page,ui.dayOffset,focus.id,focus.paused,examSession&&[examSession.id,examSession.end,examSession.left],player.cat]);},
    context:function(q){
      var d={today:NP.dayKey(new Date()),schoolRemoved:!!state.schoolSkip};if(/настрой|цвет|тем[ау]|звук|язык|уведом|дорог|учеб|кольц|вид|подъем|сон|отбой/.test(q))d.settings={theme:state.settings.theme,hue:state.settings.hue,lang:state.settings.lang,sound:state.settings.sound,notify:state.settings.notify,travel:state.settings.travel,education:state.settings.education,homeView:state.settings.homeView};if(/завтра/.test(q))d.tomorrow=NP.TEMPLATE.map(function(t){return [t.id,taskTitle(t)];});if(/сон|сна|спат|отбо|подъ[её]м|просып|ложиться/.test(q))d.sleep={wake:fmt(state.settings.wake),bedtime:fmt(bedtime()),hours:state.settings.sleep};
      if(/задач|школ|урок|домаш|фокус|таймер|удал|заверш|перен|переимен|редактир|начн|начат|готов|прогресс|сделал|экзамен|работ|смен|замен|пауз|продолж|добав|этап/.test(q))d.tasks=state.tasks.slice(0,30).map(function(x){return [x.id,taskTitle(x).slice(0,45),x.cat,x.status,fmt(x.start),fmt(x.end)];});
      if(/экзамен/.test(q))d.exams=state.exams.map(function(x){return [x.id,x.subject,x.date];});
      if(/пресет|шаблон|рутин/.test(q)){d.presets=presetList().map(function(x){return [x.id,x.name];});var matching=presetList().filter(function(x){return q.includes(x.name.toLowerCase());});if(matching.length===1)d.presetBlocks=matching[0].tasks.slice(0,20).map(function(b){return {title:taskTitle(b).slice(0,45),cat:b.cat,start:fmt(b.start),end:fmt(b.end)};});d.week=state.presetWeek;if(/рутин|период/.test(q))d.routines=state.routineRanges.slice(0,15).map(function(x,i){return [i,x.preset,x.from,x.to,x.days];});}
      return d;
    }
  });

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act, fn = Object.prototype.hasOwnProperty.call(A,act)?A[act]:null;
    if (!fn) return;
    if (act === 'scrim' && e.target !== el) return;
    var snd = Object.prototype.hasOwnProperty.call(SOUND, act) ? SOUND[act] : 'tap';
    if (snd) FX.play(snd);
    fn(el.dataset, el, e);
  });
  document.addEventListener('change', function (e) {
    if(e.target&&e.target.id==='extra-photo'){var file=e.target.files[0];e.target.value='';if(file)recognizeSchedule(file);return;}
    if (e.target && e.target.id === 'import-file') { handleFile(e.target); return; }
    if (e.target && e.target.id === 'img-file') { handleImage(e.target); return; }
    if (e.target && e.target.id === 'ics-file') { handleIcs(e.target); return; }
    /* поля расписания: сохраняем тихо, без перерисовки шторки, чтобы не сбить ввод в соседнем поле */
    var tk = e.target && e.target.dataset && e.target.dataset.tt;
    if (tk) {
      var dd = state.timetable.days[+e.target.dataset.d], val = e.target.value;
      if (!dd) return;
      if (tk === 'subjects') dd.subjects = NP.cleanSubjects(val.split(/[,;\n]/));
      else {
        var a = tk === 'start' ? toMin(val) : dd.start, b = tk === 'end' ? toMin(val) : dd.end;
        if (!val || !(b > a)) { FX.play('warn'); toast(t('err.school'), false); renderSheet(); return; }
        dd.start = a; dd.end = b;
      }
      NP.refreshToday(); save(); renderMain();
      return;
    }
    /* ссылка на плейлист: пустое поле убирает музыку, неверная ссылка не сохраняется */
    var mc = e.target && e.target.dataset && e.target.dataset.music;
    if (mc) {
      var raw = e.target.value.trim(), url = NP.cleanUrl(raw);
      if (raw && !url) { FX.play('warn'); toast(t('err.music'), false); return; }
      state.settings.music[mc] = url;
      if (player.cat === mc && player.url !== url) closePlayer();
      save(); render();
      toast(t(url ? 'toast.music.saved' : 'toast.music.cleared'), false);
      return;
    }
    var k = e.target && e.target.dataset && e.target.dataset.set;
    if (!k) return;
    var v = e.target.value;
    if(k==='graphics'){if(['auto','performance','maximum'].indexOf(v)<0)return;state.settings.graphics=v;NP.quality.apply();save();return;}
    if(k==='education'&&['school','college','university'].indexOf(v)>=0)state.settings.education=v;
    if (k === 'wake') { if (!v) return; state.settings.wake = toMin(v); }
    if (k === 'sleep') state.settings.sleep = parseFloat(v);
    if (k === 'travel') state.settings.travel = parseInt(v, 10);
    if (k === 'hue') { finishHuePreview(); state.settings.hue = parseInt(v, 10) || 0; state.settings.theme = null; applyTheme(); save(); document.querySelectorAll('.sw[data-act]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.act === 'setHue' && Math.abs(state.settings.hue - Number(b.dataset.h)) <= 2)); }); return; }
    if (k === 'schoolStart' || k === 'schoolEnd') {
      if (!v) return;
      var ns = k === 'schoolStart' ? toMin(v) : state.settings.schoolStart;
      var ne = k === 'schoolEnd' ? toMin(v) : state.settings.schoolEnd;
      if (ne <= ns) { toast(t('err.school'), false); render(); return; }
      state.settings.schoolStart = ns; state.settings.schoolEnd = ne;
      state.tasks.forEach(function (x) { if (x.cat === 'school' && x.status !== 'done') { x.start = ns; x.end = ne; } });
    }
    if (k === 'aiProvider') {
      state.settings.aiProvider = ['groq', 'openai', 'deepseek', 'gemini'].indexOf(v) >= 0 ? v : 'none';
    }
    if (k === 'aiModel') state.settings.aiModel = v;
    save(); render();
  });
  document.addEventListener('input', function (e) {
    if (!e.target) return;
    if (e.target.id === 'ai-text') { ai.draft = e.target.value; autosize(); }
    /* ползунок цвета: оттенок меняется сразу, пока двигаешь, сохраняется когда отпустишь */
    if (e.target.id === 'hue-range') {
      state.settings.hue = parseInt(e.target.value, 10) || 0; state.settings.theme = null;
      document.documentElement.classList.add('hue-preview');
      if (!hueFrame) hueFrame = requestAnimationFrame(function () { hueFrame = 0; applyTheme(); });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (NP.tour.active()) return;
    if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); return; }
    var tg = e.target;
    if (e.key === 'Enter' && tg && tg.id === 'ai-text' && !e.shiftKey) { e.preventDefault(); A.aiGo(); return; }
    if (e.key === 'Enter' && tg && tg.type === 'text') {
      if (ui.sheet) {
        if (ui.sheet.type === 'add') A.addSave(); else if (ui.sheet.type === 'custom') A.customSave(); else if (ui.sheet.type === 'profile') A.saveProfile(); else if (ui.sheet.type === 'exams' && tg.id === 'ex-subj') A.exAdd();
      } else if (!state.profile) {
        A.register();
      }
    }
  });

  /* связка с ядром: оно просит перерисовать экран через эти функции */
  NP.hooks.render = render;
  NP.hooks.widgetOpen=function(action,data){
    if(!legalAccepted){render();return false;}
    if(action==='ai'){A.betaPage({page:'ai'});if(!ai.busy){betaChatMode=true;quickInstruction=null;render();}return true;}
    if(action==='finish'){
      rollover();var tk=NP.widget&&NP.widget.matchCompletion(data);
      if(!tk){A.betaPage({page:'home'});toast('Задача изменилась или уже завершена. Проверь план.',false);if(NP.widget)NP.widget.publish(true);return false;}
      A.betaPage({page:'home'});A.finish({id:tk.id,freed:0});return true;
    }
    return false;
  };
  /* напоминание пришло, пока приложение открыто: показываем внутри приложения */
  NP.hooks.notify = function (title, body) { toast(title + '. ' + body, false); FX.play('open'); };
  NP.hooks.syncStatus = function () {
    if (ui.sheet && ui.sheet.type === 'settings' && state.profile) renderSheet();
  };
  /* тёмная тема переключилась в системе: пересчитываем цвет текста на кнопках */
  window.addEventListener('resize', playerSize);
  window.addEventListener('resize', focusSize);
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applyTheme);
  }

  document.getElementById('brand-mark').innerHTML = I('clock');
  applyTheme();
  render();
  ai.checked=true;
  /* Cloud sync disabled in public-test build until consent and deletion are verified. */
  checkHashImport();
  window.addEventListener('hashchange', checkHashImport);
  R.start();
  /* картинки задач прошлых дней больше не нужны */
  if (NP.img.supported) NP.img.gc(NP.usedImageIds());
  /* Clock-only refresh: retain the navigation, planner cards, and existing ring SVG.
     State changes still use the original full render path. */
  function refreshHomeClock(now){
    if(ui.fullOverview||ui.expandedTask||(ui.page&&ui.page!=='home'&&ui.page!=='plan'))return false;
    var hero=document.querySelector('#main .studio-hero');
    if(!hero)return false;
    var tasks=sorted(state.tasks),clock=hero.querySelector('.studio-metric b'),heading=hero.querySelector('.hero-top h1');
    if(!clock||!heading)return false;
    var greet=greeting();if(heading.innerHTML!==greet)heading.innerHTML=greet;
    setText(clock,fmt(now));
    var ring=hero.querySelector('.ring svg g');
    if(ring){
      ring.querySelectorAll('[data-np-ring-index]').forEach(function(arc){
        var task=tasks[Number(arc.getAttribute('data-np-ring-index'))];
        if(task)arc.classList.toggle('is-cur',task.status!=='done'&&task.start<=now&&now<task.end);
      });
      var pos=ringDot(now),dot=ring.querySelector('.now-dot');
      if(!pos){if(dot)dot.remove();}
      else{
        if(!dot){dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('class','now-dot');dot.setAttribute('r','3.6');ring.appendChild(dot);}
        setAttr(dot,'cx',pos.x);setAttr(dot,'cy',pos.y);
      }
    }else{
      var old=hero.querySelector('.now');
      if(!old)return false;
      var temp=document.createElement('template');
      temp.innerHTML=nowCard(tasks,now,tasks.filter(function(x){return x.status==='done';}).length);
      var next=temp.content.firstElementChild, a=Array.from(old.children),b=Array.from(next.children);
      var stable=old.className===next.className&&a.length===b.length&&a.every(function(el,i){
        if(el.className!==b[i].className)return false;
        return el.classList.contains('now-left')||el.classList.contains('now-bar')||el.outerHTML===b[i].outerHTML;
      });
      if(!stable)old.replaceWith(next);
      else a.forEach(function(el,i){
        if(el.classList.contains('now-left'))setText(el,b[i].textContent);
        if(el.classList.contains('now-bar'))setAttr(el.firstElementChild,'style',b[i].firstElementChild.getAttribute('style'));
      });
    }
    return true;
  }
  function clockTick(){
    var before=state.date;rollover();
    if(state.date!==before&&NP.img.supported)NP.img.gc(NP.usedImageIds());
    if(!state.profile||document.hidden)return;
    if(lastMainDate!==state.date){renderMain();if(ui.sheet&&ui.sheet.type==='radar')radarRefresh(true);return;}
    var now=nowMin();
    if(ui.sheet&&ui.sheet.type==='radar')radarRefresh(false);
    if(now===lastMainMinute||ui.sheet||ai.typing()||NP.tour.active()||(ai.busy&&(ui.page==='ai'||ui.fullOverview)))return;
    if(legalAccepted&&refreshHomeClock(now))lastMainMinute=now;
    else renderMain();
  }
  setInterval(clockTick,30000);
  document.addEventListener('visibilitychange',function(){
    if(!document.hidden){clockTick();focusTick();}
    scheduleFocus();examDraw();
  });
})();
