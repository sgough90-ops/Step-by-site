"""The words under each drawing, for parents and Google (27 Dec 2026).

    python3 words.py <drawings.json>     (written by words_extract.py from the app page)

Uses the wording already stored with every drawing in the app (description, pencils, each step's title and text).
Writes into ../../public:  words/<slug>.json  (t title, d description, h the words as HTML, p picture)
                           img/draw/how-to-draw-<slug>.jpg  (the finished drawing)
worker/index.js puts them in the page at step-by.com/draw/<slug>; draw/sb-words.js shows the round arrow that opens them.
Website only: the iPhone app leaves them out (app/scripts/make-www.sh).
"""
import base64, hashlib, html, json, os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.normpath(os.path.join(HERE, '..', '..', 'public'))
D = json.load(open(sys.argv[1])); E = lambda s: html.escape(s, quote=True)
js = open(PUB + '/draw/sb-routes.js', encoding='utf-8').read()
i = js.index('var SETS=') + 9; SETS, n = json.JSONDecoder().raw_decode(js[i:]); DR, _ = json.JSONDecoder().raw_decode(js[i + n + len(',DR='):])
assert {d['key'] for d in D} == set(DR), 'run extract.py and build.py first: drawings have changed'
heading = lambda k: DR[k][2].split(' – ')[0]
def andlist(a): return a[0] if len(a) == 1 else ', '.join(a[:-1]) + ' and ' + a[-1]
def need(d):
    cols, other = [], []
    for kind, name in d['mat']:
        nm = name.strip().lower()
        if nm in ('paper', 'pencil'): continue
        m = re.match(r'^(.*) pencil$', nm)
        (cols if m else other).append(m.group(1) if m else 'an eraser' if nm == 'eraser' else nm)
    L = ['paper', 'a pencil'] + other
    if cols: L.append(andlist(cols) + (' pencils' if len(cols) > 1 else ' pencil') if len(cols) > 1 else ('an ' if cols[0][0] in 'aeiou' else 'a ') + cols[0] + ' pencil')
    return 'You’ll need ' + ('%s, %s.' % (', '.join(L[:-1]), 'plus ' + L[-1]) if cols and len(cols) > 1 else andlist(L) + '.')
CH = '<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5 8 10.5 13 5.5"/></svg>'
for sub in ('words', 'img/draw'): shutil.rmtree(PUB + '/' + sub, ignore_errors=True); os.makedirs(PUB + '/' + sub)
bysets = {}
for d in D: bysets.setdefault(d['set'], []).append(d)
MORE = {'Animals': 'animals', 'Vehicles': 'vehicles', 'Food and drink': 'food and drink'}
for d in D:
    k = d['key']; slug = DR[k][0]; L = bysets[d['set']]; at = L.index(d)
    head, b64 = d['pic'].split(',', 1); assert 'jpeg;base64' in head
    open('%s/img/draw/how-to-draw-%s.jpg' % (PUB, slug), 'wb').write(base64.b64decode(b64))
    near = [L[(at + j) % len(L)] for j in (1, 2, 3, 4)]
    pic = lambda x: '<img src="/img/draw/how-to-draw-%s.jpg" alt="%s drawing for kids" loading="lazy">' % (DR[x['key']][0], E(re.sub(r'^\S+ is for ', '', x['t'], flags=re.I)[:1].upper() + re.sub(r'^\S+ is for ', '', x['t'], flags=re.I)[1:]))
    h = '<div class="card"><h1>%s</h1><p>%s</p><p>This easy drawing for kids has %d steps and takes about %d minutes. %s</p></div>' % (E(heading(k)), E(d['desc']), len(d['steps']), d['time'], E(need(d)))
    h += '<details class="card"><summary><h2>See the %d steps in words</h2>%s</summary><ol>%s</ol></details>' % (len(d['steps']), CH, ''.join('<li><b>%s.</b> %s</li>' % (E(a.strip().rstrip('.')), E(b.strip())) for a, b in d['steps']))
    h += '<div class="card"><h2>More %s to draw</h2><div class="more">%s</div><a class="all" href="/draw/%s">See all %s</a></div>' % (MORE[d['theme']], ''.join('<a href="/draw/%s"><span>%s</span>%s</a>' % (DR[x['key']][0], pic(x), E(heading(x['key']))) for x in near), SETS[d['set']][0], E(d['setName']))
    h += '<p class="foot">Step by Draw is free, with no ads and no sign-up.</p>'
    json.dump({'t': DR[k][2], 'd': DR[k][3], 'p': '/img/draw/how-to-draw-%s.jpg' % slug, 'v': hashlib.md5(h.encode()).hexdigest()[:8], 'h': h}, open('%s/words/%s.json' % (PUB, slug), 'w', encoding='utf-8'), ensure_ascii=False)
for sid, S in SETS.items():  # set pages: title and description only
    json.dump({'t': S[1], 'd': S[2], 'v': hashlib.md5((S[1] + S[2]).encode()).hexdigest()[:8], 'h': ''}, open('%s/words/%s.json' % (PUB, S[0]), 'w', encoding='utf-8'), ensure_ascii=False)
print(len(D), 'drawings,', len(SETS), 'sets')
