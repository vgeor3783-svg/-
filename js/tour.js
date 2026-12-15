/* tour.js: гид по приложению. Затемнение с «прожектором» на нужном блоке и маленький Claude (mascot.js),
   который перебегает от блока к блоку и рассказывает, что это и зачем. Тексты берутся из i18n (tour.*). */
(function (global) {
  'use strict';
  var NP = global.NP;
  var t = function (k, v) { return NP.i18n.t(k, v); };

  /* target: значение атрибута data-tour у нужного блока (null: по центру экрана) */
  var STEPS = [
    { id: 'hi', target: null, variant: 'classic', family: true },
    { id: 'ring', target: 'ring', variant: 'cap' },
    { id: 'week', target: 'week', variant: 'glasses' },
    { id: 'ai', target: 'ai', variant: 'party' },
    { id: 'tasks', target: 'tasks', variant: 'classic' },
    { id: 'add', target: 'add', variant: 'cap' },
    { id: 'evening', target: 'evening', variant: 'sleepy' },
    { id: 'remind', target: 'remind', variant: 'glasses' },
    { id: 'settings', target: 'settings', variant: 'classic' },
    { id: 'bye', target: null, variant: 'classic', family: true }
  ];

  var BASE=STEPS.slice(), beforeStep=null;
  var NEW=[
    {id:'nav',target:'beta-nav',page:'home',variant:'classic',title:['Навигация','Navigation','Navegación'],text:['На главной кольцо прогресса и план дня. ИИ и статистика — в отдельных разделах.','Home shows your progress ring and daily plan. AI and statistics have separate screens.','Inicio muestra el anillo de progreso y el plan diario. IA y estadísticas tienen pantallas propias.']},
    {id:'stages',target:'beta-stages',page:'home',variant:'cap',title:['Этапы и прогресс','Stages and progress','Etapas y progreso'],text:['При создании задачи можно указать свою категорию и этапы. В карточке отмечай выполненные этапы или процент готовности.','Add a custom category and stages when creating a task. Mark completed stages or record progress in the task card.','Añade una categoría y etapas al crear una tarea. Marca etapas o registra el progreso en la tarjeta.']},
    {id:'qwen',target:'ai',page:'ai',variant:'party',title:['GigaChat AI Studio','GigaChat AI Studio','GigaChat AI Studio'],text:['В Android подключи личный ключ в чате ИИ. Облачный режим требует интернета и отдельного согласия. Проверяй предложения перед применением.','In Android, connect your personal key in the AI chat. Cloud mode requires internet and separate consent. Review proposals before applying.','En Android, conecta tu clave personal en el chat de IA. El modo en la nube requiere internet y consentimiento por separado. Revisa las propuestas antes de aplicarlas.']},
    {id:'insights',target:'beta-insights',page:'ai',variant:'glasses',title:['Рекомендации','Suggestions','Sugerencias'],text:['Начинай и завершай задачи, чтобы появились измерения длительности. Рекомендации используют накопленные данные, а не угадывают причины.','Start and finish tasks to collect duration measurements. Suggestions use recorded data rather than guessing causes.','Inicia y termina tareas para medir su duración. Las sugerencias usan datos registrados, no causas inventadas.']},
    {id:'stats',target:'beta-activity',page:'stats',variant:'glasses',title:['Статистика','Statistics','Estadísticas'],text:['Здесь доступны история, отчёты и награды за серии. Для анализа Qwen сначала загрузи модель.','Find history, reports and streak rewards here. Load Qwen before requesting AI analysis.','Aquí están el historial, informes y recompensas. Carga Qwen antes de pedir análisis.']},
    {id:'folds',target:'settings',page:'home',variant:'classic',title:['Настройки','Settings','Ajustes'],text:['Открой профиль или настройки в навигации. Разделы раскрываются по нажатию. Цвет, язык и темы остались прежними.','Open your profile or Settings in navigation. Expand sections by tapping. Colors, language and themes are preserved.','Abre el perfil o Ajustes en la navegación. Pulsa para desplegar secciones. Se conservan colores, idioma y temas.']}
  ];
  function languageIndex(){return NP.i18n.lang==='en'?1:NP.i18n.lang==='es'?2:0;}
  function catalog(){return NEW.map(function(s){return {id:s.id,title:s.title[languageIndex()]};});}
  var root, spot, card, claude, family, titleEl, textEl, dotsEl, backBtn, nextBtn, xBtn;
  var step = 0, onDone = null, runTimer = null, lastLeft = null, prevOverflow = '', active = false;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function px(n) { return Math.round(n) + 'px'; }

  function build() {
    root = document.createElement('div');
    root.className = 'tour no-anim';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', t('tour.aria'));
    root.innerHTML =
      '<div class="tour-spot"></div>' +
      '<div class="tour-card glass" aria-live="polite">' +
        '<div class="tour-claude"></div>' +
        '<button type="button" class="icon-btn tour-x"></button>' +
        '<div class="tour-family"></div>' +
        '<h2 class="tour-title"></h2><p class="tour-text"></p>' +
        '<div class="guide-dots"></div>' +
        '<div class="guide-row"><button type="button" class="btn btn-ghost tour-back"></button><button type="button" class="btn btn-primary tour-next"></button></div>' +
      '</div>';
    document.body.appendChild(root);
    spot = root.querySelector('.tour-spot');
    card = root.querySelector('.tour-card');
    claude = root.querySelector('.tour-claude');
    family = root.querySelector('.tour-family');
    titleEl = root.querySelector('.tour-title');
    textEl = root.querySelector('.tour-text');
    dotsEl = root.querySelector('.guide-dots');
    backBtn = root.querySelector('.tour-back');
    nextBtn = root.querySelector('.tour-next');
    xBtn = root.querySelector('.tour-x');
    xBtn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    nextBtn.addEventListener('click', next);
    backBtn.addEventListener('click', back);
    xBtn.addEventListener('click', function () { stop(false); });
  }

  /* прокручиваем страницу так, чтобы нужный блок оказался в верхней части экрана: снизу остаётся место под облачко */
  function reveal(el) {
    if (el.closest('.topbar')) { window.scrollTo(0, 0); return; }
    if (getComputedStyle(el).position === 'fixed') return;
    var r = el.getBoundingClientRect();
    var want = Math.min(innerHeight * 0.22, 140);
    window.scrollTo(0, Math.max(0, r.top + window.scrollY - Math.max(want, 84)));
  }

  function layout(el) {
    var vw = innerWidth, vh = innerHeight, pad = 8, over = 46;
    var rect = el ? el.getBoundingClientRect() : null;
    if (rect) {
      spot.style.left = px(rect.left - pad); spot.style.top = px(rect.top - pad);
      spot.style.width = px(rect.width + pad * 2); spot.style.height = px(rect.height + pad * 2);
      spot.style.borderRadius = '26px';
    } else {
      spot.style.left = px(vw / 2); spot.style.top = px(vh / 2);
      spot.style.width = '0px'; spot.style.height = '0px';
    }
    var cw = Math.min(340, vw - 24);
    card.style.width = px(cw);
    var ch = card.offsetHeight;
    var cx = rect ? rect.left + rect.width / 2 : vw / 2;
    var left = clamp(cx - cw / 2, 12, vw - cw - 12);
    var top;
    if (!rect) top = (vh - ch) / 2 + over / 2;
    else {
      var below = vh - (rect.bottom + pad), above = rect.top - pad;
      if (below >= ch + over + 24) top = rect.bottom + pad + over + 6;
      else if (above >= ch + over + 24) top = rect.top - pad - 14 - ch;
      else top = vh - ch - 12;
    }
    top = clamp(top, over + 8, Math.max(over + 8, vh - ch - 8));

    /* Claude «бежит»: пока облачко едет на новое место, у него бегут ножки и он наклоняется в сторону бега */
    var dx = lastLeft == null ? 0 : left - lastLeft;
    lastLeft = left;
    if (!root.classList.contains('no-anim')) {
      claude.style.setProperty('--tilt', (dx > 4 ? 9 : dx < -4 ? -9 : 0) + 'deg');
      claude.classList.add('running');
      clearTimeout(runTimer);
      runTimer = setTimeout(function () { claude.classList.remove('running'); claude.style.setProperty('--tilt', '0deg'); }, 750);
    }
    card.style.left = px(left); card.style.top = px(top);
  }

  function go(i, first) {
    step = clamp(i, 0, STEPS.length - 1);
    var s = STEPS[step], last = step === STEPS.length - 1;
    if(beforeStep)beforeStep(s);
    titleEl.textContent = s.title?s.title[languageIndex()]:t('tour.' + s.id + '.title');
    textEl.textContent = s.text?s.text[languageIndex()]:t('tour.' + s.id + '.text');
    dotsEl.innerHTML = STEPS.map(function (_, k) { return '<i class="' + (k === step ? 'on' : '') + '"></i>'; }).join('');
    backBtn.textContent = t('tour.back'); backBtn.hidden = step === 0;
    nextBtn.textContent = last ? t('tour.finish') : t('tour.next');
    xBtn.setAttribute('aria-label', t('tour.skip')); xBtn.hidden = last;
    claude.innerHTML = NP.mascot(s.variant);
    claude.hidden = !!s.family;
    family.hidden = !s.family;
    family.innerHTML = s.family ? NP.mascotVariants.map(function (v, k) {
      return '<span class="fam" style="animation-delay:' + (k * 0.18) + 's">' + NP.mascot(v) + '</span>';
    }).join('') : '';

    var el = s.target ? document.querySelector('[data-tour="' + s.target + '"]') : null;
    if (el) reveal(el);
    layout(el);
    if (first) {
      /* первый показ без «пробега» из угла экрана; потом включаем плавные переходы */
      void root.offsetWidth;
      root.classList.remove('no-anim');
    }
    nextBtn.focus({ preventScroll: true });
  }

  function next() {
    var g = global.FX;
    if (step >= STEPS.length - 1) { stop(true); return; }
    if (g) g.play('tap');
    go(step + 1, false);
  }
  function back() {
    if (step <= 0) return;
    if (global.FX) global.FX.play('tap');
    go(step - 1, false);
  }

  function onKey(e) {
    if (!active) return;
    if (e.key === 'Escape') { e.preventDefault(); stop(false); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
    else if (e.key === 'Tab') {
      /* Tab ходит только по кнопкам гида, а не по странице под затемнением */
      var btns = [].slice.call(root.querySelectorAll('button')).filter(function (b) { return !b.hidden && b.offsetParent !== null; });
      if (!btns.length) return;
      var i = btns.indexOf(document.activeElement);
      var n = e.shiftKey ? (i <= 0 ? btns.length - 1 : i - 1) : (i === btns.length - 1 ? 0 : i + 1);
      e.preventDefault(); btns[n].focus();
    }
  }
  var resizeTimer = null;
  function onResize() {
    if (!active) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var s = STEPS[step], el = s.target ? document.querySelector('[data-tour="' + s.target + '"]') : null;
      root.classList.add('no-anim'); lastLeft = null;
      if (el) reveal(el);
      layout(el);
      void root.offsetWidth; root.classList.remove('no-anim');
    }, 120);
  }

  function stop(finished) {
    if (!active) return;
    active = false;
    clearTimeout(runTimer);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    root.remove();
    document.body.style.overflow = prevOverflow;
    var cb = onDone; onDone = null; beforeStep=null;
    if (cb) cb(!!finished);
  }

  NP.tour = {
    active: function () { return active; },
    catalog: catalog,
    start: function (opts) {
      if (active) return;
      opts=opts||{};
      STEPS=opts.chapter?NEW.filter(function(x){return x.id===opts.chapter;}):opts.updated?NEW.slice():BASE.slice(0,-1).concat(NEW,BASE.slice(-1));
      if(!STEPS.length)return;
      beforeStep=opts.beforeStep||null;
      active = true; lastLeft = null;
      onDone = opts && opts.onDone;
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      build();
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', onResize);
      go(0, true);
    },
    stop: stop
  };
})(window);
