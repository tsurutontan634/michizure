// 性能: 盤面5000項目で、毎回8フレーム巻き戻しても、1回の tick が4ms以内に収まること。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Clock, SimNet } from './net-sim.ts';
import { RollbackSession } from '../src/net/rollback.ts';
import type { Sim } from '../src/core/types.ts';
import { AIM_ON, AIM_SHIFT } from '../src/core/types.ts';

interface Thing {
  id: number;
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  on: boolean;
  t: number;
  aim: number;
}
interface Big {
  rng: number;
  things: Thing[];
}
/** 10項目 × 500個 = 5000項目 */
const big = (): Big => ({
  rng: 1,
  things: Array.from({ length: 500 }, (_, i) => ({ id: i, kind: i & 1 ? 'box' : 'saw', x: i * 1.5, y: i * 0.7, vx: 1, vy: 0.5, hp: 3, on: false, t: 0, aim: 0 })),
});
const sim: Sim<Big> = {
  step(w, a, b) {
    for (const e of w.things) {
      e.x += e.vx + (a & 3) * 0.01;
      e.y += e.vy;
      if (e.x > 900 || e.x < 0) e.vx = -e.vx;
      if (e.y > 500 || e.y < 0) e.vy = -e.vy;
      e.t++;
      e.aim = (b >> AIM_SHIFT) & 511;
    }
  },
};

test('盤面5000項目・毎回8フレームの巻き戻しで、1回の tick が4ms以内', () => {
  const clock = new Clock();
  // 遅延1フレーム・片道8.5フレームの線で、相手の入力が毎フレーム変わる → 毎回8フレーム計算し直す
  const net = new SimNet(clock, 1, { base: 8.5 * (1000 / 60), jitter: 0, loss: 0 });
  const ses = [0, 1].map((side) => new RollbackSession<Big>({ sim, link: net.ends[side], me: side as 0 | 1, now: () => clock.t, init: big, delay: 1 }));
  const ms: number[] = [];
  let redone = 0;
  for (let i = 0; i < 2400; i++) {
    clock.run(clock.t + 1000 / 60);
    const w = AIM_ON | ((i & 511) << AIM_SHIFT);
    const before = ses[0].totals.redone;
    const t = performance.now();
    ses[0].tick(w);
    const d = performance.now() - t;
    ses[1].tick(w);
    if (i < 600) continue; // 起動直後の最適化が済むまでは数えない
    ms.push(d);
    redone += ses[0].totals.redone - before;
  }
  ms.sort((a, b) => a - b);
  const at = (p: number): number => ms[Math.floor(ms.length * p)];
  const depth = redone / ms.length;
  console.log(`  巻き戻し ${depth.toFixed(2)} フレーム/回、tick 中央値 ${at(0.5).toFixed(2)}ms / 95% ${at(0.95).toFixed(2)}ms / 99% ${at(0.99).toFixed(2)}ms / 最大 ${ms[ms.length - 1].toFixed(2)}ms`);
  assert.ok(depth > 7.9, `巻き戻しが浅い(${depth})`);
  assert.ok(at(0.5) < 4, `中央値 ${at(0.5)}ms`);
  assert.equal(ses[0].status.desyncs, 0);
});
