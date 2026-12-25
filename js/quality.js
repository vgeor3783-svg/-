/* Presentation-only quality. Conservative when hardware information is unavailable. */
(function(w){'use strict';
 var NP=w.NP, nativeHint=null, root=w.document.documentElement;
 var modes=['auto','performance','maximum'];
 function resolve(mode,hints){
  if(mode==='performance'||mode==='maximum')return mode;
  hints=hints||{};
  if(hints.reducedMotion||hints.lowRam===true)return 'performance';
  var ram=Number(hints.memory), cores=Number(hints.cores);
  return ram>=4&&cores>=6?'maximum':'performance';
 }
 function apply(){
  var mode=NP.state.settings.graphics;
  if(modes.indexOf(mode)<0)mode='auto';
  var nav=w.navigator||{}, reduced=w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var result=resolve(mode,{memory:nativeHint?nativeHint.memory:nav.deviceMemory,cores:nav.hardwareConcurrency,lowRam:nativeHint?nativeHint.lowRam:null,reducedMotion:reduced});
  if(root.getAttribute('data-quality')!==result)root.setAttribute('data-quality',result);
  return result;
 }
 NP.quality={resolve:resolve,apply:apply,setDeviceHint:function(memory,lowRam){
  nativeHint={memory:Number(memory),lowRam:lowRam===true};return apply();
 }};
 if(w.matchMedia){var mq=w.matchMedia('(prefers-reduced-motion: reduce)');if(mq.addEventListener)mq.addEventListener('change',apply);else if(mq.addListener)mq.addListener(apply);}
 apply();
})(window);
