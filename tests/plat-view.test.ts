// 画面: 相方の動きの先読みが外れたときの、一瞬だけの「やられた」や「目の入れ替わり」を映さない
import test from 'node:test';
import assert from 'node:assert/strict';
import type { View } from '../src/core/types.ts';
import { registerStage } from '../src/plat/level.ts';
import type { PlatState } from '../src/plat/state.ts';
import { initPlat } from '../src/plat/step.ts';
import { PlatView } from '../src/plat/view.ts';
import '../src/levels/all.ts';

registerStage({ id: 'settle', ch: -1, name: 't', theme: 'me', music: 'ch3', rules: { see: true }, sections: [{ map: '........\n.1..2...\n########' }] });
const view = () => {
  const p = new PlatView() as unknown as { settle(v: View, s: PlatState): PlatState };
  const s = initPlat('settle', 1);
  s.f = s.rt = 100;
  let f = 100;
  /** 1フレーム進めた盤面を見せる。unsure=先読みの分 */
  const show = (unsure: number, o: Partial<PlatState> = {}): PlatState => {
    f++;
    return p.settle({ unsure } as View, { ...s, f, rt: f, ...o });
  };
  return { s, show };
};
const dead = (t: number): PlatState['dead'] => ({ t, who: 0, why: 'fall', x: 0, y: 0 });

test('先読みの中の「やられた」は映さない。確かになったら映し、映した後は引っこめない', () => {
  const { show } = view();
  show(5);
  for (let t = 0; t < 3; t++) assert.equal(show(5, { dead: dead(t) }).dead, null);
  assert.equal(show(5).dead, null, '外れた先読みだった');
  for (let t = 0; t < 5; t++) assert.equal(show(5, { dead: dead(t) }).dead, null);
  assert.ok(show(5, { dead: dead(5) }).dead, '確かになった');
  assert.ok(show(9, { dead: dead(6) }).dead, '回線が急に遅れても、引っこめない');
  assert.equal(show(5).dead, null);
});
test('「目の入れ替わり」も同じ。1台で2人のときは、すぐ映る', () => {
  const { s, show } = view();
  const other = (1 - s.swap) as 0 | 1;
  show(4);
  for (let i = 0; i < 3; i++) assert.equal(show(4, { swap: other }).swap, s.swap);
  assert.equal(show(4).swap, s.swap);
  const seen = Array.from({ length: 8 }, () => show(4, { swap: other }).swap === other);
  assert.deepEqual(seen, [false, false, false, false, true, true, true, true]);
  const two = view();
  two.show(0);
  assert.equal(two.show(0, { swap: (1 - two.s.swap) as 0 | 1 }).swap, 1 - two.s.swap);
  assert.ok(two.show(0, { dead: dead(0) }).dead);
});
test('やり直した直後と、別のステージに移ったときは、すぐ合わせる(前の人の目で見えたままにしない)', () => {
  const { s, show } = view();
  show(6);
  const other = (1 - s.swap) as 0 | 1;
  assert.equal(show(6, { swap: other, rt: 1 }).swap, other);
  assert.equal(show(6, { swap: s.swap, id: 'x' }).swap, s.swap);
});
