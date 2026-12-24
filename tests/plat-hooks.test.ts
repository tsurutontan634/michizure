// 章ごとの仕組みを差し込む口: 型の選び直し、片方にだけ固い部品、体の大きさ、入力の差し替え、移動の引き受け
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { hashState } from '../src/core/state.ts';
import { BTN } from '../src/core/types.ts';
import { isFree, setBody } from '../src/plat/hero.ts';
import { getLevel, registerStage } from '../src/plat/level.ts';
import type { StageDef } from '../src/plat/level.ts';
import { registerRule } from '../src/plat/reg.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import type { PlatState } from '../src/plat/state.ts';

const nofx = () => {};
const base = { ch: -1, name: 't', theme: 'keidai', music: 'keidai' };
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

registerStage({
  ...base, id: 'h-pat',
  sections: [{
    pats: 4,
    map: `
....................
....................
....................
..12....a...b.......
######....##########`,
    ents: { a: { t: 'brk', pos: [[0, 0], [1, 0], [0, -1], [2, -2]] }, b: { t: 'brk', pats: [1, 3] } },
  }],
} as StageDef);
test('型: 決まった候補から選び、やり直すたびに直前と違う型になる', () => {
  const seen = new Set<number>();
  for (let seed = 1; seed < 30; seed++) {
    const s = initPlat('h-pat', seed);
    const check = () => {
      const p = s.pat[0];
      seen.add(p);
      const [a, b] = [s.e.find((e) => e.ch0 === undefined && e.d === 0)!, s.e.find((e) => e.d === 1)!];
      assert.deepEqual([a.x / 32 - 8, a.y / 32 - 3], [[0, 0], [1, 0], [0, -1], [2, -2]][p]);
      assert.equal(b.off, [1, 3].includes(p) ? 0 : 1);
      assert.equal(b.solid, b.off ? 0 : 1);
      return p;
    };
    let last = check();
    for (let k = 0; k < 6; k++) {
      const d0 = s.deaths;
      run(s, () => [word('R'), 0], 400, (q) => void q);
      if (s.deaths === d0) break;
      const now = check();
      if (s.deaths === d0 + 1) assert.notEqual(now, last);
      last = now;
    }
  }
  assert.equal(seen.size, 4);
});

registerStage({
  ...base, id: 'h-only',
  sections: [{
    map: `
....................
....................
....................
..1..a....2..b......
####################`,
    ents: { a: { t: 'brk', only: 0 }, b: { t: 'brk', only: 0 } },
  }],
} as StageDef);
test('片方にだけ固い部品', () => {
  const s = run(initPlat('h-only', 1), () => [word('R'), word('R')], 120);
  assert.ok(s.h[0].x + s.h[0].w <= 5 * 32 + 0.02, 'ミチは止まる');
  assert.ok(s.h[1].x > 15 * 32, 'ヅレは通り抜ける');
});

registerStage({
  ...base, id: 'h-size',
  sections: [{
    map: `
#########...........
#########...........
####................
####1...............
####.......2........
####################`,
  }],
} as StageDef);
test('体の幅と高さを変えると、壁からずれて収まる。入らなければ変わらない', () => {
  const s = initPlat('h-size', 1);
  const lv = getLevel('h-size');
  run(s, () => [word('L'), 0], 60);
  assert.ok(Math.abs(s.h[0].x - 4 * 32) < 0.1);
  const foot = s.h[0].y + s.h[0].h;
  assert.ok(setBody(s, lv, 0, 56, 72));
  assert.equal(s.h[0].w, 56);
  assert.ok(isFree(s, lv, s.h[0], s.h[0]));
  assert.ok(Math.abs(s.h[0].y + s.h[0].h - foot) < 0.1, '足の高さは同じ');
  assert.ok(!setBody(s, lv, 0, 56, 150), '天井につかえるので伸びない');
  assert.equal(s.h[0].h, 72);
  assert.ok(setBody(s, lv, 0, 18, 22));
});

registerRule('t_mirror', { pad: (i, p) => (i === 0 ? { ...p, x: -p.x as -1 | 0 | 1 } : p) });
registerRule('t_fly', {
  move(i, h) {
    if (i !== 1) return false;
    h.y -= 1;
    h.on = 0;
    return true;
  },
  save: (i, why) => i === 1 && why === 'fall',
});
registerStage({ ...base, id: 'h-rule', rules: { t_mirror: true, t_fly: true }, sections: [{ map: `
....................
....................
....................
.....1....2.........
####################` }] } as StageDef);
test('入力の差し替え、移動の引き受け、身代わり', () => {
  const s = run(initPlat('h-rule', 1), () => [word('R'), 0], 30);
  assert.ok(s.h[0].x < 4 * 32, '右を押すと左へ行く');
  assert.ok(Math.abs(s.h[1].y - (4 * 32 - 34 - 30)) < 0.01, String(s.h[1].y));
  assert.equal(typeof hashState(s), 'number');
});

registerRule('hstop', {
  control(i, h, pad, k) {
    if (i === 0 && pad.pressed & BTN.C) k.stop(6);
    if (i === 1 && pad.pressed & BTN.C) k.kill(1, 'boom', 0);
    void h;
  },
});
registerStage({
  ...base, id: 'h-stop',
  sections: [{
    rules: { hstop: true },
    map: `
....................
....................
....................
..1.......2.........
####################`,
  }],
} as StageDef);
test('命中の一瞬停止: 盤面は止まり、その間に押したジャンプは動き出した瞬間に効く', () => {
  const s = initPlat('h-stop', 1);
  run(s, () => [word('R'), 0], 20);
  const x = s.h[0].x;
  run(s, () => [word('R') | word('C'), 0], 1);
  const x1 = s.h[0].x;
  assert.ok(x1 > x);
  run(s, (n) => [word('R') | (n >= 2 ? word('A') : 0), 0], 6);
  assert.equal(s.h[0].x, x1, '止まっている');
  assert.equal(s.h[0].on, 1);
  run(s, () => [word('R') | word('A'), 0], 1);
  assert.ok(s.h[0].vy < -5, '動き出した瞬間に跳ぶ');
});
test('だれのせいかを指定できる', () => {
  const s = initPlat('h-stop', 1);
  run(s, () => [0, word('C')], 1);
  assert.equal(s.dead?.who, 1);
  assert.deepEqual(s.st.blame, [1, 0], '相方のせいに数える');
});
