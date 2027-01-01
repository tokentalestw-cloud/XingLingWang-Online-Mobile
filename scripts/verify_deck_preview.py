"""Run against a local server with Playwright and Chromium. Uses the stock decks."""
import argparse
import shutil
from playwright.sync_api import sync_playwright


def verify(page):
    page.wait_for_function('typeof newGame === "function" && allCards.length && deckSelect.value')
    page.tap('#xlwWelcomeAiBtn')
    page.wait_for_selector('#prepSelfFaction')
    before = page.evaluate('JSON.stringify(decks)')
    page.tap('#prepSelfArt')
    assert '種族宣言卡' in page.inner_text('#inspectName')
    page.tap('#prepInspect button')

    for side, race, key in [('Self','藝術品','藝術品_始皇帝'), ('Enemy','喵喵賊','喵喵賊_黑喵組')]:
        page.tap(f'#prep{side}Faction')
        page.fill('#prepSearch', race)
        page.tap(f'[data-faction="{race}"]')
        page.tap(f'[data-deck-key="{key}"]')
        for pile, source in [('main', 'strictSourceCards'), ('extra', 'xlwInitExtraDeck')]:
            page.tap(f'[data-pile="{pile}"]')
            expected = page.evaluate(f'key => {source}(key).map(c => c.name)', key)
            assert page.locator('.prep-print span').all_text_contents() == expected
            assert page.locator('.prep-print').evaluate_all('''buttons =>
              buttons.every(b => b.querySelector('span').getBoundingClientRect().bottom
                  <= b.getBoundingClientRect().bottom + 1)''')
            page.locator('.prep-print').first.tap()
            assert page.inner_text('#inspectName') == expected[0]
            page.tap('#prepInspect button')
        page.tap('#prepUseDeck')
        page.tap(f'#prep{side}Art')
        assert race in page.inner_text('#inspectName')
        page.tap('#prepInspect button')

    page.tap('#prepSelfDeck')
    page.tap('[data-deck-key="藝術品_藝術品預組"]')
    page.keyboard.press('Escape')
    assert page.input_value('#modalDeckSelect') == '藝術品_始皇帝'
    page.tap('[data-difficulty="expert"]')
    page.tap('#prepEnemyFaction')
    page.tap('[data-faction="植物園"]')
    assert page.locator('.prep-print').count() > 0
    page.tap('#prepUseDeck')
    page.tap('#prepEnemyArt')
    assert '植物園代表卡' in page.inner_text('.inspect-text')
    page.tap('#prepInspect button')
    page.tap('[data-difficulty="normal"]')
    assert page.input_value('#modalAiDeckSelect') == '喵喵賊_黑喵組'
    assert page.evaluate('JSON.stringify(decks)') == before
    page.tap('#prebattleConfirmBtn')
    page.wait_for_selector('.xlw-order-card:enabled')
    assert page.input_value('#deckSelect') == '藝術品_始皇帝'
    assert page.evaluate('XLW_ENEMY.deckName') == '喵喵賊_黑喵組'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://127.0.0.1:3002/')
    url = parser.parse_args().url
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        page = browser.new_page(viewport={'width': 667, 'height': 375}, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://fonts.**/*', lambda route: route.fulfill(body='', content_type='text/css'))
        page.route('**/api/battle-traces**', lambda route: route.fulfill(status=204))
        page.goto(url, wait_until='domcontentloaded')
        verify(page)
        assert not errors, errors
        print('PASS deck selection, preview, inspection, unchanged deck contents and start')
        browser.close()
