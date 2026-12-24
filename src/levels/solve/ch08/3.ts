// 8-3 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { T } from '../../../plat/consts.ts';
import { portalOf } from '../../../plat/rules/portal.ts';
import { holeCol, iku, mine, passed, shot, steer, yours } from './util.ts';

// ── 区画1・5 ── 段は 0=上 1=中 2=下。段の床の行は 7 10 13
const YUKA = [7, 10, 13];
const danOf = (b: Bot): number => (b.row < 7.4 ? 0 : b.row < 10.4 ? 1 : 2);
/** 段 r の床へ行く */
function* danHe(b: Bot, r: number, c: number): BotGen {
  for (let n = 0; n < 8 && !(b.ground && danOf(b) === r && Math.abs(b.row - YUKA[r]) < 0.3); n++) {
    yield* b.until(() => b.ground, '', 200);
    if (danOf(b) === r) {
      yield* b.go(b.col > 5 ? b.col - 0.9 : b.col + 0.9, { tol: 0.3 });
      continue;
    }
    if (b.col > 7.4 || b.col < 3.2) yield* b.go(c, { tol: 0.4 });
    const was = danOf(b);
    if (r > was) yield* b.tap('A', 'D');
    else yield* b.hold('A', 24);
    yield* b.until(() => b.ground, '', 200);
  }
}
const danAna = (b: Bot, i: 0 | 1): number => {
  const h = portalOf(b.s).h[i];
  if (!h || h.k !== 'r') return -1;
  return [7, 4, 1].findIndex((y) => Math.abs(h.c / T - b.oy - (13 - y)) < 0.5);
};
/** 自分が受け持つ段。もう開いている穴は使い回す */
function mochiba(b: Bot, row: number, out: number): number {
  const a = danAna(b, 0);
  const z = danAna(b, 1);
  const m = a === row || a === out ? a : z === row ? out : z === out ? row : row;
  return b.i === 0 ? m : m === row ? out : row;
}
function* uchikaesu(b: Bot): BotGen {
  const e = b.s.e.find((q) => q.t === 'po_taiho' && q.sec === b.sec)!;
  yield* b.go(b.i ? 6.6 : 4.4, { tol: 0.4 });
  for (let n = 0; n < 40 && !e.done; n++) {
    yield* b.until(() => e.done || ((e.st === 1 || e.st === 3) && e.row >= 0), '', 900, '光る');
    if (e.done) break;
    yield* b.react();
    const key = e.k * 100 + e.n + e.fail * 10000;
    const r = mochiba(b, e.row, e.out);
    const safe = 3 - e.row - e.out;
    const c = b.i ? 6.4 : 4.6;
    if (danAna(b, b.i) !== r) {
      yield* danHe(b, r, c);
      yield* shot(b, 'L', 'r');
    }
    yield* danHe(b, safe, c);
    yield* b.go(c, { tol: 0.4 });
    yield* b.until(() => e.done || (e.k * 100 + e.n + e.fail * 10000 !== key && e.st !== 2) || e.st === 0, '', 900, '玉が終わる');
  }
}

// ── 区画3 ──
/** 狙われたら白い床で囮、そうでなければ銅鑼の高さに出口 */
function* nerai(b: Bot): BotGen {
  const e = b.s.e.find((q) => q.t === 'po_taiho' && q.sec === b.sec)!;
  const home = b.i ? 24.6 : 15.6;
  yield* iku(b, b.i ? 5 : 15.6);
  while (!e.done) {
    const n = e.n * 100 + e.k;
    if (e.aim === b.i) {
      // 相方の出口がそろうまでは、うろうろして止まらせない
      const ready = (): boolean => yours(b)?.k === 'r' && Math.abs(yours(b)!.c / T - b.oy - (e.out === 1 ? 15 : 12)) < 0.5;
      yield* iku(b, home + 1.5, 0.4);
      for (let q = 0; q < 12 && !(e.out >= 0 && ready()); q++) yield* b.go(home + (q % 2 ? 1.5 : -1.5), { tol: 0.4 });
      yield* b.go(home, { tol: 0.2 });
      yield* b.until(() => e.done || e.st === 1, '', 900, '止まる');
      if (e.done) break;
      yield* b.tap('C', 'D');
      yield* b.hold('RA', 20);
      yield* b.until(() => b.ground, 'R', 100);
      
      yield* b.until(() => e.done || e.n * 100 + e.k !== n, '', 900);
    } else {
      yield* b.until(() => e.out >= 0 && e.tm > 2, '', 300);
      const c = e.out === 1 ? 3.4 : 6.4;
      if (!(mine(b)?.k === 'r' && Math.abs(mine(b)!.c / T - b.oy - (e.out === 1 ? 15 : 12)) < 0.5)) {
        yield* iku(b, c, 0.2);
        yield* shot(b, 'UL', 'r');
      }
      yield* b.until(() => e.done || e.n * 100 + e.k !== n, '', 1200);
    }
  }
  yield* iku(b, b.i ? 34 : 33);
}

export const SOLVE: SecSolve[] = [
  { *m(b) { yield* uchikaesu(b); yield* b.go(34.8); }, *z(b) { yield* uchikaesu(b); yield* b.go(35.7); } },
  {
    *m(b) {
      yield* iku(b, 8);
      yield* toberu(b, 11.3);
      yield* shot(b, 'UR', 'c');
      yield* tsuzuku(b);
      yield* b.go(18.6);
      yield* b.until(() => yours(b)?.k === 'c' && !huru(b), '', 600, '閉まる');
      yield* b.go(23.4);
      yield* b.until(() => b.sig('aku') > 0, '', 1200, '扉');
      yield* b.go(34.5);
    },
    *z(b) {
      yield* b.until(() => b.mateCol > b.col, '', 300);
      yield* b.go(5.4);
      yield* shot(b, 'L', 'r');
      yield* tsuzuku(b);
      yield* b.go(27.4);
      yield* shot(b, 'U', 'c');
      yield* b.until(() => !huru(b), '', 300);
      yield* b.go(24.2);
      yield* b.until(() => b.sig('aku') > 0, '', 1200, '扉');
      yield* b.go(33);
    },
  },
  { m: nerai, z: nerai },
  {
    *m(b) {
      yield* iku(b, 12.15, 0.12);
      yield* shot(b, 'D', 'f');
      yield* todoke(b);
    },
    *z(b) {
      yield* b.until(() => !!yours(b) && b.mateCol < 9, '', 400);
      yield* iku(b, 12.15, 0.12);
      yield* shot(b, 'DR', 'f');
      yield* todoke(b);
    },
  },
  { *m(b) { yield* uchikaesu(b); yield* b.go(33.5); }, *z(b) { yield* uchikaesu(b); yield* b.go(35); } },
];
/** 左から来る…ではなく、右から来る玉を跳びこえながら列 c へ */
function* toberu(b: Bot, c: number): BotGen {
  for (let t = 0; t < 900 && !(Math.abs(b.col - c) < 0.2 && b.ground); t++) {
    const q = b.s.e.find((e) => e.t === 'po_tama' && !e.gone && e.vx < 0 && Math.abs(e.cx - b.me.x - 13) < 90 && e.cx > b.me.x - 20 && e.cy > b.me.y - 40);
    if (q && b.ground) yield* b.hold('A', 26);
    else yield* b.hold(Math.abs(b.col - c) < 0.15 ? '' : b.col < c ? 'R' : 'L', 1);
  }
}
/** 右の部屋に玉が降っているか */
const huru = (b: Bot): boolean => b.s.e.some((e) => e.t === 'po_tama' && !e.gone && e.cx / T - b.ox > 15 && e.cx / T - b.ox < 30);
/** 玉が左の壁の穴に入ったら、すぐ後を追って飛びこむ */
function* tsuzuku(b: Bot): BotGen {
  const n = passed(b);
  yield* toberu(b, b.i ? 4.4 : 6.6);
  if (b.row > 13) yield* b.hold('A', 24);
  yield* b.until(() => b.ground, '', 100);
  const q = () => b.s.e.find((e) => e.t === 'po_tama' && !e.gone && e.vx < 0 && Math.abs(e.cx / T - b.ox - 7) < 7);
  yield* b.until(() => !!q() && q()!.cx / T - b.ox < 3 && !!mine(b) && !!yours(b), '', 900, '玉が通る');
  yield* b.react();
  yield* b.tap('A', 'D');
  yield* b.until(() => passed(b) > n, 'L', 300, '穴へ');
  // 袖で降りないと、先に入った玉に追いついてしまう
  yield* b.until(() => b.ground, 'B', 300);
}
/** だるまを2人で押して落とし、続いて飛びこむ */
function* todoke(b: Bot): BotGen {
  const e = b.s.e.find((q) => q.t === 'po_daruma' && q.sec === b.sec)!;
  const back = b.i ? 3.4 : 4.6;
  for (let t = 0; t < 600 && !(b.col < e.x / T - b.ox - 0.3 && b.ground); t++) yield* b.hold('L' + (Math.abs(b.col - b.entCol(e)) < 2.2 && b.col > b.entCol(e) ? 'A' : ''), 1);
  yield* b.go(back, { tol: 0.3 });
  yield* b.until(() => b.mateCol < b.entCol(e) && b.mate.on !== 0, '', 600, '2人そろう');
  yield* b.until(() => e.y / T - b.oy > 4.6, 'R', 900, '押す');
  yield* b.until(() => b.sig('todoke') > 0 && e.st === 1, 'L', 400, '届く');
  const n = passed(b);
  const h = (): number => { const q = [mine(b), yours(b)].find((x) => x && holeCol(b, x) < 16); return q ? holeCol(b, q) : 13; };
  if (b.i) yield* b.until(() => b.mateCol > 16, '', 900, '相方が先');
  yield* b.until(() => !b.ground, 'R', 400);
  for (let t = 0; t < 300 && passed(b) === n; t++) yield* b.hold(steer(b, h(), 4), 1);
  yield* b.until(() => b.ground, '', 300);
  yield* b.run(38.6);
  yield* b.go(b.i ? 41.8 : 40.4);
}
