// 縁日「まねっこ太鼓」の自動操作。拍は体で覚えている。押す瞬間のぶれと、うろ覚えのまね
import { BTN } from '../../core/types.ts';
import type { MiniBot, MiniBots } from './types.ts';

const gauss = (r: () => number) => (r() + r() + r() + r() + r() + r() - 3) * 1.414;
const KEY = [0, BTN.A, BTN.B, BTN.C];
/** sd 押す瞬間のぶれ(f) / full 出題で1マスに音を入れる割合 / slip 1音ごとに、忘れたり違う音を打ったりする割合 */
const hand = (sd: number, full: number, slip: number): MiniBot => (s, who, f, m, r) => {
  if (m.go !== s.go) {
    const plan = (notes: number[], sure: boolean) => {
      m.go = s.go;
      m.q = [];
      notes.forEach((n, i) => {
        if (!n) return;
        // 音が多いほど、覚えきれない
        const lost = !sure && r() < slip;
        if (lost && r() < 0.6) return;
        m.q.push([s.go + i * 15 + 3 + Math.round(gauss(r) * sd), KEY[lost ? 1 + Math.floor(r() * 2) : n]]);
      });
    };
    if (s.ph <= 1 && who === s.s) {
      const kinds = s.rd < 2 ? 1 : s.rd < 6 ? 2 : 3;
      plan(Array.from({ length: s.L }, (_, i) => (i === 0 || r() < full * (i & 1 ? 0.6 : 1) ? (r() < 0.55 ? 1 : 1 + Math.floor(r() * kinds)) : 0)), true);
    } else if ((s.ph === 2 || s.ph === 3) && who !== s.s) plan(s.note, false);
    else if ((s.ph === 5 || s.ph === 6) && who === s.s) plan(s.note, false);
    else if (s.ph === 8 || s.ph === 9) plan(s.song, false);
  }
  const q = m.q?.find((e: number[]) => f >= e[0] && f < e[0] + 4);
  return q ? q[1] : 0;
};
const idle: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [hand(2.6, 0.66, 0.02), hand(2.6, 0.66, 0.02)],
  普通: [hand(3.7, 0.5, 0.08), hand(3.7, 0.5, 0.08)],
  下手: [hand(6, 0.42, 0.3), hand(6, 0.42, 0.3)],
  片方棒立ち: [hand(2.6, 0.66, 0.02), idle],
};
