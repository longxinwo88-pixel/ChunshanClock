'use strict';
const day=86400000, bjOffset=28800000;
const pad=n=>String(n).padStart(2,'0');
const format=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(pad).join(':');
function local(t,bj){
  return (t+(bj?bjOffset:-new Date(t).getTimezoneOffset()*60000)+day)%day;
}
function nextTarget(now,bj,period,specific,lead){
  const base=now+lead;
  if(period){
    let tick=base+period-local(base,bj)%period;
    while(local(tick,bj)%period!==0)tick+=60000;
    return tick;
  }
  if(bj)return base-local(base,true)+specific+(specific<=local(base,true)?day:0);
  const z=new Date(base);
  for(let n=0;n<3;n++){
    const d=new Date(z.getFullYear(),z.getMonth(),z.getDate()+n,0,0,specific/1000);
    if(+d>base&&local(+d,false)===specific)return +d;
  }
  throw new Error('invalid local time');
}
if(typeof module!=='undefined')module.exports={format,local,nextTarget};
if(typeof document!=='undefined'){
const el=id=>document.getElementById(id);
const presets=Array.from(el('presets').children),rates=[1,5,10,30,60,0];
const picks=['hour','minute','second'].map(el);
let config={bj:true,mode:0,hms:[10,0,0],lead:0,sound:true,repeat:false,down:false};
try{Object.assign(config,JSON.parse(localStorage.getItem('chunshan.clock.v1')||'{}'))}catch{}
function save(){try{localStorage.setItem('chunshan.clock.v1',JSON.stringify(config))}catch{}}
let active=false,finished=false,goal,deadline,begin,lastCue=4,until=0,ctx,lock;
let lastDate='';
function showTime(t){return format(local(t,config.bj))}
function date(t){
  const x=new Date(t+(config.bj?bjOffset:-new Date(t).getTimezoneOffset()*60000));
  return (x.getUTCMonth()+1)+' 月 '+x.getUTCDate()+' 日  ·  周'+'日一二三四五六'[x.getUTCDay()];
}
function schedule(now=Date.now()){
  const [h,m,s]=config.hms;
  begin=now;lastCue=4;
  goal=nextTarget(now,config.bj,rates[config.mode]*60000,((h*60+m)*60+s)*1000,config.lead);
  deadline=goal-config.lead;
  el('goal').textContent=(date(now)!==date(goal)?'明天 ':'')+showTime(goal);
}
function buttons(){
  el('zone').textContent=(config.bj?'北京时间':'本地时间')+' ⇄';
  el('wall').setAttribute('aria-pressed',String(!config.down));
  el('count').setAttribute('aria-pressed',String(config.down));
  presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(config.mode===i)));
  el('custom').hidden=config.mode!==5;
  el('start').textContent=active?'停止提醒':finished?'再次开始':'开始提醒';
  document.body.classList.toggle('active',active);
  el('status').textContent=active?'提醒中':finished?'已结束':'未开始';
  el('message').textContent=active?('将在 '+showTime(deadline)+'.'+String(deadline%1000).padStart(3,'0')+' 提醒'+(config.repeat?' · 循环':' · 仅一次')+(config.sound&&(!ctx||ctx.state==='suspended')?' · 请检查声音':''))
    :finished?'本次提醒已结束。可重新选择目标。':(config.mode===5?'选好时间后点「开始提醒」。':'按下一个时间刻度提醒，点开始后生效。');
}
function changed(){
  finished=false;until=0;save();schedule();buttons();
}
function beep(hz,duration){
  if(!ctx||!config.sound||document.hidden)return;
  const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
  osc.frequency.value=hz;gain.gain.setValueAtTime(.001,t);
  gain.gain.exponentialRampToValueAtTime(.19,t+.008);
  gain.gain.exponentialRampToValueAtTime(.001,t+duration);
  osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+duration+.02);
}
function enableSound(){
  if(!config.sound)return;
  try{
    ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
    ctx.resume().then(()=>{if(active)beep(610,.08);buttons()}).catch(()=>buttons());
  }catch{ctx=null;}
}
async function keepAwake(){
  if(!navigator.wakeLock||!active||document.hidden||lock)return;
  try{const handle=await navigator.wakeLock.request('screen');
    if(!active){handle.release();return;}
    lock=handle;handle.addEventListener('release',()=>{if(lock===handle)lock=null;});
  }catch{}
}
function stop(done){
  active=false;finished=done;
  if(lock){lock.release();lock=null}
  if(!done){until=0;schedule()}
  buttons();
}
picks.forEach((s,i)=>{
  for(let n=0;n<(i?60:24);n++)s.add(new Option(pad(n),n));
  s.value=config.hms[i];s.onchange=()=>{config.hms[i]=Number(s.value);changed()};
});
presets.forEach((b,i)=>b.onclick=()=>{config.mode=i;changed()});
el('zone').onclick=()=>{config.bj=!config.bj;changed()};
el('wall').onclick=()=>{config.down=false;save();buttons()};
el('count').onclick=()=>{config.down=true;save();buttons()};
el('lead').value=config.lead;
el('lead').onchange=()=>{
  config.lead=Math.min(30000,Math.max(0,Math.round(Number(el('lead').value)||0)));
  el('lead').value=config.lead;changed();
};
for(const id of ['sound','repeat']){
  el(id).checked=config[id];el(id).onchange=()=>{
    config[id]=el(id).checked;save();if(active&&id==='sound')enableSound();buttons();
  };
}
el('start').onclick=()=>{
  if(active)return stop(false);
  changed();active=true;enableSound();keepAwake();buttons();
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)keepAwake()});
function frame(){
  const now=Date.now();
  if(!active&&!finished&&now>=deadline)schedule(now);
  if(active){
    const diff=deadline-now;
    if(diff<=0){
      const late=diff< -1800;
      if(!late){beep(1040,.45);until=now+1700;}
      if(config.repeat){schedule(now);buttons()}else stop(true);
      if(late)el('message').textContent='已过提醒时间，页面可能在后台暂停。'+(active?'下一轮已开始。':'');
    }else if(diff<=3000){
      const cue=Math.ceil(diff/1000);
      if(cue<lastCue){lastCue=cue;if(cue*1000-diff<250)beep(750,.14);}
    }
  }
  const arrived=now<until,left=Math.max(0,deadline-now);
  const display=config.down?(arrived?0:left):local(now,config.bj);
  const stamp=format(display);
  if(el('clock').textContent!==stamp)el('clock').textContent=stamp;
  el('ms').textContent='.'+String(display%1000).padStart(3,'0');
  const tick=date(now);
  if(tick!==lastDate){el('date').textContent=tick;lastDate=tick;}
  const small=arrived?'时间到':config.down?'现在  '+showTime(now):finished?'本次提醒已结束':(active?'距提醒  ':'预览  ')+format(Math.ceil(left/1000)*1000);
  if(el('small').textContent!==small)el('small').textContent=small;
  el('hero').classList.toggle('arrived',arrived);
  el('bar').style.transform='scaleX('+Math.min(1,Math.max(0,1-left/(deadline-begin)))+')';
  requestAnimationFrame(frame);
}
changed();frame();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
