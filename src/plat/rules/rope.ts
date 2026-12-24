// 2章 縄の縁: 2人は5.5タイルの縄1本で結ばれている。
//
// ■ 遊ぶ人から見た力
//   B長押し … 地面=ふんばる(苔 i の上では滑ってできない)。`#` の壁とつり輪=つかむ
//   C       … ぐいっ。押して6f後に、相方を引き寄せる一発。縄のたるみが1.5タイル以内のときだけ効く(外れは「すかっ」)
//   C長押し … 巻き取る(2px/f)。相方が地面・壁・輪にいるか、張ってぶら下がっている間だけ。離すと20f後に5.5へ戻る
//   ↓       … 縄が張った空中で、体が約2倍の重さになる(つるべで相方を上げる、ひび床を割る)
//
// ■ ステージの rules での書き方
//   rules: { rope: true }          5.5タイル
//   rules: { rope: { len: 144 } }  長さをpxで変える
//
// ■ ほかのファイルから使える物(章の部品 ents/rope*.ts が使う)
//   ropeOf(s)            縄の状態(Rope)。無ければ null
//   ropeLen(r)           道のり(px)。 tie(h) 結び目(腰)の位置
//   ropeHit(s, box)      縄が箱に触れているか。触れていれば { x, y, tight, taut, both, by }
//                        taut=ぴんと張っている both=2人とも固定(ふんばり・壁・輪) by=固定していない人(0/1。2なら両方固定)
//   pulledTogether(s, n) 2人とも、n フレーム以内に「ぐいっ」を決めたか(引き分けも数える)。一度使ったら clearPull(s)
//   looped(s, id)        縄が、部品 id の杭に掛かっているか
//   turned(s, id)        その杭で、縄がU字に折り返しているか(同じ側へ2人が戻った形)
//   unhook(s, id)        部品 id の杭から縄を外す
//   動く杭: 部品 e に e.peg = 1 を持たせると、その中心に一辺14pxの杭があるのと同じになる。動けば縄もついてくる
//           (大きさは e.pegR。基本7)。e.peg = 0 か、部品が消えると外れる
//   乗り物: registerRide('部品名', { move(e, i, h, k) {…} }) と board(k, i, e) / unboard(k, i)。
//           乗っている間は、位置を部品が決める。縄は引っぱらない(絵だけ残る)。B と C の縄の力も出ない
//
// ■ 注意
//   ・開始とやり直しのとき、縄は地形に沿って敷き直される(2人の間に崖や柱があってもよい)
//   ・壁と輪で相方の重さを支えていられるのは480f。ふんばりは疲れない
//   ・引いた直後に相方が落ちたら、引いた人のせいになる(もともと宙づりだった相方を助けようとしたときは数えない)
//   ・足した統計: st.sukka 空振り / st.onjin 引き上げた / st.chuzuri 宙づりの長さ(f) / st.otoshi 引っぱり落とした
import { approach, clamp } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { COYOTE, EPS, T } from '../consts.ts';
import { kiteOn } from './tako.ts';
import { TL, cornersIn, isSolidCode, tileAt } from '../level.ts';
import type { Corner, Level } from '../level.ts';
import { heroX, heroY, hit, sweepX, sweepY, wallAt } from '../phys.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero, PlatState, RopeState } from '../state.ts';
import { findEnt, groundTile, isDuck, isFree } from '../hero.ts';

export const ROPE_MAX = 176; // 5.5タイル
export const ROPE_MIN = 46;
/** 縄の手触り。ここを変えたら、章の全ステージの検査をやり直すこと */
export const FEEL = {
  WIND: 6, // Cを押してから引くまで(通信の遅れを隠す)
  CD: 36, // 次に引けるまで
  SLACK: 48, // これ以上たるんでいると空振り
  YANK: 12.5, // 自分が固定されているとき、相方へ与える速さ
  YANK_CAP: 14.5,
  YANK_SELF: 0.72, // 相方だけが固定されているとき、自分が飛ぶ割合
  YANK_BOTH: 0.5, // どちらも支えていないとき、2人に分かれる割合
  LIFT: 7.5, // 横向きに引かれても、最低これだけは浮く
  REEL: 2.0, // 巻き取りの速さ
  KEEP: 20, // Cを離してから縄が戻り始めるまで
  PAY: 3.2, // 戻る速さ
  PUMP: 0.1, // 振り子をこぐ力
  SWING_LOSS: 0.002, // 振り子の減り方
  CATCH: 0.7, // 張った瞬間に失う速さのうち、振りに変わる割合
  CATCH_CAP: 10,
  HEAVY: 0.5, // ↓で足す重さ
  LEDGE: 28, // 縁の上面までこれ以内なら、乗り上げる
  LIFTED: 60, // 引かれた後、乗り上げやすい時間
  NOGRAB: 3, // 引かれて、これより速く上がっている間はつかまない
  DRAG_CAP: 2.6, // ふんばっていない人が引きずられる速さの上限
  MAX_FIX: 14, // 1フレームで直す長さの上限(瞬間移動に見えないように)
  TIRE: 480, // 壁や輪で相方を支えていられる時間
  NUMB: 45, // 疲れて手を離した後、つかめない時間
} as const;
const F = FEEL;

type P = [number, number];
type Two = [number, number];
/** 縄が掛かっている角。peg があれば、その番号の部品(動く杭)の角 */
export interface Wrap { x: number; y: number; s: 1 | -1; peg?: number; qx?: number; qy?: number }
export interface Rope extends RopeState {
  wr: Wrap[];
  wind: Two; // ぐいっの予備動作の残り
  miss: Two; // 空振りの演出の残り
  keep: number; // 巻いた長さを保つ残り
  lift: Two; // 引かれて飛んでいる残り
  haul: Two; // そのうち、ふんばった相方に引き上げられた分(縁へひとりでに乗る)
  saved: Two; // 下から引き上げられている途中
  vx: Two; // 操作の前の横の速さ(振り子で使う)
  tire: Two; // 我慢の残り
  numb: Two; // 手がしびれてつかめない残り
  yf: Two; // 最後に引いた(決まった)フレーム
  heavy: Two; // ↓で重くなっている
  ride: Two; // 乗っている乗り物の番号。-1=なし
  /** ぐいっが届く間は 1(絵と音のため) */
  ready: Two;
  burn: number; // 焦げ(0〜)。火に触れている間だけ増え、離すと冷める
  burnF: number; // 最後に火に触れたフレーム
}
export const ropeOf = (s: PlatState): Rope | null => s.rope as Rope | null;

/** 縄の結び目(腰) */
export const tie = (h: Hero): P => [h.x + h.w / 2, h.y + h.h * (h.g === 1 ? 0.56 : 0.44)];
const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;
const unit = (a: P, b: P): P => {
  const d = dist(a[0], a[1], b[0], b[1]);
  return d < 0.01 ? [0, 0] : [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};

/** 足元のマス。縁に2pxだけ掛かっているときも、苔を見落とさない(柱の端でふんばれてしまうため) */
function footTile(lv: Level, h: Hero): number {
  const y = Math.floor((h.y + h.h + 1) / T);
  return groundTile(lv, h) || tileAt(lv, Math.floor(h.x / T), y) || tileAt(lv, Math.floor((h.x + h.w) / T), y);
}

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
export const nextOf = (r: RopeState, i: 0 | 1): P => {
  const n = r.wr.length;
  if (i === 0) return n ? [r.wr[0].x, r.wr[0].y] : r.b;
  return n ? [r.wr[n - 1].x, r.wr[n - 1].y] : r.a;
};

// ── 角と杭への巻きつき ──
interface PegCorner extends Corner { peg: number }
/** 今の盤面の動く杭。sync の頭で毎回集め直す */
let pegs: PegCorner[] = [];
const isPeg = (e: Ent): boolean => !!e.peg && !e.gone && !e.off;
function collectPegs(s: PlatState): void {
  pegs = [];
  for (const e of s.e) {
    if (!isPeg(e)) continue;
    const q = e.pegR ?? 7;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) pegs.push({ x: e.x + e.w / 2 + sx * q, y: e.y + e.h / 2 + sy * q, qx: -sx, qy: -sy, peg: e.id });
  }
}
function pegCorners(p: P, f: P, t: P, out: Corner[]): void {
  for (const c of pegs)
    if (c.x >= Math.min(p[0], f[0], t[0]) - 2 && c.x <= Math.max(p[0], f[0], t[0]) + 2 && c.y >= Math.min(p[1], f[1], t[1]) - 2 && c.y <= Math.max(p[1], f[1], t[1]) + 2) out.push(c);
}
/** 掛かっている杭が動いた分だけ、縄の折れ目も動かす。杭が無くなっていたら外す */
function followPegs(r: Rope): void {
  for (let j = r.wr.length - 1; j >= 0; j--) {
    const w = r.wr[j];
    if (w.peg === undefined) continue;
    const c = pegs.find((q) => q.peg === w.peg && q.qx === w.qx && q.qy === w.qy);
    if (c) {
      w.x = c.x;
      w.y = c.y;
    } else r.wr.splice(j, 1);
  }
}

const buf: Corner[] = [];
/** 片方の端が動いたとき、間に入った角へ巻きつける */
function sweepEnd(lv: Level, r: Rope, end: 0 | 1, to: P): void {
  let from = end === 0 ? r.a : r.b;
  let p = nextOf(r, end);
  for (let it = 0; it < 6; it++) {
    const cr = cross(from[0] - p[0], from[1] - p[1], to[0] - p[0], to[1] - p[1]);
    if (Math.abs(cr) < 1e-6) break;
    const sg = cr > 0 ? 1 : -1;
    cornersIn(lv, Math.min(p[0], from[0], to[0]), Math.min(p[1], from[1], to[1]), Math.max(p[0], from[0], to[0]), Math.max(p[1], from[1], to[1]), buf);
    pegCorners(p, from, to, buf);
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
    const c: Wrap = { x: best.x, y: best.y, s: (end === 0 ? -turn : turn) as 1 | -1 };
    if ((best as PegCorner).peg !== undefined) {
      c.peg = (best as PegCorner).peg;
      c.qx = best.qx;
      c.qy = best.qy;
    }
    if (end === 0) r.wr.unshift(c);
    else r.wr.push(c);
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
function unwrap(r: Rope): void {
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
function sync(s: PlatState, lv: Level, r: Rope): void {
  sweepEnd(lv, r, 0, tie(s.h[0]));
  sweepEnd(lv, r, 1, tie(s.h[1]));
  unwrap(r);
}

/** 2点の間に地形がないか */
function clearLine(lv: Level, a: P, b: P): boolean {
  const n = Math.ceil(dist(a[0], a[1], b[0], b[1]) / 4) + 1;
  for (let j = 0; j <= n; j++)
    if (isSolidCode(tileAt(lv, Math.floor((a[0] + ((b[0] - a[0]) * j) / n) / T), Math.floor((a[1] + ((b[1] - a[1]) * j) / n) / T)))) return false;
  return true;
}
/** 縄を地形に沿わせて敷く。間に崖や柱があれば、その上を通す */
function layRope(s: PlatState, lv: Level, r: Rope): void {
  collectPegs(s);
  const a = tie(s.h[0]);
  const b = tie(s.h[1]);
  r.wr = [];
  r.a = a;
  r.b = a;
  let way: P[] = [b];
  if (!clearLine(lv, a, b))
    for (let up = 0; up <= 14; up++) {
      const y = Math.min(a[1], b[1]) - up * T;
      const p: P = [a[0], y];
      const q: P = [b[0], y];
      if (clearLine(lv, a, p) && clearLine(lv, p, q) && clearLine(lv, q, b)) {
        way = [p, q, b];
        break;
      }
    }
  let at = a;
  for (const w of way) {
    const n = Math.max(1, Math.ceil(dist(at[0], at[1], w[0], w[1]) / 8));
    for (let j = 1; j <= n; j++) {
      sweepEnd(lv, r, 1, [at[0] + ((w[0] - at[0]) * j) / n, at[1] + ((w[1] - at[1]) * j) / n]);
      unwrap(r);
    }
    at = w;
  }
}

export function newRope(s: PlatState, lv: Level, len = ROPE_MAX): Rope {
  const z = (v = 0): Two => [v, v];
  const r: Rope = {
    L: len, max: len, wr: [], a: tie(s.h[0]), b: tie(s.h[1]), tight: 0, pull: z(),
    wind: z(), miss: z(), keep: 0, lift: z(), haul: z(), saved: z(), vx: z(), tire: z(F.TIRE), numb: z(), yf: z(-999), heavy: z(), ride: z(-1), ready: z(), burn: 0, burnF: -9,
  };
  layRope(s, lv, r);
  return r;
}

// ── 章の部品から使う道具 ──
export interface RopeTouch { x: number; y: number; tight: number; taut: boolean; both: boolean; by: 0 | 1 | 2 }
/** 縄(折れ線)が箱に触れているか */
export function ropeHit(s: PlatState, b: { x: number; y: number; w: number; h: number }): RopeTouch | null {
  const r = ropeOf(s);
  if (!r) return null;
  let p = r.a;
  for (let j = 0; j <= r.wr.length; j++) {
    const q: P = j < r.wr.length ? [r.wr[j].x, r.wr[j].y] : r.b;
    const t = segBox(p, q, b);
    if (t >= 0) {
      const f0 = fixed(s, r, 0);
      const f1 = fixed(s, r, 1);
      const taut = r.tight > 0.97;
      return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, tight: r.tight, taut, both: f0 && f1, by: !f0 ? 0 : !f1 ? 1 : 2 };
    }
    p = q;
  }
  return null;
}
/** 線分と箱。最初に触れる所(0〜1)。触れなければ -1 */
function segBox(p: P, q: P, b: { x: number; y: number; w: number; h: number }): number {
  let t0 = 0;
  let t1 = 1;
  for (const [o, d, lo, hi] of [[p[0], q[0] - p[0], b.x, b.x + b.w], [p[1], q[1] - p[1], b.y, b.y + b.h]]) {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return -1;
      continue;
    }
    const a = (lo - o) / d;
    const c = (hi - o) / d;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return -1;
  }
  return t0;
}
export const pulledTogether = (s: PlatState, n: number): boolean => {
  const r = ropeOf(s);
  return !!r && s.f - r.yf[0] <= n && s.f - r.yf[1] <= n;
};
export const clearPull = (s: PlatState): void => {
  const r = ropeOf(s);
  if (r) r.yf = [-999, -999];
};
export const looped = (s: PlatState, id: number): boolean => !!ropeOf(s)?.wr.some((w) => w.peg === id);
/** 縄が部品 id の杭で折り返しているか(両端が同じ側へ戻っている=U字)。引けば、杭を強く引っぱる形 */
export function turned(s: PlatState, id: number): boolean {
  const r = ropeOf(s);
  if (!r) return false;
  const j0 = r.wr.findIndex((w) => w.peg === id);
  if (j0 < 0) return false;
  let j1 = j0;
  while (j1 + 1 < r.wr.length && r.wr[j1 + 1].peg === id) j1++;
  const p: P = j0 ? [r.wr[j0 - 1].x, r.wr[j0 - 1].y] : r.a;
  const q: P = j1 + 1 < r.wr.length ? [r.wr[j1 + 1].x, r.wr[j1 + 1].y] : r.b;
  const u = unit([r.wr[j0].x, r.wr[j0].y], p);
  const v = unit([r.wr[j1].x, r.wr[j1].y], q);
  return u[0] * v[0] + u[1] * v[1] > -0.2;
}
export const unhook = (s: PlatState, id: number): void => {
  const r = ropeOf(s);
  if (r) r.wr = r.wr.filter((w) => w.peg !== id);
};

/** 乗り物。乗っている人の位置と速さを毎フレーム決める(h.x h.y h.vx h.vy h.on) */
export interface Ride { move(e: Ent, i: 0 | 1, h: Hero, k: Ctx): void }
export const RIDES: Record<string, Ride> = {};
export const registerRide = (t: string, r: Ride): void => {
  RIDES[t] = r;
};
export function board(k: Ctx, i: 0 | 1, e: Ent): void {
  const r = ropeOf(k.s);
  const h = k.s.h[i];
  if (!r) return;
  r.ride[i] = e.id;
  r.wind[i] = 0;
  h.grab = 0;
  h.grabId = -1;
  h.on = 0;
  h.coy = 0;
}
export function unboard(k: Ctx, i: 0 | 1): void {
  const r = ropeOf(k.s);
  if (r) r.ride[i] = -1;
}
const rideOf = (s: PlatState, i: 0 | 1): Ent | null => {
  const r = ropeOf(s);
  return r && r.ride[i] >= 0 ? findEnt(s, r.ride[i]) : null;
};
/** 縄に引かれても動かない人か */
const fixed = (s: PlatState, r: Rope, i: 0 | 1): boolean => s.h[i].grab !== 0 || s.h[i].gone === 1 || r.ride[i] >= 0;

// ── B: ふんばる・つかむ ──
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
  const r = ropeOf(s);
  if (h.on) h.clS = 0;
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
    if (r && h.on === 1 && footTile(lv, h) === TL.ICE) {
      // 苔ではふんばれない
      if (s.f % 16 === 0) fx('rope_moss', h.x + h.w / 2, h.y + h.h, i);
      return;
    }
    h.grab = 2;
    h.grabId = h.on === 2 ? h.onId : -1;
    h.vx = 0;
    fx('brace', h.x + h.w / 2, h.g === 1 ? h.y + h.h : h.y, i);
    return;
  }
  if (r && (r.numb[i] > 0 || (r.lift[i] > 0 && h.vy * h.g < -F.NOGRAB))) return;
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

// ── C: ぐいっ ──
/** たるみ(これ以上は離れられる長さ) */
const slackOf = (r: Rope): number => Math.min(r.L, r.max) - ropeLen(r);
/** 引いた瞬間の一発。自分が固定されていれば相方が飛んでくる */
function yank(i: 0 | 1, k: Ctx, r: Rope): void {
  const { s, fx } = k;
  const o = (1 - i) as 0 | 1;
  const h = s.h[i];
  const q = s.h[o];
  const cx = h.x + h.w / 2;
  const cy = h.y + h.h / 2;
  if (slackOf(r) > F.SLACK) {
    r.miss[i] = 22;
    s.st.sukka[i]++;
    fx('rope_miss', cx, cy, i);
    return;
  }
  r.yf[i] = s.f;
  r.pull[i] = 14;
  s.st.power[i]++;
  if (h.grab && (q.grab === 2 || r.ride[o] >= 0)) {
    // 地面でふんばる相方とは引き分け。縄だけがびんと鳴る
    h.cd = 16;
    fx('rope_draw', (r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2, i);
    return;
  }
  r.L = r.max;
  const uh = unit(tie(h), nextOf(r, i));
  const uq = unit(tie(q), nextOf(r, o));
  const stood = q.on !== 0;
  const air = h.on === 0; // 空中で引いても、自分は浮き直さない(棒立ちの相方を使った二段跳びになるため)
  const kick = (j: 0 | 1, u: P, v: number): void => {
    const b = s.h[j];
    if (b.grab || r.ride[j] >= 0) return;
    const now = b.vx * u[0] + b.vy * u[1];
    const add = clamp(Math.max(now, 0) * 0.6 + v, 0, F.YANK_CAP) - now;
    if (add <= 0) return;
    push(b, u, add);
    if (b.vy * b.g > -F.LIFT && Math.abs(u[0]) > 0.35 && !(j === i && air)) b.vy = -b.g * F.LIFT;
    r.lift[j] = F.LIFTED;
    r.haul[j] = j !== i && h.grab ? F.LIFTED : 0;
    if (b.vy * b.g < -2) {
      b.on = 0;
      b.coy = 0;
      b.jumped = 0;
    }
    b.clS = 0;
  };
  // 壁や輪の相方は、手が離れて飛ぶ
  if (q.grab === 1 || q.grab === 3) q.grab = 0;
  if (h.grab) {
    if (!stood && q.y > h.y + 20) r.saved[o] = 1;
    kick(o, uq, F.YANK);
    k.stop(3);
  } else if (q.grab) kick(i, uh, F.YANK * F.YANK_SELF);
  else {
    kick(o, uq, F.YANK * F.YANK_BOTH);
    kick(i, uh, F.YANK * F.YANK_BOTH);
  }
  if (stood && !q.grab) q.pushT = 40; // 立っていた相方がすぐ落ちたら、引いた側のせい
  fx('rope_yank', cx, cy, i, h.grab ? 1 : 0);
}

registerRule('rope', {
  start(k) {
    const o = k.s.rules.rope as any;
    for (const n of ['sukka', 'onjin', 'chuzuri', 'otoshi']) k.s.st[n] ??= [0, 0];
    k.s.rope = newRope(k.s, k.lv, o && typeof o === 'object' && o.len ? o.len : ROPE_MAX);
  },
  control(i, h, p, k) {
    const { s, fx } = k;
    const r = ropeOf(s);
    if (r) r.vx[i] = h.vx;
    if (r && r.ride[i] >= 0) return true;
    clingB(i, h, (p.held & BTN.B) !== 0, k);
    if (!r) return true;
    if (r.pull[i] > 0) r.pull[i]--;
    if (r.miss[i] > 0) r.miss[i]--;
    if (r.numb[i] > 0) r.numb[i]--;
    r.ready[i] = slackOf(r) <= F.SLACK ? 1 : 0;
    if (p.pressed & BTN.C && h.cd === 0) {
      r.wind[i] = F.WIND + 1;
      h.cd = F.CD;
      fx('rope_wind', h.x + h.w / 2, h.y + h.h / 2, i);
    }
    if (r.wind[i] > 0 && --r.wind[i] === 0) yank(i, k, r);
    // 巻き取り
    const q = s.h[1 - i];
    if (p.held & BTN.C && !r.wind[i] && !r.pull[i]) {
      const D = ropeLen(r);
      const lo = Math.max(ROPE_MIN, D - 6);
      if ((q.on || q.grab || r.L - D < 6) && r.L > lo) {
        r.L = Math.max(lo, r.L - F.REEL);
        if (s.f % 9 === 0 && D > r.L - 6) fx('rope_creak', h.x + h.w / 2, h.y, i);
      }
    }
    return true;
  },
  onJump(i, h, k) {
    const r = ropeOf(k.s);
    if (r) r.vx[i] = h.vx;
  },
  move(i, h, k) {
    const e = rideOf(k.s, i);
    if (!e) {
      unboard(k, i);
      return false;
    }
    RIDES[e.t]?.move(e, i, h, k);
    return true;
  },
  force(k) {
    const { s, pads } = k;
    const r = ropeOf(s);
    if (!r) return;
    if ((pads[0].held | pads[1].held) & BTN.C) r.keep = F.KEEP;
    else if (r.keep > 0) r.keep--;
    else r.L = Math.min(r.max, r.L + F.PAY);
    for (let j = 0; j < 2; j++) {
      const i = j as 0 | 1;
      const h = s.h[i];
      const was = r.heavy[i];
      r.heavy[i] = 0;
      if (h.on || fixed(s, r, i) || r.tight < 0.98 || kiteOn(s)) continue;
      const nx = nextOf(r, i);
      const at = tie(h);
      if ((at[1] - nx[1]) * h.g > 8) {
        // 振り子: 空中の操作を取り消し、縄に直角の向きへこぐ
        const u = unit(at, nx);
        h.vx = r.vx[i];
        const a = pads[i].x * F.PUMP;
        h.vx = (h.vx - u[1] * a) * (1 - F.SWING_LOSS);
        h.vy = (h.vy + u[0] * a) * (1 - F.SWING_LOSS);
      }
      if (pads[i].y * h.g > 0) {
        h.vy += h.g * F.HEAVY;
        r.heavy[i] = 1;
        if (!was) k.fx('rope_heavy', at[0], at[1], i);
      }
    }
  },
  post(k) {
    const { s, lv, fx } = k;
    const r = ropeOf(s);
    if (!r) return;
    if (r.burn > 0 && s.f - r.burnF > 1) r.burn = Math.max(0, r.burn - 0.5);
    collectPegs(s);
    followPegs(r);
    sync(s, lv, r);
    const was = r.tight;
    const jolt = constrain(k, r);
    for (const i of [0, 1] as const) {
      climbLedge(k, r, i);
      giveSeat(k, r, i);
      hands(k, r, i);
    }
    r.tight = clamp(ropeLen(r) / Math.max(1, r.L), 0, 1);
    if (r.tight > 0.985) {
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        const o = s.h[1 - i];
        h.clS = 0; // 縄で引かれたら、また壁につかまれる
        // 凧に軽く吊られて、足が地面をかすめている間は、いつでも跳べる
        if (!h.on && !h.grab && !h.jumped && r.ride[i] < 0 && r.lift[i] === 0 && Math.abs(h.vy) < 1.5 && Math.abs(sweepY(s, lv, h, h.g * 7, false)) < 7) h.coy = COYOTE;
        if (h.on && !h.grab && !(o.on && Math.abs(o.vx) < 0.3)) h.slip = 1;
      }
      if (was < 0.97 && jolt > 3) fx('rope_tight', (r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2, clamp(jolt / 10, 0, 1));
    }
  },
  save(i, _why, k) {
    if (k.s.h[i].pushT > 0) k.s.st.otoshi[1 - i]++;
  },
});

/** 縄の長さを守らせる。張った瞬間の強さを返す */
function constrain(k: Ctx, r: Rope): number {
  const { s, lv } = k;
  const [h0, h1] = s.h;
  const was = r.tight;
  let jolt = 0;
  let budget: number = F.MAX_FIX;
  if (r.ride[0] >= 0 || r.ride[1] >= 0) return 0;
  for (let it = 0; it < 5; it++) {
    const D = ropeLen(r);
    const err = Math.min(D - r.L, budget);
    if (err <= 0.01) break;
    const w0 = h0.grab ? 0 : 1;
    const w1 = h1.grab ? 0 : 1;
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
    const u0 = unit(r.a, nextOf(r, 0));
    const u1 = unit(r.b, nextOf(r, 1));
    // 速度: 縄が伸びる向きの成分を打ち消す
    const away = -(h0.vx * u0[0] + h0.vy * u0[1]) * w0 - (h1.vx * u1[0] + h1.vy * u1[1]) * w1;
    if (away > 0) {
      if (it === 0) {
        jolt = away;
        if (was < 0.985) {
          if (w0) intoSwing(h0, u0);
          if (w1) intoSwing(h1, u1);
        }
      }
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
      if (h0.on && !h1.on && e0 > F.DRAG_CAP) {
        e1 += e0 - F.DRAG_CAP;
        e0 = F.DRAG_CAP;
      } else if (h1.on && !h0.on && e1 > F.DRAG_CAP) {
        e0 += e1 - F.DRAG_CAP;
        e1 = F.DRAG_CAP;
      }
    }
    const m0 = e0 ? drag(k, 0, u0, e0) : 0;
    const m1 = e1 ? drag(k, 1, u1, e1) : 0;
    budget -= err;
    sync(s, lv, r);
    if (m0 + m1 < 0.02) break;
  }
  return jolt;
}
/** 縄が張った瞬間に消える速さの一部を、振りに変える */
function intoSwing(h: Hero, u: P): void {
  if (h.on || Math.abs(h.vx) < 1) return;
  const lost = -(h.vx * u[0] + h.vy * u[1]);
  if (lost < 1.5) return;
  const tx = -u[1];
  const ty = u[0];
  const v = h.vx * tx + h.vy * ty;
  const nv = Math.min(F.CATCH_CAP, Math.abs(v) + lost * F.CATCH);
  if (nv <= Math.abs(v)) return;
  const d = (v >= 0 ? 1 : -1) * (nv - Math.abs(v));
  h.vx += tx * d;
  h.vy += ty * d;
}
/** 引き上げられて縁の近くまで来たら、その上に乗せる */
function climbLedge(k: Ctx, r: Rope, i: 0 | 1): void {
  const { s, lv, pads } = k;
  const h = s.h[i];
  if (r.lift[i] > 0) r.lift[i]--;
  if (r.haul[i] > 0) r.haul[i]--;
  if (h.on || fixed(s, r, i) || h.g !== 1 || h.vy < -2) return;
  if (!(r.lift[i] > 0) && !(r.tight > 0.98 && h.air > 8)) return; // 穴の中で張り合っているだけの人は乗せない
  const x0 = h.x;
  const y0 = h.y;
  for (const dir of [1, -1] as const) {
    // ふんばった相方に引き上げてもらったときは、ひとりでに乗る。ぶら下がっているだけなら、自分で縁の方へ倒す(棒立ちの相方を、つるべで運べないように)
    if (!(r.haul[i] > 0) && pads[i].x !== dir) continue;
    const m = Math.abs(sweepX(s, lv, h, dir * 6));
    if (m >= 6 || hit.kind !== 1) continue;
    for (let up = 2; up <= F.LEDGE; up += 2) {
      h.x = x0;
      h.y = y0 - up;
      if (!isFree(s, lv, h, h)) break;
      h.x = x0 + dir * (m + 8);
      if (isFree(s, lv, h, h)) {
        h.vy = 0;
        h.vx = dir * 1.5;
        r.lift[i] = 0;
        sync(s, lv, r);
        return;
      }
    }
    h.x = x0;
    h.y = y0;
  }
}
/** 席ゆずり: 引き上げた相方が立てるように、引いた側が奥へずれる */
function giveSeat(k: Ctx, r: Rope, i: 0 | 1): void {
  const { s, lv } = k;
  const h = s.h[i];
  const o = s.h[1 - i];
  if (h.on || !(r.lift[i] > 0) || h.vy < -4 || o.on !== 1) return;
  const low = h.y + h.h - (o.y + o.h); // 足が相方より何px下か
  const cx = h.x + h.w / 2 - (o.x + o.w / 2);
  if (low > 20 || low < -30 || Math.abs(cx) > 60) return;
  const dir = cx > 0 ? -1 : 1;
  if (Math.abs(cx) < 56) {
    const g = o.grab;
    o.grab = 0;
    heroX(s, lv, (1 - i) as 0 | 1, dir * 3, 1 | 2);
    o.grab = g;
  }
  if (low < 2) h.vx = approach(h.vx, dir * 1.6, 0.6);
}
/** 宙づりの長さ、引き上げの成功、手の疲れ */
function hands(k: Ctx, r: Rope, i: 0 | 1): void {
  const { s, fx } = k;
  const h = s.h[i];
  const q = s.h[1 - i];
  if (h.on) {
    if (r.saved[i] && r.lift[i] >= 0) {
      s.st.onjin[1 - i]++;
      fx('rope_saved', h.x + h.w / 2, h.y + h.h, i);
    }
    r.saved[i] = 0;
    r.lift[i] = 0;
  } else if (h.grab) r.saved[i] = 0;
  const load = !q.on && !fixed(s, r, (1 - i) as 0 | 1) && r.tight > 0.98;
  if (!h.on && !h.grab && fixed(s, r, (1 - i) as 0 | 1) && r.tight > 0.98) s.st.chuzuri[i]++;
  if ((h.grab === 1 || h.grab === 3) && load) {
    r.tire[i]--;
    if (r.tire[i] <= 0) {
      h.grab = 0;
      h.grabId = -1;
      r.numb[i] = F.NUMB;
      fx('rope_tired', h.x + h.w / 2, h.y, i);
    }
  } else r.tire[i] = Math.min(F.TIRE, r.tire[i] + 6);
}

function push(h: Hero, u: P, l: number): void {
  h.vx += u[0] * l;
  h.vy += u[1] * l;
}
function capDrag(h: Hero, u: P, o: Hero, uo: P, wo: number): void {
  if (h.grab || !h.on || o.on || !wo) return;
  const v = h.vx * u[0] + h.vy * u[1];
  if (v <= F.DRAG_CAP) return;
  const e = v - F.DRAG_CAP;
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
