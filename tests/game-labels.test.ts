// 案内文の中のキーの切り分け
import test from 'node:test';
import assert from 'node:assert/strict';
import { keyOf, withKeys } from '../src/game/labels.ts';

const k = (c: string): [string] => [keyOf(c)];

test('1文字で立っている A B C と矢印だけが、キーの絵になる', () => {
  assert.deepEqual(withKeys('C で降りる'), [k('C'), ' で降りる']);
  assert.deepEqual(withKeys('←→は相方が動かす'), [k('←'), k('→'), 'は相方が動かす']);
  assert.deepEqual(withKeys('下の人が C ↑ C。交代'), ['下の人が ', k('C'), ' ', k('↑'), ' ', k('C'), '。交代']);
  assert.deepEqual(withKeys('CDを聞くABC'), ['CDを聞くABC']);
  assert.deepEqual(withKeys('N は S に'), ['N は S に']);
});
