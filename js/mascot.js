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
  var styles={
    classic:['#FFB77A','#C65A38','sun'],pixel:['#6EE7B7','#087B63','code'],gpt:['#DDFBF3','#149B88','loops'],orbit:['#DCE2FF','#6568DE','star'],spark:['#808898','#202633','slash'],wave:['#85CAFF','#245CCB','whale'],qwen:['#E1C6FF','#7742D4','hex'],nova:['#FFEB9A','#C98213','crown']
  };
  NP.mascot=function(variant,cls,preview){
    var mood=variant,selected=NP.state&&NP.state.mascotChoice;
    var id=preview?variant:(selected|| (styles[variant]?variant:'classic'));
    if(!styles[id])id='classic';
    var c=styles[id],tag=c[2],mark='',eyes=mood==='sleepy'?'<path d="M35 49h9m12 0h9" stroke="#B9FFF3" stroke-width="3" stroke-linecap="round"/>':'<rect x="35" y="43" width="7" height="12" rx="3.5" fill="#B9FFF3"/><rect x="58" y="43" width="7" height="12" rx="3.5" fill="#B9FFF3"/>';
    if(tag==='sun'){for(var a=0;a<8;a++)mark+='<rect x="47" y="2" width="6" height="12" rx="3" fill="'+c[0]+'" transform="rotate('+(a*45)+' 50 23)"/>';}
    if(tag==='code')mark='<path d="M43 12l-7 6 7 6m14-12 7 6-7 6m-4-14-6 16" stroke="#123C35" fill="none" stroke-width="2.5" stroke-linecap="round"/>';
    if(tag==='loops'){for(var a=0;a<6;a++)mark+='<ellipse cx="50" cy="11" rx="4" ry="8" transform="rotate('+(a*60)+' 50 18)" fill="none" stroke="#087C68" stroke-width="1.6"/>';}
    if(tag==='star')mark='<path d="M50 3Q54 14 66 18Q54 22 50 33Q46 22 34 18Q46 14 50 3" fill="#8175FF" stroke="#fff" stroke-width="1"/>';
    if(tag==='slash')mark='<circle cx="50" cy="17" r="10" fill="#171A24"/><path d="M42 25l16-16" stroke="#F4F6FF" stroke-width="3" stroke-linecap="round"/>';
    if(tag==='whale')mark='<path d="M26 20Q26 3 47 4Q62 4 68 17Q76 8 84 10Q83 24 68 24Q45 34 26 20" fill="#62B8FF" stroke="#ECF8FF" stroke-width="1.3"/><circle cx="39" cy="13" r="2" fill="#16356E"/>';
    if(tag==='hex')mark='<path d="M50 4l12 7v14l-12 7-12-7V11z M50 4v14l12 7M50 18l-12 7" fill="#9766FF" stroke="#F6E8FF" stroke-width="2"/>';
    if(tag==='crown')mark='<path d="M32 23l-4-17 15 8 7-12 7 12 15-8-4 17z" fill="#FFD35A" stroke="#FFF1B1" stroke-width="2"/>';
    var hat=mood==='party'?'<path d="M72 15l8-13 7 17z" fill="#FCA5D8"/>':mood==='cap'?'<path d="M25 20l25-9 25 9-25 9z" fill="#252C42"/>':'';
    return '<svg class="mascot mascot-modern'+(cls?' '+cls:'')+'" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><ellipse cx="50" cy="91" rx="29" ry="5" fill="#000" opacity=".16"/><rect x="32" y="76" width="14" height="14" rx="6" fill="'+c[1]+'"/><rect x="54" y="76" width="14" height="14" rx="6" fill="'+c[1]+'"/><rect x="27" y="63" width="46" height="20" rx="10" fill="'+c[1]+'"/><rect x="13" y="39" width="12" height="28" rx="6" fill="'+c[1]+'"/><rect x="75" y="39" width="12" height="28" rx="6" fill="'+c[1]+'"/><rect x="20" y="20" width="60" height="51" rx="22" fill="'+c[0]+'" stroke="'+c[1]+'" stroke-width="2"/><path d="M27 36Q30 24 44 24" fill="none" stroke="#fff" opacity=".7" stroke-width="4" stroke-linecap="round"/><rect x="27" y="35" width="46" height="30" rx="13" fill="#111D2B"/>'+eyes+'<path d="M46 56q4 5 8 0" fill="none" stroke="#B9FFF3" stroke-width="2" stroke-linecap="round"/>'+mark+hat+'</svg>';
  };
})(window);
