// 縁日「ふたり射的」の盤面。1丁の銃を、1人が横だけ、もう1人が縦だけ動かして撃つ。
import { approach, clamp, dsin } from '../../core/dmath.ts';
import { rnd } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

// ───────── 数値(調整するときはここだけ) ─────────
export const LIMIT = 90 * 60;
/** 棚がえ・交代・総ざらいの時刻 */
export const CUT = { warm: 15 * 60, two: 30 * 60, swap: 45 * 60, three: 60 * 60, all: 75 * 60 };
/** 横と縦の動き: 動きはじめの速さ、1フレームごとの伸び、いちばん速いとき、放したあとの残り方 */
export const MOVE = [
  { v0: 1.5, up: 0.34, max: 6.2 },
  { v0: 1.3, up: 0.28, max: 4.8 },
];
export const SLIDE = 0.55;
/** 引き金から着弾まで。この間に相方の A が届けば「せーの撃ち」 */
export const FLY = 16;
export const JOINT = 15;
const RELOAD = 40;
/** 着弾の広さ。軽い弾と大きい弾 */
export const REACH = [5, 20];
export const ELBOW = { wind: 8, cd: 180, own: 120, idle: 60, other: 34 };
export const SWAP = 150;
export const END = 190;
export const MARKS: [number, number, number] = [450, 1200, 2200];
/** 続けて当てたときのおひねり(1回ごとに増える分と、増える回数の上限) */
const OHINERI = 7;
export const CHAIN = 4;

// ───────── 場所 ─────────
export const SHELF = [178, 276, 374];
export const SLOT = [215, 347, 480, 612, 745];
const LANE = [281, 413, 546, 678];
export const EDGE = [150, 810];
export const AIM = { x0: 128, x1: 832, y0: 100, y1: 402 };

// ───────── 的 ─────────
export const BOX = 0;
export const KASHI = 1;
export const DARUMA = 2;
export const NEKO = 3;
export const FUNE = 4;
export const KINGYO = 5;
export const FUSEN = 6;
export const KITSUNE = 7;
export const SAIFU = 8;
/** 幅・高さ・点・倒れるまでの弾の数 */
export const KIND = [
  { w: 50, h: 44, pt: 10, hp: 1 },
  { w: 88, h: 68, pt: 10, hp: 1 },
  { w: 66, h: 66, pt: 30, hp: 2 },
  { w: 66, h: 80, pt: 40, hp: 2 },
  { w: 88, h: 56, pt: 25, hp: 1 },
  { w: 66, h: 42, pt: 30, hp: 1 },
  { w: 48, h: 56, pt: 20, hp: 1 },
  { w: 68, h: 74, pt: 100, hp: 1 },
  { w: 60, h: 48, pt: -30, hp: 1 },
];
export const OYAJI_PT = -50;
const FOX = { peek: 40, stay: 150 };

/** 的ひとつ。x,y は中心。st: 0 立っている 1 倒れている 2 引っこむ */
export interface Thing {
  id: number;
  k: number;
  sh: number;
  sl: number;
  x: number;
  y: number;
  vx: number;
  t: number;
  st: number;
  hp: number;
  /** 当たった所。-1 左端 〜 1 右端 */
  d: number;
  /** 絵の種類(財布では持ち主) */
  v: number;
  lock: number;
  /** ぐらついてからのフレーム。0 はなし */
  wob: number;
}
export interface Shot {
  t: number;
  who: 0 | 1;
  x: number;
  y: number;
  both: number;
  gap: number;
  a: number[];
  b: number[];
}
export interface State {
  rng: number;
  f: number;
  ph: 'play' | 'swap' | 'end';
  t: number;
  el: number;
  /** 横の役の人 */
  xr: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 向きのキーを押している長さと向き。[横, 縦] */
  dir: [number, number];
  since: [number, number];
  shot: Shot | null;
  load: number;
  buf: [number, number];
  el8: [number, number];
  cd: [number, number];
  things: Thing[];
  no: number;
  next: number;
  fox: number;
  oy: { on: number; x: number; dir: number; t: number; hit: number; n: number; rest: number; lock: number };
  score: number;
  chain: number;
  stop: number;
  /** 顔つき: よろこび・がっかり・財布を撃たれた人 */
  joy: number;
  sad: number;
  purse: [number, number];
  medal: number;
  /** 取った景品(種類×4+柄)。台に積んで見せる */
  loot: number[];
  st: Record<string, [number, number]>;
}

const ID_OYAJI = -1;
const put = (s: State, k: number, sh: number, sl: number, x: number, y: number): Thing => {
  const q: Thing = { id: ++s.no, k, sh, sl, x, y, vx: 0, t: 0, st: 0, hp: KIND[k].hp, d: 0, v: Math.floor(rnd(s) * 3), lock: 0, wob: 0 };
  s.things.push(q);
  return q;
};
const onShelf = (s: State, k: number, sh: number, sl: number): Thing => put(s, k, sh, sl, SLOT[sl], SHELF[sh] - KIND[k].h / 2);

function init(a: { first: 0 | 1 }, seed: number): State {
  const s: State = {
    rng: seed, f: 0, ph: 'play', t: 0, el: 0, xr: a?.first ?? 0, x: AIM.x0, y: AIM.y1, vx: 0, vy: 0, dir: [0, 0], since: [99, 99],
    shot: null, load: 0, buf: [0, 0], el8: [0, 0], cd: [0, 0], things: [], no: 0, next: 40, fox: 8 * 60,
    oy: { on: 0, x: 0, dir: 1, t: 0, hit: 0, n: 0, rest: 0, lock: 0 },
    score: 0, chain: 0, stop: 0, joy: 0, sad: 0, purse: [0, 0], medal: 0, loot: [],
    st: { uchi: [0, 0], ate: [0, 0], hazure: [0, 0], iki: [0, 0], hiji: [0, 0], oyaji: [0, 0], saifu: [0, 0], seno: [0, 0], kitsune: [0, 0], nuke: [0, 0] },
  };
  // 始まりの棚: 大きい箱だけ。最初の1つは真ん中の段の近く
  for (const [sh, sl] of [[1, 1], [2, 3], [0, 2], [1, 4], [2, 1]]) onShelf(s, KASHI, sh, sl).t = 60;
  return s;
}

// ───────── 棚の中身 ─────────
export const stageOf = (el: number): number => (el < CUT.warm ? 0 : el < CUT.two ? 1 : el < CUT.three ? 2 : el < CUT.all ? 3 : 4);
/** 段ごとに、水路なら 1 */
export const river = (stage: number, sh: number): number => (stage >= 2 && sh === 0) || (stage >= 3 && sh === 2) ? 1 : 0;
// 総ざらいでも1つ空けておく(狐の出る所)
const CAP = [5, 7, 5, 4, 4];
const FLOATS = [0, 0, 2, 2, 3];
const BALLOON = [0, 1, 1, 2, 3];
const EVERY = [34, 34, 34, 28, 14];

function spawn(s: State): void {
  const g = stageOf(s.el);
  s.next = EVERY[g];
  const up = s.things.filter((q) => q.st === 0);
  const still = up.filter((q) => q.sl >= 0);
  const free: [number, number][] = [];
  for (let sh = 0; sh < 3; sh++) {
    if (river(g, sh)) continue;
    // 棚からこぼれている途中の所にも置かない
    for (let sl = 0; sl < 5; sl++) if (!s.things.some((q) => q.sh === sh && q.sl === sl)) free.push([sh, sl]);
  }
  const r = rnd(s);
  // 水路と風船を先に見る
  for (let sh = 0; sh < 3; sh++) {
    if (!river(g, sh) || rnd(s) > 0.5) continue;
    const here = up.filter((q) => q.sh === sh && q.sl === -1);
    const dir = sh ? -1 : 1;
    const from = dir > 0 ? EDGE[0] - 60 : EDGE[1] + 60;
    if (here.length < FLOATS[g] && here.every((q) => Math.abs(q.x - from) > 230)) {
      const k = r < 0.55 ? FUNE : KINGYO;
      const q = put(s, k, sh, -1, from, SHELF[sh] - KIND[k].h / 2 - 2);
      q.vx = dir * (k === FUNE ? 1 : 1.25) * (g >= 3 ? 1.2 : 1);
      return;
    }
  }
  if (up.filter((q) => q.k === FUSEN).length < BALLOON[g] && rnd(s) < 0.5) {
    const i = Math.floor(rnd(s) * 4);
    if (!s.things.some((q) => q.k === FUSEN && q.sl === -2 - i)) {
      put(s, FUSEN, -1, -2 - i, LANE[i], 330);
      return;
    }
  }
  if (still.length >= CAP[g] || !free.length) return;
  const [sh, sl] = free[Math.floor(rnd(s) * free.length)];
  if (g === 0) return void onShelf(s, KASHI, sh, sl);
  if ((g === 2 || g === 3) && !up.some((q) => q.k === SAIFU) && r < 0.3) {
    onShelf(s, SAIFU, sh, sl).v = rnd(s) < 0.5 ? 0 : 1;
    return;
  }
  const w = rnd(s);
  onShelf(s, g === 1 ? (w < 0.35 ? KASHI : w < 0.65 ? BOX : w < 0.85 ? DARUMA : NEKO) : w < 0.42 ? BOX : w < 0.72 ? DARUMA : NEKO, sh, sl);
}

function stepThings(s: State, fx: Fx): void {
  const g = stageOf(s.el);
  for (const q of s.things) {
    if (q.wob > 0 && ++q.wob > 40) q.wob = 0;
    if (q.lock) continue;
    q.t++;
    if (q.st) continue;
    if (q.k === FUSEN) q.y = 235 + dsin(q.t * 0.017 + 1.3) * 118;
    else if (q.sl === -1) {
      q.x += q.vx;
      q.y = SHELF[q.sh] - KIND[q.k].h / 2 - 2 + (q.k === KINGYO ? dsin(q.t * 0.09) * 7 - 6 : dsin(q.t * 0.06) * 2);
      if (q.x < EDGE[0] - 70 || q.x > EDGE[1] + 70) q.t = 9999;
    } else if (q.k === KITSUNE) {
      if (q.t === FOX.peek) fx('sht_fox', q.x, q.y);
      if (q.t >= FOX.peek + FOX.stay) {
        q.st = 2;
        q.t = 0;
        fx('sht_foxgo', q.x, q.y);
      }
    }
  }
  s.things = s.things.filter((q) => !(q.st === 1 && q.t > 46) && !(q.st === 2 && q.t > 16) && !(q.t >= 9999));
  // 狐
  if (g >= 2 && s.ph === 'play' && --s.fox <= 0 && s.el < LIMIT - 200) {
    const free: number[] = [];
    for (let sl = 0; sl < 5; sl++) if (!s.things.some((q) => q.sh === 1 && q.sl === sl)) free.push(sl);
    if (free.length && Math.abs(s.el - CUT.swap + 100) > 130 && Math.abs(s.el - CUT.three + 100) > 130) {
      const q = onShelf(s, KITSUNE, 1, free[Math.floor(rnd(s) * free.length)]);
      s.fox = 480 + Math.floor(rnd(s) * 180);
      fx('sht_rustle', q.x, q.y);
    } else s.fox = 20;
  }
  // おやじ
  const o = s.oy;
  if (o.lock) return;
  if (!o.on) {
    if (s.ph === 'play' && (s.el === 35 * 60 || s.el === 48 * 60 || s.el === 64 * 60)) {
      o.on = 1;
      o.dir = s.el === 48 * 60 ? -1 : 1;
      o.x = o.dir > 0 ? EDGE[0] - 70 : EDGE[1] + 70;
      o.t = o.hit = 0;
      o.rest = 0;
      fx('sht_oyaji', o.x, 200);
    }
    return;
  }
  o.t++;
  if (o.hit > 0) {
    if (++o.hit > 120) {
      o.hit = -1;
    }
    return;
  }
  if (o.hit === 0 && o.t > 130 && o.rest < 70) {
    o.rest++;
    return;
  }
  o.x += o.dir * (o.hit < 0 ? 5 : 1.9);
  if (o.x < EDGE[0] - 75 || o.x > EDGE[1] + 75) o.on = 0;
}

// ───────── 撃つ ─────────
/** 撃てる的か。立ち上がる途中と、のぞいているだけの狐には当たらない */
export const live = (q: Thing): boolean => q.st === 0 && q.t >= (q.k === KITSUNE ? FOX.peek : 9);
const hitOyaji = (s: State, x: number, y: number, m: number): boolean => {
  const o = s.oy;
  if (!o.on || o.hit) return false;
  return (Math.abs(x - o.x) < 34 + m && Math.abs(y - 228) < 40 + m) || (Math.abs(x - o.x) < 50 + m && y > 262 && y < 376);
};
function aimAt(s: State, x: number, y: number, m: number): number[] {
  if (x < EDGE[0] || x > EDGE[1]) return [];
  const out: [number, number][] = [];
  for (const q of s.things) {
    if (!live(q)) continue;
    const k = KIND[q.k];
    const dx = Math.abs(x - q.x) - k.w / 2;
    const dy = Math.abs(y - q.y) - k.h / 2;
    if (dx > m || dy > m) continue;
    out.push([Math.max(dx, dy), q.id]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (!out.length) return hitOyaji(s, x, y, m) ? [ID_OYAJI] : [];
  return out.slice(0, m > 10 ? 3 : 1).map((e) => e[1]);
}
const lockAll = (s: State, ids: number[], on: number): void => {
  for (const id of ids) {
    if (id === ID_OYAJI) s.oy.lock = on;
    const q = s.things.find((e) => e.id === id);
    if (q) q.lock = on;
  }
};

function land(s: State, h: Shot, fx: Fx): void {
  lockAll(s, h.a, 0);
  lockAll(s, h.b, 0);
  const w = h.who;
  const ids = h.both ? h.b : h.a;
  s.shot = null;
  s.load = RELOAD;
  if (h.both) for (const i of [0, 1]) s.st.seno[i]++;
  if (!ids.length) {
    s.chain = 0;
    s.st.hazure[w]++;
    // いちばん近い的まで、横と縦のどちらがずれていたか
    let best = 46;
    let why = 0;
    for (const q of s.things) {
      if (!live(q) || q.k === SAIFU) continue;
      const dx = Math.max(0, Math.abs(h.x - q.x) - KIND[q.k].w / 2);
      const dy = Math.max(0, Math.abs(h.y - q.y) - KIND[q.k].h / 2);
      if (Math.max(dx, dy) < best) {
        best = Math.max(dx, dy);
        why = dx > dy ? 1 : 2;
      }
    }
    fx('sht_miss', h.x, h.y, why, why ? (why === 1 ? s.xr : 1 - s.xr) : -1);
    return;
  }
  let got = 0;
  let good = 0;
  for (const id of ids) {
    if (id === ID_OYAJI) {
      const o = s.oy;
      o.hit = 1;
      o.n++;
      got += OYAJI_PT;
      s.st.oyaji[w]++;
      s.stop = 5;
      s.sad = 70;
      s.chain = 0;
      fx('sht_ouch', o.x, 228, o.n);
      continue;
    }
    const q = s.things.find((e) => e.id === id);
    if (!q || q.st) continue;
    const k = KIND[q.k];
    q.d = clamp((h.x - q.x) / (k.w / 2), -1, 1);
    q.hp -= h.both ? 2 : 1;
    if (q.hp > 0) {
      q.wob = 1;
      good++;
      fx('sht_wob', q.x, q.y, q.k);
      continue;
    }
    q.st = 1;
    q.t = 0;
    if (q.k === SAIFU) {
      got += k.pt;
      s.st.saifu[w]++;
      s.purse[q.v] = 110;
      s.sad = 0;
      s.chain = 0;
      s.stop = 4;
      fx('sht_purse', q.x, q.y, q.v);
      continue;
    }
    good++;
    s.chain++;
    const extra = Math.min(s.chain - 1, CHAIN) * OHINERI;
    got += k.pt + extra;
    s.st.ate[w]++;
    if (q.k !== FUSEN && s.loot.length < 30) s.loot.push(q.k * 4 + q.v);
    if (q.k === KITSUNE) s.st.kitsune[w]++;
    if (q.k >= DARUMA) s.stop = q.k === KITSUNE ? 6 : 3;
    fx('sht_hit', q.x, q.y, q.k, k.pt + extra);
    if (extra) fx('sht_ohineri', q.x, q.y, Math.min(s.chain - 1, CHAIN));
  }
  if (good) s.joy = 46;
  s.score = Math.max(0, s.score + got);
}

function trigger(s: State, pads: Pads, fx: Fx): void {
  for (let i = 0; i < 2; i++) {
    if (s.buf[i] > 0) s.buf[i]--;
    if (pads[i].pressed & BTN.A) {
      s.buf[i] = 7;
      if (!s.shot && s.load > 7) {
        s.st.nuke[i]++;
        fx('sht_empty', 480, 440, i);
      }
    }
  }
  const h = s.shot;
  if (h) {
    const o = 1 - h.who;
    if (!h.both && s.buf[o] > 0 && h.t < JOINT) {
      h.both = 1;
      h.gap = h.t;
      s.buf[o] = 0;
      fx('sht_joint', h.x, h.y, o, h.t);
    }
    if (++h.t >= FLY) land(s, h, fx);
    return;
  }
  if (s.load > 0) {
    if (--s.load === 0) fx('sht_ready', 480, 440);
    return;
  }
  const w: number = s.buf[0] > 0 ? 0 : s.buf[1] > 0 ? 1 : -1;
  if (w < 0) return;
  s.buf[w] = 0;
  const x = s.x;
  const y = s.y;
  s.shot = { t: 0, who: w as 0 | 1, x, y, both: 0, gap: 0, a: aimAt(s, x, y, REACH[0]), b: aimAt(s, x, y, REACH[1]) };
  s.st.uchi[w]++;
  lockAll(s, s.shot.b, 1);
  lockAll(s, s.shot.a, 1);
  fx('sht_fire', x, y);
}

// ───────── ねらう ─────────
function glide(v: number, d: number, m: (typeof MOVE)[0]): number {
  if (!d) return Math.abs(v) < 0.3 ? 0 : v * SLIDE;
  const u = v * d;
  return d * (u < m.v0 ? m.v0 : Math.min(m.max, u + m.up));
}
function aim(s: State, pads: Pads, fx: Fx): void {
  const yr = (1 - s.xr) as 0 | 1;
  const want = [pads[s.xr].x, pads[yr].y];
  for (let i = 0; i < 2; i++) {
    const w = i ? yr : s.xr;
    s.since[i]++;
    if (want[i] && want[i] !== s.dir[i]) {
      if (s.dir[i] && s.since[i] < 40) s.st.iki[w]++;
      s.dir[i] = want[i];
      s.since[i] = 0;
    }
    if (want[i]) s.since[i] = 0;
  }
  s.vx = glide(s.vx, want[0], MOVE[0]);
  s.vy = glide(s.vy, want[1], MOVE[1]);
  for (let i = 0; i < 2; i++) {
    if (s.cd[i] > 0) s.cd[i]--;
    if (pads[i].pressed & BTN.C && !s.cd[i]) {
      s.cd[i] = ELBOW.cd;
      s.el8[i] = ELBOW.wind + 1;
      fx('sht_wind', 480, 440, i);
    }
    if (s.el8[i] > 0 && --s.el8[i] === 0) {
      // 自分の軸は押している向きへ大きく、相方の軸はどちらかへ少し飛ぶ
      const mine = i === s.xr ? 0 : 1;
      const d = want[mine] * ELBOW.own || (rnd(s) < 0.5 ? -1 : 1) * ELBOW.idle;
      const e = (rnd(s) < 0.5 ? -1 : 1) * ELBOW.other;
      s.x += mine ? e : d;
      s.y += mine ? d : e;
      s.st.hiji[i]++;
      fx('sht_elbow', s.x, s.y, i);
    }
  }
  s.x = clamp(s.x + s.vx, AIM.x0, AIM.x1);
  s.y = clamp(s.y + s.vy, AIM.y0, AIM.y1);
}

// ───────── 進行 ─────────
const clear = (s: State): void => {
  for (const q of s.things) {
    if (q.st) continue;
    if (q.lock) continue;
    q.st = 2;
    q.t = 0;
  }
  s.next = 26;
};
function step(s: State, pads: Pads, fx: Fx): void {
  s.f++;
  if (s.stop > 0) {
    s.stop--;
    // 止めている間に押した A も落とさない
    for (let i = 0; i < 2; i++) if (pads[i].pressed & BTN.A) s.buf[i] = 7;
    return;
  }
  if (s.joy > 0) s.joy--;
  if (s.sad > 0) s.sad--;
  for (const i of [0, 1]) if (s.purse[i] > 0) s.purse[i]--;
  if (s.ph === 'end') {
    s.t++;
    stepThings(s, fx);
    if (s.t === 40) fx(s.medal >= 2 ? 'sht_cry' : s.medal ? 'sht_bye' : 'sht_laugh', 480, 200);
    return;
  }
  if (s.ph === 'swap') {
    s.t++;
    stepThings(s, fx);
    if (s.t === 44) {
      s.xr = (1 - s.xr) as 0 | 1;
      fx('sht_swap', 480, 440);
    }
    s.vx = s.vy = 0;
    s.buf = [0, 0];
    s.el8 = [0, 0];
    s.dir = [0, 0];
    // 銃を反対側の柱へ立てかけ直す
    s.x = approach(s.x, AIM.x1, 9);
    s.y = approach(s.y, AIM.y1, 6);
    if (s.t >= SWAP) {
      s.ph = 'play';
      s.t = 0;
      s.load = 0;
      fx('sht_ready', 480, 440);
    }
    return;
  }
  s.t++;
  aim(s, pads, fx);
  trigger(s, pads, fx);
  stepThings(s, fx);
  if (--s.next <= 0) spawn(s);
  if (s.el < LIMIT) s.el++;
  if (s.el === CUT.two || s.el === CUT.three) {
    clear(s);
    fx('sht_shelf', 480, 90, s.el === CUT.two ? 1 : 2);
  }
  if (s.el === CUT.warm) fx('sht_news', 480, 90, 0);
  if (s.el === CUT.all) fx('sht_all', 480, 90);
  if (s.el > LIMIT - 300 && s.el < LIMIT && s.el % 60 === 0) fx('sht_tick', 480, 90);
  if (s.shot) return;
  if (s.el >= CUT.swap && !s.st.swap) {
    s.st.swap = [1, 1];
    s.ph = 'swap';
    s.t = 0;
    fx('sht_change', 480, 200);
  } else if (s.el >= LIMIT) {
    s.ph = 'end';
    s.t = 0;
    s.medal = s.score >= MARKS[2] ? 3 : s.score >= MARKS[1] ? 2 : s.score >= MARKS[0] ? 1 : 0;
    s.oy.on = 0;
    clear(s);
    fx('sht_end', 480, 200);
  }
}
function result(s: State): ModeResult | null {
  if (s.ph !== 'end' || s.t < END) return null;
  return { ok: s.medal > 0, medal: s.medal as 0 | 1 | 2 | 3, score: s.score, winner: -1, stats: s.st };
}
export const mode = { init, step, result };
