// 縁日「川下り」かじなし舟。左の櫂はミチ、右の櫂はヅレ
import { BTN } from '../core/types.ts';
import { KAPPA } from './kawa/course.ts';
import { draw, icon, onFx } from './kawa/draw.ts';
import { heldBy, init, result, step, wish } from './kawa/sim.ts';
import type { Kawa } from './kawa/sim.ts';
import { registerMini } from './reg.ts';

registerMini({
  id: 'kawa',
  name: '川下り',
  title: 'かじなし舟',
  kind: 'coop',
  how: ['左の櫂はミチ、右の櫂はヅレ。2人でこげば進み、片方だけこげば曲がる。', '岩をよけて桃を取り、最後は滝をまっすぐ飛べ!'],
  keys: [['A', 'こぐ'], ['B', '櫂を突いて止まる(長押し)'], ['C', '相方の側へ水かけ']],
  unit: '点',
  demo: {
    sec: 13,
    from(s: Kawa) {
      s.y = 107;
      s.x = -1.6;
      s.sec = 1;
      s.secT = 200;
      s.f = 1300;
      s.got = s.got.map((g, n) => (n < 22 ? 1 : g));
      s.peach = 20;
    },
    play(s: Kawa, who, f) {
      const help = s.kappa.some((k, n) => k.st === 2 && k.t > 25 && KAPPA[n][1] !== who);
      if (help) return f % 40 < 6 ? BTN.C : 0;
      if (heldBy(s, who) >= 0) return f % 16 < 5 ? BTN.A : 0;
      const w = wish(s);
      const go = Math.abs(w) < 9 ? f % 34 === 0 : (who === 0 ? w > 0 : w < 0) && s.cool[who] === 0;
      return go || s.cool[who] > 23 ? BTN.A : 0;
    },
  },
  icon,
  awards(r) {
    const s = r.stats;
    const out: { who: 0 | 1; name: string; why: string }[] = [];
    const top = (k: string): 0 | 1 => (s[k][1] > s[k][0] ? 1 : 0);
    const gap = (k: string): number => Math.abs(s[k][0] - s[k][1]);
    if (gap('rock') >= 2) out.push({ who: top('rock'), name: '岩の友', why: `自分の側を岩や岸にぶつけた ${s.rock[top('rock')]}回` });
    if (s.splashP[0] + s.splashP[1] >= 2) out.push({ who: top('splashP'), name: '水もしたたる犯人', why: `相方に水をあびせた ${s.splashP[top('splashP')]}回` });
    if (gap('oar') >= 6) out.push({ who: top('oar'), name: '腕ぱんぱん', why: `だれより多くこいだ ${s.oar[top('oar')]}回` });
    if (s.kappa[0] + s.kappa[1] >= 1) out.push({ who: top('kappa'), name: '河童退治', why: `相方の河童を落とした ${s.kappa[top('kappa')]}匹` });
    if (gap('sync') >= 3) out.push({ who: top('sync'), name: '合わせ上手', why: `相方にぴったり合わせた ${s.sync[top('sync')]}回` });
    // 1人2つまで
    const n = [0, 0];
    return out.filter((a) => n[a.who]++ < 2);
  },
  mode: { init: (_a, seed) => init(seed), step, result, draw, onFx },
});
