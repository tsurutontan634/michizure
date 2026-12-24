// 1章の自動操作で使い回す動き。声のかわりに、相方の位置と予告を見て合わせる
import { word } from '../../../core/pad.ts';
import { BotStuck } from '../../../plat/bot.ts';
import type { Bot, BotGen } from '../../../plat/bot.ts';
import { footColor } from '../../../plat/rules/flip.ts';
import { hop, leap, liftOff, liftUp, opened, to } from '../ch00/kit.ts';

export { hop, leap, liftOff, liftUp, opened, to };

/** 予告の残り(0=なし) */
export const warn = (b: Bot): number => b.s.x.flip.t;

/** 色を c(0=朱 1=青緑)にそろえる。違っていたら、その場で1回跳ぶ。床の上で、1人だけが呼ぶこと */
export function* fix(b: Bot, c: 0 | 1): BotGen {
  yield* b.until(() => !warn(b) && b.ground, '', 300, '予告が消える');
  if (b.s.flip !== c) {
    yield* hop(b, b.col);
    yield* b.wait(6);
  }
}

/**
 * せーの跳び。2人が端にそろってから、いっしょに跳ぶ。前にいる人が前に着地する。
 * edge=今の床の右端(最後の列)、next=次の床の左端の列。front=前の人の踏み切り(端から)、land=[後ろ,前]の着地
 */
export function* seno(b: Bot, edge: number, next: number, land: [number, number] = [1.05, 2.4], stop: () => boolean = () => false): Generator<number, boolean, void> {
  const at = (q: boolean) => edge + (q ? 0.8 : -0.55);
  const R = word('R');
  const L = word('L');
  let n = 0;
  let f = false;
  // 追い越さずに、今の並びのまま端へ寄る。2人とも止まったら、ひと呼吸おいて跳ぶ
  for (let t = 0; n < 16; t++) {
    if (t > 1500) throw new BotStuck('せーのの位置につけない');
    if (stop() && !warn(b)) return false;
    if (n > 3 && warn(b) > 0) break; // 相方が先に跳んだら、すぐ追う
    f = b.col > b.mateCol;
    const d = at(f) - b.col;
    const far = Math.abs(d) > 0.14;
    n = !far && Math.abs(b.mateCol - at(!f)) < 0.3 && Math.abs(b.mate.vx) < 0.5 && b.mate.on > 0 && b.ground && !warn(b) ? n + 1 : 0;
    const v = b.me.vx;
    const slide = ((v * v) / 1.24 + Math.abs(v)) / 32;
    yield !far || (Math.abs(d) <= slide && v * d > 0) ? 0 : d > 0 ? R : L;
  }
  yield* b.jumpTo(next + land[f ? 1 : 0]);
  // 空中で相方の頭に当たったら、止まらずにそのまま進む
  const tx = next + land[f ? 1 : 0];
  for (let t = 0; t < 40 && (!b.me.on || b.me.on === 3); t++) yield b.col < tx - 0.1 ? R : b.col > tx + 0.1 ? L : 0;
  return true;
}

/** 合いの手。相方が跳んで入れ替えを起こすたびに、柏手('C')か、その場ジャンプ('A')で打ち消す。done まで続ける */
export function* aite(b: Bot, done: () => boolean, key: 'A' | 'C' = 'C'): BotGen {
  for (let n = 0; n < 3000; n++) {
    if (done()) return;
    if (warn(b) > 0 && b.s.x.flip.by !== b.i && b.ground && !b.me.lock && !b.me.cd) {
      yield* b.tap(key);
      yield* b.wait(20);
    } else yield 0;
  }
}

/** 色 c(0=朱 1=青緑)が実体になるまで待つ */
export function* color(b: Bot, c: 0 | 1): BotGen {
  yield* b.until(() => b.s.flip === c && !warn(b), '', 1200, '色');
}

/**
 * 尺取り虫(1-4③、1-5④)。最初の1枚だけせーの。あとは、片方が B でこらえる間に、もう片方が2枚進む。
 * P=足場 [左端の列, 右端の列, 床の行] を順に(最初と最後は消えない床)。
 */
export function* shaku(b: Bot, P: [number, number, number][], mode: 'h' | 'v'): BotGen {
  const n = P.length - 1;
  const at = (c: number, r: number): number => P.findIndex((p) => Math.abs(r - p[2]) < 0.2 && c > p[0] - 0.45 && c < p[1] + 1.45);
  const mine = () => (b.ground ? at(b.col, b.row) : -1);
  const his = () => (b.mate.on ? at(b.mateCol, b.mateRow) : -1);
  const dir = (a: number): number => (P[a + 1][0] + P[a + 1][1] > P[a][0] + P[a][1] ? 1 : -1);
  const mid = (a: number): number => (P[a][0] + P[a][1] + 1) / 2;
  /** 次の1枚へ。相方がいれば手前へ、いなければ奥へ */
  function* step(a: number): BotGen {
    const d = dir(a);
    const occ = his() === a + 1;
    const near = d > 0 ? P[a + 1][0] : P[a + 1][1] + 1;
    const last = a + 1 === n;
    const tx = last ? near + d * (occ ? 1 : 2.4) : occ ? (b.mateCol - near) * d > 1.45 ? near + d * 0.45 : near + d * 2.5 : mid(a + 1);
    yield* b.wait(3);
    // 助走はいらない。端まで寄って跳ぶ
    const ex = d > 0 ? P[a][1] + 0.7 : P[a][0] + 0.3;
    if (mode === 'v') yield* b.go(ex); // 上りは、止まってから真上に近く跳ぶ
    else yield* b.until(() => (b.col - ex) * d > -0.08, d > 0 ? 'R' : 'L', 120, '端');
    yield* b.react();
    const j = b.jit;
    b.jit = 0;
    yield* b.jumpTo(tx);
    b.jit = j;
  }
  if (mode === 'h') {
    yield* b.until(() => b.ground && b.mate.on > 0 && !warn(b), '', 300);
    yield* seno(b, P[0][1], P[1][0], [0.7, 2.3]);
  }
  for (let g = 0; g < 60; g++) {
    yield* b.until(() => mine() >= 0 && his() >= 0 && !warn(b) && footColor(b.s, b.lv, b.me) !== 1 - b.s.flip, 'B', 400, '着地');
    const a = mine();
    const o = his();
    if (a === n && o === n) return;
    const d = a < n ? dir(a) : 1;
    const turn = o - a > 1 || (a < o && o === n) || (a === o && (b.col - b.mateCol) * d > 0);
    if (turn && a < n) {
      yield* b.react();
      yield* step(a);
      if (a + 1 < n) yield* step(a + 1);
      // 上がりきったら、残った相方の足元の色を戻す
      if (mine() === n && his() < n) {
        yield* b.until(() => !warn(b) && b.mate.on > 0, '', 60);
        if (footColor(b.s, b.lv, b.mate) === 1 - b.s.flip) yield* b.tap('C');
      }
      if (a + 1 < n) yield* b.wait(2);
    } else yield* b.until(() => his() === Math.min(n, o + 2) && !warn(b) && footColor(b.s, b.lv, b.me) !== 1 - b.s.flip, a === 0 || a === n ? '' : 'B', 900, '相方が2枚進む');
  }
}

/** 2人が並んで待つ。今の並びのまま、前の人は front、後ろの人は rear の列へ。2人とも止まるまで */
export function* park(b: Bot, front: number, rear: number, timeout = 400): BotGen {
  for (let n = 0, t = 0; n < 6 && t < timeout; t++) {
    const f = b.col > b.mateCol;
    const d = (f ? front : rear) - b.col;
    const m = Math.abs(b.mateCol - (f ? rear : front));
    const far = Math.abs(d) > 0.14;
    if (n > 2 && Math.abs(b.mate.vx) > 0.4) return; // 相方が動き出したら、続く
    n = !far && m < 0.35 && Math.abs(b.mate.vx) < 0.4 && b.mate.on > 0 && b.ground ? n + 1 : 0;
    const v = b.me.vx;
    const stop = ((v * v) / 1.24 + Math.abs(v)) / 32;
    yield !far || (Math.abs(d) <= stop && v * d > 0) ? 0 : word(d > 0 ? 'R' : 'L');
  }
}

/** せーの跳び(左右どちらへも)。a から b0 の足場へ。from=[左端, 右端] to=[左端, 右端] */
export function* seno2(b: Bot, from: [number, number], to: [number, number], land: [number, number] = [1, 2.9]): BotGen {
  const d = to[0] + to[1] > from[0] + from[1] ? 1 : -1;
  const edge = d > 0 ? from[1] + 1 : from[0];
  const near = d > 0 ? to[0] : to[1] + 1;
  yield* park2(b, d, edge - d * 0.2, edge - d * 1.5);
  const f = (b.col - b.mateCol) * d > 0;
  yield* b.jumpTo(near + d * land[f ? 1 : 0]);
}
/** 進む向き d で前後を決めて、並んで待つ。相方が先に跳んだら、すぐ終わる */
function* park2(b: Bot, d: number, front: number, rear: number): BotGen {
  for (let n = 0, t = 0; n < 16; t++) {
    if (t > 1500) throw new BotStuck('せーのの位置につけない');
    if (n > 3 && warn(b) > 0) return;
    const f = (b.col - b.mateCol) * d > 0;
    const g = (f ? front : rear) - b.col;
    const far = Math.abs(g) > 0.14;
    n = !far && Math.abs(b.mateCol - (f ? rear : front)) < 0.3 && Math.abs(b.mate.vx) < 0.5 && b.mate.on > 0 && b.ground && !warn(b) ? n + 1 : 0;
    const v = b.me.vx;
    const stop = ((v * v) / 1.24 + Math.abs(v)) / 32;
    yield !far || (Math.abs(g) <= stop && v * g > 0) ? 0 : word(g > 0 ? 'R' : 'L');
  }
}
