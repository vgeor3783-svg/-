(function(w){
'use strict';
var NP=w.NP;
NP.createAppControl=function(opts){
 var own=function(o,k){return Object.prototype.hasOwnProperty.call(o,k);};
 var issued=new WeakMap();
 function check(a){
  if(!a||Object.keys(a).length!==3||!['type','name','args'].every(function(k){return own(a,k);})||a.type!=='control'||typeof a.name!=='string'||!own(opts.catalog,a.name)||!a.args||typeof a.args!=='object'||Array.isArray(a.args))throw Error('Неизвестная команда приложения');
  var spec=opts.catalog[a.name], keys=Object.keys(a.args);
  if(keys.some(function(k){return !own(spec.fields,k);})||Object.keys(spec.fields).some(function(k){return !own(a.args,k);}))throw Error('Неверные параметры команды');
  Object.keys(spec.fields).forEach(function(k){var v=a.args[k],t=spec.fields[k];if(t==='blocks'&&(!Array.isArray(v)||!v.length||v.length>20||v.some(function(b){return !b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).length!==4||!['title','cat','start','end'].every(function(k){return own(b,k)&&typeof b[k]==='string'&&b[k].length<=60&&b[k].trim();});})))throw Error('Неверные блоки пресета');if(t==='string'&&(typeof v!=='string'||!v.trim()||v.length>120)||t==='number'&&(!Number.isInteger(v)||Math.abs(v)>10000)||t==='boolean'&&typeof v!=='boolean'||t==='days'&&(!Array.isArray(v)||!v.length||v.length>7||v.some(function(x){return !Number.isInteger(x)||x<0||x>6;})||new Set(v).size!==v.length))throw Error('Неверный параметр: '+k);});
  return opts.validate(a.name,a.args);
 }
 function propose(a){var label=check(a);var p={kind:'control',base:opts.snapshot(),command:JSON.parse(JSON.stringify(a)),changes:[{title:label,detail:'Команда приложения'}]};issued.set(p,JSON.stringify(p));return p;}
 function apply(p){if(!p||p.kind!=='control'||p.base!==opts.snapshot())throw Error('Состояние приложения изменилось. Повторите запрос.');if(!issued.has(p)||issued.get(p)!==JSON.stringify(p))throw Error('Команда не подтверждена или уже использована');issued.delete(p);check(p.command);return opts.execute(p.command.name,p.command.args);}
 function prompt(q){return '\nКоманды приложения: actions:[{"type":"control","name":"имя","args":{...}}]. Только одна команда за ответ, только по явной просьбе. Для добавления используй add_task, для замены нескольких дел одним блоком replace_time, для правки edit_task. Цвет: theme blood красно-чёрный, electric синий, acid салатовый, rust тёплый, blush розовый, default стандартный; hue точный оттенок. Не смешивай с add/move. Системные разрешения, выбор файлов и подтверждение возраста остаются у пользователя. Не утверждай, что действие уже выполнено. Не выдумывай ID. Название пресета и названия задач придумай сам, если пользователь не указал, сохрани явно указанное время. Если просит создать и назначить пресет, используй preset_create_assign. Если пишет сегодня нет школы, используй school_skip, не school_day. Уточняй только действительно недостающие обязательные данные. Предлагай действия, а не инструкции по нажатию кнопок. Тип blocks: массив объектов {"title":"Уроки","cat":"school","start":"08:00","end":"16:00"}; допустимые cat school,homework,exam,rest,other. Название пресета не является именем человека. Время в пресете может быть раньше текущего времени. Каталог: '+JSON.stringify(Object.entries(opts.catalog).map(function(e){return [e[0],e[1].label,e[1].fields];}))+'\nНужные данные: '+JSON.stringify(opts.context(q));}
 return {propose:propose,apply:apply,prompt:prompt,revision:opts.snapshot,capabilities:function(){return Object.keys(opts.catalog);}};
};
})(window);
