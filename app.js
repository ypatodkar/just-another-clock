(() => {
'use strict';
const $ = id => document.getElementById(id);
const storageKey='just-clock-stopwatch-v1';
const formatKey='just-clock-format-v1';
let state;
try { state=JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch {}
state={elapsedMs:Math.max(0,Number(state?.elapsedMs)||0), startedAt: Number(state?.startedAt)||null, running:!!state?.running};
if(state.running && !state.startedAt) state.running=false;
let twelveHour=localStorage.getItem(formatKey)!=='24';
let view='clock', previousClock='', wakeLock=null;
const pad=x=>String(x).padStart(2,'0');
function elapsedMs(){return state.elapsedMs+(state.running?Math.max(0,Date.now()-state.startedAt):0);}
function formatted(ms,precision=false){
  const total=Math.floor(ms/1000), hours=Math.floor(total/3600), minutes=Math.floor(total/60)%60, seconds=total%60;
  const base=[hours,minutes,seconds].map(pad).join(':');
  return precision?base+'<span class="hundredths">.'+pad(Math.floor(ms%1000/10))+'</span>':base;
}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}
function digits(value){return value.split('').map((d,i)=>'<div class="digit" data-index="'+i+'"><div class="digit-upper"></div><div class="digit-lower"></div><div class="digit-value">'+d+'</div><div class="digit-line"></div></div>').join('');}
function makeGroup(value,old,group){return '<div class="flip-group" data-group="'+group+'">'+digits(value)+'</div>';}
function drawClock(){
  const now=new Date(), h=twelveHour?(now.getHours()%12||12):now.getHours();
  const values=[pad(h),pad(now.getMinutes())];
  const next=values.join(':'), clock=$('clock');
  if(next!==previousClock){
    const oldGroups=previousClock.split(':');
    if(!previousClock) clock.innerHTML=makeGroup(values[0],null,0)+'<div class="colon">:</div>'+makeGroup(values[1],null,1);
    else {
      for(let g=0;g<2;g++)for(let i=0;i<2;i++){
        const digit=clock.querySelector('[data-group="'+g+'"] [data-index="'+i+'"]');
        if(!digit)continue;
        const old=oldGroups[g]?.[i],current=values[g][i];
        if(old!==current){
          digit.querySelector('.digit-value').textContent=current;
          digit.classList.remove('flip');void digit.offsetWidth;digit.classList.add('flip');
        }
      }
    }
    previousClock=next;
  }
  $('ampm').textContent=twelveHour?(now.getHours()<12?'AM':'PM'):'24 HOUR';
}
function drawWatch(){
  const ms=elapsedMs(); $('elapsed').innerHTML=formatted(ms,true);$('miniTime').textContent=formatted(ms);
  $('miniStopwatch').classList.toggle('hidden', !state.running);
  $('miniStopwatch').setAttribute('aria-label','Stopwatch running: '+formatted(ms)+'. Open stopwatch.');
  $('startPause').textContent=state.running?'Pause':'Start';
  $('startPause').classList.toggle('is-paused',state.running);
}
async function acquireWakeLock(){
  if(document.visibilityState!=='visible'||!('wakeLock' in navigator)||wakeLock)return;
  try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}catch{}
}
function switchView(next){
  view=next;$('clockScreen').classList.toggle('active',next==='clock');$('stopwatchScreen').classList.toggle('active',next==='stopwatch');
  $('clockTab').classList.toggle('selected',next==='clock');$('stopwatchTab').classList.toggle('selected',next==='stopwatch');
  if(next==='clock')acquireWakeLock();drawWatch();
}
$('startPause').addEventListener('click',()=>{
  if(state.running){state.elapsedMs=elapsedMs();state.startedAt=null;state.running=false;}
  else {state.startedAt=Date.now();state.running=true;}
  save();drawWatch();
});
$('reset').addEventListener('click',()=>{state={elapsedMs:0,startedAt:null,running:false};save();drawWatch();});
$('clockTab').addEventListener('click',()=>switchView('clock'));
$('stopwatchTab').addEventListener('click',()=>switchView('stopwatch'));
$('miniStopwatch').addEventListener('click',()=>switchView('stopwatch'));
$('format').addEventListener('click',()=>{twelveHour=!twelveHour;localStorage.setItem(formatKey,twelveHour?'12':'24');$('format').textContent=twelveHour?'12H':'24H';previousClock='';drawClock();});
$('format').textContent=twelveHour?'12H':'24H';
$('fullscreen').addEventListener('click',async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify('Add to Home Screen for a fullscreen experience');}
 catch{notify('Use Add to Home Screen for fullscreen on iPad');}
 acquireWakeLock();
});
function notify(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800);}
let touchStart=null;
document.addEventListener('touchstart',e=>{if(e.touches.length===1)touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
document.addEventListener('touchend',e=>{if(!touchStart||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;touchStart=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.35)switchView(dx<0?'stopwatch':'clock');},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){drawClock();drawWatch();acquireWakeLock();}});
window.addEventListener('pageshow',()=>{drawClock();drawWatch();acquireWakeLock();});
drawClock();drawWatch();acquireWakeLock();
setInterval(()=>{drawClock();drawWatch();},50);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
})();