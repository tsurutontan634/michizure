// 描く画素数の自動調整
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quality } from '../src/game/quality.ts';

/** n 回描いたことにする。ms は、そのときの倍率から決める */
const run = (q: Quality, n: number, ms: (k: number) => number): number => {
  let changed = 0;
  for (let i = 0; i < n; i++) if (q.frame(ms(q.k))) changed++;
  return changed;
};

test('60Hz で追いついていれば、何も変えない', () => {
  const q = new Quality();
  assert.equal(run(q, 5000, () => 16.7), 0);
  assert.equal(q.k, 1);
});
test('遅い端末では、追いつく所まで段階的に落とす', () => {
  const q = new Quality();
  run(q, 5000, (k) => Math.max(16.7, 34 * k * k));
  assert.ok(q.k < 0.85 && q.k >= 0.5, `倍率 ${q.k}`);
  assert.ok(34 * q.k * q.k < 22);
});
test('30Hz の画面など、落としても速くならないなら、元に戻して触らない', () => {
  const q = new Quality();
  const n = run(q, 5000, () => 33.3);
  assert.equal(q.k, 1);
  assert.equal(n, 2);
});
test('裏に回っていた間や、一瞬の引っかかりでは変えない', () => {
  const q = new Quality();
  for (let i = 0; i < 5000; i++) q.frame(i % 400 === 0 ? 5000 : i % 100 < 5 ? 60 : 16.7);
  assert.equal(q.k, 1);
});
