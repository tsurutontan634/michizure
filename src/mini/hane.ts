// 縁日「羽根つき 墨だらけ」。盤面は hane/core.ts、絵は hane/look.ts と scene.ts、音は hane/sound.ts
import { BTN } from '../core/types.ts';
import type { ModeResult } from '../core/types.ts';
import { registerMini } from './reg.ts';
import { mode, standX } from './hane/core.ts';
import type { State } from './hane/core.ts';
import { draw } from './hane/look.ts';
import { icon } from './hane/scene.ts';
import { onFx } from './hane/sound.ts';

type Award = { who: 0 | 1; name: string; why: string };
function awards(r: ModeResult): Award[] {
  const out: Award[] = [];
  const n = [0, 0];
  const add = (who: 0 | 1, name: string, why: string): void => {
    if (n[who]++ < 2) out.push({ who, name, why });
  };
  const S = r.stats;
  const top = (k: string, min: number, f: (who: 0 | 1, m: number) => void): void => {
    const [a, b] = S[k];
    if (a !== b && Math.max(a, b) >= min) f(a > b ? 0 : 1, Math.max(a, b));
  };
  if (r.winner >= 0) {
    const w = r.winner as 0 | 1;
    const l = (1 - w) as 0 | 1;
    add(l, '顔が作品', `${S.fude[l]}筆ぶん、顔で受けとめた`);
    if (!S.fude[w]) add(w, 'つるつるの勝ち', '一筆も塗らせなかった。最後に塗られた');
    else if (S.fude[l] - S.fude[w] <= 1) add(w, '首の皮一枚', `自分も${S.fude[w]}筆。ほぼ同じ顔`);
  }
  top('jita', 6, (w, m) => add(w, '往生際の悪さ', `筆の前で${m}回じたばた`));
  top('suka', 4, (w, m) => add(w, '風を打つ人', `空振り${m}回。すずしい`));
  top('fan', 3, (w, m) => add(w, 'うちわの達人', `あおぐこと${m}回。羽根つきで勝負して`));
  top('shin', 10, (w, m) => add(w, '芯を食う人', `芯で${m}回。おやつは別腹`));
  top('low', 8, (w, m) => add(w, '大人げない', `速い球を${m}回たたきこんだ`));
  top('high', 8, (w, m) => add(w, '空が好き', `高い球${m}回。相方の首が痛い`));
  top('nobi', 4, (w, m) => add(w, '腕がのびる人', `ぎりぎりで届くこと${m}回`));
  if (S.rally[0] >= 20) for (const w of [0, 1] as const) add(w, '墨そっちのけ', `${S.rally[0]}回も続けて、勝負を忘れた`);
  return out;
}

registerMini({
  id: 'hane',
  name: '羽根つき',
  title: '墨だらけ',
  kind: 'vs',
  how: ['羽根が来る所へ動いて、輪が重なったら打ち返せ。', '落とすと、相方に顔へ落書きされる。5筆で負け'],
  keys: [['←→', '動く'], ['A', '打つ'], ['↑A', '高い球'], ['↓A', '速い球'], ['C', 'うちわで押し戻す']],
  unit: '回',
  demo: {
    sec: 11,
    from(s: State) {
      s.m = 1;
      s.server = 0;
      s.t = 20;
    },
    play(s: State, who) {
      const b = s.fl;
      if (s.ph === 'serve') return s.server === who && s.t > 34 ? BTN.A : 0;
      if (s.ph === 'pick') return who !== s.lose && s.t > 24 ? (s.t < 27 ? BTN.RIGHT : s.t > 52 ? BTN.A : 0) : 0;
      if (s.ph === 'brush') return who === s.lose && s.t % 14 < 3 ? BTN.A : 0;
      if (s.ph !== 'rally') return 0;
      const to = b.to === who ? standX(b) : who ? 716 : 244;
      const d = to - s.p[who].x;
      const go = d > 10 ? BTN.RIGHT : d < -10 ? BTN.LEFT : 0;
      if (b.to !== who) return go;
      // 4つ目で、ヅレが打ちそこねる
      if (s.n >= 3 && who === 1) return b.t >= b.T - 26 && b.t < b.T - 22 ? BTN.A : b.t < 14 ? go : 0;
      if (b.t < b.T - 1) return go;
      return BTN.A | (s.n === 1 ? BTN.UP : s.n === 2 ? BTN.DOWN : 0);
    },
  },
  icon,
  awards,
  mode: { ...mode, draw, onFx, music: (s: State) => (s.ph === 'end' ? 'ennichi' : s.m === 2 || s.ph === 'turn' ? 'mini_groove' : 'mini_fast') },
});
