"""Playwright touch regressions with real card data in a local single-player match."""
from pathlib import Path
import argparse
import shutil
from playwright.sync_api import sync_playwright
from verify_celestial import enter, settle

FIXTURE = """mode=>{
 window.cardByID=id=>structuredClone(allCards.find(c=>c.id===id));
 const unit=(id,zone)=>({card:cardByID(id),tapped:false,attacking:false,target:null,equipments:[],summonedTurn:1,summonedZone:zone});
 clearModes(false,true);
 window.XLWBFeedback.resetScores();
 turn=5;isMyTurn=true;phase='召喚階段';mulliganActive=false;window.XLW_playerNeedsToDraw=false;
 normalSummonUsed=false;tacticalSummonUsed=false;window.XLW_tacticalMoveUsed=false;
 for(const zone of ['player_front','player_back','enemy_front','enemy_back']) field[zone].fill(null);
 hand.splice(0,hand.length,...['ART-0004','ART-0007','ART-0008','ART-0013','ART-0014','ART-0015'].map(cardByID));
 if(mode!=='summon')field.player_front[2]=unit('ART-0004','player_front');
 if(mode==='attack'||mode==='move')normalSummonUsed=true;
 if(mode==='attack')field.enemy_front[2]=unit('ART-0005','enemy_front');
 if(mode==='piles'){
    graveyard.push(cardByID('ART-0005'),cardByID('ART-0008'));
    playerExileZone.push(cardByID('ART-0015'));
    playerBonusScore=-11;enemyBonusScore=3;
 }
 if(mode==='buff')field.player_front[1]=unit('ART-0002','player_front');
 render();
}"""

MODES = ('inspect', 'summon', 'tribute', 'move', 'attack', 'buff', 'piles')


def run(pw, args):
    modes = args.modes or MODES
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    errors = []
    failed = []
    p = enter(browser, True, (844, 390), args.url, errors)
    p.set_default_timeout(30000)

    def snap(tag):
        settle(p)
        p.screenshot(path=out / (tag + '.png'))

    def tap(sel):
        p.locator(sel).first.tap()
        p.wait_for_timeout(180)

    def check(expr):
        p.wait_for_function('()=>'+expr,timeout=13000)
    for mode in modes:
        try:
            p.evaluate(FIXTURE, mode)
            settle(p)

            if mode == 'inspect':
                tap('#hand .card')
                snap('menu')
                tap('.inspect-btn')
                p.wait_for_selector('#leftPanelImg')
                snap('inspect')
                tap('#leftPanelImg')

            if mode == 'summon':
                tap('#hand .card')
                tap('.summon-btn')
                check('selectedHandForSummon===0')
                snap('select')
                tap('.player-front .slot:nth-child(3)')
                check('field.player_front[2]?.card.id==="ART-0004" && hand.length===5')
                p.wait_for_timeout(850)
                snap('summoned')

            if mode == 'tribute':
                tap('#hand .card:nth-child(2)')
                tap('.summon-btn')
                check('selectedHandForTribute===1')
                tap('.player-front .slot:nth-child(3) .card')
                check('selectedTributes.length===1')
                snap('tribute')
                tap('#stableActionCancel')
                check('!selectedTributes.length && !!field.player_front[2]')

            if mode == 'move':
                tap('#stableActionTactical')
                check('phase==="戰術佈陣"')
                tap('.player-front .slot:nth-child(3) .card')
                check('window.XLW_tacticalSelected?.idx===2')
                assert not p.is_visible('#leftPanelImg')
                tap('.player-front .slot:nth-child(4)')
                check('field.player_front[3]?.card.id==="ART-0004"')
                assert not p.is_visible('#leftPanelImg')
                snap('move')

            if mode == 'attack':
                tap('#stableActionAttack')
                check('phase==="進攻宣言"')
                p.wait_for_selector('#xlwConfirmNo')
                snap('thief')
                tap('#xlwConfirmNo')
                check('field.player_front[2]?.attacking')
                check('document.querySelectorAll("#xlwAttackRoutes path").length>0')
                snap('attack')
                tap('.player-front .slot:nth-child(3) .card')
                check('!field.player_front[2].attacking')
                snap('available')

            if mode == 'buff':
                check('getUnitAtk(field.player_front[2],"player_front",2)===6')
                check('document.querySelector(\'.player-front .slot:nth-child(3) .unit-value.attack\').dataset.change==="up"')
                snap('bonus')
                repaint = p.evaluate("""()=>{
                 const unit=document.querySelector('.unit-card'), handCard=document.querySelector('#hand .card');
                 const before=document.querySelectorAll('*').length;
                 for(let i=0;i<30;i++)render();
                 return [unit===document.querySelector('.unit-card'),handCard===document.querySelector('#hand .card'),before,document.querySelectorAll('*').length];
                }""")
                print("repaint",repaint)
                assert repaint[:2]==[True,True] and repaint[2]==repaint[3]

            if mode == 'piles':
                tap('.score-badge-card.player .score-bonus-badge')
                snap('score')
                for name in ['playerGrave','playerExile','playerExtraDeck']:
                    tap('#'+name)
                    p.wait_for_selector('#closeGraveModal')
                    assert p.evaluate("""()=>{
                      const tiles=[...document.querySelectorAll('.pile-face')];
                      return tiles.length>0 && tiles.every((tile,i)=>{
                        const rect=tile.getBoundingClientRect();
                        return tile.querySelector('.pile-caption').getBoundingClientRect().bottom<=rect.bottom &&
                          tiles.slice(i+1).every(other=>{
                            const b=other.getBoundingClientRect();
                            return b.left>=rect.right || b.top>=rect.bottom;
                          });
                      });
                    }""")
                    snap(name)
                    if name=='playerExtraDeck':
                        tap('.pile-inspect')
                        p.wait_for_selector('#leftPanelImg')
                        snap('pileInspect')
                        assert p.evaluate('''()=>{
                          const preview=document.querySelector("#xlwLeftCardPanel").getBoundingClientRect();
                          const list=document.querySelector(".xlw-graveyard-detail-overlay section").getBoundingClientRect();
                          return preview.right<=list.left;
                        }''')
                        tap('#leftPanelImg')
                        assert not p.is_visible('#leftPanelImg')
                        p.evaluate("document.querySelector('.celestial-pile').scrollTop=99999")
                        snap(name+'End')
                    tap('#closeGraveModal')
                # A skull check used to access cardId before its declaration.
                p.evaluate("""()=>{
                  showExtraDeckDetailModal("我方額外牌庫",[cardByID("R-SKT-0052")],"player");
                  const previous=setStatus;
                  setStatus=msg=>{window.pileMessage=msg;previous(msg)};
                }""")
                tap('.pile-face')
                check('window.pileMessage?.includes("不足 4 張")')
                tap('#closeGraveModal')
            assert p.evaluate('window.scrollY===0&&window.scrollX===0')
            print('PASS',mode,flush=True)
        except Exception as e:
            failed.append(mode)
            print('FAIL',mode,str(e)[:480],p.evaluate('[phase,turn,selectedHandForSummon,selectedHandForTribute]'),errors,flush=True)
            snap('fail-'+mode)
            p.evaluate("document.querySelector('#xlwConfirmNo')?.click();window.xlwCloseLeftPanel();document.querySelector('#closeGraveModal')?.click()")
    browser.close()
    if errors or failed:
        print(errors, failed)
    assert not (failed or errors)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:3000')
    parser.add_argument('--out', type=Path, default=Path('scratch/actions'))
    parser.add_argument('--modes', nargs='+', choices=MODES)
    with sync_playwright() as pw:
        run(pw, parser.parse_args())
