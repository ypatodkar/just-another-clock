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
const themeKey='just-clock-theme-v1', styleKey='just-clock-style-v1', zenKey='just-clock-zen-v1';
const themes=['auto','midnight','paper','forest','ocean','amber'],styles=['flip','matrix','glass','analog','nixie','word'];
function readPref(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
function writePref(key,value){try{localStorage.setItem(key,value);}catch{}}
let theme=readPref(themeKey,'midnight'),clockStyle=readPref(styleKey,'flip');
if(!themes.includes(theme))theme='midnight';
if(!styles.includes(clockStyle))clockStyle='flip';
let pickerOpen=null;
function makePicker({control,trigger,menu,optionAttr,values,getValue,onChoose}){
  const wrapper=$(control),button=$(trigger),list=$(menu),options=[...list.querySelectorAll('['+optionAttr+']')];
  function close(restore=false){if(pickerOpen!==api)return;pickerOpen=null;list.hidden=true;button.setAttribute('aria-expanded','false');if(restore)button.focus();}
  function open(){
    if(pickerOpen&&pickerOpen!==api)pickerOpen.close();
    pickerOpen=api;list.hidden=false;button.setAttribute('aria-expanded','true');options[Math.max(0,values.indexOf(getValue()))].focus();
  }
  function sync(value){options.forEach(option=>option.setAttribute('aria-selected',String(option.getAttribute(optionAttr)===value)));}
  const api={close,sync};button.addEventListener('click',()=>pickerOpen===api?close(true):open());
  button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();open();}});
  options.forEach((option,i)=>{
    option.addEventListener('click',()=>{onChoose(option.getAttribute(optionAttr));close(true);});
    option.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(e.key==='Tab'){close(true);return;}
      let next=i;
      if(e.key==='ArrowDown')next=(i+1)%options.length;
      else if(e.key==='ArrowUp')next=(i+options.length-1)%options.length;
      else if(e.key==='Home')next=0;
      else if(e.key==='End')next=options.length-1;
      else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!==' '){next=values.findIndex(v=>v.startsWith(e.key.toLowerCase()));if(next<0)return;}
      else return;
      e.preventDefault();e.stopPropagation();options[next].focus();
    });
  });
  document.addEventListener('pointerdown',e=>{if(pickerOpen===api&&!wrapper.contains(e.target))close();});
  wrapper.addEventListener('focusout',e=>{if(pickerOpen===api&&e.relatedTarget&&!wrapper.contains(e.relatedTarget))close();});
  return api;
}
const themePicker=makePicker({control:'themeControl',trigger:'theme',menu:'themeMenu',optionAttr:'data-theme-option',values:themes,getValue:()=>theme,onChoose:next=>{theme=next;writePref(themeKey,next);applyTheme();}});
const stylePicker=makePicker({control:'styleControl',trigger:'styleTrigger',menu:'styleMenu',optionAttr:'data-style-option',values:styles,getValue:()=>clockStyle,onChoose:next=>{clockStyle=next;writePref(styleKey,next);applyStyle();drawClock();}});
const styleLabels={flip:'Flip',matrix:'Dot matrix',glass:'Glass',analog:'Analog',nixie:'Nixie',word:'Words'};
function effectiveTheme(now=new Date()){return theme==='auto'?(now.getHours()>=6&&now.getHours()<18?'paper':'midnight'):theme;}
function applyTheme(){
  const effective=effectiveTheme();document.documentElement.dataset.theme=effective;
  const name=theme==='auto'?'Auto':theme[0].toUpperCase()+theme.slice(1);
  $('themeName').textContent=name;$('theme').querySelector('.theme-dot').dataset.preview=theme;
  $('theme').setAttribute('aria-label','Color theme: '+name);themePicker.sync(theme);
  document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}
function applyStyle(){
  $('clockWrap').dataset.clockStyle=clockStyle;
  $('clock').hidden=clockStyle==='analog'||clockStyle==='word';
  $('analogClock').hidden=clockStyle!=='analog';$('wordClock').hidden=clockStyle!=='word';
  $('styleName').textContent=styleLabels[clockStyle];$('styleTrigger').setAttribute('aria-label','Clock style: '+styleLabels[clockStyle]);stylePicker.sync(clockStyle);
  $('clock').querySelectorAll('.flip').forEach(tile=>tile.classList.remove('flip'));
}
applyTheme();applyStyle();
let view='clock', previousClock='', previousWatch='', wakeLock=null;
const pad=x=>String(x).padStart(2,'0');
function elapsedMs(){return state.elapsedMs+(state.running?Math.max(0,Date.now()-state.startedAt):0);}
function formatted(ms){
  const total=Math.floor(Math.max(0,ms)/1000),hours=Math.floor(total/3600),minutes=Math.floor(total/60)%60;
  return (hours?pad(hours)+':':'')+pad(minutes)+':'+pad(total%60);
}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}
function digits(value){
  return value.split('').map((d,i)=>'<div class="digit" data-index="'+i+'"><div class="digit-value">'+d+'</div><div class="digit-upper"><span>'+d+'</span></div><div class="digit-still"><span>'+d+'</span></div><div class="digit-lower"><span>'+d+'</span></div><div class="digit-line"></div></div>').join('');
}
function makeGroup(value,group){return '<div class="flip-group" data-group="'+group+'">'+digits(value)+'</div>';}
function drawFlip(container,next,previous,animate=true){
  if(next===previous)return next;
  const values=next.split(':'), oldGroups=previous.split(':');
  if(!previous||oldGroups.length!==values.length||oldGroups.some((g,i)=>g.length!==values[i].length)){
    container.innerHTML=values.map((value,i)=>makeGroup(value,i)).join('<div class="colon">:</div>');
    container.style.setProperty('--count',values.reduce((sum,g)=>sum+g.length,0));container.dataset.groups=String(values.length);
  } else for(let g=0;g<values.length;g++)for(let i=0;i<values[g].length;i++){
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
const smallWords=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
function numberWords(n){return n<20?smallWords[n]:['','','twenty','thirty','forty','fifty'][Math.floor(n/10)]+(n%10?' '+smallWords[n%10]:'');}
function wordTime(h,m){return numberWords(h)+(m===0?' o’clock':m<10?' oh '+numberWords(m):' '+numberWords(m));}
let previousDate='';
function drawClock(){
  const now=new Date(), h=twelveHour?(now.getHours()%12||12):now.getHours();
  const dateKey=now.toDateString();
  if(dateKey!==previousDate){$('today').textContent=now.toLocaleDateString(undefined,{weekday:'short',month:'long',day:'numeric'});previousDate=dateKey;}
  if(theme==='auto'&&document.documentElement.dataset.theme!==effectiveTheme(now))applyTheme();
  const current=pad(h)+':'+pad(now.getMinutes());
  previousClock=drawFlip($('clock'),current,previousClock,view==='clock'&&clockStyle==='flip');
  if(clockStyle==='analog'){
    const mins=now.getMinutes(),secs=now.getSeconds();const face=$('analogClock');
    face.style.setProperty('--hour-angle',(now.getHours()%12*30+mins*.5)+'deg');face.style.setProperty('--minute-angle',(mins*6+secs*.1)+'deg');face.style.setProperty('--second-angle',(secs*6)+'deg');face.setAttribute('aria-label',current);
  }else if(clockStyle==='word'){
    const word=wordTime(twelveHour?(now.getHours()%12||12):now.getHours(),now.getMinutes());if($('wordClock').textContent!==word)$('wordClock').textContent=word;$('wordClock').setAttribute('aria-label',current+(twelveHour?(now.getHours()<12?' AM':' PM'):''));
  }
  $('ampm').textContent=twelveHour?(now.getHours()<12?'AM':'PM'):'24-hour time';
}
function drawWatch(){
  const ms=elapsedMs(), time=formatted(ms);
  previousWatch=drawFlip($('elapsed'),time,previousWatch,view==='stopwatch');
  $('miniTime').textContent=time;
  $('watchUnits').textContent=ms>=3600000?'Hours · Minutes · Seconds':'Minutes · Seconds';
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
  clearPreview();
  if(view===next)return;
  view=next;revealChrome();
  for(const [id,name] of [['clockScreen','clock'],['stopwatchScreen','stopwatch'],['focusScreen','focus']]){
    const screen=$(id);screen.classList.remove('enter-left','enter-right');screen.classList.toggle('active',next===name);
    if(next===name){void screen.offsetWidth;screen.classList.add(direction||(next==='stopwatch'?'enter-right':'enter-left'));}
  }
  for(const [id,name] of [['clockTab','clock'],['stopwatchTab','stopwatch'],['focusTab','focus']]){
    const tab=$(id), active=next===name;tab.classList.toggle('selected',active);tab.dataset.state=active?'active':'inactive';tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
  }
  acquireWakeLock();drawWatch();drawFocus();
}
$('startPause').addEventListener('click',()=>{
  if(state.running){state.elapsedMs=elapsedMs();state.startedAt=null;state.running=false;}
  else {state.startedAt=Date.now();state.running=true;}
  save();drawWatch();
});
$('reset').addEventListener('click',()=>{state={elapsedMs:0,startedAt:null,running:false};save();drawWatch();});
$('clockTab').addEventListener('click',()=>switchView('clock'));
$('stopwatchTab').addEventListener('click',()=>switchView('stopwatch'));
$('focusTab').addEventListener('click',()=>switchView('focus'));
$('miniStopwatch').addEventListener('click',()=>switchView('stopwatch'));
$('format').addEventListener('click',()=>{twelveHour=!twelveHour;localStorage.setItem(formatKey,twelveHour?'12':'24');$('format').textContent=twelveHour?'12H':'24H';previousClock='';drawClock();});
$('format').textContent=twelveHour?'12H':'24H';
$('fullscreen').addEventListener('click',async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify('Add to Home Screen for a fullscreen experience');}
 catch{notify('Use Add to Home Screen for fullscreen on iPad');}
 acquireWakeLock();
});
function notify(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800);}
// Focus mode: timestamps survive suspension/reload; only completed focus sessions count.
const focusKey='just-clock-focus-v1';
const safeNumber=(value,min,max,fallback)=>{const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;};
let focus={phase:'focus',focusMinutes:25,breakMinutes:5,remaining:1500000,deadline:null,history:[]};
try{
  const saved=JSON.parse(localStorage.getItem(focusKey)||'null');
  if(saved){
    focus={...focus,phase:saved.phase==='break'?'break':'focus',focusMinutes:safeNumber(saved.focusMinutes,1,120,25),breakMinutes:safeNumber(saved.breakMinutes,1,60,5),remaining:safeNumber(saved.remaining,0,7200000,1500000),deadline:Number.isFinite(saved.deadline)?saved.deadline:null,history:Array.isArray(saved.history)?saved.history.filter(x=>typeof x.day==='string'&&Number.isFinite(x.minutes)&&x.minutes>0).slice(-3650):[]};
  }
}catch{}
const dayKey=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
function saveFocus(){writePref(focusKey,JSON.stringify(focus));}
function durationFor(phase=focus.phase){return (phase==='focus'?focus.focusMinutes:focus.breakMinutes)*60000;}
function remainingFocus(now=Date.now()){return focus.deadline!==null?Math.max(0,focus.deadline-now):focus.remaining;}
let previousFocus='',statsSignature='';
function drawStats(){
  const now=new Date(),today=dayKey(now),sig=today+'|'+focus.history.length+'|'+JSON.stringify(focus.history.slice(-1));
  if(sig===statsSignature)return;statsSignature=sig;
  const days=Array.from({length:7},(_,i)=>{const d=new Date(now);d.setDate(d.getDate()-6+i);const key=dayKey(d),items=focus.history.filter(x=>x.day===key);return{key,minutes:items.reduce((n,x)=>n+x.minutes,0),count:items.length,label:d.toLocaleDateString(undefined,{weekday:'narrow'})};});
  const current=days[6],max=Math.max(1,...days.map(x=>x.minutes));
  $('focusToday').textContent=current.minutes>=60?Math.floor(current.minutes/60)+'h '+current.minutes%60+'m':current.minutes+' min';
  $('focusSessions').textContent=current.count+' session'+(current.count===1?'':'s');
  $('focusChart').innerHTML=days.map((d,i)=>'<div class="focus-day" title="'+d.key+': '+d.minutes+' min" aria-label="'+d.key+': '+d.minutes+' minutes"><span class="focus-bar-track"><i style="--bar:'+Math.max(d.minutes?10:3,d.minutes/max*100)+'%"></i></span><span class="'+(i===6?'current':'')+'">'+d.label+'</span></div>').join('');
}
function completeFocus(){
  const endedAt=focus.deadline;
  if(focus.phase==='focus')focus.history.push({day:dayKey(new Date(endedAt)),minutes:focus.focusMinutes});
  focus.phase=focus.phase==='focus'?'break':'focus';focus.deadline=null;focus.remaining=durationFor();saveFocus();
  notify(focus.phase==='break'?'Focus complete. Time for a break.':'Break complete. Ready to focus.');
}
function drawFocus(){
  if(focus.deadline!==null&&focus.deadline<=Date.now())completeFocus();
  const time=formatted(Math.ceil(remainingFocus()/1000)*1000);
  previousFocus=drawFlip($('focusDigits'),time,previousFocus,view==='focus');
  $('focusPhase').textContent=focus.phase==='focus'?'Focus':'Break';
  $('focusStatus').textContent=focus.deadline!==null?'Running':focus.remaining!==durationFor()?'Paused':'Ready';
  $('focusStart').textContent=focus.deadline!==null?'Pause':focus.remaining!==durationFor()?'Resume':(focus.phase==='focus'?'Start focus':'Start break');
  $('focusStart').classList.toggle('is-paused',focus.deadline!==null);
  const editable=focus.deadline===null&&focus.remaining===durationFor();
  $('focusLength').disabled=!editable;$('breakLength').disabled=!editable;
  drawStats();
}
$('focusLength').value=focus.focusMinutes;$('breakLength').value=focus.breakMinutes;
for(const [id,key,min,max] of [['focusLength','focusMinutes',1,120],['breakLength','breakMinutes',1,60]]){
  $(id).addEventListener('change',()=>{if(focus.deadline!==null||focus.remaining!==durationFor()){$(id).value=focus[key];return;}focus[key]=safeNumber($(id).value,min,max,focus[key]);$(id).value=focus[key];focus.remaining=durationFor();saveFocus();drawFocus();});
}
$('focusStart').addEventListener('click',()=>{if(focus.deadline!==null){focus.remaining=remainingFocus();focus.deadline=null;}else{focus.deadline=Date.now()+focus.remaining;}saveFocus();drawFocus();});
$('focusReset').addEventListener('click',()=>{focus.deadline=null;focus.remaining=durationFor();saveFocus();drawFocus();});
$('focusSkip').addEventListener('click',()=>{focus.phase=focus.phase==='focus'?'break':'focus';focus.deadline=null;focus.remaining=durationFor();saveFocus();drawFocus();});
// Zen mode is opt-in and never hides the running mini stopwatch. Tap/move/keyboard to reveal.
let zen=readPref(zenKey,'false')==='true',chromeTimer;
function revealChrome(){
  clearTimeout(chromeTimer);$('app').classList.remove('chrome-hidden');$('revealControls').hidden=true;
  if(!zen)return;
  chromeTimer=setTimeout(()=>{if(pickerOpen||document.activeElement?.matches('input,textarea')){revealChrome();return;}if(view==='focus'||(view==='stopwatch'&&!state.running))return;$('app').classList.add('chrome-hidden');$('revealControls').hidden=false;},5000);
}
function syncZen(){$('zen').setAttribute('aria-pressed',String(zen));revealChrome();}
$('zen').addEventListener('click',()=>{zen=!zen;writePref(zenKey,String(zen));syncZen();});
$('revealControls').addEventListener('click',revealChrome);
document.addEventListener('pointermove',revealChrome,{passive:true});
document.addEventListener('pointerdown',revealChrome,{passive:true});
document.addEventListener('keydown',revealChrome);
document.addEventListener('focusin',revealChrome);
syncZen();
// Swipe follows the finger; clock and stopwatch remain the swipe pair.
let preview=null;
function alternateView(){return view==='clock'?'stopwatch':'clock';}
function clearPreview(){
  if(!preview)return;
  for(const id of [preview.current,preview.next]){
    const screen=$(id);screen.classList.remove('dragging','drag-preview');screen.style.removeProperty('--drag-x');screen.style.removeProperty('--drag-rotate');screen.style.removeProperty('--drag-opacity');screen.removeAttribute('aria-hidden');
  }
  preview=null;
}
function screenId(name){return {clock:'clockScreen',stopwatch:'stopwatchScreen',focus:'focusScreen'}[name];}
function showPreview(dx){
  if(Math.abs(dx)<3){clearPreview();return;}
  const current=screenId(view),next=screenId(alternateView()),width=Math.max(1,$('app').clientWidth),direction=Math.sign(dx);
  if(!preview||preview.current!==current||preview.next!==next){clearPreview();preview={current,next};}
  const progress=Math.min(.42,Math.abs(dx)/width),shift=direction*progress*width;
  const from=$(current),to=$(next);
  from.classList.remove('enter-left','enter-right');from.classList.add('dragging');to.classList.add('dragging','drag-preview');to.setAttribute('aria-hidden','true');
  from.style.setProperty('--drag-x',shift+'px');from.style.setProperty('--drag-rotate',direction*progress*35+'deg');from.style.setProperty('--drag-opacity',String(1-progress*.55));
  to.style.setProperty('--drag-x',(shift-direction*width*.68)+'px');to.style.setProperty('--drag-rotate',-direction*12+'deg');to.style.setProperty('--drag-opacity',String(Math.min(1,progress*2.5)));
}

function toggleView(direction){switchView(alternateView(),direction);}
// Trackpads emit wheel events, not touch events. Accumulate a horizontal gesture
// and consume its momentum until the wheel stream has been idle.
let wheelDistance=0,wheelLocked=false,lastWheelAt=-Infinity,wheelReset;
document.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||pickerOpen||e.target.closest?.('.theme-control,select,input,textarea,[contenteditable]'))return;
  const scale=e.deltaMode===1?16:e.deltaMode===2?window.innerWidth:1;
  const x=e.deltaX*scale,y=e.deltaY*scale;
  const now=performance.now();
  if(now-lastWheelAt>240){wheelDistance=0;wheelLocked=false;clearPreview();}
  if(wheelLocked){
    lastWheelAt=now;clearTimeout(wheelReset);wheelReset=setTimeout(()=>{wheelDistance=0;wheelLocked=false;clearPreview();},260);
    if(Math.abs(x)>Math.abs(y)&&e.cancelable)e.preventDefault();
    return;
  }
  if(Math.abs(x)<1||Math.abs(x)<Math.abs(y)*1.2){return;}
  lastWheelAt=now;
  if(e.cancelable)e.preventDefault();
  if(wheelDistance&&Math.sign(x)!==Math.sign(wheelDistance))wheelDistance=0;
  wheelDistance+=x;revealChrome();showPreview(-wheelDistance*2.5);
  clearTimeout(wheelReset);wheelReset=setTimeout(()=>{wheelDistance=0;wheelLocked=false;clearPreview();},260);
  if(Math.abs(wheelDistance)>=60){
    wheelLocked=true;toggleView(wheelDistance>0?'enter-right':'enter-left');
  }
},{passive:false});
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||pickerOpen||e.target.closest?.('.theme-control,select,input,textarea,[contenteditable]'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    const wasTab=e.target.getAttribute?.('role')==='tab';
    toggleView(e.key==='ArrowRight'?'enter-right':'enter-left');
    if(wasTab)$({clock:'clockTab',stopwatch:'stopwatchTab',focus:'focusTab'}[view]).focus();
  }
});
let touchStart=null;
document.addEventListener('touchstart',e=>{clearPreview();touchStart=!pickerOpen&&!e.target.closest?.('button,input,.theme-control,.focus-settings')&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
document.addEventListener('touchmove',e=>{if(!touchStart||e.touches.length!==1){clearPreview();return;}const dx=e.touches[0].clientX-touchStart.x,dy=e.touches[0].clientY-touchStart.y;if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.25){showPreview(dx);if(e.cancelable)e.preventDefault();}else clearPreview();},{passive:false});
document.addEventListener('touchend',e=>{if(!touchStart||!e.changedTouches.length){clearPreview();return;}const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;touchStart=null;clearPreview();if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.35)toggleView(dx<0?'enter-right':'enter-left');},{passive:true});
document.addEventListener('touchcancel',()=>{touchStart=null;clearPreview();},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){drawClock();drawWatch();drawFocus();acquireWakeLock();}});
window.addEventListener('pageshow',()=>{drawClock();drawWatch();drawFocus();acquireWakeLock();});
drawClock();drawWatch();drawFocus();acquireWakeLock();
setInterval(()=>{drawClock();drawWatch();drawFocus();},100);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
})();