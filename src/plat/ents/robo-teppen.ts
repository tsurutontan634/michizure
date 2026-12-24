// 9章 天守の頂上の場面。2人の手がいちばん上に着いたら、操作を預かって見せる
//   0 屋根へ跳び乗る → 1 瓦が鳴る → 2 屋根が割れて、カミダノミが立ち上がる → 3 鳥居が開く
import { registerEnt } from '../reg.ts';
import { T } from '../consts.ts';
import { smooth } from '../../core/dmath.ts';
import { RB, cxOf, footOf, robo, yen } from '../rules/robo-core.ts';
import { climbDef, holdY } from '../rules/robo-ride.ts';

/** 場面の時刻(フレーム)。絵もこれを見る */
export const TEP = { JUMP: 34, RUMBLE: 66, CRACK: 132, RISE: 70, SENO: 214, ZURE: 262, END: 330, ROOF: 4.2, SIDE: -2.5, KX: 2.3 } as const;

registerEnt('rteppen', {
  make: () => ({ w: T, h: T, solid: 0, wide: 1, tall: 1, st: 0, tm: 0, fy: 0, x0: 0, y0: 0 }),
  step(e, k) {
    const r = robo(k.s);
    if (!r || k.s.sec !== e.sec) return;
    const goal = k.s.e.find((q) => q.t === 'goal' && q.sec === e.sec);
    if (e.st === 0) {
      if (goal) goal.off = 1;
      if (r.mode !== 'climb') return;
      const d = climbDef(k);
      const top = [Math.max(...(d.L ?? [0])), Math.max(...(d.R ?? [0]))];
      e.x0 = r.cl.x0;
      e.y0 = holdY(r, Math.max(top[0], top[1])) - 2.4 * T; // 壁の上の端
      const c = r.cl;
      if (c.n[0] < top[0] || c.n[1] < top[1] || c.t[0] || c.t[1] || c.off[0] || c.off[1] || c.slip) return;
      e.st = 1;
      e.tm = 0;
      e.fy = footOf(r);
      c.end = 1;
      c.up = 0;
      r.hp = RB.HP;
      r.inv = 9999;
      r.stun = 0;
      k.fx('robo_teppen', cxOf(r), r.y);
      return;
    }
    const c = r.cl;
    const up = e.fy - (e.y0 - TEP.ROOF * T);
    e.tm++;
    const p = Math.min(1, e.tm / TEP.JUMP);
    c.up = up * smooth(p) + 4 * p * (1 - p) * 60;
    c.sway = TEP.SIDE * smooth(p);
    r.on = p < 1 ? 0 : 1;
    r.inv = 9999;
    if (e.tm === TEP.JUMP) {
      r.land = 0;
      k.fx('robo_land', cxOf(r), footOf(r), 9);
      k.stop(4);
    }
    const kx = e.x0 + TEP.KX * T;
    if (e.tm > TEP.RUMBLE && e.tm < TEP.CRACK && e.tm % 12 === 0) k.fx('robo_kawara', kx, e.y0 - TEP.ROOF * T, (e.tm - TEP.RUMBLE) / (TEP.CRACK - TEP.RUMBLE));
    if (e.tm === TEP.CRACK) {
      k.stop(12);
      k.fx('robo_yanewari', kx, e.y0 - 2 * T);
      yen(k, 0, 150000000, kx, e.y0 - 5 * T);
      yen(k, 1, 150000000, kx, e.y0 - 5 * T);
    }
    if (e.tm === TEP.CRACK + TEP.RISE) k.fx('robo_kamiyo', kx, e.y0 - 8 * T, 0);
    if (e.tm === TEP.SENO) k.fx('robo_kamiseno', kx, e.y0 - 9 * T, 3);
    if (e.tm === TEP.ZURE) k.fx('robo_posu2', kx, e.y0 - 9 * T);
    if (e.tm === TEP.END && goal) {
      goal.off = 0;
      goal.x = cxOf(r) - goal.w / 2;
      goal.y = footOf(r) - goal.h;
      k.fx('robo_deru', cxOf(r), footOf(r) - 40);
    }
  },
});
