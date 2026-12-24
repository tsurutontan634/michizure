// 10-3 の自動操作。床の行は 12
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { portalOf } from '../../../plat/rules/portal.ts';
import { Nawa } from '../ch02/lib.ts';
import { Omo } from '../ch04/lib.ts';
import { both as joined, stickTo, turn } from '../ch05/1.ts';
import { fly, meet, part } from '../ch06/air.ts';
import { SOLVE as NI } from '../ch07/1.ts';
import { mine, passed, shot, yours } from '../ch08/util.ts';
import { duo, punchAhead, walk } from '../ch09/pilot.ts';

const same = (f: (b: Bot) => BotGen): SecSolve => ({ m: f, z: f });
/** 前(右)にいるのは自分か。同じ列なら ヅレ が前 */
const mae = (b: Bot): boolean => (Math.abs(b.col - b.mateCol) > 0.1 ? b.col > b.mateCol : b.i === 1);
/** 並んだまま、次の灯籠へ */
function* on(b: Bot, w: number): BotGen { yield* new Nawa(b, 12).meet(w + 2.5); }

// ① 縁に並んで、止まって、せーの
const s1 = same(function* (b) {
  for (const e of [8, 16, 24, 32]) {
    let front = b.i === 1;
    for (let n = 0, t = 0; n < 16 && t < 900; t++) {
      // どちらが前かは、いまの並びで決める
      if (Math.abs(b.col - b.mateCol) > 0.1) front = b.col > b.mateCol;
      if (n > 3 && !b.mate.on) break;
      const x = e - (front ? 0.4 : 1.4);
      const dx = (x - b.col) * 32;
      const v = b.me.vx;
      const far = Math.abs(dx) > (v * v) / 1.24 + Math.abs(v) + 2;
      const set = Math.abs(dx) < 9 && Math.abs(v) < 0.3;
      n = set && b.mate.on > 0 && Math.abs(b.mate.vx) < 0.3 && Math.abs(b.mateCol - (e - (front ? 1.4 : 0.4))) < 0.5 ? n + 1 : 0;
      yield word(...(!set && (far || v * dx < 0) ? (dx > 0 ? 'R' : 'L') : ''));
    }
    yield* b.react();
    yield* b.jumpTo(e + (front ? 5.4 : 4));
  }
  yield* on(b, 42);
});

// ② 段を2つ。担ぐ人は、段ごとに替わる
/** 縁 edge の壁(高さ4)を2人で越える。base はいまの床の行 */
function* dan(b: Bot, up: 0 | 1, base: number, edge: number): BotGen {
  const a = new Nawa(b, base);
  if (b.i !== up) {
    yield* a.until(() => a.qx < a.x - 0.7 && a.mate.on === 1 && a.mate.grab === 0, '', 400);
    yield* a.go(edge - 0.5);
    yield* a.until(() => a.qh > 3.9 && a.mate.on > 0);
    yield* a.wait(16);
    yield* a.until(() => a.h > 3.9 && a.me.on > 0, 'R', 1500);
    return;
  }
  for (let n = 0; n < 5 && a.x > a.qx - 0.7; n++) {
    yield* a.hop(a.qx - 1.8);
    yield* a.wait(4);
  }
  yield* a.until(() => Math.abs(a.qx - (edge - 0.5)) < 0.3 && a.mate.on > 0);
  yield* a.go(edge - 2.2);
  for (let n = 0; n < 8 && a.h < 3.9; n++) {
    yield* a.hop(a.qx);
    yield* a.wait(6);
    if (a.me.on === 3) yield* a.hop(edge + 1);
    else yield* a.go(edge - 2.2);
  }
  yield* a.hoist(() => a.mate.on > 0 && a.qh > 3.9);
}
const s2 = same(function* (b) {
  yield* dan(b, 0, 12, 10);
  yield* dan(b, 1, 8, 18);
  yield* on(b, 34);
});

// ③ 横にくっついて、後ろの人がふんばって撃つ。前の人は向こうで呼ぶ
const s3 = same(function* (b) {
  const front = mae(b);
  yield* stickTo(b);
  yield* b.until(() => joined(b), '', 300, 'くっつく');
  if (front) {
    yield* b.until(() => b.col > 9.4 || !joined(b), 'R', 300);
    yield* b.until(() => !joined(b), '', 900, '撃たれる');
    yield* b.until(() => b.ground && b.col > 17, 'R', 200, '渡る');
    yield* b.go(18);
    yield* b.react();
    yield* turn(b);
    yield* b.until(() => joined(b), 'B', 900, '吸い寄せる');
  } else {
    yield* b.until(() => b.col > 8.5, 'R', 300);
    yield* b.until(() => Math.abs(b.me.vx) < 0.2, '', 60);
    yield* b.react('B');
    yield* b.hold('B', 12);
    yield* b.tap('C', 'B');
    yield* b.until(() => !joined(b), 'B', 200, '撃つ');
    yield* b.until(() => b.mate.on > 0 && b.mateCol > 17, '', 400, '相方が渡る');
    yield* b.until(() => b.me.pol !== b.mate.pol && b.mate.grab === 2, '', 400);
    yield* b.go(7.5);
    yield* b.react();
    yield* b.until(() => b.col > 9.5, 'R', 200);
    yield* b.until(() => joined(b), 'RA', 300, '吸われて渡る');
  }
  yield* b.wait(16);
  yield* on(b, 28);
});

// ④ 足の裏で飛ぶ
const s4 = same(function* (b) {
  yield* meet(b, 7.5);
  yield* fly(b, [{ x: 25, y: 8.5, tol: 9 }]);
  yield* part(b);
  yield* b.go(34.5, { timeout: 900 });
  yield* b.until(() => false, '', 200);
});

// ⑤ 前の人が ちび
const s5 = same(function* (b) {
  const a = new Omo(b, 12);
  const open = (): boolean => b.ent('door', 0).solid === 0;
  if (mae(b)) {
    yield* a.until(() => a.tiny);
    yield* a.go(13.5);
    yield* b.hold('A', 40);
    yield* a.until(open);
    yield* a.until(() => a.qx > 20.5);
  } else {
    yield* a.be(1);
    yield* a.until(open);
    yield* a.wait(4);
    yield* a.until(() => a.x > 21, 'R');
  }
  yield* on(b, 28);
});

// ⑥ 7-1 の最初の一投と同じ。前の人が先に跳んで受ける
const s6 = same((b) => (mae(b) ? NI[0].z!(b) : NI[0].m!(b)));

// ⑦ 近い壁と、奥の天井
const s7 = same(function* (b) {
  const near = mae(b);
  yield* b.go(near ? 10.8 : 9.4);
  yield* shot(b, near ? 'UR' : 'R', near ? 'c' : 'l');
  yield* b.until(() => !!mine(b) && !!yours(b), '', 900, '穴が2つ');
  const n0 = passed(b);
  yield* b.until(() => passed(b) > n0 && !!portalOf(b.s), 'R', 600, '走りこむ');
  yield* b.until(() => b.ground, 'R', 300);
  yield* on(b, 30);
});

// ⑧
const s8 = duo((b, r) => walk(b, r), (b, r) => punchAhead(b, r, ['rwall']));

export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5, s6, s7, s8];
