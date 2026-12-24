// 2章 縄: 2人は1本の縄で結ばれている。
// B=ふんばる(地面)/壁につかまる  C=引っぱる。縄は角に巻きつく。
import { clamp } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { EPS } from '../consts.ts';
import { TL, cornersIn } from '../level.ts';
import type { Corner, Level } from '../level.ts';
import { heroX, heroY, hit, sweepX, wallAt } from '../phys.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Hero, PlatState, RopeState } from '../state.ts';
import { isDuck, isFree } from '../hero.ts';

export const ROPE_MAX = 176; // 5.5タイル
export const ROPE_MIN = 46;
const REEL = 1.7; // 引っぱり続けたとき、1フレームで縮む長さ
const PAY = 3.2; // 離したとき、戻る長さ
const YANK = 11; // 引いた瞬間に相方へ与える速さ(自分がふんばっているとき)
const YANK_CAP = 14;
const DRAG_CAP = 2.6; // ふんばっていない人が引きずられる速さの上限
const MAX_FIX = 14; // 1フレームで直す長さの上限(瞬間移動に見えないように)

type P = [number, number];
/** 縄の結び目(腰) */
export const tie = (h: Hero): P => [h.x + h.w / 2, h.y + h.h * (h.g === 1 ? 0.56 : 0.44)];
const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;

/** 縄の道のりの長さ */
export function ropeLen(r: RopeState): number {
  let x = r.a[0];
  let y = r.a[1];
  let d = 0;
  for (const w of r.wr) {
    d += dist(x, y, w.x, w.y);
    x = w.x;
    y = w.y;
  }
  return d + dist(x, y, r.b[0], r.b[1]);
}
/** i の側から見て、縄が次に向かう点 */
const nextOf = (r: RopeState, i: 0 | 1): P => {
  const n = r.wr.length;
  if (i === 0) return n ? [r.wr[0].x, r.wr[0].y] : r.b;
  return n ? [r.wr[n - 1].x, r.wr[n - 1].y] : r.a;
};

const buf: Corner[] = [];
/** 片方の端が動いたとき、間に入った角へ巻きつける */
function sweepEnd(lv: Level, r: RopeState, end: 0 | 1, to: P): void {
  let from = end === 0 ? r.a : r.b;
  let p = nextOf(r, end);
  for (let it = 0; it < 6; it++) {
    const cr = cross(from[0] - p[0], from[1] - p[1], to[0] - p[0], to[1] - p[1]);
    if (Math.abs(cr) < 1e-6) break;
    const sg = cr > 0 ? 1 : -1;
    cornersIn(lv, Math.min(p[0], from[0], to[0]), Math.min(p[1], from[1], to[1]), Math.max(p[0], from[0], to[0]), Math.max(p[1], from[1], to[1]), buf);
    let best: Corner | null = null;
    let bs = 2;
    let bd = 0;
    const lf = dist(from[0], from[1], p[0], p[1]);
    for (const c of buf) {
      const cx = c.x - p[0];
      const cy = c.y - p[1];
      const dc = Math.sqrt(cx * cx + cy * cy);
      if (dc < 1) continue;
      const c1 = cross(from[0] - p[0], from[1] - p[1], cx, cy) * sg;
      if (c1 < -1e-6) continue;
      if (cross(cx, cy, to[0] - p[0], to[1] - p[1]) * sg <= 1e-6) continue;
      if (cross(to[0] - from[0], to[1] - from[1], c.x - from[0], c.y - from[1]) * sg <= 0) continue;
      // 角の中身が、曲がりの内側にあるときだけ引っかかる
      const ox = to[0] - c.x;
      const oy = to[1] - c.y;
      const dd = Math.sqrt(ox * ox + oy * oy);
      if (dd < 0.5) continue;
      if (c.qx * (ox / dd - cx / dc) + c.qy * (oy / dd - cy / dc) <= 0) continue;
      const sn = c1 / (dc * (lf || 1));
      if (sn < bs - 1e-7 || (Math.abs(sn - bs) <= 1e-7 && dc > bd)) {
        best = c;
        bs = sn;
        bd = dc;
      }
    }
    if (!best) break;
    if (r.wr.length >= 24) break;
    const turn: 1 | -1 = cross(best.x - p[0], best.y - p[1], to[0] - best.x, to[1] - best.y) > 0 ? 1 : -1;
    if (end === 0) r.wr.unshift({ x: best.x, y: best.y, s: (-turn) as 1 | -1 });
    else r.wr.push({ x: best.x, y: best.y, s: turn });
    // 角に触れた瞬間の端の位置から、残りを続ける
    const den = cross(best.x - p[0], best.y - p[1], to[0] - from[0], to[1] - from[1]);
    const t = Math.abs(den) < 1e-9 ? 0 : clamp(-cross(best.x - p[0], best.y - p[1], from[0] - p[0], from[1] - p[1]) / den, 0, 1);
    from = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    p = [best.x, best.y];
  }
  if (end === 0) r.a = to;
  else r.b = to;
}
/** 曲がりがほどけた角を外す */
function unwrap(r: RopeState): void {
  for (let it = 0; it < 24 && r.wr.length; it++) {
    const c = r.wr[0];
    const n = r.wr[1];
    const bx = n ? n.x : r.b[0];
    const by = n ? n.y : r.b[1];
    if (cross(c.x - r.a[0], c.y - r.a[1], bx - c.x, by - c.y) * c.s <= 0) {
      r.wr.shift();
      continue;
    }
    const m = r.wr.length;
    const d = r.wr[m - 1];
    const q = r.wr[m - 2];
    const ax = q ? q.x : r.a[0];
    const ay = q ? q.y : r.a[1];
    if (cross(d.x - ax, d.y - ay, r.b[0] - d.x, r.b[1] - d.y) * d.s <= 0) {
      r.wr.pop();
      continue;
    }
    break;
  }
}
function sync(s: PlatState, lv: Level, r: RopeState): void {
  sweepEnd(lv, r, 0, tie(s.h[0]));
  sweepEnd(lv, r, 1, tie(s.h[1]));
  unwrap(r);
}

export function newRope(s: PlatState, len = ROPE_MAX): RopeState {
  return { L: len, max: len, wr: [], a: tie(s.h[0]), b: tie(s.h[1]), tight: 0, pull: [0, 0] };
}

/** 壁につかまれるか。同じ壁を1人でよじ登れないように、跳んだ後は前より低い所か、別の壁か、縄で引かれた後だけ */
function canCling(s: PlatState, lv: Level, h: Hero): boolean {
  if (!h.wall) return false;
  if (h.clS === h.wall && (h.y - h.clY) * h.g < -2) return false;
  sweepX(s, lv, h, h.wall * 2);
  if (hit.kind === 1) return hit.tile !== TL.SLICK && hit.tile !== TL.ICE;
  return hit.kind === 2 && !!hit.ent && !hit.ent.slick;
}

/** B: 地面ではふんばり、空中では壁につかまる(縄の章と、壁つかまりを使う章で共用) */
export function clingB(i: 0 | 1, h: Hero, held: boolean, k: Ctx): void {
  const { s, lv, fx } = k;
  if (h.on) {
    h.clS = 0;
  }
  if (h.grab === 2) {
    if (!held || !h.on) h.grab = 0;
    return;
  }
  if (h.grab === 1) {
    if (!held || !wallAt(s, lv, h, (h.wall || h.face) as 1 | -1)) {
      h.grab = 0;
      h.clS = h.wall;
      h.clY = h.y;
    }
    return;
  }
  if (!held || h.grab) return;
  if (h.on) {
    if (isDuck(h)) return;
    h.grab = 2;
    h.grabId = h.on === 2 ? h.onId : -1;
    h.vx = 0;
    fx('brace', h.x + h.w / 2, h.g === 1 ? h.y + h.h : h.y, i);
    return;
  }
  // 壁まで少し離れていても吸いつく
  if (!h.wall) {
    const dir = (Math.abs(h.vx) > 0.5 ? (h.vx > 0 ? 1 : -1) : h.face) as 1 | -1;
    const m = sweepX(s, lv, h, dir * 5);
    if (hit.kind === 1 || hit.kind === 2) {
      h.x += m;
      h.wall = dir;
    }
  }
  if (canCling(s, lv, h)) {
    h.grab = 1;
    h.grabId = hit.kind === 2 && hit.ent ? hit.ent.id : -1;
    h.vx = 0;
    h.vy = 0;
    h.face = h.wall as 1 | -1;
    fx('grab', h.x + (h.wall > 0 ? h.w : 0), h.y + 12, i);
  }
}

registerRule('rope', {
  start(k) {
    const o = k.s.rules.rope as any;
    k.s.rope = newRope(k.s, o && typeof o === 'object' && o.len ? o.len : ROPE_MAX);
  },
  control(i, h, p, k) {
    const { s, fx } = k;
    const r = s.rope;
    clingB(i, h, (p.held & BTN.B) !== 0, k);
    if (!r) return true;
    if (r.pull[i] > 0) r.pull[i]--;
    if (p.pressed & BTN.C && h.cd === 0) yank(i, k, r);
    if (p.held & BTN.C) {
      const D = ropeLen(r);
      r.L = Math.max(ROPE_MIN, Math.min(r.L, Math.max(r.L - REEL, D - 4)));
      if (s.f % 9 === 0 && D > r.L - 2 && r.L > ROPE_MIN + 2) fx('rope_creak', h.x + h.w / 2, h.y, i);
    }
    return true;
  },
  force(k) {
    const { s, pads } = k;
    const r = s.rope;
    if (!r) return;
    if (!((pads[0].held | pads[1].held) & BTN.C)) r.L = Math.min(r.max, r.L + PAY);
    // ぶら下がっている人は、空中の効きを弱めて振り子らしくする
    for (let i = 0; i < 2; i++) {
      const h = s.h[i];
      if (h.on || h.grab || r.tight < 0.98) continue;
      const nx = nextOf(r, i as 0 | 1);
      if (nx[1] < tie(h)[1] - 20) h.vx -= pads[i].x * 0.14;
    }
  },
  post(k) {
    const { s, lv, fx } = k;
    const r = s.rope;
    if (!r) return;
    sync(s, lv, r);
    const was = r.tight;
    let jolt = 0;
    let budget = MAX_FIX;
    let D = ropeLen(r);
    for (let it = 0; it < 5; it++) {
      D = ropeLen(r);
      const err = Math.min(D - r.L, budget);
      if (err <= 0.01) break;
      const h0 = s.h[0];
      const h1 = s.h[1];
      let w0 = h0.grab ? 0 : 1;
      let w1 = h1.grab ? 0 : 1;
      if (!w0 && !w1) {
        // 2人とも固定。動く床に引き離されたら、床の上の人から手が離れる
        if (D - r.L > 10) {
          const m0 = h0.grabId >= 0;
          const m1 = h1.grabId >= 0;
          if (m0 || !m1) h0.grab = 0;
          if (m1 || !m0) h1.grab = 0;
        }
        break;
      }
      const n0 = nextOf(r, 0);
      const n1 = nextOf(r, 1);
      const u0 = unit(r.a, n0);
      const u1 = unit(r.b, n1);
      // 速度: 縄が伸びる向きの成分を打ち消す
      const away = -(h0.vx * u0[0] + h0.vy * u0[1]) * w0 - (h1.vx * u1[0] + h1.vy * u1[1]) * w1;
      if (away > 0) {
        if (it === 0) jolt = away;
        const l = away / (w0 + w1);
        if (w0) push(h0, u0, l);
        if (w1) push(h1, u1, l);
        // ふんばっていない人は、引きずられる速さに上限がある(相方の落下はその分ゆっくりになる)
        capDrag(h0, u0, h1, u1, w1);
        capDrag(h1, u1, h0, u0, w0);
      }
      // 位置
      let e0 = (err * w0) / (w0 + w1);
      let e1 = (err * w1) / (w0 + w1);
      if (w0 && w1) {
        if (h0.on && !h1.on && e0 > DRAG_CAP) {
          e1 += e0 - DRAG_CAP;
          e0 = DRAG_CAP;
        } else if (h1.on && !h0.on && e1 > DRAG_CAP) {
          e0 += e1 - DRAG_CAP;
          e1 = DRAG_CAP;
        }
      }
      const m0 = e0 ? drag(k, 0, u0, e0) : 0;
      const m1 = e1 ? drag(k, 1, u1, e1) : 0;
      budget -= err;
      sync(s, lv, r);
      if (m0 + m1 < 0.02) break;
    }
    D = ropeLen(r);
    r.tight = clamp(D / Math.max(1, r.L), 0, 1);
    if (r.tight > 0.985) {
      for (let i = 0; i < 2; i++) {
        const h = s.h[i];
        const o = s.h[1 - i];
        h.clS = 0; // 縄で引かれたら、また壁につかまれる
        if (h.on && !h.grab && !(o.on && Math.abs(o.vx) < 0.3)) h.slip = 1;
      }
      if (was < 0.97 && jolt > 3) fx('rope_tight', (r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2, clamp(jolt / 10, 0, 1));
    }
  },
});

const unit = (a: P, b: P): P => {
  const d = dist(a[0], a[1], b[0], b[1]);
  return d < 0.01 ? [0, 0] : [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
function push(h: Hero, u: P, l: number): void {
  h.vx += u[0] * l;
  h.vy += u[1] * l;
}
function capDrag(h: Hero, u: P, o: Hero, uo: P, wo: number): void {
  if (h.grab || !h.on || o.on || !wo) return;
  const v = h.vx * u[0] + h.vy * u[1];
  if (v <= DRAG_CAP) return;
  const e = v - DRAG_CAP;
  push(h, u, -e);
  push(o, uo, e);
}
/** 縄の向きへ d だけ引き寄せる。動いた量を返す。段差の縁では乗り越えを助ける */
function drag(k: Ctx, i: 0 | 1, u: P, d: number): number {
  const { s, lv } = k;
  const h = s.h[i];
  const x0 = h.x;
  const y0 = h.y;
  const dx = u[0] * d;
  const dy = u[1] * d;
  // 地面の人を真下へは引けない。縦を先に動かすと縁に引っかかりにくい
  if (Math.abs(dy) > 0.001 && !(h.on && dy * h.g > 0)) heroY(s, lv, i, dy, 0);
  const mx = Math.abs(dx) > 0.001 ? heroX(s, lv, i, dx, 1 | 2) : 0;
  if (!h.on && Math.abs(mx) < Math.abs(dx) * 0.5 && Math.abs(u[0]) > 0.35 && u[1] * h.g < 0.5) mantle(s, lv, i, u[0] > 0 ? 1 : -1);
  return Math.abs(h.x - x0) + Math.abs(h.y - y0);
}
/** 足場の縁まで引き上げられたら、よじ登らせる */
function mantle(s: PlatState, lv: Level, i: 0 | 1, dir: 1 | -1): void {
  const h = s.h[i];
  const x0 = h.x;
  const y0 = h.y;
  for (let up = 2; up <= h.h * 0.95; up += 2) {
    h.y = y0 - h.g * up;
    if (!isFree(s, lv, h, h)) break;
    h.x = x0 + dir * 4;
    const ok = isFree(s, lv, h, h);
    h.x = x0;
    if (ok) {
      h.y = y0;
      const m = heroY(s, lv, i, -h.g * Math.min(3.4, up), 1);
      if (up <= 3.4 && Math.abs(m) >= up - EPS) heroX(s, lv, i, dir * 2, 1 | 2);
      if (h.vy * h.g > -1.5) h.vy = -h.g * 1.5;
      return;
    }
  }
  h.x = x0;
  h.y = y0;
}

/** 引いた瞬間の一発。自分が固定されていれば相方が飛んでくる */
function yank(i: 0 | 1, k: Ctx, r: RopeState): void {
  const { s, fx } = k;
  const o = (1 - i) as 0 | 1;
  const h = s.h[i];
  const q = s.h[o];
  if (h.grab && q.grab) {
    fx('rope_tight', h.x + h.w / 2, h.y + h.h / 2, 0.4);
    h.cd = 16;
    return;
  }
  h.cd = 30;
  r.pull[i] = 14;
  s.st.power[i]++;
  r.L = Math.max(ROPE_MIN, Math.min(r.L, ropeLen(r)));
  const uh = unit(tie(h), nextOf(r, i));
  const uq = unit(tie(q), nextOf(r, o));
  const kick = (b: Hero, u: P, v: number) => {
    if (b.grab || v <= 0) return;
    const now = b.vx * u[0] + b.vy * u[1];
    const add = clamp(Math.max(now, 0) * 0.6 + v, 0, YANK_CAP) - now;
    if (add <= 0) return;
    push(b, u, add);
    if (b.vy * b.g < -2) {
      b.on = 0;
      b.coy = 0;
      b.jumped = 0;
    }
    b.clS = 0;
  };
  if (h.grab) kick(q, uq, YANK);
  else if (q.grab) kick(h, uh, YANK * 0.72);
  else if (h.on) {
    kick(q, uq, YANK * 0.66);
    kick(h, uh, YANK * 0.33);
  } else {
    kick(q, uq, YANK * 0.52);
    kick(h, uh, YANK * 0.52);
  }
  if (!q.grab) q.pushT = 40; // 引っぱられてすぐ落ちたら、引いた側のせい
  fx('rope_yank', h.x + h.w / 2, h.y + h.h / 2, i);
}
