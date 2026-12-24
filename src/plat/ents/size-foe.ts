// 4章の敵と、転がってくる物(とげ兜・その隊・大岩・落ちる丸太・横の杵・俵ねずみの山)
import { approach, clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import { bodyX, bodyY, hit, overlap } from '../phys.ts';
import { ENTS, registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { isBig, quakeAt, sizeOf_ } from '../rules/size.ts';

export const inCircle = (h: { x: number; y: number; w: number; h: number }, cx: number, cy: number, r: number): boolean => {
  const nx = clamp(cx, h.x, h.x + h.w);
  const ny = clamp(cy, h.y, h.y + h.h);
  return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < r * r;
};
function squish(e: Ent, k: Ctx, by: number): void {
  if (e.hurt) return;
  e.hurt = 22;
  k.fx('sz_kabu_gone', e.x + e.w / 2, e.y + e.h, by);
}
const KABU = (x: number, y: number, dir: number, spd: number, turn: number) => ({ x, y, w: 26, h: 26, solid: 0, body: 1, vx: 0, vy: 0, g: 1, on: 0, onId: -1, dir, spd, turn, hurt: 0, tm: 0 });
registerEnt('sz_kabu', {
  // とげ兜の俵ねずみ。でか は触れるだけで踏みつぶす。ほかは、上から踏んでもやられる
  make: (d) => ({ ...KABU(d.x + 3, d.y + 6, d.dir ?? -1, d.spd ?? 0.6, d.turn ?? 1), stuck: 0 }),
  step(e, k) {
    e.tm++;
    if (e.hurt > 0) {
      if (--e.hurt === 0) e.gone = 1;
      return;
    }
    if (k.s.sec < e.sec) return; // 前の区画へ歩いて行かないように、着くまで動かない
    if (e.life !== undefined && --e.life <= 0) {
      e.gone = 1;
      k.fx('smoke', e.x + 13, e.y + 13);
    }
    e.vy = Math.min(e.vy + 0.5, 8);
    bodyY(k.s, k.lv, e as any, e.vy);
    const land = hit.kind !== 0;
    if (land) e.vy = 0;
    const mv = bodyX(k.s, k.lv, e as any, e.dir * e.spd);
    if (e.turn) {
      const ax = e.dir > 0 ? e.x + e.w + 2 : e.x - 2;
      const below = tileAt(k.lv, Math.floor(ax / T), Math.floor((e.y + e.h + 4) / T));
      if (Math.abs(mv) < e.spd - 0.01 || (land && !isSolidCode(below) && below !== TL.ONEWAY)) e.dir = -e.dir;
    } else if (Math.abs(mv) < e.spd * 0.3 && ++e.stuck > 30) {
      e.gone = 1;
      k.fx('smoke', e.x + 13, e.y + 13);
    }
    if (e.y > k.lv.H * T + 60) e.gone = 1;
    const q = quakeAt(k.s, e.x + 13, e.y + 26, T * 4);
    if (q >= 2 || (q && quakeAt(k.s, e.x + 13, e.y + 26, T * 1.2))) squish(e, k, 2);
  },
  touch(e, h, i, k) {
    if (e.hurt) return;
    const z = sizeOf_(k.s);
    if (isBig(h) || z?.ball?.who === i) squish(e, k, i);
    else if (overlap(h, e, 3)) k.kill(i, 'kabuto');
  },
  smash: (e, k) => squish(e, k, 2),
});
registerEnt('sz_tai', {
  // とげ兜の隊。every ごとに n 匹、gap タイルおきに出てくる。灯籠がともってから数え始める
  make: (d) => ({ w: T, h: T, solid: 0, tm: (d.every ?? 420) - (d.first ?? 60), left: 0, wt: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (k.s.sec !== e.sec) return;
    if (++e.tm >= (d.every ?? 420)) {
      e.tm = 0;
      e.left = d.n ?? 5;
      e.wt = 0;
      k.fx('sz_tai', e.x + 16, e.y + 16);
    }
    if (e.left > 0 && --e.wt <= 0) {
      e.left--;
      e.wt = Math.round(((d.gap ?? 1.2) * T) / (d.spd ?? 1));
      k.spawn('sz_kabu', { ...KABU(e.x + 3, e.y + 6, d.dir ?? -1, d.spd ?? 1, 0), stuck: 0, life: d.life ?? 2000 });
    }
  },
});
registerEnt('sz_oiwa', {
  // 大岩。でか がふんばっている間だけ止まる。離すと45f後にまた動く。壁(や閉まった戸)に当たると砕ける
  make: (d) => {
    const r = (d.r ?? 1.5) * T;
    return { x: d.x + T / 2 - r, y: d.y + T - r * 2, w: r * 2, h: r * 2, solid: 0, r, go: 0, v: 0, held: -1, wt: 0, ang: 0, dir: d.dir ?? 1, vy: 0, g: 1, on: 0, onId: -1 };
  },
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    if (!e.go) {
      if (d.ch === undefined ? s.sec === e.sec : k.sig(d.ch) >= (d.need ?? 1)) {
        e.go = 1;
        e.wt = 36; // ぐらっと揺れてから落ちる
        k.fx('sz_oiwa_go', e.x + e.r, e.y + e.r);
      }
      return;
    }
    const was = e.held;
    e.held = -1;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || h.size !== 1 || h.grab !== 2 || h.y > e.y + e.h - 8 || h.y + h.h < e.y + 8) continue;
      const gap = e.dir > 0 ? h.x - (e.x + e.w) : e.x - (h.x + h.w);
      if (gap < 4 && gap > -e.r - 24) {
        e.held = i;
        e.x += e.dir * gap * 0.4;
      }
    }
    if (e.held >= 0) {
      if (was < 0) {
        k.fx('sz_oiwa_stop', e.dir > 0 ? e.x + e.w : e.x, e.y + e.r, e.held);
        k.stop(5);
      }
      e.v = 0;
      e.wt = d.wait ?? 45;
      return;
    }
    if (was >= 0) k.fx('sz_oiwa_free', e.x + e.r, e.y + e.r);
    if (e.wt > 0) e.wt--;
    else {
      e.v = e.on ? approach(e.v, d.spd ?? 3, 0.15) : 0;
      const box = { x: e.x + e.dir * e.v * 2, y: e.y + 4, w: e.w, h: e.h - 8 };
      for (const q of s.e) if (q !== e && q.solid && ENTS[q.t]?.smash && overlap(q, box)) ENTS[q.t].smash!(q, k, 9, -1);
      const mv = bodyX(s, k.lv, e as any, e.dir * e.v);
      e.ang += mv / e.r;
      if (Math.floor(e.ang * 1.2) !== Math.floor((e.ang - mv / e.r) * 1.2)) k.fx('sz_oiwa_goro', e.x + e.r, e.y + e.h);
      if (Math.abs(mv) < e.v - 0.5 && hit.kind) {
        e.gone = 1;
        k.fx('sz_oiwa_break', e.x + e.r, e.y + e.r, e.r);
        k.stop(4);
        return;
      }
    }
    if (e.wt > 0 && !e.on) return;
    e.vy = Math.min(e.vy + 0.5, 10);
    bodyY(s, k.lv, e as any, e.vy);
    if (hit.kind) {
      if (e.vy > 4) k.fx('sz_dosun', e.x + e.r, e.y + e.h, 2, 6);
      e.vy = 0;
      e.on = 1;
    }
    if (e.y > k.lv.H * T + 100) e.gone = 1;
    if (e.wt > 0) return; // 止まっている間は、触れても平気(縮んだ体が抜け出せる)
    for (const i of [0, 1] as const) if (!s.h[i].gone && inCircle(s.h[i], e.x + e.r, e.y + e.r, e.r - 5)) k.kill(i, 'boulder');
  },
});
registerEnt('sz_maruta', {
  // 落ちてくる丸太。every ごとに幅 w の丸太を1本。to=落ちる深さ(タイル)
  make: (d) => ({ w: T * (d.w ?? 2), h: T, solid: 0, tm: d.phase ?? 0, y1: d.y }),
  step(e, k) {
    const d = k.def(e);
    if (k.s.sec !== e.sec) return;
    e.tm++;
    const every = d.every ?? 150;
    if (e.tm % every === every - 30) k.fx('sz_maruta_pre', e.x + e.w / 2, e.y);
    if (e.tm % every === 0) k.spawn('sz_log', { x: e.x + 2, y: e.y, w: e.w - 4, h: T - 4, spd: d.spd ?? 5, bot: e.y + (d.to ?? 40) * T });
  },
});
registerEnt('sz_log', {
  step(e) {
    e.y += e.spd;
    if (e.y > e.bot) e.gone = 1;
  },
  touch(e, h, i, k) {
    if (overlap(h, e, 4)) k.kill(i, 'maruta');
  },
});
registerEnt('sz_kine', {
  // 横にしまる杵。左右から2本が出てきて、onT 開き offT しまる。しまっている間、触れるとやられる。文字が左上。gapH=高さ
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 3), solid: 0, tm: d.phase ?? 0, shut: 0, u: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (k.s.sec < e.sec) return;
    const on = d.onT ?? 80;
    const t = ++e.tm % (on + (d.offT ?? 70));
    const was = e.shut;
    e.shut = t >= on ? 1 : 0;
    e.u = approach(e.u, e.shut, e.shut ? 0.34 : 0.1);
    e.warn = !e.shut && t > on - 24 ? 1 : 0;
    if (e.shut && !was) k.fx('sz_kine', e.x + e.w / 2, e.y + e.h / 2);
  },
  touch(e, h, i, k) {
    if (!e.shut || !overlap(h, e, 4)) return;
    k.kill(i, 'sen');
  },
});
registerEnt('sz_yama', {
  // 俵ねずみの山(ボウリングのピン)。n 匹。need 匹以上倒すと信号。足りなければ60f後に立ち直る
  make: (d) => ({ y: d.y - T, w: T * (d.w ?? 4), h: T * 2, solid: 0, pin: Array.from({ length: d.n ?? 10 }, () => 0), tm: 0, st: 0 }),
  step(e, k) {
    const d = k.def(e);
    const n = e.pin.length;
    const z = sizeOf_(k.s);
    const b = z?.ball;
    if (b && !e.st) {
      const h = k.s.h[b.who];
      for (let j = 0; j < n; j++) {
        const [x, y] = pinAt(e, j);
        if (e.pin[j] || Math.abs(h.x + 20 - x) > 34 || Math.abs(h.y + 20 - y) > 44) continue;
        e.pin[j] = 1;
        b.n++;
        k.fx('sz_pin', x, y, b.who, b.n);
      }
    }
    const down = e.pin.reduce((a: number, q: number) => a + q, 0);
    if (!e.st && down >= (d.need ?? 8)) {
      e.st = 1;
      k.fx('sz_strike', e.x + e.w / 2, e.y + T, down);
      k.stop(6);
    } else if (!e.st && down && !b && ++e.tm > 60) {
      e.tm = 0;
      e.pin = e.pin.map(() => 0);
      k.fx('sz_karui', e.x + e.w / 2, e.y);
    }
  },
  on: (e) => !!e.st,
});
/** 山の j 匹目の足元あたり。手前から 1・2・3・4 の列 */
export function pinAt(e: Ent, j: number): [number, number] {
  let r = 0;
  let q = j;
  while (q > r) q -= ++r;
  return [e.x + 14 + r * 30, e.y + e.h - 14 - q * 22];
}
