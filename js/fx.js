/* fx.js: звуки и вибрация. Звуки рисуются прямо в браузере (Web Audio), отдельных файлов нет.
   Работает только после нажатия пользователя, громкость тихая, выключается в настройках. */
(function (global) {
  'use strict';
  var FX = global.FX = {};
  var ctx = null, enabled = true;

  function audio() {
    if (!ctx) {
      try {
        var C = global.AudioContext || global.webkitAudioContext;
        if (C) ctx = new C();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  /* одна нота: [частота Гц, начало с, длина с, громкость] */
  function note(c, freq, at, len, vol) {
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(c.destination);
    o.onended=function(){o.onended=null;o.disconnect();g.disconnect();};
    o.start(t); o.stop(t + len + 0.02);
  }

  var SOUNDS = {
    tap:   [[560, 0, 0.06, 0.05]],
    open:  [[420, 0, 0.07, 0.05], [560, 0.05, 0.08, 0.04]],
    add:   [[440, 0, 0.08, 0.06], [660, 0.07, 0.12, 0.06]],
    done:  [[523, 0, 0.12, 0.07], [659, 0.08, 0.12, 0.07], [784, 0.16, 0.2, 0.07]],
    shift: [[392, 0, 0.1, 0.06], [330, 0.09, 0.14, 0.05]],
    undo:  [[400, 0, 0.08, 0.05], [300, 0.07, 0.12, 0.05]],
    warn:  [[300, 0, 0.14, 0.06], [300, 0.18, 0.14, 0.06]],
    cheer: [[523, 0, 0.12, 0.07], [659, 0.1, 0.12, 0.07], [784, 0.2, 0.12, 0.07], [1047, 0.3, 0.3, 0.07]]
  };

  FX.setEnabled = function (on) { enabled = !!on; };
  FX.play = function (name) {
    if (!enabled || !SOUNDS[name]) return;
    var c = audio();
    if (!c) return;
    SOUNDS[name].forEach(function (n) { note(c, n[0], n[1], n[2], n[3]); });
  };
  FX.haptic = function (ms) {
    if (!enabled) return;
    /* браузер разрешает вибрацию только после настоящего касания */
    var ua = navigator.userActivation;
    if (ua && !ua.hasBeenActive) return;
    try { if (navigator.vibrate) navigator.vibrate(ms || 10); } catch (e) {}
  };
})(window);
