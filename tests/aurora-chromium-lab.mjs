/* Test-only real-time desktop Chromium lab; no app/runtime dependencies. */
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const origin=process.argv[2];
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin||''))throw Error('Local test origin required');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const median=a=>{const s=[...a].sort((a,b)=>a-b);return s[Math.floor(s.length/2)];};
const rounded=n=>Math.round(n*100)/100;
async function until(fn,ms=12000){const end=Date.now()+ms;while(Date.now()<end){try{const x=await fn();if(x)return x;}catch{}await sleep(100);}throw Error('Timed out waiting for Chromium');}
async function connect(url){
 const ws=new WebSocket(url);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let seq=0;const waiting=new Map();
 ws.addEventListener('message',e=>{const r=JSON.parse(e.data),p=waiting.get(r.id);if(!p)return;waiting.delete(r.id);clearTimeout(p.timer);r.error?p.reject(Error(r.error.message)):p.resolve(r.result);});
 return {send(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{waiting.delete(id);reject(Error('CDP timeout: '+method));},25000);waiting.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});},close(){ws.close();}};
}
async function trial(ver){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'np-aurora-lab-'));
 const chrome=spawn('google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+dir,'--window-size=390,844','about:blank'],{stdio:'ignore'});
 let c;
 try{
  const port=await until(async()=>Number((await fs.readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]));
  const page=await until(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/json/list');return (await r.json()).find(t=>t.type==='page');});
  c=await connect(page.webSocketDebuggerUrl);
  const send=(m,p)=>c.send(m,p);
  async function ev(expression,awaitPromise=false){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Performance.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Emulation.setCPUThrottlingRate',{rate:4});
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'},{name:'prefers-reduced-motion',value:'no-preference'}]});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('np-legal-v1','2026-12-03-test');Object.defineProperty(navigator,'deviceMemory',{value:2});Object.defineProperty(navigator,'hardwareConcurrency',{value:4});}catch(e){}"});
  await send('Page.navigate',{url:origin+'/'+ver+'/neopozdai.html'});
  await until(()=>ev("document.readyState==='complete'&&!!document.querySelector('.studio-hero')"));
  const start=await ev("(()=>{const n=performance.getEntriesByType('navigation')[0];return {dcl:n.domContentLoadedEventEnd,load:n.loadEventEnd,quality:document.documentElement.dataset.quality||'original'}})()");
  if(!(start.dcl>0)||start.quality!==(ver==='after'?'performance':'original'))throw Error('Unexpected startup data: '+JSON.stringify(start));
  await send('HeapProfiler.collectGarbage');
  const before=await send('Runtime.getHeapUsage');
  const taskMetric=async()=>{const r=await send('Performance.getMetrics');return r.metrics.find(x=>x.name==='TaskDuration')?.value??null;};
  const t0=await taskMetric();
  const frames=await ev('('+String(function(){
   return new Promise(resolve=>{
    const d=[];let n=0,last=null;function frame(ts){
     if(last!==null)d.push(ts-last);last=ts;n++;
     if(n===10||n===40)document.getElementById('who').click();
     if(n===20||n===50)document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
     if(n===30)document.querySelector('[data-act="betaPage"][data-page="stats"]').click();
     if(n===35)document.querySelector('[data-act="betaPage"][data-page="home"]').click();
     if(n<65)requestAnimationFrame(frame);else resolve(d);
    }requestAnimationFrame(frame);
   });
  })+')()',true);
  const t1=await taskMetric();
  if(!Array.isArray(frames)||frames.length!==64)throw Error('Frame sample incomplete');
  await send('HeapProfiler.collectGarbage');const after=await send('Runtime.getHeapUsage');
  const fcp=await ev("performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null");
  const sorted=[...frames].sort((a,b)=>a-b);
  return {dcl_ms:rounded(start.dcl),load_ms:rounded(start.load),fcp_ms:fcp===null?null:rounded(fcp),js_heap_start_mib:rounded(before.usedSize/1048576),js_heap_after_mib:rounded(after.usedSize/1048576),frame_p95_ms:rounded(sorted[Math.ceil(sorted.length*.95)-1]),main_thread_task_ms:t0===null||t1===null?null:rounded((t1-t0)*1000),quality:start.quality};
 }finally{if(c)c.close();chrome.kill();await new Promise(resolve=>{if(chrome.exitCode!==null||chrome.signalCode!==null)return resolve();chrome.once('exit',resolve);setTimeout(resolve,2000);});await fs.rm(dir,{recursive:true,force:true,maxRetries:3,retryDelay:200});}
}
const samples={before:[],after:[]};
for(let i=0;i<5;i++){for(const v of i%2?['after','before']:['before','after'])samples[v].push(await trial(v));}
const summary={};for(const v of ['before','after']){summary[v]={};for(const k of Object.keys(samples[v][0])){if(k==='quality'){summary[v][k]=samples[v][0][k];continue;}const a=samples[v].map(x=>x[k]).filter(x=>typeof x==='number');summary[v][k]=a.length===5?median(a):null;}}
console.log(JSON.stringify({method:'Five fresh desktop Chromium profiles per version, alternating order, 390x844 emulation, CPU slowdown x4, simulated device hint 2 GiB and 4 cores, local server, 65 rAF callbacks with settings and page transitions; JS heap only, not Android RSS or physical display FPS',median:summary,samples},null,2));
