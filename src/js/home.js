(function(){
'use strict';
var IB=window.IB||{},calm=!!IB.calm,relock=function(){};
if(!document.getElementById('words')||document.getElementById('words').firstChild)return;
function $(id){return document.getElementById(id)}
if(/[?&]ads=preview/.test(location.search))document.querySelectorAll('.ad').forEach(function(a){a.hidden=false});

var level=IB.level,timers=[],watchers=[],dead=false;
function every(fn,ms){var id=setInterval(fn,ms);timers.push(id);return id}
function watch(fn,opt,el){if('IntersectionObserver' in window){var o=new IntersectionObserver(fn,opt);o.observe(el);watchers.push(o)}}

/* ---------- Pro tips: typed out, moving on by themselves; NEXT TIP still works ---------- */
var tipEl=document.querySelector('.tip'),now=$('tip-now'),tips=[now.textContent.trim()],total=+tipEl.getAttribute('data-total')||1,
    count=$('tip-count'),live=$('tip-live'),nextBtn=$('tip-next'),bar=$('tip-bar'),
    ti=0,typing=null,WAIT=7000,remain=WAIT,hover=false,tipSeen=true;
function showTip(instant,manual){
  clearInterval(typing);typing=null;remain=WAIT;bar.style.width='0';
  var text=tips[ti],n=0;
  count.textContent='PRO TIP '+(ti+1).toLocaleString('en-US')+' OF '+Math.max(tips.length,total).toLocaleString('en-US');
  /* screen readers always find the tip that's showing, but only hear it unasked when NEXT TIP asked for it */
  live.setAttribute('aria-live',manual?'polite':'off');live.textContent=text;
  if(instant||calm){now.textContent=text;return}
  now.textContent='';
  typing=every(function(){
    n++;now.textContent=text.slice(0,n);
    if(n>=text.length){clearInterval(typing);typing=null}
  },22);
}
function keyFocus(e){try{return e.matches(':focus-visible')}catch(x){return false}}
nextBtn.hidden=false;
/* A fresh order on every load. The box waits for the list, then opens on a random tip.
   The closing joke (the last line of the file) stays last. If the list can't load, the built-in tip shows. */
function shuffle(list){
  var end=list.pop();
  for(var i=list.length-1;i>0;i--){var k=Math.floor(Math.random()*(i+1)),t=list[i];list[i]=list[k];list[k]=t}
  list.push(end);return list;
}
if(window.fetch){
  now.textContent='';
  fetch(tipEl.getAttribute('data-src')).then(function(r){return r.ok?r.text():''}).then(function(t){
    if(dead)return;
    var list=t.split('\n').map(function(s){return s.trim()}).filter(Boolean);
    if(list.length>1){tips=shuffle(list);total=list.length;ti=0}
    showTip(false,false);
  }).catch(function(){if(!dead)showTip(true,false)});
}else showTip(true,false);
nextBtn.addEventListener('click',function(){
  if(typing){clearInterval(typing);typing=null;now.textContent=tips[ti];return}
  ti=(ti+1)%tips.length;showTip(false,true);
});
if(!calm){
  $('tip-timer').hidden=false;
  tipEl.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')hover=true});
  tipEl.addEventListener('pointerleave',function(){hover=false});
  watch(function(e){tipSeen=e[0].isIntersecting},{threshold:.5},tipEl);
  every(function(){
    if(typing||hover||!tipSeen||document.hidden||keyFocus(nextBtn))return;
    remain-=100;bar.style.width=Math.round((1-remain/WAIT)*12)/12*100+'%';
    if(remain<=0){ti=(ti+1)%tips.length;showTip(false,false)}
  },100);
}

/* ---------- Quest select: one detail window at a time, and the cursor wanders until you take over ---------- */
var grid=document.querySelector('.quests'),tiles=[].slice.call(grid.querySelectorAll('.tile')),openTile=null,gridSeen=false,over=false,hot=-1,at=-1;
function shutTile(t,quick){
  var b=t.querySelector('.q'),m=t.parentNode.querySelector('.more');
  b.setAttribute('aria-expanded','false');m.classList.remove('open');IB.tvClear(m);
  if(!quick){m.classList.add('shut');IB.tvOff(m,function(){m.classList.remove('shut');IB.tvClear(m)})}
}
/* There is one cursor. It goes to the tile the visitor points at or has the keyboard on, whichever came last, or else sits on the open one. */
function pick(i){if(at>=0)tiles[at].classList.remove('pick');at=i;if(i>=0)tiles[i].classList.add('pick')}
function keyed(){var a=document.activeElement;return grid.contains(a)&&keyFocus(a)?tiles.indexOf(a.closest('.tile')):-1}
function rest(){var k=keyed();pick(hot>=0?hot:k>=0?k:tiles.indexOf(openTile))}
tiles.forEach(function(t,i){
  var b=t.querySelector('.q');if(!b)return;
  b.addEventListener('click',function(){
    var y=t.getBoundingClientRect().top,m=t.parentNode.querySelector('.more');
    if(openTile===t){shutTile(t);openTile=null;rest();return}
    if(openTile)shutTile(openTile,true);
    openTile=t;pick(i);b.setAttribute('aria-expanded','true');IB.tvClear(m);m.classList.remove('shut');m.classList.add('open');
    /* closing a window further up moves everything: keep the tile under the visitor's finger */
    var dy=t.getBoundingClientRect().top-y;
    if(Math.abs(dy)>1)try{scrollBy({top:dy,left:0,behavior:'instant'})}catch(e){scrollBy(0,dy)}
    IB.tvOn(m);
  });
  t.addEventListener('pointerenter',function(e){if(e.pointerType!=='touch'){hot=i;pick(i)}});
  t.addEventListener('pointerleave',function(){if(hot===i){hot=-1;rest()}});
  b.addEventListener('focus',function(){if(keyFocus(b))pick(i)});
  b.addEventListener('blur',rest);
});
if(!calm){
  grid.addEventListener('pointerenter',function(e){if(e.pointerType!=='touch')over=true});
  grid.addEventListener('pointerleave',function(){over=false});
  watch(function(e){gridSeen=e[0].isIntersecting},{},grid);
  every(function(){
    if(!gridSeen||over||openTile||document.hidden||keyed()>=0)return;
    /* pick among the tiles on screen, so there is always one moving in view */
    var vis=tiles.map(function(t,i){var r=t.getBoundingClientRect();return r.top>-40&&r.bottom<innerHeight+40&&i!==at?i:-1}).filter(function(i){return i>=0});
    pick(vis.length?vis[Math.floor(Math.random()*vis.length)]:-1);
  },2100);
}

/* ---------- Attempted Hacks: the board, the decoy login and the ending. The score itself lives in base.js. ---------- */
var RANKS=['HARMLESS','CURIOUS','SNEAKY','MENACE','DANGEROUS','MASTER HACKER'],hacks=$('hacks'),win=$('win');
IB.board=function(k,first){
  var s=IB.score,n=IB.found();
  $('threat').textContent=RANKS[n];$('tries').textContent=s.tries;
  [].forEach.call($('meter').children,function(e,i){e.className=i<n?'lit':''});
  [].forEach.call(hacks.querySelectorAll('.ways li'),function(li){
    var w=li.getAttribute('data-way'),c=s[w];
    li.classList.toggle('found',c>0);
    li.querySelector('.state').textContent=c?'FOUND'+(c>1?' X'+c:''):'NOT FOUND';
    if(first&&w===k)IB.tvOn(li);
  });
  $('again').hidden=!s.tries&&!n;
  if(win.hidden===(n===5)){win.hidden=n<5;if(first)IB.tvOn(win)}
};
/* The login: eight real passwords from the lists of most-used ones. A wrong guess says how many letters sit in the right
   place, which is always enough to work it out in four. Used buttons stay in the tab order, so the keyboard never loses its place. */
var SETS=['PASSWORD MIDNIGHT PRINCESS SUNSHINE JENNIFER MICHELLE VICTORIA WHATEVER','MAVERICK MERCEDES MICHELLE PASSWORD PRINCESS STARWARS SUNSHINE SUPERMAN',
          'PASSWORD MIDNIGHT PRINCESS SUNSHINE MICHELLE VICTORIA WHATEVER STARWARS','PASSWORD MIDNIGHT PRINCESS SUNSHINE MICHELLE MAVERICK STARWARS SUPERMAN'],
    words,secret,left,setAt=Math.floor(Math.random()*SETS.length),keys=$('words'),said=$('login-out');
function guesses(){return left+(left===1?' GUESS':' GUESSES')+' LEFT.'}
/* The line under the buttons goes live with the first thing the visitor does, so nobody hears "4 guesses left" just for arriving. */
function tell(text){said.setAttribute('aria-live','polite');said.textContent=text}
function newLogin(){
  words=SETS[setAt++%SETS.length].split(' ');left=4;
  for(var i=words.length-1;i>0;i--){var k=Math.floor(Math.random()*(i+1)),t=words[i];words[i]=words[k];words[k]=t}
  secret=words[Math.floor(Math.random()*words.length)];
  words.forEach(function(w,i){var b=keys.children[i];b.textContent=w;b.removeAttribute('aria-disabled');b.className=''});
}
function rule(b,text){b.setAttribute('aria-disabled','true');var i=document.createElement('i');i.textContent=' '+text;b.appendChild(i)}
function guess(b){
  if(b.getAttribute('aria-disabled'))return;
  var w=words[[].indexOf.call(keys.children,b)],n=0;
  if(w===secret){
    [].forEach.call(keys.children,function(x){x.setAttribute('aria-disabled','true')});
    b.className='right';tell('ACCESS GRANTED: '+w+'. INSIDE: ONE EMPTY FOLDER.');
    var news=IB.bump('login');if(news)IB.say('YOU GUESSED THE PASSWORD.',news);return;
  }
  for(var i=0;i<w.length;i++)if(w.charAt(i)===secret.charAt(i))n++;
  left--;IB.bump('tries');
  if(!left){var was=secret;newLogin();tell('LOCKED OUT. IT WAS '+was+'. THERE IS A NEW PASSWORD NOW. '+guesses());return}
  rule(b,n+' RIGHT');tell(w+': '+(n?n+(n===1?' LETTER':' LETTERS')+' IN THE RIGHT PLACE. ':'NOTHING IN THE RIGHT PLACE. ')+guesses());
}
for(var wi=0;wi<8;wi++){var wb=document.createElement('button');wb.type='button';keys.appendChild(wb)}
keys.addEventListener('click',function(e){var b=e.target.closest('button');if(b)guess(b)});
newLogin();said.textContent=guesses();
$('again').addEventListener('click',function(){
  IB.reset();relock();document.documentElement.classList.remove('cheat');endShow();newLogin();tell('STARTED OVER. '+guesses());tv.classList.remove('fixed');tvLabel();
  $('hacks-h').tabIndex=-1;$('hacks-h').focus({preventScroll:true});
});
IB.board();

/* ---------- Secret level: a shift cipher, then a riddle. The prize is encrypted with the answer, so it isn't in here. ---------- */
(function(){
  var box=$('vault'),win=$('q11'),cip=$('cipher'),raw=cip.textContent,n=0,out=$('verdict'),ans=$('answer'),bad=0,working=false,
      NOPE=['NOPE. THE CHEST SNICKERS.','THE LOCK DOES NOT EVEN BLINK.','CLOSE! (NOT REALLY.)','THAT KEY JUST SNAPPED OFF.'];
  if(!window.crypto||!crypto.subtle||!window.TextEncoder){out.textContent='This lock needs a newer browser.';return}
  $('wheel').hidden=$('guess').hidden=$('ask').hidden=false;IB.stage=0;      /* a fresh, locked chest: hints start over with it */
  $('ask').addEventListener('click',function(){out.textContent=IB.hint()});
  function turn(by){
    n=(n+by+26)%26;$('turned').textContent='SHIFT '+n;
    cip.textContent=raw.replace(/[A-Z]/g,function(l){return String.fromCharCode((l.charCodeAt(0)-65-n+26)%26+65)});
    if(IB.stage<2)IB.stage=/\bWHAT\b/.test(cip.textContent)?1:0;
  }
  $('turn-back').addEventListener('click',function(){turn(-1)});
  $('turn-on').addEventListener('click',function(){turn(1)});
  function bytes(k){return Uint8Array.from(atob(win.getAttribute('data-'+k)),function(c){return c.charCodeAt(0)})}
  function tryKey(word){
    return crypto.subtle.importKey('raw',new TextEncoder().encode(word),'PBKDF2',false,['deriveKey']).then(function(k){
      return crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes('salt'),iterations:200000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['decrypt']);
    }).then(function(k){return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes('iv')},k,bytes('prize'))}).then(function(b){return new TextDecoder().decode(b)});
  }
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
  function open(code){
    /* The lock was a tall thing and the prize is a short one: on a phone the code could end up above the top of the screen. Bring it into view. */
    function show(){
      var r=l.getBoundingClientRect(),y=Math.max(0,Math.round(scrollY+r.top-16));
      if(r.top<8||l.querySelector('.prize').getBoundingClientRect().bottom>innerHeight-8)try{scrollTo({top:y,left:0,behavior:'instant'})}catch(e){scrollTo(0,y)}
    }
    var l=el('div','vault loot'),row=el('div','row'),copy=el('button','','COPY CODE'),mail=el('a','mail','START A JOB WITH IT'),green=el('button');
    function name(on){green.textContent='GREEN SCREEN: '+(on?'ON':'OFF');green.setAttribute('aria-pressed',on)}
    copy.type=green.type='button';IB.green=name;
    copy.addEventListener('click',function(){
      if(navigator.clipboard)navigator.clipboard.writeText(code).then(function(){copy.textContent='COPIED!'},function(){copy.textContent='COPY IT BY HAND'});
      else copy.textContent='COPY IT BY HAND';
    });
    mail.href=IB.mail("It's broke, and I cracked the code: "+code);
    green.addEventListener('click',function(){name(IB.cheat())});
    var h=el('h4','','CHEST OPENED');h.tabIndex=-1;l.appendChild(h);
    l.appendChild(el('p','','Your secret discount code. Put it in your email when you start a job, and write it down: the chest locks again when you leave.'));
    l.appendChild(el('p','prize',code));
    row.appendChild(copy);row.appendChild(mail);row.appendChild(green);l.appendChild(row);
    l.appendChild(el('p','','You also unlocked green screen mode. And you just broke a Caesar cipher, about 2,000 years old. It only has 25 possible keys, which is why nobody trusts it with a password.'));
    IB.stage=2;working=false;box.replaceWith(l);show();relock=function(){l.replaceWith(box);IB.green=null;relock=function(){};ans.value='';bad=0;IB.stage=0;turn(-n);out.textContent=''};IB.tvOn(l);try{h.focus({preventScroll:true})}catch(e){}
    IB.say('CHEST OPENED.',IB.bump('chest'));
    name(document.documentElement.classList.contains('cheat')||IB.cheat());
  }
  function check(){
    /* "a something" and "the something" count too: every word of the guess is tried as the key */
    var words=ans.value.toUpperCase().replace(/[^A-Z0-9 ]/g,'').split(' ').filter(function(w,i,a){return w.length>1&&a.indexOf(w)===i}),i=0;
    if(working)return;
    if(!words.length){out.textContent='Type an answer first.';return}
    working=true;out.textContent='TRYING THE KEY...';
    (function next(){
      if(dead)return;
      if(i>=words.length){
        working=false;bad++;IB.bump('tries');
        out.textContent=NOPE[(bad-1)%NOPE.length]+(bad>1?' HINT: '+IB.hint():'');
        box.classList.remove('nope');void box.offsetWidth;box.classList.add('nope');return;
      }
      tryKey(words[i++]).then(function(code){if(!dead)open(code)},next);
    })();
  }
  $('unlock').addEventListener('click',check);
  ans.addEventListener('keydown',function(e){if(e.key==='Enter')check()});
})();

/* ---------- The TV: START A JOB fixes it, you get to see it, and then the jump to CONTINUE happens ---------- */
var tv=$('tv'),start=document.querySelector('.start'),label=start.textContent,zapping=false,pass=false,waits=[];
function later(fn,ms){waits.push(setTimeout(fn,ms))}
function zap(then,fixed){
  zapping=true;
  var r=tv.getBoundingClientRect(),hidden=r.top<0||r.bottom>innerHeight,wait=hidden?450:0;
  if(hidden)scrollTo({top:Math.max(0,scrollY+r.top-20),behavior:'smooth'});
  later(function(){tv.classList.remove('fixed');tv.classList.add('zap')},wait);
  later(function(){
    tv.classList.remove('zap');tv.classList.add('fixed');
    if(then)start.textContent='FIXED!';
    tvLabel();if(fixed)fixed();
  },wait+420);
  later(function(){zapping=false;if(then)then()},wait+(then?1750:500));
}
function endShow(){waits.forEach(clearTimeout);waits=[];zapping=false;tv.classList.remove('zap');start.textContent=label;start.style.minWidth=''}
function skipShow(){endShow();tv.classList.add('fixed');tvLabel()}
function leaveNow(){pass=true;endShow();start.click();pass=false}
/* Going somewhere else during the show (another link, Back, leaving the page) calls the trip to CONTINUE off. */
function stay(){if(start.textContent!==label)skipShow()}
function astray(e){
  var a=e.target.closest&&e.target.closest('a[href],.totop');
  if(a&&a!==start&&!a.target&&!e.button&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)stay();
}
document.addEventListener('click',astray,true);addEventListener('popstate',stay);addEventListener('pagehide',stay);
start.addEventListener('click',function(e){
  if(pass||calm||(zapping&&start.textContent===label)||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  if(zapping&&start.textContent!==label){skipShow();return}      /* a second press skips the show */
  e.preventDefault();waits.forEach(clearTimeout);waits=[];
  start.style.minWidth=start.offsetWidth+'px';start.style.textAlign='center';start.textContent='FIXING...';zap(leaveNow);
});
/* Whacking the TV: one of the five ways in. It works from the keyboard too. */
function tvLabel(){tv.setAttribute('aria-label',tv.classList.contains('fixed')?'An old TV with a happy face. It works now. Whack it again.':'An old TV with a sad face, wired to a smoking game console. Whack it.')}
function whack(){
  if(zapping)return;
  if(tv.classList.contains('fixed')&&IB.score.tv){tv.classList.remove('fixed');tvLabel();return}
  function won(){if(!dead){var news=IB.bump('tv');if(news)IB.say('GOOD WHACK. THE TV WORKS.',news)}}
  if(calm){tv.classList.add('fixed');tvLabel();won();return}
  zap(null,won);
}
tv.setAttribute('role','button');tv.setAttribute('tabindex','0');tvLabel();
tv.addEventListener('click',whack);
tv.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)whack()}});

/* ---------- Scroller (the starfield, music and level meter live in base.js) ---------- */
var rc=$('scroller'),rx=rc.getContext('2d'),RW=0,dpr=1,seen=true,font='16px "Press Start 2P","Courier New",monospace',
    MSG='ITSBROKE.WTF PRESENTS ... CRACKED BY: YOU ... FIXED BY: ME ... PHONES + CONSOLES + PCS + CURSED WI-FI ... NO SERIAL NUMBER REQUIRED ... GREETZ TO EVERYONE WHO BACKS UP THEIR STUFF ... NO GREETZ TO GAS STATION CHARGERS ... WORLD: NORTH DAKOTA, THE 701 ... PRESS START A JOB TO CONTINUE ...     ',
    HUE=['#FFE14D','#FF6FB5','#3DE8FF','#7CFF6B'],off=0,CW=18;
function sizeScroller(){dpr=Math.min(window.devicePixelRatio||1,2);RW=rc.clientWidth;rc.width=Math.round(RW*dpr);rc.height=Math.round(56*dpr)}
function drawScroller(t,boost,k){
  rx.setTransform(dpr,0,0,dpr,0,0);rx.clearRect(0,0,RW,56);rx.font=font;rx.textBaseline='middle';
  if(calm){rx.fillStyle=HUE[0];rx.textAlign='center';rx.fillText(RW<620?'CRACKED BY: YOU':'CRACKED BY: YOU ... FIXED BY: ME',RW/2,29);return}
  var total=MSG.length*CW,first=Math.floor(off/CW);
  for(var i=first;i*CW-off<RW;i++){
    var ch=MSG.charAt(((i%MSG.length)+MSG.length)%MSG.length);if(ch===' ')continue;
    var x=i*CW-off,y=29+Math.round(Math.sin(x*.022+t*.004)*(9+boost*8));
    rx.fillStyle=HUE[(Math.floor(i/6)+Math.floor(t/400))%4];rx.fillText(ch,x,y);
  }
  off+=1.6*k;if(off>total)off-=total;
}
watch(function(e){seen=e[0].isIntersecting},{},rc);
/* k is how many 60ths of a second have gone by, so the text runs at one speed on 60, 90 and 120 Hz screens. */
var was=0;
function frame(t){
  if(dead)return;
  if(!calm)requestAnimationFrame(frame);
  var dt=t-was;if(!calm&&dt<12)return;was=t;
  if(seen||calm)drawScroller(t,level(),Math.min(dt,100)/16.67);
}
function resize(){sizeScroller();if(calm)frame(0)}
addEventListener('resize',resize);sizeScroller();
if(calm){frame(0)}else requestAnimationFrame(frame);
if(document.fonts&&document.fonts.load)document.fonts.load('16px "Press Start 2P"').then(function(){if(calm&&!dead)frame(0)});
IB.land();      /* the pieces that needed a script are in place now: check that a jump here still lands where it should */
/* Called by base.js when the visitor moves to another page: stop every timer this page started. */
IB.leave=function(){dead=true;IB.board=IB.green=null;waits.forEach(clearTimeout);start.textContent=label;timers.forEach(clearInterval);watchers.forEach(function(o){o.disconnect()});removeEventListener('resize',resize);
  document.removeEventListener('click',astray,true);removeEventListener('popstate',stay);removeEventListener('pagehide',stay)};
})();
