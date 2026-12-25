const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const RealDate=Date;let clock=new RealDate(2026,11,25,10,0,0).getTime(),reads=0,callbacks=[],sent=[],visible;
function D(...args){return new RealDate(...(args.length?args:[clock]));}
D.prototype=RealDate.prototype;D.now=()=>clock;
const state={profile:{guest:true},settings:{wake:420,travel:20,notify:true,notifyTasks:true,smartNotify:false},tasks:[]};
const doc={visibilityState:'visible',body:{appendChild(){}},createElement(){return {href:'',click(){sent.push(this.href)},remove(){}}},addEventListener(k,f){if(k==='visibilitychange')visible=f}};
const NP={state,hooks:{},i18n:{lang:'ru',t:x=>x},fmt:String,bedtime:()=>1380,schoolFor:()=>null,dayKey:d=>d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate(),sorted:a=>{reads++;return a.slice()},taskTitle:t=>t.title};
const window={NP,NPAndroidNative:true};
vm.runInNewContext(fs.readFileSync('js/reminders.js','utf8'),{window,Date:D,document:doc,navigator:{},setInterval:f=>callbacks.push(f),location:{protocol:'file:'}});
window.NPAndroidPermission('granted');NP.reminders.start();const base=reads;
clock+=20000;callbacks[0]();clock+=20000;callbacks[0]();assert.equal(reads,base);
clock+=20000;callbacks[0]();assert.equal(reads,base+1);
state.tasks.push({id:'edited',title:'Task',cat:'other',start:700,end:750,status:'pending'});
const old=sent.length;NP.reminders.nativeSync();assert.equal(reads,base+2);assert.equal(sent.length,old+1);
NP.reminders.tick();assert.equal(reads,base+3);visible();assert.equal(reads,base+4);
console.log('Native notification periodic scan deduplicated; explicit edits, minute boundary and resume preserved');
