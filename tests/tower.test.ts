// 無限塔: 緒(命)3本、踊り場での1本もどり、次の10階、記録、結果
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashState, clone } from '../src/core/state.ts';
import { BTN } from '../src/core/types.ts';
import { TOWER_FLOORS } from '../src/levels/ch11.ts';
import { jumpToSection } from '../src/plat/step.ts';
import { towerOpen, towerWhy } from '../src/game/chapters.ts';
import { director, go, pauseItems } from '../src/game/director.ts';
import { endingScene } from '../src/game/ending.ts';
import { TOWER_END, floorNow } from '../src/game/tower.ts';
import { newProgress, newWorld } from '../src/game/world.ts';
import type { Person, TowerScene, World } from '../src/game/world.ts';

function start(best = 0): { w: World; fx: string[]; step: (a?: number, b?: number, n?: number) => void } {
  const p = (name: string): Person => ({ name, look: { hat: 0, color: 0 } });
  const prog = newProgress();
  prog.tower = best;
  const w = newWorld(5, [p('あ'), p('い')], prog, 0, endingScene());
  const fx: string[] = [];
  const step = (a = 0, b = 0, n = 1) => {
    for (let k = 0; k < n; k++) director.step(w, a, b, (q) => void fx.push(q));
  };
  go(w, { t: 'tower' });
  step(0, 0, 60);
  assert.equal(w.scene.t, 'tower');
  return { w, fx, step };
}
const tw = (w: World): TowerScene => {
  assert.equal(w.scene.t, 'tower');
  return w.scene as TowerScene;
};
const drop = (w: World, i: 0 | 1) => {
  tw(w).s.h[i].y = 99999; // 世界の外へ
};

test('どちらかが落ちると緒が1本切れ、3本で終わる', () => {
  const { w, fx, step } = start(12);
  assert.equal(tw(w).life, 3);
  assert.equal(floorNow(tw(w)), 1);
  drop(w, 1);
  step(0, 0, 70);
  assert.equal(tw(w).life, 2);
  assert.deepEqual(tw(w).cut, [0, 1]);
  assert.equal(tw(w).s.dead, null); // 灯籠から続き
  drop(w, 0);
  step(0, 0, 70);
  drop(w, 1);
  step(0, 0, 60);
  assert.equal(tw(w).life, 0);
  assert.ok(tw(w).end > 0);
  assert.ok(fx.includes('tower_end'));
  step(0, 0, TOWER_END);
  const r = w.scene;
  assert.equal(r.t, 'result');
  if (r.t !== 'result') return;
  assert.equal(r.kind, 'tower');
  assert.equal(r.score, 0);
  assert.equal(r.best, 0);
  assert.equal(r.old, 12);
  assert.deepEqual(r.blame, [1, 2]);
  assert.equal(w.prog.tower, 12);
  // 発表が済んだら「もう一回」で、新しい塔
  step(0, 0, 400);
  step(BTN.A, BTN.A);
  step(0, 0, 60);
  assert.equal(tw(w).life, 3);
  assert.deepEqual(tw(w).cut, [0, 0]);
});

test('踊り場で緒が1本もどり、鳥居をくぐると次の10階', () => {
  const { w, fx, step } = start(4);
  drop(w, 0);
  step(0, 0, 70);
  jumpToSection(tw(w).s, TOWER_FLOORS - 1);
  step();
  assert.equal(floorNow(tw(w)), 10);
  // 踊り場の灯籠に2人とも触れる
  const lamp = tw(w).s.e.find((e) => e.t === 'lantern' && e.si === TOWER_FLOORS)!;
  const seed = tw(w).seed;
  for (const h of tw(w).s.h) {
    h.x = lamp.x + 2;
    h.y = lamp.y + lamp.h - h.h;
  }
  step(0, 0, 3);
  assert.equal(tw(w).top, 10);
  assert.equal(w.prog.tower, 10);
  assert.equal(tw(w).life, 3);
  assert.ok(fx.includes('cord_tie'));
  const goal = tw(w).s.e.find((e) => e.t === 'goal')!;
  for (const h of tw(w).s.h) {
    h.x = goal.x + goal.w / 2 - 13;
    h.y = goal.y + goal.h - h.h;
  }
  step(0, 0, 130);
  assert.equal(tw(w).part, 1);
  assert.equal(tw(w).seed, seed);
  assert.equal(floorNow(tw(w)), 11);
  assert.equal(tw(w).life, 3);
  assert.deepEqual(tw(w).cut, [1, 0]);
  assert.ok(tw(w).s.st.blame[0] === 1); // 統計は引き継ぐ
});

test('一時停止のやり直しは、緒を1本使う', () => {
  const { w, step } = start();
  step(BTN.START);
  step();
  const at = pauseItems(w).findIndex((x) => x.id === 'redo');
  for (let k = 0; k < at; k++) {
    step(BTN.DOWN);
    step();
  }
  step(BTN.A);
  step();
  assert.equal(tw(w).life, 2);
  assert.deepEqual(tw(w).cut, [0, 0]);
  assert.equal(tw(w).s.dead, null);
});

test('同じ種の塔は、複製して送り直しても同じになる', () => {
  const { w, step } = start();
  const c = clone(w);
  const keys = [BTN.RIGHT, BTN.RIGHT | BTN.A, 0, BTN.LEFT, BTN.LEFT | BTN.A];
  for (let k = 0; k < 900; k++) step(keys[(k >> 4) % 5], keys[(k >> 5) % 5]);
  for (let k = 0; k < 900; k++) director.step(c, keys[(k >> 4) % 5], keys[(k >> 5) % 5], () => {});
  assert.equal(hashState(w), hashState(c));
});

test('塔は1〜3章を越えると開く', () => {
  const p = newProgress();
  assert.equal(towerOpen(p), false);
  assert.equal(towerWhy(p), '1章と2章と3章を越えると開く');
  p.open = 1;
  assert.equal(towerOpen(p), true);
});
