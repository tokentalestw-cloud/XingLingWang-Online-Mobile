"""Offline smoke + synthetic pressure benchmark. Requires Playwright and Chromium.
Run from repo root with python tests/expert_browser.py [--benchmark].
Fixtures place simplified opposing units directly. Not a human win rate.
"""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import sys
import os

root = Path(__file__).resolve().parents[1]
def local(route):
    path = urlparse(route.request.url).path
    file = root / {'/':'static/index.html','/api/cards':'data/cards.json',
                   '/api/decks':'data/decks.json'}.get(path,path.lstrip('/'))
    if file.resolve().is_relative_to(root) and file.is_file():
        route.fulfill(path=file)
    else:
        route.fulfill(body='{}',content_type='application/json')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page = browser.new_page(viewport={'width':844,'height':390})
    page.route('**/*',local)
    def reset():
        page.goto('http://localhost/',wait_until='domcontentloaded')
        page.wait_for_function('allCards.length>1000',polling=10)
    reset()
    cases = page.evaluate((root/'tests/expert_chain.js').read_text())
    assert len(cases)==19
    print('Passed counter chains and Call Game checks')
    if '--benchmark' in sys.argv:
        scenario = (root/'tests/expert_pressure.js').read_text()
        for pressure in [0,1]:
            wins = 0
            for index in range(56):
                reset()
                result = page.evaluate(scenario,[index%28,(index//28+index)%6,pressure])
                assert result[0] in ('VICTORY','DEFEAT'), (index,result)
                wins += result[0]=='DEFEAT'  # results are relative to the human
            print('pressure',pressure,'AI wins',wins,'of 56')
    browser.close()
