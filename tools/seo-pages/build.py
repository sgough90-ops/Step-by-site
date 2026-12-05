"""Gives every screen of Step by Draw its own web address. The app looks and works exactly as before.

    python3 build.py <data.json>

data.json lists every drawing (written by extract.py from the app page). Writes into ../../public:
  draw/sb-routes.js   the app reads the address when it opens (step-by.com/draw/kangaroo opens the kangaroo at step 1,
                      step-by.com/draw/animals-capital-letters opens that set), keeps the address in step with the
                      screen as you tap around, and gives each screen its own page title and description for Google
  _redirects          the block between the ROUTES markers: every address serves the app page
  sitemap.xml         every address

INDEX: while False the sitemap is still written but Google stays blocked (robots.txt and the app's noindex tag).
At launch see the README.
"""
import json, os, re, sys
from collections import Counter

SITE = 'https://step-by.com'
HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.normpath(os.path.join(HERE, '..', '..', 'public'))
items = json.load(open(sys.argv[1]))

SETSLUG = {'AZ': 'capital-letters', 'az': 'small-letters', '09': 'numbers'}
THEMESLUG = {'Animals': 'animals', 'Vehicles': 'vehicles', 'Food and drink': 'food-and-drink'}
FIXED = {'ufo': 'a UFO', 'x-15 rocket plane': 'an X-15 rocket plane', "xantus's hummingbird": "a Xantus's hummingbird",
         'viking boat': 'a Viking boat', 'xmas pudding': 'an Xmas pudding', 'xiao long bao': 'xiao long bao', 'gingerbread': 'gingerbread',
         'zucchini smoothie': 'a zucchini smoothie', 'fizzy drink': 'a fizzy drink'}
MASS = ('popcorn', 'quinoa', 'salad', 'kale', 'rhubarb', 'sushi', 'toast', 'udon', 'dim sum', 'fruit', 'nachos', 'iced tea',
        'jasmine tea', 'coffee', 'zooplankton', 'yoghurt', 'apple juice')


def article(w):
    lw = w.strip().lower()
    if lw in FIXED: return FIXED[lw]
    if lw in MASS or (lw.endswith('s') and not lw.endswith(('ss', 'us'))): return lw
    if lw.startswith(('ufo', 'uni', 'eu')): return 'a ' + lw
    return ('an ' if lw[0] in 'aeiou' or lw.startswith(('x-ray', 'x-15')) else 'a ') + lw


def slugify(x):
    x = x.lower().replace('é', 'e').replace("'s", '').replace("'", '')
    return re.sub(r'[^a-z0-9]+', '-', x).strip('-')


for it in items:
    m = re.match(r'^\s*(\S+)\s+is\s+for\s+(.*)$', it['t'], re.I)
    it['letter'], it['what'] = (m.group(1), m.group(2).strip()) if m else ('', it['t'])
    it['k'] = it['set'].split('-')[1]
    it['slug'] = slugify(it['what'])
c = Counter(i['slug'] for i in items)
for it in items:  # the same thing in two sets (swan in a to z and in 1 to 9): the number one gets "-number-2"
    if c[it['slug']] > 1 and it['k'] == '09': it['slug'] += '-number-' + it['letter']
assert len({i['slug'] for i in items}) == len(items)

sets, drawings = {}, {}
for it in items:
    ss = THEMESLUG[it['theme']] + '-' + SETSLUG[it['k']]
    start = {'AZ': 'a capital letter ', 'az': 'a small letter ', '09': 'the number '}[it['k']] + it['letter']
    a = article(it['what'])
    sets[it['set']] = [ss, '%s drawings for kids – easy step by step | Step by Draw' % it['setName'],
                       'Free, easy step-by-step drawings for kids: %s. Each drawing starts from %s. No ads, no sign-up.' % (
                           it['setName'], 'its letter' if it['k'] != '09' else 'its number')]
    drawings[it['key']] = [it['slug'], it['set'], 'How to draw %s – easy step by step for kids | Step by Draw' % a,
                           'Draw %s in %d easy steps, starting from %s (%s). Free for kids, no ads, no sign-up.' % (a, it['steps'], start, it['t'])]

# ---------------------------------------------------------------- the app's address keeper
JS = r'''/* 5 Dec 2026: written by tools/seo-pages/build.py (do not edit by hand).
   Every screen has its own address; the app looks and works exactly as before.
   step-by.com/draw/<drawing> opens that drawing at step 1, step-by.com/draw/<set> opens that set, step-by.com is the home,
   plus /draw/my-drawings, /draw/grown-ups, /draw/keep-going and /draw/make-a-show.
   As you tap around, the address and page title follow the screen, and the browser's back (and forward) button takes you
   to the screen you were on before. */
(function(){'use strict';
var SETS=%s,DR=%s,HOME=['Step by Draw – easy step-by-step drawing for kids','Free, easy step-by-step drawings for kids that start from a letter or a number. No ads, no sign-up.'];
var PAGES={mydraw:['my-drawings','drawtile','My drawings | Step by Draw'],grown:['grown-ups','grtile','Grown-ups | Step by Draw'],
 cont:['keep-going','conttile','Keep going | Step by Draw'],showp:['make-a-show','showtile','Make a show | Step by Draw']};
var G=function(i){return document.getElementById(i)},bySlug={},setBySlug={},pageBySlug={};
Object.keys(DR).forEach(function(k){bySlug[DR[k][0]]=k});Object.keys(SETS).forEach(function(id){setBySlug[SETS[id][0]]=id});
Object.keys(PAGES).forEach(function(id){pageBySlug[PAGES[id][0]]=id});
function meta(n){var m=document.querySelector('meta[name="'+n+'"]');if(!m){m=document.createElement('meta');m.name=n;document.head.appendChild(m)}return m}
function canon(){var l=document.querySelector('link[rel=canonical]');if(!l){l=document.createElement('link');l.rel='canonical';document.head.appendChild(l)}return l}
function on(id){var e=G(id);return !!(e&&!e.classList.contains('hide'))}
function curSet(){var el=document.querySelector('#proj.sbcolm #plogo .sbch');if(!el)return null;var n=el.getAttribute('aria-label'),id=null;
 (window.SBSETS||[]).forEach(function(c){c.cols.forEach(function(col){if(col.n===n)id=col.id})});return id}
function route(){var key=null;try{if((on('vw')||on('dn'))&&typeof V!=='undefined'&&V&&V.p)key=V.p.key}catch(e){}
 if(key&&DR[key])return['/draw/'+DR[key][0],DR[key][2],DR[key][3]];
 if(on('proj')){var s=curSet();if(s&&SETS[s])return['/draw/'+SETS[s][0],SETS[s][1],SETS[s][2]]}
 for(var id in PAGES)if(on(id))return['/draw/'+PAGES[id][0],PAGES[id][2],HOME[1]];
 return['/',HOME[0],HOME[1]]}
function norm(p){return p.replace(/\/+$/,'')||'/'}
/* where an address leads: [set id or null, drawing key or null, other page id or null] */
function target(path){var m=/^\/draw\/([a-z0-9-]+)$/.exec(norm(path)),sl=m&&m[1];
 if(sl&&bySlug[sl])return[DR[bySlug[sl]][1],bySlug[sl],null];if(sl&&setBySlug[sl])return[setBySlug[sl],null,null];
 if(sl&&pageBySlug[sl])return[null,null,pageBySlug[sl]];return[null,null,null]}
var last=null,busy=false;
function sync(){if(busy)return;var r=route();if(r[0]===last)return;var first=last===null;last=r[0];
 try{if(norm(location.pathname)!==r[0]){if(first)history.replaceState(null,'',r[0]);else history.pushState(null,'',r[0])}}catch(e){}
 document.title=r[1];meta('description').content=r[2];canon().href='https://step-by.com'+r[0]}
function vis(sel){var e=document.querySelector(sel);return e&&e.offsetParent?e:null}
function homeOnly(){return on('home')&&![].some.call(document.querySelectorAll('#app > section.scr'),function(s){return s.id!=='home'&&!s.classList.contains('hide')})}
/* back to the home screen with the app's own Home and Back buttons, one tap at a time */
function goHome(done,n){n=n||0;if(homeOnly()||n>8)return done();
 var b=vis('#app > section.scr:not(.hide) .homeb');
 if(!b){var bs=[].filter.call(document.querySelectorAll('#app > section.scr:not(.hide) button[aria-label="Back"]'),function(x){return x.offsetParent});b=bs[0]}
 if(b)b.click();else{[].forEach.call(document.querySelectorAll('#app > section.scr'),function(s){s.classList.toggle('hide',s.id!=='home')})}
 setTimeout(function(){goHome(done,n+1)},180)}
function wait(sel,cb,n){var e=document.querySelector(sel);if(e)return cb(e);if((n||0)>100)return cb(null);setTimeout(function(){wait(sel,cb,(n||0)+1)},50)}
/* open the screen an address leads to; cb when it is showing */
function open(t,cb){if(!t[0]&&!t[2])return cb();
 if(t[2])return wait('[data-p="'+PAGES[t[2]][1]+'"]',function(b){if(b)b.click();setTimeout(cb,300)});
 wait('[data-set="'+t[0]+'"]',function(b){if(!b)return cb();b.click();if(!t[1])return setTimeout(cb,300);
  setTimeout(function(){var s=document.querySelector('.sbslot.sbm[data-k="'+t[1]+'"]');if(s)s.click();
   setTimeout(function(){var g=G('pvgo');if(g&&g.offsetParent)g.click();setTimeout(cb,200)},300)},250)})}
/* the browser's back and forward buttons */
window.addEventListener('popstate',function(){var path=norm(location.pathname);if(path===last)return;busy=true;
 goHome(function(){open(target(path),function(){busy=false;last=null;var r=route();last=r[0];
  if(r[0]!==path)try{history.replaceState(null,'',r[0])}catch(e){}document.title=r[1];meta('description').content=r[2];canon().href='https://step-by.com'+r[0]})})});
/* opening an address (an old ?go=<drawing> link still works too) */
var t=target(location.pathname);if(!t[0]&&!t[2]){var q=/[?&]go=([a-z0-9-]+)/.exec(location.search);if(q&&bySlug[q[1]])t=[DR[bySlug[q[1]]][1],bySlug[q[1]],null]}
busy=true;open(t,function(){busy=false;sync();setInterval(sync,300)});
})();
''' % (json.dumps(sets, separators=(',', ':')), json.dumps(drawings, separators=(',', ':')))
open(os.path.join(PUB, 'draw', 'sb-routes.js'), 'w').write(JS)

# ---------------------------------------------------------------- addresses served by the app page
paths = ['/draw/' + v[0] for v in sets.values()] + ['/draw/' + v[0] for v in drawings.values()]
extra = ['/draw/my-drawings', '/draw/grown-ups', '/draw/keep-going', '/draw/make-a-show']
rd = os.path.join(PUB, '_redirects'); s = open(rd).read()
block = '# ROUTES start (written by tools/seo-pages/build.py): every set and drawing has its own address, all served by the app page\n' + \
        ''.join('%s  /draw/  200\n%s/  /draw/  200\n' % (p, p) for p in paths + extra) + '# ROUTES end\n'
s = re.sub(r'# ROUTES start.*?# ROUTES end\n', '', s, flags=re.S).rstrip('\n') + '\n\n' + block
open(rd, 'w').write(s)
open(os.path.join(PUB, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    ''.join('<url><loc>%s%s</loc></url>\n' % (SITE, p) for p in ['/'] + paths) + '</urlset>\n')
json.dump({k: v[0] for k, v in drawings.items()}, open(os.path.join(HERE, 'slugs.json'), 'w'), indent=0)
print(len(drawings), 'drawings,', len(sets), 'sets,', len(paths), 'addresses')
