/* No network requests or fallback pretending to be a language model. */
(function(global){
'use strict';
var NP=global.NP=global.NP||{}, local=null;
NP.aiProvider={
 registerLocal:function(adapter){if(!adapter||typeof adapter.generate!=='function')throw new Error('invalid_adapter');local=adapter;},
 available:function(){return !!local && (typeof local.available!=='function'||local.available());},
 generate:function(prompt,options){if(!this.available())return Promise.reject(new Error('local_model_unavailable'));return Promise.resolve().then(function(){return local.generate((options&&options.systemInstruction?'Task-specific instruction: '+options.systemInstruction+'\n':'')+String(prompt),options||{});});},
 plan:function(text,options){return this.generate(NP.aiPrompt(text),Object.assign({},options,{format:'json'})).then(function(raw){var data=typeof raw==='string'?JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'')):raw;if(!data||!Array.isArray(data.tasks))throw new Error('bad_json');return NP.aiClean(data);});},
 model:{id:'onnx-community/Qwen3-0.6B-ONNX',format:'ONNX',quantization:'q4'},
 cloudEnabled:false
};
})(window);
