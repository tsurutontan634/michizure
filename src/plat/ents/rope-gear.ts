// 2章: 縄で動かす道具(大根、提灯、火鉢、大縄、俵と受け口、縄玉、こぶ付き石灯籠、しずく)
import { clamp } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import { overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { clearPull, looped, pulledTogether, ropeHit, ropeOf, turned, unhook } from '../rules/rope.ts';
import { stepBody } from './base.ts';

/** 2人のぐいっが何フレーム以内なら「そろった」とみなすか */
export const SYNC = 24;
/** 片方だけが引いたまま、受け付けの時間が過ぎた瞬間か。引いた人を返す(-1=ちがう) */
function lonePull(k: Ctx, win: number): -1 | 0 | 1 {
  const r = ropeOf(k.s);
  if (!r) return -1;
  for (const i of [0, 1] as const) if (k.s.f - r.yf[i] === win + 1 && r.yf[i] - r.yf[1 - i] > win) return i;
  return -1;
}

// ── 大根 ── 文字の位置が、縄の掛かるこぶ。n段で抜けて飛び、fly タイル先へ落ちて信号
registerEnt('daikon', {
  make: (d) => ({ x: d.x + 9, y: d.y + 9, w: 14, h: 14, solid: 0, peg: 1, n: 0, up: 0, tilt: 0, ph: 0, tm: 0, vx: 0, vy: 0, by: d.y + 9, bx: d.x + 9, ang: 0, wide: 1 }),
  step(e, k) {
    const d = k.def(e);
    const need = d.n ?? 3;
    const { s, fx } = k;
    if (e.ph === 0) {
      e.tilt *= 0.92;
      e.up += (e.n - e.up) * 0.2;
      e.y = e.by - e.up * T * (d.rise ?? 0.15);
      if (!looped(s, e.id)) return;
      if (pulledTogether(s, d.win ?? SYNC)) {
        clearPull(s);
        e.n++;
        k.stop(6);
        fx('daikon_up', e.x + 7, e.y + 10, e.n);
        if (e.n >= need) {
          e.ph = 1;
          e.peg = 0;
          unhook(s, e.id);
          e.vy = -15;
          e.vx = ((d.fly ?? 8) * T) / 74;
          k.stop(10);
          fx('daikon_out', e.x + 7, e.y + 20);
        }
        return;
      }
      const i = lonePull(k, d.win ?? SYNC);
      if (i >= 0) {
        e.tilt = s.h[i as 0 | 1].x + 13 < e.x ? -1 : 1;
        fx('daikon_tilt', e.x + 7, e.y + 10, i);
      }
      return;
    }
    if (e.ph === 1) {
      e.tm++;
      e.vy += 0.4;
      e.x += e.vx;
      e.y += e.vy;
      e.ang += 0.13;
      if (e.vy > 0 && e.y >= e.by + (d.fall ?? 1) * T) {
        e.ph = 2;
        e.tm = 0;
        k.stop(8);
        fx('daikon_land', e.x + 7, e.y + 20);
      }
    }
  },
  on: (e) => e.ph === 2,
});

// ── こぶ付き石灯籠 ── 文字は立つマス。こぶの中心は高1.5。U字に掛けて2人で引くと倒れる
registerEnt('kobu', {
  make: (d) => ({ x: d.x + 9, y: d.y + T - (d.kh ?? 1.5) * T - 7, w: 14, h: 14, solid: 0, peg: 1, ph: 0, tm: 0, dir: 1, wob: 0, ang: 0 }),
  step(e, k) {
    const { s, fx } = k;
    if (e.wob > 0) e.wob--;
    if (e.ph === 1) {
      e.tm++;
      e.ang = e.dir * Math.min(1.5, e.tm * e.tm * 0.0022);
      if (e.tm === 26) {
        e.ph = 2;
        k.stop(5);
        fx('kobu_down', e.x + 7 + e.dir * T * 1.6, e.y + T * 1.5, e.dir);
      }
      return;
    }
    if (e.ph) return;
    if (pulledTogether(s, k.def(e).win ?? SYNC) && turned(s, e.id)) {
      clearPull(s);
      e.ph = 1;
      e.peg = 0;
      e.dir = s.h[0].x + s.h[1].x + 26 < (e.x + 7) * 2 ? -1 : 1;
      unhook(s, e.id);
      k.stop(6);
      fx('kobu_pull', e.x + 7, e.y + 7, e.dir);
      return;
    }
    const i = lonePull(k, k.def(e).win ?? SYNC);
    if (i >= 0 && looped(s, e.id)) {
      e.wob = 30;
      fx('kobu_wob', e.x + 7, e.y + 7, i);
    }
  },
  on: (e) => e.ph === 2,
});

// ── 縄スイッチの提灯 ── 縄が触れたら time フレームともる
registerEnt('tyochin', {
  make: (d) => ({ x: d.x + 4, w: 24, h: T * (d.h ?? 1.5), solid: 0, tm: 0, sw: 0 }),
  step(e, k) {
    if (e.tm > 0) e.tm--;
    e.sw *= 0.94;
    const r = ropeHit(k.s, e as any);
    if (!r) return;
    if (!e.tm) {
      k.fx('tyochin_on', e.x + 12, e.y + e.h / 2);
      e.sw = 1;
    }
    e.tm = k.def(e).time ?? 90;
  },
  on: (e) => e.tm > 0,
});

// ── 縄を焼く火鉢 ── 縄が合計 limit フレーム触れると焼き切れる(全部の火鉢で共通の焦げ)
export const BURN = 45;
registerEnt('hibachi', {
  make: (d) => ({ y: d.y - T * ((d.h ?? 1) - 1), w: T * (d.w ?? 1.5), h: T * (d.h ?? 1), solid: 0, hot: 0 }),
  step(e, k) {
    const { s, fx } = k;
    const r = ropeOf(s);
    const t = ropeHit(s, e as any);
    e.hot = t ? 1 : 0;
    if (!r || !t) return;
    if (r.burnF !== s.f) {
      r.burn++;
      r.burnF = s.f;
      if (r.burn % 6 === 1) fx('hibachi_burn', t.x, t.y, clamp(r.burn / BURN, 0, 1));
    }
    if (r.burn >= (k.def(e).limit ?? BURN)) {
      fx('rope_snap', t.x, t.y);
      // 火の上に縄を通したのは、2人のうち低い方でも高い方でもない。どちらのせいでもない
      k.kill(s.h[0].y > s.h[1].y ? 0 : 1, 'burn', 2);
    }
  },
  touch(e, h, i, k) {
    if (overlap(h, e, -7)) k.kill(i, 'fire');
  },
});

// ── 大縄 ── 文字=左の支柱の足元。w=支柱の間(タイル)。2人が中にいる間だけ数える
registerEnt('ohnawa', {
  make: (d) => ({ y: d.y - T * 4, w: T * (d.w ?? 10), h: T * 5, solid: 0, ang: 0, n: 0, halt: 0, in: 0, wide: 1, last: 0 }),
  step(e, k) {
    const d = k.def(e);
    const need = d.n ?? 5;
    const { s, fx } = k;
    if (e.n >= need) {
      e.halt = 1;
      e.ang += (0.5 - e.ang) * 0.1;
      return;
    }
    if (e.halt > 0) {
      e.halt--;
      return;
    }
    if (s.sec !== e.sec) return;
    const per = (d.per ?? [84, 84, 72, 72, 60])[Math.min(e.n, (d.per ?? [0, 0, 0, 0, 0]).length - 1)];
    const was = e.ang;
    e.ang += 1 / per;
    const lo = e.x + T * 1.5;
    const hi = e.x + e.w - T * 1.5;
    const ground = e.y + e.h;
    e.in = 0;
    s.h.forEach((h, i) => {
      if (h.x + h.w > lo && h.x < hi) e.in |= 1 << i;
    });
    if (was < 0.8 && e.ang >= 0.8) fx('ohnawa_up', e.x + e.w / 2, ground - 80, e.in === 3 ? 1 : 0);
    if (e.ang < 1) return;
    e.ang -= 1;
    // 地面を打つ瞬間
    fx('ohnawa_slap', e.x + e.w / 2, ground, e.n);
    let hitBy = -1;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (e.in & (1 << i) && !h.gone && h.y + h.h > ground - 10) hitBy = hitBy < 0 ? i : 2;
    }
    if (hitBy >= 0) {
      // 引っかかった人が縄を止め、相方も転ぶ
      e.n = 0;
      e.halt = 70;
      e.last = hitBy;
      for (const i of [0, 1] as const) {
        if (!(e.in & (1 << i))) continue;
        const h = s.h[i];
        h.vy = -5;
        h.vx = i === hitBy || hitBy === 2 ? 2.5 : -2.5;
        h.on = 0;
        h.lock = 34;
        h.act = 'fly';
        h.actT = 34;
      }
      k.stop(6);
      fx('ohnawa_trip', s.h[hitBy === 1 ? 1 : 0].x + 13, ground - 6, hitBy);
      return;
    }
    if (e.in === 3) {
      e.n++;
      fx(e.n >= need ? 'ohnawa_done' : 'ohnawa_ok', e.x + e.w / 2, ground - 120, e.n);
    } else e.n = 0;
  },
  on: (e, k) => e.n >= (k.def(e).n ?? 5),
});

// ── 俵 ── B長押しで抱える(宙づりの間も)。ノコに触れると壊れて、元の所に出直す
registerEnt('tawara', {
  make: (d) => ({ x: d.x + 2, y: d.y + 8, w: 28, h: 23, solid: 0, body: 1, by: -1, bx: d.x + 2, y0: d.y + 8, vx: 0, vy: 0, g: 1, on: 0, onId: -1, back: 0, cool: 0 }),
  step(e, k) {
    const { s, pads, fx } = k;
    if (e.cool > 0) e.cool--;
    if (e.back > 0) {
      if (--e.back === 0) {
        e.x = e.bx;
        e.y = e.y0;
        e.vx = e.vy = 0;
        fx('poof', e.x + 14, e.y + 12);
      }
      return;
    }
    if (e.by >= 0) {
      const h = s.h[e.by];
      if (!(pads[e.by].held & BTN.B) || h.gone || h.lock > 0) {
        e.vx = h.vx * 0.8;
        e.vy = h.vy;
        fx('letgo', e.x + 14, e.y + 10, e.by);
        e.by = -1;
        e.cool = 12;
      } else {
        e.x = h.x + h.w / 2 - 14 + h.face * 14;
        e.y = h.y + 12;
        e.vx = e.vy = 0;
      }
    } else {
      stepBody(e, k, 0.3, 0.2);
      if (!e.cool)
        for (const i of [0, 1] as const) {
          const h = s.h[i];
          if (e.by >= 0 || !(pads[i].held & BTN.B) || h.gone || h.grab === 1 || h.grab === 3 || !overlap(h, e, -8)) continue;
          e.by = i;
          fx('grab', e.x + 14, e.y + 10, i);
        }
    }
    const broke = s.e.some((q) => (q.t === 'saw' || q.t === 'hibachi') && overlap(q, e, 4));
    if (broke || e.y > k.lv.H * T + 60) {
      fx('tawara_break', e.x + 14, e.y + 12);
      e.by = -1;
      e.back = 50;
      e.y = -9999;
    }
  },
});
registerEnt('ukeguchi', {
  make: (d) => ({ y: d.y - T * ((d.h ?? 2) - 1), w: T * (d.w ?? 2), h: T * (d.h ?? 2), solid: 0, n: 0, pop: 0 }),
  step(e, k) {
    if (e.pop > 0) e.pop--;
    for (const q of k.s.e) if (q.t === 'tawara' && !q.gone && !q.back && overlap(q, e, 8)) {
      q.gone = 1;
      e.n++;
      e.pop = 30;
      k.fx('ukeguchi_in', e.x + e.w / 2, e.y + e.h / 2, e.n);
    }
  },
  on: (e, k) => e.n >= (k.def(e).n ?? 1),
});

// ── 縄玉 ── 道なりに転がり(地形はすり抜ける)、関門で体当たりしてから突き破る
// path: [[dx, dy, 待ち], …] 前の点からではなく、最初の位置からのタイル数。待ち=その点で止まるフレーム
registerEnt('nawadama', {
  make: (d) => {
    const r = (d.r ?? 2) * T;
    return { x: d.x + T / 2 - r, y: d.y + T - r * 2, w: r * 2, h: r * 2, solid: 0, r, bx: d.x + T / 2 - r, by: d.y + T - r * 2, j: 0, wt: 0, go: 0, tm: 0, ang: 0, v: 0, wide: 1, ram: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    const { s, fx } = k;
    const cx = e.x + e.r;
    const cy = e.y + e.r;
    if (!e.go) {
      if (d.go !== undefined ? k.sig(d.go) >= (d.need ?? 1) : s.sec === e.sec) {
        if (++e.tm < (d.delay ?? 60)) return;
        e.go = 1;
        fx('nawadama_go', cx, cy);
      }
      return;
    }
    if (e.ram > 0) e.ram--;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const dx = clamp(cx, h.x, h.x + h.w) - cx;
      const dy = clamp(cy, h.y, h.y + h.h) - cy;
      if (!h.gone && dx * dx + dy * dy < (e.r - 7) * (e.r - 7)) k.kill(i, 'nawadama');
    }
    const path = (d.path ?? [[60, 0, 0]]) as [number, number, number?][];
    if (e.j >= path.length) return;
    if (e.wt > 0) {
      e.wt--;
      if (e.wt % 50 === 20) {
        e.ram = 12;
        fx('nawadama_ram', cx + e.r, cy, 0);
      }
      if (!e.wt) {
        k.stop(5);
        fx('nawadama_burst', cx + e.r, cy, 0);
        e.j++;
      }
      return;
    }
    const [px, py, w] = path[e.j];
    const gx = e.bx + px * T - e.x;
    const gy = e.by + py * T - e.y;
    const D = Math.sqrt(gx * gx + gy * gy);
    e.v += ((d.spd ?? 3) - e.v) * 0.05;
    if (D <= e.v) {
      e.x += gx;
      e.y += gy;
      e.v = 0;
      if (w) {
        e.wt = w;
        e.ram = 12;
        fx('nawadama_ram', cx + e.r, cy, 1);
      } else e.j++;
      return;
    }
    e.x += (gx / D) * e.v;
    e.y += (gy / D) * e.v;
    e.ang += e.v / e.r;
    if (s.f % 12 === 0) fx('nawadama_roll', cx, e.y + e.h);
  },
  on: (e, k) => e.j >= ((k.def(e).path ?? [0]) as any[]).length,
});

// ── しずく ── 当たると手が離れる(やられはしない)
registerEnt('shizuku', {
  make: (d) => ({ x: d.x + 10, y: d.y, w: 12, h: 14, solid: 0, tm: d.phase ?? 0, by: d.y, vy: 0, drop: 0 }),
  step(e, k) {
    const d = k.def(e);
    e.tm++;
    if (!e.drop) {
      if (e.tm < (d.every ?? 120)) return;
      e.drop = 1;
      e.vy = 0;
      k.fx('shizuku_off', e.x + 6, e.y + 8);
    }
    e.vy = Math.min(7, e.vy + 0.35);
    e.y += e.vy;
    const back = (): void => {
      e.y = e.by;
      e.drop = 0;
      e.tm = 0;
    };
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const r = ropeOf(k.s);
      if (h.gone || !overlap(h, e)) continue;
      k.fx('shizuku_hit', e.x + 6, e.y + 10, i);
      if (h.grab === 1 || h.grab === 3) {
        h.grab = 0;
        if (r) r.numb[i] = d.numb ?? 20;
      }
      back();
      return;
    }
    if (e.y > e.by + (d.len ?? 14) * T) {
      k.fx('shizuku_hit', e.x + 6, e.y + 10, 2);
      back();
    }
  },
});
export type { Ent };
