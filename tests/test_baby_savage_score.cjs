const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const src = fs.readFileSync('static/game_v8.js', 'utf8');
const cards = JSON.parse(fs.readFileSync('data/cards.json', 'utf8'));
function section(a, b) {
  const start = src.indexOf(a), end = src.indexOf(b, start);
  assert.ok(start >= 0 && end > start);
  return src.slice(start, end);
}
function setup(first = true) {
  const field = Object.fromEntries(['player_front','player_back','enemy_front','enemy_back'].map(z => [z, Array(5).fill(null)]));
  const context = {field, playerBonusScore: 0, enemyBonusScore: 0, XLW_coinTossFirstGo: first, xlwIsLittleTraveler: () => false, isDessertUnit: () => false, isUnitSilenced: () => false};
  context.window = context;
  vm.createContext(context);
  vm.runInContext(section('window.xlwPrintedCardStars = function','function unitName(unit)') + section('function calculateTotalStars(isPlayer)','function calculateUnitCount(isPlayer)'), context);
  return context;
}
for (const id of ['R-EWD-0021','SSR-EWD-0021']) {
  const card = cards.find(c => c.id === id);
  test(`${id}: printed value and unchanged immediate effect`, () => {
    assert.equal(card.name,'寶寶野人');
    assert.equal(card.score,-3);
    assert.equal(card.tribute,0);
    assert.match(card.effect_text,/從手牌額外打出2個無[須需]祭品的野人單位/);
  });
  for (const side of ['player','enemy']) {
    for (const row of ['front','back']) {
      for (const first of [true,false]) {
        test(`${id}: ${side} ${row}, player goes first ${first}`, () => {
          const g = setup(first), zone = `${side}_${row}`, isPlayer = side === 'player';
          const before = isPlayer === first ? 0 : 0.5;
          const unit = {card: structuredClone(card)};
          assert.equal(g.calculateTotalStars(isPlayer),before);
          g.field[zone][2] = unit;
          assert.equal(g.xlwBoardUnitStars(unit,zone,2),-3);
          assert.equal(g.calculateTotalStars(isPlayer),before-3);
          assert.equal(g.calculateTotalStars(!isPlayer),0.5-before);
          unit.bonusScore = 2;
          assert.equal(g.xlwBoardUnitStars(unit,zone,2),-1);
          assert.equal(g.calculateTotalStars(isPlayer),before-1);
          g.field[zone][2] = null;
          assert.equal(g.calculateTotalStars(isPlayer),before);
        });
      }
    }
  }
}
test('existing signed stars and ordinary zero floor remain unchanged', () => {
  const g = setup();
  const cases = [
    [{id:'ART-0003',name:'沉思的男人',score:-2},0,-2],
    [{id:'ART-0025',name:'牆壁上的香蕉',score:-1},0,-1],
    [{id:'regular',name:'普通單位',score:1},-3,0]
  ];
  for (const [card,bonusScore,expected] of cases) {
    const unit = {card,bonusScore};
    g.field.player_front[0] = unit;
    assert.equal(g.xlwBoardUnitStars(unit,'player_front',0),expected);
  }
});
