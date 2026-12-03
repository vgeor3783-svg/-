/* mascot.js: маленькие пиксельные «Claude» для гида. Нарисованы здесь же квадратиками (SVG), картинок нет.
   Это наш собственный рисунок по мотивам талисмана Claude Code; временный, его легко заменить. */
(function (global) {
  'use strict';
  var NP = global.NP = global.NP || {};
  var BODY = '#D97757', SHADE = '#B85C3E', EYE = '#2B1B14', DARK = '#1F2937';

  function r(x, y, w, h, c) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'; }

  var EYES_OPEN = '<g class="m-eyes">' + r(4, 2, 1, 2, EYE) + r(8, 2, 1, 2, EYE) + '</g>';
  var EYES_CLOSED = r(3, 3, 3, 1, EYE) + r(7, 3, 3, 1, EYE);

  /* туловище: голова и руки одним блоком, внизу четыре ножки (две пары бегут по очереди) */
  function base(eyes) {
    return r(2, 0, 9, 6, BODY) + r(0, 2, 13, 2, BODY) + r(2, 5, 9, 1, SHADE) +
      '<g class="m-leg m-l1">' + r(2, 6, 1, 2, SHADE) + r(4, 6, 1, 2, SHADE) + '</g>' +
      '<g class="m-leg m-l2">' + r(8, 6, 1, 2, SHADE) + r(10, 6, 1, 2, SHADE) + '</g>' +
      eyes;
  }

  var EXTRA = {
    classic: function () { return ''; },
    glasses: function () {
      return r(3, 1, 3, 1, DARK) + r(3, 4, 3, 1, DARK) + r(3, 2, 1, 2, DARK) + r(5, 2, 1, 2, DARK) +
        r(7, 1, 3, 1, DARK) + r(7, 4, 3, 1, DARK) + r(7, 2, 1, 2, DARK) + r(9, 2, 1, 2, DARK) + r(6, 2, 1, 1, DARK);
    },
    cap: function () {
      return r(4, -3, 5, 1, DARK) + r(1, -2, 11, 1, DARK) + r(3, -1, 7, 1, '#374151') + r(12, -2, 1, 3, '#FACC15');
    },
    sleepy: function () {
      return r(3, -1, 7, 1, '#5B7CFA') + r(4, -2, 6, 1, '#5B7CFA') + r(6, -3, 5, 1, '#5B7CFA') + r(10, -4, 2, 1, '#FFFFFF') +
        r(11, 0, 2, 1, '#9DB4FF') + r(12, 1, 1, 1, '#9DB4FF') + r(11, 2, 2, 1, '#9DB4FF');
    },
    party: function () {
      return r(6, -4, 1, 1, '#FDE047') + r(5, -3, 3, 1, '#F472B6') + r(4, -2, 5, 1, '#FDE047') + r(3, -1, 7, 1, '#F472B6') +
        r(0, -3, 1, 1, '#60A5FA') + r(12, -2, 1, 1, '#34D399') + r(1, -1, 1, 1, '#FDE047') + r(11, -4, 1, 1, '#F472B6');
    }
  };

  NP.mascotVariants = ['classic', 'glasses', 'cap', 'sleepy', 'party'];

  /* variant: один из вариантов выше; cls: дополнительные классы (например, 'running' или 'hop') */
  NP.mascot = function (variant, cls) {
    var palette={pixel:['#18A77B','#08684D'],orbit:['#438BFF','#1E40AF'],spark:['#F5A524','#A65A04'],wave:['#8767E8','#5141AC'],nova:['#E0AF46','#92621B']};
    if(Object.prototype.hasOwnProperty.call(palette,variant)){
      var c=palette[variant],decor='';
      if(variant==='pixel')decor=r(1,-1,11,1,c[1])+r(5,4,3,1,'#FFFFFF');
      if(variant==='orbit')decor='<ellipse cx="6.5" cy="3" rx="6.3" ry="3.2" transform="rotate(-25 6.5 3)" fill="none" stroke="#B5D8FF" stroke-width=".6"/>';
      if(variant==='spark')decor='<path d="M7 -4 L4 0 H7 L6 2 L10 -2 H7 Z" fill="#FDE047"/>';
      if(variant==='wave')decor='<path d="M2 0 Q4 -3 6 -1 T11 -2" fill="none" stroke="#C4B5FD" stroke-width="1.4"/>';
      if(variant==='nova')decor='<path d="M2 0 L1 -3 L4 -2 L6 -4 L8 -2 L11 -3 L10 0 Z" fill="#FDE047"/>';
      return '<svg class="mascot'+(cls?' '+cls:'')+'" viewBox="0 -4 13 12" aria-hidden="true" focusable="false">'+base(EYES_OPEN).replaceAll(BODY,c[0]).replaceAll(SHADE,c[1])+decor+'</svg>';
    }
    var v = EXTRA[variant] ? variant : 'classic';
    var eyes = v === 'sleepy' ? EYES_CLOSED : EYES_OPEN;
    return '<svg class="mascot' + (cls ? ' ' + cls : '') + '" viewBox="0 -4 13 12" aria-hidden="true" focusable="false">' +
      base(eyes) + EXTRA[v]() + '</svg>';
  };
})(window);
