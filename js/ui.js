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
  var getApiKey = NP.getApiKey, setApiKey = NP.setApiKey;
  var apiPlan = NP.apiPlan, localPlan = NP.localPlan, aiPrompt = NP.aiPrompt, aiClean = NP.aiClean;
  var R = NP.reminders;
  var t = NP.i18n.t, te = NP.i18n.te, pl = NP.i18n.pl;

  function newUi() { return { sheet: null, enter: true, pop: null, exportDays: 30, importData: null, cal: { daily: true, school: true, tasks: true } }; }
  var ui = newUi();
  var toastTimer = null;

  var FACES = ['😊', '🙂', '😐', '😕', '😫'];
  var CAT_EMOJI = { school: '🏫', homework: '📘', rest: '🌿', exam: '🎯', other: '✨' };
  var LANG_LABEL = { ru: 'Русский', en: 'English', es: 'Español' };
  /* готовые палитры: оттенок (0–359), остальное считается в CSS */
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
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1-1.7-1-3 0-1.2 1-2 2.2-2H17a4 4 0 0 0 4-4c0-4-4-7-9-7z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'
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
  function applyTheme() {
    var h = state.settings.hue, root = document.documentElement;
    root.style.setProperty('--h', h);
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
    return te(key, { name: state.profile.name });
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
      arcs += '<circle class="' + esc(cls) + '" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="' + len.toFixed(2) + ' ' + (100 - len).toFixed(2) +
        '" stroke-dashoffset="' + (-(a + 0.45)).toFixed(2) + '" style="animation-delay:' + (i * 0.07).toFixed(2) + 's"><title>' + esc(fmt(tk.start) + '–' + fmt(tk.end) + ' ' + taskTitle(tk)) + '</title></circle>';
    });
    var dot = '', rn = rel(now);
    if (rn <= span) {
      var ang = rn / span * 2 * Math.PI;
      dot = '<circle class="now-dot" cx="' + (50 + 42 * Math.cos(ang)).toFixed(2) + '" cy="' + (50 + 42 * Math.sin(ang)).toFixed(2) + '" r="3.6"/>';
    }
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)"><circle class="ring-bg" cx="50" cy="50" r="42"/>' + arcs + dot + '</g></svg>';
  }

  function heroBlock(tasks) {
    var now = nowMin();
    var done = tasks.filter(function (x) { return x.status === 'done'; }).length;
    var shifted = tasks.filter(function (x) { return x.shiftedBy > 0; }).length;
    var school = tasks.filter(function (x) { return x.cat === 'school' && x.status !== 'done'; })[0];
    var chips = '<span class="pill">' + I('moon').replace('class="ic"', 'class="ic" style="width:13px;height:13px;vertical-align:-2px"') + ' ' + te('chip.bed', { time: fmt(bedtime()) }) + '</span>';
    if (school) chips += '<span class="pill warm">' + te('chip.leave', { time: fmt(school.start - state.settings.travel) }) + '</span>';
    if (shifted) chips += '<span class="pill warm">' + te('chip.shifted', { n: shifted }) + '</span>';
    return '<section class="hero glass" data-tour="ring"><div style="min-width:0"><h1>' + greeting() + '</h1><div class="date">' + esc(dateLabel(new Date())) + '</div>' +
      '<div class="hero-chips">' + chips + '</div></div>' +
      '<div class="ring" role="img" aria-label="' + esc(t('ring.aria', { done: done, total: tasks.length })) + '">' + dayRing(tasks, now) +
      '<div class="ring-num">' + done + '/' + tasks.length + '<small>' + te('ring.done') + '</small></div></div></section>';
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
      '<div class="week-bars">' + bars + '</div></section>';
  }

  function aiCard() {
    var prov = state.settings.aiProvider || 'none';
    var modeNote;
    if (ai.ready) modeNote = t('ai.mode.claude');
    else if (prov !== 'none' && getApiKey()) modeNote = t('ai.mode.own', { prov: prov });
    else if (prov !== 'none') modeNote = t('ai.mode.nokey');
    else modeNote = t('ai.mode.local');
    return '<section class="composer glass" data-tour="ai"><div class="composer-head"><span class="spark">' + I('spark') + '</span><div style="min-width:0"><h2>' + te(ai.ready ? 'ai.title.claude' : 'ai.title.local') + '</h2>' +
      '<p class="lead">' + te('ai.lead') + '</p></div></div>' +
      '<div class="bubble"><label class="sr" for="ai-text">' + te('ai.label') + '</label>' +
      '<textarea id="ai-text" rows="2" maxlength="600" placeholder="' + esc(t('ai.ph')) + '"' + (ai.busy ? ' disabled' : '') + '>' + esc(ai.draft) + '</textarea>' +
      '<button type="button" class="send" data-act="aiGo" aria-label="' + esc(t('ai.send')) + '"' + (ai.busy ? ' disabled' : '') + '>' + I('send') + '</button></div>' +
      (ai.msg ? '<div class="err" role="status" style="margin-top:8px">' + esc(ai.msg) + '</div>' : '') +
      (ai.busy ? '<div class="busy-row"><span>' + te('ai.working') + ' <span class="dots"><i></i><i></i><i></i></span></span><button type="button" class="btn btn-ghost" data-act="aiStop">' + te('ai.stop') + '</button></div>' : '') +
      '<p class="fine">' + esc(modeNote) + '</p></section>';
  }

  function taskCard(tk, now, first) {
    var isDone = tk.status === 'done';
    var current = !isDone && tk.start <= now && now < tk.end;
    var late = !isDone && tk.end <= now;
    var chips = '<span class="chip">' + te('cat.' + (CATS[tk.cat] ? tk.cat : 'other')) + '</span>';
    if (current) chips += '<span class="chip now">' + te('chip.now') + '</span>';
    if (tk.shiftedBy > 0) chips += '<span class="chip shift">' + te('chip.shift', { n: tk.shiftedBy }) + '</span>';
    if (late) chips += '<span class="chip late">' + te('chip.late') + '</span>';
    var right = isDone ? '<span class="done-mark">' + I('checkc') + '</span>'
      : (tk.cat !== 'school' ? '<button type="button" class="icon-btn" style="margin:-4px -4px 0 0" data-act="del" data-id="' + esc(tk.id) + '" aria-label="' + esc(t('task.delete')) + '">' + I('trash') + '</button>' : '');
    var actions;
    if (isDone) {
      actions = '<div class="actions"><button type="button" class="btn btn-link" data-act="undone" data-id="' + esc(tk.id) + '">' + te('task.undone') + '</button></div>';
    } else {
      actions = '<div class="actions"><button type="button" class="btn btn-primary" data-act="openDone" data-id="' + esc(tk.id) + '">' + I('check') + te('task.done') + '</button>' +
        (tk.cat !== 'school' ? '<button type="button" class="btn btn-warn" data-act="openMore" data-id="' + esc(tk.id) + '">' + te('task.more') + '</button>' : '') + '</div>';
    }
    return '<div class="slot"><div class="slot-time">' + fmt(tk.start) + '<span>' + fmt(tk.end) + '</span></div>' +
      '<article class="task glass cat-' + esc(tk.cat) + (isDone ? ' done' : '') + (current ? ' current' : '') + (ui.pop === tk.id ? ' pop' : '') + '"' + (first ? ' data-tour="tasks"' : '') + '>' +
      '<div class="task-top"><span class="cat-ic" aria-hidden="true">' + (CAT_EMOJI[tk.cat] || CAT_EMOJI.other) + '</span><div class="task-title">' + esc(taskTitle(tk)) + '</div>' + right + '</div>' +
      '<div class="chips">' + chips + '</div>' + actions + '</article></div>';
  }

  function sleepHint() {
    var a = state.profile ? state.profile.age : 0;
    if (a >= 5 && a <= 13) return '<small>' + te('sleep.kid') + '</small>';
    if (a >= 14 && a <= 17) return '<small>' + te('sleep.teen') + '</small>';
    return '';
  }

  function viewHome() {
    var tasks = sorted(state.tasks), now = nowMin();
    var done = tasks.filter(function (x) { return x.status === 'done'; }).length;
    var shifted = tasks.filter(function (x) { return x.shiftedBy > 0; }).length;
    var late = pastBed(tasks);
    var f = state.fatigue;
    var s = state.settings, bed = bedtime();

    var h = heroBlock(tasks) + weekBlock() + aiCard();
    if (late) {
      h += '<div class="banner">' + I('warn') + '<div>' + te('banner.late', { title: taskTitle(late), end: fmt(late.end), bed: fmt(bed) }) + '</div></div>';
    }

    h += '<div class="section-title"><span>' + te('plan.title') + '</span></div>';
    if (!tasks.length) {
      h += '<div class="empty">' + te(ai.ready ? 'plan.empty.claude' : 'plan.empty.plain') + '</div>';
    } else {
      h += '<div class="day">' + tasks.map(function (x, i) { return taskCard(x, now, i === 0); }).join('') + '</div>';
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
      '<div class="stat"><span style="color:var(--warn)">' + I('clock') + '</span><span class="stat-label">' + te('stat.shifted') + '</span><span class="stat-value">' + shifted + '</span></div></div>' +
      '<div class="tip"><p><b>' + te(sub) + '</b></p><p style="margin-top:4px">' + tipText + '</p><div class="tip-actions">' +
      '<button type="button" class="btn ' + (state.tomorrow.buffer ? 'btn-ghost' : 'btn-primary') + ' btn-block" data-act="buffer">' + te(state.tomorrow.buffer ? 'buf.on' : 'buf.add') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="openRemove">' + te('remove.btn') + '</button></div></div>';

    var tm = new Date(Date.now() + 864e5);
    var tPlan = sorted(buildPlan(state.tomorrow.removed, state.tomorrow.buffer));
    var removedCount = state.tomorrow.removed.length;
    h += '<div class="section-title"><span>' + te('sec.tomorrow', { date: dateLabel(tm) }) + '</span></div>';
    if (tPlan.length) {
      h += '<div class="card glass plan-mini">' + tPlan.map(function (x) {
        return '<div class="mini"><span class="mini-time">' + fmt(x.start) + '–' + fmt(x.end) + '</span><span class="mini-title">' + esc(taskTitle(x)) + '</span></div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="empty">' + te('tomorrow.empty') + '</div>';
    }
    var notes = [];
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
    var prov = s.aiProvider || 'none', key = getApiKey();
    var sleepOpts = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(function (v) { return '<option value="' + v + '"' + (v === s.sleep ? ' selected' : '') + '>' + esc(t('unit.h', { n: String(v).replace('.', ',') })) + '</option>'; }).join('');
    var travelOpts = [5, 10, 15, 20, 25, 30, 40, 50, 60].map(function (v) { return '<option value="' + v + '"' + (v === s.travel ? ' selected' : '') + '>' + esc(t('unit.min', { n: v })) + '</option>'; }).join('');
    var provOpts = [['none', t('ai.off')], ['groq', 'Groq'], ['openai', 'OpenAI'], ['deepseek', 'DeepSeek'], ['gemini', 'Google Gemini']].map(function (x) {
      return '<option value="' + x[0] + '"' + (prov === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
    }).join('');
    var d = ui.exportDays;
    var rs = R.status();
    var h = '<h2>' + te('set.title') + '</h2>' +
      '<div class="me" style="margin-top:10px"><div class="avatar big">' + esc(pr.name.charAt(0).toUpperCase()) + '</div><div style="min-width:0;flex:1"><b>' + esc(pr.name) + '</b><small>@' + esc(pr.nick) + ' · ' + te('me.age', { age: pr.age, years: pl('year', pr.age) }) + '</small></div>' +
      '<button type="button" class="btn btn-ghost" data-act="openProfile">' + te('btn.edit') + '</button></div>';

    /* внешний вид: язык и цвет */
    h += '<div class="set-group"><div class="set-title">' + te('set.look') + '</div><div class="set-card">' +
      '<div class="row" style="display:block"><div class="row-label" style="margin-bottom:10px"><span class="row-ic" style="vertical-align:-4px">' + I('globe') + '</span> ' + te('set.lang') + '</div>' + langSeg().replace('class="seg"', 'class="seg" style="margin:0"') + '</div>' +
      '<div class="row" style="display:block;padding-bottom:0"><div class="row-label"><span class="row-ic" style="vertical-align:-4px">' + I('palette') + '</span> ' + te('set.color') + '</div></div>' +
      '<div class="swatches" role="group" aria-label="' + esc(t('set.color')) + '">' + PALETTES.map(function (p) {
        return '<button type="button" class="sw" style="--sh:' + p.h + '" data-act="setHue" data-h="' + p.h + '" aria-label="' + esc(t('pal.' + p.id)) + '" title="' + esc(t('pal.' + p.id)) + '" aria-pressed="' + (Math.abs(s.hue - p.h) <= 2) + '"></button>';
      }).join('') + '</div>' +
      '<div class="hue-row"><label for="hue-range">' + te('set.hue') + '</label><input class="hue" id="hue-range" type="range" min="0" max="359" value="' + s.hue + '" data-set="hue"></div></div></div>';

    h += '<div class="set-group"><div class="set-title">' + te('set.mode') + '</div><div class="set-card">' +
      '<div class="row"><span class="row-ic">' + I('sun') + '</span><label class="row-label" for="set-wake">' + te('set.wake') + '<small>' + te('set.wake.sub') + '</small></label><input class="input" id="set-wake" type="time" data-set="wake" value="' + fmt(s.wake) + '"></div>' +
      '<div class="row"><span class="row-ic">' + I('bed') + '</span><label class="row-label" for="set-sleep">' + te('set.sleep') + sleepHint() + '</label><select class="input" id="set-sleep" data-set="sleep">' + sleepOpts + '</select></div>' +
      '<div class="row"><span class="row-ic">' + I('next') + '</span><label class="row-label" for="set-travel">' + te('set.travel') + '</label><select class="input" id="set-travel" data-set="travel">' + travelOpts + '</select></div>' +
      '<div class="row"><span class="row-ic">' + I('plan') + '</span><label class="row-label" for="set-school-start">' + te('set.school.start') + '</label><input class="input" id="set-school-start" type="time" data-set="schoolStart" value="' + fmt(s.schoolStart) + '"></div>' +
      '<div class="row"><span class="row-ic">' + I('plan') + '</span><label class="row-label" for="set-school-end">' + te('set.school.end') + '</label><input class="input" id="set-school-end" type="time" data-set="schoolEnd" value="' + fmt(s.schoolEnd) + '"></div>' +
      '<div class="row"><span class="row-ic">' + I('moon') + '</span><div class="row-label">' + te('set.bed') + '<small>' + te('set.bed.sub', { time: fmt(bed - 30) }) + '</small></div><b class="row-val">' + fmt(bed) + '</b></div></div></div>';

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
      '<button type="button" class="btn btn-primary btn-block" data-act="doExport">' + I('down') + te('data.export.btn') + '</button></div>' +
      '<div class="row" style="display:block"><div class="row-label" style="margin-bottom:10px">' + te('data.import') + '<small>' + te('data.import.sub') + '</small></div>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="pickFile">' + I('up') + te('data.import.btn') + '</button></div></div>' +
      '<p class="note">' + te('data.note') + ' ' + te('store.note') + '</p></div>';

    h += '<div class="set-group"><div class="set-title">' + te('set.ai') + '</div><div class="set-card">' +
      '<div class="row"><span class="row-ic">' + I('spark') + '</span><label class="row-label" for="set-ai-provider">' + te('ai.model') + '</label><select class="input" id="set-ai-provider" data-set="aiProvider" style="max-width:55%">' + provOpts + '</select></div>' +
      (prov !== 'none' ? (
        '<div class="row wrap"><label class="row-label" for="set-api-key" style="flex:1 1 100%">' + te('key.label') + '<small>' + te('key.sub') + '</small></label>' +
        '<input class="input full" id="set-api-key" type="password" autocomplete="off" placeholder="' + esc(t(key ? 'key.saved' : 'key.ph')) + '"></div>' +
        '<div class="row wrap"><label class="row-label" for="set-ai-model" style="flex:1 1 100%">' + te('model.label') + '<small>' + te('model.sub') + '</small></label>' +
        '<input class="input full" id="set-ai-model" type="text" data-set="aiModel" value="' + esc(s.aiModel || '') + '" placeholder="' + esc(t('model.ph')) + '"></div>' +
        '<div class="row" style="gap:8px"><button type="button" class="btn btn-primary" data-act="saveApiKey" style="flex:1">' + te('key.save') + '</button>' +
        (key ? '<button type="button" class="btn btn-ghost" data-act="clearApiKey" style="flex:1">' + te('key.clear') + '</button>' : '') + '</div>'
      ) : '<p class="note" style="padding:12px 14px;margin:0">' + te('ai.nokey') + '</p>') +
      '</div></div>';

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

    h += '<div class="set-group"><div class="set-title">' + te('set.danger') + '</div><div class="set-card pad" style="display:grid;gap:8px">' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="openReset">' + te('btn.reset') + '</button>' +
      '<button type="button" class="btn btn-danger btn-block" data-act="openLogout">' + te('btn.delete') + '</button></div></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="closeSheet" style="margin-top:16px">' + te('common.done') + '</button>';
    return h;
  }

  function sheetHtml() {
    var sh = ui.sheet;
    if (!sh) return '';
    var body = '';
    var tk = sh.id ? findTask(sh.id) : null;

    if (sh.type === 'settings') {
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
        '<button type="button" class="btn btn-primary btn-block" data-act="doIcs" style="margin:12px 0 8px">' + I('down') + te('cal.download') + '</button>' + closeBtn();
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
    } else if (sh.type === 'add') {
      body = '<h2>' + te('add.title') + '</h2><p class="sub">' + te('add.sub') + '</p>' +
        '<div class="field"><label for="add-title">' + te('field.title') + '</label><input class="input" id="add-title" type="text" maxlength="60" autocomplete="off" placeholder="' + esc(t('add.ph')) + '"></div>' +
        '<div class="two"><div class="field"><label for="add-start">' + te('add.start') + '</label><input class="input" id="add-start" type="time" value="' + fmt(Math.min(1380, Math.max(sh.start || 0, 0))) + '"></div>' +
        '<div class="field"><label for="add-end">' + te('add.end') + '</label><input class="input" id="add-end" type="time" value="' + fmt(Math.min(1439, (sh.start || 0) + 45)) + '"></div></div>' +
        '<div class="field"><label for="add-cat">' + te('add.type') + '</label><select class="input" id="add-cat">' +
        ['homework', 'exam', 'rest', 'other'].map(function (k) { return '<option value="' + k + '">' + te('cat.' + k) + '</option>'; }).join('') + '</select></div>' +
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
    document.getElementById('brand-tag').textContent = t('app.tag');
    var fab = document.getElementById('fab');
    fab.innerHTML = I('plus') + te('fab');
    fab.setAttribute('aria-label', t('fab.aria'));
    document.getElementById('who').setAttribute('aria-label', t('set.title'));
  }
  function renderMain() {
    var reg = !state.profile;
    var who = document.getElementById('who');
    var main = document.getElementById('main');
    NP.i18n.setLang(state.settings.lang);
    applyTheme();
    applyStatic();
    FX.setEnabled(state.settings.sound !== false);
    document.getElementById('fab').hidden = reg || !!ui.sheet;
    if (reg) who.hidden = true;
    else {
      who.hidden = false;
      who.innerHTML = '<i class="avatar">' + esc(state.profile.name.charAt(0).toUpperCase()) + '</i><span>@' + esc(state.profile.nick) + '</span>';
    }
    main.className = ui.enter ? 'enter' : '';
    main.innerHTML = reg ? viewRegister() : viewHome();
    ui.enter = false;
    ui.pop = null;
    autosize();
  }
  function renderSheet() {
    var host = document.getElementById('sheet');
    var old = host.querySelector('.sheet');
    var top = old ? old.scrollTop : 0;
    var type = ui.sheet ? ui.sheet.type : '';
    var same = host.dataset.type === type && !!old;
    host.innerHTML = sheetHtml();
    host.dataset.type = host.querySelector('.sheet') ? type : '';
    var sh = host.querySelector('.sheet');
    if (sh && same) {
      /* та же шторка перерисована (например, сменили настройку): без повторной анимации появления */
      sh.style.animation = 'none';
      host.querySelector('.scrim').style.animation = 'none';
      sh.scrollTop = top;
    }
    document.getElementById('fab').hidden = !state.profile || !!ui.sheet;
    if (sh && !same) {
      /* новая шторка: фокус внутрь (в поле ввода или на саму шторку), чтобы клавиатура работала с ней */
      var f = /^(add|custom|profile)$/.test(ui.sheet.type) ? host.querySelector('input[type="text"]') : null;
      if (!f) { sh.setAttribute('tabindex', '-1'); f = sh; }
      f.focus({ preventScroll: true });
    }
  }
  function render() { renderMain(); renderSheet(); }

  /* ---------- гид: Claude показывает приложение ---------- */
  function startTour() {
    if (!state.profile || NP.tour.active()) return;
    ui.sheet = null; render();
    window.scrollTo(0, 0);
    setTimeout(function () {
      NP.tour.start({
        onDone: function (finished) {
          state.guideSeen = true; save();
          window.scrollTo(0, 0);
          FX.play(finished ? 'cheer' : 'tap');
        }
      });
    }, 450);
  }

  /* ---------- файл с данными ---------- */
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
    register: null, addSave: null, customSave: null, saveProfile: null, doImport: null, credit: null, scrim: null, aiGo: null
  };
  var A = {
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
        tk.status = 'done';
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

    undone: function (d) { mutate(function () { var tk = findTask(d.id); if (tk) tk.status = 'pending'; }, null); },
    undo: undo,
    del: function (d) {
      var title = '';
      mutate(function () { var tk = findTask(d.id); title = tk ? taskTitle(tk) : ''; state.tasks = state.tasks.filter(function (x) { return x.id !== d.id; }); }, null);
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
      FX.play('add');
      mutate(function () { state.tasks.push({ id: 'u' + Date.now(), title: title, start: toMin(s), end: toMin(e), cat: cat, status: 'pending', shiftedBy: 0 }); }, null);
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

    aiGo: function () {
      var ta = document.getElementById('ai-text');
      if (ta) ai.draft = ta.value;
      var text = ai.draft.trim();
      if (ai.busy) return;
      if (!text) { FX.play('warn'); ai.msg = t('ai.err.empty'); render(); return; }
      FX.play('tap');
      ai.busy = true; ai.msg = ''; render();

      function showRes(res) {
        ai.busy = false;
        if (!res || !res.tasks || !res.tasks.length) {
          FX.play('warn');
          ai.msg = (res && res.note) || t('ai.err.noplan');
          render();
          return;
        }
        ai.result = res;
        ui.sheet = { type: 'aiPlan' };
        FX.play('open');
        render();
      }
      function showErr(msg) {
        ai.busy = false;
        FX.play('warn');
        ai.msg = msg || t('ai.err.generic');
        render();
      }
      /* локальный разбор понимает только русский текст */
      function useLocal() {
        if (NP.i18n.lang !== 'ru') { showErr(t('ai.err.localonly')); return; }
        try {
          showRes(localPlan(text));
        } catch (e) {
          showErr(t('ai.err.catch'));
        }
      }
      function ownFailed(e2) {
        var m = e2 && e2.message ? e2.message : t('ai.err.unknown');
        if (NP.i18n.lang === 'ru') { showErr(t('ai.err.fallback', { msg: m })); setTimeout(useLocal, 400); }
        else showErr(t('ai.err.unavail', { msg: m }));
      }

      /* 1) Claude, если доступен */
      if (ai.ready && ai.sample) {
        ai.ctl = new AbortController();
        ai.sample.json(aiPrompt(text), { signal: ai.ctl.signal, cache: false }).then(function (data) {
          showRes(aiClean(data));
        }).catch(function (e) {
          var err = aiError(e);
          if (err) { showErr(err); return; }
          if ((state.settings.aiProvider || 'none') !== 'none' && getApiKey()) {
            apiPlan(text).then(showRes).catch(ownFailed);
          } else {
            useLocal();
          }
        });
        return;
      }

      /* 2) свой API-ключ */
      if ((state.settings.aiProvider || 'none') !== 'none' && getApiKey()) {
        apiPlan(text).then(showRes).catch(function (e) {
          var m = e && e.message ? e.message : t('ai.err.network');
          if (m === 'no_api') { useLocal(); return; }
          if (m === 'bad_json') { showErr(t('ai.err.badjson')); return; }
          showErr(t('ai.err.unavail', { msg: m }));
        });
        return;
      }

      /* 3) локальный разбор */
      setTimeout(useLocal, 40);
    },
    aiStop: function () { if (ai.ctl) ai.ctl.abort(); ai.busy = false; render(); },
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
    saveApiKey: function () {
      var inp = document.getElementById('set-api-key');
      var v = inp ? inp.value.trim() : '';
      if (!v) { FX.play('warn'); toast(t('toast.key.empty'), false); return; }
      setApiKey(v);
      FX.play('add');
      toast(t('toast.key.saved'), false);
      render();
    },
    clearApiKey: function () {
      setApiKey('');
      toast(t('toast.key.cleared'), false);
      render();
    },
    openProfile: function () { ui.sheet = { type: 'profile' }; render(); },
    saveProfile: function () {
      var r = readProfile(), err = document.getElementById('form-err');
      if (r.err) { FX.play('warn'); err.textContent = r.err; return; }
      state.profile = r.p; ui.sheet = null; save(); render(); FX.play('add'); toast(t('toast.saved'), false);
    },
    openLogout: function () { ui.sheet = { type: 'logout' }; render(); },
    doLogout: function () {
      var lang = state.settings.lang, hue = state.settings.hue;
      NP.resetState(); ui = newUi();
      /* язык и цвет остаются: это не данные профиля */
      state.settings.lang = lang; state.settings.hue = hue;
      NP.i18n.setLang(lang);
      save(); NP.syncFlush(); render(); window.scrollTo(0, 0);
    },
    openReset: function () { ui.sheet = { type: 'reset' }; render(); },
    doReset: function () {
      mutate(function () { state.tasks = buildPlan([], false); state.fatigue = null; state.tomorrow = { buffer: false, removed: [] }; }, null);
      ui.sheet = null; render(); toast(t('toast.reset'), true);
    },

    setLang: function (d) {
      state.settings.lang = d.l;
      NP.i18n.setLang(d.l);
      save(); render();
    },
    setHue: function (d) {
      state.settings.hue = +d.h;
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
    doImport: function () {
      if (!ui.importData) return;
      NP.applyImport(ui.importData.data);
      ui.importData = null; ui.sheet = null; ui.enter = true;
      render(); window.scrollTo(0, 0);
      FX.play('cheer'); FX.haptic(20);
      toast(t('toast.imported', { name: state.profile.name }), false);
    },

    openGuide: function () { startTour(); },
    credit: function () {
      FX.play('cheer'); FX.haptic(20);
      toast(t('toast.credit'), false);
    }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act, fn = A[act];
    if (!fn) return;
    if (act === 'scrim' && e.target !== el) return;
    var snd = Object.prototype.hasOwnProperty.call(SOUND, act) ? SOUND[act] : 'tap';
    if (snd) FX.play(snd);
    fn(el.dataset, el, e);
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'import-file') { handleFile(e.target); return; }
    var k = e.target && e.target.dataset && e.target.dataset.set;
    if (!k) return;
    var v = e.target.value;
    if (k === 'wake') { if (!v) return; state.settings.wake = toMin(v); }
    if (k === 'sleep') state.settings.sleep = parseFloat(v);
    if (k === 'travel') state.settings.travel = parseInt(v, 10);
    if (k === 'hue') state.settings.hue = parseInt(v, 10) || 0;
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
    if (e.target.id === 'hue-range') { state.settings.hue = parseInt(e.target.value, 10) || 0; applyTheme(); }
  });
  document.addEventListener('keydown', function (e) {
    if (NP.tour.active()) return;
    if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); return; }
    var tg = e.target;
    if (e.key === 'Enter' && tg && tg.id === 'ai-text' && !e.shiftKey) { e.preventDefault(); A.aiGo(); return; }
    if (e.key === 'Enter' && tg && tg.type === 'text') {
      if (ui.sheet) {
        if (ui.sheet.type === 'add') A.addSave(); else if (ui.sheet.type === 'custom') A.customSave(); else if (ui.sheet.type === 'profile') A.saveProfile();
      } else if (!state.profile) {
        A.register();
      }
    }
  });

  /* связка с ядром: оно просит перерисовать экран через эти функции */
  NP.hooks.render = render;
  /* напоминание пришло, пока приложение открыто: показываем внутри приложения */
  NP.hooks.notify = function (title, body) { toast(title + '. ' + body, false); FX.play('open'); };
  NP.hooks.syncStatus = function () {
    if (ui.sheet && ui.sheet.type === 'settings' && state.profile) renderSheet();
  };
  /* тёмная тема переключилась в системе: пересчитываем цвет текста на кнопках */
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applyTheme);
  }

  document.getElementById('brand-mark').innerHTML = I('clock');
  applyTheme();
  render();
  /* Claude, если доступен; без него приложение работает на локальном разборе */
  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('sample').then(function (fn) {
      ai.checked = true;
      if (typeof fn === 'function' && typeof fn.json === 'function') {
        ai.sample = fn;
        ai.ready = true;
      }
      if (state.profile && !ai.typing()) render();
    }).catch(function () {
      ai.checked = true;
      if (state.profile && !ai.typing()) render();
    });
  } else {
    ai.checked = true;
  }
  NP.syncInit();
  R.start();
  setInterval(function () {
    var before = state.date;
    rollover();
    if (!state.profile) return;
    if (state.date !== before || (!ui.sheet && !ai.typing() && !NP.tour.active())) renderMain();
  }, 30000);
})();
