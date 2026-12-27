/* Test-only script inserted in temporary copies of the old/new HTML, never shipped. */
(function(){
 const NativeDate=Date;let epoch=new NativeDate(2026,11,21,10,0,0).getTime();
 class Clock extends NativeDate{constructor(...a){super(...(a.length?a:[epoch]));}static now(){return epoch;}}
 window.Date=Clock;
 localStorage.clear();localStorage.setItem('np-legal-v1','2026-12-03-test');
 const intervals=new Map();let seq=-1;
 const si=window.setInterval.bind(window),ci=window.clearInterval.bind(window);
 window.setInterval=function(fn,ms,...a){if(ms===1000||ms===30000){const id=seq--;intervals.set(id,{fn:()=>fn(...a),ms});return id;}return si(fn,ms,...a);};
 window.clearInterval=function(id){if(intervals.delete(id))return;return ci(id);};
 const tick=ms=>{for(const r of Array.from(intervals.values()))if(r.ms===ms)r.fn();};
 const count=ms=>Array.from(intervals.values()).filter(r=>r.ms===ms).length;
 const check=(v,m)=>{if(!v)throw Error(m);};
 const output=(d)=>{const e=document.createElement('pre');e.id='np-benchmark';e.hidden=true;e.textContent=JSON.stringify(d);document.body.appendChild(e);};
 window.addEventListener('DOMContentLoaded',()=>{
  try{
   const np=window.NP,isCandidate=!!np.quality;
   check(np&&document.querySelector('.studio-hero'),'Home did not initialize');
   const idle=count(1000);
   np.state.tasks=[{id:'perf-a',title:'Benchmark A',cat:'homework',start:600,end:603,originalStart:600,originalEnd:603,status:'pending',shiftedBy:0,progress:0,imgs:[]},{id:'perf-b',title:'Benchmark B',cat:'rest',start:603,end:615,originalStart:603,originalEnd:615,status:'pending',shiftedBy:0,progress:0,imgs:[]},{id:'perf-c',title:'Benchmark exam',cat:'exam',start:615,end:630,originalStart:615,originalEnd:630,status:'pending',shiftedBy:0,progress:0,imgs:[]}];
   np.state.settings.homeView='ring';np.hooks.render();
   const main=document.getElementById('main'),nav=main.querySelector('.beta-nav'),ring=main.querySelector('.ring svg'),task=main.querySelector('.compact-task');
   check(nav&&ring&&task,'Missing existing planner components');
   const ob=new MutationObserver(()=>{});ob.observe(main,{childList:true});
   let replacements=0;
   for(let i=0;i<10;i++){epoch+=30000;tick(30000);replacements+=ob.takeRecords().length;}
   ob.disconnect();
   const report={candidate:isCandidate,simulated_seconds:300,clock_ticks:10,root_childlist_mutations:replacements,ring_preserved:main.querySelector('.ring svg')===ring,nav_preserved:main.querySelector('.beta-nav')===nav,task_preserved:main.querySelector('.compact-task')===task,idle_exam_intervals:idle,clock:main.querySelector('.studio-metric b').textContent};
   check(report.clock==='10:05','Clock failed to advance');
   check(main.querySelectorAll('.arc.is-cur').length===1,'Ring current segment missing');
   if(isCandidate){
    check(replacements===0&&report.ring_preserved&&report.nav_preserved&&report.task_preserved,'Unexpected full redraw');
    check(idle===0,'Idle exam timer still running');
    check(main.querySelector('.arc.is-cur').getAttribute('data-np-ring-index')==='1','Wrong current segment');
    np.state.settings.homeView='now';np.hooks.render();
    const oldNav=main.querySelector('.beta-nav');
    epoch+=60000;tick(30000);
    check(main.querySelector('.studio-metric b').textContent==='10:06','Now card clock stale');
    check(main.querySelector('.now-title').textContent==='Benchmark B','Now card wrong task');
    check(main.querySelector('.beta-nav')===oldNav,'Now card redraw replaced navigation');
    epoch+=9*60000;tick(30000);
    check(main.querySelector('.now-title').textContent==='Benchmark exam','Now card failed to cross task boundary');
    check(main.querySelector('.now [data-act="openDone"]').dataset.id==='perf-c','Now card action has stale task ID');
    check(main.querySelector('.beta-nav')===oldNav,'Task boundary replaced navigation');
    report.now_task_transition=true;
    np.state.settings.homeView='ring';np.hooks.render();
    main.querySelector('[data-act="taskExpand"][data-id="perf-a"]').click();
    const focusButton=main.querySelector('[data-act="focusStart"][data-id="perf-a"]');
    check(focusButton,'Focus action missing');focusButton.click();
    check(count(1000)===1,'Focus did not start');document.querySelector('#focus [data-act="focusPause"]').click();
    check(count(1000)===0,'Paused focus still ticking');
    document.querySelector('#focus [data-act="focusPause"]').click();check(count(1000)===1,'Focus did not resume');
    // Simulate backgrounding without using real-time 25-minute waits.
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    check(count(1000)===0,'Hidden focus still polling each second');
    epoch+=60000;
    Object.defineProperty(document,'hidden',{configurable:true,value:false});
    document.dispatchEvent(new Event('visibilitychange'));
    check(count(1000)===1,'Visible focus did not resume polling');
    check(document.querySelector('#focus .focus-time').textContent==='24:00','Focus time lost in background');
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    epoch+=24*60000;
    Object.defineProperty(document,'hidden',{configurable:true,value:false});
    document.dispatchEvent(new Event('visibilitychange'));
    check(document.querySelector('#focus').classList.contains('rest'),'Focus missed deadline in background');
    check(document.querySelector('#focus .focus-time').textContent==='5:00','Focus break duration wrong');
    delete document.hidden;
    report.focus_background_deadline=true;
    document.querySelector('#focus [data-act="focusStop"]').click();check(count(1000)===0,'Focus timer not stopped');
    main.querySelector('[data-act="taskExpand"][data-id="perf-c"]').click();
    main.querySelector('[data-act="extraExam"][data-id="perf-c"]').click();
    document.getElementById('extra-exam-min').value='1';
    document.querySelector('[data-act="extraExamStart"]').click();
    check(document.getElementById('extra-exam-clock').textContent==='1:00','Exam start failed');
    epoch+=30000;document.dispatchEvent(new Event('visibilitychange'));
    check(document.getElementById('extra-exam-clock').textContent==='0:30','Exam countdown failed');
    document.querySelector('[data-act="extraExamPause"]').click();
    epoch+=60000;document.dispatchEvent(new Event('visibilitychange'));
    check(document.getElementById('extra-exam-clock').textContent==='0:30','Paused exam advanced');
    document.querySelector('[data-act="extraExamPause"]').click();
    epoch+=30000;document.dispatchEvent(new Event('visibilitychange'));
    check(document.getElementById('extra-exam-clock').textContent==='0:00','Exam deadline failed');
    document.querySelector('[data-act="extraExamFinish"]').click();
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    report.exam_start_pause_deadline=true;
    if(np.radar){
     // Verify the live feature against the same staged day, without mutating tasks.
     const previousTasks=JSON.stringify(np.state.tasks);
     document.querySelector('[data-act="openRadar"]').click();
     check(document.getElementById('radar-result'),'Radar did not open');
     const expected=np.radar.findSlot(np.radar.calculate(np.state.tasks,np.nowMin(),np.state.settings.wake,np.bedtime(),np.state.settings.travel),30);
     check(expected,'Radar fixture has no free slot');
     check(document.querySelector('.radar-result-card b').textContent===np.fmt(expected.start)+'–'+np.fmt(expected.end),'Wrong radar slot');
     const sixty=document.querySelector('[data-act="radarMinutes"][data-n="60"]');
     sixty.click();
     check(sixty.getAttribute('aria-pressed')==='true','Radar duration did not update');
     check(!document.getElementById('radar-share-text').value.includes('Benchmark'),'Summary contains task titles');
     check(JSON.stringify(np.state.tasks)===previousTasks,'Radar changed tasks');
     epoch+=60000;tick(30000);
     check(document.getElementById('radar-result'),'Radar did not survive clock update');
     document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
     check(!document.getElementById('radar-result'),'Radar did not close');
     report.time_radar=true;
    }
    document.getElementById('who').click();
    const sel=document.getElementById('set-graphics');check(sel&&sel.options.length===3,'Missing graphics settings');
    sel.value='performance';sel.dispatchEvent(new Event('change',{bubbles:true}));
    check(np.state.settings.graphics==='performance','Graphics setting not saved');
    check(document.documentElement.dataset.quality==='performance','Performance not applied');
    const card=document.querySelector('.compact-task.glass');
    check(getComputedStyle(card).backdropFilter==='none','Performance still blurs cards');
    check(Array.from(document.querySelectorAll('.bg i')).every(e=>getComputedStyle(e).display==='none'),'Performance still paints animated blobs');
    report.performance_animated_background_layers=0;report.performance_card_blur=getComputedStyle(card).backdropFilter;
    sel.value='maximum';sel.dispatchEvent(new Event('change',{bubbles:true}));
    check(document.documentElement.dataset.quality==='maximum','Maximum not applied');
    report.maximum_card_blur=getComputedStyle(card).backdropFilter;
    sel.value='auto';sel.dispatchEvent(new Event('change',{bubbles:true}));
    check(np.state.settings.graphics==='auto','Auto not saved');
    report.graphics_modes=3;report.focus_pause_resume=true;report.now_card=true;
   }else{
    report.animated_background_layers=Array.from(document.querySelectorAll('.bg i')).filter(e=>getComputedStyle(e).animationName!=='none'&&getComputedStyle(e).display!=='none').length;
    report.card_blur=getComputedStyle(main.querySelector('.compact-task.glass')).backdropFilter;
   }
   output(report);
  }catch(e){output({error:String(e.message||e)});}
 });
})();
