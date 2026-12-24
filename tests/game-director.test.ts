// 進行役: 何度もやられた区画は、一時停止から飛ばせる。飛ばすとメダルと時間は付かない
import test from 'node:test';
import assert from 'node:assert/strict';
import { word } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { registerStage } from '../src/plat/level.ts';
import type { StageDef } from '../src/plat/level.ts';
import { SKIP_AFTER, director, go, pauseItems } from '../src/game/director.ts';
import { endingScene } from '../src/game/ending.ts';
import { newProgress, newWorld } from '../src/game/world.ts';
import type { Person, World } from '../src/game/world.ts';

registerStage({
  id: 't-skip', ch: -1, name: '試し', theme: 'keidai', music: 'keidai',
  sections: [
    { map: `
..............
..............
..............
12............
####..........
####~~~~~~~~~~` },
    { map: `
..............
..............
..............
C.........G...
##############
##############` },
  ],
} as StageDef);

const nofx = () => {};
function step(w: World, a = 0, b = 0, n = 1): void {
  for (let k = 0; k < n; k++) director.step(w, a, b, nofx);
}
function inStage(): World {
  const p = (name: string): Person => ({ name, look: { hat: 0, color: 0 } });
  const w = newWorld(1, [p('あ'), p('い')], newProgress(), 0, endingScene());
  go(w, { t: 'stage', id: 't-skip' });
  step(w, 0, 0, 80);
  assert.equal(w.scene.t, 'stage');
  return w;
}
const plat = (w: World) => (w.scene.t === 'stage' ? w.scene.s : null)!;

test('やられた回数が少ないうちは、飛ばす項目は出ない', () => {
  const w = inStage();
  assert.ok(!pauseItems(w).some((x) => x.id === 'skip'));
});
test('何度もやられると飛ばせて、次の区画に2人がそろう', () => {
  const w = inStage();
  for (let k = 0; k < 6000 && plat(w).fails < SKIP_AFTER; k++) step(w, word('R'), 0);
  assert.equal(plat(w).fails, SKIP_AFTER);
  assert.equal(plat(w).deaths, SKIP_AFTER);
  step(w, 0, 0, 5);
  const items = pauseItems(w);
  const at = items.findIndex((x) => x.id === 'skip');
  assert.ok(at > 0);
  step(w, BTN.START);
  step(w);
  for (let k = 0; k < at; k++) {
    step(w, BTN.DOWN);
    step(w);
  }
  step(w, BTN.A);
  step(w);
  assert.equal(plat(w).sec, 1);
  assert.equal(plat(w).skips, 1);
  assert.equal(plat(w).fails, 0);
  // そのまま鳥居まで歩けば終わる
  const gate = plat(w).e.find((e) => e.t === 'goal')!;
  for (let k = 0; k < 900 && w.scene.t === 'stage'; k++) step(w, word('R') * +(plat(w).h[0].x < gate.x + 40), word('R') * +(plat(w).h[1].x < gate.x + 40));
  assert.equal(w.scene.t, 'result');
  const r = w.prog.stages['t-skip'];
  assert.equal(r.medal, 0);
  assert.equal(r.time, 0);
  assert.equal(r.n, 1);
});
