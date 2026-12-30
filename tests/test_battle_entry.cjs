const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const game = fs.readFileSync('static/game_v8.js', 'utf8');
function fixture() {
  const state = vm.createContext({
    decks: structuredClone(require('../data/decks.json')),
    allCards: require('../data/cards.json'),
    document: {querySelectorAll: () => [], querySelector: () => null},
    showXLWConfirm: () => assert.fail('candidate filtering must be silent'),
  });
  state.window = state;
  vm.runInContext(fs.readFileSync('static/god_rules.js', 'utf8'), state);
  for (const name of ['normDeckName', 'strictSourceCards', 'xlwRandomDeckCandidates',
    'xlwMagicPointLabel', 'xlwResolveClockPrompts', 'xlwDeckError']) {
    const start = game.indexOf('function ' + name + '(');
    assert.notEqual(start, -1);
    vm.runInContext(game.slice(start, game.indexOf('\n}', start) + 2), state);
  }
  for (const prefix of ['window.xlwValidateGodDeck=', 'window.XLW_endDefenseCounter =']) {
    const start = game.indexOf(prefix);
    assert.notEqual(start, -1);
    vm.runInContext(game.slice(start, game.indexOf('\n};', start) + 3), state);
  }
  vm.runInContext(game.split('\n').find(s => s.startsWith('window.xlwSpellMana =')), state);
  return state;
}

test('random AI uses only eligible main decks, including the legal goat preset', () => {
  const g = fixture();
  const goats = g.xlwRandomDeckCandidates('山羊族');
  assert.ok(goats.includes('山羊族_抽牌'));
  for (const key of g.xlwRandomDeckCandidates('隨機')) {
    assert.ok(!key.endsWith('_extra'));
    const cards = g.strictSourceCards(key);
    assert.equal(cards.length, 20);
    assert.ok(g.XLWGodRules.count(cards) <= 1);
    assert.ok(cards.reduce((sum,c) => sum + (c.mana ?? 0), 0) <= 15);
  }
  // Both copies count, even if the raw faction pool was removed.
  const ids = g.decks['山羊族_抽牌'].slice();
  ids.splice(0, 2, 'SR-ART-0059', 'ASSR-ART-0059');
  g.decks = {'山羊族_異圖重複': ids, '山羊族_預設牌組': []};
  assert.equal(g.xlwRandomDeckCandidates('山羊族').length, 0);
  assert.equal(g.xlwRandomDeckCandidates('隨機').length, 0);
});

test('printed spell values include zero and omit unprinted or invalid mana', () => {
  const g = fixture();
  for (const card of g.allCards.filter(c => c.type === 'magic' && c.mana != null)) {
    assert.equal(g.xlwMagicPointLabel(card), '法力 ' + card.mana);
  }
  for (const card of [{}, {mana:''}, {mana:'-'}, {mana:0, _xlwNoManaValue:true}]) {
    assert.equal(g.xlwMagicPointLabel(card), '');
  }
  assert.equal(g.xlwMagicPointLabel({cost:0}), '法力 0');
});

for (const manualFirst of [true,false]) {
  test('defense timer and button share one pending choice, manual first: ' + manualFirst, () => {
    const g = fixture();
    let settled = 0;
    Object.assign(g, {
      phase:'防守階段', XLW_defenseCounterActive:true, XLW_defenseCounterResolve: () => settled++,
      xlwSpellActionPending: () => g.XLW_castSpellBusy, xlwRequireSpellCompletion: () => g.XLW_castSpellBusy,
      XLW_castSpellBusy:true
    });
    g.xlwResolveClockPrompts();
    assert.equal(settled,0);
    g.XLW_castSpellBusy = false;
    if (manualFirst) g.XLW_endDefenseCounter();
    g.xlwResolveClockPrompts();
    assert.equal(settled,1);
    g.XLW_endDefenseCounter();
    g.xlwResolveClockPrompts();
    assert.equal(settled,1);
    assert.equal(g.XLW_defenseCounterResolve,null);
  });
}
