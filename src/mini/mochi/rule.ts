// 餅つきの決まりと進行(盤面)。絵と音は ../mochi.ts
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';
import { gradeOf, offBeat } from '../beat.ts';

// ───────── 決まりの数 ─────────
/** 1往復の長さ。囃子の段1〜10 */
export const ROUND = [84, 72, 62, 54, 48, 42, 38, 34, 31, 28];
export const RET = 0.4; // 返しの拍は、往復のここ
export const GOOD = 6;
export const OK = 12;
export const HIT = 4; // 押してから杵が着くまで
export const REST = 8; // 着いてから次に振れるまで
export const HAND = 12; // 手が臼の中にある長さ
export const UP = 30; // おあずけの長さ
export const MISS = 24;
export const CHAIN = 4; // この回数続けて可以上なら段が上がる
export const STOP = [0, 90, 45, 45]; // 1=手をつく 2=くっつく 3=空の臼
export const HALF = 35 * 60;
export const SWAP = 180;
export const READY = 90;
export const FIN = 12 * 60;
export const END = 190;
export const FIN_PT = 20;
export const MEDAL: [number, number, number] = [500, 1300, 2600];

export interface S {
  f: number;
  /** 0前半 1交代 2後半 3仕上げの前 4仕上げ 5できあがり */
  ph: number;
  k: number;
  /** いまのつき手 */
  a: 0 | 1;
  lv: number;
  top: number;
  run: number;
  /** 0=つくのを待つ 1=返すのを待つ */
  turn: 0 | 1;
  bp: number;
  br: number;
  /** 「さん、はい」の始まり。-1 なら無し */
  lead: number;
  /** 次に「カッ」を鳴らすフレーム */
  ka: number;
  /** 最後に太鼓が鳴ったフレーム(見物人が跳ねる) */
  hop: number;
  sw: number; // つき始めてから
  hd: number; // 手を入れてから
  up: number; // おあずけを始めてから
  fe: number; // フェイントを始めてから
  hold: 0 | 1;
  stop: number;
  sk: number;
  ga: number;
  gb: number;
  ld: number; // 餅をついてから
  fl: number; // 餅を返してから
  n: number;
  fin: number;
  score: number;
  got: number; // 直前の往復の点
  hurt: [number, number];
  medal: 0 | 1 | 2 | 3;
  st: { hitHand: [number, number]; prank: [number, number]; miss: [number, number]; good: [number, number]; stick: [number, number]; cheat: [number, number] };
}
export const per = (s: S) => ROUND[s.lv - 1];
export const ret = (s: S) => Math.round(per(s) * RET);

export function lead(s: S, at: number): void {
  s.turn = 0;
  s.lead = at;
  s.bp = at + per(s);
  s.br = s.bp + ret(s);
  s.ka = -1;
}
export function clear(s: S): void {
  s.sw = s.hd = s.up = s.fe = -1;
  s.stop = s.sk = 0;
  s.turn = 0;
}
/** 次の往復へ。拍の間隔は崩さず、間に合わない拍は1つ飛ばす */
export function next(s: S, from: number): void {
  s.turn = 0;
  do s.bp += per(s);
  while (s.bp < from);
  s.br = s.bp + ret(s);
}
export function down(s: S, n: number): void {
  s.lv = Math.max(1, s.lv - n);
  s.run = 0;
}
export function halt(s: S, kind: number): void {
  s.stop = kind;
  s.sk = 0;
  s.lead = -1;
}
export function land(s: S, fx: Fx): void {
  const b = (1 - s.a) as 0 | 1;
  if (s.hd >= 0 && s.hd < HAND) {
    s.hurt[b]++;
    s.st.hitHand[s.a]++;
    down(s, 2);
    halt(s, 1);
    fx('mo_hit', 0, 0, b, s.hurt[b]);
  } else if (s.up >= 0 && s.up < UP) {
    s.st.prank[b]++;
    s.run = 0;
    halt(s, 3);
    fx('mo_kan', 0, 0, s.a);
  } else if (s.turn === 1) {
    s.st.stick[s.a]++;
    down(s, 1);
    halt(s, 2);
    fx('mo_stick', 0, 0, s.a);
  } else {
    s.turn = 1;
    s.ld = 0;
    if (s.ga === 2) s.st.good[s.a]++;
    fx('mo_land', 0, 0, s.ga, s.ph === 4 ? 10 : s.lv);
  }
}
export function step(s: S, pads: Pads, fx: Fx): void {
  s.f++;
  s.k++;
  const f = s.f;
  if (s.sw >= 0 && ++s.sw > 40) s.sw = -1;
  if (s.hd >= 0 && ++s.hd > 30) s.hd = -1;
  if (s.up >= 0 && ++s.up > 100) s.up = -1;
  if (s.fe >= 0 && ++s.fe > 34) s.fe = -1;
  s.ld++;
  s.fl++;
  const b = (1 - s.a) as 0 | 1;

  if (s.ph === 5) {
    if (s.k === 30) fx('mo_end', 0, 0, s.medal);
    return;
  }
  if (s.ph === 1 || s.ph === 3) {
    if (s.ph === 1 && s.k === 50) fx('mo_run');
    if (s.ph === 1 && s.k === SWAP) {
      s.ph = 2;
      s.k = 0;
      lead(s, f + 1);
    } else if (s.ph === 3 && s.k === READY) {
      s.ph = 4;
      s.k = 0;
      fx('mo_go');
    }
    return;
  }
  // 時間切れ。痛がっている途中なら、見せ終えてから
  if (!s.stop) {
    if (s.ph === 0 && s.k >= HALF) {
      s.ph = 1;
      s.k = 0;
      clear(s);
      s.a = b;
      s.lv = Math.max(1, s.top - 3);
      s.run = 0;
      fx('mo_swap');
      return;
    }
    if (s.ph === 2 && s.k >= HALF) {
      s.ph = 3;
      s.k = 0;
      clear(s);
      fx('mo_fin');
      return;
    }
    if (s.ph === 4 && s.k >= FIN) {
      s.ph = 5;
      s.k = 0;
      clear(s);
      s.medal = s.score >= MEDAL[2] ? 3 : s.score >= MEDAL[1] ? 2 : s.score >= MEDAL[0] ? 1 : 0;
      fx('mo_over');
      return;
    }
  }
  const free = s.ph === 4;
  if (s.stop) {
    s.sk++;
    if (s.stop === 1 && s.sk === 10) fx('mo_ouch', 0, 0, b, s.hurt[b]);
    if (s.stop === 2 && s.sk === 36) fx('mo_snap');
    if (s.sk < STOP[s.stop]) return;
    clear(s);
    s.ld = 99;
    if (!free) lead(s, f + 1);
    return;
  }
  // 拍の音。仕上げでは鳴らない
  if (!free) {
    if (f === s.lead) {
      fx('mo_don', 0, 0, s.lv, 1);
      s.hop = f;
    }
    if (s.lead >= 0 && f === s.lead + ret(s)) fx('mo_ka', 0, 0, s.lv, 1);
    if (f === s.bp) {
      fx('mo_don', 0, 0, s.lv);
      s.hop = f;
      s.ka = s.br;
      s.lead = -1;
    }
    if (f === s.ka) fx('mo_ka', 0, 0, s.lv);
  }
  const ready = free || s.lead < 0 || f > s.lead + per(s) * 0.6;
  const pa = pads[s.a];
  const pb = pads[b];
  // つき手
  s.hold = pa.held & BTN.C ? 1 : 0;
  if (pa.pressed & BTN.C && s.fe < 0 && s.sw < 0) {
    s.fe = 0;
    fx('mo_feint', 0, 0, s.a);
  }
  if (pa.pressed & BTN.A && ready && (s.sw < 0 || s.sw >= HIT + REST)) {
    s.sw = 0;
    s.fe = -1;
    if (s.turn === 0) s.ga = free ? 2 : gradeOf(offBeat(f, s.bp), GOOD, OK);
    fx('mo_swing', 0, 0, s.a);
  }
  if (s.sw === HIT) {
    land(s, fx);
    if (s.stop) return;
  }
  // 返し手
  const lifted = s.up >= 0 && s.up < UP;
  if (pb.pressed & BTN.C && s.up < 0 && s.turn === 0 && (s.hd < 0 || s.hd >= HAND)) {
    s.up = 0;
    fx('mo_up', 0, 0, b);
  } else if (pb.pressed & BTN.A && ready && !lifted && (s.hd < 0 || s.hd >= HAND + 2)) {
    s.hd = 0;
    if (s.fe >= 0 && s.fe < 20 && s.turn === 0) {
      s.st.cheat[s.a]++;
      fx('mo_tricked', 0, 0, b);
    }
    if (s.turn === 1) {
      s.gb = free ? 2 : gradeOf(offBeat(f, s.br), GOOD, OK);
      if (s.gb === 2) s.st.good[b]++;
      s.fl = 0;
      s.n++;
      s.got = free ? FIN_PT : s.lv * (s.ga + s.gb);
      s.score += s.got;
      fx('mo_ret', 0, 0, s.gb, free ? 10 : s.lv);
      if (free) {
        s.turn = 0;
        s.fin++;
        fx('mo_count', 0, 0, s.fin);
      } else {
        s.run = s.ga && s.gb ? s.run + 1 : 0;
        if (s.run >= CHAIN) {
          s.run = 0;
          if (s.lv < 10) {
            s.lv++;
            if (s.lv > s.top) s.top = s.lv;
            fx('mo_lvup', 0, 0, s.lv);
          } else fx('mo_max');
        }
        next(s, f + 2);
      }
    } else fx('mo_touch');
  }
  // 見送り
  if (!free) {
    const w = s.turn ? b : s.a;
    if (offBeat(f, s.turn ? s.br : s.bp) > MISS) {
      s.st.miss[w]++;
      down(s, 1);
      fx('mo_miss', 0, 0, w);
      next(s, f + 20);
    }
  }
}

export function result(s: S): ModeResult | null {
  if (s.ph !== 5 || s.k < END) return null;
  return { ok: s.medal > 0, medal: s.medal, score: s.score, winner: -1, stats: { ...s.st, top: [s.top, s.top], fin: [s.fin, s.fin] } };
}
export function create(first: 0 | 1): S {
  const s: S = {
    f: 0, ph: 0, k: 0, a: first, lv: 1, top: 1, run: 0, turn: 0, bp: 0, br: 0, lead: -1, ka: -1, hop: -99, sw: -1, hd: -1, up: -1, fe: -1, hold: 0,
    stop: 0, sk: 0, ga: 0, gb: 0, ld: 99, fl: 99, n: 0, fin: 0, score: 0, got: 0, hurt: [0, 0], medal: 0,
    st: { hitHand: [0, 0], prank: [0, 0], miss: [0, 0], good: [0, 0], stick: [0, 0], cheat: [0, 0] },
  };
  lead(s, 46); // 「はじめ!」の文字が消えてから
  return s;
}
