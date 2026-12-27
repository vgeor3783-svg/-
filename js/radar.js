/* Time Radar: pure, local projection. Never changes the planner or requests data. */
(function(w){
'use strict';
var NP=w.NP;
function minute(value,fallback){
  return Number.isFinite(value)?Math.max(0,Math.min(1440,Math.floor(value))):fallback;
}
function calculate(tasks,now,wake,bed,travel){
  now=minute(now,0);wake=minute(wake,420);bed=minute(bed,1380);travel=minute(travel,0);
  // Only today's awake interval; do not make promises about tomorrow.
  var start,end;
  if(bed>wake){start=Math.max(now,wake);end=bed;}
  else if(now<bed){start=now;end=bed;}
  else{start=Math.max(now,wake);end=1440;}
  if(start>=end)start=end;
  var work=[],overdue=0,done=0,total=0;
  (Array.isArray(tasks)?tasks:[]).forEach(function(t){
    if(!t||!Number.isFinite(t.start)||!Number.isFinite(t.end)||t.end<=t.start)return;
    total++;
    if(t.status==='done'){done++;return;}
    if(t.end<=now)overdue++;
    var a=Math.max(start,minute(t.start-(t.cat==='school'?travel:0),0)),b=Math.min(end,minute(t.end,0));
    if(a<b)work.push({start:a,end:b});
  });
  work.sort(function(a,b){return a.start-b.start||a.end-b.end;});
  var busy=[];
  work.forEach(function(block){var last=busy[busy.length-1];if(last&&block.start<=last.end)last.end=Math.max(last.end,block.end);else busy.push(block);});
  var gaps=[],segments=[],cursor=start,free=0;
  function gap(a,b){if(b<=a)return;gaps.push({start:a,end:b});segments.push({start:a,end:b,free:true});free+=b-a;}
  busy.forEach(function(block){gap(cursor,block.start);segments.push({start:block.start,end:block.end,free:false});cursor=block.end;});
  gap(cursor,end);
  return {start:start,end:end,free:free,busy:end-start-free,done:done,total:total,overdue:overdue,gaps:gaps,segments:segments,
    longest:gaps.reduce(function(m,g){return Math.max(m,g.end-g.start);},0)};
}
function findSlot(result,minutes){
  if([15,30,60].indexOf(minutes)<0)return null;
  var g=result.gaps.find(function(x){return x.end-x.start>=minutes;});
  return g?{start:g.start,end:g.start+minutes}:null;
}
NP.radar={calculate:calculate,findSlot:findSlot};
})(window);
