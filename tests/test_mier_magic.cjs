const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('static/game_v8.js','utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const board=()=>Object.fromEntries(['player_front','player_back','enemy_front','enemy_back'].map(z=>[z,Array(5).fill(null)]));
const spell={id:'NMG-0009',name:'和平巨人',type:'magic'};
const mier=id=>({card:{id:'SSR-NMS-0078',name:'葉靈訓練師 米兒',_xlwInstanceId:id}});
const leaf=id=>({id:'SR-NMS-0079',name:'葉靈',type:'unit',_xlwInstanceId:id,score:'X',attack:'X'});
function fixture(own=true,multi=false){
 const g={console,structuredClone,turn:3,phase:'召喚階段',isMultiplayer:multi,isMyTurn:own,field:board(),hand:[],graveyard:[],enemyGraveyard:[],playerExtraDeck:[],enemyExtraDeck:[],playerBonusScore:0,enemyBonusScore:0,render(){},renderExtraDecks(){},renderScore(){},logBattle(){},sendFullGameStateToOpponent(){},xlwBlueStarRequirement:()=>false,xlwIsTengu:()=>false,isUnitSilenced:(u,z,i)=>!!u.silenced||i<0,showXLWConfirm:async()=>true,showXLWChoiceModal:async()=>0,xlwPrepareImmediateEffect:async(c,z,i,side,opts)=>assert.equal(opts.skipImmediate,true),xlwResolveSoulSummonCover:async()=>false};
 g.window=g;g.XLW_ENEMY={grave:g.enemyGraveyard};
 for(const side of ['player','enemy'])g[side==='player'?'xlwGetEmptyPlayerSlots':'xlwGetEmptyEnemySlots']=()=>['front','back'].flatMap(r=>g.field[side+'_'+r].flatMap((u,idx)=>u?[]:[{zone:side+'_'+r,idx}]));
 vm.createContext(g);
 vm.runInContext(fs.readFileSync('static/duel_consistency.js','utf8'),g);
 vm.runInContext(slice('window.xlwIsLeafSpirit =','window.xlwResolveMierMagicUse =')+slice('window.xlwResolveMierMagicUse =','window.xlwGetDefensePhaseCombatants =')+slice('window.xlwSpecialSummonUnit =','window.xlwIsImmediateEffectBlocked ='),g);
 return g;
}
for(const own of [true,false])for(const phase of ['召喚階段','防守階段'])test('Mier shared magic hook summons real extra card in front priority: '+own+'/'+phase,async()=>{
 const g=fixture(own),side=own?'player':'enemy',pile=g[side+'ExtraDeck'],card=leaf('leaf1');g.phase=phase;g.field[side+'_back'][0]=mier('m');pile.push(card);
 await g.xlwOnMagicCardCast(own,spell);
 assert.equal(pile.length,0);assert.equal(g.field[side+'_front'].filter(Boolean).length,1);assert.equal(g.field[side+'_front'].find(Boolean).card._xlwInstanceId,'leaf1');
 await g.xlwOnMagicCardCast(own,spell);assert.equal(g.field[side+'_front'].filter(Boolean).length,1);
});
for(const mode of ['decline','cancel-position','silenced','full','removed-source','removed-leaf','wrong-spell','opponent-only'])test('Mier does not consume a card when no valid summon: '+mode,async()=>{
 const g=fixture(),m=mier('m'),card=leaf('leaf1');g.playerExtraDeck.push(card);g.field.player_back[0]=m;
 if(mode==='silenced')m.silenced=true;
 if(mode==='full')for(const z of ['player_front','player_back'])g.field[z].fill(m);
 if(mode==='opponent-only'){g.field.player_back[0]=null;g.field.enemy_back[0]=m;}
 if(mode==='decline')g.showXLWConfirm=async()=>false;
 if(mode==='cancel-position')g.showXLWChoiceModal=async()=>null;
 if(mode==='removed-source')g.showXLWChoiceModal=async()=>{g.field.player_back[0]=null;return 0;};
 if(mode==='removed-leaf')g.showXLWChoiceModal=async()=>{g.playerExtraDeck.pop();return 0;};
 await g.xlwOnMagicCardCast(true,mode==='wrong-spell'?{type:'unit',name:'其他單位'}:spell);
 assert.equal(g.playerExtraDeck.length,mode==='removed-leaf'?0:1);
 assert.equal(g.field.player_front.filter(u=>u?.card?.name==='葉靈').length,0);
});
test('two Mier units may each summon once per magic; next spell may trigger again',async()=>{
 const g=fixture();g.field.player_back[0]=mier('m1');g.field.player_back[1]=mier('m2');g.playerExtraDeck.push(leaf('l1'),leaf('l2'),leaf('l3'));
 await g.xlwOnMagicCardCast(true,spell);assert.equal(g.playerExtraDeck.length,1);assert.equal(g.field.player_front.filter(Boolean).length,2);
 await g.xlwOnMagicCardCast(true,spell);assert.equal(g.playerExtraDeck.length,0);assert.equal(g.field.player_front.filter(Boolean).length,3);
});
test('online caster owns Mier decision; mirrored opponent never auto-summons',async()=>{
 const g=fixture(true,true);g.field.player_back[0]=mier('m1');g.field.enemy_back[0]=mier('m2');g.playerExtraDeck.push(leaf('l1'));g.enemyExtraDeck.push(leaf('l2'));
 await g.xlwOnMagicCardCast(true,spell);await g.xlwOnMagicCardCast(false,spell);
 assert.equal(g.playerExtraDeck.length,0);assert.equal(g.enemyExtraDeck.length,1);
});
test('both ordinary and alternate spell dispatchers and AI share the same successful cast hook; no Mah-jong-only branch',()=>{
 assert.match(slice('async function castSpellChain','window.castSpellChain ='),/xlwOnMagicCardCast\(true, spellCard\)/);
 assert.match(slice('async function castSpell(handIndex)','// 點手牌的獻祭怪'),/xlwOnMagicCardCast\(true, card\)/);
 assert.match(slice('async function aiCastSpell','async function expertSpells'),/xlwOnMagicCardCast\(false, spellCard\)/);
 assert.doesNotMatch(slice('async function castSpell(handIndex)','// 點手牌的獻祭怪'),/葉靈訓練師 米兒/);
 assert.doesNotMatch(slice('async function aiCastSpell','async function expertSpells'),/SR-NMS-0079/);
});

for(const own of [true,false])for(const route of ['plain-grave','bound-grave','opposite-grave'])test('Leaf Spirit vanishes into original extra and Mier resummons identical card: '+own+'/'+route,async()=>{
 const g=fixture(own),side=own?'player':'enemy',card={...leaf('real-leaf'),originalOwner:side},extra=g[side+'ExtraDeck'];
 g.field[side+'_back'][0]=mier('m');extra.push(card);await g.xlwOnMagicCardCast(own,spell);const row=g.field[side+'_front'],i=row.findIndex(u=>u?.card?._xlwInstanceId==='real-leaf'),unit=row[i];assert.ok(unit);assert.equal(extra.length,0);row[i]=null;
 const pile=(route==='opposite-grave'?!own:own)?g.graveyard:g.enemyGraveyard;
 if(route==='bound-grave'){vm.runInContext(fs.readFileSync('static/pg2_rules.js','utf8'),g);g.XLWPG2.bind(pile,side,'grave',(holder,zone)=>zone==='grave'?(holder==='player'?g.graveyard:g.enemyGraveyard):g[holder+'ExtraDeck']);}
 pile.push(unit.card);if(route!=='bound-grave')g.xlwRecoverLeafGraves();assert.equal(pile.length,0);assert.equal(extra.length,1);assert.equal(extra[0]._xlwInstanceId,'real-leaf');
 g.xlwReturnLeafToExtra(unit.card,own);assert.equal(extra.length,1);await g.xlwOnMagicCardCast(own,spell);assert.equal(extra.length,0);assert.ok(g.field[side+'_front'].some(u=>u?.card?._xlwInstanceId==='real-leaf'));
});
