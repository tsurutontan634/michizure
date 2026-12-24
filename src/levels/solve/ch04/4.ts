// 4-4 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { fling, fly, pick, tower } from './grab.ts';
import type { Shelf } from './grab.ts';
import { Omo } from './lib.ts';

/** ① 皿が壁を抜けるたびに、重さを入れ替える。前=ヅレ 後ろ=ミチ */
const s1: SecSolve = {
  *z(b) {
    const a = new Omo(b, 69, 1);
    const p = () => a.ex(b.s.e.filter((e) => e.t === 'sz_ita')[1]);
    yield* a.wait(4);
    // 前の皿のまん中で、皿と一緒に運ばれる
    yield* a.until(() => a.x > 22.4, () => (Math.abs(a.x - p()) < 0.4 ? '' : a.key(p())));
    if (!(b.s.gu & 1)) {
      let up = false;
      for (let n = 0; n < 200 && !(up && a.me.on); n++) {
        if (!a.me.on) up = true;
        yield* a.k((n < 60 ? 'A' : '') + (b.s.gu & 1 || a.me.vy > 1 ? a.key(p()) : a.key(23.5)));
      }
      yield* a.until(() => Math.abs(a.x - p()) < 0.4, () => (a.x < p() ? 'R' : 'L'), 60);
    }
    yield* a.until(() => a.x > 30.6);
    yield* a.be(1);
    yield* a.until(() => a.x > 56.8);
    yield* a.be(0);
    yield* a.until(() => a.x > 78);
    yield* a.meet(93.5);
  },
  *m(b) {
    const a = new Omo(b, 69, 1);
    yield* a.go(6.4);
    yield* a.until(() => a.qx > 16.6 && a.mate.on > 0);
    const p = () => a.ex(b.s.e.filter((e) => e.t === 'sz_ita')[0]);
    yield* a.until(() => a.qx > 19.5 && Math.abs(a.x - p()) < 0.5, () => (Math.abs(a.x - p()) < 0.4 ? '' : a.key(p())));
    yield* a.until(() => a.qx > 17.8 && a.mate.on > 0);
    yield* a.be(1);
    yield* a.until(() => a.qx > 46.4);
    yield* a.be(1);
    yield* a.until(() => a.x > 74 && a.qx > 78);
    while (a.h < 4.9) yield* a.hop(80);
    yield* a.meet(93.5);
  },
};

const bane = (a: Omo, big = 0) => a.ents('sz_bane').sort((p, q) => p.x - q.x)[big];
/** 溜めバネに乗り、太って縮め、取ってもらって飛ぶ。ok=取ってよい時を相方が見る */
function* ride(a: Omo, x: number, n: number, to: number, land: () => boolean): BotGen {
  while (a.h > a.ey(bane(a, n)) - 1 && !land()) {
    yield* a.go(x + (x < a.x ? 1.4 : -1.4));
    yield* a.hop(x);
    yield* a.until(() => a.me.on === 2 || Math.abs(a.x - x) > 1, '', 10);
    if (a.me.on !== 2) continue;
    yield* a.be(1);
    yield* a.until(() => a.me.vy < -4 || a.me.on !== 2, '', 2000);
    yield* a.b.react();
    // 崖の上へ出るまでは、壁に顔をつけたまま昇る
    yield* a.until(() => a.me.on > 0 && a.me.vy >= 0 && a.me.air === 0, () => a.key(to), 200);
  }
}
/** バネが縮みきり、ok になったら、相方から取る */
function* shoot(a: Omo, n: number, ok: () => boolean = () => true): BotGen {
  const x = a.x;
  yield* a.idle(x, () => a.mate.size > 0 && bane(a, n).c >= 30 && ok());
  yield* a.b.react();
  yield* a.tap('C');
  yield* a.until(() => a.me.size === 0, '', 40);
}
const s2: SecSolve = {
  *z(b) {
    const a = new Omo(b, 64);
    const up = () => a.h > 7.9;
    yield* ride(a, 6, 0, 12.5, up);
    yield* a.go(15);
    yield* shoot(a, 0);
    yield* a.until(() => a.qh > 7.9 && a.mate.on > 0);
    yield* tana(a);
    yield* shoot(a, 1, () => rack(a));
    yield* a.meet(46.5);
  },
  *m(b) {
    const a = new Omo(b, 64);
    yield* a.go(3);
    yield* shoot(a, 0);
    yield* a.until(() => a.qh > 7.9 && a.mate.on > 0);
    yield* ride(a, 6, 0, 12.5, () => a.h > 7.9);
    yield* a.go(19);
    yield* shoot(a, 1, () => rack(a));
    yield* a.until(() => a.qh > 15.9 && a.qx > 38);
    yield* tana(a);
    yield* a.meet(46.5);
  },
};
/** 動く棚が、左へ戻ってきた所 */
const rack = (a: Omo): boolean => {
  const e = a.ent('mover');
  const x = a.ex(e);
  return (e.dx < 0 && x < 30 && x > 25.5) || (e.dx > 0 && x < 24.6);
};
function* tana(a: Omo): BotGen {
  const p = () => a.ex(a.ent('mover'));
  while (a.h < 15.9) {
    yield* a.go(21.6);
    yield* a.hop(23);
    if (a.me.on !== 2) continue;
    yield* a.be(1);
    yield* a.until(() => a.me.vy < -4, '', 3000);
    yield* a.b.react();
    yield* a.until(() => a.me.on > 0 && a.me.vy >= 0 && a.me.air === 0, () => a.key(Math.max(p(), 23)), 200);
  }
  yield* a.until(() => a.ent('mover').dx > 0 && p() > 31.8, () => a.key(p() + 0.8), 900);
  for (; a.x < 37.8; ) yield* a.leap(p() + 2, 40.4);
}

/** 2人とも なみ にそろえる */
function* nami(a: Omo): BotGen {
  yield* a.be(0);
  yield* a.until(() => a.me.size === 0);
}
/** 空中太り。y=崖の高さ */
function* futoru(a: Omo): BotGen {
  yield* nami(a);
  yield* a.until(() => a.qx > 13.5 && a.mate.on > 0 && Math.abs(a.mate.vx) < 0.3);
  yield* a.go(4);
  yield* a.b.react();
  yield* a.until(() => a.edge(1) * 32 >= 6 * 32 - 7, 'R', 200);
  let t = 0;
  yield* a.until(() => t > 4 && a.me.on > 0, () => (a.me.on ? 'R' : a.key(11.5)) + (t < 40 ? 'A' : '') + (++t > 12 && t < 16 ? 'C' : ''), 200);
}
/** 右端で待ち、打ち上げられて棚 y へ。具があれば、まっすぐ上がってから右へ */
function* uchi(a: Omo, y: number, gu = 0): BotGen {
  yield* nami(a);
  yield* a.go(4);
  yield* a.leap(6, 11);
  yield* a.go(14.5);
  yield* a.until(() => a.me.vy < -6, '', 3000);
  yield* a.b.react();
  if (gu) yield* a.until(() => (a.b.s.gu & gu) > 0 || a.me.vy > 2, () => a.key(14.5));
  yield* a.until(() => a.me.on > 0 && a.h > y - 0.1, () => a.key(17.1), 300);
}
/** 棚の上から、漬物石を落とす */
function* ishi(a: Omo, y: number): BotGen {
  yield* a.go(17);
  yield* a.b.react();
  for (let n = 0; n < 8 && a.x < 20.5; n++) yield* a.hop(21.6);
  yield* a.be(1);
  yield* a.until(() => a.mate.on > 0);
  yield* a.until(() => a.ey(a.ent('sz_tsuke')) < y - 1, () => (a.x > 16.6 ? 'L' : ''), 900);
  yield* a.go(18);
}
function* nokoru(a: Omo, y: number): BotGen {
  yield* a.until(() => a.tiny);
  yield* a.go(11.5);
  yield* a.until(() => a.me.vy < -6, '', 3000);
  yield* a.b.react();
  yield* a.until(() => a.me.on > 0 && a.h > y - 0.1, () => a.key(17.2), 300);
}
const s3: SecSolve = {
  *m(b) {
    const a = new Omo(b, 54);
    yield* futoru(a);
    yield* nokoru(a, 12);
    yield* a.meet(30.5);
  },
  *z(b) {
    const a = new Omo(b, 54);
    yield* uchi(a, 12, 2);
    yield* ishi(a, 12);
    yield* a.until(() => a.qh > 11.9 && a.mate.on > 0);
    yield* a.meet(30.5);
  },
};

/** ④ [始まり, 終わり, 下の体格, 上の体格] */
const LANE: [number, number, number, number][] = [[16, 19, -1, 1], [28, 31, 1, -1], [37, 41, 0, 0], [50, 53, 1, -1], [60, 63, -1, 1], [68, 74, 0, 0]];
const lane = (up: 0 | 1) => function* (b: Bot): BotGen {
  const a = new Omo(b, 42);
  yield* nami(a);
  if (up) {
    yield* a.go(5);
    yield* a.climb(6, 7.4, 3);
    yield* a.climb(9, 9.7, 5);
  } else yield* a.idle(3, () => a.qh > 4.9);
  yield* a.go(9.6);
  yield* a.until(() => a.ent('door').o > 0.95);
  let done = 9;
  for (const q of LANE) {
    const [x0, x1] = q;
    const need = q[2 + up];
    // 相方も前の障害を抜けてから、体格を渡し合う
    const stop = x0 - 1.4;
    yield* a.until(() => a.qx > done + 0.9, () => a.key(stop));
    if (need > a.me.size) yield* a.be(need, '');
    yield* a.until(() => a.me.size === need, () => a.key(stop));
    if (need === 0 && x0 === 37) yield* a.leap(x0, x1 + 1.2);
    else yield* a.until(() => a.x > x1 + 1, 'R');
    done = x1;
  }
  yield* a.meet(94.5);
};
const s4: SecSolve = { m: lane(0), z: lane(1) };

const NABE: Shelf[] = [[8, 9, 1], [15, 10, -1]];
const s5: SecSolve = {
  *z(b) {
    const a = new Omo(b, 42);
    yield* ride(a, 13, 0, 7.8, () => a.h > 7.9);
    yield* a.go(3);
    yield* shoot(a, 0);
    yield* a.until(() => a.qh > 7.9 && a.mate.on > 0);
    yield* tower(42, false, NABE, (q) => q.meet(20.5))(b);
  },
  *m(b) {
    const a = new Omo(b, 42);
    yield* a.go(4);
    yield* shoot(a, 0);
    yield* a.until(() => a.qh > 7.9 && a.mate.on > 0);
    yield* ride(a, 13, 0, 7.8, () => a.h > 7.9);
    yield* tower(42, true, NABE, (q) => q.meet(20.5))(b);
  },
};
const s6: SecSolve = {
  *z(b) {
    const a = new Omo(b, 27);
    yield* uchi(a, 6);
    yield* ishi(a, 6);
    yield* a.until(() => a.qh > 5.9 && a.mate.on > 0);
    // 具: 相方を真上へ投げて、右上の棚へ
    if (!(b.s.gu & 4)) {
      yield* pick(a);
      yield* a.go(25.6);
      yield* fling(a, 'U');
      yield* a.until(() => (b.s.gu & 4) > 0 && a.qh < 6.1 && a.mate.on > 0);
    }
    // 大バネ: 太って縮め、頭に相方が乗ったら、取ってもらう
    yield* a.until(() => a.me.size === 0);
    yield* a.go(22);
    yield* a.hop(24);
    yield* a.be(1);
    yield* a.until(() => a.me.vy < -6, '', 3000);
    yield* a.until(() => a.me.on === 1 && a.h > 16.5, '', 300);
    yield* a.meet(24.5);
  },
  *m(b) {
    const a = new Omo(b, 27);
    yield* futoru(a);
    yield* nokoru(a, 6);
    if (!(b.s.gu & 4)) {
      yield* fly(a, 26.8, 13);
      yield* a.go(27.4);
      yield* a.go(21);
    } else yield* a.go(21);
    yield* a.be(0);
    yield* a.until(() => a.tiny && bane(a, 0).c > 0);
    yield* a.hop(24);
    yield* a.until(() => bane(a, 0).c >= 30 && a.me.on === 3);
    yield* a.b.react();
    yield* a.tap('C');
    yield* a.until(() => a.me.on === 1 && a.h > 16.5, '', 400);
    yield* a.meet(24.5);
  },
};
export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5, s6];
