import json,sys
a,b=map(int,sys.argv[1:])
for n in range(a,b+1):
    d=json.load(open(f'/home/user/english-mastery/content/base/day-{n:03}.json'))
    print(f"#{n}",'; '.join(w['w']+'='+w['ex'] for w in d['words'][5:]) if 0 else '')
    print(' D',d['dialogue']['title'],' / '.join(x[0][0]+':'+x[1] for x in d['dialogue']['lines']))
