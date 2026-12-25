/* Shared by every page: the motion preference, the starfield, and section reveals. */
(function(){
'use strict';
var d=document,
    calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches),
    IB=window.IB={calm:calm,boost:0};   /* home.js raises boost in time with the music */

/* ---------- Starfield: one third-resolution canvas behind the page ---------- */
var sc=d.createElement('canvas'),sx=sc.getContext('2d'),SW=0,SH=0,stars=[],TINT=['#32266A','#5A49A6','#9C8BE0'];
sc.id='stars';sc.setAttribute('aria-hidden','true');d.body.insertBefore(sc,d.body.firstChild);
function size(){
  var w=Math.ceil(innerWidth/3),h=Math.ceil(innerHeight/3);
  if(w===SW&&h===SH)return;
  SW=sc.width=w;SH=sc.height=h;stars=[];
  for(var i=0;i<Math.round(w*h/1300);i++)stars.push({x:Math.random()*w,y:Math.random()*h,z:1+(i%3)});
}
function draw(){
  sx.clearRect(0,0,SW,SH);
  for(var i=0;i<stars.length;i++){
    var s=stars[i];s.x-=s.z*.12*(1+IB.boost*5);if(s.x<0){s.x+=SW;s.y=Math.random()*SH}
    sx.fillStyle=TINT[s.z-1];sx.fillRect(s.x|0,s.y|0,1,1);
  }
}
function loop(){draw();requestAnimationFrame(loop)}
addEventListener('resize',function(){size();if(calm)draw()});
size();if(calm)draw();else requestAnimationFrame(loop);

/* ---------- Back to top: power the screen off here, power it on at the top ---------- */
var wrap=d.querySelector('.wrap'),busy=false;
function jump(){
  var r=d.documentElement,was=r.style.scrollBehavior;
  /* 'instant' overrides the page's smooth scrolling; the style swap covers browsers that don't know the word */
  r.style.scrollBehavior='auto';
  try{scrollTo({top:0,left:0,behavior:'instant'})}catch(e){scrollTo(0,0)}
  requestAnimationFrame(function(){r.style.scrollBehavior=was});
  var m=d.querySelector('.hud .mark');if(m)try{m.focus({preventScroll:true})}catch(e){}
}
function origin(){wrap.style.transformOrigin='50% '+Math.round(scrollY+innerHeight/2-wrap.offsetTop)+'px'}
[].forEach.call(d.querySelectorAll('.totop'),function(a){
  a.addEventListener('click',function(e){
    e.preventDefault();
    if(busy)return;
    if(calm||!wrap||!wrap.animate){jump();return}
    busy=true;origin();
    /* off: squash to a bright line, then pinch the line to a dot */
    wrap.animate([{transform:'none',filter:'none'},
                  {transform:'scale(1,.004)',filter:'brightness(5)',offset:.55},
                  {transform:'scale(0,.004)',filter:'brightness(8)'}],{duration:360,easing:'cubic-bezier(.4,0,.8,.2)',fill:'forwards'})
    .onfinish=function(){
      jump();origin();
      /* on: the dot opens to a line, the line opens to the page */
      var up=wrap.animate([{transform:'scale(0,.004)',filter:'brightness(8)'},
                           {transform:'scale(1,.004)',filter:'brightness(5)',offset:.4},
                           {transform:'none',filter:'none'}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
      up.onfinish=function(){wrap.getAnimations().forEach(function(x){x.cancel()});wrap.style.transformOrigin='';busy=false};
    };
  });
});

/* ---------- Reveals and rest ---------- */
if(!('IntersectionObserver' in window))return;
var blocks=d.querySelectorAll('.wrap>*:not(header)');
/* Off-screen blocks pause their animations. */
var rest=new IntersectionObserver(function(es){
  es.forEach(function(e){e.target.classList.toggle('off',!e.isIntersecting)});
},{rootMargin:'120px 0px'});
[].forEach.call(blocks,function(b){rest.observe(b)});
if(calm)return;
/* Blocks that start below the fold scan in the first time they're reached. What's on screen at load is left alone. */
var show=new IntersectionObserver(function(es){
  es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');show.unobserve(e.target)}});
},{rootMargin:'0px 0px -48px 0px'});
[].forEach.call(d.querySelectorAll('.wrap>*:not(header),.cards>li,.os>div'),function(b){
  if(b.getBoundingClientRect().top>innerHeight*.94){b.classList.add('rv');show.observe(b)}
});
})();
