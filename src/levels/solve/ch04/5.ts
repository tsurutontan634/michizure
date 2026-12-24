// 4-5 の自動操作。計量 → 一番 → 二番 → 胃の中
import type { BotGen, SecSolve } from '../../../plat/bot.ts';
import { word } from '../../../core/pad.ts';
import { fling, fly, pick } from './grab.ts';
import { Omo } from './lib.ts';

const CARDS = [[1, -1], [0, 0], [-1, 1], [1, -1], [0, 0], [-1, 1], [1, -1], [0, 0]];
/** 片づいた後で、真上へ投げて具を取る */
function* gu(a: Omo, i: 0 | 1, x: number, e0 = 0, e1 = 0): BotGen {
  if (i) {
    if (e1) yield* a.leap(e1, x + 2);
    yield* a.until(() => a.mate.size > 0);
    yield* fly(a, x + 1.5);
  } else {
    if (e0) yield* a.leap(e0, x);
    else yield* a.go(x);
    yield* a.until(() => Math.abs(a.qx - a.x) < 5 && a.mate.on > 0);
    yield* a.be(1);
    yield* pick(a);
    yield* a.go(x);
    yield* fling(a, 'U');
    yield* a.until(() => a.mate.on > 0);
  }
}
/** 計量。札を見て、足りないほうが もらう */
function* keiryo(a: Omo, i: 0 | 1): BotGen {
  const x = i ? 14.5 : 5.5;
  if (i) {
    yield* a.leap(4, 5.5);
    yield* a.leap(7, 9.5);
    yield* a.leap(13, 14.5);
  } else {
    yield* a.until(() => a.qx > 9);
    yield* a.leap(4, 5.5);
  }
  const g = () => a.ent('sz_gyoji');
  while (!g().st) {
    if (a.h < -0.5) return;
    if (g().ph === 2) {
      const want = CARDS[g().n][i];
      yield* a.b.react();
      if (a.me.size < want) yield* a.be(want);
    }
    yield word(...(Math.abs(x - a.x) > 0.3 ? a.key(x) : ''));
  }
}
/** 一番・二番。片方が でか の盾、もう片方が ちび のえさ */
function* torikumi(a: Omo, i: 0 | 1): BotGen {
  const o = () => a.ent('sz_ozeki');
  const s = a.b.s;
  const ban = o().R > 4 ? 2 : 1;
  const cx = () => (o().cx / 32) - a.b.ox - a.l;
  const bait = () => (ban > 1 && (s.x.szAte ?? -1) !== 1 ? 1 : 0) === i;
  if (a.x < 8) yield* a.leap(4, 9.5);
  while (!o().st) {
    const e = o();
    const R = e.R / 2;
    const c = cx();
    if (e.belly === i) {
      yield* a.be(1);
      yield word();
      continue;
    }
    // 波は跳ぶ(でか は平気)
    const wave = s.e.find((q) => q.t === 'sz_nami' && !q.gone && Math.abs(q.x + 16 - a.me.x - a.me.w / 2) < 125 && (q.x + 16 - a.me.x - a.me.w / 2) * q.dir < 0);
    if (wave && a.me.on && !a.big) {
      yield* a.hop(a.x, 30);
      continue;
    }
    if (e.act === 'nosi') {
      if (a.me.size < 0) yield* a.be(0);
      const sx = c;
      const d = a.x < sx ? -1 : 1;
      const to = sx + d * 5 > 8.6 && sx + d * 5 < 32.4 ? sx + d * 5 : sx - d * 5;
      yield word(...(e.tm < 50 ? a.key(to) : ''));
      continue;
    }
    if (e.act === 'mogu' && e.belly >= 0) {
      // 外の人。跳ね歩きの着地から離れる
      let to = a.x < c ? 13 : 28;
      if (ban > 1) {
        const land = c + (e.dir * Math.max(0, e.tm - 30) * 1.5) / 32;
        const d = a.x < land ? -1 : 1;
        to = land + d * 5 > 8.6 && land + d * 5 < 32.4 ? land + d * 5 : land - d * 5;
      }
      yield word(...a.key(to));
      continue;
    }
    // 盾は近く、えさは遠く。今いる側に立つ
    const me = bait() ? 4.8 : 3;
    const d = a.x < c ? -1 : 1;
    const to = c + d * (R + me);
    if (bait()) {
      // 盾の うしろへ回る
      if (a.me.on && !a.mate.gone && a.mate.on && (a.qx - c) * d > (a.x - c) * d - 0.5 && (a.qx - c) * d < R + 5.5 && e.act !== 'hari' && e.act !== 'sui') {
        yield* a.hop(a.qx + d * 2);
        continue;
      }
      if (e.act === 'sui' && e.tm < 235 && a.tiny && a.me.on && (a.qx - c) * d > 0 && (a.x - a.qx) * d > 0 && (a.x - a.qx) * d < 2.4) {
        yield* a.b.react();
        yield* a.until(() => !a.me.on, () => a.key(c) + 'A', 20);
        yield* a.until(() => a.me.on > 0 || a.me.gone > 0, () => a.key(c) + 'A', 120);
        continue;
      }
      yield word(...a.key(e.act === 'sui' && e.tm < 240 && a.tiny ? c : to));
      continue;
    }
    if (a.me.size < 1 && a.mate.size > -1 && !a.mate.gone) yield* a.be(1);
    const te = e.act === 'hari' || s.e.some((q) => q.t === 'sz_tegata' && !q.gone);
    if (te && (c - a.x) * a.me.face < 0) yield word(d > 0 ? 'L' : 'R');
    else yield word(...(te ? (a.mate.on || (e.act === 'hari' ? e.tm < 12 : true) ? 'B' : '') : a.key(to)));
  }
}
function* tsubo(a: Omo, i: 0 | 1): BotGen {
  const e = () => a.ent('sz_ibuk');
  if (a.h > -5) yield* a.until(() => a.me.gone > 0, 'R', 900);
  yield* a.until(() => !a.me.gone && a.me.on > 0);
  const wall = i ? 'R' : 'L';
  while (!e().st) {
    if (a.tiny) yield* a.be(0);
    const n = e().n;
    yield* a.until(() => e().st > 0 || (Math.abs(a.x - a.qx) * 32 > 496 - 2 * e().in && a.me.size === 0 && a.mate.size === 0), wall, 300);
    if (e().st) break;
    if (a.me.size || a.mate.size) continue;
    yield* a.tap('B', wall);
    yield* a.until(() => e().n > n || e().st > 0, wall, 40);
  }
}

function* solve1(i: 0 | 1, a: Omo): BotGen {
  yield* keiryo(a, i);
  yield* a.be(0);
  yield* gu(a, i, 9.5, 7, 13);
  yield* a.be(0);
  yield* a.until(() => a.me.size === 0);
  if (!i) yield* a.leap(13, 14.5);
  else yield* a.leap(13, 15);
  yield* a.leap(16, 18);
  yield* a.meet(24.5);
}
function* ban(i: 0 | 1, a: Omo): BotGen {
  if (a.x < 4) yield* a.idle(i ? 2.9 : 2, () => a.b.s.sec === a.b.sec);
  yield* torikumi(a, i);
  yield* a.until(() => a.me.on > 0);
  yield* a.be(0);
  yield* a.go(30);
  yield* a.leap(33, 38);
  yield* a.meet(44.5);
}
function* last(i: 0 | 1, a: Omo): BotGen {
  yield* tsubo(a, i);
  yield* a.be(0);
  if (i) yield* a.go(19.5);
  yield* gu(a, i, 17.5);
  yield* a.be(0);
  yield* a.go(28);
  yield* a.meet(30.5);
}
export const SOLVE: SecSolve[] = ([[solve1, 1], [ban, 0], [ban, 0], [last, 0]] as const).map(([f, l]) => ({
  m: (b) => f(0, new Omo(b, 15, l)),
  z: (b) => f(1, new Omo(b, 15, l)),
}));
