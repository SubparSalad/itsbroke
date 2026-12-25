(function(){
'use strict';
var IB=window.IB||{},calm=!!IB.calm;
function $(id){return document.getElementById(id)}
if(/[?&]ads=preview/.test(location.search))document.querySelectorAll('.ad').forEach(function(a){a.hidden=false});

/* ---------- Chiptune: an original loop in D minor, 138 BPM, built from oscillators ---------- */
var AC=window.AudioContext||window.webkitAudioContext;
var STEP=60/138/4;
var CHORD=[[62,65,69],[58,62,65],[55,58,62],[57,61,64]],ROOT=[38,34,31,33];
var BASS=[0,null,12,0,null,0,12,null,0,null,12,0,null,0,12,7];
var ARP='x.xx.xx.x.xx.xxx';
var LEAD={};
[[0,81,3],[3,77,1],[4,74,2],[6,76,2],[8,77,3],[11,76,1],[12,74,2],[14,69,2],
 [16,70,3],[19,74,1],[20,77,4],[24,79,2],[26,77,2],[28,74,2],[30,77,2],
 [32,79,3],[35,82,1],[36,81,2],[38,79,2],[40,74,3],[43,79,1],[44,82,2],[46,81,2],
 [48,81,4],[52,76,2],[54,73,2],[56,76,2],[58,81,2],[60,85,4]].forEach(function(n){LEAD[n[0]]=n});
var RUN=[[0,12],[1,12],[2,12],[0,24],[2,12],[1,12],[0,12],[2,0],[0,24],[2,12],[1,12],[0,12],[1,12],[2,12],[0,24],[1,24]];
function hz(m){return 440*Math.pow(2,(m-69)/12)}

function Engine(ctx){
  var out=ctx.createGain(),comp=ctx.createDynamicsCompressor(),lp=ctx.createBiquadFilter(),an=ctx.createAnalyser(),
      bus=ctx.createGain(),bf=ctx.createBiquadFilter(),lead=ctx.createGain(),dl=ctx.createDelay(1),fb=ctx.createGain(),wet=ctx.createGain();
  lp.type='lowpass';lp.frequency.value=8500;an.fftSize=256;an.smoothingTimeConstant=.6;
  out.connect(comp);comp.connect(lp);lp.connect(an);an.connect(ctx.destination);
  bus.connect(out);
  bf.type='lowpass';bf.frequency.value=950;bf.Q.value=6;bf.connect(bus);
  lead.connect(bus);lead.connect(dl);dl.delayTime.value=STEP*3;dl.connect(fb);fb.gain.value=.34;fb.connect(dl);dl.connect(wet);wet.gain.value=.3;wet.connect(bus);
  var len=ctx.sampleRate,nb=ctx.createBuffer(1,len,ctx.sampleRate),d=nb.getChannelData(0);
  for(var i=0;i<len;i++)d[i]=Math.random()*2-1;
  function pulse(duty){var n=24,re=new Float32Array(n),im=new Float32Array(n);for(var k=1;k<n;k++)re[k]=2/(k*Math.PI)*Math.sin(k*Math.PI*duty);return ctx.createPeriodicWave(re,im)}
  var p25=pulse(.25),p12=pulse(.125);
  function voice(wave,f,t,dur,vol,dest){
    var o=ctx.createOscillator(),g=ctx.createGain();
    if(typeof wave==='string')o.type=wave;else o.setPeriodicWave(wave);
    o.frequency.setValueAtTime(f,t);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.setValueAtTime(vol,t+dur*.78);g.gain.linearRampToValueAtTime(0,t+dur);
    o.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.02);return o;
  }
  function kick(t){
    var o=ctx.createOscillator(),g=ctx.createGain();
    o.frequency.setValueAtTime(165,t);o.frequency.exponentialRampToValueAtTime(42,t+.11);
    g.gain.setValueAtTime(.62,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);
    o.connect(g);g.connect(out);o.start(t);o.stop(t+.26);
    bus.gain.setValueAtTime(.6,t);bus.gain.linearRampToValueAtTime(1,t+STEP*1.8);
  }
  function hit(t,dur,vol,type,freq){
    var s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
    s.buffer=nb;f.type=type;f.frequency.value=freq;
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.connect(f);f.connect(g);g.connect(out);s.start(t,Math.random()*.5);s.stop(t+dur+.02);
  }
  function sched(n,t){
    var bar=Math.floor(n/16)%16,s=n%16,sec=bar>>2,c=bar%4,ch=CHORD[c],root=ROOT[c];
    if(s%4===0||(c===3&&s===14))kick(t);
    if(sec>=1&&(s===4||s===12)){hit(t,.14,.5,'bandpass',1800);voice('triangle',190,t,.06,.2,out)}
    if(bar===15&&s>=12)hit(t,.07,.22,'bandpass',2400);
    if(s%4===2)hit(t,.04,.2,'highpass',7000);else if(sec>=2&&s%2===1)hit(t,.025,.1,'highpass',8000);
    var b=BASS[s];
    if(b!==null){voice('sawtooth',hz(root+b),t,STEP*.92,.3,bf);voice('sine',hz(root),t,STEP*.92,.17,bus)}
    if(sec!==2&&ARP.charAt(s)==='x'){
      var o=voice(p25,hz(ch[0]),t,STEP*.95,.12,bus),up=(s%4===2)?12:0;
      for(var k=0;k<3;k++)o.frequency.setValueAtTime(hz(ch[k]+up),t+k*STEP/3);
    }
    if(sec===1||sec===3){var L=LEAD[c*16+s];if(L){var lo=voice(p12,hz(L[1]),t,STEP*L[2]*.96,.2,lead);if(L[2]>2){lo.detune.setValueAtTime(0,t+STEP*1.5);lo.detune.linearRampToValueAtTime(22,t+STEP*2.2);lo.detune.linearRampToValueAtTime(-12,t+STEP*3)}}}
    if(sec===2){var r=RUN[s];voice(p12,hz(ch[r[0]]+r[1]),t,STEP*.9,.15,lead)}
  }
  this.out=out;this.an=an;this.sched=sched;this.voice=voice;this.p25=p25;
}
window.itsbrokeTune={Engine:Engine,STEP:STEP};

var ctx,eng,timer,step=0,next=0,on=false,snd=$('snd'),sndLabel=$('snd-label'),freq;
function pump(){while(next<ctx.currentTime+.12){eng.sched(step,next);next+=STEP;step=(step+1)%256}}
function musicOn(){
  if(!ctx){ctx=new AC();eng=new Engine(ctx);freq=new Uint8Array(eng.an.frequencyBinCount)}
  ctx.resume();step=0;next=ctx.currentTime+.08;
  var t=ctx.currentTime;eng.out.gain.cancelScheduledValues(t);eng.out.gain.setValueAtTime(0,t);eng.out.gain.linearRampToValueAtTime(.5,t+.4);
  clearInterval(timer);timer=setInterval(pump,25);on=true;
  snd.setAttribute('aria-pressed','true');sndLabel.textContent='MUSIC: ON';
}
function musicOff(){
  clearInterval(timer);on=false;
  var t=ctx.currentTime;eng.out.gain.cancelScheduledValues(t);eng.out.gain.setValueAtTime(eng.out.gain.value,t);eng.out.gain.linearRampToValueAtTime(0,t+.2);
  setTimeout(function(){if(!on)ctx.suspend()},320);
  snd.setAttribute('aria-pressed','false');sndLabel.textContent='MUSIC: OFF';
}
function blip(m){if(on)eng.voice(eng.p25,hz(m),ctx.currentTime,.05,.09,eng.out)}
function level(){if(!on)return 0;eng.an.getByteFrequencyData(freq);return (freq[0]+freq[1])/510}
if(AC){
  snd.hidden=false;
  snd.addEventListener('click',function(){on?musicOff():musicOn()});
  document.addEventListener('visibilitychange',function(){
    if(!on)return;
    if(document.hidden){clearInterval(timer);ctx.suspend()}
    else{ctx.resume();next=Math.max(next,ctx.currentTime+.06);clearInterval(timer);timer=setInterval(pump,25)}
  });
}

/* ---------- Pro tips: typed out, moving on by themselves; NEXT TIP still works ---------- */
var tipEl=document.querySelector('.tip'),now=$('tip-now'),tips=[now.textContent.trim()],total=+tipEl.getAttribute('data-total')||1,
    count=$('tip-count'),live=$('tip-live'),nextBtn=$('tip-next'),bar=$('tip-bar'),
    ti=0,typing=null,WAIT=7000,remain=WAIT,hover=false,tipSeen=true;
function showTip(instant,manual){
  clearInterval(typing);typing=null;remain=WAIT;bar.style.width='0';
  var text=tips[ti],n=0;
  count.textContent='PRO TIP '+(ti+1)+' OF '+Math.max(tips.length,total);
  if(manual)live.textContent=text;
  if(instant||calm){now.textContent=text;return}
  now.textContent='';
  typing=setInterval(function(){
    n++;now.textContent=text.slice(0,n);
    if(manual&&n%3===0)blip(84);
    if(n>=text.length){clearInterval(typing);typing=null}
  },22);
}
function keyFocus(){try{return nextBtn.matches(':focus-visible')}catch(e){return false}}
nextBtn.hidden=false;showTip(true,false);
/* The other tips arrive after the page has painted. Until then the first one stays up. */
if(window.fetch)fetch(tipEl.getAttribute('data-src')).then(function(r){return r.ok?r.text():''}).then(function(t){
  var list=t.split('\n').map(function(s){return s.trim()}).filter(Boolean);
  if(list.length){tips=list;total=list.length;count.textContent='PRO TIP '+(ti+1)+' OF '+total}
}).catch(function(){});
nextBtn.addEventListener('click',function(){
  if(typing){clearInterval(typing);typing=null;now.textContent=tips[ti];return}
  ti=(ti+1)%tips.length;blip(72);showTip(false,true);
});
if(!calm){
  $('tip-timer').hidden=false;
  tipEl.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')hover=true});
  tipEl.addEventListener('pointerleave',function(){hover=false});
  if('IntersectionObserver' in window)new IntersectionObserver(function(e){tipSeen=e[0].isIntersecting},{threshold:.5}).observe(tipEl);
  setInterval(function(){
    if(typing||hover||!tipSeen||document.hidden||keyFocus())return;
    remain-=100;bar.style.width=Math.round((1-remain/WAIT)*12)/12*100+'%';
    if(remain<=0){ti=(ti+1)%tips.length;showTip(false,false)}
  },100);
}

/* ---------- Quests open into a detail window ---------- */
[].forEach.call(document.querySelectorAll('.quests>li'),function(li){
  var b=li.querySelector('.q'),m=li.querySelector('.more');if(!b)return;
  li.addEventListener('click',function(e){
    if(e.target.closest('.more')||e.target.closest('a'))return;
    var open=b.getAttribute('aria-expanded')!=='true';
    b.setAttribute('aria-expanded',open);m.classList.toggle('open',open);blip(open?79:67);
  });
});

/* ---------- Continue countdown ---------- */
var cnt=$('count'),cv=9;
if(!calm)setInterval(function(){if(document.hidden)return;cv=cv>0?cv-1:9;cnt.textContent=cv;if(cv===0)blip(60)},1000);

/* ---------- Scroller and level meter (the starfield lives in base.js) ---------- */
var rc=$('scroller'),rx=rc.getContext('2d'),RW=0,dpr=1,seen=true,font='16px "Press Start 2P","Courier New",monospace',
    MSG='ITSBROKE.WTF PRESENTS ... CRACKED BY: YOU ... FIXED BY: ME ... PHONES + CONSOLES + PCS + CURSED WI-FI ... NO SERIAL NUMBER REQUIRED ... GREETZ TO EVERYONE WHO BACKS UP THEIR STUFF ... NO GREETZ TO GAS STATION CHARGERS ... WORLD: NORTH DAKOTA, THE 701 ... PRESS START A JOB TO CONTINUE ...     ',
    HUE=['#FFE14D','#FF6FB5','#3DE8FF','#7CFF6B'],off=0,CW=18;
function sizeScroller(){dpr=Math.min(window.devicePixelRatio||1,2);RW=rc.clientWidth;rc.width=Math.round(RW*dpr);rc.height=Math.round(56*dpr)}
function drawScroller(t,boost){
  rx.setTransform(dpr,0,0,dpr,0,0);rx.clearRect(0,0,RW,56);rx.font=font;rx.textBaseline='middle';
  if(calm){rx.fillStyle=HUE[0];rx.textAlign='center';rx.fillText(RW<620?'CRACKED BY: YOU':'CRACKED BY: YOU ... FIXED BY: ME',RW/2,29);return}
  var total=MSG.length*CW,first=Math.floor(off/CW);
  for(var i=first;i*CW-off<RW;i++){
    var ch=MSG.charAt(((i%MSG.length)+MSG.length)%MSG.length);if(ch===' ')continue;
    var x=i*CW-off,y=29+Math.round(Math.sin(x*.022+t*.004)*(9+boost*8));
    rx.fillStyle=HUE[(Math.floor(i/6)+Math.floor(t/400))%4];rx.fillText(ch,x,y);
  }
  off+=1.6;if(off>total)off-=total;
}
var ec=$('eq'),ex=ec.getContext('2d'),BINS=[[0,1],[2,3],[4,8],[9,20],[21,44]];
function drawEq(){
  ex.clearRect(0,0,20,12);ex.fillStyle=on?'#7CFF6B':'#FF6FB5';
  for(var b=0;b<5;b++){
    var h=1;
    if(on){var sum=0,r=BINS[b];for(var k=r[0];k<=r[1];k++)sum+=freq[k];h=1+Math.round(sum/(r[1]-r[0]+1)/255*11)}
    ex.fillRect(b*4,12-h,3,h);
  }
}
if('IntersectionObserver' in window)new IntersectionObserver(function(e){seen=e[0].isIntersecting}).observe(rc);
function frame(t){
  var boost=level();
  IB.boost=boost;if(seen)drawScroller(t,boost);drawEq();
  if(!calm)requestAnimationFrame(frame);
}
function resize(){sizeScroller();if(calm)frame(0)}
addEventListener('resize',resize);sizeScroller();
if(calm){frame(0)}else requestAnimationFrame(frame);
if(document.fonts&&document.fonts.load)document.fonts.load('16px "Press Start 2P"').then(function(){if(calm)frame(0)});
})();
