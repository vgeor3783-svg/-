(function(){
 const RealDate=Date;let clock=new RealDate(2026,11,25,10,0,0).getTime();
 function FakeDate(...args){if(!new.target)return new RealDate(clock).toString();return new RealDate(...(args.length?args:[clock]));}
 FakeDate.prototype=RealDate.prototype;Object.setPrototypeOf(FakeDate,RealDate);FakeDate.now=()=>clock;window.Date=FakeDate;
 const timers=[],native=window.setInterval.bind(window);
 window.setInterval=function(fn,ms,...args){if(ms===1000||ms===30000){timers.push({fn,ms,args});return 9000+timers.length;}return native(fn,ms,...args);};
 localStorage.clear();localStorage.setItem('np-legal-v1','2026-12-03-test');
 window.__auroraProbe={timers,advance(ms){clock+=ms;}};
})();