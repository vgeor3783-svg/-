const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={NP:{}};vm.runInNewContext(fs.readFileSync('js/app-control.js','utf8'),{window});let state=0,calls=0;
const c=window.NP.createAppControl({catalog:{test:{label:'Тест',fields:{n:'number'}}},snapshot:()=>String(state),context:()=>({}),validate:(n,a)=>{if(a.n>10)throw Error('range');return 'test '+a.n;},execute:()=>{calls++;}});
const action={type:'control',name:'test',args:{n:2}};
const p=c.propose(action);assert.equal(calls,0);assert.equal(p.changes[0].title,'test 2');c.apply(p);assert.equal(calls,1);state++;assert.throws(()=>c.apply(p),/изменилось/);assert.throws(()=>c.propose({...action,name:'constructor'}));assert.throws(()=>c.propose({...action,args:{n:3,extra:1}}));assert.throws(()=>c.propose({...action,args:{n:'3'}}));assert.throws(()=>c.propose({...action,args:{n:11}}));console.log('App control tests passed');

const bc=window.NP.createAppControl({catalog:{preset_create:{label:'Пресет',fields:{name:'string',blocks:'blocks'}}},snapshot:()=>String(state),context:()=>({}),validate:()=> 'test',execute:()=>{}});const valid={type:'control',name:'preset_create',args:{name:'Школа',blocks:[{title:'Уроки',cat:'school',start:'08:00',end:'16:00'}]}};assert.equal(bc.propose(valid).kind,'control');assert.throws(()=>bc.propose({...valid,args:{...valid.args,blocks:[{title:'Уроки'}]}}));

const once=c.propose(action);c.apply(once);assert.throws(()=>c.apply(once),/уже использована/);const tampered=c.propose(action);tampered.command.args.n=4;assert.throws(()=>c.apply(tampered),/не подтверждена/);assert.throws(()=>c.propose({...action,extra:true}));
