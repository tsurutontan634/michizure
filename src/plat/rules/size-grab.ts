// 4章 重さの縁の「つかむ」: 持ち上げ・置く・投げる・受け止め・引き上げ・ふんばり・凧・相方の玉。rules/size.ts から呼ばれる。
//
//   持ち上げ   前1タイルか頭の上の ちび。12f。足の高さは88px(天井4タイル必要)。歩きは1.5px/f
//   置く       ↓+B(力まわしが無いうちは B だけで)
//   前投げ     B。溜め8f、横4.6・縦8.5   上投げ  ↑+B。縦11、横は ちび が操る(最大2.4)
//   受け止め   ちび が空中のとき B。両腕を40f。前3タイル(と体の上)×高さ4タイル。空振りで20f動けない(B を押し続けていれば、そのまま ふんばり)
//   引き上げ   棚の端で ↓+B。腕を88px下へ40f。触れた ちび を頭の上へ
//   ふんばり   最長300f。使い切ると60f動けない。3倍の速さで戻る
//   凧         風の部品(mode:'tako')の中で持ち上げると、糸7タイルの凧になる。↑↓で角度。B で放すと右5・下0.8で滑る
//   玉         投球線(sz_sen)の上で ↓+B。7px/f で転がる。A を1回だけ使える(高さ2.4)
import { approach, clamp, dcos, dsin, PI } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import type { Pad } from '../../core/types.ts';
import { T } from '../consts.ts';
import { SIZE_BOX, isFree, setBody } from '../hero.ts';
import { isSolidCode, tileAt } from '../level.ts';
import { getSolids, heroX, heroY, hit, overlap, riding } from '../phys.ts';
import type { Ctx } from '../reg.ts';
import type { Hero } from '../state.ts';
import { SIZE, hasPow, teComing } from './size.ts';
import type { SizeSt } from './size.ts';

export const GRAB = {
  LIFT: 12, HAND: 88, // 持ち上げの長さと、ちび の足の高さ
  WIND: 8, FX: 4.6, FY: 8.5, FC: 0.04, FM: 1.0, // 前投げ
  UY: 11, UC: 0.09, UM: 2.4, // 上投げ
  ARM: 40, ARMX: 3 * T, ARMY: 4 * T, MISS: 20, // 受け止め
  PULL: 40, PULLY: 88, // 引き上げ
  LINE: 7 * T, HANDY: 80, TH0: 8, TH1: 75, // 凧
  BALL: 7, BALLJ: 7.6, BALLG: 0.05, BALLR: 20, // 玉(重力は、ちび の0.30に足して0.35)
};
const mid = (h: Hero): number => h.x + h.w / 2;
const foot = (h: Hero): number => h.y + h.h;

export function flyStart(k: Ctx, i: 0 | 1, vx: number, vy: number, ac = GRAB.FC, mx = GRAB.FM): void {
  const z = k.s.x.size as SizeSt;
  const h = k.s.h[i];
  z.fly[i] = { vx, add: 0, ac, mx, t: 0 };
  h.vx = vx;
  h.vy = vy;
  h.on = 0;
  h.coy = h.buf = 0;
  h.jumped = 0;
  h.grab = 0;
}
/** 持っている手から離す */
export function dropCarry(k: Ctx, vx: number, vy: number): void {
  const z = k.s.x.size as SizeSt;
  if (z.car < 0) return;
  const c = k.s.h[z.car as 0 | 1];
  const h = k.s.h[(1 - z.car) as 0 | 1];
  if (!h.gone && !isFree(k.s, k.lv, h, h)) {
    // 壁に埋まった所で離れたら、持っていた人の体の中へ戻す(そこには必ず入れる)
    h.x = mid(c) - h.w / 2;
    h.y = foot(c) - h.h;
  }
  z.car = -1;
  z.lift = z.wu = z.out = z.wh = 0;
  z.way = '';
  z.kite = null;
  h.on = 0;
  h.air = 0;
  h.coy = h.buf = 0;
  h.vx = vx;
  h.vy = vy;
}
function hold(k: Ctx, z: SizeSt, i: 0 | 1, from: number): void {
  const h = k.s.h[i];
  const o = k.s.h[1 - i];
  z.car = i;
  z.lift = from;
  z.lx = mid(o) - mid(h);
  z.ly = foot(o) - foot(h);
  z.out = z.wh = z.wu = 0;
  z.way = '';
  z.fly[1 - i] = null;
  z.glide[1 - i] = 0;
  z.arm[i] = z.pull[i] = 0;
  z.w[1 - i] = 0;
  z.push = 0;
  h.grab = 0;
  o.grab = 0;
  o.vx = o.vy = 0;
}
const handBox = (h: Hero): { x: number; y: number; w: number; h: number } => ({ x: mid(h) - 9, y: foot(h) - GRAB.HAND - 22, w: 18, h: 22 });

/** 相方との間に壁が無いか */
function clear(k: Ctx, ax: number, ay: number, bx: number, by: number): boolean {
  const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) / 8);
  for (let j = 1; j < n; j++) {
    const x = ax + ((bx - ax) * j) / n;
    const y = ay + ((by - ay) * j) / n;
    if (isSolidCode(tileAt(k.lv, Math.floor(x / T), Math.floor(y / T)))) return false;
    for (const e of getSolids()) if (e.solid === 1 && x > e.x && x < e.x + e.w && y > e.y && y < e.y + e.h) return false;
  }
  return true;
}
/** 棚の端に立っているか(前へ28px以内に足場の切れ目がある) */
function atLedge(k: Ctx, h: Hero): boolean {
  const y = foot(h) + 6;
  const x0 = h.face > 0 ? h.x + h.w : h.x;
  for (let d = 0; d <= 28; d += 7) {
    const x = x0 + h.face * d;
    if (isSolidCode(tileAt(k.lv, Math.floor(x / T), Math.floor((foot(h) - 6) / T)))) return false;
    const c = tileAt(k.lv, Math.floor(x / T), Math.floor(y / T));
    if (!isSolidCode(c) && c !== 2 && !getSolids().some((e) => x > e.x && x < e.x + e.w && y > e.y && y < e.y + e.h)) return true;
  }
  return false;
}
export function armBox(h: Hero): { x: number; y: number; w: number; h: number } {
  return { x: h.face > 0 ? h.x - 8 : h.x - GRAB.ARMX, y: foot(h) - GRAB.ARMY, w: h.w + GRAB.ARMX + 8, h: GRAB.ARMY };
}
export function pullBox(h: Hero): { x: number; y: number; w: number; h: number } {
  return { x: h.face > 0 ? h.x + h.w - 12 : h.x - 40, y: foot(h) - 10, w: 52, h: GRAB.PULLY + 10 };
}

/** B(と、持ち上げられている人の A)。true なら基本の B を行わない */
export function grabControl(i: 0 | 1, h: Hero, p: Pad, k: Ctx, z: SizeSt): boolean {
  const { s, fx } = k;
  const o = (1 - i) as 0 | 1;
  const ot = s.h[o];
  if (z.ball?.who === i) return true;
  if (z.car === o) {
    h.vx = 0;
    if (p.pressed & BTN.A && z.lift >= GRAB.LIFT && !z.kite && !z.wu) {
      fx('sz_mogaku', mid(h), foot(h), i, ++z.out);
      if (z.out >= 3) {
        z.way = 'k';
        z.wu = GRAB.WIND;
      }
    }
    return true;
  }
  if (h.size < 0) {
    if (p.pressed & BTN.B) fx('sz_no', mid(h), h.y, i);
    return true;
  }
  if (h.size === 0) return false;
  const press = (p.pressed & BTN.B) !== 0;
  if (z.miss[i] > 0 || z.tired[i] > 0) {
    h.grab = 0;
    return true;
  }
  const pow = hasPow(s);
  if (z.car === i) {
    if (!press || z.wu > 0 || z.lift < GRAB.LIFT) return true;
    if (z.kite) {
      // 糸を放す
      dropCarry(k, 5, 0.8);
      z.glide[o] = 1;
      fx('sz_hanasu', mid(ot), foot(ot), o);
      return true;
    }
    const line = pow && p.y > 0 ? s.e.find((e) => e.t === 'sz_sen' && !e.off && overlap(h, e)) : null;
    if (line) {
      const dir = (k.def(line).dir ?? 1) as 1 | -1;
      dropCarry(k, dir * GRAB.BALL, 0);
      const r = GRAB.BALLR;
      ot.x = mid(h) + dir * (h.w / 2 + r + 2) - r;
      ot.y = foot(h) - r * 2;
      ot.w = ot.h = r * 2;
      ot.jumped = 0;
      z.ball = { who: o, dir, used: 0, t: 0, n: 0 };
      h.act = 'throw';
      h.actT = 14;
      fx('sz_roll', mid(ot), foot(ot), o);
      return true;
    }
    z.way = !pow || p.y > 0 ? 'k' : p.y < 0 ? 'u' : 'f';
    z.wu = GRAB.WIND;
    if (z.way !== 'k') fx('sz_tame', mid(h), h.y, i);
    return true;
  }
  // 両腕を広げている
  if (z.arm[i] > 0) {
    h.grab = 0;
    const b = armBox(h);
    if (ot.size === -1 && !ot.gone && !ot.on && !z.ball && overlap(ot, b) && clear(k, mid(h), foot(h) - 44, mid(ot), ot.y + 11)) {
      hold(k, z, i, 4);
      s.st.onjin[i]++;
      fx('sz_catch', mid(ot), ot.y + 11, i);
      k.stop(3);
    } else if (--z.arm[i] === 0 && !(p.held & BTN.B)) {
      z.miss[i] = GRAB.MISS;
      fx('sz_miss', mid(h), h.y, i);
    }
    return true;
  }
  if (z.pull[i] > 0) {
    h.grab = 0;
    if (ot.size === -1 && !ot.gone && !z.ball && overlap(ot, pullBox(h))) {
      hold(k, z, i, 0);
      s.st.onjin[i]++;
      fx('sz_hoist', mid(ot), ot.y + 11, i);
      k.stop(3);
    } else z.pull[i]--;
    return true;
  }
  if (press && !z.st[i] && !teComing(s)) {
    const front = { x: h.face > 0 ? h.x + h.w - 8 : h.x - T, y: h.y, w: T + 8, h: h.h + 6 };
    if (ot.size === -1 && !ot.gone && !z.ball && (overlap(ot, front) || (ot.on === 3 && riding(s, o)))) {
      if (isFree(s, k.lv, handBox(h), ot)) {
        hold(k, z, i, 0);
        fx('sz_lift', mid(ot), foot(ot), i);
        return true;
      }
      fx('sz_jam', mid(h), h.y, i);
    } else if (pow && h.on && p.y > 0 && atLedge(k, h)) {
      z.pull[i] = GRAB.PULL;
      fx('sz_arm', mid(h), foot(h), i, 1);
      return true;
    } else if (pow && ot.size === -1 && !ot.on && !ot.gone && !z.ball) {
      z.arm[i] = GRAB.ARM;
      fx('sz_arm', mid(h), h.y, i, 0);
      return true;
    }
  }
  // ふんばる
  if (p.held & BTN.B && h.on && !z.st[i]) {
    if (h.grab !== 2) {
      h.grab = 2;
      h.grabId = h.on === 2 ? h.onId : -1;
      h.vx = 0;
      fx('brace', mid(h), foot(h), i);
    }
    if (++z.br[i] >= SIZE.BRACE) {
      h.grab = 0;
      z.br[i] = 0;
      z.tired[i] = SIZE.TIRED;
      fx('sz_tired', mid(h), h.y, i);
    }
  } else {
    h.grab = 0;
    z.br[i] = Math.max(0, z.br[i] - 3);
  }
  return true;
}

/** 速度を決めた後: 溜めの終わりと、投げられた人の舵 */
export function grabForce(k: Ctx, z: SizeSt): void {
  const { s } = k;
  if (z.car >= 0 && z.wu > 0 && --z.wu === 0) {
    const i = z.car as 0 | 1;
    const o = (1 - i) as 0 | 1;
    const h = s.h[i];
    const way = z.way;
    if (way === 'k') {
      dropCarry(k, 0, 0);
      k.fx('sz_put', mid(s.h[o]), foot(s.h[o]), o);
    } else {
      dropCarry(k, 0, 0);
      if (way === 'u') flyStart(k, o, 0, -GRAB.UY, GRAB.UC, GRAB.UM);
      else flyStart(k, o, h.face * GRAB.FX, -GRAB.FY);
      h.act = 'throw';
      h.actT = 14;
      h.vx = -h.face * (way === 'f' ? 1 : 0);
      k.fx('sz_throw', mid(s.h[o]), foot(s.h[o]), o, way === 'u' ? 1 : 0);
    }
  }
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const f = z.fly[i];
    if (f) {
      if (h.on || h.gone || h.size > 0) z.fly[i] = null;
      else {
        f.t++;
        const x = h.lock > 0 ? 0 : k.pads[i].x;
        f.add = x ? clamp(f.add + x * f.ac, -f.mx, f.mx) : f.vx === 0 ? approach(f.add, 0, 0.03) : f.add;
        h.vx = f.vx + f.add;
        if (x) h.face = x;
      }
    }
    if (z.glide[i]) {
      if (h.on || h.gone || h.size !== -1) z.glide[i] = 0;
      else {
        h.vx = 5;
        h.vy = 0.8;
      }
    }
  }
}

/** 動かした後: 持っている ちび の位置を決める */
export function carryPost(k: Ctx, z: SizeSt): void {
  const { s } = k;
  for (const i of [0, 1] as const) {
    const f = z.fly[i];
    if (f && Math.abs(f.vx + f.add) > 0.4 && s.h[i].vx === 0) f.vx = f.add = 0; // 壁に当たった
    if (z.glide[i] && s.h[i].vx === 0) z.glide[i] = 0;
  }
  if (z.car < 0) return;
  const h = s.h[z.car as 0 | 1];
  const o = s.h[1 - z.car];
  if (h.gone || o.gone || h.size !== 1 || o.size !== -1) {
    dropCarry(k, 0, 0);
    return;
  }
  s.st.katsugi[o.who]++;
  const x0 = mid(h);
  const y0 = foot(h);
  let dx = 0;
  let dy = -GRAB.HAND;
  if (z.kite) {
    const a = (z.kite.th / 180) * PI;
    dx = dcos(a) * z.kite.len;
    dy = -GRAB.HANDY - dsin(a) * z.kite.len + 11;
  } else if (z.lift < GRAB.LIFT) {
    z.lift++;
    const t = z.lift / GRAB.LIFT;
    const q = t * t * (3 - 2 * t);
    dx = z.lx * (1 - q);
    dy = z.ly + (dy - z.ly) * q;
  } else if (z.wu > 0 && z.way === 'k') {
    const t = 1 - (z.wu - 1) / GRAB.WIND;
    const free = (d: number) => isFree(s, k.lv, { x: x0 + d - 9, y: y0 - 22, w: 18, h: 22 }, o);
    const side = h.w / 2 + 11;
    const to = free(h.face * side) ? h.face * side : free(-h.face * side) ? -h.face * side : 0;
    dx = to * Math.min(1, t * 1.6);
    dy = to ? -GRAB.HAND * (1 - t * t) : -GRAB.HAND + (GRAB.HAND - h.h) * t;
  } else if (z.wu > 0) dy += 9 * (z.wu > 3 ? 1 : 0.3); // 投げる前に沈む
  const b = { x: x0 + dx - 9, y: y0 + dy - 22, w: 18, h: 22 };
  if ((z.lift >= GRAB.LIFT || z.kite) && z.way !== 'k' && !isFree(s, k.lv, b, o)) {
    // 鴨居に頭をぶつけて、手から落ちる
    const back = z.kite ? 0 : b.x > o.x ? -1.6 : 1.6;
    dropCarry(k, back, 0);
    k.fx('sz_bonk', mid(o), o.y, o.who);
    return;
  }
  o.x = b.x;
  o.y = b.y;
  o.vx = h.vx;
  o.vy = 0;
  o.on = 3;
  o.onId = -1;
  o.air = 0;
  o.wall = 0;
  if (!z.kite) o.face = h.face;
}

/** 凧の糸。部品 sz_kaze(mode:'tako') が始める */
export function kiteStart(k: Ctx): void {
  const z = k.s.x.size as SizeSt;
  if (z.car < 0 || z.kite || z.lift < GRAB.LIFT || z.wu) return;
  z.kite = { th: 20, len: 10 };
  const o = k.s.h[1 - z.car];
  k.fx('sz_tako', mid(o), o.y, o.who);
}
export function stepKite(k: Ctx, z: SizeSt): void {
  if (!z.kite || z.car < 0) return;
  const p = k.pads[1 - z.car];
  z.kite.th = clamp(z.kite.th - p.y, GRAB.TH0, GRAB.TH1);
  z.kite.len = approach(z.kite.len, GRAB.LINE, 7);
}

export function endBall(k: Ctx, z: SizeSt): void {
  if (!z.ball) return;
  const i = z.ball.who;
  z.ball = null;
  const [w, h] = SIZE_BOX[k.s.h[i].size + 1];
  setBody(k.s, k.lv, i, w, h);
}
export function stepBall(k: Ctx, z: SizeSt): void {
  const b = z.ball;
  if (!b) return;
  const { s, lv } = k;
  const h = s.h[b.who];
  if (h.gone || h.size !== -1) {
    endBall(k, z);
    return;
  }
  b.t++;
  if (!b.used && h.on && k.pads[b.who].pressed & BTN.A) {
    h.vy = -GRAB.BALLJ;
    b.used = 1;
    h.on = 0;
    k.fx('sz_balljump', mid(h), foot(h), b.who);
  }
  h.vx = b.dir * GRAB.BALL;
  h.vy = Math.min(h.vy + GRAB.BALLG, 9);
  const mv = heroX(s, lv, b.who, h.vx, 1);
  const wall = Math.abs(mv) < GRAB.BALL - 0.5 && hit.kind !== 0;
  heroY(s, lv, b.who, h.vy, 1);
  if (hit.kind) {
    if (h.vy > 0) h.on = hit.kind === 2 ? 2 : 1;
    h.onId = hit.kind === 2 && hit.ent ? hit.ent.id : -1;
    h.vy = 0;
  } else h.on = 0;
  h.face = b.dir;
  h.air = 0;
  if (wall || b.t > 300) {
    k.fx('sz_ballend', mid(h), h.y + h.h / 2, b.who);
    endBall(k, z);
    h.vx = -b.dir * 2.5;
    h.vy = -4.5;
    h.on = 0;
  }
}
