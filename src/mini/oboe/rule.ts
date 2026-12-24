// おぼえ太鼓の決まりと進行(盤面)。絵と音は look.ts
import { rnd } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';
import { LAG_C } from '../beat.ts';

// ───────── 決まりの数 ─────────
export const CELL = 15; // 1マス(120拍/分の8分音符)
export const BAR = 4; // 1節のマス数
export const FU = CELL * BAR; // 1節=1秒
/** 最初の構え。「はじめ!」の文字の分だけ長い */
export const FIRST = 90;
export const READY = 30; // 1拍の構え
export const GAP = 30; // 足した節に名前がつく1拍
export const FAIL = 120; // まちがえた節を見せて、打ち直して聞かせる
export const REV = 30; // その中で、太鼓が鳴り始める所
export const FOLD = 120; // 幕の内にたたむ
export const SONG_IN = 120;
export const END = 200;
/** 拍からこれだけずれても、そのマスの音とみなす(隣のマスに食い込んでも、合う音なら拾う) */
export const NEAR = 11;
export const GOOD = 4;
export const LAMPS = 3;
/** この節数になったら、頭の4節をたたむ(もう打たなくていい) */
export const FOLD_AT = 8;
export const FOLD_N = 4;
export const MAXN = 12;
/** ヨッ!が使えるようになる節(3巡目) */
export const YO_AT = 4;
/** これを過ぎたら、次の番は来ない */
export const LIMIT = 60 * 100;
export const PT = 100; // 1節の点
export const PT_SYNC = 90; // 通しが全部そろったときの点
export const MEDAL: [number, number, number] = [410, 500, 800]; // 銅は「4節と、通しで少しでもそろう」こと

// 場面。0構え 1打つ番 2名前がつく 3打ち直し 4まちがい 5幕の内 6通しの予告 7通し 8おしまい
export interface S {
  f: number;
  rng: number;
  ph: number;
  t0: number;
  /** 打つ番の始まり(構えのうちから決まっている) */
  go: number;
  /** 打つ人 */
  who: 0 | 1;
  /** 打ち始める節 */
  from: number;
  song: number[][];
  /** 作った人。2=囃子方 */
  by: number[];
  /** この番の打ちぶり。節ごとの4マス。0まだ 1可 2良 3違う音 4余計 */
  hit: number[][];
  /** この番でまちがえた数(節ごと) */
  err: number[];
  /** この番で正しく打てて、開いている節 */
  open: number[];
  /** 相方から引きついだ番か */
  relay: 0 | 1;
  /** 足している節 */
  add: number[];
  /** 囃子方が手を入れたわけ。0なし 1だまっていた 2音が1つだけ 3同じ節があった */
  why: number;
  fold: number;
  lamps: number;
  /** 練習の残り。2節までの最初のまちがいは、提灯が消えない */
  free: number;
  /** いまのまちがいは練習だった */
  lucky: 0 | 1;
  /** まちがえた節。-1=なし */
  bad: number;
  loops: number;
  sh: [number[], number[]];
  sync: number;
  chain: number;
  /** 人が自分で足した節 */
  own: number;
  score: number;
  medal: 0 | 1 | 2 | 3;
  /** 最後に打った [音, フレーム] */
  pk: [number, number];
  pt: [number, number];
  st: {
    miss: [number, number]; // 忘れた回数
    selfmiss: [number, number]; // 自分の作った節を忘れた
    help: [number, number]; // 引きついで立て直した
    kept: [number, number]; // 正しく打てた節
    mute: [number, number]; // だまって囃子方に作ってもらった
    dup: [number, number];
    tease: [number, number];
    hard: [number, number]; // 作った節の音の数
    made: [number, number];
  };
}
export const noteOf = (s: S, c: number): number => s.song[c >> 2]?.[c & 3] ?? 0;
export const songLen = (s: S): number => s.song.length * s.loops * FU;
export function lenOf(s: S): number {
  switch (s.ph) {
    case 0: return s.go - s.t0;
    case 1: return (s.song.length - s.from + 1) * FU;
    case 2: return GAP;
    case 3: return FU;
    case 4: return FAIL;
    case 5: return FOLD;
    case 6: return SONG_IN;
    case 7: return songLen(s);
  }
  return END;
}
/** 口に出せる名前。すぐ次の音が続くと「ド」、間があくと「ドン」「ドーン」 */
export function nameOf(n: readonly number[]): string {
  let r = '';
  for (let i = 0; i < n.length; i++) {
    const k = n[i];
    if (!k) {
      if (!r || /^ン+$/.test(r)) r += 'ン';
      continue;
    }
    let gap = 0;
    while (i + 1 + gap < n.length && !n[i + 1 + gap]) gap++;
    const h = ['', 'ド', 'カ', 'ヨ'][k];
    r += gap === 0 ? h : h + 'ー'.repeat(gap - 1) + (k === 1 ? 'ン' : 'ッ');
  }
  return r;
}
const same = (a: readonly number[], b: readonly number[]) => a.every((k, i) => k === b[i]);
const known = (s: S, n: readonly number[]) => s.song.some((m) => same(m, n));
const count = (n: readonly number[]) => n.filter(Boolean).length;
/** 囃子方の持ち節 */
const SPARE = [[1, 0, 1, 0], [1, 0, 2, 0], [1, 1, 2, 0], [2, 0, 1, 0], [1, 2, 2, 0], [2, 2, 1, 0], [1, 1, 1, 0], [1, 0, 2, 2], [2, 1, 2, 0], [1, 2, 1, 2], [2, 2, 2, 0], [1, 1, 2, 2], [2, 0, 2, 0]];

/** 足した節を仕上げる。だまっていた・さみしい・同じ節のときは、囃子方が手を入れる */
function finish(s: S): void {
  const n = [...s.add];
  const w = s.who;
  s.why = 0;
  if (!count(n)) {
    s.why = 1;
    s.st.mute[w]++;
    let k = Math.floor(rnd(s) * SPARE.length);
    while (known(s, SPARE[k])) k = (k + 1) % SPARE.length;
    s.song.push([...SPARE[k]]);
    s.by.push(2);
    return;
  }
  if (count(n) < 2) s.why = 2;
  else if (known(s, n)) {
    s.why = 3;
    s.st.dup[w]++;
  }
  if (s.why) {
    // 1マスだけ変えて、まだない節にする。それでも無ければ持ち節
    const pick: number[][] = [];
    for (let i = 0; i < BAR; i++)
      for (const k of [1, 2]) {
        const m = [...n];
        if (m[i] === k || (s.why === 2 && m[i])) continue;
        m[i] = k;
        if (count(m) >= 2 && !known(s, m)) pick.push(m);
      }
    const m = pick.length ? pick[Math.floor(rnd(s) * pick.length)] : SPARE.find((q) => !known(s, q));
    if (m) m.forEach((k, i) => (n[i] = k));
  }
  s.song.push(n);
  s.by.push(w);
  s.own++;
  s.score += PT;
  s.st.made[w]++;
  s.st.hard[w] += count(n);
}
/** 新しい番。from の節から */
function turn(s: S, who: 0 | 1, from: number, wait: number, fx: Fx): void {
  s.ph = 0;
  s.t0 = s.f;
  s.go = s.f + wait;
  s.who = who;
  s.from = from;
  s.hit = s.song.map(() => [0, 0, 0, 0]);
  s.err = s.song.map(() => 0);
  s.add = [0, 0, 0, 0];
  if (!s.relay) s.open = [];
  fx('ob_turn', 0, 0, who, s.relay);
}
function enter(s: S, ph: number, fx: Fx): void {
  s.ph = ph;
  s.t0 = s.f;
  switch (ph) {
    case 2:
      finish(s);
      fx('ob_name', 0, 0, s.song.length - 1, s.why);
      break;
    case 4:
      s.lucky = s.free && s.song.length <= 2 ? 1 : 0;
      if (s.lucky) s.free = 0;
      fx('ob_miss', 0, 0, s.bad, s.who);
      break;
    case 5: s.fold = FOLD_N; s.open = []; fx('ob_fold'); break;
    case 6: {
      s.open = [];
      const n = s.song.length;
      s.loops = n <= 4 ? 4 : n <= 7 ? 3 : 2;
      s.sh = [Array(n * BAR * s.loops).fill(0), Array(n * BAR * s.loops).fill(0)];
      s.go = s.f + SONG_IN;
      fx('ob_song');
      break;
    }
    case 8:
      s.medal = s.score >= MEDAL[2] ? 3 : s.score >= MEDAL[1] ? 2 : s.score >= MEDAL[0] ? 1 : 0;
      fx('ob_over');
      break;
  }
}
/** 番が終わったあと、次の人へ。もう十分なら通しへ */
function next(s: S, fx: Fx): void {
  if (s.song.length >= MAXN || s.f > LIMIT) return enter(s, 6, fx);
  s.relay = 0;
  turn(s, (1 - s.who) as 0 | 1, s.fold, READY, fx);
}
/** 節の終わり。合っていれば開く、まちがいなら止まる */
function check(s: S, i: number, fx: Fx): void {
  const ok = !s.err[i] && s.song[i].every((k, j) => !k || s.hit[i][j] === 1 || s.hit[i][j] === 2);
  if (!ok) {
    s.bad = i;
    s.st.miss[s.who]++;
    if (s.by[i] === s.who) s.st.selfmiss[s.who]++;
    enter(s, 4, fx);
    return;
  }
  if (!s.open.includes(i)) s.open.push(i);
  s.st.kept[s.who]++;
  if (s.relay && i === s.from) s.st.help[s.who]++;
  fx('ob_ok', i, 0, i - s.fold, s.who);
}
/** u(打つ番の始まりからのフレーム)で kind を打った。通し番号のマスと、良し悪しを返す */
export function aim(u: number, kind: number, at: (c: number) => number, got: (c: number) => boolean): { c: number; r: number } {
  const t = u - LAG_C;
  const c = Math.round(t / CELL);
  // 近い順ではなく、まだ打っていないマスを前から順に当てる。
  // 近い順だと、同じ音が続く節を少し遅れて打ったとき、1打目が次のマスに数えられて、合っているのに失敗になる
  for (const q of [c - 1, c, c + 1]) {
    const d = Math.abs(t - q * CELL);
    if (q >= 0 && at(q) === kind && !got(q) && d <= NEAR) return { c: q, r: d <= GOOD ? 2 : 1 };
  }
  return { c, r: at(c) ? 3 : 4 };
}
export function step(s: S, pads: Pads, fx: Fx): void {
  s.f++;
  let t = s.f - s.t0;
  if (s.ph === 8) {
    if (t === 40) fx('ob_end', 0, 0, s.medal);
    return;
  }
  if (s.ph === 1 && t > 0 && t % FU === 0) {
    const i = s.from + t / FU - 1;
    if (i < s.song.length) check(s, i, fx);
    if (s.ph === 1 && i === s.song.length - 1) fx('ob_new', 0, 0, s.who);
    t = s.f - s.t0;
  }
  if (t >= lenOf(s)) {
    if (s.ph === 3) {
      if (s.song.length === FOLD_AT && !s.fold) enter(s, 5, fx);
      else next(s, fx);
    } else if (s.ph === 4) {
      if (!s.lamps) enter(s, 6, fx);
      else {
        s.relay = 1;
        turn(s, (1 - s.who) as 0 | 1, s.bad, READY, fx);
      }
    } else if (s.ph === 5) next(s, fx);
    else enter(s, s.ph === 7 ? 8 : s.ph + 1, fx);
    t = 0;
    if (s.ph === 8) return;
  }
  // 拍。どの場面も1拍の倍数の長さなので、ずっと途切れない
  if (t % 30 === 0) fx('ob_beat', 0, 0, (t / 30) % 2, s.ph === 7 ? Math.floor(t / (s.song.length * FU)) + 10 : s.ph);
  if (s.ph === 7 && t % 30 === 0) fx('ob_fue', 0, 0, t / 30, Math.floor(t / (s.song.length * FU)));
  // 太鼓が打って聞かせる
  const last = s.song.length - 1;
  if (s.ph === 3 && t % CELL === 0 && s.song[last][t / CELL]) fx('ob_echo', last, t / CELL, s.song[last][t / CELL]);
  if (s.ph === 4) {
    // 相方の音が遅れて届いて結果が変わっても、提灯がちらつかないだけの溜め
    if (t === 12 && s.lucky) fx('ob_free', 0, 0, s.who);
    else if (t === 12) {
      s.lamps--;
      fx('ob_out', 0, 0, s.lamps, s.who);
    }
    const c = (t - REV) / CELL;
    if (c >= 0 && c < BAR && c === Math.floor(c) && s.song[s.bad][c]) fx('ob_echo', s.bad, c, s.song[s.bad][c]);
  }
  for (const i of [0, 1] as const) {
    const p = pads[i].pressed;
    const kind = p & BTN.A ? 1 : p & BTN.B ? 2 : p & BTN.C ? 3 : 0;
    if (!kind) continue;
    const u = s.f - s.go;
    const was = s.pt[i];
    const wasK = s.pk[i];
    const mine = u >= -NEAR && (s.ph <= 1 ? i === s.who : s.ph === 6 || s.ph === 7);
    const early = kind === 3 && s.song.length < YO_AT && s.ph <= 1;
    if (!mine || early) {
      if (kind === 3 && s.f - was < 40) continue;
      s.pk[i] = kind === 3 ? 3 : 4;
      s.pt[i] = s.f;
      if (kind === 3) {
        if (s.ph === 1 && i !== s.who) s.st.tease[i]++;
        fx('ob_yo', 0, 0, i, mine && early ? 1 : 0);
      } else fx('ob_idle', 0, 0, i);
      continue;
    }
    s.pk[i] = kind;
    s.pt[i] = s.f;
    fx('ob_hit', 0, 0, kind, i);
    if (s.ph >= 6) {
      const n = s.song.length * BAR;
      const r = aim(u, kind, (c) => (c < n * s.loops ? noteOf(s, c % n) : 0), (c) => s.sh[i][c] > 0);
      if (r.r > 2) {
        s.chain = 0;
        continue;
      }
      s.sh[i][r.c] = r.r;
      if (s.sh[1 - i][r.c]) {
        s.sync++;
        s.chain++;
        const all = s.song.reduce((a, m) => a + count(m), 0) * s.loops;
        s.score = s.own * PT + Math.floor((PT_SYNC * s.sync) / all);
        fx('ob_sync', (r.c % n) >> 2, r.c & 3, s.chain, kind);
      }
      continue;
    }
    const n = s.song.length * BAR;
    const f0 = s.from * BAR;
    // 足す節の頭は、少し早くてもよい
    const r = aim(u, kind, (c) => (c + f0 === n && !s.add[0] ? kind : noteOf(s, c + f0)), (c) => { const h = s.hit[(c + f0) >> 2]?.[(c + f0) & 3]; return h === 1 || h === 2; });
    const c = r.c + f0;
    if (c < n && r.r <= 2) {
      s.hit[c >> 2][c & 3] = r.r;
      fx('ob_mark', c >> 2, c & 3, r.r, i);
    } else if (c >= n) {
      // 自分の節を足す。同じマスに2つ入りそうなら、ずれている側の隣へ
      const q = c - n;
      const side = u - LAG_C - r.c * CELL >= 0 ? 1 : -1;
      const to = q < BAR && !s.add[q] ? q : s.f - was >= 6 && s.add[q + side] === 0 ? q + side : -1;
      if (to < 0) continue;
      s.add[to] = kind;
      fx('ob_put', n >> 2, to, kind, i);
    } else if (c >= f0) {
      // 指が2度入っただけなら、とがめない
      const h = s.hit[c >> 2];
      if (h[c & 3] && wasK === kind && s.f - was < 7) continue;
      s.err[c >> 2]++;
      if (!h[c & 3]) h[c & 3] = r.r;
      fx('ob_mark', c >> 2, c & 3, r.r, i);
    }
  }
}
export function result(s: S): ModeResult | null {
  if (s.ph !== 8 || s.f - s.t0 < END) return null;
  return { ok: s.medal > 0, medal: s.medal, score: s.score, winner: -1, stats: { ...s.st, sync: [s.sync, s.sync], fu: [s.song.length, s.song.length] } };
}
export function create(first: 0 | 1, seed: number): S {
  const s: S = {
    f: 0, rng: seed | 0, ph: 0, t0: 0, go: FIRST, who: first, from: 0, song: [], by: [], hit: [], err: [], open: [], relay: 0, add: [0, 0, 0, 0], why: 0,
    fold: 0, lamps: LAMPS, free: 1, lucky: 0, bad: -1, loops: 2, sh: [[], []], sync: 0, chain: 0, own: 0, score: 0, medal: 0, pk: [0, 0], pt: [-99, -99],
    st: { miss: [0, 0], selfmiss: [0, 0], help: [0, 0], kept: [0, 0], mute: [0, 0], dup: [0, 0], tease: [0, 0], hard: [0, 0], made: [0, 0] },
  };
  return s;
}
