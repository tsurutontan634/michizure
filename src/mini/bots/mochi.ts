// 縁日「餅つき」の自動操作。拍を聞いて次を予想し、押す瞬間が少しぶれる人のまね
import { BTN } from '../../core/types.ts';
import type { MiniBot, MiniBots } from './types.ts';

const gauss = (r: () => number) => (r() + r() + r() + r() + r() + r() - 3) * 1.414;
/** sd 押す瞬間のぶれ(f) / slip うっかり忘れる割合 / react 仕上げで相手を見てから動くまでの余分な間 */
const hand = (sd: number, slip: number, react: number): MiniBot => (s, who, f, m, r) => {
  if (m.up > f) return BTN.A;
  if (m.off > f) return 0;
  const press = () => {
    m.up = f + 3;
    m.off = f + 6;
    return BTN.A;
  };
  if (s.ph !== 0 && s.ph !== 2 && s.ph !== 4) return 0;
  const pound = s.a === who;
  if (s.stop) {
    m.wait = f + 14;
    return 0;
  }
  if (s.ph === 4) {
    // 拍がない。相方の動きを見てから動く
    const mine = pound ? s.turn === 0 && (s.hd < 0 || s.hd >= 5) : s.turn === 1;
    if (!mine) m.go = 0;
    else if (!m.go) m.go = f + 1 + Math.max(0, Math.round(react + gauss(r) * sd * 0.7));
    if (m.go && f >= m.go && f >= (m.wait ?? 0)) {
      m.wait = f + 20;
      return press();
    }
    return 0;
  }
  // 次の自分の拍。見えている盤面が古くても、拍そのものは体で覚えている
  const beat = pound ? s.bp : s.br;
  if (m.beat !== beat) {
    m.beat = beat;
    m.at = beat + 3 + Math.round(gauss(r) * sd);
    m.skip = r() < slip;
  }
  if (m.done === beat || m.skip || f < m.at || f > m.at + 20) return 0;
  m.done = beat;
  return press();
};
const idle: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [hand(2.6, 0, 2), hand(2.6, 0, 2)],
  普通: [hand(3.7, 0.01, 6), hand(3.7, 0.01, 6)],
  下手: [hand(7, 0.07, 16), hand(7, 0.07, 16)],
  片方棒立ち: [hand(2.6, 0, 2), idle],
};
