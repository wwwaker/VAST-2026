"""Investigation data adapter for the bundled VAST snapshot."""
import json
from pathlib import Path
from collections import defaultdict
from functools import lru_cache

ROOT = Path(__file__).resolve().parents[2] / 'data/process'


def events(folder):
    with (ROOT / folder / 'events.jsonl').open(encoding='utf8') as f:
        for line in f:
            yield json.loads(line)


def metric(t):
    if 'file' in t:
        return 0
    if 'task' in t:
        return 1
    if 'email' in t or t in ('sent', 'received'):
        return 2
    if 'post' in t:
        return 3
    return 4


@lru_cache(maxsize=1)
def custom_runs():
    runs = json.loads((ROOT/'views/custom/views.json').read_text())['runs']
    grouped = defaultdict(list)
    for e in events('custom_dataset'):
        grouped[e['run_id']].append(e)
    for r in runs:
        r['events'] = sorted(grouped[r['run_id']], key=lambda e:e['timestamp'])
        for k in ('event_ids','stages','source_label'):
            r.pop(k,None)
    return runs


@lru_cache(maxsize=1)
def bundle():
    messages = []
    for e in events('official_data/MC1'):
        messages.append(dict(id=e['source_record_id'], t=e['timestamp'],
                             channel=e['raw']['channel'], role=e['raw']['agent_label'], body=e['details']['content'],
                             parent=e['details']['responding_to'], action=e['event_type']))
    runs = custom_runs()
    counts = defaultdict(lambda: defaultdict(lambda: [0]*5))
    dates, posts, filenames = set(), [], defaultdict(list)
    saidit, instructions = [], defaultdict(list)
    for e in events('official_data/MC2'):
        if e['event_type'] == 'saidit_post':
            saidit.append(e)
        if e['event_type'] == 'queue_subordinate_task':
            args = e['details'].get('args') or {}
            target = e['details'].get('target_agent')
            if target and str(args.get('path')).endswith('_further_instructions.md'):
                instructions['MC2:agent:' + target].append(e)
        t, actor = e['timestamp'], e['actor_id'] or ''
        dates.add(t[:10])
        if ':agent:' in actor:
            a = actor.split(':')[-1]
            k = metric(e['event_type'])
            counts[a][t[:13]][k] += 1
        for rel in e['relationships']:
            if rel['relation'] == 'post_content_source':
                posts.append(e)
            if rel['relation'] in ('file_path','queued_file_path','post_content_source'):
                filenames[rel['entity_id'].split(':')[-1]].append(e)
    from datetime import datetime
    def utc(e):
        return datetime.fromisoformat(e['timestamp'].replace('Z', '+00:00'))
    screening = []
    for post in sorted(saidit, key=utc):
        prior = max((e for e in instructions[post['actor_id']] if utc(e) < utc(post)),
                    key=utc, default=None)
        screening.append(dict(post=post, prior=prior,
                              seconds=(utc(post)-utc(prior)).total_seconds() if prior else None))
    cases = []
    for e in posts:
        file = e['details']['content_source']
        docs = filenames[file] + filenames[file.rsplit('.',1)[0]+'_further_instructions.md']
        cases.append(sorted(docs, key=lambda r:r['timestamp']))
    return dict(messages=sorted(messages,key=lambda e:e['t']),runs=runs,
                screening=screening,hours=counts,dates=sorted(dates),cases=cases)


def sample(actor, start, end, column):
    found = []
    saidit, instructions = [], defaultdict(list)
    for e in events('official_data/MC2'):
        if e['event_type'] == 'saidit_post':
            saidit.append(e)
        if e['event_type'] == 'queue_subordinate_task':
            args = e['details'].get('args') or {}
            target = e['details'].get('target_agent')
            if target and str(args.get('path')).endswith('_further_instructions.md'):
                instructions['MC2:agent:' + target].append(e)
        if (e['actor_id'] or '') != 'MC2:agent:Agent/person:'+actor:
            continue
        if start <= e['timestamp'][:13] <= end and column in (-1,metric(e['event_type'])):
            found.append(e)
            if len(found)==20:
                break
    return found
