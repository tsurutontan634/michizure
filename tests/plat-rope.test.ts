// 縄: でたらめに動かしても、伸びすぎない・地形を突き抜けない・体が埋まらない
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad } from '../src/core/pad.ts';
import { isSolidCode, registerStage, tileAt } from '../src/plat/level.ts';
import type { Level, StageDef } from '../src/plat/level.ts';
import { getLevel } from '../src/plat/level.ts';
import { ropeLen } from '../src/plat/rules/rope.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { noise } from './plat-core.test.ts';

registerStage({
  id: 't-rope', ch: 2, name: 't', theme: 'keidai', music: 'keidai', rules: { rope: true },
  sections: [{ map: `
########################################
#......................................#
#......................................#
#.........p..............###...........#
#...............##...........p.........#
#...............##..........====.......#
#......###..............#..............#
#......###......p.......#........##....#
#...............................###....#
#....====.........##...................#
#.................##......######.......#
#..........#...............#####.......#
#..........#.......................p...#
#...##..............####...............#
#...##......====....####......##.......#
#........................#....##.......#
#..1.2...................#.............#
########################################` }],
} as StageDef);

const solidAt = (lv: Level, x: number, y: number): boolean => isSolidCode(tileAt(lv, Math.floor(x / 32), Math.floor(y / 32)));
/** 線分のうち、地形の内側を通っている長さ */
function inside(lv: Level, ax: number, ay: number, bx: number, by: number): number {
  const l = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(l / 2);
  let c = 0;
  for (let i = 1; i < n; i++) if (solidAt(lv, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) c++;
  return c * 2;
}

test('縄の不変条件(乱数で30万フレーム)', () => {
  const lv = getLevel('t-rope');
  let worst = 0;
  let through = 0;
  let frames = 0;
  let stretch = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const s = initPlat('t-rope', seed);
    const f = noise(seed * 31);
    let p: [number, number] = [0, 0];
    for (let n = 0; n < 6000; n++) {
      const w = f(n);
      stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
      p = w;
      frames++;
      const r = s.rope!;
      const over = ropeLen(r) - r.L;
      if (over > worst) worst = over;
      if (over > 24) stretch++;
      const pts = [r.a, ...r.wr.map((q) => [q.x, q.y] as [number, number]), r.b];
      let bad = 0;
      for (let i = 1; i < pts.length; i++) bad += inside(lv, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      if (bad > 10) through++;
      for (const h of s.h) {
        for (const [x, y] of [[h.x + 1, h.y + 1], [h.x + h.w - 1, h.y + 1], [h.x + 1, h.y + h.h - 1], [h.x + h.w - 1, h.y + h.h - 1]] as const)
          assert.ok(!solidAt(lv, x, y), `種${seed} ${n}フレーム目: 体が地形に埋まった (${x.toFixed(1)},${y.toFixed(1)})`);
        assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy));
      }
    }
  }
  console.log(`最大の伸び ${worst.toFixed(1)}px / 24px超 ${stretch} / 地形を通った ${through} フレーム / 全 ${frames}`);
  assert.ok(stretch / frames < 0.002, `伸びすぎ ${stretch}/${frames}`);
  assert.ok(through / frames < 0.002, `地形を突き抜けた ${through}/${frames}`);
});
