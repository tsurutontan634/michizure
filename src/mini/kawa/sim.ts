// 川下り「かじなし舟」の盤面。左の櫂はミチ、右の櫂はヅレ
import { clamp, datan2, dcos, dsin, len, PI } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';
import { GOAL, HEADS, ISLE, KAPPA, PEACH, ROCKS, at, isleAt } from './course.ts';

export const D = PI / 180;
export const K = {
  flow: 2.4, // 流れ(タイル/秒)
  dv: 1, // 1こぎの推進力
  dw: 48, // 1こぎの回る力(度/秒)
  ramp: 12, // 力の立ち上がり。遅れに耐えるための値なので変えない
  gap: 30, // 次のこぎまで
  buf: 9, // 早押しを覚えておく長さ
  kv: 0.9862,
  kw: 0.9636,
  sync: 15,
  syncUp: 1.35,
  poleV: -1.5,
  poleW: 50,
  inv: 45,
  grab: 64, // 河童が顔を出してから、つかむまで
  water: 32, // 次の水かけまで
  fly: 9, // 水が届くまで
  limit: 150 * 60,
  fin: 288, // 滝の場面の長さ
};
export const MARKS = [500, 900, 1200] as const;

export interface Kappa {
  /** 0=もぐっている 1=近づく 2=つかんでいる 3=飛ばされた 4=飽きて帰る 5=おしまい */
  st: number;
  t: number;
  hp: number;
}
export interface Kawa {
  f: number;
  rng: number;
  x: number;
  y: number;
  /** 舟の向き(度)。0=まっすぐ下流 +=右 */
  th: number;
  w: number;
  v: number;
  /** 次にこげるまで */
  cool: [number, number];
  /** 力の立ち上がりの残り */
  pow: [number, number];
  gain: [number, number];
  last: [number, number];
  buf: [number, number];
  pole: [number, number];
  /** 息ぴったりの続いた数 */
  combo: number;
  comboT: number;
  planks: number;
  inv: number;
  /** 当たった瞬間の止め */
  stop: number;
  hitT: number;
  hitSide: 0 | 1;
  hitRock: number;
  /** 沈没の場面の残り */
  sink: number;
  sunk: number;
  /** 島の鼻に刺さっている残り */
  stuck: number;
  nosed: number;
  sec: number;
  secT: number;
  got: number[];
  peach: number;
  run: number;
  runT: number;
  kappa: Kappa[];
  waterT: [number, number];
  /** 飛んでいる水。残りフレーム */
  shot: [number, number];
  wet: [number, number];
  fall: { t: number; kind: number; th: number; x: number; pts: number };
  over: number;
  st: { rock: [number, number]; splashP: [number, number]; oar: [number, number]; kappa: [number, number]; sync: [number, number] };
}
export function init(seed: number): Kawa {
  return {
    f: 0, rng: seed >>> 0, x: 0, y: 0, th: 0, w: 0, v: 0,
    cool: [0, 0], pow: [0, 0], gain: [1, 1], last: [-99, -99], buf: [0, 0], pole: [0, 0], combo: 0, comboT: 0,
    planks: 5, inv: 0, stop: 0, hitT: 0, hitSide: 0, hitRock: -1, sink: 0, sunk: 0, stuck: 0, nosed: 0,
    sec: 0, secT: 0, got: PEACH.map(() => 0), peach: 0, run: 0, runT: 0,
    kappa: KAPPA.map(() => ({ st: 0, t: 0, hp: 2 })), waterT: [0, 0], shot: [0, 0], wet: [0, 0],
    fall: { t: 0, kind: 0, th: 0, x: 0, pts: 0 }, over: 0,
    st: { rock: [0, 0], splashP: [0, 0], oar: [0, 0], kappa: [0, 0], sync: [0, 0] },
  };
}
/** i の櫂をつかんでいる河童の番号。いなければ -1 */
export const heldBy = (s: Kawa, i: number): number => s.kappa.findIndex((k, n) => k.st === 2 && KAPPA[n][1] === i);
/** 桃と滝と沈没の点。船板の分は最後に足す */
export const score = (s: Kawa): number => s.peach * 10 + s.fall.pts - s.sunk * 100;

function hurt(s: Kawa, side: 0 | 1, rock: number, fx: Fx): void {
  if (s.inv > 0) return;
  s.inv = K.inv;
  s.stop = 5;
  s.hitT = 40;
  s.hitSide = side;
  s.hitRock = rock;
  s.planks--;
  s.combo = 0;
  s.run = 0;
  s.st.rock[side]++;
  fx('rock', s.x, s.y, side, s.planks);
  if (s.planks <= 0) {
    s.sink = 118;
    s.sunk++;
    fx('sink', s.x, s.y);
  }
}
function restart(s: Kawa): void {
  s.y = HEADS[s.sec].y;
  s.x = at(s.y)[0];
  s.th = s.w = s.v = 0;
  s.pow = [0, 0];
  s.cool = [0, 0];
  s.buf = [0, 0];
  s.planks = 3;
  s.inv = 90;
  s.hitT = s.stuck = s.nosed = 0;
  for (const k of s.kappa) if (k.st > 0) k.st = 5;
}

export function step(s: Kawa, pads: Pads, fx: Fx): void {
  if (s.over) return;
  s.f++;
  if (s.fall.t > 0) {
    finale(s, fx);
    return;
  }
  if (s.f >= K.limit) {
    s.over = 1;
    return;
  }
  for (const i of [0, 1] as const) {
    if (pads[i].pressed & BTN.A) s.buf[i] = K.buf;
    else if (s.buf[i] > 0) s.buf[i]--;
    if (s.wet[i] > 0) s.wet[i]--;
  }
  if (s.stop > 0) {
    s.stop--;
    return;
  }
  if (s.hitT > 0) s.hitT--;
  if (s.runT > 0) s.runT--;
  if (s.comboT > 0) s.comboT--;
  s.secT++;
  if (s.sink > 0) {
    if (--s.sink === 0) {
      restart(s);
      fx('again', s.x, s.y, s.sec);
    }
    return;
  }
  for (const i of [0, 1] as const) water(s, i, (pads[i].pressed & BTN.C) !== 0, fx);
  if (s.stuck > 0) {
    if (--s.stuck === 0) {
      const d = s.x >= 0 ? 1 : -1;
      s.y -= 1.4;
      s.x += d * 0.8;
      s.th = d * 42;
      s.w = 0;
      s.v = 1.6;
      s.nosed = 90;
      fx('pull', s.x, s.y);
    }
    return;
  }
  if (s.nosed > 0) s.nosed--;
  for (const i of [0, 1] as const) row(s, i, (pads[i].held & BTN.B) !== 0, fx);
  s.v *= K.kv;
  s.w *= K.kw;
  s.th = clamp(s.th + s.w / 60, -75, 75);
  s.x += (s.v * dsin(s.th * D)) / 60;
  s.y += (K.flow + s.v * dcos(s.th * D)) / 60;
  if (s.inv > 0) s.inv--;
  walls(s, fx);
  things(s, fx);
  if (s.y >= GOAL && !s.sink) {
    const a = s.th < 0 ? -s.th : s.th;
    const kind = a <= 15 && s.v >= 3 ? 2 : a <= 30 ? 1 : 0;
    s.fall = { t: 1, kind, th: s.th, x: s.x, pts: 0 };
    fx('lip', s.x, s.y, kind);
  }
}
function row(s: Kawa, i: 0 | 1, hold: boolean, fx: Fx): void {
  const turn = i ? -1 : 1; // 左の櫂をこぐと右へ曲がる
  const k = heldBy(s, i);
  if (s.cool[i] > 0) s.cool[i]--;
  if (k >= 0) {
    s.pole[i] = 0;
    if (s.buf[i] === K.buf) {
      s.buf[i] = 0;
      fx('held', s.x, s.y, i);
    }
  } else if (hold) {
    s.pole[i] = Math.min(12, s.pole[i] + 1);
    if (s.pole[i] === 4) fx('pole', s.x, s.y, i);
    s.v += (K.poleV - s.v) / 30;
    s.w += (-turn * K.poleW - s.w) / 15;
  } else {
    if (s.pole[i] > 0) s.pole[i]--;
    if (s.buf[i] > 0 && s.cool[i] === 0) {
      s.buf[i] = 0;
      s.cool[i] = K.gap;
      s.pow[i] = K.ramp;
      s.gain[i] = 1;
      s.last[i] = s.f;
      s.st.oar[i]++;
      const d = s.f - s.last[1 - i];
      if (d <= K.sync) {
        s.gain[i] = K.syncUp;
        s.combo++;
        s.comboT = 50;
        s.st.sync[i]++;
        fx('sync', s.x, s.y, s.combo, i);
      }
      fx('oar', s.x, s.y, i, d <= K.sync ? 1 : 0);
    }
  }
  if (s.f - s.last[0] > 90 || s.f - s.last[1] > 90) s.combo = 0;
  if (s.pow[i] > 0) {
    s.pow[i]--;
    s.v += (K.dv * s.gain[i]) / K.ramp;
    s.w += (turn * K.dw) / K.ramp;
  }
}
/** i が、相方の側へ水をかける */
function water(s: Kawa, i: 0 | 1, press: boolean, fx: Fx): void {
  const o = (1 - i) as 0 | 1;
  if (s.waterT[i] > 0) s.waterT[i]--;
  if (press && s.waterT[i] === 0) {
    s.waterT[i] = K.water;
    s.shot[i] = K.fly;
    fx('shot', s.x, s.y, i);
  }
  if (s.shot[i] === 0 || --s.shot[i] > 0) return;
  const n = s.kappa.findIndex((k, m) => KAPPA[m][1] === o && (k.st === 2 || (k.st === 1 && k.t > K.grab * 0.55)));
  if (n < 0) {
    s.wet[o] = 60;
    s.st.splashP[i]++;
    fx('wet', s.x, s.y, o);
    return;
  }
  const k = s.kappa[n];
  if (--k.hp > 0) {
    fx('khit', s.x, s.y, o);
    return;
  }
  k.st = 3;
  k.t = 0;
  s.st.kappa[i]++;
  fx('kfly', s.x, s.y, o);
}
function walls(s: Kawa, fx: Fx): void {
  const [c, h] = at(s.y);
  const dx = s.x - c;
  if (dx > h - 0.6 || dx < 0.6 - h) {
    const d = dx > 0 ? 1 : -1;
    s.x = c + d * (h - 0.65);
    if (s.th * d > 0) s.th *= -0.3;
    s.v *= 0.5;
    s.w = 0;
    hurt(s, d > 0 ? 1 : 0, -1, fx);
  }
  ROCKS.forEach(([ry, rx, r], n) => {
    if (ry < s.y - 3 || ry > s.y + 3) return;
    const ex = s.x - rx;
    const ey = s.y - ry;
    const q = len(ex, ey);
    if (q >= r + 0.65) return;
    const u = q || 1;
    // 舟から見て、どちらの側に岩があるか
    const side = -ex * dcos(s.th * D) + ey * dsin(s.th * D);
    s.x = rx + (ex / u) * (r + 0.7) + (ex > 0 ? 0.02 : -0.02);
    s.y = ry + (ey / u) * (r + 0.7);
    s.v *= 0.3;
    s.w = 0;
    hurt(s, side > 0 ? 1 : 0, n, fx);
  });
  // 島。鼻先にまっすぐ入ると、刺さる
  const ax = s.x < 0 ? -s.x : s.x;
  if (!s.nosed && s.y > ISLE.y0 - 0.9 && s.y < ISLE.y0 + 1.2 && ax < 0.95) {
    s.y = ISLE.y0 - 0.9;
    s.v = s.w = 0;
    s.stuck = 84;
    s.inv = 0;
    hurt(s, s.x < 0 ? 1 : 0, -2, fx);
    fx('nose', s.x, s.y);
    return;
  }
  const iw = isleAt(s.y);
  if (iw > 0 && ax < iw + 0.6) {
    const d = s.x >= 0 ? 1 : -1;
    s.x = d * (iw + 0.65);
    if (s.th * d < 0) s.th *= -0.3;
    s.v *= 0.6;
    s.w = 0;
    hurt(s, d > 0 ? 0 : 1, -1, fx);
  }
}
function things(s: Kawa, fx: Fx): void {
  const cs = dcos(s.th * D);
  const sn = dsin(s.th * D);
  PEACH.forEach(([py, px], n) => {
    if (s.got[n] || py < s.y - 2 || py > s.y + 2) return;
    const ex = px - s.x;
    const ey = py - s.y;
    const al = ex * sn + ey * cs;
    const ac = ex * cs - ey * sn;
    if (al * al > 1.96 || ac * ac > 1.2) return;
    s.got[n] = 1;
    s.peach++;
    s.run = s.runT > 0 ? s.run + 1 : 1;
    s.runT = 150;
    fx('peach', px, py, s.run);
  });
  while (s.sec < HEADS.length - 1 && s.y >= HEADS[s.sec + 1].y) {
    s.sec++;
    s.secT = 0;
    const up = s.planks < 5;
    if (up) s.planks++;
    fx('lamp', at(s.y)[0], s.y, s.sec, up ? 1 : 0);
  }
  s.kappa.forEach((k, n) => {
    const [ky, side] = KAPPA[n];
    if (k.st === 0) {
      if (s.y > ky - 5) {
        k.st = 1;
        k.t = 0;
        fx('kup', s.x, s.y, side);
      }
      return;
    }
    if (k.st === 5) return;
    k.t++;
    if (k.st === 1 && k.t >= K.grab) {
      k.st = 2;
      k.t = 0;
      s.pow[side] = 0;
      fx('kgrab', s.x, s.y, side);
    } else if (k.st === 2 && (k.t > 60 * 8 || s.y > 222)) {
      k.st = 4;
      k.t = 0;
      fx('kbye', s.x, s.y, side);
    } else if ((k.st === 3 || k.st === 4) && k.t > 60) k.st = 5;
  });
}
/** 滝の場面。1〜 落ち口、70〜 空を飛ぶ、168〜 着水、200〜 数える */
export const FIN = { cut: 26, land: 128, tally: 158 };
function finale(s: Kawa, fx: Fx): void {
  const t = ++s.fall.t;
  if (t === FIN.cut) fx('leap', s.x, s.y, s.fall.kind);
  if (t === FIN.land) {
    s.fall.pts = [0, 150, 300][s.fall.kind];
    fx('dive', s.x, s.y, s.fall.kind);
  }
  if (t === FIN.tally) fx('count1', 0, 0);
  if (t === FIN.tally + 24) fx('count2', 0, 0, s.planks);
  if (t === FIN.tally + 48) fx('count3', 0, 0);
  if (t >= K.fin) s.over = 1;
}
export const total = (s: Kawa): number => Math.max(0, score(s) + (s.fall.t > 0 ? s.planks * 100 : 0));
export function result(s: Kawa): ModeResult | null {
  if (!s.over) return null;
  const ok = s.fall.t > 0;
  const n = total(s);
  return {
    ok, score: n, winner: -1, medal: !ok || n < MARKS[0] ? 0 : n < MARKS[1] ? 1 : n < MARKS[2] ? 2 : 3,
    stats: { ...s.st, sunk: [s.sunk, s.sunk], fall: [s.fall.pts, s.fall.pts] },
  };
}

// ---- 見本と自動操作が使う、舟の向け方 ----
/** ねらう道 [y, x]。桃の列をなぞり、岩をよける */
const WAY: readonly (readonly [number, number])[] = [
  [0, 0], [9, 0], [15, 1], [19, 1.1], [24, -0.2], [29, -1.1], [35, -0.5], [47, 0.8], [51, 0.8], [58, -0.2], [64, -0.85], [72, -0.8], [80, -1], [89, -1.7], [97, -2], [104, -2.1],
  [110, -0.9], [118, 1.2], [126, 1.5], [134, 1.4], [147, 1.1], [153, 0.3], [160, -0.8], [165, -1.2], [170, -1], [176, 0], [186, 1.1], [199, -0.5], [207, -0.5],
  [220, -1.6], [232, -2.9], [240, -4], [246, -4.65], [250, -4.5], [258, -3.1], [262, -2.6], [272, -0.2], [285, 1.1], [295, 1.1], [306, 0.1], [315, -1.05], [320, -0.4], [325, 1], [331, 1.3], [344, 0.2], [360, 0], [460, 0],
];
function wayAt(y: number): number {
  for (let i = 1; i < WAY.length; i++) {
    const [y1, x1] = WAY[i];
    if (y > y1) continue;
    const [y0, x0] = WAY[i - 1];
    return x0 + ((x1 - x0) * Math.max(0, y - y0)) / (y1 - y0);
  }
  return 0;
}
/** 道に乗るために、あと何度向きを変えたいか(+=右) */
export function wish(s: Kawa, look = 5.5): number {
  if (s.y > 388) look = 14;
  const sp = K.flow + s.v * dcos(s.th * D);
  const need = ((wayAt(s.y + look) - s.x) * sp) / look;
  const vr = Math.max(1.6, s.v);
  const sn = clamp(need / vr, -0.9, 0.9);
  return datan2(sn, Math.sqrt(1 - sn * sn)) / D - s.th - s.w * 0.3;
}
