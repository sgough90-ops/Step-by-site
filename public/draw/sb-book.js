/* 16 Nov 2026: Make a book (on the Grown-ups page, behind the gate).
   A hardcover book of the child's own drawings from My drawings: a front cover with their name and a cover drawing,
   one drawing on every page ("A is for Ant" under it) and a back cover with every drawing and the Step by Draw logo.
   Four screens: 1 pick the book (a set from My drawings, or all of them), 2 check the drawings (tap to leave one out,
   or to pick another photo of the same letter), 3 the child's name, cover colour and cover drawing, 4 preview.
   Then Make the PDF: the whole book is drawn here on the device (no server) and saved as one print-ready PDF.

   Made for Peecho's hardcover book, 21 x 21 cm, following their hardcover file guide (Nov 2026):
   - one PDF with the front cover, the pages and the back cover, each a single page, in that order
   - no bleed or cut marks (Peecho adds them), so backgrounds run to the edges and words and faces stay 12 mm in
   - at least 24 pages counting both covers, and an even number (an odd count leaves the back cover white), so a book
     with an odd number of drawings gets a The End page before the back cover
   - 300 dpi, RGB
   A whole A to Z set is 28 pages: front cover, 26 drawings, back cover. 21 drawings is the smallest printable book.

   11 Dec 2026: Order sends the PDF to Peecho (see order() below). TESTING: PDF_BUTTON keeps a small "Save the PDF
   instead" link for checking the books. Before launch set it to false (with the PDF itself they could print anywhere).
   Photos never leave this device unless the parent ticks the box and presses Order. */
(function(){
'use strict';
var G=function(i){return document.getElementById(i)};
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
var NAVY='#081130',CREAM='#FFF8E7',GREY='#6b7079';
var FONT='"Arial Rounded MT Bold","Arial Rounded MT",-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif';
var UIFONT='-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif';
var PDF_BUTTON=true;
var SAVE_LINK=false;
/* the iPhone app runs from capacitor://localhost, which Peecho can't send people back to: use the real site (14 Dec 2026) */
var SITE=/^https?:/.test(location.origin)?location.origin:'https://step-by.com'; /* 14 Dec 2026: Stuart said remove the "Save the PDF instead" link before launch (ordering through Peecho stays) */
var MM=210,DPI=300,PX=Math.round(MM/25.4*DPI),MINPAGES=24,THUMB=420;
var COLS=[{c:'#FFC531',n:'Yellow'},{c:'#E5392B',n:'Red'},{c:'#2F7BF5',n:'Blue'},{c:'#3FA535',n:'Green'},{c:'#8B5CF6',n:'Purple'}];
var DEFCOL={animals:'#3FA535',vehicles:'#2F7BF5',house:'#E5392B',all:'#FFC531',own:'#2F7BF5',numbers:'#8B5CF6'},MAXDRAW=98;
var ABC=['#E5392B','#2F7BF5','#3FA535'];
/* what is being made (16 Nov 2026, later): the book, the alphabet poster (50 x 70 cm; 150 dpi is plenty at that size)
   and the drawing print (A4: one drawing, or 2 to 6 together as a family print). Same screens, same PDF maker. */
var KINDS={
 book:{id:'book',noun:'book',titles:['Make a book','The drawings','Name and cover','Preview'],mm:[210,210],dpi:300,max:MAXDRAW,
  lead:'A hardcover book of your child\u2019s own drawings, one drawing on every page. Which drawings should it have?',
  pickOwn:'Tap the drawings you want in the book. Each one gets its own page, in this order.',pickAll:'Each drawing gets its own page. Tap one to leave it out.',
  spec:'21 \u00d7 21 cm hardcover',next:'See the book',making:'Making the book'},
 poster:{id:'poster',noun:'poster',titles:['Make a poster','The drawings','Name and colour','Preview'],mm:[500,700],dpi:150,max:30,
  lead:'A big 50 \u00d7 70 cm poster of your child\u2019s own drawings. Which drawings should it have?',
  pickOwn:'Tap the drawings you want on the poster, up to 30.',pickAll:'Tap a drawing to leave it off the poster.',
  spec:'50 \u00d7 70 cm poster',next:'See the poster',making:'Making the poster'},
 print:{id:'print',noun:'print',titles:['Make a print','The drawings','Name and colour','Preview'],mm:[210,297],dpi:300,max:6,skip1:true,
  pickOwn:'Tap one drawing for a print of its own, or up to 6 for a family print.',
  spec:'A4 print, 21 \u00d7 29.7 cm',next:'See the print',making:'Making the print'}};
var KIND=KINDS.book,PCOLS=COLS.concat([{c:CREAM,n:'Cream'}]);
var ORDER=['AZ','az','09'],SLOTS={AZ:'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),az:'abcdefghijklmnopqrstuvwxyz'.split(''),'09':'123456789'.split('')};

/* ================================================================ the child's photos (the same stores as My drawings) */
function getAll(name,os){return new Promise(function(res){try{var r=indexedDB.open(name,1);r.onupgradeneeded=function(){r.result.createObjectStore(os,{keyPath:'id'})};r.onsuccess=function(){try{var q=r.result.transaction(os).objectStore(os).getAll();q.onsuccess=function(){res((q.result||[]).map(function(x){if(x&&!x.blob&&x.buf){try{x.blob=new Blob([x.buf],{type:x.btype||'image/png'})}catch(e){}}return x}))};q.onerror=function(){res([])}}catch(e){res([])}};r.onerror=function(){res([])}}catch(e){res([])}})}
function stars(){try{return JSON.parse(localStorage.getItem('sbstar')||'{}')||{}}catch(e){return{}}}
function isPhoto(m){return !!(m&&m.prod==='draw'&&m.kind==='img'&&m.blob)}
function sets(){return window.SBSETS||[]}
function titleMap(){var t={};try{projects('draw').forEach(function(p){if(p&&p.key)t[p.key]=p.t||''})}catch(e){}return t}
/* every set as a book (home screen order), then three more (16 Nov, later): Pick my own (any drawings, none picked to
   start), All my drawings (everything picked to start) and All the numbers (every 1 to 9 set together, so up to 27
   drawings: one numbers set alone is too few for a printed hardcover) */
function loadBooks(){return Promise.all([getAll('stepby-makes','m'),getAll('stepby-drawings','d')]).then(function(r){
 var inSet={};sets().forEach(function(cat){cat.cols.forEach(function(c){var h=c.has||{};Object.keys(h).forEach(function(s){inSet[h[s]]=1})})});
 var by={},old=[];
 r[0].filter(isPhoto).forEach(function(m){if(m.key&&inSet[m.key])(by[m.key]=by[m.key]||[]).push(m);else old.push(m)});
 r[1].filter(function(d){return d&&d.blob}).forEach(function(d){old.push(d)});
 Object.keys(by).forEach(function(k){by[k].sort(function(a,b){return(b.t||0)-(a.t||0)})});
 old.sort(function(a,b){return(a.t||0)-(b.t||0)});
 var T=titleMap(),S=stars(),books=[],every=[];
 ORDER.forEach(function(set){sets().forEach(function(cat){cat.cols.forEach(function(c){if(c.set!==set)return;var h=c.has||{},items=[];
  SLOTS[set].forEach(function(s){var k=h[s],L=k&&by[k];if(!L||!L.length)return;var pick=0;for(var i=0;i<L.length;i++)if(L[i].id===S[k])pick=i;
   items.push({slot:s,key:k,title:T[k]||'',photos:L,pick:pick,sec:c.n,secd:cat.d})});
  books.push({id:c.id,n:c.n,set:set,cv:c.cv,pd:cat.d,kind:String(c.id).split('-')[0],items:items});
  items.forEach(function(it){every.push(it)})})})});
 old.forEach(function(o){every.push({slot:'',key:'',title:'',photos:[o],pick:0,sec:'Other drawings',secd:NAVY})});
 var nums=[];books.forEach(function(b){if(b.set==='09')b.items.forEach(function(it){nums.push(it)})});
 books.push({id:'own',n:'Pick my own',title:'Drawings',set:'',cv:'',pd:NAVY,kind:'own',items:every,wide:'own',off:true});
 books.push({id:'all',n:'All my drawings',title:'Drawings',set:'',cv:'',pd:NAVY,kind:'all',items:every,wide:'all'});
 books.push({id:'numbers',n:'All the numbers',title:'Numbers',set:'09',cv:'',pd:'#8B5CF6',kind:'numbers',items:nums,wide:'nums',sub:'Every 1 to 9 set together'});
 return books})}
function memory(){try{return JSON.parse(localStorage.getItem('sbbook')||'{}')||{}}catch(e){return{}}}
function remember(f){var m=memory();f(m);try{localStorage.setItem('sbbook',JSON.stringify(m))}catch(e){}}
function cleanName(s){s=String(s||'').replace(/\s+/g,' ').replace(/^\s+/,'').slice(0,16);return s?s.charAt(0).toUpperCase()+s.slice(1):''}
function poss(n){n=n.replace(/\s+$/,'');return n+'\u2019s'}
function cleanTitle(s){return String(s||'').replace(/\s+/g,' ').replace(/^\s+/,'').slice(0,28)}
function newBook(b){var m=memory(),n=0,ck=KIND.id+':'+b.id,t=KIND.id==='print'?'My Family':(b.title||b.n);
 return{id:b.id,title:t,deftitle:t,label:b.n,wide:b.wide||'',set:b.set,cv:b.cv,pd:b.pd,kind:b.kind,name:cleanName(m.name||''),
  col:(function(){var c=m.col&&(m.col[ck]||(KIND.id==='book'&&m.col[b.id]));if(KIND.id==='book'||KIND.id==='poster')return isBcol(c)?c:(BDEF[b.kind]||BCOLS[0].c);return c||(KIND.id==='print'?CREAM:KIND.id==='poster'?'#FFC531':DEFCOL[b.kind]||COLS[0].c)})(),cover:null,
  design:(m.des&&isId(KIND.id==='poster'?PDESIGNS:DESIGNS,m.des[ck]))?m.des[ck]:'gallery',cap:(m.cap&&isId(CAPS,m.cap[ck]))?m.cap[ck]:'abc',by:!(m.by&&m.by[ck]===0),dt:(m.dt&&isId(DATES,m.dt[ck]))?m.dt[ck]:(m.yr&&m.yr[ck]===0)?'none':(KIND.id==='book'?'y':'my'),fd:!(m.fd&&m.fd[ck]===0),bh:(m.bh&&isId(BHEADS,m.bh[ck]))?m.bh[ck]:'auto',bht:cleanHead(m.bht&&m.bht[ck]),page:(m.pg&&isId(PAGES,m.pg[ck]))?m.pg[ck]:'cream',
  items:b.items.map(function(it){var on=!b.off&&n<KIND.max;if(on)n++;return{slot:it.slot,key:it.key,title:it.title,photos:it.photos,pick:it.pick,on:on,sec:it.sec,secd:it.secd}})}}
/* the print keeps the drawings in the order they were tapped (a family print: Grandad, Nan, Mum ...); the book keeps the set's order */
var PICKN=0;
function onItems(B){var on=B.items.filter(function(it){return it.on});if(KIND.id==='print')on.sort(function(a,b){return(a.ord||0)-(b.ord||0)});return on}
function cur(it){return it.photos[it.pick]||it.photos[0]}
function coverItem(B){var on=onItems(B);for(var i=0;i<on.length;i++)if(cur(on[i]).id===B.cover)return on[i];return on[0]||null}
/* the pages: front cover, a page for each drawing, The End if needed to make the count even, back cover */
function pagesOf(B){if(KIND.id==='poster')return[{t:'poster'}];if(KIND.id==='print')return[{t:'print'}];var on=onItems(B),P=[{t:'front'}];on.forEach(function(it,i){P.push({t:'draw',it:it,i:i})});if(on.length%2)P.push({t:'end'});P.push({t:'back'});return P}
function pageName(P,i){var p=P[i];if(!p)return'';if(p.t==='poster')return'The poster';if(p.t==='print')return onItems(B).length>1?'The family print':'The print';if(p.t==='front')return'Front cover';if(p.t==='back')return'Back cover';if(p.t==='end')return'The End';return'Page '+i+(p.it.slot?' \u00b7 '+p.it.slot:'')}

/* ================================================================ pictures */
function canvas(w,h){var c=document.createElement('canvas');c.width=w;c.height=h||w;return c}
function free(c){try{c.width=c.height=0}catch(e){}}
function blobImage(blob){return new Promise(function(res){var u=URL.createObjectURL(blob),im=new Image();im.onload=function(){res({im:im,u:u})};im.onerror=function(){URL.revokeObjectURL(u);res(null)};im.src=u})}
function urlImage(u){return new Promise(function(res){var im=new Image();im.onload=function(){res(im)};im.onerror=function(){res(null)};im.src=u})}
/* where the drawing is on the photo, so the page shows the drawing rather than a lot of empty paper */
function findCrop(im){var W=im.naturalWidth||im.width,H=im.naturalHeight||im.height,full={x:0,y:0,w:1,h:1};if(!W||!H)return full;
 var s=Math.min(1,220/Math.max(W,H)),w=Math.max(8,Math.round(W*s)),h=Math.max(8,Math.round(H*s)),c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true}),d;
 g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);try{d=g.getImageData(0,0,w,h).data}catch(e){free(c);return full}free(c);
 var n=w*h,L=new Float32Array(n),C=new Float32Array(n),i,j,x,y;
 for(i=0,j=0;i<n;i++,j+=4){var r=d[j],gg=d[j+1],b=d[j+2];L[i]=.299*r+.587*gg+.114*b;C[i]=Math.max(r,gg,b)-Math.min(r,gg,b)}
 var ring=[],bw=Math.max(1,Math.round(Math.min(w,h)*.04));
 for(y=0;y<h;y++)for(x=0;x<w;x++)if(x<bw||y<bw||x>=w-bw||y>=h-bw)ring.push(L[y*w+x]);
 ring.sort(function(a,b){return a-b});var P=ring[Math.floor(ring.length*.6)]||255;
 var rows=new Int32Array(h),cols=new Int32Array(w);
 for(y=0;y<h;y++)for(x=0;x<w;x++){i=y*w+x;if(P-L[i]>34||(C[i]>48&&P-L[i]>6)){rows[y]++;cols[x]++}}
 var tr=Math.max(1,w*.01),tc=Math.max(1,h*.01),x0=-1,x1=-1,y0=-1,y1=-1;
 for(y=0;y<h;y++)if(rows[y]>tr){if(y0<0)y0=y;y1=y}
 for(x=0;x<w;x++)if(cols[x]>tc){if(x0<0)x0=x;x1=x}
 if(x0<0||y0<0)return full;
 var m=Math.max(x1-x0+1,y1-y0+1)*.08,X0=Math.max(0,x0-m),Y0=Math.max(0,y0-m),X1=Math.min(w,x1+1+m),Y1=Math.min(h,y1+1+m);
 if((X1-X0)*(Y1-Y0)>w*h*.8)return full;
 var cw=X1-X0,ch=Y1-Y0;
 /* near square (4:5 to 5:4, using more of the paper), so the cards are a similar shape from page to page */
 if(cw/ch<.8){var nw=Math.min(w,ch*.8),cx=(X0+X1)/2;X0=Math.max(0,Math.min(w-nw,cx-nw/2));X1=X0+nw}
 else if(cw/ch>1.25){var nh=Math.min(h,cw/1.25),cy=(Y0+Y1)/2;Y0=Math.max(0,Math.min(h-nh,cy-nh/2));Y1=Y0+nh}
 return{x:X0/w,y:Y0/h,w:(X1-X0)/w,h:(Y1-Y0)/h}}
/* one photo at a time (phones run out of memory decoding a whole set at once): its crop and a small picture */
var PREP={},PQ=Promise.resolve();
function prep(o){var id=o.id||('x'+Math.random());if(PREP[id])return PREP[id];
 PREP[id]=PQ=PQ.then(function(){return blobImage(o.blob)}).then(function(r){if(!r)return null;
  var im=r.im,W=im.naturalWidth,H=im.naturalHeight,cr=findCrop(im),sw=cr.w*W,sh=cr.h*H,s=Math.min(1,THUMB/Math.max(sw,sh)),
   c=canvas(Math.max(1,Math.round(sw*s)),Math.max(1,Math.round(sh*s))),g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,cr.x*W,cr.y*H,sw,sh,0,0,c.width,c.height);URL.revokeObjectURL(r.u);
  return new Promise(function(res){c.toBlob(function(b){var u=b?URL.createObjectURL(b):c.toDataURL('image/jpeg',.86);free(c);res({u:u,crop:cr,ar:sw/sh})},'image/jpeg',.86)})},function(){return null});
 return PREP[id]}
var TIMG={};
function thumbPic(o){return prep(o).then(function(p){if(!p)return null;if(!TIMG[p.u])TIMG[p.u]=urlImage(p.u);return TIMG[p.u].then(function(im){return im?{im:im,crop:{x:0,y:0,w:1,h:1},ar:p.ar}:null})})}
function fullPic(o){return prep(o).then(function(p){if(!p)return null;return blobImage(o.blob).then(function(r){return r?{im:r.im,crop:p.crop,ar:p.ar,u:r.u}:null})})}
var LOGO=null;function logoImg(){if(!LOGO)LOGO=urlImage('img/stepbydraw-logo-1206.webp');return LOGO}

/* ================================================================ drawing the pages (sizes in mm, k = pixels per mm) */
function rr(g,x,y,w,h,r){r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function font(px){return'bold '+Math.max(1,Math.round(px))+'px '+FONT}
function fitFont(g,text,px,maxW){g.font=font(px);var w=g.measureText(text).width;if(w>maxW){px=px*maxW/w;g.font=font(px)}return px}
function light(hex){var n=parseInt(String(hex).slice(1),16),r=n>>16,gg=(n>>8)&255,b=n&255;return(.299*r+.587*gg+.114*b)>170}
function rand(seed){var a=7;for(var i=0;i<seed.length;i++)a=(a*31+seed.charCodeAt(i))|0;return function(){a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/* big white letters with a navy edge and a navy shadow, like the Step by Draw logo */
function outlined(g,text,x,y,px,maxW,fill){px=fitFont(g,text,px,maxW);g.save();g.textAlign='center';g.textBaseline='alphabetic';g.lineJoin='round';g.miterLimit=2;
 var sw=px*.1;g.strokeStyle=NAVY;g.fillStyle=NAVY;g.lineWidth=sw*2;
 g.strokeText(text,x,y+px*.075);g.fillText(text,x,y+px*.075);
 g.strokeText(text,x,y);g.fillStyle=fill||'#fff';g.fillText(text,x,y);g.restore();return px}
function pill(g,text,cx,cy,px,maxW){px=fitFont(g,text,px,maxW-px*1.5);var tw=g.measureText(text).width,w=tw+px*1.5,h=px*1.65;
 g.save();g.fillStyle=NAVY;rr(g,cx-w/2,cy-h/2+px*.13,w,h,h/2);g.fill();
 g.fillStyle='#fff';g.strokeStyle=NAVY;g.lineWidth=px*.1;rr(g,cx-w/2,cy-h/2,w,h,h/2);g.fill();g.stroke();
 g.fillStyle=NAVY;g.textAlign='center';g.textBaseline='middle';g.fillText(text,cx,cy+px*.05);g.restore()}
function shape(g,t,s){g.beginPath();var i;
 if(t===0){for(i=0;i<10;i++){var r=i%2?s*.45:s,an=-Math.PI/2+i*Math.PI/5;g.lineTo(Math.cos(an)*r,Math.sin(an)*r)}g.closePath();g.stroke()}
 else if(t===1){g.arc(0,0,s*.7,0,Math.PI*2);g.stroke()}
 else if(t===2){g.moveTo(-s,0);for(var x=-s;x<=s+.01;x+=s/8)g.lineTo(x,Math.sin(x/s*Math.PI*2)*s*.3);g.stroke()}
 else if(t===3){g.moveTo(-s*.7,0);g.lineTo(s*.7,0);g.moveTo(0,-s*.7);g.lineTo(0,s*.7);g.stroke()}
 else if(t===4){g.arc(0,0,s*.3,0,Math.PI*2);g.fill()}
 else{g.moveTo(0,-s*.75);g.lineTo(s*.7,s*.5);g.lineTo(-s*.7,s*.5);g.closePath();g.stroke()}}
/* little pencil doodles (stars, rings, squiggles) scattered round the cover, kept off the words and pictures */
function doodles(g,k,R,col,alpha,keep,o){o=o||{};var Wd=o.w||MM,Hd=o.h||MM,sc=o.sc||1;g.save();g.strokeStyle=col;g.fillStyle=col;g.globalAlpha=alpha;g.lineWidth=1.5*sc*k;g.lineCap='round';g.lineJoin='round';
 var cell=30*sc,nx=Math.ceil(Wd/cell),ny=Math.ceil(Hd/cell);
 for(var i=0;i<nx;i++)for(var j=0;j<ny;j++){var skip=R()<.16,s=(4.5+R()*4)*sc,x=i*cell+(5+R()*20)*sc,y=j*cell+(5+R()*20)*sc,t=Math.floor(R()*6),a=R()*Math.PI*2;if(skip)continue;
  /* nothing closer than 10 mm to the edge, where the cover folds round the board */
  x=Math.max(10*sc+s,Math.min(Wd-10*sc-s,x));y=Math.max(10*sc+s,Math.min(Hd-10*sc-s,y));
  var hit=false;(keep||[]).forEach(function(q){if(x+s>q[0]-3*sc&&x-s<q[2]+3*sc&&y+s>q[1]-3*sc&&y-s<q[3]+3*sc)hit=true});if(hit)continue;
  g.save();g.translate(x*k,y*k);g.rotate(a);shape(g,t,s*k);g.restore()}
 g.restore()}
function drawPic(g,p,x,y,w,h){var W=p.im.naturalWidth||p.im.width,H=p.im.naturalHeight||p.im.height,c=p.crop;g.fillStyle='#fff';g.fillRect(x,y,w,h);g.drawImage(p.im,c.x*W,c.y*H,c.w*W,c.h*H,x,y,w,h)}
function tape(g,k,x,y,a,col){g.save();g.translate(x,y);g.rotate(a);g.shadowColor='rgba(8,17,48,.14)';g.shadowBlur=1.6*k;g.fillStyle=col;g.fillRect(-11*k,-3.8*k,22*k,7.6*k);g.restore()}
/* a photo on a white card with a soft shadow; returns the card's size in mm */
function cardSize(p,maxW,maxH,pad){var ar=p?p.ar:.75,iw=maxW-pad*2,ih=iw/ar;if(ih>maxH-pad*2){ih=maxH-pad*2;iw=ih*ar}return{iw:iw,ih:ih,w:iw+pad*2,h:ih+pad*2}}
function card(g,k,p,cx,cy,maxW,maxH,o){o=o||{};var pad=o.pad||4,z=cardSize(p,maxW,maxH,pad),w=z.w*k,h=z.h*k,iw=z.iw*k,ih=z.ih*k;
 g.save();g.translate(cx*k,cy*k);if(o.rot)g.rotate(o.rot);
 g.save();g.shadowColor='rgba(8,17,48,.24)';g.shadowBlur=4.5*k;g.shadowOffsetY=1.8*k;g.fillStyle='#fff';rr(g,-w/2,-h/2,w,h,3.5*k);g.fill();g.restore();
 if(p){g.save();rr(g,-iw/2,-ih/2,iw,ih,2*k);g.clip();drawPic(g,p,-iw/2,-ih/2,iw,ih);g.restore()}
 else{g.fillStyle='#f3efe4';rr(g,-iw/2,-ih/2,iw,ih,2*k);g.fill()}
 if(o.tape){tape(g,k,-w/2+5*k,-h/2+1*k,-.62,o.tape);tape(g,k,w/2-5*k,-h/2+1*k,.62,o.tape)}
 g.restore();return z}
function sticker(g,k,ch,x,y,col){var r=13.5*k;g.save();g.translate(x*k,y*k);g.rotate(-.1);
 g.fillStyle=NAVY;g.beginPath();g.arc(0,1.3*k,r,0,Math.PI*2);g.fill();
 g.fillStyle='#fff';g.strokeStyle=NAVY;g.lineWidth=1.1*k;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.stroke();
 g.font=font(18*k);g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText(ch,0,1.1*k);g.restore()}
function caption(g,k,text,cx,y,px,col){px=fitFont(g,text,px*k,176*k);var a=text.charAt(0),b=text.slice(1),wa=g.measureText(a).width,wb=g.measureText(b).width,x=cx*k-(wa+wb)/2;
 g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle=col;g.fillText(a,x,y*k);g.fillStyle=NAVY;g.fillText(b,x+wa,y*k)}
function year(){return String(new Date().getFullYear())}
function monthYear(){try{return new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric'})}catch(e){return year()}}

function end(g,k,B){var P=B.page||'cream';pageBg(g,k,B,'e');
 if(P==='cream')doodles(g,k,rand(B.id+'e'),NAVY,.1,[[26,64,184,152]]);
 if(P==='white')words(g,'The End',105*k,108*k,24*k,170*k,SERIF,{c:NAVY});else outlined(g,'The End',105*k,106*k,30*k,170*k,'#FFC531');
 g.textAlign='center';g.textBaseline='alphabetic';
 if(byOn(B)){g.font=font(9*k);g.fillStyle=NAVY;g.fillText('Drawn by '+B.name,105*k,130*k)}
 if(yrOn(B)){g.font=font(6.5*k);g.fillStyle=GREY;g.fillText(dateOf(B),105*k,(byOn(B)?143:130)*k)}}
function tile(g,k,p,x,y,s,slot){g.save();g.shadowColor='rgba(8,17,48,.22)';g.shadowBlur=2*k;g.shadowOffsetY=.8*k;g.fillStyle='#fff';rr(g,x*k,y*k,s*k,s*k,Math.min(3,s*.12)*k);g.fill();g.restore();
 if(p){var pad=Math.max(1.4,s*.06),bw=s-pad*2,iw=bw,ih=bw;if(p.ar>1)ih=bw/p.ar;else iw=bw*p.ar;
  g.save();rr(g,(x+pad)*k,(y+pad)*k,bw*k,bw*k,Math.min(2,s*.08)*k);g.clip();drawPic(g,p,(x+s/2-iw/2)*k,(y+s/2-ih/2)*k,iw*k,ih*k);g.restore()}
 if(slot){var r=Math.max(2.6,Math.min(6,s*.13)),cx=(x+r+.8)*k,cy=(y+r+.8)*k;g.fillStyle=NAVY;g.beginPath();g.arc(cx,cy,r*k,0,Math.PI*2);g.fill();
  g.fillStyle='#fff';g.font=font(r*1.25*k);g.textAlign='center';g.textBaseline='middle';g.fillText(slot,cx,cy+r*.08*k)}}
/* the maker's mark (7 Dec 2026): just the Step by Draw logo, small, with no words */
function brand(g,k,L,o){o=o||{};if(!L)return;var z=o.sc||1,lh=15*z,lw=lh*L.naturalWidth/L.naturalHeight,cx=o.cx!=null?o.cx:105,y=o.y!=null?o.y:176;
 if(o.c){g.save();g.globalAlpha=.8;spaced(g,'Made with',cx*k,(y-2.2*z)*k,2.5*z*k,60*z*k,GEO,o.c,.24,500);g.restore()}
 g.drawImage(L,(cx-lw/2)*k,y*k,lw*k,lh*k)}
function back(g,k,B,pic){var S=MM*k,bg=B.col,lt=light(bg),on=onItems(B),n=Math.max(1,on.length),GX=16,GY=37,GW=178,GH=124,gap=3.5,best=0,bc=1,c,rw,s;
 var kp=B.design==='keepsake';if(kp){GX=26;GY=40;GW=158;GH=112}
 backBg(g,k,B);
 for(c=1;c<=10;c++){rw=Math.ceil(n/c);s=Math.min((GW-(c-1)*gap)/c,(GH-(rw-1)*gap)/rw);if(s>best+.01){best=s;bc=c}}
 s=Math.min(best,58);rw=Math.ceil(n/bc);var tw=bc*s+(bc-1)*gap,th=rw*s+(rw-1)*gap,ox=GX+(GW-tw)/2,oy=GY+(GH-th)/2;
 var bt=backHead(B);
 if(!bt){}else if(B.design==='gallery'||kp)words(g,bt,105*k,(kp?31:25)*k,(kp?7:9)*k,(kp?150:170)*k,SERIF,{c:kp?foilOn(bg):inkOn(bg),it:1,w:400});else pill(g,bt,105*k,23*k,7*k,170*k);
 var chain=Promise.resolve();
 on.forEach(function(it,i){chain=chain.then(function(){var r=Math.floor(i/bc),q=i%bc,inRow=Math.min(bc,on.length-r*bc),
   x=ox+(tw-(inRow*s+(inRow-1)*gap))/2+q*(s+gap),y=oy+r*(s+gap);
  return pic(cur(it),s).then(function(p){tile(g,k,p,x,y,s,it.slot)})})});
 return chain.then(logoImg).then(function(L){brand(g,k,L,{y:kp?170:178,c:kp?foilOn(bg):inkOn(bg)})})}
/* the word a drawing is for ("A is for Ant" -> "Ant") */
function wordOf(t){var m=/ is for (.+)$/i.exec(t||''),w=m?m[1]:'';return w?w.charAt(0).toUpperCase()+w.slice(1):''}
function fitGrid(n,W,H,gap,maxS){var best=0,bc=1,c,rw,s;for(c=1;c<=12;c++){rw=Math.ceil(n/c);s=Math.min((W-(c-1)*gap)/c,(H-(rw-1)*gap)/rw);if(s>best+.01){best=s;bc=c}}return{c:bc,s:Math.min(best,maxS||1e9),r:Math.ceil(n/bc)}}
function cell(f,i,n,ox,tw,oy,gap){var r=Math.floor(i/f.c),q=i%f.c,inRow=Math.min(f.c,n-r*f.c);return{x:ox+(tw-(inRow*f.s+(inRow-1)*gap))/2+q*(f.s+gap),y:oy+r*(f.s+gap)}}
function textOn(B){return(B.col===CREAM||light(B.col))?NAVY:'#fff'}
function bgFill(g,k,B,W,H,seed,keep,sc){g.fillStyle=B.col;g.fillRect(0,0,W*k,H*k);
 doodles(g,k,rand(B.id+seed),B.col===CREAM?NAVY:'#fff',B.col===CREAM?.1:(light(B.col)?.5:.24),keep,{w:W,h:H,sc:sc})}
function byOn(B){return B.by!==false&&!!B.name}
/* 8 Dec 2026: the date is a choice of three (month and year, just the year, or left off), not just on or off; on the
   book it can also be left off the front cover alone, and the back cover's heading can be the usual line, the
   parent's own words, or left off. */
var DATES=[{id:'my',n:'Month and year'},{id:'y',n:'Just the year'},{id:'none',n:'Leave it off'}];
var BHEADS=[{id:'auto',n:'The usual line'},{id:'own',n:'My own words'},{id:'off',n:'Leave it off'}];
function yrOn(B){return B.dt!=='none'}
function dateOf(B){return B.dt==='none'?'':B.dt==='my'?monthYear():year()}
function fdOn(B){return yrOn(B)&&B.fd!==false}
function backAuto(B){return countText(onItems(B).length)+(byOn(B)?' by '+B.name:'')+(yrOn(B)?' \u00b7 '+dateOf(B):'')}
function backHead(B){return B.bh==='off'?'':B.bh==='own'?cleanHead(B.bht):backAuto(B)}
function cleanHead(s){return String(s||'').replace(/\s+/g,' ').replace(/^\s+/,'').slice(0,44)}
function byLine(B,y){var a=[];if(byOn(B))a.push('Drawn by '+B.name);if(y)a.push(y);return a.join(' \u00b7 ')}
function drawnBy(B){return byLine(B,dateOf(B))}
/* a white card: the drawing, its letter in the corner and its word underneath (poster and family print) */
function wordTile(g,k,p,x,y,s,slot,word,h){h=h||s;var capH=word?s*.19:0,pad=s*.06,bw=s-pad*2,bh=h-pad*2-capH;
 g.save();g.shadowColor='rgba(8,17,48,.22)';g.shadowBlur=s*.05*k;g.shadowOffsetY=s*.02*k;g.fillStyle='#fff';rr(g,x*k,y*k,s*k,h*k,s*.08*k);g.fill();g.restore();
 if(p){var iw=bw,ih=bw/p.ar;if(ih>bh){ih=bh;iw=bh*p.ar}g.save();rr(g,(x+pad)*k,(y+pad)*k,bw*k,bh*k,s*.05*k);g.clip();drawPic(g,p,(x+s/2-iw/2)*k,(y+pad+bh/2-ih/2)*k,iw*k,ih*k);g.restore()}
 if(slot){var r=s*.12,cx=(x+r+s*.03)*k,cy=(y+r+s*.03)*k;g.fillStyle=NAVY;g.beginPath();g.arc(cx,cy,r*k,0,Math.PI*2);g.fill();
  g.fillStyle='#fff';g.font=font(r*1.3*k);g.textAlign='center';g.textBaseline='middle';g.fillText(slot,cx,cy+r*.08*k)}
 if(word){fitFont(g,word,capH*.62*k,(s-pad*2)*k);g.fillStyle=NAVY;g.textAlign='center';g.textBaseline='middle';g.fillText(word,(x+s/2)*k,(y+h-pad-capH*.42)*k)}}
/* the alphabet poster, 50 x 70 cm: the child's name and the title, every drawing on a card with its letter and word, the logo */
/* the drawing print, A4: one drawing with its caption, or 2 to 6 drawings as a family print with the child's name and a title */
function printPage(g,k,B,pic){var W=210,H=297,on=onItems(B),tc=textOn(B);
 if(on.length<=1){var it=on[0]||null;
  return pic(it?cur(it):null).then(function(p){var cap=it?it.title:'',z=cardSize(p,170,190,5),top=30;
   bgFill(g,k,B,W,H,'s',[[18,top-8,192,top+z.h+8],[18,top+z.h+8,192,top+z.h+34],[100,262,206,294]],1);
   card(g,k,p,105,top+z.h/2,170,190,{pad:5});
   if(it&&it.slot)sticker(g,k,it.slot,Math.max(28,105-z.w/2+3),Math.max(28,top+3),ABC[0]);
   if(cap)pill(g,cap,105*k,(top+z.h+21)*k,11*k,182*k);
   signature(g,k,B,194,284)})}
 return famPortrait(g,k,B,pic,on)}
/* the family print (17 Nov 2026): the drawings stand side by side like a family portrait, with no boxes round them.
   Each drawing is lifted off its paper (cutout), so it stands straight on the print's colour. They are all made the same
   height, feet on one line, in one or two rows (whichever lets them be biggest; the first ones tapped go in the back row),
   with each one's word underneath. The title is at the top and the child's name is signed in the bottom right corner. */
function rowSplits(n){var s=[[n]];if(n>=2)s.push([Math.ceil(n/2),Math.floor(n/2)]);if(n>=5)s.push([Math.ceil(n/3),Math.ceil((n-Math.ceil(n/3))/2),n-Math.ceil(n/3)-Math.ceil((n-Math.ceil(n/3))/2)]);return s}
function famPortrait(g,k,B,pic,on){var W=210,X0=12,XW=186,Y0=68,Y1=264,gap=5,LAB=9,RG=5,tc=textOn(B),n=on.length,mpx=Math.max(220,Math.min(1200,Math.round(95*k)));
 bgFill(g,k,B,W,297,'f',[[14,14,196,60],[4,Y0-4,206,Y1+4],[96,264,206,294]],1);
 outlined(g,B.title||'My Family',105*k,46*k,26*k,180*k,'#fff');
 return Promise.all(on.map(function(it){return pic(cur(it),95).then(function(p){return{it:it,c:cutout(p,mpx)}})})).then(function(L){
  L=L.filter(function(o){return o.c});if(!L.length){signature(g,k,B,194,284);return}
  var best=null;rowSplits(L.length).forEach(function(sp){var i=0,rows=sp.map(function(m){var r=L.slice(i,i+m);i+=m;return r}),
    hr=(Y1-Y0-(rows.length-1)*RG)/rows.length-LAB,h=hr;
   rows.forEach(function(r){var a=0;r.forEach(function(o){a+=o.c.ar});h=Math.min(h,(XW-gap*(r.length-1))/a)});
   if(!best||h>best.h+.01)best={rows:rows,h:h}});
  var h=best.h,rows=best.rows,tot=rows.length*(h+LAB)+(rows.length-1)*RG,y=Y0+(Y1-Y0-tot)/2;
  rows.forEach(function(r){var a=0;r.forEach(function(o){a+=o.c.ar});var x=X0+(XW-(h*a+gap*(r.length-1)))/2;
   r.forEach(function(o){var w=h*o.c.ar,c=o.c;g.drawImage(c.cv,c.x0,c.y0,c.bw,c.bh,x*k,y*k,w*k,h*k);free(c.cv);
    var word=wordOf(o.it.title)||o.it.title||'';if(word){var px=fitFont(g,word,5.6*k,(w+gap-1)*k);g.fillStyle=tc;g.textAlign='center';g.textBaseline='alphabetic';g.fillText(word,(x+w/2)*k,(y+h+6.6)*k)}
    x+=w+gap});
   y+=h+LAB+RG});
  signature(g,k,B,194,284)})}
/* a drawing lifted off its paper: the light is evened out first (the paper's colour is worked out from the brightest
   parts nearby, colour by colour). Small bits of paper shut in by the drawing's lines (a white moustache, the white of an
   eye) stay as part of the drawing; the paper round the outside, and bigger shut-in bits (between a fishing rod and its
   line), go see-through, with soft edges. So the drawing stands on any
   background colour like a sticker. Returns the canvas, the box round the ink (x0, y0, bw, bh, in pixels) and that box's
   width over height. */
function cutout(p,maxPx){if(!p||!p.im)return null;
 var W=p.im.naturalWidth||p.im.width,H=p.im.naturalHeight||p.im.height,c=p.crop||{x:0,y:0,w:1,h:1},sw=c.w*W,sh=c.h*H,z=Math.min(1,maxPx/Math.max(sw,sh)),
  w=Math.max(16,Math.round(sw*z)),h=Math.max(16,Math.round(sh*z)),cv=canvas(w,h),g=cv.getContext('2d'),id;
 g.drawImage(p.im,c.x*W,c.y*H,sw,sh,0,0,w,h);try{id=g.getImageData(0,0,w,h)}catch(e){return null}
 var d=id.data,WH=w*h,S=Math.max(6,Math.round(Math.max(w,h)/60)),bw=Math.ceil(w/S),bh=Math.ceil(h/S),N=bw*bh,ch,i,j,x,y,q;
 var M=[new Float32Array(N),new Float32Array(N),new Float32Array(N)];
 for(y=0;y<h;y++)for(x=0;x<w;x++){i=(y*w+x)*4;q=((y/S)|0)*bw+((x/S)|0);for(ch=0;ch<3;ch++)if(d[i+ch]>M[ch][q])M[ch][q]=d[i+ch]}
 function grow(A,R,mx){var T=new Float32Array(N);for(var by=0;by<bh;by++)for(var bx=0;bx<bw;bx++){var v=0,n=0;
   for(var yy=Math.max(0,by-R);yy<=Math.min(bh-1,by+R);yy++)for(var xx=Math.max(0,bx-R);xx<=Math.min(bw-1,bx+R);xx++){var u=A[yy*bw+xx];if(mx){if(u>v)v=u}else{v+=u;n++}}
   T[by*bw+bx]=mx?v:v/n}return T}
 for(ch=0;ch<3;ch++)M[ch]=grow(grow(grow(M[ch],3,1),1,0),1,0);
 /* 1. how much ink each pixel has, and its colour with the paper made white */
 var NC=new Uint8ClampedArray(WH*3),AL=new Float32Array(WH),INK=new Uint8Array(WH);
 for(y=0;y<h;y++){var fy=Math.min(bh-1,Math.max(0,y/S-.5)),yA=fy|0,yB=Math.min(bh-1,yA+1),ty=fy-yA;
  for(x=0;x<w;x++){var fx=Math.min(bw-1,Math.max(0,x/S-.5)),xA=fx|0,xB=Math.min(bw-1,xA+1),tx=fx-xA,mn=1;j=y*w+x;i=j*4;
   for(ch=0;ch<3;ch++){var A=M[ch],pp=(A[yA*bw+xA]*(1-tx)+A[yA*bw+xB]*tx)*(1-ty)+(A[yB*bw+xA]*(1-tx)+A[yB*bw+xB]*tx)*ty,nv=Math.min(1,d[i+ch]/Math.max(24,pp));NC[j*3+ch]=nv*255;if(nv<mn)mn=nv}
   AL[j]=Math.max(0,Math.min(1,(1-mn-.06)/.18));if(AL[j]>.45)INK[j]=1}}
 /* 2. the paper round the outside: filled in from the edges, with small gaps in the lines closed first */
 var r=Math.max(1,Math.round(Math.max(w,h)*.004));
 function dil(src){var t=new Uint8Array(WH),o=new Uint8Array(WH),cnt,xx,yy,cc;
  for(yy=0;yy<h;yy++){cnt=0;for(xx=0;xx<w+r;xx++){if(xx<w&&src[yy*w+xx])cnt++;if(xx-2*r-1>=0&&src[yy*w+xx-2*r-1])cnt--;cc=xx-r;if(cc>=0&&cc<w)t[yy*w+cc]=cnt>0?1:0}}
  for(xx=0;xx<w;xx++){cnt=0;for(yy=0;yy<h+r;yy++){if(yy<h&&t[yy*w+xx])cnt++;if(yy-2*r-1>=0&&t[(yy-2*r-1)*w+xx])cnt--;cc=yy-r;if(cc>=0&&cc<h)o[cc*w+xx]=cnt>0?1:0}}
  return o}
 var DI=dil(INK),OUT=new Uint8Array(WH),Qu=new Int32Array(WH),qh=0,qt=0;
 function push(k){if(!OUT[k]&&!DI[k]){OUT[k]=1;Qu[qt++]=k}}
 for(x=0;x<w;x++){push(x);push((h-1)*w+x)}for(y=0;y<h;y++){push(y*w);push(y*w+w-1)}
 while(qh<qt){j=Qu[qh++];x=j%w;if(x>0)push(j-1);if(x<w-1)push(j+1);if(j>=w)push(j-w);if(j<WH-w)push(j+w)}
 var LIM=WH*.012,SEEN=new Uint8Array(WH),t;
 function add(k){if(!OUT[k]&&!DI[k]&&!SEEN[k]){SEEN[k]=1;Qu[qt++]=k}}
 for(var s0=0;s0<WH;s0++){if(OUT[s0]||DI[s0]||SEEN[s0])continue;qh=0;qt=0;add(s0);
  while(qh<qt){j=Qu[qh++];x=j%w;if(x>0)add(j-1);if(x<w-1)add(j+1);if(j>=w)add(j-w);if(j<WH-w)add(j+w)}
  if(qt>LIM)for(t=0;t<qt;t++)OUT[Qu[t]]=1}
 var OG=dil(OUT);
 /* 3. outside paper goes see-through (soft edges); everything inside the drawing stays solid */
 var x0=w,y0=h,x1=-1,y1=-1;
 for(j=0;j<WH;j++){i=j*4;var a=AL[j];
  if(OG[j]&&!INK[j]){if(a<.02){d[i+3]=0;continue}for(ch=0;ch<3;ch++)d[i+ch]=Math.round(255*Math.max(0,Math.min(1,(NC[j*3+ch]/255-(1-a))/a)));d[i+3]=Math.round(255*a)}
  else{for(ch=0;ch<3;ch++)d[i+ch]=NC[j*3+ch];d[i+3]=255}
  if(INK[j]){x=j%w;y=(j/w)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
 g.putImageData(id,0,0);
 if(x1<0){x0=0;y0=0;x1=w-1;y1=h-1}
 var m=Math.round(Math.max(w,h)*.015);x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(w-1,x1+m);y1=Math.min(h-1,y1+m);
 return{cv:cv,x0:x0,y0:y0,bw:x1-x0+1,bh:y1-y0+1,ar:(x1-x0+1)/(y1-y0+1)}}
/* the child's name signed in the bottom right corner, as an artist signs a picture, with the year small after it */
var SIGN='"Bradley Hand","Segoe Print","Marker Felt","Noteworthy","Comic Sans MS",'+FONT;
function signature(g,k,B,rx,by){if(!B.name)return;var tc=textOn(B),yr=year();
 g.save();g.translate(rx*k,by*k);g.rotate(-.06);g.fillStyle=tc;g.strokeStyle=tc;g.textBaseline='alphabetic';g.textAlign='right';
 g.font='italic bold '+Math.round(5*k)+'px '+SIGN;var yw=g.measureText(yr).width;g.fillText(yr,0,0);
 var px=12*k;g.font='italic bold '+Math.round(px)+'px '+SIGN;var nw=g.measureText(B.name).width;if(nw>90*k){px=px*90*k/nw;g.font='italic bold '+Math.round(px)+'px '+SIGN;nw=g.measureText(B.name).width}
 g.fillText(B.name,-yw-2.5*k,0);
 g.lineWidth=.7*k;g.lineCap='round';g.beginPath();g.moveTo(-yw-2.5*k-nw,2.4*k);g.quadraticCurveTo(-yw-2.5*k-nw*.4,4.6*k,-yw*.3,1.6*k);g.stroke();
 g.restore()}

/* ================================================================ cover designs and page looks (7 Dec 2026)
   Five covers, each in any of eight home colours, and five looks for the pages inside. Everything is drawn here from
   the child's own photos; the lettering uses the fonts in draw/fonts (subset, OFL), so every phone prints the same.
   Words and pictures stay 15 mm or more inside the edge, where a hardcover's paper folds round the board. */
var SERIF='"SB Crimson",Georgia,"Times New Roman",serif',GEO='"SB Poppins",'+UIFONT,RETRO='"SB Archivo","Arial Black",'+FONT;
var BCOLS=[{c:'#22304A',n:'Navy'},{c:'#2E5E4E',n:'Forest green'},{c:'#9DB39A',n:'Sage'},{c:'#8DBBD9',n:'Sky blue'},{c:'#E2A9A1',n:'Rose'},{c:'#C8694B',n:'Terracotta'},{c:'#E3AA3F',n:'Mustard'},{c:'#EFE6D2',n:'Oatmeal'}];
var BDEF={animals:'#9DB39A',vehicles:'#8DBBD9',house:'#C8694B',all:'#22304A',own:'#22304A',numbers:'#E3AA3F'};
var DESIGNS=[{id:'gallery',n:'Gallery'},{id:'keepsake',n:'Keepsake'},{id:'snaps',n:'Snapshots'},{id:'pattern',n:'Pattern'},{id:'sunny',n:'Sunshine'}];
var PAGES=[{id:'cream',n:'Cream'},{id:'white',n:'Gallery white'},{id:'tint',n:'Cover colour'},{id:'pencil',n:'Pencil paper'},{id:'kraft',n:'Sketchbook'}];
function isBcol(c){for(var i=0;i<BCOLS.length;i++)if(BCOLS[i].c===c)return true;return false}
function isId(L,id){for(var i=0;i<L.length;i++)if(L[i].id===id)return true;return false}
var FONTS=null;
function fontsReady(){if(FONTS)return FONTS;
 var L=[['SB Crimson','crimson-bold','700','normal'],['SB Crimson','crimson-italic','400','italic'],['SB Poppins','poppins-bold','700','normal'],['SB Poppins','poppins-medium','500','normal'],['SB Archivo','archivo-black','400','normal']];
 FONTS=Promise.all(L.map(function(f){try{if(!window.FontFace||!document.fonts)return null;
  var ff=new FontFace(f[0],'url(draw/fonts/'+f[1]+'.woff?v=1207a) format("woff")',{weight:f[2],style:f[3]});
  return ff.load().then(function(x){document.fonts.add(x)},function(){})}catch(e){return null}})).then(function(){},function(){});
 return FONTS}

/* colours */
function hexRGB(h){h=String(h).slice(1);if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];var n=parseInt(h,16);return[n>>16,(n>>8)&255,n&255]}
function rgbHex(a){return'#'+a.map(function(v){v=Math.max(0,Math.min(255,Math.round(v)));return('0'+v.toString(16)).slice(-2)}).join('')}
function mix(a,b,t){var A=hexRGB(a),C=hexRGB(b);return rgbHex([0,1,2].map(function(i){return A[i]+(C[i]-A[i])*t}))}
function lum(h){var c=hexRGB(h);return .299*c[0]+.587*c[1]+.114*c[2]}
function inkOn(h){return lum(h)>150?NAVY:'#fff'}
function foilOn(h){return lum(h)>150?'#2A3550':'#E2C377'}

/* lettering */
function setF(g,px,fam,w,it){g.font=(it?'italic ':'')+(w||700)+' '+Math.max(1,Math.round(px))+'px '+fam}
function words(g,text,x,y,px,maxW,fam,o){o=o||{};setF(g,px,fam,o.w,o.it);var w=g.measureText(text).width;if(w>maxW){px*=maxW/w;setF(g,px,fam,o.w,o.it)}
 g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=o.c||NAVY;g.fillText(text,x,y);return px}
/* capitals spaced out, like the lettering on a book's spine */
function spaced(g,text,x,y,px,maxW,fam,col,sp,w){text=String(text).toUpperCase();setF(g,px,fam,w||500);
 function tot(){var t=0;for(var i=0;i<text.length;i++)t+=g.measureText(text[i]).width;return t+px*sp*(text.length-1)}
 var T=tot();if(T>maxW){px*=maxW/T;setF(g,px,fam,w||500);T=tot()}
 g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle=col;var cx=x-T/2;
 for(var i=0;i<text.length;i++){g.fillText(text[i],cx,y);cx+=g.measureText(text[i]).width+px*sp}return px}
/* words round the top of a circle, each letter turned to follow it, with a navy edge */
function arcWords(g,text,cx,cy,r,px,fam,fill,maxA){setF(g,px,fam,400);var i,W=[],T=0;for(i=0;i<text.length;i++){W.push(g.measureText(text[i]).width);T+=W[i]}
 var tr=px*.04;T+=tr*(text.length-1);if(T/r>maxA){px*=maxA*r/T;setF(g,px,fam,400);T=0;W=[];tr=px*.04;for(i=0;i<text.length;i++){W.push(g.measureText(text[i]).width);T+=W[i]}T+=tr*(text.length-1)}
 var a=-Math.PI/2-T/r/2;g.save();g.textAlign='center';g.textBaseline='alphabetic';g.lineJoin='round';g.miterLimit=2;
 for(var pass=0;pass<3;pass++){var b=a;for(i=0;i<text.length;i++){var m=b+W[i]/2/r;g.save();g.translate(cx+Math.cos(m)*r,cy+Math.sin(m)*r);g.rotate(m+Math.PI/2);
   if(pass===0){g.fillStyle=NAVY;g.strokeStyle=NAVY;g.lineWidth=px*.2;g.strokeText(text[i],0,px*.08);g.fillText(text[i],0,px*.08)}
   else if(pass===1){g.strokeStyle=NAVY;g.lineWidth=px*.2;g.strokeText(text[i],0,0)}
   else{g.fillStyle=fill;g.fillText(text[i],0,0)}
   g.restore();b+=(W[i]+tr)/r}}
 g.restore();return px}

/* textures (seeded, so the PDF matches the preview) */
function speckle(g,k,W,H,R,n,col,a0,a1,s0,s1){g.save();g.fillStyle=col;for(var i=0;i<n;i++){g.globalAlpha=a0+R()*(a1-a0);var s=(s0+R()*(s1-s0))*k;g.fillRect(R()*W*k,R()*H*k,s,s)}g.restore()}
function grain(g,k,W,H,R,col){speckle(g,k,W,H,R,Math.round(W*H/14),mix(col,'#000',.4),.04,.12,.12,.32);speckle(g,k,W,H,R,Math.round(W*H/18),mix(col,'#fff',.5),.05,.14,.12,.3)}
function linen(g,k,W,H,col,R){g.fillStyle=col;g.fillRect(0,0,W*k,H*k);var dk=mix(col,'#000',.35),lt=mix(col,'#fff',.35),st=.42*k,lw=Math.max(1,.12*k),y,x;
 g.save();for(y=0;y<H*k;y+=st){g.globalAlpha=.05+R()*.1;g.fillStyle=R()<.5?dk:lt;g.fillRect(0,y,W*k,lw)}
 for(x=0;x<W*k;x+=st){g.globalAlpha=.04+R()*.09;g.fillStyle=R()<.5?dk:lt;g.fillRect(x,0,lw,H*k)}g.restore();
 speckle(g,k,W,H,R,Math.round(W*H/22),dk,.06,.16,.15,.5)}
/* paper coloured in with a pencil: short strokes all leaning the same way, with the paper's white showing through */
function pencilPaper(g,k,W,H,base,lead,R,dens){g.fillStyle=mix(base,'#fff',.55);g.fillRect(0,0,W*k,H*k);g.save();g.strokeStyle=lead;g.lineCap='round';
 var n=Math.round(W*H/(dens||4.2));for(var i=0;i<n;i++){var x=R()*(W+16)-8,y=R()*(H+16)-8,L=5+R()*11,a=-.62+(R()-.5)*.22;
  g.globalAlpha=.07+R()*.13;g.lineWidth=(.28+R()*.5)*k;g.beginPath();g.moveTo(x*k,y*k);
  g.quadraticCurveTo((x+Math.cos(a)*L/2+(R()-.5)*.8)*k,(y+Math.sin(a)*L/2+(R()-.5)*.8)*k,(x+Math.cos(a)*L)*k,(y+Math.sin(a)*L)*k);g.stroke()}
 g.restore();speckle(g,k,W,H,R,Math.round(W*H/16),'#fff',.25,.6,.1,.3)}
function kraft(g,k,W,H,R){var b='#C9A77C';g.fillStyle=b;g.fillRect(0,0,W*k,H*k);g.save();g.lineCap='round';
 for(var i=0;i<Math.round(W*H/9);i++){var x=R()*W,y=R()*H,L=1.5+R()*4,a=R()*Math.PI;g.globalAlpha=.08+R()*.16;g.strokeStyle=R()<.5?'#8E6E48':'#E6CDA6';g.lineWidth=(.1+R()*.22)*k;
  g.beginPath();g.moveTo(x*k,y*k);g.lineTo((x+Math.cos(a)*L)*k,(y+Math.sin(a)*L)*k);g.stroke()}
 g.restore();speckle(g,k,W,H,R,Math.round(W*H/20),'#6E5235',.08,.22,.12,.35)}
function rays(g,k,W,H,cx,cy,c1,c2,n,turn){g.fillStyle=c1;g.fillRect(0,0,W*k,H*k);g.fillStyle=c2;var r=Math.hypot(W,H)*1.5;
 for(var i=0;i<n;i+=2){var a0=turn+i/n*Math.PI*2,a1=turn+(i+1)/n*Math.PI*2;g.beginPath();g.moveTo(cx*k,cy*k);g.arc(cx*k,cy*k,r*k,a0,a1);g.closePath();g.fill()}}
function dotGrid(g,k,W,H,col,a,st,rad){g.save();g.fillStyle=col;g.globalAlpha=a;for(var y=st/2;y<H;y+=st)for(var x=(Math.round(y/st)%2?st:st/2);x<W;x+=st){g.beginPath();g.arc(x*k,y*k,rad*k,0,Math.PI*2);g.fill()}g.restore()}

/* pictures */
function fitIn(p,bw,bh){var ar=p?p.ar:1,iw=bw,ih=bw/ar;if(ih>bh){ih=bh;iw=bh*ar}return{w:iw,h:ih}}
function whiteBox(g,k,x,y,w,h,r,blur,dy,a,col){g.save();g.shadowColor='rgba(8,17,48,'+(a==null?.25:a)+')';g.shadowBlur=blur*k;g.shadowOffsetY=dy*k;g.fillStyle=col||'#fff';rr(g,x*k,y*k,w*k,h*k,r*k);g.fill();g.restore()}
/* the drawing fitted inside a box (on white, never cut) */
function picIn(g,k,p,x,y,w,h,r){g.save();rr(g,x*k,y*k,w*k,h*k,(r||0)*k);g.clip();g.fillStyle='#fff';g.fillRect(x*k,y*k,w*k,h*k);
 if(p){var z=fitIn(p,w,h);drawPic(g,p,(x+(w-z.w)/2)*k,(y+(h-z.h)/2)*k,z.w*k,z.h*k)}else{g.fillStyle='#f3efe4';g.fillRect(x*k,y*k,w*k,h*k)}g.restore()}
function seq(L,f){var out=[],c=Promise.resolve();L.forEach(function(x,i){c=c.then(function(){return f(x,i)}).then(function(r){out.push(r)})});return c.then(function(){return out})}
function headOf(B){return B.name?poss(B.name):'My'}

/* 1. Gallery: the drawing framed on the wall, with its title like an exhibition catalogue */
function dGallery(g,k,B,p){var bg=B.col,ink=inkOn(bg),S=MM,R=rand(B.id+'g');g.fillStyle=bg;g.fillRect(0,0,S*k,S*k);grain(g,k,S,S,R,bg);
 var fx=38,fy=22,fw=134,fh=124,mould=lum(bg)>150?'#2B2F38':'#F4EFE6';
 whiteBox(g,k,fx,fy,fw,fh,.6,7,3.2,.32,mould);
 g.fillStyle='#FCFAF5';g.fillRect((fx+2.4)*k,(fy+2.4)*k,(fw-4.8)*k,(fh-4.8)*k);
 var wx=fx+15,wy=fy+14,ww=fw-30,wh=fh-28;
 g.save();g.strokeStyle='rgba(8,17,48,.18)';g.lineWidth=.5*k;g.strokeRect((wx-1.4)*k,(wy-1.4)*k,(ww+2.8)*k,(wh+2.8)*k);g.restore();
 picIn(g,k,p,wx,wy,ww,wh,0);
 words(g,headOf(B),105*k,170*k,17*k,168*k,SERIF,{c:ink});
 spaced(g,B.title,105*k,182.5*k,4.6*k,160*k,GEO,ink,.22,500);
 if(fdOn(B)){g.save();g.globalAlpha=.75;spaced(g,dateOf(B),105*k,192*k,3.4*k,90*k,GEO,ink,.3,500);g.restore()}}

/* 2. Keepsake: a cloth-bound book with foil lettering and the drawing tipped in, like an heirloom */
function keepBorder(g,k,col){g.save();g.strokeStyle=col;g.lineWidth=.55*k;g.strokeRect(14*k,14*k,182*k,182*k);g.lineWidth=.28*k;g.strokeRect(16.4*k,16.4*k,177.2*k,177.2*k);
 g.fillStyle=col;[[14,14],[196,14],[14,196],[196,196]].forEach(function(q){g.save();g.translate(q[0]*k,q[1]*k);g.rotate(Math.PI/4);g.fillRect(-1.6*k,-1.6*k,3.2*k,3.2*k);g.restore()});g.restore()}
function dKeepsake(g,k,B,p){var bg=B.col,foil=foilOn(bg),S=MM;linen(g,k,S,S,bg,rand(B.id+'k'));keepBorder(g,k,foil);
 words(g,headOf(B),105*k,44*k,15*k,150*k,SERIF,{c:foil});
 words(g,B.title,105*k,56*k,7.6*k,150*k,SERIF,{c:foil,it:1,w:400});
 g.save();g.strokeStyle=foil;g.fillStyle=foil;g.lineWidth=.3*k;g.beginPath();g.moveTo(88*k,62*k);g.lineTo(101*k,62*k);g.moveTo(109*k,62*k);g.lineTo(122*k,62*k);g.stroke();
 g.translate(105*k,62*k);g.rotate(Math.PI/4);g.fillRect(-1*k,-1*k,2*k,2*k);g.restore();
 var px=60,py=70,pw=90,ph=98;whiteBox(g,k,px,py,pw,ph,.4,2.6,1,.3,'#FBF7EE');
 g.save();g.strokeStyle=mix(foil,'#FBF7EE',.35);g.lineWidth=.3*k;g.strokeRect((px+3)*k,(py+3)*k,(pw-6)*k,(ph-6)*k);g.restore();
 picIn(g,k,p,px+6,py+6,pw-12,ph-12,0);
 spaced(g,byLine(B,fdOn(B)?dateOf(B):''),105*k,185*k,3.6*k,150*k,GEO,foil,.24,500)}

/* 3. Snapshots: up to three of their drawings as instant photos, taped down, with each word written underneath */
var SNAP={1:[[105,122,98,-.03]],2:[[76,124,78,-.085],[136,120,78,.065]],3:[[62,130,64,-.12],[148,128,64,.11],[105,117,72,-.02]]};
function instant(g,k,p,cx,cy,w,a,word,tapeCol){var h=w*1.17,ph=w*.86,m=(w-ph)/2;g.save();g.translate(cx*k,cy*k);g.rotate(a);
 g.save();g.shadowColor='rgba(8,17,48,.3)';g.shadowBlur=4*k;g.shadowOffsetY=1.8*k;g.fillStyle='#FDFCF8';g.fillRect(-w/2*k,-h/2*k,w*k,h*k);g.restore();
 g.save();g.translate(-w/2*k,-h/2*k);picIn(g,k,p,m,m,ph,ph,0);g.restore();
 if(word){var px=Math.min(9,w*.11);g.font='italic bold '+Math.round(px*k)+'px '+SIGN;var tw=g.measureText(word).width;if(tw>w*.8*k){px*=w*.8*k/tw;g.font='italic bold '+Math.round(px*k)+'px '+SIGN}
  g.fillStyle='#2A3550';g.textAlign='center';g.textBaseline='middle';g.fillText(word,0,(h/2-(h-ph-m)/2)*k)}
 if(tapeCol){g.save();g.translate(0,-h/2*k);g.rotate(-.04);g.fillStyle=tapeCol;g.globalAlpha=.78;g.fillRect(-11*k,-3.6*k,22*k,7.2*k);g.restore()}
 g.restore()}
function dSnaps(g,k,B,pic,L){var bg=B.col,ink=inkOn(bg),S=MM;g.fillStyle=bg;g.fillRect(0,0,S*k,S*k);dotGrid(g,k,S,S,inkOn(bg),.1,7,.38);grain(g,k,S,S,rand(B.id+'s'),bg);
 words(g,headOf(B),105*k,38*k,15*k,170*k,GEO,{c:ink});
 words(g,B.title,105*k,51*k,7.5*k,160*k,SERIF,{c:ink,it:1,w:400});
 var n=Math.max(1,Math.min(3,L.length)),pos=SNAP[n],tc='#F3E3B3';
 /* the main drawing (the cover drawing) is drawn last, so it sits on top: in the middle of three, on the left of two */
 var order=n===1?[0]:n===2?[1,0]:[1,2,0];
 function at(j){return n===3?(j===0?pos[2]:pos[j-1]):n===2?pos[j]:pos[0]}
 return seq(order,function(j){var it=L[j],sp=at(j);return pic(it?cur(it):null,sp[2]).then(function(p){instant(g,k,p,sp[0],sp[1],sp[2],sp[3],(j===0||n===1)?wordOf(it&&it.title):'',j===0?tc:null)})})}

/* 4. Pattern: their drawings repeated like wallpaper, with a round label in the middle */
function dPattern(g,k,B,pic,L){var bg=B.col,S=MM,r=14.5,st=37,ring=mix(bg,'#fff',.32),pts=[];g.fillStyle=bg;g.fillRect(0,0,S*k,S*k);grain(g,k,S,S,rand(B.id+'p'),bg);
 for(var row=-1;row<=6;row++)for(var col=-1;col<=6;col++){var x=col*st+(row%2?st/2:0)+8,y=row*st*.88+12;if(Math.hypot(x-105,y-105)<52-r)continue;if(x<-r||x>S+r||y<-r||y>S+r)continue;pts.push([x,y])}
 return seq(L,function(it){return pic(cur(it),r*1.5)}).then(function(P){
  pts.forEach(function(q,i){var p=P.length?P[(i*5+(i>>2))%P.length]:null;g.save();g.shadowColor='rgba(8,17,48,.18)';g.shadowBlur=1.6*k;g.shadowOffsetY=.7*k;g.fillStyle='#FFFDF8';g.beginPath();g.arc(q[0]*k,q[1]*k,r*k,0,Math.PI*2);g.fill();g.restore();
   g.save();g.strokeStyle=ring;g.lineWidth=.6*k;g.beginPath();g.arc(q[0]*k,q[1]*k,(r-1.3)*k,0,Math.PI*2);g.stroke();g.restore();
   var s=r*1.32;picIn(g,k,p,q[0]-s/2,q[1]-s/2,s,s,s*.18)});
  var R0=52;g.save();g.shadowColor='rgba(8,17,48,.28)';g.shadowBlur=5*k;g.shadowOffsetY=2*k;g.fillStyle='#FFFDF6';g.beginPath();g.arc(105*k,105*k,R0*k,0,Math.PI*2);g.fill();g.restore();
  g.save();g.strokeStyle=bg;g.lineWidth=.8*k;g.beginPath();g.arc(105*k,105*k,(R0-3.4)*k,0,Math.PI*2);g.stroke();g.lineWidth=.3*k;g.beginPath();g.arc(105*k,105*k,(R0-4.8)*k,0,Math.PI*2);g.stroke();g.restore();
  var dk=lum(bg)>150?mix(bg,'#000',.45):bg;
  var yo=fdOn(B)?0:4;words(g,headOf(B),105*k,(101+yo)*k,12.5*k,80*k,GEO,{c:NAVY});
  words(g,B.title,105*k,(113+yo)*k,6.6*k,78*k,SERIF,{c:dk,it:1,w:400});
  if(fdOn(B))spaced(g,dateOf(B),105*k,125*k,3.4*k,62*k,GEO,NAVY,.3,500)})}

/* 5. Sunshine: sun rays behind the drawing in a round badge, their name curving over the top */
function dSunny(g,k,B,p){var bg=B.col,S=MM,lt=lum(bg)>150,c2=lt?mix(bg,'#fff',.3):mix(bg,'#fff',.14),cx=105,cy=118,r=53;
 rays(g,k,S,S,cx,cy,bg,c2,32,.05);grain(g,k,S,S,rand(B.id+'u'),bg);
 g.save();g.shadowColor='rgba(8,17,48,.3)';g.shadowBlur=5*k;g.shadowOffsetY=2.2*k;g.fillStyle=NAVY;g.beginPath();g.arc(cx*k,(cy+1.2)*k,(r+3.2)*k,0,Math.PI*2);g.fill();g.restore();
 g.fillStyle='#fff';g.beginPath();g.arc(cx*k,cy*k,(r+2.2)*k,0,Math.PI*2);g.fill();
 g.save();g.beginPath();g.arc(cx*k,cy*k,r*k,0,Math.PI*2);g.clip();g.fillStyle='#fff';g.fillRect((cx-r)*k,(cy-r)*k,2*r*k,2*r*k);var s=r*1.36;picIn(g,k,p,cx-s/2,cy-s/2,s,s,0);g.restore();
 g.save();g.strokeStyle=mix(bg,'#000',.12);g.lineWidth=.7*k;g.beginPath();g.arc(cx*k,cy*k,(r+.2)*k,0,Math.PI*2);g.stroke();g.restore();
 arcWords(g,headOf(B),cx*k,cy*k,(r+11)*k,14*k,RETRO,'#fff',2.5);
 pill(g,B.title,105*k,(cy+r+15)*k,8*k,160*k)}

/* the front cover: the chosen design (designs with several drawings use the cover drawing first) */
function frontCover(g,k,B,pic){var d=B.design||'gallery',ci=coverItem(B);
 if(d==='snaps'||d==='pattern'){var on=onItems(B),L=[];if(ci)L.push(ci);on.forEach(function(it){if(it!==ci)L.push(it)});L=L.slice(0,d==='snaps'?3:12);
  return d==='snaps'?dSnaps(g,k,B,pic,L):dPattern(g,k,B,pic,L)}
 var f=d==='keepsake'?dKeepsake:d==='sunny'?dSunny:dGallery;
 return pic(ci?cur(ci):null,120).then(function(p){f(g,k,B,p)})}
/* the back cover's background matches the front */
function backBg(g,k,B){var d=B.design||'gallery',bg=B.col,S=MM;
 if(d==='keepsake'){linen(g,k,S,S,bg,rand(B.id+'kb'));keepBorder(g,k,foilOn(bg));return}
 if(d==='sunny'){rays(g,k,S,S,105,250,bg,lum(bg)>150?mix(bg,'#fff',.3):mix(bg,'#fff',.14),40,0);grain(g,k,S,S,rand(B.id+'ub'),bg);return}
 g.fillStyle=bg;g.fillRect(0,0,S*k,S*k);if(d==='snaps'||d==='pattern')dotGrid(g,k,S,S,inkOn(bg),.1,7,.38);grain(g,k,S,S,rand(B.id+'bb'),bg)}

/* the pages inside */
function pageBg(g,k,B,seed){var S=MM,P=B.page||'cream',R=rand(B.id+seed);
 if(P==='white'){g.fillStyle='#fff';g.fillRect(0,0,S*k,S*k)}
 else if(P==='tint'){var c=mix(B.col,'#fff',.7);g.fillStyle=c;g.fillRect(0,0,S*k,S*k);grain(g,k,S,S,R,c)}
 else if(P==='pencil')pencilPaper(g,k,S,S,'#F3E6C4','#D9C08A',R);
 else if(P==='kraft')kraft(g,k,S,S,R);
 else{g.fillStyle=CREAM;g.fillRect(0,0,S*k,S*k)}}
function accent(B,i){return(B.page==='tint')?mix(B.col,'#000',lum(B.col)>150?.38:.05):ABC[i%3]}
/* one page for each drawing, in the chosen look */
/* the words under each drawing (7 Dec 2026): "B is for Beetle" with its letter, just "Beetle", or no words */
var CAPS=[{id:'abc',n:'B is for Beetle'},{id:'word',n:'Beetle'},{id:'none',n:'No words'}];
function capOf(B,it){var c=B.cap||'abc';if(c==='none')return'';if(c==='word')return wordOf(it.title)||'';return it.title||''}
function inside(g,k,B,it,p,i){var P=B.page||'cream',cap=capOf(B,it),col=accent(B,i),abc=(B.cap||'abc')==='abc';pageBg(g,k,B,'i'+i);
 if(P==='white'){var z=fitIn(p,150,cap?134:158),gh=z.h+(cap?24:0),top=Math.max(20,(MM-gh)/2),x=105-z.w/2;
  g.save();g.strokeStyle='#DCD6C8';g.lineWidth=.35*k;g.strokeRect((x-7)*k,(top-7)*k,(z.w+14)*k,(z.h+14)*k);g.restore();
  picIn(g,k,p,x,top,z.w,z.h,0);
  if(cap)words(g,cap,105*k,(top+z.h+20)*k,10*k,170*k,SERIF,{c:NAVY,it:1,w:400});
  return}
 var maxW=170,maxH=cap?140:170,pad=4,z2=cardSize(p,maxW,maxH,pad),gap=cap?10:0,gh2=z2.h+(cap?gap+13*.74:0),top2=Math.max(14,(MM-gh2)/2);
 if(P==='kraft'){top2=Math.max(14,(MM-gh2-4)/2);card(g,k,p,105,top2+z2.h/2,maxW,maxH,{pad:pad,rot:(i%2?.018:-.018),tape:'rgba(243,227,179,.85)'});
  if(cap){g.font='italic bold '+Math.round(10*k)+'px '+SIGN;var tw=Math.min(150*k,g.measureText(cap).width),lw=tw/k+16,ly=top2+z2.h+9;
   whiteBox(g,k,105-lw/2,ly,lw,14,1.2,2,.8,.22,'#FFFDF6');g.fillStyle=NAVY;g.textAlign='center';g.textBaseline='middle';
   var px=10;if(g.measureText(cap).width>150*k){px=10*150*k/g.measureText(cap).width;g.font='italic bold '+Math.round(px*k)+'px '+SIGN}g.fillText(cap,105*k,(ly+7.4)*k)}
  return}
 card(g,k,p,105,top2+z2.h/2,maxW,maxH,{pad:pad});
 /* 8 Dec 2026: no letter badge on the corner of the picture any more */
 if(cap)caption(g,k,cap,105,top2+z2.h+gap+13*.74,13,col)}

/* ================================================================ the alphabet poster, 50 x 70 cm (7 Dec 2026): the same
   five designs as the book, each in any of the eight colours. Every drawing has its letter and its word. */
var PW=500,PH=700;
function gridFit(n,GW,GH,gx,gy,a,maxW,stag){var best=null,c,r,w,left,full;for(c=1;c<=12;c++){
  if(stag&&c>1){r=0;left=n;full=true;while(left>0){left-=full?c:c-1;r++;full=!full}}else r=Math.ceil(n/c);
  w=Math.min((GW-(c-1)*gx)/c,((GH-(r-1)*gy)/r)/a);if(w>0&&(!best||w>best.w+.01))best={c:c,r:r,w:w,stag:stag&&c>1}}
 best.w=Math.min(best.w,maxW||1e9);best.h=best.w*a;best.th=best.r*best.h+(best.r-1)*gy;return best}
function gridAt(f,i,n,GX,GY,GW,GH,gx,gy){var r=0,left=i,cap=f.c,full=true;
 if(f.stag){for(;;){cap=full?f.c:f.c-1;if(left<cap)break;left-=cap;r++;full=!full}}else{r=Math.floor(i/f.c);left=i%f.c}
 var inRow=Math.min(cap,n-(i-left)),rw=inRow*f.w+(inRow-1)*gx;
 return{x:GX+(GW-rw)/2+left*(f.w+gx),y:GY+(GH-f.th)/2+r*(f.h+gy)}}
/* its letter (bold) and its word (italic) under a drawing */
function capLW(g,k,it,cx,by,px,maxW,col){var a=it.slot||'',b=wordOf(it.title)||'';if(!a&&!b)return;var sp,wa,wb,tot;
 function meas(){sp=a&&b?px*.36*k:0;setF(g,px*k,SERIF,700);wa=a?g.measureText(a).width:0;setF(g,px*k,SERIF,400,1);wb=b?g.measureText(b).width:0;tot=wa+sp+wb}
 meas();if(tot>maxW*k){px*=maxW*k/tot;meas()}
 var x=cx*k-tot/2;g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle=col;
 if(a){setF(g,px*k,SERIF,700);g.fillText(a,x,by*k)}if(b){setF(g,px*k,SERIF,400,1);g.fillText(b,x+wa+sp,by*k)}}
function pBadge(g,k,ch,cx,cy,r,col){g.save();g.fillStyle=NAVY;g.beginPath();g.arc(cx*k,(cy+r*.12)*k,r*k,0,Math.PI*2);g.fill();
 g.fillStyle='#fff';g.strokeStyle=NAVY;g.lineWidth=r*.1*k;g.beginPath();g.arc(cx*k,cy*k,r*k,0,Math.PI*2);g.fill();g.stroke();
 setF(g,r*1.25*k,GEO,700);g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText(ch,cx*k,(cy+r*.1)*k);g.restore()}
function pillG(g,text,cx,cy,px,maxW){setF(g,px,GEO,700);var tw=g.measureText(text).width;if(tw>maxW-px*1.5){px*=(maxW-px*1.5)/tw;setF(g,px,GEO,700);tw=g.measureText(text).width}var w=tw+px*1.5,h=px*1.7;
 g.save();g.fillStyle=NAVY;rr(g,cx-w/2,cy-h/2+px*.13,w,h,h/2);g.fill();g.fillStyle='#fff';g.strokeStyle=NAVY;g.lineWidth=px*.1;rr(g,cx-w/2,cy-h/2,w,h,h/2);g.fill();g.stroke();
 g.fillStyle=NAVY;g.textAlign='center';g.textBaseline='middle';g.fillText(text,cx,cy+px*.06);g.restore()}
function pEach(g,k,B,pic,on,f,GX,GY,GW,GH,gx,gy,draw){return seq(on,function(it,i){var q=gridAt(f,i,on.length,GX,GY,GW,GH,gx,gy);return pic(cur(it),f.w).then(function(p){draw(p,q.x,q.y,f.w,it,i)})})}
function pFoot(g,k,y,sc,c){return logoImg().then(function(L){brand(g,k,L,{cx:250,y:y+4,sc:sc,c:c})})}

function pGallery(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),mould=lum(bg)>150?'#2B2F38':'#F4EFE6',n=Math.max(1,on.length);
 g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);grain(g,k,PW,PH,rand(B.id+'pg'),bg);
 words(g,headOf(B),250*k,90*k,46*k,420*k,SERIF,{c:ink});spaced(g,B.title,250*k,119*k,12*k,400*k,GEO,ink,.22,500);
 g.save();g.globalAlpha=.8;spaced(g,drawnBy(B),250*k,140*k,6.4*k,400*k,GEO,ink,.22,500);g.restore();
 var GX=36,GY=160,GW=428,GH=452,gx=14,gy=8,f=gridFit(n,GW,GH+14,gx,gy,1.28,220);
 return pEach(g,k,B,pic,on,f,GX,GY,GW,GH,gx,gy,function(p,x,y,w,it){var t=w*.04,m=w*.115;
  whiteBox(g,k,x,y,w,w,w*.006,w*.06,w*.028,.3,mould);g.fillStyle='#FCFAF5';g.fillRect((x+t)*k,(y+t)*k,(w-2*t)*k,(w-2*t)*k);
  g.save();g.strokeStyle='rgba(8,17,48,.16)';g.lineWidth=Math.max(1,w*.006*k);g.strokeRect((x+m-w*.014)*k,(y+m-w*.014)*k,(w-2*m+w*.028)*k,(w-2*m+w*.028)*k);g.restore();
  picIn(g,k,p,x+m,y+m,w-2*m,w-2*m,0);capLW(g,k,it,x+w/2,y+w*1.2,w*.15,w*1.1,ink)}).then(function(){return pFoot(g,k,642,1.8,ink)})}

function pKeepsake(g,k,B,pic,on){var bg=B.col,foil=foilOn(bg),n=Math.max(1,on.length),a=17,b=20.6;linen(g,k,PW,PH,bg,rand(B.id+'pk'));
 g.save();g.strokeStyle=foil;g.lineWidth=1.1*k;g.strokeRect(a*k,a*k,(PW-2*a)*k,(PH-2*a)*k);g.lineWidth=.55*k;g.strokeRect(b*k,b*k,(PW-2*b)*k,(PH-2*b)*k);
 g.fillStyle=foil;[[a,a],[PW-a,a],[a,PH-a],[PW-a,PH-a]].forEach(function(q){g.save();g.translate(q[0]*k,q[1]*k);g.rotate(Math.PI/4);g.fillRect(-3*k,-3*k,6*k,6*k);g.restore()});
 g.lineWidth=.6*k;g.beginPath();g.moveTo(205*k,131*k);g.lineTo(240*k,131*k);g.moveTo(260*k,131*k);g.lineTo(295*k,131*k);g.stroke();g.translate(250*k,131*k);g.rotate(Math.PI/4);g.fillRect(-2.2*k,-2.2*k,4.4*k,4.4*k);g.restore();
 words(g,headOf(B),250*k,88*k,42*k,380*k,SERIF,{c:foil});words(g,B.title,250*k,116*k,19*k,380*k,SERIF,{c:foil,it:1,w:400});
 var GX=46,GY=146,GW=408,GH=446,gx=14,gy=8,f=gridFit(n,GW,GH+10,gx,gy,1.28,210);
 return pEach(g,k,B,pic,on,f,GX,GY,GW,GH,gx,gy,function(p,x,y,w,it){whiteBox(g,k,x,y,w,w,w*.006,w*.04,w*.016,.3,'#FBF7EE');
  g.save();g.strokeStyle=mix(foil,'#FBF7EE',.35);g.lineWidth=Math.max(1,w*.006*k);g.strokeRect((x+w*.045)*k,(y+w*.045)*k,w*.91*k,w*.91*k);g.restore();
  picIn(g,k,p,x+w*.09,y+w*.09,w*.82,w*.82,0);capLW(g,k,it,x+w/2,y+w*1.2,w*.15,w*1.1,foil)})
  .then(function(){spaced(g,drawnBy(B),250*k,622*k,6.2*k,380*k,GEO,foil,.24,500);return pFoot(g,k,638,1.6,foil)})}

function pSnaps(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),n=Math.max(1,on.length),R=rand(B.id+'ps');
 g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);dotGrid(g,k,PW,PH,ink,.1,13,.7);grain(g,k,PW,PH,rand(B.id+'pt'),bg);
 words(g,headOf(B),250*k,88*k,42*k,420*k,GEO,{c:ink});words(g,B.title,250*k,116*k,19*k,400*k,SERIF,{c:ink,it:1,w:400});
 words(g,drawnBy(B),250*k,139*k,9.5*k,400*k,SERIF,{c:ink,it:1,w:400});
 var GX=38,GY=158,GW=424,GH=456,gx=13,gy=12,f=gridFit(n,GW,GH,gx,gy,1.17,210);
 return pEach(g,k,B,pic,on,f,GX,GY,GW,GH,gx,gy,function(p,x,y,w,it,i){var h=w*1.17,ph=w*.86,m=(w-ph)/2,an=(i%2?1:-1)*(.018+R()*.03),word=wordOf(it.title);
  g.save();g.translate((x+w/2)*k,(y+h/2)*k);g.rotate(an);
  g.save();g.shadowColor='rgba(8,17,48,.3)';g.shadowBlur=w*.05*k;g.shadowOffsetY=w*.022*k;g.fillStyle='#FDFCF8';g.fillRect(-w/2*k,-h/2*k,w*k,h*k);g.restore();
  g.save();g.translate(-w/2*k,-h/2*k);picIn(g,k,p,m,m,ph,ph,0);g.restore();
  if(word){var px=w*.115;g.font='italic bold '+Math.round(px*k)+'px '+SIGN;var tw=g.measureText(word).width;if(tw>w*.84*k)g.font='italic bold '+Math.round(px*k*w*.84*k/tw)+'px '+SIGN;
   g.fillStyle='#2A3550';g.textAlign='center';g.textBaseline='middle';g.fillText(word,0,(h/2-(h-ph-m)/2)*k)}
  g.save();g.translate(0,-h/2*k);g.rotate(-.05+R()*.1);g.fillStyle='#F3E3B3';g.globalAlpha=.8;g.fillRect(-w*.15*k,-w*.045*k,w*.3*k,w*.09*k);g.restore();
  g.restore();
  if(it.slot)pBadge(g,k,it.slot,x+w*.06,y+w*.07,w*.115,ABC[i%3])}).then(function(){return pFoot(g,k,642,1.8,ink)})}

function pPattern(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),lt=lum(bg)>150,ring=lt?mix(bg,'#000',.2):mix(bg,'#fff',.3),dk=lt?mix(bg,'#000',.45):bg,n=Math.max(1,on.length),R0=58,cy=92;
 g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);grain(g,k,PW,PH,rand(B.id+'pp'),bg);
 g.save();g.strokeStyle=ink;g.fillStyle=ink;g.globalAlpha=.55;g.lineWidth=.7*k;[[38,250-R0-10],[250+R0+10,462]].forEach(function(q){[-2,2].forEach(function(d){g.beginPath();g.moveTo(q[0]*k,(cy+d)*k);g.lineTo(q[1]*k,(cy+d)*k);g.stroke()})});g.restore();
 g.save();g.shadowColor='rgba(8,17,48,.28)';g.shadowBlur=6*k;g.shadowOffsetY=2.4*k;g.fillStyle='#FFFDF6';g.beginPath();g.arc(250*k,cy*k,R0*k,0,Math.PI*2);g.fill();g.restore();
 g.save();g.strokeStyle=dk;g.lineWidth=1*k;g.beginPath();g.arc(250*k,cy*k,(R0-4)*k,0,Math.PI*2);g.stroke();g.lineWidth=.4*k;g.beginPath();g.arc(250*k,cy*k,(R0-5.8)*k,0,Math.PI*2);g.stroke();g.restore();
 var yo=yrOn(B)?0:5;words(g,headOf(B),250*k,(cy-3+yo)*k,20*k,90*k,GEO,{c:NAVY});words(g,B.title,250*k,(cy+13+yo)*k,10.5*k,88*k,SERIF,{c:dk,it:1,w:400});if(yrOn(B))spaced(g,dateOf(B),250*k,(cy+28)*k,5*k,78*k,GEO,NAVY,.3,500);
 var GX=36,GY=166,GW=428,GH=450,gx=12,gy=7,f=gridFit(n,GW,GH,gx,gy,1.2,200,true);
 return pEach(g,k,B,pic,on,f,GX,GY,GW,GH,gx,gy,function(p,x,y,w,it,i){var r=w/2,cx=x+r,c2=y+r,s=w*.63,word=wordOf(it.title);
  g.save();g.shadowColor='rgba(8,17,48,.2)';g.shadowBlur=w*.04*k;g.shadowOffsetY=w*.018*k;g.fillStyle='#FFFDF8';g.beginPath();g.arc(cx*k,c2*k,r*k,0,Math.PI*2);g.fill();g.restore();
  g.save();g.strokeStyle=ring;g.lineWidth=w*.014*k;g.beginPath();g.arc(cx*k,c2*k,(r-w*.035)*k,0,Math.PI*2);g.stroke();g.restore();
  picIn(g,k,p,cx-s/2,c2-s/2,s,s,s*.14);
  if(it.slot)pBadge(g,k,it.slot,cx-r*.72,c2-r*.72,w*.115,ABC[i%3]);
  if(word)words(g,word,cx*k,(y+w*1.15)*k,w*.105*k,(w+gx-2)*k,GEO,{c:ink,w:700})}).then(function(){return pFoot(g,k,642,1.8,ink)})}

function pSunny(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),c2=lum(bg)>150?mix(bg,'#fff',.3):mix(bg,'#fff',.14),n=Math.max(1,on.length);
 rays(g,k,PW,PH,250,372,bg,c2,40,.04);grain(g,k,PW,PH,rand(B.id+'pu'),bg);
 arcWords(g,headOf(B),250*k,372*k,288*k,50*k,RETRO,'#fff',1.25);pillG(g,B.title,250*k,122*k,16*k,400*k);
 words(g,drawnBy(B),250*k,150*k,9*k,400*k,GEO,{c:ink,w:700});
 var GX=36,GY=164,GW=428,GH=452,gx=12,gy=12,f=gridFit(n,GW,GH,gx,gy,1,210);
 return pEach(g,k,B,pic,on,f,GX,GY,GW,GH,gx,gy,function(p,x,y,w,it,i){var word=wordOf(it.title),ch=word?w*.18:0,pd=w*.07,rd=w*.09;
  g.save();g.fillStyle=NAVY;rr(g,x*k,(y+w*.025)*k,w*k,w*k,rd*k);g.fill();g.fillStyle='#fff';g.strokeStyle=NAVY;g.lineWidth=w*.014*k;rr(g,x*k,y*k,w*k,w*k,rd*k);g.fill();g.stroke();g.restore();
  picIn(g,k,p,x+pd,y+pd,w-2*pd,w-2*pd-ch,w*.04);
  if(word)words(g,word,(x+w/2)*k,(y+w-pd-ch*.2)*k,ch*.6*k,(w-2*pd)*k,GEO,{c:NAVY,w:700});
  if(it.slot)pBadge(g,k,it.slot,x+w*.07,y+w*.07,w*.12,ABC[i%3])}).then(function(){return pFoot(g,k,642,1.8,ink)})}
/* five more poster designs, made for children (7 Dec 2026): brighter, with a colour for every card */
var KID=['#E5392B','#FF8A1F','#F5B800','#3FA535','#2F7BF5','#8B5CF6','#EC4899'];
var PDESIGNS=DESIGNS.concat([{id:'rainbow',n:'Rainbow'},{id:'party',n:'Party'},{id:'blocks',n:'Blocks'},{id:'starry',n:'Starry'},{id:'doodles',n:'Doodles'}]);
function outG(g,text,x,y,px,maxW,fam,fill){setF(g,px,fam,400);var w=g.measureText(text).width;if(w>maxW){px*=maxW/w;setF(g,px,fam,400)}
 g.save();g.textAlign='center';g.textBaseline='alphabetic';g.lineJoin='round';g.miterLimit=2;g.strokeStyle=NAVY;g.fillStyle=NAVY;g.lineWidth=px*.2;g.strokeText(text,x,y+px*.08);g.fillText(text,x,y+px*.08);g.strokeText(text,x,y);g.fillStyle=fill;g.fillText(text,x,y);g.restore();return px}
function kCard(g,k,p,x,y,w,it,i,edge,rot){var word=wordOf(it.title),ch=word?w*.18:0,b=w*.05,pd=w*.085,rd=w*.1;
 g.save();g.translate((x+w/2)*k,(y+w/2)*k);if(rot)g.rotate(rot);g.translate(-w/2*k,-w/2*k);
 g.save();g.shadowColor='rgba(8,17,48,.25)';g.shadowBlur=w*.05*k;g.shadowOffsetY=w*.022*k;g.fillStyle=edge;rr(g,0,0,w*k,w*k,rd*k);g.fill();g.restore();
 g.fillStyle='#fff';rr(g,b*k,b*k,(w-2*b)*k,(w-2*b)*k,(rd-b*.6)*k);g.fill();
 picIn(g,k,p,pd,pd,w-2*pd,w-2*pd-ch,w*.03);
 if(word)words(g,word,w/2*k,(w-pd-ch*.18)*k,ch*.6*k,(w-2*pd)*k,GEO,{c:NAVY,w:700});
 g.restore();if(it.slot)pBadge(g,k,it.slot,x+w*.07,y+w*.07,w*.12,edge)}
function cloud(g,k,x,y,s){g.save();g.fillStyle='#fff';g.shadowColor='rgba(8,17,48,.15)';g.shadowBlur=2*k;[[0,0,1],[-1.1,.25,.72],[1.1,.2,.78],[-.45,-.5,.7],[.5,-.45,.75]].forEach(function(c){g.beginPath();g.arc((x+c[0]*s)*k,(y+c[1]*s)*k,c[2]*s*k,0,Math.PI*2);g.fill()});g.restore()}
function star(g,k,x,y,r,col,a){g.save();g.translate(x*k,y*k);g.rotate(a||0);g.fillStyle=col;g.beginPath();for(var i=0;i<10;i++){var q=i%2?r*.45:r,an=-Math.PI/2+i*Math.PI/5;g.lineTo(Math.cos(an)*q*k,Math.sin(an)*q*k)}g.closePath();g.fill();g.restore()}
function kGrid(g,k,B,pic,on,GY,GH,gap,draw){var GX=36,GW=428,f=gridFit(Math.max(1,on.length),GW,GH,gap,gap,1,210);return pEach(g,k,B,pic,on,f,GX,GY,GW,GH,gap,gap,draw)}

function pRainbow(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),cx=250,cy=176,R=118,bw=9;g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);grain(g,k,PW,PH,rand(B.id+'pr'),bg);
 ['#E5392B','#FF8A1F','#F5B800','#3FA535','#2F7BF5','#8B5CF6'].forEach(function(c,i){g.strokeStyle=c;g.lineWidth=(bw+.3)*k;g.beginPath();g.arc(cx*k,cy*k,(R-bw/2-i*bw)*k,Math.PI,0);g.stroke()});
 cloud(g,k,cx-R+26,cy-2,17);cloud(g,k,cx+R-26,cy-2,17);
 arcWords(g,headOf(B),cx*k,cy*k,(R+13)*k,38*k,RETRO,'#fff',2.2);pillG(g,B.title,cx*k,(cy+2)*k,14*k,(2*R-90)*k);
 words(g,drawnBy(B),250*k,208*k,8.5*k,400*k,GEO,{c:ink,w:700});
 return kGrid(g,k,B,pic,on,220,404,12,function(p,x,y,w,it,i){kCard(g,k,p,x,y,w,it,i,KID[i%7])}).then(function(){return pFoot(g,k,642,1.8,ink)})}

function pParty(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),R=rand(B.id+'py'),i,t;g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);grain(g,k,PW,PH,rand(B.id+'pz'),bg);
 for(i=0;i<170;i++){var x=14+R()*472,y=14+R()*672,s=2+R()*3.2;g.save();g.translate(x*k,y*k);g.rotate(R()*6.3);g.fillStyle=KID[Math.floor(R()*7)];g.globalAlpha=.9;if(R()<.5){g.beginPath();g.arc(0,0,s*.55*k,0,Math.PI*2);g.fill()}else g.fillRect(-s*.9*k,-s*.32*k,s*1.8*k,s*.64*k);g.restore()}
 function sag(u){return 26+34*Math.sin(Math.PI*u)}
 g.save();g.strokeStyle=ink;g.lineWidth=1.1*k;g.beginPath();for(t=0;t<=1.001;t+=.02)g.lineTo((8+t*484)*k,sag(t)*k);g.stroke();g.restore();
 for(i=0;i<11;i++){var u=(i+.5)/11,fx=8+u*484,fy=sag(u),w=30,h=36,sl=(sag(u+.02)-sag(u-.02))/(.04*484);g.save();g.translate(fx*k,fy*k);g.rotate(Math.atan(sl));g.fillStyle=KID[i%7];g.beginPath();g.moveTo(-w/2*k,0);g.lineTo(w/2*k,0);g.lineTo(0,h*k);g.closePath();g.fill();g.restore()}
 outG(g,headOf(B),250*k,126*k,48*k,420*k,RETRO,'#fff');pillG(g,B.title,250*k,150*k,15*k,400*k);
 words(g,drawnBy(B),250*k,176*k,8.5*k,400*k,GEO,{c:ink,w:700});
 return kGrid(g,k,B,pic,on,190,436,13,function(p,x,y,w,it,i){kCard(g,k,p,x,y,w,it,i,KID[(i*3)%7],(i%2?1:-1)*(.02+R()*.03))}).then(function(){return pFoot(g,k,642,1.8,ink)})}

function pBlocks(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),t=headOf(B),n=t.length,s=Math.min(46,(430-(n-1)*4)/n),x0=250-(n*s+(n-1)*4)/2,i;g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);grain(g,k,PW,PH,rand(B.id+'pb'),bg);
 for(i=0;i<n;i++){var ch=t[i],c=KID[i%7],x=x0+i*(s+4),y=44+(i%2?3:-3);if(ch===' ')continue;g.save();g.translate((x+s/2)*k,(y+s/2)*k);g.rotate((i%2?1:-1)*.05);
  g.fillStyle=mix(c,'#000',.3);rr(g,-s/2*k,(-s/2+s*.07)*k,s*k,s*k,s*.16*k);g.fill();g.fillStyle=c;rr(g,-s/2*k,-s/2*k,s*k,s*k,s*.16*k);g.fill();
  setF(g,s*.7*k,RETRO,400);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(ch.toUpperCase(),0,s*.05*k);g.restore()}
 pillG(g,B.title,250*k,122*k,15*k,400*k);words(g,drawnBy(B),250*k,148*k,8.5*k,400*k,GEO,{c:ink,w:700});
 return kGrid(g,k,B,pic,on,162,466,8,function(p,x,y,w,it,i){var c=KID[(i*2+Math.floor(i/5))%7],word=wordOf(it.title),m=w*.1;
  g.fillStyle=mix(c,'#000',.28);rr(g,x*k,(y+w*.035)*k,w*k,w*k,w*.1*k);g.fill();g.fillStyle=c;rr(g,x*k,y*k,w*k,w*k,w*.1*k);g.fill();
  g.fillStyle='#fff';rr(g,(x+m)*k,(y+m)*k,(w-2*m)*k,(w-2*m-w*.14)*k,w*.05*k);g.fill();picIn(g,k,p,x+m*1.25,y+m*1.25,w-2.5*m,w-2.5*m-w*.14,w*.03);
  if(word)words(g,word,(x+w/2)*k,(y+w-w*.075)*k,w*.105*k,(w-2*m)*k,GEO,{c:'#fff',w:700});
  if(it.slot)pBadge(g,k,it.slot,x+w*.1,y+w*.1,w*.12,c)}).then(function(){return pFoot(g,k,642,1.8,ink)})}

function pStarry(g,k,B,pic,on){var bg=B.col,ink=inkOn(bg),R=rand(B.id+'px'),gold='#FFD23F',i;g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);grain(g,k,PW,PH,rand(B.id+'pw'),bg);
 for(i=0;i<150;i++){var x=12+R()*476,y=12+R()*676,q=R();if(q<.35)star(g,k,x,y,3+R()*5,R()<.6?gold:'#fff',R()*6);else{g.save();g.fillStyle='#fff';g.globalAlpha=.55+R()*.4;g.beginPath();g.arc(x*k,y*k,(.5+R()*1.1)*k,0,Math.PI*2);g.fill();g.restore()}}
 g.save();g.fillStyle=gold;g.beginPath();g.arc(418*k,70*k,30*k,0,Math.PI*2);g.fill();g.fillStyle=bg;g.beginPath();g.arc(431*k,61*k,26*k,0,Math.PI*2);g.fill();g.restore();
 star(g,k,74,62,17,gold,-.2);star(g,k,108,98,8,'#fff',.3);
 outG(g,headOf(B),250*k,96*k,48*k,300*k,RETRO,gold);pillG(g,B.title,250*k,122*k,15*k,400*k);
 words(g,drawnBy(B),250*k,148*k,8.5*k,400*k,GEO,{c:ink,w:700});
 return kGrid(g,k,B,pic,on,162,466,12,function(p,x,y,w,it,i){kCard(g,k,p,x,y,w,it,i,i%2?'#2F7BF5':gold)}).then(function(){return pFoot(g,k,642,1.8,ink)})}

function pDoodles(g,k,B,pic,on){var bg=B.col,lt=lum(bg)>150,ink=inkOn(bg);g.fillStyle=bg;g.fillRect(0,0,PW*k,PH*k);
 doodles(g,k,rand(B.id+'pd'),lt?NAVY:'#fff',lt?.16:.26,[[34,18,466,156],[200,636,300,684]],{w:PW,h:PH,sc:2.4});
 outG(g,headOf(B),250*k,88*k,54*k,420*k,RETRO,'#fff');pillG(g,B.title,250*k,116*k,16*k,400*k);
 words(g,drawnBy(B),250*k,146*k,9*k,400*k,GEO,{c:ink,w:700});
 return kGrid(g,k,B,pic,on,162,466,12,function(p,x,y,w,it,i){kCard(g,k,p,x,y,w,it,i,ABC[i%3])}).then(function(){return pFoot(g,k,642,1.8,ink)})}
function poster(g,k,B,pic){var on=onItems(B),d=B.design||'gallery';return(d==='rainbow'?pRainbow:d==='party'?pParty:d==='blocks'?pBlocks:d==='starry'?pStarry:d==='doodles'?pDoodles:d==='keepsake'?pKeepsake:d==='snaps'?pSnaps:d==='pattern'?pPattern:d==='sunny'?pSunny:pGallery)(g,k,B,pic,on)}

/* one page as a canvas. full: the print size with the full photos; otherwise a preview from the small pictures.
   The back cover's little tiles (up to 34 mm) use the small pictures even in print (420 px is over 300 dpi there). */
function render(B,spec,S,full){var mw=KIND.mm[0],mh=KIND.mm[1],c=canvas(S,Math.round(S*mh/mw)),g=c.getContext('2d'),k=S/mw;
 function pic(o,mm){if(!o)return Promise.resolve(null);var big=full&&!(mm&&mm*KIND.dpi/25.4<=THUMB);
  return(big?fullPic(o):thumbPic(o)).then(function(p){if(p&&p.u){URL.revokeObjectURL(p.u);delete p.u}return p})}
 var job=fontsReady();
 if(spec.t==='front')job=job.then(function(){return frontCover(g,k,B,pic)});
 else if(spec.t==='draw')job=job.then(function(){return pic(cur(spec.it))}).then(function(p){inside(g,k,B,spec.it,p,spec.i)});
 else if(spec.t==='end')job=job.then(function(){end(g,k,B)});
 else if(spec.t==='poster')job=job.then(function(){return poster(g,k,B,pic)});
 else if(spec.t==='print')job=job.then(function(){return printPage(g,k,B,pic)});
 else job=job.then(function(){return back(g,k,B,pic)});
 return job.then(function(){return c})}

/* ================================================================ the PDF (one JPEG picture per page, 21 x 21 cm, 300 dpi) */
function pdfText(s){var h='FEFF';s=String(s||'');for(var i=0;i<s.length;i++){var c=s.charCodeAt(i).toString(16).toUpperCase();h+=('0000'+c).slice(-4)}return'<'+h+'>'}
function pdfBlob(pages,title){var parts=[],off=0,at=[],n=pages.length,last=3+n*3;
 function add(x){parts.push(x);off+=typeof x==='string'?x.length:(x.size!=null?x.size:x.length)}
 function obj(i,body){at[i]=off;add(i+' 0 obj\n'+body+'\nendobj\n')}
 add(new Uint8Array([37,80,68,70,45,49,46,52,10,37,226,227,207,211,10]));/* %PDF-1.4 and a binary comment line */
 var kids=[],i,d=new Date(),st='D:'+d.getFullYear()+('0'+(d.getMonth()+1)).slice(-2)+('0'+d.getDate()).slice(-2)+('0'+d.getHours()).slice(-2)+('0'+d.getMinutes()).slice(-2)+('0'+d.getSeconds()).slice(-2);
 for(i=0;i<n;i++)kids.push((4+i*3)+' 0 R');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+n+' >>');
 obj(3,'<< /Title '+pdfText(title)+' /Creator (Step by Draw) /Producer (Step by Draw) /CreationDate ('+st+') >>');
 pages.forEach(function(p,j){var po=4+j*3,co=po+1,io=po+2,pw=((p.wmm||MM)/25.4*72).toFixed(2),ph=((p.hmm||MM)/25.4*72).toFixed(2),cs='q '+pw+' 0 0 '+ph+' 0 0 cm /Im0 Do Q';
  obj(po,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /TrimBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /Im0 '+io+' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents '+co+' 0 R >>');
  obj(co,'<< /Length '+cs.length+' >>\nstream\n'+cs+'\nendstream');
  at[io]=off;add(io+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+p.w+' /Height '+p.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.jpg.size+' >>\nstream\n');add(p.jpg);add('\nendstream\nendobj\n')});
 var xo=off,x='xref\n0 '+(last+1)+'\n0000000000 65535 f \n';
 for(i=1;i<=last;i++)x+=('0000000000'+at[i]).slice(-10)+' 00000 n \n';
 add(x+'trailer\n<< /Size '+(last+1)+' /Root 1 0 R /Info 3 0 R >>\nstartxref\n'+xo+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'})}
function makePdf(B,progress){var P=pagesOf(B),out=[],i=0;
 function step(){if(i>=P.length)return Promise.resolve();
  return render(B,P[i],Math.round(KIND.mm[0]/25.4*KIND.dpi),true).then(function(c){var cw=c.width,ch=c.height;return new Promise(function(res,rej){c.toBlob(function(b){free(c);if(!b){rej(new Error('page '+(i+1)));return}out.push({jpg:b,w:cw,h:ch,wmm:KIND.mm[0],hmm:KIND.mm[1]});i++;if(progress)progress(i,P.length);setTimeout(res,0)},'image/jpeg',.92)})}).then(step)}
 if(progress)progress(0,P.length);
 return step().then(function(){return pdfBlob(out,bookTitle(B))})}
function bookTitle(B){if(KIND.id==='print'&&onItems(B).length<=1){var it=onItems(B)[0];return(B.name?poss(B.name)+' ':'')+((it&&it.title)||'drawing')}
 return(B.name?poss(B.name):'My')+' '+B.title}
function fileName(B){return(bookTitle(B)+(KIND.id==='book'?'':' '+KIND.noun)).replace(/[\u2019']/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'')+'.pdf'}

/* ================================================================ the screens */
var IC={
 back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
 next:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
 tick:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="#081130" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
 pics:'<svg viewBox="0 0 24 24" fill="none" stroke="#081130" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="14" height="14" rx="2.5" fill="#d6ebff"/><path d="M4 7v12a2 2 0 0 0 2 2h12"/></svg>',
 save:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
 book:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 8h34a4 4 0 0 1 4 4v42a4 4 0 0 1-4 4H14z" fill="#fff" stroke="#081130" stroke-width="3.2" stroke-linejoin="round"/><path d="M10 10a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H14a4 4 0 0 0-4 4z" fill="#2F7BF5" stroke="#081130" stroke-width="3.2" stroke-linejoin="round"/><path d="M10 58V10" stroke="#081130" stroke-width="3.2"/><rect x="19" y="16" width="23" height="20" rx="3" fill="#fff" stroke="#081130" stroke-width="2.6"/><path d="M23 31l5-6 4 4 3-3 4 5" fill="none" stroke="#E5392B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="36" cy="21.5" r="2.2" fill="#FFC531"/><path d="M20 44h22" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>',
 own:'<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="10" width="40" height="40" rx="6" fill="#fff" stroke="#081130" stroke-width="3.2"/><circle cx="19" cy="22" r="3.6" fill="#FFC531" stroke="#081130" stroke-width="2.2"/><path d="M12 44l10-11 7 7 6-6 9 10" fill="none" stroke="#2F7BF5" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="46" r="12" fill="#3FA535" stroke="#081130" stroke-width="3.2"/><path d="M40.5 46.5l4 4 7-8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 all:'<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="8" width="38" height="38" rx="6" fill="#d6ebff" stroke="#081130" stroke-width="3.2" transform="rotate(6 35 27)"/><rect x="10" y="16" width="38" height="38" rx="6" fill="#fff" stroke="#081130" stroke-width="3.2"/><circle cx="21" cy="27" r="3.6" fill="#FFC531" stroke="#081130" stroke-width="2.2"/><path d="M14 48l10-11 7 7 6-6 9 10" fill="none" stroke="#3FA535" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
function badge(set){var t=set==='09'?['1','2','3','#8B5CF6','#EC4899','#14B8A6']:set==='az'?['a','b','c','#E5392B','#2F7BF5','#3FA535']:['A','B','C','#E5392B','#2F7BF5','#3FA535'];
 return'<svg viewBox="0 0 84 36" aria-hidden="true"><rect x="2" y="2" width="80" height="32" rx="16" fill="#fff" stroke="#081130" stroke-width="3"/><text x="42" y="26.5" text-anchor="middle" font-family="Arial Rounded MT Bold,Arial,Helvetica,sans-serif" font-weight="900" font-size="22" letter-spacing="1"><tspan fill="'+t[3]+'">'+t[0]+'</tspan><tspan fill="'+t[4]+'">'+t[1]+'</tspan><tspan fill="'+t[5]+'">'+t[2]+'</tspan></text></svg>'}
function styles(){if(G('sbbookcss'))return;var st=document.createElement('style');st.id='sbbookcss';st.textContent=[
'#sbbook{position:fixed;inset:0;z-index:97;background:#fff6e0;color:#081130;display:flex;flex-direction:column;font-family:'+UIFONT+';padding:max(12px,env(safe-area-inset-top,0px)) 16px max(14px,env(safe-area-inset-bottom,0px));-webkit-tap-highlight-color:transparent}',
'#sbbook *{box-sizing:border-box}',
'#sbbook .bktop,#sbbook .bkbody,#sbbook .bkfoot{width:100%;max-width:560px;margin-left:auto;margin-right:auto}',
'#sbbook .bktop{flex:none;display:flex;align-items:center;gap:10px}',
'#sbbook .bktop b{flex:1;text-align:center;font-size:1.35rem;font-weight:900}',
'#sbbook .bktop .round{width:54px;height:54px}#sbbook .bktop .round svg{width:26px;height:26px}',
'#sbbook .bkdots{width:54px;display:flex;gap:5px;justify-content:center;flex:none}#sbbook .bkdots i{width:8px;height:8px;border-radius:50%;background:rgba(8,17,48,.18)}#sbbook .bkdots i.on{background:#081130}',
'#sbbook .bkbody{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:16px 4px 18px;position:relative}',
'#sbbook .bkfoot{flex:none;padding-top:8px}#sbbook .bkfoot:empty{display:none}',
'#sbbook .bklead{margin:0 0 16px;font-weight:700;font-size:1rem;line-height:1.4;text-align:center;opacity:.85}',
'#sbbook .bkbtn{width:100%;min-height:62px;border:0;border-radius:999px;background:#FFC531;color:#081130;box-shadow:0 6px 0 #c79410;font:900 1.2rem/1.1 '+UIFONT+';display:flex;align-items:center;justify-content:center;gap:10px;padding:8px 22px;cursor:pointer;margin-bottom:6px}',
'#sbbook .bkbtn svg{width:26px;height:26px;flex:none}',
'#sbbook .bkbtn:active{transform:translateY(4px);box-shadow:0 2px 0 #c79410}',
'#sbbook .bkbtn.w{background:#fff;box-shadow:0 6px 0 rgba(8,17,48,.18)}#sbbook .bkbtn.w:active{box-shadow:0 2px 0 rgba(8,17,48,.18)}',
'#sbbook .bkbtn:disabled{opacity:.45;transform:none}',
'#sbbook .bkagree{display:flex;gap:12px;align-items:flex-start;background:#fff;border-radius:16px;padding:12px 14px;margin:0 0 12px;box-shadow:0 3px 0 rgba(8,17,48,.12);font-weight:700;font-size:.95rem;line-height:1.35;color:#081130;cursor:pointer;text-align:left}#sbbook .bkagree input{flex:none;width:26px;height:26px;margin:1px 0 0;accent-color:#3FA535}#sbbook .bkagree.off{opacity:.45;cursor:default}',
'#sbbook .bklink{border:0;background:none;padding:4px;font:inherit;color:#081130;text-decoration:underline;cursor:pointer}',
'#sbbook .bkbtn:disabled{opacity:.45;box-shadow:none;cursor:default}',
'#sbbook .bksmall{text-align:center;font-weight:700;font-size:.88rem;line-height:1.35;opacity:.75;margin:8px 4px 2px}',
/* 1. the books */
'#sbbook .bksets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 10px}',
'#sbbook .bkcell{display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0}',
'#sbbook .bkset{position:relative;width:100%;aspect-ratio:1;border:0;border-radius:16px;background:#fff;box-shadow:0 4px 0 var(--pd,rgba(8,17,48,.16));padding:8px 8px 22px;display:flex;align-items:center;justify-content:center;cursor:pointer}',
'#sbbook .bkset:active{transform:translateY(3px);box-shadow:0 1px 0 var(--pd,rgba(8,17,48,.16))}',
'#sbbook .bkset img{position:absolute;left:8px;top:8px;width:calc(100% - 16px);height:calc(100% - 30px);object-fit:contain;display:block;pointer-events:none}',
'#sbbook .bkset>svg{display:block;pointer-events:none}',
'#sbbook .bkset .sbbd{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);width:56%}#sbbook .bkset .sbbd svg{display:block;width:100%;height:auto}',
'#sbbook .bkset:disabled{opacity:.35;cursor:default;transform:none}',
'#sbbook .bkcell span{font-weight:800;font-size:.82rem;opacity:.8;text-align:center;line-height:1.2}',
'#sbbook .bkallc{grid-column:1/-1}#sbbook .bkallc .bkset{aspect-ratio:auto;height:96px;flex-direction:row;gap:14px;padding:10px 18px;justify-content:flex-start;font:900 1.1rem/1.2 '+UIFONT+';color:#081130}',
'#sbbook .bkallc .bkset>svg{height:70px;width:70px;flex:none}',
'#sbbook .bkallc .bkset{height:88px}#sbbook .bkallc .bkset>span{text-align:left}',
'#sbbook .bknums{width:70px;height:70px;flex:none;display:flex;align-items:center;justify-content:center}#sbbook .bknums svg{width:70px;height:auto;display:block}',
'#sbbook .bksum .bknums{width:46px;height:46px}#sbbook .bksum .bknums svg{width:46px}',
'#sbbook .bktools{display:flex;gap:10px;justify-content:center;margin:0 0 12px}',
'#sbbook .bktools button{height:40px;padding:0 18px;border-radius:999px;border:2px solid #081130;background:#fff;color:#081130;font:800 .95rem/1 '+UIFONT+';cursor:pointer}#sbbook .bktools button:active{transform:translateY(2px)}',
/* 2. the drawings */
'#sbbook .bksum{background:#fff;border-radius:18px;box-shadow:0 4px 0 rgba(8,17,48,.12);padding:12px 16px;margin-bottom:14px;display:flex;align-items:center;gap:12px}',
'#sbbook .bksum img{width:46px;height:46px;object-fit:contain;flex:none}#sbbook .bksum>svg{width:46px;height:46px;flex:none}',
'#sbbook .bksum div{flex:1;min-width:0}#sbbook .bksum b{display:block;font-size:1.05rem;font-weight:900}#sbbook .bksum span{display:block;font-weight:700;font-size:.9rem;opacity:.75;margin-top:2px}',
'#sbbook .bksum span.ok{color:#2b7d25;opacity:1}#sbbook .bksum span.no{color:#b3261e;opacity:1}',
'#sbbook .bkgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 10px;padding-top:6px}',
'#sbbook .bksec{grid-column:1/-1;margin:10px 0 -2px;padding-left:10px;border-left:5px solid var(--sd,#081130);font:900 1.05rem/1.2 '+UIFONT+';color:#081130}#sbbook .bksec:first-child{margin-top:0}',
'#sbbook .bkit{position:relative;aspect-ratio:1;border:2px solid #f0e8d2;border-radius:14px;background:#fff;padding:5px;box-shadow:0 4px 0 rgba(8,17,48,.14);cursor:pointer}',
'#sbbook .bkit .ph{width:100%;height:100%;border-radius:8px;background:#f6f1e4 center/contain no-repeat;transition:opacity .15s}',
'#sbbook .bkit .bkl{position:absolute;left:3px;top:3px;min-width:24px;height:24px;padding:0 5px;border-radius:999px;background:#081130;color:#fff;display:flex;align-items:center;justify-content:center;font:900 14px/1 '+FONT+'}',
'#sbbook .bkit .bkck{position:absolute;right:-7px;top:-7px;width:26px;height:26px;border-radius:50%;background:#3FA535;border:2px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 rgba(8,17,48,.2)}#sbbook .bkit .bkck svg{width:16px;height:16px}',
'#sbbook .bkit.off .ph{opacity:.25;filter:grayscale(1)}#sbbook .bkit.off .bkck{background:#fff;border-color:#081130}',
'#sbbook .bkmany{position:absolute;right:3px;bottom:3px;height:26px;padding:0 6px 0 3px;border-radius:999px;background:#fff;border:2px solid #081130;display:flex;align-items:center;gap:2px;font:900 12px/1 '+UIFONT+';color:#081130;cursor:pointer}#sbbook .bkmany svg{width:17px;height:17px}',
'#sbbook .bkpick{position:absolute;inset:0;z-index:3;background:rgba(8,17,48,.55);display:flex;align-items:flex-end;justify-content:center;padding:16px}',
'#sbbook .bkpickin{width:100%;max-width:520px;background:#fff6e0;border-radius:22px;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,.3)}',
'#sbbook .bkpickin b{display:block;text-align:center;font-weight:900;font-size:1.1rem;margin-bottom:12px}',
'#sbbook .bkpickg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px}',
'#sbbook .bkpickg button{aspect-ratio:1;border:3px solid #f0e8d2;border-radius:14px;background:#fff center/contain no-repeat;background-origin:content-box;padding:4px;cursor:pointer}#sbbook .bkpickg button.on{border-color:#081130}',
/* 3. name and cover */
'#sbbook .bkcv{display:block;width:min(74vw,330px);height:auto;aspect-ratio:1;margin:0 auto 18px;border-radius:5px;background:#fff;box-shadow:0 12px 26px rgba(8,17,48,.28),0 0 0 1px rgba(8,17,48,.06)}',
'#sbbook .bkfld{display:block;margin:0 0 16px}#sbbook .bkfld>span,#sbbook .bkrow>span{display:block;font-weight:900;font-size:1rem;margin:0 0 8px}',
'#sbbook .bkfld input{width:100%;height:58px;border-radius:16px;border:2px solid #e8dfc6;background:#fff;padding:0 16px;font:800 1.25rem/1 '+UIFONT+';color:#081130;outline:none;-webkit-appearance:none;appearance:none}#sbbook .bkfld input:focus{border-color:#081130}',
'#sbbook .bkrow{margin:0 0 16px}',
'#sbbook .bkcols{display:flex;gap:12px;flex-wrap:wrap}#sbbook .bkcol{width:46px;height:46px;border-radius:50%;border:3px solid #fff;background:var(--c);box-shadow:0 0 0 2px rgba(8,17,48,.16);cursor:pointer;padding:0}#sbbook .bkcol.on{box-shadow:0 0 0 3px #081130}',
'#sbbook .bkcols.b8{gap:7px;flex-wrap:nowrap}#sbbook .bkcols.b8 .bkcol{width:37px;height:37px;flex:none}',
'#sbbook .bkchips{display:flex;gap:8px;flex-wrap:wrap}#sbbook .bkchips button{height:44px;padding:0 14px;border-radius:999px;border:2px solid #e8dfc6;background:#fff;font:800 .95rem/1 '+UIFONT+';color:#081130;cursor:pointer}#sbbook .bkchips button.on{border-color:#081130;background:#081130;color:#fff}',
'#sbbook .bkdes{display:flex;gap:12px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:4px 4px 10px;margin:0 -4px}',
'#sbbook .bkdes button{flex:none;width:104px;border:0;background:none;padding:0;cursor:pointer;color:#081130;text-align:center}',
'#sbbook .bkdes canvas{display:block;width:104px;height:104px;border-radius:6px;background:#fff;box-shadow:0 0 0 3px #f0e8d2,0 4px 10px rgba(8,17,48,.16);margin:0 0 8px}',
'#sbbook .bkdes button.on canvas{box-shadow:0 0 0 3px #081130,0 4px 10px rgba(8,17,48,.16)}',
'#sbbook .bkdes.tall button{width:88px}#sbbook .bkdes.tall canvas{width:88px;height:123px}',
'#sbbook .bkdes i{display:block;font:800 .82rem/1.2 '+UIFONT+';font-style:normal}',
'#sbbook .bkcovs{display:flex;gap:10px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:3px 3px 10px}',
'#sbbook .bkcovs button{flex:none;width:72px;height:72px;border:3px solid #f0e8d2;border-radius:14px;background:#fff center/contain no-repeat;background-origin:content-box;padding:4px;cursor:pointer}#sbbook .bkcovs button.on{border-color:#081130}',
/* 4. preview */
'#sbbook .bkpg{width:100%;max-width:440px;margin:4px auto 0;aspect-ratio:1;background:#fff;border-radius:4px;overflow:hidden;box-shadow:0 12px 26px rgba(8,17,48,.28),0 0 0 1px rgba(8,17,48,.06);touch-action:pan-y}',
'#sbbook .bkpg img{width:100%;height:100%;display:block;-webkit-user-drag:none;pointer-events:none}',
'#sbbook .bknav{display:flex;align-items:center;justify-content:center;gap:12px;margin:18px 0 6px}',
'#sbbook .bknav .round{width:52px;height:52px;flex:none}#sbbook .bknav .round svg{width:24px;height:24px}#sbbook .bknav .round:disabled{opacity:.3}',
'#sbbook .bkpl{min-width:150px;text-align:center;font-weight:900;font-size:1.1rem}',
'#sbbook .bkspec{text-align:center;font-weight:700;font-size:.9rem;opacity:.72;margin:0}',
'#sbbook .bkbusy{position:absolute;inset:0;z-index:4;background:rgba(255,246,224,.95);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-weight:900;font-size:1.05rem;text-align:center;padding:20px}',
'#sbbook .bkbar{width:72%;max-width:320px;height:18px;border-radius:999px;background:#fff;box-shadow:inset 0 0 0 2px #081130;overflow:hidden}#sbbook .bkbar i{display:block;height:100%;width:0;background:#3FA535;transition:width .25s}',
].join('\n');document.head.appendChild(st)}

var B=null,STEP=0,PDF=null,VIEW={i:0,cache:{},pages:[]};
function body(){return G('bkbody')}function foot(){return G('bkfoot')}
function frame(n){STEP=n;var h=G('bkh');if(h)h.textContent=KIND.titles[n-1];var d=document.querySelectorAll('#sbbook .bkdots i');[].forEach.call(d,function(x,i){x.classList.toggle('on',i<n)});
 body().innerHTML='';foot().innerHTML='';body().scrollTop=0}
function open(kind){KIND=KINDS[kind]||KINDS.book;styles();close();var w=document.createElement('div');w.id='sbbook';w.setAttribute('role','dialog');w.setAttribute('aria-label',KIND.titles[0]);
 w.innerHTML='<div class="bktop"><button class="round" id="bkback" type="button" aria-label="Back">'+IC.back+'</button><b id="bkh">'+esc(KIND.titles[0])+'</b><div class="bkdots" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div><div class="bkbody" id="bkbody"></div><div class="bkfoot" id="bkfoot"></div>';
 document.body.appendChild(w);G('bkback').onclick=goBack;
 /* the print starts straight on the drawings (any of them, none picked) */
 if(KIND.skip1)loadBooks().then(function(books){var own=null;books.forEach(function(b){if(b.id==='own')own=b});if(!G('sbbook')||!own)return;B=newBook(own);step2()});else step1()}
function close(){var w=G('sbbook');if(w)w.remove();clearView();PDF=null}
function goBack(){if(STEP<=1||(STEP===2&&KIND.skip1))close();else if(STEP===2)step1();else if(STEP===3)step2();else step3()}
function bg(el,u){if(el&&u)el.style.backgroundImage='url("'+u+'")'}
function thumbInto(el,o){prep(o).then(function(p){if(p)bg(el,p.u)})}
function countText(n){return n+(n===1?' drawing':' drawings')}
function wideIcon(w){return w==='nums'?'<span class="bknums">'+badge('09')+'</span>':(IC[w]||IC.all)}

/* 1. pick the book */
function step1(){frame(1);B=null;PDF=null;
 body().innerHTML='<p class="bklead">'+esc(KIND.lead)+'</p><div class="bksets" id="bksets"></div>';
 loadBooks().then(function(books){var g=G('bksets');if(!g)return;var any=false;
  g.innerHTML=books.map(function(b,i){var n=b.items.length;if(n)any=true;
   if(b.wide)return'<div class="bkcell bkallc"><button class="bkset" type="button" data-i="'+i+'" aria-label="'+esc(b.n)+', '+(n?countText(n):'no photos yet')+'"'+(n?'':' disabled')+'>'+wideIcon(b.wide)+'<span>'+esc(b.n)+'<br><small style="font-weight:700;opacity:.75">'+(n?(b.off?'Choose any of '+countText(n):(b.sub?b.sub+' \u00b7 ':'')+countText(n)):'No photos yet')+'</small></span></button></div>';
   return'<div class="bkcell"><button class="bkset" type="button" data-i="'+i+'" style="--pd:'+b.pd+'" aria-label="'+esc(b.n)+', '+countText(n)+'"'+(n?'':' disabled')+'><img src="img/'+esc(b.cv)+'.webp" alt=""><span class="sbbd">'+badge(b.set)+'</span></button><span>'+(n?countText(n):'No photos yet')+'</span></div>'}).join('');
  if(!any)g.insertAdjacentHTML('beforebegin','<p class="bksmall" style="margin-bottom:14px">There are no photos in My drawings yet. Finish a drawing and take its photo on the trophy screen, then come back here.</p>');
  [].forEach.call(g.querySelectorAll('.bkset'),function(el){el.onclick=function(){B=newBook(books[+el.getAttribute('data-i')]);step2()}})})}

/* 2. check the drawings */
function sumHTML(){var on=onItems(B),n=on.length,P=pagesOf(B).length,ok=KIND.id==='book'?P>=MINPAGES:n>0,need=Math.max(0,21-n);
 var head=B.wide?wideIcon(B.wide):'<img src="img/'+esc(B.cv)+'.webp" alt="">';
 var s=!n?'No drawings picked':KIND.id==='book'?countText(n)+' \u00b7 '+P+' pages':KIND.id==='poster'?countText(n)+' \u00b7 50 \u00d7 70 cm':n===1?'1 drawing \u00b7 a print of its own':countText(n)+' \u00b7 a family print';
 var empty=KIND.id==='print'?'Tap 1 drawing, or up to 6':B.kind==='own'?'Tap the drawings you want':'Tap drawings to put them back in';
 return head+'<div><b>'+esc(KIND.id==='print'?'Drawing print':B.label||B.title)+'</b><span>'+s+'</span><span class="'+(ok?'ok':'no')+'">'+(n?(ok?'Ready to print':'To print it needs '+need+' more ('+MINPAGES+' pages or more)'):empty)+'</span></div>'}
function step2(){frame(2);PDF=null;clearView();
 body().innerHTML='<div class="bksum" id="bksum">'+sumHTML()+'</div><p class="bklead" style="margin-bottom:10px">'+esc(B.kind==='own'?KIND.pickOwn:KIND.pickAll)+'</p>'+
  '<div class="bktools">'+(KIND.max>=26?'<button type="button" id="bkallon">Pick all</button>':'')+'<button type="button" id="bkalloff">Clear</button></div><div class="bkgrid" id="bkgrid"></div>';
 var g=G('bkgrid');
 /* a bold heading over each set (7 Dec 2026), only when the drawings come from more than one set; a set with no
    photos has no drawings here, so it gets no heading */
 var secs={};B.items.forEach(function(it){secs[it.sec||'']=1});var many=Object.keys(secs).length>1,last=null;
 g.innerHTML=B.items.map(function(it,i){var m=it.photos.length,hd='';
  if(many&&it.sec!==last){last=it.sec;hd='<h3 class="bksec" style="--sd:'+(it.secd||NAVY)+'">'+esc(it.sec||'Other drawings')+'</h3>'}
  return hd+'<div class="bkit'+(it.on?'':' off')+'" role="button" tabindex="0" data-i="'+i+'" aria-pressed="'+(it.on?'true':'false')+'" aria-label="'+esc(it.title||('Drawing '+(i+1)))+'"><div class="ph"></div>'+(it.slot?'<span class="bkl" aria-hidden="true">'+esc(it.slot)+'</span>':'')+'<span class="bkck" aria-hidden="true">'+(it.on?IC.tick:IC.plus)+'</span>'+(m>1?'<button class="bkmany" type="button" aria-label="Pick another photo ('+m+' photos)">'+IC.pics+m+'</button>':'')+'</div>'}).join('');
 [].forEach.call(g.querySelectorAll('.bkit'),function(el){var it=B.items[+el.getAttribute('data-i')];thumbInto(el.querySelector('.ph'),cur(it));
  el.onclick=function(){if(!it.on&&onItems(B).length>=KIND.max){full();return}it.on=!it.on;if(it.on)it.ord=++PICKN;mark(el,it);G('bksum').innerHTML=sumHTML();nextBtn()};
  var mb=el.querySelector('.bkmany');if(mb)mb.onclick=function(e){e.stopPropagation();chooser(it,el)}});
 function nextBtn(){foot().innerHTML='<button class="bkbtn" id="bknext" type="button"'+(onItems(B).length?'':' disabled')+'>Next'+IC.next+'</button>';G('bknext').onclick=step3}
 function all(on){var n=0;B.items.forEach(function(it){it.on=on&&n<KIND.max;if(it.on)n++});[].forEach.call(g.querySelectorAll('.bkit'),function(el){mark(el,B.items[+el.getAttribute('data-i')])});G('bksum').innerHTML=sumHTML();nextBtn();if(on&&B.items.length>KIND.max)full()}
 function full(){var s=G('bksum');if(s&&!s.querySelector('.bkmax'))s.querySelector('div').insertAdjacentHTML('beforeend','<span class="no bkmax">A '+KIND.noun+' can have up to '+KIND.max+' drawings</span>')}
 if(G('bkallon'))G('bkallon').onclick=function(){all(true)};G('bkalloff').onclick=function(){all(false)};
 nextBtn()}
function mark(el,it){el.classList.toggle('off',!it.on);el.setAttribute('aria-pressed',it.on?'true':'false');el.querySelector('.bkck').innerHTML=it.on?IC.tick:IC.plus}
function chooser(it,el){var w=document.createElement('div');w.className='bkpick';
 w.innerHTML='<div class="bkpickin" role="dialog" aria-label="Pick the photo"><b>'+esc(it.title||'Pick the photo')+'</b><div class="bkpickg">'+it.photos.map(function(o,i){return'<button type="button" data-i="'+i+'" class="'+(i===it.pick?'on':'')+'" aria-label="Photo '+(i+1)+'"></button>'}).join('')+'</div><button class="bkbtn w" type="button">Done</button></div>';
 G('sbbook').appendChild(w);
 [].forEach.call(w.querySelectorAll('.bkpickg button'),function(b){thumbInto(b,it.photos[+b.getAttribute('data-i')]);b.onclick=function(){it.pick=+b.getAttribute('data-i');it.on=true;w.remove();
  thumbInto(el.querySelector('.ph'),cur(it));el.classList.remove('off');el.setAttribute('aria-pressed','true');el.querySelector('.bkck').innerHTML=IC.tick;G('bksum').innerHTML=sumHTML()}});
 w.querySelector('.bkbtn').onclick=function(){w.remove()};w.onclick=function(e){if(e.target===w)w.remove()}}

/* 3. name, colour and cover drawing, with the cover drawn as you go */
var CVT=null,CVN=0;
function drawCover(){clearTimeout(CVT);CVT=setTimeout(function(){var el=G('bkcv');if(!el||!B)return;var my=++CVN;
 render(B,pagesOf(B)[0],KIND.id==='book'?680:560,false).then(function(c){if(my!==CVN||!G('bkcv')){free(c);return}var x=el.getContext('2d');el.width=c.width;el.height=c.height;x.drawImage(c,0,0);free(c)})},90)}
/* small pictures of every cover design (and, when the colour changes, every page look), drawn one at a time */
var THT=null,THN=0;
function drawThumbs(pages){clearTimeout(THT);THT=setTimeout(function(){if(!B||!G('bkdes'))return;var my=++THN,on=onItems(B),jobs=[];
 [].forEach.call(document.querySelectorAll('#bkdes button'),function(b){jobs.push({cv:b.querySelector('canvas'),o:{design:b.getAttribute('data-d')},spec:{t:KIND.id==='poster'?'poster':'front'}})});
 if(pages&&on.length)[].forEach.call(document.querySelectorAll('#bkpgs button'),function(b){jobs.push({cv:b.querySelector('canvas'),o:{page:b.getAttribute('data-p')},spec:{t:'draw',it:on[0],i:0}})});
 seq(jobs,function(j){if(my!==THN||!j.cv.isConnected)return null;var C={};for(var x in B)C[x]=B[x];for(var y in j.o)C[y]=j.o[y];
  return render(C,j.spec,j.cv.width,false).then(function(c){if(my===THN&&j.cv.isConnected)j.cv.getContext('2d').drawImage(c,0,0,j.cv.width,j.cv.height);free(c)},function(){})})},pages?60:400)}
function portrait(){var m=KIND.mm;return m[1]>m[0]?'aspect-ratio:'+m[0]+'/'+m[1]+';':''}
function step3(){frame(3);PDF=null;clearView();var on=onItems(B),bk=KIND.id==='book',po=KIND.id==='poster',fam=KIND.id==='print'&&on.length>1;
 if(!B.cover||!coverItem(B)||cur(coverItem(B)).id!==B.cover)B.cover=on.length?cur(on[0]).id:null;
 body().innerHTML='<canvas class="bkcv" id="bkcv" width="680" height="680" style="'+(bk?'':portrait()+'width:min(58vw,250px)')+'" aria-label="'+(bk?'The front cover':'The '+KIND.noun)+'"></canvas>'+
  '<label class="bkfld"><span>Child\u2019s name</span><input id="bkname" type="text" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Their name" value="'+esc(B.name)+'"></label>'+
  (KIND.id!=='print'||fam?'<label class="bkfld"><span>'+(bk?'Book title':KIND.id==='poster'?'Poster title':'Title')+'</span><input id="bktitle" type="text" maxlength="28" autocomplete="off" spellcheck="false" placeholder="'+esc(B.deftitle||'')+'" value="'+esc(B.title)+'"></label>':'')+
  (bk||po?'<div class="bkrow"><span>'+(bk?'Cover design':'Poster design')+'</span><div class="bkdes'+(po?' tall':'')+'" id="bkdes">'+(po?PDESIGNS:DESIGNS).map(function(d){return'<button type="button" data-d="'+d.id+'" class="'+(d.id===B.design?'on':'')+'" aria-label="'+esc(d.n)+'"><canvas width="'+(po?170:192)+'" height="'+(po?238:192)+'"></canvas><i>'+esc(d.n)+'</i></button>'}).join('')+'</div></div>':'')+
  '<div class="bkrow"><span>'+(bk?'Cover colour':'Background colour')+'</span><div class="bkcols'+(bk||po?' b8':'')+'">'+(bk||po?BCOLS:PCOLS).map(function(c){return'<button class="bkcol'+(c.c===B.col?' on':'')+'" type="button" data-c="'+c.c+'" style="--c:'+c.c+'" aria-label="'+c.n+'"></button>'}).join('')+'</div></div>'+
  (bk?'<div class="bkrow"><span>Cover drawing</span><div class="bkcovs" id="bkcovs">'+on.map(function(it,i){var o=cur(it);return'<button type="button" data-i="'+i+'" class="'+(o.id===B.cover?'on':'')+'" aria-label="'+esc(it.title||('Drawing '+(i+1)))+'"></button>'}).join('')+'</div></div>'+
   '<div class="bkrow"><span>Pages inside</span><div class="bkdes" id="bkpgs">'+PAGES.map(function(d){return'<button type="button" data-p="'+d.id+'" class="'+(d.id===B.page?'on':'')+'" aria-label="'+esc(d.n)+'"><canvas width="192" height="192"></canvas><i>'+esc(d.n)+'</i></button>'}).join('')+'</div></div>'+
   '<div class="bkrow"><span>Words on the pages</span><div class="bkchips" id="bkcaps">'+CAPS.map(function(d){return'<button type="button" data-c="'+d.id+'" class="'+(d.id===B.cap?'on':'')+'">'+esc(d.n)+'</button>'}).join('')+'</div></div>':'')+
  (bk||po?'<div class="bkrow"><span>\u201cDrawn by\u201d line</span><div class="bkchips" id="bkby"><button type="button" data-b="1" class="'+(B.by!==false?'on':'')+'">Show it</button><button type="button" data-b="0" class="'+(B.by===false?'on':'')+'">Leave it off</button></div></div>'+
   '<div class="bkrow"><span>Date</span><div class="bkchips" id="bkdt">'+DATES.map(function(d){return'<button type="button" data-d="'+d.id+'" class="'+(d.id===B.dt?'on':'')+'">'+esc(d.n)+'</button>'}).join('')+'</div></div>':'')+
  (bk?'<div class="bkrow" id="bkfdrow"'+(yrOn(B)?'':' hidden')+'><span>Date on the front cover</span><div class="bkchips" id="bkfd"><button type="button" data-b="1" class="'+(B.fd!==false?'on':'')+'">Show it</button><button type="button" data-b="0" class="'+(B.fd===false?'on':'')+'">Leave it off</button></div></div>'+
   '<div class="bkrow"><span>Back cover heading</span><div class="bkchips" id="bkbh">'+BHEADS.map(function(d){return'<button type="button" data-d="'+d.id+'" class="'+(d.id===B.bh?'on':'')+'">'+esc(d.n)+'</button>'}).join('')+'</div>'+
   '<label class="bkfld" id="bkbhf" style="margin:10px 0 0"'+(B.bh==='own'?'':' hidden')+'><input id="bkbht" type="text" maxlength="44" autocomplete="off" aria-label="Back cover heading" placeholder="'+esc(backAuto(B))+'" value="'+esc(B.bht||'')+'"></label></div>':'');
 function chips(sel,f){[].forEach.call(document.querySelectorAll(sel+' button'),function(b){b.onclick=function(){f(b);[].forEach.call(document.querySelectorAll(sel+' button'),function(x){x.classList.toggle('on',x===b)});drawCover();drawThumbs(false)}})}
 var ck=KIND.id+':'+B.id;
 chips('#bkdt',function(b){var v=B.dt=b.getAttribute('data-d');remember(function(m){m.dt=m.dt||{};m.dt[ck]=v;if(m.yr)delete m.yr[ck]});var r=G('bkfdrow');if(r)r.hidden=!yrOn(B);var h=G('bkbht');if(h)h.placeholder=backAuto(B)});
 chips('#bkfd',function(b){B.fd=b.getAttribute('data-b')==='1';var v=B.fd?1:0;remember(function(m){m.fd=m.fd||{};m.fd[ck]=v})});
 chips('#bkbh',function(b){var v=B.bh=b.getAttribute('data-d');remember(function(m){m.bh=m.bh||{};m.bh[ck]=v});var f=G('bkbhf');if(f)f.hidden=v!=='own';if(v==='own'&&G('bkbht'))G('bkbht').focus()});
 var bhi=G('bkbht');if(bhi){bhi.oninput=function(){var t=B.bht=cleanHead(bhi.value);remember(function(m){m.bht=m.bht||{};m.bht[ck]=t})};bhi.onkeydown=function(e){if(e.key==='Enter')bhi.blur()}}
 chips('#bkby',function(b){B.by=b.getAttribute('data-b')==='1';var v=B.by?1:0;remember(function(m){m.by=m.by||{};m.by[ck]=v});var h=G('bkbht');if(h)h.placeholder=backAuto(B)});
 var inp=G('bkname');inp.oninput=function(){B.name=cleanName(inp.value);var nm=B.name;remember(function(m){m.name=nm});var bh=G('bkbht');if(bh)bh.placeholder=backAuto(B);drawCover();drawThumbs(false)};
 inp.onkeydown=function(e){if(e.key==='Enter')inp.blur()};
 var ti=G('bktitle')||document.createElement('input');ti.oninput=function(){B.title=cleanTitle(ti.value)||B.deftitle||'Drawings';drawCover();drawThumbs(false)};ti.onkeydown=function(e){if(e.key==='Enter')ti.blur()};
 ti.onblur=function(){if(!cleanTitle(ti.value))ti.value=B.title};
 [].forEach.call(document.querySelectorAll('#sbbook .bkcol'),function(b){b.onclick=function(){B.col=b.getAttribute('data-c');var id=KIND.id+':'+B.id,col=B.col;remember(function(m){m.col=m.col||{};m.col[id]=col});
  [].forEach.call(document.querySelectorAll('#sbbook .bkcol'),function(x){x.classList.toggle('on',x===b)});drawCover();drawThumbs(true)}});
 [].forEach.call(document.querySelectorAll('#bkdes button'),function(b){b.onclick=function(){B.design=b.getAttribute('data-d');var id=KIND.id+':'+B.id,d=B.design;remember(function(m){m.des=m.des||{};m.des[id]=d});
  [].forEach.call(document.querySelectorAll('#bkdes button'),function(x){x.classList.toggle('on',x===b)});drawCover()}});
 [].forEach.call(document.querySelectorAll('#bkcaps button'),function(b){b.onclick=function(){B.cap=b.getAttribute('data-c');var id=KIND.id+':'+B.id,d=B.cap;remember(function(m){m.cap=m.cap||{};m.cap[id]=d});
  [].forEach.call(document.querySelectorAll('#bkcaps button'),function(x){x.classList.toggle('on',x===b)});drawThumbs(true)}});
 [].forEach.call(document.querySelectorAll('#bkpgs button'),function(b){b.onclick=function(){B.page=b.getAttribute('data-p');var id=KIND.id+':'+B.id,d=B.page;remember(function(m){m.pg=m.pg||{};m.pg[id]=d});
  [].forEach.call(document.querySelectorAll('#bkpgs button'),function(x){x.classList.toggle('on',x===b)})}});
 [].forEach.call(document.querySelectorAll('#bkcovs button'),function(b){var it=on[+b.getAttribute('data-i')];thumbInto(b,cur(it));b.onclick=function(){B.cover=cur(it).id;
  [].forEach.call(document.querySelectorAll('#bkcovs button'),function(x){x.classList.toggle('on',x===b)});drawCover();drawThumbs(false)}});
 foot().innerHTML='<button class="bkbtn" id="bknext" type="button">'+esc(KIND.next)+IC.next+'</button>';G('bknext').onclick=function(){inp.blur();ti.blur();step4()};
 drawCover();drawThumbs(true)}

/* 4. preview, page by page, then the PDF */
function clearView(){Object.keys(VIEW.cache).forEach(function(i){var p=VIEW.cache[i];p.then(function(u){if(u&&u.indexOf('blob:')===0)URL.revokeObjectURL(u)})});VIEW={i:0,max:0,cache:{},pages:[]}}
function pageURL(i){if(!VIEW.cache[i])VIEW.cache[i]=render(B,VIEW.pages[i],KIND.id==='book'?760:620,false).then(function(c){return new Promise(function(res){c.toBlob(function(b){res(b?URL.createObjectURL(b):c.toDataURL('image/jpeg',.85));free(c)},'image/jpeg',.86)})});return VIEW.cache[i]}
function showPage(i){var P=VIEW.pages;i=Math.max(0,Math.min(P.length-1,i));VIEW.i=i;if(i>(VIEW.max||0))VIEW.max=i;var im=G('bkpgimg'),l=G('bkpl');if(!im)return;
 l.textContent=pageName(P,i);if(G('bkpv')){G('bkpv').disabled=i===0;G('bknx').disabled=i===P.length-1}
 pageURL(i).then(function(u){if(VIEW.i===i&&G('bkpgimg'))G('bkpgimg').src=u;
  /* the next pages, ready for the next tap */
  [i+1,i+2].forEach(function(j){if(j<P.length)pageURL(j)})})}
function step4(){frame(4);clearView();VIEW.pages=pagesOf(B);var P=VIEW.pages.length,ok=P>=MINPAGES,n=onItems(B).length,bk=KIND.id==='book';if(!bk)ok=true;
 body().innerHTML='<div class="bkpg" id="bkpg" style="'+(bk?'':portrait()+'max-width:min(100%,300px)')+'"><img id="bkpgimg" alt="'+(bk?'Book page':'The '+KIND.noun)+'"></div>'+
  (bk?'<div class="bknav"><button class="round" id="bkpv" type="button" aria-label="Previous page">'+IC.back+'</button><div class="bkpl" id="bkpl" aria-live="polite"></div><button class="round" id="bknx" type="button" aria-label="Next page">'+IC.next+'</button></div>':'<div class="bknav"><div class="bkpl" id="bkpl"></div></div>')+
  '<p class="bkspec">'+(bk?P+' pages \u00b7 ':'')+esc(KIND.spec)+'</p>'+
  (ok?'':'<p class="bksmall" style="color:#b3261e;opacity:1">A printed hardcover needs '+MINPAGES+' pages or more: '+(21-n>0?Math.max(1,21-n)+' more drawing'+(21-n===1?'':'s'):'more drawings')+'. You can still make the PDF to check it.</p>');
 if(G('bkpv')){G('bkpv').onclick=function(){showPage(VIEW.i-1)};G('bknx').onclick=function(){showPage(VIEW.i+1)}}
 var pg=G('bkpg'),sx=0,sy=0,on=false;
 pg.addEventListener('touchstart',function(e){if(e.touches.length!==1){on=false;return}on=true;sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
 pg.addEventListener('touchend',function(e){if(!on)return;on=false;var t=e.changedTouches&&e.changedTouches[0];if(!t)return;var dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3)showPage(VIEW.i+(dx<0?1:-1))},{passive:true});
 pdfFoot();showPage(0)}
function pdfFoot(){var f=foot();if(!f)return;
 if(!PDF_BUTTON){f.innerHTML='<button class="bkbtn" type="button" disabled>Order the '+KIND.noun+' (coming soon)</button>';return}
 if(PDF){orderFoot(f);return}
 f.innerHTML='<button class="bkbtn" id="bkmake" type="button">Get it ready to order</button><p class="bksmall">This makes the print file on this device. Nothing is sent anywhere yet.</p>';G('bkmake').onclick=startPdf}
/* 11 Dec 2026: ordering through Peecho. Peecho is the shop: the parent pays at Peecho's checkout and Peecho prints,
   posts and handles any problems. Before anything is sent the parent must have seen every page (books: the preview has
   reached the last page) and tick that the print will match the preview and checking it is their responsibility (asked
   for on 5 Dec, to move liability for what is printed). Only then is the PDF sent, to step-by.com (kept 30 days, then
   deleted), and Peecho's checkout opens for that one product. The tick and its time go to Peecho as the order reference. */
var PEECHO={book:{offering:'7832055',title:'hardcover book'},poster:{offering:'7832112',title:'poster'},print:{offering:'7832130',title:'print'}};
function allSeen(){return KIND.id!=='book'||(VIEW.pages.length&&(VIEW.max||0)>=VIEW.pages.length-1)}
function orderFoot(f){var seen=allSeen();
 f.innerHTML=(seen?'':'<p class="bksmall" style="opacity:1">Look through every page first: swipe or tap the arrows to the last page.</p>')+
  '<label class="bkagree'+(seen?'':' off')+'"><input type="checkbox" id="bkagree"'+(seen?'':' disabled')+'><span>I have checked every page. The printed '+esc(KIND.noun)+' will look like this preview, and making sure it is right is my responsibility.</span></label>'+
  '<button class="bkbtn" id="bkorder" type="button" disabled>Order the '+esc(KIND.noun)+'</button>'+
  '<p class="bksmall">You pay Peecho, our print partner, at their checkout. They print and post it. Your '+esc(KIND.noun)+' file is sent to them only when you press Order.</p>'+
  (SAVE_LINK?'<p class="bksmall"><button class="bklink" id="bksave" type="button">Save the PDF instead</button></p>':'');
 var ck=G('bkagree'),ob=G('bkorder');ck.onchange=function(){ob.disabled=!ck.checked};ob.onclick=function(){if(ck.checked)order()};
 if(G('bksave'))G('bksave').onclick=savePdf;
 if(!seen){var nx=G('bknx');if(nx&&!nx._sbo){nx._sbo=1;nx.addEventListener('click',function(){setTimeout(function(){if(PDF&&allSeen())pdfFoot()},0)})}
  var pg=G('bkpg');if(pg&&!pg._sbo){pg._sbo=1;pg.addEventListener('touchend',function(){setTimeout(function(){if(PDF&&allSeen())pdfFoot()},0)})}}}
function peechoScript(){if(window.peecho&&window.peecho.send)return Promise.resolve();
 return new Promise(function(res,rej){var s=document.createElement('script');s.src='/api/peecho-button.js';s.async=true;
  s.onload=function(){window.peecho&&window.peecho.send?res():rej(new Error('Peecho script did not start'))};s.onerror=function(){rej(new Error('Peecho script did not load'))};document.head.appendChild(s)})}
function orderBusy(msg,err){var w=G('bkorderbusy');if(!w){w=document.createElement('div');w.id='bkorderbusy';w.className='bkbusy';w.setAttribute('role','status');G('sbbook').appendChild(w)}
 w.innerHTML='<div>'+esc(msg)+'</div>'+(err?'<div style="font-weight:700;opacity:.75;font-size:.95rem">'+esc(err)+'</div><button class="bkbtn w" type="button" style="max-width:260px">OK</button>':'');
 if(err)w.querySelector('button').onclick=function(){w.remove();pdfFoot()};return w}
function order(){if(!PDF)return;var P=PEECHO[KIND.id]||PEECHO.book,when=new Date().toISOString();
 orderBusy('Getting your '+KIND.noun+' ready for Peecho');
 var ref='SB-'+KIND.id+'-'+when.replace(/[-:]/g,'').slice(0,15)+'-ticked';
 peechoScript().then(function(){return fetch('/api/print-file',{method:'POST',headers:{'Content-Type':'application/pdf'},body:PDF.blob})}).then(function(r){
  if(!r.ok)throw new Error('upload '+r.status);return r.json()}).then(function(j){
  [].forEach.call(document.querySelectorAll('a.peecho-print-button'),function(a){a.remove()});
  var a=document.createElement('a');a.href='https://www.peecho.com/';a.className='peecho-print-button';a.textContent='Print';
  var mm=KIND.mm,at={'data-src':j.src,'data-filetype':'pdf','data-width':mm[0],'data-height':mm[1],'data-pages':KIND.id==='book'?PDF.pages:1,
   'data-offering':P.offering,'data-currency':'GBP','data-locale':'en_EN','data-reference':ref,'data-title':PDF.title,
   'data-style':'false','data-tooltip-disabled':'true','data-redirect-cancel':SITE+'/draw/','data-redirect-thankyou':SITE+'/draw/'};
  if(window.SB_APP){/* the app: Peecho's checkout needs a real web address, so finish on step-by.com/order/ in Safari */
   try{localStorage.setItem('sbPeechoLast',JSON.stringify({ref:ref,kind:KIND.id,ticked:when,file:j.src}))}catch(e){}
   window.open('https://step-by.com/order/#'+encodeURIComponent(JSON.stringify(at)),'_blank');
   orderBusy('Peecho\u2019s checkout is opening in Safari','Pay there, then come back to the app.');return}
  Object.keys(at).forEach(function(k){a.setAttribute(k,String(at[k]))});a.style.cssText='position:absolute;left:-9999px;top:0';
  document.body.appendChild(a);window.peecho.attach();
  if(!/peecho-btn-okay/.test(a.className))throw new Error('Peecho can\u2019t print this '+KIND.noun+' ('+(a.title||'no matching product')+')');
  try{localStorage.setItem('sbPeechoLast',JSON.stringify({ref:ref,kind:KIND.id,ticked:when,file:j.src}))}catch(e){}
  orderBusy('Opening Peecho\u2019s checkout');window.peecho.send(a)}).catch(function(e){if(window.console)console.error(e);
  orderBusy('Sorry, that didn\u2019t work.',/can.t print/.test(e.message)?e.message:'Check you are online and try again.')})}
function startPdf(){if(!B)return;var w=document.createElement('div');w.className='bkbusy';w.setAttribute('role','status');
 w.innerHTML='<div>'+esc(KIND.making)+'</div><div class="bkbar"><i id="bkbari"></i></div><div id="bkbart" style="font-weight:700;opacity:.75;font-size:.95rem"></div>';G('sbbook').appendChild(w);
 var mk=G('bkmake');if(mk)mk.disabled=true;var t0=Date.now();
 makePdf(B,function(i,n){var b=G('bkbari'),t=G('bkbart');if(b)b.style.width=Math.round(i/n*100)+'%';if(t)t.textContent=i<n?(n>1?'Page '+(i+1)+' of '+n:'Drawing it at print size'):'Putting it together'}).then(function(blob){
  PDF={blob:blob,name:fileName(B),title:bookTitle(B),pages:pagesOf(B).length,ms:Date.now()-t0};w.remove();pdfFoot()},function(e){
  w.innerHTML='<div>Sorry, that didn\u2019t work.</div><div style="font-weight:700;opacity:.75;font-size:.95rem">There may not be enough memory free. Close other apps and try again.</div><button class="bkbtn w" type="button" style="max-width:260px">OK</button>';
  w.querySelector('button').onclick=function(){w.remove();pdfFoot()};if(window.console)console.error(e)})}
function touchDevice(){try{if(typeof window.SBIsPhone==='function')return !!window.SBIsPhone()}catch(e){}try{return matchMedia('(pointer:coarse)').matches}catch(e){return false}}
function savePdf(){if(!PDF)return;var f=null;try{f=new File([PDF.blob],PDF.name,{type:'application/pdf'})}catch(e){}
 if(f&&touchDevice()&&navigator.canShare&&navigator.share){try{if(navigator.canShare({files:[f]})){navigator.share({files:[f],title:PDF.title}).catch(function(){});return}}catch(e){}}
 var u=URL.createObjectURL(PDF.blob),a=document.createElement('a');a.href=u;a.download=PDF.name;a.rel='noopener';document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},60000)}

/* ================================================================ the Grown-ups page: a shop (17 Nov 2026)
   Laid out like a high-street shop's listing page: one grid of identical photo cards on white, in the app's own navy,
   yellow and rounded headings. Five things and nothing else, in this order (as asked): the free print sheets, the
   Step by Draw books on Amazon, then the three things made from the child's own drawings: the book, the poster and the
   print. No About card, and no finished-set posters.
   Prices are what parents pay, delivered in the UK. 11 Dec 2026: \u00a319.99 each, set in the Peecho dashboard (book \u20ac11.95 +
   \u20ac0.21 a page, so a 28-page A to Z book comes to about \u00a319.98 with UK delivery; poster \u20ac20.08, about \u00a319.98).
   The book, poster and print open their makers, which make the PDF; ordering through Peecho comes later.
   The print sheets and the books each open a page of their own inside the shop; Back (the pill or the top button)
   comes back to the shop. The pictures are img/shop-*.webp (made 17 Nov 2026 from the app's own drawings). */
window.SBCAT=1;      // sb-extras.js leaves out its own print cards when the shop is here
var SHOP=[
 {id:'sheets',img:'shop-sheets-1208',bd:'Free',line:'Print at home',n:'Print sheets',pr:'Free',sz:'A4 or US Letter',mt:'A sheet for every drawing, with all its steps on one page.',bt:'Choose a sheet'},
 {id:'books',img:'shop-books-1208',line:'On Amazon',n:'Step by Draw books',pr:'7 books',sz:'',mt:'Our step-by-step drawing books, one for every set.',bt:'See the books'},
 {id:'book',img:'shop-book-1208c',line:'From their drawings',n:'Their own book',pr:'\u00a319.99',sz:'21 \u00d7 21 cm hardcover',mt:'One drawing on every page and their name on the cover. Delivered. A to Z size; longer books cost a little more.',bt:'Make a book'},
 {id:'poster',img:'shop-poster-1208b',line:'From their drawings',n:'Alphabet poster',pr:'\u00a319.99',sz:'50 \u00d7 70 cm',mt:'A whole set of their drawings on one big poster. Delivered.',bt:'Make a poster'},
 {id:'keep',img:'shop-keep-1208',bd:'Free',line:'Their drawings',n:'Keep every drawing',pr:'Free',sz:'Photos to save',mt:'Save every photo of their drawings to your phone or computer, so none get lost.',bt:'Save the photos'}];
/* 20 Nov 2026: the Drawing print card was taken off the Shop (the print maker below stays, unused). */
/* Step by Draw books on Amazon: one for each A to Z set, and the numbers book. When a book is on sale, put its Amazon
   address in url: its card then shows On Amazon and a View on Amazon button. Until then it shows Coming soon. */
var AMAZON=[{id:'animals-AZ',url:'https://www.amazon.co.uk/dp/B0HVDDD55D'},{id:'animals-az',url:''},{id:'vehicles-AZ',url:''},{id:'vehicles-az',url:''},{id:'house-AZ',url:''},{id:'house-az',url:''},{id:'numbers',n:'Numbers 1 to 9',url:''}];
var SHORDER=['AZ','az','09'],SHVIEW='main',SHSET=null,SHTH={};
var SHBACK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
var SHOUT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
function shCSS(){if(G('sbshopcss'))return;var st=document.createElement('style');st.id='sbshopcss';var R='ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif',S='system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';st.textContent=[
'#grown.sbshop #grin{max-width:1120px;padding-top:2px}',
'#sbcat{--ink:#081130;--mut:#5f6679;--line:#ebe8e1;--soft:#f5f3ee;--acc:#FFC531;--good:#1c7c37;--goods:#e2f3e6;color:var(--ink);font:500 15px/1.4 '+S+';background:#fff;border-radius:20px;box-shadow:0 5px 0 rgba(8,17,48,.12);padding:16px 16px 26px;margin:0 0 26px}',
'@media (min-width:600px){#sbcat{padding:22px 24px 32px}}@media (min-width:900px){#sbcat{padding:26px 30px 36px}}',
'#sbcat h2,#sbcat h3{font-family:'+R+';margin:0}',
'#sbcat .chd{display:flex;align-items:flex-end;gap:12px;border-bottom:1px solid var(--line);padding:6px 0 11px;margin:0 0 18px}',
'#sbcat .chd h2{font-size:21px;font-weight:800;line-height:1.15}#sbcat .chd p{margin:4px 0 0;font-size:13px;color:var(--mut)}',
'#sbcat .ccn{margin-left:auto;flex:none;font-size:13px;color:var(--mut);white-space:nowrap;padding-bottom:1px}',
'#sbcat .cgr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 14px}',
'@media (min-width:600px){#sbcat .cgr{grid-template-columns:repeat(3,minmax(0,1fr));gap:28px 18px}}',
'@media (min-width:900px){#sbcat .cgr{grid-template-columns:repeat(4,minmax(0,1fr));gap:30px 22px}}',
'#sbcat .cc{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0}',
'#sbcat .cph{position:relative;display:block;width:100%;aspect-ratio:1/1;background:var(--soft);border-radius:8px;overflow:hidden;cursor:pointer;margin-bottom:6px}',
'#sbcat .cph>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;transition:transform .3s ease}',
'#sbcat .cc:hover .cph>img,#sbcat .cph:active>img,#sbcat .cc:hover .cph>.cbk,#sbcat .cph:active>.cbk{transform:scale(1.04)}',
'#sbcat .cph>img.cov{inset:9% 11% 24%;width:78%;height:67%;object-fit:contain;mix-blend-mode:multiply}',
'#sbcat .cph>img.amz{inset:9%;width:82%;height:82%;object-fit:contain;border-radius:3px;box-shadow:0 8px 14px rgba(8,17,48,.18),0 2px 3px rgba(8,17,48,.14)}',
'#sbcat .cph>img.thm{inset:6%;width:88%;height:88%;object-fit:contain;mix-blend-mode:multiply}',
'#sbcat .cph .csb{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);width:46%}#sbcat .cph .csb svg,#sbcat .cbk .sbbd svg{display:block;width:100%;height:auto}',
'#sbcat .cbg{position:absolute;top:9px;left:9px;z-index:1;background:var(--acc);color:var(--ink);font:800 10.5px/1 '+S+';letter-spacing:.07em;text-transform:uppercase;padding:5px 7px;border-radius:5px}',
'#sbcat .cbg.dk{background:var(--ink);color:#fff}#sbcat .cbg.lt{font:800 15px/1 '+R+';letter-spacing:0;text-transform:none;padding:6px 9px;background:var(--ink);color:#fff}',
'#sbcat .cdn{position:absolute;top:9px;right:9px;z-index:1;background:var(--goods);color:var(--good);font:800 11px/1 '+S+';padding:5px 7px;border-radius:5px}',
'#sbcat .cln{font-size:10.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--mut)}',
'#sbcat .cnm{font-size:16px;font-weight:700;line-height:1.25}',
'#sbcat .cpr{display:flex;flex-wrap:wrap;align-items:baseline;gap:1px 8px}#sbcat .cpr b{font-size:17px;font-weight:800}#sbcat .cpr span{font-size:13px;font-weight:600;color:var(--mut)}',
'#sbcat .cmt{font-size:12.5px;line-height:1.35;color:var(--mut)}',
'#sbcat .cft{margin-top:auto;padding-top:8px}',
'#sbcat .cbt{display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--ink);background:#fff;color:var(--ink);border-radius:999px;padding:9px 15px;font:700 13.5px/1 '+S+';cursor:pointer;text-decoration:none;-webkit-appearance:none;appearance:none}',
'#sbcat .cbt:hover,#sbcat .cbt:active{background:var(--ink);color:#fff}#sbcat .cbt[disabled]{border-color:var(--line);color:var(--mut);background:#fff;cursor:default}#sbcat .cbt svg{width:14px;height:14px}',
'#sbcat .cback{position:sticky;top:0;z-index:2;background:#fff;margin:-6px -16px 0;padding:6px 16px 12px;border-radius:20px 20px 0 0}',
'@media (min-width:600px){#sbcat .cback{margin:-8px -24px 0;padding:8px 24px 12px}}@media (min-width:900px){#sbcat .cback{margin:-8px -30px 0;padding:8px 30px 12px}}',
'#sbcat .cpill{border:0;background:var(--soft);color:var(--ink);border-radius:999px;padding:9px 15px 9px 10px;font:700 13.5px/1 '+S+';display:inline-flex;align-items:center;gap:3px;cursor:pointer}#sbcat .cpill svg{width:17px;height:17px}',
'#sbcat .cbk{position:absolute;left:21%;top:12%;width:58%;height:76%;border-radius:4px 10px 10px 4px;background:#fffaf0;box-shadow:inset 8px 0 0 var(--d),inset 10px 0 0 rgba(255,255,255,.55),0 10px 16px rgba(8,17,48,.14),0 2px 3px rgba(8,17,48,.12);overflow:hidden;transition:transform .3s ease}',
'#sbcat .cbk img{position:absolute;left:15%;top:7%;width:78%;height:62%;object-fit:contain;mix-blend-mode:multiply}#sbcat .cbk .sbbd{position:absolute;left:calc(50% + 4px);bottom:8%;transform:translateX(-50%);width:62%}',
'#sbcat .cempty{grid-column:1/-1;font-size:14px;color:var(--mut);padding:8px 0}',
'#sbcat button:focus-visible,#sbcat a:focus-visible{outline:3px solid #2F7BF5;outline-offset:3px}',
'@media (prefers-reduced-motion:reduce){#sbcat .cph>img,#sbcat .cbk{transition:none}#sbcat .cc:hover .cph>img,#sbcat .cph:active>img,#sbcat .cc:hover .cph>.cbk,#sbcat .cph:active>.cbk{transform:none}}'
].join('\n');document.head.appendChild(st)}
function shSets(){return window.SBSETS||[]}
function shCol(id){var r=null;shSets().forEach(function(cat){cat.cols.forEach(function(c){if(c.id===id)r={c:c,cat:cat}})});return r}
function shNine(){var r=null;shSets().forEach(function(cat){cat.cols.forEach(function(c){if(c.set==='09'&&!r)r={c:c,cat:cat}})});return r}
function shPrintable(c){var x=window.__sbx;try{return x&&x.printable?x.printable(c):[]}catch(e){return[]}}
/* one card: picture (with a corner label), the small grey line, the name, the price line, a detail line and a pill button */
function shCard(o){return'<article class="cc"><div class="cph" data-a="'+o.a+'" aria-hidden="true">'+o.pic+(o.bd?'<span class="cbg'+(o.bdc?' '+o.bdc:'')+'">'+esc(o.bd)+'</span>':'')+(o.done?'<span class="cdn">Finished \u2713</span>':'')+'</div>'+
 (o.line?'<div class="cln">'+esc(o.line)+'</div>':'')+'<h3 class="cnm">'+esc(o.n)+'</h3><div class="cpr"><b>'+esc(o.pr)+'</b>'+(o.sz?'<span>'+esc(o.sz)+'</span>':'')+'</div>'+(o.mt?'<div class="cmt">'+esc(o.mt)+'</div>':'')+
 '<div class="cft">'+(o.href?'<a class="cbt" href="'+esc(o.href)+'" target="_blank" rel="noopener">'+esc(o.bt)+SHOUT+'</a>':'<button class="cbt" type="button" data-a="'+o.a+'"'+(o.off?' disabled':'')+'>'+esc(o.bt)+'</button>')+'</div></article>'}
function shHead(h,p,n){return'<div class="chd"><div><h2>'+esc(h)+'</h2>'+(p?'<p>'+esc(p)+'</p>':'')+'</div>'+(n?'<span class="ccn">'+esc(n)+'</span>':'')+'</div>'}
function shBackPill(){return'<div class="cback"><button class="cpill" type="button" data-a="back">'+SHBACK+'Back</button></div>'}
function shWire(root,act){[].forEach.call(root.querySelectorAll('[data-a]'),function(el){el.onclick=function(){if(el.disabled)return;act(el.getAttribute('data-a'))}})}
function shTop(){var gi=G('grin');if(gi)gi.scrollTop=0}
function shMain(){var d=G('sbcat');if(!d)return;SHVIEW='main';
 d.innerHTML='<section><div class="cgr">'+SHOP.map(function(x){
  return shCard({a:x.id,pic:'<img src="img/'+x.img+'.webp" alt="" loading="lazy" decoding="async">',bd:x.bd,bdc:x.dk?'dk':'',line:x.line,n:x.n,pr:x.pr,sz:x.sz,mt:x.mt,bt:x.bt})}).join('')+'</div></section>';
 shWire(d,function(a){if(a==='sheets')shSheets();else if(a==='books')shBooks();else if(a==='keep')shKeep();else open(a)})}
/* ---------------------------------------------------------------- Keep every drawing (8 Dec 2026): a grown-up saves every
   photo of the child's drawings off this device. Phones that can share files get their own Save sheet (on an iPhone,
   "Save Images" puts them in Photos); everything else gets one ZIP file. Nothing is sent anywhere: the files are made
   here, on the device. */
var KEEP=null,KURL=[];
function keepName(t,n,type){var e=/png/.test(type)?'png':/webp/.test(type)?'webp':'jpg';return String(t||'Drawing').replace(/[^A-Za-z0-9 \-]/g,'').replace(/\s+/g,' ').replace(/^ | $/g,'')+(n>1?' '+n:'')+'.'+e}
function keepLoad(){return getAll('stepby-makes','m').then(function(L){var T={};try{projects('draw').forEach(function(p){T[p.key]=p.t})}catch(e){}
 var seen={},out=[];L.filter(function(r){return r&&r.prod==='draw'&&r.kind==='img'&&r.blob&&r.blob.size}).sort(function(a,b){return(a.t||0)-(b.t||0)}).forEach(function(r){
  var t=T[r.key]||'Drawing',k=t.toLowerCase();seen[k]=(seen[k]||0)+1;out.push({blob:r.blob,title:t,name:keepName(t,seen[k],r.blob.type||'')})});return out})}
var KCRC=null;function crc32(u){if(!KCRC){KCRC=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;KCRC[n]=c>>>0}}var x=0xFFFFFFFF;for(var i=0;i<u.length;i++)x=KCRC[(x^u[i])&255]^(x>>>8);return(x^0xFFFFFFFF)>>>0}
/* a plain (stored, not squeezed) ZIP: photos are already squeezed, so this is as small as it gets */
function keepZip(L){return Promise.all(L.map(function(o){return new Promise(function(res){var f=new FileReader();f.onload=function(){res(new Uint8Array(f.result))};f.onerror=function(){res(new Uint8Array(0))};f.readAsArrayBuffer(o.blob)})})).then(function(B){
 var parts=[],cen=[],off=0,d=new Date(),dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
 function hdr(n){var a=new Uint8Array(n);return{a:a,v:new DataView(a.buffer)}}
 L.forEach(function(o,i){var nm=new Uint8Array(o.name.split('').map(function(c){return c.charCodeAt(0)&255})),b=B[i],c=crc32(b);
  var h=hdr(30);h.v.setUint32(0,0x04034b50,true);h.v.setUint16(4,20,true);h.v.setUint16(10,tm,true);h.v.setUint16(12,dt,true);h.v.setUint32(14,c,true);h.v.setUint32(18,b.length,true);h.v.setUint32(22,b.length,true);h.v.setUint16(26,nm.length,true);
  var e=hdr(46);e.v.setUint32(0,0x02014b50,true);e.v.setUint16(4,20,true);e.v.setUint16(6,20,true);e.v.setUint16(12,tm,true);e.v.setUint16(14,dt,true);e.v.setUint32(16,c,true);e.v.setUint32(20,b.length,true);e.v.setUint32(24,b.length,true);e.v.setUint16(28,nm.length,true);e.v.setUint32(42,off,true);
  parts.push(h.a,nm,b);cen.push(e.a,nm);off+=30+nm.length+b.length});
 var cs=0;cen.forEach(function(x){cs+=x.length});var z=hdr(22);z.v.setUint32(0,0x06054b50,true);z.v.setUint16(8,L.length,true);z.v.setUint16(10,L.length,true);z.v.setUint32(12,cs,true);z.v.setUint32(16,off,true);
 return new Blob(parts.concat(cen,[z.a]),{type:'application/zip'})})}
/* 8 Dec 2026: every saved photo gets a plain white background (the kept drawings are cut-outs with a see-through
   background, which shows as black or grey in a phone's photos) and is saved as a JPEG */
function keepWhite(o){return new Promise(function(res){var u=URL.createObjectURL(o.blob),im=new Image();
 im.onload=function(){URL.revokeObjectURL(u);try{var w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,2400/Math.max(w,h)),c=document.createElement('canvas');var dw=Math.max(1,Math.round(w*k)),dh=Math.max(1,Math.round(h*k)),m=Math.round(Math.max(dw,dh)*.08);c.width=dw+2*m;c.height=dh+2*m;
   var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,m,m,dw,dh);
   c.toBlob(function(b){res(b?{blob:b,title:o.title,name:o.name.replace(/\.[a-z]+$/,'.jpg')}:o)},'image/jpeg',.92)}catch(e){res(o)}};
 im.onerror=function(){URL.revokeObjectURL(u);res(o)};im.src=u})}
function keepWhiteAll(L){var out=[],i=0;return new Promise(function(res){(function next(){if(i>=L.length){res(out);return}keepWhite(L[i++]).then(function(o){out.push(o);next()})})()})}
function keepFiles(L){try{return L.map(function(o){return new File([o.blob],o.name,{type:o.blob.type||'image/jpeg'})})}catch(e){return null}}
function keepCanShare(F){try{return!!(F&&F.length&&navigator.canShare&&navigator.share&&navigator.canShare({files:F}))}catch(e){return false}}
function keepDown(blob,name){var u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},60000)}
function shKeep(){var d=G('sbcat');if(!d)return;SHVIEW='keep';KURL.forEach(function(u){try{URL.revokeObjectURL(u)}catch(e){}});KURL=[];
 if(!G('sbkeepcss')){var st=document.createElement('style');st.id='sbkeepcss';st.textContent='#sbcat .kgr{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 18px}@media (min-width:600px){#sbcat .kgr{grid-template-columns:repeat(6,minmax(0,1fr))}}@media (min-width:900px){#sbcat .kgr{grid-template-columns:repeat(9,minmax(0,1fr))}}#sbcat .kgr img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:8px;background:var(--soft)}#sbcat .kbt{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 12px}#sbcat .kbt .cbt.pri{background:var(--ink);color:#fff;padding:13px 20px;font-size:15px}#sbcat .kmsg{font-size:13.5px;color:var(--mut);margin:0 0 6px;min-height:1.35em}#sbcat .knote{font-size:12.5px;color:var(--mut);margin:0}';document.head.appendChild(st)}
 d.innerHTML=shBackPill()+'<section>'+shHead('Keep every drawing','Save every photo of their drawings to this phone or computer.','')+'<p class="cempty">Finding the photos…</p></section>';shTop();
 shWire(d,function(a){if(a==='back')shMain()});
 keepLoad().then(keepWhiteAll).then(function(L){if(SHVIEW!=='keep'||!G('sbcat'))return;KEEP=L;var F=keepFiles(L),share=keepCanShare(F),n=L.length;
  if(!n){d.innerHTML=shBackPill()+'<section>'+shHead('Keep every drawing','Save every photo of their drawings to this phone or computer.','')+'<p class="cempty">No drawing photos yet. When they finish a drawing and take a photo of it, it will show here.</p></section>';shWire(d,function(a){if(a==='back')shMain()});return}
  d.innerHTML=shBackPill()+'<section>'+shHead('Keep every drawing','Save every photo of their drawings to this phone or computer.',n+' photo'+(n===1?'':'s'))+
   '<div class="kbt">'+(share?'<button class="cbt pri" type="button" data-a="share">Save '+(n===1?'the photo':'all '+n+' photos')+'</button><button class="cbt" type="button" data-a="zip">Download as one ZIP file</button>':'<button class="cbt pri" type="button" data-a="zip">Download '+(n===1?'the photo':'all '+n+' photos')+'</button>')+'</div>'+
   '<p class="kmsg" id="kmsg" role="status"></p><div class="kgr">'+L.map(function(o){var u=URL.createObjectURL(o.blob);KURL.push(u);return'<img src="'+u+'" alt="'+esc(o.title)+'" loading="lazy" decoding="async">'}).join('')+'</div>'+
   '<p class="knote">The photos stay on this device. Nothing is sent to us.'+(share?' On an iPhone, choose Save Images to put them in Photos.':' They arrive as one ZIP file: open it to see every photo.')+'</p></section>';
  function msg(t){var m=G('kmsg');if(m)m.textContent=t}
  shWire(d,function(a){if(a==='back'){shMain();return}
   if(a==='share'){msg('');navigator.share({files:F}).then(function(){msg('Done.')},function(e){if(!e||e.name!=='AbortError')msg('That did not work here. Try the ZIP file instead.')});return}
   if(a==='zip'){msg('Getting the photos ready…');keepZip(L).then(function(z){keepDown(z,'Step by Draw drawings.zip');msg('Saved as Step by Draw drawings.zip. Look in your downloads.')},function(){msg('Sorry, that did not work. Please try again.')})}})})}
/* the free print sheets: first the sets, then the drawings in one set */
function shSheets(){var d=G('sbcat');if(!d)return;SHVIEW='sheets';SHSET=null;var cats=shSets(),L=[];
 SHORDER.forEach(function(set){cats.forEach(function(cat){cat.cols.forEach(function(c){if(c.set!==set)return;var n=shPrintable(c).length;if(n)L.push({c:c,cat:cat,n:n})})})});
 function draw(pg){d.innerHTML=shBackPill()+'<section>'+shHead('Print sheets','Free, for home or school. Pick a set, then a drawing.',L.length+' sets')+'<div class="cgr">'+(L.length?L.map(function(o,i){var p=pg&&pg(o.c);
   return shCard({a:'s'+i,pic:'<img class="cov" src="img/'+esc(o.c.cv)+'.webp" alt="" loading="lazy" decoding="async"><span class="csb">'+badge(o.c.set)+'</span>',bd:'Free',line:'Free sheets',n:o.c.n,pr:'Free',sz:o.n+' sheet'+(o.n===1?'':'s'),
    mt:p&&p.n?(p.l===3?'Every drawing in this set is done.':'Drawn so far: '+p.n+' of '+p.t+'.'):'',done:p&&p.l===3,bt:'Open'})}).join(''):'<p class="cempty">No sheets to print yet.</p>')+'</div></section>';
  shWire(d,function(a){if(a==='back')shMain();else{var o=L[+a.slice(1)];if(o)shSet(o.c)}})}
 draw(null);shTop();
 var x=window.__sbx;if(x&&x.load&&x.progress)x.load().then(function(){if(SHVIEW==='sheets'&&G('sbcat'))draw(function(c){try{return x.progress(c)}catch(e){return null}})},function(){})}
function shThumb(p,img){if(SHTH[p.key]){img.src=SHTH[p.key];return}var x=window.__sbx;if(!x||!x.colour)return;
 setTimeout(function(){if(!img.isConnected)return;var u='';try{u=x.colour(p,420)}catch(e){}if(u){SHTH[p.key]=u;img.src=u}},0)}
function shSet(c){var d=G('sbcat');if(!d||!c)return;SHVIEW='set';SHSET=c;var L=shPrintable(c);
 d.innerHTML=shBackPill()+'<section>'+shHead(c.n,'Tap a drawing to print its sheet: all its steps on one page, to follow on their own paper.',L.length+' sheet'+(L.length===1?'':'s'))+'<div class="cgr">'+L.map(function(o,i){
  return shCard({a:'p'+i,pic:'<img class="thm" alt="" data-i="'+i+'">',bd:o.s,bdc:'lt',line:'Free sheet',n:o.p.t||o.s,pr:'Free',sz:'A4 or US Letter',bt:'Print'})}).join('')+'</div></section>';
 [].forEach.call(d.querySelectorAll('img.thm'),function(im){var o=L[+im.getAttribute('data-i')];if(o)shThumb(o.p,im)});
 shWire(d,function(a){if(a==='back'){shSheets();return}var o=L[+a.slice(1)],x=window.__sbx;if(o&&x&&x.sheet)x.sheet(o.p).then(x.openSheet)});shTop()}
/* the Step by Draw books on Amazon */
function shBooks(){var d=G('sbcat');if(!d)return;SHVIEW='books';var nine=shNine();
 d.innerHTML=shBackPill()+'<section>'+shHead('Step by Draw books','Our step-by-step drawing books, one for every set. On Amazon.',AMAZON.length+' books')+'<div class="cgr">'+AMAZON.map(function(x,i){
   var o=x.id==='numbers'?nine:shCol(x.id),c=o&&o.c,cat=o&&o.cat,n=x.n||(c&&c.n)||'',st=x.id==='numbers'?'09':(c&&c.set)||'AZ';if(!n)return'';
   return shCard({a:'b'+i,pic:'<img class="amz" src="img/amazon-book-'+(i+1)+'.webp" alt="" loading="lazy" decoding="async">',
    line:'On Amazon',n:n,pr:x.url?'On Amazon':'Coming soon',sz:'',mt:'Step-by-step drawing book',href:x.url||'',bt:x.url?'View on Amazon':'Coming soon',off:!x.url})}).join('')+'</div></section>';
 shWire(d,function(a){if(a==='back')shMain();else{var x=AMAZON[+a.slice(1)];if(x&&x.url)window.open(x.url,'_blank','noopener')}});shTop()}
function shBack(){if(SHVIEW==='set')shSheets();else shMain();shTop()}
/* the top Back button goes back inside the shop first; on the shop itself it goes home as before */
document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest||!t.closest('#grback'))return;if(!G('sbcat')||SHVIEW==='main'||G('sbbook')||G('sbprwrap'))return;e.stopPropagation();e.preventDefault();shBack()},true);
function shWatch(){var gi=G('grin');if(!gi)return false;if(gi.__sbsh)return true;gi.__sbsh=1;
 function check(){var gr=G('grown');if(gi.querySelector('.gate')){if(gr)gr.classList.remove('sbshop');return}
  if(G('sbcat')||!gi.querySelector('.grc'))return;
  shCSS();if(gr)gr.classList.add('sbshop');gi.innerHTML='';var d=document.createElement('div');d.id='sbcat';gi.appendChild(d);shMain();shTop()}
 new MutationObserver(check).observe(gi,{childList:true});check();return true}
if(!shWatch()){var wn=0,wt=setInterval(function(){if(shWatch()||++wn>80)clearInterval(wt)},250)}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&G('sbbook')){var pk=document.querySelector('#sbbook .bkpick');if(pk)pk.remove();else goBack()}});

window.__sbbook={keep:shKeep,keepZip:keepZip,keepLoad:keepLoad,keepWhiteAll:keepWhiteAll,open:open,close:close,books:loadBooks,newBook:newBook,pages:pagesOf,render:render,makePdf:makePdf,pdfBlob:pdfBlob,findCrop:findCrop,
 state:function(){return B},set:function(b){B=b},step:function(n){[step1,step2,step3,step4][n-1]()},pdf:function(){return PDF},PX:PX};
})();
