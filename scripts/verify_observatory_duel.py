"""Real single-player touch flow, with no card, RNG, timer or AI fixtures.

Use --traces for a configured local trace database. External fonts stay offline.
Run from the repository root with a local server on port 3000.
"""
import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path
import shutil
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


# Count calls to the original functions. Keep their exact inputs and return values.
PROBE = """() => {
  const stats = window.probe = {starts:0, shuffles:0, draws:[], intros:0, openings:0};
  function count(name, notify) {
    const fn = window[name];
    window[name] = function (...args) {
      notify(...args);
      return fn.apply(this, args);
    };
  }
  count('newGame', () => stats.starts++);
  count('draw', n => stats.draws.push(n));
  count('shuffle', pile => {if (pile === deck) stats.shuffles++});
  new MutationObserver(changes=>{
    for(const change of changes) {
      for(const el of change.addedNodes) {
        if (el.id === 'xlwBattleIntro') {
          stats.intros++;
          stats.introAt = performance.now();
          // A browser automation round trip can exceed this short scene on
          // overloaded CI. Hit-test and activate the actual skip button on its first paint.
          if (stats.intros > 1) requestAnimationFrame(() => {
            const button = el.querySelector('#xlwSkipIntro');
            const r = button.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x+r.width/2, r.y+r.height/2);
            if (button.contains(hit)) {
              stats.skipped = (stats.skipped || 0) + 1;
              button.click();
            }
          });
        }
        if (el.id === 'xlwOpeningHand') stats.openings++;
      }
      for(const el of change.removedNodes) {
        if (el.id === 'xlwBattleIntro') stats.elapsed = Math.round(performance.now()-stats.introAt);
      }
    }
  }).observe(document.body,{childList:true});
}"""


def run(browser, args):
    page = browser.new_page(viewport={'width': 1366, 'height': 768},
                            has_touch=True, is_mobile=True)
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url[:120]}') if r.status >= 400 else None)
    page.on('console', lambda m: errors.append(m.text[:150]) if m.type == 'error' else None)
    page.route('https://**/*', lambda route: route.fulfill(status=200, content_type='text/css', body=''))
    traces = []
    if args.traces:
        page.on('response', lambda r: traces.append(r.status)
                if '/api/battle-traces' in r.url else None)
    else:
        page.route('**/api/battle-traces**', lambda route: route.fulfill(status=204))
    page.goto(args.url, wait_until='domcontentloaded')
    page.wait_for_function('typeof newGame==="function" && allCards.length>100 && document.querySelector("#deckSelect").value')
    page.evaluate(PROBE)

    def tap(sel):
        page.locator(sel).first.tap()

    def shot(name):
        if name in ('revealed', 'restart') or name.startswith('replace-'):
            # A PNG can otherwise capture an edge-on card on a slower runner.
            page.wait_for_function("""() => document.getAnimations().every(motion =>
              motion.playState !== 'running' || !Number.isFinite(motion.effect?.getTiming().iterations) ||
              !motion.effect?.target?.closest('.opening-stage,.covenant,.xlw-premium-confirm-overlay'))""")
        page.screenshot(path=args.out / (name + '.png'))

    def check(expr):
        page.wait_for_function('() => ' + expr)

    def order(starts, skip, resize=False):
        if not skip:
            page.wait_for_selector('#xlwBattleIntro')
            if resize:
                page.set_viewport_size({'width': 844, 'height': 390})
            assert page.evaluate('probe.intros===1')
        page.wait_for_selector('.xlw-order-card:enabled')
        stats = page.evaluate('probe')
        assert stats['starts'] == stats['intros'] == starts and stats['openings'] == starts - 1, stats
        if skip:
            assert stats.get('skipped') == starts - 1, stats
        assert page.evaluate('hand.length===0 && deck.length===20 && !mulliganActive')
        if not skip:
            assert stats['elapsed'] >= 1800, stats
            shot('order')
        tap('.xlw-order-card:enabled')
        own = page.evaluate('XLWTurnOrder.snapshot()?.winner==="player1"')
        if own:
            page.wait_for_selector('#xlwOrderActions .xlw-order-choice')
            if not (args.out / 'revealed.png').exists():
                shot('revealed')
            tap('#xlwOrderActions .xlw-order-choice')
        page.wait_for_selector('#xlwOpeningHand .opening-card')
        assert page.evaluate('mulliganActive && hand.length===4 && deck.length===16 && !selectedMulliganIndexes.size')
        assert page.locator('.opening-card').count() == 4
        assert page.evaluate('probe.openings===probe.starts && probe.draws.at(-1)===4')
        print('order', starts, 'intro ms', stats['elapsed'], 'winner', 'local' if own else 'AI',
              'first', page.evaluate('isMyTurn'), 'opponent', page.evaluate('XLW_ENEMY.deckName'))

    def exchange(n):
        page.evaluate('() => {window.kept = hand.slice(); window.next = deck.slice().reverse()}')
        for index in range(n):
            page.locator('.opening-card').nth(index).tap()
            assert page.locator('#stableActionMulliganConfirm').inner_text().strip() == f'確認替換 {index+1} 張'
        if not n:
            assert page.locator('#stableActionMulliganConfirm').inner_text().strip() == '保留全部手牌'
        shot(f'replace-{n}')
        before = page.evaluate('probe')
        tap('#stableActionMulliganConfirm')
        check('!mulliganActive && phase === "抽牌階段" && isMyTurn && turn===1')
        # Check identities and order, including that new cards come from the
        # top of the previous deck *before* any replaced cards are shuffled in.
        assert page.evaluate("""n => hand.length === 4 && deck.length === 16 &&
            [...kept.slice(n), ...next.slice(0,n)].every((c,i) => hand[i]===c) &&
            kept.slice(0,n).every(c => deck.includes(c)) && !selectedMulliganIndexes.size""", n)
        after = page.evaluate('probe')
        assert after['draws'] == before['draws'] + [n]
        assert after['shuffles'] == before['shuffles'] + 1
        page.wait_for_selector('.opening-stage', state='detached')
        print('exchange', n, 'draws', after['draws'], 'shuffles', after['shuffles'])

    def summon():
        shot('draw')
        tap('#playerDeck')
        check('phase==="召喚階段" && hand.length===6 && deck.length===14')
        index = page.evaluate("""hand.findIndex((c,i)=>c.type==='unit' && !getCardTributeCost(c) &&
               xlwCanPlayHandCard(c,i) && xlwCanSummonToZone("player_front",c))""")
        if index < 0:
            return False
        card = page.evaluate('i=>hand[i].id', index)
        page.locator('#hand .card').nth(index).tap()
        tap('.summon-btn')
        check(f'selectedHandForSummon==={index}')
        shot('summon-target')
        tap('.player-front .slot:nth-child(3)')
        page.wait_for_function('id => field.player_front[2]?.card.id===id && hand.length===5', arg=card)
        page.wait_for_timeout(800)
        shot('summoned')
        print('summoned', card)
        return True

    starts = 0
    summoned = False
    try:
        for n in (0, 1, 4):
            tap('#xlwWelcomeAiBtn')
            expert = n == 1
            tap('[data-difficulty=expert]' if expert else '[data-difficulty=normal]')
            tap('#prepEnemyFaction')
            tap('[data-faction="妖精"]' if expert else '#prepRandomFaction')
            page.evaluate("""() => {
              const submit = document.querySelector('#prebattleConfirmBtn');
              submit.addEventListener('click', () => {
                submit.click();
                window.xlwConfirmPreBattle();
              }, {once:true});
            }""")
            before = page.evaluate('probe')
            tap('#prebattleConfirmBtn')
            starts += 1
            order(starts, skip=n != 0, resize=n == 0)
            now = page.evaluate('probe')
            assert now['shuffles'] == before['shuffles'] + 1, now
            assert now['draws'] == before['draws'] + [4], now
            if expert:
                assert page.evaluate('XLW_ENEMY.expert?.race==="妖精"')
            else:
                assert page.evaluate('!XLW_ENEMY.expert && xlwRandomDeckCandidates("隨機").includes(XLW_ENEMY.deckName)')
            if not n:
                shot('opening')
                tap('.opening-inspect')
                tap('.opening-pages [aria-label="下一張"]')
                page.wait_for_function('document.querySelector(".opening-enlargement img")?.naturalWidth > 0')
                page.wait_for_timeout(250)
                shot('inspect')
                assert page.evaluate("""[...document.querySelectorAll(
                  '#xlwOpeningInspector :is(.sky-panel, img, article, button)')].every(el => {
                    const r = el.getBoundingClientRect();
                    return r.y >= 0 && r.x >= 0 && r.bottom <= innerHeight + .5 && r.right <= innerWidth + .5;
                  })""")
                tap('.inspect-close')
                assert page.evaluate('!selectedMulliganIndexes.size')
                tap('.opening-card')
                tap('.opening-card')
                assert page.evaluate('!selectedMulliganIndexes.size')
            # Use real rematches if the AI chose to play first. This lets the
            # test check the human draw phase without making AI decisions.
            for retry in range(8):
                if page.evaluate('isMyTurn') and (n != 4 or retry):
                    break
                tap('.opening-reset')
                if n == 4 and not retry:
                    shot('restart')
                tap('#xlwConfirmYes')
                starts += 1
                order(starts, skip=True)
            else:
                raise AssertionError('No player-first opening after multiple rematches')
            exchange(n)
            if not summoned:
                summoned = summon()
            tap('#xlwReturnTitleBtn')
            if page.is_visible('#xlwConfirmYes'):
                tap('#xlwConfirmYes')
            page.wait_for_selector('#xlwWelcomeAiBtn')
            assert page.evaluate('!window.XLW_gameInProgress && !document.querySelector("#xlwOpeningHand,#xlwBattleIntro")')
        assert summoned, 'No playable zero-tribute front unit in the three random draws'
        assert not errors, errors
        if args.traces:
            assert traces and all(200 <= status < 300 for status in traces), traces
            print('Local battle-traces responses', traces)
        print('PASS', page.evaluate('probe'), 'errors', errors)
        if args.frame:
            # Separate capture after all real-time assertions. On overloaded
            # runners taking a PNG can outlast the entire 1.85 s sequence.
            tap('#xlwWelcomeAiBtn')
            page.wait_for_selector('#prebattleConfirmBtn')
            now = datetime.now(timezone.utc)
            page.clock.install(time=now)
            page.clock.pause_at(now + timedelta(seconds=10))
            page.locator('#prebattleConfirmBtn').dispatch_event('click')
            page.evaluate("""async () => {
              const intro = document.getElementById('xlwBattleIntro');
              for(const motion of intro.getAnimations({subtree:true})) {
                motion.pause();
                motion.currentTime = 1340;
              }
              await Promise.all([...intro.querySelectorAll("img")].map(img => img.decode()));
            }""")
            shot('intro')
            print('Captured independent VS frame at 1340 ms')
    except Exception:
        print('FAIL', errors, page.evaluate('[probe, phase, turn, hand.length, deck.length, XLWTurnOrder.snapshot()]'))
        shot('failure')
        raise
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:3000')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--traces', '--database', action='store_true', help='Use the local trace endpoint')
    parser.add_argument('--frame', action='store_true', help='Capture an additional VS frame after testing')
    options = parser.parse_args()
    if urlsplit(options.url).hostname not in ('localhost', '127.0.0.1', '::1'):
        parser.error('Use a local test server')
    options.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            run(chromium, options)
        finally:
            chromium.close()
