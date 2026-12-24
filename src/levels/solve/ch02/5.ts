// 2-5 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { Nawa } from './lib.ts';

const both = (f: (b: Bot) => BotGen): SecSolve => ({ m: f, z: f });
const ent = (b: Bot, t: string, n = 0): Ent => b.s.e.filter((e) => e.t === t && e.sec === b.sec)[n];

/** ① 上の道を渡り、次は上と下に分かれて、横にそろって走る */
const s1 = both(function* (b) {
  const a = new Nawa(b, 12);
  const up = b.i === 1; // 前にいるヅレが上
  yield* a.go(up ? 8.6 : 7.4, '', 90);
  if (!up) yield* a.until(() => a.qh > 1.9 && a.qx > 8.5 && a.mate.on > 0);
  yield* a.hop(up ? 8.9 : 8.6);
  if (up) yield* a.until(() => a.qh > 1.9 && a.mate.on > 0);
  yield* a.wait(3);
  yield* a.hop(up ? 13.2 : 11.5);
  yield* a.until(() => a.qh > 3.9 && a.mate.on > 0);
  yield* a.until(() => a.me.on > 0 && a.h < 0.1 && (a.mate.on > 0 || a.qh < 0.1), () => (a.h < 0.1 && a.me.on ? '' : a.h > 3.5 ? 'R' : a.x > (up ? 19.4 : 20.8) ? 'L' : a.x < (up ? 19 : 20.4) ? 'R' : ''));
  // 並びが逆に降りたら、上へ行く人が頭ごしに前へ出る
  if (up) while (a.x < a.qx) yield* a.hop(a.x < a.qx - 1.2 || a.me.on !== 3 ? a.qx : a.qx + 1.6);
  else yield* a.until(() => a.qx > a.x + 0.7, '', 300);
  yield* a.go(up ? 22.4 : 21);
  if (up) {
    yield* a.hop(23.2);
    yield* a.wait(3);
    yield* a.hop(25.7);
  } else {
    yield* a.until(() => a.qh > 3.9 && a.qx > 24 && a.mate.on > 0);
    yield* a.go(25.4);
  }
  yield* a.until(() => Math.abs(a.x - a.qx) < 0.7 && a.me.on > 0 && a.mate.on > 0 && Math.abs(a.mate.vx) < 1);
  yield* b.react();
  // 相方より前へ出すぎたら、少し緩める
  if (!up) {
    // 下の人は、火と火の間で跳んで具を取る
    yield* a.go(29.5);
    yield* a.k('A');
    yield* a.until(() => a.h > 0.1, 'A', 8);
    yield* a.until(() => a.me.on > 0, () => (a.me.vy < 0 ? 'A' : ''), 60);
    yield* a.wait(2);
  }
  yield* a.until(() => a.x > 37.2, () => (a.x > a.qx + 1.3 ? '' : 'R'));
  yield* a.go(37.5);
  yield* a.until(() => b.sig(1) >= 2);
  yield* a.wait(up ? 20 : 34);
  yield* a.meet(46.5);
});

/** ② 打った直後に2人で入り、縄が来る少し前に跳ぶ */
const s2 = both(function* (b) {
  const a = new Nawa(b, 9);
  const e = () => ent(b, 'ohnawa');
  const x = a.x < a.qx ? 9.6 : 11.4;
  yield* a.go(x - 4.2);
  yield* a.until(() => a.mate.on > 0 && Math.abs(a.mate.vx) < 1 && Math.abs(a.x - a.qx) < 2.6 && e().ang < 0.2);
  yield* a.go(x, '', 60);
  while (!b.sig(2)) {
    const per = [84, 84, 72, 72, 60][Math.min(4, e().n)];
    if (a.me.on && !e().halt && (1 - e().ang) * per < 24 && (1 - e().ang) * per > 6) {
      yield* b.react();
      yield* a.hop(x);
    } else yield* a.k();
  }
  yield* a.meet(26.5);
});

/** ③④ クレーン。plan=(下の人の列, 縄を巻くか) */
function* crane(b: Bot, walker: boolean, wx: number, end: number, ch: number, high: (x: number) => boolean, safe: (x: number) => boolean): BotGen {
  const a = new Nawa(b, 12);
  const w = () => ent(b, 'tawara');
  if (!walker) {
    yield* a.go(wx, '', 200);
    yield* a.until(() => Math.abs(a.x - a.qx) < 2.2 && a.mate.grab === 2);
    yield* a.k('D');
    yield* a.k('DA');
    yield* a.until(() => a.h < 5.5, '', 60);
    // 揺れと逆へ体を振って、荷を落ち着かせる
    const calm = () => 'B' + (a.me.on ? '' : a.me.vx - a.mate.vx > 0.7 ? 'L' : a.me.vx - a.mate.vx < -0.7 ? 'R' : '');
    yield* a.until(() => b.sig(ch) > 0, calm, 1800);
    yield* a.until(() => a.me.on > 0 && a.h > 6.9, () => (a.me.on ? '' : 'R'), 600);
    yield* a.go(Math.max(a.x, end), '', 60);
  } else {
    yield* a.go(wx - 1.6, '', 200);
    yield* a.until(() => a.qh < 2 || w().by >= 0, 'B', 400);
    yield* a.go(wx, '', 60);
    yield* a.until(() => w().by >= 0, 'B', 400);
    yield* b.react('B');
    for (let n = 0; n < 1500 && !b.sig(ch); n++) {
      const x = a.qx;
      const up = high(x);
      const ok = safe(x) && a.x < x + 0.7 && (up ? a.qh > 3.4 : a.qh < 2.4);
      yield* a.k((ok ? 'R' : '') + (up ? 'C' : ''));
    }
    yield* a.go(end - 1, '', 200);
    yield* a.hoist(() => a.mate.on > 0 && a.qh > 6.9, 10);
  }
}
const s3: SecSolve = {
  *m(b) {
    yield* crane(b, true, 9.5, 28.5, 3, (x) => x > 10.6 && x < 16.2, () => true);
    yield* new Nawa(b, 12).meet(35.5);
  },
  *z(b) {
    yield* crane(b, false, 9.5, 28.5, 3, () => true, () => true);
    yield* new Nawa(b, 12).meet(35.5);
  },
};
const s4: SecSolve = {
  *m(b) {
    yield* crane(b, false, 9.5, 32.5, 4, () => true, () => true);
    yield* new Nawa(b, 12).meet(46.5);
  },
  *z(b) {
    const m = () => ent(b, 'saw', 2);
    yield* crane(b, true, 9.5, 32.5, 4, (x) => x > 15.6 && x < 20.9, (x) => x < 21.4 || x > 23.6 || b.entRow(m()) < 6.9 || (m().dir > 0 && b.entRow(m()) < 8));
    yield* new Nawa(b, 12).meet(46.5);
  },
};
/** ⑤ 玉が来る前に頭を借りて崖を登り、引き上げて、輪で谷を渡る */
const s5 = both(function* (b) {
  const a = new Nawa(b, 13);
  const up = a.x < a.qx;
  if (up) {
    yield* a.go(13.2);
    yield* a.until(() => a.qx > 14.9 && Math.abs(a.mate.vx) < 0.5);
    for (let n = 0; n < 8 && a.h < 3.9; n++) {
      yield* a.wait(3);
      yield* a.hop(a.qx);
      yield* a.wait(3);
      if (a.me.on === 3) yield* a.hop(17.2);
      else yield* a.go(13.2, '', 60);
    }
    yield* a.go(17.2, '', 60);
    yield* a.hoist(() => a.mate.on > 0 && a.qh > 3.9);
    yield* a.wait(6);
  } else {
    yield* a.go(15.3);
    yield* a.until(() => a.qh > 3.9 && a.mate.on > 0);
    yield* a.go(15.4, '', 40);
    yield* a.until(() => a.me.on > 0 && a.h > 3.9, () => (a.me.on ? '' : 'R'));
  }
  // 2人とも登って、足を止めてから、前にいる人が輪へ
  yield* a.until(() => a.me.on === 1 && a.mate.on === 1 && a.h > 3.9 && a.qh > 3.9, () => (a.me.on === 3 ? 'R' : ''));
  yield* b.wait(14);
  const E = 22;
  const F = 29;
  if (a.x > a.qx) {
    yield* a.go(E - 3, '', 80);
    yield* a.leap(1, E, 14, 'B');
    yield* a.until(() => a.mate.on > 0 && a.qx > F, 'B');
    yield* a.until(() => a.me.grab !== 3, 'B', 500);
    yield* a.until(() => a.me.on > 0, 'R');
  } else {
    yield* a.go(E - 4.2, '', 60);
    yield* a.until(() => (a.qx > E - 1 && !a.mate.on) || a.mate.grab === 3, '', 200);
    yield* a.go(E - 1.4, '', 60);
    yield* a.guard(() => a.mate.grab === 3);
    yield* a.wait(8);
    yield* a.pump(() => a.me.on > 0 && a.x > F);
    yield* a.go(F + 1.3, '', 30);
    yield* a.wait(6, 'B');
    yield* a.hoist(() => a.mate.on > 0 && a.qx > F, 5);
  }
  yield* a.meet(47.5);
});
/** ⑥ かえるとび3回 → 苔の柱をつるべで越える */
const HOPS = [15.5, 20.5, 26];
const s6 = both(function* (b) {
  const a = new Nawa(b, 10);
  const at = (on: number, x: number): number => (on ? HOPS.findIndex((h, k) => (k === 2 ? x > 24.8 : Math.abs(x - h) < 0.95)) : -1);
  if (a.x > a.qx) {
    yield* a.wait(10);
    yield* a.until(() => a.edge(1) > 12.8, 'R');
    yield* a.hop(HOPS[0]);
    yield* a.go(HOPS[0], '', 40);
  } else {
    yield* a.go(11.2, '', 60);
    yield* a.until(() => at(a.mate.on, a.qx) === 0);
  }
  for (let n = 0; n < 40; n++) {
    const me = at(a.me.on, a.x);
    const q = at(a.mate.on, a.qx);
    if (me === 2 && q === 2) break;
    if (me > q || (me === 2 && q < 2)) {
      yield* a.wait(5, 'B');
      yield* a.hoist(() => at(a.mate.on, a.qx) > Math.min(q, me - 1) && at(a.mate.on, a.qx) !== q, 8);
      yield* a.until(() => at(a.mate.on, a.qx) >= 2 || at(a.mate.on, a.qx) > me, 'B', 30);
    } else {
      const to = HOPS[Math.min(2, q + 1)];
      yield* a.until(() => at(a.me.on, a.x) === Math.min(2, q + 1), () => (a.me.on ? '' : a.x < to - 0.2 ? 'R' : a.x > to + 0.2 ? 'L' : ''), 500);
      yield* a.go(to, '', 30);
    }
  }
  // 苔の柱: 後ろの人が相方の頭から登って向こうへ降り、その重さで相方を上げる
  if (a.x > a.qx) {
    yield* a.go(33.4);
    yield* a.until(() => a.h > 3.9 || (a.qx > 35.2 && a.me.on > 0 && a.h > -0.1 && a.x > 35), () => (a.qx > 34.7 || !a.me.on ? 'R' : ''), 900);
    yield* a.until(() => a.x > 35.4 && a.me.on > 0 && a.h < 0.1, 'R');
  } else {
    yield* a.go(31.2);
    yield* a.until(() => a.qx > 33 && Math.abs(a.mate.vx) < 0.4);
    for (let n = 0; n < 8 && a.h < 3.9; n++) {
      yield* a.wait(3);
      yield* a.hop(a.qx);
      yield* a.wait(3);
      if (a.me.on === 3) yield* a.hop(34.5);
      else yield* a.go(31.2, '', 60);
    }
    yield* a.until(() => a.qh > 3.5 || a.qx > 35, () => (a.x < 35.9 ? 'R' : '') + (a.me.on ? '' : 'D'), 500);
    yield* a.go(38);
  }
  yield* a.meet(48.5);
});
const s7 = both(function* (b) {
  const a = new Nawa(b, 15);
  const o = () => ent(b, 'onawa');
  yield* a.go(b.i ? 13 : 11.9);
  yield* a.until(() => o().ok[b.i] > 0, () => (a.me.on ? 'AB' : 'B'), 200);
  yield* a.until(() => o().ok[1 - b.i] > 0, 'B', 200);
  yield* a.until(() => o().ang > 0.7 && o().av > 0.032, () => 'B' + (o().av >= 0 ? 'R' : 'L'), 900);
  yield* b.react('BR');
  yield* a.until(() => a.me.on > 0, 'R', 400);
  yield* a.meet(46.5);
});
export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5, s6, s7];
