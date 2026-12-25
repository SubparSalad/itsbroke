(function(){
'use strict';
var IB=window.IB||{},calm=!!IB.calm;
function $(id){return document.getElementById(id)}
if(/[?&]ads=preview/.test(location.search))document.querySelectorAll('.ad').forEach(function(a){a.hidden=false});

var blip=IB.blip,level=IB.level,timers=[],watchers=[],dead=false;
function every(fn,ms){var id=setInterval(fn,ms);timers.push(id);return id}
function watch(fn,opt,el){if('IntersectionObserver' in window){var o=new IntersectionObserver(fn,opt);o.observe(el);watchers.push(o)}}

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
  typing=every(function(){
    n++;now.textContent=text.slice(0,n);
    if(manual&&n%3===0)blip(84);
    if(n>=text.length){clearInterval(typing);typing=null}
  },22);
}
function keyFocus(){try{return nextBtn.matches(':focus-visible')}catch(e){return false}}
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
    live.textContent=tips[ti];showTip(false,false);
  }).catch(function(){if(!dead)showTip(true,false)});
}else showTip(true,false);
nextBtn.addEventListener('click',function(){
  if(typing){clearInterval(typing);typing=null;now.textContent=tips[ti];return}
  ti=(ti+1)%tips.length;blip(72);showTip(false,true);
});
if(!calm){
  $('tip-timer').hidden=false;
  tipEl.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')hover=true});
  tipEl.addEventListener('pointerleave',function(){hover=false});
  watch(function(e){tipSeen=e[0].isIntersecting},{threshold:.5},tipEl);
  every(function(){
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
    m.classList.remove('shut');
    if(!open&&!calm){m.classList.add('shut');setTimeout(function(){m.classList.remove('shut')},200)}
  });
});

/* ---------- Continue countdown ---------- */
var cnt=$('count'),cv=9;
if(!calm)every(function(){if(document.hidden)return;cv=cv>0?cv-1:9;cnt.textContent=cv;if(cv===0)blip(60)},1000);

/* ---------- Scroller (the starfield, music and level meter live in base.js) ---------- */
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
watch(function(e){seen=e[0].isIntersecting},{},rc);
function frame(t){
  var boost=level();
  if(dead)return;
  if(seen||calm)drawScroller(t,boost);
  if(!calm)requestAnimationFrame(frame);
}
function resize(){sizeScroller();if(calm)frame(0)}
addEventListener('resize',resize);sizeScroller();
if(calm){frame(0)}else requestAnimationFrame(frame);
if(document.fonts&&document.fonts.load)document.fonts.load('16px "Press Start 2P"').then(function(){if(calm&&!dead)frame(0)});
/* Called by base.js when the visitor moves to another page: stop every timer this page started. */
IB.leave=function(){dead=true;timers.forEach(clearInterval);watchers.forEach(function(o){o.disconnect()});removeEventListener('resize',resize)};
})();
