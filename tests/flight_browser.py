"""Real browser regression of flight protection, modal clickability and Liz draw."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import os
ROOT=Path(__file__).resolve().parents[1]
def route_local(route):
    p=urlparse(route.request.url).path
    f=ROOT/ {'/':'static/index.html','/api/cards':'data/cards.json','/api/decks':'data/decks.json'}.get(p,p.lstrip('/'))
    if f.resolve().is_relative_to(ROOT) and f.is_file(): route.fulfill(path=f)
    else: route.fulfill(body='{}',content_type='application/json')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page=browser.new_page()
    page.route('**/*',route_local)
    page.goto('http://localhost/',wait_until='domcontentloaded')
    page.wait_for_function('allCards.length>1000')
    for width,height in [(390,844),(844,390),(1280,800),(320,568)]:
        page.set_viewport_size({'width':width,'height':height})
        page.evaluate("""()=>{const blocker=document.createElement('div');blocker.id='testHand';blocker.style.cssText='position:fixed;bottom:0;left:0;width:100%;height:55%;z-index:99999999;background:red';document.body.append(blocker);
        window.modalResult=null;showAquariusModal(Array.from({length:20},(_,i)=>({name:'敵方'+i})),[{name:'我方'}]).then(r=>window.modalResult=r)}""")
        btn=page.get_by_role('button',name='確定 / 結束效果')
        btn.click(timeout=3000)
        assert page.evaluate('window.modalResult.success===false')
        page.evaluate("document.getElementById('testHand').remove()")
        print('Modal cancellation',width,height)
    page.evaluate("""()=>{window.modalResult=null;showAquariusModal([{name:'同名'}],[{name:'同名'}]).then(r=>window.modalResult=r)}""")
    page.locator('.xlw-aq-card').click()
    assert page.evaluate("modalResult.success && modalResult.cardName==='同名'")
    result=page.evaluate("""async()=>{turn=4;isMultiplayer=false;const make=(f,r)=>({card:{id:'fixture',name:'測試',type:'unit',attack:4,score:2,keywords:[...(f?['飛行']:[]),...(r?['遠程']:[])]},summonedZone:'player_front'});
      let out=[];for(const a of [false,true])for(const b of [false,true])for(const r of [false,true]){
        field.player_front[0]=make(a,r);field.enemy_front[0]=make(b,false);field.enemy_front[0].summonedZone='enemy_front';
        out.push(!xlwAttackTargetBlock(field.player_front[0],'player_front',0,'enemy_front',0)===(!b||a));
        out.push(!xlwAttackTargetBlock(field.enemy_front[0],'enemy_front',0,'player_front',0)===(!a||b));
      }
      field.player_front[0]={card:allCards.find(c=>c.name==='喵空纜車'),summonedZone:'player_front'};
      field.player_front[1]=null;
      out.push(!hasFlying(field.player_front[0]));
      out.push(!hasFlying({card:allCards.find(c=>c.name==='星兔女士號-W')}));
      out.push(hasFlying({card:make(false,false).card,flying:true}));
      return out}""")
    assert all(result),result
    print('Flight truth table, both sides, ranged and conditional flight passed')
    result=page.evaluate("""async()=>{const timer=setTimeout;window.setTimeout=(f,t,...a)=>timer(f,Math.min(t,3),...a);
      showXLWConfirm=async()=>false;window.xlwShowPhaseBanner=()=>{};render=()=>{};logBattle=()=>{};
      const c=structuredClone(allCards.find(c=>c.name==='莉茲'));
      field.player_front.fill(null);field.enemy_front.fill(null);field.player_back.fill(null);field.enemy_back.fill(null);
      hand=[];deck=[{...c,name:'抽出卡'}];XLW_ENEMY.hand=[];XLW_ENEMY.deck=[{...c,name:'AI抽出卡'}];XLW_ENEMY.grave=[];
      const u=()=>({card:c,summonedTurn:turn,xlwSummonCounterSettled:true,xlwImmediateSettled:true});
      field.player_front[0]=u();field.enemy_front[0]=u();
      await xlwResolvePG2Summon(c,'player_front',0,true);await xlwResolvePG2Summon(c,'player_front',0,true);
      await triggerAiSummonEffects(c,'enemy_front',0);await triggerAiSummonEffects(c,'enemy_front',0);
      return [hand.length,deck.length,XLW_ENEMY.hand.length,XLW_ENEMY.deck.length]}""")
    assert result==[1,0,1,0],result
    print('Liz draws once for both owners')
    browser.close()
