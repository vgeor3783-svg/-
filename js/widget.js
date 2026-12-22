(function(w){'use strict';
 var NP=w.NP,last='',key='np-widget-private-v1';
 function privateMode(){try{return w.localStorage.getItem(key)==='1';}catch(e){return true;}}
 function number(n,min,max,fallback){return typeof n==='number'&&Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n))):fallback;}
 function snapshot(){
  var s=NP.state,hide=privateMode(),theme=s.settings.theme,colors={blood:0,electric:220,acid:87,rust:18,blush:335};
  var valid=s.tasks.filter(function(t){return t&&typeof t.start==='number'&&Number.isFinite(t.start)&&typeof t.end==='number'&&Number.isFinite(t.end)&&t.start>=0&&t.end<=2880&&t.end>t.start;});
  var tasks=valid.filter(function(t){return t.status!=='done';}).sort(function(a,b){return a.start-b.start||a.end-b.end;}).slice(0,500).map(function(t){
   return {title:hide?'Задача':String(NP.taskTitle(t)).replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,60),start:Math.floor(t.start),end:Math.ceil(t.end),progress:number(t.progress,0,100,0),started:!!t.actualStart,paused:!!t.pausedAt};
  });
  return {date:s.date,total:valid.length,done:valid.filter(function(t){return t.status==='done';}).length,hue:Object.prototype.hasOwnProperty.call(colors,theme)?colors[theme]:number(s.settings.hue,0,359,215),hidden:hide,tasks:tasks};
 }
 function publish(force){try{if(w.NP_WEB_PREVIEW||!w.NPWidget||typeof w.NPWidget.publish!=='function')return;var raw=JSON.stringify(snapshot());if(raw.length>100000)return;if(force||raw!==last){w.NPWidget.publish(raw);last=raw;}}catch(e){}}
 function togglePrivacy(){try{w.localStorage.setItem(key,privateMode()?'0':'1');}catch(e){}publish(true);}
 NP.widget={snapshot:snapshot,publish:publish,privateMode:privateMode,togglePrivacy:togglePrivacy};
})(window);
