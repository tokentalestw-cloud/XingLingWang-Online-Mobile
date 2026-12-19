// Guide-derived game IDs. A = attack, B = formation, R = race the clock.
(() => {
'use strict';
const profiles = [
{"id": "L02", "race": "山羊族", "title": "山羊學院", "style": "B", "open": ["羊女士", "綠山羊", "山羊學院", "羊商人"], "core": ["魔法山羊", "黑山羊"], "ids": ["GOT-0055", "GOT-0052", "C-GOT-0025", "R-GOT-0013-PG", "R-GOT-0006", "C-GOT-0003", "R-GOT-0001", "R-GOT-0014-PG", "SR-GOT-0022", "NMS-0017-2", "R-NMS-0039", "C-NMS-0071", "R-NMS-0075", "C-GOT-0018", "C-GOT-0019", "R-NMG-0023", "NMG-0004", "NMG-0011", "NMG-0012"]},
{"id": "L04", "race": "歡樂島", "title": "麻將", "style": "B", "open": ["紅中哥", "發財哥", "白板哥", "萬字大叔"], "core": ["大三元", "小四喜", "麻祖"], "ids": ["R-FMS-0009", "R-FMS-0011", "R-FMS-0010", "R-FMS-0012", "R-FMS-0015", "R-FMS-0013", "R-FMS-0014", "R-FMS-0022", "R-FMS-0031", "R-FMS-0008", "R-NMS-0025", "R-NMS-0022", "SR-FMS-0036", "SR-FMS-0016", "R-FMS-0017", "NMG-0009", "NMG-0004", "NMG-0005", "NMG-0011", "NMG-0012", "NMG-0017", "NMG-0018-2", "NMG-0019", "R-NMG-0023", "R-NMG-0025", "NMG-0020", "R-NMG-0031", "R-NMG-0021", "R-NMG-0022", "NMG-0006"]},
{"id": "L11", "race": "虛擬世界", "title": "亡靈醫院", "style": "B", "open": ["小骨灰", "醫院院長", "亡靈女孩", "亡靈醫院"], "core": ["護士長", "副院長"], "ids": ["VRT-0016", "VRT-0017", "VRT-0018", "CRP-VRT-0022", "VRT-0024", "VRT-0026", "VRT-0028", "SSSR-VRT-0027", "VRT-0021", "R-VRT-0060", "VRT-0025", "VRT-0019", "VRT-0030", "R-VRT-0063", "NMG-0012", "R-NMG-0023", "NMG-0019", "SR-NMG-0026", "NMG-0013", "R-VRT-0045", "R-NMG-0025", "R-NMS-0025", "R-NMG-0021", "NMG-0018-2", "R-NMG-0022", "NMG-0009", "R-VRT-0046", "SSSR-NMS-0045", "NMG-0004", "NMG-0017"]},
{"id": "L13", "race": "馬戲團", "title": "馬戲團演出", "style": "B", "open": ["好夥伴", "團長", "馬戲團劇場", "炸彈客"], "core": ["鐵桶猴子", "巨熊"], "ids": ["STR-CCS-0004", "CCS-0003", "CCS-0013", "CCS-0007", "CCS-0010", "CCS-0017", "R-CCS-0012", "R-CCS-0028", "R-CCS-0027", "R-CCS-0026", "SR-CCS-0023", "R-NMS-0025", "CCS-0020", "CCS-0029", "NMG-0020", "NMG-0019", "R-NMG-0025", "R-NMG-0022", "CCS-0002", "NMG-0003", "R-CCS-0011", "R-CCS-0009-PROMO", "CCS-0008", "CCS-0022", "CCS-0018", "CCS-0021", "SSSR-NMS-0041", "SSSR-NMS-0028", "R-CCS-0025", "NMG-0012", "NMG-0011", "NMG-0009", "R-NMG-0021", "SR-NMG-0026", "R-NMG-0023"]},
{"id": "L15", "race": "獸人", "title": "武器連擊", "style": "A", "open": ["牛排", "炸彈客", "破甲獸人", "符咒獸人"], "core": ["阿庫瑪", "獸人爺爺"], "ids": ["ORC-0006", "ORC-0015", "R-ORC-0029", "R-ORC-0040", "R-ORC-0046", "R-ORC-0048", "SR-ORC-0052", "R-ORC-0051", "ORC-0010", "R-NMS-0025", "R-ORC-0044", "NMG-0005", "R-ORC-0034", "SR-ORC-0043", "R-ORC-0056", "NMG-0019", "NMG-0012", "R-NMG-0031", "ORC-0004", "R-ORC-0057", "NMS-0017-2", "NMG-0009", "NMG-0006", "NMG-0013", "SSSR-NMS-0041", "R-NMG-0021", "R-NMG-0022", "NMG-0018-2", "R-NMG-0035", "SR-NMG-0026", "SSSR-NMS-0045", "R-NMG-0025", "NMG-0020"]},
{"id": "L20", "race": "蒸汽世界", "title": "老水手", "style": "B", "open": ["老水手", "超載能源場", "能量方塊", "炸彈客"], "core": ["航海道具", "充能增幅器"], "ids": []},
{"id": "N01", "race": "發電獸", "title": "天秤發電", "style": "B", "open": ["碳排放", "冷氣旅人", "天秤座", "炸彈客"], "core": ["燃油發電獸", "阿伯", "招魂", "法力回收壺"], "ids": ["ELE-0001", "R-ELE-0001", "R-ELE-0028", "R-ELE-0005", "R-ELE-0005", "R-ELE-0013", "C-ELE-0026", "R-ELE-0014", "NMS-0017-2", "C-NMS-0070", "R-NMG-0023", "NMG-0011", "NMG-0019", "NMG-0001", "NMG-0013", "NMG-0012", "SR-NMG-0026"]},
{"id": "N02", "race": "甜點王國", "title": "打架甜點", "style": "A", "open": ["幻影軟糖", "炸彈客", "小熊軟糖", "糖果女孩"], "core": ["香蕉船", "糖漿溶解", "分切師", "糖果城堡"], "ids": ["R-CND-0026", "CND-0004", "SR-CND-0030", "R-CND-0035", "SR-CND-0023-PROMO", "CND-0001", "C-CND-0058", "C-CND-0063", "R-CND-0031", "R-CND-0059", "SR-CND-0022", "R-NMS-0025", "R-CND-0018", "CND-0020", "CND-0017", "NMG-0019", "R-NMG-0023", "NMG-0011", "R-NMG-0031", "NMG-0005"]},
{"id": "N03", "race": "藝術品", "title": "香蕉循環", "style": "B", "open": ["牆壁上的香蕉", "沉思", "拿波崙", "觀光阿姨"], "core": ["拾穗者", "招魂", "復活術", "復活膠囊"], "ids": ["SR-ART-0025", "SR-ART-0021", "R-NMG-0031", "R-NMG-0032", "NMG-0016", "NMG-0011", "R-NMG-0023", "NMG-0019", "NMG-0004", "R-ART-0011", "ART-0002", "R-ART-0003", "R-NMS-0023", "NMS-0014", "NMS-0015", "NMS-0017-2", "SSSR-NMS-0028", "R-NMS-0025", "R-ART-0030"]},
{"id": "N04", "race": "妖精", "title": "女武神", "style": "A", "open": ["女武神", "妖精同胞情", "炸彈客", "靈魂守護水晶"], "core": ["絲塔", "回收機器人"], "ids": ["R-EVL-0059", "C-EVL-0061", "C-EVL-0058", "R-EVL-0011-泳裝", "SR-EVL-0053", "SSR-EVL-0006", "SSR-EVL-0007", "NY-EVL-0016", "SSR-EVL-0026", "SSR-EVL-0010", "SSR-EVL-0002", "SR-EVL-0041", "C-EVL-0060", "R-EVL-0022", "R-NMS-0025", "EVL-0019", "NMG-0020", "SR-NMG-0026", "C-EVL-0063", "R-NMG-0023", "SSR-EVL-0047", "NMG-0019", "NMG-0018-2", "EVL-0001", "R-NMG-0022", "NMG-0004", "SR-EVL-0062", "NMG-0009", "NMG-0013"]},
{"id": "N05", "race": "獸人", "title": "飛斧速抽", "style": "R", "open": ["找不到飛斧", "戴比", "炸彈客", "娜娜", "莉茲"], "core": ["天秤座", "獸人爺爺", "寶寶獸人"], "ids": ["ORC-0010", "SSSR-NMS-0074", "C-ORC-0067", "C-ORC-0012", "SR-ORC-0052", "R-ORC-0032", "R-ORC-0033", "R-ORC-0056", "R-ORC-0034", "SR-ORC-0043", "C-ORC-0063", "R-ORC-0044", "R-NMG-0040", "C-NMS-0071", "R-ORC-0050", "NMG-0019", "NMS-0014", "R-NMS-0025", "SSR-ORC-0064", "SSSR-NMS-0030", "SSSR-NMS-0041", "ORC-0011", "NMG-0009", "NMG-0012", "R-NMG-0041", "R-NMG-0035", "R-NMG-0022", "NMG-0018-2", "NMG-0014", "NMG-0004", "R-NMG-0030", "NMG-0013"]},
{"id": "N06", "race": "藝術品", "title": "始皇帝", "style": "B", "open": ["觀光阿姨", "傀儡操縱師", "牆壁上的香蕉", "斑點南瓜"], "core": ["始皇帝", "斷臂雕像"], "ids": ["ART-0009", "SR-ART-0037", "SR-ART-0025", "ART-0002", "R-ART-0003", "R-ART-0062", "C-ART-0061", "R-ART-0011", "ART-0004", "SR-ART-0021", "ART-0017", "C-ART-0066", "R-ART-0030", "ART-0020", "R-NMS-0021", "R-NMS-0025", "NMS-0017-2", "R-NMS-0038-2", "NMG-0020", "NMG-0019", "R-NMG-0022", "NMG-0011", "R-NMG-0023", "NMG-0012", "NMG-0018-2", "NMG-0004", "NMG-0003", "R-NMG-0025", "NMG-0013", "NMG-0009", "R-NMG-0041"]},
{"id": "N07", "race": "進化野人", "title": "後花園", "style": "A", "open": ["後花園", "水瓶座", "打造神殿", "學會魔法"], "core": ["神父野人", "野人傳教士", "超級賽野人"], "ids": ["SSR-EWD-0017", "SSSR-EWD-0025", "SSR-EWD-0021", "SSR-EWD-0051", "R-EWD-0015-新年", "SR-EWD-0042", "R-EWD-0039", "R-EWD-0041", "C-EWD-0063", "ASSR-EWD-0060", "EWD-0012", "SSSR-NMS-0045", "R-NMS-0025", "NMG-0020", "NMG-0019", "R-EWD-0045", "R-NMG-0023", "NMG-0012", "NMG-0011", "NMG-0013", "NMG-0009", "R-NMG-0022", "NMG-0018-2", "R-NMG-0031", "SR-NMG-0026", "NMG-0004", "R-NMG-0025", "R-EWD-0030", "R-EWD-0058", "C-EWD-0061", "R-EWD-0044", "EWD-0001", "SR-EWD-0059", "EWD-0008"]},
{"id": "N08", "race": "勇者公會", "title": "賢者獎勵", "style": "B", "open": ["藥水NPC", "公平勇者", "小魔隊長", "小魔寶箱"], "core": ["賢者", "小魔護士", "藥水商人"], "ids": ["R-NMG-0021", "BRV-0035", "BRV-0015", "BRV-0025", "R-NMS-0021", "BRV-0043", "BRV-0012", "R-BRV-0003", "BRV-0010", "BRV-0020", "BRV-0031", "BRV-0001", "BRV-0033", "BRV-0023", "BRV-0017", "R-NMS-0025", "R-NMG-0041", "R-NMG-0023", "NMG-0011", "NMG-0012", "R-NMG-0035", "NMG-0009", "NMG-0003", "NMG-0019", "R-NMG-0022", "BRV-0013", "NMG-0004", "NMG-0018-2", "NMG-0013", "ASSR-BRV-0004", "BRV-0011", "R-NMS-0023", "SSSR-NMS-0045", "SR-NMG-0026", "NMG-0020"]},
{"id": "N09", "race": "特殊旅人", "title": "旅人速攻", "style": "R", "open": ["緊急徵招", "複製旅人", "米兒", "迷路的尋寶", "和平巨人"], "core": ["八手觀音", "機械旅人"], "ids": ["SSR-SPT-0006", "NMG-0012", "SSR-SPT-0062", "C-SPT-0061", "C-SPT-0060", "C-SPT-0058", "R-SPT-0056", "SSR-SPT-0053", "R-SPT-0039", "R-SPT-0004-新年", "SSR-NMS-0078", "C-NMS-0071", "R-NMG-0023", "NMG-0020", "NMG-0018-2", "NMG-0011", "NMG-0009", "R-NMG-0041"]},
{"id": "N10", "race": "骷髏人", "title": "墓園法巫", "style": "R", "open": ["快樂墓園", "造墓者小布", "骷髏頭", "死亡馬車"], "core": ["小可", "撿骨", "炸骷", "瘟疫傳教士", "中骷", "凱拉", "骷髏護士長", "邪降儀式", "廢墟探險", "招魂", "山羊術", "法力回收壺", "炸彈客", "法術保護", "和平巨人"], "ids": []},
{"id": "N11", "race": "甜點王國", "title": "甜點佈陣", "style": "B", "open": ["小熊軟糖", "幻影軟糖", "跳跳糖", "糖果人", "糖果女孩"], "core": ["水晶糖", "糖漿溶解", "大嘴驚喜包"], "ids": ["SR-CND-0043", "SR-CND-0057", "SR-CND-0023-PROMO", "R-CND-0014", "CND-0012", "CND-0002", "SSR-CND-0064", "CND-0011", "CND-0013", "CND-0001", "R-CND-0059", "C-CND-0058", "CND-0020", "R-CND-0046", "CND-0017", "SSSR-NMS-0041", "SSSR-NMS-0076", "R-NMS-0038-2", "R-NMS-0025", "R-NMG-0041", "NMG-0004", "NMG-0013", "NMG-0003", "NMG-0006", "R-NMG-0025", "NMG-0012", "NMG-0009", "NMG-0018-2", "R-NMG-0022", "NMG-0019", "R-NMG-0023", "SR-NMG-0026", "NMG-0017"]},
{"id": "N12", "race": "獸人", "title": "雙軸速抽", "style": "R", "open": ["莉茲", "力場保護", "炸彈客", "找不到飛斧"], "core": ["戴比", "天秤座", "獸人爺爺"], "ids": ["SSSR-NMS-0025", "SSSR-NMS-0074", "R-NMG-0040", "C-NMS-0071", "NMS-0014", "NMG-0019", "C-ORC-0067", "ORC-0010", "R-ORC-0029", "SR-ORC-0052", "R-ORC-0056", "R-ORC-0050", "R-ORC-0032", "C-ORC-0063", "R-ORC-0033", "R-ORC-0034", "SR-ORC-0043", "R-ORC-0044", "SSR-ORC-0064", "SR-ORC-0065", "R-ORC-0066", "R-ORC-0040", "R-ORC-0048", "R-ORC-0051", "ORC-0011", "ORC-0004", "ORC-0015", "NMG-0012", "NMG-0005", "R-NMG-0031", "NMG-0017"]},
{"id": "N13", "race": "妖精", "title": "傲慢妖精", "style": "B", "open": ["傲慢", "前線指揮家", "觀光阿姨", "炸彈客"], "core": ["盾牌妖精", "法務員", "氣球妖精"], "ids": ["SSSR-NMS-0076", "SR-EVL-0062", "R-EVL-0012", "EVL-0013", "EVL-0003", "SSR-EVL-0010", "SSR-EVL-0002", "SSR-EVL-0007", "C-EVL-0061", "R-EVL-0043", "EVL-0011", "NMS-0017-2", "R-NMS-0025", "C-EVL-0063", "SR-NMG-0026", "NMG-0019", "NMG-0018-2", "NMG-0012", "NMG-0009", "NMG-0013"]},
{"id": "N14", "race": "獸人", "title": "禁衛佈陣", "style": "B", "open": ["炸彈客", "米兒", "老闆娘", "禁衛軍獸人"], "core": ["艾娜", "作弊獸人", "盾牌獸人"], "ids": ["SR-ORC-0052", "R-ORC-0061", "SR-ORC-0022", "R-ORC-0029", "ORC-0011", "C-ORC-0060", "R-ORC-0050", "C-ORC-0063", "R-ORC-0025", "R-ORC-0044", "SSSR-NMS-0025", "SSSR-NMS-0030", "SSR-NMS-0078", "NMG-0019", "NMG-0012", "NMG-0009", "R-NMG-0025", "NMG-0004"]},
{"id": "N15", "race": "發電獸", "title": "地熱發電", "style": "B", "open": ["永續能源世界", "炸彈客", "冷氣旅人", "老闆娘"], "core": ["地熱發電獸", "燃油發電獸", "地球超壞蛋"], "ids": ["SR-ELE-0027", "ELE-0024", "ELE-0024", "ELE-0024", "SSR-ELE-0007", "R-ELE-0014", "R-ELE-0005", "R-ELE-0005", "R-ELE-0013", "R-ELE-0023", "SSSR-NMS-0027", "SR-ELE-0016", "R-NMS-0025", "R-NMG-0040", "NMG-0011", "SR-NMG-0026", "R-NMG-0025", "NMG-0013", "R-NMG-0023"]},
{"id": "N16", "race": "妖怪村莊", "title": "井與小僧", "style": "B", "open": ["恐怖的井", "水瓶座", "炸彈客", "般若", "獨眼小僧"], "core": ["艾列克斯", "掃把精"], "ids": ["R-VLG-0002-新年", "R-VLG-0053", "R-VLG-0052", "SSSR-NMS-0025", "SSR-NMS-0080", "SSSR-NMS-0045", "R-NMG-0040", "R-NMG-0025", "NMG-0018-2", "SR-NMG-0026", "NMG-0012", "NMG-0004"]},
{"id": "N17", "race": "勇者公會", "title": "勇者小魔", "style": "R", "open": ["藥水NPC", "公平勇者", "小魔隊長", "炸彈客"], "core": ["小魔寶箱", "這個怪物", "蛇夫座"], "ids": ["R-BRV-0025", "BRV-0043", "BRV-0033", "BRV-0020", "BRV-0010", "BRV-0015", "BRV-0009", "R-BRV-0003", "R-BRV-0001", "SSSR-NMS-0069", "SSSR-NMS-0025", "BRV-0023", "BRV-0013", "BRV-0011", "R-NMG-0023", "R-NMG-0022", "NMG-0019", "NMG-0012", "NMG-0009", "NMG-0013", "SSSR-NMS-0045", "SSR-NMS-0078", "BRV-0040", "R-BRV-0008", "BRV-0031", "R-BRV-0017-閃", "NMG-0003", "NMG-0011", "NMG-0018-2", "R-NMG-0041", "R-NMG-0021", "R-NMG-0025", "SR-NMG-0026", "NMG-0004"]},
{"id": "N18", "race": "勇者公會", "title": "獎盃勇者", "style": "A", "open": ["見習魔法師", "紅星獎盃", "藥水NPC", "見習長槍兵"], "core": ["布朗", "獅子座", "這個怪物"], "ids": ["NMG-0019", "R-BRV-0054", "BRV-0043", "NMG-0011", "NMG-0018-2", "SR-BRV-0053", "R-BRV-0025", "SR-NMG-0042", "BRV-0010", "BRV-0041", "BRV-0011", "NMG-0009", "BRV-0033", "BRV-0031", "SR-NMG-0026", "BRV-0023", "BRV-0020", "BRV-0021", "BRV-0022", "R-NMG-0023", "R-BRV-0017-閃", "R-NMG-0022", "NMG-0005", "R-BRV-0015", "BRV-0013", "BRV-0012", "R-BRV-0004", "BRV-0003", "BRV-0001", "R-NMS-0025", "NMS-0017-2", "R-NMG-0031", "NMG-0012", "NMG-0003"]},
{"id": "N19", "race": "喵喵賊", "title": "偷襲喵", "style": "A", "open": ["喵女", "次元突擊喵", "炸彈客", "幽靈喵", "瘟疫喵"], "core": ["黑喵", "凱特琳", "雙子喵", "偷襲匕首"], "ids": ["SR-NMG-0026", "NMG-0020", "R-NMG-0023", "NMG-0011", "C-CAT-0058", "C-CAT-0067", "R-NMS-0025", "SR-CAT-0032", "CAT-0008", "R-CAT-0014", "SR-CAT-0024", "CAT-0003", "C-CAT-0023", "R-CAT-0011", "R-CAT-0021", "CAT-0004", "R-CAT-0052", "CAT-0007", "CAT-0015", "C-NMS-0071", "R-CAT-0013", "NMG-0010", "R-NMG-0031", "NMG-0019", "NMG-0012", "NMG-0013", "NMG-0004", "NMG-0009", "NMG-0018-2", "R-NMG-0022", "R-NMG-0021"]},
{"id": "G01", "race": "機械軍團", "title": "通用策略", "style": "A", "open": ["潤滑油齒輪", "螺絲釘", "垃圾收藏家", "炸彈客"], "core": ["星兔", "廢棄的零件"], "ids": []},
{"id": "G02", "race": "植物園", "title": "通用策略", "style": "B", "open": ["小農夫", "溫室種子", "施肥者", "炸彈客"], "core": ["播種小童", "花仙女"], "ids": []},
{"id": "G03", "race": "碳碳族", "title": "通用策略", "style": "B", "open": ["綠碳子", "節能補充員", "回收桶", "炸彈客"], "core": ["金碳子", "碳交易所"], "ids": []}
];
const races = [...new Set(profiles.map(p=>p.race))];
const match = (c,keys)=>keys.some(k=>c.name.includes(k));
const atk = c=>Number(c?.attack)||0;
// The catalogue includes conditional keywords; only standalone printed flight is innate.
const printedFlight=c=>!!(c?.type==='unit'&&(c.effect_text
  ? /(?:^|[。．.\n；;])\s*飛行\s*(?=$|[。．.\n；;])/.test(c.effect_text)
  : c.keywords?.includes('飛行')));
const flight=u=>!!u&&(typeof window.hasFlying==='function'?window.hasFlying(u):
  !!(u.hasFlying||u.hasFlyingBuff||u.flying||printedFlight(u.card||u)));
const flightRivals=new Set(['勇者公會','機械軍團','妖怪村莊','山羊族','進化野人','植物園','藝術品','歡樂島','蒸汽世界','骷髏人','碳碳族']);
const stars = c=>Number(c.score)||0;
const choose = a=>a[Math.floor(Math.random()*a.length)];
// Public race only. First two cards are reserved; threats are ordered by impact.
const meta = {
  '獸人':['削弱藥水 睡眠反擊拳 山羊術','傳說武器 戰斧牛排|獸人傭兵營|迴旋飛斧|武器繳納','找不到飛斧|戴比|艾娜|作弊獸人'],
  '喵喵賊':['睡眠反擊拳 削弱藥水 山羊術','偷襲匕首|喵玩具店|二連爪|喵喵指甲剪','喵女|次元突擊喵|凱特琳|雙子喵|公關姐姐喵'],
  '妖怪村莊':['天氣晴 封印騎士 法術保護','恐怖的井|如月車站|詛咒通靈','獨眼小僧|般若|掃把精'],
  '骷髏人':['封印騎士 天氣晴 魔法反制','快樂墓園|死亡馬車|邪降儀式','骷髏頭|法巫|小布|凱拉|傳教士'],
  '虛擬世界':['封印騎士 魔法反制 天氣晴','亡靈醫院|虛擬酒館|急診室|課金','醫院院長|護士長|小骨灰|亡靈法師'],
  '進化野人':['天氣晴 削弱藥水 睡眠反擊拳','野神殿|野人獨旅洞穴|就是要打打','傳教士|神父野人|寶寶野人'],
  '藝術品':['封印騎士 法術保護 山羊術','星空|招魂|復活膠囊|博物館','傀儡操縱師|始皇帝|觀光阿姨|斑點南瓜'],
  '山羊族':['天氣晴 法術保護 魔法反制','山羊學院|魔王山羊術|山羊術|無限山羊','羊女士|魔法山羊|羊商人'],
  '發電獸':['天氣晴 魔法反制 封印騎士','永續能源世界|曬博龐克世界|招魂','地熱發電獸|燃油發電獸|房東阿伯'],
  '蒸汽世界':['天氣晴 山羊術 魔法反制','超載能源場|能量轉換|蒸汽心臟','老水手|充能增幅器'],
  '植物園':['天氣晴 法術保護 大雷擊','自動灑水器|溫室種子|鐵鏟','種子繁殖員|播種小童|花仙女|花皇'],
  '勇者公會':['山羊術 魔法反制 封印騎士','紅星獎盃|守護寶藏|光榮回歸|貪婪的誘餌','賢者|小魔護士|藥水商人|見習魔法師|巨魔'],
  '妖精':['大雷擊 天氣晴 魔法反制','靈魂守護水晶|布香林|妖精同胞情|和平巨人','前線指揮家|傲慢|法務員|風流妖精'],
  '甜點王國':['法術解析 魔法反制 天氣晴','糖漿溶解|糖果城堡|糖果拳|價值拳','水晶糖|幻影軟糖|糖果女孩|小熊軟糖'],
  '馬戲團':['天氣晴 大雷擊 魔法反制','馬戲團劇場|表演還沒結束|終曲','馬戲團團長|好夥伴|鐵桶猴子'],
  '機械軍團':['封印騎士 山羊術 天氣晴','緊急維修廠|分解場|招魂|緊急分離彈射','垃圾收藏家|齒輪|星兔'],
  '特殊旅人':['駁回!! 大雷擊 魔法反制','緊急徵招|和平巨人|小旅人投影裝置','米兒|複製旅人|八手觀音'],
  '歡樂島':['魔法反制 法術保護 天氣晴','大三元|小四喜|聽牌|星駭隧道','麻祖|萬字大叔|紅中哥'],
  '碳碳族':['天氣晴 法術解析 魔法反制','碳交易所|碳中和|碳稅','藍碳王|節能補充員|金碳子']
};
const bomb=c=>c?.name?.includes('魔法炸彈客');
const engine=(p,c)=>!!c&&!!meta[p.rival]?.[2].split('|').some(k=>c.name.includes(k));
function respond(p,chain,s,hasBomb,hasCounter) {
  const spell=chain.at(-1).card;
  const threats=meta[p.rival]?.[1].split('|')||[];
  const key=threats.findIndex(k=>spell.name.includes(k));
  const mine=chain[0].owner==='opponent';
  const root=chain[0].card;
  const guard=mine && (root.art_subtype==='場地'||match(root,p.core)||match(root,p.open)||/大雷擊|山羊術/.test(root.name));
  const danger=key>=0||guard||spell.art_subtype==='場地'||/大雷擊|紅星獎盃|復活術|復活膠囊/.test(spell.name);
  const protect=/山羊術|塗毒|小陷阱|打斷你一下|星空/.test(spell.name)&&
    [...s.field.enemy_front,...s.field.enemy_back].some(u=>u&&(stars(u.card)>=4||match(u.card,p.core)||match(u.card,p.open)));
  const finish=s.remaining<=2||s.own>=18||s.rival>=18||s.call;
  const decisive=finish&&/招魂|和平巨人|反制|法術保護|無效化|削弱藥水|睡眠反擊拳|山羊術|塗毒|法力回收壺|小陷阱/.test(spell.name);
  // Exile a recurring engine. Prefer cheaper counters against secondary threats.
  if(hasBomb && (key===0||/快樂墓園|野神殿的後花園|恐怖的井/.test(spell.name)))return 'bomb';
  if(hasCounter&&(danger||protect||decisive||mine||Number(spell.mana)>=3||/招魂|和平巨人/.test(spell.name)))return 'counter';
  if(hasBomb&&(danger||protect||decisive||(p.style==='A'&&/和平巨人/.test(spell.name)&&s.own>=10)))return 'bomb';
  return 'pass';
}
function discard(p,hand,s) {
  const score=c=>bomb(c)&&s.left?150:match(c,p.core)?70:match(c,p.open)?45:
    c.type==='unit'?stars(c)*5+atk(c):/反制|山羊術|解析|保護|削弱|反擊拳/.test(c.name)?36:5;
  return hand.reduce((a,c,i)=>score(c)<score(hand[a])?i:a,0);
}
// One policy per faction. Only adjust legal choices; never replace the rule checks.
let model=window.XLWSelfPlaySeed || {version:1,generation:0,policies:{}};
function adopt(next){
  if(next?.version!==1 || !Number.isSafeInteger(next.generation) || next.generation<=model.generation ||
    !races.every(r=>Array.isArray(next.policies?.[r])&&next.policies[r].length===8&&
      next.policies[r].every(v=>Number.isFinite(v)&&Math.abs(v)<=1)))return false;
  model=next;
  return true;
}
// Only use the public faction, even if a custom deck has a misleading name.
function faction(source,name) {
  const counts=new Map();
  for(const c of source)if(races.includes(c.faction))counts.set(c.faction,(counts.get(c.faction)||0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]||races.find(r=>name.includes(r))||'';
}
const packages=[
  [],
  ['駁回!!','觀光阿姨','緊急徵招','山羊術','鬧鐘人','和平巨人'],
  ['駁回!!','中星城菁英','封印騎士','山羊術','娜娜','睡眠反擊拳'],
  ['駁回!!','和平巨人','削弱藥水','觀光阿姨','山羊術','中星城菁英']
];
// Validated against held-out shuffles. A missing table falls back to the guide.
const playbook=window.XLWMatchups||{};
function build(pool, race, rival, preset, weights, variant) {
  if (!races.includes(race)) race=choose(races);
  const counter=(meta[rival]?.[0]||'魔法反制 削弱藥水').split(' ');
  const plans=profiles.filter(p=>p.race===race);
  const route=playbook[race]?.[rival];
  variant=variant??(route&&(!preset||route[0]===preset.id)?route[1]:0);
  const preferred=/獸人|喵喵賊|進化野人/.test(rival)?'B':/骷髏人|特殊旅人/.test(rival)?'R':'A';
  const profile={...(preset||plans.find(p=>p.id===route?.[0])||choose([...plans,...plans.filter(p=>p.style===preferred)])),rival,counter,variant,weights:weights||model.policies[race]};
  const {open,core,ids,style,title}=profile;
  const support=['魔法反制','法術保護','山羊術','睡眠反擊拳','削弱藥水','法術解析','大雷擊'];
  const candidates=pool.filter(c=>c.deck_eligible!==false && [race,'中立'].includes(c.faction)
    && ['unit','magic'].includes(c.type) && !/^(TOKEN|DEC)-/.test(c.id)).map(c=>{
    const index=ids.indexOf(c.id);
    const value=(match(c,open)?200:match(c,core)?140:0)
      +(index<0?0:index<20?82-index:32)+(match(c,counter)?75:0)
      +(match(c,support)?21:0)+(c.faction===race?13:0)
      +(flightRivals.has(rival)&&!match(c,open)&&!match(c,core)?
        (printedFlight(c)&&c.name!=='貪婪蝙蝠'?35:/^(山羊術|大雷擊)$/.test(c.name)?20:0):0)
        +(style==='A'?atk(c):stars(c))+(variant?0:Math.random()*3)
      +(c.type==='unit'?stars(c)*3+atk(c)*1.5-Number(c.tribute||0)*6:0)
      +(/骷髏|虛擬|妖怪/.test(rival)?(/騎士喵|刪檔野人/.test(c.name)?150:c.name.includes('瘟疫喵')?-300:0):0);
    const w=profile.weights;
    // Hold guide core, compulsory tech and early plays fixed. Evolve the flex slots.
    let delta=0;
    if(w&&!match(c,open)&&!match(c,core)){
      const unit=c.type==='unit';
      delta=w[0]*(unit?Math.min(5,stars(c))*6:0)
          +w[1]*(unit?Math.min(8,atk(c))*4:0)
          +w[2]*(unit&&!+c.tribute?20:0)
          +w[3]*(match(c,support)||match(c,counter)?24:0);
    }
    if(variant&&c.type==='unit'){
      delta+=stars(c)*6+Math.min(7,atk(c))*2-(+c.tribute||0)*10;
      if(c.name==='天狗'||/當你場上沒有單位時，才可以打出|只能透過.*召喚/.test(c.effect_text))delta-=75;
    }
    return {c,value:value+delta};
  }).sort((a,b)=>b.value-a.value);
  const cards=[],seen=new Set();
  let mana=0,god=false;
  function add(c) {
    const key=c.name.replace(/\s|[（(].*?[）)]/g,'');
    const divine=XLWGodRules.isGod(c);
    if (seen.has(key)||cards.length===20||god&&divine||mana+(+c.mana||0)>15) return;
    seen.add(key);
    const overload=String(c.keywords).includes('超載')||c.effect_text?.includes('超載');
    const copies=overload&&!divine ? Math.max(1,Math.min(3,ids.slice(0,20).filter(id=>id===c.id).length)) : 1;
    for(let i=0;i<copies&&cards.length<20&&mana+(+c.mana||0)<=15;i++){
      cards.push(c); mana+=+c.mana||0;
    }
    god ||= divine;
  }
  const reserve=name=>{
    const entry=candidates.find(x=>x.c.name===name);
    if(entry)add(entry.c);
  };
  reserve('魔法炸彈客');
  for(const name of counter.slice(0,2))reserve(name);
  // Preserve signature gods. Pick a finisher only if the guide has no required god.
  const signature=candidates.find(({c})=>XLWGodRules.isGod(c)&&(match(c,open)||match(c,core)));
  if(signature)add(signature.c);
  else if(/妖精|藝術品/.test(rival)&&style==='A')reserve('盾甲騎士 巨蟹座');
  else reserve('禁忌女巫 蛇夫座');
  // Spend only flexible slots on the matchup package, keeping faction engines.
  if(variant){
    for(const {c} of candidates)if(c.faction===race&&(match(c,core)||match(c,open))&&cards.length<9)add(c);
    for(const name of packages[variant])if(cards.length<13)reserve(name);
  }
  if(race==='喵喵賊'){
    for(const name of ['叮噹喵','老喵','喵女','次元突擊喵','幽靈喵','雙子喵'])reserve(name);
  }
  // Reserve one low-cost aerial answer against flight-capable factions before filler.
  // The normal add() guard still enforces faction, mana, duplicate and god limits.
  if(flightRivals.has(rival)&&!cards.some(printedFlight)){
    const air=candidates.find(({c})=>printedFlight(c)&&!+c.tribute&&c.name!=='貪婪蝙蝠');
    if(air)add(air.c);
  }
  if(style==='B')reserve('觀光阿姨');
  else reserve('櫻花女武士');
  if(/喵喵賊|獸人|勇者公會/.test(rival))reserve('鬧鐘人');
  else reserve('中星城菁英');
  // Secure the deck engine before optional interaction.
  for(const {c} of candidates)if(c.type==='magic'&&match(c,open))add(c);
  if(!cards.some(c=>/反制|法術解析|法術保護/.test(c.name)))reserve(style==='A'?'法術解析':'魔法反制');
  for(const {c} of candidates)if(c.type==='unit'&&!+c.tribute&&!bomb(c)&&!c.effect_text?.includes('只能通')){
    if(cards.filter(x=>x.type==='unit'&&!+x.tribute&&!bomb(x)).length>=5)break;
    add(c);
  }
  for(const {c} of candidates)if(c.faction===race&&cards.filter(x=>x.faction===race).length<6)add(c);
  for(const {c} of candidates)if(c.type==='unit'&&cards.filter(x=>x.type==='unit').length<11)add(c);
  for(const {c} of candidates)if(c.type==='magic'&&cards.filter(x=>x.type==='magic').length<5)add(c);
  for(const {c} of candidates)add(c);
  if(cards.length!==20) throw Error('卡庫不足，無法組成 '+race);
  return {profile,race,title,cards};
}
const suitableEarly=c=>!+c.tribute&&!/大雷擊|天氣晴/.test(c.name);
function redraw(ai,shuffle) {
  const p=ai.expert, hand=ai.hand;
  const has=k=>hand.some(c=>c.name.includes(k));
  const reset=p.id==='N05'&&!has('找不到飛斧') || p.id==='N10'&&!has('快樂墓園')&&!has('小布');
  const out=[];
  for(let i=0;i<hand.length;i++){
    const c=hand[i];
    const keep=p.id==='N04'?c.type==='magic':match(c,p.open)
      && !(p.id==='N10'&&has('小布')&&c.name.includes('快樂墓園'));
    if(p.variant&&((p.counter.includes(c.name)&&suitableEarly(c))||/緊急徵招|駁回!!/.test(c.name)))continue;
    if(!bomb(c)&&(reset||!(keep||match(c,['觀光阿姨','蛇夫座','櫻花女武士'])||(!+c.tribute&&c.type==='unit'&&stars(c)>=3)))){out.push(c);hand[i]=ai.deck.pop();}
  }
  ai.deck.push(...out);
  shuffle(ai.deck);
}
function loss(p,c,s) {
  return stars(c)*5+(s.remaining===1?0:(match(c,p.core)?14:0)+atk(c)/2);
}
function rank(p,c,s,tributes=[]) {
  const board=[...s.field.enemy_front,...s.field.enemy_back].filter(Boolean);
  const has=k=>board.some(u=>u.card.name.includes(k));
  const held=k=>s.hand.some(x=>x.name.includes(k));
  const is=k=>c.name.includes(k);
  const final=s.remaining===1;
  const count=board.length+1-tributes.length;
  const opp=[...s.field.player_front,...s.field.player_back].filter(Boolean).length;
  const oph=is('蛇夫座')||board.some(u=>u.card.name.includes('蛇夫座')&&!tributes.some(t=>t.unit===u));
  let v=stars(c)*(final?10:5)-tributes.reduce((n,t)=>n+loss(p,t.unit.card,s)*(final?2:1),0);
  if (is('天秤座')) v+=s.rival>=15?48:-65;
  if(final)return 15*(stars(c)-tributes.reduce((n,t)=>n+stars(t.unit.card),0))+(is('天秤座')&&s.rival>=15?48:0);
  if(s.stopCall&&opp-board.length>=3)v+=(count-board.length)*45;
  if(!s.call&&s.remaining===Infinity&&count-opp>=(oph?3:4))v+=95;
  if(!s.call&&s.remaining===Infinity&&oph&&count-opp===2&&count<10)v+=24;
  if(tributes.length&&s.turn<=4&&count===1)v-=8;
  const projected=s.own+stars(c)-tributes.reduce((n,t)=>n+stars(t.unit.card),0);
  const finish=oph?15:20;
  const tactical=s.tactical??(typeof phase!=='undefined'&&phase==='戰術階段');
  const canFollow=!tactical&&s.turn>1&&count<10;
  const next=canFollow?followups(s,c,count):[];
  const extra=!canFollow?0:Math.max(1,...next.map(stars));
  const reach=projected+extra;
  if(!s.call&&s.remaining===Infinity&&(reach>=finish||canFollow&&count+1-opp>=(oph?3:4)))v+=110;
  if(s.stopCall&&(s.condition??window.XLW_callGameCondition)===2)v+=(count-board.length)*110;
  // Keep resource engines online before converting their board into points.
  if(!/發電獸|特殊旅人|骷髏人/.test(p.race)||s.remaining<5)v+=(projected-s.own)*7+extra*3;
  if(s.stopCall&&(s.condition??window.XLW_callGameCondition)===3)v-=100*(count-board.length);
  if(tactical&&!s.call&&s.remaining===Infinity&&projected>=finish)v+=200;
  if(s.remaining===Infinity&&!s.call&&projected>=finish)v+=60;
  if(is('傲慢')&&projected<s.rival-2)return -100;
  if(is('蛇夫座'))v+=18;
  if(is('觀光阿姨')&&board.length<7)v+=24;
  if(is('始皇帝')&&board.some(u=>u.tapped))return -1000;
  // A tribute unit can be followed by a free tactical play, never the reverse.
  if(tributes.length&&s.hand.some(x=>x!==c&&x.type==='unit'&&!+x.tribute&&!bomb(x)))v+=12;
  const fights=s.field.player_front.map((u,i)=>!s.field.enemy_front[i]&&(u||s.field.player_back[i])).filter(Boolean);
  v+=Math.max(0,...fights.map(u=>atk(c)>=Number(u.card.attack)?stars(u.card)*4+(engine(p,u.card)?19:0):0));
  v+=stars(c)*3+atk(c);
  if(match(c,['觀光阿姨','小魔隊長','小魔護士','米兒','喵女','造墓者小布','前線指揮家','神父野人']))v+=20;
  if(is('封印騎士')&&/骷髏|虛擬|妖怪/.test(p.rival))v+=12;
  v+=atk(c)*(p.style==='A'?3:1)+(match(c,p.open)&&s.turn<=5?12:0)+(match(c,p.core)?12:0);

  if(is('傲慢')||is('前線指揮家')||is('喵女')||is('造墓者小布')) v+=48;
  if(is('水瓶座')&&(held('後花園')||held('恐怖的井'))) v+=60;
  if(is('賢者')) v+=board.filter(u=>u.card.name.includes('金幣小魔')).length*16;
  if(is('小魔寶箱')&&has('賢者')) v+=28;
  if(is('米兒')&&held('緊急徵招')) v+=65;
  if(is('八手觀音')&&board.length<8) v-=38;
  if(is('找不到飛斧')) v+=s.turn>=4||held('戴比')?46:-40;
  if(is('地熱發電獸')&&has('地熱發電獸')) v+=32;
  if(is('艾列克斯')&&has('獨眼小僧')) v+=32;
  if(is('醫療喵')&&s.turn<5) v-=30;
  if(canFollow&&!s.call&&s.remaining===Infinity&&projected<finish&&reach>=finish)v+=26;
  if(s.remaining<=3&&s.own<s.rival) v+=stars(c)*4;
  const w=p.weights;
  if(w)v+=w[4]*(projected-s.own)*4+w[5]*atk(c)*3+w[6]*(match(c,p.core)||match(c,p.open)?12:0);
  return v;
}
function priority(p,c) {
  return stars(c)*3+(engine(p,c)?18:0)+(/蛇夫座|賢者|傲慢|觀光阿姨|前線指揮家|小魔護士|神父野人|米兒/.test(c.name)?13:0);
}
function slot(p,c,f) {
  const shield=c.attack==='盾'||match(c,['香蕉','藥水NPC']);
  let best=-Infinity,result;
  for(const zone of ['enemy_front','enemy_back']) f[zone].forEach((u,i)=>{
    if(u||zone==='enemy_back'&&f.enemy_front.some(x=>!x)) return;
    const front=zone==='enemy_front', foe=f.player_front[i]||f.player_back[i];
    const wings=printedFlight(c), airborne=[f.player_front[i],f.player_back[i]].some(flight);
    let v=front?1:0;
    if(front&&match(c,['蛇夫座','傲慢','觀光阿姨','賢者','米兒','指揮家'])&&!foe)v+=32;
    if(shield) v+=front?18+(f.enemy_back[i]?6:0):0;
    else if(!front&&f.enemy_front[i]) v+=atk(c)<=3||p.style==='B'?12:2;
    if(foe&&front&&!shield) v+=atk(c)>=Number(foe.card.attack)?(p.style==='A'?16:5)+stars(foe.card)*4+(engine(p,foe.card)?22:0):-12;
    if(front&&shield&&f.enemy_back[i])v+=stars(f.enemy_back[i].card)*3;
    if(front&&foe&&match(c,p.core)&&atk(c)<atk(foe.card))v-=15;
    if(front){
      const protectedValue=f.enemy_back[i]?priority(p,f.enemy_back[i].card):0;
      if(foe){
        if(!shield&&atk(foe.card)>=atk(c)&&(!atk(c)||atk(foe.card)>atk(c)))v-=priority(p,c)+7;
        if(shield||atk(c)>atk(foe.card))v+=protectedValue;
        if(foe.card.keywords?.includes('劇毒')||foe.card.name.includes('牆壁上的香蕉'))v-=14;
      }else if(!shield)v+=Math.min(12,priority(p,c)/2);
    }else{
      const guard=f.enemy_front[i]?.card;
      v+=guard?.attack==='盾'?16:Math.min(9,Number(guard?.attack)||0);
      if(foe&&atk(foe.card)>=atk(guard)&&guard?.attack!=='盾')v-=8;
    }
    if(c.name.includes('賢者')) v+=i*3;
    if(c.name.includes('小魔寶箱')&&i>0&&i<4) v+=9;
    if(c.name.includes('凱特琳')) v-=i*3;
    if(c.name.includes('燃油發電獸')) for(const j of [i-1,i+1]){
      const neighbor=f[zone][j]?.card;
      if(neighbor) v+=neighbor.art_subtype==='電廠'?10:-20;
    }
    if(wings && front && foe && !flight(foe))v+=18;
    if(wings && airborne)v+=12;
    if(!wings && flight(foe) && !f.player_back[i])v-=14;
    if(v>best){best=v;result=[zone,i];}
  });
  return result;
}
// Estimate the best legal formation follow-up without looking at either deck or the rival hand.
function followups(s,skip,count){
  if(count>=10)return [];
  return s.hand.filter(x=>x!==skip&&x.type==='unit'&&!bomb(x)&&!+x.tribute&&
    !/只能通|只能透過/.test(x.effect_text)&&x.name!=='天狗'&&
    !(count&&x.name==='海中的干貝 火野貝')&&
    (typeof getCardTributeCost!=='function'||!getCardTributeCost(x))&&
    (typeof xlwBlueStarRequirement!=='function'||!xlwBlueStarRequirement(x,false)));
}
// Paired rollouts favored lane aggregation for these factions. Preserve learned
// thresholds for decks that rely on protecting an engine or racing the draw pile.
const aggregateLanes=new Set(['獸人','藝術品','妖精','勇者公會','植物園']);
function laneThreshold(p,c,d,s,gain){
  if(engine(p,d)||s.remaining<=2&&s.own<s.rival)return true;
  if(p.style==='A'&&/偷襲/.test(c.effect_text))return true;
  if(p.weights?.[7]&&p.id!=='N13'&&s.remaining>2){
    const edge=stars(d)-gain+p.weights[7]*2;
    if(edge>=1&&stars(d)>0)return true;
    if(edge<=-1&&stars(d)<4)return false;
  }
  if(stars(d)<gain&&stars(d)<3&&s.remaining>2)return false;
  if(p.style==='A'||stars(d)>=4)return true;
  if(p.id==='N13'||s.hand.some(x=>x.name.includes('始皇帝'))) return false;
  if(p.id==='N10'&&s.remaining>5) return false;
  return stars(d)>=3||match(d,['賢者','米兒','前線指揮家','法務員','傲慢']);
}
// One formation is forgone for the whole attack phase, not once per lane.
function pressure(p,c,d,s){
  const f=s.field, friends=f.enemy_front.concat(f.enemy_back).filter(Boolean);
  const foes=f.player_front.concat(f.player_back).filter(Boolean);
  const diff=friends.length-foes.length;
  const oph=typeof window.hasOphiuchusOnField==='function'?window.hasOphiuchusOnField(false):friends.some(u=>u.card.name.includes('蛇夫座'));
  if(aggregateLanes.has(p.race)&&friends.some(u=>u.attacking))return true;
  const spare=followups(s,null,friends.length);
  const gain=friends.length===10?0:Math.max(1,...spare.map(stars));
  if(s.stopCall){
    if((s.condition??window.XLW_callGameCondition)===3)return false;
    if((s.condition??window.XLW_callGameCondition)===2&&friends.length<10&&-diff===(foes.some(u=>u.card.name.includes('蛇夫座'))?3:4))return false;
    return true;
  }
  if(!s.call&&s.remaining===Infinity&&friends.length<10&&!window.xlwIsShenaOnField?.()){
    if(diff+1===(oph?3:4)||s.own<(oph?15:20)&&s.own+gain>=(oph?15:20)||
       (spare.some(x=>x.name.includes('蛇夫座'))&&(diff>=2||s.own>=14)))return false;
  }
  if(p.id==='N15'&&c.name.includes('地熱發電獸'))return true;
  if(!aggregateLanes.has(p.race))return laneThreshold(p,c,d,s,gain);
  let value=0;
  for(let i=0;i<5;i++){
    const a=f.enemy_front[i]||f.enemy_back[i];
    if(!a)continue;
    const b=[f.player_front[i],f.player_back[i]].find(u=>u&&(!flight(u)||flight(a)));
    if(!a||!b||a.tapped||a.card.attack==='盾')continue;
    const az=f.enemy_front[i]?'enemy_front':'enemy_back',bz=f.player_front[i]?'player_front':'player_back';
    if(a.card!==c){
      if(/無法進攻/.test(a.card.effect_text)||b.card.keywords?.includes('劇毒')||b.card.name.includes('牆壁上的香蕉'))continue;
      if(typeof xlwAttackTargetBlock==='function'){
        if(xlwAttackTargetBlock(a,az,i,bz,i)||getUnitAtk(a,az,i)<getUnitAtk(b,bz,i,true))continue;
      }else if(atk(a.card)<Number(b.card.attack)||b.card.attack==='盾')continue;
    }
    const target=a.card===c?d:b.card;
    value+=stars(target)+(engine(p,target)?3:0)+(/偷襲/.test(a.card.effect_text)?2:0);
  }
  const caution=(p.weights?.[7]||0)*0.6;
  return value>=Math.min(3,gain)-caution || engine(p,d) || (p.style==='A'&&/偷襲/.test(c.effect_text));
}
function attack(p,c,d,s) {
  const f=s.field||{};
  const a=[...(f.enemy_front||[]),...(f.enemy_back||[])].find(u=>u?.card===c);
  const b=[...(f.player_front||[]),...(f.player_back||[])].find(u=>u?.card===d);
  if((b?flight(b):printedFlight(d))&&!(a?flight(a):printedFlight(c)))return false;
  if(!s.stopCall&&s.remaining>2&&/牆壁上的香蕉/.test(d.name)&&!c.effect_text?.includes('除外'))return false;
  if(!s.stopCall&&s.remaining>2&&d.keywords?.includes('劇毒')&&priority(p,c)>priority(p,d)+4)return false;
  if(s.remaining===1||c.attack==='盾')return false;
  return pressure(p,c,d,s);
}
window.XLWExpert={printedFlight,flight,priority,faction,adopt,get generation(){return model.generation},meta,engine,bomb,respond,discard,profiles,races,build,redraw,loss,rank,slot,attack};
if(typeof document!=='undefined') document.addEventListener('DOMContentLoaded',()=>{
  const select=document.getElementById('expertRace');
  for(const race of races) select.add(new Option(race+(profiles.some(p=>p.race===race&&p.id.startsWith('G'))?'（通用策略）':''),race));
  const mode=document.getElementById('aiDifficulty');
  const sync=()=>document.getElementById('prebattleEnemyGroup').classList.toggle('expert',mode.value==='expert');
  mode.addEventListener('change',sync);
  sync();
});
})();

// Snapshot per new match. In-flight games keep their original profile and weights.
if(typeof document!=='undefined'){
  let last=0;
  const refresh=()=>{
    if(Date.now()-last<300000)return;
    last=Date.now();
    fetch('/api/expert/selfplay',{cache:'no-store'})
      .then(r=>r.ok?r.json():null).then(x=>window.XLWExpert.adopt(x?.model)).catch(()=>{});
  };
  refresh();
  document.addEventListener('DOMContentLoaded',()=>document.getElementById('aiDifficulty')?.addEventListener('change',refresh));
}
