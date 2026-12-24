// 縁日「羽根つき」の自動操作。羽根と足もとの印だけを見て動く。
// 羽根の先は、見えている飛び方から先読みする(反応の遅れの分だけ、いまの場所を頭の中で進める)。
import { BTN } from '../../core/types.ts';
import { FAN, PICK, standX } from '../hane/core.ts';
import type { State } from '../hane/core.ts';
import type { MiniBot, MiniBots } from './types.ts';

interface Skill {
  /** 打つ瞬間のばらつき(フレーム)、立つ場所の見まちがい(px)、気づくのがさらに遅れる分 */
  sd: number;
  pos: number;
  slow: number;
  /** 見失う割合、高い球・低い球を選ぶ割合、うちわを使う割合 */
  lapse: number;
  up: number;
  low: number;
  fan: number;
}
const gauss = (r: () => number): number => (r() + r() + r() + r() + r() + r() - 3) * 1.41;

const make = (k: Skill): MiniBot => (s: State, who, f, mem, rnd) => {
  const lag = f - s.f;
  mem.mv ??= [];
  let out = 0;
  const me = s.p[who];
  // 自分の体は、押した分だけ動いたと分かっている
  let x = me.x;
  for (const d of mem.mv) x += d * 5.4;
  const goTo = (to: number, near: number): void => {
    if (to - x > near) out |= BTN.RIGHT;
    else if (x - to > near) out |= BTN.LEFT;
  };
  if (s.ph === 'serve') {
    if (s.server === who && s.t > 24 && rnd() < 0.05) out |= BTN.A;
    goTo(who ? 716 : 244, 20);
  } else if (s.ph === 'rally') {
    const b = s.fl;
    if (mem.id !== b.id) {
      mem.id = b.id;
      mem.seen = f;
      mem.press = b.T + gauss(rnd) * k.sd;
      mem.off = gauss(rnd) * k.pos;
      mem.lost = rnd() < k.lapse;
      const q = rnd();
      mem.kind = q < k.up ? BTN.UP : q < k.up + k.low ? BTN.DOWN : 0;
      mem.fan = rnd() < k.fan ? 8 + rnd() * 20 : 0;
      mem.done = 0;
    }
    const t = b.t + lag;
    if (b.to === who) {
      if (!mem.lost && f - mem.seen >= k.slow) goTo(standX(b) + mem.off, 12);
      if (!mem.done && t >= mem.press) {
        mem.done = 1;
        if (!mem.lost || rnd() < 0.3) out |= BTN.A | mem.kind;
      }
    } else goTo(who ? 716 : 244, 20);
    if (mem.fan && s.m === 1 && !me.used && t >= mem.fan && b.T - t > 14 + FAN.wait) {
      out |= BTN.C;
      mem.fan = 0;
    }
  } else if (s.ph === 'pick' && s.lose !== who) {
    if (s.t < PICK && rnd() < 0.05) out |= rnd() < 0.5 ? BTN.RIGHT : BTN.A;
  } else if (s.ph === 'brush' && s.lose === who) {
    if (f % 9 === 0 && rnd() < 0.6) out |= BTN.A;
  }
  mem.mv.push((out & BTN.RIGHT ? 1 : 0) - (out & BTN.LEFT ? 1 : 0));
  while (mem.mv.length > lag) mem.mv.shift();
  return out;
};
const good = make({ sd: 3, pos: 10, slow: 1, lapse: 0.005, up: 0.22, low: 0.28, fan: 0.15 });
const fair = make({ sd: 4.8, pos: 20, slow: 4, lapse: 0.03, up: 0.2, low: 0.18, fan: 0.08 });
const poor = make({ sd: 7.5, pos: 36, slow: 10, lapse: 0.12, up: 0.2, low: 0.1, fan: 0.05 });
const safe = make({ sd: 4.8, pos: 20, slow: 4, lapse: 0.03, up: 0.8, low: 0, fan: 0.08 });
const hard = make({ sd: 4.8, pos: 20, slow: 4, lapse: 0.03, up: 0, low: 0.8, fan: 0.08 });
const mash: MiniBot = (_s, _w, f) => (f % 6 < 3 ? BTN.A : 0);
const none: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [good, good],
  普通: [fair, fair],
  下手: [poor, poor],
  片方棒立ち: [fair, none],
  '上手 対 普通': [good, fair],
  '普通 対 下手': [fair, poor],
  '高い球 対 低い球': [safe, hard],
  '普通 対 高い球': [fair, safe],
  '普通 対 低い球': [fair, hard],
  '普通 対 連打': [fair, mash],
};
