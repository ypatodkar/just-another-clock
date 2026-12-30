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
const themeKey='just-clock-theme-v1';
const themes=['midnight','paper','forest','ocean','amber'];
let theme=localStorage.getItem(themeKey)||'midnight';
if(!themes.includes(theme))theme='midnight';
const themeControl=$('themeControl'),themeTrigger=$('theme'),themeMenu=$('themeMenu');
const themeOptions=Array.from(themeMenu.querySelectorAll('[data-theme-option]'));
let themeOpen=false;
function applyTheme(){
  document.documentElement.dataset.theme=theme;
  const selected=themeOptions.find(option=>option.dataset.themeOption===theme);
  const name=selected.querySelector('span:nth-child(2)').textContent;
  $('themeName').textContent=name;
  themeTrigger.querySelector('.theme-dot').dataset.preview=theme;
  themeTrigger.setAttribute('aria-label','Color theme: '+name);
  themeOptions.forEach(option=>option.setAttribute('aria-selected',String(option.dataset.themeOption===theme)));
  document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}
function openTheme(index=themes.indexOf(theme)){
  themeOpen=true;themeMenu.hidden=false;themeTrigger.setAttribute('aria-expanded','true');
  themeOptions[index].focus();
}
function closeTheme(restoreFocus=false){
  if(!themeOpen)return;
  themeOpen=false;themeMenu.hidden=true;themeTrigger.setAttribute('aria-expanded','false');
  if(restoreFocus)themeTrigger.focus();
}
function chooseTheme(next){
  if(!themes.includes(next))return;
  theme=next;
  try{localStorage.setItem(themeKey,theme);}catch{}
  applyTheme();closeTheme(true);
}
themeTrigger.addEventListener('click',()=>themeOpen?closeTheme(true):openTheme());
themeTrigger.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openTheme();e.stopPropagation();}
});
themeOptions.forEach((option,index)=>{
  option.addEventListener('click',()=>chooseTheme(option.dataset.themeOption));
  option.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeTheme(true);return;}
    if(e.key==='Tab'){closeTheme(true);return;}
    let next=index;
    if(e.key==='ArrowDown')next=(index+1)%themeOptions.length;
    else if(e.key==='ArrowUp')next=(index+themeOptions.length-1)%themeOptions.length;
    else if(e.key==='Home')next=0;
    else if(e.key==='End')next=themeOptions.length-1;
    else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!==' '){
      const found=themes.findIndex(value=>value.startsWith(e.key.toLowerCase()));
      if(found<0)return;next=found;
    }else return;
    e.preventDefault();e.stopPropagation();themeOptions[next].focus();
  });
});
document.addEventListener('pointerdown',e=>{if(themeOpen&&!themeControl.contains(e.target))closeTheme();});
themeControl.addEventListener('focusout',e=>{if(themeOpen&&e.relatedTarget&&!themeControl.contains(e.relatedTarget))closeTheme();});
applyTheme();
let view='clock', previousClock='', previousWatch='', wakeLock=null;
const pad=x=>String(x).padStart(2,'0');
function elapsedMs(){return state.elapsedMs+(state.running?Math.max(0,Date.now()-state.startedAt):0);}
function formatted(ms){
  const total=Math.floor(ms/1000);
  return pad(Math.floor(total/60))+':'+pad(total%60);
}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}
function digits(value){
  return value.split('').map((d,i)=>'<div class="digit" data-index="'+i+'"><div class="digit-value">'+d+'</div><div class="digit-upper"><span>'+d+'</span></div><div class="digit-still"><span>'+d+'</span></div><div class="digit-lower"><span>'+d+'</span></div><div class="digit-line"></div></div>').join('');
}
function makeGroup(value,group){return '<div class="flip-group" data-group="'+group+'">'+digits(value)+'</div>';}
function drawFlip(container,next,previous,animate=true){
  if(next===previous)return next;
  const values=next.split(':'), oldGroups=previous.split(':');
  if(!previous||oldGroups.some((g,i)=>g.length!==values[i].length)){
    container.innerHTML=makeGroup(values[0],0)+'<div class="colon">:</div>'+makeGroup(values[1],1);
    container.style.setProperty('--count',values[0].length+values[1].length);
  } else for(let g=0;g<2;g++)for(let i=0;i<values[g].length;i++){
    const digit=container.querySelector('[data-group="'+g+'"] [data-index="'+i+'"]');
    const old=oldGroups[g][i],current=values[g][i];
    if(old===current)continue;
    digit.classList.remove('flip');
    digit.querySelector('.digit-value').textContent=current;
    digit.querySelector('.digit-upper span').textContent=old;
    digit.querySelector('.digit-lower span').textContent=current;
    digit.querySelector('.digit-still span').textContent=old;
    if(animate){void digit.offsetWidth;digit.classList.add('flip');}
  }
  container.setAttribute('aria-label',next);
  return next;
}
let previousDate='';
function drawClock(){
  const now=new Date(), h=twelveHour?(now.getHours()%12||12):now.getHours();
  const dateKey=now.toDateString();
  if(dateKey!==previousDate){$('today').textContent=now.toLocaleDateString(undefined,{weekday:'short',month:'long',day:'numeric'});previousDate=dateKey;}
  previousClock=drawFlip($('clock'),pad(h)+':'+pad(now.getMinutes()),previousClock,view==='clock');
  $('ampm').textContent=twelveHour?(now.getHours()<12?'AM':'PM'):'24-hour time';
}
function drawWatch(){
  const ms=elapsedMs(), time=formatted(ms);
  previousWatch=drawFlip($('elapsed'),time,previousWatch,view==='stopwatch');
  $('miniTime').textContent=time;
  $('miniStopwatch').classList.toggle('hidden', !state.running);
  $('miniStopwatch').setAttribute('aria-label','Stopwatch running: '+formatted(ms)+'. Open stopwatch.');
  $('startPause').textContent=state.running?'Pause':'Start';
  $('startPause').classList.toggle('is-paused',state.running);
}
async function acquireWakeLock(){
  if(document.visibilityState!=='visible'||!('wakeLock' in navigator)||wakeLock)return;
  try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}catch{}
}
function switchView(next,direction){
  if(view===next)return;
  view=next;
  for(const [id,name] of [['clockScreen','clock'],['stopwatchScreen','stopwatch']]){
    const screen=$(id);screen.classList.remove('enter-left','enter-right');screen.classList.toggle('active',next===name);
    if(next===name){void screen.offsetWidth;screen.classList.add(direction||(next==='stopwatch'?'enter-right':'enter-left'));}
  }
  for(const [id,name] of [['clockTab','clock'],['stopwatchTab','stopwatch']]){
    const tab=$(id), active=next===name;tab.classList.toggle('selected',active);tab.dataset.state=active?'active':'inactive';tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
  }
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
function toggleView(direction){switchView(view==='clock'?'stopwatch':'clock',direction);}
// Trackpads emit wheel events, not touch events. Accumulate a horizontal gesture
// and consume its momentum until the wheel stream has been idle.
let wheelDistance=0,wheelLocked=false,lastWheelAt=-Infinity;
document.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||themeOpen||e.target.closest?.('.theme-control,select,input,textarea,[contenteditable]'))return;
  const scale=e.deltaMode===1?16:e.deltaMode===2?window.innerWidth:1;
  const x=e.deltaX*scale,y=e.deltaY*scale;
  const now=performance.now();
  if(now-lastWheelAt>240){wheelDistance=0;wheelLocked=false;}
  if(wheelLocked){
    lastWheelAt=now;
    if(Math.abs(x)>Math.abs(y)&&e.cancelable)e.preventDefault();
    return;
  }
  if(Math.abs(x)<1||Math.abs(x)<Math.abs(y)*1.2){return;}
  lastWheelAt=now;
  if(e.cancelable)e.preventDefault();
  if(wheelDistance&&Math.sign(x)!==Math.sign(wheelDistance))wheelDistance=0;
  wheelDistance+=x;
  if(Math.abs(wheelDistance)>=60){
    wheelLocked=true;toggleView(wheelDistance>0?'enter-right':'enter-left');
  }
},{passive:false});
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||themeOpen||e.target.closest?.('.theme-control,select,input,textarea,[contenteditable]'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    const wasTab=e.target.getAttribute?.('role')==='tab';
    toggleView(e.key==='ArrowRight'?'enter-right':'enter-left');
    if(wasTab)$(view==='clock'?'clockTab':'stopwatchTab').focus();
  }
});
let touchStart=null;
document.addEventListener('touchstart',e=>{touchStart=!themeOpen&&!e.target.closest?.('.theme-control')&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
document.addEventListener('touchend',e=>{if(!touchStart||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;touchStart=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.35)toggleView(dx<0?'enter-right':'enter-left');},{passive:true});
document.addEventListener('touchcancel',()=>{touchStart=null;},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){drawClock();drawWatch();acquireWakeLock();}});
window.addEventListener('pageshow',()=>{drawClock();drawWatch();acquireWakeLock();});
drawClock();drawWatch();acquireWakeLock();
setInterval(()=>{drawClock();drawWatch();},100);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
})();