(function(global){
'use strict';
var NP=global.NP,requests=new Map(),seq=0,installed=false;
global.NPGemmaChunk=function(id,delta){var r=requests.get(id);if(r&&r.onChunk)r.onChunk(delta);};
global.NPGemmaStatus=function(phase,message){if(phase==='installed')installed=true;global.dispatchEvent(new CustomEvent('np-gemma-status',{detail:{phase:phase,message:message}}));};
function send(action,id,prompt,format){var a=document.createElement('a');a.href='np-qwen://'+action+'?id='+encodeURIComponent(id)+(prompt!=null?'&prompt='+encodeURIComponent(prompt)+'&format='+encodeURIComponent(format||'text'):'');document.body.appendChild(a);a.click();a.remove();}
global.NPAndroidQwenReply=function(id,answer,error){var r=requests.get(id);if(!r)return;requests.delete(id);clearTimeout(r.timer);r.cleanup();if(error)r.reject(Error(error));else r.resolve(answer);};
global.NPAndroidQwenReady=function(ready){installed=!!ready;
 NP.qwenWeb={ready:function(){return installed;},supported:function(){return true;},load:function(){send('download','model');return Promise.resolve();},importModel:function(){send('import','model');},model:'Gemma 4 E2B IT'};
 NP.aiProvider.model={id:'Gemma 4 E2B IT',format:'LiteRT-LM'};
 NP.aiProvider.registerLocal({available:function(){return installed;},generate:function(prompt,options){
  return new Promise(function(resolve,reject){
   var id='q'+Date.now()+'_'+(++seq),signal=options&&options.signal;
   if(signal&&signal.aborted){reject(Error('aborted'));return;}
   function cleanup(){if(signal)signal.removeEventListener('abort',cancel);}
   function cancel(){var r=requests.get(id);if(!r)return;requests.delete(id);clearTimeout(r.timer);cleanup();send('cancel',id);reject(Error('aborted'));}
   var timer=setTimeout(cancel,240000);
   requests.set(id,{resolve:resolve,reject:reject,timer:timer,cleanup:cleanup,onChunk:options&&options.onChunk});
   if(signal)signal.addEventListener('abort',cancel,{once:true});
   send('generate',id,prompt,options&&options.format);
  });
 }});
 global.dispatchEvent(new CustomEvent('np-native-qwen-ready'));
};
})(window);
