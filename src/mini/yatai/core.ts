// 縁日「てんてこ屋台」の盤面。左右に分かれた調理場で、台ごしに渡し合って客をさばく。60秒で左右の道具が入れ替わる。
import { approach, clamp, len, smooth } from '../../core/dmath.ts';
import { rnd, rndInt } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

// ───────── 数値(調整はここだけ) ─────────
export const TIME = 120 * 60;
/** 模様替え: 予告、始まり、かかる時間 */
export const WARN = 57 * 60;
export const FLIP = 60 * 60;
export const FLIP_LEN = 84;
/** 品が増える時刻。たこ焼きは最初から */
export const OPEN_AME = 11 * 60;
export const OPEN_KAKI = 30 * 60;
/** たこ焼き: 焼ける、焦げる、火が出る(前の段階からの長さ) */
export const YAKU = 240;
export const KOGE = 270;
export const HI = 240;
/** りんご飴をくぐらせる長さ */
export const AME = 120;
/** 氷を削る量。100で削り終わり */
const GARI = 9;
const GARI_HOLD = 0.4;
const SPEED = 3.7;
const ACC = 0.75;
const DASH = 11;
const DASH_V = 8.6;
const DASH_CD = 40;
/** 相方の操作しだいで結果が変わる所の溜め */
const TAME = 10;
const DAZED = 26;
/** 投げた物が、動いた相方を追う速さ */
const HOMING = 2.8;
/** 床に落ちた物が残る長さ */
export const FLOOR_LIFE = 10 * 60;
/** 待てる時間: 始め、品がそろってから、模様替えのあと */
const PATIENCE = [46 * 60, 38 * 60, 32 * 60];
/** 客の来る間: 始め、品がそろってから、模様替えのあと、最後の30秒 */
const COME = [7.5 * 60, 5.6 * 60, 4.6 * 60, 3.8 * 60];
export const BASE = 100;
export const TIP = 100;
export const MARKS: [number, number, number] = [900, 1500, 2500];
export const END = 110;

// ───────── 品物 ─────────
export const KIJI = 1; // たこ焼きの生地
export const TAKO = 2;
export const KURO = 3; // 黒焦げ
export const KORI = 4;
export const YUKI = 5; // 蜜のないかき氷
export const AKA = 6;
export const MIDORI = 7;
export const RINGO = 8;
export const RAME = 9; // りんご飴
export const MIZU = 10;
/** 客に出せる物 */
export const served = (k: number): boolean => k === TAKO || k === AKA || k === MIDORI || k === RAME || k === KURO;

// ───────── 置き場所 ─────────
export const S_KIJI = 0;
export const S_MIZU = 1;
export const S_AKA = 2;
export const S_MIDORI = 3;
export const S_NABE = 4;
export const S_TETSU = 5;
export const S_TETSU2 = 6;
export const S_GARI = 7;
export const S_RINGO = 8;
export const S_KORI = 9;
/** 前半の場所。模様替えで左右が裏返る */
export const SPOT: readonly (readonly [number, number])[] = [
  [74, 268], [74, 384], [172, 496], [262, 496], [366, 496],
  [788, 496], [690, 496], [594, 496], [886, 268], [886, 384],
];
/** 置き場所ごとの、はじめて使う品(0=たこ焼き 1=りんご飴 2=かき氷) */
export const NEED = [0, 0, 2, 2, 1, 0, 0, 2, 1, 2];
export const SRC: readonly number[] = [KIJI, MIZU, 0, 0, 0, 0, 0, 0, RINGO, KORI];
export const SEAT = [168, 346, 614, 792];
export const SEAT_Y = 184;
export const CELL_X = 480;
export const CELL_W = 56;
export const CELL_H = 52;
export const cellY = (i: number): number => 236 + i * CELL_H;
/** 模様替えで、奥の2つの台が片づいて通れるようになる */
export const GONE = 2;
/** 歩ける所(足もと) */
export const ROOM = { x0: 136, x1: 824, y0: 224, y1: 460 };
/** 体の半分の幅 */
const BODY = 24;
/** まん中の台に向かって立つ所(台の中心からの横の距離) */
export const BESIDE = CELL_W / 2 + BODY;

export interface Chef {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 向き。-1 0 1 */
  dx: number;
  dy: number;
  face: number;
  hold: number;
  dash: number;
  cd: number;
  /** ぶつけられてから、落とすまでの溜め */
  pend: number;
  daze: number;
  /** 見た目: 投げた・取った・出した・削っている、の残り */
  th: number;
  got: number;
  joy: number;
  gari: number;
  /** 動きの続いた長さ */
  t: number;
}
export interface Stove {
  /** 中の物。0=空 */
  k: number;
  t: number;
  /** 0なし 1火事 */
  fire: number;
  who: number;
}
export interface Air {
  k: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  n: number;
  /** 投げた人。落ちただけなら -1 */
  who: number;
  /** 相方を狙った。手ぶらの相方が動いたら、少し追いかける */
  to: number;
}
export interface Guest {
  /** 0空き 1来た 2待つ 3受け取った 4怒った */
  ph: number;
  want: number;
  look: number;
  t: number;
  left: number;
  max: number;
  /** もらった物 */
  got: number;
  no: number;
}
export interface State {
  rng: number;
  f: number;
  ph: 'play' | 'end';
  t: number;
  score: number;
  streak: number;
  best: number;
  /** 出せた数、怒らせた数 */
  ok: number;
  ng: number;
  /** 使える品の数 1〜3 */
  menu: number;
  /** 模様替えの進み 0〜FLIP_LEN */
  mv: number;
  p: [Chef, Chef];
  st: Stove[];
  cell: number[];
  fl: { k: number; x: number; y: number; t: number }[];
  air: Air[];
  cu: Guest[];
  come: number;
  n: number;
  stat: Record<string, [number, number]>;
}
const chef = (x: number, d: number): Chef => ({ x, y: 304, vx: 0, vy: 0, dx: d, dy: 0, face: d, hold: 0, dash: 0, cd: 0, pend: 0, daze: 0, th: 0, got: 0, joy: 0, gari: 0, t: 0 });
const guest = (): Guest => ({ ph: 0, want: 0, look: 0, t: 0, left: 0, max: 1, got: 0, no: 0 });

function init(_a: unknown, seed: number): State {
  const s: State = {
    rng: seed, f: 0, ph: 'play', t: 0, score: 0, streak: 0, best: 0, ok: 0, ng: 0, menu: 1, mv: 0,
    p: [chef(290, -1), chef(670, 1)],
    st: SPOT.map(() => ({ k: 0, t: 0, fire: 0, who: 0 })),
    cell: [0, 0, 0, 0, 0], fl: [], air: [], cu: [guest(), guest(), guest(), guest()], come: 4 * 60, n: 0,
    stat: { dashi: [0, 0], nage: [0, 0], koge: [0, 0], kaji: [0, 0], tai: [0, 0], otoshi: [0, 0], chigai: [0, 0], gari: [0, 0], atama: [0, 0], keshi: [0, 0], watashi: [0, 0] },
  };
  // 最初の客は、もう並んでいる
  sit(s, 2, TAKO);
  s.cu[2].ph = 2;
  return s;
}

// ───────── 場所を調べる(絵と自動操作からも使う) ─────────
export const flipK = (s: State): number => smooth(s.mv / FLIP_LEN);
export const moving = (s: State): boolean => s.mv > 0 && s.mv < FLIP_LEN;
export const stX = (s: State, i: number): number => SPOT[i][0] + (960 - 2 * SPOT[i][0]) * flipK(s);
export const stY = (i: number): number => SPOT[i][1];
export const opened = (s: State, i: number): boolean => s.menu > NEED[i];
/** まだある台の、いちばん奥の番号 */
export const cell0 = (s: State): number => (s.mv > 0 ? GONE : 0);

/** 品物 k を置き場所 i に入れられるか */
export function fits(s: State, i: number, k: number): boolean {
  if (!opened(s, i)) return false;
  const o = s.st[i];
  if (i === S_TETSU || i === S_TETSU2) return o.fire ? k === MIZU : k === KIJI && !o.k;
  if (i === S_NABE) return k === RINGO && !o.k;
  if (i === S_GARI) return k === KORI && !o.k;
  if (i === S_AKA || i === S_MIDORI) return k === YUKI;
  return false;
}
export const burning = (s: State): boolean => !!(s.st[S_TETSU].fire || s.st[S_TETSU2].fire);
/** 手ぶらで置き場所 i に触ると、何か起きるか */
export function gives(s: State, i: number): boolean {
  if (!opened(s, i)) return false;
  // 水は、火事のときだけ(ふだんは、ふたがしてある)
  if (i === S_MIZU) return burning(s);
  if (SRC[i]) return true;
  const o = s.st[i];
  return !o.fire && (o.k === TAKO || o.k === KURO || o.k === RAME || o.k === YUKI || o.k === KORI);
}
export interface Target {
  /** 0置き場所 1台 2客 3床 */
  kind: 0 | 1 | 2 | 3;
  i: number;
  x: number;
  y: number;
}
/** いま A を押すと効く物 */
export function target(s: State, w: number): Target | null {
  const p = s.p[w];
  const h = p.hold;
  const q = p.dx && p.dy ? 0.72 : 1;
  const rx = p.x + p.dx * 34 * q;
  const ry = p.y + p.dy * 34 * q;
  let best: Target | null = null;
  let bd = 1e9;
  const see = (kind: 0 | 1 | 2 | 3, i: number, x: number, y: number, bias: number, r: number): void => {
    const a = len(x - rx, y - ry);
    const b = len(x - p.x, y - p.y) + 14;
    const d = (a < b ? a : b) + bias;
    if (d < r + bias && d < bd) {
      bd = d;
      best = { kind, i, x, y };
    }
  };
  if (!moving(s)) {
    for (let i = 0; i < SPOT.length; i++) if (h ? fits(s, i, h) : gives(s, i)) see(0, i, stX(s, i), stY(i), 0, 66);
  }
  for (let i = cell0(s); i < s.cell.length; i++) if (h ? !s.cell[i] : s.cell[i]) see(1, i, CELL_X, cellY(i), 4, 60);
  if (h && served(h)) for (let i = 0; i < 4; i++) if (s.cu[i].ph === 2) see(2, i, SEAT[i], SEAT_Y, s.cu[i].want === h ? -6 : 6, 72);
  if (!h) s.fl.forEach((o, i) => see(3, i, o.x, o.y, -4, 52));
  return best;
}

export interface Aim {
  x: number;
  y: number;
  /** 0床 1相方 2置き場所 3客 */
  to: number;
}
/** いま B を押すと、どこへ飛ぶか。向いている方に相方・使える道具・客がいれば、そこへ寄る */
export function aim(s: State, w: number): Aim {
  const p = s.p[w];
  const q = s.p[1 - w];
  const n = p.dx && p.dy ? 0.7071 : 1;
  const ux = p.dx * n;
  const uy = p.dy * n;
  let bx = clamp(p.x + ux * 220, ROOM.x0, ROOM.x1);
  let by = clamp(p.y + uy * 170, ROOM.y0, ROOM.y1);
  let to = 0;
  let bs = 0;
  const see = (x: number, y: number, kind: number, min: number, far: number, plus: number): void => {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = len(dx, dy);
    if (d < 50 || d > far) return;
    const c = (dx * ux + dy * uy) / d;
    if (c < min) return;
    if (c + plus > bs) {
      bs = c + plus;
      bx = x;
      by = y;
      to = kind;
    }
  };
  see(q.x + q.vx * 6, q.y + q.vy * 6, 1, 0.7, 760, q.hold ? -0.2 : 0.06);
  if (!moving(s)) for (let i = 0; i < SPOT.length; i++) if (fits(s, i, p.hold)) see(stX(s, i), stY(i), 2, 0.86, 520, 0);
  if (served(p.hold) && p.hold !== KURO) for (let i = 0; i < 4; i++) if (s.cu[i].ph === 2 && s.cu[i].want === p.hold) see(SEAT[i], SEAT_Y, 3, 0.86, 420, 0);
  return { x: bx, y: by, to };
}

// ───────── 客 ─────────
function sit(s: State, i: number, want: number): void {
  const m = s.t < OPEN_AME ? 0 : s.t < FLIP ? 1 : 2;
  let look = (s.n * 5 + rndInt(s, 3)) % 6;
  while (s.cu.some((c, j) => j !== i && c.ph && c.look === look)) look = (look + 1) % 6;
  s.cu[i] = { ph: 1, want, look, t: 0, left: PATIENCE[m], max: PATIENCE[m], got: 0, no: s.n };
  s.n++;
}
function wants(s: State): number {
  const same = (k: number): number => s.cu.reduce((n, c) => n + (c.ph === 1 || c.ph === 2 ? +(c.want === k || (k === AKA && c.want === MIDORI)) : 0), 0);
  // 新しい品が増えた直後は、必ずその品
  const bag = [TAKO];
  if (s.menu > 1) bag.push(RAME);
  if (s.menu > 2) bag.push(AKA);
  let k = bag[rndInt(s, bag.length)];
  if (same(k) >= 2) k = bag[rndInt(s, bag.length)];
  return k === AKA && rnd(s) < 0.5 ? MIDORI : k;
}
function comes(s: State, fx: Fx): void {
  if (s.t === OPEN_AME || s.t === OPEN_KAKI) {
    s.menu++;
    s.come = 0;
    fx('yt_open', 480, 40, s.menu);
  }
  if (moving(s) || s.t > TIME - 9 * 60) return;
  if (s.come > 0) s.come--;
  const wait = s.cu.filter((c) => c.ph === 1 || c.ph === 2).length;
  // 手があいてしまったら、早めに来る
  if (s.come > 60 && !wait && s.t > 200) s.come = 60;
  if (s.come > 0) return;
  const free = [0, 1, 2, 3].filter((i) => !s.cu[i].ph);
  if (!free.length) {
    s.come = 30;
    return;
  }
  const fresh = s.t === OPEN_AME ? RAME : s.t === OPEN_KAKI ? AKA : 0;
  const i = s.n === 1 ? 1 : free[rndInt(s, free.length)];
  sit(s, i, fresh || (s.n === 1 ? TAKO : wants(s)));
  fx('yt_come', SEAT[i], 100, s.cu[i].look);
  s.come = COME[s.t < OPEN_KAKI ? 0 : s.t < FLIP ? 1 : s.t < TIME - 30 * 60 ? 2 : 3];
}
export const multOf = (streak: number): number => 10 + Math.min(streak, 5);
function serve(s: State, i: number, k: number, who: number, fx: Fx): void {
  const c = s.cu[i];
  c.got = k;
  c.t = 0;
  if (k === c.want) {
    const tip = Math.round((TIP * c.left) / c.max / 10);
    const pt = Math.round(((BASE / 10 + tip) * multOf(s.streak)) / 10) * 10;
    c.ph = 3;
    s.score += pt;
    s.ok++;
    s.streak++;
    s.best = Math.max(s.best, s.streak);
    if (who >= 0) {
      s.stat.dashi[who]++;
      s.p[who].joy = 34;
    }
    fx('yt_ok', SEAT[i], 150, pt, s.streak);
  } else {
    c.ph = 4;
    s.ng++;
    s.streak = 0;
    if (who >= 0) s.stat.chigai[who]++;
    fx('yt_ng', SEAT[i], 110, k === KURO ? 2 : 1);
  }
}
function guests(s: State, fx: Fx): void {
  const hold = moving(s);
  s.cu.forEach((c, i) => {
    if (!c.ph) return;
    c.t++;
    if (c.ph === 1 && c.t >= 26) {
      c.ph = 2;
      c.t = 0;
    } else if (c.ph === 2 && !hold) {
      c.left--;
      if (c.left === 8 * 60) fx('yt_hurry', SEAT[i], 110);
      if (c.left <= 0) {
        c.ph = 4;
        c.t = 0;
        s.ng++;
        s.streak = 0;
        fx('yt_ng', SEAT[i], 110, 0);
      }
    } else if ((c.ph === 3 && c.t >= 74) || (c.ph === 4 && c.t >= 62)) c.ph = 0;
  });
}

// ───────── 道具 ─────────
function put(s: State, i: number, k: number, who: number, fx: Fx): boolean {
  if (!fits(s, i, k)) return false;
  const o = s.st[i];
  const x = stX(s, i);
  const y = stY(i);
  if (k === MIZU) {
    o.fire = o.k = o.t = 0;
    if (who >= 0) s.stat.keshi[who]++;
    fx('yt_water', x, y - 20);
    return true;
  }
  if (i === S_AKA || i === S_MIDORI) {
    // 投げて蜜をくぐらせた。色がついて、手前の床へはねる
    fx('yt_mitsu', x, y - 30, i === S_AKA ? 0 : 1);
    toss(s, i === S_AKA ? AKA : MIDORI, x, y - 20, x, y - 60, -1, 16);
    return true;
  }
  o.k = k;
  o.t = 0;
  o.who = who < 0 ? 0 : who;
  fx(k === KIJI ? 'yt_ju' : k === RINGO ? 'yt_tapun' : 'yt_koto', x, y - 16);
  return true;
}
function stoves(s: State, fx: Fx): void {
  if (moving(s)) return;
  for (const i of [S_TETSU, S_TETSU2]) {
    const o = s.st[i];
    if (!o.k || o.fire) continue;
    o.t++;
    if (o.k === KIJI && o.t >= YAKU) {
      o.k = TAKO;
      o.t = 0;
      fx('yt_done', stX(s, i), stY(i) - 26, 0);
    } else if (o.k === TAKO) {
      if (o.t === KOGE - 100 || o.t === KOGE - 50) fx('yt_kogeru', stX(s, i), stY(i) - 26);
      if (o.t >= KOGE) {
        o.k = KURO;
        o.t = 0;
        s.stat.koge[o.who]++;
        fx('yt_koge', stX(s, i), stY(i) - 26);
      }
    } else if (o.k === KURO && o.t >= HI) {
      o.fire = 1;
      o.k = o.t = 0;
      s.stat.kaji[o.who]++;
      fx('yt_fire', stX(s, i), stY(i) - 26);
    }
  }
  const n = s.st[S_NABE];
  if (n.k === RINGO && ++n.t >= AME) {
    n.k = RAME;
    n.t = 0;
    fx('yt_done', stX(s, S_NABE), stY(S_NABE) - 26, 1);
  }
}

// ───────── 投げた物・落ちた物 ─────────
function drop(s: State, k: number, x: number, y: number, fx: Fx): void {
  if (k === MIZU || k === KURO) {
    fx(k === MIZU ? 'yt_basha' : 'yt_kona', x, y);
    return;
  }
  let fx0 = clamp(x, ROOM.x0, ROOM.x1);
  const fy = clamp(y, ROOM.y0, ROOM.y1 - 16);
  // 台の上には落ちない
  const w = CELL_W / 2 + 14;
  if (fy > cellY(cell0(s)) - CELL_H / 2 - 6 && Math.abs(fx0 - CELL_X) < w) fx0 = fx0 < CELL_X ? CELL_X - w : CELL_X + w;
  if (s.fl.length >= 12) s.fl.shift();
  s.fl.push({ k, x: fx0, y: fy, t: 0 });
  fx('yt_pota', fx0, fy, k);
}
function toss(s: State, k: number, x: number, y: number, tx: number, ty: number, who: number, n: number, to = 0): void {
  s.air.push({ k, x0: x, y0: y, x1: tx, y1: ty, t: 0, n, who, to });
}
function catches(s: State, a: Air, w: number, fx: Fx): boolean {
  const q = s.p[w];
  if (q.hold || q.daze || q.pend) return false;
  q.hold = a.k;
  q.got = 14;
  if (a.who >= 0) s.stat.nage[a.who]++;
  fx('yt_catch', q.x, q.y - 60, w);
  return true;
}
function flying(s: State, fx: Fx): void {
  for (let j = s.air.length - 1; j >= 0; j--) {
    const a = s.air[j];
    a.t++;
    if (a.to && a.who >= 0) {
      const q = s.p[1 - a.who];
      if (!q.hold && !q.pend) {
        a.x1 = approach(a.x1, q.x, HOMING);
        a.y1 = approach(a.y1, q.y, HOMING);
      }
    }
    const k = a.t / a.n;
    const x = a.x0 + (a.x1 - a.x0) * k;
    const y = a.y0 + (a.y1 - a.y0) * k;
    // 手ぶらの相方の近くへ来たら、受け取る
    if (a.who >= 0 && a.t >= TAME && k > 0.55) {
      const w = 1 - a.who;
      const q = s.p[w];
      if (len(q.x - x, q.y - y) < 44 && catches(s, a, w, fx)) {
        s.air.splice(j, 1);
        continue;
      }
    }
    if (a.t < a.n) continue;
    s.air.splice(j, 1);
    if (a.who < 0) {
      drop(s, a.k, a.x1, a.y1, fx);
      continue;
    }
    let done = false;
    if (served(a.k) && a.y1 < ROOM.y0 - 6)
      for (let i = 0; i < 4; i++)
        if (!done && s.cu[i].ph === 2 && Math.abs(SEAT[i] - a.x1) < 50) {
          serve(s, i, a.k, a.who, fx);
          done = true;
        }
    if (!done && !moving(s))
      for (let i = 0; i < SPOT.length; i++) if (!done && len(stX(s, i) - a.x1, stY(i) - a.y1) < 48 && put(s, i, a.k, a.who, fx)) done = true;
    if (done) continue;
    const w = 1 - a.who;
    const q = s.p[w];
    if (len(q.x - a.x1, q.y - a.y1) < 40) {
      // 手がふさがった相方の頭に当たる
      s.stat.atama[a.who]++;
      fx('yt_kotsu', q.x, q.y - 60, w, a.k);
      if (a.k === MIZU) {
        fx('yt_basha', q.x, q.y);
        continue;
      }
      toss(s, a.k, q.x, q.y - 40, clamp(q.x + (a.x1 > a.x0 ? 44 : -44), ROOM.x0, ROOM.x1), q.y, -1, 14);
      continue;
    }
    for (let i = cell0(s); i < s.cell.length; i++)
      if (!done && !s.cell[i] && Math.abs(CELL_X - a.x1) < 34 && Math.abs(cellY(i) - a.y1) < 27) {
        s.cell[i] = a.k;
        fx('yt_koto', CELL_X, cellY(i));
        done = true;
      }
    if (!done) drop(s, a.k, a.x1, a.y1, fx);
  }
  for (let i = s.fl.length - 1; i >= 0; i--)
    if (++s.fl[i].t >= FLOOR_LIFE) {
      fx('yt_kona', s.fl[i].x, s.fl[i].y);
      s.fl.splice(i, 1);
    }
}

// ───────── 店番 ─────────
function act(s: State, w: number, fx: Fx): void {
  const p = s.p[w];
  const g = target(s, w);
  if (!g) {
    fx('yt_mu', p.x, p.y - 70, w);
    return;
  }
  if (g.kind === 3) {
    p.hold = s.fl[g.i].k;
    s.fl.splice(g.i, 1);
    p.got = 10;
    fx('yt_toru', p.x, p.y - 50);
  } else if (g.kind === 1) {
    const k = s.cell[g.i];
    s.cell[g.i] = p.hold;
    if (p.hold) s.stat.watashi[w]++;
    fx(p.hold ? 'yt_koto' : 'yt_toru', g.x, g.y);
    p.hold = k;
    p.got = 10;
  } else if (g.kind === 2) {
    const k = p.hold;
    p.hold = 0;
    serve(s, g.i, k, w, fx);
  } else if (p.hold) {
    if (g.i === S_AKA || g.i === S_MIDORI) {
      p.hold = g.i === S_AKA ? AKA : MIDORI;
      p.got = 12;
      fx('yt_mitsu', g.x, g.y - 30, g.i === S_AKA ? 0 : 1);
    } else {
      put(s, g.i, p.hold, w, fx);
      p.hold = 0;
      p.got = 8;
    }
  } else if (SRC[g.i]) {
    p.hold = SRC[g.i];
    p.got = 10;
    fx('yt_toru', g.x, g.y, 1);
  } else if (s.st[g.i].k === KORI) shave(s, w, GARI, fx);
  else {
    const o = s.st[g.i];
    p.hold = o.k;
    o.k = o.t = 0;
    p.got = 12;
    fx(p.hold === KURO ? 'yt_kogetoru' : 'yt_toru', g.x, g.y);
  }
}
function shave(s: State, w: number, d: number, fx: Fx): void {
  const o = s.st[S_GARI];
  s.p[w].gari = 12;
  const was = o.t;
  o.t += d;
  if (d >= GARI) {
    s.stat.gari[w]++;
    fx('yt_gari', stX(s, S_GARI), stY(S_GARI) - 40, o.t / 100);
  } else if (Math.floor(was / 6) !== Math.floor(o.t / 6)) fx('yt_gari', stX(s, S_GARI), stY(S_GARI) - 40, o.t / 100);
  if (o.t >= 100) {
    o.k = YUKI;
    o.t = 0;
    fx('yt_done', stX(s, S_GARI), stY(S_GARI) - 40, 2);
  }
}
function walls(s: State, p: Chef): void {
  p.x = clamp(p.x, ROOM.x0, ROOM.x1);
  p.y = clamp(p.y, ROOM.y0, ROOM.y1);
  // まん中の台。模様替えのあとは、奥だけ通れる
  const top = cellY(s.mv >= FLIP_LEN ? GONE : 0) - CELL_H / 2 - 8;
  const w = CELL_W / 2 + BODY;
  if (p.y > top && Math.abs(p.x - CELL_X) < w) {
    if (s.mv >= FLIP_LEN && p.y - top < 9 && Math.abs(p.x - CELL_X) < w - 8) p.y = top;
    else p.x = p.x < CELL_X ? CELL_X - w : CELL_X + w;
  }
}
function chefs(s: State, pads: Pads, fx: Fx): void {
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    const pad = pads[i];
    for (const k of ['cd', 'th', 'got', 'joy', 'gari'] as const) if (p[k] > 0) p[k]--;
    p.t++;
    if (p.pend > 0 && --p.pend === 0) {
      p.daze = DAZED;
      if (p.hold) {
        s.stat.otoshi[i]++;
        toss(s, p.hold, p.x, p.y - 50, clamp(p.x + p.vx * 8 + p.face * 14, ROOM.x0, ROOM.x1), clamp(p.y + 16, ROOM.y0, ROOM.y1), -1, 18);
        p.hold = 0;
      }
      fx('yt_ta', p.x, p.y - 50, i);
    }
    const free = !p.daze;
    if (p.daze > 0) p.daze--;
    const mx = free ? pad.x : 0;
    const my = free ? pad.y : 0;
    if (mx || my) {
      p.dx = mx;
      p.dy = my;
      if (mx) p.face = mx;
    }
    if (p.dash > 0) {
      p.dash--;
      const n = p.dx && p.dy ? 0.7071 : 1;
      p.vx = p.dx * n * DASH_V;
      p.vy = p.dy * n * DASH_V;
    } else {
      const n = (mx && my ? 0.7071 : 1) * SPEED;
      const a = mx || my ? ACC : ACC * 0.8;
      p.vx = approach(p.vx, mx * n, a);
      p.vy = approach(p.vy, my * n, a);
    }
    p.x += p.vx;
    p.y += p.vy;
    walls(s, p);
    if (!free) continue;
    if (pad.pressed & BTN.A) act(s, i, fx);
    else if (pad.held & BTN.A && !p.hold && s.st[S_GARI].k === KORI && !moving(s)) {
      const g = target(s, i);
      if (g && g.kind === 0 && g.i === S_GARI) shave(s, i, GARI_HOLD, fx);
    }
    if (pad.pressed & BTN.B) {
      if (p.hold) {
        const m = aim(s, i);
        const d = len(m.x - p.x, m.y - p.y);
        toss(s, p.hold, p.x, p.y, m.x, m.y, i, Math.round(clamp(d / 11.5, 16, 56)), m.to === 1 ? 1 : 0);
        p.hold = 0;
        p.th = 14;
        fx('yt_nage', p.x, p.y - 50, i);
      } else fx('yt_mu', p.x, p.y - 70, i);
    }
    if (pad.pressed & BTN.C && !p.cd) {
      p.dash = DASH;
      p.cd = DASH_CD;
      fx('yt_dash', p.x, p.y, p.dx, p.dy);
    }
  }
  // 体のぶつかり合い
  const [a, b] = s.p;
  const dx = b.x - a.x;
  const dy = (b.y - a.y) * 1.25;
  const d = len(dx, dy);
  if (d < 38) {
    const ux = d > 0.01 ? dx / d : 1;
    const uy = d > 0.01 ? dy / d : 0;
    const m = (38 - d) / 2;
    a.x -= ux * m;
    a.y -= uy * m * 0.8;
    b.x += ux * m;
    b.y += uy * m * 0.8;
    walls(s, a);
    walls(s, b);
    for (let i = 0; i < 2; i++) {
      const p = s.p[i];
      const q = s.p[1 - i];
      if (p.dash > 0 && !q.pend && !q.daze) {
        const g = i ? -1 : 1;
        q.pend = TAME;
        q.dash = 0;
        q.vx = ux * g * 8;
        q.vy = uy * g * 8;
        p.dash = 0;
        p.vx = -ux * g * 3;
        p.vy = -uy * g * 3;
        s.stat.tai[i]++;
        fx('yt_don', (a.x + b.x) / 2, (a.y + b.y) / 2 - 30, i);
        break;
      }
    }
  }
}

// ───────── 進行 ─────────
function step(s: State, pads: Pads, fx: Fx): void {
  s.f++;
  s.t++;
  if (s.ph === 'end') return;
  if (s.t === WARN) fx('yt_warn', 480, 40);
  if (s.t >= FLIP && s.mv < FLIP_LEN) {
    if (s.mv === 0) {
      fx('yt_flip', 480, 300);
      for (let i = 0; i < GONE; i++)
        if (s.cell[i]) {
          drop(s, s.cell[i], CELL_X - 50, cellY(i), fx);
          s.cell[i] = 0;
        }
    }
    if (++s.mv === FLIP_LEN) fx('yt_flipend', 480, 300);
  }
  comes(s, fx);
  chefs(s, pads, fx);
  stoves(s, fx);
  flying(s, fx);
  guests(s, fx);
  if (s.t >= TIME) {
    s.ph = 'end';
    s.t = 0;
    fx('yt_end', 480, 270);
  }
}
function result(s: State): ModeResult | null {
  if (s.ph !== 'end' || s.t < END) return null;
  const medal = (s.score >= MARKS[2] ? 3 : s.score >= MARKS[1] ? 2 : s.score >= MARKS[0] ? 1 : 0) as 0 | 1 | 2 | 3;
  return { ok: s.ok > 0, medal, score: s.score, winner: -1, stats: { ...s.stat, kyaku: [s.ok, s.ng], tsuzuki: [s.best, s.best] } };
}
export const mode = { init, step, result };
