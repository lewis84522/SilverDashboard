/* species-other.js — invertebrates, reptiles, rays and other body plans */
'use strict';
(function (A) {
  const S = A.defSpecies;

  /* ═════════ 甲壳 ═════════ */
  S('mantis', '雀尾螳螂虾', 'Odontodactylus scyllarus', { w: 'S', t: [22, 28], cm: 18, len: 1.75, cls: 'crust', yrs: 6, tier: 3, hab: 'crawl', spd: 1.1, burst: 3, diet: ['snail', 'crust', 'echi', 'fish', 'meat', 'worm'], gape: 1.1, crush: 1, armor: 2, hunt: 'punch', act: 'punch', kin: 1, den: 1, solo: 1, fact: '出拳速度约 23 米/秒，加速度堪比小口径子弹，气泡溃灭瞬间产生高温与闪光；眼睛有 12 种以上光感受器。',
    m: { k: 'mantis' } });
  S('spearer', '斑马螳螂虾', 'Lysiosquillina maculata', { w: 'S', t: [22, 28], cm: 38, len: 2.5, cls: 'crust', yrs: 15, tier: 3, rare: 1, hab: 'crawl', spd: .8, burst: 2.4, diet: ['fish', 'crust', 'meat', 'ceph'], gape: .6, armor: 1, hunt: 'punch', act: 'spear', kin: .9, den: 1, solo: 1, fact: '最大的螳螂虾，属“穿刺型”：埋伏在沙洞口，用带倒刺的长矛叉鱼。一生只有一个伴侣。',
    m: { k: 'mantis', spear: 1, body: ['#e8d8a8', '#2c2620'], leg: '#d8c890', tail: ['#e8c83a', '#3a6a8a'], club: '#f0e4bc', ant: '#e8c878' } });
  S('cherry', '樱花虾', 'Neocaridina davidi', { w: 'F', t: [18, 28], ph: [6.4, 8], cm: 3, len: .5, cls: 'crust', yrs: 1.6, hab: 'crawl', spd: .5, school: .3, diet: ['algae', 'detritus', 'flake'], brood: [5, 12], fact: '雌虾把卵抱在腹部不停扇动，一个月左右孵出迷你成虾。',
    m: { k: 'shrimp', body: ['#e01818', '#a80c10'], alpha: 1 } });
  S('cleaner', '清洁虾', 'Lysmata amboinensis', { w: 'S', t: [22, 28], cm: 6, len: .85, cls: 'crust', yrs: 3, hab: 'crawl', spd: .5, diet: ['detritus', 'meat', 'flake', 'worm'], clean: 1, fact: '开“清洁站”给大鱼剔寄生虫，连海鳝和石斑都会张嘴排队等它。',
    m: { k: 'shrimp', body: ['#f0b050', '#d01820'], stripe: '#fbf8f0', ant: '#ffffff', antL: 1.2 } });
  S('harlequin', '小丑虾（油彩蜡膜虾）', 'Hymenocera picta', { w: 'S', t: [22, 28], cm: 5, len: .85, cls: 'crust', yrs: 5, rare: 1, tier: 2, hab: 'crawl', spd: .35, diet: ['echi'], gape: 9, crush: 1, hunt: 'grab', fact: '只吃海星，两只虾合力把海星掀翻，从脚尖开始吃上好几天。',
    m: { k: 'shrimp', body: ['#fbf2ea', '#e87a9a'], blot: ['#e86a8a', '#6a7ad0'], paddle: 1, ant: '#f0c0c8', antL: .35 } });
  S('pistol', '枪虾', 'Alpheus randalli', { w: 'S', t: [23, 27], cm: 4, len: .75, cls: 'crust', yrs: 4, rare: 1, tier: 1, hab: 'crawl', spd: .5, diet: ['detritus', 'crust', 'worm', 'flake'], gape: .55, hunt: 'punch', act: 'snap', fact: '大钳合拢射出空化气泡，瞬间温度可达数千度，声音超过 200 分贝，是海里最吵的动物之一。',
    m: { k: 'shrimp', body: ['#f4ece0', '#d83a2a'], stripe: '#d84030', snap: 1, antL: .7 } });
  S('crayfish', '蓝魔虾（螯虾）', 'Procambarus alleni', { w: 'F', t: [18, 27], ph: [6.8, 8.2], cm: 10, len: 1.35, cls: 'crust', yrs: 4, tier: 2, hab: 'crawl', spd: .7, diet: ['plant', 'detritus', 'snail', 'fish', 'crust', 'meat', 'worm'], gape: .42, crush: 1, armor: 1, kin: .8, night: 1, hunt: 'grab', act: 'pinch', fact: '见什么夹什么，还会“修剪”掉整缸水草；遇险时猛甩尾巴倒着弹射逃走。',
    m: { k: 'lobster', body: ['#1a5ae8', '#0a2a8a'], claw: 1, spikes: 0 } });
  S('lobster', '波士顿龙虾', 'Homarus americanus', { w: 'S', t: [4, 18], cm: 45, len: 2.6, cls: 'crust', yrs: 50, tier: 2, hab: 'crawl', spd: .6, diet: ['detritus', 'snail', 'crust', 'echi', 'meat', 'fish'], gape: .36, crush: 1, armor: 2, kin: .8, night: 1, hunt: 'grab', act: 'pinch', vol: 300, fact: '用膀胱里的尿液在打斗中传递身份信息；左右螯分工，一只碾碎一只切割。',
    m: { k: 'lobster', body: ['#3a3426', '#9a4a1e'], claw: 1.35, spikes: .4 } });
  S('spiny', '锦绣龙虾', 'Panulirus ornatus', { w: 'S', t: [22, 29], cm: 40, len: 2.4, cls: 'crust', yrs: 20, tier: 1, hab: 'crawl', spd: .7, diet: ['snail', 'echi', 'detritus', 'meat', 'crust'], gape: .3, crush: 1, armor: 2, night: 1, school: .3, vol: 300, fact: '没有大钳，靠带刺触角防身；迁徙时会排成一列首尾相接地行军。',
    m: { k: 'lobster', body: ['#2a8a7a', '#1a3a5a'], band: '#f4d8a0', claw: 0, spikes: 1, antL: 1.35, antR: .012, leg: '#f0c890' } });
  S('fiddler', '招潮蟹', 'Tubuca arcuata', { w: 'B', t: [22, 30], ph: [7.2, 8.6], cm: 4, len: .85, cls: 'crust', yrs: 3, hab: 'crawl', spd: .8, diet: ['detritus', 'algae', 'meat'], gape: .1, armor: 1, school: .3, kin: .3, act: 'wave', fact: '雄蟹的大钳能占体重一半，用来挥舞求偶，吃饭只能靠小钳。',
    m: { k: 'crab', body: ['#22262c', '#d8b04a'], leg: '#c8452a', claw: '#ff7a3a', clawS: [1.9, .45], w: 1.35, eyeS: .14 } });
  S('pompom', '拳击蟹', 'Lybia tessellata', { w: 'S', t: [23, 28], cm: 2.5, len: .62, cls: 'crust', yrs: 4, rare: 2, hab: 'crawl', spd: .45, diet: ['detritus', 'plankton', 'meat'], gape: .1, venom: 1, act: 'wave', fact: '两只钳子各握一朵活海葵当“拳击手套”，丢了一朵就把另一朵撕成两半克隆。',
    m: { k: 'crab', body: ['#f0d8b0', '#7a3a2a'], leg: '#e8a878', claw: '#e8c8a0', clawS: [.7, .7], pom: 1, maze: 1, w: 1.15 } });
  S('emerald', '翡翠蟹', 'Mithraculus sculptus', { w: 'S', t: [22, 28], cm: 5, len: .85, cls: 'crust', yrs: 4, hab: 'crawl', spd: .45, night: 1, diet: ['algae', 'detritus', 'meat'], gape: .16, armor: 2, crush: 1, fact: '少数愿意吃掉气泡藻的动物，礁缸里的“除草工”。',
    m: { k: 'crab', body: ['#1a6a4a', '#0e4030'], leg: '#22785a', claw: '#2a8a68', clawS: [1, 1], w: 1.1 } });
  S('spidercrab', '甘氏巨螯蟹（杀人蟹）', 'Macrocheira kaempferi', { w: 'S', t: [6, 15], cm: 330, len: 3.6, cls: 'crust', yrs: 80, tier: 2, rare: 2, hab: 'crawl', spd: .45, diet: ['detritus', 'meat', 'snail', 'echi', 'crust', 'fish'], gape: .2, crush: 1, armor: 3, vol: 3000, brood: [1, 1], fact: '腿展近 4 米，是现存最大的节肢动物；其实性格温和，多以腐食为生。',
    m: { k: 'crab', body: ['#d8562a', '#f0a070'], leg: '#e86a34', claw: '#f0b890', clawS: [.55, .55], w: .95, legL: 3.1, bodyS: .36, long: 1, band: '#f8e0c8' } });
  S('hermit', '寄居蟹', 'Dardanus megistos', { w: 'S', t: [22, 28], cm: 12, len: 1, cls: 'crust', yrs: 15, tier: 1, hab: 'crawl', spd: .5, diet: ['detritus', 'algae', 'meat', 'snail'], gape: .3, crush: 1, armor: 2, fact: '长大就要换壳，有时会排成长队按大小依次“搬家”。',
    m: { k: 'hermit', body: ['#c8301c', '#f0e0d0'], shell: ['#d8b890', '#8a5a3a'] } });
  S('isopod', '大王具足虫', 'Bathynomus giganteus', { w: 'S', t: [2, 12], cm: 40, len: 1.7, cls: 'crust', yrs: 25, rare: 2, hab: 'crawl', spd: .4, diet: ['detritus', 'meat', 'fish', 'echi'], gape: .1, armor: 3, deep: 1, fact: '日本鸟羽水族馆的一只曾绝食五年多；遇险会像西瓜虫一样蜷起来。',
    m: { k: 'isopod', body: ['#b09890', '#80686a'] } });
  S('triops', '三眼恐龙虾', 'Triops cancriformis', { w: 'F', t: [18, 28], ph: [7, 9], cm: 7, len: .9, cls: 'crust', yrs: 1, rare: 2, hab: 'crawl', spd: .9, diet: ['detritus', 'algae', 'worm', 'flake', 'crust'], gape: .22, kin: .2, brood: [5, 10], fact: '外形两亿多年几乎没变，干卵可休眠几十年，遇水几周内走完一生。',
    m: { k: 'triops', body: ['#6a6a3a', '#a89a5a'] } });
  S('horseshoe', '中国鲎', 'Tachypleus tridentatus', { w: 'S', t: [16, 28], cm: 60, len: 2.4, cls: 'crust', yrs: 25, rare: 2, hab: 'crawl', spd: .4, diet: ['worm', 'snail', 'detritus'], gape: .2, crush: 1, armor: 3, vol: 500, fact: '四亿年前就长这样；蓝色血液能检测细菌内毒素。在中国是国家二级保护动物。',
    m: { k: 'horseshoe', body: ['#5a5a32', '#8a7a48'] } });
  S('waterbug', '桂花蝉（田鳖）', 'Lethocerus indicus', { w: 'F', t: [18, 30], ph: [6, 8], cm: 8, len: 1.2, cls: 'insect', yrs: 2, tier: 2, rare: 2, hab: 'crawl', spd: .8, burst: 2.6, diet: ['fish', 'crust', 'amph', 'snail'], gape: .95, hunt: 'grab', act: 'bite', fact: '注入消化液把猎物化成汤再吸干，连小鱼、蛙和幼蛇都敢下手。',
    m: { k: 'waterbug', body: ['#5a4224', '#8a6a3c'] } });

  /* ═════════ 软体 / 头足 ═════════ */
  S('nerite', '斑马螺', 'Neritina natalensis', { w: 'F', t: [20, 29], ph: [7, 8.4], cm: 2.5, len: .55, cls: 'snail', yrs: 5, hab: 'glass', spd: .16, diet: ['algae', 'detritus'], armor: 1, brood: [1, 2], fact: '最能刮藻的螺之一，淡水里产卵却孵不出，所以不会爆缸。',
    m: { k: 'snail', shell: ['#e8b83a', '#1a140c'], foot: '#3a342c', turns: 2.4, stripe: 9 } });
  S('turbo', '蝾螺', 'Turbo fluctuosus', { w: 'S', t: [20, 28], cm: 5, len: .8, cls: 'snail', yrs: 8, hab: 'glass', spd: .14, diet: ['algae', 'detritus'], armor: 2, brood: [1, 3], fact: '礁缸除藻主力，力气大到能推倒小珊瑚。',
    m: { k: 'snail', shell: ['#8a8a6a', '#3a4a34'], foot: '#5a5a4a', turns: 3.2, stripe: 5, tall: 1.1 } });
  S('conesnail', '地纹芋螺（鸡心螺）', 'Conus geographus', { w: 'S', t: [22, 28], cm: 12, len: 1.1, cls: 'snail', yrs: 15, tier: 2, rare: 2, hab: 'crawl', spd: .14, night: 1, diet: ['fish', 'worm'], gape: .8, hunt: 'harpoon', act: 'venom', venom: 1, armor: 2, fact: '射出鱼叉状毒齿，毒液含胰岛素能让鱼群“低血糖昏迷”；对人可致命。',
    m: { k: 'cone', shell: ['#e8d0b0', '#9a4a26'], foot: '#a88a74' } });
  S('nudi', '西班牙舞娘', 'Hexabranchus sanguineus', { w: 'S', t: [22, 28], cm: 30, len: 1.4, cls: 'snail', yrs: 1, rare: 1, hab: 'crawl', spd: .25, night: 1, diet: ['coral', 'detritus'], toxic: 1, brood: [2, 4], fact: '受惊时展开裙边般的外套膜，像弗拉明戈舞者一样翻飞游走。',
    m: { k: 'nudi', body: ['#e81a2a', '#ff7a8a'], edge: '#fff0e8', gill: '#ff4a5a' } });
  S('seasheep', '海羊（叶羊）', 'Costasiella kuroshimae', { w: 'S', t: [22, 28], cm: .8, len: .5, cls: 'snail', yrs: .8, rare: 2, hab: 'crawl', spd: .1, diet: ['algae'], brood: [3, 7], fact: '把吃下去的藻类叶绿体“偷”来自己用，是会光合作用的动物。',
    m: { k: 'nudi', body: ['#e8f0e0', '#f8fcf4'], cerata: ['#3ac83a', '#ff8ac8'], face: 1 } });
  S('seaangel', '海天使', 'Clione limacina', { w: 'S', t: [-1, 10], cm: 5, len: .7, cls: 'snail', yrs: 2, rare: 2, hab: 'drift', z: [.3, .85], spd: .4, diet: ['plankton', 'snail'], gape: .3, tier: 1, deep: 1, brood: [2, 5], fact: '看似天使，捕食时头部裂开伸出六条触手，几秒内把海蝴蝶拽出壳。',
    m: { k: 'clione' } });
  S('clam', '砗磲', 'Tridacna maxima', { w: 'S', t: [23, 28], cm: 35, len: 1.7, cls: 'snail', yrs: 60, hab: 'sess', spd: 0, diet: ['light', 'plankton'], armor: 3, brood: [1, 1], fact: '外套膜里养着虫黄藻，靠“种地”为生；影子掠过时会立刻合拢。',
    m: { k: 'clam', mantle: ['#1a6ae8', '#2ad8c8'], shell: '#e8e0d0' } });
  S('nautilus', '鹦鹉螺', 'Nautilus pompilius', { w: 'S', t: [9, 21], cm: 20, len: 1.4, cls: 'ceph', yrs: 20, rare: 1, hab: 'hover', z: [.15, .8], spd: .5, night: 1, diet: ['crust', 'meat', 'detritus'], gape: .22, armor: 2, brood: [1, 1], fact: '靠气室调节浮力，倒着喷水前进，有 90 多条没有吸盘的触手。国家一级保护动物。',
    m: { k: 'nautilus' } });
  S('bluering', '蓝环章鱼', 'Hapalochlaena lunulata', { w: 'S', t: [22, 28], cm: 12, len: 1.1, cls: 'ceph', yrs: 1.8, tier: 2, rare: 1, hab: 'crawl', spd: .7, burst: 2.6, diet: ['crust', 'fish'], gape: .6, hunt: 'grab', act: 'rings', venom: 1, solo: 1, brood: [2, 5], fact: '一只的河豚毒素足以致命二十余人；平时黄褐色，发怒时蓝环闪烁。',
    m: { k: 'octo', body: ['#d8b050', '#f0dca0'], rings: '#1a6aff', arm: 1 } });
  S('gpo', '北太平洋巨型章鱼', 'Enteroctopus dofleini', { w: 'S', t: [6, 15], cm: 300, len: 3.2, cls: 'ceph', yrs: 4, tier: 3, rare: 1, hab: 'crawl', spd: .8, burst: 2.6, diet: ['crust', 'fish', 'snail', 'meat', 'ceph'], gape: .55, crush: 1, hunt: 'grab', act: 'ink', solo: 1, den: 1, vol: 1500, brood: [2, 5], fact: '会开瓶盖、走迷宫、认人脸；雌性一生产卵一次，守护到饿死。',
    m: { k: 'octo', body: ['#a8321c', '#e88a6a'], arm: 1.35, warts: 1 } });
  S('dumbo', '小飞象章鱼', 'Grimpoteuthis sp.', { w: 'S', t: [1, 9], cm: 25, len: 1.4, cls: 'ceph', yrs: 4, rare: 2, hab: 'hover', z: [.12, .7], spd: .4, diet: ['crust', 'worm', 'plankton'], gape: .12, deep: 1, brood: [1, 3], fact: '扇动一对“大象耳朵”悬停，能生活在 7000 米深的海底。',
    m: { k: 'dumbo', body: ['#e07f52', '#f8b98e'], ear: 1 } });
  S('vampsquid', '幽灵蛸（吸血鬼乌贼）', 'Vampyroteuthis infernalis', { w: 'S', t: [1, 9], cm: 30, len: 1.6, cls: 'ceph', yrs: 8, rare: 2, hab: 'hover', z: [.2, .75], spd: .5, diet: ['detritus', 'plankton'], act: 'cloak', deep: 1, brood: [1, 3], fact: '名字吓人却只吃“海雪”；遇敌时把触手翻卷成带刺斗篷，还会喷发光黏液。',
    m: { k: 'dumbo', body: ['#6a1420', '#a82a34'], ear: .75, web: 1, eyeC: '#3a8aff', glow: '#4ab0ff' } });
  S('cuttle', '火焰乌贼', 'Metasepia pfefferi', { w: 'S', t: [23, 28], cm: 8, len: 1.1, cls: 'ceph', yrs: 1.2, tier: 2, rare: 1, hab: 'hover', z: [.03, .3], spd: .4, burst: 2, diet: ['crust', 'fish'], gape: .4, hunt: 'grab', act: 'flash', toxic: 1, brood: [2, 5], fact: '皮肤像霓虹灯一样流动变色，肌肉有毒；常用腹部两个瓣“走路”。',
    m: { k: 'cuttle' } });

  /* ═════════ 刺胞 / 栉水母 ═════════ */
  S('moon', '海月水母', 'Aurelia aurita', { w: 'S', t: [8, 26], cm: 25, len: 1.5, cls: 'jelly', yrs: 1.4, hab: 'drift', z: [.3, .9], spd: .35, school: .3, diet: ['plankton', 'flake'], brood: [3, 7], fact: '没有大脑、心脏和血液，身体 95% 以上是水；四个马蹄形是它的生殖腺。',
    m: { k: 'jelly', bell: ['#a8c8f0', '#e0f0ff'], gonad: '#d0a0f0', arm: ['#d8e8ff', .55], tent: [64, .3], flat: .5, glow: .22 } });
  S('nettle', '太平洋海刺水母', 'Chrysaora fuscescens', { w: 'S', t: [8, 20], cm: 45, len: 2, cls: 'jelly', yrs: 1.4, tier: 2, hab: 'drift', z: [.4, .92], spd: .35, diet: ['plankton', 'fish', 'jelly'], gape: .3, hunt: 'sting', venom: 1, brood: [2, 5], fact: '金色伞盖下拖着数米长的蕾丝口腕，触手带有刺细胞。',
    m: { k: 'jelly', bell: ['#e07a1a', '#ffc060'], arm: ['#ffe0b0', 2.4], tent: [24, 2.3], tentC: '#a8341a', flat: .75, glow: .22 } });
  S('manowar', '僧帽水母', 'Physalia physalis', { w: 'S', t: [16, 28], cm: 30, len: 1.5, cls: 'jelly', yrs: 1, tier: 2, rare: 2, hab: 'float', z: [.97, 1], spd: .3, diet: ['fish', 'plankton'], gape: .6, hunt: 'sting', venom: 1, brood: [1, 3], fact: '它不是一只水母，而是由许多分工不同的个虫组成的群体；触手可长达数十米。',
    m: { k: 'manowar' } });
  S('comb', '栉水母', 'Mnemiopsis leidyi', { w: 'S', t: [4, 28], cm: 10, len: 1.05, cls: 'jelly', yrs: 1, rare: 1, hab: 'drift', z: [.25, .85], spd: .3, diet: ['plankton'], brood: [4, 8], fact: '八列纤毛栉板衍射出流动彩虹；可能是地球上最早分化的动物。',
    m: { k: 'comb' } });
  S('anemone', '公主海葵', 'Heteractis magnifica', { w: 'S', t: [23, 28], cm: 50, len: 1.8, cls: 'cnid', yrs: 60, hab: 'sess', spd: 0, diet: ['light', 'fish', 'plankton', 'meat'], gape: .16, hunt: 'sting', brood: [1, 1], fact: '触手刺细胞能麻痹小鱼，唯独小丑鱼靠体表黏液免疫。',
    m: { k: 'anemone', tent: ['#c8a86a', '#f0e8a8', '#d858c8'], col: '#a83a8a' } });
  S('carpet', '地毯海葵', 'Stichodactyla gigantea', { w: 'S', t: [23, 28], cm: 60, len: 2, cls: 'cnid', yrs: 60, tier: 2, rare: 1, hab: 'sess', spd: 0, diet: ['light', 'fish', 'crust', 'meat'], gape: .32, hunt: 'sting', brood: [1, 1], fact: '粘性极强，能抓住并吞下游得不小心的中型鱼。',
    m: { k: 'anemone', tent: ['#1a8ac0', '#3ac8e8', '#5ae0f0'], col: '#8a7a5a', carpet: 1 } });
  S('seapen', '海笔', 'Ptilosarcus gurneyi', { w: 'S', t: [6, 16], cm: 45, len: 1.9, cls: 'cnid', yrs: 14, rare: 1, hab: 'sess', spd: 0, diet: ['plankton', 'detritus'], brood: [1, 2], fact: '像插在沙里的羽毛笔，受触碰会发出绿光并缩进沙中。',
    m: { k: 'seapen', body: ['#ff7a2a', '#ffc890'] } });

  /* ═════════ 棘皮 / 蠕虫 ═════════ */
  S('starfish', '蓝指海星', 'Linckia laevigata', { w: 'S', t: [22, 28], cm: 25, len: 1.3, cls: 'echi', yrs: 10, hab: 'glass', spd: .08, diet: ['detritus', 'algae'], armor: 1, brood: [1, 2], fact: '断掉的一条腕能长成一只新海星，像拖着尾巴的彗星。',
    m: { k: 'star', body: ['#1b49d2', '#2f66e6'], arms: 5, thin: .142, disc: .088 } });
  S('sunflower', '向日葵海星', 'Pycnopodia helianthoides', { w: 'S', t: [6, 15], cm: 80, len: 2.4, cls: 'echi', yrs: 40, tier: 2, rare: 1, hab: 'crawl', spd: .3, diet: ['echi', 'snail', 'detritus', 'meat'], gape: .6, crush: 1, hunt: 'grab', vol: 300, brood: [1, 2], fact: '最快的海星，每分钟可爬约 1 米，是海胆的头号克星；因消瘦病极度濒危。',
    m: { k: 'star', body: ['#e8622a', '#f0a86a'], arms: 20, thin: .15, soft: 1 } });
  S('brittle', '蛇尾海星', 'Ophiothrix fragilis', { w: 'S', t: [8, 26], cm: 15, len: 1.3, cls: 'echi', yrs: 8, hab: 'crawl', spd: .5, night: 1, diet: ['detritus', 'plankton', 'meat'], brood: [2, 4], fact: '五条腕像蛇一样扭动，是棘皮动物里跑得最快的一类。',
    m: { k: 'star', body: ['#6a2a3a', '#d8a878'], arms: 5, thin: .045, disc: .2, snake: 1 } });
  S('feather', '海羽星（海百合）', 'Comaster schlegelii', { w: 'S', t: [22, 28], cm: 30, len: 1.8, cls: 'echi', yrs: 15, rare: 1, hab: 'crawl', spd: .06, night: 1, diet: ['plankton', 'detritus'], brood: [1, 1], fact: '四亿多年前就铺满海底的类群，展开羽枝滤食，还能挥臂短途游泳。',
    m: { k: 'crinoid', body: ['#f0d020', '#1a1a14'] } });
  S('urchin', '长刺海胆', 'Diadema setosum', { w: 'S', t: [22, 29], cm: 25, len: 1.5, cls: 'echi', yrs: 10, hab: 'glass', spd: .08, night: 1, diet: ['algae', 'detritus'], armor: 2, venom: 1, brood: [1, 2], fact: '影子掠过时会把长刺齐刷刷指向来者；顶端亮橙色“眼睛”其实是肛门。',
    m: { k: 'urchin', body: ['#12101c', '#2a2440'], spine: '#14121e', eyeG: '#ff8a1a' } });
  S('seapig', '海猪', 'Scotoplanes globosa', { w: 'S', t: [1, 6], cm: 12, len: 1.15, cls: 'echi', yrs: 8, rare: 2, hab: 'crawl', spd: .14, school: .4, diet: ['detritus'], deep: 1, brood: [1, 3], fact: '生活在 1000 米以下的海参，用水压撑起的管足成群“走”在软泥上。',
    m: { k: 'seapig' } });
  S('bobbit', '博比特虫', 'Eunice aphroditois', { w: 'S', t: [20, 28], cm: 150, len: 2.3, cls: 'worm', yrs: 10, tier: 3, rare: 2, hab: 'sess', spd: 0, night: 1, diet: ['fish', 'crust', 'meat', 'detritus', 'ceph'], gape: .6, hunt: 'snatch', act: 'snatch', bury: 1, solo: 1, fact: '埋在沙里只露触角，猎物一碰就弹出，剪刀状大颚快得能把鱼一分为二；曾随活石混进水族馆。',
    m: { k: 'bobbit' } });
  S('gardeneel', '花园鳗', 'Heteroconger hassi', { w: 'S', t: [23, 28], cm: 40, len: 1.7, cls: 'fish', yrs: 10, rare: 1, hab: 'sess', spd: 0, school: .6, diet: ['plankton', 'flake'], bury: 1, brood: [2, 4], fact: '成片“种”在沙里随流摇摆，一有动静整片同时缩回洞里。',
    m: { k: 'geel' } });

  /* ═════════ 其他体型 ═════════ */
  S('seahorse', '管海马', 'Hippocampus kuda', { w: 'S', t: [22, 27], cm: 15, len: 1.25, yrs: 5, hab: 'hover', z: [.1, .55], spd: .28, diet: ['plankton', 'crust'], gape: .12, brood: [4, 9], live: 1, fact: '爸爸怀孕：雄海马育儿袋一次能生出上百只小海马。国家二级保护动物。',
    m: { k: 'seahorse', body: ['#e8b020', '#f8dc70', '#7a4a10'] } });
  S('seadragon', '叶海龙', 'Phycodurus eques', { w: 'S', t: [13, 20], cm: 35, len: 2, yrs: 9, rare: 2, hab: 'hover', z: [.15, .6], spd: .22, diet: ['plankton', 'crust'], gape: .06, live: 1, brood: [2, 5], fact: '全身叶片只是伪装，真正推动它的是几乎看不见的透明小鳍；仅见于澳大利亚南岸。',
    m: { k: 'seahorse', dragon: 1, body: ['#c89a3a', '#f0d890', '#6a5a1a'], leaf: '#8aa83a' } });
  S('stingray', '黑白魟', 'Potamotrygon leopoldi', { w: 'F', t: [24, 30], ph: [5.8, 7.4], cm: 60, len: 2.6, yrs: 18, tier: 2, rare: 1, hab: 'bottom', z: [0, .15], spd: .9, diet: ['crust', 'worm', 'snail', 'fish', 'meat'], gape: .2, crush: 1, hunt: 'chase', venom: 1, vol: 800, live: 1, brood: [1, 3], fact: '欣古河独有的淡水魟，尾部毒刺会定期脱落再生。',
    m: { k: 'ray', body: ['#101014', '#f4f2e8'], spot: 1, tail: .8 } });
  S('bluespot', '蓝斑条尾魟', 'Taeniura lymma', { w: 'S', t: [23, 28], cm: 70, len: 2.6, yrs: 15, tier: 1, hab: 'bottom', z: [0, .15], spd: 1, diet: ['crust', 'worm', 'snail', 'meat'], gape: .16, crush: 1, venom: 1, vol: 800, live: 1, brood: [1, 2], fact: '电光蓝斑点是明晃晃的警告：尾巴上有两根毒刺。',
    m: { k: 'ray', body: ['#b08a4a', '#2a8aff'], spot: 2, tail: 1 } });
  S('torpedo', '石纹电鳐', 'Torpedo marmorata', { w: 'S', t: [10, 24], cm: 60, len: 2.3, yrs: 15, tier: 2, rare: 2, hab: 'bottom', z: [0, .08], spd: .5, night: 1, diet: ['fish', 'crust', 'meat'], gape: .4, hunt: 'shock', act: 'shock', vol: 600, live: 1, brood: [1, 2], fact: '古罗马人曾踩着电鳐治痛风，是最早的“电疗”。',
    m: { k: 'ray', body: ['#6a4a34', '#c8a884'], spot: 3, tail: .55, round: 1 } });
  S('manta', '阿氏前口蝠鲼', 'Mobula alfredi', { w: 'S', t: [21, 28], cm: 400, len: 5.6, yrs: 40, rare: 1, z: [.4, .85], spd: 1.5, diet: ['plankton'], ram: 1, vol: 8000, live: 1, brood: [1, 1], fact: '脑容量是鱼类第一，疑似能认出镜中的自己；会翻跟头吃浮游生物。',
    m: { k: 'ray', body: ['#14161c', '#e8ecee'], manta: 1, tail: .5 } });
  S('turtle', '猪鼻龟', 'Carettochelys insculpta', { w: 'F', t: [26, 31], ph: [6.5, 8], cm: 60, len: 2.6, cls: 'rept', yrs: 40, tier: 1, rare: 1, z: [.1, .8], spd: 1, diet: ['plant', 'algae', 'snail', 'crust', 'meat', 'flake', 'fish'], gape: .16, crush: 1, armor: 2, kin: .7, vol: 1000, brood: [1, 1], fact: '唯一长着海龟式鳍状肢的淡水龟，胚胎会等到洪水来临才集体破壳。',
    m: { k: 'turtle', shell: ['#46503f', '#6f7a66'], skin: ['#525c54', '#a9ad9c'], pig: 1 } });
  S('seaturtle', '绿海龟', 'Chelonia mydas', { w: 'S', t: [20, 30], cm: 110, len: 3.6, cls: 'rept', yrs: 80, rare: 1, z: [.2, .9], spd: 1.1, diet: ['plant', 'algae', 'jelly', 'flake'], gape: .5, armor: 3, vol: 5000, brood: [1, 1], fact: '成年后几乎只吃海草；雌龟会跨越上千公里回到出生的沙滩产卵。',
    m: { k: 'turtle', shell: ['#4a3a1e', '#a8803a'], skin: ['#3a3428', '#e0d0a0'], scutes: 1 } });
  S('snapper', '大鳄龟', 'Macrochelys temminckii', { w: 'F', t: [15, 28], ph: [6.5, 8], cm: 80, len: 3, cls: 'rept', yrs: 80, tier: 3, rare: 1, hab: 'crawl', spd: .3, night: 1, diet: ['fish', 'crust', 'snail', 'meat', 'amph'], gape: .5, crush: 1, hunt: 'gulp', act: 'lure', still: 1, armor: 3, vol: 800, brood: [1, 1], fact: '张嘴不动，用舌头上的红色“小虫”钓鱼；咬合能夹断扫帚柄。严禁放生。',
    m: { k: 'turtle', shell: ['#3a3222', '#6a5a3a'], skin: ['#4a4230', '#7a6c4c'], snap: 1 } });
})(window.AQ);
