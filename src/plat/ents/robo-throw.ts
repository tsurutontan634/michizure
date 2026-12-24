// 9章 つかめる物と、それを降らせるやぐら
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import { rndInt } from '../../core/state.ts';
import { clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import type { EntDef } from '../level.ts';
import type { Body, Ent } from '../state.ts';
import { hit, sweepX, sweepY } from '../phys.ts';
import { takeGu } from './base.ts';
import { GRAB, PUNCH, THROW, THROWN, armOf, breakRobo, cxOf, footOf, near, robo, say, strike, swapRoles, yen } from '../rules/robo-core.ts';
import type { Robo } from '../rules/robo-core.ts';

type D = EntDef & { x: number; y: number };
/** 種類ごとの [直径, 弁償額] */
export const MONO: Record<string, [number, number]> = {
  iwa: [48, 0], oke: [44, 900], ie: [76, 1200000], taru: [56, 5000], yatai: [80, 380000], tou: [96, 80000000], kane: [56, 200000], hanabi: [48, 7000], neko: [64, 88000], ishi: [48, 0],
};
export const YURE = { STEP: 8, LAND: 60, SOFT: 15, DECAY: 0.15, FUSE: 1500, WAIT: 180, R: T * 4 } as const;

/** 山なりに飛んできて (tx,床) に落ちる物を出す。dur=落ちるまで */
export function lob(k: Ctx, kind: string, x: number, y: number, tx: number, ty: number, dur = 90, h = 150): Ent {
  const w = MONO[kind][0];
  return k.spawn('rmono', { x: x - w / 2, y: y - w / 2, w, h: w, vx: 0, vy: 0, g: 1, on: 0, onId: -1, k: kind, st: 1, tm: 0, x0: x, y0: y, tx, ty: ty - w / 2, dur, H: h, by: 2, yure: 0, fuse: 0, mv: 0, rot: 0 });
}
registerEnt('rmono', {
  // 地図に置くと、床の上で待っている(樽など)。文字は床のすぐ上の行、左端
  make: (d: D) => {
    const w = MONO[d.k ?? 'taru'][0];
    return { x: d.x, y: d.y + T - w, w, h: w, solid: 0, vx: 0, vy: 0, g: 1, on: 1, onId: -1, k: d.k ?? 'taru', st: 0, tm: 0, x0: 0, y0: 0, tx: 0, ty: 0, dur: 0, H: 0, by: 2, yure: 0, fuse: 0, mv: 0, rot: 0 };
  },
  step(e, k) {
    const r = robo(k.s);
    if (!r) return;
    e.tm++;
    if (e.k === 'yatai') for (const q of k.s.e) if (q.t === 'gu' && k.def(q).eat && q.sec === e.sec) {
      q.off = 0;
      q.x = e.x + e.w / 2 - 12;
      q.y = e.y - 26;
    }
    if (e.k === 'taru' && e.fuse > 0 && --e.fuse === 0) return blast(e, k, r);
    if (e.st === 1) {
      const p = Math.min(1, e.tm / e.dur);
      e.x = e.x0 + (e.tx - e.x0) * p - e.w / 2;
      e.y = e.y0 + (e.ty - e.y0) * p - e.H * 4 * p * (1 - p) - e.h / 2;
      e.rot += 0.07;
      if (e.k === 'taru') {
        if (p < 1) return; // おかわりの樽は、床でおとなしく待つ
        e.st = 0;
        e.tm = e.mv = e.rot = 0;
        e.y = e.ty - e.h / 2;
        k.fx('robo_oku', e.x + e.w / 2, e.y + e.h);
        return;
      }
      // 体か盾に当たるのは、落ちてくる最後だけ
      if (p > 0.72) {
        const res = strike(k, { x: e.x + 8, y: e.y + 8, w: e.w - 16, h: e.h - 16 }, { from: 2, by: 'arm', why: 'iwa' });
        if (res) return crumble(e, k);
      }
      if (p >= 1) crumble(e, k);
    } else if (e.st === 2) {
      if (r.held !== e.id) {
        e.st = 3; // 交代や被弾で手を離れた
        return;
      }
      carry(e, r);
      if (e.k === 'taru') shake(e, k, r);
    } else if (e.st === 3) {
      e.vy += 0.35;
      e.rot += e.vx * 0.03;
      const box = { ...(e as any), x: e.x + 6, y: e.y + 6, w: e.w - 12, h: e.h - 12 } as Body;
      const mx = sweepX(k.s, k.lv, box, e.vx);
      const wall = hit.ent;
      box.x += mx;
      e.x += mx;
      let end = Math.abs(mx) < Math.abs(e.vx) - 0.01;
      if (end && wall && THROWN[wall.t]) THROWN[wall.t](wall, k, e);
      const my = sweepY(k.s, k.lv, box, e.vy, true);
      e.y += my;
      if (!end && e.vy > 0 && my < e.vy - 0.01) end = true;
      for (const q of k.s.e) {
        if (q === e || q.gone || q.off || !near(e as any, q as any)) continue;
        if (q.t === 'gu') {
          if (!k.def(q).eat) takeGu(q, e.by as 0 | 1, k);
        }
        else if (THROWN[q.t] && !q.solid && THROWN[q.t](q, k, e)) end = true;
      }
      if (end || e.tm > 300) crumble(e, k);
    } else if (e.k === 'taru' && e.mv === 2 && e.tm >= YURE.WAIT) blast(e, k, r);
  },
});
function carry(e: Ent, r: Robo): void {
  e.x = cxOf(r) - e.w / 2;
  e.y = r.y - e.h + 4;
}
/** 鉄の門がまだあるのに樽がなくなったら、なくなった所に次の樽が降ってくる(詰まないように) */
function okawari(e: Ent, k: Ctx): void {
  if (e.k !== 'taru' || k.s.dead || !k.s.e.some((q) => q.t === 'rwall' && q.k === 'mon' && !q.gone && q.sec === k.s.sec)) return;
  let x = e.x + e.w / 2;
  let y = floorY(k, x);
  if (y === null) {
    const d = k.lv.secs[k.s.sec].spawn[0];
    x = d.x + T * 4;
    y = floorY(k, x) ?? d.y;
  }
  const q = lob(k, 'taru', x, y - T * 14, x, y, 80, 0);
  q.sec = k.s.sec;
}
/** x の真下の床(px)。穴なら null */
function floorY(k: Ctx, x: number): number | null {
  const sec = k.lv.secs[k.s.sec];
  for (let r = Math.floor(sec.y / T) + 6; r < k.lv.H; r++) {
    const c = tileAt(k.lv, Math.floor(x / T), r);
    if (isSolidCode(c)) return r * T;
    if (c === TL.LIQUID) return null;
  }
  return null;
}
function crumble(e: Ent, k: Ctx): void {
  okawari(e, k);
  if (e.k === 'hanabi' || e.k === 'taru') k.fx('robo_don', e.x + e.w / 2, e.y + e.h / 2, 70);
  else k.fx('robo_kudake', e.x + e.w / 2, e.y + e.h / 2, Object.keys(MONO).indexOf(e.k), e.w);
  if (e.by !== 2 && MONO[e.k][1]) yen(k, e.by as 0 | 1, MONO[e.k][1], e.x + e.w / 2, e.y);
  e.gone = 1;
}
/** 樽のゆれ。歩き出し・急停止・着地でたまる */
function shake(e: Ent, k: Ctx, r: Robo): void {
  const go = r.on && Math.abs(r.vx) > 0.6 ? 1 : r.on ? 0 : e.mv;
  if (go !== e.mv) {
    e.mv = go;
    e.yure += YURE.STEP;
    e.cause = r.leg;
  }
  if (r.land === 1) {
    e.yure += r.knee > 0 ? YURE.SOFT : YURE.LAND;
    e.soft = r.knee > 0 ? 1 : 0;
    e.cause = armOf(r);
    k.fx(e.soft ? 'robo_inasu' : 'robo_yure', cxOf(r), r.y - 20, e.yure);
  } else if (r.land <= 20 && r.knee === 19 && !e.soft) {
    // 着いてすぐの「ひざ」も間に合う
    e.soft = 1;
    e.yure = Math.max(0, e.yure - (YURE.LAND - YURE.SOFT));
    k.fx('robo_inasu', cxOf(r), r.y - 20, e.yure);
  }
  e.yure = Math.max(0, e.yure - YURE.DECAY);
  if (e.yure >= 100) blast(e, k, r);
}
/** 爆発。鉄の門を壊し、近くのロボも壊す */
export function blast(e: Ent, k: Ctx, r: Robo): void {
  const x = e.x + e.w / 2;
  const y = e.y + e.h / 2;
  e.gone = 1;
  if (r.held === e.id) r.held = -1;
  k.fx('robo_don', x, y, YURE.R);
  k.stop(6);
  for (const q of k.s.e) {
    if (q.gone || q.t !== 'rwall') continue;
    const dx = Math.max(0, q.x - x, x - q.x - q.w);
    if (dx < YURE.R) {
      q.gone = 1;
      q.solid = 0;
      k.fx('robo_kowasu', q.x + q.w / 2, q.y + q.h / 2, 6, q.h);
      yen(k, armOf(r), 300000, q.x, q.y + 40);
    }
  }
  okawari(e, k);
  if (Math.abs(cxOf(r) - x) < YURE.R + 30 && Math.abs(r.y + 58 - y) < YURE.R) breakRobo(k, (e.cause ?? r.leg) as 0 | 1, 'boom');
}
GRAB.rmono = (e, k, r, d) => {
  const ex = e.x + e.w / 2;
  if (e.st === 1) {
    if (e.dur - e.tm > 30 || Math.abs(e.tx - cxOf(r)) > T * 1.6 + 6) return false;
  } else if (e.st !== 0 || (e.k === 'taru' && e.mv === 2)) return false;
  else {
    const ahead = (ex - cxOf(r)) * (d === 2 ? r.face : d);
    if (ahead < -20 || ahead > r.w / 2 + e.w / 2 + T * 1.6 || Math.abs(e.y + e.h - footOf(r)) > T * 1.5) return false;
  }
  const by = armOf(r);
  if (e.k === 'hanabi') {
    // 赤い花火玉は、つかむと爆発する
    e.gone = 1;
    k.fx('robo_don', ex, e.y + e.h / 2, 70);
    strike(k, r, { from: 2, by: 'arm', guard: false, why: 'boom' });
    return false;
  }
  if (e.k === 'kane') {
    e.gone = 1;
    k.fx('robo_kane', ex, e.y);
    swapRoles(k, 1);
    return false;
  }
  e.st = 2;
  e.by = by;
  e.mv = 0;
  if (e.k === 'taru' && !e.fuse) {
    e.fuse = YURE.FUSE;
    e.soft = 0;
    e.cause = by;
  }
  carry(e, r);
  say(r, by, 'totta', 40);
  return true;
};
THROW.rmono = (e, k, r, dir, kind) => {
  e.by = armOf(r);
  e.tm = 0;
  if (e.k === 'taru') {
    // 樽は、そっと前に置く
    e.st = 0;
    e.mv = 2;
    e.fuse = 0;
    e.x = dir > 0 ? r.x + r.w - 6 : r.x - e.w + 6;
    e.x += sweepX(k.s, k.lv, { ...(e as any), x: cxOf(r) - e.w / 2, y: footOf(r) - e.h - 2 } as Body, e.x - (cxOf(r) - e.w / 2)) - (e.x - (cxOf(r) - e.w / 2));
    e.y = footOf(r) - e.h;
    k.fx('robo_oku', e.x + e.w / 2, e.y + e.h);
    return;
  }
  if (kind === 2 && e.k === 'yatai') {
    // 食べる
    e.gone = 1;
    k.fx('robo_taberu', cxOf(r), r.y);
    for (const q of k.s.e) if (q.t === 'gu' && k.def(q).eat) {
      q.off = 0;
      takeGu(q, armOf(r), k);
    }
    return;
  }
  e.st = 3;
  e.vx = kind === 1 ? 3.6 * dir : 7 * dir;
  e.vy = kind === 1 ? -11 : -6;
  k.fx('robo_nageru', e.x + e.w / 2, e.y + e.h / 2, dir, kind);
};
PUNCH.rmono = (e, k, p) => {
  if (e.st !== 1 || e.dur - e.tm > 34) return 0;
  e.by = p.by;
  crumble(e, k);
  return 1;
};

// ── 投石やぐら ──
registerEnt('ryagura', {
  // 文字は左下。w=4 h=8 hp=3 every=投げる間隔
  make: (d: D) => ({ x: d.x, y: d.y + T - T * (d.h ?? 8), w: T * (d.w ?? 4), h: T * (d.h ?? 8), solid: 1, hp: d.hp ?? 3, tm: (d.every ?? 200) - 90, shk: 0, gochin: 1, m: 0 }),
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (e.shk > 0) e.shk--;
    if (e.m > 0) e.m--;
    if (!r || k.s.sec !== e.sec || r.quiet > 0) return;
    const mine = k.s.e.find((q) => q.t === 'rmono' && !q.gone && q.yg === e.id);
    // 手が空いたら、間をおかずに次を投げる
    if (!mine && e.tm < (d.every ?? 200) - 60 && e.tm > 100) e.tm = (d.every ?? 200) - 60;
    if (++e.tm < (d.every ?? 200) || mine) return;
    e.tm = 0;
    e.m = 24;
    const sx = k.lv.secs[e.sec].x;
    const off = [-3, -2, 2, 3, 4][rndInt(k.s, 5)] * T;
    const tx = clamp(cxOf(r) + off, sx + T * 6, e.x - T * 3.5);
    const q = lob(k, 'iwa', e.x + e.w / 2, e.y - 10, tx, e.y + e.h, d.fly ?? 90, 90);
    q.yg = e.id;
    k.fx('robo_tou', e.x + e.w / 2, e.y);
  },
});
THROWN.ryagura = (e, k, m) => {
  e.hp--;
  e.shk = 20;
  k.fx('robo_hit', m.x + m.w / 2, m.y + m.h / 2, 1, 1);
  k.stop(6);
  if (e.hp <= 0) {
    e.gone = 1;
    e.solid = 0;
    k.fx('robo_kowasu', e.x + e.w / 2, e.y + e.h / 2, 7, e.h);
    yen(k, m.by, 4500000, e.x + e.w / 2, e.y + 60);
    for (const q of k.s.e) if (q.t === 'rmono' && q.yg === e.id && q !== m && q.st === 1) q.gone = 1;
  }
  return true;
};
PUNCH.ryagura = (e) => {
  e.shk = 8;
  return 2;
};
