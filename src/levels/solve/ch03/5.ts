// 3-5 の自動操作。大目玉に追われながら、相方の声で跳ぶ。先頭が跳び、後ろは同じ所で跳ぶ
import { BTN } from '../../../core/types.ts';
import type { Bot, BotFn, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { zureAt } from '../../../plat/ents/see2.ts';
import { isMirror } from '../../../plat/rules/see.ts';
import { BELLS, DN5, GAP1, GAP2, ROOMS, TRAPS, UP5 } from '../../ch03/5.ts';
import { dash, leap } from './1.ts';

/** 並びで分ける。右にいる人が先頭 */
const line = (f: (b: Bot, first: boolean) => BotGen): SecSolve => {
  const g: BotFn = function* (b) {
    yield* b.wait(1);
    // 鏡の部屋では、押す向きを裏返す
    for (const w of f(b, b.col > b.mateCol)) {
      const x = b.s.x.see;
      let m = isMirror(x, b.i);
      const q = x.keep[b.i];
      const raw = (w & BTN.RIGHT ? 1 : 0) - (w & BTN.LEFT ? 1 : 0);
      if (q.t > 0 && raw && raw === q.out && q.raw) m = q.raw !== q.out;
      yield m ? (w & ~(BTN.LEFT | BTN.RIGHT)) | (w & BTN.LEFT ? BTN.RIGHT : 0) | (w & BTN.RIGHT ? BTN.LEFT : 0) : w;
    }
  };
  return { m: g, z: g };
};

// ① 起こすな。鳴子の無い方の端をえらんで、山を越える
const BOARDS: [number, number][] = [[5, 7], [9, 11], [13, 15], [18, 23], [27, 29], [31, 33], [35, 36]];
function* s1(b: Bot, first: boolean): BotGen {
  const bells = BELLS[b.pat];
  const free = ([p, q]: [number, number]): [number, number] => {
    // 板の中で、鳴子の無い、いちばん広い所
    let best: [number, number] = [p, p];
    let a = p;
    for (let x = p; x <= q + 1; x++)
      if (x > q || bells.includes(x)) {
        if (x - a > best[1] - best[0]) best = [a, x];
        a = x + 1;
      }
    return best;
  };
  yield* b.go(first ? 3.4 : 1.6);
  for (let j = 0; j < BOARDS.length; j++) {
    const [p, q] = j === 3 ? [17.8, bells[3]] : free(BOARDS[j]); // 頂上は、手前の端が鳴子の左
    if (!first) yield* b.until(() => b.mateCol > BOARDS[Math.min(j + 1, 6)][0] - 0.3 && b.mate.on !== 0, '', 900, `板${j}`);
    if (j === 0) yield* b.go(3.4);
    yield* b.jumpTo((p + q) / 2);
    yield* b.wait(3);
    if (j === 3) {
      // 頂上は鳴子が2つ。1つずつ跳び越える
      const next = bells.find((x) => x > b.col && x < 24);
      if (next !== undefined) {
        yield* b.go(next - 0.6);
        yield* b.jumpTo(next + 1.6);
        const more = bells.find((x) => x > b.col && x < 24);
        if (more === 23) {
          // 端の鳴子は、次の板へ跳ぶついでに越える
          yield* b.go(22.3);
          continue;
        }
        if (more !== undefined) {
          yield* b.go(more - 0.6);
          yield* b.jumpTo(more + 1.55);
        }
      }
      yield* b.go(23.6);
    } else {
      const r = Math.min(q - 0.6, BOARDS[j][1] + 0.8);
      yield* b.go(Math.max(b.col, r));
    }
  }
  if (!first) yield* b.until(() => b.mateCol > 41, '', 900);
  yield* leap(b, 36.4, bells[7] - 1.1 > 37.6 ? bells[7] - 0.9 : bells[7] + 1.7);
  if (b.col < bells[7]) {
    yield* b.go(bells[7] - 0.6);
    yield* b.jumpTo(bells[7] + 1.8);
  }
  yield* b.go(first ? 45.2 : 44.2);
}

/** 走りながら、[跳ぶ列, 着く列] を順に越える */
function* runner(b: Bot, jumps: [number, number][], end: number): BotGen {
  for (const [p, c] of jumps) yield* dash(b, p, c);
  yield* b.go(end);
}
// ② 逃げろ
function* s2(b: Bot, first: boolean): BotGen {
  const over = (j: number): [number, number] => {
    const [t, l, r] = TRAPS[b.pat][j];
    return t === 'toge' ? [l - 1.9, r + 2.2] : [l - 1.3, r + 2];
  };
  const g1 = GAP1[b.pat];
  const g2 = GAP2[b.pat];
  if (!first) yield* b.wait(18);
  yield* runner(b, [over(0), over(1), [g1[0] - 1.1, g1[2] + 1], [g1[2] + 1.1, g1[1] + 1.9], over(2), over(3), [g2[0] - 1.1, g2[2] + 1], [g2[2] + 1.1, g2[3] + 1], [g2[3] + 1.1, g2[1] + 1.9]], first ? 99.2 : 98.2);
}
// ③ 二階と一階。後ろの人が二階へ
function* s3(b: Bot, front: boolean): BotGen {
  const first = !front;
  const S = (n: string) => b.until(() => b.sig(n) > 0, '', 1500, `扉${n}`);
  if (first) {
    yield* b.go(0.9);
    for (let j = 0; j < 4; j++) {
      yield* b.jumpTo(0.9);
      yield* b.wait(3);
    }
    yield* b.go(12.8);
    yield* S('3a');
    yield* b.react();
    yield* b.go(22);
    yield* b.until(() => b.mateCol > 27.4, '', 1500, '相方が扉26を通る');
    yield* leap(b, 28.1, 31);
    yield* b.go(36.8);
    yield* S('3c');
    yield* b.react();
    yield* b.go(46);
    yield* b.until(() => b.mateCol > 51.4, '', 1500, '相方が扉50を通る');
    yield* leap(b, 52.1, 55);
    yield* b.go(59);
    yield* b.until(() => b.ent('door').op === 1 || b.s.e.filter((e) => e.t === 'door').every((e) => e.op || b.lv.ents[e.d].ch !== '3e'), '', 900);
    yield* b.go(69.5);
    yield* b.go(75.2);
  } else {
    yield* b.go(3.5);
    yield* b.until(() => b.mateRow < 7, '', 900);
    yield* b.go(10);
    yield* b.until(() => b.mateCol > 15.4, '', 1500, '相方が扉14を通る');
    yield* dash(b, 16.1, 20);
    yield* b.go(24.8);
    yield* S('3b');
    yield* b.react();
    yield* b.go(34);
    yield* b.until(() => b.mateCol > 39.4, '', 1500, '相方が扉38を通る');
    yield* dash(b, 41.1, 45);
    yield* b.go(48.8);
    yield* S('3d');
    yield* b.react();
    yield* b.go(59);
    yield* b.until(() => b.s.e.filter((e) => e.t === 'door').every((e) => e.op || b.lv.ents[e.d].ch !== '3e'), '', 900);
    yield* b.go(74.2);
  }
}
// ④ とりかえ廊下。1部屋ずらして走る
function* s4(b: Bot, first: boolean): BotGen {
  const [p, q, t] = ROOMS[b.pat];
  if (!first) yield* b.until(() => b.mateCol > 13, '', 600, '1部屋ずらす');
  yield* dash(b, p - 1.3, p + 3.9);
  if (!first) yield* b.until(() => b.mateCol > 27, '', 600, '1部屋ずらす2');
  yield* dash(b, q - 1.3, q + 3.9);
  yield* dash(b, t - 1.9, t + 3.2);
  // 動く板。本当の位置は、外にいる相方が教える
  const z = b.ent('zure');
  const at = (dt: number): number => (z.bx + zureAt(b.lv.ents[z.d] as any, z.t0 + dt)[0]) / 32 - b.ox;
  yield* b.go(first ? 48.2 : 47);
  if (!first) yield* b.until(() => b.mateCol > 47.8, '', 600);
  yield* b.until(() => at(10) < 51 && at(40) < 51.5, '', 600, '板');
  if (!first) yield* b.wait(8);
  yield* b.react();
  yield* b.until(() => b.col > 48.3, 'R', 60);
  const seat = first ? 2.2 : 0.8;
  let air = false;
  for (let k = 0; k < 200; k++) {
    if (b.me.on) {
      if (air) break;
    } else air = true;
    const d = at(8) + seat - b.col - b.me.vx * 0.12;
    yield* b.hold((k < 24 ? 'A' : '') + (d > 0.15 ? 'R' : d < -0.15 ? 'L' : ''), 1);
  }
  for (let k = 0; k < 400 && !(at(0) > 54.4 && at(8) > 54.4); k++) {
    const d = at(0) + seat - b.col;
    yield* b.hold(d > 0.18 ? 'R' : d < -0.18 ? 'L' : '', 1);
  }
  if (!first) yield* b.until(() => b.mateCol > 57.8 || b.mate.on === 0, '', 60);
  yield* b.jumpTo(first ? 61 : 60);
  yield* b.go(first ? 77.2 : 76.2);
}
// ⑤ 目玉交換。後ろの人が二階。自分の足もとは、相方の声だけ
function* s5(b: Bot, front: boolean): BotGen {
  const first = !front;
  const open = () => b.until(() => b.s.e.some((e) => e.t === 'door' && b.lv.ents[e.d].ch === '5d' && e.op === 1), '', 900, '2人そろう');
  if (first) {
    yield* b.go(0.9);
    for (let j = 0; j < 4; j++) {
      yield* b.jumpTo(0.9);
      yield* b.wait(3);
    }
    yield* b.go(4.4);
    yield* open();
    for (const [p, q] of UP5[b.pat]) yield* dash(b, p - 0.9, q + 2);
    yield* b.go(51.5);
    yield* b.go(57.2);
  } else {
    yield* b.go(3.6);
    yield* open();
    for (const [p, q] of DN5[b.pat]) yield* dash(b, p - 0.9, q + 2);
    yield* b.go(56.2);
  }
}
// ⑥ 屋根から飛べ
function* s6(b: Bot, first: boolean): BotGen {
  if (!first) yield* b.wait(14);
  yield* dash(b, 11, 15.8);
  yield* dash(b, 16.3, 19.8);
  yield* dash(b, 22, 27.9);
  yield* b.go(first ? 34.2 : 33);
  yield* b.wait(10);
  yield* b.react();
  yield* b.until(() => b.col > 34.3, 'R', 60);
  yield* b.hold('RA', 60);
  yield* b.until(() => b.s.over !== 0, '', 600, '傘');
}
void ((_: Ent) => 0);
export const SOLVE: SecSolve[] = [line(s1), line(s2), line(s3), line(s4), line(s5), line(s6)];
