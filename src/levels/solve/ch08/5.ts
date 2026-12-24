// 8-5(化け猫ビリ)の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { T } from '../../../plat/consts.ts';
import type { Paw } from '../../../plat/ents/portal-boss.ts';
import { holeCol, iku, koeru, mine, passed, shot, steer, yours } from './util.ts';

const near = (a: number, b: number, d: number): boolean => Math.abs(a - b) < d;
const biri = (b: Bot): Ent => b.s.e.find((e) => e.t === 'po_biri' && e.sec === b.sec)!;

// ── 区画1 ── 関門の列は 15 33 51。w=壁を撃つ人
function* kanmon(b: Bot, x: number, wall: boolean): BotGen {
  const n = passed(b);
  if (wall) {
    yield* b.run(x - 2.4);
    yield* shot(b, 'R', 'l');
  } else {
    yield* b.run(x - 4.6);
    yield* b.go(x - 4.1, { tol: 0.35 });
    yield* shot(b, 'UR', 'c');
  }
  const ok = (h: ReturnType<typeof mine>, wl: boolean): boolean => !!h && (wl ? h.k === 'l' && near(h.p / T - b.ox, x, 0.6) : h.k === 'c' && near(holeCol(b, h), x + 4.5, 3));
  yield* b.until(() => ok(mine(b), wall) && ok(yours(b), !wall), '', 400, '2つの穴');
  yield* b.until(() => passed(b) > n, 'R', 300, '壁の穴へ');
}
function* roka(b: Bot): BotGen {
  yield* b.wait(b.i ? 0 : 14);
  yield* kanmon(b, 15, b.i === 0);
  yield* kanmon(b, 33, b.i === 1);
  yield* kanmon(b, 51, b.i === 0);
  yield* b.go(b.i ? 74.6 : 75.4);
}

// ── 区画2・3 ──
/** しっぽと揺れを跳びこえる */
function* yokeru(b: Bot): BotGen {
  const e = biri(b);
  const x = b.me.x + 13;
  const q = e.tail;
  if (b.ground && q && q.t > 45 && (x - q.x) * q.dir > 0 && Math.abs(x - q.x) < 130) yield* b.hold('A', 24);
  else if (b.ground && e.wave.some((w: { x: number; v: number }) => (x - w.x) * w.v > 0 && Math.abs(x - w.x) < 90)) yield* b.hold('A', 24);
  else yield 0;
}
/** 列 c へ。途中のしっぽは跳ぶ */
function* aruku(b: Bot, c: number, stop: () => boolean, tol = 0.3): BotGen {
  for (let t = 0; t < 400 && !stop(); t++) {
    const e = biri(b);
    const x = b.me.x + 13;
    // 通りすぎたしっぽは、もう気にしない
    const q = e.tail && (x - e.tail.x) * e.tail.dir > -T * 4 ? e.tail : null;
    const d = c - b.col;
    const key = Math.abs(d) < tol ? '' : d > 0 ? 'R' : 'L';
    const s = d > 0 ? 1 : -1;
    const hs = [mine(b), yours(b)].some((h) => h && h.k === 'f' && (holeCol(b, h) - b.col) * s > 0 && (holeCol(b, h) - b.col) * s < 1.7 && key);
    const mt = key && b.mate.on !== 0 && (b.mateCol - b.col) * s > 0 && (b.mateCol - b.col) * s < 1.3 && Math.abs(d) > 1;
    // しっぽが来る間は、立ち止まって跳ぶ
    if (q && q.t > 30 && (x - q.x) * q.dir > -50) yield* yokeru(b);
    else if (b.ground && (hs || mt)) yield* b.hold(key + 'A', 24);
    else if (!key && Math.abs(b.me.vx) < 0.3 && b.ground && !q) return;
    else yield* b.hold(key, 1);
  }
}
/** 影が止まったら、足元に穴を開けて跳んで逃げる */
function* otori(b: Bot, p: () => Paw | undefined, fire: boolean): BotGen {
  for (let t = 0; t < 300 && p() && p()!.st < 2; t++) {
    // 相方の影が止まった所に立っていたら、外へ出る
    const o = (biri(b).paw as Paw[]).find((q) => q !== p() && q.st >= 2 && q.st < 4 && Math.abs(q.x / T - b.ox - b.col) < 1.7);
    yield* b.hold(o ? (b.col > o.x / T - b.ox && b.col < 26 ? 'R' : 'L') : '', 1);
  }
  if (!p() || p()!.st !== 2) return;
  yield* b.react();
  if (fire) yield* b.tap('C', 'D');
  const away = b.col > 15 ? (b.mateCol < b.col ? 'R' : 'L') : b.mateCol > b.col ? 'L' : 'R';
  // 影の端に立っているなら、近い方へ抜ける
  const off = b.col - (p()!.x / T - b.ox);
  const dir = b.col > 26.5 ? 'L' : b.col < 5.5 ? 'R' : Math.abs(off) > 0.4 ? (off > 0 ? 'R' : 'L') : away;
  const n = passed(b);
  yield* b.hold(dir + 'A', 22);
  // 相方の穴へ落ちて天井から出てしまったら、袖を広げて横へ抜ける
  for (let t = 0; t < 300 && !b.ground; t++) yield* b.hold(dir + (passed(b) > n && b.me.vy > 0 ? 'B' : ''), 1);
}
function* te(b: Bot): BotGen {
  const e = biri(b);
  const wins = [9.5, 15.5, 21.5];
  yield* aruku(b, b.i ? 18 : 12, () => false);
  while (!e.done && e.st !== 'end') {
    if (e.st === 'wait' || e.st === 'rest') {
      yield* yokeru(b);
      continue;
    }
    const w = wins[e.win];
    const n = e.n;
    const both = b.lv.ents[e.d].mode === 'both';
    const over = (): boolean => e.n !== n || e.st === 'end' || e.st === 'rest';
    if (!both) {
      if (e.tgt === b.i) {
        yield* aruku(b, w > 18 ? w - 3.4 : w + 3.4, () => over());
        yield* b.until(() => over() || e.paw.length > 0, '', 300);
        yield* otori(b, () => e.paw[0], true);
      } else {
        yield* b.react();
        yield* aruku(b, w, over, 0.5);
        if (!over()) yield* shot(b, 'U', 'c');
        yield* aruku(b, w > 18 ? w + 2.6 : w - 2.6, over);
      }
    } else {
      // 2人とも、窓の左右で待つ。金の手に狙われた人が囮
      yield* aruku(b, w + (b.i ? 3.2 : -3.2), () => over() || e.paw.length > 0);
      while (!over() && !e.paw.length) yield* yokeru(b);
      if (over()) continue;
      const me = (): Paw | undefined => (e.paw as Paw[]).find((q) => q.who === b.i);
      if (me()?.gold) yield* otori(b, me, true);
      else {
        yield* b.react();
        yield* aruku(b, w, over, 0.5);
        if (!over()) yield* shot(b, 'U', 'c');
        yield* otori(b, me, false);
      }
    }
    for (let t = 0; t < 600 && !over(); t++) yield* yokeru(b);
  }
  yield* iku(b, b.i ? 34.05 : 33);
}
// ── 区画4 ──
function* kane(b: Bot): BotGen {
  const e = biri(b);
  const pos: [number, string, 'r' | 'c' | 'l'][] = [[9.4, 'UL', 'r'], [16, 'U', 'c'], [21.8, 'UR', 'l']];
  yield* iku(b, b.i ? 12 : 17.5);
  const bells = b.s.e.filter((q) => q.t === 'po_kane' && q.sec === b.sec).sort((p, q) => p.x - q.x);
  while (!e.done && e.st !== 'end') {
    if (e.st === 'stuck' || e.st === 'dive') {
      yield* yokeru(b);
      continue;
    }
    const j = bells.findIndex((q) => !q.st);
    if (j < 0) break;
    const n = e.n;
    const over = (): boolean => e.n !== n || e.st === 'end';
    if ((e.n & 1) === b.i) {
      yield* aruku(b, [17, 7.5, 13][j], () => over() || e.st === 'lock');
      yield* b.until(() => over() || e.st === 'lock', '', 500);
      if (!over()) {
        yield* b.react();
        yield* b.tap('C', 'D');
        const dir = j === 0 ? 'R' : 'L';
        yield* b.hold(dir + 'A', 22);
        yield* b.until(() => b.ground, dir, 100);
        yield* aruku(b, b.col + (dir === 'R' ? 2 : -2), over);
      }
    } else {
      yield* b.react();
      const [c, key, k] = pos[j];
      yield* aruku(b, c, over, 0.2);
      if (!over()) yield* shot(b, key, k);
    }
    for (let t = 0; t < 600 && !over(); t++) yield* yokeru(b);
    for (let t = 0; t < 300 && e.st === 'stuck'; t++) yield 0;
  }
  yield* iku(b, b.i ? 34.05 : 33);
}
// ── 区画5 ──
/** ミチ=囮と床の穴、ヅレ=天井の穴とボタンと左の壁 */
function* mawasu(b: Bot): BotGen {
  const e = biri(b);
  const nyan = () => b.s.e.find((q) => q.t === 'po_nyan' && !q.gone);
  if (b.i === 0) {
    while (!e.done) {
      if (e.st === 'chase' || e.st === 'lock') {
        const n = e.n;
        if (e.tgt === 0) {
          yield* koeru(b, 4.4);
          yield* b.until(() => e.st === 'lock' || e.n !== n, '', 300);
          yield* b.react();
          yield* b.tap('C', 'D');
          yield* b.hold('LA', 20);
          yield* b.go(1.5);
        } else yield* b.go(1.5);
        yield* b.until(() => e.n !== n || e.done, '', 300);
      } else yield 0;
    }
  } else {
    yield* b.go(6.4);
    yield* shot(b, 'U', 'c');
    yield* koeru(b, 8.6);
    while (!e.done) {
      const q = nyan();
      if ((e.st === 'chase' || e.st === 'lock') && e.tgt === 1) {
        const n = e.n;
        yield* b.go(6.8);
        yield* b.until(() => e.st === 'lock' || e.n !== n, '', 300);
        yield* b.hold('RA', 14);
        yield* b.go(8.6);
        yield* b.until(() => e.n !== n, '', 300);
      } else if (q && q.loops >= 3 && mine(b)?.k === 'c') {
        yield* b.react();
        yield* shot(b, 'UL', 'r');
      } else if (!q && mine(b)?.k !== 'c' && !e.done && e.st === 'wait') {
        yield* b.go(6.4);
        yield* shot(b, 'U', 'c');
        yield* b.go(8.6);
      } else yield 0;
    }
  }
  // 後半: 今度は2人で回る
  yield* b.wait(60);
  if (b.i === 0) {
    yield* b.go(3.4);
    yield* b.until(() => yours(b)?.k === 'c', '', 900, '天井の穴');
    yield* b.go(3.6);
    yield* shot(b, 'D', 'f');
  } else {
    yield* koeru(b, 6);
    yield* shot(b, 'U', 'c');
    yield* b.until(() => yours(b)?.k === 'f', '', 900, '床の穴');
    yield* b.until(() => passed(b, 0) > 0 && b.mate.on === 0, '', 900);
    yield* b.until(() => !b.ground, 'LA', 200);
  }
  const n = passed(b);
  for (let t = 0; t < 1200 && b.col < 12; t++) {
    const f = [mine(b), yours(b)].find((h) => h?.k === 'f');
    const go = b.i === 1 && passed(b) > n + 1 && b.mate.vy > 12 && b.me.vy > 12 && mine(b)?.k === 'c' && b.row > 4.6 && b.row < 8.6;
    yield* b.hold(go ? 'LC' : f ? steer(b, holeCol(b, f), 3) : '', go ? 2 : 1);
  }
  yield* b.until(() => b.ground && b.col > 20, 'R', 500, '外へ');
  yield* b.go(b.i ? 42.6 : 43.6);
}

export const SOLVE: SecSolve[] = [
  { m: roka, z: roka },
  { m: te, z: te },
  { m: te, z: te },
  { m: kane, z: kane },
  { m: mawasu, z: mawasu },
];
