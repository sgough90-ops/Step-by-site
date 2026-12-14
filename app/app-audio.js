/* iPhone app only (14 Dec 2026): keep Web Audio (Make it live, Studio) awake.
   iOS can leave an AudioContext "suspended" or "interrupted" (after the camera, a phone call, the app going to the
   background, or when it was made outside a tap), and the pages only wake a "suspended" one. This keeps a list of every
   AudioContext the pages make and wakes any that isn't running on every tap, and when the app comes back to the front. */
(function(){
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  var C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  var all=[];
  function W(){var a=arguments.length?new C(arguments[0]):new C();all.push(a);return a}
  W.prototype=C.prototype;try{Object.setPrototypeOf(W,C)}catch(e){}
  window.AudioContext=W;if(window.webkitAudioContext)window.webkitAudioContext=W;
  function silent(a){try{var b=a.createBuffer(1,1,22050),s=a.createBufferSource();s.buffer=b;s.connect(a.destination);s.start(0)}catch(e){}}
  function wake(){for(var i=0;i<all.length;i++){var a=all[i];if(a.state!=='running'&&a.state!=='closed'){try{var p=a.resume();if(p&&p.catch)p.catch(function(){})}catch(e){}silent(a)}}}
  ['touchstart','touchend','pointerup','click','keydown'].forEach(function(t){document.addEventListener(t,wake,true)});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)setTimeout(wake,50)});
  window.addEventListener('pageshow',wake);window.addEventListener('focus',wake);
  /* after the camera there's often no new tap before a Make it live film starts, so also check every second */
  document.addEventListener('change',function(){setTimeout(wake,300);setTimeout(wake,1500)},true);
  setInterval(function(){if(!document.hidden)for(var i=0;i<all.length;i++)if(all[i].state!=='running'&&all[i].state!=='closed'){wake();break}},1000);
  window.SB_AUDIO={list:all,wake:wake};
  /* test notes to step-by.com/api/app-log while testing (sound states and errors only) */
  var sent=0,last='';
  function note(what){if(sent>=40)return;var t=what+' | '+location.pathname+' | ac:'+all.map(function(a){return a.state+'@'+(a.currentTime||0).toFixed(1)}).join(',')+' | sess:'+(navigator.audioSession?navigator.audioSession.type:'none');
    if(t===last)return;last=t;sent++;try{fetch('https://step-by.com/api/app-log',{method:'POST',headers:{'Content-Type':'text/plain'},body:t}).catch(function(){})}catch(e){}}
  window.SB_AUDIO.note=note;
  document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('button,[role=button],a');
    var n=b?(b.id||b.getAttribute('aria-label')||b.className||'').toString().slice(0,40):'tap';setTimeout(function(){note('tap '+n)},1500)},true);
  window.addEventListener('error',function(e){note('error '+(e.message||'')+' '+(e.filename||'').split('/').pop()+':'+(e.lineno||''))});
  window.addEventListener('unhandledrejection',function(e){var r=e.reason;note('reject '+(r&&(r.name+' '+r.message)||String(r)).slice(0,200))});
  note('start '+navigator.userAgent.replace(/^.*?\(/,'(').slice(0,90));
})();
