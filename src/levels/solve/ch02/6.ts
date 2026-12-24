// 2-6 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { looped, turned } from '../../../plat/rules/rope.ts';
import { Nawa } from './lib.ts';

const both = (f: (b: Bot) => BotGen): SecSolve => ({ m: f, z: f });
const ent = (b: Bot, t: string, n = 0): Ent => b.s.e.filter((e) => e.t === t && e.sec === b.sec)[n];

/** こぶ(番号 id、列 x)に縄をU字に回して、2人で引く。離れている方がふんばり、近い方が回る */
function* wrapPull(a: Nawa, x: number, id: number, on: () => boolean): BotGen {
  const b = a.b;
  const d = (a.x + a.qx) / 2 < x ? -1 : 1; // 2人のいる側
  const run = Math.abs(a.x - x) < Math.abs(a.qx - x);
  const u = () => turned(b.s, id);
  if (run) {
    yield* a.go(x + d * 1.1, '', 120);
    yield* a.until(() => !on() || a.mate.grab === 2, '', 200);
    yield* a.wait(3);
    if (!on()) return;
    yield* a.hop(x - d * 1.3);
    yield* a.wait(3);
    yield* a.until(() => !on() || (a.x - x) * d > 0.9, d > 0 ? 'R' : 'L', 90);
  } else {
    yield* a.go(x + d * 2.2, '', 160);
    yield* a.until(() => !on() || (u() && (a.qx - x) * d > 0.7 && a.mate.on > 0), 'B', 300);
  }
  for (let n = 0; n < 6 && on() && u(); n++) {
    yield* b.react('B');
    yield* b.hold('BC', 3);
    yield* b.hold('B', 40);
  }
}
/** ① 2つ目の石灯籠も倒して、具を取る */
const s1 = both(function* (b) {
  const a = new Nawa(b, 13);
  yield* a.go(b.i ? 7.6 : 6.2);
  yield* wrapPull(a, 9.5, ent(b, 'kobu').id, () => b.sig(1) === 0);
  yield* a.until(() => b.sig(1) > 0, '', 60);
  yield* a.go(b.i ? 17.6 : 16.2);
  yield* a.until(() => a.x > 15 && a.qx > 15);
  yield* wrapPull(a, 19.5, ent(b, 'kobu', 1).id, () => b.sig(2) === 0);
  yield* a.until(() => b.sig(2) > 0, '', 60);
  if (b.i) yield* a.go(26.4);
  if (b.i) yield* a.go(21.4);
  else {
    yield* a.go(22.8);
    yield* a.until(() => (b.s.gu & 1) > 0);
  }
  yield* a.wait(3);
  yield* a.until(() => a.me.on > 0 && a.x > 29.5, () => 'R' + (a.edge(1) > 21.5 && (a.me.on || a.me.vy < 0) && a.x < 24 ? 'A' : ''), 300);
  yield* a.meet(34.5);
});
/** 頭が下がったら、上から踏む */
function* stamp(a: Nawa, k: () => Ent): BotGen {
  const x = () => (k().hx - a.b.lv.secs[a.b.sec].x) / 32;
  while (k().act === 'down') {
    if (a.me.on && Math.abs(a.x - x()) < 2.4) {
      yield* a.wait(2);
      yield* a.hop(x());
    } else yield* a.k(a.me.on ? (a.x < x() ? 'R' : 'L') : '');
  }
}
const s2 = both(function* (b) {
  const a = new Nawa(b, 13);
  const k = () => ent(b, 'benkei');
  const fx = () => (k().fx - b.lv.secs[b.sec].x) / 32;
  let side = 1;
  while (k().act !== 'end') {
    const act = k().act;
    if (act === 'down') yield* stamp(a, k);
    else if (act === 'lock' || act === 'fall') {
      // 2人とも同じ側へ逃げて、地ひびきはふんばって受ける
      const to = fx() + side * ((a.x - a.qx) * side < 0 ? 2.6 : 3.7);
      yield* a.k(act === 'fall' && k().tm > 5 ? 'B' : Math.abs(a.x - to) < 0.2 ? '' : a.x < to ? 'R' : 'L');
    } else if (act === 'stay') {
      yield* a.until(() => k().tm > 26 || k().act !== 'stay', 'B', 40);
      yield* wrapPull(a, fx(), k().peg0, () => k().act === 'stay');
      if (k().act === 'stay') yield* a.k();
    } else {
      side = fx() > 14.5 ? -1 : 1;
      yield* a.idle(b.i ? 12.6 : 11.2, () => k().act === 'lock', 1);
    }
  }
  yield* a.meet(31.5);
});
/** ③ 穴の中で待ち、近くまで来たら2人でふんばる */
const s3 = both(function* (b) {
  const a = new Nawa(b, 13);
  const k = () => ent(b, 'benkei');
  const fx = () => (k().fx - b.lv.secs[b.sec].x) / 32;
  const right = a.x > a.qx;
  const hole = right ? 16.7 : 12.3;
  while (k().act !== 'end') {
    const act = k().act;
    if (act === 'down') yield* stamp(a, k);
    else if (act === 'dash' && Math.abs(fx() - (k().dir > 0 ? 12 : 18)) < 9 && a.h < -0.5) {
      yield* b.react();
      // 縄がぴんと張るまで外へ寄って、ふんばる
      yield* a.until(() => a.tight || k().act !== 'dash', right ? 'R' : 'L', 40);
      yield* a.until(() => k().act !== 'dash', 'B', 90);
      yield* a.wait(4);
    } else {
      const over = (right && a.edge(1) > 10.6 && a.edge(1) < 13 && a.x < 13) || (a.h < -0.5 && Math.abs(a.x - hole) > 2.5);
      if (over && a.me.on) {
        yield* a.wait(2);
        yield* a.hop(right ? 15 : 14.5);
      } else yield* a.go(a.h < -0.5 ? hole : right ? 17 : 12, '', 4);
      yield* a.k();
    }
  }
  yield* a.until(() => a.me.on > 0 && a.x > 20, () => 'R' + (a.me.on && (a.h < -0.5 || Math.abs(a.edge(1) - 11) < 0.3 || Math.abs(a.edge(1) - 16) < 0.3) ? 'A' : a.me.vy < 0 ? 'A' : ''), 500);
  yield* a.meet(31.5);
});
/** ④ 頭を借りて膝へ、肩へ。片方がこぶの外へ飛び降り、2人で引く */
const s4 = both(function* (b) {
  const a = new Nawa(b, 13);
  const k = () => ent(b, 'benkei');
  const calm = () => k().act === 'stand' && k().tm < 170;
  const lift = b.i === 1; // ヅレが先に登る
  let air = 0;
  for (let n = 0; n < 3000 && k().act !== 'end'; n++) {
    const lo = Math.min(a.h, a.qh);
    const next = lo < 3.9 ? 4 : 8;
    air = a.me.on && a.mate.on ? 0 : air + 1;
    if (air > 150 && a.me.on) {
      // 縄がこぶに巻きついて相方が降りられない。ふんばりをやめて、寄ってやる
      yield* a.go(a.qx - 0.9 * Math.sign(a.qx - a.x), '', 40);
      if (air > 400) air = 0;
      continue;
    }
    if (!a.me.on || !a.mate.on) {
      yield* a.k(a.me.on ? 'B' : a.x < 14.5 ? 'R' : 'L');
      continue;
    }
    if (lo > 7.9) {
      const j = k().done[0] ? 1 : 0;
      const d = j ? 1 : -1;
      const peg = 14.5 + d * 2.2;
      if (looped(b.s, j ? k().peg1 : k().peg0)) {
        // もう縄が掛かっている。その場で、2人とも引く
        yield* a.until(() => b.s.f % 60 === 0, 'B', 60);
        yield* b.react('B');
        yield* b.hold('BC', 3);
        yield* b.hold('B', 30);
        continue;
      }
      yield* a.go(lift ? peg - d * 1 : peg - d * 2, '', 80);
      yield* a.until(() => calm() && Math.abs(a.x - a.qx) > 0.8, 'B', 200);
      yield* a.wait(3);
      if (lift) {
        yield* a.until(() => a.h < 7.6, () => (d > 0 ? 'R' : 'L') + ((a.x - peg) * d < 0.6 ? 'A' : ''), 90);
        yield* a.until(() => a.tight, '', 60);
      } else yield* a.until(() => a.dangling && a.qh < 7.6, 'B', 120);
      yield* a.wait(6, 'B');
      yield* b.react('B');
      yield* b.hold('BC', 3);
      yield* b.hold(lift ? (d > 0 ? 'L' : 'R') : 'B', 40);
      continue;
    }
    if (next === 4) {
      // 跳ね床で膝へ
      if (a.h > 3.9) yield* a.go(a.b.i ? 15.2 : 13.8, 'B', 20);
      else {
        yield* a.go(b.i ? 7 : 5.8, '', 200);
        yield* a.until(() => !a.me.on, 'R', 60);
        yield* a.until(() => a.me.on > 0, () => (a.x < 13.5 ? 'R' : ''), 160);
      }
      yield* a.k();
    } else if (a.h > a.qh + 2) {
      yield* a.go(14.5 + (a.qx < 14.5 ? 1 : -1), '', 60);
      yield* a.hoist(() => a.mate.on > 0 && a.qh > a.h - 0.2, 8, 200);
    } else if (a.qh > a.h + 2) {
      yield* a.go(a.qx > 14.5 ? 14.4 : 14.6, '', 60);
      yield* a.until(() => a.h > next - 0.1 && a.me.on > 0, '', 160);
    } else if (lift) {
      yield* a.go(13.2, '', 90);
      yield* a.until(() => calm() && Math.abs(a.qx - 14.5) < 0.9 && Math.abs(a.mate.vx) < 0.3, '', 200);
      yield* a.wait(3);
      yield* a.hop(a.qx);
      yield* a.wait(3);
      if (a.me.on === 3) {
        yield* a.hop(15.4);
        yield* a.wait(3);
      }
    } else {
      yield* a.go(14.5, '', 60);
      yield* a.until(() => a.qh > next - 0.1 && a.mate.on > 0, '', 160);
    }
  }
  yield* a.until(() => a.me.on === 1, '', 200);
  yield* a.meet(31.5);
});
/** ⑤ 跳ね床で肩へ。まげに縄を回し、2人とも左へ飛び降りて↓ */
const s5 = both(function* (b) {
  const a = new Nawa(b, 13);
  const k = () => ent(b, 'benkei');
  const run = b.i === 1;
  let stuck = 0;
  let low = 0;
  for (let n = 0; n < 3000 && k().act !== 'end'; n++) {
    // 1人だけ肩に乗れたら、もう1人は膝から引き上げる
    if (a.h > 7.9 && a.me.on && a.mate.on && a.qh > 3.9 && a.qh < 7.9) {
      yield* a.go(a.qx < 14.5 ? 15 : 14, '', 40);
      yield* a.hoist(() => a.mate.on > 0 && a.qh > 7.9, 8, 200);
      continue;
    }
    if (a.qh > 7.9 && a.me.on && a.mate.on && a.h > 3.9 && a.h < 7.9) {
      yield* a.go(a.qx < 14.5 ? 13.4 : 15.4, '', 40);
      yield* a.until(() => a.h > 7.9 && a.me.on > 0, '', 160);
      continue;
    }
    if (a.h < 7.9 && a.me.on) {
      yield* a.go(run ? 7.2 : 6.2, '', 200);
      // 「せーの」の代わりに、同じ拍で走り出す
      yield* a.until(() => a.me.on === 1 && a.mate.on === 1 && Math.abs(a.x - a.qx) < 1.4 && Math.abs(a.qx - (run ? 6.2 : 7.2)) < 0.3 && b.s.f % 60 === 0, () => 'LR'[a.x < (run ? 7.1 : 6.1) ? 1 : 0].repeat(Math.abs(a.x - (run ? 7.2 : 6.2)) > 0.3 ? 1 : 0), 300);
      yield* a.until(() => !a.me.on, 'R', 60);
      yield* a.until(() => a.me.on > 0, () => (a.x < (run ? 14 : 13.2) ? 'R' : a.x > 15 ? 'L' : ''), 200);
      continue;
    }
    // 相方が膝の下にぶら下がってしまった。いったん2人とも降りて、やり直す
    low = a.me.on && !a.mate.on && a.qh < 3.9 && a.qh > 0.5 ? low + 1 : 0;
    if (low > 90) {
      yield* a.until(() => a.h < 7, a.x < 14.5 ? 'L' : 'R', 90);
      low = 0;
      continue;
    }
    if (a.qh < 7.9 || !a.mate.on || !a.me.on) {
      // 片方だけ宙づりになったら、ぶら下がった方が重くなり、残った方が後から跳ぶ
      stuck = turned(b.s, k().peg0) && a.tight ? stuck + 1 : 0;
      const l = (a.me.on ? a.qx : a.x) < 14.5 ? 'L' : 'R';
      yield* a.k(stuck > 70 ? (a.me.on ? l + 'A' : l + 'D') : a.me.on ? 'B' : a.x < 14 ? 'R' : 'L');
      continue;
    }
    if (a.me.on === 3) {
      yield* a.k(a.x < a.qx ? 'L' : 'R');
      continue;
    }
    if (run) {
      yield* a.go(13.9, '', 80);
      yield* a.until(() => k().act === 'stand' && k().tm < 100 && a.mate.grab === 2, 'B', 300);
      yield* a.wait(3);
      yield* a.hop(15.7);
      yield* a.wait(2);
      yield* a.until(() => a.x < 14 || a.h < 7, 'L', 90);
    } else {
      yield* a.go(13.1, '', 80);
      yield* a.until(() => turned(b.s, k().peg0) && a.qx < 14.2, 'B', 400);
    }
    yield* b.react('B');
    yield* a.wait(3);
    yield* a.until(() => k().act === 'end' || (a.me.on > 0 && a.h < 1), () => (a.me.on ? 'LA' : 'LD'), 200);
  }
  yield* a.until(() => b.sig(6) > 0 && k().tm > 90, '', 300);
  yield* a.meet(27.5);
});
export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5];
