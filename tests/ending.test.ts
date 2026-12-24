import test from 'node:test';
import assert from 'node:assert/strict';
import { clone, hashState } from '../src/core/state.ts';
import { BTN } from '../src/core/types.ts';
import { director, freshWorld } from '../src/game/director.ts';
import { PH } from '../src/game/ending.ts';
import { newProgress } from '../src/game/world.ts';
import type { EndingScene, World } from '../src/game/world.ts';
import { Player } from '../tools/play.ts';

const who = () => [{ name: 'あ', look: { hat: 0, color: 0 } }, { name: 'い', look: { hat: 0, color: 0 } }] as World['who'];
const fresh = (blame: [number, number] = [2, 5]) => freshWorld(who(), { ...newProgress(), tot: { blame } }, 7, { t: 'ending' });
const no = () => {};

test('エンディング: 最初から境内まで。1人だけ落ちても相方は無事で、縄の結び目が残る', () => {
  const p = new Player(fresh());
  const at0 = clone(p.w);
  assert.deepEqual(p.ending({ gap: [0, 44, 12], help: true }), [0, 1, 2, 3, 4, 5, 6]);
  const w = p.w;
  assert.equal(w.prog.seen.ending, 1);
  assert.equal(w.prog.seen.dango0, undefined);
  assert.equal(w.prog.seen.dango1, 1);
  assert.equal(w.prog.seen.dango2, undefined);
  assert.equal(w.scene.t === 'hub' && w.scene.s.x.fin, 1);
  // 同じ入力なら、同じ結果
  for (const [a, b] of p.log) director.step(at0, a, b, no);
  assert.equal(hashState(at0), hashState(w));
});

test('エンディング: 何もしなくても、必ず2人とも落ちて先へ進む', () => {
  assert.deepEqual(new Player(fresh([9, 1])).ending({ rush: true }), [0, 1, 2, 3, 4, 5, 6]);
});

test('エンディング: 橋からぶら下がるのは、道連れにした回数が多い方', () => {
  for (const [blame, who] of [[[9, 1], 0], [[1, 9], 1], [[3, 3], 0]] as const) {
    const w = fresh([...blame]);
    const s = w.scene as EndingScene;
    // 2人を橋の先に置く
    s.ph = PH.musubu;
    s.i = 9;
    s.knot = [0, 0, 0];
    s.k = 200;
    director.step(w, 0, 0, no);
    assert.equal(s.ph, PH.kaeri);
    s.i = 9;
    s.s!.h.forEach((h, i) => {
      h.x = 68 * 32 + i * 60;
      h.y = 15 * 32;
    });
    for (let f = 0; f < 5 && s.ph === PH.kaeri; f++) director.step(w, 0, 0, no);
    assert.equal(s.ph, PH.erabu);
    assert.equal((w.scene as EndingScene).hang, who);
  }
});
test('エンディング: でたらめな操作でも壊れない', () => {
  let r = 12345;
  const rnd = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) >>> 8) / 2 ** 24;
  for (let n = 0; n < 3; n++) {
    const w = fresh([n, 2]);
    let a = 0;
    let b = 0;
    let done = 0;
    for (let f = 0; f < 60 * 60 * 5; f++) {
      if (rnd() < 0.14) a = (rnd() * 128) | 0;
      if (rnd() < 0.14) b = (rnd() * 128) | 0;
      director.step(w, a & ~BTN.LEFT, b & ~BTN.LEFT, no);
      if (w.scene.t !== 'ending') {
        done = 1;
        break;
      }
    }
    assert.ok(done, `終わらない(${n}) 場面${w.scene.t === 'ending' ? w.scene.ph : ''}`);
    assert.ok(!JSON.stringify(w).includes('null,null'));
  }
});
