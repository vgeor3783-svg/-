(function(global){
'use strict';
var NP=global.NP,pipe=null,loading=null,busy=false;
var model='onnx-community/Qwen3-0.6B-ONNX';
var runtime='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2';
function notify(status){global.dispatchEvent(new CustomEvent('np-qwen-status',{detail:status}));}
async function load(){
 if(pipe)return pipe;if(loading)return loading;
 if(!global.isSecureContext||!navigator.gpu)throw Error('WebGPU unavailable');
 loading=(async function(){
  notify({phase:'loading'});
  var lib=await import(runtime);
  lib.env.allowLocalModels=false;lib.env.useBrowserCache=true;
  pipe=await lib.pipeline('text-generation',model,{device:'webgpu',dtype:'q4',progress_callback:function(p){notify({phase:'loading',file:p.file||'',progress:typeof p.progress==='number'?p.progress:null});}});
  notify({phase:'ready'});return pipe;
 })();
 try{return await loading;}catch(e){notify({phase:'error',message:String(e.message||e)});throw e;}finally{loading=null;}
}
NP.qwenWeb={load:load,ready:function(){return !!pipe;},supported:function(){return !!(global.isSecureContext&&navigator.gpu);},model:model};
NP.aiProvider.registerLocal({
 available:function(){return !!pipe;},
 generate:async function(prompt,options){
  if(!pipe)throw Error('model_not_loaded');if(busy)throw Error('model_busy');busy=true;
  var signal=options&&options.signal;
  try{
   if(signal&&signal.aborted)throw Error('aborted');
   var input=[{role:'system',content:options&&options.format==='json'?'Return only a valid JSON object. No reasoning or markdown. /no_think':'You are a concise time-management assistant. Answer in the requested language, without hidden reasoning. /no_think'},{role:'user',content:String(prompt).slice(0,12000)+'\n/no_think'}];
   var lib=await import(runtime);
   var stop=new lib.InterruptableStoppingCriteria();
   var cancel=function(){stop.interrupt();};
   if(signal){signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();}
   try{
    var out=await pipe(input,{max_new_tokens:512,do_sample:false,return_full_text:false,stopping_criteria:[stop]});
    if(signal&&signal.aborted)throw Error('aborted');
    var raw=out[0].generated_text;
    if(Array.isArray(raw))raw=raw[raw.length-1].content;
    if(typeof raw!=='string')throw Error('invalid_output');
    return raw.replace(/<think>[\s\S]*?<\/think>/g,'').trim();
   }finally{if(signal)signal.removeEventListener('abort',cancel);}
  }finally{busy=false;}
 }
});
})(window);
