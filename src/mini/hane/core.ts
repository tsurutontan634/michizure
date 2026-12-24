// 縁日「羽根つき 墨だらけ」の盤面。落とすたびに墨を塗られ、5筆で負け。最後は2人で仲直りラリー。
import { approach, clamp } from '../../core/dmath.ts';
import { rnd } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

// ───────── 数値(調整はここ) ─────────
/** 負けになる筆の数。これ以上続いたラリーの1点は大筆(2筆ぶん) */
export const LOSE = 5;
export const BIG = 10;
/** 羽根が飛んでから、打ちごろの高さに来るまで: 始め、1打ごとに縮む量、下限 */
const FLY = { first: 70, per: 2.6, min: 34 };
/** 仲直りラリーの同じ物 */
const FLY2 = { first: 58, per: 1.7, min: 31 };
const FLY_WARM = 86;
/** 打てるはば(前後のフレーム)。足ならしの間は広い */
export const WIN = 12;
const WIN_WARM = 18;
const WIN2 = 10;
/** 羽根がぼろぼろになり始める回数 */
export const WORN = 14;
/** ここまで続いたら、羽根がこわれて打てなくなる(終わらない回をなくす) */
export const BROKEN = 60;
/** 芯・まあまあ の前後 */
export const JUST = 4;
export const GOOD = 8;
/** 球の種類: 0ふつう 1高い 2低い。tm,ta=時間の倍率と足し算 g=打ちごろから地面まで d=深さ r=ばらつき */
const KIND = [
  { tm: 1, ta: 0, g: 20, d: 200, r: 48 },
  { tm: 1, ta: 20, g: 18, d: 322, r: 20 },
  { tm: 0.86, ta: 0, g: 24, d: 116, r: 20 },
];
const FLY_LOW = 29;
/** 羽根に届くはんい(体から相手の側へ+)。これを超えて遠いと、のびた打ち方で球が弱る */
const REACH = { back: -48, front: 112, far: 82 };
const SPEED = 6;
const ACC = 1.5;
/** 空振りのすき、打った後のすき */
const MISS_LOCK = 22;
const HIT_LOCK = 9;
/** うちわ: 構え、押す量、のびる時間 */
export const FAN = { wait: 10, push: 95, more: 8 };
export const LIMIT = 80 * 60;
export const PICK = 180;
export const BRUSH = 74;
export const DAB = 46;
export const OVER = 150;
export const TURN = 170;
export const PEACE = 20 * 60;
export const END = 330;
export const MARKS: [number, number, number] = [7, 15, 22];
/** 足ならし: この回数返すか、2回落とすと本番 */
const WARM = 4;

// ───────── 場所 ─────────
export const FLOOR = 452;
export const MID = 480;
/** 打ちごろの高さ(地面から) */
export const SWEET = 132;
/** 立つ場所は、打つ場所のこれだけ後ろ */
const BEHIND = 34;
const D_IN = 60;
const D_OUT = 418;
/** 中央からの距離 → 画面の横位置 */
const at = (i: number, d: number): number => (i ? MID + d : MID - d);

export interface Fly {
  id: number;
  /** 受ける人 */
  to: 0 | 1;
  kind: number;
  x0: number;
  h0: number;
  /** 地面に着く所 */
  x1: number;
  /** 打ちごろの横位置 */
  xs: number;
  v: number;
  g: number;
  T: number;
  G: number;
  t: number;
}
export interface Mark {
  /** 描く物。10から先は大筆 */
  k: number;
  /** 手元のくるい 0〜6 */
  w: number;
}
export interface Side {
  x: number;
  vx: number;
  /** 羽子板を振ってからのフレーム */
  sw: number;
  lock: number;
  /** とびついた高さ */
  hop: number;
  /** うちわを出してからのフレーム。0=出していない */
  fan: number;
  used: number;
  ink: number;
  marks: Mark[];
}
export interface State {
  rng: number;
  f: number;
  ph: 'serve' | 'rally' | 'fall' | 'pick' | 'brush' | 'over' | 'turn' | 'end';
  t: number;
  /** 0足ならし 1対決 2仲直り */
  m: number;
  p: [Side, Side];
  fl: Fly;
  server: 0 | 1;
  n: number;
  /** 足ならしで落とした回数 */
  warm: number;
  /** その1点を落とした人 */
  lose: 0 | 1;
  big: number;
  cand: [number, number, number];
  sel: number;
  wob: number;
  stop: number;
  el: number;
  last: number;
  winner: 0 | 1;
  left: number;
  cnt: number;
  st: Record<string, [number, number]>;
}
const side = (i: number): Side => ({ x: at(i, 236), vx: 0, sw: 99, lock: 0, hop: 0, fan: 0, used: 0, ink: 0, marks: [] });
const NONE: Fly = { id: 0, to: 0, kind: 0, x0: 0, h0: 0, x1: 0, xs: 0, v: 0, g: 0, T: 60, G: 20, t: 0 };

function init(a: { first: 0 | 1 }, seed: number): State {
  return {
    rng: seed, f: 0, ph: 'serve', t: 0, m: 0, p: [side(0), side(1)], fl: { ...NONE }, server: a?.first ? 1 : 0, n: 0, warm: 0, lose: 0, big: 0,
    cand: [0, 1, 2], sel: 1, wob: 0, stop: 0, el: 0, last: 0, winner: 0, left: PEACE, cnt: 0,
    st: { suka: [0, 0], shin: [0, 0], fan: [0, 0], low: [0, 0], high: [0, 0], nobi: [0, 0], jita: [0, 0], fude: [0, 0], rally: [0, 0], oto: [0, 0] },
  };
}

// ───────── 羽根の道 ─────────
/** 進み具合。羽根は飛び出しが速く、すぐ失速して落ちる */
const ease = (u: number): number => u * (2 - u);
export const ballX = (b: Fly, t: number): number => b.x0 + (b.x1 - b.x0) * ease(clamp(t / (b.T + b.G), 0, 1));
export const ballH = (b: Fly, t: number): number => Math.max(0, b.h0 + b.v * t - (b.g * t * t) / 2);
export const standX = (b: Fly): number => b.xs + (b.to ? BEHIND : -BEHIND);
/** 今の羽根を打てるはば。長いラリーで羽根がぼろぼろになるほど、高い球ほど(速く落ちてくるので)せまい */
export const winOf = (s: State): number =>
  s.m === 0 ? WIN_WARM : s.m === 1 && s.n >= BROKEN ? -1 : Math.max(0, (s.m === 2 ? WIN2 : WIN - Math.max(0, s.n - WORN) * 0.5) - (s.fl.kind === 1 ? 2 : 0));

/** いまの場所 (x0,h0) から、T フレーム後に xs の打ちごろの高さを通り、G 後に地面へ着く道 */
function launch(s: State, to: 0 | 1, kind: number, x0: number, h0: number, xs: number, T: number, G: number): void {
  const L = T + G;
  // h0 + vT - gT²/2 = SWEET と h0 + vL - gL²/2 = 0 を解く
  const g = (2 * ((SWEET - h0) / T + h0 / L)) / G;
  const v = (SWEET - h0) / T + (g * T) / 2;
  s.fl = { id: s.fl.id + 1, to, kind, x0, h0, xs, x1: x0 + (xs - x0) / ease(T / L), v, g, T, G, t: 0 };
}
function baseTime(s: State): number {
  if (s.m === 0) return FLY_WARM;
  const f = s.m === 2 ? FLY2 : FLY;
  return Math.max(f.min, f.first - f.per * (s.m === 2 ? s.cnt : s.n));
}

/** 打ち返す。q=2芯 1まあまあ 0ぎりぎり、deep は ←→ で深く(+1)浅く(-1) */
function shoot(s: State, i: 0 | 1, kind: number, q: number, deep: number): void {
  const b = s.fl;
  const to = (1 - i) as 0 | 1;
  const K = KIND[kind];
  let T = baseTime(s) * K.tm + K.ta + (q === 0 ? 10 : 0);
  if (kind === 2) T = Math.max(FLY_LOW, T);
  const jit = (rnd(s) * 2 - 1) * K.r;
  let d = K.d + jit + deep * 52;
  // 芯をはずすほど、相手の真ん中へ行く甘い球になる
  const sharp = s.m === 2 ? 0.6 : q === 2 ? 1 : q === 1 ? 0.85 : 0.4;
  d = 205 + (d - 205) * sharp;
  if (s.m === 0) d = Math.abs(s.p[to].x - MID) - BEHIND + (rnd(s) * 2 - 1) * (s.n < 2 ? 6 : 40);
  launch(s, to, kind, ballX(b, b.t), Math.max(30, ballH(b, b.t)), at(to, clamp(d, 90, 346)), Math.round(T), K.g);
}

const add = (s: State, k: string, i: number): void => {
  s.st[k][i]++;
};

// ───────── 動き ─────────
function movePlayers(s: State, pads: Pads, fx: Fx, free: boolean): void {
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    const slow = p.lock > 0 ? 0.45 : 1;
    const go = free ? pads[i].x : 0;
    p.vx = approach(p.vx, go * SPEED * slow, go ? ACC : 1.1);
    p.x += p.vx;
    const lo = i ? MID + D_IN : MID - D_OUT;
    const hi = i ? MID + D_OUT : MID - D_IN;
    if (p.x < lo || p.x > hi) {
      p.x = clamp(p.x, lo, hi);
      p.vx = 0;
    }
    if (p.sw < 99) p.sw++;
    if (p.lock > 0) p.lock--;
    if (p.hop > 0 && p.sw > 5) p.hop = Math.max(0, p.hop - 7);
    if (p.fan > 0 && ++p.fan > 34) p.fan = 0;
    if (p.fan === FAN.wait + 1) gust(s, i as 0 | 1, fx);
  }
}
/** うちわの風。羽根は、あおいだ人から遠ざかる向きへ流れて、少し長く浮く */
function gust(s: State, i: 0 | 1, fx: Fx): void {
  const b = s.fl;
  fx('hane_wind', s.p[i].x, FLOOR - 110, i);
  if (s.ph !== 'rally') return;
  const d = clamp(Math.abs(b.xs + (i ? -1 : 1) * FAN.push - MID) * (b.xs + (i ? -1 : 1) * FAN.push > MID === !!b.to ? 1 : 0), 84, 366);
  launch(s, b.to, b.kind, ballX(b, b.t), ballH(b, b.t), at(b.to, d), Math.max(12, b.T - b.t) + FAN.more, b.G);
  fx('hane_push', ballX(s.fl, 0), FLOOR - ballH(s.fl, 0), i);
}

function swing(s: State, i: 0 | 1, y: number, x: number, fx: Fx): void {
  const p = s.p[i];
  const b = s.fl;
  p.sw = 0;
  const live = s.ph === 'rally' && b.to === i;
  const dt = b.t - b.T;
  const bx = ballX(b, b.t);
  const w = winOf(s);
  const front = (bx - p.x) * (i ? -1 : 1);
  if (!live || dt < -w - 26) {
    // 自分の番でないときの素振りは、すきが小さい
    p.lock = 8;
    fx('hane_swish', p.x, FLOOR - 100, i, 0);
    return;
  }
  const close = front >= REACH.back && front <= REACH.front;
  if (dt < -w || dt > w || !close) {
    p.lock = MISS_LOCK;
    add(s, 'suka', i);
    fx('hane_miss', p.x, FLOOR - 150, i, !close && dt >= -w ? 2 : dt < 0 ? 0 : 1);
    return;
  }
  const ad = Math.abs(dt);
  const far = front > REACH.far || front < REACH.back + 14;
  let q = ad <= JUST ? 2 : ad <= GOOD ? 1 : 0;
  if (s.m === 0 && q === 0) q = 1;
  if (far) {
    q = Math.min(q, 1);
    add(s, 'nobi', i);
  }
  let kind = y < 0 ? 1 : y > 0 ? 2 : 0;
  // 落ちてきた羽根は、低く打ち込めない
  if (kind === 2 && (dt > 3 || q === 0)) {
    kind = 0;
    q = 0;
  }
  const h = ballH(b, b.t);
  p.hop = clamp(h - SWEET - 6, 0, 70);
  p.lock = HIT_LOCK;
  if (q === 2) add(s, 'shin', i);
  if (kind) add(s, kind === 1 ? 'high' : 'low', i);
  shoot(s, i, kind, q, x * (i ? -1 : 1));
  s.n++;
  s.st.rally[0] = s.st.rally[1] = Math.max(s.st.rally[0], s.n);
  s.stop = q === 2 ? 4 : 2;
  if (s.m === 2) s.cnt++;
  fx('hane_hit', bx, FLOOR - h, i + kind * 2 + q * 8, s.m === 2 ? s.cnt : s.n);
  if (s.m === 0 && s.n >= WARM) begin(s, fx);
  else if (s.m === 1 && s.n === BIG) fx('hane_big', MID, 150);
  else if (s.m === 1 && (s.n === WORN || s.n === BROKEN)) fx('hane_worn', MID, 150, s.n === BROKEN ? 1 : 0);
}
/** 足ならしを終えて本番へ。ラリーはそのまま続く */
function begin(s: State, fx: Fx): void {
  s.m = 1;
  s.n = 0;
  fx('hane_start', MID, 150);
}

function toServe(s: State, who: 0 | 1): void {
  s.ph = 'serve';
  s.t = 0;
  s.n = 0;
  s.server = who;
  for (const p of s.p) {
    p.used = p.fan = p.hop = p.lock = 0;
    p.sw = 99;
  }
  if (s.m === 1 && s.el >= LIMIT) s.last = 1;
}

// ───────── 進行 ─────────
function stepPlay(s: State, pads: Pads, fx: Fx): void {
  if (s.m === 2 && (s.ph !== 'serve' || s.left < PEACE)) s.left--;
  movePlayers(s, pads, fx, true);
  if (s.ph === 'serve') {
    s.t++;
    const p = s.p[s.server];
    const auto = s.m === 1 ? 150 : s.m === 2 ? (s.left < PEACE ? 36 : 90) : 130;
    if ((s.t > 14 && pads[s.server].pressed & BTN.A) || s.t >= auto) {
      p.sw = 0;
      p.lock = HIT_LOCK;
      const to = (1 - s.server) as 0 | 1;
      const x = p.x + (s.server ? -30 : 30);
      const d = s.m === 1 ? 175 + rnd(s) * 90 : Math.abs(s.p[to].x - MID) - BEHIND;
      launch(s, to, 1, x, 96, at(to, clamp(d, 90, 346)), s.m === 2 ? 66 : 84, 18);
      s.ph = 'rally';
      s.t = 0;
      fx('hane_serve', x, FLOOR - 96, s.server);
    }
    return;
  }
  const b = s.fl;
  if (s.stop > 0) s.stop--;
  else b.t++;
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    const pad = pads[i];
    if (pad.pressed & BTN.C && !p.used && s.m === 1) {
      // 間に合わないときは出さない(使ったことにならない)
      if (s.fl.T - s.fl.t >= winOf(s) + FAN.wait + 2) {
        p.used = 1;
        p.fan = 1;
        p.lock = Math.max(p.lock, 12);
        add(s, 'fan', i);
        fx('hane_fan', p.x, FLOOR - 100, i);
      } else fx('hane_nofan', p.x, FLOOR - 160, i);
    }
    if (pad.pressed & BTN.A && p.lock === 0) swing(s, i as 0 | 1, pad.y, pad.x, fx);
  }
  const c = s.fl;
  if (c.t >= c.T + c.G) {
    s.ph = 'fall';
    s.t = 0;
    s.lose = c.to;
  }
}

function stepFall(s: State, pads: Pads, fx: Fx): void {
  s.t++;
  movePlayers(s, pads, fx, s.m !== 1);
  // 地面に着いてから10フレーム置いて決める(相方の「打てた」が遅れて届いても、ちらつかない)
  if (s.t === 10) {
    add(s, 'oto', s.lose);
    s.big = s.m === 1 && s.n >= BIG ? 1 : 0;
    fx('hane_drop', s.fl.x1, FLOOR, s.lose, s.m === 1 ? 1 + s.big : 0);
  }
  if (s.m === 0 && s.t >= 50) {
    if (++s.warm >= 2) begin(s, fx);
    toServe(s, s.lose);
  } else if (s.m === 2 && s.t >= 34) toServe(s, s.lose);
  else if (s.m === 1 && s.t >= 56) {
    s.ph = 'pick';
    s.t = 0;
    s.sel = 1;
    s.wob = 0;
    // まだ描いていない物から3つ
    const has = s.p[s.lose].marks;
    const all: number[] = [];
    for (let k = s.big ? 10 : 0; k < (s.big ? 14 : 10); k++) if (!has.some((m) => m.k === k)) all.push(k);
    for (let j = 0; j < 3; j++) {
      const r = Math.floor(rnd(s) * all.length);
      s.cand[j] = all.length ? all.splice(r, 1)[0] : 10 + j;
    }
    fx('hane_pick', MID, 200, s.lose);
  }
}

function stepInk(s: State, pads: Pads, fx: Fx): void {
  s.t++;
  const w = 1 - s.lose;
  const L = s.p[s.lose];
  if (s.ph === 'pick') {
    const pr = pads[w].pressed;
    const go = (pr & BTN.RIGHT ? 1 : 0) - (pr & BTN.LEFT ? 1 : 0);
    if (go) {
      s.sel = (s.sel + go + 3) % 3;
      fx('hane_sel', MID, 300, s.sel);
    }
    if ((s.t > 16 && pr & BTN.A) || s.t >= PICK) {
      s.ph = 'brush';
      s.t = 0;
      fx('hane_brush', MID, 260, s.lose, s.big);
    }
    return;
  }
  // 塗られる側は A でじたばたできる。暴れるほど線がよれる
  if (s.t < DAB && pads[s.lose].pressed & BTN.A && s.wob < 6) {
    s.wob++;
    add(s, 'jita', s.lose);
    fx('hane_jita', MID, 240, s.lose, s.wob);
  }
  if (s.t === DAB) {
    L.marks.push({ k: s.cand[s.sel], w: s.wob });
    L.ink = Math.min(LOSE, L.ink + 1 + s.big);
    s.st.fude[s.lose] = L.ink;
    fx('hane_done', MID, 260, s.lose, s.cand[s.sel]);
  }
  if (s.t < BRUSH) return;
  if (L.ink >= LOSE || s.last) {
    const o = s.p[w].ink;
    s.winner = (L.ink >= o ? w : s.lose) as 0 | 1;
    s.ph = 'over';
    s.t = 0;
    fx('hane_over', MID, 200, s.winner);
  } else toServe(s, s.lose);
}

function step(s: State, pads: Pads, fx: Fx): void {
  s.f++;
  if (s.m === 1 && s.ph !== 'over' && s.ph !== 'turn') s.el++;
  switch (s.ph) {
    case 'serve':
    case 'rally':
      stepPlay(s, pads, fx);
      break;
    case 'fall':
      if (s.m === 2) s.left--;
      stepFall(s, pads, fx);
      break;
    case 'pick':
    case 'brush':
      stepInk(s, pads, fx);
      break;
    case 'over':
      if (++s.t >= OVER) {
        s.ph = 'turn';
        s.t = 0;
        fx('hane_turn', MID, 200);
      }
      break;
    case 'turn':
      s.t++;
      movePlayers(s, pads, fx, true);
      if (s.t >= TURN) {
        s.m = 2;
        toServe(s, (1 - s.winner) as 0 | 1);
        fx('whistle');
      }
      break;
    case 'end':
      s.t++;
      if (s.t === 60 && !s.p[s.winner].marks.length) {
        // 無傷の勝者にも、おかえしの一筆
        s.p[s.winner].marks.push({ k: 4, w: 0 });
        fx('hane_done', MID, 260, s.winner, 4);
      }
      if (s.t === 120) fx('hane_photo', MID, 200, s.winner);
      break;
  }
  if (s.m === 2 && s.ph !== 'end' && s.left <= 0) {
    s.left = 0;
    s.ph = 'end';
    s.t = 0;
    for (const p of s.p) p.vx = 0;
    fx('hane_end', MID, 200, s.cnt);
  }
}

function result(s: State): ModeResult | null {
  if (s.ph !== 'end' || s.t < END) return null;
  const n = s.cnt;
  const medal = n >= MARKS[2] ? 3 : n >= MARKS[1] ? 2 : n >= MARKS[0] ? 1 : 0;
  return { ok: medal > 0, medal, score: n, winner: s.winner, stats: s.st };
}

export const mode = { init, step, result };
