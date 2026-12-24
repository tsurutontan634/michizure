// 2章: 井戸のくしゃみ。追ってくる水と、2人まとめて空へ打ち上げる水柱
import { approach } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { registerEnt } from '../reg.ts';

export const KUSHAMI = { TELL: 96, RISE: 15, SHOT: 14.5 } as const;
// ── 井戸のくしゃみ ── 文字=縦穴のいちばん左下の空きマス。高さはどれも、その床から何タイルか
// w=縦穴の幅 ledge=踊り場の高さ room=踊り場から上の幅(左端は縦穴と同じ) up=井戸の口の高さ delay spd=水の上がり方 gap=離れてよい高さ
// ph: 0=水が追ってくる 1=2人が踊り場にそろった(むずむず) 2=打ち上げ
registerEnt('kushami', {
  make: (d) => ({ w: T * (d.w ?? 3), h: T, solid: 0, ph: 0, tm: 0, top: d.y + T * 1.6, floor: d.y + T, wide: 1, out: [0, 0] }),
  step(e, k) {
    const d = k.def(e);
    const { s, fx } = k;
    if (s.sec < e.sec) return;
    e.tm++;
    const cx = e.x + (T * (d.room ?? 8)) / 2;
    const ledge = e.floor - T * (d.ledge ?? 17);
    if (e.ph === 0) {
      if (e.tm < (d.delay ?? 120)) return;
      if (e.tm === (d.delay ?? 120)) fx('kushami_sui', cx, e.floor, 0);
      const low = Math.max(s.h[0].y + s.h[0].h, s.h[1].y + s.h[1].h);
      // 踊り場の1タイル下で待つ。離れすぎたら、少し急ぐ
      const far = e.top - low > T * (d.gap ?? 9);
      e.top = Math.max(ledge + T * 1.2, e.top - (d.spd ?? 0.35) * (far ? 4 : 1));
      if (e.tm % 50 === 0) fx('kushami_koro', e.x + 48, e.top);
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (!h.gone && h.x + h.w > e.x - T * 5 && h.y + h.h > e.top + 9) k.kill(i, 'mizu');
      }
      const there = (h: (typeof s.h)[0]): boolean => !h.gone && h.on > 0 && h.x > e.x + e.w - 8 && h.x < e.x + T * (d.room ?? 8) && Math.abs(h.y + h.h - ledge) < T * 1.6;
      if (s.dead || !there(s.h[0]) || !there(s.h[1])) return;
      e.ph = 1;
      e.tm = 0;
      fx('kushami_muzu', cx, ledge - 40, 0);
      return;
    }
    if (e.ph === 1) {
      e.top = Math.min(e.floor, e.top + 2.4); // 息を吸って、水が引く
      if (e.tm === 34 || e.tm === 66) fx('kushami_muzu', cx, ledge - 40, e.tm > 40 ? 2 : 1);
      if (e.tm < KUSHAMI.TELL) return;
      e.ph = 2;
      e.tm = 0;
      e.top = Math.min(e.top, ledge + T * 5);
      k.stop(8);
      fx('kushami_don', cx, ledge, 0);
      return;
    }
    const lip = e.floor - T * (d.up ?? 28);
    const right = e.x + T * (d.room ?? 8);
    e.top = Math.max(lip - T * 0.6 + (e.tm % 40 < 20 ? (e.tm % 20) * 0.4 : 8 - (e.tm % 20) * 0.4), e.top - KUSHAMI.RISE);
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone) continue;
      const foot = h.y + h.h;
      const inside = h.x + h.w > e.x && h.x < right;
      if (inside && foot > e.top + 4) {
        h.on = 0;
        h.grab = 0;
        h.grabId = -1;
        h.vy = approach(h.vy, -KUSHAMI.SHOT, 2.4);
        h.vx = approach(h.vx, 0.7, 0.3);
        h.noAir = 8;
        if (e.out[i] === 0) {
          e.out[i] = 1;
          fx('kushami_fly', h.x + 13, foot, i);
        }
      } else if (e.out[i] === 1 && foot <= e.top + 4) {
        e.out[i] = 2;
        h.vx = 2.6;
        h.noAir = 34;
        fx('kushami_out', h.x + 13, foot, i);
      } else if (e.out[i] === 2 && h.on && h.x > right - 8) {
        e.out[i] = 3;
        fx('kushami_land', h.x + 13, foot, i);
      } else if (e.out[i] >= 2 && inside && !h.on && h.x < right) h.vx = Math.max(h.vx, 1.4); // 井戸の上に落ちても、外へ流す
    }
    if (e.tm % 6 === 0) fx('kushami_foam', cx, e.top, right - e.x);
  },
  on: (e) => e.ph === 2,
});
