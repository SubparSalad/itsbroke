/* Shared by every page: motion preference, starfield, music, page-to-page loading, the TV that switches off and on, the visitor and the hacking game's score. */
(function(){
'use strict';
var d=document,
    calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches),
    IB=window.IB={calm:calm,leave:null};
d.documentElement.classList.add('js');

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

/* ---------- Music control: lives here so it keeps playing from page to page ---------- */
var ctx,eng,timer,step=0,next=0,on=false,freq,eqx=null,BINS=[[0,1],[2,3],[4,8],[9,20],[21,44]];
function pump(){while(next<ctx.currentTime+.12){eng.sched(step,next);next+=STEP;step=(step+1)%256}}
function paint(){
  var b=d.getElementById('snd'),l=d.getElementById('snd-label'),c=d.getElementById('eq');
  eqx=c?c.getContext('2d'):null;
  if(!b)return;
  b.hidden=!AC;b.setAttribute('aria-pressed',on?'true':'false');if(l)l.textContent='MUSIC: '+(on?'ON':'OFF');
  drawEq();
}
function musicOn(){
  if(!ctx){ctx=new AC();eng=new Engine(ctx);freq=new Uint8Array(eng.an.frequencyBinCount)}
  ctx.resume();step=0;next=ctx.currentTime+.08;
  var t=ctx.currentTime;eng.out.gain.cancelScheduledValues(t);eng.out.gain.setValueAtTime(0,t);eng.out.gain.linearRampToValueAtTime(.5,t+.4);
  clearInterval(timer);timer=setInterval(pump,25);on=true;paint();
}
function musicOff(){
  clearInterval(timer);on=false;
  var t=ctx.currentTime;eng.out.gain.cancelScheduledValues(t);eng.out.gain.setValueAtTime(eng.out.gain.value,t);eng.out.gain.linearRampToValueAtTime(0,t+.2);
  setTimeout(function(){if(!on)ctx.suspend()},320);paint();
}
function level(){if(!on)return 0;eng.an.getByteFrequencyData(freq);return (freq[0]+freq[1])/510}
function drawEq(){
  if(!eqx)return;
  eqx.clearRect(0,0,20,12);eqx.fillStyle=on?'#7CFF6B':'#FF6FB5';
  for(var b=0;b<5;b++){
    var h=1;
    if(on){var sum=0,r=BINS[b];for(var k=r[0];k<=r[1];k++)sum+=freq[k];h=1+Math.round(sum/(r[1]-r[0]+1)/255*11)}
    eqx.fillRect(b*4,12-h,3,h);
  }
}
IB.level=level;
IB.playing=function(){return on&&ctx.state==='running'};
d.addEventListener('visibilitychange',function(){
  if(!on)return;
  if(d.hidden){clearInterval(timer);ctx.suspend()}
  else{ctx.resume();next=Math.max(next,ctx.currentTime+.06);clearInterval(timer);timer=setInterval(pump,25)}
});

/* ---------- Starfield: one third-resolution canvas behind the page ---------- */
var sc=d.createElement('canvas'),sx=sc.getContext('2d'),SW=0,SH=0,stars=[],TINT=['#32266A','#5A49A6','#9C8BE0'];
sc.id='stars';sc.setAttribute('aria-hidden','true');d.body.insertBefore(sc,d.body.firstChild);
function size(){
  var w=Math.ceil(innerWidth/3),h=Math.ceil(innerHeight/3);
  if(w===SW&&h<=SH)return;      /* a phone's address bar sliding away changes the height: leave the stars alone */
  h=Math.max(h,Math.ceil((window.screen&&w===Math.ceil(screen.width/3)?screen.height:0)/3));
  SW=sc.width=w;SH=sc.height=h;sc.style.width=w*3+'px';sc.style.height=h*3+'px';stars=[];
  for(var i=0;i<Math.round(w*h/1300);i++)stars.push({x:Math.random()*w,y:Math.random()*h,z:1+(i%3)});
}
function draw(k){
  k=k||1;
  var boost=level();
  sx.clearRect(0,0,SW,SH);
  for(var i=0;i<stars.length;i++){
    var s=stars[i];s.x-=s.z*.12*k*(1+boost*5);if(s.x<0){s.x+=SW;s.y=Math.random()*SH}
    sx.fillStyle=TINT[s.z-1];sx.fillRect(s.x|0,s.y|0,1,1);
  }
  if(on)drawEq();
}
/* Drawn 30 times a second whatever the screen's own rate. The stars move in 3-pixel steps, so more frames only cost battery. */
var drawn=0;
function loop(t){requestAnimationFrame(loop);var dt=t-drawn;if(dt<30)return;drawn=t;draw(Math.min(dt,100)/16.67)}
addEventListener('resize',function(){size();if(calm)draw()});
size();if(calm)draw();else requestAnimationFrame(loop);

/* ---------- The old TV: the one way anything on this site leaves or arrives ----------
   Off: the picture squashes to a bright line and the line pinches to a dot. On: the dot opens to a line and the line
   opens to the picture. Back to Top, page changes, jumps, windows, blocks scrolling into view and announcements all use it.
   base.css has the same two curves, for what happens before this script runs. */
var OFF=[{transform:'none',filter:'none'},{transform:'scale(1,.004)',filter:'brightness(5)',offset:.55},{transform:'scale(0,.004)',filter:'brightness(8)'}],
    ON=[{transform:'scale(0,.004)',filter:'brightness(8)'},{transform:'scale(1,.004)',filter:'brightness(5)',offset:.4},{transform:'none',filter:'none'}],
    still=calm||!d.body.animate;      /* reduced motion, or a very old browser: everything just changes */
/* How far down the page something sits. Measured from the layout, so a picture halfway through switching on doesn't fool it. */
function topOf(e){var y=e.offsetTop;while((e=e.offsetParent))y+=e.offsetTop+e.clientTop;return y}
/* The line forms across the middle of the part that's on screen. */
function middle(e){
  var h=e.offsetHeight,t=topOf(e)-scrollY,a=Math.max(0,-t),b=Math.min(h,innerHeight-t);
  e.style.transformOrigin='50% '+Math.round(b>a?(a+b)/2:h/2)+'px';
}
function tvOff(e,done){
  if(still){if(done)done();return}
  middle(e);e.animate(OFF,{duration:360,easing:'cubic-bezier(.4,0,.8,.2)',fill:'forwards'}).onfinish=function(){if(done)done()};
}
function tvOn(e,done){
  if(still){if(done)done();return}
  middle(e);e.animate(ON,{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'}).onfinish=function(){tvClear(e);e.style.transformOrigin='';if(done)done()};
}
/* Let go of a finished picture. The stylesheet's own animations carry a name and are left alone. */
function tvClear(e){if(e.getAnimations)e.getAnimations().forEach(function(x){if(!x.animationName)x.cancel()})}
IB.tvOn=tvOn;IB.tvOff=tvOff;IB.tvClear=tvClear;

/* ---------- Per-page setup: runs on first load and again after every page change ---------- */
var wrap,rest,show,hues={};
/* The email address is put together here, in the browser. It isn't written out in any page, so bots that only read the HTML come away with nothing. */
var BOX=['help','itsbroke.wtf'].join(String.fromCharCode(64));
IB.mail=function(subject){return 'mail'+'to:'+BOX+(subject?'?subject='+encodeURIComponent(subject):'')};
function addresses(){[].forEach.call(d.querySelectorAll('a[data-mail]'),function(a){a.href=IB.mail(a.getAttribute('data-mail'));a.textContent=BOX})}
function setupPage(){
  addresses();
  peekSoon(5000+Math.random()*4000);
  wrap=d.querySelector('.wrap');paint();
  [].forEach.call(d.querySelectorAll('.hud nav a'),function(a){
    var p=norm(a.pathname);
    if(!a.hash&&norm(location.pathname).indexOf(p)===0)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  /* Menu lights: every menu item breathes in its own randomly picked colour, kept for the visit. */
  if(!calm)[].forEach.call(d.querySelectorAll('.hud nav a,.cats a'),function(a){
    var k=a.textContent,h=hues[k]||(hues[k]=[Math.floor(Math.random()*360),(3.2+Math.random()*2.6).toFixed(2),(-Math.random()*6).toFixed(2)]);
    a.classList.add('rgb');a.style.setProperty('--h0',h[0]);a.style.setProperty('--dur',h[1]+'s');a.style.setProperty('--off',h[2]+'s');
  });
  if(!('IntersectionObserver' in window))return;
  /* Off-screen blocks pause their animations. */
  rest=new IntersectionObserver(function(es){
    es.forEach(function(e){e.target.classList.toggle('off',!e.isIntersecting)});
  },{rootMargin:'120px 0px'});
  [].forEach.call(d.querySelectorAll('main>*,.foot'),function(b){rest.observe(b)});
  if(still)return;
  /* Blocks that start below the fold switch on the first time they're reached. What's on screen is left alone. */
  show=new IntersectionObserver(function(es){
    if(busy||moving)return;      /* a page squashed to a line has everything "on screen" at once: settle() sorts it out afterwards */
    es.forEach(function(e){if(e.isIntersecting&&show){show.unobserve(e.target);e.target.classList.add('in');tvOn(e.target)}});
  },{rootMargin:'0px 0px -48px 0px'});
  /* A block made of cards (or of one part per system) leaves the switching on to them: nothing switches on inside something that is. */
  [].forEach.call(d.querySelectorAll('main>*,.foot,.cards>li,.os>div'),function(b){
    if(b.getBoundingClientRect().top>innerHeight*.94&&!b.querySelector('.cards>li,.os>div')){b.classList.add('rv');show.observe(b)}
  });
}
/* ---------- Announcements, the visitor and the cheat code ---------- */
var toast=d.createElement('p'),toastT;
toast.className='toast';toast.setAttribute('role','status');d.body.appendChild(toast);
function say(msg,note){
  clearTimeout(toastT);tvClear(toast);toast.textContent=msg;
  if(note){var b=d.createElement('span');b.textContent=note;toast.appendChild(b)}
  toast.classList.add('on');tvOn(toast);
  /* the box is only ever see-through, never taken away: a screen reader can miss news put into a region that was hidden a moment before */
  toastT=setTimeout(function(){tvOff(toast,function(){toast.classList.remove('on');toast.textContent='';tvClear(toast)})},Math.max(4200,toast.textContent.length*95));
}
IB.say=say;
function hush(){clearTimeout(toastT);tvClear(toast);toast.classList.remove('on');toast.textContent=''}
var HEAD='<svg viewBox="0 0 19 13" shape-rendering="crispEdges" aria-hidden="true"><path fill="#7CFF6B" d="M4 0h1v1H4zM14 0h1v1h-1zM5 1h1v1H5zM13 1h1v1h-1zM6 2h7v1H6zM4 3h11v1H4zM3 4h13v1H3zM2 5h15v5H2zM3 10h13v1H3zM4 11h11v1H4zM5 12h9v1H5z"/><path fill="#F5F0FF" d="M3 6h4v3H3zM12 6h4v3h-4z"/><path class="eye" fill="#0B0620" d="M4 7h2v2H4zM13 7h2v2h-2z"/><path fill="#0B0620" d="M8 11h3v1H8z"/></svg>',
    /* His jokes are the hints for the Secret Level: the wheel first, the riddle once the wheel is right, then gloating. */
    HINTS=[[
      'YOU SAW NOTHING. ESPECIALLY NOT THE CHEST IN SECRET LEVEL.',
      'HE TURNS THE WHEEL ONCE FOR EVERY DAY OF THE WEEK. SAYS IT HELPS.',
      'JULIUS CAESAR SENT HIS MAIL LIKE THIS. THE SALAD CAME LATER.',
      'HIS LUCKY NUMBER RHYMES WITH HEAVEN.',
      'HE SAYS WHEN THE FIRST WORD IS JUST "I", STOP TURNING.'
    ],[
      'HE TRIED HIS HOUSE KEYS ON THE CHEST. WRONG KIND OF KEYS.',
      'HE SPILLED COFFEE ON THE ANSWER ONCE. NOW THE E STICKS.',
      'HIS CAT SLEEPS ON THE ANSWER. IT HAS SENT SEVERAL EMAILS.',
      'HE HAS OVER A HUNDRED OF THESE KEYS AND STILL GETS LOCKED OUT.',
      'THE ANSWER IS UNDER YOUR FINGERS. OR YOUR THUMBS, ON A PHONE.'
    ],[
      'YOU ROBBED HIS CHEST. HE IS NOT MAD, JUST DISAPPOINTED.',
      'HE WANTS HIS SPACESHIP FIXED. HE HEARD YOU HAVE A DISCOUNT.'
    ]],told=[0,0,0],
    peek,peekT;
IB.stage=0;
/* ---------- Attempted Hacks: five ways in, and which of them this visitor has found ----------
   The score is kept in this tab (sessionStorage), so it survives page changes and a reload, and goes when the tab is closed. */
var WAYS=['login','alien','cheat','tv','chest'],SAVE='itsbroke-hacks';
function clean(){return {tries:0,login:0,alien:0,cheat:0,tv:0,chest:0}}
function save(){try{sessionStorage.setItem(SAVE,JSON.stringify(IB.score))}catch(e){}}
IB.score=clean();
function load(){try{var kept=JSON.parse(sessionStorage.getItem(SAVE))||{},s=clean();for(var way in s){var v=Math.floor(+kept[way]);if(v>0&&v<1e6)s[way]=v}IB.score=s}catch(e){}}
load();
IB.found=function(){return WAYS.filter(function(k){return IB.score[k]>0}).length};
IB.reset=function(){IB.score=clean();save();hush();if(IB.board)IB.board()};
/* Count an attempt, or a way in. Returns the news to announce when it's the first time for that way in. */
IB.bump=function(k){
  var s=IB.score,first=k!=='tries'&&!s[k];
  s.tries++;if(k!=='tries')s[k]++;
  save();if(IB.board)IB.board(k,first);
  if(!first)return '';
  var n=IB.found();
  return (n===5?'THAT\u2019S ALL FIVE WAYS IN. YOUR ENDING IS':'WAY IN '+n+' OF 5. YOUR SCORE IS')+(IB.board?' UNDER ATTEMPTED HACKS.':' ON THE HOME PAGE, UNDER ATTEMPTED HACKS.');
};
IB.hint=function(){var h=HINTS[IB.stage];return h[told[IB.stage]++%h.length]};
function hidePeek(){clearTimeout(peekT);if(peek&&peek.parentNode)peek.parentNode.removeChild(peek);peek=null}
function peekSoon(ms){clearTimeout(peekT);peekT=setTimeout(peekNow,ms)}
/* He picks a panel whose top edge is on screen right now, somewhere different each time. */
function peekNow(){
  if(d.hidden||busy||moving||!wrap||d.querySelector('.e404')){peekSoon(6000);return}
  hidePeek();
  var spots=[].filter.call(d.querySelectorAll('main>section:not(.title):not(.jar),.cards>li'),function(b){
    var r=b.getBoundingClientRect();return parseFloat(getComputedStyle(b).borderTopWidth)>1&&r.top>70&&r.top<innerHeight-60&&!(b.classList.contains('rv')&&!b.classList.contains('in'));
  });
  if(!spots.length){peekSoon(3000);return}
  var b=spots[Math.floor(Math.random()*spots.length)];
  peek=d.createElement('button');peek.type='button';peek.className='peek up'+(calm?' calm':'');peek.tabIndex=-1;peek.setAttribute('aria-hidden','true');peek.innerHTML=HEAD;
  peek.style.setProperty('--x',Math.round(6+Math.random()*72)+'%');
  b.classList.add('peekhost');b.appendChild(peek);
  var me=peek;
  me.addEventListener('click',function(){
    if(me.classList.contains('got'))return;
    me.classList.remove('up');me.style.visibility='visible';me.classList.add('got');say(IB.hint(),IB.bump('alien'));
    setTimeout(function(){if(peek===me)hidePeek();peekSoon(20000)},calm?0:260);
  });
  clearTimeout(peekT);peekT=setTimeout(function(){hidePeek();peekSoon(14000+Math.random()*12000)},4700);
}
/* Up up down down left right left right B A. On a phone: five quick taps on the arcade cabinet's control panel. */
var CODE='ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(' '),keyAt=0,taps=0,tapT;
function cheat(){var on=d.documentElement.classList.toggle('cheat');if(IB.green)IB.green(on);return on}
IB.cheat=cheat;
/* The chest switches the green screen on too. If the code's first use then switches it off, "CHEAT OFF" would sit oddly beside "WAY IN". */
function code(){var on=cheat(),news=IB.bump('cheat');say(on?'CHEAT ACTIVATED: GREEN SCREEN MODE':news?'CHEAT CODE ACCEPTED. BACK TO COLOR.':'CHEAT OFF. BACK TO COLOR.',news)}
d.addEventListener('keydown',function(e){
  /* Typing somewhere, a shortcut such as Ctrl+B, or a key held down until it repeats: none of those is the code, or a grab. */
  var at=e.target;
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||(at&&(at.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName))))return;
  var k=e.key&&e.key.length===1?e.key.toLowerCase():e.key;
  keyAt=k===CODE[keyAt]?keyAt+1:(k===CODE[0]?(keyAt===2?2:1):0);
  if(keyAt===CODE.length){keyAt=0;code()}
  if(k==='g'&&peek)peek.click();      /* G for grab: catching him without a mouse */
});
d.addEventListener('click',function(e){
  if(!e.target.closest||!e.target.closest('.deck'))return;
  clearTimeout(tapT);tapT=setTimeout(function(){taps=0},1500);
  if(++taps===5){taps=0;code()}
});
function leavePage(){
  hidePeek();
  if(IB.leave){try{IB.leave()}catch(e){}IB.leave=null}
  if(rest)rest.disconnect();if(show)show.disconnect();rest=show=null;
}

/* ---------- Moving around a page: switch off here, switch on there ---------- */
var busy=false,moving=false,doing,queued=null,late=false;
/* Scrolling is only smooth when scripts are off (base.css), so a jump is a plain one; older browsers don't know the word 'instant'. */
function jump(y){try{scrollTo({top:y||0,left:0,behavior:'instant'})}catch(e){scrollTo(0,y||0)}}
function focusOn(e){if(e)try{e.focus({preventScroll:true})}catch(x){}}
function focusTop(){focusOn(d.querySelector('.hud .mark'))}
/* A heading or a whole block takes the keyboard only once it's told it may. No frame is drawn round it (see base.css). */
function stand(e){if(e&&e.tabIndex<0&&!e.hasAttribute('tabindex'))e.setAttribute('tabindex','-1');focusOn(e)}
/* Whatever is on screen after a jump arrives with the picture, so it doesn't switch on a second time by itself. */
function settle(){
  if(show)[].forEach.call(d.querySelectorAll('.rv:not(.in)'),function(b){if(topOf(b)<scrollY+innerHeight){show.unobserve(b);b.classList.add('in')}});
}
/* One cut at a time. A click during one waits for it to finish, and the last such click wins. If that one asks for the very cut that's under way, nothing waits. */
function cut(move,done,key){
  if(moving)return;
  if(busy){queued=key!==doing?function(){cut(move,done,key)}:null;return}
  hidePeek();busy=true;doing=key;kept=null;
  var w=wrap;
  tvOff(w,function(){move();settle();tvOn(w,function(){settle();busy=false;if(done)done();catchUp()})});
}
function toTop(){cut(function(){jump();focusTop()},null,'#top')}
/* A landing spot is 16 pixels above the block. If the page above it changes height just after landing, land again, unless the visitor has moved on. */
var target=null,kept=null;      /* kept: after a reload or a return from somewhere else, [how far down the reader was last time, where that put them now] */
function land(e){jump(Math.max(0,topOf(e)-16));target={e:e,y:Math.round(scrollY)}}
function put(){jump(kept[0]);kept[1]=Math.round(scrollY)}
IB.land=function(){
  if(kept){if(Math.abs(scrollY-kept[1])<400&&Math.abs(scrollY-kept[0])>1){put();settle()}return}      /* same rule as below: not if the reader has moved on */
  if(!target){var e=byHash(location.hash);if(!e||e.id==='top'||Math.abs(topOf(e)-16-scrollY)>160)return;target={e:e,y:Math.round(scrollY)}}
  if(d.contains(target.e)&&Math.abs(scrollY-target.y)<400&&Math.abs(topOf(target.e)-16-scrollY)>1){land(target.e);settle()}
};
var parsed=false,keepT;d.addEventListener('DOMContentLoaded',function(){parsed=true});
['wheel','touchmove','keydown','pointerdown'].forEach(function(k){addEventListener(k,function(){
  target={e:null,y:0};kept=null;
  /* moved before the page finished arriving: the browser's own late jump to the #part would drag them back */
  if(!parsed&&location.hash.length>1)try{history.replaceState(history.state,'',location.pathname+location.search)}catch(e){}
},{passive:true})});
/* Where the reader is on this page: how far down, and which link the keyboard is on (a, when a click says so). It's kept in the
   history entry, so Back and Forward can return to both. */
function spot(a){
  a=a||d.activeElement;
  var i=wrap&&a&&a.matches&&a.matches('a[href]')&&wrap.contains(a)?[].indexOf.call(wrap.querySelectorAll('a[href]'),a):-1;
  return {y:Math.round(scrollY),f:i<0?null:[i,a.href]};
}
function keep(s){try{history.replaceState(s||spot(),'')}catch(e){}}
function keepSoon(){clearTimeout(keepT);keepT=setTimeout(function(){if(!moving&&!busy&&norm(location.pathname)===here)keep()},200)}
addEventListener('scroll',keepSoon,{passive:true});d.addEventListener('focusin',keepSoon);
/* Arriving: the keyboard and the screen reader land where the eyes do. On a return that's the link the reader left by;
   otherwise the #part, or the page's heading. */
function arrive(s,t){
  var l=s&&s.f&&wrap.querySelectorAll('a[href]')[s.f[0]];
  if(l&&l.href===s.f[1])focusOn(l);else stand(t||wrap.querySelector('h1')||d.querySelector('.hud .mark'));
}
function jumpTo(dest,hash,a){
  cut(function(){
    keep(spot(a));try{if(location.hash!==hash){history.pushState({},'',hash);history.scrollRestoration='manual'}}catch(e){}
    land(dest);
  },function(){stand(dest)},hash);
}

/* ---------- Page changes without a reload, so the music never stops ----------
   A link to another page of this site is fetched and its content swapped in. Anything unexpected
   (a failed fetch, a page built differently, an old browser) falls back to an ordinary page load. */
var soft=!!(window.fetch&&window.DOMParser&&window.URL&&window.Promise&&history.pushState),here=norm(location.pathname);
/* The head's links (icon, fonts, stylesheet) are written relative to the first page. Pin them to full addresses so they still point at the right files once the address changes. */
[].forEach.call(d.querySelectorAll('head link[href],.hud a[href]'),function(l){l.href=l.classList.contains('mark')?l.href.split('#')[0]:l.href});
/* Every history entry this script has seen carries a note ({} at least), and the script, not the browser, puts the reader back
   where an entry was left: that is what lets Back and Forward within a page use the TV like any other jump. See back(). */
try{history.replaceState(history.state||{},'',location.href);history.scrollRestoration='manual'}catch(e){soft=false}
function norm(p){return p.replace(/index\.html$/,'')}
/* A mangled #part in a link must not stop a page change halfway. */
function byHash(h){try{return h.length>1?d.getElementById(decodeURIComponent(h.slice(1))):null}catch(e){return null}}
function abs(doc,sel,attr,base){var n=doc.querySelector(sel);return n?new URL(n.getAttribute(attr),base).href:''}
/* A page that never answers is given up on after a while, and loaded the ordinary way. (AbortSignal.timeout would be shorter, but iPhones before 2022 don't have it.) */
function limit(ms){if(!window.AbortController)return {};var c=new AbortController();setTimeout(function(){c.abort()},ms);return {signal:c.signal}}
function go(href,push,was,a,dark){
  if(moving)return;
  if(busy){if(push)queued=function(){go(href,push,was,a)};return}
  moving=true;kept=null;
  var from=location.href,u=new URL(href,from),old=wrap,fresh=null,cur=d.querySelector('link[rel="stylesheet"]');
  hidePeek();d.documentElement.classList.add('moving');
  /* The old page switches off while the next one is fetched. (dark: it already has.) */
  var out=dark?Promise.resolve():new Promise(function(ok){tvOff(old,ok)});
  var page=fetch(u.href,limit(10000)).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(text){
    var doc=new DOMParser().parseFromString(text,'text/html'),nw=doc.querySelector('.wrap'),
        css=abs(doc,'link[rel="stylesheet"]','href',u),homejs=abs(doc,'script[src*="assets/home.js"]','src',u);
    if(!nw||!css||!cur||nw.querySelector('[data-full-load]')||old.querySelector('[data-full-load]'))throw 0;
    var got={doc:doc,nw:nw,homejs:homejs};
    if(cur.href===css)return got;
    /* the other kind of page has its own stylesheet: fetch it switched off, then switch over in one step */
    return new Promise(function(ok,no){
      fresh=d.createElement('link');fresh.rel='stylesheet';fresh.media='not all';fresh.href=css;
      fresh.onload=function(){ok(got)};fresh.onerror=no;d.head.appendChild(fresh);
    });
  });
  Promise.all([page,out]).then(function(r){
    var got=r[0];
    /* Back or Forward was pressed while this page was on its way. Drop it, spare stylesheet and all, and fetch what the address bar asks for. */
    if(push&&location.href!==from){
      if(fresh){fresh.onload=fresh.onerror=null;d.head.removeChild(fresh)}
      /* ...to another part of the page that never left: switch it back on there, as it was (a fresh copy would forget the game) */
      if(norm(location.pathname)===here){
        var s0=history.state||{},t0=byHash(location.hash);
        d.documentElement.classList.remove('moving');tvClear(old);
        if(t0&&s0.y==null)land(t0);else{target=null;jump(s0.y||0)}
        settle();tvOn(old,function(){settle();moving=late=false;arrive(s0,t0);catchUp()});return;
      }
      moving=late=false;go(location.href,false,history.state,null,true);return;
    }
    leavePage();
    if(push){keep(spot(a));history.pushState({},'',u.href);history.scrollRestoration='manual'}
    here=norm(u.pathname);d.title=got.doc.title;
    /* clearing the handlers matters: each one remembers the page it was made on, and so on back to the first */
    if(fresh){fresh.onload=fresh.onerror=null;fresh.media='all';cur.parentNode.removeChild(cur)}
    /* Its links and pictures are written relative to its own address: spell them out, in case the address bar has moved on. */
    ['href','src','data-src'].forEach(function(k){
      [].forEach.call(got.nw.querySelectorAll('['+k+']'),function(n){
        var v=n.getAttribute(k);if(v.charAt(0)!=='#')n.setAttribute(k,new URL(v,u).href);
      });
    });
    var next=d.importNode(got.nw,true);
    /* the top bar is the same everywhere, so the one already on screen stays */
    var bar=old.querySelector('.hud'),spare=next.querySelector('.hud');
    if(bar&&spare)next.replaceChild(bar,spare);
    next.classList.add('swapped');      /* the whole page switches on, so its first block doesn't do it again */
    old.parentNode.replaceChild(next,old);
    tvClear(old);      /* a finished animation holds on to what it moved: let go, so the old page can be cleared from memory */
    [].forEach.call(d.querySelectorAll('script[data-page]'),function(s){s.parentNode.removeChild(s)});
    var t=byHash(u.hash),y=was&&was.y;
    /* a place to go back to is held (kept) while the page finishes arriving: it is taller for a moment, and a phone would land short */
    if(t&&y==null)land(t);else{target=null;if(y){kept=[y,0];put()}else jump(0)}
    setupPage();arrive(was,t);
    if(d.fonts&&d.fonts.ready)d.fonts.ready.then(IB.land);      /* the other stylesheet loads the lettering again, and the page is taller until it has */
    if(got.homejs){var s=d.createElement('script');s.src=got.homejs;s.setAttribute('data-page','');d.head.appendChild(s)}
    d.documentElement.classList.remove('moving');
    tvOn(next,function(){IB.land();settle();moving=false;catchUp()});
  }).catch(function(){out.then(function(){if(u.href===location.href)location.reload();else location.href=u.href})});
}
/* Back or Forward. Another page is fetched. Another part of this page gets the same cut as a clicked jump, to wherever that entry was left. */
function back(s){
  if(busy||moving){late=true;return}      /* halfway through a move: catchUp() comes back to it */
  late=false;
  if(norm(location.pathname)!==here){if(soft)go(location.href,false,s);return}
  /* No note: the browser has just jumped to a #part by itself (reduced motion, or a part this page doesn't have). Leave it be, and leave a
     blank note: where it ended up is written in by the scrolling. */
  if(!s){keep({});return}
  var t=byHash(location.hash),y=s.y;
  cut(function(){if(t&&y==null)land(t);else{target=null;jump(y||0)}},function(){arrive(s,t)});
}
/* When a move ends: first anything Back or Forward asked for meanwhile, so the page ends where the address bar says; then a click that waited. */
function catchUp(){
  var q=queued;queued=null;
  if(late||norm(location.pathname)!==here)back(history.state);else if(q)q();
}
/* The browser can bring back a page frozen halfway through leaving. Put its content back on screen. */
addEventListener('pageshow',function(e){
  if(!e.persisted)return;
  if(wrap)tvClear(wrap);
  d.documentElement.classList.remove('moving');moving=busy=late=false;queued=null;
  load();if(IB.board)IB.board();
});
d.addEventListener('click',function(e){
  if(e.defaultPrevented||e.button)return;
  var t=e.target.closest?e.target:e.target.parentNode;if(!t||!t.closest)return;
  if(t.closest('#snd')){if(AC)on?musicOff():musicOn();return}
  if(t.closest('.totop')){e.preventDefault();toTop();return}
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  var a=t.closest('a[href]');if(!a||a.target||a.hasAttribute('download'))return;
  var u=new URL(a.href,location.href);
  if(u.origin!==location.origin)return;
  if(norm(u.pathname)===norm(location.pathname)){                       /* a jump within this page */
    if(u.hash.length<2){if(u.pathname!==location.pathname||!u.search||u.search===location.search){e.preventDefault();toTop()}return}
    if(u.hash==='#top'){e.preventDefault();toTop();return}
    if(still)return;
    var dest=byHash(u.hash);
    if(dest){e.preventDefault();jumpTo(dest,u.hash,a)}
    return;
  }
  if(!soft||!/(\/|\.html)$/.test(u.pathname))return;
  /* The cafe brings its own scripts, so going there or leaving is an ordinary page load. Newer browsers play the TV across it
     themselves (see @view-transition in base.css). For the rest, switch off here before leaving. */
  if(/\/cafe\/$/.test(norm(u.pathname))||wrap.querySelector('[data-full-load]')){
    if(still||window.CSSViewTransitionRule)return;
    e.preventDefault();if(busy||moving)return;
    moving=true;tvOff(wrap,function(){location.href=u.href});return;
  }
  e.preventDefault();go(u.href,true,null,a);
});
/* Pointing at a link, or putting a finger on it, starts fetching that page, so it's usually there by the time of the click. */
var warmed={};
function warm(e){
  var a=soft&&e.target.closest&&e.target.closest('a[href]');if(!a||a.target)return;
  var u=new URL(a.href,location.href),k=u.origin+u.pathname;
  if(u.origin!==location.origin||warmed[k]||norm(u.pathname)===here||!/(\/|\.html)$/.test(u.pathname)||(navigator.connection&&navigator.connection.saveData))return;
  warmed[k]=1;fetch(k).then(function(r){return r.text()}).catch(function(){warmed[k]=0});
}
d.addEventListener('pointerover',warm,{passive:true});d.addEventListener('touchstart',warm,{passive:true});
addEventListener('popstate',function(e){back(e.state)});

/* CONTINUE? counts down from nine, over and over, on every page that asks. */
if(!calm)setInterval(function(){var c=d.querySelector('.count');if(c&&!d.hidden)c.textContent=(+c.textContent+9)%10},1000);

/* A reload, or Back from another site: the reader goes back where this entry was left, and stays there while the page finishes arriving. */
if(history.state&&history.state.y!=null){kept=[history.state.y,0];put()}
setupPage();
addEventListener('load',function(){IB.land()});
if(d.fonts&&d.fonts.ready)d.fonts.ready.then(function(){IB.land()});
})();
