/* 7 Dec 2026: one small Home button on every page.
   Any page with a Back (or Close) button in its top-left corner gets the same round Home button in its top-right corner,
   unless the page already has its own Home button or has another button in that corner. One tap goes back to the home
   screen, using the app's own Back, Close and Home buttons, so every page closes the way it normally does. */
(function(){'use strict';
var ICON='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M6 10v9.5h4.2v-5h3.6v5H18V10"/></svg>';
var st=document.createElement('style');st.textContent='#sbhome{position:fixed;z-index:2147483000;border-radius:50%;background:#fff;border:0;padding:0;color:#081130;display:none;align-items:center;justify-content:center;box-shadow:0 5px 0 rgba(8,17,48,.18);cursor:pointer;-webkit-tap-highlight-color:transparent}#sbhome:active{transform:translateY(2px)}'+
 'body.sbnavbk #sbbook .bktop{position:relative}body.sbnavbk #sbbook .bkdots{position:absolute;left:50%;bottom:-13px;transform:translateX(-50%);width:auto}body.sbnavbk #sbbook .bktop:after{content:"";width:54px;flex:none}';
document.head.appendChild(st);
var B=document.createElement('button');B.id='sbhome';B.type='button';B.setAttribute('aria-label','Home');B.innerHTML=ICON;
function ready(){if(!document.body)return setTimeout(ready,50);document.body.appendChild(B);setInterval(place,250);place()}
function top(el){var r=el.getBoundingClientRect();if(!r.width||!r.height)return false;var e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!!e&&(e===el||el.contains(e))}
function homeOnly(){var h=document.getElementById('home');if(!h||h.classList.contains('hide'))return false;
 return![].some.call(document.querySelectorAll('#app > section.scr'),function(s){return s.id!=='home'&&!s.classList.contains('hide')})}
/* the page's own way out: the Back or Close button in its top-left corner that is showing on top */
function wayBack(){var L=document.querySelectorAll('button[aria-label="Back"],button[aria-label="Close"]'),best=null;
 for(var i=0;i<L.length;i++){var b=L[i],r=b.getBoundingClientRect();if(r.width&&r.top<90&&r.left<90&&top(b)){best=b;break}}return best}
function ownHome(){var L=document.querySelectorAll('.homeb,button[aria-label="Home"]');for(var i=0;i<L.length;i++)if(L[i]!==B&&top(L[i]))return L[i];return null}
var busy=false;
function place(){if(busy)return;var bk=wayBack(),show=!!bk&&!ownHome();
 if(show){var r=bk.getBoundingClientRect(),W=document.documentElement.clientWidth,x=W-r.left-r.width,y=r.top;
  B.style.display='none';var e=document.elementFromPoint(x+r.width/2,y+r.height/2);
  if(e&&e.closest&&e.closest('button,a,input,[role=button]'))show=false;
  else{B.style.left=x+'px';B.style.top=y+'px';B.style.width=r.width+'px';B.style.height=r.height+'px';B.style.boxShadow=getComputedStyle(bk).boxShadow}}
 B.style.display=show?'flex':'none';
 document.body.classList.toggle('sbnavbk',show&&!!document.getElementById('sbbook')&&top(document.getElementById('bkback')||B))}
function goHome(n){n=n||0;B.style.display='none';var h=ownHome(),b=h||wayBack();
 if(!b||n>10){busy=false;if(!homeOnly()&&n>10)location.href='/';return place()}
 b.click();setTimeout(function(){if(h){busy=false;place()}else goHome(n+1)},200)}
B.addEventListener('click',function(){if(busy)return;busy=true;goHome(0)});
ready();
})();
