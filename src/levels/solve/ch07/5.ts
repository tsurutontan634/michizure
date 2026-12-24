// 7-5 の自動操作
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { ahead, bomb, catchIt, march, mateHas, miko, opened, pass, takeAt, toss } from './util.ts';
import type { March } from './util.ts';

const front = (b: Bot): boolean => miko(b).l !== b.i;
const fuseLow = (n: number) => (b: Bot) => () => miko(b).fuse < n;
/** 台の両脇に立って担ぐ */
function* lift(b: Bot, c: number): BotGen {
  yield* b.go(c);
  yield* b.until(() => !!miko(b).on, '', 300, '担げない');
}
/** 昇降台が着くまで、乗ったまま待つ */
function* ride(b: Bot, n: number, up: number, o: March = {}): BotGen {
  yield* march(b, 0, { ...o, stop: () => true, end: () => { const e = b.s.e.filter((q) => q.t === 'ni_lift' && q.sec === b.sec)[n]; return e.by - e.y >= up; } });
}
/** 声の台: 2人とも乗っていて、まだ上がっていなければ叫ぶ */
const yell = (b: Bot) => () => b.me.on === 2 && b.mate.on === 2 && b.s.e.some((e) => e.t === 'ni_lift' && e.id === b.me.onId && !e.fired);
function* ignite(b: Bot): BotGen {
  yield* march(b, 72, { jump: [12, 18, 36], duck: [[28, 30]], shout: fuseLow(380)(b) });
}
function* boats(b: Bot): BotGen {
  yield* march(b, 56, { jump: [10, 16, 22, 28, 34], shout: fuseLow(200)(b) });
}
/** 火の粉がこの先に落ちてくる間は待つ */
const spark = (b: Bot) => () => b.s.e.some((e) => {
  if (e.t !== 'ni_hinoko' || e.sec !== b.sec) return false;
  if (!b.ground || Math.abs(b.row - b.mateRow) > 0.2) return false; // 段の途中では止まらない
  const m = miko(b);
  const dx = Math.abs(e.x + 16 - m.x);
  return e.tm > 20 && e.tm < 100 && dx > 30 && dx < 100 && e.y < m.y && m.y < e.y0 + e.h + 40;
});
function* steps(b: Bot): BotGen {
  const f = front(b);
  const shout = fuseLow(400)(b);
  yield* march(b, f ? 39 : 35.2, { jump: [16, 22, 28], shout, stop: spark(b) });
  yield* ride(b, 1, 191, { shout: yell(b) });
  yield* march(b, f ? 5.6 : 1.8, { dir: -1, jump: [28, 22, 16], shout, stop: spark(b) });
  yield* ride(b, 0, 159, { shout: yell(b) });
  yield* march(b, 50, { jump: [12, 20], duck: [[28, 30]], shout, stop: spark(b) });
}
/** 台の右か左へ。先に着いた人が奥 */
function* climb(b: Bot): BotGen {
  yield* b.until(() => b.ground && b.mate.on !== 0 && b.mateCol > -3, '', 300);
  const right = b.col === b.mateCol ? b.i === 1 : b.col > b.mateCol;
  if (!right) yield* b.waitMate(() => b.mateCol > 7);
  yield* lift(b, right ? 9.4 : 4.8);
  yield* steps(b);
}
function* launch(b: Bot): BotGen {
  yield* march(b, front(b) ? 26.6 : 22.6, { sync: [], jump: [10, 14, 18], shout: fuseLow(300)(b) });
  const my = 4 + [...b.react()].length;
  let on = 0;
  let thr = 0;
  for (let k = 0; k < 1200 && miko(b).on; k++) {
    const lead = Math.max(b.col, b.mateCol);
    const both = b.me.on === 2 && b.mate.on === 2;
    on = both ? on + 1 : 0;
    thr = !b.ground && !b.mate.on && b.me.air > 6 && lead > 33 ? thr + 1 : 0;
    const c = b.s.x.ni.call;
    yield word(...(lead < 35.4 ? 'R' : ''), ...(both && on > my && on < my + 3 && lead > 33 ? 'A' : ''), ...(thr > my && thr < my + 3 ? 'B' : ''), ...(c.who === 1 - b.i && k % 2 ? 'C' : ''));
  }
  // 筒に入ったら、たまや〜と叫んで、すぐ打ち上げる
  yield* b.until(() => b.s.e.some((e) => e.t === 'ni_tsutsu' && e.ph === 2 && e.tm > 10) && b.ground, '', 300, '筒に入らない');
  yield* b.react();
  if (b.s.x.ni.call.cd === 0) yield word('C');
  yield* b.until(() => b.ground && b.s.e.some((e) => e.t === 'ni_tsutsu' && e.ph === 3) && b.col > 48, '', 700, '発射しない');
  yield* b.run(b.i ? 54.8 : 54);
}
export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* b.waitMate(() => b.mateCol > 7);
      yield* lift(b, 4.8);
      yield* ignite(b);
    },
    *z(b) {
      yield* lift(b, 9.4);
      yield* ignite(b);
    },
  },
  { m: boats, z: boats },
  { // ③ ヅレが先に渡って受ける → 段の上へ → 口。後半は、ころがし → 穴越え → 口
    *m(b) {
      yield* b.waitMate(() => b.mateCol > b.col + 1);
      yield* takeAt(b, 5.5);
      yield* b.go(7.8);
      yield* pass(b, 'R');
      yield* b.run(8.9);
      yield* b.jumpTo(14);
      yield* ahead(b, 17.2);
      yield* b.go(17.6);
      yield* b.jumpTo(20.4);
      yield* b.go(20.8);
      yield* catchIt(b);
      yield* b.go(23.4);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.go(36.4);
      yield* b.waitMate(() => b.mateCol > 42);
      yield* catchIt(b, 60);
      yield* b.go(38.5);
      yield* b.waitMate(() => b.mateCol > 50.2);
      yield* toss(b, 'R', 'D');
      yield* b.until(() => (bomb(b)?.x ?? 0) > b.me.x + 100 || mateHas(b), '', 200, '');
      yield* b.run(45.4);
      yield* b.jumpTo(48);
      yield* b.go(49.2);
      yield* b.until(() => mateHas(b), '', 300, '');
      yield* ahead(b, 54.4);
      yield* b.until(() => b.ground);
      yield* b.run(55.9);
      yield* b.jumpTo(61.6);
      yield* b.go(62);
      yield* catchIt(b);
      yield* b.go(65.2);
      yield* toss(b, 'R');
      yield* opened(b, 1);
      yield* b.run(82);
    },
    *z(b) {
      yield* ahead(b, 7.6);
      yield* b.run(8.9);
      yield* b.jumpTo(14.4);
      yield* b.go(14.6);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateCol > 20);
      yield* b.go(16.4);
      yield* pass(b, 'R', 'U');
      yield* opened(b);
      yield* b.go(17.6);
      yield* b.jumpTo(20.4);
      yield* ahead(b, 40.6);
      yield* b.run(45.4);
      yield* b.jumpTo(48);
      yield* b.go(51.5);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateCol > 61);
      yield* b.go(55);
      yield* pass(b, 'R');
      yield* opened(b, 1);
      yield* b.run(55.9);
      yield* b.jumpTo(61.4);
      yield* b.run(82);
    },
  },
  { m: climb, z: climb },
  { m: launch, z: launch },
];
