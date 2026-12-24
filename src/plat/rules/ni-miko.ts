// 7章 神輿。2人の端の高さの差で棒が傾き、像(28x36)が低い方へすべる。真ん中から48pxで落ちて2人ともやられる。
//
// 値(Miko): on 担いでいる / l 左の人の番号 / s 像のずれ(px。右が正) / vs すべる速さ / d 左右の端の高さの差(右が高いと正)
//   up 差し上げ0〜32 / st 腕の力0〜120 / lk しびれの残り(以上は人の番号ごと) / x y 像の足元の中央 / tama 1=尺玉 fuse 尺玉の導火線
//   k すべりの倍率(風の部品が毎フレーム 0.5 にする)
import { approach, clamp } from '../../core/dmath.ts';
import type { Pad } from '../../core/types.ts';
import { T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import { heroX, overlap } from '../phys.ts';
import { isDuck, isFree } from '../hero.ts';
import type { Ctx, Mul } from '../reg.ts';
import type { Hero, PlatState } from '../state.ts';
import { takeGu } from '../ents/base.ts';
import type { Ni } from './ni.ts';

export const MIKO = {
  POLE: 128, LO: 112, HI: 144, HAND: 34, HAND_DUCK: 20, W: 28, H: 36, UP: 32, UP_V: 4, ARM: 120, NUMB: 60,
  RUN: 2.2, RUN_UP: 1.6, RUN_DUCK: 1.4, JUMP: 0.82, COYOTE: 10, DEAD: 12, K: 0.0003, FR: 0.03, BACK: 0.1, EDGE: 48, TAMA: 720,
} as const;
export interface Miko {
  on: 0 | 1;
  l: 0 | 1;
  s: number;
  vs: number;
  d: number;
  x: number;
  y: number;
  tama: 0 | 1;
  fuse: number;
  up: [number, number];
  st: [number, number];
  lk: [number, number];
  /** 引きずられる前の、本人の速さ と、動かす前に決めた速さ */
  want: [number, number];
  dx: [number, number];
  ease: number; // 担いだ直後。距離をゆっくり合わせる
  ht: number; // 像が天井に引っかかっている残り
  hb: 0 | 1 | 2; // それはだれのせいか
  k: number;
  tug: [number, number]; // 引きずられている(絵のため)
}
export function newMiko(k: Ctx, old: Miko | null): Miko {
  const opt = k.lv.secs[k.s.sec]?.opt ?? {};
  const dir = opt.dir ?? 1;
  const front: 0 | 1 = opt.front ?? 1;
  const l = old ? old.l : dir > 0 ? ((1 - front) as 0 | 1) : front;
  return {
    on: 0, l, s: 0, vs: 0, d: 0, x: 0, y: 0, tama: k.s.rules.ni?.tama ? 1 : 0, fuse: MIKO.TAMA, up: [0, 0], st: [MIKO.ARM, MIKO.ARM], lk: [0, 0],
    want: [0, 0], dx: [0, 0], ease: 0, ht: 0, hb: 2, k: 1, tug: [0, 0],
  };
}
/** 手の高さ(px。上が小さい) */
export const handY = (h: Hero, m: Miko): number => h.y + h.h - (isDuck(h) ? MIKO.HAND_DUCK : MIKO.HAND) - m.up[h.who];
function place(s: PlatState, m: Miko): void {
  const a = s.h[m.l];
  const b = s.h[1 - m.l];
  const ax = a.x + a.w / 2;
  const bx = b.x + b.w / 2;
  m.x = (ax + bx) / 2 + m.s;
  const u = bx > ax ? (m.x - ax) / (bx - ax) : 0.5;
  const ya = handY(a, m);
  m.y = ya + (handY(b, m) - ya) * u - 4;
  m.d = ya - handY(b, m);
}
/** 足元の中央 x の、いちばん近い地面の高さ(px)。y から探す */
function floorAt(k: Ctx, x: number, y: number): number {
  const c = Math.floor(x / T);
  let r = Math.floor((y - 1) / T);
  while (r > 0 && isSolidCode(tileAt(k.lv, c, r))) r--;
  while (r < k.lv.H && !tileAt(k.lv, c, r + 1)) r++;
  return (r + 1) * T;
}
/** 担ぐ。snap=true なら2人を灯籠の所へ4タイル離して並べる(開始とやり直し) */
export function takeUp(k: Ctx, m: Miko, snap: boolean): void {
  const { s, lv } = k;
  m.on = 1;
  m.s = m.vs = 0;
  m.ease = snap ? 0 : 50;
  if (snap) {
    const sec = lv.secs[s.sec];
    const mid = (s.x.ni as Ni).mid;
    const dir = mid ? mid.dir : sec.opt?.dir ?? 1;
    const cx = mid ? mid.x : (sec.spawn[0].x + sec.spawn[1].x) / 2;
    const y = mid ? mid.y - 40 : sec.spawn[0].y;
    let xl = dir > 0 ? cx - 12 : cx + 12 - MIKO.POLE;
    xl = clamp(xl, sec.x + 16, sec.x + sec.w - MIKO.POLE - 16);
    for (const q of [0, 1]) {
      const h = s.h[q ? 1 - m.l : m.l];
      const x = xl + q * MIKO.POLE;
      h.x = x - h.w / 2;
      h.y = floorAt(k, x, y) - h.h;
      h.face = dir;
    }
  } else m.l = s.h[0].x <= s.h[1].x ? 0 : 1;
  place(s, m);
}
export function centerMiko(m: Miko): void {
  m.s = 0;
  m.vs = 0;
  m.st = [MIKO.ARM, MIKO.ARM];
  m.lk = [0, 0];
  m.fuse = MIKO.TAMA;
}

export function mikoControl(i: 0 | 1, h: Hero, _p: Pad, k: Ctx, m: Miko): void {
  if (h.on) h.coy = MIKO.COYOTE;
  const raw = (k.s.x.ni as Ni).raw[i];
  const can = raw.b && m.st[i] > 0 && m.lk[i] === 0 && h.on !== 0 && !isDuck(h) && raw.y !== 1;
  if (can) {
    if (m.up[i] === 0) k.fx('ni_age', h.x + h.w / 2, h.y, i);
    m.up[i] = Math.min(MIKO.UP, m.up[i] + MIKO.UP_V);
    if (--m.st[i] === 0) {
      m.lk[i] = MIKO.NUMB;
      k.s.st.ude[i]++;
      k.fx('ni_shibire', h.x + h.w / 2, h.y, i);
    } else if (m.st[i] < 40 && m.st[i] % 10 === 0) k.fx('ni_purupuru', h.x + h.w / 2, h.y, i);
  } else {
    m.up[i] = Math.max(0, m.up[i] - MIKO.UP_V);
    if (m.lk[i] > 0) m.lk[i]--;
    else m.st[i] = Math.min(MIKO.ARM, m.st[i] + 2);
  }
}
export function mikoMul(i: 0 | 1, h: Hero, m: Miko): Mul {
  return { run: (m.up[i] > 0 && h.on ? MIKO.RUN_UP : MIKO.RUN) / 3.3, jump: MIKO.JUMP };
}
export function mikoJump(i: 0 | 1, h: Hero, n: Ni): void {
  const x = n.raw[i].x;
  if (x && n.m!.up[i] > 0) h.vx = x * MIKO.RUN;
}

/** 動かす前: 2人の速さをそろえる。宙にいる人が優先で、地上の人が引きずられる */
export function forceMiko(k: Ctx, n: Ni): void {
  const { s } = k;
  const m = n.m!;
  const L = m.l;
  const R = (1 - m.l) as 0 | 1;
  const a = s.h[L];
  const b = s.h[R];
  for (const h of s.h) if (isDuck(h) && h.on) h.vx = n.raw[h.who].x * MIKO.RUN_DUCK;
  let va = a.vx;
  let vb = b.vx;
  m.want = [s.h[0].vx, s.h[1].vx];
  m.tug = [0, 0];
  const gap = b.x - a.x;
  if (m.ease > 0) {
    // 担いだ直後は、ゆっくり4タイルにそろう
    m.ease--;
    const e = clamp((MIKO.POLE - gap) / 2, -2, 2);
    if (gap < MIKO.LO || gap > MIKO.HI) {
      va = -e;
      vb = e;
    }
  } else {
    let d = gap + vb - va;
    const ga = a.on !== 0;
    const gb = b.on !== 0;
    if (d > MIKO.HI && ga !== gb) {
      const ex = d - MIKO.HI;
      const g = ga ? L : R;
      if (ga) va += ex;
      else vb -= ex;
      m.tug[g] = 1;
      s.h[g].pushT = 40; // 引きずられて落ちたら、先に跳んだ人のせい
      if (ex > 1 && s.f % 6 === 0) k.fx('ni_zuru', s.h[g].x + 13, s.h[g].y + s.h[g].h, g);
      d = MIKO.HI;
    }
    if (d > MIKO.HI) {
      const ex = d - MIKO.HI;
      if (vb > 0 && vb >= -va) vb -= Math.min(ex, vb);
      else va += Math.min(ex, Math.max(0, -va));
    }
    if (d < MIKO.LO) {
      const ex = MIKO.LO - d;
      if (va > 0) va -= Math.min(ex, va);
      else if (vb < 0) vb += Math.min(ex, -vb);
    }
  }
  a.vx = va;
  b.vx = vb;
  m.dx = [s.h[0].vx, s.h[1].vx];
}

export function stepMiko(k: Ctx, n: Ni): void {
  const { s, lv } = k;
  const m = n.m!;
  const L = m.l;
  const R = (1 - m.l) as 0 | 1;
  const a = s.h[L];
  const b = s.h[R];
  // 壁に当たっていなければ、本人の速さに戻す
  for (const i of [0, 1] as const) if (s.h[i].vx === m.dx[i]) s.h[i].vx = m.want[i];
  // 壁や動く床で、はみ出した分を直す
  if (m.ease === 0) {
    const gap = b.x - a.x;
    const ex = gap > MIKO.HI ? gap - MIKO.HI : gap < MIKO.LO ? gap - MIKO.LO : 0;
    if (ex) {
      const airA = !a.on && b.on;
      const p = airA ? R : L;
      const q = airA ? L : R;
      const sg = (i: 0 | 1): number => (i === L ? 1 : -1);
      const mv = Math.abs(heroX(s, lv, p, sg(p) * ex, 1));
      const rest = Math.abs(ex) - mv;
      if (rest > 0.01) heroX(s, lv, q, sg(q) * Math.sign(ex) * rest, 1);
    }
  }
  const px = m.x - m.s;
  place(s, m);
  // すべり
  if (Math.abs(m.d) > MIKO.DEAD) m.vs -= Math.sign(m.d) * (Math.abs(m.d) - MIKO.DEAD) * MIKO.K * m.k;
  else {
    m.vs = approach(m.vs, 0, MIKO.FR);
    if (m.vs === 0 && a.on && b.on) m.s = approach(m.s, 0, MIKO.BACK);
  }
  m.k = 1;
  m.s += m.vs;
  place(s, m);
  // 鴨居や壁に引っかかる: 像はその場に残り、棒だけが先へ進む
  if (m.ht > 0) m.ht--;
  const box = { x: m.x - MIKO.W / 2, y: m.y - MIKO.H, w: MIKO.W, h: MIKO.H };
  if (!isFree(s, lv, box)) {
    m.s -= m.x - m.s - px;
    m.vs = 0;
    if (m.ht === 0) k.fx('ni_gatsu', m.x, m.y - MIKO.H);
    m.ht = 30;
    const da = isDuck(a);
    const db = isDuck(b);
    m.hb = da !== db ? (da ? R : L) : 2;
    place(s, m);
  }
  if (Math.abs(m.s) > 22 && s.f % 14 === 0) k.fx('ni_gishi', m.x, m.y, Math.abs(m.s));
  // 具は像だけが取れる
  const grab = { x: m.x - MIKO.W / 2, y: m.y - MIKO.H, w: MIKO.W, h: MIKO.H };
  for (const e of s.e) if (e.t === 'gu' && !e.gone && !e.off && !e.lock && overlap(e, grab)) takeGu(e, m.d >= 0 ? R : L, k);
  if (m.tama) {
    m.fuse--;
    if (m.fuse <= 90 && m.fuse > 0 && m.fuse % (m.fuse > 45 ? 15 : 8) === 0) k.fx('ni_chichi', m.x, m.y - 30, m.fuse);
    if (m.fuse <= 0) {
      dropMiko(k, m, 2, 'boom');
      return;
    }
  }
  if (Math.abs(m.s) > MIKO.EDGE) {
    const low = m.s > 0 ? R : L;
    dropMiko(k, m, m.ht > 0 && m.hb < 2 ? m.hb : low, 'zo');
  }
}
/** 像を落とした(尺玉なら爆発)。2人ともやられる */
export function dropMiko(k: Ctx, m: Miko, by: 0 | 1 | 2, why: 'zo' | 'boom'): void {
  if (why === 'boom' || m.tama) k.fx('ni_dokan', m.x, m.y - 18, by);
  else k.fx('ni_zo_ochi', m.x, m.y, m.s > 0 ? 1 : -1);
  k.kill(by === 2 ? 0 : by, why, by);
}
