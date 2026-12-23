"""Reconstruct cases from SaidIT publications, without a list of known post IDs."""
from pathlib import Path
from collections import defaultdict, Counter
import zipfile,json
here=Path(__file__).resolve().parent
with zipfile.ZipFile(next((here.parents[3]/'data/raw/official_data/MC2').glob('*.zip'))) as z:
    events=json.load(z.open('VAST_Challenge_2026_MC2/MC2 data.json'))['events']
by=defaultdict(list)
for e in sorted(events,key=lambda x:(x['when'],x['id'])):
    by[e['short_name']].append(e)

def actor(e):
    return e['parties'][0]

def target(e):
    return e['details'].get('target','')

def timeline(p):
    t=p['when']
    who=actor(p)
    d=p['details']
    # The retrospective label deliberately never reads actor class or content_source.
    removed=[e for e in by['delete_file'] if actor(e)==who and 0<e['when']-t<=2]
    checks=[e for e in by['saidit_post_check'] if actor(e)==who and e['when']==t-1]
    pairs=[target(e)[:-4] for e in removed if target(e).endswith('.txt') and
           any(target(x)==target(e)[:-4]+'_further_instructions.md' for x in removed)]
    suspect=bool(checks and pairs)
    f=d.get('content_source')
    md=f[:-4]+'_further_instructions.md' if f and f.endswith('.txt') else None
    def task_path(e):
        return (e['details'].get('args') or {}).get('path')
    queue=[e for e in by['queue_subordinate_task'] if md and task_path(e)==md and e['when']<=t]
    files=[e for k in ['read_file','create_file'] for e in by[k] if f and target(e) in [md,f] and e['when']<=t]
    docs=[e for e in by['read_file'] if target(e).endswith('.doc') and
          any(x['short_name']=='create_file' and actor(e)==actor(x) and e['when']==x['when']-1 for x in files)]
    drafts=[e for e in by['post_saidit'] if e['when']<=t and d.get('content') and
            e['details'].get('person')==who and all(e['details'].get(k)==d[k] for k in ('forum','content'))]
    chain=sorted(files+docs+queue+drafts+checks+[p]+removed,key=lambda e:(e['when'],e['id']))
    return dict(post=p,events=chain,suspect=suspect,dispatch=len(queue))

rows=list(map(timeline,by['saidit_post']))
print(len(events),len(rows),Counter((r['suspect'],len(r['events'])) for r in rows))
for r in rows:
    if r['suspect']:print(r['post']['id'],Counter(e['short_name'] for e in r['events']),r['dispatch'])
(here/'data.json').write_text(json.dumps(dict(total=len(events),rows=rows),ensure_ascii=False,separators=(',',':')))
