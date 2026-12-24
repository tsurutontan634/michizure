// 縁日「化けだぬき まぎれ食い」の盤面。
// 同じ姿の客 N 人のうち1人が、化けた人。化ける役は屋台でつまみ食い、見破る役はお札で当てる。役を替えて4本。
// 最後に、客にまぎれた親分だぬきを2人で見破る。
//
// 通信の遅れへの備え: 見破る役が見て、当てるのは、D フレーム前の広場(hist)。
// 化ける役の操作の先読みが外れても、その分は確かになってから映るので、ひとりだけ位置が飛んで正体がばれることがない。
import { clamp } from '../../core/dmath.ts';
import { rnd, rndInt, rndRange } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

// ───────── 数値 ─────────
export const N = 14;
/** 見破る役の画面と判定の遅れ */
export const D = 12;
const SPD = 1.55;
export const EAT = 42;
/** これだけ食べれば満腹 */
export const FULL = 5;
/** 屋台ひとつの品の数 */
export const STOCK = 2;
export const SEALS = 3;
export const WHIS = 2;
export const FLY = 20;
/** 外したときに、怒られて動けない長さ */
export const STUN = 120;
/** 見破ったときの点(つまみ食いは1つ1点) */
export const CATCH = 3;
export const BOUTS = 4;
export const LIMIT = 40 * 60;
/** お札を使い切ったあとの「食べ放題」 */
export const FEAST = 8 * 60;
export const READY0 = 300;
export const READY = 170;
export const OUT = 210;
/** 照準が届く広さと速さ */
export const REACH = 46;
const AIM = 4.4;
const AIM2 = 7;
/** 笛: 吸う長さ、客が止まるまでの遅れ、止まっている長さ */
export const BREATH = 12;
const LATE_LO = 8;
const LATE_HI = 28;
export const HUSH = 110;
/** 「C」で、あやしく動かせる近さと長さ */
export const NEAR = 170;
const ODD = 84;
/** 親分だぬき */
export const TURN = 330;
export const TAIL = 40;
const TAIL_GAP = 135;
export const STICK = 270;
/** 親分は、これだけ見破ると降参。見破られるたびに、別の客へ化け直す */
export const BOSSHP = 3;
/** 化け直しの間。全員が煙に包まれて止まる */
export const SWAP = 64;
export const BLIMIT = 60 * 60;
export const MARKS: [number, number, number] = [50, 27, 16];
export const END = 270;

// ───────── 広場 ─────────
export interface Stall { x: number; y: number; edge: -1 | 0 | 1 }
/** 客が立つ所の中央。edge は左右の端の屋台 */
export const STALLS: Stall[] = [
  { x: 132, y: 224, edge: 0 },
  { x: 364, y: 224, edge: 0 },
  { x: 596, y: 224, edge: 0 },
  { x: 828, y: 224, edge: 0 },
  { x: 96, y: 372, edge: -1 },
  { x: 864, y: 372, edge: 1 },
];
export const TOP = 208;
export const BOT = 458;
const L = 26;
const R = 934;
/** 端の屋台が立っている所。通れない */
const BX = 184;
const BY0 = 246;
const BY1 = 350;

export interface Guest {
  x: number;
  y: number;
  face: number;
  back: number;
  mv: number;
  /** 歩いた長さ(足の動き) */
  st: number;
  // ここから下は、客の頭の中
  way: number[];
  w: number;
  sl: number;
  ov: number;
  hx: number;
  hy: number;
  hk: number;
  at: number;
  /** 笛: 止まるまで / 止まっている */
  fr: number;
  fz: number;
  odd: number;
  mad: number;
  stuck: number;
}
export interface Shot { t: number; id: number }
export interface Aim {
  x: number;
  y: number;
  k: number;
  stun: number;
  fly: Shot | null;
}
export interface State {
  rng: number;
  f: number;
  ph: 'ready' | 'play' | 'out' | 'turn' | 'boss' | 'fin';
  t: number;
  n: number;
  first: 0 | 1;
  /** 化ける役の人と、化けている客の番号 */
  tan: 0 | 1;
  id: number;
  g: Guest[];
  hist: number[][];
  hot: number;
  hotT: number;
  stock: number[];
  /** その1本で食べた数 */
  ate: number;
  e: number;
  es: number;
  trick: number;
  /** いたずらで動かした客 */
  tk: number;
  /** 食べた音を、見破る役に届けるまで */
  mog: number;
  mogS: number;
  full: number;
  left: number;
  feast: number;
  seals: number;
  whis: number;
  /** 笛を吹いてからの長さ。-1 は吹いていない */
  wt: number;
  aim: [Aim, Aim];
  stop: number;
  how: number;
  pts: [number, number];
  /** 1本ごとの記録 [化けた人, 食べた数, 見破られたか] */
  log: number[][];
  winner: -1 | 0 | 1;
  b: { id: number; el: number; tail: number; who: number; next: number; stick: [number, number]; ok: number; hp: number; sw: number };
  sum: Record<string, [number, number]>;
}

const guest = (x: number, y: number): Guest => ({
  x, y, face: 1, back: 0, mv: 0, st: 0, way: [], w: 0, sl: 0, ov: 0, hx: 0, hy: 0, hk: 0, at: -1, fr: 0, fz: 0, odd: 0, mad: 0, stuck: 0,
});
const aim = (x: number): Aim => ({ x, y: 330, k: 0, stun: 0, fly: null });
/** 見破る役 */
export const seer = (s: State): 0 | 1 => (1 - s.tan) as 0 | 1;

// ───────── 見えている広場 ─────────
const pack = (s: State): number[] => {
  const o = s.g.map((g) => Math.round(g.x * 8) + Math.round(g.y * 8) * 8192 + ((g.face > 0 ? 1 : 0) + g.back * 2 + g.mv * 4 + (Math.floor(g.st) & 63) * 8) * 67108864);
  o.push(s.stock.reduce((a, b) => a * 4 + b, 0));
  return o;
};
export interface Seen { x: number; y: number; face: number; back: number; mv: number; st: number }
export function unpack(n: number): Seen {
  const lo = n % 67108864;
  const b = Math.floor(n / 67108864);
  return { x: (lo % 8192) / 8, y: Math.floor(lo / 8192) / 8, face: b & 1 ? 1 : -1, back: (b >> 1) & 1, mv: (b >> 2) & 1, st: (b >> 3) & 63 };
}
export const stockOf = (n: number): number[] => [1024, 256, 64, 16, 4, 1].map((q) => Math.floor(n / q) % 4);
/** その人の画面が映している広場。化ける役は今、見破る役は D フレーム前 */
export const lagOf = (s: State, me: number): number => (me >= 0 && me !== s.tan && (s.ph === 'ready' || s.ph === 'play') ? D : 0);
export const frameOf = (s: State, lag: number): number[] => s.hist[s.hist.length - 1 - lag];

// ───────── 歩き方(人も客も同じ足) ─────────
const inBox = (x: number, y: number): boolean => y > BY0 && y < BY1 && (x < BX || x > 960 - BX);
function walk(g: Guest, dx: number, dy: number, sp = SPD): boolean {
  g.mv = dx || dy ? 1 : 0;
  if (!g.mv) return false;
  if (dx) g.face = dx;
  g.back = dy < 0 ? 1 : 0;
  const k = dx && dy ? sp * 0.7071 : sp;
  const x = clamp(g.x + dx * k, L, R);
  const y = clamp(g.y + dy * k, TOP, BOT);
  const ox = g.x;
  const oy = g.y;
  if (!inBox(x, g.y)) g.x = x;
  if (!inBox(g.x, y)) g.y = y;
  g.st += 1;
  return g.x === ox && g.y === oy;
}

// ───────── 客の頭の中 ─────────
/** 端の屋台をよけて行く道 */
function route(s: State, g: Guest, x: number, y: number): void {
  const way: number[] = [];
  const low = (q: number, r: number): number => (r >= BY1 - 6 ? (q < BX + 14 ? -1 : q > 946 - BX ? 1 : 0) : 0);
  const cx = (e: number): number => (e < 0 ? BX + 20 + rnd(s) * 40 : 960 - BX - 20 - rnd(s) * 40);
  const from = low(g.x, g.y);
  const to = low(x, y);
  if (from && y < BY1) way.push(cx(from), Math.min(g.y, 372 + rnd(s) * 40));
  const up = (q: number, r: number): number => (r <= BY0 + 6 ? (q < BX + 14 ? -1 : q > 946 - BX ? 1 : 0) : 0);
  if (up(g.x, g.y) && y > BY0) way.push(cx(up(g.x, g.y)), BY0 - 10);
  if (to && g.y < BY1) way.push(cx(to), 366 + rnd(s) * 50);
  if (up(x, y) && g.y > BY0) way.push(cx(up(x, y)), BY0 - 10);
  way.push(x, y);
  g.way = way;
  g.sl = rndInt(s, 3);
  g.ov = rnd(s) < 0.4 ? rndInt(s, 9) : 0;
}
/** 立つ所を選ぶ。ほかの客がもう向かっている所は避ける */
function spot(s: State, me: Guest, k: number): [number, number] {
  const q = STALLS[k];
  let best = 0;
  let bd = -1;
  for (let i = 0; i < 4; i++) {
    const x = clamp(q.x + rndRange(s, -66, 66), L + 8, R - 8);
    let d = 99;
    for (const g of s.g) {
      if (g === me || g.at !== k) continue;
      const gx = g.way.length ? g.way[g.way.length - 2] : g.x;
      d = Math.min(d, Math.abs(gx - x));
    }
    if (d > bd) {
      bd = d;
      best = x;
    }
  }
  return [best, q.y + rndRange(s, -14, 20)];
}
function pickStall(s: State, g: Guest): number {
  let sum = 0;
  const w = STALLS.map((_, i) => {
    let n = 0;
    for (const o of s.g) if (o !== g && o.at === i) n++;
    const q = i === g.at || n > 4 ? 0 : i === s.hot ? 4 : i === (s.hot + 3) % 6 ? 2.6 : 1;
    sum += q;
    return q;
  });
  let r = rnd(s) * sum;
  for (let i = 0; i < 6; i++) if ((r -= w[i]) < 0) return i;
  return s.hot;
}
function think(s: State, g: Guest): void {
  const q = rnd(s);
  if (g.at >= 0 && q < 0.16) {
    // 屋台の前で、立つ所を少し直す
    const st = STALLS[g.at];
    g.way = [clamp(g.x + rndRange(s, -34, 34), Math.max(L, st.x - 68), Math.min(R, st.x + 68)), g.y];
    g.sl = 1;
    g.ov = 0;
    g.w = 20 + rndInt(s, 90);
  } else if (q < 0.34) {
    // 広場をぶらぶらして、途中で考えこむ
    g.at = -1;
    route(s, g, rndRange(s, 225, 735), rndRange(s, 255, 440));
    g.w = 12 + rndInt(s, 80);
  } else {
    const k = pickStall(s, g);
    const p = spot(s, g, k);
    g.at = k;
    route(s, g, p[0], p[1]);
    // 3割は、ちょっと寄っただけですぐ離れる
    g.w = rnd(s) < 0.34 ? 34 + rndInt(s, 34) : 80 + rndInt(s, 170);
    if (rnd(s) < 0.2) {
      // 行きかけて、途中で気が変わる
      g.way = [g.x + (g.way[0] - g.x) * 0.5, g.y + (g.way[1] - g.y) * 0.5];
      if (inBox(g.way[0], g.way[1])) g.way = [480, 340];
      g.w = 10 + rndInt(s, 44);
      g.at = -1;
    }
  }
}
function live(s: State, g: Guest, sp = SPD): void {
  if (g.mad > 0) {
    g.mad--;
    g.mv = 0;
    return;
  }
  if (g.fr > 0 && --g.fr === 0) g.fz = HUSH - BREATH - LATE_LO + rndInt(s, 40);
  if (g.odd > 0) {
    // だれかのしわざで、あやしく行ったり来たり
    if (g.odd % 14 === 0) {
      const d = rndInt(s, 4);
      g.hx = d < 2 ? (g.hx > 0 ? -1 : 1) : 0;
      g.hy = d === 2 ? 1 : d === 3 ? -1 : 0;
    }
    g.odd--;
    walk(g, g.hx, g.hy);
    if (!g.odd) {
      g.way = [];
      g.w = 20 + rndInt(s, 30);
    }
    return;
  }
  if (g.fz > 0) {
    g.fz--;
    g.mv = 0;
    return;
  }
  if (!g.way.length) {
    if (g.ov > 0 && g.mv) {
      // 少し行き過ぎる
      g.ov--;
      walk(g, g.hx, g.hy, sp);
      return;
    }
    walk(g, 0, 0);
    if (--g.w <= 0) think(s, g);
    return;
  }
  const dx = g.way[0] - g.x;
  const dy = g.way[1] - g.y;
  const e = sp + 0.4;
  let hx = Math.abs(dx) > e ? (dx > 0 ? 1 : -1) : 0;
  let hy = Math.abs(dy) > e ? (dy > 0 ? 1 : -1) : 0;
  if (!hx && !hy) {
    g.way.splice(0, 2);
    // まっすぐ立ち止まる客と、続けて次の角へ曲がる客
    if (!g.way.length && !g.ov) g.mv = 0;
    return;
  }
  if (hx && hy) {
    if (g.sl === 1) hy = 0;
    else if (g.sl === 2) hx = 0;
  }
  g.hx = hx;
  g.hy = hy;
  if (walk(g, hx, hy, sp)) {
    g.sl = g.sl === 1 ? 2 : 1;
    if (++g.stuck > 6) {
      g.stuck = 0;
      g.at = -1;
      g.way = [g.x < 480 ? 230 : 730, g.y];
      g.w = 10;
    }
  } else g.stuck = 0;
}
function tide(s: State): void {
  if (--s.hotT <= 0) {
    s.hot = (s.hot + 1 + rndInt(s, 5)) % 6;
    s.hotT = 420 + rndInt(s, 300);
  }
}
function crowd(s: State): void {
  s.g = [];
  s.hot = rndInt(s, 6);
  s.hotT = 500;
  for (let i = 0; i < N; i++) {
    const g = guest(480, 330);
    s.g.push(g);
    if (i % 7 < 4) {
      g.at = pickStall(s, g);
      const p = spot(s, g, g.at);
      g.x = p[0];
      g.y = p[1];
      g.back = 1;
    } else {
      g.x = rndRange(s, 230, 730);
      g.y = rndRange(s, 260, 440);
    }
    g.face = rnd(s) < 0.5 ? -1 : 1;
    g.w = rndInt(s, 110);
    g.sl = rndInt(s, 3);
  }
}
function startBout(s: State, n: number): void {
  s.ph = 'ready';
  s.t = 0;
  s.n = n;
  s.tan = (n % 2 ? 1 - s.first : s.first) as 0 | 1;
  s.left = LIMIT;
  s.ate = s.e = s.mog = s.full = s.feast = 0;
  s.es = -1;
  s.trick = 1;
  s.tk = -1;
  s.seals = SEALS;
  s.whis = WHIS;
  s.wt = -1;
  s.stock = STALLS.map(() => STOCK);
  s.aim = [aim(480), aim(480)];
  crowd(s);
  s.id = rndInt(s, N);
  s.hist = [];
  const h = pack(s);
  for (let i = 0; i <= D; i++) s.hist.push(h.slice());
}
const NAMES = ['tabe', 'mita', 'hazu', 'bare', 'itazura', 'kakatta', 'fue', 'manpuku', 'bmiss'];

function init(a: { first: 0 | 1 }, seed: number): State {
  const s: State = {
    rng: seed, f: 0, ph: 'ready', t: 0, n: 0, first: a?.first ?? 0, tan: 0, id: 0, g: [], hist: [], hot: 0, hotT: 0, stock: [], ate: 0, e: 0, es: -1, trick: 1, tk: -1,
    mog: 0, mogS: 0, full: 0, left: LIMIT, feast: 0, seals: SEALS, whis: WHIS, wt: -1, aim: [aim(480), aim(480)], stop: 0, how: 0, pts: [0, 0], log: [], winner: -1,
    b: { id: 0, el: 0, tail: 0, who: 0, next: 0, stick: [0, 0], ok: 0, hp: BOSSHP, sw: 0 }, sum: {},
  };
  for (const k of NAMES) s.sum[k] = [0, 0];
  startBout(s, 0);
  return s;
}

// ───────── 見破る役 ─────────
/** 照準がとらえている客。いま見えている広場で、いちばん近い1人。いなければ -1 */
export function lockOf(s: State, a: Aim): number {
  const fr = frameOf(s, s.ph === 'boss' ? 0 : D);
  let id = -1;
  let bd = REACH;
  for (let i = 0; i < N; i++) {
    if (s.g[i].mad > 0) continue;
    const q = unpack(fr[i]);
    const dx = q.x - a.x;
    const dy = (q.y - 34 - a.y) * 0.85;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bd) {
      bd = d;
      id = i;
    }
  }
  return id;
}
/** 照準を動かす。お札が届いたら、当たった客の番号を返す */
function aimStep(s: State, i: 0 | 1, pads: Pads, fx: Fx, can: boolean): number {
  const a = s.aim[i];
  const p = pads[i];
  let hit = -1;
  if (a.fly && ++a.fly.t >= FLY) {
    hit = a.fly.id;
    a.fly = null;
  }
  if (a.stun > 0) {
    a.stun--;
    a.k = 0;
    return hit;
  }
  // 出だしはゆっくり、押し続けると速く。細かく合わせるのも、遠くへ飛ばすのも同じ指で
  a.k = p.x || p.y ? Math.min(a.k + 1, 30) : 0;
  const v = AIM + (AIM2 - AIM) * clamp((a.k - 8) / 14, 0, 1);
  const n = p.x && p.y ? 0.7071 : 1;
  a.x = clamp(a.x + p.x * v * n, 20, 940);
  a.y = clamp(a.y + p.y * v * n, 150, 440);
  if (p.pressed & BTN.A && can && !a.fly) {
    const id = lockOf(s, a);
    if (id < 0) fx('tan_none', a.x, a.y, i);
    else {
      a.fly = { t: 0, id };
      fx('tan_throw', a.x, a.y, i);
    }
  }
  return hit;
}
function wrong(s: State, id: number, i: 0 | 1, stun: number, fx: Fx): void {
  const g = s.g[id];
  g.mad = stun;
  g.odd = 0;
  s.aim[i].stun = stun;
  fx('tan_wrong', g.x, g.y, i, id);
}

// ───────── 化ける役 ─────────
export const zone = (x: number, y: number): number => STALLS.findIndex((q) => Math.abs(x - q.x) < 80 && y > q.y - 20 && y < q.y + 34);
/** 「C」で動かせる、いちばん近い客 */
export function dupe(s: State): number {
  const me = s.g[s.id];
  let id = -1;
  let bd = NEAR;
  for (let i = 0; i < N; i++) {
    if (i === s.id || s.g[i].mad || s.g[i].odd) continue;
    const dx = s.g[i].x - me.x;
    const dy = s.g[i].y - me.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bd) {
      bd = d;
      id = i;
    }
  }
  return id;
}
function tanStep(s: State, pads: Pads, fx: Fx): void {
  const g = s.g[s.id];
  const p = pads[s.tan];
  if (g.mad) return;
  const z = zone(g.x, g.y);
  const can = s.ph === 'play' && z >= 0 && s.stock[z] > 0 && !s.full;
  if (can && p.held & BTN.A) {
    walk(g, 0, 0);
    s.es = z;
    s.e++;
    if (s.e === 1 || s.e === 15 || s.e === 29) fx('tan_nibble', g.x, g.y, s.tan, s.e);
    if (s.e >= EAT) {
      s.e = 0;
      s.stock[z]--;
      s.ate++;
      s.pts[s.tan]++;
      s.sum.tabe[s.tan]++;
      s.mog = D;
      s.mogS = z;
      fx('tan_ate', STALLS[z].x, STALLS[z].y, s.tan, s.ate);
      if (s.ate >= FULL) s.full = D + 10;
    }
  } else {
    s.e = 0;
    if (s.ph === 'play' && p.pressed & BTN.A) fx(z >= 0 && !s.full ? 'tan_sold' : 'tan_noeat', g.x, g.y, s.tan);
    walk(g, p.x, p.y);
  }
  if (s.ph === 'play' && p.pressed & BTN.C && s.trick) {
    const k = dupe(s);
    if (k >= 0) {
      s.trick = 0;
      s.tk = k;
      s.g[k].odd = ODD;
      s.sum.itazura[s.tan]++;
      fx('tan_trick', s.g[k].x, s.g[k].y, s.tan);
    } else fx('tan_noeat', g.x, g.y, s.tan);
  }
}

// ───────── 進行 ─────────
function endBout(s: State, how: number, fx: Fx): void {
  // 見破る役が見ていた広場にそろえてから、正体を見せる
  const fr = frameOf(s, D);
  for (let i = 0; i < N; i++) {
    const q = unpack(fr[i]);
    Object.assign(s.g[i], { x: q.x, y: q.y, mv: 0, mad: 0, odd: 0 });
  }
  s.ph = 'out';
  s.t = 0;
  s.how = how;
  s.stop = how ? 0 : 5;
  const v = seer(s);
  if (!how) {
    s.pts[v] += CATCH;
    s.sum.mita[v]++;
    s.sum.bare[s.tan]++;
  } else if (how === 1) s.sum.manpuku[s.tan]++;
  s.log.push([s.tan, s.ate, how ? 0 : 1]);
  for (const a of s.aim) a.fly = null;
  const g = s.g[s.id];
  fx('tan_out', g.x, g.y, how, s.tan);
}
function stepPlay(s: State, pads: Pads, fx: Fx): void {
  const ready = s.ph === 'ready';
  const v = seer(s);
  tide(s);
  for (let i = 0; i < N; i++) if (i !== s.id) live(s, s.g[i]);
  if (s.g[s.id].mad) s.g[s.id].mad--;
  tanStep(s, pads, fx);
  const a = s.aim[v];
  const hit = aimStep(s, v, pads, fx, !ready && s.seals > 0);
  if (a.fly && a.fly.t === 0) s.seals--;
  if (!ready) {
    if (s.wt >= 0) {
      s.wt++;
      if (s.wt === BREATH) {
        fx('tan_whistle', 480, 0, v);
        for (let i = 0; i < N; i++) if (i !== s.id) s.g[i].fr = LATE_LO + rndInt(s, LATE_HI - LATE_LO + 1);
      }
      if (s.wt >= HUSH + 30) s.wt = -1;
    } else if (pads[v].pressed & BTN.C && s.whis > 0 && !a.stun) {
      s.whis--;
      s.wt = 0;
      s.sum.fue[v]++;
      fx('tan_breath', 480, 0, v);
    }
  }
  if (s.mog > 0 && --s.mog === 0) fx('tan_mog', STALLS[s.mogS].x, STALLS[s.mogS].y, s.tan);
  s.hist.push(pack(s));
  s.hist.shift();
  if (ready) {
    if (s.t >= (s.n ? READY : READY0)) {
      s.ph = 'play';
      s.t = 0;
      a.k = 0;
      fx('tan_go', 480, 0, s.tan);
    }
    return;
  }
  if (hit >= 0) {
    if (hit === s.id) {
      endBout(s, 0, fx);
      return;
    }
    s.sum.hazu[v]++;
    wrong(s, hit, v, STUN, fx);
    if (hit === s.tk) s.sum.kakatta[v]++;
    if (!s.seals && !s.feast) {
      s.feast = 1;
      s.left = Math.min(s.left, FEAST);
      fx('tan_feast', 480, 0, v);
    }
  }
  if (s.left > 0) s.left--;
  if (s.full > 0) s.full--;
  if (a.fly) return;
  if (s.ate >= FULL && !s.full) endBout(s, 1, fx);
  else if (!s.left && !s.mog) endBout(s, 2, fx);
}
function startBoss(s: State): void {
  crowd(s);
  s.id = -1;
  s.wt = -1;
  s.aim = [aim(330), aim(630)];
  s.b = { id: rndInt(s, N), el: 0, tail: 0, who: s.first, next: 60, stick: [0, 0], ok: 0, hp: BOSSHP, sw: 0 };
  s.stock = STALLS.map(() => STOCK);
  s.hist = [];
  const h = pack(s);
  for (let i = 0; i <= D; i++) s.hist.push(h.slice());
}
/** しっぽが見えている人。-1 は、いまは出ていない */
export const tailFor = (s: State, me: number): boolean => s.b.tail > 0 && (me < 0 || me === s.b.who);

function stepBoss(s: State, pads: Pads, fx: Fx): void {
  const b = s.b;
  if (b.sw > 0) {
    // 化け直し。時計は止まっている
    b.sw--;
    for (const g of s.g) g.mv = 0;
    for (const i of [0, 1] as const) aimStep(s, i, pads, fx, false);
    if (b.sw === SWAP - 8) for (const g of s.g) fx('tan_puff', g.x, g.y);
    if (b.sw === SWAP - 20) {
      b.id = (b.id + 1 + rndInt(s, N - 1)) % N;
      b.stick = [0, 0];
      b.next = 50;
    }
    s.hist.push(pack(s));
    s.hist.shift();
    return;
  }
  b.el++;
  tide(s);
  const run = b.stick[0] > 0 || b.stick[1] > 0;
  for (let i = 0; i < N; i++) {
    const g = s.g[i];
    if (i === b.id && run) {
      if (g.w > 6) g.w = 6;
      live(s, g, SPD * 1.25);
    } else live(s, g);
  }
  if (b.tail > 0) b.tail--;
  if (!run && --b.next <= 0) {
    b.who = 1 - b.who;
    b.tail = TAIL;
    b.next = TAIL_GAP;
    fx('tan_tail', s.g[b.id].x, s.g[b.id].y, b.who);
  }
  const hits = [aimStep(s, 0, pads, fx, true), aimStep(s, 1, pads, fx, true)];
  for (const i of [0, 1] as const) {
    if (b.stick[i] > 0 && --b.stick[i] === 0) {
      fx('tan_peel', s.g[b.id].x, s.g[b.id].y, i);
      b.next = 70;
    }
  }
  for (const i of [0, 1] as const) {
    if (hits[i] < 0) continue;
    if (hits[i] === b.id) {
      b.stick[i] = STICK;
      b.tail = 0;
      fx('tan_stick', s.g[b.id].x, s.g[b.id].y, i, b.stick[1 - i] > 0 ? 1 : 0);
    } else {
      s.sum.bmiss[i]++;
      wrong(s, hits[i], i, 75, fx);
    }
  }
  s.hist.push(pack(s));
  s.hist.shift();
  const ok = b.stick[0] > 0 && b.stick[1] > 0;
  if (ok && b.hp > 1) {
    b.hp--;
    b.sw = SWAP;
    s.stop = 5;
    for (const a of s.aim) a.fly = null;
    fx('tan_swap', s.g[b.id].x, s.g[b.id].y, b.hp);
    return;
  }
  if (ok || b.el >= BLIMIT) {
    b.ok = ok ? 1 : 0;
    if (ok) b.hp = 0;
    s.ph = 'fin';
    s.t = 0;
    s.stop = ok ? 6 : 0;
    for (const g of s.g) g.mv = 0;
    fx(ok ? 'tan_boss' : 'tan_flee', s.g[b.id].x, s.g[b.id].y);
  }
}

function step(s: State, pads: Pads, fx: Fx): void {
  s.f++;
  if (s.stop > 0) {
    s.stop--;
    return;
  }
  s.t++;
  switch (s.ph) {
    case 'ready':
    case 'play':
      stepPlay(s, pads, fx);
      break;
    case 'out':
      if (s.t === 60) fx(s.how ? 'tan_laugh' : 'tan_cry', s.g[s.id].x, s.g[s.id].y, s.tan, s.how);
      if (s.t < OUT) break;
      if (s.n + 1 < BOUTS) startBout(s, s.n + 1);
      else {
        s.winner = s.pts[0] === s.pts[1] ? -1 : s.pts[0] > s.pts[1] ? 0 : 1;
        s.ph = 'turn';
        s.t = 0;
        startBoss(s);
        fx('tan_verdict', 480, 0, s.winner);
      }
      break;
    case 'turn':
      tide(s);
      for (const g of s.g) live(s, g);
      s.hist.push(pack(s));
      s.hist.shift();
      if (s.t === 140) fx('tan_next', 480, 0);
      if (s.t >= TURN) {
        s.ph = 'boss';
        s.t = 0;
        fx('tan_go', 480, 0, 0);
      }
      break;
    case 'boss':
      stepBoss(s, pads, fx);
      break;
    case 'fin':
      if (s.t === 40) fx(s.b.ok ? 'tan_pon' : 'tan_haha', 480, 330);
      break;
  }
}
function result(s: State): ModeResult | null {
  if (s.ph !== 'fin' || s.t < END) return null;
  const sec = Math.round(s.b.el / 6) / 10;
  return { ok: !!s.b.ok, medal: !s.b.ok ? 0 : sec <= MARKS[2] ? 3 : sec <= MARKS[1] ? 2 : 1, score: sec, winner: s.winner, stats: { ...s.sum, ten: [s.pts[0], s.pts[1]] } };
}
export const mode = { init, step, result };
