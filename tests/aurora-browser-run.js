(function(){
 if(!location.search.includes('audit='))return;
 let result={ok:false};try{
 const after=location.search.includes('after'),probe=window.__auroraProbe,main=document.getElementById('main');
 const clock=probe.timers.filter(t=>t.ms===30000);
 if(clock.length!==1||!main.querySelector('.studio-days')||!main.querySelector('.ring svg'))throw Error('Missing expected home screen');
 let mainRebuilds=0,ringReplacements=0,clockUpdates=0;
 const idleSecondTimers=probe.timers.filter(t=>t.ms===1000).length;
 for(let i=0;i<120;i++){
  const nav=main.querySelector('.beta-nav'),ring=main.querySelector('.ring svg'),clockText=main.querySelector('.studio-metric b').textContent;
  probe.advance(30000);clock[0].fn(...clock[0].args);
  if(nav!==main.querySelector('.beta-nav'))mainRebuilds++;
  if(ring!==main.querySelector('.ring svg'))ringReplacements++;
  if(clockText!==main.querySelector('.studio-metric b').textContent)clockUpdates++;
 }
 let qualityModesChecked=false;
 if(after){
  document.querySelector('#who').click();const field=document.querySelector('#graphics-quality');if(!field)throw Error('Graphics setting missing');
  for(const mode of ['performance','maximum','auto']){
   field.value=mode;field.dispatchEvent(new Event('change',{bubbles:true}));
   if(NP.state.settings.graphics!==mode)throw Error('Mode not saved');
   if(mode!=='auto'&&document.documentElement.dataset.graphics!==mode)throw Error('Mode not applied');
  }
  qualityModesChecked=true;
  const close=document.querySelector('[data-act="closeSheet"]');if(close)close.click();
 }
 if(clockUpdates!==60)throw Error('Clock did not update once per minute: '+clockUpdates);
 result={ok:true,stage:after?'after':'before',simulatedMinutes:60,clockTicks:120,mainRebuilds,ringReplacements,clockUpdates,idleSecondTimers,qualityModesChecked};
 }catch(e){result.error=String(e);}
 const out=document.createElement('pre');out.id='audit-result';out.hidden=true;out.textContent=JSON.stringify(result);document.body.appendChild(out);
})();