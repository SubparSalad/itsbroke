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
