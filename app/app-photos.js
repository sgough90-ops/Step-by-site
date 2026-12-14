/* Step by Draw iPhone app only (added by app/scripts/make-www.sh, 14 Dec 2026).
   Inside the app, the web photo picker only showed some of the phone's pictures. Here any "choose a photo" input
   (image only, no camera capture) opens the iPhone's own full photo library instead, then hands the chosen photo
   to the page exactly as if it had come from the normal picker. Taking a photo with the camera is unchanged. */
(function(){
  var C=window.Capacitor;
  if(!C||!C.isNativePlatform||!C.isNativePlatform())return;
  function cam(){return C.Plugins&&C.Plugins.Camera}
  function wants(i){return i&&i.tagName==='INPUT'&&i.type==='file'&&/image/.test(i.accept||'')&&!/video/.test(i.accept||'')&&!i.hasAttribute('capture')&&cam()}
  async function pick(i){
    try{
      var r=await cam().pickImages({quality:90,limit:i.multiple?0:1}),dt=new DataTransfer();
      for(var k=0;k<r.photos.length;k++){
        var p=r.photos[k],b=await (await fetch(p.webPath)).blob();
        dt.items.add(new File([b],'photo-'+Date.now()+'-'+k+'.'+(p.format||'jpeg'),{type:b.type||'image/jpeg'}));
      }
      if(!dt.files.length)return;
      i.files=dt.files;
      i.dispatchEvent(new Event('input',{bubbles:true}));
      i.dispatchEvent(new Event('change',{bubbles:true}));
    }catch(e){/* closed without choosing */}
  }
  var click=HTMLInputElement.prototype.click,bypass=false;
  /* 14 Dec 2026: a small choice first, so pictures kept in Files (e.g. saved from a chat or email) can be chosen too */
  function choose(i){
    var o=document.getElementById('sbpick');if(o)o.remove();
    o=document.createElement('div');o.id='sbpick';
    o.style.cssText='position:fixed;inset:0;z-index:2147483646;background:rgba(8,17,48,.45);display:flex;align-items:flex-end;justify-content:center;padding:0 12px calc(env(safe-area-inset-bottom,0px) + 14px)';
    var B='display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:58px;border:0;border-radius:18px;font:800 18px/1.1 system-ui,-apple-system,sans-serif;margin-top:10px;';
    o.innerHTML='<div style="width:100%;max-width:420px">'+
      '<button data-k="p" style="'+B+'background:#fff;color:#081130"><span style="font-size:26px">\uD83D\uDDBC\uFE0F</span>Photos</button>'+
      '<button data-k="f" style="'+B+'background:#fff;color:#081130"><span style="font-size:26px">\uD83D\uDCC1</span>Files</button>'+
      '<button data-k="x" style="'+B+'background:#081130;color:#fff">Cancel</button></div>';
    o.addEventListener('click',function(e){var b=e.target.closest('button'),k=b?b.dataset.k:'x';o.remove();
      if(k==='p')pick(i);else if(k==='f'){bypass=true;try{click.call(i)}finally{bypass=false}}});
    document.body.appendChild(o);
  }
  HTMLInputElement.prototype.click=function(){if(wants(this)){choose(this);return}return click.apply(this,arguments)};
  document.addEventListener('click',function(e){
    if(bypass)return;
    var t=e.target,l=t&&t.closest&&t.closest('label'),i=wants(t)?t:(l&&wants(l.control)?l.control:null);
    if(i){e.preventDefault();e.stopPropagation();choose(i)}
  },true);
})();
