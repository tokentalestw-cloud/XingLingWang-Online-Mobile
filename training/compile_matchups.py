"""Compile disjoint JSONL shards from matchups.cjs into the shared game/simulator policy."""
from pathlib import Path
import sys,json
rows=[json.loads(l) for f in sys.argv[1:] for l in open(f)]
assert len(rows)==len({(x['r'],x['opp']) for x in rows})==361
table={}
for x in sorted(rows,key=lambda a:(a['r'],a['opp'])):
    if x['apply']:
        table.setdefault(x['r'],{})[x['opp']]=[x['winner']['id'],x['winner']['variant']]
print(sum(x['games'] for x in rows),sum(x['apply'] for x in rows))
Path('static/expert_matchups.js').write_text('window.XLWMatchups='+json.dumps(table,ensure_ascii=False,separators=(',',':'))+';\n')
