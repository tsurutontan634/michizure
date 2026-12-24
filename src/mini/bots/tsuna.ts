// 縁日「綱引き」の自動操作。拍は体で覚えている(見えている盤面の遅れは、拍の分だけ先読みする)。
import { BTN } from '../../core/types.ts';
import type { MiniBot, MiniBots } from './types.ts';

interface Skill {
  /** 押す瞬間のばらつき(フレーム) */
  sd: number;
  /** ニヤリを見落とす割合、うっかり休む割合 */
  miss: number;
  lazy: number;
  /** 引く・ふんばる・抜く・休む の割合 */
  mix: [number, number, number, number];
}
const gauss = (r: () => number): number => (r() + r() + r() + r() + r() + r() - 3) * 1.41;

const make = (k: Skill): MiniBot => (s, who, f, mem, rnd) => {
  const lag = f - s.f;
  if (s.ph === 'vs' || s.ph === 'gap') {
    if (s.ph === 'gap') return 0;
    const per = s.half * 2;
    const bt = (s.bt + lag) % per;
    const beat = Math.floor((s.t + lag - bt + per / 2) / per) + s.n * 100;
    if (mem.beat !== beat) {
      mem.beat = beat;
      const me = s.p[who];
      let q = rnd();
      mem.plan = 3;
      for (let i = 0; i < 4; i++) {
        if ((q -= k.mix[i]) < 0) {
          mem.plan = i;
          break;
        }
      }
      if (me.st < 30 && mem.plan === 0 && rnd() < 0.6) mem.plan = 1;
      mem.on = s.half + gauss(rnd) * k.sd - 4;
      mem.off = mem.on + 30 + rnd() * 14;
      mem.fired = 0;
    }
    if (mem.plan === 0) return bt >= mem.on && bt < mem.off ? BTN.A : 0;
    if (mem.plan === 1) return bt >= mem.on - 12 && bt < mem.off ? BTN.B : 0;
    if (mem.plan === 2 && !mem.fired && bt >= mem.on + 10) {
      mem.fired = 1;
      return BTN.C;
    }
    return 0;
  }
  if (s.ph === 'god') {
    const at = s.el + lag;
    const bt = (s.bt + lag) % 80;
    const beat = Math.floor((at - bt + 40) / 80);
    if (mem.g !== beat) {
      mem.g = beat;
      mem.on = 40 + gauss(rnd) * k.sd + 1;
      mem.blind = rnd() < k.miss;
      mem.lazy = rnd() < k.lazy;
      mem.off = 66 + rnd() * 6;
    }
    // ニヤリは、いま見えている盤面が同じ拍のときだけ分かる
    const grin = s.kind && s.bt + lag < 80 && !mem.blind;
    if (mem.lazy) return 0;
    if (grin) return bt >= 26 && bt < mem.off ? BTN.B : 0;
    return bt >= mem.on && bt < mem.off ? BTN.A : 0;
  }
  return 0;
};
const good = make({ sd: 2.6, miss: 0.02, lazy: 0.01, mix: [0.44, 0.24, 0.22, 0.1] });
const fair = make({ sd: 4.6, miss: 0.2, lazy: 0.1, mix: [0.44, 0.22, 0.22, 0.12] });
const poor = make({ sd: 9.5, miss: 0.4, lazy: 0.2, mix: [0.55, 0.12, 0.15, 0.18] });
const pull = make({ sd: 3.6, miss: 0.1, lazy: 0.05, mix: [1, 0, 0, 0] });
const loose = make({ sd: 3.6, miss: 0.1, lazy: 0.05, mix: [0.3, 0.1, 0.5, 0.1] });
const hold = make({ sd: 3.6, miss: 0.1, lazy: 0.05, mix: [0.4, 0.6, 0, 0] });
const jam: MiniBot = (s) => (s.ph === 'vs' ? BTN.A : 0);
const none: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [good, good],
  普通: [fair, fair],
  下手: [poor, poor],
  片方棒立ち: [fair, none],
  '抜く型 対 連打型': [loose, pull],
  '抜く型 対 粘り型': [loose, hold],
  '連打型 対 粘り型': [pull, hold],
  '混ぜ型 対 押しっぱなし': [fair, jam],
};
