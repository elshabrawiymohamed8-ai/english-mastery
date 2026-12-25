"""Usage: chk.py "word; word; ..."  -> prints which are already taught."""
import json,sys,re
V={v['w'].lower():v['d'] for v in json.load(open('docs/data/vocabulary.json'))}
new=[w.strip() for w in re.split(r'[;\n]',sys.argv[1]) if w.strip()]
seen=set()
for w in new:
    if w.lower() in V: print('TAKEN',w,V[w.lower()])
    elif w.lower() in seen: print('DUP',w)
    seen.add(w.lower())
