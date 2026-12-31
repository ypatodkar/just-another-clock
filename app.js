(() => {
'use strict';
const $ = id => document.getElementById(id);
const storageKey='just-clock-stopwatch-v1';
const formatKey='just-clock-format-v1';
let state;
try { state=JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch {}
const oldState=state;
const eventTypes=['start','resume','pause','reset'];
state={elapsedMs:Math.max(0,Number(oldState?.elapsedMs)||0), startedAt: Number(oldState?.startedAt)||null, running:!!oldState?.running,
  history:Array.isArray(oldState?.history)?oldState.history.filter(e=>e&&eventTypes.includes(e.type)&&Number.isFinite(e.at)&&e.at>0&&Number.isFinite(e.elapsedMs)&&e.elapsedMs>=0):[]};

if(state.running && !state.startedAt) state.running=false;
// A pre-update running session has an actual stored start time; older paused
// sessions do not, so do not invent timestamps for them.
if(!Array.isArray(oldState?.history)&&state.running){
  state.history.push({type:state.elapsedMs?'resume':'start',at:state.startedAt,elapsedMs:state.elapsedMs});
  try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}
}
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
const stylePicker=makePicker({control:'styleControl',trigger:'styleTrigger',menu:'styleMenu',optionAttr:'data-style-option',values:styles,getValue:()=>clockStyle,onChoose:next=>{clockStyle=next;writePref(styleKey,next);applyStyle();drawClock();drawWatch();}});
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
  for(const [wrap,digits,analog,words] of [['clockWrap','clock','analogClock','wordClock'],['watchWrap','elapsed','analogWatch','wordWatch']]){
    $(wrap).dataset.clockStyle=clockStyle;
    $(digits).hidden=clockStyle==='analog'||clockStyle==='word';
    $(analog).hidden=clockStyle!=='analog';$(words).hidden=clockStyle!=='word';
    $(digits).querySelectorAll('.flip').forEach(tile=>tile.classList.remove('flip'));
  }
  $('styleName').textContent=styleLabels[clockStyle];$('styleTrigger').setAttribute('aria-label','Clock style: '+styleLabels[clockStyle]);stylePicker.sync(clockStyle);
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
function numberWords(n){
  if(n<20)return smallWords[n];
  if(n<100)return ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'][Math.floor(n/10)]+(n%10?' '+smallWords[n%10]:'');
  if(n<1000)return smallWords[Math.floor(n/100)]+' hundred'+(n%100?' '+numberWords(n%100):'');
  return String(n);
}
function durationWords(total){
  const hours=Math.floor(total/3600),mins=Math.floor(total/60)%60,secs=total%60;
  const parts=[];if(hours)parts.push(numberWords(hours)+' hour'+(hours===1?'':'s'));
  if(mins||hours)parts.push(numberWords(mins)+' minute'+(mins===1?'':'s'));
  parts.push(numberWords(secs)+' second'+(secs===1?'':'s'));
  return parts;
}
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
  previousWatch=drawFlip($('elapsed'),time,previousWatch,view==='stopwatch'&&clockStyle==='flip');
  const total=Math.floor(ms/1000),h=Math.floor(total/3600),m=Math.floor(total/60)%60,s=total%60;
  if(clockStyle==='analog'){
    const face=$('analogWatch');
    face.style.setProperty('--hour-angle',(h%12*30+m*.5)+'deg');
    face.style.setProperty('--minute-angle',(m*6+s*.1)+'deg');
    face.style.setProperty('--second-angle',(s*6)+'deg');
    face.setAttribute('aria-label','Elapsed time '+time);
  }else if(clockStyle==='word'){
    const words=durationWords(total),word=words.join(', ');
    if($('wordWatch').dataset.value!==word){
      $('wordWatch').dataset.value=word;
      $('wordWatch').replaceChildren(...words.map(part=>{const line=document.createElement('span');line.textContent=part;return line;}));
    }
    $('wordWatch').setAttribute('aria-label','Elapsed time '+time);
  }
  $('miniTime').textContent=time;
  $('watchUnits').textContent=clockStyle==='analog'||clockStyle==='word'?time:(ms>=3600000?'Hours · Minutes · Seconds':'Minutes · Seconds');
  $('miniStopwatch').classList.toggle('hidden', !state.running);
  $('miniStopwatch').setAttribute('aria-label','Stopwatch running: '+formatted(ms)+'. Open stopwatch.');
  $('startPause').textContent=state.running?'Pause':'Start';
  $('startPause').classList.toggle('is-paused',state.running);
}
async function acquireWakeLock(){
  if(document.visibilityState!=='visible'||!('wakeLock' in navigator)||wakeLock)return;
  try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}catch{}
}
function syncView(next){
  view=next;revealChrome();
  for(const name of ['clock','stopwatch']){
    const screen=$(screenId(name)),tab=$(name+'Tab'),active=next===name;
    screen.classList.toggle('active',active);
    screen.toggleAttribute('inert',!active);
    if(active)screen.removeAttribute('aria-hidden');else screen.setAttribute('aria-hidden','true');
    tab.classList.toggle('selected',active);tab.dataset.state=active?'active':'inactive';tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
  }
  acquireWakeLock();drawWatch();
}
function switchView(next,direction){
  if(next===view)return;
  if(reducedMotion.matches){finishMotion();syncView(next);return;}
  if(motion){
    // Reversing during settlement reuses the exact current visual position.
    settleMotion(next===motion.to);return;
  }
  beginMotion(direction?(direction==='enter-right'?-1:1):(next==='stopwatch'?-1:1));
  settleMotion(true);
}
// Store the event and the stopwatch state in one localStorage write.
function recordEvent(type,at,elapsed){state.history.push({type,at,elapsedMs:Math.max(0,elapsed)});}
function toggleStopwatch(at=Date.now()){
  if(state.running){
    state.elapsedMs+=Math.max(0,at-state.startedAt);
    state.startedAt=null;state.running=false;
    recordEvent('pause',at,state.elapsedMs);
  }else{
    const last=state.history[state.history.length-1];
    const resume=state.elapsedMs>0||last?.type==='pause';
    recordEvent(resume?'resume':'start',at,state.elapsedMs);
    state.startedAt=at;state.running=true;
  }
  save();drawWatch();
}
function resetStopwatch(at=Date.now()){
  const elapsed=state.elapsedMs+(state.running?Math.max(0,at-state.startedAt):0);
  const last=state.history[state.history.length-1];
  if(state.running||elapsed>0||last?.type==='pause')recordEvent('reset',at,elapsed);
  state.elapsedMs=0;state.startedAt=null;state.running=false;
  save();drawWatch();
}
$('startPause').addEventListener('click',()=>toggleStopwatch());
$('reset').addEventListener('click',()=>resetStopwatch());
const historyDialog=$('historyDialog');
function renderHistory(){
  const labels={start:'Started',resume:'Resumed',pause:'Paused',reset:'Reset'};
  const dateFormat=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'});
  const timeFormat=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit',hour12:twelveHour});
  const list=$('historyList'),empty=$('historyEmpty');
  empty.hidden=state.history.length>0;list.hidden=!state.history.length;$('historyColumns').hidden=!state.history.length;
  const fragment=document.createDocumentFragment();
  for(let i=state.history.length-1;i>=0;i--){
    const event=state.history[i],date=new Date(event.at);
    const row=document.createElement('li');row.className='history-row';row.dataset.event=event.type;
    const action=document.createElement('span');action.className='history-event';
    const dot=document.createElement('span');dot.className='history-dot';dot.setAttribute('aria-hidden','true');
    action.append(dot,labels[event.type]);
    const stamp=document.createElement('time');stamp.className='history-time';stamp.dateTime=date.toISOString();
    const time=document.createElement('span');time.textContent=timeFormat.format(date);
    const day=document.createElement('span');day.className='history-date';day.textContent=dateFormat.format(date);
    stamp.append(time,day);
    const duration=document.createElement('span');duration.className='history-elapsed';duration.textContent=formatted(event.elapsedMs);
    duration.setAttribute('aria-label','Elapsed '+formatted(event.elapsedMs));
    row.append(action,stamp,duration);fragment.append(row);
  }
  list.replaceChildren(fragment);$('historyCount').textContent=state.history.length+' '+(state.history.length===1?'event':'events');
  $('historyScroll').scrollTop=0;
}
$('historyButton').addEventListener('click',()=>{renderHistory();historyDialog.showModal();revealChrome();});
$('historyClose').addEventListener('click',()=>historyDialog.close());
historyDialog.addEventListener('close',revealChrome);
historyDialog.addEventListener('click',e=>{if(e.target===historyDialog){
  const r=historyDialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)historyDialog.close();
}});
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
// Zen mode is opt-in and never hides the running mini stopwatch. Tap/move/keyboard to reveal.
let zen=readPref(zenKey,'false')==='true',chromeTimer;
function revealChrome(){
  clearTimeout(chromeTimer);$('app').classList.remove('chrome-hidden');$('revealControls').hidden=true;
  if(!zen)return;
  chromeTimer=setTimeout(()=>{if(pickerOpen||historyDialog.open||document.activeElement?.matches('input,textarea')){revealChrome();return;}if(view==='stopwatch'&&!state.running)return;$('app').classList.add('chrome-hidden');$('revealControls').hidden=false;},5000);
}
function syncZen(){$('zen').setAttribute('aria-pressed',String(zen));revealChrome();}
$('zen').addEventListener('click',()=>{zen=!zen;writePref(zenKey,String(zen));syncZen();});
$('revealControls').addEventListener('click',revealChrome);
document.addEventListener('pointermove',revealChrome,{passive:true});
document.addEventListener('pointerdown',revealChrome,{passive:true});
document.addEventListener('keydown',revealChrome);
document.addEventListener('focusin',revealChrome);
syncZen();
// One continuous animation for touch, trackpad, keyboard and button navigation.
// Only compositor-friendly transforms and opacity change during motion.
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let motion=null, motionFrame=0;
function alternateView(){return view==='clock'?'stopwatch':'clock';}
function screenId(name){return {clock:'clockScreen',stopwatch:'stopwatchScreen'}[name];}
function finishMotion(){
  cancelAnimationFrame(motionFrame);motionFrame=0;
  if(!motion)return;
  for(const name of [motion.from,motion.to]){
    const panel=$(screenId(name));
    panel.classList.remove('motion-panel');
    panel.style.removeProperty('--motion-x');
    panel.style.removeProperty('--motion-rotation');
    panel.style.removeProperty('--motion-opacity');
    panel.style.removeProperty('--motion-scale');
  }
  motion=null;
}
function beginMotion(direction){
  const width=Math.max(1,$(screenId(view)).clientWidth);
  motion={from:view,to:alternateView(),direction,travel:width*.84,progress:0,settling:false};
  for(const name of [motion.from,motion.to]){
    const panel=$(screenId(name));panel.classList.add('motion-panel');
    if(name!==view){panel.setAttribute('inert','');panel.setAttribute('aria-hidden','true');}
  }
  drawClock();drawWatch();
  renderMotion(0);
}
function renderMotion(progress){
  if(!motion)return;
  const p=Math.min(1,Math.max(0,progress)),d=motion.direction,w=motion.travel;
  motion.progress=p;
  const paint=(name,x,rotation,opacity,scale)=>{
    const panel=$(screenId(name));
    panel.style.setProperty('--motion-x',x+'px');
    panel.style.setProperty('--motion-rotation',rotation+'deg');
    panel.style.setProperty('--motion-opacity',String(opacity));
    panel.style.setProperty('--motion-scale',String(scale));
  };
  paint(motion.from,d*p*w,d*p*11,1-p,1-.045*p);
  paint(motion.to,-d*(1-p)*w,-d*(1-p)*11,p,1-.045*(1-p));
}
function previewMotion(dx){
  if(reducedMotion.matches||motion?.settling)return;
  if(Math.abs(dx)<2){if(motion)renderMotion(0);return;}
  const direction=Math.sign(dx);
  if(!motion)beginMotion(direction);
  else if(motion.direction!==direction){finishMotion();beginMotion(direction);}
  const current=motion;
  current.pending=Math.min(1,Math.abs(dx)/current.travel);
  if(!motionFrame)motionFrame=requestAnimationFrame(()=>{
    motionFrame=0;if(motion===current&&!current.settling)renderMotion(current.pending);
  });
}
function settleMotion(commit,velocity=0){
  if(!motion)return;
  const current=motion;
  cancelAnimationFrame(motionFrame);motionFrame=0;
  if(!current.settling&&current.pending!==undefined)renderMotion(current.pending);
  current.settling=true;
  const target=commit?1:0,from=current.progress;
  const next=commit?current.to:current.from;
  if(view!==next)syncView(next);
  if(reducedMotion.matches||Math.abs(target-from)<.001){finishMotion();return;}
  const distance=Math.abs(target-from);
  // A short flick settles briskly; a slow or canceled drag eases to rest.
  const duration=Math.min(390,Math.max(150,160+distance*225-Math.min(90,Math.abs(velocity)*55)));
  const start=performance.now();
  const tick=now=>{
    if(motion!==current)return;
    const t=Math.min(1,Math.max(0,(now-start)/duration));
    const eased=1-Math.pow(1-t,3);
    renderMotion(from+(target-from)*eased);
    if(t<1)motionFrame=requestAnimationFrame(tick);else finishMotion();
  };
  motionFrame=requestAnimationFrame(tick);
}
function toggleView(direction){switchView(alternateView(),direction);}
reducedMotion.addEventListener?.('change',()=>{if(reducedMotion.matches)finishMotion();});
// Trackpads emit wheel events. Lock until the entire momentum stream ends.
let wheelDistance=0,wheelLocked=false,lastWheelAt=-Infinity,wheelReset;
function endWheel(){
  if(!wheelLocked&&motion&&!motion.settling)settleMotion(false);
  wheelDistance=0;wheelLocked=false;
}
document.addEventListener('wheel',e=>{
  if(historyDialog.open||e.ctrlKey||e.metaKey||pickerOpen||e.target.closest?.('.theme-control,select,input,textarea,[contenteditable]'))return;
  const scale=e.deltaMode===1?16:e.deltaMode===2?window.innerWidth:1;
  const x=e.deltaX*scale,y=e.deltaY*scale,now=performance.now();
  if(now-lastWheelAt>260)endWheel();
  if(wheelLocked){
    lastWheelAt=now;clearTimeout(wheelReset);wheelReset=setTimeout(endWheel,260);
    if(Math.abs(x)>Math.abs(y)&&e.cancelable)e.preventDefault();
    return;
  }
  if(Math.abs(x)<1||Math.abs(x)<Math.abs(y)*1.2)return;
  if(e.cancelable)e.preventDefault();
  // Ignore new gestures during the brief settling animation.
  if(motion?.settling){wheelLocked=true;lastWheelAt=now;clearTimeout(wheelReset);wheelReset=setTimeout(endWheel,260);return;}
  lastWheelAt=now;wheelDistance+=x;revealChrome();previewMotion(-wheelDistance*2.5);
  clearTimeout(wheelReset);wheelReset=setTimeout(endWheel,260);
  if(Math.abs(wheelDistance)>=60){
    wheelLocked=true;
    if(motion)settleMotion(true,Math.abs(x)/16);else toggleView(wheelDistance>0?'enter-right':'enter-left');
  }
},{passive:false});
document.addEventListener('keydown',e=>{
  if(historyDialog.open||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||pickerOpen||e.target.closest?.('.theme-control,select,input,textarea,[contenteditable]'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    const wasTab=e.target.getAttribute?.('role')==='tab';
    toggleView(e.key==='ArrowRight'?'enter-right':'enter-left');
    if(wasTab)$(view+'Tab').focus();
  }
});
let touchStart=null;
document.addEventListener('touchstart',e=>{
  if(historyDialog.open||motion?.settling||pickerOpen||e.target.closest?.('button,input,.theme-control')||e.touches.length!==1){touchStart=null;return;}
  const t=e.touches[0],now=performance.now();
  touchStart={x:t.clientX,y:t.clientY,lastX:t.clientX,lastAt:now,velocity:0,axis:null};
},{passive:true});
document.addEventListener('touchmove',e=>{
  if(!touchStart||e.touches.length!==1){if(motion&&!motion.settling)settleMotion(false);touchStart=null;return;}
  const t=e.touches[0],dx=t.clientX-touchStart.x,dy=t.clientY-touchStart.y,now=performance.now();
  if(!touchStart.axis&&Math.max(Math.abs(dx),Math.abs(dy))>10)touchStart.axis=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';
  if(touchStart.axis!=='x')return;
  const dt=Math.max(8,now-touchStart.lastAt);
  touchStart.velocity=.65*(t.clientX-touchStart.lastX)/dt+.35*touchStart.velocity;
  touchStart.lastX=t.clientX;touchStart.lastAt=now;
  previewMotion(dx);
  if(e.cancelable)e.preventDefault();
},{passive:false});
document.addEventListener('touchend',e=>{
  if(!touchStart)return;
  const start=touchStart;touchStart=null;
  if(!e.changedTouches.length||start.axis!=='x'){if(motion&&!motion.settling)settleMotion(false);return;}
  const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;
  const velocity=performance.now()-start.lastAt>100?0:start.velocity;
  const threshold=Math.min(120,Math.max(65,$(screenId(view)).clientWidth*.14));
  const commit=Math.abs(dx)>Math.abs(dy)*1.2&&(Math.abs(dx)>=threshold||(Math.abs(dx)>24&&Math.sign(dx)===Math.sign(velocity)&&Math.abs(velocity)>.45));
  if(motion&&!motion.settling){previewMotion(dx);settleMotion(commit,velocity);}
  else if(commit&&!motion)toggleView(dx<0?'enter-right':'enter-left');
},{passive:true});
document.addEventListener('touchcancel',()=>{touchStart=null;if(motion&&!motion.settling)settleMotion(false);},{passive:true});
window.addEventListener('resize',()=>{touchStart=null;if(motion)finishMotion();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){drawClock();drawWatch();acquireWakeLock();}});
window.addEventListener('pageshow',()=>{drawClock();drawWatch();acquireWakeLock();});
drawClock();drawWatch();acquireWakeLock();
setInterval(()=>{drawClock();drawWatch();},100);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
})();

