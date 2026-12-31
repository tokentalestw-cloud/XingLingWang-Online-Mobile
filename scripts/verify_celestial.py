"""Playwright layout sweep against a running local server. Browser fixtures never enter online rooms."""
import argparse
from pathlib import Path
import json
import shutil
from playwright.sync_api import sync_playwright

DESKTOP = [(1366,768),(1920,1080),(1536,864),(1280,720),(1363,936)]
MOBILE = [(844,390),(667,375),(852,393),(932,430),(812,375),(430,932),(393,852),(390,844)]
# Enter a real single-player match first. Replace only local state for the dense layout cases.
FIXTURE = """count=>{
  window.initial ||= hand.slice();
  window.XLWBFeedback.resetScores();
  turn=count===4 ? 0 : 5;
  mulliganActive = count===4;
  isMyTurn=true;
  phase=mulliganActive?'起手換牌':'召喚階段';
  window.XLW_playerNeedsToDraw=false;
  const units=allCards.filter(c=>c.image && c.type==='unit' && c.faction==='藝術品');
  hand.splice(0,hand.length,...[...initial,...units].slice(0,count));
  let i=0;
  for(const row of ['enemy_back','enemy_front','player_front','player_back']){
    for(let j=0;j<5;j++) field[row][j]=count!==10 ? null : {
      card:structuredClone(units[i++]),tapped:i===4,attacking:i===8,
      equipments:[],summonedTurn:0
    };
  }
  if (count===10) field.enemy_front[2].target={zone:'player_front',idx:2};
  render();
}"""
MEASURE = """()=>{
 const all=sel=>Array.from(document.querySelectorAll(sel)).filter(el=>el.getClientRects().length && getComputedStyle(el).visibility!=='hidden');
 if(document.querySelector('#xlwOpeningHand')){
   const cards=all('.opening-card');
   const faulty=cards.filter(e=>{
     const r=e.getBoundingClientRect();
     return !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   });
   return {faults:faulty.map(e=>['hit',e.dataset.index]),hand:cards.length,slots:all('.slot').length,units:0};
 }
 const pieces=all('.slot,.battle-cell,.zone,#hand>.card,.score-badge-card,#phaseDisplayPanelHard,#stableActionPanel button,#xlwFixedTopRightActionBar,#hudNotices>div');
 const name=el=>el.id||(el.dataset.zone ? el.dataset.zone+el.dataset.index : el.className);
 const faults=[];
 const boxes=pieces.map(el=>el.getBoundingClientRect());
 for(const [i,a] of boxes.entries()){
   if(a.left < -1 || a.top < -1 || a.right>innerWidth+1 || a.bottom>innerHeight+1) faults.push(['bounds',name(pieces[i])]);
   if (pieces[i].matches('#stableActionPanel button') && (a.width<43.9||a.height<43.9) && navigator.maxTouchPoints) faults.push(['target',name(pieces[i])]);
   for(let j=0;j<i;j++){
     const b=boxes[j];
     const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left);
     const dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
     // A rotated fan has overlapping bounding boxes, check its caption separately.
     if(dx>1 && dy>1 && !(pieces[i].matches('#hand>.card') && pieces[j].matches('#hand>.card')))
       faults.push(['overlap',name(pieces[i]),name(pieces[j]),Math.round(dx),Math.round(dy)]);
   }
 }
 for (const el of all('.hand-caption,.hand-caption strong,.hand-caption span,.stable-action-btn,.score-badge-card')) {
   if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1) faults.push(['text',el.textContent.trim().slice(0,24)]);
 }
 for(const el of all('#hand>.card,.slot')) {
   const r=el.getBoundingClientRect();
   if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))faults.push(['hit',el.dataset.handIndex??name(el)]);
 }
 return {scale:document.documentElement.style.getPropertyValue('--xlw-field-scale'),faults,
  hand:all('#hand>.card').length,units:all('.slot .unit-card').length,slots:all('.slot').length};
}"""

def enter(browser, touch, size, url, errors):
    page=browser.new_page(viewport=dict(zip(('width','height'),size)),has_touch=touch,is_mobile=touch,reduced_motion='reduce')
    page.set_default_timeout(60000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('https://**/*',lambda r:r.abort())
    page.route('**/api/battle-traces**',lambda r:r.fulfill(status=204))
    page.goto(url,wait_until='domcontentloaded')
    page.click('#xlwWelcomeAiBtn')
    page.click('#prepEnemyFaction')
    page.click('[data-faction="獸人"]')
    page.click('[data-deck-key="獸人_獸人預組"]')
    page.click('#prebattleConfirmBtn')
    page.locator('.xlw-order-card:enabled').first.click()
    decision=page.locator('#xlwOrderActions .xlw-order-choice')
    if decision.count():
        decision.first.click()
    page.wait_for_selector('#xlwOpeningHand .opening-card')
    page.wait_for_selector('#hand .card',state='attached')
    page.wait_for_timeout(700)
    return page

def settle(page):
    page.evaluate("""async()=>{
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll('#hand img,.unit-card img')].map(x=>x.decode().catch(()=>{})));
        for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
    }""")

def sweep(browser, args):
    results={}
    errors=[]
    for touch,sizes in [(True,MOBILE),(False,DESKTOP)]:
        p=enter(browser,touch,sizes[0],args.url,errors)
        for w,h in sizes[:2 if args.quick else None]:
            p.set_viewport_size({'width':w,'height':h})
            counts = [4, 6, 10]
            if args.fan and (w,h)==sizes[0]:
                counts.extend([1, 2, 3, 5, 7, 8, 9])
            for count in counts:
                if count!=4 or (w,h)!=sizes[0]:
                    p.evaluate(FIXTURE,count)
                settle(p)
                tag=f'{w}x{h}-{count}'
                result=p.evaluate(MEASURE)
                if result['hand']!=count or result['slots']!=20 or (count==10 and result['units']!=20):
                    result['faults'].append('count')
                results[tag]=result
                print(tag,result,flush=True)
                p.screenshot(path=args.out/(tag+'.png'),timeout=60000)
                if args.fan and count == 10 and not touch:
                    for idx in (0, 1, 4, 8, 9):
                        p.locator('#hand>.card').nth(idx).hover()
                        settle(p)
                        faults = p.evaluate(MEASURE)['faults']
                        if faults:
                            result['faults'].append(['hover', idx, faults])
                        if idx == 1 and (w,h)==sizes[0]:
                            p.screenshot(path=args.out/'hover.png')
                    p.mouse.move(1, 1)
        p.close()
    (args.out/'layout.json').write_text(json.dumps(dict(results=results,errors=errors),ensure_ascii=False,indent=2))
    return bool(errors or any(r['faults'] for r in results.values()))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--url',default='http://127.0.0.1:3000')
    parser.add_argument('--out',type=Path,default=Path('scratch/celestial'))
    parser.add_argument('--quick',action='store_true')
    parser.add_argument('--fan',action='store_true',help='Also check 1–10 cards and desktop hover')
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=shutil.which('chromium'))
        failed=sweep(browser,args)
        browser.close()
        raise SystemExit(int(failed))
