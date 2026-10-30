/* ui.js: интерфейс НеОпоздай. Экраны, шторки, кнопки, события.
   Вся логика приходит из core.js через NP; здесь только показываем и реагируем на нажатия. */
(function () {
  'use strict';
  var NP = window.NP;
  var state = NP.state;
  var CATS = NP.CATS, TEMPLATE = NP.TEMPLATE;
  var esc = NP.esc, fmt = NP.fmt, toMin = NP.toMin, plural = NP.plural, nowMin = NP.nowMin;
  var dateLabel = NP.dateLabel, sorted = NP.sorted, dur = NP.dur;
  var buildPlan = NP.buildPlan, planShift = NP.planShift, bedtime = NP.bedtime, pastBed = NP.pastBed;
  var save = NP.save, rollover = NP.rollover;
  var getApiKey = NP.getApiKey, setApiKey = NP.setApiKey;
  var apiPlan = NP.apiPlan, localPlan = NP.localPlan, aiPrompt = NP.aiPrompt, aiClean = NP.aiClean;

  var ui = { tab: 'plan', sheet: null };
  var toastTimer = null;
  var FACES = ['😊', '🙂', '😐', '😕', '😫'];
  var FACE_LABELS = ['Бодро', 'Хорошо', 'Средний', 'Устал', 'Совсем без сил'];

  var P = {
    plan: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    chart: '<path d="M5 20v-8M12 20V5M19 20v-5"/>',
    bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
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
    warn: '<path d="M12 4l10 17H2z"/><path d="M12 10v5M12 18v.5"/>'
  };
  function I(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>'; }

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
    save(); render(); toast('Отменено', false);
  }
  function toast(msg, withUndo) {
    clearTimeout(toastTimer);
    var el = document.getElementById('toast');
    el.innerHTML = '<div class="toast"><span>' + esc(msg) + '</span>' + (withUndo ? '<button type="button" data-act="undo">Отменить</button>' : '') + '</div>';
    toastTimer = setTimeout(function () { el.innerHTML = ''; }, 5000);
  }

  /* ---------- состояние поля ИИ ---------- */
var ai = { sample: null, ready: false, checked: false, busy: false, ctl: null, msg: '', draft: '', result: null };
  ai.typing = function () { var a = document.activeElement; return !!a && a.id === 'ai-text'; };

  function aiError(e) {
    var code = e && e.code;
    if (code === 'cancelled') return '';
    if (code === 'not_granted' || code === 'sampling_disabled' || code === 'not_declared' || code === 'capability_disabled' || code === 'capability_removed') { ai.ready = false; return ''; }
    if (code === 'rate_limited') return 'Слишком много запросов или закончился лимит Claude. Попробуй позже.';
    if (code === 'session_expired') return 'Нужно заново войти в Claude и повторить.';
    return 'Не получилось составить план через Claude. Попробуй ещё раз или опиши дела проще.';
  }

function aiCard() {
    var modeNote;
    if (ai.ready) modeNote = 'Работает через Claude — понимает сложные формулировки.';
    else if ((state.settings.aiProvider || 'none') !== 'none' && getApiKey()) modeNote = 'Свой ИИ: ' + (state.settings.aiProvider || '') + '. Ключ на этом устройстве.';
    else if ((state.settings.aiProvider || 'none') !== 'none') modeNote = 'Сервис ИИ выбран, но ключ не сохранён — Настройки → Свой ИИ.';
    else modeNote = 'Локальный режим. Умный ИИ: Claude или свой API-ключ в Настройках.';
    return '<section class="card ai"><h2>Что делаем сегодня?</h2>' +
      '<p class="lead">Напиши дела своими словами — приложение разложит их по времени.</p>' +
      '<label class="sr" for="ai-text">Что ты хочешь сделать сегодня</label>' +
      '<textarea class="input ai-text" id="ai-text" rows="3" maxlength="600" placeholder="Например: школа с 8:40 до 15:25, работа с 17:00 до 21:00"' + (ai.busy ? ' disabled' : '') + '>' + esc(ai.draft) + '</textarea>' +
      (ai.msg ? '<div class="err" role="status" style="margin-top:8px">' + esc(ai.msg) + '</div>' : '') +
      (ai.busy
        ? '<div class="actions"><span class="lead" style="margin:0">Составляю план…</span><button type="button" class="btn btn-ghost" data-act="aiStop">Остановить</button></div>'
        : '<div class="actions"><button type="button" class="btn btn-primary" data-act="aiGo">Составить план</button></div>') +
      '<p class="fine">' + modeNote + '</p></section>';
  }

function taskCard(t, now) {
    var isDone = t.status === 'done';
    var current = !isDone && t.start <= now && now < t.end;
    var late = !isDone && t.end <= now;
    var chips = '<span class="chip">' + esc(CATS[t.cat] || CATS.other) + '</span>';
    if (current) chips += '<span class="chip now">Сейчас</span>';
    if (t.shiftedBy > 0) chips += '<span class="chip shift">Сдвинуто на ' + t.shiftedBy + ' мин</span>';
    if (late) chips += '<span class="chip late">Время прошло</span>';
    var right = isDone ? '<span class="done-mark">' + I('checkc') + '</span>'
      : (t.cat !== 'school' ? '<button type="button" class="icon-btn" data-act="del" data-id="' + esc(t.id) + '" aria-label="Удалить задачу">' + I('trash') + '</button>' : '');
    var actions = '';
    if (isDone) {
      actions = '<div class="actions"><button type="button" class="btn btn-link" data-act="undone" data-id="' + esc(t.id) + '">Вернуть в план</button></div>';
    } else {
      actions = '<div class="actions"><button type="button" class="btn btn-primary" data-act="openDone" data-id="' + esc(t.id) + '">' + I('check') + 'Готово</button>' +
        (t.cat !== 'school' ? '<button type="button" class="btn btn-warn" data-act="openMore" data-id="' + esc(t.id) + '">Нужно больше времени</button>' : '') + '</div>';
    }
    return '<div class="slot"><div class="slot-time">' + fmt(t.start) + '<span>' + fmt(t.end) + '</span></div>' +
      '<article class="task cat-' + esc(t.cat) + (isDone ? ' done' : '') + (current ? ' current' : '') + '">' +
      '<div class="task-top"><div class="task-title">' + esc(t.title) + '</div>' + right + '</div>' +
      '<div class="chips">' + chips + '</div>' + actions + '</article></div>';
  }

  function readProfile() {
    function g(id) {
      var el = document.getElementById(id);
      return el ? el.value.trim() : '';
    }
    var name = g('pf-name'), nick = g('pf-nick').replace(/^@/, '');
    var age = parseInt(g('pf-age'), 10);
    if (!name) return { err: 'Напиши своё имя.' };
    if (!/^[A-Za-zА-Яа-яЁё0-9_.\-]{3,20}$/.test(nick)) return { err: 'Ник: от 3 до 20 символов, буквы, цифры, точка, дефис или подчёркивание, без пробелов.' };
    if (!(age >= 5 && age <= 99)) return { err: 'Возраст должен быть от 5 до 99.' };
    var out = { p: { name: name.slice(0, 30), nick: nick, age: age } };
    // optional first-time regime fields on register
    var wakeEl = document.getElementById('pf-wake');
    var sleepEl = document.getElementById('pf-sleep');
    if (wakeEl && sleepEl) {
      var wake = toMin(wakeEl.value);
      var sleep = parseFloat(sleepEl.value);
      if (!wakeEl.value) return { err: 'Укажи время подъёма.' };
      if (!(sleep >= 6 && sleep <= 12)) return { err: 'Сон: выбери от 6 до 12 часов.' };
      out.regime = { wake: wake, sleep: sleep };
    }
    return out;
  }
  function profileFields(p, opts) {
    p = p || {};
    opts = opts || {};
    function v(x) { return x === undefined || x === null ? '' : esc(x); }
    var h = '<div class="field"><label for="pf-name">Имя</label><input class="input" id="pf-name" type="text" maxlength="30" autocomplete="given-name" value="' + v(p.name) + '" placeholder="Как тебя зовут"></div>' +
      '<div class="field"><label for="pf-nick">Ник</label><input class="input" id="pf-nick" type="text" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + v(p.nick) + '" placeholder="например, alex_09"></div>' +
      '<div class="field"><label for="pf-age">Возраст</label><input class="input" id="pf-age" type="text" inputmode="numeric" maxlength="2" value="' + v(p.age) + '" placeholder="например, 15"></div>';
    if (opts.regime) {
      var wake = (state.settings && state.settings.wake) || 420;
      var sleep = (state.settings && state.settings.sleep) || 8;
      var sleepOpts = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11].map(function (v) {
        return '<option value="' + v + '"' + (v === sleep ? ' selected' : '') + '>' + String(v).replace('.', ',') + ' ч</option>';
      }).join('');
      h += '<div class="field"><label for="pf-wake">Подъём</label><input class="input" id="pf-wake" type="time" value="' + fmt(wake) + '"><p class="note" style="margin:4px 0 0">Один раз при старте — потом в Настройках</p></div>' +
        '<div class="field"><label for="pf-sleep">Сколько нужно сна</label><select class="input" id="pf-sleep">' + sleepOpts + '</select><p class="note" style="margin:4px 0 0">От этого считается отбой. В умном ИИ режим учитывается автоматически</p></div>';
    }
    return h;
  }
  function viewRegister() {
    return '<div class="reg" id="regform"><h1>Давай познакомимся</h1>' +
      '<p class="lead">Имя, возраст и режим сна — чтобы план и отбой были под тебя. Рост и вес не спрашиваем. Данные хранятся в этом браузере.</p>' +
      profileFields(null, { regime: true }) +
      '<div class="err" id="form-err" role="alert"></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="register">Создать профиль</button>' +
      '<p class="note">Сон и подъём потом можно менять в Настройках. Ник нужен только в самом приложении.</p></div>';
  }
  function storageNote() {
    return 'Прогресс сохраняется только в этом браузере. Если очистить данные браузера или открыть ссылку на другом устройстве, он не сохранится. Облачное сохранение между устройствами работает только внутри Claude.';
  }
  function sleepHint() {
    var a = state.profile ? state.profile.age : 0;
    if (a >= 5 && a <= 13) return '<small>для твоего возраста обычно 9–11 ч</small>';
    if (a >= 14 && a <= 17) return '<small>для твоего возраста обычно 8–10 ч</small>';
    return '';
  }

  function viewPlan() {
    var tasks = sorted(state.tasks), now = nowMin();
    var done = tasks.filter(function (t) { return t.status === 'done'; }).length;
    var shifted = tasks.filter(function (t) { return t.shiftedBy > 0; }).length;
    var pct = tasks.length ? Math.round(done / tasks.length * 100) : 0;
    var late = pastBed(tasks);
    var h = '<div class="page-head"><div><h1>План на день</h1><div class="date">' + esc(dateLabel(new Date())) + '</div></div>' +
      '<button type="button" class="btn btn-ghost" data-act="openAdd">' + I('plus') + 'Задача</button></div>';
    h += aiCard();
    h += '<div class="progress"><div class="progress-num">' + done + '<small>/' + tasks.length + '</small></div>' +
      '<div class="progress-body"><div class="progress-label"><span>выполнено</span><span>сдвинуто: ' + shifted + '</span></div>' +
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div></div></div>';
    if (late) {
      h += '<div class="banner">' + I('warn') + '<div>«' + esc(late.title) + '» заканчивается в ' + fmt(late.end) + ', а отбой в ' + fmt(bedtime()) + '. Подумай, что можно убрать или перенести.</div></div>';
    }
    if (!tasks.length) {
      h += '<div class="empty">На сегодня задач нет. Добавь первую кнопкой «Задача».</div>';
    } else {
      h += '<div class="day">' + tasks.map(function (t) { return taskCard(t, now); }).join('') + '</div>';
    }
    return h;
  }

  function viewAnalysis() {
    var tasks = state.tasks;
    var total = tasks.length;
    var done = tasks.filter(function (t) { return t.status === 'done'; }).length;
    var shifted = tasks.filter(function (t) { return t.shiftedBy > 0; }).length;
    var f = state.fatigue;
    var sub = !total ? 'Задач на сегодня не было'
      : done === total ? 'Всё выполнено, отличный день!'
      : done * 2 >= total ? 'Сегодня ты молодец!'
      : done === 0 ? 'День ещё впереди' : 'Главное, что ты двигаешься дальше';
    var tipText;
    if (shifted >= 2) tipText = 'Ты сдвинул ' + shifted + ' ' + plural(shifted, ['задачу', 'задачи', 'задач']) + ' за день. Завтра добавить запас по времени или убрать одну задачу?';
    else if (f !== null && f >= 3) tipText = 'Ты устал. Завтра можно добавить запас по времени или убрать одну задачу.';
    else tipText = 'Сегодня всё идёт ровно. Запас на завтра можно не добавлять, но если хочешь, он под рукой.';
    var tm = new Date(Date.now() + 864e5);
    var tPlan = sorted(buildPlan(state.tomorrow.removed, state.tomorrow.buffer));
    var removedCount = state.tomorrow.removed.length;

    var h = '<div class="hero"><div class="hero-ic">' + I('moon') + '</div><h1>Вечерний анализ</h1><p>' + esc(sub) + '</p></div>';
    h += '<div class="card" style="margin-top:18px"><div class="stat"><span class="done-mark">' + I('checkc') + '</span><span class="stat-label">Выполнено задач</span><span class="stat-value">' + done + ' из ' + total + '</span></div>' +
      '<div class="stat"><span style="color:var(--warn)">' + I('clock') + '</span><span class="stat-label">Сдвинуто задач</span><span class="stat-value">' + shifted + '</span></div></div>';

    h += '<div class="section-title">Уровень усталости</div><div class="card pad"><div class="faces" role="group" aria-label="Уровень усталости">' +
      FACES.map(function (e, i) { return '<button type="button" class="face" data-act="fatigue" data-i="' + i + '" aria-pressed="' + (f === i) + '" aria-label="' + esc(FACE_LABELS[i]) + '">' + e + '</button>'; }).join('') +
      '</div><div class="face-label">' + (f === null ? 'Отметь, как ты себя чувствуешь' : esc(FACE_LABELS[f])) + '</div></div>';

    h += '<div class="section-title">Совет</div><div class="tip"><p>' + esc(tipText) + '</p><div class="tip-actions">' +
      '<button type="button" class="btn ' + (state.tomorrow.buffer ? 'btn-ghost' : 'btn-primary') + ' btn-block" data-act="buffer">' + (state.tomorrow.buffer ? 'Запас добавлен. Убрать' : 'Добавить запас') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="openRemove">Убрать задачу</button></div></div>';

    h += '<div class="section-title">План на завтра · ' + esc(dateLabel(tm)) + '</div>';
    if (tPlan.length) {
      h += '<div class="card plan-mini">' + tPlan.map(function (t) {
        return '<div class="mini"><span class="mini-time">' + fmt(t.start) + '–' + fmt(t.end) + '</span><span class="mini-title">' + esc(t.title) + '</span></div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="empty">Завтра задач нет.</div>';
    }
    var notes = [];
    if (state.tomorrow.buffer) notes.push('К домашнему заданию и подготовке добавлено по 15 минут.');
    if (removedCount) notes.push('Убрано задач: ' + removedCount + '.');
    if (notes.length) h += '<p class="note">' + esc(notes.join(' ')) + (removedCount ? ' <button type="button" class="btn btn-link" data-act="restoreAll">Вернуть все</button>' : '') + '</p>';
    return h;
  }

  function viewNotifications() {
    var s = state.settings, bed = bedtime();
    var school = sorted(state.tasks).filter(function (t) { return t.cat === 'school'; })[0];
    var morning = 'Подъём в ' + fmt(s.wake) + '. На сон отведено ' + String(s.sleep).replace('.', ',') + ' ч.';
    if (school) morning += ' Выходи в ' + fmt(school.start - s.travel) + ', чтобы не опоздать.';
    var h = '<div class="page-head"><div><h1>Уведомления</h1><div class="date">Так будут выглядеть напоминания</div></div></div><div style="margin-top:16px">';
    h += '<div class="card notif"><div class="notif-ic">' + I('moon') + '</div><div class="notif-body"><div class="notif-head"><b>Вечернее напоминание</b><span class="notif-time">в ' + fmt(bed - 30) + '</span></div>' +
      '<p>Через 30 минут отбой (' + fmt(bed) + '). Собери сумку сейчас, утром поспишь на 10 минут дольше.</p></div></div>';
    h += '<div class="card notif morning"><div class="notif-ic">' + I('sun') + '</div><div class="notif-body"><div class="notif-head"><b>Утреннее напоминание</b><span class="notif-time">в ' + fmt(s.wake) + '</span></div>' +
      '<p>' + esc(morning) + '</p></div></div></div>';
    h += '<p class="note">Время напоминаний считается из настроек: подъёма, длины сна и дороги до школы. Это веб-версия, поэтому уведомления на телефон она пока не отправляет.</p>';
    return h;
  }

  function viewSettings() {
    var s = state.settings, bed = bedtime();
    var sleepOpts = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(function (v) { return '<option value="' + v + '"' + (v === s.sleep ? ' selected' : '') + '>' + String(v).replace('.', ',') + ' ч</option>'; }).join('');
    var travelOpts = [5, 10, 15, 20, 25, 30, 40, 50, 60].map(function (v) { return '<option value="' + v + '"' + (v === s.travel ? ' selected' : '') + '>' + v + ' мин</option>'; }).join('');
    var h = '<div class="page-head"><div><h1>Настройки</h1></div></div>';
    var pr = state.profile;
    h += '<div class="section-title">Профиль</div><div class="card"><div class="me"><div class="avatar big">' + esc(pr.name.charAt(0).toUpperCase()) + '</div><div style="min-width:0"><b>' + esc(pr.name) + '</b><small>@' + esc(pr.nick) + '</small></div></div>' +
      '<div class="row"><div class="row-label">Возраст</div><span class="row-val">' + pr.age + ' ' + plural(pr.age, ['год', 'года', 'лет']) + '</span></div>' +
      '<div class="row" style="gap:8px"><button type="button" class="btn btn-ghost" data-act="openProfile" style="flex:1">Изменить</button><button type="button" class="btn btn-ghost" data-act="openLogout" style="flex:1">Удалить профиль</button></div></div>';
    h += '<div class="section-title">Время</div><div class="card">' +
      '<div class="row"><span class="row-ic">' + I('sun') + '</span><label class="row-label" for="set-wake">Подъём<small>утреннее напоминание придёт в это время</small></label><input class="input" id="set-wake" type="time" data-set="wake" value="' + fmt(s.wake) + '"></div>' +
      '<div class="row"><span class="row-ic">' + I('bed') + '</span><label class="row-label" for="set-sleep">Сколько нужно сна' + sleepHint() + '</label><select class="input" id="set-sleep" data-set="sleep">' + sleepOpts + '</select></div>' +
      '<div class="row"><span class="row-ic">' + I('next') + '</span><label class="row-label" for="set-travel">Дорога до школы</label><select class="input" id="set-travel" data-set="travel">' + travelOpts + '</select></div>' +
      '<div class="row"><span class="row-ic">' + I('plan') + '</span><label class="row-label" for="set-school-start">Начало уроков</label><input class="input" id="set-school-start" type="time" data-set="schoolStart" value="' + fmt(s.schoolStart) + '"></div>' +
      '<div class="row"><span class="row-ic">' + I('plan') + '</span><label class="row-label" for="set-school-end">Конец уроков</label><input class="input" id="set-school-end" type="time" data-set="schoolEnd" value="' + fmt(s.schoolEnd) + '"></div>' +
      '<div class="row"><span class="row-ic">' + I('moon') + '</span><div class="row-label">Отбой<small>вечернее напоминание в ' + fmt(bed - 30) + '</small></div><b style="font-variant-numeric:tabular-nums">' + fmt(bed) + '</b></div></div>';
    h += '<div class="section-title">Трекеры здоровья</div><div class="card">' +
      '<div class="row"><span class="row-ic" style="color:var(--c-exam)">' + I('plus') + '</span><div class="row-label">Apple Health</div><span class="pill">Скоро</span></div>' +
      '<div class="row"><span class="row-ic">' + I('chart') + '</span><div class="row-label">Google Fit</div><span class="pill">Скоро</span></div></div>';
    h += '<div class="section-title">Школьное расписание</div><div class="card">' +
      '<div class="row"><span class="row-ic" style="color:var(--c-school)">' + I('plan') + '</span><div class="row-label">Дневник.ру</div><span class="pill">Скоро</span></div>' +
      '<div class="row"><span class="row-ic" style="color:var(--c-homework)">' + I('plan') + '</span><div class="row-label">Моя школа</div><span class="pill">Скоро</span></div></div>';
    var prov = s.aiProvider || 'none';
    var key = getApiKey();
    var provOpts = [
      ['none', 'Выкл (локальный план)'],
      ['groq', 'Groq (часто есть бесплатный лимит)'],
      ['openai', 'OpenAI'],
      ['deepseek', 'DeepSeek'],
      ['gemini', 'Google Gemini']
    ].map(function (x) {
      return '<option value="' + x[0] + '"' + (prov === x[0] ? ' selected' : '') + '>' + x[1] + '</option>';
    }).join('');
    h += '<div class="section-title">Свой ИИ</div><div class="card">' +
      '<div class="row"><span class="row-ic">' + I('chart') + '</span><label class="row-label" for="set-ai-provider">Модель / сервис</label>' +
      '<select class="input" id="set-ai-provider" data-set="aiProvider">' + provOpts + '</select></div>' +
      (prov !== 'none' ? (
        '<div class="row" style="flex-wrap:wrap"><label class="row-label" for="set-api-key" style="flex:1 1 100%">API-ключ<small>Хранится только на этом устройстве. Не отправляй его никому.</small></label>' +
        '<input class="input" id="set-api-key" type="password" autocomplete="off" placeholder="' + (key ? '•••••••• (сохранён)' : 'вставь ключ') + '" style="width:100%;margin:0 14px 8px"></div>' +
        '<div class="row" style="flex-wrap:wrap"><label class="row-label" for="set-ai-model" style="flex:1 1 100%">Модель (необязательно)<small>Пусто = модель по умолчанию для сервиса</small></label>' +
        '<input class="input" id="set-ai-model" type="text" data-set="aiModel" value="' + esc(s.aiModel || '') + '" placeholder="например llama-3.3-70b-versatile" style="width:100%;margin:0 14px 8px"></div>' +
        '<div class="row" style="gap:8px"><button type="button" class="btn btn-primary" data-act="saveApiKey" style="flex:1">Сохранить ключ</button>' +
        (key ? '<button type="button" class="btn btn-ghost" data-act="clearApiKey" style="flex:1">Удалить ключ</button>' : '') + '</div>' +
        '<p class="note" style="padding:0 14px 12px">Ключ берёшь в кабинете сервиса (API Keys). Расход идёт с твоего аккаунта. Без ключа — локальный план или Claude.</p>'
      ) : '<p class="note" style="padding:12px 14px">Без ключа план собирается локально. В Claude может работать встроенный ИИ. Чтобы умный ИИ был в браузере — выбери сервис и вставь свой API-ключ.</p>') +
      '</div>';
    h += '<div class="section-title">НеОпоздай Pro</div><div class="card pad pro-card">' +
      '<div class="pro-badge">Скоро</div>' +
      '<h2 style="font-size:18px;font-weight:700;margin:0">Больше, чем план на день</h2>' +
      '<p class="sub" style="margin:6px 0 0">Базово приложение бесплатное. Pro — для тех, кому нужен умный разбор и спокойствие родителей.</p>' +
      '<ul class="pro-list">' +
        '<li>Умный ИИ без своего API-ключа</li>' +
        '<li>Разбор: почему снова опоздал</li>' +
        '<li>История дней и привычек сна</li>' +
        '<li>Режим родителя: план ребёнка по ссылке</li>' +
      '</ul>' +
      '<p class="pro-price">Ориентир: ~149 ₽/мес или ~999 ₽/год · оплату пока не берём</p>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="proInterest" style="margin-top:12px">' +
        (state.settings.proInterest ? 'Ты в списке — спасибо' : 'Хочу Pro, когда запустите') +
      '</button>' +
      (state.settings.proInterest ? '<p class="note" style="margin-top:8px">Отметили на этом устройстве. Когда включим оплату — расскажем в приложении.</p>' : '') +
      '</div>';
    h += '<div class="section-title">Данные</div><div class="card pad"><button type="button" class="btn btn-ghost btn-block" data-act="openReset">Начать день заново</button></div>' +
      '<p class="note">' + storageNote() + '</p>';
    return h;
  }

  /* ---------- sheets ---------- */
  function findTask(id) { return state.tasks.find(function (t) { return t.id === id; }); }
  function closeBtn() { return '<button type="button" class="btn btn-ghost btn-block" data-act="closeSheet">Отмена</button>'; }

  function sheetHtml() {
    var sh = ui.sheet;
    if (!sh) return '';
    var body = '';
    var t = sh.id ? findTask(sh.id) : null;

    if (sh.type === 'done' && t) {
      var d = dur(t);
      var opts = [0, 10, 20, 30].filter(function (x) { return x === 0 || x <= d - 10; });
      body = '<h2>Задача выполнена?</h2><p class="sub">«' + esc(t.title) + '». Закончил вовремя или раньше?</p>' +
        opts.map(function (x) {
          return '<button type="button" class="opt" data-act="finish" data-id="' + esc(t.id) + '" data-freed="' + x + '">' + I(x ? 'clock' : 'check') + (x ? 'Закончил на ' + x + ' минут раньше' : 'Закончил вовремя') + '</button>';
        }).join('') + closeBtn();
    } else if (sh.type === 'freed') {
      var next = sorted(state.tasks).filter(function (x) { return x.status !== 'done' && x.start >= sh.slotEnd; })[0];
      body = '<h2>Освободилось ' + sh.freed + ' ' + plural(sh.freed, ['минута', 'минуты', 'минут']) + '</h2><p class="sub">' + fmt(sh.slotStart) + '–' + fmt(sh.slotEnd) + '. Чем занять?</p>' +
        '<button type="button" class="opt" data-act="freedRest">' + I('bed') + 'Отдохнуть</button>' +
        (next ? '<button type="button" class="opt" data-act="freedNext" data-id="' + esc(next.id) + '">' + I('next') + 'Следующая задача<small style="color:var(--muted);margin-left:auto">в ' + fmt(sh.slotStart) + '</small></button>' : '') +
        '<button type="button" class="opt" data-act="freedCustom">' + I('pen') + 'Своё</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-act="closeSheet">Оставить свободным</button>';
    } else if (sh.type === 'custom') {
      body = '<h2>Чем займёшься?</h2><p class="sub">' + fmt(sh.slotStart) + '–' + fmt(sh.slotEnd) + '</p>' +
        '<div class="field"><label for="custom-title">Название</label><input class="input" id="custom-title" type="text" maxlength="60" autocomplete="off" placeholder="Например, почитать"></div>' +
        '<div class="err" id="sheet-err"></div><button type="button" class="btn btn-primary btn-block" data-act="customSave" style="margin-bottom:8px">Добавить</button>' + closeBtn();
    } else if (sh.type === 'more' && t) {
      body = '<h2>На сколько?</h2><p class="sub">«' + esc(t.title) + '» закончится в ' + fmt(t.end) + '. Продлить:</p>' +
        [15, 30, 45].map(function (m) { return '<button type="button" class="opt" data-act="pickMore" data-id="' + esc(t.id) + '" data-m="' + m + '">' + I('clock') + m + ' минут</button>'; }).join('') + closeBtn();
    } else if (sh.type === 'confirm' && t) {
      var after = planShift(state.tasks, t.id, sh.m);
      var changes = after.filter(function (a) {
        var o = findTask(a.id);
        return o && (o.start !== a.start || o.end !== a.end);
      });
      var warn = pastBed(after);
      body = '<h2>«' + esc(t.title) + '» продлится до ' + fmt(t.end + sh.m) + '</h2><p class="sub">Сдвигаются:</p><div class="diff">' +
        changes.map(function (a) {
          var o = findTask(a.id);
          return '<div class="diff-row"><b>' + esc(a.title) + '</b><span>' + fmt(o.start) + '–' + fmt(o.end) + ' → ' + fmt(a.start) + '–' + fmt(a.end) + '</span></div>';
        }).join('') + '</div>' +
        (warn ? '<div class="banner" style="margin:0 0 14px">' + I('warn') + '<div>После этого «' + esc(warn.title) + '» закончится в ' + fmt(warn.end) + ', позже отбоя (' + fmt(bedtime()) + ').</div></div>' : '') +
        '<button type="button" class="btn btn-primary btn-block" data-act="confirmShift" data-id="' + esc(t.id) + '" data-m="' + sh.m + '" style="margin-bottom:8px">Да, сдвинуть</button>' + closeBtn();
    } else if (sh.type === 'add') {
      body = '<h2>Новая задача</h2><p class="sub">Появится в плане на сегодня.</p>' +
        '<div class="field"><label for="add-title">Название</label><input class="input" id="add-title" type="text" maxlength="60" autocomplete="off" placeholder="Например, физика, параграф 12"></div>' +
        '<div class="two"><div class="field"><label for="add-start">Начало</label><input class="input" id="add-start" type="time" value="' + fmt(Math.min(1380, Math.max(sh.start || 0, 0))) + '"></div>' +
        '<div class="field"><label for="add-end">Конец</label><input class="input" id="add-end" type="time" value="' + fmt(Math.min(1439, (sh.start || 0) + 45)) + '"></div></div>' +
        '<div class="field"><label for="add-cat">Тип</label><select class="input" id="add-cat"><option value="homework">Домашнее задание</option><option value="exam">Экзамены</option><option value="rest">Отдых</option><option value="other">Другое</option></select></div>' +
        '<div class="err" id="sheet-err"></div><button type="button" class="btn btn-primary btn-block" data-act="addSave" style="margin-bottom:8px">Добавить в план</button>' + closeBtn();
    } else if (sh.type === 'remove') {
      var avail = TEMPLATE.filter(function (x) { return x.cat !== 'school' && state.tomorrow.removed.indexOf(x.id) < 0; });
      body = '<h2>Что убрать из завтра?</h2><p class="sub">Выбранная задача не попадёт в план на завтра.</p>' +
        (avail.length ? avail.map(function (x) { return '<button type="button" class="opt" data-act="removeTomorrow" data-id="' + esc(x.id) + '">' + I('trash') + esc(x.title) + '</button>'; }).join('') : '<p class="sub">Убирать больше нечего.</p>') + closeBtn();
    } else if (sh.type === 'aiPlan' && ai.result) {
      var r = ai.result;
      var keep = state.tasks.filter(function (x) { return x.status !== 'done'; });
      var confAdd = r.tasks.filter(function (n) { return keep.some(function (o) { return n.start < o.end && o.start < n.end; }); }).length;
      var lateAi = pastBed(r.tasks.map(function (n) { return { title: n.title, start: n.start, end: n.end, status: 'pending' }; }));
      body = '<h2>Вот план на сегодня</h2><p class="sub">' + esc(r.note || 'Проверь время и добавь в план.') + '</p><div class="diff">' +
        r.tasks.map(function (n) { return '<div class="diff-row"><b>' + esc(n.title) + '</b><span>' + fmt(n.start) + '–' + fmt(n.end) + '</span></div>'; }).join('') + '</div>' +
        (confAdd ? '<div class="banner" style="margin:0 0 12px">' + I('warn') + '<div>' + confAdd + ' из них пересекаются с задачами, которые уже есть в плане. Если выберешь «Добавить к плану», проверь время.</div></div>' : '') +
        (lateAi ? '<div class="banner" style="margin:0 0 12px">' + I('warn') + '<div>«' + esc(lateAi.title) + '» заканчивается в ' + fmt(lateAi.end) + ', позже отбоя (' + fmt(bedtime()) + ').</div></div>' : '') +
        '<button type="button" class="btn btn-primary btn-block" data-act="aiApply" data-mode="add" style="margin-bottom:8px">Добавить к плану</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-act="aiApply" data-mode="replace" style="margin-bottom:8px">Заменить мои задачи (уроки и выполненное останутся)</button>' + closeBtn();
    } else if (sh.type === 'profile') {
      body = '<h2>Твои данные</h2><p class="sub">Эти данные видны только тебе.</p>' + profileFields(state.profile) +
        '<div class="err" id="form-err" role="alert"></div><button type="button" class="btn btn-primary btn-block" data-act="saveProfile" style="margin-bottom:8px">Сохранить</button>' + closeBtn();
    } else if (sh.type === 'logout') {
      body = '<h2>Удалить профиль?</h2><p class="sub">Профиль, задачи и настройки будут удалены с этого устройства без возможности вернуть. Чтобы пользоваться дальше, придётся создать профиль заново.</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="doLogout" style="margin-bottom:8px">Да, удалить всё</button>' + closeBtn();
    } else if (sh.type === 'reset') {
      body = '<h2>Начать день заново?</h2><p class="sub">Задачи вернутся к исходному плану, добавленные тобой пропадут. Настройки останутся.</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="doReset" style="margin-bottom:8px">Да, начать заново</button>' + closeBtn();
    } else {
      return '';
    }
    return '<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true">' + body + '</div></div>';
  }

  /* ---------- render ---------- */
  var TABS = [['plan', 'План', 'plan'], ['analysis', 'Анализ', 'chart'], ['notifications', 'Уведомления', 'bell'], ['settings', 'Настройки', 'sliders']];
  function render() {
    var who = document.getElementById('who');
    document.querySelector('.tabs').hidden = !state.profile;
    if (!state.profile) {
      who.hidden = true;
      document.getElementById('main').innerHTML = viewRegister();
      document.getElementById('tabs').innerHTML = '';
      renderSheet();
      return;
    }
    who.hidden = false;
    who.innerHTML = '<i class="avatar">' + esc(state.profile.name.charAt(0).toUpperCase()) + '</i><span>@' + esc(state.profile.nick) + '</span>';
    var views = { plan: viewPlan, analysis: viewAnalysis, notifications: viewNotifications, settings: viewSettings };
    document.getElementById('main').innerHTML = views[ui.tab]();
    document.getElementById('tabs').innerHTML = TABS.map(function (t) {
      return '<button type="button" class="tab" data-act="tab" data-tab="' + t[0] + '"' + (ui.tab === t[0] ? ' aria-current="page"' : '') + '>' + I(t[2]) + t[1] + '</button>';
    }).join('');
    renderSheet();
  }
  function renderSheet() {
    document.getElementById('sheet').innerHTML = sheetHtml();
    var f = document.querySelector('#sheet input[type="text"]');
    if (f) f.focus();
  }

  /* ---------- actions ---------- */
  var A = {
    tab: function (d) { ui.tab = d.tab; ui.sheet = null; render(); window.scrollTo(0, 0); },
    undo: undo,
    closeSheet: function () { ui.sheet = null; renderSheet(); },
    scrim: function (d, el, e) { if (e.target === el) { ui.sheet = null; renderSheet(); } },

    openDone: function (d) { ui.sheet = { type: 'done', id: d.id }; renderSheet(); },
    finish: function (d) {
      var freed = +d.freed, slot = null;
      mutate(function () {
        var t = findTask(d.id); if (!t) return;
        t.status = 'done';
        if (freed > 0) { slot = { slotEnd: t.end, slotStart: t.end - freed }; t.end -= freed; }
      }, null);
      if (slot) { ui.sheet = { type: 'freed', freed: freed, slotStart: slot.slotStart, slotEnd: slot.slotEnd }; renderSheet(); }
      else { ui.sheet = null; renderSheet(); toast('Задача выполнена', true); }
    },
    freedRest: function () {
      var sh = ui.sheet;
      mutate(function () { state.tasks.push({ id: 'u' + Date.now(), title: 'Отдых', start: sh.slotStart, end: sh.slotEnd, cat: 'rest', status: 'pending', shiftedBy: 0 }); }, null);
      ui.sheet = null; renderSheet(); toast('Добавлен отдых в ' + fmt(sh.slotStart), true);
    },
    freedNext: function (d) {
      var sh = ui.sheet, title = '';
      mutate(function () {
        var n = findTask(d.id); if (!n) return;
        var len = dur(n); n.start = sh.slotStart; n.end = sh.slotStart + len; title = n.title;
      }, null);
      ui.sheet = null; renderSheet(); toast('«' + title + '» теперь в ' + fmt(sh.slotStart), true);
    },
    freedCustom: function () { ui.sheet = { type: 'custom', slotStart: ui.sheet.slotStart, slotEnd: ui.sheet.slotEnd }; renderSheet(); },
    customSave: function () {
      var v = document.getElementById('custom-title').value.trim();
      if (!v) { document.getElementById('sheet-err').textContent = 'Напиши название.'; return; }
      var sh = ui.sheet;
      mutate(function () { state.tasks.push({ id: 'u' + Date.now(), title: v, start: sh.slotStart, end: sh.slotEnd, cat: 'other', status: 'pending', shiftedBy: 0 }); }, null);
      ui.sheet = null; renderSheet(); toast('Добавлено: ' + v, true);
    },

    openMore: function (d) { ui.sheet = { type: 'more', id: d.id }; renderSheet(); },
    pickMore: function (d) { ui.sheet = { type: 'confirm', id: d.id, m: +d.m }; renderSheet(); },
    confirmShift: function (d) {
      mutate(function () { state.tasks = planShift(state.tasks, d.id, +d.m); }, null);
      ui.sheet = null; renderSheet(); toast('Задачи сдвинуты', true);
    },

    undone: function (d) { mutate(function () { var t = findTask(d.id); if (t) t.status = 'pending'; }, null); },
    del: function (d) {
      var title = '';
      mutate(function () { var t = findTask(d.id); title = t ? t.title : ''; state.tasks = state.tasks.filter(function (x) { return x.id !== d.id; }); }, null);
      toast('Удалено: ' + title, true);
    },

    openAdd: function () {
      var last = sorted(state.tasks).filter(function (t) { return t.status !== 'done'; }).pop();
      var start = Math.max(nowMin(), last ? last.end : 0);
      start = Math.ceil(start / 5) * 5;
      ui.sheet = { type: 'add', start: start }; renderSheet();
    },
    addSave: function () {
      var title = document.getElementById('add-title').value.trim();
      var s = document.getElementById('add-start').value, e = document.getElementById('add-end').value;
      var err = document.getElementById('sheet-err');
      if (!title) { err.textContent = 'Напиши название задачи.'; return; }
      if (!s || !e) { err.textContent = 'Укажи время начала и конца.'; return; }
      if (toMin(e) <= toMin(s)) { err.textContent = 'Конец должен быть позже начала.'; return; }
      var cat = document.getElementById('add-cat').value;
      mutate(function () { state.tasks.push({ id: 'u' + Date.now(), title: title, start: toMin(s), end: toMin(e), cat: cat, status: 'pending', shiftedBy: 0 }); }, null);
      ui.sheet = null; renderSheet(); toast('Добавлено: ' + title, true);
    },

    fatigue: function (d) { mutate(function () { state.fatigue = (state.fatigue === +d.i) ? null : +d.i; }, null); },
    buffer: function () { mutate(function () { state.tomorrow.buffer = !state.tomorrow.buffer; }, state.tomorrow.buffer ? 'Запас на завтра убран' : 'Запас на завтра добавлен'); },
    openRemove: function () { ui.sheet = { type: 'remove' }; renderSheet(); },
    removeTomorrow: function (d) {
      var name = (TEMPLATE.find(function (x) { return x.id === d.id; }) || {}).title || '';
      mutate(function () { state.tomorrow.removed.push(d.id); }, null);
      ui.sheet = null; renderSheet(); toast('Убрано из завтра: ' + name, true);
    },
    restoreAll: function () { mutate(function () { state.tomorrow.removed = []; }, 'Все задачи возвращены'); },

    aiGo: function () {
      var ta = document.getElementById('ai-text');
      if (ta) ai.draft = ta.value;
      var text = ai.draft.trim();
      if (ai.busy) return;
      if (!text) { ai.msg = 'Напиши, что хочешь успеть сегодня.'; render(); return; }
      ai.busy = true; ai.msg = ''; render();

      function showRes(res) {
        ai.busy = false;
        if (!res || !res.tasks || !res.tasks.length) {
          ai.msg = (res && res.note) || 'Не получилось составить план. Попробуй описать дела подробнее.';
          render();
          return;
        }
        ai.result = res;
        ui.sheet = { type: 'aiPlan' };
        render();
      }
      function showErr(msg) {
        ai.busy = false;
        ai.msg = msg || 'Не получилось составить план.';
        render();
      }
      function useLocal() {
        try {
          showRes(localPlan(text));
        } catch (e) {
          showErr('Ошибка при составлении плана. Попробуй ещё раз.');
        }
      }

      // 1) Claude when available
      if (ai.ready && ai.sample) {
        ai.ctl = new AbortController();
        ai.sample.json(aiPrompt(text), { signal: ai.ctl.signal, cache: false }).then(function (data) {
          showRes(aiClean(data));
        }).catch(function (e) {
          var err = aiError(e);
          if (err) { showErr(err); return; }
          // fall through to API or local
          if ((state.settings.aiProvider || 'none') !== 'none' && getApiKey()) {
            apiPlan(text).then(showRes).catch(function (e2) {
              showErr('ИИ: ' + (e2 && e2.message ? e2.message : 'ошибка') + '. Пробую локальный план…');
              setTimeout(useLocal, 400);
            });
          } else {
            useLocal();
          }
        });
        return;
      }

      // 2) User API key
      if ((state.settings.aiProvider || 'none') !== 'none' && getApiKey()) {
        apiPlan(text).then(showRes).catch(function (e) {
          var m = e && e.message ? e.message : 'ошибка сети';
          if (m === 'no_api') { useLocal(); return; }
          if (m === 'bad_json') { showErr('ИИ ответил в неожиданном формате. Попробуй ещё раз или упростить текст.'); return; }
          showErr('ИИ недоступен: ' + m + '. Можно выключить «Свой ИИ» в настройках — тогда сработает локальный план.');
        });
        return;
      }

      // 3) Local fallback
      setTimeout(useLocal, 40);
    },
    aiStop: function () { if (ai.ctl) ai.ctl.abort(); ai.busy = false; render(); },
    aiApply: function (d) {
      var res = ai.result; if (!res) return;
      mutate(function () {
        if (d.mode === 'replace') state.tasks = state.tasks.filter(function (t) { return t.status === 'done' || t.cat === 'school'; });
        res.tasks.forEach(function (t, i) {
          state.tasks.push({ id: 'u' + Date.now() + '_' + i, title: t.title, start: t.start, end: t.end, cat: t.cat, status: 'pending', shiftedBy: 0 });
        });
      }, null);
      ai.result = null; ai.draft = ''; ui.sheet = null; render(); toast('План обновлён', true);
    },

    register: function () {
      var r = readProfile(), err = document.getElementById('form-err');
      if (r.err) { err.textContent = r.err; return; }
      state.profile = r.p;
      if (r.regime) {
        state.settings.wake = r.regime.wake;
        state.settings.sleep = r.regime.sleep;
      }
      ui.tab = 'plan'; save(); render(); window.scrollTo(0, 0);
      toast('Привет, ' + r.p.name + '!', false);
    },
    goSettings: function () { ui.tab = 'settings'; ui.sheet = null; render(); window.scrollTo(0, 0); },
    proInterest: function () {
      if (state.settings.proInterest) { toast('Уже в списке', false); return; }
      state.settings.proInterest = true;
      save();
      render();
      toast('Записали интерес к Pro', false);
    },
    saveApiKey: function () {
      var inp = document.getElementById('set-api-key');
      var v = inp ? inp.value.trim() : '';
      if (!v) { toast('Вставь ключ в поле', false); return; }
      setApiKey(v);
      toast('Ключ сохранён на этом устройстве', false);
      render();
    },
    clearApiKey: function () {
      setApiKey('');
      toast('Ключ удалён', false);
      render();
    },
    openProfile: function () { ui.sheet = { type: 'profile' }; renderSheet(); },
    saveProfile: function () {
      var r = readProfile(), err = document.getElementById('form-err');
      if (r.err) { err.textContent = r.err; return; }
      state.profile = r.p; ui.sheet = null; save(); render(); toast('Данные сохранены', false);
    },
    openLogout: function () { ui.sheet = { type: 'logout' }; renderSheet(); },
    doLogout: function () {
      NP.resetState(); ui = { tab: 'plan', sheet: null };
      save(); NP.syncFlush(); render(); window.scrollTo(0, 0);
    },

    openReset: function () { ui.sheet = { type: 'reset' }; renderSheet(); },
    doReset: function () {
      mutate(function () { state.tasks = buildPlan([], false); state.fatigue = null; state.tomorrow = { buffer: false, removed: [] }; }, null);
      ui.sheet = null; ui.tab = 'plan'; render(); toast('День начат заново', true);
    }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var fn = A[el.dataset.act];
    if (fn) fn(el.dataset, el, e);
  });
  document.addEventListener('change', function (e) {
    var k = e.target && e.target.dataset && e.target.dataset.set;
    if (!k) return;
    var v = e.target.value;
    if (k === 'wake') { if (!v) return; state.settings.wake = toMin(v); }
    if (k === 'sleep') state.settings.sleep = parseFloat(v);
    if (k === 'travel') state.settings.travel = parseInt(v, 10);
    if (k === 'schoolStart' || k === 'schoolEnd') {
      if (!v) return;
      var ns = k === 'schoolStart' ? toMin(v) : state.settings.schoolStart;
      var ne = k === 'schoolEnd' ? toMin(v) : state.settings.schoolEnd;
      if (ne <= ns) { toast('Конец уроков должен быть позже начала.', false); render(); return; }
      state.settings.schoolStart = ns; state.settings.schoolEnd = ne;
      state.tasks.forEach(function (t) { if (t.cat === 'school' && t.status !== 'done') { t.start = ns; t.end = ne; } });
    }
    if (k === 'aiProvider') {
      state.settings.aiProvider = ['groq','openai','deepseek','gemini'].indexOf(v) >= 0 ? v : 'none';
    }
    if (k === 'aiModel') state.settings.aiModel = v;
    save(); render();
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'ai-text') ai.draft = e.target.value;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; renderSheet(); }
    if (e.key === 'Enter' && e.target && e.target.type === 'text') {
      if (ui.sheet) {
        if (ui.sheet.type === 'add') A.addSave(); else if (ui.sheet.type === 'custom') A.customSave(); else if (ui.sheet.type === 'profile') A.saveProfile();
      } else if (!state.profile) {
        A.register();
      }
    }
  });

  /* связка с ядром: оно просит перерисовать экран через эти функции */
  NP.hooks.render = render;
  NP.hooks.syncStatus = function () {
    if (ui.tab === 'settings' && !ui.sheet && state.profile) render();
  };

  document.getElementById('brand-mark').innerHTML = I('clock');
  render();
  // Hybrid: try Claude capabilities, always keep local fallback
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
  render();
  NP.syncInit();
  setInterval(function () {
    var before = state.date;
    rollover();
    if (!state.profile) return;
    if (state.date !== before || (ui.tab === 'plan' && !ui.sheet && !ai.typing())) render();
  }, 30000);
})();
