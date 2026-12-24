// 新しい屋台と川下りで、点検のときに見つかった不具合が戻ってこないように
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { LAG_C } from '../src/mini/beat.ts';
import { K, init, step } from '../src/mini/kawa/sim.ts';
import { CELL, aim } from '../src/mini/oboe/rule.ts';
import { miniOf } from '../src/mini/index.ts';

test('川下り: 滝の手前で2人とも長押ししていれば、ひっくり返らずに着水できる', () => {
  for (const seed of [1, 2, 3, 4]) {
    const s = init(seed);
    s.y = K.dash - 1;
    s.x = 0;
    s.gate = s.gate.map(() => 1);
    s.kappa.forEach((k) => (k.st = 5));
    let p = 0;
    for (let f = 0; f < 60 * 40 && !s.fall.t; f++) {
      step(s, [makePad(BTN.A, p), makePad(BTN.A, p)], () => {});
      p = BTN.A;
    }
    assert.ok(s.fall.kind >= 1, `種${seed}: 勢い ${s.v}`);
  }
});
test('川下り: 片方だけがこげば、こいだ人の側へ寄る。放せば止まる', () => {
  for (const who of [0, 1]) {
    const s = init(5);
    for (let f = 0; f < 60; f++) step(s, [makePad(who ? 0 : BTN.A, f && !who ? BTN.A : 0), makePad(who ? BTN.A : 0, f && who ? BTN.A : 0)], () => {});
    assert.ok(who ? s.x > 1.5 : s.x < -1.5, `${s.x}`);
    for (let f = 0; f < 30; f++) step(s, [makePad(0, 0), makePad(0, 0)], () => {});
    const x = s.x;
    for (let f = 0; f < 60; f++) step(s, [makePad(0, 0), makePad(0, 0)], () => {});
    assert.ok(Math.abs(s.x - x) < 0.05, '放した後も流れ続けない');
  }
});
test('おぼえ太鼓: 同じ音が続く節を、そろって遅れて打っても、合っていれば当たりになる', () => {
  for (const song of [[1, 1, 1, 0], [1, 1, 1, 1], [2, 2, 0, 2], [1, 2, 1, 1]])
    for (let late = -7; late <= 11; late++) {
      const hit = song.map(() => 0);
      song.forEach((k, j) => {
        if (!k) return;
        const r = aim(j * CELL + LAG_C + late, k, (c) => song[c] ?? 0, (c) => !!hit[c]);
        if (r.r === 1 || r.r === 2) hit[r.c] = r.r;
        else hit[r.c] = 9;
      });
      assert.ok(song.every((k, j) => (k ? hit[j] === 1 || hit[j] === 2 : !hit[j])), `${song} 遅れ${late}: ${hit}`);
    }
});
test('ふたり射的: どちらが先に撃っても、発射の知らせは同じ形(先読みが外れても、音が2回鳴らない)', () => {
  const said: string[] = [];
  for (const who of [0, 1] as const) {
    const m = miniOf('shateki')!.mode;
    const s = m.init({ first: 0 }, 7);
    let n = 0;
    for (let f = 0; f < 400 && !n; f++) {
      const w = [0, 0];
      if (f > 200) w[who] = f % 8 < 3 ? BTN.A : 0;
      const old = [0, 0];
      if (f > 201) old[who] = (f - 1) % 8 < 3 ? BTN.A : 0;
      m.step(s, [makePad(w[0], old[0]), makePad(w[1], old[1])], (name: string, ...a: unknown[]) => {
        if (name === 'sht_fire' && !n++) said.push(JSON.stringify(a));
      });
    }
    assert.ok(n > 0, '撃てない');
  }
  assert.equal(said[0], said[1]);
});
