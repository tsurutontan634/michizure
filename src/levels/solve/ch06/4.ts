// 6-4 をクリアする自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';
import { word } from '../../../core/pad.ts';
import { T, down, flips } from './air.ts';
import type { Gen } from './air.ts';

const same = (f: (b: Bot) => Gen): SecSolve => ({ m: f, z: f });

/** 自分の面を走って来るノコが、いま跳ぶべき近さか */
function sawNear(b: Bot): boolean {
  const mid = b.lv.secs[b.sec].y / T + 9.5;
  for (const e of b.s.e) {
    if (e.t !== 'sky_noko' || e.sec !== b.sec) continue;
    const y = (e.y + e.h / 2) / T - mid;
    if (y * b.me.g > -0.3) continue; // 裏側か、端を回っている所
    const d = b.entCol(e) - b.col;
    const toward = b.me.g === 1 ? d < 0 : d > 0; // 表は右回り、裏は左回り
    const close = 1.8 - b.me.vx * b.me.g; // 縮まる速さ
    const n = (Math.abs(d) * T) / Math.max(0.1, close);
    if (toward && n < 23 && n > 5) return true;
  }
  return false;
}
/** ノコを跳び越えながら、列 c へ。done まで待つ */
function* dodge(b: Bot, c: number, done: () => boolean): Gen {
  for (let k = 0; k < 2400; k++) {
    if (done()) return;
    const dx = c - b.col - b.me.vx * 0.1;
    const x = Math.abs(dx) < 0.18 ? '' : dx > 0 ? 'R' : 'L';
    if (down(b) && sawNear(b)) {
      yield* b.react(x);
      for (let q = 0; q < 14; q++) yield word('A', ...(c - b.col - b.me.vx * 0.1 > 0.2 ? 'R' : c - b.col - b.me.vx * 0.1 < -0.2 ? 'L' : ''));
    }
    yield word(...x);
  }
  throw new Error('dodge');
}
/** 相方と同じ列を保ちながら、列 c へ */
function* pace(b: Bot, c: number): Gen {
  for (let k = 0; k < 900; k++) {
    if (Math.abs(b.col - c) < 0.2 && Math.abs(b.me.vx) < 0.6) return;
    const ahead = b.col - b.mateCol;
    const dx = c - b.col - b.me.vx * 0.12;
    yield ahead > 0.5 && dx > 0 ? 0 : word(...(Math.abs(dx) < 0.12 ? '' : dx > 0 ? 'R' : 'L'));
  }
  throw new Error(`pace(${c}) 列 ${b.col.toFixed(2)}`);
}
/** 畳に乗って、回る瞬間に押す */
function* gaeshi(b: Bot, i: number, col: number): Gen {
  const e = b.ent('kaeshi', i);
  yield* b.go(col - 2.8);
  yield* b.until(() => e.tm > 55, '', 300);
  yield* b.go(col);
  const at = flips(b);
  yield* b.waitMate((q) => Math.abs(q.mateCol - col) < 1.4 && q.mate.on !== 0);
  if (b.i === (i & 1)) {
    yield* b.until(() => e.tm <= 4 && e.tm > -6, '', 300, '畳');
    yield* b.tap('C');
  }
  yield* b.until(() => flips(b) > at && down(b) && e.tm > 0, '', 400, '入れ替わり');
}

export const SOLVE: SecSolve[] = [
  same(function* (b) {
    yield* b.go(8.4);
    yield* b.waitMate((q) => q.mateCol > 7.5);
    // 2人いちどに跳ぶと、すき間でぶつかって落ちる。1人ずつ
    if (b.i === 1) yield* b.waitMate((q) => q.mateCol > 11 && q.mate.on !== 0);
    // 端を回るノコが通り過ぎてから、板へ
    yield* b.until(() => b.s.e.every((e) => e.t !== 'sky_noko' || e.sec !== b.sec || Math.abs(b.entCol(e) - 10.5) > 4.5 || (b.me.g === 1) === (b.entRow(e) > 9.8)), '', 900, 'ノコ待ち');
    yield* b.jumpTo(11.4);
    yield* dodge(b, 20.5, () => b.sig('o') > 0);
    yield* dodge(b, 28.8, () => b.col > 28.4 && down(b));
    yield* b.jumpTo(33.4);
    yield* b.go(44.6);
  }),
  same(function* (b) {
    yield* pace(b, 5.4);
    for (const x of [8, 20, 32]) {
      yield* b.waitMate((q) => q.mate.on !== 0 && q.mateCol > x - 3.2);
      yield* b.jumpTo(x + 1);
      yield* pace(b, x + 9.4);
    }
    yield* b.jumpTo(45.4);
    yield* b.go(47.5);
    yield* b.until(() => b.ent('door', 2).st > 0, '', 400, '戸');
    yield* b.go(54.6);
  }),
  same(function* (b) {
    for (const [i, c] of [[0, 16], [1, 28], [2, 40]] as const) {
      yield* gaeshi(b, i, c);
      yield* b.react();
    }
    yield* b.go(58.6);
  }),
  {
    *m(b) {
      yield* b.go(16);
    },
    *z(b) {
      yield* b.go(16);
    },
  },
];
/** 大波から逃げる。上の人と下の人で、踏むボタンと跳ぶ所が違う */
function* flee(b: Bot): Gen {
  const up = b.me.g === 1;
  const jumps: [number, number][] = up ? [[21.4, 24.8], [31.5, 35.8], [51.5, 55.8], [57.4, 60.8]] : [[25.4, 28.8], [31.5, 35.8], [51.5, 55.8], [57.4, 60.8]];
  const doors: [number, string][] = up ? [[18, 'f'], [42, 'h']] : [[14, 'e'], [46, 'i']];
  void doors;
  for (const [from, to] of jumps) {
    yield* run(b, from);
    yield* b.jumpTo(to);
  }
  yield* run(b, 66.5);
  yield* b.until(() => b.sig(5) >= 2, '', 400, '大扉');
  yield* run(b, 82.6);
}
function* run(b: Bot, c: number): Gen {
  for (let k = 0; k < 900; k++) {
    if (b.col >= c - 0.1) return;
    yield word('R');
  }
  throw new Error(`run(${c}) 列 ${b.col.toFixed(2)} ${b.me.g}`);
}
SOLVE[3] = same(flee);
