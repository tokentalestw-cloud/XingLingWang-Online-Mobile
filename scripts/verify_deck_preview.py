"""Run against a local server with Playwright and Chromium. Uses the stock decks."""
import argparse
import shutil
from playwright.sync_api import sync_playwright


def verify(page):
    page.wait_for_function('typeof newGame === "function" && allCards.length && deckSelect.value')
    page.tap('#xlwWelcomeAiBtn')
    page.wait_for_selector('#selfDeckInfo:enabled')
    assert page.is_disabled('#aiDeckInfo')
    before = page.evaluate('JSON.stringify(decks)')
    page.select_option('#modalFactionSelect', '獸人')
    page.wait_for_function('modalDeckSelect.value === "獸人_獸人預組"')
    page.select_option('#modalFactionSelect', '藝術品')
    page.select_option('#modalDeckSelect', '藝術品_始皇帝')
    page.select_option('#modalAiFactionSelect', '喵喵賊')
    page.select_option('#modalAiDeckSelect', '喵喵賊_黑喵組')
    for side, key in [('self', '藝術品_始皇帝'), ('ai', '喵喵賊_黑喵組')]:
        page.tap(f'#{side}DeckInfo')
        assert key in page.inner_text('#deckPreviewTitle')
        for pile, source in [('main', 'strictSourceCards'), ('extra', 'xlwInitExtraDeck')]:
            page.tap(f'#deckPreview [data-pile="{pile}"]')
            expected = page.evaluate(f'key => {source}(key).map(c => c.name)', key)
            assert page.locator('.preview-list span').all_text_contents() == expected
            assert page.locator('.preview-list button').evaluate_all('''buttons =>
              buttons.every(b => b.querySelector('span').getBoundingClientRect().bottom
                  <= b.getBoundingClientRect().bottom + 1)''')
            page.locator('.preview-list button').first.tap()
            assert page.inner_text('.preview-detail h3') == expected[0]
            page.tap('#deckPreview [data-back]')
        page.keyboard.press('Escape')
        page.wait_for_selector('#deckPreview', state='hidden')
    page.select_option('#aiDifficulty', 'expert')
    assert page.is_hidden('#aiDeckInfo') and page.is_visible('#expertRace')
    page.select_option('#aiDifficulty', 'normal')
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
