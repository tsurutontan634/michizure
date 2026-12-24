// 二人三脚の盤面。「いち」で結んだ足、「に」で外の足。長さの単位は m
import { clamp } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

/** 数値の決まり(設計書 1.2) */
export const K = {
  goal: 140,
  marks: [125, 92, 73] as [number, number, number],
  limit: 165 * 60,
  base: 0.4,
  per: 0.05,
  maxHold: 24,
  tight: 6,
  loose: 15,
  damp: 0.88,
  over: 35,
  wide: 1.3,
  pud: [33, 37.5, 42, 46.5],
  pudW: 1.2,
  hur: [62, 68, 74],
  bread: 84,
  slope: [90, 110] as [number, number],
  boar: 116,
  clap: 120,
};
export type St = 'go' | 'stop' | 'fall' | 'down' | 'bump' | 'rise' | 'hop' | 'drag' | 'end';
export interface P3 {
  /** 着地した歩数 */
  n: number;
  /** 出している足 -1なし 0=結んだ足 1=外の足 */
  foot: number;
  hold: number;
  /** 最後に着地したフレームと歩幅 */
  landF: number;
  stride: number;
  /** 足のある場所 [結んだ足, 外の足] と、行き先 */
  ft: [number, number];
  to: [number, number];
  cF: number;
  aF: number;
  /** ひとりで跳ねた、足を間違えた、の見た目用 */
  hopF: number;
  oopsF: number;
  /** ぶら下げている物 1,2,4=ハードル 8=パン 16=止まれの札 32,64=三角コーン */
  neck: number;
}
export interface S3 {
  f: number;
  st: St;
  k: number;
  len: number;
  x: number;
  sx: number;
  step: number;
  p: [P3, P3];
  /** 傾き。マイナス=ミチの側 プラス=ヅレの側 */
  tilt: number;
  combo: number;
  pud: number;
  hur: number;
  bread: number;
  /** 猪: 0=まだ 1=来ている 2=行った */
  boar: number;
  boarK: number;
  boarBy: number;
  bonus: number;
  x0: number;
  x1: number;
  hop: number;
  safe: number;
  falls: number;
  /** 転んだ理由 0傾き 1足のからまり 2ハードル 3猪 4コード切れ */
  why: number;
  tape: number;
  over: number;
  stats: Record<string, [number, number]>;
}
const man = (): P3 => ({ n: 0, foot: -1, hold: 0, landF: -99, stride: 0, ft: [0, 0], to: [0, 0], cF: -99, aF: -99, hopF: -99, oopsF: -99, neck: 0 });
export function init3(): S3 {
  return {
    f: 0, st: 'go', k: 0, len: 0, x: 0, sx: 0, step: 0, p: [man(), man()], tilt: 0, combo: 0, pud: 0, hur: 0, bread: 0, boar: 0, boarK: 0, boarBy: -1,
    bonus: 0, x0: 0, x1: 0, hop: 0, safe: 0, falls: 0, why: 0, tape: 0, over: 0,
    stats: { late: [0, 0], short: [0, 0], wrong: [0, 0], fallBy: [0, 0], solo: [0, 0], boar: [0, 0], tangle: [0, 0], falls: [0, 0], just: [0, 0] },
  };
}
export const clock = (s: S3): number => Math.max(0, Math.round((s.f - s.bonus) / 6) / 10);
export const strideOf = (hold: number): number => K.base + clamp(hold, 0, K.maxHold) * K.per;

function calm(s: S3): void {
  const n = Math.max(s.step, 0);
  for (const p of s.p) {
    p.n = n;
    p.foot = -1;
    p.hold = 0;
    p.landF = -99;
    p.cF = -99;
    p.to[0] = p.to[1] = s.x;
  }
}
function go(s: S3, st: St, len = 0): void {
  s.st = st;
  s.k = 0;
  s.len = len;
}
function tumble(s: S3, fx: Fx, why: number): void {
  s.why = why;
  s.falls++;
  s.combo = 0;
  s.stats.falls[0]++;
  s.stats.falls[1]++;
  if (why === 0) s.stats.fallBy[s.tilt < 0 ? 0 : 1]++;
  if (Math.abs(s.tilt) < 4) s.tilt = s.tilt < 0 ? -4 : 4;
  calm(s);
  go(s, 'fall', 110);
  fx('s3_uh', s.x, 0, why, s.tilt < 0 ? 0 : 1);
}
/** よろける。16f以上ずれた、1人だけ足を間違えた */
function stagger(s: S3, fx: Fx, slow: 0 | 1): void {
  s.tilt += slow ? 18 : -18;
  s.combo = 0;
  s.stats.late[slow]++;
  s.x += K.base;
  s.step++;
  calm(s);
  s.safe = 40;
  fx('s3_yoro', s.x, 0, slow, s.step);
  go(s, 'stop', 15);
}
function crash(s: S3, fx: Fx, i: number, h: number): void {
  s.hur |= 1 << i;
  s.x = Math.max(s.x, h + 0.1);
  for (const p of s.p) p.neck |= 1 << i;
  fx('s3_crash', h, 0, i);
  tumble(s, fx, 2);
}
/** 1歩そろった */
function stepOn(s: S3, fx: Fx): void {
  const [a, b] = s.p;
  const gap = a.landF - b.landF;
  const g = Math.abs(gap);
  const slow: 0 | 1 = gap > 0 ? 0 : 1;
  if (g > K.loose) {
    stagger(s, fx, slow);
    return;
  }
  const st = Math.min(a.stride, b.stride);
  const dw = a.stride - b.stride;
  s.tilt *= K.damp;
  if (g <= K.tight) {
    s.tilt *= 0.5;
    s.combo++;
    s.stats.just[0]++;
    s.stats.just[1]++;
  } else {
    s.tilt += (slow ? 1 : -1) * g * 0.8;
    s.combo = 0;
    s.stats.late[slow]++;
  }
  s.tilt += dw * 8;
  if (Math.abs(dw) > 0.25) s.stats.short[dw > 0 ? 1 : 0]++;
  const from = s.x;
  s.x += st;
  const foot = s.step & 1;
  s.step++;
  fx('s3_step', s.x, foot, g <= K.tight ? s.combo : 0, g > K.tight ? slow + 1 : 0);
  // 水たまり
  for (let i = 0; i < K.pud.length; i++) {
    const p = K.pud[i];
    if (s.pud & (1 << i) || s.x < p || from > p + K.pudW) continue;
    s.pud |= 1 << i;
    if (st >= K.wide - 1e-6) {
      s.x = Math.max(s.x, p + K.pudW + 0.05);
      fx('s3_over', p + K.pudW / 2, 0, i);
    } else {
      s.x = Math.max(s.x, p + 0.5);
      const w: 0 | 1 = a.stride < b.stride ? 0 : 1;
      s.tilt += w ? 12 : -12;
      s.combo = 0;
      if (i & 1) s.p[w].neck |= 32;
      fx('s3_splash', s.x, 0, i, w);
      calm(s);
      s.safe = 40;
      go(s, 'stop', 20);
      return;
    }
  }
  for (let i = 0; i < K.hur.length; i++)
    if (!(s.hur & (1 << i)) && s.x > K.hur[i] - 0.35) {
      crash(s, fx, i, K.hur[i]);
      return;
    }
  if (!s.boar && s.x >= K.boar - 3.2) {
    s.boar = 1;
    s.boarK = 0;
    fx('s3_rumble', K.boar);
  }
  for (const p of s.p) p.to[foot] = s.x;
  if (s.x >= K.goal) finish(s, fx, 0);
}
function finish(s: S3, fx: Fx, jump: number): void {
  s.x = Math.max(s.x, K.goal + 0.5);
  s.tape = jump ? 2 : 1;
  if (jump) s.bonus += 60;
  s.tilt = 0;
  calm(s);
  fx('s3_goal', K.goal, 0, jump);
  go(s, 'end', 185);
}
/** いま跳ぶと何が起きるか。0なし 1ハードル 2パン 3テープ */
export function zone(s: S3): number {
  for (let i = 0; i < K.hur.length; i++) if (!(s.hur & (1 << i)) && s.x > K.hur[i] - 2 && s.x < K.hur[i]) return 1;
  if (!s.bread && Math.abs(s.x - K.bread) <= 1.2) return 2;
  if (s.x >= K.goal - 2) return 3;
  return 0;
}
function hops(s: S3, pads: Pads, fx: Fx): boolean {
  const z = zone(s);
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    if (!(pads[i].pressed & BTN.C) || s.f - p.hopF < 24) continue;
    p.hopF = s.f;
    p.foot = -1;
    fx('s3_hop', s.x, 0, i);
    if (z) p.cF = s.f;
  }
  const [a, b] = s.p;
  const win = z === 3 ? 15 : 20;
  if (!z || (a.cF < 0 && b.cF < 0)) return false;
  if (a.cF >= 0 && b.cF >= 0) {
    if (z === 1) {
      const i = K.hur.findIndex((h, q) => !(s.hur & (1 << q)) && s.x < h);
      s.hur |= 1 << i;
      s.x0 = s.x;
      s.x1 = K.hur[i] + 0.9;
    } else {
      s.x0 = s.x;
      s.x1 = z === 2 ? s.x : K.goal + 0.5;
      if (z === 2) s.bread = 3;
    }
    s.hop = z;
    s.tilt *= 0.6;
    calm(s);
    go(s, 'hop', z === 3 ? 26 : 34);
    fx('s3_jump', s.x, 0, z);
    return true;
  }
  const solo = a.cF >= 0 ? 0 : 1;
  if (s.f - s.p[solo].cF < win) return false;
  s.stats.solo[solo]++;
  s.p[solo].cF = -99;
  const other = (1 - solo) as 0 | 1;
  if (z === 1) {
    s.tilt = other ? 20 : -20;
    const i = K.hur.findIndex((h, q) => !(s.hur & (1 << q)) && s.x < h);
    crash(s, fx, i, K.hur[i]);
    return true;
  }
  if (z === 2) s.bread |= 1 << solo;
  s.tilt += other ? 12 : -12;
  s.combo = 0;
  fx('s3_solo', s.x, 0, solo, z);
  return false;
}
function boar(s: S3, fx: Fx): void {
  if (s.boar !== 1) return;
  s.boarK++;
  if (s.boarK === 60) fx('s3_boar', K.boar);
  if (s.boarK > 66 && s.boarK <= 118 && s.st === 'go') {
    const w: 0 | 1 = s.p[0].foot >= 0 ? 0 : 1;
    if (s.p[w].foot >= 0) {
      s.stats.boar[w]++;
      s.boarBy = w;
      s.p[w].neck |= 16;
      s.boar = 2;
      s.boarK = 0;
      s.x0 = s.x;
      s.x1 = s.x - 5;
      s.combo = 0;
      calm(s);
      fx('s3_hit', s.x, 0, w);
      go(s, 'drag', 56);
      return;
    }
  }
  if (s.boarK >= 150) {
    s.boar = 2;
    if (s.st === 'go') fx('s3_safe', s.x);
  }
}

export function step3(s: S3, pads: Pads, fx: Fx): void {
  s.f++;
  s.k++;
  if (s.safe) s.safe--;
  // 手本の拍(20mまで)と、最後の手拍子
  if (s.st !== 'end') {
    if (s.x < 20 && s.f % 30 === 0) fx('s3_beat', s.x, 0, s.step & 1);
    if (s.x >= K.clap && s.f % 24 === 0) fx('s3_clap', s.x);
  }
  boar(s, fx);
  switch (s.st) {
    case 'go':
      walk(s, pads, fx);
      break;
    case 'stop':
      if (Math.abs(s.tilt) >= K.over) tumble(s, fx, 0);
      else if (s.k >= s.len) go(s, 'go');
      break;
    case 'fall':
      if (s.k === 10) fx('s3_slam', s.x, 0, s.why, s.tilt < 0 ? 0 : 1);
      if (s.k >= s.len) {
        go(s, 'down');
        s.p[0].aF = s.p[1].aF = -99;
      }
      break;
    case 'down': {
      const [a, b] = s.p;
      for (let i = 0; i < 2; i++)
        if (pads[i].pressed & BTN.A && s.p[i].aF < 0) {
          s.p[i].aF = s.f;
          fx('s3_up', s.x, 0, i);
        }
      if (a.aF >= 0 && b.aF >= 0) {
        s.step = 0;
        s.tilt = 0;
        s.safe = 50;
        calm(s);
        go(s, 'rise', 16);
        fx('s3_rise', s.x);
      } else if ((a.aF >= 0 && s.f - a.aF > 20) || (b.aF >= 0 && s.f - b.aF > 20)) {
        go(s, 'bump', 40);
        fx('s3_bump', s.x, 0, a.aF >= 0 ? 0 : 1);
      }
      break;
    }
    case 'bump':
      if (s.k >= s.len) {
        go(s, 'down');
        s.p[0].aF = s.p[1].aF = -99;
      }
      break;
    case 'rise':
      if (s.k >= s.len) go(s, 'go');
      break;
    case 'hop': {
      s.x = s.x0 + (s.x1 - s.x0) * Math.min(1, s.k / s.len);
      if (s.hop === 2 && s.k === s.len >> 1) {
        for (const p of s.p) p.neck |= 8;
        s.bonus += 120;
        fx('s3_bread', K.bread);
      }
      for (const p of s.p) p.to[0] = p.to[1] = p.ft[0] = p.ft[1] = s.x;
      if (s.k >= s.len) {
        s.x = s.x1;
        fx('s3_land', s.x);
        if (s.hop === 3) finish(s, fx, 1);
        else {
          s.safe = 30;
          go(s, 'go');
        }
      }
      break;
    }
    case 'drag':
      s.x = s.x0 + (s.x1 - s.x0) * (s.k / s.len);
      s.sx = s.x;
      if (s.k >= s.len) {
        s.tilt = -20;
        tumble(s, fx, 3);
      }
      break;
    default:
      if (s.k === 1) s.over = s.f;
  }
  s.sx += (s.x - s.sx) * 0.24;
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    for (let q = 0; q < 2; q++) {
      const to = p.foot === q ? s.x + strideOf(p.hold) : p.to[q];
      p.ft[q] += (to - p.ft[q]) * 0.4;
    }
  }
  if (s.st !== 'end' && s.f >= K.limit) {
    s.tape = 0;
    calm(s);
    go(s, 'end', 110);
    fx('s3_late', s.x);
  }
}
function walk(s: S3, pads: Pads, fx: Fx): void {
  if (hops(s, pads, fx)) return;
  const step = s.step;
  for (const i of [0, 1] as const) {
    const p = s.p[i];
    const pad = pads[i];
    if (p.foot >= 0) {
      const b = p.foot ? BTN.B : BTN.A;
      if (pad.held & b) {
        p.hold++;
        if (p.hold === K.maxHold) fx('s3_max', s.x, 0, i);
      } else {
        p.stride = strideOf(p.hold);
        p.to[p.foot] = s.x + p.stride;
        p.foot = -1;
        p.landF = s.f;
        p.n++;
        fx('s3_land1', p.to[p.n & 1 ? 0 : 1], 0, i);
        if (p.n - s.p[1 - i].n >= 2) {
          s.stats.tangle[i]++;
          s.tilt = i ? -22 : 22;
          fx('s3_tangle', s.x, 0, i);
          tumble(s, fx, 1);
          return;
        }
      }
      continue;
    }
    const want = p.n & 1;
    const good = want ? BTN.B : BTN.A;
    const bad = want ? BTN.A : BTN.B;
    // 止まっている間に押したまま待っていた足は、動けるようになったら出す
    if (pad.pressed & good || (pad.held & good && s.k === 1)) {
      p.foot = want;
      p.hold = 0;
      fx('s3_lift', s.x, 0, i, want);
    } else if (pad.pressed & bad && !s.safe) {
      s.tilt += i ? 18 : -18;
      s.combo = 0;
      s.stats.wrong[i]++;
      p.oopsF = s.f;
      s.safe = 24;
      fx('s3_wrong', s.x, 0, i, want);
    }
  }
  const [a, b] = s.p;
  if (a.n > step && b.n > step) stepOn(s, fx);
  else if (a.n > step && s.f - a.landF > K.loose) stagger(s, fx, 1);
  else if (b.n > step && s.f - b.landF > K.loose) stagger(s, fx, 0);
  if (s.st !== 'go' && s.st !== 'stop') return;
  if (s.x > K.slope[0] && s.x < K.slope[1]) s.tilt += (s.tilt < 0 ? -1 : 1) * (9 / 60);
  if (s.st === 'go' && Math.abs(s.tilt) >= K.over) tumble(s, fx, 0);
}
export function result3(s: S3): ModeResult | null {
  if (s.st !== 'end' || s.k < s.len) return null;
  const f = Math.max(0, s.over - s.bonus);
  const score = Math.round(f / 6) / 10;
  const m = K.marks;
  const ok = s.tape > 0;
  return { ok, score, medal: !ok ? 0 : score <= m[2] ? 3 : score <= m[1] ? 2 : score <= m[0] ? 1 : 0, winner: -1, stats: { ...s.stats } };
}
