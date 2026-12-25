/* Graphics policy and idempotent DOM writes. No network or new dependencies. */
(function(w){'use strict';
 var NP=w.NP=w.NP||{};
 function mode(v){return ['auto','performance','maximum'].indexOf(v)>=0?v:'auto';}
 function resolve(v,ram,cores,reduced){
   v=mode(v);
   if(v!=='auto')return v;
   return !reduced&&Number.isFinite(ram)&&ram>=6&&Number.isFinite(cores)&&cores>=6?'maximum':'performance';
 }
 function apply(v){
   var reduced=!!(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches);
   var m=resolve(v,w.navigator.deviceMemory,w.navigator.hardwareConcurrency,reduced),r=w.document.documentElement;
   if(r.getAttribute('data-graphics')!==m)r.setAttribute('data-graphics',m);
   return m;
 }
 function text(el,value){if(el&&el.textContent!==String(value)){el.textContent=value;return true;}return false;}
 function attr(el,key,value){if(el&&el.getAttribute(key)!==String(value)){el.setAttribute(key,value);return true;}return false;}
 function html(el,value){if(el&&el.innerHTML!==value){el.innerHTML=value;return true;}return false;}
 /* Only called for generated, presentational hero markup, never for user forms or chat. */
 function patchHero(old,next){
   if(!old||!next)return false;
   var h=old.querySelector('.hero-top h1'),nh=next.querySelector('.hero-top h1');
   var ob=old.querySelector('.studio-bento'),nb=next.querySelector('.studio-bento');
   if(!h||!nh||!ob||!nb||ob.className!==nb.className||ob.children.length!==nb.children.length)return false;
   for(var i=0;i<ob.children.length;i++)if(ob.children[i].className!==nb.children[i].className)return false;
   /* The now card can change category at a task boundary; class mismatch above falls back to safe full render. */
   text(h,nh.textContent);
   for(var i=0;i<ob.children.length;i++){
     var a=ob.children[i],b=nb.children[i];
     if(a.classList.contains('studio-metrics')){
       var aa=a.querySelectorAll('b'),bb=b.querySelectorAll('b');
       if(aa.length!==bb.length)return false;
       for(var j=0;j<aa.length;j++)text(aa[j],bb[j].textContent);
     }else if(a.classList.contains('ring')){
       var av=a.querySelector('svg'),bv=b.querySelector('svg');
       if(!av||!bv)return false;
       var ac=av.querySelectorAll('.arc'),bc=bv.querySelectorAll('.arc');
       if(ac.length!==bc.length)return false;
       for(var j=0;j<ac.length;j++)if(ac[j].getAttribute('stroke-dasharray')!==bc[j].getAttribute('stroke-dasharray')||ac[j].getAttribute('stroke-dashoffset')!==bc[j].getAttribute('stroke-dashoffset'))return false;
       for(var j=0;j<ac.length;j++)attr(ac[j],'class',bc[j].getAttribute('class'));
       var ad=av.querySelector('.now-dot'),bd=bv.querySelector('.now-dot');
       if(ad&&bd){attr(ad,'cx',bd.getAttribute('cx'));attr(ad,'cy',bd.getAttribute('cy'));}
       else if(ad)ad.remove();
       else if(bd)av.querySelector('g').appendChild(bd.cloneNode(true));
     }else if(!a.isEqualNode(b)){a.replaceWith(b.cloneNode(true));}
   }
   return true;
 }
 NP.performance={mode:mode,resolve:resolve,apply:apply,text:text,attr:attr,html:html,patchHero:patchHero};
})(window);
