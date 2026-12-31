"""Playwright acceptance checks against a *local* uvicorn instance only.
python scripts/verify_observatory.py --suite matrix --out /tmp/observatory
Use --database for a local test database with the battle-traces API configured.
"""
import argparse
import json
import shutil
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

DESKTOP = [(1920,1080),(1536,864),(1280,720),(1366,768)]
MOBILE = [(956,440),(932,430),(874,402),(852,393),(812,375),(667,375),
          (440,956),(430,932),(402,874),(393,852),(375,812),(390,844),(844,390)]

# Scrolling grids are tested through their controls. Only pinned buttons and
# active cards must fit entirely in the viewport at the same time.
CHECK = """sel => {
  const all = [...document.querySelectorAll(sel)].filter(el=>el.getClientRects().length);
  if (!all.length) return ['empty'];
  return all.flatMap(el=>{
    const b=el.getBoundingClientRect();
    const hit=document.elementFromPoint(b.left+b.width/2, b.top+b.height/2);
    let why=[];
    if(b.left<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5)why.push('outside viewport');
    if(b.width<43.9||b.height<43.9)why.push('under 44px');
    if(!el.contains(hit))why.push('covered by '+(hit?.id||hit?.className));
    return why.length?[[el.id||el.className,...why,...[b.x,b.y,b.width,b.height].map(Math.round)]]:[];
  })
}"""


def visit(browser, mobile=True, motion='reduce'):
    page=browser.new_page(viewport={'width':844 if mobile else 1366,'height':390 if mobile else 768},
                          has_touch=mobile,is_mobile=mobile,reduced_motion=motion)
    page.set_default_timeout(30000)
    page.on('pageerror',lambda e: errors.append('JS '+str(e)[:200]))
    page.on('console',lambda m: errors.append('console '+m.text[:180]) if m.type=='error' else None)
    page.on('response',lambda r: errors.append(f'{r.status} {r.url[:160]}') if r.status>=400 else None)
    page.add_init_script("addEventListener('unhandledrejection',e=>console.error('unhandledrejection',e.reason))")
    page.route('https://**/*',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    if not args.database:
        page.route('**/api/battle-traces**',lambda r:r.fulfill(status=204))
    page.goto(args.url,wait_until='domcontentloaded')
    ready(page)
    return page


def ready(page):
    page.wait_for_function('typeof newGame==="function" && allCards.length>100 && document.querySelector("#deckSelect").value')
    page.wait_for_selector('.obs-loading',state='hidden')


def save(p, name):
    p.screenshot(path=args.out/(name+'.jpg'),type='jpeg',quality=91)


def matrix(browser, mobile):
    p=visit(browser,mobile)
    sizes=MOBILE if mobile else DESKTOP
    def hit(selector):
        loc=p.locator(selector).first
        loc.tap() if mobile else loc.click()
    def check(stage, selector):
        p.wait_for_selector(selector)
        for w,h in sizes:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_function("""() => {
                const portrait = innerWidth<innerHeight && (navigator.maxTouchPoints>0||innerWidth<=600)
                return document.documentElement.classList.contains('xlw-force-landscape') === portrait &&
                       document.documentElement.style.getPropertyValue('--xlw-ui-width') === (portrait?innerHeight:innerWidth)+'px'
            }""")
            p.evaluate("new Promise(r => requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
            issues=p.evaluate(CHECK, selector)
            if issues:
                errors.append([stage,w,issues])
            checks.append(dict(screen=stage,width=w,height=h,touch=mobile,issues=issues))
            if args.all_images or w in (1366,844,390,667) or issues:
                # Wait for visible artwork only. Offscreen print grids stay lazy.
                p.evaluate("""async () => {
                    const images = document.querySelectorAll(
                        '.prep-scroll img, .home-world img, .prep-stage img, .opening-card img'
                    );
                    const visible = [...images].filter(img => {
                        const r=img.getBoundingClientRect(), area=img.closest('.prep-scroll')?.getBoundingClientRect();
                        return r.width && r.height && r.bottom > (area?.top ?? 0) &&
                            r.top < (area?.bottom ?? innerHeight);
                    });
                    // A completed request can still be waiting for async decoding.
                    await Promise.all(visible.map(img => img.decode()));
                }""")
                p.wait_for_timeout(160)
                save(p,f'{stage}-{w}')
        print(stage,len(sizes),'viewports',len(errors),'errors so far',flush=True)
    check('home','.home-key,#homeSettings')
    hit('#xlwWelcomeAiBtn')
    check('prepare','#prepSelfFaction,#prepEnemyFaction,#prepSelfDeck,#prepSelfPreview,#prepEnemyDeck,#prepDifficulty button,#prepBack,#prebattleConfirmBtn')
    hit('#prepSelfFaction')
    check('factions','#prepClose,#prepSearch,.prep-tools button,.prep-dialog-head button')
    p.fill('#prepSearch','藝術')
    hit('[data-faction="藝術品"]')
    check('decks','#prepClose,#prepRandomDeck')
    original=p.evaluate('JSON.stringify(decks)')
    hit('[data-preview-key="藝術品_始皇帝"]')
    check('preview','#prepClose,[data-pile],#prepUseDeck')
    hit('[data-pile=extra]')
    assert p.locator('.prep-print-grid figure').count()==p.evaluate('xlwInitExtraDeck("藝術品_始皇帝").length')
    assert p.evaluate('JSON.stringify(decks)')==original
    hit('#prepUseDeck')
    assert p.input_value('#modalDeckSelect')=='藝術品_始皇帝'
    hit('#prepEnemyFaction')
    hit('[data-faction="獸人"]')
    hit('[data-deck-key="獸人_獸人預組"]')
    save(p,'versus-ready-'+str(sizes[-1][0]))
    hit('#prebattleConfirmBtn')
    check('order','.xlw-order-card:enabled')
    assert not p.locator('#xlwBattleIntro').count()
    hit('.xlw-order-card:enabled')
    if p.evaluate("XLWTurnOrder.snapshot().winner==='player1'"):
        hit('#xlwOrderActions button')
    check('opening','#stableActionMulliganConfirm,.opening-inspect,.opening-card,.opening-home,.opening-reset')
    hit('.opening-inspect')
    hit('.opening-pages button:last-child')
    check('inspect','.inspect-close,.opening-pages button')
    hit('.inspect-close')
    assert p.evaluate('selectedMulliganIndexes.size===0')
    hit('.opening-card')
    save(p,'selected-'+str(sizes[-1][0]))
    p.close()


def navigation(browser):
    p=visit(browser,True,'no-preference')
    def tap(selector):
        p.locator(selector).first.tap()
    def ok(label):
        checks.append(label)
        print('ok',label,flush=True)
    def home():
        p.wait_for_selector('#xlwWelcomeAiBtn')
        p.wait_for_selector('#prebattleConfirmBtn',state='hidden')

    tap('#homeSettings')
    p.locator('#xlwAudioSettings [data-enabled]').uncheck()
    p.locator('#xlwAudioSettings [data-volume=volume]').focus()
    p.keyboard.press('ArrowLeft')
    tap('[data-page=motion]')
    for key in ['intro','reduced','lowPower']:
        tap('[data-pref='+key+']')
    p.select_option('[data-pref=speed]','1.5')
    p.select_option('[data-pref=particles]','off')
    save(p,'settings-motion')
    tap('[data-done]')
    p.reload(wait_until='domcontentloaded')
    ready(p)
    assert p.evaluate("""()=>{
      const {intro,reduced,speed,particles,lowPower}=Observatory.settings();
      return !intro&&reduced&&lowPower&&speed===1.5&&particles==='off'&&!XLWAudio.settings.enabled&&XLWAudio.settings.volume===.64
    }""")
    ok('settings persistence, audio, low power and motion')
    p.evaluate("""()=>{
      window.menuActions=0;
      const run=window.xlwRunWelcomeAction;
      window.xlwRunWelcomeAction=(...args)=>{menuActions++;return run(...args)}
    }""")
    cdp=p.context.new_cdp_session(p)
    def sample():
        cdp.send('HeapProfiler.collectGarbage')
        data=cdp.send('Memory.getDOMCounters')
        data['heap']=cdp.send('Runtime.getHeapUsage')['usedSize']
        data['animations']=p.evaluate('document.getAnimations().length')
        return data
    samples=[]
    for n in range(1,11):
        tap('#xlwWelcomeAiBtn')
        tap('#prepSelfFaction')
        if n==1:
            p.fill('#prepSearch','獸人')
            p.keyboard.press('Enter')
            p.wait_for_selector('[data-deck-key="獸人_獸人預組"]')
            p.keyboard.press('Escape')
            p.wait_for_selector('#prepSearch')
            p.get_by_text('最近使用',exact=True).tap()
            assert p.locator('[data-faction="獸人"]').count()==1
            p.get_by_text('全部種族',exact=True).tap()
        tap('#prepClose')
        tap('#prepBack')
        home()
        assert p.evaluate('menuActions')==n
        if n in (2,5,8,10):
            samples.append(sample())
    print('DOM counters 2/5/8/10',samples,flush=True)
    assert samples[-1]['jsEventListeners']<=samples[0]['jsEventListeners']+5
    assert samples[-1]['nodes']<=samples[0]['nodes']+35
    ok('10 visits, one handler per click, search, recent, keyboard')
    tap('#homeSettings')
    tap('[data-reset]')
    p.keyboard.press('Escape')
    p.wait_for_selector('#xlwAudioSettings',state='detached')
    assert p.evaluate("Observatory.settings().intro && !Observatory.settings().reduced && XLWAudio.settings.enabled")
    ok('restore defaults, Escape')
    tap('#xlwWelcomeAiBtn')
    tap('#prepEnemyFaction')
    tap('[data-faction="山羊族"]')
    tap('[data-deck-key="山羊族"]')
    p.wait_for_selector('.prep-error-reason')
    assert '對手' in p.inner_text('#prepBrowserTitle')
    assert '山羊族' in p.inner_text('.prep-error-reason') and '神族' in p.inner_text('.prep-error-reason')
    assert p.evaluate("!xlwRandomDeckCandidates('隨機').includes('山羊族')")
    save(p,'invalid')
    p.get_by_text('重新隨機',exact=True).tap()
    assert p.input_value('#modalAiDeckSelect')=='隨機'
    ok('invalid AI rejected, random selection filtered')
    # These edge cases affect this tab only. No write request is made.
    p.evaluate("""()=>{
      const key='藝術品_'+'星辰遠征'.repeat(35);
      decks[key]=[...decks['藝術品_始皇帝']];
      window.longTestKey=key;
    }""")
    tap('#prepSelfFaction')
    tap('[data-faction="藝術品"]')
    tap('[data-deck-key^="藝術品_星辰遠征"]')
    assert p.evaluate('modalDeckSelect.value===longTestKey')
    save(p,'long-name')
    tap('#prepSelfPreview')
    assert not p.evaluate(CHECK,'#prepClose,[data-pile],.prep-dialog-actions button')
    tap('#prepClose')
    p.evaluate('for(const key of Object.keys(decks)) delete decks[key]')
    tap('#prepSelfFaction')
    tap('#prepRandomFaction')
    assert '沒有' in p.inner_text('.prep-error-reason') or '均無' in p.inner_text('.prep-error-reason')
    save(p,'empty')
    tap('#prepClose')
    tap('#prepBack')
    ok('long deck ID, empty pool and recovery')
    # Malformed successful payload exercises the image error handler without a network outage.
    p.route('**/assets/ui/factions/**',lambda r:r.fulfill(status=200,body='bad',content_type='image/webp'))
    p.reload(wait_until='domcontentloaded')
    ready(p)
    p.wait_for_function("""[...document.querySelectorAll('.home-cards img')].every(i=>i.src.endsWith('contract.svg')&&i.naturalWidth)""")
    save(p,'fallback')
    p.unroute('**/assets/ui/factions/**')
    p.reload(wait_until='domcontentloaded')
    ready(p)
    ok('missing home illustration fallback')
    for href,marker in [('deck_builder','#deckAccountPanel'),('match_history','#status')]:
        tap('.home-key[href*="'+href+'"]')
        p.wait_for_url('**/'+href+'.html*')
        p.wait_for_selector(marker,state='attached')
        save(p,href)
        p.go_back(wait_until='domcontentloaded')
        ready(p)
        ok(href)
    tap('#xlwWelcomeTutorialBtn')
    p.wait_for_selector('#xlwTutorialBox')
    save(p,'tutorial')
    tap('#xlwTutorialNextBtn')
    p.wait_for_function('XLW_Tutorial.currentStep===1')
    tap('#xlwTutorialCloseHeaderBtn')
    home()
    ok('tutorial, advance, exit')
    tap('#xlwWelcomePuzzleBtn')
    p.wait_for_selector('.stage-card-btn.enter')
    p.wait_for_timeout(300)
    save(p,'puzzles')
    tap('.stage-card-btn.enter')
    p.wait_for_selector('#xlwPuzzleModal .sky-window-foot .primary')
    save(p,'puzzle-intro')
    tap('#xlwPuzzleModal .sky-window-foot .primary')
    assert p.evaluate("XLW_isPuzzleMode&&turn===2&&phase==='召喚階段'")
    ok('puzzle stage one')
    p.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',default='http://127.0.0.1:3000/')
    parser.add_argument('--suite',choices=('matrix','desktop','mobile','navigation'),default='matrix')
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--database',action='store_true')
    parser.add_argument('--all-images',action='store_true')
    args=parser.parse_args()
    assert urlparse(args.url).hostname in ('127.0.0.1','localhost','::1')
    args.out.mkdir(parents=True,exist_ok=True)
    errors,checks=[],[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-dev-shm-usage'])
        try:
            if args.suite in ('matrix','desktop'):
                matrix(browser,False)
            if args.suite in ('matrix','mobile'):
                matrix(browser,True)
            if args.suite=='navigation':
                navigation(browser)
        except Exception:
            for ctx in browser.contexts:
                for page in ctx.pages:
                    save(page,args.suite+'-failure')
            raise
        finally:
            (args.out/(args.suite+'.json')).write_text(json.dumps(dict(checks=checks,errors=errors),ensure_ascii=False,indent=2))
            browser.close()
        assert not errors,errors[:4]
        print('PASS',args.suite,len(checks))
