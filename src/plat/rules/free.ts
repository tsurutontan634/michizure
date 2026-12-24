// 縁 free … エンディングの帰り道。落ちるのは本人だけで、相方は無事。少し待つと、落ちる前の地面に1人で戻る
import { T } from '../consts.ts';
import { newHero } from '../hero.ts';
import { tileAt } from '../level.ts';
import { registerRule } from '../reg.ts';

const BACK = 62;

registerRule('free', {
  start(k) {
    k.s.x.free = { t: [0, 0], at: k.s.h.map((h) => [h.x + h.w / 2, h.y + h.h]) };
  },
  pre(k) {
    const f = k.s.x.free;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (f.t[i] > 0) {
        if (--f.t[i] === 0) {
          const n = newHero(f.at[i][0], f.at[i][1], 1, i);
          n.face = h.face;
          k.s.h[i] = n;
          k.fx('respawn', n.x + n.w / 2, n.y + n.h / 2, i);
        }
      } else if (h.on === 1) {
        // 両足の下がしっかり地面の所だけを、戻る場所として覚える
        const x = h.x + h.w / 2;
        const y = Math.floor((h.y + h.h + 1) / T);
        if ([-40, 0, 40].every((d) => tileAt(k.lv, Math.floor((x + d) / T), y))) f.at[i] = [x, h.y + h.h];
      }
    }
  },
  save(i, _why, k) {
    const f = k.s.x.free;
    const h = k.s.h[i];
    if (!f.t[i]) {
      f.t[i] = BACK;
      h.gone = 1;
      h.hold = -1;
      k.fx('die', h.x + h.w / 2, h.y + h.h / 2, i, 0);
    }
    return true;
  },
});
