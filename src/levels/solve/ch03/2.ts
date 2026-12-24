// 3-2 の自動操作。役0=提灯を持っている人、役1=手ぶらの人
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { HOLES, SIGNS } from '../../ch03/2.ts';
import { dash, leap, roles } from './1.ts';

const has = (b: Bot): boolean => b.me.hold >= 0;
const bit = (b: Bot, n: number): number => (b.pat >> n) & 1;
/** 相方のすぐ後ろ(gap タイル)を保ちながら右へ。先に出すぎない */
function* along(b: Bot, jumps: [number, number][], gap: number): BotGen {
  for (const [e, c] of jumps) {
    if (gap > 0) yield* b.until(() => b.mateCol > Math.min(e + gap, c), '', 900, '灯りを待つ');
    yield* dash(b, e, c);
  }
}

function* s1run(b: Bot, gap: number): BotGen {
  const p = 14 + bit(b, 0);
  const q = 23 + bit(b, 1);
  yield* along(b, [[8, 11.5], [p - 1.6, p + 2.1], [16.95, 20.5], [q - 1.6, q + 2.2]], gap);
}
function* s1end(b: Bot, gap: number): BotGen {
  const r = 31 + bit(b, 2);
  yield* along(b, [[r - 1.6, r + 2.2], [34.5, 38.2]], gap);
  yield* b.go(gap ? 45.4 : 46.6);
}

/** 板を列 c で1枚ずつ降りて、行 row まで */
function* drop(b: Bot, c: number, row: number): BotGen {
  yield* b.go(c);
  while (b.row < row) {
    yield* b.hold('D', 6);
    yield* b.hold('DA', 3);
    yield* b.until(() => b.ground, '', 120);
    yield* b.wait(3);
  }
}

export const SOLVE: SecSolve[] = [
  roles(
    function* (b) {
      yield* b.until(() => b.mateCol < b.col, '', 300, '先に行く');
      yield* s1run(b, 0);
      yield* b.go(26.45);
      yield* b.until(() => b.sig('1a') > 0, '', 900);
      yield* b.until(() => b.row < 9.1, '', 400);
      yield* b.until(() => b.ent('mover').dy === 0, '', 400);
      yield* s1end(b, 1);
    },
    function* (b) {
      if (b.col > b.mateCol) yield* b.jumpTo(b.mateCol - 0.9);
      yield* s1run(b, 2.4);
      yield* b.wait(8);
      if (b.me.on !== 3) {
        yield* b.go(Math.max(24.8, b.col - 0.05));
        yield* b.until(() => b.mate.on !== 0 && b.mateCol > 26.2, '', 600);
        yield* b.jumpTo(b.mateCol);
      }
      yield* b.wait(6);
      yield* b.jumpTo(27.8);
      yield* b.go(29);
      yield* b.until(() => b.mateRow < 9.1, '', 600);
      yield* s1end(b, 0);
    },
  ),
  roles(
    function* (b) {
      yield* b.go(6.4);
      const k = b.ent('kago');
      const list = SIGNS[b.pat];
      for (const x of list) {
        yield* b.until(() => k.x / 32 - b.ox + 1.4 > x - 2.2, '', 2000);
        yield* b.until(() => k.x / 32 - b.ox + 1.4 > x + 2.9, 'D', 900);
      }
      yield* b.until(() => b.ent('door').op === 1, '', 2000);
      yield* b.go(64);
    },
    function* (b) {
      yield* drop(b, 3, 11.5);
      yield* b.go(8.6);
      yield* b.go(10);
      const k = b.ent('kago');
      for (const [p, q] of HOLES[b.pat]) {
        yield* b.until(() => k.x / 32 - b.ox + 1.5 > 8 + q + 1, '', 2000);
        yield* leap(b, 8 + p - 0.4, 8 + q + 1.9);
      }
      yield* b.until(() => b.ent('door').op === 1, '', 2000);
      yield* b.go(56.5);
      yield* b.jumpTo(56.8);
      yield* b.wait(3);
      yield* b.jumpTo(56.8);
      yield* b.go(63);
    },
  ),
  roles(
    function* (b) {
      // 提灯持ちは下。板をすり抜けて降りる
      yield* b.wait(40);
      yield* drop(b, 0.9, 13.5);
      const eyes = b.s.e.filter((e) => e.t === 'medama').sort((p, q) => p.x - q.x);
      const spikes = [14 + bit(b, 0), 23 + bit(b, 1)];
      // とげを跳んで着くまでに、目の玉が着地の所へ戻ってこないか
      const safe = (e: (typeof eyes)[0], sp: number): boolean => {
        const c = b.entCol(e);
        const end = (e.bx + 12) / 32 - b.ox + (e === eyes[0] ? 4 : 6);
        return e.dir > 0 ? c > sp + 2.2 && end - c + (end - sp - 2.6) > 3.2 : c > sp + 5;
      };
      const go = function* (to: number, from: number): BotGen {
        // 目の玉は、相方の声で跳ぶ。近づいてきたら跳び越えるか踏む
        for (let n = 0; n < 1500 && b.col < to - 0.1; n++) {
          const foe = eyes.find((e) => !e.stun && b.entCol(e) > from - 1 && b.entCol(e) > b.col - 0.3 && b.entCol(e) < b.col + 6);
          const sp = spikes.find((x) => x + 0.5 > b.col && x < b.col + 3.4);
          const d = foe ? b.entCol(foe) - b.col : 99;
          if (sp !== undefined && (!foe || safe(foe, sp))) {
            // とげの向こうに、しばらく何も来ない。走って跳ぶ
            yield* b.until(() => b.col > sp - 1.5, 'R', 200);
            yield* b.jumpTo(sp + 2.6, { keys: 'R' });
            yield* b.wait(1);
          } else if (foe && foe.dir < 0 && d < 2.8) {
            yield* b.jumpTo(b.entCol(foe) - (d > 1.3 ? 0.75 : 0.1));
            yield* b.wait(1);
          } else if (sp !== undefined && b.col > sp - 2.9) yield* b.hold('L', 1);
          else if (sp !== undefined && b.col > sp - 3.2) yield* b.wait(1);
          else if (foe && d < 1.2) yield* b.hold('L', 1);
          else if (foe && d < 3) yield* b.wait(1);
          else yield* b.hold('R', 1);
        }
      };
      yield* go(9, 0);
      yield* b.until(() => b.sig('3a') > 0, '', 1200, '扉1');
      yield* b.react();
      yield* go(18, 10);
      yield* b.until(() => b.sig('3b') > 0, '', 1200, '扉2');
      yield* b.react();
      yield* go(26.5, 19);
      yield* b.until(() => b.sig('3c') > 0, '', 1200, '扉3');
      yield* b.go(35.4);
    },
    function* (b) {
      if (b.col < b.mateCol) yield* b.jumpTo(b.mateCol + 1.2);
      yield* b.go(9);
      yield* b.until(() => b.mateRow > 13 && b.mateCol > 10.8, '', 1500);
      yield* b.go(11.2);
      yield* b.jumpTo(12.8);
      yield* b.go(18);
      yield* b.until(() => b.mateCol > 19.8, '', 1500);
      yield* b.go(27);
      yield* b.until(() => b.sig('3d') > 0, '', 1500);
      yield* b.go(34.2);
    },
  ),
  { m: sec4, z: sec4 },
  roles(low, high),
];
/** ④ 前にいる人から順に渡る(虫に消されても、自動操作は足もとが分かっている) */
function* sec4(b: Bot): BotGen {
  yield* b.wait(2);
  yield* b.until(() => !b.s.x.see.pend, '', 300);
  const lead = b.col > b.mateCol;
  const p = 25 + (b.pat % 3);
  const q = b.pat < 3 ? 38 : 40;
  yield* along(b, [[5.1, 8.8], [19.1, 22.8], [p - 1.5, p + 2.2], [33.1, 36.8], [q - 1.5, q + 2.2]], lead ? 0 : 2);
  yield* b.go(lead ? 51.3 : 50);
}

/** ⑤ 上へ渡す。上の人が真上に来るのを待つ */
function* giveUp(b: Bot, c: number): BotGen {
  yield* b.go(c);
  yield* b.until(() => Math.abs(b.mateCol - b.col) < 0.5 && b.mate.on !== 0, '', 900, '上の人を待つ');
  yield* b.tap('B', 'U');
  yield* b.until(() => b.mate.hold >= 0, '', 90, '上が受け取る');
}
/** ⑤ 穴の縁から下へ落とす */
function* giveDown(b: Bot, edge: number): BotGen {
  yield* b.go(edge - 1.2);
  yield* b.go(edge - 0.3, { tol: 0.1 });
  yield* b.until(() => Math.abs(b.mateCol - edge - 0.6) < 0.5 && b.mate.on !== 0, '', 900, '下の人を待つ');
  yield* b.tap('B', 'D');
  yield* b.until(() => b.mate.hold >= 0, '', 90, '下が受け取る');
}
const mine = (b: Bot) => b.until(() => has(b), '', 900, '提灯を待つ');
function* low(b: Bot): BotGen {
  yield* b.until(() => b.mateCol < b.col, '', 300);
  yield* b.go(5);
  yield* b.until(() => b.mateRow < 8.5, '', 900);
  yield* dash(b, 8, 11.6);
  yield* giveUp(b, 12.4);
  yield* b.go(18.6);
  yield* mine(b);
  yield* dash(b, 20.2, 23.6);
  yield* dash(b, 31.1, 34.6);
  yield* giveUp(b, 35.6);
  yield* b.go(43.6);
  yield* mine(b);
  yield* dash(b, 44.1, 47.6);
  yield* b.go(62.5);
  yield* b.until(() => b.mateRow < 8.5 && b.mateCol > 64 && b.mate.on !== 0, '', 900);
  yield* b.tap('B', 'U');
}
function* high(b: Bot): BotGen {
  if (b.col > b.mateCol) yield* b.jumpTo(b.mateCol - 1);
  yield* b.go(0.9);
  yield* b.wait(3);
  yield* b.jumpTo(0.9);
  yield* b.wait(3);
  yield* b.jumpTo(3.6);
  yield* b.go(12.4);
  yield* mine(b);
  yield* giveDown(b, 18);
  yield* leap(b, 17.6, 20.8);
  yield* leap(b, 29.6, 32.8);
  yield* b.go(35.6);
  yield* mine(b);
  yield* giveDown(b, 43);
  yield* leap(b, 42.6, 45.8);
  yield* b.go(61.8);
  yield* b.until(() => b.mateCol > 61.9, '', 900);
  yield* b.jumpTo(b.mateCol);
  yield* b.wait(4);
  yield* b.jumpTo(64.9);
  yield* b.go(64.6);
  yield* mine(b);
  yield* b.until(() => b.s.over !== 0, 'R', 600);
}
