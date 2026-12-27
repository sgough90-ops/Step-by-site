/* 27 Dec 2026: the words under each drawing, for parents and Google. Website only (not in the iPhone app).
   A small round arrow sits under the steps. Tap it and the words for that drawing slide up; tap the arrow or
   "Back to the drawing" and they fold away. On step-by.com/draw/<drawing> the words are already in the page
   (worker/index.js puts them there); when you tap to another drawing they are fetched from /words/<drawing>.json.
   The words are made by tools/seo-pages/words.py. */
(function(){'use strict';
if(window.SB_APP||!/^https?:$/.test(location.protocol))return;
var R=document.documentElement,css=document.createElement('style');
css.textContent='html.sbw #vw{height:calc(100% - 56px)!important;bottom:auto!important;box-shadow:none!important}'+
'html.sbw #app{background:#fee8af url(/img/pencil-yellow.webp) 0 0/512px 512px!important}'+
'#sbwbtn{position:fixed;left:50%;bottom:10px;margin-left:-22px;z-index:60;width:44px;height:44px;border:0;padding:0;border-radius:50%;background:#fffefa;color:#0b1033;box-shadow:0 4px 0 #d0bf92;display:none;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}html.sbw #sbwbtn{display:flex}'+
'@supports(bottom:env(safe-area-inset-bottom)){#sbwbtn{bottom:calc(10px + env(safe-area-inset-bottom))}html.sbw #vw{height:calc(100% - 56px - env(safe-area-inset-bottom))!important}}'+
'#sbwords{position:fixed;inset:0;z-index:70;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;background:#fee8af url(/img/pencil-yellow.webp) 0 0/512px 512px;transform:translateY(100%);visibility:hidden;transition:transform .35s ease,visibility 0s .35s;color:#0b1033;text-align:left;font-family:ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif}'+
'#sbwords.on{transform:none;visibility:visible;transition:transform .35s ease}@media(prefers-reduced-motion:reduce){#sbwords,#sbwords.on{transition:none}}'+
'#sbwords .in{max-width:720px;margin:0 auto;padding:14px 16px 28px;box-sizing:border-box}#sbwords .shut{display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:0 auto 16px;border:0;padding:0;border-radius:50%;background:#fffefa;color:inherit;box-shadow:0 4px 0 #d0bf92;cursor:pointer}#sbwords .shut svg{transform:rotate(180deg)}'+
'#sbwords .card{display:block;background:#fffefa;border-radius:24px;box-shadow:0 5px 0 #b98a1c;padding:20px 18px;margin:0 0 22px}#sbwords h1{font-size:26px;line-height:1.2;margin:0 0 10px;font-weight:800;color:inherit}#sbwords h2{font-size:21px;line-height:1.25;margin:0 0 12px;font-weight:800;color:inherit}#sbwords p{font-size:17px;line-height:1.5;margin:0 0 12px;font-weight:400;color:inherit}#sbwords .card p:last-child{margin:0}'+
'#sbwords summary{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;list-style:none}#sbwords summary::-webkit-details-marker{display:none}#sbwords summary h2{margin:0;font-size:19px}#sbwords details[open] summary{margin-bottom:18px}#sbwords details[open] summary svg{transform:rotate(180deg)}'+
'#sbwords ol{list-style:none;margin:0;padding:0;counter-reset:n}#sbwords li{counter-increment:n;position:relative;padding:0 0 14px 44px;font-size:17px;line-height:1.4;min-height:30px;font-weight:400}#sbwords li b{font-weight:800}#sbwords li:last-child{padding-bottom:0}#sbwords li:before{content:counter(n);position:absolute;left:0;top:-3px;width:30px;height:30px;box-sizing:border-box;border-radius:50%;background:#ffc42e;border:2px solid #0b1033;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}'+
'#sbwords .more{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(min-width:640px){#sbwords .more{grid-template-columns:repeat(4,1fr)}}#sbwords a{color:inherit}#sbwords .more a{font-size:15px;line-height:1.3;font-weight:700;text-decoration:underline}#sbwords .more span{display:flex;align-items:center;justify-content:center;height:112px;border:2px solid #0b1033;border-radius:16px;margin-bottom:6px;background:#fff;overflow:hidden}#sbwords .more img{max-width:88%;max-height:88%;object-fit:contain}'+
'#sbwords .all{display:block;margin:18px 0 0;background:#ffc42e;border-radius:24px;box-shadow:0 4px 0 #c48a0a;text-align:center;padding:13px;font-size:17px;font-weight:800;text-decoration:none;color:#0b1033}#sbwords button.all{width:100%;border:0;font-family:inherit;cursor:pointer;margin:0 0 20px}#sbwords .foot{text-align:center;font-size:15px;margin:0}';
document.head.appendChild(css);
var CH='<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5 8 10.5 13 5.5"/></svg>';
var P=document.getElementById('sbwords'),slug=P?P.getAttribute('data-slug'):null,words=P?P.innerHTML:'';
if(!P){P=document.createElement('div');P.id='sbwords'}
P.removeAttribute('style');document.body.appendChild(P);
var B=document.createElement('button');B.id='sbwbtn';B.type='button';B.setAttribute('aria-label','About this drawing, in words');B.setAttribute('aria-controls','sbwords');B.innerHTML=CH;document.body.appendChild(B);
function put(h){P.innerHTML='<div class="in"><button class="shut" type="button" aria-label="Back to the drawing">'+CH+'</button>'+h.replace('<p class="foot">','<button class="all" type="button">Back to the drawing</button><p class="foot">')+'</div>';
 [].forEach.call(P.querySelectorAll('button'),function(b){b.onclick=function(){show(false)}})}
function show(on){if(on)P.scrollTop=0;P.classList.toggle('on',on);B.setAttribute('aria-expanded',on);if(!on&&P.contains(document.activeElement))B.focus({preventScroll:true})}
if(words)put(words);show(false);
B.onclick=function(){show(true)};
/* while the words are open the app underneath must not react to keys or swipes */
window.addEventListener('keydown',function(e){if(!P.classList.contains('on'))return;e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();show(false)}},true);
['touchstart','touchmove','touchend','pointerdown','pointermove','pointerup','wheel'].forEach(function(t){P.addEventListener(t,function(e){e.stopPropagation()},{passive:true})});
var ready=words?slug:null,asked=null;
function tick(){var m=/^\/draw\/([a-z0-9-]+)\/?$/.exec(location.pathname),s=m&&m[1],v=document.getElementById('vw'),vis=!!(v&&!v.classList.contains('hide'));
 if(vis&&s&&s!==ready&&s!==asked){asked=s;show(false);fetch('/words/'+s+'.json').then(function(r){return r.ok?r.json():null}).then(function(j){if(asked!==s)return;if(j&&j.h){put(j.h);ready=s}}).catch(function(){})}
 var on=vis&&!!s&&s===ready;if(on)asked=null;
 if(R.classList.contains('sbw')!==on){R.classList.toggle('sbw',on);if(!on)show(false);window.dispatchEvent(new Event('resize'))}}
setInterval(tick,300);tick();
})();
