// 縁日「川下り」かじなし舟。ミチは左、ヅレは右。自分がこぐと、自分の側へ寄る
import { BTN } from '../core/types.ts';
import { draw, icon, onFx } from './kawa/draw.ts';
import { aim, see } from './kawa/eyes.ts';
import { heldBy, init, result, step } from './kawa/sim.ts';
import type { Kawa } from './kawa/sim.ts';
import { registerMini } from './reg.ts';

registerMini({
  id: 'kawa',
  name: '川下り',
  title: 'かじなし舟',
  kind: 'coop',
  tell: true,
  how: ['こいだ人の側へ、舟が寄る。左へはミチ、右へはヅレ。2人でこげば、まっすぐ速い!', '岩をよけて、桃をひろう。河童が来たら、相方が水をかけて追いはらえ。'],
  keys: [['A', 'こぐ。長押しでもいい'], ['C', '相方の側へ水をかける']],
  unit: '点',
  demo: {
    sec: 14,
    from(s: Kawa) {
      s.y = 44;
      s.x = 0.4;
      s.sec = 1;
      s.secT = 200;
      s.f = 1200;
      s.got = s.got.map((g, n) => (n < 11 ? 1 : g));
      s.gate[0] = 1;
      s.peach = 9;
    },
    play(s: Kawa, who, f) {
      if (s.bail > 0) return f % 12 < 5 ? BTN.A : 0;
      if (heldBy(s, 1 - who) >= 0) return f % 40 < 5 ? BTN.C : 0;
      if (heldBy(s, who) >= 0) return f % 16 < 5 ? BTN.A : 0;
      const d = aim(s, see(s, who), 5, 0.8, 0) - (s.x + s.vx * 0.2);
      if (Math.abs(d) < 0.4) return f % 60 < 22 ? BTN.A : 0;
      return (who ? d > 0 : d < 0) ? BTN.A : 0;
    },
  },
  icon,
  awards(r) {
    const s = r.stats;
    const out: { who: 0 | 1; name: string; why: string }[] = [];
    const top = (k: string): 0 | 1 => (s[k][1] > s[k][0] ? 1 : 0);
    const gap = (k: string): number => Math.abs(s[k][0] - s[k][1]);
    const add = (k: string, name: string, why: (n: number) => string): void => void out.push({ who: top(k), name, why: why(s[k][top(k)]) });
    if (gap('guide') >= 1) add('guide', '岩への案内人', (n) => `こいで岩へ連れていくこと ${n}回`);
    if (gap('oops') >= 2) add('oops', '相方の櫂をこぐ人', (n) => `自分にない側を押すこと ${n}回`);
    if (s.splashP[0] + s.splashP[1] >= 2) add('splashP', '水もしたたる犯人', (n) => `相方に水をあびせること ${n}回`);
    if (gap('kappa') >= 1) add('kappa', '河童に恨まれた人', (n) => `河童を${n}匹、水で追いはらった`);
    if (gap('scoop') >= 3) add('scoop', '人力ポンプ', (n) => `沈む舟から水をくむこと ${n}杯`);
    if (gap('peach') >= 5) add('peach', '桃の気配がわかる人', (n) => `こいで拾った桃 ${n}個`);
    if (gap('oar') >= 6) add('oar', 'あすは筋肉痛', (n) => `だれより多くこいだ ${n}回`);
    if (!out.length && !s.hits[0]) add('oar', '川の主', () => '一度もぶつからずに下りきった');
    // 1人2つまで
    const n = [0, 0];
    return out.filter((a) => n[a.who]++ < 2);
  },
  mode: { init: (_a, seed) => init(seed), step, result, draw, onFx },
});
