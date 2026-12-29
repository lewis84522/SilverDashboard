/* species-life.js — how every animal breeds and how dangerous its quarrels are, in real-world figures.
   Columns: id · way of breeding · days between broods · eggs or young per brood · days to hatching or birth ·
   months to maturity · chance of raising young in a tank (0 never · 1 now and then · 2 some · 3 easily).
   The simulation runs these at the tank's clock (one tank-day ≈ ten real days); the profile prints them as they are.
   live 胎生 · scatter 撒卵 · guard 双亲护卵 · cave 雄鱼守巢 · nest 泡巢 · mouthF/mouthM 口孵 · pouch 育儿袋 · tail 尾下携卵
   berry 腹下抱卵 · pelagic 黄昏上冲散卵 · cast 向水中排放 · case 粘附卵 · brood 守卵至死 · swarm 直接增殖 · split 分裂 · none 缸内不繁殖 */
'use strict';
(function (A) {
  const T = `
neon scatter 14 130 1 6 1
rummy scatter 14 120 1 9 1
guppy live 28 30 27 3 3
rasbora scatter 14 80 1 8 1
glasscat none
angel guard 14 300 3 9 2
discus guard 12 150 3 12 2
goldfish scatter 30 1000 4 12 1
koi scatter 365 100000 4 36 1
cory scatter 14 100 4 10 2
zebrapleco cave 45 12 7 24 3
betta nest 14 200 2 4 2
paradise nest 14 300 2 6 2
tigerbarb scatter 14 300 2 5 1
elephant none
hatchet scatter 30 60 2 9 1
demasoni mouthF 45 15 21 10 2
labido mouthF 45 25 21 10 2
frontosa mouthF 90 40 38 36 2
bichir scatter 90 100 4 36 1
lungfish none
olm cave 4000 60 140 180 1
axolotl case 90 400 15 14 2
piranha guard 90 1000 3 18 1
payara none
tigerfish none
arowana mouthM 365 40 60 48 1
gar none
eeel none
snakehead guard 120 2000 2 24 1
peacockbass guard 75 3000 3 18 1
redtail none
goonch none
wolf cave 60 5000 2 24 1
paddlefish none
lamprey none
archer none
gspuffer cave 90 200 7 12 0
mudskipper cave 30 5000 6 12 0
foureye live 100 12 70 8 3
clown guard 14 400 8 18 1
tomato guard 14 300 8 18 1
chromis cave 20 5000 3 10 0
anthias pelagic 10 5000 1 12 0
bluetang pelagic 30 40000 1 24 0
yellowtang pelagic 30 40000 1 24 0
emperor pelagic 20 10000 1 36 0
moorish none
gramma cave 14 50 6 10 1
firefish cave 20 500 4 10 0
mandarin pelagic 10 200 1 12 0
banggai mouthM 35 40 30 10 3
boxfish pelagic 30 500 3 18 0
garibaldi cave 21 10000 18 60 0
prawngoby cave 20 2000 7 10 0
batfish none
cowfish pelagic 30 500 3 18 0
mola none
lionfish pelagic 10 20000 2 12 0
moray none
trigger guard 30 100000 1 48 0
grouper none
barracuda none
blacktip live 365 4 320 96 3
leopardshark live 365 20 310 120 3
wobbegong live 730 20 330 132 3
stonefish none
frogfish pelagic 14 50000 3 8 0
porcupine pelagic 30 1000 5 18 0
wolfeel guard 365 10000 110 84 1
lanternfish none
angler none
viperfish none
fangtooth none
gulper none
barreleye none
blobfish none
oarfish none
goblin none
hagfish none
mantis berry 60 5000 25 12 0
spearer berry 60 5000 25 24 0
cherry berry 35 25 28 3 3
cleaner berry 14 300 12 8 0
harlequin berry 18 1000 18 8 1
pistol berry 30 300 28 8 0
crayfish berry 150 200 35 8 2
lobster berry 730 10000 300 72 0
spiny berry 180 300000 30 48 0
fiddler berry 30 5000 14 12 0
pompom berry 30 100 18 8 0
emerald berry 30 1000 18 10 0
spidercrab berry 365 1000000 300 120 0
hermit berry 60 1000 25 18 0
isopod berry 500 25 270 60 1
triops case 10 60 15 0.7 1
horseshoe none
waterbug cave 30 120 8 3 1
nerite case 14 60 20 10 0
turbo cast 60 100000 1 18 0
conesnail case 90 2000 14 18 0
nudi case 60 100000 7 5 0
seasheep case 14 100 5 1.5 1
seaangel cast 60 500 3 6 0
clam cast 365 100000000 1 60 0
nautilus case 30 1 270 144 1
bluering brood 400 60 50 5 1
gpo brood 900 50000 180 36 0
dumbo none
vampsquid none
cuttle case 30 15 30 5 2
moon swarm 40 12 30 4 2
nettle swarm 60 10 30 5 2
manowar none
comb swarm 14 10 1 1 2
anemone split 500 1 1 36 3
carpet none
seapen none
starfish none
sunflower none
brittle cast 120 10000 1 18 0
feather none
urchin cast 30 1000000 1 18 0
seapig none
bobbit none
gardeneel cast 30 500 2 18 0
seahorse pouch 30 200 22 6 2
seadragon tail 365 150 50 24 1
stingray live 270 5 100 36 3
bluespot live 365 5 200 48 3
torpedo live 365 10 300 48 2
manta live 900 1 375 120 3
turtle none
seaturtle none
snapper none`;
  A.LIFE = {}; for (const l of T.trim().split('\n')) { const [id, m, ev, n, d, mat, r] = l.trim().split(' '); A.LIFE[id] = m === 'none' ? { m } : { m, ev: +ev, n: +n, d: +d, mat: +mat, r: +r }; }
  /* these breed once and die of it */
  for (const id of ['bluering', 'gpo', 'cuttle', 'nudi']) A.LIFE[id].once = 1;
  /* one animal is enough: hermaphrodites that self-fertilise, clones, stored sperm */
  for (const id of ['triops', 'moon', 'nettle', 'comb', 'anemone']) A.LIFE[id].self = 1;
  /* both sexes in one body, but it takes two */
  for (const id of ['cleaner', 'nerite', 'turbo', 'conesnail', 'nudi', 'seasheep', 'seaangel', 'clam', 'brittle', 'urchin', 'gardeneel']) if (A.LIFE[id].m !== 'none') A.LIFE[id].herm = 1;
  /* colour of the clutch */
  const EGG = { clown: '#e8702a', tomato: '#d8562a', garibaldi: '#f0c040', gramma: '#e8b0a0', wolfeel: '#f4efe0', bluering: '#f0e8dc', gpo: '#f8f6f0', cuttle: '#f2ece2', nerite: '#f6f2e8', axolotl: '#6a5a4c', cherry: '#d8c040', cleaner: '#8fae5a', harlequin: '#e8c0c8', mantis: '#e88a78', spearer: '#e8a878', crayfish: '#3a3038', lobster: '#1f3a34', spiny: '#e8782a', fiddler: '#6a4a3a', pompom: '#e8742a', emerald: '#c8642a', spidercrab: '#e88a3a', hermit: '#8a4a3a', isopod: '#f0e0b8', pistol: '#8aa850', seadragon: '#e07a8a', nudi: '#e2405a', zebrapleco: '#f2c038', piranha: '#e8b848', wolf: '#e8c860', snakehead: '#f0c050', waterbug: '#b89a70' };
  for (const id in EGG) if (A.LIFE[id]) A.LIFE[id].c = EGG[id];

  /* how far a fight with its own kind goes: 0 nothing but threats … 1 until one is dead */
  const KILL = { betta: 1, paradise: .75, mantis: 1, spearer: .9, wolf: .95, lungfish: .9, trigger: .85, snakehead: .75, arowana: .8, garibaldi: .7, emperor: .65, demasoni: .9, labido: .45, frontosa: .3, tomato: .6, clown: .45, gramma: .5, gspuffer: .65, snapper: .85, turtle: .55, gpo: .95, bluering: .7, cuttle: .3, crayfish: .5, lobster: .8, waterbug: .75, pistol: .45, hermit: .35, fiddler: .25, piranha: .45, peacockbass: .4, redtail: .35, grouper: .4, eeel: .5, wolfeel: .45, moray: .35, zebrapleco: .25, mudskipper: .3, bluetang: .5, yellowtang: .5, moorish: .35, mandarin: .4, prawngoby: .35, elephant: .4, tigerfish: .4, payara: .35, fangtooth: .35, cleaner: .12, pompom: .15, emerald: .2, spiny: .2, spidercrab: .2, triops: .35, tigerbarb: .25, angel: .3, discus: .16, banggai: .35, firefish: .35, guppy: 0, koi: 0, goldfish: 0, rasbora: 0, foureye: 0, stingray: .1, blacktip: .15, chromis: .22, anthias: .12, boxfish: .1, cowfish: .1, porcupine: .15, lionfish: .15, gar: .1, axolotl: .3, bichir: .2, archer: .2, barracuda: .15, goonch: .3 };
  A.deadly = (p, q, r) => p === q ? KILL[p.id] !== undefined ? KILL[p.id] : A.LIFE[p.id] ? Math.min(.6, Math.max(0, A.temper(p) - .3)) : 0 : r ? Math.min(.75, r.k * (r.nip ? .55 : .75)) : .3;

  /* ───────── the same figures in words, for the profile ───────── */
  const span = d => d >= 700 ? `${Math.round(d / 365)} 年` : d >= 330 ? '一年' : d >= 60 ? `${Math.round(d / 30)} 个月` : `${d} 天`;
  A.manyT = n => n >= 1e8 ? `${Math.round(n / 1e8)} 亿` : n >= 1e4 ? `${+(n / 1e4).toPrecision(2)} 万` : n >= 100 ? `${+n.toPrecision(2)}` : `${n}`;
  A.grains = (n, u = '粒') => A.manyT(n) + (n >= 1e4 ? '' : ' ') + u;
  const HOW = { live: '怀胎', mouthF: '雌鱼含在嘴里', mouthM: '雄鱼含在嘴里', pouch: '雄性揣在育儿袋里', tail: '雄性贴在尾下带着', berry: '雌性抱在腹下', brood: '雌性守着' };
  const REAR = ['孵出的幼体在缸里养不活', '幼体偶尔能活下一两只', '幼体能活下一部分', '幼体容易养活'];
  A.lifeWords = sp => {
    const F = A.LIFE[sp.id]; if (!F) return null; const out = [];
    if (F.m === 'none') out.push(['缸内繁殖', '在水族箱里不会繁殖']);
    else {
      out.push(['繁殖间隔', F.once ? '一生只有一次，产后不久死去' : F.m === 'split' ? `约 ${span(F.ev)}分裂一次` : `约 ${span(F.ev)}一次`]);
      if (F.m !== 'split') out.push([F.m === 'live' || F.m === 'swarm' ? '每胎' : '每次产卵', F.n === 1 ? '1 只' : `约 ${A.grains(F.n, F.m === 'live' || F.m === 'swarm' ? '只' : '粒')}`], [F.m === 'live' ? '孕期' : '孵化', (HOW[F.m] && F.m !== 'live' ? HOW[F.m] + '，' : '') + `约 ${span(F.d)}`]);
      out.push(['成熟', F.mat < 1 ? '约三周' : F.mat >= 24 ? `约 ${Math.round(F.mat / 12)} 年` : `约 ${F.mat} 个月`], ['缸内育幼', REAR[F.r]]);
    }
    const k = A.deadly(sp, sp), s = !A.rival || !A.rival(sp, sp); if (!s) out.push(['同类相争', k >= .7 ? '会打到其中一方死去' : k >= .4 ? '弱的一方常伤重而死' : k >= .2 ? '会受伤，偶尔致死' : '多半只是威吓']);
    return out;
  };
  /* tank-days to go from newborn to adult decides how fast it grows */
  A.growRate = sp => { const F = A.LIFE[sp.id]; return F && F.mat ? 1.2 / Math.max(1.5, F.mat * 3) : 4.6 / A.lifeDays(sp); };
  A.young = sp => sp.id === 'seahorse' ? '小海马' : sp.cls === 'jelly' ? '小水母' : sp.cls === 'fish' ? '幼鱼' : sp.cls === 'crust' ? (/蟹/.test(sp.n) ? '幼蟹' : /虾/.test(sp.n) ? '幼虾' : '幼体') : sp.cls === 'ceph' ? '小' + (/章鱼/.test(sp.n) ? '章鱼' : '乌贼') : '幼体';
})(window.AQ);
