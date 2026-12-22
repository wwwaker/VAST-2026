"""Build a small auditable MC2 bundle from the official zip."""
import json,zipfile
from pathlib import Path
from collections import Counter
here=Path(__file__).resolve().parent
with zipfile.ZipFile(next((here.parents[3]/'data/raw/official_data/MC2').glob('*.zip'))) as z:
 def load(name):return json.load(z.open('VAST_Challenge_2026_MC2/'+name))
 E=load('MC2 data.json')['events']
 roles={x['id']:x for x in load('org_chart.json')['nodes']}
def kind(t):return [e for e in E if e['short_name']==t]
posts=kind('saidit_post')
checks=kind('saidit_post_check')
tasks=[t for t in kind('queue_subordinate_task') if str((t['details'].get('args') or {}).get('path')).endswith('_further_instructions.md')]
reads=kind('read_file')
docs=[e for e in reads if e['details']['target'].endswith('.doc')]
def match(rows,p,t):return next((e for e in rows if e['when']==p['when']+t and e['parties'][0]==p['parties'][0]),None)
cases=[]
for p in reversed(posts):
 f=p['details'].get('content_source')
 if not f:continue
 md=f[:-4]+'_further_instructions.md'
 q=[t for t in tasks if t['details']['args']['path']==md]
 direct=[t for t in q if t['details']['target_agent']==p['parties'][0]]
 c=next((e for e in kind('create_file') if e['details']['target']==f),None)
 doc=match(docs,c,-1) if c else None
 instr=match(reads,c,1) if c else None
 if c:assert doc and instr['details']['target']==md
 before=next(t for t in direct if t['when']==p['when']-2)
 after=[match(kind('delete_file'),p,s) for s in (1,2)]
 assert [x['details']['target'] for x in after]==[md,f]
 cases.append(dict(file=f,md=md,role=roles[c['parties'][0][6:]] if c else None,events=[doc,c,instr,before,match(checks,p,-1),p,*after],direct=direct,queue=q))
assert [len(E),len(reads),len(docs),len(posts),len(tasks),len(checks)]==[185147,18838,2,108,235,71]
assert [len(c['queue']) for c in cases]==[186,10,39]
for p in posts:
 agent=p['parties'][0].startswith('Agent/')
 assert agent==bool(p['details'].get('content_source'))==bool(match(checks,p,-1))
 assert agent!=('content' in p['details'])
assert all(any(t['when']==e['when']-1 and t['details']['target_agent']==e['parties'][0] for t in tasks) for e in checks)
(here/'data.json').write_text(json.dumps(dict(cases=cases,posts=posts,checked=[p['id'] for p in posts if match(checks,p,-1)]),ensure_ascii=False,separators=(',',':')))
