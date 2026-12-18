"""Playwright regression tests for Tengu, Ghost Girl and AI attack declarations."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import sys
import os

root = Path(__file__).resolve().parents[1]
def local(route):
    path = urlparse(route.request.url).path
    file = root / {'/':'static/index.html','/api/cards':'data/cards.json',
                   '/api/decks':'data/decks.json'}.get(path,path.lstrip('/'))
    if file.resolve().is_relative_to(root) and file.is_file():
        route.fulfill(path=file)
    else:
        route.fulfill(body='{}',content_type='application/json')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page = browser.new_page(viewport={'width':844,'height':390})
    page.route('**/*',local)
    def reset():
        page.goto('http://localhost/',wait_until='domcontentloaded')
        page.wait_for_function('allCards.length>1000',polling=10)
    reset()
    page.on('console',lambda m:print(m.text[:260]) if m.type=='error' else None)
    page.on('pageerror',lambda e:print(str(e)[:180]))
    page.set_default_timeout(4000)
    page.evaluate("""()=>{
      window.testCard=name=>structuredClone(allCards.find(c=>c.name===name));
      hand=['亡靈女孩','小骨灰'].map(testCard);deck=[testCard('亡靈阿姨')];
      turn=3;isMyTurn=true;phase='召喚階段';mulliganActive=false;
      selectedHandForSummon=0;normalSummonUsed=false;
      window.called=[];window.xlwChooseFactionAction=async (own,key,title,msg,opts)=>{called.push([title,opts[0].text]);return opts[0].value};
      window.run=performSummonToSlot('player_front',0).then(()=>window.done=true).catch(e=>window.done=String(e))
    }""")
    try:page.wait_for_function('window.done')
    except:pass
    assert page.evaluate("""()=>done===true && hand.length===0 && field.player_front[1]?.card.name==='小骨灰'
        &&graveyard.length===1&&graveyard[0].name==='亡靈阿姨'&&normalSummonUsed&&XLW_turnExtraSummonsCount===1""")
    print('Ghost Girl -> Small Ash -> deck to grave passed')
    def scenario(js, arg=None):
        reset()
        return page.evaluate("""async (arg)=>{
          const card=name=>structuredClone(allCards.find(c=>c.name===name||c.id===name));
          const timer=setTimeout;window.setTimeout=(f,t,...args)=>timer(f,Math.min(t,3),...args);
          showXLWConfirm=async()=>false;showXLWChoiceModal=async(_,__,a)=>a[0].value;window.xlwChooseFactionAction=async()=>0;
          window.xlwShowPhaseBanner=()=>{};turn=4;phase='召喚階段';isMyTurn=true;
          const village=n=>allCards.filter(c=>c.faction==='妖怪村莊'&&c.type==='unit'&&c.name!=='天狗').slice(0,n).map(c=>structuredClone(c));
          const ai=window.XLW_ENEMY;
        """+js+'}',arg)
    for variant in ['SR-VLG-0021','SSR-VLG-0021']:
        value=scenario("""const t=card(arg);hand=[t];normalSummonUsed=true;
            graveyard=[...village(7),card('小骨灰'),{type:'magic',faction:'妖怪村莊'},{type:'unit',faction:'中立',deck:'妖怪村莊'}];
            const allowed=()=>window.xlwCanPlayHandCard(t,0);
            const out=[allowed()];await xlwExecuteHandUnitSummon(t,0);out.push(hand.length);
            graveyard.push(village(8)[7]);out.push(allowed());
            phase='進攻宣言';out.push(allowed());phase='召喚階段';
            await xlwExecuteHandUnitSummon(t,0);return [...out,hand.length,field.player_front[0]?.card.id,normalSummonUsed,XLW_turnExtraSummonsCount]
        """,variant)
        print(variant,value)
        assert value==[False,1,True,False,0,variant,True,1]
    value=scenario("""isMyTurn=false;ai.hand=[card('大骨灰'),card('小骨灰')];
        ai.deck=[card('亡靈阿姨')];ai.grave=enemyGraveyard=[];
        await xlwResolveGhostGirl(false);
        return [ai.hand.length,ai.grave.map(c=>c.name),field.enemy_front.filter(Boolean).map(u=>u.card.name)]
    """)
    print('AI soul',value)
    assert value==[1,['亡靈阿姨'],['小骨灰']]
    for mode in ['range','plain','formation','tengu7','tengu8']:
        v=scenario("""isMyTurn=false;hand=[];deck=village(12);window.XLW_coinTossFirstGo=true;
          const plan=XLWExpert.build(allCards,'妖精','獸人');xlwInitEnemyDeck(plan.race,plan);
          ai.deck=Array.from({length:14},()=>({...LITTLE_TRAVELER,type:'unplayable'}));
          ai.hand=[arg==='range'?card('妖精弓箭手'):{...LITTLE_TRAVELER,id:'test-attacker',name:'測試單位',attack:8,score:4}];
          if(arg.startsWith('tengu')){ai.hand.push(card('天狗'));ai.grave=enemyGraveyard=village(+arg.at(-1))}
          if(arg==='range'||arg==='plain')field.player_front=Array.from({length:5},()=>({card:{...LITTLE_TRAVELER,score:4},summonedTurn:1,equipments:[]}));
          await runEnemyTurn();
          const units=field.enemy_front.concat(field.enemy_back).filter(Boolean);
          return [units.map(u=>u.card.name),units.filter(u=>u.attacking).length,battleLog.filter(l=>/戰術佈陣|進攻宣言|出錯|森林召喚/.test(l))]
        """,mode)
        print(mode,v)
        if mode in ['range','plain']:assert v[1]==1 and len(v[0])==1 and not any('森林召喚' in l for l in v[2])
        if mode=='formation':assert len(v[0])==2
        if mode.startswith('tengu'):assert ('天狗' in v[0])==(mode=='tengu8')
    result=scenario('''
        hand=['中骨灰','大骨灰','小骨灰','小骨灰'].map(card);
        const [medium,large]=hand;
        let picks=[];
        xlwChooseFactionAction=async (own,key,title,msg,options)=>{
          if(key.endsWith(':slot'))return 0;
          picks=options.filter(o=>o.card).map(o=>o.card.name);
          return 2;
        };
        const played=await xlwResolveGhostGirl(true);
        return [picks,played,hand.map(c=>c.name),normalSummonUsed];
    ''')
    assert result==[['中骨灰','小骨灰','小骨灰'],True,['中骨灰','大骨灰','小骨灰'],False],result
    browser.close()
