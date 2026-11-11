/* core.js: ядро НеОпоздай. Время, план дня, данные, сохранение, ИИ-планировщик.
   Ничего не знает про экран: только считает и хранит. Интерфейс (ui.js) берёт всё через NP. */
(function (global) {
  'use strict';
  var NP = global.NP = global.NP || {};
  /* ui.js подставляет сюда свои функции, чтобы ядро могло попросить перерисовать экран */
  NP.hooks = { render: function () {}, syncStatus: function () {} };
  var KEY = 'neopozdai-v1';
  var CATS = { school: 'Школа', homework: 'Домашнее задание', rest: 'Отдых', exam: 'Экзамены', other: 'Другое' };
  var TEMPLATE = [
    { id: 't1', title: 'Уроки в школе', start: 510, end: 860, cat: 'school' },
    { id: 't2', title: 'Домашнее задание по алгебре', start: 960, end: 1020, cat: 'homework' },
    { id: 't3', title: 'Прогулка', start: 1110, end: 1170, cat: 'rest' },
    { id: 't4', title: 'Подготовка к экзаменам', start: 1200, end: 1290, cat: 'exam' }
  ];

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(m) { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function toMin(s) { var p = String(s).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; if (a > 10 && a < 20) return f[2]; if (b > 1 && b < 5) return f[1]; if (b === 1) return f[0]; return f[2]; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function dateLabel(d) { return cap(d.toLocaleDateString(NP.i18n.locale, { weekday: 'long', day: 'numeric', month: 'long' })); }
  /* короткое название дня недели на текущем языке (0 = воскресенье) */
  function weekdayShort(day) { return new Date(2024, 0, 7 + day).toLocaleDateString(NP.i18n.locale, { weekday: 'short' }).replace('.', ''); }
  /* названия стандартных задач переводятся, названия своих остаются как их написали */
  function taskTitle(t) {
    if (/^e_/.test(t.id)) return NP.i18n.t('exam.prep', { s: t.title });
    return /^t[1-4]$/.test(t.id) ? NP.i18n.t('tpl.' + t.id) : t.title;
  }
  function byStart(a, b) { return a.start - b.start || a.end - b.end; }
  function sorted(list) { return list.slice().sort(byStart); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function dur(t) { return t.end - t.start; }
  function fmtDur(m) { var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' ч ' : '') + (r || !h ? r + ' мин' : '').trim(); }

  function newId(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function validImgId(v) { return typeof v === 'string' && /^i[a-z0-9]{6,24}$/.test(v); }
  function weekdayLong(day) { return cap(new Date(2024, 0, 7 + day).toLocaleDateString(NP.i18n.locale, { weekday: 'long' })); }

  /* ---------- plan logic ---------- */
  var DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0];   /* порядок дней в расписании: с понедельника */
  var EXAM_WINDOW = 14, MAX_EXAMS = 8;
  function defaultTimetable() {
    var days = [];
    for (var d = 0; d < 7; d++) days.push({ on: d >= 1 && d <= 5, start: TEMPLATE[0].start, end: TEMPLATE[0].end, subjects: [] });
    return { on: false, days: days, photo: null };
  }
  function schoolTimes() {
    var s = typeof state !== 'undefined' && state && state.settings;
    return { start: s && s.schoolStart != null ? s.schoolStart : TEMPLATE[0].start, end: s && s.schoolEnd != null ? s.schoolEnd : TEMPLATE[0].end };
  }
  /* школа в нужный день: null, если уроков нет; без расписания школа каждый день в одно время */
  function schoolFor(date) {
    var tt = typeof state !== 'undefined' && state && state.timetable;
    if (tt && tt.on) {
      var d = tt.days[(date || new Date()).getDay()];
      return d && d.on ? { start: d.start, end: d.end, subjects: d.subjects } : null;
    }
    var s = schoolTimes();
    return { start: s.start, end: s.end, subjects: [] };
  }

  /* ---------- режим «Экзамен» ---------- */
  function dateFromKey(k) { var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function daysBetween(from, key) {
    var a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    return Math.round((dateFromKey(key) - a) / 864e5);
  }
  /* экзамены от сегодняшнего дня и дальше, ближайший первым; left = сколько дней осталось */
  function examList(from) {
    var d = from || new Date();
    var list = (typeof state !== 'undefined' && state && state.exams) || [];
    return list.map(function (e) { return { id: e.id, subject: e.subject, date: e.date, left: daysBetween(d, e.date) }; })
      .filter(function (e) { return e.left >= 0; })
      .sort(function (a, b) { return a.left - b.left; });
  }
  /* подготовка на день. active: экзамен в ближайшие 14 дней, и шаблонная «Подготовка к экзаменам» заменяется
     конкретным предметом. Каждый день другой предмет, но за 3 дня до экзамена готовимся только к ближайшему.
     Чем ближе дата, тем дольше занятие (45–90 минут, конец всегда в 21:30). */
  function examPlan(date) {
    var list = examList(date).filter(function (e) { return e.left <= EXAM_WINDOW; });
    if (!list.length) return { active: false, task: null };
    var near = list.filter(function (e) { return e.left >= 1; });
    if (!near.length) return { active: true, task: null };
    var dayNo = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
    var pick = near[0].left <= 3 ? near[0] : near[dayNo % near.length];
    var len = pick.left <= 1 ? 90 : pick.left <= 3 ? 75 : pick.left <= 7 ? 60 : 45;
    return { active: true, task: { id: 'e_' + pick.id, title: pick.subject, start: 1290 - len, end: 1290, cat: 'exam', status: 'pending', shiftedBy: 0 } };
  }

  /* bare: план «с нуля», без расписания и экзаменов (для нового профиля) */
  function buildPlan(removed, buffer, date, bare) {
    date = date || new Date();
    var sch = bare ? { start: TEMPLATE[0].start, end: TEMPLATE[0].end } : schoolFor(date);
    var ex = bare ? { active: false, task: null } : examPlan(date);
    var t = [];
    TEMPLATE.forEach(function (x) {
      if (removed.indexOf(x.id) >= 0) return;
      if (x.cat === 'school') {
        if (sch) t.push({ id: x.id, title: x.title, start: sch.start, end: sch.end, cat: x.cat, status: 'pending', shiftedBy: 0 });
        return;
      }
      if (x.id === 't4' && ex.active) { if (ex.task) t.push(ex.task); return; }
      t.push({ id: x.id, title: x.title, start: x.start, end: x.end, cat: x.cat, status: 'pending', shiftedBy: 0 });
    });
    t.sort(byStart);
    if (buffer) {
      for (var i = 0; i < t.length; i++) {
        if (t[i].cat === 'homework' || t[i].cat === 'exam') {
          t[i].end += 15;
          for (var j = i + 1; j < t.length; j++) {
            if (t[j].start < t[j - 1].end) { var d = t[j - 1].end - t[j].start; t[j].start += d; t[j].end += d; }
          }
        }
      }
    }
    return t;
  }

  function planShift(tasks, id, m) {
    var t = sorted(clone(tasks));
    var i = t.findIndex(function (x) { return x.id === id; });
    if (i < 0) return t;
    t[i].end += m;
    t[i].shiftedBy = (t[i].shiftedBy || 0) + m;
    var edge = t[i].end;
    for (var j = i + 1; j < t.length; j++) {
      if (t[j].status === 'done') continue;
      if (t[j].start < edge) { var d = edge - t[j].start; t[j].start += d; t[j].end += d; }
      edge = Math.max(edge, t[j].end);
    }
    return t;
  }

  function bedtime() { return (((state.settings.wake - Math.round(state.settings.sleep * 60)) % 1440) + 1440) % 1440; }
  function pastBed(list) {
    var bed = bedtime();
    if (bed < 18 * 60) return null;
    var late = sorted(list).filter(function (t) { return t.status !== 'done' && t.end > bed; });
    return late.length ? late[late.length - 1] : null;
  }

  function freshState() {
    return {
      date: dayKey(new Date()),
      tasks: buildPlan([], false, null, true),
      timetable: defaultTimetable(),
      exams: [],
      fatigue: null,
      savedAt: 0,
      profile: null,
      tomorrow: { buffer: false, removed: [] },
      history: [],
      guideSeen: false,
      settings: { wake: 420, sleep: 8, travel: 20, schoolStart: TEMPLATE[0].start, schoolEnd: TEMPLATE[0].end, aiProvider: 'none', aiModel: '', proInterest: false, sound: true, notify: false, notifyTasks: true, homeView: 'ring', lang: NP.i18n.detect(), hue: 215, music: emptyMusic(), bg: null, avatar: null }
    };
  }
  function clamp(v, lo, hi, dflt) {
    v = +v;
    return isFinite(v) && v >= lo && v <= hi ? v : dflt;
  }
  /* задачи и история могут прийти из файла, поэтому оставляем только корректные записи */
  function cleanTask(t) {
    if (!t || typeof t.title !== 'string' || !t.title.trim()) return null;
    var st = +t.start, en = +t.end;
    /* до 48 часов: сдвиги иногда уводят позднюю задачу за полночь, терять её при перезагрузке нельзя */
    if (!(st >= 0 && en <= 2880 && en > st)) return null;
    return {
      id: typeof t.id === 'string' && t.id ? t.id.slice(0, 40) : 'u' + Date.now() + Math.floor(Math.random() * 1000),
      title: t.title.trim().slice(0, 60), start: st, end: en,
      cat: CATS[t.cat] ? t.cat : 'other',
      status: t.status === 'done' ? 'done' : 'pending',
      shiftedBy: +t.shiftedBy > 0 ? +t.shiftedBy : 0,
      imgs: Array.isArray(t.imgs) ? t.imgs.filter(validImgId).slice(0, 3) : []
    };
  }
  /* музыка: ссылка на плейлист для каждого типа задач (кроме школы) */
  var MUSIC_CATS = ['homework', 'exam', 'rest', 'other'];
  function emptyMusic() { return { homework: '', exam: '', rest: '', other: '' }; }
  /* только настоящие ссылки http(s): javascript: и прочее в кнопку не попадут */
  function cleanUrl(v) {
    if (typeof v !== 'string' || !v.trim() || v.length > 500) return '';
    try {
      var u = new URL(v.trim());
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
    } catch (e) { return ''; }
  }
  function cleanMusic(m) {
    var out = emptyMusic();
    if (m && typeof m === 'object') MUSIC_CATS.forEach(function (c) { out[c] = cleanUrl(m[c]); });
    return out;
  }
  /* название сервиса для кнопки: по адресу ссылки */
  function musicService(url) {
    var host = '';
    try { host = new URL(url).hostname.replace(/^www\.|^m\./, ''); } catch (e) { return ''; }
    var known = [[/(^|\.)music\.yandex\./, NP.i18n.lang === 'ru' ? 'Яндекс Музыка' : 'Yandex Music'], [/(^|\.)spotify\.com$/, 'Spotify'], [/(^|\.)music\.youtube\.com$/, 'YouTube Music'],
      [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)vk\.(com|ru)$/, 'VK'], [/(^|\.)music\.apple\.com$/, 'Apple Music'],
      [/(^|\.)soundcloud\.com$/, 'SoundCloud'], [/(^|\.)deezer\.com$/, 'Deezer']];
    for (var i = 0; i < known.length; i++) if (known[i][0].test(host)) return known[i][1];
    return host;
  }
  /* встроенный плеер: ссылка на плейлист -> адрес плеера сервиса, который играет прямо в приложении.
     null: этот сервис встроить нельзя, остаётся обычная ссылка. h: высота плеера; video: YouTube (16:9) */
  function musicEmbed(url) {
    var u;
    try { u = new URL(url); } catch (e) { return null; }
    if (u.protocol !== 'https:') return null;
    var host = u.hostname.replace(/^(www|m)\./, ''), path = u.pathname, m;
    var ID = /^[\w-]{1,80}$/;
    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtu.be') {
      var list = u.searchParams.get('list'), v = host === 'youtu.be' ? path.slice(1) : u.searchParams.get('v');
      if (list && ID.test(list)) return { src: 'https://www.youtube-nocookie.com/embed/videoseries?list=' + list, video: true };
      if (v && ID.test(v)) return { src: 'https://www.youtube-nocookie.com/embed/' + v, video: true };
      return null;
    }
    if (host === 'open.spotify.com') {
      m = path.match(/^\/(?:intl-[a-z-]+\/)?(playlist|album|track|artist|show|episode)\/([A-Za-z0-9]+)/);
      return m ? { src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], h: 152 } : null;
    }
    if (/^music\.yandex\.(ru|com|by|kz|uz)$/.test(host)) {
      var base = 'https://' + host + '/iframe/';
      if ((m = path.match(/^\/users\/([\w.-]+)\/playlists\/(\d+)/))) return { src: base + 'playlist/' + m[1] + '/' + m[2], h: 220 };
      if ((m = path.match(/^\/album\/(\d+)\/track\/(\d+)/))) return { src: base + 'track/' + m[2] + '/' + m[1], h: 220 };
      if ((m = path.match(/^\/album\/(\d+)/))) return { src: base + 'album/' + m[1], h: 220 };
      return null;
    }
    if (host === 'soundcloud.com') {
      return path.length > 1 ? { src: 'https://w.soundcloud.com/player/?url=' + encodeURIComponent('https://soundcloud.com' + path) + '&visual=false&show_comments=false', h: 166 } : null;
    }
    if (host === 'music.apple.com') {
      return /^\/[a-z]{2}\/(playlist|album|song|station)\//.test(path) ? { src: 'https://embed.music.apple.com' + path + u.search, h: 175 } : null;
    }
    if (host === 'deezer.com') {
      m = path.match(/^\/(?:[a-z]{2}\/)?(playlist|album|track|artist)\/(\d+)/);
      return m ? { src: 'https://widget.deezer.com/widget/auto/' + m[1] + '/' + m[2], h: 160 } : null;
    }
    return null;
  }
  function cleanSubjects(list) {
    return (Array.isArray(list) ? list : []).map(function (x) { return String(x).trim().slice(0, 30); }).filter(Boolean).slice(0, 12);
  }
  function cleanTimetable(tt) {
    var base = defaultTimetable();
    if (!tt || typeof tt !== 'object') return base;
    base.on = !!tt.on;
    if (Array.isArray(tt.days)) {
      for (var d = 0; d < 7; d++) {
        var x = tt.days[d];
        if (!x || typeof x !== 'object') continue;
        var st = clamp(x.start, 0, 1438, TEMPLATE[0].start), en = clamp(x.end, 1, 1439, TEMPLATE[0].end);
        if (en <= st) { st = TEMPLATE[0].start; en = TEMPLATE[0].end; }
        base.days[d] = { on: !!x.on, start: st, end: en, subjects: cleanSubjects(x.subjects) };
      }
    }
    base.photo = validImgId(tt.photo) ? tt.photo : null;
    return base;
  }
  /* экзамены, которые уже прошли, не храним */
  function cleanExams(list) {
    var today = dayKey(new Date()), seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (e) {
      if (!e || typeof e.subject !== 'string' || !e.subject.trim()) return;
      var date = String(e.date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || dayKey(dateFromKey(date)) !== date || date < today) return;
      var id = typeof e.id === 'string' && /^x[a-z0-9]{3,20}$/.test(e.id) && !seen[e.id] ? e.id : newId('x');
      seen[id] = true;
      out.push({ id: id, subject: e.subject.trim().slice(0, 30), date: date });
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return out.slice(0, MAX_EXAMS);
  }
  function cleanHistory(list) {
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (h) {
      if (!h || !/^\d{4}-\d{2}-\d{2}$/.test(String(h.date)) || seen[h.date]) return;
      var total = Math.max(0, Math.min(99, parseInt(h.total, 10) || 0));
      var done = Math.max(0, Math.min(total, parseInt(h.done, 10) || 0));
      seen[h.date] = true;
      out.push({ date: h.date, done: done, total: total, shifted: Math.max(0, parseInt(h.shifted, 10) || 0), fatigue: typeof h.fatigue === 'number' && h.fatigue >= 0 && h.fatigue <= 4 ? h.fatigue : null });
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return out.slice(-365);
  }
  function normalize(s) {
    var base = freshState();
    if (s && Array.isArray(s.tasks)) {
      base.date = /^\d{4}-\d{2}-\d{2}$/.test(String(s.date)) ? s.date : base.date;
      base.tasks = s.tasks.map(cleanTask).filter(Boolean);
      base.history = cleanHistory(s.history);
      base.guideSeen = !!s.guideSeen;
      base.timetable = cleanTimetable(s.timetable);
      base.exams = cleanExams(s.exams);
      base.savedAt = +s.savedAt || 0;
      base.fatigue = typeof s.fatigue === 'number' ? s.fatigue : null;
      if (s.tomorrow) base.tomorrow = { buffer: !!s.tomorrow.buffer, removed: Array.isArray(s.tomorrow.removed) ? s.tomorrow.removed : [] };
      if (s.settings) base.settings = {
        wake: clamp(s.settings.wake, 0, 1439, 420),
        sleep: clamp(s.settings.sleep, 6, 12, 8),
        travel: clamp(s.settings.travel, 0, 180, 20),
        schoolStart: clamp(s.settings.schoolStart, 0, 1438, TEMPLATE[0].start),
        schoolEnd: clamp(s.settings.schoolEnd, 1, 1439, TEMPLATE[0].end),
        aiProvider: ['groq','openai','deepseek','gemini'].indexOf(s.settings.aiProvider) >= 0 ? s.settings.aiProvider : 'none',
        aiModel: typeof s.settings.aiModel === 'string' ? s.settings.aiModel : '',
        proInterest: !!s.settings.proInterest,
        sound: s.settings.sound !== false,
        notify: !!s.settings.notify,
        notifyTasks: s.settings.notifyTasks !== false,
        homeView: s.settings.homeView === 'now' ? 'now' : 'ring',
        lang: NP.i18n.langs.indexOf(s.settings.lang) >= 0 ? s.settings.lang : NP.i18n.detect(),
        hue: Math.round(clamp(s.settings.hue, 0, 359, 215)),
        music: cleanMusic(s.settings.music),
        bg: validImgId(s.settings.bg) ? s.settings.bg : null,
        avatar: validImgId(s.settings.avatar) ? s.settings.avatar : null
      };
      if (s.profile && s.profile.name && s.profile.nick) base.profile = { name: String(s.profile.name).slice(0, 30), nick: String(s.profile.nick).slice(0, 20), age: clamp(s.profile.age, 5, 99, 15) };
      if (base.settings.schoolEnd <= base.settings.schoolStart) { base.settings.schoolStart = TEMPLATE[0].start; base.settings.schoolEnd = TEMPLATE[0].end; }
    }
    return base;
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (e) {}
    return freshState();
  }
  var state = load();
  NP.i18n.setLang(state.settings.lang);
  var snapshot = null;
  var sync = { ref: null, on: false, timer: null, busy: false, dirty: false };
  /* state всегда один и тот же объект: при замене меняем содержимое, а не ссылку */
  function replaceState(next) {
    Object.keys(state).forEach(function (k) { delete state[k]; });
    Object.keys(next).forEach(function (k) { state[k] = next[k]; });
    NP.i18n.setLang(state.settings.lang);
  }
  function resetState() { replaceState(freshState()); snapshot = null; }
  function takeSnapshot() { snapshot = JSON.stringify({ tasks: state.tasks, fatigue: state.fatigue, tomorrow: state.tomorrow }); }
  function restoreSnapshot() {
    if (!snapshot) return false;
    var s = JSON.parse(snapshot);
    state.tasks = s.tasks; state.fatigue = s.fatigue; state.tomorrow = s.tomorrow;
    snapshot = null;
    return true;
  }
  function syncFlush() { clearTimeout(sync.timer); syncPush(); }
  function save() {
    state.savedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    syncSchedule();
  }
  function rollover() {
    var today = dayKey(new Date());
    if (state.date !== today) {
      if (state.profile) recordDay(state.date);
      state.date = today;
      state.exams = cleanExams(state.exams);
      state.tasks = buildPlan(state.tomorrow.removed, state.tomorrow.buffer);
      state.tomorrow = { buffer: false, removed: [] };
      state.fatigue = null;
      state.date = today;
      save();
    }
  }
  /* ---------- история дней: одна короткая запись на день ---------- */
  function daySummary(date) {
    var done = state.tasks.filter(function (t) { return t.status === 'done'; }).length;
    return {
      date: date, done: done, total: state.tasks.length,
      shifted: state.tasks.filter(function (t) { return t.shiftedBy > 0; }).length,
      fatigue: typeof state.fatigue === 'number' ? state.fatigue : null
    };
  }
  function recordDay(date) {
    if (!state.tasks.length) return;
    var rec = daySummary(date);
    state.history = state.history.filter(function (h) { return h.date !== date; });
    state.history.push(rec);
    state.history = cleanHistory(state.history);
  }
  /* короткий текст про день: считается из записи истории, поэтому всегда на выбранном языке */
  function dayText(rec) {
    var t = NP.i18n.t;
    if (!rec || !rec.total) return t('dt.none');
    var key = rec.done === rec.total ? 'dt.all' : rec.done * 2 >= rec.total ? 'dt.most' : rec.done === 0 ? 'dt.zero' : 'dt.some';
    var out = [t(key, { done: rec.done, total: rec.total })];
    if (rec.shifted > 0) out.push(t('dt.shifted', { n: rec.shifted }));
    if (typeof rec.fatigue === 'number') out.push(t('dt.fatigue', { face: t('face.' + rec.fatigue).toLowerCase() }));
    return out.join(' ');
  }
  /* итоги дней для дневника: сегодняшний (пока идёт) и записанные, свежие сверху */
  function journal(limit) {
    var today = dayKey(new Date());
    var out = [{ date: today, today: true, rec: daySummary(today) }];
    state.history.filter(function (h) { return h.date !== today; }).slice().reverse().slice(0, limit || 30)
      .forEach(function (h) { out.push({ date: h.date, today: false, rec: h }); });
    return out;
  }
  /* после правки расписания или экзаменов обновляем сегодняшний план: только то, что ещё не сделано и не сдвигалось */
  function isPrep(x) { return x.id === 't4' || /^e_/.test(x.id); }
  function refreshToday() {
    var fresh = buildPlan([], false, new Date());
    var sch = fresh.filter(function (x) { return x.cat === 'school'; })[0];
    var cur = state.tasks.filter(function (x) { return x.id === 't1'; })[0];
    if (cur && cur.status !== 'done') {
      if (sch) { cur.start = sch.start; cur.end = sch.end; }
      else state.tasks = state.tasks.filter(function (x) { return x !== cur; });
    } else if (!cur && sch) {
      state.tasks.push(sch);
    }
    var prep = fresh.filter(isPrep)[0];
    var old = state.tasks.filter(isPrep)[0];
    if (old && old.status !== 'done' && !(old.shiftedBy > 0)) {
      if (prep) { old.id = prep.id; old.title = prep.title; old.start = prep.start; old.end = prep.end; }
      else state.tasks = state.tasks.filter(function (x) { return x !== old; });
    } else if (!old && prep) {
      state.tasks.push(prep);
    }
  }
  function usedImageIds() {
    var ids = [];
    state.tasks.forEach(function (x) { (x.imgs || []).forEach(function (i) { ids.push(i); }); });
    if (state.timetable && state.timetable.photo) ids.push(state.timetable.photo);
    if (state.settings.bg) ids.push(state.settings.bg);
    if (state.settings.avatar) ids.push(state.settings.avatar);
    return ids;
  }

  /* последние 7 дней (с сегодняшним): для полоски «Твоя неделя» */
  function weekStats() {
    var out = [], byDate = {};
    state.history.forEach(function (h) { byDate[h.date] = h; });
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var key = dayKey(d);
      var rec = i === 0 ? daySummary(key) : byDate[key];
      out.push({ date: key, weekday: d.getDay(), today: i === 0, done: rec ? rec.done : 0, total: rec ? rec.total : 0, known: !!rec });
    }
    return out;
  }

  /* ---------- выгрузка и загрузка данных (файл на устройстве пользователя) ---------- */
  var FILE_APP = 'neopozdai', FILE_VERSION = 1;
  function exportData(days) {
    var today = dayKey(new Date());
    var copy = JSON.parse(JSON.stringify(state));
    delete copy.savedAt;
    /* фото лежат только в этом браузере: в файл идут без них, иначе на другом телефоне остались бы пустые ссылки */
    copy.tasks.forEach(function (x) { x.imgs = []; });
    if (copy.timetable) copy.timetable.photo = null;
    copy.settings.bg = null; copy.settings.avatar = null;
    var hist = copy.history.filter(function (h) { return h.date !== today; });
    hist.push(daySummary(today));
    if (days > 0) {
      var from = new Date(); from.setDate(from.getDate() - (days - 1));
      var fromKey = dayKey(from);
      hist = hist.filter(function (h) { return h.date >= fromKey; });
    }
    copy.history = hist;
    return { app: FILE_APP, version: FILE_VERSION, exportedAt: new Date().toISOString(), range: days > 0 ? days : 'all', data: copy };
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, code: 'unreadable' }; }
    if (!obj || obj.app !== FILE_APP || !obj.data) return { ok: false, code: 'notfile' };
    if ((obj.version == null ? 1 : +obj.version) > FILE_VERSION) return { ok: false, code: 'newer' };
    var data = normalize(obj.data);
    if (!data.profile) return { ok: false, code: 'noprofile' };
    return { ok: true, data: data, info: { name: data.profile.name, nick: data.profile.nick, days: data.history.length, date: String(obj.exportedAt || '').slice(0, 10) } };
  }
  /* история объединяется (запись из файла главнее), остальное берётся из файла */
  function applyImport(data) {
    var merged = state.history.concat(data.history);
    var seen = {};
    merged = merged.reverse().filter(function (h) { if (seen[h.date]) return false; seen[h.date] = true; return true; });
    data.history = cleanHistory(merged);
    replaceState(data);
    rollover();
    save();
  }

  /* ---------- account sync: private per-viewer document, localStorage stays as the fallback ---------- */
  function syncSchedule() {
    if (!sync.on) return;
    sync.dirty = true;
    clearTimeout(sync.timer);
    sync.timer = setTimeout(syncPush, 1500);
  }
  function syncStatusRender() {
    NP.hooks.syncStatus();
  }
  function syncPush() {
    if (!sync.on || sync.busy || !sync.dirty) return;
    sync.busy = true; sync.dirty = false;
    if (!state.savedAt) state.savedAt = Date.now();
    sync.ref.set({ savedAt: state.savedAt, json: JSON.stringify(state) }).then(function () {
      sync.busy = false;
      if (sync.dirty) syncPush();
    }).catch(function () {
      sync.busy = false; sync.on = false; syncStatusRender();
    });
  }
  function syncInit() {
    if (!(window.claude && typeof window.claude.use === 'function')) return;
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
      if (!r[0] || !r[1]) return null;
      return r[1].id().then(function (uid) {
        if (!uid) return null;
        sync.ref = r[0].collection('data/users/' + uid).doc('app');
        return sync.ref.get();
      });
    }).then(function (snap) {
      if (!sync.ref) return;
      var remote = snap && snap.exists ? snap.data() : null;
      var remoteAt = remote ? (+remote.savedAt || 0) : 0;
      sync.on = true;
      if (remote && typeof remote.json === 'string' && remoteAt > (state.savedAt || 0)) {
        try {
          replaceState(normalize(JSON.parse(remote.json)));
          state.savedAt = remoteAt;
          rollover();
          try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
          NP.hooks.render();
        } catch (e) {}
      } else if (state.profile && (!remote || (state.savedAt || 0) > remoteAt)) {
        sync.dirty = true; syncPush();
      }
      syncStatusRender();
    }).catch(function () { sync.on = false; });
  }

  /* ---------- External AI (user API key) ---------- */
  var API_KEY_STORE = 'neopozdai-api-key';
  function getApiKey() {
    try { return localStorage.getItem(API_KEY_STORE) || ''; } catch (e) { return ''; }
  }
  function setApiKey(k) {
    try {
      if (k) localStorage.setItem(API_KEY_STORE, k);
      else localStorage.removeItem(API_KEY_STORE);
    } catch (e) {}
  }
  function providerConfig(name) {
    var map = {
      groq: { url: 'https://api.groq.com/openai/v1/chat/completions', model: 'llama-3.3-70b-versatile', kind: 'openai' },
      openai: { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', kind: 'openai' },
      deepseek: { url: 'https://api.deepseek.com/chat/completions', model: 'deepseek-chat', kind: 'openai' },
      gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', model: 'gemini-2.0-flash', kind: 'gemini' }
    };
    return map[name] || null;
  }
  function extractJsonObject(text) {
    if (!text) return null;
    text = String(text).trim();
    // strip markdown fences
    var fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) text = fence[1].trim();
    try { return JSON.parse(text); } catch (e) {}
    var a = text.indexOf('{'), b = text.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try { return JSON.parse(text.slice(a, b + 1)); } catch (e2) {}
    }
    return null;
  }
  function apiPlan(text) {
    var provName = (state.settings && state.settings.aiProvider) || 'none';
    var cfg = providerConfig(provName);
    var key = getApiKey();
    if (!cfg || !key) return Promise.reject(new Error('no_api'));
    var model = (state.settings.aiModel || '').trim() || cfg.model;
    var prompt = aiPrompt(text);

    if (cfg.kind === 'gemini') {
      var gUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
      return fetch(gUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3 }
        })
      }).then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) {
            var msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
            throw new Error(msg);
          }
          var t = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts
            ? j.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('')
            : '';
          var data = extractJsonObject(t);
          if (!data) throw new Error('bad_json');
          return aiClean(data);
        });
      });
    }

    // OpenAI-compatible (Groq, OpenAI, DeepSeek)
    return fetch(cfg.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify({
        model: model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: 'Отвечай только валидным JSON без markdown и пояснений.' },
          { role: 'user', content: prompt }
        ]
      })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) {
          var msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
          throw new Error(msg);
        }
        var t = j && j.choices && j.choices[0] && j.choices[0].message
          ? j.choices[0].message.content
          : '';
        var data = extractJsonObject(t);
        if (!data) throw new Error('bad_json');
        return aiClean(data);
      });
    });
  }

  /* ---------- Claude helpers (used when available) ---------- */
  function aiPrompt(text) {
    var now = Math.ceil((nowMin() + 10) / 5) * 5;
    var bed = bedtime(), limit = bed >= 18 * 60 ? bed : 23 * 60;
    var age = state.profile ? state.profile.age : 15;
    var cur = sorted(state.tasks).filter(function (t) { return t.status !== 'done'; }).map(function (t) {
      return '- ' + fmt(t.start) + '–' + fmt(t.end) + ' ' + taskTitle(t) + ' (' + (CATS[t.cat] || 'Другое') + ')';
    }).join('\n') || '- пока ничего';
    var wake = state.settings ? state.settings.wake : 420;
    var sleepH = state.settings ? state.settings.sleep : 8;
    var shiftedN = sorted(state.tasks).filter(function (t) { return t.shiftedBy > 0; }).length;
    var fatigue = state.fatigue;
    var regimeLine = 'Режим: подъём ' + fmt(wake) + ', нужно сна ' + String(sleepH).replace('.', ',') + ' ч, отбой ' + fmt(bed) + '.';
    var extra = 'Сдвигов задач сегодня: ' + shiftedN + '.' + (fatigue != null ? ' Самооценка усталости: ' + fatigue + '/4.' : '');
    return [
      'Ты помощник-планировщик дня для школьника. Помоги успеть день и не уезжать за отбой.',
      'Язык названий дел и совета (note): ' + NP.i18n.t('lang.name') + '.',
      'Возраст: ' + age + '. Сейчас ' + fmt(nowMin()) + '. ' + regimeLine + ' ' + extra,
      'Планируй не раньше ' + fmt(now) + ' и закончи всё до ' + fmt(limit) + ' (отбой). Если не влезает — убери менее важное и напиши об этом в note.',
      'Уже есть в плане (не пересекайся):',
      cur,
      'Пожелания школьника (если пусто — собери разумный вечер после учёбы с учётом режима):',
      '<<<' + text.slice(0, 600) + '>>>',
      'Правила:',
      '- Верни только дела, которые нужно добавить, а не весь план.',
      '- Один блок учёбы не длиннее 60 минут (для возраста до 12 лет не длиннее 40), между блоками 10–15 минут отдыха.',
      '- Если всё не помещается, выбери самое важное и скажи об этом в note.',
      '- Если школьник назвал точное время, поставь дело на это время.',
      '- Названия короткие, по-русски. cat: homework (учёба), exam (экзамены), rest (отдых, прогулка, спорт), other (остальное), school (школа).',
      'Ответь только JSON такого вида: {"tasks":[{"title":"Физика, параграф 12","start":"17:30","end":"18:15","cat":"homework"}],"note":"одно-два предложения совета"}'
    ].join('\n');
  }
  function aiClean(data) {
    var out = [], list = data && Array.isArray(data.tasks) ? data.tasks.slice(0, 12) : [];
    list.forEach(function (t) {
      if (!t || typeof t.title !== 'string') return;
      var a = /^(\d{1,2}):(\d{2})$/.exec(String(t.start || '')), b = /^(\d{1,2}):(\d{2})$/.exec(String(t.end || ''));
      if (!a || !b) return;
      var st = (+a[1]) * 60 + (+a[2]), en = (+b[1]) * 60 + (+b[2]);
      if (!(st >= 0 && en <= 1439 && en > st)) return;
      var title = t.title.trim().slice(0, 60);
      if (!title) return;
      var cat = ['homework', 'exam', 'rest', 'other', 'school'].indexOf(t.cat) >= 0 ? t.cat : 'other';
      out.push({ title: title, start: st, end: en, cat: cat });
    });
    out.sort(byStart);
    return { tasks: out, note: data && typeof data.note === 'string' ? data.note.trim().slice(0, 300) : '' };
  }

  /* ---------- Local planner (fallback when Claude is unavailable) ---------- */
  function localPlan(text) {
    var now = Math.ceil((nowMin() + 10) / 5) * 5;
    var bed = bedtime();
    var limit = bed >= 18 * 60 ? bed : 23 * 60;
    var age = state.profile ? state.profile.age : 15;
    var maxBlock = age <= 12 ? 40 : 60;

    // Already occupied intervals
    var busy = sorted(state.tasks).filter(function (t) { return t.status !== 'done'; })
      .map(function (t) { return { start: t.start, end: t.end }; });

    function isFree(s, e) {
      if (s < 0 || e > 1439 || e <= s) return false;
      // Allow past times only if user explicitly set them (we still place them)
      for (var i = 0; i < busy.length; i++) {
        if (s < busy[i].end && e > busy[i].start) return false;
      }
      return true;
    }
    function findSlot(preferStart, duration, afterNow) {
      var start = preferStart != null ? preferStart : (afterNow ? now : 0);
      start = Math.max(start, afterNow ? now : 0);
      start = Math.ceil(start / 5) * 5;
      for (var t = start; t + duration <= limit; t += 5) {
        if (isFree(t, t + duration)) return t;
      }
      // try shorter
      return null;
    }

    // ---------- helpers for time parsing ----------
    function parseTimeToken(h, m, period) {
      h = +h; m = m !== undefined && m !== '' ? +m : 0;
      if (isNaN(h) || h > 23) return null;
      if (isNaN(m) || m > 59) m = 0;
      period = (period || '').toLowerCase();
      // "5 вечера" / "5 веч" → 17:00
      if ((period.indexOf('веч') >= 0 || period.indexOf('дня') >= 0) && h < 12) h += 12;
      if (period.indexOf('ут') >= 0 && h === 12) h = 0;
      return h * 60 + m;
    }

    // Extract all explicit time ranges and single times from the whole text
    // Patterns:
    //   с 8:40 ... до 15:25
    //   с 5 до 9 вечера
    //   в 19:00
    //   домой в 15:25
    //   с 17:00 до 21:00

    var raw = text.replace(/\s+/g, ' ').trim();
    var lower = raw.toLowerCase();

    // Collect structured events
    var events = [];

    // Early: find "домой в HH:MM" / "приду домой в" → school end
    var homeEnd = null;
    var homeRe = /(?:домой|приду|вернуться|вернус)\s+в\s+(\d{1,2})[:.h](\d{2})/i;
    var hm = homeRe.exec(raw);
    if (hm) {
      homeEnd = parseTimeToken(hm[1], hm[2], '');
    }


    // 1) "с X[:MM] [утра/вечера] ... до Y[:MM] [утра/вечера]"
    var rangeRe = /с\s+(\d{1,2})(?:[:.h](\d{2}))?\s*(утра|вечера|веч|дня|ут)?\s*(?:до|[-–—])\s*(\d{1,2})(?:[:.h](\d{2}))?\s*(утра|вечера|веч|дня|ут)?/gi;
    var m;
    while ((m = rangeRe.exec(raw)) !== null) {
      var period = m[6] || m[3] || '';
      var st = parseTimeToken(m[1], m[2], period);
      var en = parseTimeToken(m[4], m[5], period);
      // parseTimeToken already applied "вечера"/"утра"
      if (st !== null && en !== null && en > st) {
        var before = raw.slice(Math.max(0, m.index - 50), m.index).trim();
        var after = raw.slice(m.index + m[0].length, m.index + m[0].length + 40).trim();
        var label = '';
        var beforeWords = before.split(/[,;.]/).pop().trim();
        beforeWords = beforeWords.replace(/^(и|а|потом|затем|ещё|еще|также|на|потом\s+на)\s+/i, '').trim();
        if (beforeWords && beforeWords.length > 1 && beforeWords.length < 40) label = beforeWords;
        if (!label) {
          var afterWords = after.split(/[,;.]/)[0].trim();
          afterWords = afterWords.replace(/^(и|а|потом|затем)\s+/i, '').trim();
          if (afterWords && afterWords.length > 1 && afterWords.length < 40) label = afterWords;
        }
        if (/работ/i.test(label + before)) label = 'Работа';
        if (/школ/i.test(label + before)) label = 'Школа';
        events.push({
          start: st,
          end: en,
          title: label || 'Дело',
          fixed: true,
          source: m[0],
          isSchool: /школ/i.test(label)
        });
      }
    }

    // 2) "с X[:MM] [period] TITLE"  (no "до")
    var fromRe = /с\s+(\d{1,2})(?:[:.h](\d{2}))?\s*(утра|вечера|веч|дня|ут)?\s+([^,;.]+)/gi;
    while ((m = fromRe.exec(raw)) !== null) {
      // skip if this position was already part of a range match
      var already = events.some(function (e) {
        if (!e.source) return false;
        // if fromRe match starts inside a range source
        return m.index >= raw.indexOf(e.source) && m.index < raw.indexOf(e.source) + e.source.length;
      });
      // also skip if title starts with "до " (it's a range leftover)
      var title = (m[4] || '').replace(/^(и|а|потом|затем|на)\s+/i, '').trim().slice(0, 50);
      if (/^до\s+\d/i.test(title)) continue;
      if (already) continue;
      var stF = parseTimeToken(m[1], m[2], m[3]);
      if (stF === null) continue;
      if (!title || title.length < 2) continue;
      var isSchool = /школ/i.test(title);
      var isWork = /работ/i.test(title);
      var durF = 45;
      if (isSchool) durF = 6 * 60;
      if (isWork) durF = 4 * 60;
      var endT = stF + durF;
      if (isSchool && homeEnd && homeEnd > stF) endT = homeEnd;
      var finalTitle = isSchool ? 'Школа' : (isWork ? 'Работа' : title);
      events.push({ start: stF, end: endT, title: finalTitle, fixed: true, source: m[0], isSchool: isSchool });
    }

    // 3) "в X[:MM] TITLE" or "TITLE в X[:MM]"
    var atRe = /(?:в\s+)?(\d{1,2})[:.h](\d{2})\s+([^,;.]+)|([^,;.]+?)\s+в\s+(\d{1,2})[:.h](\d{2})/gi;
    while ((m = atRe.exec(raw)) !== null) {
      var stA, titleA;
      if (m[1] !== undefined) {
        stA = parseTimeToken(m[1], m[2], '');
        titleA = (m[3] || '').trim();
      } else {
        stA = parseTimeToken(m[5], m[6], '');
        titleA = (m[4] || '').trim();
      }
      if (stA === null || !titleA) continue;
      // skip if already captured
      var capturedA = events.some(function (e) { return Math.abs(e.start - stA) < 5; });
      if (capturedA) continue;
      // special: "домой в 15:25" → this is end of school, not a task
      if (/домой|прид(у|ти)|вернус/i.test(titleA)) {
        // look for a school event and set its end
        for (var i = 0; i < events.length; i++) {
          if (events[i].isSchool || /школ/i.test(events[i].title)) {
            events[i].end = stA;
            events[i].isSchool = true;
          }
        }
        continue;
      }
      var durA = 45;
      if (/тренир|спорт/i.test(titleA)) durA = 60;
      if (/прогул|гулят/i.test(titleA)) durA = 40;
      events.push({ start: stA, end: stA + durA, title: titleA.replace(/^(и|а|потом)\s+/i, '').trim(), fixed: true });
    }

    // 4) Free-form remaining phrases (no clear time)
    // Remove already matched parts from text to find leftovers
    var cleaned = raw;
    events.forEach(function (e) {
      if (e.source) cleaned = cleaned.replace(e.source, ' ');
    });
    // also remove common connectors and time leftovers
    cleaned = cleaned.replace(/сегодня|потом|затем|а\s+потом|и\s+потом|домой\s+в\s+\d{1,2}[:.]\d{2}/gi, ' ');
    cleaned = cleaned.replace(/\d{1,2}[:.]\d{2}/g, ' ');
    cleaned = cleaned.replace(/\s+/g, ' ').trim();

    var freeParts = cleaned.split(/[,;]+|\s+и\s+/i).map(function (s) {
      return s.replace(/^(а|и|потом|затем|ещё|еще|также)\s+/i, '').trim();
    }).filter(function (s) { return s.length > 2; });

    freeParts.forEach(function (p) {
      // skip pure time leftovers or very short
      if (/^\d+$/.test(p) || p.length < 3) return;
      // "спать" / "сон" → respect bedtime, don't create a task
      if (/^(спать|сон|отбой|лечь\s+спать)$/i.test(p)) return;
      // skip if looks like already captured title
      var already = events.some(function (e) { return e.title.toLowerCase().indexOf(p.toLowerCase().slice(0, 8)) >= 0; });
      if (already) return;

      var cat = 'other';
      var dur = 45;
      var t = p.toLowerCase();
      if (/экзамен|контрол|егэ|огэ|зачёт|зачет/.test(t)) { cat = 'exam'; dur = 50; }
      else if (/прогул|спорт|тренир|отдых|поиграть|ютуб|сериал|фильм|почитать|книг|гулят/.test(t)) { cat = 'rest'; dur = 40; }
      else if (/алгебр|геометр|физик|хими|биолог|истори|матем|информат|домашн|урок|параграф|школ/.test(t)) { cat = 'homework'; dur = 45; }
      if (/школ/.test(t)) { cat = 'school'; dur = 6 * 60; }

      events.push({
        start: null,
        end: null,
        title: p.charAt(0).toUpperCase() + p.slice(1).slice(0, 50),
        fixed: false,
        dur: Math.min(dur, maxBlock),
        cat: cat
      });
    });

    // Drop invalid + dedupe by start (keep longest)
    events = events.filter(function (e) {
      if (e.fixed && (e.end == null || e.start == null || e.end <= e.start)) return false;
      return true;
    });
    events.sort(function (a, b) { return (b.end - b.start) - (a.end - a.start); });
    var seenStarts = {};
    events = events.filter(function (e) {
      if (!e.fixed) return true;
      var key = e.start;
      if (seenStarts[key]) return false;
      seenStarts[key] = true;
      return true;
    });

    // ---------- assign categories & clean titles ----------
    function guessCat(title) {
      var t = title.toLowerCase();
      if (/школ/.test(t)) return 'school';
      if (/экзамен|контрол|егэ|огэ|зачёт|зачет|тест/.test(t)) return 'exam';
      if (/прогул|спорт|тренир|отдых|поиграть|ютуб|сериал|фильм|почитать|книг|гулят|работ/.test(t)) return 'rest';
      if (/алгебр|геометр|физик|хими|биолог|истори|матем|информат|домашн|урок|параграф/.test(t)) return 'homework';
      if (/работ/.test(t)) return 'other';
      return 'other';
    }
    function cleanTitle(t) {
      t = t.replace(/^(и|а|потом|затем|ещё|еще|также|на)\s+/i, '').trim();
      t = t.replace(/\s+/g, ' ');
      // capitalize
      if (t) t = t.charAt(0).toUpperCase() + t.slice(1);
      return t.slice(0, 55) || 'Дело';
    }

    events.forEach(function (e) {
      e.title = cleanTitle(e.title);
      if (!e.cat) e.cat = guessCat(e.title);
      // school default end if still too long / missing
      if (e.isSchool && e.end - e.start > 8 * 60) e.end = e.start + 6 * 60;
    });

    // ---------- place into schedule ----------
    var placed = [];
    var notes = [];

    // First: fixed-time events — always keep user's time for school/work/long blocks
    events.filter(function (e) { return e.fixed; }).forEach(function (e) {
      var st = e.start, en = e.end;
      var forceKeep = e.isSchool || (en - st >= 90) || /работ|школ/i.test(e.title);
      if (forceKeep || isFree(st, en)) {
        // Keep exact user times (even if overlaps template — user is describing their real day)
        placed.push({ title: e.title, start: st, end: en, cat: e.cat || guessCat(e.title) });
        busy.push({ start: st, end: en });
        busy.sort(function (a, b) { return a.start - b.start; });
        if (!isFree(st, en) && !forceKeep) notes.push('«' + e.title + '» пересекается с текущим планом');
        return;
      }
      // Try keep start, shorter duration
      var dur = en - st;
      if (isFree(st, st + Math.min(dur, 60))) {
        placed.push({ title: e.title, start: st, end: st + Math.min(dur, 60), cat: e.cat || guessCat(e.title) });
        busy.push({ start: st, end: st + Math.min(dur, 60) });
        busy.sort(function (a, b) { return a.start - b.start; });
        notes.push('«' + e.title + '» сокращено');
        return;
      }
      var slot = findSlot(st, Math.min(dur, maxBlock), false);
      if (slot !== null) {
        placed.push({ title: e.title, start: slot, end: slot + Math.min(dur, maxBlock), cat: e.cat || guessCat(e.title) });
        busy.push({ start: slot, end: slot + Math.min(dur, maxBlock) });
        busy.sort(function (a, b) { return a.start - b.start; });
        if (Math.abs(slot - st) > 15) notes.push('«' + e.title + '» сдвинуто с ' + fmt(st));
      } else {
        notes.push('Не нашлось места для «' + e.title + '»');
      }
    });

    // Then: flexible events
    events.filter(function (e) { return !e.fixed; }).forEach(function (e) {
      var dur = e.dur || 45;
      var slot = findSlot(null, dur, true);
      if (slot !== null) {
        placed.push({ title: e.title, start: slot, end: slot + dur, cat: e.cat });
        busy.push({ start: slot, end: slot + dur });
        busy.sort(function (a, b) { return a.start - b.start; });
      } else {
        var short = Math.max(20, Math.floor(dur * 0.6));
        slot = findSlot(null, short, true);
        if (slot !== null) {
          placed.push({ title: e.title, start: slot, end: slot + short, cat: e.cat });
          notes.push('«' + e.title + '» укорочено до ' + short + ' мин');
        } else {
          notes.push('Не влезло: «' + e.title + '»');
        }
      }
    });

    placed.sort(function (a, b) { return a.start - b.start; });

    var note = '';
    if (!placed.length) {
      note = 'Не удалось разобрать. Попробуй так: «школа с 8:40 до 15:25, работа с 17:00 до 21:00».';
    } else if (notes.length) {
      note = notes.slice(0, 3).join('. ') + '.';
    } else {
      note = 'Готово. Проверь время и добавь в план.';
    }
    return { tasks: placed, note: note };
  }

  /* ---------- что отдаём интерфейсу ---------- */
  NP.state = state;
  NP.CATS = CATS; NP.TEMPLATE = TEMPLATE;
  NP.esc = esc; NP.pad = pad; NP.fmt = fmt; NP.toMin = toMin; NP.plural = plural; NP.nowMin = nowMin;
  NP.dateLabel = dateLabel; NP.sorted = sorted; NP.dur = dur; NP.byStart = byStart;
  NP.buildPlan = buildPlan; NP.planShift = planShift; NP.bedtime = bedtime; NP.pastBed = pastBed;
  NP.save = save; NP.rollover = rollover; NP.replaceState = replaceState; NP.resetState = resetState;
  NP.takeSnapshot = takeSnapshot; NP.restoreSnapshot = restoreSnapshot;
  NP.syncInit = syncInit; NP.syncFlush = syncFlush;
  NP.dayKey = dayKey; NP.weekStats = weekStats; NP.taskTitle = taskTitle; NP.weekdayShort = weekdayShort;
  NP.exportData = exportData; NP.parseImport = parseImport; NP.applyImport = applyImport;
  NP.getApiKey = getApiKey; NP.setApiKey = setApiKey;
  NP.apiPlan = apiPlan; NP.localPlan = localPlan; NP.aiPrompt = aiPrompt; NP.aiClean = aiClean;
  NP.schoolFor = schoolFor; NP.examList = examList; NP.dayText = dayText; NP.journal = journal;
  NP.refreshToday = refreshToday; NP.usedImageIds = usedImageIds; NP.newId = newId;
  NP.weekdayLong = weekdayLong; NP.cleanSubjects = cleanSubjects; NP.DAYS_ORDER = DAYS_ORDER; NP.MAX_EXAMS = MAX_EXAMS;
  NP.dateFromKey = dateFromKey;
  NP.MUSIC_CATS = MUSIC_CATS; NP.cleanUrl = cleanUrl; NP.musicService = musicService; NP.musicEmbed = musicEmbed;

  rollover();
})(window);