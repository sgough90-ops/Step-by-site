"""Takes a drawing out of the app page (all four places) and keeps its data in retired/<key>.json, so its slot is free for another.

    python3 retire.py <public/draw/index.html> <key> <set id> <slot> <kind>

To put it back: free the slot, then add the saved data the way apply.py does (data + card, level, kind, slot).
"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
f, key, setid, slot, kind = sys.argv[1:6]
s = open(f, encoding='utf-8').read()


def cut(old):
    global s
    assert s.count(old) == 1, (old[:80], s.count(old))
    s = s.replace(old, '')


head = 'DX.reg("%s",' % key
assert s.count(head) == 1
i = s.index(head); obj, end = json.JSONDecoder().raw_decode(s, i + len(head))
assert s[end:end + 2] == ');'
card = re.match(r'REALS\.draw\.push\(\{t:"[^"]*",lvl:\d+,time:\d+,theme:"[^"]*",eq:\["pencil","colour"\],steps:\d+,key:"%s",type:"draw",pop:98,age:0,ageFrom:\d+\}\);' % re.escape(key), s[end + 2:])
assert card, 'card not found after the data'
os.makedirs(os.path.join(HERE, 'retired'), exist_ok=True)
json.dump({'data': obj, 'card': card.group(0), 'set': setid, 'slot': slot, 'kind': kind}, open(os.path.join(HERE, 'retired', key + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
s = s[:i] + s[end + 2 + card.end():]
cut('L10["%s"]=%d;REG["%s"]={type:"draw"};' % (key, obj['level'], key))
cut('%s:"%s",' % (key, kind))
cut("%s:'%s'," % (slot, key))
assert key not in s, 'still in the page somewhere'
open(f, 'w', encoding='utf-8').write(s)
print('retired', key, 'from', setid, slot)
