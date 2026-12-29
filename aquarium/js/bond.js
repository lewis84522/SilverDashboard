/* bond.js — who gets along with whom. The eating part asks the same rule the simulation uses (A.canEat),
   so what the cards promise is what the tank does; the rest is hand-written aquarium lore. */
'use strict';
(function (A) {
  /* places that share water, temperature and manners */
  const HOMES = [
    ['南美软水', 'neon rummy guppy angel discus cory zebrapleco hatchet'],
    ['亚洲溪沟', 'rasbora glasscat tigerbarb betta paradise cherry nerite'],
    ['冷水池塘', 'goldfish koi nerite triops axolotl paddlefish'],
    ['非洲大湖', 'demasoni labido frontosa nerite'],
    ['大型淡水鱼', 'arowana redtail stingray gar peacockbass payara tigerfish bichir paddlefish koi turtle'],
    ['红树林河口', 'archer foureye mudskipper fiddler gspuffer nerite'],
    ['珊瑚礁', 'clown anemone chromis anthias bluetang yellowtang gramma firefish mandarin banggai prawngoby pistol cleaner emerald turbo clam starfish brittle hermit urchin pompom feather carpet tomato emperor boxfish nudi cowfish moorish'],
    ['礁石猎手', 'lionfish moray grouper porcupine trigger wobbegong blacktip barracuda stonefish batfish'],
    ['海草床', 'seahorse gardeneel banggai seasheep firefish mandarin turbo brittle feather'],
    ['开阔大洋', 'manta mola seaturtle oarfish barracuda moon'],
    ['冷水岩礁', 'wolfeel leopardshark garibaldi seapen gpo lobster sunflower starfish urchin seadragon horseshoe'],
    ['深海', 'lanternfish barreleye blobfish dumbo vampsquid isopod seapig hagfish viperfish fangtooth gulper goblin spidercrab nautilus seaangel'],
    ['水母缸', 'moon comb seaangel'],
  ].map(([n, s]) => [n, new Set(s.split(' '))]);

  /* [a, b, why it helps a, why it helps b] */
  const GOOD = [
    ['clown', 'anemone', '互相保护：它躲进触手，替海葵赶走啃食者', '小丑鱼住进来，会替它赶鱼、送食'],
    ['clown', 'carpet', '也能当家，黏液让它不被蜇', '小丑鱼是少数不会被它吃掉的鱼'],
    ['tomato', 'anemone', '天生会住进海葵', '番茄小丑会拼命护着它'],
    ['prawngoby', 'pistol', '经典搭档：虾挖洞，鱼放哨', '它几乎看不见，靠虾虎鱼报警'],
    ['cleaner', 'moray', '海鳝会张嘴让它进去剔牙，不吃它', '会替它清理牙缝和寄生虫'],
    ['cleaner', 'grouper', '石斑会停下来排队等它清理', '会替它剔寄生虫'],
    ['cleaner', 'bluetang', '倒吊常来光顾清洁站', '白点病高发，有清洁虾更安心'],
    ['banggai', 'urchin', '把长刺当避难所', '互不打扰，它的刺间会住进小鱼'],
    ['yellowtang', 'seaturtle', '会替海龟啃背甲上的藻', '黄吊会帮它清理龟壳'],
    ['cory', 'neon', '一个在底一个在中层，水质要求一致', '鼠鱼会收拾它们漏下的食物'],
    ['discus', 'neon', '同样喜欢温暖软水，鱼群能让七彩更安心', '七彩嘴小、性子慢，不会吃它'],
    ['discus', 'cory', '清理沙面残饵，不去打扰它', '同一水温，各占一层'],
    ['cherry', 'nerite', '一起除藻，谁也不惹谁', '一个刮玻璃，一个清叶面'],
    ['goldfish', 'koi', '同是耐冷的大胃王，适合水池', '习性几乎一样，都要大水体'],
    ['harlequin', 'cleaner', '同体型，互不理会', '它只对海星感兴趣'],
    ['seahorse', 'gardeneel', '都是慢吞吞的滤食者，不抢食', '安静的邻居，不会吓它缩洞'],
    ['demasoni', 'labido', '同一个湖的邻居，占据不同石面', '人多热闹时能分散攻击'],
    ['arowana', 'stingray', '一上一下，经典的龙魟搭配', '龙鱼在水面，绝不来底部'],
    ['arowana', 'redtail', '一层水面一层底，体型相当', '龙鱼够大，吞不下'],
    ['archer', 'mudskipper', '一个在水面，一个爬泥滩', '射水鱼盯着天上的虫，不理它'],
    ['wolfeel', 'seapen', '安静的冷水邻居', '不会啃它'],
    ['manta', 'mola', '都是滤食巨兽，需要最大的水体', '性情平和，互不相干'],
    ['anemone', 'cleaner', '小心走动，会帮它清理残渣', '可以在触手边开清洁站'],
    ['moray', 'grouper', '石斑会倒立指路，和它联手围猎', '会邀它一起把缝里的鱼赶出来'],
    ['betta', 'cory', '温和的底栖邻居，不会惹它开鳃', '斗鱼在水面，懒得理它'],
    ['axolotl', 'nerite', '壳硬吞不动，还会刮藻', '蝾螈咬不动它的壳'],
    ['elephant', 'glasscat', '同样安静怕光，不会惊扰它', '夜行又温和，互不打扰'],
    ['spidercrab', 'isopod', '同是深海清道夫，壳硬互不伤', '螃蟹很难撬开它'],
  ];
  /* [a, b, what goes wrong for a, what goes wrong for b] */
  const BAD = [
    ['tigerbarb', 'angel', '会忍不住咬它的长鳍', '虎皮鱼会把长鳍咬成锯齿'],
    ['tigerbarb', 'betta', '会追咬它的大尾巴', '虎皮鱼专咬长鳍，会被咬秃'],
    ['tigerbarb', 'guppy', '会咬烂它的尾巴', '尾巴会被虎皮鱼咬烂'],
    ['betta', 'paradise', '互相当成情敌，打到鳍烂', '同是斗鱼，见面就打'],
    ['betta', 'guppy', '会把花尾巴当成情敌追咬', '艳丽的尾巴会惹怒斗鱼'],
    ['goldfish', 'neon', '水温合不来，金鱼长大也会吞它', '金鱼要凉水，嘴也越长越大'],
    ['goldfish', 'discus', '它要 28 °C 以上，金鱼受不了', '金鱼要凉水，排泄又多'],
    ['gspuffer', 'archer', '会咬别人的鳍', '绿河豚会咬鳍'],
    ['gspuffer', 'foureye', '会咬它的鳍', '绿河豚会咬鳍'],
    ['clown', 'tomato', '抢同一株海葵，弱的会被赶死', '抢海葵，会把公子小丑赶走'],
    ['bluetang', 'yellowtang', '体形相近，小缸里会用尾刺互划', '同科抢地盘，小缸里会用尾刺互划'],
    ['emperor', 'anemone', '忍不住会啃', '皇后神仙会啃食触手'],
    ['emperor', 'clam', '会啄外套膜', '皇后神仙会啄外套膜'],
    ['seahorse', 'bluetang', '抢食太快，海马会饿着', '它吃得快，海马会饿死'],
    ['seahorse', 'chromis', '鱼群会把食物抢光', '会抢光海马的食物'],
    ['seahorse', 'anemone', '游得慢，会被触手蜇死', '海马会被它蜇死'],
    ['seahorse', 'carpet', '贴近就会被粘住吃掉', '海马会被它粘住'],
    ['seadragon', 'yellowtang', '抢不过，也受不了惊扰', '会抢光海龙的食物'],
    ['mandarin', 'gramma', '抢同一种小活饵，它会先饿瘦', '会和麒麟抢活饵'],
    ['mandarin', 'carpet', '碰到就被蜇', '麒麟会被它蜇死'],
    ['demasoni', 'neon', '水质相反，还会被追打', '酸碱要求相反，会被慈鲷打死'],
    ['demasoni', 'angel', '会把慢吞吞的鱼打残', '湖里的慈鲷太凶，水质也相反'],
    ['mantis', 'mantis', '两只会互相挥拳，直到剩一只', ''],
    ['bobbit', 'clown', '夜里会把鱼拖进沙里', '夜里会被它拖进沙里'],
    ['gpo', 'blacktip', '水温不合，野外章鱼也会勒死小鲨鱼', '水温不合，它连小鲨鱼都抓'],
    ['wolfeel', 'gpo', '抢洞穴，会打起来', '抢洞穴，会打起来'],
    ['manowar', 'seaturtle', '绿海龟会把它当点心', '会吃它，但眼睛嘴角仍会被蜇'],
    ['nettle', 'moon', '会缠住海月水母慢慢吃掉', '会被海刺水母缠住吃掉'],
    ['trigger', 'lionfish', '会啃它的长鳍', '炮弹鱼会啃它的长鳍'],
    ['axolotl', 'goldfish', '金鱼会啄它的外鳃', '会啄伤蝾螈的外鳃'],
    ['axolotl', 'koi', '锦鲤会啄它的外鳃', '会啄伤蝾螈的外鳃'],
    ['gspuffer', 'fiddler', '会当零食咬碎', '会被河豚咬碎'],
    ['gspuffer', 'mudskipper', '会咬它的鳍', '绿河豚会咬鳍'],
    ['porcupine', 'hermit', '会连壳咬碎', '会被刺鲀连壳咬碎'],
    ['porcupine', 'urchin', '最爱咬海胆', '会被刺鲀咬碎'],
    ['wolfeel', 'lobster', '蜕壳时会被它咬碎', '蜕壳时会被狼鳗咬碎'],
    ['angel', 'neon', '长大后会把它当点心', '神仙鱼长大后会一口吞掉它'],
    ['trigger', 'clam', '会咬碎它', '炮弹鱼会咬开壳'],
    ['moon', 'yellowtang', '会啄食水母伞缘', '鱼会啄破它的伞'],
    ['moon', 'chromis', '会被鱼群啄破伞', '会把水母啄坏'],
  ];
  const VERB = { // hunter's style → [what it does to the victim, what the victim suffers]
    pack: ['成群围上去撕咬', '会被成群撕咬'], chase: ['会追上去咬住', '会被它追上咬住'], ambush: ['会埋伏着一口吞', '会被它伏击吞掉'], gulp: ['张嘴就能吞下', '会被一口吞下'], punch: ['会一拳敲碎再吃', '会被它一拳敲死'], grab: ['会抓住吃掉', '会被它抓住吃掉'], shock: ['会放电击昏再吃', '会被它电昏吃掉'], sting: ['会蜇晕后吃掉', '会被它蜇晕吃掉'], snatch: ['会从沙里弹出拖走', '会被它拖进沙里'], leech: ['会吸在身上喝血', '会被它吸附喝血'], harpoon: ['会用毒齿射死', '会被它的毒齿射中'], leechy: ['', ''],
  };
  const verb = (p, q, me) => (p.id === 'spearer' ? ['会用长矛叉住', '会被它叉住吃掉'] : p.hunt && VERB[p.hunt] || (p.cls === 'fish' || p.cls === 'rept' || p.cls === 'amph' ? q.cls === 'jelly' ? ['会当点心吃掉', '会被它当点心'] : q.armor > 0 ? ['会咬开壳吃掉', '会被它咬开吃掉'] : q.cls === 'cnid' ? ['会啃食它', '会被它啃'] : ['小的会被它顺口吃掉', '会被它顺口吃掉'] : ['会慢慢吃掉它', '会被它吃掉']))[me ? 0 : 1];
  const ov = (a, b) => Math.min(a.t[1], b.t[1]) - Math.max(a.t[0], b.t[0]);
  const eats = (p, q) => p !== q && A.canEat(p, .95, q, .85, p.school >= .7 ? 6 : 2);
  const zone = s => s.hab === 'swim' || s.hab === 'hover' || s.hab === 'drift' || s.hab === 'float' ? (s.z && Array.isArray(s.z) ? ((s.z[0] + s.z[1]) / 2 > .7 ? 'top' : 'mid') : 'mid') : 'low';
  const ZN = { top: '水面', mid: '中层', low: '缸底' };
  const home = (a, b) => { let r = null; for (const [n, s] of HOMES) if (s.has(a.id) && s.has(b.id)) { r = n; break; } return r; };
  A.clash = (a, b) => { if (a.coral || b.coral) { const c = A.coralClash(a, b); if (c) return c; } // is b a problem for a? returns {k, t} or null; k: prey (b eats a) · hunt (a eats b) · mix
    const x = BAD.find(r => r[0] === a.id && r[1] === b.id), y = BAD.find(r => r[1] === a.id && r[0] === b.id && r[0] !== r[1]);
    if (a !== b && !A.friends(a, b)) { if (eats(b, a)) return { k: 'prey', t: x ? x[2] : y ? y[3] : verb(b, a, false) }; if (eats(a, b)) return { k: 'hunt', t: x ? x[2] : y ? y[3] : verb(a, b, true) }; }
    if (x || y) return { k: 'mix', t: x ? x[2] : y[3] };
    return null;
  };
  const SOLO = new Set('olm bluering conesnail manowar nettle bobbit mantis spearer eeel torpedo snapper angler waterbug lamprey crayfish piranha'.split(' ')), FRAIL = new Set('seahorse seadragon mandarin gardeneel banggai firefish guppy discus glasscat elephant barreleye dumbo vampsquid'.split(' ')), STAR = new Set('piranha arowana redtail lionfish moray grouper mantis blacktip gpo angler tigerfish peacockbass viperfish'.split(' '));
  const risky = (p, q) => A.canEat(p, 1, q, .5, 3);
  const RULE = { betta: '同类雄鱼必打，只养一条', demasoni: '同类极凶：只养一条，或一大群分散火气', tomato: '只养一对，多了会被赶死', prawngoby: '同类会争洞口', mudskipper: '雄鱼会抢泥滩，多给空间' };
  const cache = {};
  A.short = sp => sp.n.split('（')[0];
  A.relations = sp => {
    if (cache[sp.id]) return cache[sp.id]; if (sp.coral) return cache[sp.id] = A.coralRelations(sp); const good = [], prey = [], hunt = [], mix = [], L = A.SPECIES_LIST, used = new Set([sp.id]);
    for (const q of L) {
      if (q === sp || q.coral && !q.hunt) continue; const c = A.clash(sp, q), o = ov(sp, q), same = q.w === sp.w, hm = home(sp, q);
      if (c) { if (c.k === 'mix') { mix.push({ sp: q, t: c.t, v: 9 }); used.add(q.id); continue; } if (!same || o < 1) continue; const sz = q.len / sp.len;
        const v = (hm ? 4 : 0) + Math.min(3, o * .5) + (BAD.some(r => (r[0] === sp.id && r[1] === q.id) || (r[1] === sp.id && r[0] === q.id)) ? 8 : 0) + (c.k === 'prey' ? q.tier * 1.4 + (STAR.has(q.id) ? 3 : 0) : (3 - q.tier) * .8 + (sz > .15 ? 1.5 : 0) + (['clown', 'neon', 'cherry', 'chromis', 'cleaner', 'hermit', 'guppy', 'lanternfish'].includes(q.id) ? 2.5 : 0)); (c.k === 'prey' ? prey : hunt).push({ sp: q, t: c.t, v }); used.add(q.id); }
    }
    for (const r of GOOD) { const i = r[0] === sp.id ? 1 : r[1] === sp.id ? 0 : -1; if (i < 0) continue; const q = A.SP[r[i]]; if (q && !used.has(q.id)) { good.push({ sp: q, t: r[i === 1 ? 2 : 3], v: 20 }); used.add(q.id); } }
    for (const q of L) { if (used.has(q.id) || q.w !== sp.w || q.coral) continue; const o = ov(sp, q), hm = home(sp, q); if (o < 2 && !(hm && o >= 1)) continue; if (SOLO.has(q.id) || SOLO.has(sp.id) || risky(q, sp) || risky(sp, q)) continue; if ((q.cls === 'jelly') !== (sp.cls === 'jelly')) continue; if (!hm && (!!q.deep !== !!sp.deep || q.cls === 'cnid' && sp.tier > 1)) continue; if (FRAIL.has(sp.id) && q.tier || FRAIL.has(q.id) && sp.tier) continue; if (A.friends(sp, q) && (sp.clean || q.clean)) { if (!hm && !(q.tier > 1 || sp.tier > 1)) continue; good.push({ sp: q, t: q.clean ? '会替它清理寄生虫' : '会来找它清理，不会吃它', v: 6 }); continue; }
      if (q.kin >= .7 && sp.kin >= .7 && q.cls === sp.cls && Math.abs(q.cm / sp.cm - 1) < .4) continue; if (q.toxic === 2 || sp.toxic === 2) { if (q.toxic === 2) continue; } if (q.act === 'shock' || sp.act === 'shock') continue; if (Math.abs(q.tier - sp.tier) > 1) continue;
      const a = zone(sp), b = zone(q), r = q.cm / sp.cm; let v = (hm ? 7 : 0) + (a !== b ? 2 : 0) + Math.min(3, o * .3) - Math.abs(q.tier - sp.tier) * 1.2 - (r > 6 || r < .16 ? 2 : 0) - (q.rare === 2 && sp.rare !== 2 ? .8 : 0) - Math.abs(q.ph && sp.ph ? (q.ph[0] + q.ph[1]) / 2 - (sp.ph[0] + sp.ph[1]) / 2 : 0) * 1.5 - (q.id === 'nudi' ? 5 : q.id === 'feather' ? 3 : 0); if (v < 1.5) continue;
      const mob = q.hab !== 'sess' && b === 'low' && q.id !== 'nudi', alg = mob && A.eats(q, 'algae') && q.tier === 0 && q.id !== 'zebrapleco', det = mob && !alg && A.eats(q, 'detritus') && q.tier < 2 && q.id !== 'zebrapleco', t = alg ? '会帮忙清理藻类' : det ? '会收拾沉底的残饵' : q.school >= .7 && sp.school < .7 && sp.tier < 2 && sp.cls === 'fish' ? '成群游动，能让它安心' : sp.tier > 1 ? (q.len < sp.len * .8 ? '不在它的菜单上，互不理会' : a !== b ? `待在${ZN[b]}，体型也够大` : '体型和脾气相当，谁也吞不下谁') : q.id === 'zebrapleco' ? '贴着石缝过日子，不打扰谁' : a !== b ? `只在${ZN[b]}活动，不抢地盘` : hm === '深海' ? '同样要冷和暗，性子也慢' : hm ? `同属${hm}，水温水质合得来` : '性情温和，水温也合适';
      good.push({ sp: q, t, v: v + (alg || det ? .7 : 0) + ((q.cm * 7 + sp.cm * 3) % 5) * .12 }); }
    { const c = A.coralBonds(sp); for (const x of c.g) good.push(x); for (const x of c.m) mix.push(x); }
    const s = L => L.sort((x, y) => y.v - x.v); s(good); { const strong = good.filter(x => x.v >= 3.5); if (strong.length >= 3) good.length = strong.length; } s(prey); s(hunt); s(mix);
    /* a varied list reads better than three of a kind */
    const vary = (L, n) => { const out = [], seen = {}; for (const x of L) { const k = x.sp.cls + zone(x.sp); if (x.v < 15 && (seen[k] || 0) >= 2) continue; seen[k] = (seen[k] || 0) + 1; out.push(x); if (out.length >= n) return out; } for (const x of L) if (out.length < n && !out.includes(x)) out.push(x); return out; };
    const tips = [], dont = []; // plain rules that are not about one partner
    if (sp.school >= .7) tips.push('至少 6 只一起养，成群才安心'); else if (sp.school >= .3) tips.push('养一小群会更自在'); if (RULE[sp.id]) dont.push(RULE[sp.id]); else if (sp.kin >= .7 || sp.solo) dont.push('同类相斗，一缸只养一只'); else if (A.temper && A.LIFE && A.temper(sp) >= .4 && A.deadly(sp, sp) >= .6) dont.push('同类打架会出命案，弱的那只要及时隔离'); else if (sp.school >= .5 ? A.temper && A.temper(sp) >= .4 : sp.kin >= .35 || A.temper && A.temper(sp) >= .4) dont.push(sp.school >= .5 ? '群里会互相追咬，多养几只能分散火气' : '同类会争地盘，多给石缝躲藏'); if (sp.tier >= 3 && !prey.length) tips.push('它在缸里没有天敌'); if (sp.toxic === 2) dont.push('受惊会放毒，可能毒倒全缸'); if (sp.act === 'shock') dont.push('放电会波及所有邻居，最好单养'); if (sp.deep) dont.push('要低温弱光，不能配热带生物'); else if (sp.t[1] <= 16) dont.push('要冷水，热带生物受不了'); if (sp.id === 'crayfish') dont.push('会剪断水草'); if (sp.id === 'koi' || sp.id === 'goldfish') dont.push('会拔水草'); if (sp.cls === 'jelly') tips.push('水母要圆缸缓流，最好单开一缸'); else if (good.length < 2) tips.push(sp.tier > 1 || sp.id === 'olm' ? '单独养最稳妥' : '单种养最稳妥');
    return cache[sp.id] = { good: vary(good, 6), prey: vary(prey, 6), hunt: vary(hunt, 6), mix: mix.slice(0, 4), tips, dont, nPrey: prey.length, nHunt: hunt.length };
  };
})(window.AQ);
