// 4章 重さの縁: 2人の重さは、合わせていつも6。片方が太れば、もう片方はその分しぼむ。
//
// ■ 遊ぶ人から見た力
//   体格は h.size。-1=ちび 0=なみ 1=でか。始まりと、やり直しは、なみ・なみ(区画の opt.size で変えられる)
//   C … 相方の重さを1段もらう。押してから8f後に、相方が1段しぼみ、自分が1段太る。でか が押しても「満腹」
//       次に効くまで20f(2人共通)。待ちの間に押した分は1回だけ覚えておく(ちび が C を2回たたけば、36f後に でか)
//       予告の8fの間に相方も押すと「ガチン」と相殺。膨らむ場所が無ければ「ぎゅうぎゅう」で、どちらも変わらない
//   A … ちび は高く跳ぶ(4.3タイル)。なみ は3.3。でか は跳べず「どすん」と踏む
//   B … でか だけの動作。ちび が前か頭の上にいれば持ち上げる / 持っていて B で足元に置く / どれでもなければ ふんばる
//       「力まわし」(rules: { size: { pow: 1 } })をもらうと、投げる・受け止める・引き上げる が加わる(size-grab.ts)
//       なみ の B は基本の動作(箱と鍵を持つ、ふんばる)。ちび の B は何も起きない
//   持ち上げられた ちび … 跳べない。A を3回で足元へ降りる。C で太ると手からこぼれる
//   でか を頭に乗せた人 … つぶれて、跳べず、ほとんど歩けない
//
// ■ ステージの rules での書き方
//   rules: { size: true }            4-1・4-2(持ち上げて運ぶだけ)
//   rules: { size: { pow: 1 } }      力まわし。4-3 から
//   区画の opt: { size: [1, -1] }    やり直したときの体格 [ミチ, ヅレ]
//   区画の opt: { teach: 1 }         頭の上に、いま押してほしいキーを出す(最初の区画だけ)
//
// ■ ほかのファイルから使える物(章の部品 ents/size*.ts が使う)
//   sizeOf_(s)              この縁の状態(SizeSt)。無ければ null
//   isBig(h) isTiny(h)
//   thudIn(s, box)          直前のフレームに、箱の上で「どすん」か大きな着地をした でか の番号。無ければ -1
//   quakeAt(s, x, y, r)     直前のフレームの「どすん」(2以上は高い所からの着地)が、(x,y) から左右 r px 以内にあれば強さを返す
//   guarding(s, i)          でか がふんばっている(か、両腕を広げている)
//   bigOn(s, e)             部品 e(固い、または上から乗れる)の上に立っている でか の番号。無ければ -1
//   carriedBy(s, i)         i を持ち上げている人。無ければ -1
//   dropCarry(k, vx, vy)    持っている手から離す
//   flyStart(k, i, vx, vy)  i を飛ばす。空中の舵が弱い(投げられたのと同じ)状態になる
//   setSizes(k, a, b)       体格を無理やり決める(演出用)
//   windOn(s, i, …)         風が当たったことを知らせる(ents/size-kaze.ts から)
//
// ■ 注意
//   ・この章では、なみ と でか はしゃがまない(高さ1の穴を、なみ がはって抜けるのを防ぐ)
//   ・でか は、矢・いが栗・とげ兜・ふつうの敵にやられない(敵は触れるだけで倒す)。岩・ノコ・火・奈落はやられる
//   ・取られて縮んだ直後40f以内にやられたら、取った人のせいになる
//   ・足した統計: st.tori 取った回数 / st.omosi でか でいたf / st.katsugi 持ち上げられていたf / st.kobosu 手からこぼれた回数
//               st.oyagame 親亀ロケット / st.gachin 相殺(2人とも同じ数)
import { approach } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';

import { T } from '../consts.ts';
import { SIZE_BOX, setBody } from '../hero.ts';
import { ENTS, registerRule } from '../reg.ts';
import type { Ctx, Mul } from '../reg.ts';
import { heroX, heroY, overlap, riding, sweepY } from '../phys.ts';
import type { Ent, Hero, PlatState } from '../state.ts';
import { carryPost, dropCarry, endBall, grabControl, grabForce, stepBall, stepKite } from './size-grab.ts';

export { dropCarry, flyStart, kiteStart } from './size-grab.ts';

/** 手触り。ここを変えたら、章の全ステージの検査をやり直すこと */
export const SIZE = {
  PRE: 8, // C を押してから効くまで
  CD: 20, // 次に効くまで
  STOMP: 20, // どすん1回の長さ
  HOP: 3, // どすんで浮く速さ(高さ約8px)
  PUSH: 6, // 膨らんだ体が相方を押し出す速さ
  PUSH_MAX: 30, // その合計
  BRACE: 300, // ふんばれる長さ
  TIRED: 60, // 力尽きたあと動けない長さ
};
/** 体格ごとの、走る速さ・跳ぶ速さ・重力・落下上限(基本の動きに対する倍率) */
const BODY: Mul[] = [
  { run: 3.0 / 3.3, jump: 0.92, gu: 0.3 / 0.46, gd: 0.3 / 0.58, cap: 6 },
  {},
  { run: 2.0 / 3.3, jump: 0, gu: 0.55 / 0.46, gd: 0.55 / 0.58, cap: 14 },
];

export interface Fly { vx: number; add: number; ac: number; mx: number; t: number }
export interface Ball { who: 0 | 1; dir: 1 | -1; used: 0 | 1; t: number; n: number }
export interface SizeSt {
  pre: number; // 予告の残り
  by: 0 | 1; // 予告を出した人
  cd: number;
  q: [number, number]; // 覚えている C
  ch: [number, number]; // 体格が変わってからのf(99で止まる)
  dr: [number, number]; // 最後に変わった向き 1=太った -1=縮んだ
  clash: number; // ガチンの演出の残り
  full: [number, number]; // 満腹の演出の残り
  jam: [number, number]; // ぎゅうぎゅうの演出の残り
  st: [number, number]; // どすんの残り
  thud: [number, number]; // このf に踏んだ 1=どすん 2以上=高い所からの着地(落ちたタイル数)
  fallY: [number, number]; // 空中で最も高かった足の位置
  vy: [number, number]; // 動かす前の縦の速さ
  sq: [number, number]; // でか の下敷き
  push: number; // 押し出しの残り(px)
  pushI: number;
  br: [number, number]; // ふんばり続けた長さ
  tired: [number, number];
  car: -1 | 0 | 1; // 持ち上げている人
  lift: number; // 持ち上げの進み 0〜12
  lx: number; // 持ち上げはじめの、相対位置
  ly: number;
  wu: number; // 投げの溜めの残り
  way: 'f' | 'u' | 'k' | '';
  out: number; // もがいた回数
  fly: [Fly | null, Fly | null];
  arm: [number, number]; // 両腕を広げている残り
  miss: [number, number]; // 空振りで固まっている残り
  pull: [number, number]; // 腕を下へ伸ばしている残り
  w: [number, number]; // 風に流されている速さ(横)
  wd: [number, number]; // 風が止んだあと、流れが収まる速さ
  wh: number; // 手の中で風に当たり続けた長さ
  blow: [number, number]; // このfに風が当たった向き
  vis: [number, number]; // 絵のための、風に当たっている向き(2=でか の陰に隠れている)
  shel: [number, number]; // でか の陰に隠れている
  kite: { th: number; len: number } | null;
  glide: [number, number]; // 糸を放されて滑っている
  ball: Ball | null;
}
const Z = (): [number, number] => [0, 0];
const fresh = (): SizeSt => ({
  pre: 0, by: 0, cd: 0, q: Z(), ch: [99, 99], dr: Z(), clash: 0, full: Z(), jam: Z(), st: Z(), thud: Z(), fallY: [1e9, 1e9], vy: Z(), sq: Z(), push: 0, pushI: 0,
  br: Z(), tired: Z(), car: -1, lift: 0, lx: 0, ly: 0, wu: 0, way: '', out: 0, fly: [null, null], arm: Z(), miss: Z(), pull: Z(), w: Z(), wd: Z(), wh: 0, blow: Z(), vis: Z(), shel: Z(), kite: null, glide: Z(), ball: null,
});
export const sizeOf_ = (s: PlatState): SizeSt | null => (s.rules.size ? (s.x.size as SizeSt) ?? null : null);
export const isBig = (h: Hero): boolean => h.size === 1;
export const isTiny = (h: Hero): boolean => h.size === -1;
/** 力まわしをもらっているか */
export const hasPow = (s: PlatState): boolean => !!(s.rules.size && (s.rules.size as any).pow);
export const guarding = (s: PlatState, i: 0 | 1): boolean => {
  const z = sizeOf_(s);
  return !!z && s.h[i].size === 1 && (s.h[i].grab === 2 || z.arm[i] > 0);
};
export const carriedBy = (s: PlatState, i: 0 | 1): -1 | 0 | 1 => {
  const z = sizeOf_(s);
  return z && z.car === 1 - i ? z.car : -1;
};
/** 大関の張り手が、来る・飛んでいる間。でか の B は、つかむより ふんばるを優先する */
export const teComing = (s: PlatState): boolean => s.e.some((e) => !e.gone && (e.t === 'sz_tegata' || (e.t === 'sz_ozeki' && e.act === 'hari' && !e.st && e.sec === s.sec)));
export function bigOn(s: PlatState, e: Ent): -1 | 0 | 1 {
  for (const i of [0, 1] as const) if (s.h[i].size === 1 && !s.h[i].gone && s.h[i].on === 2 && s.h[i].onId === e.id) return i;
  return -1;
}
export function thudIn(s: PlatState, b: { x: number; y: number; w: number; h: number }): -1 | 0 | 1 {
  const z = sizeOf_(s);
  if (z) for (const i of [0, 1] as const) if (z.thud[i] && overlap(s.h[i], { x: b.x, y: b.y - 4, w: b.w, h: b.h + 8 })) return i;
  return -1;
}
export function quakeAt(s: PlatState, x: number, y: number, r: number): number {
  const z = sizeOf_(s);
  let q = 0;
  if (z)
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const dx = Math.max(0, Math.abs(h.x + h.w / 2 - x) - h.w / 2);
      if (z.thud[i] && dx < r && Math.abs(h.y + h.h - y) < T * 1.2) q = Math.max(q, z.thud[i]);
    }
  return q;
}

/** 今の h.size に合わせて体の箱を直す。入る場所が無ければ false */
function fit(k: Ctx, i: 0 | 1): boolean {
  const h = k.s.h[i];
  const [w, hh] = SIZE_BOX[h.size + 1];
  if (h.gone) {
    h.w = w;
    h.h = hh;
    return true;
  }
  return setBody(k.s, k.lv, i, w, hh);
}
const footY = (h: Hero): number => h.y + h.h;
const mid = (h: Hero): number => h.x + h.w / 2;

/** i が相方から1段もらう */
function take(k: Ctx, z: SizeSt, i: 0 | 1): void {
  const { s } = k;
  const o = (1 - i) as 0 | 1;
  const me = s.h[i];
  const ot = s.h[o];
  z.cd = SIZE.CD;
  if (me.size === 1 || ot.size === -1) return;
  if (z.ball) endBall(k, z);
  const keep = [me, ot].map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h, size: h.size }));
  const undo = () => [me, ot].forEach((h, j) => Object.assign(h, keep[j]));
  const rode = ot.on === 3 && riding(s, o);
  const under = me.on === 3 && riding(s, i);
  ot.size--;
  fit(k, o);
  if (rode) ot.y = me.y - ot.h; // 頭の上のまま縮む
  me.size++;
  let ok = true;
  if (rode && !ot.gone) {
    // 頭の上の相方を持ち上げてから膨らむ
    const up = SIZE_BOX[me.size + 1][1] - me.h;
    ok = Math.abs(heroY(s, k.lv, o, -up, 1) + up) < 0.5;
  }
  if (!ok || !fit(k, i)) {
    undo();
    z.jam[i] = 34;
    z.q = [0, 0];
    k.fx('sz_jam', mid(me), me.y + me.h / 2, i);
    return;
  }
  if (under && !me.gone && !ot.gone) heroY(s, k.lv, i, 40, 0); // 足元の相方が縮んだら、そのまま頭に乗っている
  z.ch = [0, 0];
  z.dr[i] = 1;
  z.dr[o] = -1;
  s.st.power[i]++;
  s.st.tori[i]++;
  if (z.car === o || z.car === i) {
    s.st.kobosu[i]++;
    dropCarry(k, 0, z.car === o ? -3 : 0);
    k.fx('sz_spill', mid(me), me.y, i);
  }
  z.fly[i] = null; // 太ったら、投げられた勢いだけ残して落ちる
  z.glide[i] = 0;
  z.st[o] = 0;
  z.arm[o] = z.pull[o] = z.miss[o] = 0;
  if (ot.grab === 2) ot.grab = 0;
  ot.pushT = 40; // 取られたせいで落ちたら、取った人のせい
  if (rode && !me.on) {
    s.st.oyagame[i]++;
    k.fx('sz_oyagame', mid(me), me.y, i);
  }
  z.push = SIZE.PUSH_MAX;
  z.pushI = i;
  k.fx('sz_shrink', mid(ot), ot.y + ot.h / 2, o, ot.size);
  k.fx('sz_grow', mid(me), footY(me), i, me.size);
  if (me.size === 1) k.stop(2);
}

/** 体格を無理やり決める(ボスの演出など)。入らないときは、なみ のまま */
export function setSizes(k: Ctx, a: number, b: number): void {
  const z = k.s.x.size as SizeSt;
  dropCarry(k, 0, 0);
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    const to = i ? b : a;
    if (h.size === to) continue;
    const was = h.size;
    h.size = to;
    if (!fit(k, i)) {
      h.size = was;
      continue;
    }
    z.ch[i] = 0;
    z.dr[i] = to > was ? 1 : -1;
    k.fx(to > was ? 'sz_grow' : 'sz_shrink', mid(h), h.y + h.h / 2, i, to);
  }
  z.pre = 0;
  z.cd = SIZE.CD;
  z.q = [0, 0];
}

function stepC(k: Ctx, z: SizeSt): void {
  const { s } = k;
  const can = (i: number) => s.h[i].size < 1;
  for (const i of [0, 1] as const) {
    if (z.full[i] > 0) z.full[i]--;
    if (z.jam[i] > 0) z.jam[i]--;
    if (z.ch[i] < 99) z.ch[i]++;
    if (!(k.pads[i].pressed & BTN.C) || s.clearT > 0) continue;
    if (can(i)) z.q[i] = 1;
    else if (z.full[i] < 10) {
      z.full[i] = 24;
      k.fx('sz_full', mid(s.h[i]), s.h[i].y, i);
    }
  }
  if (z.clash > 0) z.clash--;
  const gachin = () => {
    z.pre = 0;
    z.cd = SIZE.CD;
    z.q = [0, 0];
    z.clash = 26;
    s.st.gachin[0]++;
    s.st.gachin[1]++;
    const [a, b] = s.h;
    if (Math.abs(mid(a) - mid(b)) < T * 3 && Math.abs(footY(a) - footY(b)) < T * 2)
      for (const h of [a, b]) if (h.on && !h.grab && !h.gone) h.vx = (mid(h) < mid(h === a ? b : a) ? -1 : 1) * 2.4;
    k.fx('sz_gachin', (mid(a) + mid(b)) / 2, (a.y + b.y) / 2, 2);
    k.stop(4);
  };
  if (z.pre > 0) {
    const o = (1 - z.by) as 0 | 1;
    if (z.q[o] && can(o)) gachin();
    else if (--z.pre === 0) take(k, z, z.by);
  } else if (z.cd > 0) z.cd--;
  if (z.pre === 0 && z.cd === 0) {
    const a = z.q[0] && can(0);
    const b = z.q[1] && can(1);
    if (a && b) gachin();
    else if (a || b) {
      z.by = a ? 0 : 1;
      z.pre = SIZE.PRE;
      const h = s.h[z.by];
      k.fx('sz_pre', mid(h), h.y + h.h / 2, z.by);
    }
    z.q = [0, 0];
  }
}

registerRule('size', {
  start(k) {
    const { s } = k;
    for (const n of ['tori', 'omosi', 'katsugi', 'kobosu', 'oyagame', 'gachin']) if (!s.st[n]) s.st[n] = [0, 0];
    s.x.size = fresh();
    const q = k.lv.secs[s.sec]?.opt.size as [number, number] | undefined;
    for (const i of [0, 1] as const) {
      const was = s.h[i].size;
      s.h[i].size = q ? q[i] : 0;
      if (was !== s.h[i].size && !fit(k, i)) s.h[i].size = was;
    }
  },
  pre(k) {
    const { s } = k;
    const z = s.x.size as SizeSt;
    z.thud = [0, 0];
    stepC(k, z);
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.size === 1) s.st.omosi[i]++;
      // ふんばっている足元が無くなったら落ちる
      if (h.grab === 2 && !h.gone && Math.abs(sweepY(s, k.lv, h, 3, false)) >= 3 && !(h.on === 3 && riding(s, i))) {
        h.grab = 0;
        h.on = 0;
      }
      // 自分より大きい人を頭に乗せると、つぶれる
      const o = s.h[1 - i];
      const was = z.sq[i];
      z.sq[i] = !o.gone && !h.gone && o.size > h.size && o.size === 1 && o.on === 3 && riding(s, (1 - i) as 0 | 1) ? 1 : 0;
      if (z.sq[i] && !was) k.fx('sz_mugyu', mid(h), h.y, i);
    }
    stepKite(k, z);
    stepBall(k, z);
  },
  // しゃがみを止めるために、control で y を書き換えられるよう、写しを渡す
  pad: (_i, p) => ({ ...p }),
  control(i, h, p, k) {
    const { s } = k;
    const z = s.x.size as SizeSt;
    if (z.miss[i] > 0) {
      z.miss[i]--;
      p.x = 0;
    }
    if (z.tired[i] > 0) {
      z.tired[i]--;
      p.x = 0;
    }
    const own = grabControl(i, h, p, k, z);
    if (h.size === 1) {
      h.buf = 0;
      if (p.pressed & BTN.A && h.on && !z.st[i] && !z.arm[i] && !z.miss[i] && !z.pull[i] && !z.wu && !z.tired[i]) {
        // どすん
        h.grab = 0;
        h.vy = -SIZE.HOP;
        h.on = 0;
        h.coy = 0;
        z.st[i] = SIZE.STOMP;
        k.fx('sz_stomp0', mid(h), footY(h), i);
      }
    } else if (z.sq[i] && p.pressed & BTN.A) {
      h.buf = 0;
      k.fx('sz_mugyu', mid(h), h.y, i);
    }
    if (z.sq[i] || z.car === 1 - i || z.ball?.who === i) h.buf = 0; // 玉の跳びは stepBall
    if (z.st[i] > 0) z.st[i]--;
    // なみ と でか はしゃがまない。すり抜け床を降りるときの ↓ は残す
    if (h.size >= 0 && p.y > 0 && !(h.buf > 0)) p.y = 0;
    return own;
  },
  mul(i, h, k): Mul {
    const z = k.s.x.size as SizeSt;
    const m = BODY[h.size + 1];
    let r = m.run ?? 1;
    if (z.sq[i]) r *= 0.22;
    if (z.st[i] > 0) r *= 0.5;
    if (z.arm[i] > 0 || z.pull[i] > 0 || z.wu > 0 && z.car === i) r *= 0.35;
    if (z.car === i && !z.kite) r *= 0.75;
    return r === (m.run ?? 1) ? m : { ...m, run: r };
  },
  force(k) {
    const { s } = k;
    const z = s.x.size as SizeSt;
    grabForce(k, z);
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      z.vy[i] = h.vy;
      if (h.on || h.gone) z.fallY[i] = footY(h);
      else z.fallY[i] = Math.min(z.fallY[i], footY(h));
      // 風に流される(風の部品が、信号と部品の処理のときに z.w を決めている)
      if (z.w[i] !== 0 && !h.gone && z.car !== 1 - i) {
        const o = s.h[1 - i];
        const g = o.grab;
        if (o.size === 1 && !g) o.grab = 2; // 飛ばされた ちび が、でか を押さない
        heroX(s, k.lv, i, z.w[i]);
        o.grab = g;
      }
    }
  },
  move(i, _h, k) {
    const z = k.s.x.size as SizeSt;
    return z.car === 1 - i || (z.ball !== null && z.ball.who === i);
  },
  post(k) {
    const { s } = k;
    const z = s.x.size as SizeSt;
    // 膨らんだ体で、重なった相方を押し出す
    if (z.push > 0) {
      const a = s.h[z.pushI as 0 | 1];
      const o = (1 - z.pushI) as 0 | 1;
      const b = s.h[o];
      if (a.gone || b.gone || z.car >= 0 || !overlap(a, b, 0.5)) z.push = 0;
      else {
        const d = mid(b) === mid(a) ? (b.who ? 1 : -1) : mid(b) < mid(a) ? -1 : 1;
        const want = Math.min(SIZE.PUSH, z.push, d > 0 ? a.x + a.w - b.x : b.x + b.w - a.x);
        const m = Math.abs(heroX(s, k.lv, o, d * want, 1));
        if (b.on) b.pushT = 40;
        z.push = m < 0.1 ? 0 : z.push - m;
      }
    }
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || h.size !== 1 || !h.on || z.vy[i] <= 0.7) continue;
      // でか の着地。高さに応じて響く
      const drop = (footY(h) - z.fallY[i]) / T;
      if (z.st[i] > 0 && drop < 1.2) {
        z.thud[i] = 1;
        k.fx('sz_dosun', mid(h), footY(h), i, 1);
      } else if (drop >= 1.2) {
        z.thud[i] = Math.max(2, drop);
        k.fx('sz_dosun', mid(h), footY(h), i, Math.min(20, drop));
        if (drop > 3) k.stop(3);
      } else continue;
      // 近くの相方が、ぽんと浮く
      const o = s.h[1 - i];
      if (o.on && !o.grab && !o.gone && o.on !== 3 && Math.abs(mid(o) - mid(h)) < T * 3.5 && Math.abs(footY(o) - footY(h)) < 8 && z.car < 0) {
        o.vy = o.size < 0 ? -3.4 : -2.6;
        o.on = 0;
      }
      z.fallY[i] = footY(h);
    }
    carryPost(k, z);
    for (const i of [0, 1] as const) {
      // 風が止むと、流れる勢いはすぐに消える(吹いていれば、次のフレームに部品がまた足す)
      if (!z.blow[i]) z.w[i] = approach(z.w[i], 0, z.wd[i] || 0.5);
      z.vis[i] = z.shel[i] ? 2 : z.blow[i];
      z.blow[i] = 0;
      z.shel[i] = 0;
    }
  },
  save(i, why, k) {
    const { s } = k;
    const h = s.h[i];
    const z = s.x.size as SizeSt | undefined;
    if (z?.ball?.who === i && why !== 'fall' && why !== 'sen' && why !== 'crush' && why !== 'lava') return true;
    if (h.size !== 1 || (why !== 'arrow' && why !== 'enemy' && why !== 'iga')) return false;
    for (const e of s.e) {
      if (e.gone || e.off || !overlap(h, e, -4)) continue;
      if (e.t === 'arrow') {
        e.gone = 1;
        k.fx('sz_kin', e.x + e.w / 2, e.y + e.h / 2, i);
      } else if ((e.t === 'walker' || e.t === 'flyer') && !e.hurt) ENTS[e.t].smash?.(e, k, 1, i);
    }
    return true;
  },
});

/** 風の部品から: i を、横の速さ to へ、1f に ac ずつ流す */
export function windOn(s: PlatState, i: 0 | 1, to: number, ac: number, decay = 0.5): void {
  const z = sizeOf_(s);
  if (!z) return;
  z.w[i] = approach(z.w[i], to, ac);
  z.wd[i] = decay;
  z.blow[i] = to < 0 ? -1 : 1;
}
/** i が、向き dir に吹く風の中で、でか の風下(後ろ4タイル×高さ4タイル)に隠れているか */
export function sheltered(s: PlatState, i: 0 | 1, dir: number): boolean {
  const h = s.h[i];
  const o = s.h[1 - i];
  if (o.gone || o.size !== 1 || carriedBy(s, i) >= 0) return false;
  const d = dir > 0 ? h.x + h.w / 2 - (o.x + o.w) : o.x - (h.x + h.w / 2);
  return d > -4 && d < T * 4 && h.y > o.y + o.h - T * 4 && h.y < o.y + o.h + 8;
}
