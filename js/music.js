(function () {
'use strict';
var panel=document.getElementById('music-panel'), toggle=document.getElementById('music-toggle'), files=document.getElementById('music-files'), audio=document.getElementById('music-audio'), title=document.getElementById('music-title'), prev=document.getElementById('music-prev'), next=document.getElementById('music-next');
var list=[], index=0, url=null;
toggle.addEventListener('click',function(){panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));});
function load(i, autoplay){
 if(!list.length)return;
 index=(i+list.length)%list.length;
 audio.pause(); if(url)URL.revokeObjectURL(url);
 url=URL.createObjectURL(list[index]);audio.src=url;title.textContent=(index+1)+' / '+list.length+' — '+list[index].name;
 if(autoplay)audio.play().catch(function(){title.textContent=list[index].name+' — нажмите Play';});
}
files.addEventListener('change',function(){if(!files.files.length)return;list=Array.from(files.files);prev.disabled=next.disabled=list.length<2;load(0,false);});
prev.addEventListener('click',function(){load(index-1,true);});
next.addEventListener('click',function(){load(index+1,true);});
audio.addEventListener('ended',function(){if(index+1<list.length)load(index+1,true);});
audio.addEventListener('error',function(){title.textContent='Не удалось воспроизвести этот файл';});
})();