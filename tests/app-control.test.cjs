const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={NP:{}};vm.runInNewContext(fs.readFileSync('js/app-control.js','utf8'),{window});let state=0,calls=0;
const c=window.NP.createAppControl({catalog:{test:{label:'Тест',fields:{n:'number'}}},snapshot:()=>String(state),context:()=>({}),validate:(n,a)=>{if(a.n>10)throw Error('range');return 'test '+a.n;},execute:()=>{calls++;}});
const action={type:'control',name:'test',args:{n:2}};
const p=c.propose(action);assert.equal(calls,0);assert.equal(p.changes[0].title,'test 2');c.apply(p);assert.equal(calls,1);state++;assert.throws(()=>c.apply(p),/изменилось/);assert.throws(()=>c.propose({...action,name:'constructor'}));assert.throws(()=>c.propose({...action,args:{n:3,extra:1}}));assert.throws(()=>c.propose({...action,args:{n:'3'}}));assert.throws(()=>c.propose({...action,args:{n:11}}));console.log('App control tests passed');
