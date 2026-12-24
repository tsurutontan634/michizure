// 5章「磁の縁」。2人は磁石。違う色なら引き合ってくっつき(塊)、同じ色で触れると弾ける。磁石の床・壁・天井も同じ。
//
// ── 引き継ぎ(ステージを作る人へ) ─────────────────────────────
// 使い方: registerStage({ rules: { mag: true }, … })。色は h.pol(1=N 朱 / -1=S 青緑)。やり直すと ミチ=N ヅレ=S。
// 区画の opt(灯籠がともった区画の物が効く):
//   magPol: [1, 1]    この区画に着いたとき(やり直しでも)、2人の色をこれにする。5-3① と 5-4② は [1, 1]
//   magBan: [1]       この番号の人の C が効かない(封じ札)。貼り紙は ents の magfuda で出す
//   magPair: true     連名の札。24フレーム以内に2人とも C を押したときだけ効く
//   camHook: 1        運転する金具(drive / cross)と2人が、いつも一緒に入るようにカメラを引く。5-3②③⑤ で使う
//   teach: 1 か 'tani' 'tenjo' 'kotai' 'ura' 'nidan' 'yama' 'mune'  頭の上に「いま押すキー」を出す(look/mag.ts)。
//                     名前の後ろに ! を付けると、その部屋で2回やられてから出す
// タイル: N(朱) S(青緑) M(鉄=どちらの色でも張りつく)。どれも固い。面の範囲は「体の中心」で決まる。
//   途中で色が変わる面は、ents の magswap で範囲を囲む(サイレン・レバー)。動く磁石は maghook(吊り金具)。
// s.x.mag の中身: bond(塊) st[i](張りついている面) fired[i](撃たれて飛んでいる) ft[i](撃たれた印の残り)
// ほかの部品から使う関数:
//   magOf(s)          s.x.mag(無ければ null)      bondOf(s)  塊か null
//   shot(s, i)        i が「撃たれた人」か(発射から60フレーム以内で、まだ着地していない)。鐘・山・番長はこれだけを見る
//   magCatch(k, i)    i を塊や張りつきから外し、動きを止める(取り込むとき)。その後 h.gone=1 にしてよい
//   magFree(k, i, vx, vy)  i をその速さで放り出す(撃たれた印はつかない)
//   magPull(k, i, vx) 床にいる人をその分だけ引きずる(番長の「集合!」)。ふんばっていれば動かない。塊なら塊ごと
//   polAt(k, tx, ty)  そのタイルのいまの色(1 -1 0=鉄や灰色 null=磁石でない)
// 部品を磁石の面にするには: e.mpol(1/-1/0) e.mf(面の向きの文字。上面 t 下面 b 左面 l 右面 r) を持たせる。
//   e.grip=1 なら A で手を離せない  e.mr=吸う距離(px。標準48) e.dx e.dy=そのフレームに動いた量 e.hook=1(1人だけ・歩けない・中央へ寄る)
//
// 自動操作で使う短い道具は levels/solve/ch05/1.ts にある(stickTo turn climb both top stuck)。
// 作るときの注意:
//   ・区画の境目では、その区画に必要な色を magPol で必ず決める(前の区画の色が残って、詰むのを防ぐ)。
//     塊のまま同じ色にされた2人は、弾けずにそっと離れる(60フレーム)。ただし灯籠のそばには床を4タイル以上取る。
//   ・打ち上げの頂点は足が10.0タイル。天井があると頭を打って早く落ちるので、出口の上に3タイル以上あける。
//   ・壁の板は「飛ぶ人がすぐ張りつかない」ように、下の人の頭より上から始める(5-2⑤: 板3〜4、間4、出口は最後の板の下の端+4)。
//   ・動く床と壁の端では、天井を歩く人は端で止まる。降りるのは A。
//   ・地図の文字(部品)を置いたマスの地形は空になる。磁石の床の上に magswap などを置くときは、
//     1つ上の空いたマスに書いて dy: 1 でずらす。
//
// 動きの数値の出どころは設計書3章と検証用の計算機(sim58/mag.mjs)。上がマイナスになっているほかは同じ。
// 計算機から変えた所: 引っぱられたまま着地した人は、床の摩擦で止まる(計算機では滑り続けた)。
//   上の人だけが床に乗った塊も、上の人の足で歩ける。磁石の床から、続きのふつうの床へは歩いて出られる。
import { approach, clamp, len, sign } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { ACC_A, ACC_G, EPS, GRAV_DN, GRAV_UP, HERO_H, HERO_W, MAX_FALL, RUN, T } from '../consts.ts';
import { findEnt, isFree, setBody } from '../hero.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { heroX, hit, sweepX, sweepY } from '../phys.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero, PlatState } from '../state.ts';

/** 手触りの数値。距離は px、速さは px/フレーム、時間はフレーム */
export const MAG = {
  R: 192, KEEP: 240, ACC: 0.7, VMAX: 8, SLIDE: 1.2, // 相方との引き合い(6タイルで始まり、7.5で切れる)
  FLIP: 6, FLIP_CD: 12, C_BUF: 10, FUSE: 24, // C が効くまで・次まで・先行入力・くっつき中の火花
  UP: 16.5, UP_AIR: 12.65, DN_AIR: 4, DROP: 8, // 縦の発射。床から・空中で分かれる(上の人/下の人)・天井からぶら下がった人
  DGX: 6.5, DGY: 12.6, DIAG: 12, // 肩車のずれがこれを超えると斜め
  HX: 6, HY: 5.3, HXB: 9, HYB: 7.6, // 横の発射。ふつう / 片方がふんばる
  LN: 20, FACE_LOCK: 12, HIT: 6, SHOT: 60, // 引き合わない時間・面に吸われない時間・触れてから弾けるまで・「撃たれた人」の時間
  FR: 48, FA: 0.9, FLOOR: 14.1, WALLX: 5, WALLY: 9.2, CEIL: 6, LUMP: 0.8, // 面。吸う距離と強さ、床・壁・天井の弾き
  WF: 1.6, WW: 2.0, WC: 2.4, WJX: 5, WJY: 8.2, // 張りついて歩く速さ(床・壁・天井)と、壁から離れるジャンプ
  J1: 7.4, J2: 10.6, JW: 15, OFF: 20, // 塊のジャンプ(1人/2人)、2人目を待つ時間、肩車のずれの上限
  PAIR: 24, TURN: 6, // 連名の札の待ち時間、位置替えの絵
} as const;

type Face = 't' | 'b' | 'l' | 'r';
/** 張りついている面。id は部品(-1 は地形) */
interface Stick { f: Face; id: number }
export interface Bond {
  v: 0 | 1; // 1=肩車(縦) 0=横並び
  up: 0 | 1; // 縦のとき、上の人
  rt: 0 | 1; // 横のとき、右の人
  off: number; // 肩車の上の人の横ずれ(px)
  fuse: number; // 火花の残り。-1=なし
  req: [number, number]; // C を押した人
  by: number; // 先に押した人
  vx: number;
  vy: number;
  gr: 0 | 1; // 床に支えられている
  jt: number; // 塊のジャンプの1人目からのフレーム。-1=まだ
  jw: number;
  hg?: number; // 上の人だけが床に立ち、下の人が宙づりのフレーム
  vd?: number; // 壁の上へ乗り越える間の、横の速さ
  wj?: number; // 壁から跳んだ勢いが残っている間
}
interface In { x: number; y: number; b: 0 | 1; A: 0 | 1; C: 0 | 1; U: 0 | 1; D: 0 | 1 }
export interface MagState {
  bond: Bond | null;
  st: [Stick | null, Stick | null];
  link: 0 | 1; // 引き合い中(線が実線)
  air: [number, number]; // 空中で相方に引かれている
  vw: [number, number]; // 壁の上へ乗り越えている残り(符号が向き)
  roof: [number, number]; // 引かれて天井に押しつけられている
  drag: [number, number]; // 床を引きずられている
  ln: [number, number]; // 発射・弾かれた直後
  ns: [number, number]; // 面に吸われない残り
  lump: number; // 塊が面に吸われない残り
  fired: [number, number]; // 弾かれて飛んでいる(着地まで)
  ft: [number, number]; // 「撃たれた人」の残り
  q: [number, number]; // 反転するまでの残り
  cd: [number, number];
  cb: [number, number]; // C の先行入力
  jp: [number, number]; // 連名の札で相方を待っている残り
  hit: 0 | 1; // 止まっている時間が終わったら弾ける
  py: [number, number]; // 前のフレームの上下
  in: [In, In];
  v0: [number, number, number, number]; // 基本の操作の前の速さ
  soft: number; // 弾けない残り
  jd: [number, number]; // このフレームに自分で跳んだ
  gr0: [number, number]; // このフレームの初めに床にいた
  own: [number, number]; // このフレーム、動きを引き受けた
  wv: [number, number]; // 塊が前のフレームに書いた速さ(外から変えられたかを見る)
  turn: [number, number]; // 位置替えの絵の残り
  tdx: [number, number];
  tdy: [number, number];
  sec: number;
  t: number; // 縁が始まってからのフレーム
}

const NOIN = (): In => ({ x: 0, y: 0, b: 0, A: 0, C: 0, U: 0, D: 0 });
const z2 = (): [number, number] => [0, 0];
export const magOf = (s: PlatState): MagState | null => s.x.mag ?? null;
export const bondOf = (s: PlatState): Bond | null => s.x.mag?.bond ?? null;
export const shot = (s: PlatState, i: 0 | 1): boolean => !!s.x.mag && s.x.mag.ft[i] > 0;
const cx = (h: Hero): number => h.x + h.w / 2;
const cy = (h: Hero): number => h.y + h.h / 2;
const opt = (k: Ctx): Record<string, any> => k.lv.secs[k.s.sec].opt;

// ── 磁石の面 ──
let swaps: Ent[] = []; // 色を変える範囲(magswap)と、磁石の面を持つ部品。毎フレーム、部品の処理の後に集め直す
let plates: Ent[] = [];
function gather(s: PlatState): void {
  swaps = [];
  plates = [];
  for (const e of s.e) {
    if (e.off || e.gone) continue;
    if (e.minv !== undefined) swaps.push(e);
    if (e.mpol !== undefined && e.mf) plates.push(e);
  }
}
/** 範囲 q の中のタイルが、いま何色になっているか */
export const swapPol = (q: Ent, base: number): number => (base === 0 || q.neu ? 0 : q.minv ? -base : base);
export function polOf(lv: Level, regs: readonly Ent[], tx: number, ty: number): 1 | -1 | 0 | null {
  const c = tileAt(lv, tx, ty);
  if (c !== TL.MAG_N && c !== TL.MAG_S && c !== TL.IRON) return null;
  let p = c === TL.MAG_N ? 1 : c === TL.MAG_S ? -1 : 0;
  for (const q of regs) if (tx * T >= q.x - 1 && tx * T < q.x + q.w - 1 && ty * T >= q.y - 1 && ty * T < q.y + q.h - 1) p = swapPol(q, p);
  return p as 1 | -1 | 0;
}
export const polAt = (k: Ctx, tx: number, ty: number): 1 | -1 | 0 | null => polOf(k.lv, swaps, tx, ty);

interface Near { f: Face; id: number; d: number; pol: number }
/** 近い磁石の面。体の中心が面の範囲にある物だけ。近い順 */
function faces(k: Ctx, h: Hero, i: number): Near[] {
  const { lv } = k;
  const out: Near[] = [];
  const X = cx(h);
  const Y = cy(h);
  const put = (f: Face, d: number, tx: number, ty: number) => {
    if (d < -1.5 || d > MAG.FR) return;
    const pol = polAt(k, tx, ty);
    if (pol !== null) out.push({ f, id: -1, d, pol });
  };
  const c = Math.floor(X / T);
  const r = Math.floor(Y / T);
  // 体の中心から4方向へ見て、最初に当たった固いタイルが磁石なら、その面
  for (let y = r + 1; y * T - (h.y + h.h) <= MAG.FR; y++) if (isSolidCode(tileAt(lv, c, y))) { put('t', y * T - (h.y + h.h), c, y); break; }
  for (let y = r - 1; h.y - (y + 1) * T <= MAG.FR; y--) if (isSolidCode(tileAt(lv, c, y))) { put('b', h.y - (y + 1) * T, c, y); break; }
  for (let x = c + 1; x * T - (h.x + h.w) <= MAG.FR; x++) if (isSolidCode(tileAt(lv, x, r))) { put('l', x * T - (h.x + h.w), x, r); break; }
  for (let x = c - 1; h.x - (x + 1) * T <= MAG.FR; x--) if (isSolidCode(tileAt(lv, x, r))) { put('r', h.x - (x + 1) * T, x, r); break; }
  for (const e of plates) {
    if (e.hook && e.who >= 0 && e.who !== i) continue; // 吊り金具は1人だけ
    const R = e.mr ?? MAG.FR;
    const ox = Math.min(h.x + h.w, e.x + e.w) - Math.max(h.x, e.x);
    const oy = Math.min(h.y + h.h, e.y + e.h) - Math.max(h.y, e.y);
    const add = (f: Face, d: number, lo: number) => {
      if (e.mf.includes(f) && d >= lo && d <= R) out.push({ f, id: e.id, d, pol: e.mpol });
    };
    if (ox >= 8 && (e.hook || (X >= e.x && X <= e.x + e.w))) {
      add('t', e.y - h.y - h.h, -1.5);
      add('b', h.y - e.y - e.h, e.hook ? -14 : -1.5);
    }
    if (oy >= 8 && Y >= e.y && Y <= e.y + e.h) {
      add('l', e.x - h.x - h.w, -1.5);
      add('r', h.x - e.x - e.w, -1.5);
    }
  }
  return out.sort((a, b) => a.d - b.d);
}
/** 面の外向き */
export const OUT: Record<Face, [number, number]> = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] };
const diff = (h: Hero, pol: number): boolean => pol !== h.pol;

/** 張りついている面の、いまの色。もう無ければ null */
function stickPol(k: Ctx, h: Hero, st: Stick): number | null {
  if (st.id >= 0) {
    const e = findEnt(k.s, st.id);
    return e && !e.off && !e.gone && e.mpol !== undefined ? e.mpol : null;
  }
  const [nx, ny] = OUT[st.f];
  const at = (x: number, y: number) => polAt(k, Math.floor((x - nx * (h.w / 2 + 3)) / T), Math.floor((y - ny * (h.h / 2 + 3)) / T));
  return at(cx(h), cy(h));
}
/** 張りついたまま、体の中心が (dx,dy) 動いた先にも面が続いているか。床では、続きがふつうの床なら 2 */
function faceOn(k: Ctx, h: Hero, st: Stick, dx: number, dy: number): 0 | 1 | 2 {
  if (st.id >= 0) {
    const e = findEnt(k.s, st.id);
    if (!e) return 0;
    const v = st.f === 't' || st.f === 'b' ? cx(h) + dx - e.x : cy(h) + dy - e.y;
    return v >= 0 && v <= (st.f === 't' || st.f === 'b' ? e.w : e.h) ? 1 : 0;
  }
  const [nx, ny] = OUT[st.f];
  const tx = Math.floor((cx(h) + dx - nx * (h.w / 2 + 3)) / T);
  const ty = Math.floor((cy(h) + dy - ny * (h.h / 2 + 3)) / T);
  if (polAt(k, tx, ty) !== null) return 1;
  return st.f === 't' && isSolidCode(tileAt(k.lv, tx, ty)) ? 2 : 0;
}

// ── 動かす ──
/** 何人かを、形を保ったまま動かす。ぶつかった向きを返す */
function slide(k: Ctx, hs: Hero[], dx: number, dy: number): { x: boolean; y: boolean; kind: number; ent: Ent | null } {
  const r = { x: false, y: false, kind: 0, ent: null as Ent | null };
  if (dy) {
    let lim = dy;
    for (const h of hs) {
      const d = sweepY(k.s, k.lv, h, dy, h.drop > 0);
      if (Math.abs(d) < Math.abs(lim) - EPS || (hit.kind && !r.kind)) {
        r.kind = hit.kind;
        r.ent = hit.ent;
      }
      if (Math.abs(d) < Math.abs(lim) || d * dy < 0) lim = d;
    }
    for (const h of hs) h.y += lim;
    r.y = Math.abs(lim) < Math.abs(dy) - EPS;
  }
  if (dx) {
    let lim = dx;
    for (const h of hs) {
      const d = sweepX(k.s, k.lv, h, dx);
      if (Math.abs(d) < Math.abs(lim)) lim = d;
    }
    for (const h of hs) h.x += lim;
    r.x = Math.abs(lim) < Math.abs(dx) - EPS;
  }
  return r;
}
/** 壁を登り切った。その先が開いていれば、上へ乗り越える */
function vault(k: Ctx, h: Hero, st: Stick, up: boolean): boolean {
  if (!up || st.id >= 0 || (st.f !== 'l' && st.f !== 'r')) return false;
  const tx = Math.floor((cx(h) - OUT[st.f][0] * (h.w / 2 + 3)) / T);
  const ty = Math.floor((cy(h) - MAG.WW) / T);
  return !isSolidCode(tileAt(k.lv, tx, ty)) && !isSolidCode(tileAt(k.lv, tx, ty - 1));
}
/** 足の下に床がある。0=ない 1=地形 2=部品 */
function floorUnder(k: Ctx, h: Hero): number {
  const d = sweepY(k.s, k.lv, h, 1, h.drop > 0);
  return d < 1 - EPS ? hit.kind || 1 : 0;
}
const held = (k: Ctx, m: MagState, i: 0 | 1): boolean => !!m.st[i] || floorUnder(k, k.s.h[i]) > 0;
const free = (k: Ctx, h: Hero): boolean => isFree(k.s, k.lv, h, h);

function detach(m: MagState, i: 0 | 1, ns = 0): void {
  m.st[i] = null;
  if (ns) m.ns[i] = ns;
}
/** 面に弾かれる(1人) */
function bounce(k: Ctx, m: MagState, i: 0 | 1, f: Face): void {
  const h = k.s.h[i];
  const [nx, ny] = OUT[f];
  k.fx('mag_boing', cx(h) - nx * 13, cy(h) - ny * 17, i, f === 't' ? 1 : f === 'b' ? 2 : 3);
  m.st[i] = null;
  m.ln[i] = f === 't' ? 10 : 14;
  m.ns[i] = 0;
  if (f === 't') h.vy = -MAG.FLOOR;
  else if (f === 'b') h.vy = MAG.CEIL;
  else {
    h.vx = nx * MAG.WALLX;
    h.vy = -MAG.WALLY;
  }
  h.on = 0;
  h.coy = 0;
  h.jumped = 0;
  m.fired[i] = 1;
}
/** 発射された人に印をつける。by=押した人 */
function fire(k: Ctx, m: MagState, i: 0 | 1, vx: number, vy: number, by: number): void {
  const h = k.s.h[i];
  h.vx = vx;
  h.vy = vy;
  h.on = 0;
  h.onId = -1;
  h.coy = 0;
  h.jumped = 0;
  h.grab = 0;
  h.air = 0;
  if (vx) h.face = vx > 0 ? 1 : -1;
  m.st[i] = null;
  m.ln[i] = MAG.LN;
  m.fired[i] = 1;
  m.ft[i] = MAG.SHOT;
  m.air[i] = 0;
  if (by >= 0 && by !== i) {
    h.pushT = 50;
    k.s.st.utta[by]++;
  }
}

// ── 発射 ──
function launchV(k: Ctx, m: MagState, u: 0 | 1, off: number, upStuck: boolean, lowHeld: boolean, by: number): void {
  const l = (1 - u) as 0 | 1;
  const U = k.s.h[u];
  const L = k.s.h[l];
  const X = cx(U);
  if (upStuck) {
    // 天井の人にぶら下がっていた人は、真下へ
    fire(k, m, l, 0, MAG.DROP, by);
    k.fx('mag_fire', cx(L), L.y, l, 3);
    return;
  }
  const diag = Math.abs(off) > MAG.DIAG;
  const sg = sign(off);
  if (lowHeld) {
    fire(k, m, u, diag ? sg * MAG.DGX : 0, -(diag ? MAG.DGY : MAG.UP), by);
    L.vx = 0;
    k.fx('mag_fire', X, U.y + U.h, u, diag ? (sg > 0 ? 4 : 5) : 0);
  } else {
    fire(k, m, u, diag ? sg * MAG.DGX * 0.7 : 0, -MAG.UP_AIR, by);
    fire(k, m, l, 0, MAG.DN_AIR, -1);
    k.fx('mag_fire', X, U.y + U.h, u, 0);
  }
}
function launchH(k: Ctx, m: MagState, r: 0 | 1, by: number): void {
  const l = (1 - r) as 0 | 1;
  const R = k.s.h[r];
  const L = k.s.h[l];
  const firm = (i: 0 | 1) => !!m.st[i] || (m.in[i].b === 1 && floorUnder(k, k.s.h[i]) > 0);
  const fr = firm(r);
  const fl = firm(l);
  const x = (cx(R) + cx(L)) / 2;
  if (fr && fl) {
    m.ln = [10, 10];
    k.fx('mag_hanare', x, cy(R), 0);
    return;
  }
  if (!fr) fire(k, m, r, fl ? MAG.HXB : MAG.HX, -(fl ? MAG.HYB : MAG.HY), by);
  if (!fl) fire(k, m, l, -(fr ? MAG.HXB : MAG.HX), -(fr ? MAG.HYB : MAG.HY), by);
  if (!fr) k.fx('mag_fire', x, cy(R), r, 1);
  if (!fl) k.fx('mag_fire', x, cy(L), l, 2);
}
/** 塊が同じ色になって分かれる */
function split(k: Ctx, m: MagState): void {
  const b = m.bond!;
  const by = b.by;
  const hv: [boolean, boolean] = [held(k, m, 0), held(k, m, 1)];
  m.bond = null;
  for (const h of k.s.h) h.grab = 0;
  k.s.st.power[by as 0 | 1]++;
  if (b.v) launchV(k, m, b.up, b.off, !!m.st[b.up], hv[1 - b.up], by);
  else launchH(k, m, b.rt, by);
  k.stop(3);
}
/** 同じ色どうしが触れて、少し止まった後に弾ける */
function launchTouch(k: Ctx, m: MagState): void {
  const [a, b] = k.s.h;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dy) / HERO_H > Math.abs(dx) / HERO_W) {
    const u = (dy < 0 ? 1 : 0) as 0 | 1;
    const l = (1 - u) as 0 | 1;
    const st = m.st[u];
    launchV(k, m, u, k.s.h[u].x - k.s.h[l].x, !!st && st.f === 'b', held(k, m, l), -1);
  } else launchH(k, m, dx > 0 ? 1 : 0, -1);
}

// ── 塊 ──
function makeBond(k: Ctx, m: MagState): void {
  const { s, lv } = k;
  const [a, b] = s.h;
  for (const i of [0, 1] as const) if (s.h[i].h !== HERO_H) setBody(s, lv, i, HERO_W, HERO_H);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const v = Math.abs(dy) / HERO_H > Math.abs(dx) / HERO_W;
  const up = (v && dy < 0 ? 1 : 0) as 0 | 1;
  const rt = (!v && dx > 0 ? 1 : 0) as 0 | 1;
  const hard = Math.max(len(a.vx, a.vy), len(b.vx, b.vy));
  const bd: Bond = {
    v: v ? 1 : 0, up, rt, off: v ? clamp(s.h[up].x - s.h[1 - up].x, -MAG.OFF, MAG.OFF) : 0,
    fuse: -1, req: [0, 0], by: 0, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, gr: 0, jt: -1, jw: -1,
  };
  const sup = [!!(a.on || m.st[0]), !!(b.on || m.st[1])];
  if (sup[0] || sup[1]) {
    bd.vx = 0;
    bd.vy = 0;
  }
  // 支えのある方を動かさず、もう片方を合わせる
  const mv = (sup[0] !== sup[1] ? (sup[0] ? 1 : 0) : a.y < b.y ? 0 : 1) as 0 | 1;
  const M = s.h[mv];
  const old = [M.x, M.y];
  seat(s, bd, mv);
  if (!free(k, M)) {
    const y = M.y;
    let ok = false;
    for (const o of [2, -2, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20, 24, -24]) {
      M.y = y - o;
      if (free(k, M)) {
        ok = true;
        break;
      }
    }
    if (!ok) {
      M.x = old[0];
      M.y = old[1];
    }
  }
  // 床の人に、下から吸い上げられた。ぶら下げたままにせず、横に立たせる
  const lo = (1 - up) as 0 | 1;
  if (v && s.h[up].on && !m.st[up] && !m.st[lo] && !floorUnder(k, s.h[lo])) {
    const L = s.h[lo];
    const at = [L.x, L.y];
    const sg = at[0] !== s.h[up].x ? sign(at[0] - s.h[up].x) : -s.h[up].face;
    for (const q of [sg, -sg]) {
      L.x = s.h[up].x + q * HERO_W;
      L.y = s.h[up].y;
      if (free(k, L)) {
        bd.v = 0;
        bd.rt = (q > 0 ? lo : up) as 0 | 1;
        m.turn[lo] = MAG.TURN;
        m.tdx[lo] = at[0] - L.x;
        m.tdy[lo] = at[1] - L.y;
        break;
      }
      L.x = at[0];
      L.y = at[1];
    }
  }
  m.bond = bd;
  m.ln = [0, 0];
  m.q = [0, 0];
  m.cb = [0, 0];
  m.fired = [0, 0];
  m.ft = [0, 0];
  m.air = [0, 0];
  for (const h of s.h) {
    h.vx = bd.vx;
    h.vy = bd.vy;
    h.grab = 0;
  }
  m.wv = [bd.vx, bd.vy];
  k.fx('mag_gotsun', (cx(a) + cx(b)) / 2, (cy(a) + cy(b)) / 2, v ? 1 : 0, hard);
}
/** 塊の形どおりの場所へ i を置く */
function seat(s: PlatState, b: Bond, i: 0 | 1): void {
  const h = s.h[i];
  const o = s.h[1 - i];
  if (b.v) {
    h.x = o.x + (i === b.up ? b.off : -b.off);
    h.y = o.y + (i === b.up ? -HERO_H : HERO_H);
  } else {
    h.x = o.x + (i === b.rt ? HERO_W : -HERO_W);
    h.y = o.y;
  }
}
/** 塊をほどく(弾けない) */
export function unbond(m: MagState): void {
  m.bond = null;
}
/** 支えのない方の位置替え。to: 1=上 -1=下 0=横 */
function swapPos(k: Ctx, m: MagState, i: 0 | 1, to: number, quiet = false): void {
  const b = m.bond!;
  const h = k.s.h[i];
  const o = k.s.h[1 - i];
  const old = [h.x, h.y];
  const R: [number, number] = [HERO_W, 0];
  const L: [number, number] = [-HERO_W, 0];
  for (const [dx, dy] of to ? [[0, -to * HERO_H]] : m.in[i].x < 0 ? [L, R] : m.in[i].x > 0 || h.face > 0 ? [R, L] : [L, R]) {
    h.x = o.x + dx;
    h.y = o.y + dy;
    if (!free(k, h)) continue;
    b.v = to ? 1 : 0;
    if (to) {
      b.up = (to > 0 ? i : 1 - i) as 0 | 1;
      b.off = 0;
    } else b.rt = (dx > 0 ? i : 1 - i) as 0 | 1;
    m.st[i] = null;
    m.turn[i] = MAG.TURN;
    m.tdx[i] = old[0] - h.x;
    m.tdy[i] = old[1] - h.y;
    k.fx('mag_kuru', cx(h), cy(h), i);
    return;
  }
  h.x = old[0];
  h.y = old[1];
  if (!quiet) k.fx('mag_dame', cx(h), cy(h), i);
}
function lumpBounce(k: Ctx, m: MagState, f: Face): void {
  const b = m.bond!;
  const [a, q] = k.s.h;
  m.st = [null, null];
  m.lump = 8;
  if (f === 't') b.vy = -MAG.FLOOR;
  else if (f === 'b') b.vy = MAG.CEIL;
  else {
    b.vx = OUT[f][0] * MAG.WALLX * MAG.LUMP;
    // 連名の札の煙突では、弾かれる勢いだけで1人が登っていけないように、上向きは弱い
    b.vy = opt(k).magPair ? -2.5 : -MAG.WALLY * MAG.LUMP;
  }
  b.gr = 0;
  const low = b.v ? k.s.h[1 - b.up] : a;
  k.fx('mag_boing', (cx(a) + cx(q)) / 2 - OUT[f][0] * 26, f === 't' ? low.y + low.h : f === 'b' ? Math.min(a.y, q.y) : (cy(a) + cy(q)) / 2, 2, f === 't' ? 1 : f === 'b' ? 2 : 3);
}
/** 肩車のずれを d だけ変える */
function shiftOff(k: Ctx, b: Bond, i: 0 | 1, d: number): void {
  const no = b.off + (i === b.up ? d : -d);
  if (Math.abs(no) > MAG.OFF) return;
  const h = k.s.h[i];
  h.x += d;
  if (free(k, h)) b.off = no;
  else h.x -= d;
}

function stepBond(k: Ctx, m: MagState): void {
  const { s } = k;
  const b = m.bond!;
  const P = s.h;
  // 外から速さを変えられた(バネ・風など)
  for (const i of [0, 1] as const) {
    if (Math.abs(m.v0[i * 2] - m.wv[0]) > 0.01) b.vx = m.v0[i * 2];
    if (Math.abs(m.v0[i * 2 + 1] - m.wv[1]) > 0.01) {
      b.vy = m.v0[i * 2 + 1];
      if (b.vy < 0) b.gr = 0;
    }
  }
  // 動く床に運ばれるなどしてずれたら、支えのある方に合わせる
  {
    const base = (m.st[0] ? 0 : m.st[1] ? 1 : b.v ? 1 - b.up : floorUnder(k, P[1]) && !floorUnder(k, P[0]) ? 1 : 0) as 0 | 1;
    const h = P[1 - base];
    const old = [h.x, h.y];
    seat(s, b, (1 - base) as 0 | 1);
    const gap = Math.abs(h.x - old[0]) + Math.abs(h.y - old[1]);
    if (gap > EPS && !free(k, h)) {
      h.x = old[0];
      h.y = old[1];
      if (gap > 20) {
        unbond(m);
        return stepFree(k, m, 0), stepFree(k, m, 1);
      }
    }
  }
  // 張りついている面の色が変わった
  for (const i of [0, 1] as const) {
    const st = m.st[i];
    if (!st) continue;
    const pol = stickPol(k, P[i], st);
    if (pol === null) m.st[i] = null;
    else if (!diff(P[i], pol)) lumpBounce(k, m, st.f);
  }
  let anch = (m.st[0] ? 0 : m.st[1] ? 1 : -1) as -1 | 0 | 1;
  // 近くの面。相方が間にいる面には反応しない
  let pulled = false;
  if (anch < 0 && m.lump <= 0) {
    let best: Near | null = null;
    let bi: 0 | 1 = 0;
    const list: Near[][] = [[], []];
    for (const i of [0, 1] as const) {
      list[i] = faces(k, P[i], i).filter((F) => (b.v ? (i === b.up ? F.f !== 't' : F.f !== 'b') : i === b.rt ? F.f !== 'r' : F.f !== 'l'));
      for (const F of list[i]) if (diff(P[i], F.pol) && (!best || F.d < best.d)) {
        best = F;
        bi = i;
      }
    }
    if (best) {
      if (best.d <= 1.5) {
        stick(k, m, bi, best);
        const e = best.id >= 0 ? findEnt(s, best.id) : null;
        if (e?.hook) {
          const d = e.y + e.h - P[bi].y;
          P[0].y += d;
          P[1].y += d;
        }
        b.vx = 0;
        b.vy = 0;
        return finishBond(k, m);
      }
      if (!b.gr) {
        const [nx, ny] = OUT[best.f];
        b.vx -= nx * MAG.FA;
        b.vy -= ny * MAG.FA;
        pulled = true;
      }
    } else
      out: for (const i of [0, 1] as const)
        for (const F of list[i])
          if (!diff(P[i], F.pol) && F.d <= 1.5 && !(F.f === 't' && b.vy < -0.5)) {
            lumpBounce(k, m, F.f);
            break out;
          }
  }
  if (m.lump > 0) m.lump--;
  const fl = [floorUnder(k, P[0]), floorUnder(k, P[1])];
  const sup = [!!(m.st[0] || fl[0]), !!(m.st[1] || fl[1])];
  // 位置替え。面に張りついていない人の ↑↓
  for (const i of [0, 1] as const) {
    if (!(m.in[i].U || m.in[i].D) || m.st[i] || m.in[i].A) continue;
    const want = m.in[i].U ? 1 : -1;
    if (b.v && (want < 0) === (b.up === i)) swapPos(k, m, i, 0);
    else if (!b.v) swapPos(k, m, i, want);
    else continue;
    return finishBond(k, m);
  }
  anch = (m.st[0] ? 0 : m.st[1] ? 1 : -1) as -1 | 0 | 1;
  if (anch >= 0) {
    const ai = anch as 0 | 1;
    const h = P[ai];
    const st = m.st[ai]!;
    const e = st.id >= 0 ? findEnt(s, st.id) : null;
    const q = m.in[ai];
    const ex = e?.dx ?? 0;
    const ey = e?.dy ?? 0;
    if (q.A && st.f !== 't' && !e?.grip) {
      m.st = [null, null];
      m.lump = e?.hook ? 40 : 12;
      b.vy = st.f === 'b' ? 1 : -MAG.WJY;
      b.vx = OUT[st.f][0] * MAG.WJX;
      b.wj = 45;
      b.vd = 0;
      k.fx(st.f === 'b' ? 'mag_hanasu' : 'jump', cx(h), cy(h), ai);
      return finishBond(k, m);
    }
    let mx = 0;
    let my = 0;
    if (e?.hook) mx = clamp(e.x + e.w / 2 - cx(h), -1.5, 1.5);
    else if (st.f === 'b') mx = q.x * MAG.WC;
    else if (st.f === 't') mx = q.x * MAG.WF;
    else my = q.y * MAG.WW;
    if (!e?.hook && (mx || my)) {
      const on = faceOn(k, h, st, mx, my);
      if (on === 2) m.st[ai] = null; // 磁石の床から、ふつうの床へ
      else if (!on && vault(k, h, st, my < 0)) {
        m.st = [null, null];
        m.lump = 24;
        b.vy = -9;
        b.vx = -OUT[st.f][0] * 2.6;
        b.vd = b.vx;
        b.wj = 34;
        k.fx('mag_hop2', cx(h), h.y + h.h, ai);
        return finishBond(k, m);
      }
      else if (!on) mx = my = 0;
    }
    if (b.v) {
      const o = (1 - ai) as 0 | 1;
      let d = m.in[o].x;
      if (!d && (st.f === 'l' || st.f === 'r') && b.off) d = -sign(b.off) * (o === b.up ? 1 : -1);
      if (d) shiftOff(k, b, o, d);
    }
    slide(k, P, mx + ex, 0);
    slide(k, P, 0, e?.hook ? e.y + e.h - h.y : my + ey);
    if (e?.hook && (Math.abs(h.y - e.y - e.h) > 1.5 || Math.abs(cx(h) - e.x - e.w / 2) > 16)) {
      m.st[ai] = null; // 壁にこすって、金具から外れた
      m.lump = 20;
      k.fx('mag_hanasu', cx(h), h.y, ai);
    }
    b.vx = 0;
    b.vy = 0;
    b.gr = 0;
    return finishBond(k, m);
  }
  // 支えのある人の足で動く
  const low = [sup[0] && !(b.v && b.up === 0), sup[1] && !(b.v && b.up === 1)];
  const top = b.v && sup[b.up] && !low[1 - b.up];
  // 崖の上の人にぶら下がったまま困っていたら、横に立たせる
  b.hg = top ? (b.hg ?? 0) + 1 : 0;
  if (b.hg > 14 && b.hg % 10 === 0) {
    swapPos(k, m, (1 - b.up) as 0 | 1, 0, true);
    if (!b.v) return finishBond(k, m);
  }
  const mover: -1 | 0 | 1 = top ? b.up : low[0] !== low[1] ? (low[0] ? 0 : 1) : -1;
  const ix = mover >= 0 ? m.in[mover as 0 | 1].x : (m.in[0].x + m.in[1].x) / 2;
  const g = low[0] || low[1] || top;
  b.gr = g ? 1 : 0;
  if (b.v && low[1 - b.up] && m.in[b.up].x) shiftOff(k, b, b.up, m.in[b.up].x);
  const tx = ix * RUN;
  if (b.wj && --b.wj === 0) b.vd = 0;
  if (!g && (Math.abs(b.vx) > RUN || b.wj) && ix === 0) b.vx = approach(b.vx, 0, 0.04);
  else b.vx = approach(b.vx, tx, g ? ACC_G : ACC_A);
  if (b.vd) b.vx = b.vd;
  // ジャンプ。15フレーム以内に2人とも押せば高い
  if (b.jt >= 0) b.jt++;
  for (const i of [0, 1] as const) {
    if (!m.in[i].A) continue;
    const plank = g && k.pads[i].y > 0 && onPlank(k);
    if (plank) {
      for (const h of P) h.drop = 9;
      b.vy = 1.5;
      b.gr = 0;
    } else if (g && b.jt < 0) {
      b.vy = -MAG.J1;
      b.jt = 0;
      b.jw = i;
      s.st.jumps[i]++;
      k.fx('mag_hop', (cx(P[0]) + cx(P[1])) / 2, Math.max(P[0].y, P[1].y) + HERO_H, i);
    } else if (b.jt >= 0 && b.jt <= MAG.JW && b.jw !== i) {
      b.vy = -MAG.J2;
      b.jt = 99;
      s.st.jumps[i]++;
      k.fx('mag_hop2', (cx(P[0]) + cx(P[1])) / 2, Math.max(P[0].y, P[1].y) + HERO_H, i);
    }
  }
  if (!pulled) b.vy = fall(b.vy);
  const vy = b.vy;
  const r = slide(k, P, b.vx, b.vy);
  if (r.y) {
    if (vy > 0) {
      if (b.jt >= 0 || !g) k.fx(vy > 8.6 ? 'land_hard' : 'land', (cx(P[0]) + cx(P[1])) / 2, Math.max(P[0].y, P[1].y) + HERO_H, 0);
      b.jt = -1;
      b.gr = 1;
    } else if (vy < -3) k.fx('bonk', cx(P[0]), Math.min(P[0].y, P[1].y), 0);
    b.vy = 0;
  }
  if (r.x) b.vx = 0;
  finishBond(k, m);
}
/** 塊が、すり抜け床の上だけに乗っているか */
function onPlank(k: Ctx): boolean {
  for (const h of k.s.h) if (sweepY(k.s, k.lv, h, 1, true) < 1 - EPS) return false;
  return true;
}
/** 塊の2人の体の値を、塊に合わせる */
function finishBond(k: Ctx, m: MagState): void {
  const b = m.bond;
  if (!b) return;
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    h.vx = b.vx;
    h.vy = b.vy;
    h.grab = 0;
    h.coy = 0;
    h.jumped = 0;
    const st = m.st[i];
    if (st) {
      h.on = 1;
      h.onId = -1;
      continue;
    }
    const f = b.vy >= 0 ? floorUnder(k, h) : 0;
    h.on = f === 2 ? 2 : f ? 1 : 0;
    h.onId = f === 2 && hit.ent ? hit.ent.id : -1;
    if (!f && b.v && b.up === i) h.on = 3;
  }
  // 横並びで片方が宙にはみ出していても、支えられている
  if (!b.v && !!k.s.h[0].on !== !!k.s.h[1].on) for (const h of k.s.h) if (!h.on) h.on = 3;
  for (const h of k.s.h) if (m.in[h.who].x && h.on !== 3) h.face = m.in[h.who].x as 1 | -1;
  m.wv = [b.vx, b.vy];
}
const fall = (v: number): number => Math.min(MAX_FALL, v + (v < 0 ? GRAV_UP : GRAV_DN));

function stick(k: Ctx, m: MagState, i: 0 | 1, F: Near): void {
  const h = k.s.h[i];
  m.st[i] = { f: F.f, id: F.id };
  m.fired[i] = 0;
  m.ft[i] = 0;
  m.air[i] = 0;
  const e = F.id >= 0 ? findEnt(k.s, F.id) : null;
  if (e?.hook) e.who = i;
  const [nx, ny] = OUT[F.f];
  k.fx('mag_pita', cx(h) - nx * 13, cy(h) - ny * 17, i, F.f === 't' ? 0 : F.f === 'b' ? 1 : F.f === 'l' ? 2 : 3);
}

// ── 1人のとき ──
/** 張りついて歩く。続けて張りついているなら true */
function stepStick(k: Ctx, m: MagState, i: 0 | 1): boolean {
  const h = k.s.h[i];
  const st = m.st[i]!;
  const q = m.in[i];
  const pol = stickPol(k, h, st);
  const e = st.id >= 0 ? findEnt(k.s, st.id) : null;
  const ex = e?.dx ?? 0;
  const ey = e?.dy ?? 0;
  if (pol === null) detach(m, i, 12);
  else if (!diff(h, pol)) {
    if (e?.hook) h.vx = ex; // 金具から落とされたら、金具の勢いのまま
    bounce(k, m, i, st.f);
    if (m.q[i] === -1) k.s.st.osuna[i]++; // 自分で C を押して落ちた
  } else if (q.A && st.f !== 't' && !e?.grip) {
    detach(m, i, e?.hook ? 40 : 12); // 吊り金具は遠くから吸うので、しばらくつかまらない
    h.vx = st.f === 'b' ? ex : OUT[st.f][0] * MAG.WJX;
    h.vy = st.f === 'b' ? ey + 1 : -MAG.WJY;
    h.air = 0;
    if (st.f !== 'b') {
      h.face = OUT[st.f][0] as 1 | -1;
      m.fired[i] = 1;
    }
    k.fx(st.f === 'b' ? 'mag_hanasu' : 'jump', cx(h), cy(h), i);
  } else {
    let mx = 0;
    let my = 0;
    if (e?.hook) mx = clamp(e.x + e.w / 2 - cx(h), -1.5, 1.5);
    else if (st.f === 'b') mx = q.x * MAG.WC;
    else if (st.f === 't') mx = q.x * MAG.WF;
    else my = q.y * MAG.WW;
    if (!e?.hook && (mx || my)) {
      const on = faceOn(k, h, st, mx, my);
      if (on === 2) detach(m, i);
      else if (!on && vault(k, h, st, my < 0)) {
        detach(m, i, 20);
        h.vx = -OUT[st.f][0] * 2.6;
        m.vw[i] = -OUT[st.f][0] * 24;
        h.vy = -7.5;
        h.air = 0;
        m.ln[i] = 14;
        m.fired[i] = 1;
        h.on = 0;
        h.grab = 0;
        k.fx('jump', cx(h), cy(h), i);
        return false;
      }
      else if (!on) mx = my = 0;
    }
    slide(k, [h], mx + ex, 0);
    slide(k, [h], 0, e?.hook ? e.y + e.h - h.y : my + ey);
    if (e?.hook && (Math.abs(h.y - e.y - e.h) > 1.5 || Math.abs(cx(h) - e.x - e.w / 2) > 16)) {
      detach(m, i, 20);
      k.fx('mag_hanasu', cx(h), h.y, i);
    }
    if (q.x) h.face = q.x as 1 | -1;
    // 絵のために、歩いた速さを残す
    h.vx = m.st[i] && !e?.hook && st.f !== 'l' && st.f !== 'r' ? mx : 0;
    h.vy = 0;
    h.on = 1;
    h.onId = -1;
    h.grab = 0;
    h.air = 0;
    m.own[i] = 1;
    return true;
  }
  h.grab = 0;
  h.on = 0;
  return false;
}

function stepFree(k: Ctx, m: MagState, i: 0 | 1): void {
  const { s } = k;
  const h = s.h[i];
  const o = s.h[1 - i];
  const q = m.in[i];
  m.own[i] = 0;
  m.drag[i] = 0;
  const was = !!m.st[i];
  if (was) {
    if (stepStick(k, m, i)) return;
    m.gr0[i] = 0;
  }
  const gr = m.gr0[i] === 1 && !m.jd[i];
  const list = faces(k, h, i);
  let pulled = false;
  let vx = was ? h.vx : m.v0[i * 2];
  let vy = was ? h.vy : m.v0[i * 2 + 1];
  let mine = m.fired[i] === 1 || m.ln[i] > 0 || was; // 飛んでいる間の操作は、ふだんと違う
  if (m.ns[i] === 0 && m.ln[i] <= MAG.LN - MAG.FACE_LOCK)
    for (const F of list)
      if (diff(h, F.pol) && (F.d <= 1.5 || !gr || F.f === 't')) {
        if (F.d <= 1.5) {
          const e = F.id >= 0 ? findEnt(s, F.id) : null;
          stick(k, m, i, F);
          if (e?.hook) h.y = e.y + e.h;
          h.vx = 0;
          h.vy = 0;
          h.on = 1;
          h.onId = -1;
          h.grab = 0;
          h.jumped = 0;
          m.own[i] = 1;
          return;
        }
        if (!gr) {
          const [nx, ny] = OUT[F.f];
          vx -= nx * MAG.FA;
          vy -= ny * MAG.FA;
          pulled = true;
        }
        break;
      }
  if (m.ln[i] < 14)
    for (const F of list)
      if (!diff(h, F.pol) && F.d <= 1.5 && !(F.f === 't' && vy < -0.5) && !(F.f === 'b' && vy > 0.5)) {
        h.vx = vx;
        bounce(k, m, i, F.f);
        vx = h.vx;
        vy = h.vy;
        mine = true;
        if (gr) h.vy = fall(vy);
        break;
      }
  // 相方との引き合い
  const dx = cx(o) - cx(h);
  const dy = cy(o) - cy(h);
  const d = len(dx, dy);
  const link = !pulled && h.pol !== o.pol && !o.gone && d <= (m.link ? MAG.KEEP : MAG.R) && d > 1 && m.ln[0] === 0 && m.ln[1] === 0 && !m.bond;
  const air0 = m.air[i];
  m.air[i] = 0;
  if (link) {
    if (gr && h.on) {
      // 床の上では、引かれる方へずるずる滑る。ふんばれば動かない
      if (h.grab !== 2 && Math.abs(dx) > 4 && sign(q.x) !== sign(dx)) {
        heroX(s, k.lv, i, sign(dx) * MAG.SLIDE);
        m.drag[i] = 1;
        s.st.zuru[i]++;
        if (h.pushT < 3 && m.t % 6 === 0) k.fx('mag_zuru', cx(h), h.y + h.h, i, sign(dx));
      }
    } else if (!m.jd[i]) {
      const n = d || 1;
      if (!air0) k.fx('mag_hiku', cx(h), cy(h), i);
      vx += (dx / n) * MAG.ACC;
      vy += (dy / n) * MAG.ACC;
      const sp = len(vx, vy);
      if (sp > MAG.VMAX) {
        vx *= MAG.VMAX / sp;
        vy *= MAG.VMAX / sp;
      }
      m.air[i] = 1;
      if (m.roof[i]) vx = approach(vx, q.x * RUN, ACC_G); // 天井に押しつけられている間は、床と同じように走れる
      else if (q.x && vx * q.x < RUN) vx += q.x * 0.28;
      pulled = true;
    }
  }
  if (gr || (m.jd[i] && !mine) || (!mine && !pulled)) {
    return; // 基本の操作のまま(床から弾かれたときの速さは bounce が入れてある)
  }
  if (!m.air[i]) vx = airCtrl(m, i, vx);
  if (m.vw[i]) {
    vx = sign(m.vw[i]) * 2.6;
    m.vw[i] -= sign(m.vw[i]);
  }
  if (!pulled) vy = fall(vy);
  h.vx = vx;
  h.vy = vy;
  h.jumped = 0;
  if (h.vx && Math.abs(h.vx) > 1 && !q.x) h.face = h.vx > 0 ? 1 : -1;
}
/** 弾かれて飛んでいる間の横の操作。勢いは少しずつしか落ちない */
function airCtrl(m: MagState, i: 0 | 1, vx: number): number {
  if (m.ln[i] > 12) return vx;
  const x = m.in[i].x;
  if (Math.abs(vx) > RUN) {
    const g = sign(vx);
    return vx - g * (x === g ? 0.03 : x === 0 ? 0.08 : 0.25);
  }
  return approach(vx, x * RUN, ACC_A);
}

/** 色を変える */
function turnPol(k: Ctx, m: MagState, i: 0 | 1): void {
  const h = k.s.h[i];
  h.pol = h.pol === 1 ? -1 : 1;
  k.fx('mag_pol', cx(h), cy(h), i, h.pol);
}
export const banned = (k: { s: PlatState; lv: Level }, i: number): boolean => !!(k.lv.secs[k.s.sec].opt.magBan as number[] | undefined)?.includes(i);

/** 運転席(金具の seatC)にいる */
const atSeat = (k: Ctx, i: number): boolean => !m0bond(k.s) && k.s.e.some((e) => e.t === 'maghook' && e.seat === i && e.sec === k.s.sec);
const m0bond = (s: PlatState): boolean => !!s.x.mag?.bond;
function stepC(k: Ctx, m: MagState): void {
  const { s } = k;
  const pair = !!opt(k).magPair;
  const b = m.bond;
  for (const i of [0, 1] as const) {
    if (!m.in[i].C) continue;
    const h = s.h[i];
    if (atSeat(k, i)) continue; // 運転席にいる人の C は、金具の色を変えるのに使う
    if (banned(k, i)) {
      k.fx('mag_dame', cx(h), h.y, i);
      continue;
    }
    if (b) {
      if (b.req[i]) continue;
      b.req[i] = 1;
      if (b.fuse < 0) {
        b.fuse = MAG.FUSE;
        b.by = i;
        k.fx('mag_fuse', cx(h), cy(h), i, 0);
      } else k.fx('mag_fuse', cx(h), cy(h), i, 1);
    } else if (pair) {
      m.jp[i] = MAG.PAIR;
      k.fx('mag_fuse', cx(h), cy(h), i, 2);
      if (m.jp[1 - i] > 0) {
        m.jp = [0, 0];
        m.q = [MAG.FLIP, MAG.FLIP];
      }
    } else m.cb[i] = MAG.C_BUF;
  }
  for (const i of [0, 1] as const) {
    if (m.jp[i] > 0 && --m.jp[i] === 0) k.fx('mag_dame', cx(s.h[i]), s.h[i].y, i);
    if (b) m.cb[i] = 0;
    else if (m.cb[i] > 0) {
      m.cb[i]--;
      if (m.cd[i] === 0 && m.q[i] <= 0) {
        m.cb[i] = 0;
        m.q[i] = MAG.FLIP;
        m.cd[i] = MAG.FLIP_CD;
        s.st.power[i]++;
      }
    }
    if (m.q[i] < 0) m.q[i] = 0;
    if (m.q[i] > 0 && --m.q[i] === 0) {
      turnPol(k, m, i);
      m.q[i] = -1; // このフレームに変わった印
    }
  }
  if (b && b.fuse >= 0) {
    if (b.fuse % 4 === 0 && b.fuse > 0) k.fx('mag_tick', (cx(s.h[0]) + cx(s.h[1])) / 2, (cy(s.h[0]) + cy(s.h[1])) / 2, b.req[0] && b.req[1] ? 1 : 0, 1 - b.fuse / MAG.FUSE);
    if (--b.fuse < 0) {
      const both = b.req[0] && b.req[1];
      if (pair && !both) k.fx('mag_dame', cx(s.h[b.by]), s.h[b.by].y, b.by);
      else {
        for (const i of [0, 1] as const) if (b.req[i]) turnPol(k, m, i);
        if (both) {
          s.st.irokae[1 - b.by]++;
          k.fx('mag_irokae', (cx(s.h[0]) + cx(s.h[1])) / 2, (cy(s.h[0]) + cy(s.h[1])) / 2, opt(k).swapOk ? 1 : 0);
        }
      }
      b.req = [0, 0];
      if (s.h[0].pol === s.h[1].pol) split(k, m);
    }
  }
}

export function magCatch(k: Ctx, i: 0 | 1): void {
  const m = magOf(k.s);
  if (!m) return;
  if (m.bond) unbond(m);
  m.st[i] = null;
  m.ln[i] = m.ft[i] = m.fired[i] = m.q[i] = 0;
  k.s.h[i].vx = k.s.h[i].vy = 0;
}
export function magFree(k: Ctx, i: 0 | 1, vx: number, vy: number): void {
  const m = magOf(k.s);
  if (!m) return;
  fire(k, m, i, vx, vy, -1);
  m.ft[i] = 0;
}
export function magPull(k: Ctx, i: 0 | 1, vx: number): void {
  const m = magOf(k.s);
  const h = k.s.h[i];
  if (!m || !vx || h.gone || !h.on || m.st[i]) return;
  if (m.bond) {
    if (h.on === 3 || (m.in[0].b && k.s.h[0].on === 1) || (m.in[1].b && k.s.h[1].on === 1)) return;
    slide(k, k.s.h, vx, 0);
  } else if (h.grab !== 2) heroX(k.s, k.lv, i, vx);
}

registerRule('mag', {
  start(k) {
    const { s } = k;
    const m: MagState = {
      bond: null, st: [null, null], link: 0, air: z2(), vw: z2(), roof: z2(), drag: z2(), ln: z2(), ns: z2(), lump: 0, fired: z2(), ft: z2(), q: z2(), cd: z2(), cb: z2(), jp: z2(),
      hit: 0, py: z2(), in: [NOIN(), NOIN()], v0: [0, 0, 0, 0], jd: z2(), gr0: z2(), own: z2(), wv: z2(), turn: z2(), tdx: z2(), tdy: z2(), sec: s.sec, t: 0, soft: 0,
    };
    s.x.mag = m;
    for (const n of ['utta', 'osuna', 'zuru', 'irokae']) s.st[n] ??= [0, 0];
    const p = opt(k).magPol;
    if (p) for (const i of [0, 1] as const) s.h[i].pol = p[i];
    gather(s);
  },
  pre(k) {
    const { s } = k;
    const m = s.x.mag as MagState;
    m.t++;
    gather(s);
    for (const e of plates) if (e.hook) e.who = m.st[0]?.id === e.id ? 0 : m.st[1]?.id === e.id ? 1 : -1;
    // 色の決まった区画に入った
    if (m.sec !== s.sec) {
      m.sec = s.sec;
      const p = opt(k).magPol;
      if (p) {
        if (m.bond && p[0] === p[1]) {
          unbond(m);
          m.ln = [30, 30];
          m.soft = 60;
        }
        for (const i of [0, 1] as const) if (s.h[i].pol !== p[i]) turnPol(k, m, i);
      }
    }
    for (const i of [0, 1] as const) {
      for (const a of [m.cd, m.ln, m.ns, m.ft, m.turn]) if (a[i] > 0) a[i]--;
      m.jd[i] = 0;
      m.own[i] = 0;
    }
  },
  control(i, h, p, k) {
    const m = k.s.x.mag as MagState;
    const q = m.in[i];
    q.x = p.x;
    q.y = p.y;
    q.b = p.held & BTN.B ? 1 : 0;
    q.A = p.pressed & BTN.A ? 1 : 0;
    q.C = p.pressed & BTN.C ? 1 : 0;
    q.U = p.y < 0 && m.py[i] >= 0 ? 1 : 0;
    q.D = p.y > 0 && m.py[i] <= 0 ? 1 : 0;
    m.py[i] = p.y;
    m.v0[i * 2] = h.vx;
    m.v0[i * 2 + 1] = h.vy;
    m.gr0[i] = h.on ? 1 : 0;
    if (m.bond || m.st[i]) {
      // 塊と張りつきは自分で動かす。基本の操作(跳ぶ・しゃがむ・持つ)は止める
      h.grab = 3;
      h.buf = 0;
      return true;
    }
    if (m.fired[i]) h.coy = 0;
  },
  onJump(i, _h, k) {
    (k.s.x.mag as MagState).jd[i] = 1;
  },
  force(k) {
    const { s } = k;
    const m = s.x.mag as MagState;
    if (m.hit) {
      m.hit = 0;
      launchTouch(k, m);
      for (const i of [0, 1] as const) {
        m.v0[i * 2] = s.h[i].vx;
        m.v0[i * 2 + 1] = s.h[i].vy;
        if (m.ln[i]) m.gr0[i] = 0;
      }
    }
    const was = !!m.bond;
    stepC(k, m);
    if (was && !m.bond)
      for (const i of [0, 1] as const) {
        m.v0[i * 2] = s.h[i].vx;
        m.v0[i * 2 + 1] = s.h[i].vy;
        m.gr0[i] = m.fired[i] ? 0 : s.h[i].on ? 1 : 0;
      }
    if (m.bond) {
      m.link = 1;
      m.own = [1, 1];
      stepBond(k, m);
      if (m.bond) return;
      m.own = [0, 0];
      return;
    }
    stepFree(k, m, 0);
    stepFree(k, m, 1);
    const [a, b] = s.h;
    const d = len(cx(a) - cx(b), cy(a) - cy(b));
    m.link = a.pol !== b.pol && d <= (m.link ? MAG.KEEP : MAG.R) && !m.ln[0] && !m.ln[1] ? 1 : 0;
  },
  move(i, h, k) {
    const m = k.s.x.mag as MagState;
    if (m.own[i]) return true;
    m.wv = [h.vx, h.vy];
    m.roof[i] = m.air[i] && h.vy < -0.5 ? 1 : 0; // この後、本当に止められたかを post で見る
    return false;
  },
  post(k) {
    const { s } = k;
    const m = s.x.mag as MagState;
    const [a, b] = s.h;
    if (m.bond || s.dead) return;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (m.roof[i] && h.vy !== 0) m.roof[i] = 0;
      if (h.on && !m.st[i]) {
        m.fired[i] = 0;
        m.ft[i] = 0;
        m.air[i] = 0;
        if (m.ln[i] < 14) m.ln[i] = 0;
      }
    }
    if (a.gone || b.gone) return;
    const gx = Math.abs(cx(a) - cx(b)) - (a.w + b.w) / 2;
    const gy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
    if (m.soft > 0) {
      // 区画の決まりで同じ色にされた直後。弾けさせず、そっと離す
      m.soft--;
      if (a.pol === b.pol && gy < 2 && gx < 14) {
        const sg = cx(a) <= cx(b) ? -1 : 1;
        for (const [h, q] of [[a, sg], [b, -sg]] as const) {
          h.x += q * 1.5;
          if (!free(k, h)) h.x -= q * 1.5;
        }
      }
      if (a.pol === b.pol) return;
    }
    if (gx > 2 || gy > 2 || m.ln[0] > 0 || m.ln[1] > 0) return;
    if (a.pol !== b.pol) makeBond(k, m);
    else if (!s.e.some((e) => e.t === 'goal' && e.in)) {
      // 鳥居の中では弾けない(最後の最後に押し出されないように)
      m.hit = 1;
      k.stop(MAG.HIT);
      k.fx('mag_butsu', (cx(a) + cx(b)) / 2, (cy(a) + cy(b)) / 2, a.pol);
    }
  },
});
