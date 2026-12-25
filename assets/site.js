/* Shared by every page: motion preference, starfield, music, page-to-page loading, reveals and back-to-top. */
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
var warp=0,sc=d.createElement('canvas'),sx=sc.getContext('2d'),SW=0,SH=0,stars=[],TINT=['#32266A','#5A49A6','#9C8BE0'];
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
  var boost=Math.max(level(),warp),streak=1+Math.round(warp*6);
  if(warp>0&&!busy)warp=Math.max(0,warp-.06*k);      /* ease back to cruising speed after a jump */
  sx.clearRect(0,0,SW,SH);
  for(var i=0;i<stars.length;i++){
    var s=stars[i];s.x-=s.z*.12*k*(1+boost*5);if(s.x<0){s.x+=SW;s.y=Math.random()*SH}
    sx.fillStyle=TINT[s.z-1];sx.fillRect(s.x|0,s.y|0,streak,1);
  }
  if(on)drawEq();
}
/* Drawn 30 times a second whatever the screen's own rate. The stars move in 3-pixel steps, so more frames only cost battery. */
var drawn=0;
function loop(t){requestAnimationFrame(loop);var dt=t-drawn;if(dt<30)return;drawn=t;draw(Math.min(dt,100)/16.67)}
addEventListener('resize',function(){size();if(calm)draw()});
size();if(calm)draw();else requestAnimationFrame(loop);

/* ---------- Per-page setup: runs on first load and again after every page change ---------- */
var wrap,rest,show,hues={};
function setupPage(){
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
  if(calm)return;
  /* Blocks that start below the fold scan in the first time they're reached. What's on screen is left alone. */
  show=new IntersectionObserver(function(es){
    es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');show.unobserve(e.target)}});
  },{rootMargin:'0px 0px -48px 0px'});
  [].forEach.call(d.querySelectorAll('main>*,.foot,.cards>li,.os>div'),function(b){
    if(b.getBoundingClientRect().top>innerHeight*.94){b.classList.add('rv');show.observe(b)}
  });
}
/* ---------- Announcements, the visitor and the cheat code ---------- */
var toast,toastT;
function say(msg){
  if(!toast){toast=d.createElement('p');toast.className='toast';toast.setAttribute('role','status');d.body.appendChild(toast)}
  clearTimeout(toastT);toast.classList.remove('on');toast.textContent=msg;void toast.offsetWidth;toast.classList.add('on');
  toastT=setTimeout(function(){toast.classList.remove('on')},Math.max(4200,msg.length*95));
}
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
/* What this visitor has got up to. Lives in memory, so it survives page changes and ends with the visit. */
IB.score={keys:0,alien:0,cheat:0,chest:0};
IB.bump=function(k){IB.score[k]++;if(IB.board)IB.board(k)};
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
    me.classList.remove('up');me.style.visibility='visible';me.classList.add('got');IB.bump('alien');say(IB.hint());
    setTimeout(function(){if(peek===me)hidePeek();peekSoon(20000)},calm?0:260);
  });
  clearTimeout(peekT);peekT=setTimeout(function(){hidePeek();peekSoon(14000+Math.random()*12000)},4700);
}
/* Up up down down left right left right B A. On a phone: five quick taps on the arcade cabinet's control panel. */
var CODE='ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(' '),keyAt=0,taps=0,tapT;
function cheat(){var on=d.documentElement.classList.toggle('cheat');say(on?'CHEAT ACTIVATED: GREEN SCREEN MODE':'CHEAT OFF. BACK TO COLOR.');return on}
IB.cheat=cheat;
d.addEventListener('keydown',function(e){
  if(e.target&&e.target.tagName==='INPUT')return;
  var k=e.key&&e.key.length===1?e.key.toLowerCase():e.key;
  keyAt=k===CODE[keyAt]?keyAt+1:(k===CODE[0]?(keyAt===2?2:1):0);
  if(keyAt===CODE.length){keyAt=0;IB.bump('cheat');cheat()}
});
d.addEventListener('click',function(e){
  if(!e.target.closest||!e.target.closest('.deck'))return;
  clearTimeout(tapT);tapT=setTimeout(function(){taps=0},1500);
  if(++taps===5){taps=0;IB.bump('cheat');cheat()}
});
function leavePage(){
  hidePeek();
  if(IB.leave){try{IB.leave()}catch(e){}IB.leave=null}
  if(rest)rest.disconnect();if(show)show.disconnect();rest=show=null;
}

/* ---------- Back to top: power the screen off here, power it on at the top ---------- */
var busy=false;
function jump(y){
  var r=d.documentElement,was=r.style.scrollBehavior;
  /* 'instant' overrides the page's smooth scrolling; the style swap covers browsers that don't know the word */
  r.style.scrollBehavior='auto';
  try{scrollTo({top:y||0,left:0,behavior:'instant'})}catch(e){scrollTo(0,y||0)}
  requestAnimationFrame(function(){r.style.scrollBehavior=was});
}
function focusTop(){var m=d.querySelector('.hud .mark');if(m)try{m.focus({preventScroll:true})}catch(e){}}
function origin(){wrap.style.transformOrigin='50% '+Math.round(scrollY+innerHeight/2-wrap.offsetTop)+'px'}
function toTop(){
  if(busy||moving)return;
  if(calm||!wrap||!wrap.animate){jump();focusTop();return}
  busy=true;origin();
  var w=wrap;
  /* off: squash to a bright line, then pinch the line to a dot */
  w.animate([{transform:'none',filter:'none'},
             {transform:'scale(1,.004)',filter:'brightness(5)',offset:.55},
             {transform:'scale(0,.004)',filter:'brightness(8)'}],{duration:360,easing:'cubic-bezier(.4,0,.8,.2)',fill:'forwards'})
  .onfinish=function(){
    jump();focusTop();origin();
    /* on: the dot opens to a line, the line opens to the page */
    var up=w.animate([{transform:'scale(0,.004)',filter:'brightness(8)'},
                      {transform:'scale(1,.004)',filter:'brightness(5)',offset:.4},
                      {transform:'none',filter:'none'}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
    up.onfinish=function(){w.getAnimations().forEach(function(x){x.cancel()});w.style.transformOrigin='';busy=false;catchUp()};
  };
}

/* ---------- Jumps within a page: warp there instead of scrolling ----------
   Back to Top switches the screen off and on. A jump to a section is its own thing: the page rushes
   toward you and fades, the stars streak past, and the destination pulls into place and blinks. */
function warpTo(dest,hash){
  if(busy||moving)return;
  busy=true;d.documentElement.classList.add('moving');
  var w=wrap,y=Math.max(0,Math.round(dest.getBoundingClientRect().top+scrollY-16));   /* measured before anything moves */
  origin();warp=1.3;
  w.animate([{transform:'none',opacity:1},{transform:'scale(1.4)',opacity:0}],{duration:240,easing:'steps(6)',fill:'forwards'})
  .onfinish=function(){
    try{history.replaceState({y:scrollY,i:idx},'');idx++;history.pushState({i:idx},'',hash)}catch(e){}
    jump(y);origin();
    var inn=w.animate([{transform:'scale(.7)',opacity:0},{transform:'none',opacity:1}],{duration:320,easing:'steps(8)'});
    inn.onfinish=function(){
      w.getAnimations().forEach(function(x){x.cancel()});w.style.transformOrigin='';busy=false;d.documentElement.classList.remove('moving');catchUp();
      dest.classList.remove('landed');void dest.offsetWidth;dest.classList.add('landed');
      if(!dest.hasAttribute('tabindex'))dest.setAttribute('tabindex','-1');
      try{dest.focus({preventScroll:true})}catch(e){}
    };
  };
}

/* ---------- Page changes without a reload, so the music never stops ----------
   A link to another page of this site is fetched and its content swapped in. Anything unexpected
   (a failed fetch, a page built differently, an old browser) falls back to an ordinary page load. */
var soft=!!(window.fetch&&window.DOMParser&&window.URL&&window.Promise&&history.pushState),here=norm(location.pathname),moving=false,
    idx=(history.state&&history.state.i)||0;      /* this page's place in the visit, so Back and Forward slide the right way */
/* The head's links (icon, fonts, stylesheet) are written relative to the first page. Pin them to full addresses so they still point at the right files once the address changes. */
[].forEach.call(d.querySelectorAll('head link[href],.hud a[href]'),function(l){l.href=l.classList.contains('mark')?l.href.split('#')[0]:l.href});
try{history.replaceState(history.state,'',location.href)}catch(e){soft=false}
function norm(p){return p.replace(/index\.html$/,'')}
/* A mangled #part in a link must not stop a page change halfway. */
function byHash(h){try{return h.length>1?d.getElementById(decodeURIComponent(h.slice(1))):null}catch(e){return null}}
function abs(doc,sel,attr,base){var n=doc.querySelector(sel);return n?new URL(n.getAttribute(attr),base).href:''}
var leaving=[];
function slideAll(w,frames,opt,done){
  var parts=[].filter.call(w.querySelectorAll('main>*,.foot'),function(e){return e.getClientRects().length}),last;
  parts.forEach(function(e){last=e.animate(frames,opt);if(opt.fill)leaving.push(last)});
  if(last)last.onfinish=done;else done();
}
function go(href,push,y,back){
  if(moving||busy)return;moving=true;
  var u=new URL(href,location.href),dir=back?1:-1,old=wrap,slide=!calm&&old&&old.animate,fresh=null,
      cur=d.querySelector('link[rel="stylesheet"]');
  /* The old screen scrolls off (left going forward, right going back) while the next page is fetched. */
  d.documentElement.classList.add('moving');
  var out=slide?new Promise(function(done){
    slideAll(old,[{transform:'none'},{transform:'translateX('+dir*110+'vw)'}],{duration:240,easing:'steps(9)',fill:'forwards'},done);
  }):Promise.resolve();
  var page=fetch(u.href).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(text){
    var doc=new DOMParser().parseFromString(text,'text/html'),nw=doc.querySelector('.wrap'),
        css=abs(doc,'link[rel="stylesheet"]','href',u),homejs=abs(doc,'script[src*="assets/home.js"]','src',u);
    if(!nw||!css||!cur)throw 0;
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
    leavePage();
    if(push){try{history.replaceState({y:scrollY,i:idx},'')}catch(e){}idx++;history.pushState({i:idx},'',u.href)}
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
    old.parentNode.replaceChild(next,old);
    /* a finished slide still holds on to what it moved: let go, so the old page can be cleared from memory */
    if(old.getAnimations)old.getAnimations({subtree:true}).forEach(function(x){x.cancel()});
    leaving.forEach(function(x){x.cancel()});leaving=[];
    [].forEach.call(d.querySelectorAll('script[data-page]'),function(s){s.parentNode.removeChild(s)});
    var t=byHash(u.hash);
    if(t){jump(0);jump(Math.max(0,Math.round(t.getBoundingClientRect().top+scrollY-16)))}else jump(y||0);
    setupPage();focusTop();
    if(got.homejs){var s=d.createElement('script');s.src=got.homejs;s.setAttribute('data-page','');d.head.appendChild(s)}
    function done(){d.documentElement.classList.remove('moving');moving=false;catchUp()}
    /* ...and the new screen scrolls in from the other side. */
    if(slide)slideAll(next,[{transform:'translateX('+(-dir*110)+'vw)'},{transform:'none'}],{duration:300,easing:'steps(11)'},done);
    else done();
  }).catch(function(){location.href=u.href});
}
/* Back or Forward pressed during a page change or a jump: once things settle, go where the address bar says. */
function catchUp(){if(soft&&!moving&&!busy&&norm(location.pathname)!==here)go(location.href,false,history.state&&history.state.y,true)}
/* The browser can bring back a page frozen halfway through leaving. Put its content back on screen. */
addEventListener('pageshow',function(e){
  if(!e.persisted)return;
  if(wrap&&wrap.getAnimations)wrap.getAnimations({subtree:true}).filter(function(x){return !x.animationName}).forEach(function(x){x.cancel()});
  d.documentElement.classList.remove('moving');moving=busy=false;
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
    if(u.hash.length<2){if(u.pathname!==location.pathname||!u.search){e.preventDefault();toTop()}return}
    if(calm||!wrap||!wrap.animate)return;
    if(u.hash==='#top'){e.preventDefault();toTop();return}
    var dest=byHash(u.hash);
    if(dest){e.preventDefault();warpTo(dest,u.hash)}
    return;
  }
  if(!soft||!/(\/|\.html)$/.test(u.pathname))return;
  e.preventDefault();go(u.href,true);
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
addEventListener('popstate',function(e){
  var i=(e.state&&e.state.i)||0,back=i<idx;idx=i;
  if(!soft||norm(location.pathname)===here)return;      /* a jump within the page: the browser handles it */
  go(location.href,false,e.state&&e.state.y,back);
});

setupPage();
})();
