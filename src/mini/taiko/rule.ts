// まねっこ太鼓の決まりと進行(盤面)。絵と音は ../taiko.ts
import { clamp } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';
import { LAG_C } from '../beat.ts';

// ───────── 決まりの数 ─────────
export const CELL = 15; // 1マス=8分音符
export const BAR = 8;
export const NOTICE = 60;
export const JUDGE = 90;
export const SONG_IN = 120;
export const SONG = 48; // 合奏のマス数(6小節)
export const END = 200;
export const GOOD = 4;
export const HARD = 12; // この難しさ以上で0点なら、出題者本人が挑戦
export const DARE = 40;
export const SYNC = 3;
export const MEDAL: [number, number, number] = [250, 500, 900];
/** 音が3つ未満のときの、囃子方の譜面(どれも難しさ6) */
export const SPARE = [
  [1, 0, 1, 1, 1, 0, 1, 0],
  [1, 0, 1, 0, 2, 0, 1, 0],
  [1, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0],
];
// 場面。0予告 1出題 2お手本 3返し 4判定 5挑戦の予告 6本人の挑戦 7挑戦の判定 8合奏の予告 9合奏 10おしまい

export interface S {
  f: number;
  ph: number;
  t0: number; // この場面の始まり
  go: number; // いま、または次に打つ番の始まり
  first: 0 | 1;
  rd: number;
  /** 出題者 */
  s: 0 | 1;
  L: number;
  note: number[];
  hit: number[]; // 0まだ 1可 2良 3違う音 4余計
  extra: number;
  weak: 0 | 1;
  D: number;
  rate: number;
  got: number;
  all: 0 | 1;
  hist: { n: number[]; got: number }[];
  /** 首にかかった「売れ残り」 */
  tag: 0 | 1;
  song: number[];
  sh: [number[], number[]];
  sync: number;
  chain: number;
  score: number;
  medal: 0 | 1 | 2 | 3;
  /** 最後に打った [音, フレーム] */
  pk: [number, number];
  pt: [number, number];
  st: { mean: [number, number]; copied: [number, number]; weak: [number, number]; tease: [number, number]; zero: [number, number]; own: [number, number]; sold: [number, number] };
}
export const lenOf = (s: S): number => [NOTICE, s.L * CELL, s.L * CELL, s.L * CELL, JUDGE, SONG_IN, s.L * CELL, JUDGE, SONG_IN, SONG * CELL, END][s.ph];
export const kinds = (rd: number) => (rd < 2 ? 1 : rd < 6 ? 2 : 3);
/** 難しさ = 音の数 + 違う音に変わった回数 + 裏のマスの音の数 */
export function hard(n: number[]): number {
  let d = 0;
  let last = 0;
  n.forEach((k, i) => {
    if (!k) return;
    d += 1 + (i & 1) + (last && last !== k ? 1 : 0);
    last = k;
  });
  return d;
}
export function round(s: S, rd: number): void {
  s.rd = rd;
  s.s = ((s.first + rd) & 1) as 0 | 1;
  s.L = rd < 4 ? BAR : BAR * 2;
  s.note = Array(s.L).fill(0);
  s.hit = Array(s.L).fill(0);
  s.extra = s.weak = s.D = s.rate = s.got = s.all = 0;
}
export function compose(s: S): void {
  const best = [...s.hist].sort((a, b) => b.got - a.got).map((h) => h.n);
  s.song = [];
  for (const n of [...best, SPARE[2], SPARE[1], SPARE[0], SPARE[2], SPARE[1]]) if (s.song.length + n.length <= SONG) s.song.push(...n);
  while (s.song.length < SONG) s.song.push(...SPARE[1]);
  s.song = s.song.slice(0, SONG);
  s.sh = [Array(SONG).fill(0), Array(SONG).fill(0)];
}
/** 譜面と照らす。hit に印をつけ、結果を返す(0=ただの空打ち) */
export function strike(notes: number[], hit: number[], t: number, kind: number): { c: number; r: number } {
  const c = Math.round((t - LAG_C) / CELL);
  if (c < 0 || c >= notes.length) return { c: -1, r: 0 };
  const d = Math.abs(t - LAG_C - c * CELL);
  if (notes[c] === kind && (!hit[c] || hit[c] === 3)) {
    hit[c] = d <= GOOD ? 2 : 1; // マスの間は15fなので、外れても必ず±7fに入る
    return { c, r: hit[c] };
  }
  if (notes[c] && !hit[c]) hit[c] = 3;
  else if (!notes[c]) hit[c] = 4;
  return { c, r: 3 };
}
export function rateOf(s: S): void {
  let sum = 0;
  let n = 0;
  let full = 1;
  s.note.forEach((k, i) => {
    if (!k) return;
    n++;
    const h = s.hit[i];
    if (h === 2) sum += 1;
    else if (h === 1) sum += 0.6;
    else full = 0;
  });
  s.rate = n ? clamp((sum - s.extra * 0.25) / n, 0, 1) : 0;
  s.all = full && !s.extra ? 1 : 0;
}
export function enter(s: S, ph: number, fx: Fx): void {
  s.ph = ph;
  s.t0 = s.f;
  const b = (1 - s.s) as 0 | 1;
  switch (ph) {
    case 0: s.go = s.f + NOTICE; fx('ta_turn', 0, 0, s.s); break;
    case 1: fx('ta_sell', 0, 0, s.s); break;
    case 2: {
      const n = s.note.filter(Boolean).length;
      if (n < 3) {
        s.weak = 1;
        s.st.weak[s.s]++;
        s.note = [...SPARE[s.L > BAR ? 2 : s.rd < 2 ? 0 : 1]];
        fx('ta_weak', 0, 0, s.s);
      }
      s.D = hard(s.note);
      if (!s.weak) s.st.mean[s.s] += s.D;
      s.go = s.f + s.L * CELL;
      fx('ta_price', 0, 0, s.D);
      break;
    }
    case 3: fx('ta_buy', 0, 0, b); break;
    case 4:
      rateOf(s);
      s.st.copied[b] += Math.round(s.rate * 25);
      s.got = s.rate < 0.5 ? 0 : Math.round(s.D * 10 * s.rate * (s.weak ? 0.5 : s.all ? 1.5 : 1));
      if (s.got) {
        s.hist.push({ n: [...s.note], got: s.got });
        s.st.sold[s.s]++;
      } else s.st.zero[b]++;
      break;
    case 5: s.hit = Array(s.L).fill(0); s.extra = 0; s.go = s.f + SONG_IN; fx('ta_dare', 0, 0, s.s, s.D); break;
    case 7:
      rateOf(s);
      s.got = s.rate >= 0.5 ? DARE : 0;
      if (!s.got) s.st.own[s.s]++;
      break;
    case 8: compose(s); s.tag = 0; s.go = s.f + SONG_IN; fx('ta_song'); break;
    case 10:
      s.medal = s.score >= MEDAL[2] ? 3 : s.score >= MEDAL[1] ? 2 : s.score >= MEDAL[0] ? 1 : 0;
      fx('ta_over');
      break;
  }
}
export function step(s: S, pads: Pads, fx: Fx): void {
  s.f++;
  let t = s.f - s.t0;
  if (s.ph === 10) {
    if (t === 40) fx('ta_end', 0, 0, s.medal);
    return;
  }
  if (t >= lenOf(s)) {
    const p = s.ph;
    if (p === 4 && !s.got && s.D >= HARD && !s.weak) enter(s, 5, fx);
    else if (p === 4 || p === 7) {
      if (s.rd < 7) {
        round(s, s.rd + 1);
        enter(s, 0, fx);
      } else enter(s, 8, fx);
    } else enter(s, p + 1, fx);
    t = 0;
    if (s.ph === 10) return;
  }
  // 拍。どの場面も1拍の倍数の長さなので、ずっと途切れない
  if (t % 30 === 0) fx('ta_beat', 0, 0, (t / 30) % 4, s.ph);
  const c = t % CELL === 0 ? t / CELL : -1;
  if (s.ph === 2 && c >= 0 && s.note[c]) fx('ta_echo', c, s.L, s.note[c], s.s);
  if (s.ph === 9 && t % 30 === 0) fx('ta_fue', 0, 0, t / 30);
  // 判定の発表
  if ((s.ph === 4 || s.ph === 7) && t === 16) {
    s.score += s.got;
    if (s.got) s.tag = 0;
    else if (s.ph === 4) s.tag = 1;
    fx(s.ph === 7 ? 'ta_own' : s.got ? 'ta_sold' : 'ta_unsold', 0, 0, s.got, s.ph === 7 ? s.s : s.all);
  }
  for (const i of [0, 1] as const) {
    const p = pads[i].pressed;
    const kind = p & BTN.A ? 1 : p & BTN.B ? 2 : p & BTN.C ? 3 : 0;
    if (!kind) continue;
    const u = s.f - s.go;
    const mine = u >= -4 && (s.ph <= 1 ? i === s.s : s.ph <= 3 ? i !== s.s && s.ph >= 2 : s.ph === 5 || s.ph === 6 ? i === s.s : s.ph === 8 || s.ph === 9);
    if (!mine) {
      if (kind === 3 && s.f - s.pt[i] < 40) continue;
      s.pk[i] = kind === 3 ? 3 : 4;
      s.pt[i] = s.f;
      if (kind === 3) {
        if (s.ph === 3 || s.ph === 6) s.st.tease[i]++;
        fx('ta_tease', 0, 0, i);
      } else fx('ta_idle', 0, 0, i);
      continue;
    }
    s.pk[i] = kind;
    s.pt[i] = s.f;
    if (s.ph <= 1) {
      const q = Math.round((u - LAG_C) / CELL);
      if (kind > kinds(s.rd)) fx('ta_no', 0, 0, i, kind);
      else if (q >= 0 && q < s.L && !s.note[q]) {
        s.note[q] = kind;
        fx('ta_hit', q, s.L, kind, i);
      } else fx('ta_idle', 0, 0, i);
    } else if (s.ph >= 8) {
      const r = strike(s.song, s.sh[i], u, kind);
      fx('ta_hit', -1, 0, kind, i);
      if (r.r === 1 || r.r === 2) {
        const o = s.sh[1 - i][r.c];
        if (o === 1 || o === 2) {
          s.sync++;
          s.chain++;
          s.score += SYNC;
          fx('ta_sync', r.c, 0, s.chain, kind);
        }
      } else s.chain = 0;
    } else {
      const r = strike(s.note, s.hit, u, kind);
      if (r.r === 3) s.extra++;
      fx('ta_hit', -1, 0, kind, i);
      if (r.c >= 0) fx('ta_mark', r.c, s.L, r.r, i);
    }
  }
}
export function result(s: S): ModeResult | null {
  if (s.ph !== 10 || s.f - s.t0 < END) return null;
  return { ok: s.medal > 0, medal: s.medal, score: s.score, winner: -1, stats: { ...s.st, sync: [s.sync, s.sync] } };
}
export function create(first: 0 | 1): S {
  const s: S = {
    f: 0, ph: 0, t0: 0, go: 90, first, rd: 0, s: first, L: BAR, note: [], hit: [], extra: 0, weak: 0, D: 0, rate: 0, got: 0, all: 0, hist: [], tag: 0,
    song: [], sh: [[], []], sync: 0, chain: 0, score: 0, medal: 0, pk: [0, 0], pt: [-99, -99],
    st: { mean: [0, 0], copied: [0, 0], weak: [0, 0], tease: [0, 0], zero: [0, 0], own: [0, 0], sold: [0, 0] },
  };
  round(s, 0);
  s.t0 = 30; // 「はじめ!」の文字の分だけ、最初の予告を長く
  return s;
}
