// アクションの土台: 跳ぶ高さ、二段跳び、押す、ふんばる、道連れ、決定論
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { registerStage } from '../src/plat/level.ts';
import type { StageDef } from '../src/plat/level.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import type { PlatState } from '../src/plat/state.ts';

const nofx = () => {};
const base = { ch: 0, name: 't', theme: 'keidai', music: 'keidai' };
const FLAT = `
..............................
..............................
..............................
..............................
..............................
..............................
..............................
..............................
..1.2.........................
##############################
##############################`;
registerStage({ ...base, id: 't-flat', sections: [{ map: FLAT }] } as StageDef);

type W = [number, number];
function run(s: PlatState, f: (n: number, s: PlatState) => W, n: number, each?: (s: PlatState, n: number) => void): PlatState {
  let p: W = [0, 0];
  for (let k = 0; k < n; k++) {
    const w = f(k, s);
    stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], nofx);
    p = w;
    each?.(s, k);
  }
  return s;
}
/** ふらふら動く2人の入力(種つき) */
export function noise(seed: number): (n: number) => W {
  let r = seed >>> 0;
  const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
  const cur: W = [0, 0];
  const left = [0, 0];
  return () => {
    for (let i = 0; i < 2; i++)
      if (left[i]-- <= 0) {
        left[i] = 3 + Math.floor(rnd() * 28);
        const keys: string[] = [];
        const q = rnd();
        if (q < 0.42) keys.push('R');
        else if (q < 0.78) keys.push('L');
        if (rnd() < 0.5) keys.push('A');
        if (rnd() < 0.3) keys.push('B');
        if (rnd() < 0.25) keys.push('C');
        if (rnd() < 0.12) keys.push('D');
        if (rnd() < 0.08) keys.push('U');
        cur[i as 0 | 1] = word(...keys);
      }
    return [cur[0], cur[1]];
  };
}

test('ジャンプは3.1〜3.4タイル、小ジャンプは2タイル未満', () => {
  const top = (hold: number) => {
    let y0 = 0;
    let m = 1e9;
    run(initPlat('t-flat', 1), (n) => [n >= 20 && n < 20 + hold ? word('A') : 0, 0], 90, (s, n) => {
      if (n === 19) y0 = s.h[0].y;
      if (n > 19) m = Math.min(m, s.h[0].y);
    });
    return (y0 - m) / 32;
  };
  assert.ok(top(40) > 3.1 && top(40) < 3.4, String(top(40)));
  assert.ok(top(3) < 2, String(top(3)));
});

test('相方の頭から頂点で跳べば6タイル以上。猶予は15フレーム以上ある', () => {
  let good = 0;
  for (let d = 0; d < 45; d++) {
    const s = initPlat('t-flat', 1);
    run(s, () => [0, 0], 20);
    s.h[1].x = s.h[0].x;
    s.h[1].y = s.h[0].y - s.h[1].h;
    s.h[1].on = 3;
    const foot = s.h[0].y + s.h[0].h;
    let m = 1e9;
    run(s, (n) => [n < 40 ? word('A') : 0, n >= d && n < d + 40 ? word('A') : 0], 140, (q) => {
      m = Math.min(m, q.h[1].y + q.h[1].h);
    });
    if ((foot - m) / 32 >= 6) good++;
  }
  assert.ok(good >= 15, `6タイル以上になるタイミングは ${good} フレーム`);
});

test('相方を押せる。ふんばっている相方は動かない', () => {
  const a = run(initPlat('t-flat', 1), (n) => [n < 20 ? 0 : word('R'), 0], 120);
  assert.ok(a.h[1].x > 180, String(a.h[1].x));
  const b = run(initPlat('t-flat', 1), (n) => [n < 20 ? 0 : word('R'), n < 10 ? 0 : word('B')], 120);
  assert.ok(Math.abs(b.h[1].x - 131) < 0.5, String(b.h[1].x));
  assert.ok(b.h[0].x + b.h[0].w <= b.h[1].x + 0.02, '重なっていない');
});

registerStage({
  ...base, id: 't-pit',
  sections: [{ map: `
......................
......................
......................
..1.2.................
#######....###########
#######....###########` }, { map: `
......................
......................
......................
..C...................
#######....###########
#######....###########` }],
} as StageDef);
test('片方が落ちると2人とも最後の灯籠からやり直す。落ちた側のせいになる', () => {
  let died = -1;
  let back = -1;
  const s = run(initPlat('t-pit', 1), (n) => [0, n > 5 && n < 60 ? word('R') : 0], 260, (q, n) => {
    if (q.dead && died < 0) died = n;
    if (!q.dead && died >= 0 && back < 0) back = n;
  });
  assert.ok(died > 0, '落ちる');
  assert.ok(back - died < 70, `${back - died} フレームで復活`);
  assert.equal(s.deaths, 1);
  assert.deepEqual(s.st.blame, [0, 1]);
  assert.ok(Math.abs(s.h[0].x - (2.5 * 32 - 13)) < 1);
});

registerStage({
  ...base, id: 't-many',
  sections: [{ map: `
................................................
................................................
...........*..............s.....................
.............................................d..
.......m...........====.........l...............
......................................p.........
................................................
....c.........w.............f...................
..1.2.....B......k..........................u...
########..######^^####xx####iiii))))####YY######
########..######..##########iiii))))############
########~~######..####################..########`,
    ents: {
      m: { t: 'mover', w: 3, path: [[8, 0], [8, 3]], spd: 1.6 }, s: { t: 'saw', path: [[6, 0]], spd: 2 }, d: { t: 'dart', dir: 'L', every: 70 },
      l: { t: 'laser', dir: 'D', onT: 40, offT: 50 }, p: { t: 'press', w: 2, h: 2, drop: 1 }, w: { t: 'walker' }, f: { t: 'flyer', path: [[5, -2]] }, B: { t: 'box' }, k: { t: 'key' }, u: { t: 'btn', ch: 1 },
      c: { t: 'fall', w: 2 },
    } }],
} as StageDef);
test('部品だらけの盤面で、途中から計算し直しても同じ結果になる(ロールバック)', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const f = noise(seed);
    const words = Array.from({ length: 1500 }, (_, n) => f(n));
    const a = initPlat('t-many', seed);
    let snap: PlatState | null = null;
    let sp: W = [0, 0];
    let p: W = [0, 0];
    words.forEach((w, n) => {
      if (n === 700) {
        snap = JSON.parse(JSON.stringify(a)); // 送って直したときと同じ形
        sp = p;
      }
      stepPlat(a, [makePad(w[0], p[0]), makePad(w[1], p[1])], nofx);
      p = w;
    });
    const b = snap!;
    words.slice(700).forEach((w) => {
      stepPlat(b, [makePad(w[0], sp[0]), makePad(w[1], sp[1])], nofx);
      sp = w;
    });
    assert.equal(hashState(a), hashState(b), `種 ${seed}`);
    assert.equal(hashState(clone(a)), hashState(a));
  }
});
