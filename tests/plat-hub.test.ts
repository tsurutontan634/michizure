// 境内の遊び道具
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { T } from '../src/plat/consts.ts';
import { getLevel } from '../src/plat/level.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import type { PlatState } from '../src/plat/state.ts';
import '../src/levels/hub.ts';

let prev = [0, 0];
function run(s: PlatState, n: number, a = 0, b = 0, log?: string[]): void {
  for (let i = 0; i < n; i++) {
    stepPlat(s, [makePad(a, prev[0]), makePad(b, prev[1])], (name) => log?.push(name));
    prev = [a, b];
  }
}
const put = (s: PlatState, i: 0 | 1, x: number, up: number) => {
  s.h[i].x = x * T;
  s.h[i].y = (14 - up) * T - s.h[i].h;
};

test('賽銭箱の上で2人そろって跳ぶと、おみくじが出る。ひとりでは出ない', () => {
  const s = initPlat('hub', 5);
  const box = s.e.find((e) => e.t === 'saisen')!;
  put(s, 0, 27.05, 1.2);
  put(s, 1, 28.05, 1.2);
  run(s, 30);
  assert.equal(s.h[0].on, 2);
  run(s, 4, BTN.A, 0);
  run(s, 70);
  assert.equal(box.kuji, -1);
  const log: string[] = [];
  run(s, 4, BTN.A, 0, log);
  run(s, 16, 0, 0, log);
  run(s, 4, 0, BTN.A, log);
  assert.ok(box.kuji >= 0);
  assert.ok(log.includes('suzu'));
});
test('大玉は押すと転がり、上に乗ると左右で進む。境内の外へは出ない', () => {
  const s = initPlat('hub', 5);
  const ball = s.e.find((e) => e.t === 'oodama')!;
  const x0 = ball.x;
  put(s, 0, ball.x / T - 1.5, 0);
  put(s, 1, 31, 0);
  run(s, 60, BTN.RIGHT, 0);
  const pushed = ball.x;
  assert.ok(pushed > x0 + 40, `押して ${pushed - x0}`);
  assert.ok(ball.rot > 0.5);
  s.h[0].x = ball.x + ball.w / 2 - 13;
  s.h[0].y = ball.y - s.h[0].h - 2;
  s.h[0].vx = 0;
  ball.vx = 0;
  run(s, 8);
  assert.equal(s.h[0].on, 2);
  const x1 = ball.x;
  run(s, 14, BTN.LEFT, 0);
  assert.ok(ball.x < x1 - 4, `乗って左へ ${ball.x - x1}`);
  run(s, 1500, BTN.RIGHT, 0);
  assert.ok(ball.x + ball.w <= getLevel('hub').W * T + 1);
});
test('人間大砲は、相方がそばでBを押すまで撃たれない', () => {
  const s = initPlat('hub', 5);
  const c = s.e.find((e) => e.t === 'cannon')!;
  s.h[0].x = c.x;
  s.h[0].y = c.y;
  put(s, 1, c.x / T + 1.3, 0);
  run(s, 200);
  assert.equal(c.who, 0);
  run(s, 2, 0, BTN.B);
  assert.equal(c.who, -1);
  assert.ok(s.h[0].vy < -5);
  run(s, 160);
  assert.ok(s.h[0].on > 0 && s.h[0].x < c.x - 5 * T, `着地 ${(s.h[0].x - c.x) / T}`);
});
