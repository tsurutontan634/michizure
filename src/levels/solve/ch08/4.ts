// 8-4 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { T } from '../../../plat/consts.ts';
import { portalOf } from '../../../plat/rules/portal.ts';
import { holeCol, koeru, mine, passed, shot, steer, yours } from './util.ts';

const other = (b: Bot): 0 | 1 => (1 - b.i) as 0 | 1;
/** 着地するまで。空中では列 c を目指す */
function* oriru(b: Bot, c: number, n = 400): BotGen {
  for (let t = 0; t < n && !(b.ground && t > 3); t++) yield* b.hold(steer(b, c, 6), 1);
  yield* b.until(() => b.ground, '', 1, '着地しない');
}

// ── 区画1 ──
function* tama1(b: Bot): BotGen {
  const n = passed(b);
  yield* b.go(5.3);
  yield* shot(b, 'DL', 'r');
  yield* b.until(() => b.mate.on !== 0, '', 900, '相方の用意');
  yield* b.react();
  yield* b.until(() => !b.ground, 'R', 60, '落ちる');
  // 袖を一瞬だけ広げて、相方に時間をあげる
  for (let t = 0; t < 300 && passed(b) === n; t++) yield* b.hold(steer(b, yours(b)?.k === 'f' ? holeCol(b, yours(b)!) : 7.6, 4) + (t > 3 && t < 24 ? 'B' : ''), 1);
  yield* b.until(() => passed(b) > n, '', 1, '穴に入れない');
  yield* oriru(b, 24);
}
function* hou1(b: Bot): BotGen {
  const n = passed(b, other(b));
  yield* b.until(() => b.mate.on === 0 && b.mateCol > 5.6 && b.mate.vy > 2, '', 1500, '相方が落ちる');
  yield* b.tap('C');
  yield* b.until(() => passed(b, other(b)) > n && b.mate.on !== 0, '', 400, '相方が渡る');
}
/** 2人目は、開いたままの穴を追いかけて飛ぶだけ */
function* ato1(b: Bot): BotGen {
  const n = passed(b);
  yield* b.until(() => !b.ground, 'R', 60, '落ちる');
  for (let t = 0; t < 300 && passed(b) === n; t++) yield* b.hold(steer(b, holeCol(b, mine(b)!), 4), 1);
  yield* oriru(b, 24);
}
// ── 区画2 ──
/** 前の区画から来たら、縦穴を跳びこえて屋根の上へ */
function* yane(b: Bot, c: number): BotGen {
  if (b.col < 4) {
    yield* b.go(1);
    yield* b.until(() => b.col > 2.6, 'R', 200);
    yield* b.hold('RA', 24);
    yield* b.until(() => b.ground, 'R', 100);
    yield* b.wait(8);
  }
  yield* b.go(c);
}
function* fusuma(b: Bot): BotGen {
  const n = passed(b);
  if (b.ground) yield* b.until(() => !b.ground, b.col < 5 ? 'R' : 'L', 200);
  for (let t = 0; t < 300 && passed(b) === n; t++) yield* b.hold(steer(b, [mine(b), yours(b)].filter((h) => h?.k === 'f').map((h) => holeCol(b, h!))[0] ?? 4.5, 4), 1);
  yield* b.until(() => passed(b) > n, '', 1, '穴に入れない');
  yield* b.until(() => b.ground && b.col > 22, '', 400, 'ふすまを抜ける');
  yield* b.go(35);
}
// ── 区画4 ──
const tako = (b: Bot) => [1, 0, undefined].map((w) => b.s.e.find((e) => e.t === 'po_tako' && e.sec === b.sec && b.lv.ents[e.d].who === w)!);
/** 台へ戻る */
function* dai(b: Bot): BotGen {
  if (b.ground && b.row < 9.3 && b.col > 4.8 && b.col < 11.1) return;
  yield* b.until(() => b.ground, '', 300);
  for (let n = 0; n < 6 && !(b.ground && b.row < 9.3); n++) {
    yield* b.go(b.col > 12.5 ? 13.8 : 11.2, { tol: 0.2 });
    yield* b.until(() => b.me.vy < -12, b.col > 12.5 ? 'L' : 'R', 60, 'バネ');
    yield* b.until(() => b.row < 8.4, '', 90, '上がる');
    yield* oriru(b, 9.4);
  }
}
/** 台から縦穴へ落ちる。凧 q の高さが、着くころに合う時を待つ */
function* tobu4(b: Bot, k: number): BotGen {
  const n = passed(b);
  yield* koeru(b, 6.4);
  const q = tako(b)[k];
  const d = b.lv.ents[q.d];
  yield* b.until(() => {
    if (q.st === 1) return true;
    if (q.up > 0 || q.st) return false;
    const w = 6.2831853 * ((q.u + 74) / (d.per ?? 180));
    const y = (q.by + Math.sin(w) * (d.amp ?? 1) * T) / T - b.oy + 1;
    return Math.abs(y - (d.amp === 3 && d.who === 0 ? 8.5 : 15.5)) < 0.9;
  }, '', 1500, '凧の時機');
  if (q.st === 1) return;
  yield* b.until(() => !b.ground, 'L', 60);
  for (let t = 0; t < 300 && passed(b) === n; t++) yield* b.hold(steer(b, [mine(b), yours(b)].filter((h) => h?.k === 'f').map((h) => holeCol(b, h!))[0] ?? 4.5, 4), 1);
  yield* b.until(() => b.ground, '', 400, '着地');
}
const ochita = (b: Bot, k: number) => tako(b)[k].st === 1;

// ── 区画5 ──
/** k 段目の棚(偶数=左)に2人がいる所から、1つ上の棚へ。撃つ人は k%2 で替わる */
const TANA = [38, 32, 26, 20];
function* dan(b: Bot, k: number): BotGen {
  const left = k % 2 === 0;
  const cen = left ? 7.8 : 16.2;
  const rate = left ? 10.3 : 13.7;
  const shooter = (k + 1) % 2 === b.i;
  if (b.me.on === 3) yield* b.until(() => b.ground && b.me.on !== 3, shooter === left ? 'R' : 'L', 200);
  yield* b.until(() => b.mate.on !== 0 && Math.abs(b.mateRow - TANA[k]) < 0.3, '', 900, `段${k}に相方`);
  if (k === 0 && !shooter) {
    yield* koeru(b, cen);
    yield* shot(b, 'D', 'f');
  }
  if (shooter) {
    yield* koeru(b, rate);
    yield* shot(b, left ? 'DR' : 'DL', 'f');
  }
  const low = (TANA[k] + 8) * T + b.oy * T;
  const hs = () => portalOf(b.s).h;
  yield* b.until(() => hs().every((h) => h && h.k === 'f') && hs().some((h) => Math.abs(h!.p - low) < 4) && hs().some((h) => Math.abs(h!.p - low + 6 * T) < 4), '', 900, '入口と出口');
  const c = holeCol(b, hs().find((h) => Math.abs(h!.p - low) < 4)!);
  if (!shooter) {
    yield* b.until(() => b.mateRow > TANA[k] + 1.5 || b.mate.on === 0, '', 300);
    yield* b.wait(8);
  }
  yield* b.go(Math.min(Math.max(c, left ? 6.6 : 13.3), left ? 10.7 : 17.4), { tol: 0.2 });
  const n = passed(b);
  yield* b.tap('A', 'D');
  for (let t = 0; t < 200 && passed(b) === n; t++) yield* b.hold(steer(b, c, 4), 1);
  yield* b.until(() => passed(b) > n, '', 1, '穴に入れない');
}
function* tenshu(b: Bot): BotGen {
  if (b.i) yield* koeru(b, 9.4);
  else yield* b.until(() => b.mateCol > 8.8 && b.mateCol > b.col, '', 400, '相方が先に行く');
  if (!b.i) yield* b.go(7.8);
  for (let k = 0; k < 4; k++) {
    yield* dan(b, k);
    if (k < 3) yield* oriru(b, k % 2 ? (b.i === k % 2 ? 9.8 : 7.6) : b.i === k % 2 ? 14.2 : 16.4);
  }
  yield* b.until(() => b.row < 14.6, '', 90, '屋根を破る');
  yield* oriru(b, 14);
  yield* b.go(b.i ? 20 : 21);
}

export const SOLVE: SecSolve[] = [
  {
    *m(b) { yield* tama1(b); yield* b.go(33); },
    *z(b) { yield* b.go(2.6); yield* hou1(b); yield* b.go(5.3); yield* ato1(b); yield* b.go(33); },
  },
  {
    // ミチが弾、ヅレが砲手
    *m(b) {
      if (b.mateCol < b.col && b.mateCol < 3) yield* koeru(b, -1.6);
      yield* b.until(() => yours(b)?.k === 'r', '', 900, '壁の穴');
      yield* b.go(2.4);
      yield* b.until(() => !b.ground, 'R', 200);
      yield* b.until(() => b.row > 7.6, '', 200);
      yield* b.tap('C', 'D');
      yield* fusuma(b);
    },
    *z(b) {
      yield* yane(b, 7.4);
      yield* shot(b, 'DL', 'r');
      const n = passed(b, other(b));
      yield* b.until(() => passed(b, other(b)) > n, '', 900, '相方が飛ぶ');
      yield* b.until(() => b.mateCol > 22, '', 300);
      yield* fusuma(b);
    },
  },
  {
    // ミチが飛ぶ人、ヅレが砲手
    *m(b) {
      yield* b.go(10.5);
      yield* shot(b, 'D', 'f');
      yield* b.go(4);
      yield* b.until(() => yours(b)?.k === 'f', '', 900, '島Aの穴');
      const n = passed(b);
      yield* b.tap('A', 'D');
      for (let t = 0; t < 300 && passed(b) === n; t++) yield* b.hold(steer(b, holeCol(b, yours(b)!), 4), 1);
      yield* b.until(() => b.me.vy > -4, 'R', 60);
      yield* b.react('R');
      yield* b.hold('RDC', 2);
      for (let t = 0; t < 300 && passed(b) === n + 1; t++) yield* b.hold(steer(b, yours(b) && holeCol(b, yours(b)!) > 14 ? holeCol(b, yours(b)!) : 17, 4) + (t > 12 && !(mine(b) && holeCol(b, mine(b)!) > 20) ? 'B' : ''), 1);
      yield* oriru(b, 28.3);
      yield* b.go(33);
    },
    *z(b) {
      yield* b.go(7.2);
      yield* b.until(() => mine(b) !== null || (b.mateCol < 4.5 && b.mate.on !== 0 && yours(b) !== null), '', 900);
      yield* b.tap('C');
      yield* b.until(() => mine(b)?.k === 'f', '', 100, '島A');
      const n = passed(b, 0);
      yield* b.until(() => passed(b, 0) > n, '', 900, '相方が落ちる');
      yield* b.until(() => b.mate.vy > -1 && b.mateCol > 11, '', 100, '頂点');
      yield* b.tap('C');
      yield* b.until(() => passed(b, 0) > n + 1 && b.mate.on !== 0, '', 400, '相方が渡る');
      yield* b.go(15.3);
      const w = passed(b);
      yield* b.until(() => !b.ground, 'R', 60);
      for (let t = 0; t < 300 && passed(b) === w; t++) yield* b.hold(steer(b, holeCol(b, mine(b)!), 4), 1);
      yield* oriru(b, 28.3);
      yield* b.go(33);
    },
  },
  {
    // ミチが砲手(枠)。ヅレが床の穴。凧1はヅレ、凧2はミチ、凧3は2人
    *m(b) {
      yield* b.go(1.6);
      yield* b.until(() => b.row > 7, 'R', 200);
      yield* b.until(() => b.ground, '', 200);
      yield* dai(b);
      yield* koeru(b, 6.05);
      yield* shot(b, 'DL', 'r');
      yield* koeru(b, 9.4);
      yield* b.until(() => ochita(b, 0), '', 2400, '1枚目');
      yield* koeru(b, 6.8);
      for (let n = 0; n < 4 && !(mine(b)?.k === 'r' && mine(b)!.c / T - b.oy < 8); n++) {
        yield* b.hold('A', 13);
        yield* b.tap('C', 'L');
        yield* b.until(() => b.ground, '', 200);
        yield* b.wait(20);
      }
      while (!ochita(b, 1)) { yield* dai(b); yield* tobu4(b, 1); }
      yield* dai(b);
      yield* koeru(b, 6.05);
      yield* shot(b, 'DL', 'r');
      while (!ochita(b, 2)) { yield* dai(b); yield* tobu4(b, 2); }
      yield* b.go(b.i ? 34.8 : 33.9);
    },
    *z(b) {
      yield* b.go(1.6);
      yield* b.until(() => b.row > 7, 'R', 200);
      yield* b.until(() => b.ground, '', 200);
      yield* b.go(4.5);
      yield* shot(b, 'D', 'f');
      yield* dai(b);
      yield* b.until(() => yours(b)?.k === 'r', '', 900);
      while (!ochita(b, 0)) { yield* dai(b); yield* tobu4(b, 0); }
      yield* dai(b);
      yield* koeru(b, 9.6);
      yield* b.until(() => ochita(b, 1), '', 2400, '2枚目');
      yield* b.until(() => b.mate.on !== 0 && b.mateRow < 9.3, '', 900);
      yield* b.until(() => b.mate.on === 0 || ochita(b, 2), '', 2400);
      while (!ochita(b, 2)) { yield* dai(b); yield* tobu4(b, 2); }
      yield* b.go(b.i ? 34.8 : 33.9);
    },
  },
  { m: tenshu, z: tenshu },
];
