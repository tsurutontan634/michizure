// 8章「穴の縁」。ミチの穴とヅレの穴は、いつもつながっている。片方に入ると、勢いのまま、もう片方から出る。
//
// 【操作】
//   方向+C        その向き(8方向)へすぐ撃つ。右スティック(pad.aim)が倒れていれば、その角度へすぐ撃つ
//   C だけ        相方の足元へ撃つ(拾うためのボタン)。押したまま方向を押すと、その場で構えて角度を決め、離すと撃つ
//   空中で B      袖を広げて、ふわっと落ちる(勢いも消える)。地上の B は、いつものふんばり
//
// 【盤面の置き場】 s.x.portal(型は PortalState)。穴は1人1つ
//   h[i]  人 i の穴。k = 口の向き: f=床(上向き) c=天井(下向き) l=壁(左向きの面) r=壁(右向きの面)
//         p = 面の位置(px。f c は y、l r は x)、c = 口の中心(px。f c は x、l r は y)、ent = 開いている部品の id(地形なら -1)
//   b[i]  飛んでいる弾。撃った瞬間に行き先を決めておき、t が 0 になったら開く
//
// 【白い面】 地図の P(だれでも)と、部品。部品は次のどちらかで白い面を持てる(2タイル以上の長さが要る)
//   ・盤面の値 e.white、または地図の定義の white に 'U' 'D' 'L' 'R' を並べた文字(例 'UD' = 上と下の面)
//   ・who: 0/1 を付けると、その人の穴だけが開く
//   mover に white:'U' と書けば「動く白い床」になる。長さがちょうど2タイルの面では、どこに当たっても中心に開く
//
// 【区画の設定 opt】 teach = 頭の上に、いま押すキーを出す(look/portal.ts の teach)。1=8-1①(←→と C) 2=8-1②(斜め上、下) 3=相方が落ちている間の C と、袖の B。3 はほかの区画でも使える
//
// 【ほかの部品から使う関数】 cast(弾の線) passBody(体の入れ替え) passBall(玉の入れ替え) closeHoles(範囲の穴を消す) inkAt(黒くする)
import { BTN } from '../../core/types.ts';
import type { Pad } from '../../core/types.ts';
import { approach, clamp, datan2, dcos, dsin, len } from '../../core/dmath.ts';
import { DEC_A, GRAV_DN, GRAV_UP, T } from '../consts.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { isFree } from '../hero.ts';
import { getSolids, heroX, sweepY } from '../phys.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero, PlatState } from '../state.ts';

/** 手ざわりの数値。設計書 8章3節 */
export const PO = {
  CAP: 18, // 落下の上限
  SLEEVE: 5, // 袖を広げたときの落下の上限
  SHOT: 24, // 弾の速さ(px/フレーム)
  OPEN: 6, // 当たってから開くまで
  RELOAD: 20, // 次に撃てるまで
  RANGE: 27 * T, // 届く距離(1画面の端から端まで)
  TAP: 8, // これより長く押すと「構え」
  AIM: 2.5 * 0.017453292519943295, // 構えの回る速さ(1フレーム)
  SIDE: 3 * T, // 自動の狙いが横に寄せる幅
  LEAD: 12, // 自動の狙いが先を読むフレーム
  MOUTH: 23, // 口の中心からこの幅に体の中心があれば入る
  MINF: 6.5, // 床から出る最低の速さ
  MINW: 3, // 壁から出る最低の速さ
  KEEP: 3.3, // 面に平行な速さの残り
  NP: 8, // 出た後、また入れるまで
  STUN: 14, // 壁から出た後、操作が弱いフレーム
  BUL: 12, // 壁からこの速さ以上で出ると弾丸になる
  BULT: 30,
  BULG: 0.12,
  PULL: 2.5, // 床の穴へ寄せる速さ
  PULLH: 8 * T,
  PULLW: 1.5 * T,
};
export type Face = 'f' | 'c' | 'l' | 'r';
export interface Hole {
  k: Face;
  p: number;
  c: number;
  ent: number;
  /** 部品の左上からのずれ(部品に開いた穴だけ) */
  dp: number;
  dc: number;
  /** 開いてからのフレーム(絵のため) */
  t: number;
}
export interface Shot {
  t: number; // 開くまでの残り
  T: number; // 最初の値
  x: number; // 撃った所
  y: number;
  /** 当たる所。部品に当たるなら、部品の左上からのずれ */
  tx: number;
  ty: number;
  hole: Hole | null; // null なら空振り
}
export interface PortalState {
  h: [Hole | null, Hole | null];
  b: [Shot | null, Shot | null];
  cd: [number, number]; // 再使用まで
  np: [number, number]; // また入れるまで
  bul: [number, number]; // 弾丸の残り
  slv: [number, number]; // 袖を広げている(1)
  /** 構え。n=押しているフレーム(0=押していない) man=方向を押した a=角度 */
  aim: [Aim, Aim];
  /** 早押し。撃てるようになった瞬間に撃つ */
  want: [Want | null, Want | null];
  /** 2人がすり抜ける(勢いよく飛んでいる)。phys.ts が見る */
  thru: number;
  /** 墨で黒くなった丸 [x, y, 半径, 残り] */
  ink: [number, number, number, number][];
  /** 墨の水面(この高さより下の面には開かない)。墨の部品 po_sumi が毎フレーム書く */
  sea: number;
  /** 続けて通った回数と、最後に通ってからのフレーム(絵と音のため) */
  run: [number, number];
  since: [number, number];
  /** その人の足元の床を抜いた直後の残り(落ちたら抜いた側のせい) */
  took: [number, number];
}
interface Aim { n: number; man: 0 | 1; a: number }
interface Want { n: number; a: number | null }

export const portalOf = (s: PlatState): PortalState => s.x.portal;
export const NORMAL: Record<Face, readonly [number, number]> = { f: [0, -1], c: [0, 1], l: [-1, 0], r: [1, 0] };
const EDGE: Record<Face, string> = { f: 'U', c: 'D', l: 'L', r: 'R' };
/** 床か天井か(面が横に伸びているか) */
export const flat = (k: Face): boolean => k === 'f' || k === 'c';

/** 部品 e の白い面。無ければ空の文字 */
export function whiteOf(lv: Level, e: Ent): string {
  if (e.gone || e.off || !e.solid) return '';
  if (e.white !== undefined) return e.white;
  return e.d >= 0 ? lv.ents[e.d].white ?? '' : '';
}
const whoOf = (lv: Level, e: Ent): 0 | 1 | undefined => (e.d >= 0 ? lv.ents[e.d].who : e.who);

/** 白い面のひと続き。a〜b が面の伸びる向きの範囲 */
interface Surf { k: Face; p: number; a: number; b: number; ent: Ent | null }
function tileSurf(lv: Level, k: Face, tx: number, ty: number): Surf | null {
  const [nx, ny] = NORMAL[k];
  const hz = flat(k);
  const ok = (q: number): boolean => {
    const x = hz ? q : tx;
    const y = hz ? ty : q;
    return tileAt(lv, x, y) === TL.PORTAL && !isSolidCode(tileAt(lv, x + nx, y + ny));
  };
  let a = hz ? tx : ty;
  if (!ok(a)) return null;
  let b = a;
  while (ok(a - 1)) a--;
  while (ok(b + 1)) b++;
  if (b - a < 1) return null;
  const p = k === 'f' ? ty * T : k === 'c' ? (ty + 1) * T : k === 'l' ? tx * T : (tx + 1) * T;
  return { k, p, a: a * T, b: (b + 1) * T, ent: null };
}
function entSurf(e: Ent, k: Face): Surf | null {
  const hz = flat(k);
  const a = hz ? e.x : e.y;
  const b = a + (hz ? e.w : e.h);
  if (b - a < 2 * T - 0.5) return null;
  return { k, p: k === 'f' ? e.y : k === 'c' ? e.y + e.h : k === 'l' ? e.x : e.x + e.w, a, b, ent: e };
}
/** 地形の床向きの白い面の一覧(地図ごとに1回だけ拾う)。自動の狙いに使う */
const FLOORS = new WeakMap<Level, Surf[]>();
function floorsOf(lv: Level): Surf[] {
  let r = FLOORS.get(lv);
  if (!r) {
    r = [];
    for (let y = 0; y < lv.H; y++)
      for (let x = 0; x < lv.W; x++) {
        const q = tileSurf(lv, 'f', x, y);
        if (q) {
          r.push(q);
          x = q.b / T - 1;
        }
      }
    FLOORS.set(lv, r);
  }
  return r;
}

interface Cast { d: number; surf: Surf | null; e: Ent | null }
/** (x,y) から角度の向き (dx,dy) へまっすぐ。最初に当たる物までの距離と、白い面。板・格子・人は通り抜ける */
export function cast(s: PlatState, lv: Level, x: number, y: number, dx: number, dy: number, max = PO.RANGE): Cast {
  let best = max;
  let surf: Surf | null = null;
  let who: Ent | null = null;
  // 地形
  let tx = Math.floor(x / T);
  let ty = Math.floor(y / T);
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const ex = Math.abs(dx) > 1e-9 ? T / Math.abs(dx) : 1e9;
  const ey = Math.abs(dy) > 1e-9 ? T / Math.abs(dy) : 1e9;
  let ux = Math.abs(dx) > 1e-9 ? (dx > 0 ? (tx + 1) * T - x : x - tx * T) / Math.abs(dx) : 1e9;
  let uy = Math.abs(dy) > 1e-9 ? (dy > 0 ? (ty + 1) * T - y : y - ty * T) / Math.abs(dy) : 1e9;
  for (let n = 0; n < 200; n++) {
    let k: Face;
    let d: number;
    if (ux < uy) {
      d = ux;
      ux += ex;
      tx += sx;
      k = sx > 0 ? 'l' : 'r';
    } else {
      d = uy;
      uy += ey;
      ty += sy;
      k = sy > 0 ? 'f' : 'c';
    }
    if (d > best) break;
    if (isSolidCode(tileAt(lv, tx, ty))) {
      best = d;
      surf = tileSurf(lv, k, tx, ty);
      break;
    }
    if (ty < -40 || ty > lv.H + 40) break;
  }
  // 部品
  for (const e of s.e) {
    if (!e.solid || e.gone || e.off || e.thin) continue;
    const w = whiteOf(lv, e);
    if (e.solid === 2) {
      // 板は通り抜ける。上の面が白い板だけは、上から当たる
      if (dy <= 0 || !w.includes('U')) continue;
      const d = (e.y - y) / dy;
      if (d <= 0 || d >= best) continue;
      const cx = x + dx * d;
      if (cx < e.x || cx > e.x + e.w) continue;
      best = d;
      surf = entSurf(e, 'f');
      who = e;
      continue;
    }
    let a = -1e9;
    let b = 1e9;
    let k: Face = 'f';
    if (Math.abs(dx) < 1e-9) {
      if (x < e.x || x > e.x + e.w) continue;
    } else {
      const u = (e.x - x) / dx;
      const v = (e.x + e.w - x) / dx;
      a = Math.min(u, v);
      b = Math.max(u, v);
      k = dx > 0 ? 'l' : 'r';
    }
    if (Math.abs(dy) < 1e-9) {
      if (y < e.y || y > e.y + e.h) continue;
    } else {
      const u = (e.y - y) / dy;
      const v = (e.y + e.h - y) / dy;
      if (Math.min(u, v) > a) {
        a = Math.min(u, v);
        k = dy > 0 ? 'f' : 'c';
      }
      b = Math.min(b, Math.max(u, v));
    }
    if (a > b || a <= 0 || a >= best) continue;
    best = a;
    surf = w.includes(EDGE[k]) ? entSurf(e, k) : null;
    who = e;
  }
  return { d: best, surf, e: who };
}
/** その面の (c) に、墨がかかっているか */
function inked(s: PlatState, k: Face, p: number, c: number): boolean {
  const o = portalOf(s);
  const x = flat(k) ? c : p;
  const y = flat(k) ? p : c;
  if (y + (flat(k) ? 0 : T * 0.6) > o.sea) return true;
  return o.ink.some((q) => len(q[0] - x, q[1] - y) < q[2] + T * 0.6);
}
const holeAt = (q: Surf, c: number): Hole => ({ k: q.k, p: q.p, c: clamp(c, q.a + T, q.b - T), ent: q.ent ? q.ent.id : -1, dp: 0, dc: 0, t: 0 });

/** 弾が出る所 */
export const muzzle = (h: Hero): [number, number] => [h.x + h.w / 2, h.y + h.h * 0.4];

/** 人 i が角度 a へ撃ったらどうなるか。hole が null なら空振り */
export function aimHit(s: PlatState, lv: Level, i: 0 | 1, a: number): { d: number; hole: Hole | null; e: Ent | null } {
  const [x, y] = muzzle(s.h[i]);
  const dx = dcos(a);
  const dy = dsin(a);
  const r = cast(s, lv, x, y, dx, dy);
  if (!r.surf) return { d: r.d, hole: null, e: r.e };
  const hole = holeAt(r.surf, flat(r.surf.k) ? x + dx * r.d : y + dy * r.d);
  const w = r.surf.ent ? whoOf(lv, r.surf.ent) : undefined;
  if ((w !== undefined && w !== i) || inked(s, hole.k, hole.p, hole.c)) return { d: r.d, hole: null, e: r.e };
  return { d: r.d, hole, e: r.e };
}

/** 相方の足元への角度。相方の少し先の真下にある、いちばん近い白い床 */
export function autoAim(s: PlatState, lv: Level, i: 0 | 1): number {
  const me = s.h[i];
  const q = s.h[1 - i];
  const [ox, oy] = muzzle(me);
  const x = q.x + q.w / 2 + (q.on ? 0 : q.vx * PO.LEAD);
  const foot = q.y + q.h;
  let best = 1e9;
  let a: number | null = null;
  const look = (f: Surf): void => {
    if (foot > f.p + 1) return;
    const side = Math.max(0, f.a - x, x - f.b);
    if (side > PO.SIDE) return;
    const score = side * 4 + (f.p - foot);
    if (score >= best) return;
    const c = clamp(x, f.a + T, f.b - T);
    // 相方との間に、ほかの床が無いこと
    const col = Math.floor(c / T);
    for (let r = Math.floor((foot + 2) / T); r * T < f.p - 2; r++) if (isSolidCode(tileAt(lv, col, r))) return;
    for (const e of getSolids()) if (e !== f.ent && e.solid === 1 && !e.gone && c > e.x && c < e.x + e.w && e.y >= foot - 1 && e.y < f.p - 1 && !e.thin) return;
    const an = datan2(f.p - oy, c - ox);
    const h = aimHit(s, lv, i, an).hole;
    if (!h || h.k !== 'f' || Math.abs(h.p - f.p) > 2) return;
    best = score;
    a = an;
  };
  for (const f of floorsOf(lv)) look(f);
  for (const e of s.e)
    if (whiteOf(lv, e).includes('U')) {
      const f = entSurf(e, 'f');
      if (f) look(f);
    }
  return a ?? datan2(foot + 6 - oy, q.x + q.w / 2 - ox);
}

function fire(i: 0 | 1, a: number, k: Ctx): void {
  const { s, lv } = k;
  const o = portalOf(s);
  const [x, y] = muzzle(s.h[i]);
  const r = aimHit(s, lv, i, a);
  const tx = x + dcos(a) * r.d;
  const ty = y + dsin(a) * r.d;
  const n = Math.ceil(r.d / PO.SHOT) + PO.OPEN;
  const e = r.hole && r.hole.ent >= 0 ? r.e! : null;
  if (r.hole && e) {
    r.hole.dp = r.hole.p - (flat(r.hole.k) ? e.y : e.x);
    r.hole.dc = r.hole.c - (flat(r.hole.k) ? e.x : e.y);
  }
  o.b[i] = { t: n, T: n, x, y, tx: e ? tx - e.x : tx, ty: e ? ty - e.y : ty, hole: r.hole };
  o.cd[i] = PO.RELOAD;
  s.st.power[i]++;
  const h = s.h[i];
  if (Math.abs(dcos(a)) > 0.3) h.face = dcos(a) > 0 ? 1 : -1;
  if (!h.on && !h.grab) {
    // 空中で撃つと、ほんの少しだけ反動がつく(勢いを変えない程度)
    h.vx -= dcos(a) * 0.4;
  }
  h.act = 'po_shot';
  h.actT = 9;
  k.fx('po_shot', x + dcos(a) * 16, y + dsin(a) * 16, i, a);
}

const entOf = (s: PlatState, id: number): Ent | undefined => s.e.find((e) => e.id === id);
/** 穴を消す */
function shut(k: Ctx, i: 0 | 1): void {
  const o = portalOf(k.s);
  const h = o.h[i];
  if (!h) return;
  o.h[i] = null;
  k.fx('po_close', flat(h.k) ? h.c : h.p, flat(h.k) ? h.p : h.c, i);
}
/** 条件に合う穴を消す */
export function closeHoles(k: Ctx, test: (h: Hole) => boolean): void {
  const o = portalOf(k.s);
  for (const i of [0, 1] as const) if (o.h[i] && test(o.h[i]!)) shut(k, i);
}
/** (x,y) の半径 r を n フレーム黒くする。かかった穴は消える */
export function inkAt(k: Ctx, x: number, y: number, r: number, n: number): void {
  const o = portalOf(k.s);
  o.ink.push([x, y, r, n]);
  if (o.ink.length > 12) o.ink.shift();
  closeHoles(k, (h) => inked(k.s, h.k, h.p, h.c));
}

/** 弾が着いた。相手の穴と重なるなら、面の中で横へずらす。ずらせなければ開かない */
function land(i: 0 | 1, b: Shot, k: Ctx): void {
  const { s, lv } = k;
  const o = portalOf(s);
  const h = b.hole;
  let e: Ent | undefined;
  let x = b.tx;
  let y = b.ty;
  let ok = !!h;
  if (h && h.ent >= 0) {
    e = entOf(s, h.ent);
    if (!e || !whiteOf(lv, e).includes(EDGE[h.k])) ok = false;
    if (e) {
      x += e.x;
      y += e.y;
      h.p = h.dp + (flat(h.k) ? e.y : e.x);
      h.c = h.dc + (flat(h.k) ? e.x : e.y);
    }
  }
  if (ok && h && inked(s, h.k, h.p, h.c)) ok = false;
  const q = o.h[1 - i];
  if (ok && h && q && q.k === h.k && Math.abs(q.p - h.p) < 2 && Math.abs(q.c - h.c) < 2 * T) {
    const hz = flat(h.k);
    const f = e ? entSurf(e, h.k)! : tileSurf(lv, h.k, Math.floor((hz ? h.c : h.p - NORMAL[h.k][0]) / T), Math.floor((hz ? h.p - NORMAL[h.k][1] : h.c) / T));
    const cs = [q.c - 2 * T, q.c + 2 * T].filter((c) => f && c >= f.a + T - 0.5 && c <= f.b - T + 0.5).sort((u, v) => Math.abs(u - h.c) - Math.abs(v - h.c));
    if (cs.length) {
      h.dc += cs[0] - h.c;
      h.c = cs[0];
    } else ok = false;
  }
  if (!ok || !h) {
    s.st.pechi[i]++;
    k.fx('po_miss', x, y, i);
    return;
  }
  h.t = 0;
  o.h[i] = h;
  const cx = flat(h.k) ? h.c : h.p;
  const cy = flat(h.k) ? h.p : h.c;
  k.fx('po_open', cx, cy, i, 'fclr'.indexOf(h.k) + (q ? 4 : 0));
  // 立っている相方の足元を抜いた
  const m = s.h[1 - i];
  if (h.k === 'f' && q && m.on && Math.abs(m.y + m.h - h.p) < 3 && Math.abs(m.x + m.w / 2 - h.c) < PO.MOUTH + 6) {
    s.st.yukanuki[i]++;
    o.took[1 - i] = 70;
    k.fx('po_yuka', m.x + m.w / 2, m.y, 1 - i);
  }
}

/** 物理で動く体。主役も、だるまも、猫も */
interface Mass { x: number; y: number; w: number; h: number; vx: number; vy: number }
/** from=入った穴の持ち主 via=入った口の向き to=出た穴 v=速さ */
export interface Pass { from: 0 | 1; via: Face; to: Hole; v: number }
/**
 * 体 b が、この1フレームの動きで穴の面に触れるなら、丸ごと向こうへ移して速さを付け替える。通らなければ null。
 * want=横に行きたい向き(歩いて壁の穴へ入るため)。tol=口の中心からのずれの許し。at=抜けた先の体の置き方(省略で口の中心)
 */
export function passBody(k: Ctx, b: Mass, want = 0, tol = T - b.w / 2 + 4, need: 0 | 1 = 0): Pass | null {
  const { s, lv } = k;
  const o = portalOf(s);
  if (!o || !o.h[0] || !o.h[1]) return null;
  for (const i of [0, 1] as const) {
    const a = o.h[i]!;
    const z = o.h[1 - i]!;
    const cx = b.x + b.w / 2;
    let v = 0;
    if (a.k === 'f' || a.k === 'c') {
      const up = a.k === 'c';
      const edge = up ? b.y : b.y + b.h;
      const gap = up ? edge - a.p : a.p - edge;
      const vy = up ? -b.vy : b.vy;
      if (gap < -20 || gap > Math.max(vy, 0) + 0.5 || vy < 0) continue;
      const at = cx + (vy > 0 ? b.vx * clamp(gap / vy, 0, 1) : 0);
      if (Math.abs(at - a.c) > tol) continue;
      // 口との間に板や格子があるなら、まだ届いていない
      if (gap > 1.5 && Math.abs(sweepY(s, lv, b as any, up ? -gap : gap, true)) < gap - 1.5) continue;
      v = vy;
    } else {
      const right = a.k === 'l';
      const edge = right ? b.x + b.w : b.x;
      const gap = right ? a.p - edge : edge - a.p;
      const vx = right ? b.vx : -b.vx;
      if (gap < -20 || gap > Math.max(vx, 0) + 0.5 || (vx <= 0.01 && want !== (right ? 1 : -1))) continue;
      const slack = Math.max(1.5, tol - (T - b.w / 2 + 4) + 1.5);
      const y0 = b.y + (b.h > 2 * T ? (b.h - 2 * T) / 2 : 0);
      const y1 = b.y + b.h - (b.h > 2 * T ? (b.h - 2 * T) / 2 : 0);
      if (y0 < a.c - T - slack || y1 > a.c + T + slack) continue;
      v = Math.abs(b.vx);
    }
    v = Math.min(v, PO.CAP);
    const hz = flat(a.k);
    const hz2 = flat(z.k);
    const tx = hz && hz2 ? clamp(b.vx, -PO.KEEP, PO.KEEP) : 0;
    const ty = !hz && !hz2 ? clamp(b.vy, -PO.KEEP, PO.KEEP) : 0;
    const old = { x: b.x, y: b.y };
    if (hz2) {
      b.x = z.c - b.w / 2;
      b.y = z.k === 'f' ? z.p - b.h - 0.5 : z.p + 0.5;
    } else {
      b.x = z.k === 'l' ? z.p - b.w - 0.5 : z.p + 0.5;
      b.y = z.c + T - b.h;
    }
    // 出口に扉などがかぶっていたら、少しずらして探す。だめなら通れない
    let free = isFree(s, lv, b);
    if (!free && !need)
      for (const d of [4, -4, 8, -8, 14, -14]) {
        const t = hz2 ? { x: b.x + d, y: b.y, w: b.w, h: b.h } : { x: b.x, y: b.y + d, w: b.w, h: b.h };
        if (isFree(s, lv, t)) {
          b.x = t.x;
          b.y = t.y;
          free = true;
          break;
        }
      }
    if (!free) {
      b.x = old.x;
      b.y = old.y;
      continue;
    }
    b.vx = tx;
    b.vy = ty;
    if (z.k === 'f') b.vy = -Math.max(v, PO.MINF);
    if (z.k === 'c') b.vy = v;
    if (z.k === 'l') b.vx = -Math.max(v, PO.MINW);
    if (z.k === 'r') b.vx = Math.max(v, PO.MINW);
    return { from: i, via: a.k, to: z, v };
  }
  return null;
}
/** 玉(中心 x,y。半径 r)が、この1フレームの動きで穴に入るなら、向こうの口の中心から同じ速さで出す */
export function passBall(k: Ctx, b: { x: number; y: number; vx: number; vy: number }, r: number): Pass | null {
  const o = portalOf(k.s);
  if (!o || !o.h[0] || !o.h[1]) return null;
  for (const i of [0, 1] as const) {
    const a = o.h[i]!;
    const z = o.h[1 - i]!;
    const [nx, ny] = NORMAL[a.k];
    const hz = flat(a.k);
    const v = -(b.vx * nx + b.vy * ny);
    if (v <= 0) continue;
    const gap = hz ? (b.y - a.p) * ny : (b.x - a.p) * nx;
    if (gap < -T || gap - r > v) continue;
    if (Math.abs((hz ? b.x : b.y) - a.c) > T - r * 0.4) continue;
    const sp = len(b.vx, b.vy);
    const [mx, my] = NORMAL[z.k];
    b.x = (flat(z.k) ? z.c : z.p) + mx * (r + 1);
    b.y = (flat(z.k) ? z.p : z.c) + my * (r + 1);
    b.vx = mx * sp;
    b.vy = my * sp;
    return { from: i, via: a.k, to: z, v: sp };
  }
  return null;
}

/** 主役が通った */
function went(i: 0 | 1, h: Hero, x0: number, y0: number, r: Pass, k: Ctx): void {
  const { s } = k;
  const o = portalOf(s);
  h.on = 0;
  h.onId = -1;
  h.coy = 0;
  h.jumped = 0;
  h.drop = 0;
  if (h.grab === 2) h.grab = 0;
  const wall = !flat(r.to.k);
  o.np[i] = PO.NP;
  h.noAir = wall ? PO.STUN : 0;
  if (wall) h.face = r.to.k === 'r' ? 1 : -1;
  o.bul[i] = wall && r.v >= PO.BUL ? PO.BULT : 0;
  o.run[i] = o.since[i] < 50 ? o.run[i] + 1 : 1;
  o.since[i] = 0;
  h.act = 'po_go';
  h.actT = 6;
  s.st.kuguri[i]++;
  // 相方が開けた口で、長く落ちてきた体を受け止めた
  if (r.from !== i && r.via === 'f' && h.air > 24) s.st.onjin[1 - i]++;
  k.fx('po_go', x0, y0, i, r.v);
  k.fx(o.bul[i] ? 'po_bul' : 'po_out', h.x + h.w / 2, h.y + h.h / 2, i, o.run[i]);
}

registerRule('portal', {
  start(k) {
    const o: PortalState = {
      h: [null, null], b: [null, null], cd: [0, 0], np: [0, 0], bul: [0, 0], slv: [0, 0],
      aim: [{ n: 0, man: 0, a: 0 }, { n: 0, man: 0, a: 0 }], want: [null, null], thru: 0, ink: [], sea: 1e9, run: [0, 0], since: [99, 99], took: [0, 0],
    };
    k.s.x.portal = o;
    k.s.st.pechi ??= [0, 0];
    k.s.st.yukanuki ??= [0, 0];
    k.s.st.kuguri ??= [0, 0];
  },
  pre(k) {
    const { s, lv } = k;
    const o = portalOf(s);
    // 動く面の穴は、面と一緒に動く。面が無くなったら消える
    for (const i of [0, 1] as const) {
      const h = o.h[i];
      if (!h) continue;
      h.t++;
      if (h.ent >= 0) {
        const e = entOf(s, h.ent);
        if (!e || !whiteOf(lv, e).includes(EDGE[h.k])) {
          shut(k, i);
          continue;
        }
        h.p = h.dp + (flat(h.k) ? e.y : e.x);
        h.c = h.dc + (flat(h.k) ? e.x : e.y);
      }
      if (o.sea < 1e8 && inked(s, h.k, h.p, h.c)) shut(k, i);
    }
    for (const q of o.ink) q[3]--;
    if (o.ink.some((q) => q[3] <= 0)) o.ink = o.ink.filter((q) => q[3] > 0);
    // 弾
    for (const i of [0, 1] as const) {
      const b = o.b[i];
      if (b && --b.t <= 0) {
        o.b[i] = null;
        land(i, b, k);
      }
    }
    let fast = 0;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (o.cd[i] > 0) o.cd[i]--;
      if (o.np[i] > 0) o.np[i]--;
      if (o.bul[i] > 0) o.bul[i]--;
      if (o.took[i] > 0) {
        o.took[i]--;
        h.pushT = Math.max(h.pushT, 2);
      }
      if (o.since[i] < 999) o.since[i]++;
      if (o.since[i] > 50 || h.on) o.run[i] = 0;
      if (o.np[i] || o.bul[i] || Math.abs(h.vy) > 10.5 || (o.since[i] < 24 && !h.on)) fast = 1;
      shoot(i, h, k.pads[i], k);
    }
    o.thru = fast;
  },
  pad(i, pad, k) {
    // 構えている間は、その場で止まる(方向キーは角度に使う)
    const a = portalOf(k.s).aim[i];
    if (!a.n || !a.man) return pad;
    return { ...pad, x: 0, y: 0 };
  },
  control(i, h, pad, k) {
    const o = portalOf(k.s);
    const was = o.slv[i];
    o.slv[i] = !h.on && !h.grab && pad.held & BTN.B && h.vy > 0 && o.bul[i] === 0 ? 1 : 0;
    if (o.slv[i] && !was) k.fx('po_sode', h.x + h.w / 2, h.y + h.h / 2, i);
    return !h.on;
  },
  mul(i, h, k) {
    const o = portalOf(k.s);
    if (o.bul[i] > 0) return { gu: PO.BULG / GRAV_UP, gd: PO.BULG / GRAV_DN, cap: PO.CAP, acc: 0, dec: 0 };
    // 急に袖を広げても、いきなり止まらず、1フレームに1.6ずつ遅くなる
    if (o.slv[i]) return { cap: Math.max(PO.SLEEVE, h.vy + GRAV_DN - 1.6), dec: k.pads[i].x === 0 ? 0.5 / DEC_A : 1 };
    return { cap: PO.CAP };
  },
  force(k) {
    const { s, lv } = k;
    const o = portalOf(s);
    if (!o.h[0] || !o.h[1]) return;
    // 床の穴へ落ちていく人は、中心へ寄せる
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || h.on || h.grab || h.vy <= 0) continue;
      for (const a of o.h) {
        if (!a || a.k !== 'f') continue;
        const up = a.p - (h.y + h.h);
        const d = a.c - (h.x + h.w / 2);
        if (up < -1 || up > PO.PULLH || Math.abs(d) >= PO.PULLW || Math.abs(d) < 0.01) continue;
        if (up > 2 && sweepY(s, lv, h, up, true) < up - 2) continue;
        heroX(s, lv, i, clamp(d, -PO.PULL, PO.PULL), 1);
      }
    }
  },
  move(i, h, k) {
    const o = portalOf(k.s);
    if (o.np[i] > 0) return false;
    const x = h.x + h.w / 2;
    const y = h.y + h.h / 2;
    const r = passBody(k, h, k.pads[i].x);
    if (!r) return false;
    went(i, h, x, y, r, k);
    return true;
  },
  post(k) {
    const o = portalOf(k.s);
    o.sea = 1e9;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (o.bul[i] > 0 && (h.on || Math.abs(h.vx) < 1)) o.bul[i] = 0;
      if (h.on) o.slv[i] = 0;
    }
  },
});

/** C の処理。方向があればすぐ撃つ。無ければ、離したときに相方の足元へ。長く押して方向を押すと、角度を決めて離すと撃つ */
function shoot(i: 0 | 1, h: Hero, pad: Pad, k: Ctx): void {
  const { s, lv } = k;
  const o = portalOf(s);
  const m = o.aim[i];
  if (h.gone || h.lock > 0) {
    m.n = 0;
    o.want[i] = null;
    return;
  }
  const go = (a: number | null): void => {
    o.want[i] = { n: 14, a };
  };
  if (pad.pressed & BTN.C) {
    m.n = 0;
    m.man = 0;
    if (pad.aim !== null) go(pad.aim);
    else if (pad.x || pad.y) go(datan2(pad.y, pad.x));
    else m.n = 1;
  } else if (m.n > 0) {
    if (pad.held & BTN.C) {
      m.n++;
      if (pad.aim !== null) {
        m.man = 1;
        m.a = pad.aim;
      } else if (pad.x || pad.y) {
        if (!m.man) {
          m.man = 1;
          m.a = pad.x || pad.y ? datan2(pad.y, pad.x) : autoAim(s, lv, i);
        } else turn(m, pad);
      } else if (!m.man) m.a = autoAim(s, lv, i);
    } else {
      go(m.man ? m.a : null);
      m.n = 0;
      m.man = 0;
    }
  }
  const w = o.want[i];
  if (w) {
    if (!o.b[i] && o.cd[i] === 0) {
      o.want[i] = null;
      fire(i, w.a ?? autoAim(s, lv, i), k);
    } else if (--w.n <= 0) o.want[i] = null;
  }
}
/** 構えの角度を、押している方向へ少しずつ寄せる */
function turn(m: Aim, pad: Pad): void {
  const t = datan2(pad.y, pad.x);
  let d = t - m.a;
  while (d > 3.141592653589793) d -= 6.283185307179586;
  while (d < -3.141592653589793) d += 6.283185307179586;
  m.a += approach(0, d, PO.AIM);
}
