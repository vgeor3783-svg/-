const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const window={NP:{},navigator:{},document:{documentElement:{getAttribute:()=>null,setAttribute(){}}}};
vm.runInNewContext(fs.readFileSync('js/performance.js','utf8'),{window});
const p=window.NP.performance;
for(const ram of [undefined,2,3,4])assert.equal(p.resolve('auto',ram,8,false),'performance');
assert.equal(p.resolve('auto',8,8,false),'maximum');assert.equal(p.resolve('auto',8,8,true),'performance');
assert.equal(p.resolve('maximum',2,2,true),'maximum');assert.equal(p.resolve('performance',16,16,false),'performance');assert.equal(p.mode('invalid'),'auto');
let writes=0,v='';const el={get textContent(){return v},set textContent(x){writes++;v=x}};
for(let i=0;i<1000;i++)p.text(el,'same');
assert.equal(writes,1);
let store={};const localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v};
function load(){const window={NP:{i18n:{detect:()=> 'ru',setLang:()=>{},langs:['ru','en','es'],t:k=>k,lang:'ru'}}};vm.runInNewContext(fs.readFileSync('js/core.js','utf8'),{window,localStorage,setTimeout,clearTimeout});return window.NP;}
let np=load();assert.equal(np.state.settings.graphics,'auto');np.state.settings.graphics='maximum';
np.state.tasks.push({id:'perf-test',title:'Test',start:100,end:120,cat:'other',status:'pending'});np.save();
np=load();assert.equal(np.state.settings.graphics,'maximum');assert.ok(np.state.tasks.some(x=>x.id==='perf-test'));
const backup=np.parseImport(JSON.stringify(np.exportData(30)));assert.equal(backup.ok,true);np.applyImport(backup.data);assert.equal(np.state.settings.graphics,'maximum');assert.ok(np.state.tasks.some(x=>x.id==='perf-test'));
console.log('Graphics policy, idempotent text, settings and backup round trip passed');
