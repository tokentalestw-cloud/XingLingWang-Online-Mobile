"""Write a reviewable catalogue of printed mechanical/mecha abilities (runtime grants excluded)."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
cards=[c for c in json.loads((root/'data/cards.json').read_text(encoding='utf-8')) if c.get('faction')=='機械軍團' and c.get('type')=='unit']
sections=[('原生機械合體能力（含原生機甲合體能力）',lambda c:any(k in c.get('keywords',[]) for k in ['機械合體','機甲合體'])),('原生機甲合體能力',lambda c:'機甲合體' in c.get('keywords',[])),('只有機甲類型，沒有原生合體能力',lambda c:'機甲' in c.get('art_subtype','') and not any(k in c.get('keywords',[]) for k in ['機械合體','機甲合體']))]
lines=['機械軍團合體資格核對','範圍：'+str(len(cards))+' 筆單位資料（含不同版本及額外牌）。','本表列出原生能力；被授予的能力依場上效果即時計算。','']
for title,predicate in sections:
 selected=[c for c in cards if predicate(c)];lines.append(title+'：'+str(len(selected))+' 筆')
 for c in selected:lines.append(c['name']+' / '+c['id'])
 lines.append('')
lines+=['已對照卡圖移除的誤標：電風扇、恐怖的垃圾收藏家（含新年版）、盜版機神科學家、機甲女僕、機械女孩蔓蒂（兩版本）、戰鬥機械操作員。','上述卡片仍能依卡面發動合體相關反應，或作為符合類型的目標；效果提到合體不等於本身具備主動合體能力。','星兔英雄號-H：在場且效果有效時，授予我方機械單位機甲類型，並授予原本具機械合體能力的機械單位機甲合體；不影響敵方，也不把人型支援卡變成機械。']
out=root.parent/'機械軍團合體資格核對.txt';out.write_text('\n'.join(lines)+'\n',encoding='utf-8');print(str(len(cards))+' catalogue entries audited; '+str(out))
