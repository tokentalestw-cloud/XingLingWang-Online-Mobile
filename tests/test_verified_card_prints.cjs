const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const cards = JSON.parse(fs.readFileSync(path.join(root, 'data/cards.json'), 'utf8'));
const game = fs.readFileSync(path.join(root, 'static/game_v8.js'), 'utf8');
function card(id) {
  const matches = cards.filter(c => c.id === id);
  assert.equal(matches.length, 1, id);
  return matches[0];
}

// Pin the stats of individual prints, not every future card sharing a serial.
// Attack may be a number/string but the shield is an explicit non-numeric symbol.
const expected = [
  ['ASSR-BRV-0017-插畫', '5', 0, 1],
  ['BRV-0017', '5', 0, 1],
  ['R-BRV-0017-閃', '5', 0, 1],
  ['ASSR-SKT-0009', '5', 4, 2],
  ['SKT-0009', '5', 4, 2],
  ['PROMO-GOT-0004', '盾', 5, 1],
  ['R-GOT-0004', '盾', 5, 1],
  ['R-GOT-0004-閃', '盾', 5, 1],
  ['R-RBT-0027', '3', 0, 0],
  ['SSRS-RBT-0027', '3', 0, 0],
  ['SR-RBT-0071', '3', 3, 1],
];
for (const [id, attack, score, tribute] of expected) {
  test('verified card print: ' + id, () => {
    const c = card(id);
    assert.deepEqual([String(c.attack), c.score, c.tribute], [attack, score, tribute]);
  });
}

test('recent mechanical card corrections preserve their keywords', () => {
  for (const id of ['R-RBT-0027', 'SSRS-RBT-0027']) {
    assert.ok(card(id).keywords.includes('機械合體'));
  }
  for (const keyword of ['飛行', '機甲合體', '機械合體']) {
    assert.ok(card('SR-RBT-0071').keywords.includes(keyword));
  }
});

function extract(start, end) {
  const a = game.indexOf(start), b = game.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return game.slice(a, b);
}

function fixture() {
  const field = Object.fromEntries(['player_front','player_back','enemy_front','enemy_back']
    .map(z => [z, Array(5).fill(null)]));
  // Isolate printed values: no discounts, enchantments, fairy buffs or silence.
  const window = { XLW_ENEMY: {hand: []}, xlwIsLittleTraveler: () => false,
    isUnitSilenced: () => false };
  const ctx = vm.createContext({window, field, phase: '召喚階段', turn: 2, isMyTurn: true,
    isDessertUnit: () => false});
  vm.runInContext([
    extract('window.xlwCardHasKeyword = function(', '\n};') + '\n};',
    extract('window.XLW_isShieldUnit = function(', '\n};') + '\n};',
    extract('function xlwIsSeasonAngel(', '\nfunction '),
    extract('function getCardTributeCost(', 'function countSelectedTributesValue('),
    extract('function countSelectedTributesValue(', '\nfunction '),
    extract('function getUnitStars(', '\nfunction unitName('),
  ].join('\n'), ctx);
  return ctx;
}

test('normal tribute cost uses corrected print values for both seats', () => {
  const ctx = fixture();
  for (const [id, , , cost] of expected) {
    const c = card(id);
    for (const isPlayer of [true,false]) {
      ctx.window.XLW_ENEMY.hand = isPlayer ? [] : [c];
      assert.equal(ctx.getCardTributeCost(c), cost, id);
    }
  }
  for (const side of ['player', 'enemy']) {
    const zone = side + '_front';
    ctx.field[zone][0] = {card: card('R-RBT-0027')};
    ctx.field[zone][1] = {card: card('R-RBT-0027')};
    for (const [id, cost] of [['ASSR-SKT-0009',2], ['SR-RBT-0071',1]]) {
      const c = card(id);
      const slots = [0,1].map(idx => ({zone, idx}));
      assert.ok(ctx.countSelectedTributesValue(slots.slice(0,cost-1), c) < ctx.getCardTributeCost(c));
      assert.equal(ctx.countSelectedTributesValue(slots.slice(0,cost), c), ctx.getCardTributeCost(c));
    }
    ctx.field[zone].fill(null);
  }
});

test('all verified prints contribute correct unmodified board stars on either side', () => {
  const ctx = fixture();
  for (const [id,, score] of expected) {
    for (const zone of ['player_front', 'enemy_front']) {
      const u = {card: card(id)};
      ctx.field[zone][0] = u;
      assert.equal(ctx.getUnitStars(u, zone, 0), score, id + ' ' + zone);
      ctx.field[zone][0] = null;
    }
  }
});

test('all Magic Bronze Statue prints are interpreted as shield units', () => {
  const ctx = fixture();
  for (const id of ['PROMO-GOT-0004', 'R-GOT-0004', 'R-GOT-0004-閃']) {
    for (const zone of ['player_front','enemy_front']) {
      const u = {card: card(id)};
      ctx.field[zone][0] = u;
      assert.equal(ctx.window.XLW_isShieldUnit(u, zone, 0), true, id);
      ctx.field[zone][0] = null;
    }
  }
  assert.equal(ctx.window.XLW_isShieldUnit({card: card('BRV-0017')}), false);
});
