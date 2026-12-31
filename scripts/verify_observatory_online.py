"""Exercise the room, turn order, mulligan, recovery and draw in two local browsers.

Start the ASGI app locally and run with --out <screenshots>. Uses Playwright for
Python and a local Chromium binary or the Playwright-provided one.
"""
import argparse
from pathlib import Path
import shutil
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def open_page(browser, url, phone, errors, database):
    who = 'guest' if phone else 'host'
    viewport = dict(width=844, height=390) if phone else dict(width=1366, height=768)
    page = browser.new_page(viewport=viewport, has_touch=phone, is_mobile=phone,
                            reduced_motion='reduce' if phone else 'no-preference')
    page.set_default_timeout(20000)
    page.on('pageerror', lambda e: errors.append((who, str(e)[:200])))
    page.on('console', lambda m: errors.append((who, m.text[:200])) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append((who, r.status, r.url[:120]))
            if r.status >= 400 else None)
    page.add_init_script("""addEventListener('unhandledrejection', e => console.error(String(e.reason)))""")
    # CI has no remote fonts or battle trace store. Keep both game sockets live.
    page.route('https://**/*', lambda r: r.fulfill(status=200, body='', content_type='text/css'))
    if not database:
        page.route('**/api/battle-traces**', lambda r: r.fulfill(status=204))
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('typeof newGame==="function" && allCards.length>100 && deckSelect.value')
    press(page, '#xlwWelcomeMultiBtn')
    return page


def press(page, selector):
    button = page.locator(selector).first
    if page.viewport_size['width'] < 1000:
        button.tap()
    else:
        button.click()


def shot(page, path):
    page.screenshot(path=path.with_suffix('.png'))


def state(page):
    return page.evaluate("""() => ({
        turn, phase, isMyTurn, player_role, mine: hand.length, deck: deck.length,
        theirs: window.XLW_ENEMY?.hand?.length, ready: window.XLW_sync?.ready,
        order: window.XLWTurnOrder?.snapshot()?.stage, changed: selectedMulliganIndexes.size,
        overlays: Array.from(document.querySelectorAll('.sky-screen'))
          .filter(e=>e.getClientRects().length).map(e=>e.id)
    })""")


def play(host, guest, out):
    press(host, '#lobbyActions section button')
    host.wait_for_function('ws?.readyState === WebSocket.OPEN && window.XLW_sync?.ready')
    room = host.inner_text('#lobbyStatusText strong')
    assert room.isdigit()
    shot(host, out / 'room')
    guest.fill('#lobbyRoomIdInput', room)
    press(guest, '#lobbyActions form button')
    for page in (host, guest):
        page.wait_for_selector('#prebattleConfirmBtn')
    print('Room joined by desktop & touch browser')
    shot(guest, out / 'guest-prep')
    press(host, '#prebattleConfirmBtn')
    host.wait_for_selector('.obs-loading[data-sky-dialog]')
    shot(host, out / 'waiting')
    press(guest, '#prebattleConfirmBtn')
    host.wait_for_selector('.xlw-order-card:enabled')
    guest.wait_for_selector('.xlw-order-card:disabled')
    assert not host.locator('.obs-loading').count()
    assert guest.locator('.xlw-order-card:enabled').count() == 0
    press(host, '.xlw-order-card:enabled')
    host.wait_for_function('XLWTurnOrder.snapshot()?.winner')
    guest.wait_for_function('XLWTurnOrder.snapshot()?.winner')
    winner = host.evaluate('XLWTurnOrder.snapshot().winner')
    assert winner == guest.evaluate('XLWTurnOrder.snapshot().winner')
    first, second = (host, guest) if winner == 'player1' else (guest, host)
    press(first, '#xlwOrderActions .xlw-order-choice')
    print('Order agreed', winner)
    for page, count in ((host, 1), (guest, 4)):
        page.wait_for_selector('#xlwOpeningHand .opening-card')
        assert page.evaluate("""() => {
            const tiles = Array.from(document.querySelectorAll('#xlwOpeningHand .opening-face img'));
            return tiles.length === 4 && hand.length === 4 && tiles.every((image,i) => image.alt === hand[i].name)
        }"""), 'Only the four local card faces should appear'
        for i in range(count):
            press(page, f'.opening-card[data-index="{i}"]')
        assert page.evaluate('selectedMulliganIndexes.size') == count
        shot(page, out / f'mulligan-{count}')
    press(host, '#stableActionMulliganConfirm')
    guest.wait_for_function('opponent_mulligan_done && mulliganActive')
    assert guest.evaluate('selectedMulliganIndexes.size === 4 && phase==="起手換牌"')
    press(guest, '#stableActionMulliganConfirm')
    first.wait_for_function('turn===1 && phase==="抽牌階段" && isMyTurn')
    second.wait_for_function('turn===1 && !mulliganActive && !isMyTurn')
    for page in (first, second):
        page.wait_for_function('hand.length===4 && deck.length===16 && XLW_ENEMY.hand.length===4')
        page.wait_for_selector('#xlwOpeningHand', state='detached')
        print('Mulligan synced', state(page))

    # Interrupt a real connection. Rejoining, replay, state restoration and the
    # next action go through the production browser and server transport.
    prior = second.evaluate("""() => {
        window.oldSocket=ws;
        ws.close();
        return [room_id, player_role, hand.map(c=>c.id), deck.map(c=>c.id)];
    }""")
    second.wait_for_function('oldSocket.readyState===WebSocket.CLOSED')
    shot(second, out / 'disconnected')
    second.wait_for_function("""ws !== oldSocket && ws.readyState===WebSocket.OPEN &&
        XLW_sync.ready && !window.XLW_reconnectingWaitSync && !isReconnecting""")
    assert prior == second.evaluate('[room_id, player_role, hand.map(c=>c.id), deck.map(c=>c.id)]')
    assert second.evaluate('!isMyTurn && turn===1 && !mulliganActive')
    print('Socket restored with same role, hand and deck', state(second))
    press(first, '#playerDeck')
    first.wait_for_function('turn===1 && hand.length===6 && phase==="召喚階段"')
    second.wait_for_function('turn===1 && XLW_ENEMY.hand.length===6 && !isMyTurn')
    for name, page in (('active', first), ('passive', second)):
        print('Draw after recovery', state(page))
        shot(page, out / name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://127.0.0.1:3000')
    parser.add_argument('--out', type=Path, default=Path('online-output'))
    parser.add_argument('--database', action='store_true')
    args = parser.parse_args()
    if urlsplit(args.url).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('Use a local test server')
    args.out.mkdir(parents=True, exist_ok=True)
    errors = []
    pages = []
    with sync_playwright() as pw:
        browsers = [pw.chromium.launch(executable_path=shutil.which('chromium')) for _ in range(2)]
        try:
            for phone, browser in enumerate(browsers):
                pages.append(open_page(browser, args.url, bool(phone), errors, args.database))
            play(*pages, args.out)
            assert not errors, errors[:8]
        except Exception:
            print('Browser errors', errors[:8])
            for i, page in enumerate(pages):
                print('Last screen', i, state(page))
                shot(page, args.out / f'failed-{i}')
            raise
        finally:
            for browser in browsers:
                browser.close()
    print('PASS')


if __name__ == '__main__':
    main()
