// 2人で1つを選ぶ画面: 相方が動いても自分の決定は消えない。「ほかの屋台」は屋台の一覧へ戻る
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import type { Pads } from '../src/core/types.ts';
import { stepPick } from '../src/game/pick.ts';
import type { Pick2 } from '../src/game/pick.ts';
import { newProgress } from '../src/game/world.ts';
import { MINIS } from '../src/mini/index.ts';
import { freshPlay } from '../tools/play.ts';

const nofx = (): void => {};
/** 1回ずつ押す。a=ミチ b=ヅレ。返り値は決まった番号 */
const push = (q: Pick2, a: string, b = '', back = false): number => {
  const pads = [makePad(word(...a), 0), makePad(word(...b), 0)] as Pads;
  return stepPick(q, pads, { n: 3, move: (n, p) => Math.max(0, Math.min(2, n + p.x)), back }, nofx);
};
const fresh = (): Pick2 => ({ at: [0, 0], ready: [0, 0] });

test('相方がカーソルを動かしても、決めたことは取り消されない', () => {
  const q = fresh();
  push(q, 'R');
  assert.equal(push(q, 'A'), -1);
  assert.deepEqual(q, { at: [1, 1], ready: [1, 0] }, '決めると、相方のカーソルが寄ってくる');
  push(q, '', 'R');
  push(q, '', 'L');
  push(q, '', 'L');
  assert.deepEqual(q.ready, [1, 0]);
  assert.equal(q.at[0], 1);
});
test('相方は、決定を押すだけで同意できる', () => {
  const q = fresh();
  push(q, 'R');
  push(q, 'R');
  push(q, 'A');
  assert.equal(push(q, '', 'A'), 2);
});
test('意見が割れたら進まず、もう一度押した人が相方に合わせる', () => {
  const q = fresh();
  push(q, 'A');
  push(q, '', 'R');
  assert.equal(push(q, '', 'A'), -1);
  assert.deepEqual(q, { at: [0, 1], ready: [1, 1] });
  assert.equal(push(q, 'A'), 1, 'ミチが、ヅレに合わせた');
});
test('戻るは、まず自分の決定を取り消し、決めていなければ閉じる', () => {
  const q = fresh();
  push(q, 'A', '', true);
  assert.equal(push(q, 'B', '', true), -1);
  assert.deepEqual(q.ready, [0, 0]);
  assert.equal(push(q, '', 'B', true), -2);
});
test('ミニゲームの後の「ほかの屋台」で、屋台の一覧が開いた境内へ行き、別の屋台を選べる', () => {
  const p = freshPlay({ ...newProgress(), open: 1 }, { req: { t: 'mini', id: 'taiko' }, seed: 3 });
  p.mini(0);
  p.result('ほかの屋台');
  p.toScene('hub');
  const s = p.w.scene;
  assert.ok(s.t === 'hub' && s.menu?.kind === 'fair', '屋台の一覧が開いている');
  assert.equal(MINIS[s.menu.at[0]].id, 'taiko', 'カーソルは、いま遊んだ屋台にある');
  const to = MINIS.findIndex((m) => m.id === 'tsuna');
  p.idle(12);
  p.choose(to);
  p.toScene('mini');
  assert.ok(p.w.scene.t === 'mini' && p.w.scene.id === 'tsuna');
});
