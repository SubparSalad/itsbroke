/* The 404 page: every scan insists there is no alien, and the alien reacts. */
(function(){
'use strict';
var b=document.getElementById('scan'),o=document.getElementById('scan-out'),h=document.querySelector('.hideout'),n=0,t;
if(!b||!o||!h)return;
var says=['SCAN RESULT: 1 PLANT. IT BLINKED.','SCAN RESULT: PLANT HAS LEGS. THIS IS NORMAL.','SCAN RESULT: PLANT REQUESTS A LAWYER.',
  'SCAN RESULT: NO ALIENS. SIGNED, THE PLANT.','SCAN RESULT: LOOK, A VULNERABILITY! BEHIND YOU!','SCAN RESULT: YOUR IP IS 127.0.0.1. HE KNOWS.','SCAN RESULT: 1 PLANT. 0 ALIENS.'];
b.hidden=false;
b.addEventListener('click',function(){
  o.textContent=says[n++%says.length];
  h.classList.remove('spotted');void h.getBoundingClientRect();h.classList.add('spotted');
  clearTimeout(t);t=setTimeout(function(){h.classList.remove('spotted')},1500);
});
})();
