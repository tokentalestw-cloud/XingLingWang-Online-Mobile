(function(global){
  'use strict';
  const other=role=>role==='player1'?'player2':'player1';
  const bit=()=>global.crypto?.getRandomValues?global.crypto.getRandomValues(new Uint8Array(1))[0]&1:(Math.random()<.5?0:1);
  function createController({role='player1',multi=false,send=()=>{},onStart=()=>{},onChange=()=>{},random=bit}={}){
    let state={role,multi,stage:'shuffling',selected:null,winner:null,drawId:null,firstRole:null};
    const cards=random()?[other(role),role]:[role,other(role)];
    const update=()=>onChange({...state});
    return {
      snapshot:()=>({...state}),
      ready(){if(state.stage==='shuffling'){state.stage='pick';update();}},
      pick(selected){
        if(state.stage!=='pick'||![0,1].includes(selected)||(multi&&role!=='player1'))return false;
        state.selected=selected;state.stage='pending';update();
        if(multi)send({action:'turn_order_pick',selected});
        else{state.winner=cards[selected];state.drawId='single';state.stage='choice';update();}
        return true;
      },
      choose(choice){
        if(state.stage!=='choice'||state.winner!==role||!['first','second'].includes(choice))return false;
        if(multi){state.stage='confirming';update();send({action:'turn_order_choice',draw_id:state.drawId,choice});}
        else this.confirm({draw_id:state.drawId,first_role:choice==='first'?role:other(role)});
        return true;
      },
      chooseAI(choice){if(!multi&&state.stage==='choice'&&state.winner!==role&&['first','second'].includes(choice))this.confirm({draw_id:state.drawId,first_role:choice==='first'?other(role):role});},
      reveal(event){
        if(!multi||state.stage==='done'||!['player1','player2'].includes(event.winner_role)||![0,1].includes(event.selected)||!event.draw_id)return false;
        if(state.drawId&&state.drawId!==event.draw_id)return false;
        state={...state,stage:'choice',selected:event.selected,winner:event.winner_role,drawId:event.draw_id};update();return true;
      },
      confirm(event){
        if(state.stage==='done'||!state.drawId||event.draw_id!==state.drawId||!['player1','player2'].includes(event.first_role))return false;
        state.firstRole=event.first_role;state.stage='done';update();onStart(event.first_role===role);return true;
      },
      restore(saved){
        if(!saved||saved.role!==role||saved.multi!==multi||!['shuffling','pick','pending','choice','confirming','done'].includes(saved.stage))return false;
        state={...state,...saved};if(state.stage==='shuffling')state.stage='pick';update();return true;
      }
    };
  }
  // Keep game decisions in the controller. Presentation never requests a new draw.
  let controller, config, timer, aiTimer, revealTimer;
  function clearTimers(){
    clearTimeout(timer);
    clearTimeout(aiTimer);
    clearTimeout(revealTimer);
    timer=aiTimer=revealTimer=null;
  }
  function hide(){
    clearTimers();
    global.XLWCeremony?.dismiss();
    global.document?.getElementById('xlw-coin-toss-overlay')?.remove();
  }
  function overlayForDraw(){
    let overlay=document.getElementById('xlw-coin-toss-overlay');
    if(overlay) return overlay;
    overlay=document.createElement('div');
    overlay.id='xlw-coin-toss-overlay';
    overlay.className='sky-screen covenant';
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-labelledby','xlwOrderTitle');
    overlay.setAttribute('data-sky-dialog','');
    overlay.innerHTML=`
      <div class="ritual-dial" aria-hidden="true"></div>
      <div class="ritual-dust" aria-hidden="true"></div>
      <section class="covenant-inner">
        <header>
          <div class="ritual-kicker">星靈契約</div>
          <h2 class="ritual-title" id="xlwOrderTitle">先後攻決定權</h2>
          <p id="xlwOrderStatus" role="status" aria-live="polite"></p>
        </header>
        <div id="xlwOrderCards"></div>
        <div class="order-footer">
          <div id="xlwOrderActions"></div>
          <div class="order-rules"><span>先攻首回合無法佈陣或進攻</span><span>後攻享有 0.5 星加分</span></div>
        </div>
      </section>`;
    const row=overlay.querySelector('#xlwOrderCards');
    for(let i=0;i<2;i++){
      const card=document.createElement('button');
      card.type='button';
      card.className='xlw-order-card';
      card.dataset.index=i;
      card.disabled=true;
      card.innerHTML=`<span class="order-flip">
        <span class="order-side"><img src="/static/card_images/turn_order_back_v1.webp" alt="" draggable="false"></span>
        <span class="order-side order-front"><img src="/static/card_images/turn_order_front_v1.webp" alt="" draggable="false">
          <strong></strong></span>
      </span>`;
      card.querySelectorAll('img').forEach(img=>{
        img.onerror=()=>{img.onerror=null; img.src='/static/assets/ui/frames/contract.svg';};
      });
      card.onclick=()=>{if(controller.pick(i))global.xlwPlaySFX?.('draw');};
      row.append(card);
    }
    document.body.append(overlay);
    return overlay;
  }
  function render(state){
    if(!global.document)return;
    if(state.stage==='done'){hide();return;}
    if(state.stage!=='shuffling')global.XLWCeremony?.cancelIntro();
    const overlay=overlayForDraw();
    overlay.style.display='grid';
    const row=overlay.querySelector('#xlwOrderCards');
    const status=overlay.querySelector('#xlwOrderStatus');
    const actions=overlay.querySelector('#xlwOrderActions');
    const revealed=!!state.winner, isOwn=state.winner===state.role;
    const wasRevealed=!!overlay.dataset.winner;
    const flipping=revealed && !wasRevealed && !global.XLWCeremony?.reduced();
    overlay.dataset.stage=state.stage;
    overlay.dataset.winner=revealed?(isOwn?'own':'enemy'):'';
    const message=state.stage==='shuffling'?'正在洗混兩張決定卡…':
      state.stage==='pending'?'等待雙方同步結果…':
      state.stage==='confirming'?'正在確認先後攻順序…':
      revealed?(isOwn?'你獲得決定權，請選擇先攻或後攻。':
        state.multi?'對手獲得決定權，等待對手選擇。':'對手獲得決定權，AI 正在選擇。'):
      state.multi&&state.role!=='player1'?'等待房主從兩張卡中選一張。':'請選擇一張契約卡，決定由誰選擇先後攻。';
    for(const [i,card] of [...row.children].entries()){
      const face=revealed&&state.selected===i;
      card.disabled=state.stage!=='pick'||(state.multi&&state.role!=='player1');
      card.classList.toggle('is-revealed',face);
      card.classList.toggle('is-unselected',revealed&&!face);
      card.querySelector('strong').textContent=face?(isOwn?'由你決定':'對手決定'):'';
      card.setAttribute('aria-label',face?card.querySelector('strong').textContent:'選擇'+(i===0?'左':'右')+'邊的決定卡');
    }
    if(state.stage==='choice'&&isOwn){
      if(!actions.childElementCount){
        for(const [choice,label,glyph] of [['first','我要先攻','swords'],['second','我要後攻','shield']]){
          const button=document.createElement('button');
          button.type='button';
          button.className='xlw-order-choice sky-button'+(choice==='first'?' primary':'');
          button.innerHTML=global.Observatory?.icon(glyph)||'';
          button.append(label);
          button.onclick=()=>controller.choose(choice);
          actions.append(button);
        }
      }
    }else actions.replaceChildren();
    if(state.stage==='choice'&&!isOwn&&!state.multi&&!aiTimer){
      const active=controller;
      aiTimer=setTimeout(()=>{
        aiTimer=null;
        if(active===controller)active.chooseAI(bit()?'first':'second');
      },1300);
    }
    const announce=()=>{
      // On a busy renderer the transition may still be on the previous
      // frame. Finish the visual flip before exposing the actual choice.
      if (flipping) {
        const flip=row.querySelector('.is-revealed .order-flip');
        for(const anim of flip?.getAnimations?.() || []) anim.finish();
      }
      status.textContent=message;
      actions.hidden=false;
      if(revealed&&!wasRevealed)global.xlwPlaySFX?.('select');
      const target=actions.firstElementChild||row.querySelector('button:enabled');
      target?.focus({preventScroll:true});
    };
    clearTimeout(revealTimer);
    if(flipping){
      actions.hidden=true;
      status.textContent='契約揭曉中…';
      revealTimer=setTimeout(announce,420);
    }else announce();
  }
  const api={createController,
    start(options){
      hide();
      config=options;
      const active=controller=createController({...options,onChange:render});
      const show=()=>{
        if(active!==controller || active.snapshot().stage!=='shuffling')return;
        render(active.snapshot());
        global.xlwPlaySFX?.('draw');
        if(global.XLWCeremony?.reduced()) active.ready();
        else timer=setTimeout(()=>active.ready(),780);
      };
      if(!global.XLWCeremony?.intro(options.multi,show))show();
    },
    snapshot(){return controller?.snapshot()||null;},
    restore(saved,options){
      if(!saved)return;
      hide();
      config=options;
      controller=createController({...options,onChange:render});
      controller.restore(saved);
    },
    receive(event){
      if(!controller&&config)controller=createController({...config,onChange:render});
      if(event.action==='turn_order_reveal')controller?.reveal(event);
      if(event.action==='turn_order_confirmed')controller?.confirm(event);
    },
    hide,
    error(message){const status=global.document?.getElementById('xlwOrderStatus');if(status)status.textContent=message;}
  };
  global.XLWTurnOrder=api;
})(typeof window==='undefined'?globalThis:window);
