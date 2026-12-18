"""Offline browser crossover test. Run python training/browser.py model.json worker_index workers."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import sys
import os

root = Path(__file__).resolve().parents[1]
fast=(root/'static/game_v8.js').read_text().replace('const sleep = (ms) => new Promise(r => setTimeout(r, ms));','const sleep = async () => {};')
def local(route):
    path = urlparse(route.request.url).path
    if path=='/static/game_v8.js':
        return route.fulfill(body=fast,content_type='application/javascript')
    file = root / {'/':'static/index.html','/api/cards':'data/cards.json',
                   '/api/decks':'data/decks.json'}.get(path,path.lstrip('/'))
    if file.resolve().is_relative_to(root) and file.is_file():
        route.fulfill(path=file)
    else:
        route.fulfill(body='{}',content_type='application/json')

import json
model=json.loads(Path(sys.argv[1]).read_text())
races=list(model['policies'])
duel=(root/'training/duel.js').read_text()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page=None
    errors=[]
    def fresh():
        page=browser.new_page()
        page.route('**/*',local)
        page.on('pageerror',lambda e:errors.append(str(e)[:150]))
        page.on('console',lambda m:errors.append(m.text[:120]) if m.type=='error' else None)
        page.on('dialog',lambda d:d.dismiss())
        return page
    for k in range(int(sys.argv[2]),len(races)**2,int(sys.argv[3])):
        i,j=divmod(k,len(races))
        for seat in (0,1):
            if os.getenv('ONLY') and str(k) not in os.environ['ONLY'].split(','):continue
            if page is None or seat==0 and k//int(sys.argv[3])%6==0:
                if page:page.close()
                page=fresh()
            page.goto('http://localhost/',wait_until='domcontentloaded')
            page.wait_for_function('allCards.length>1000',polling=10)
            errors.clear()
            pair=[races[i],races[j]]
            weights=[model['policies'][pair[0]],[0]*8]
            if seat:
                pair.reverse()
                weights.reverse()
            args=dict(races=pair,seed=970003+k,weights=weights)
            try:
                outcome=page.evaluate('async (args, timeout=setTimeout)=>Promise.race([('+duel+')(args),new Promise(r=>timeout(()=>r([-1,0]),6500))])',args)
                print(json.dumps([k,seat,*outcome,errors[:2]],ensure_ascii=False),flush=True)
            except Exception as e: print(json.dumps([k,seat,-1,0,str(e)[:180]]),flush=True)
    browser.close()
