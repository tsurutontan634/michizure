// しおり: 見本が本当にその動きを見せているか、ページの出し分け、一時停止の中の操作
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickBits } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { stagesOf } from '../src/game/chapters.ts';
import { PICK_MOVE, PICK_PAGE, director, go, pauseItems } from '../src/game/director.ts';
import { endingScene } from '../src/game/ending.ts';
import { leaves } from '../src/game/siori/all.ts';
import { Play, pagesAll } from '../src/game/siori/kit.ts';
import { newProgress, newWorld } from '../src/game/world.ts';
import type { Person, World } from '../src/game/world.ts';
import { getLevel } from '../src/plat/level.ts';
import { jumpToSection } from '../src/plat/step.ts';

test('どの見本も、書いてある動きが本当に起きて、だれもやられない', () => {
  for (const p of pagesAll())
    p.moves.forEach((m, i) => {
      const q = new Play(p, i);
      let at = -1;
      while (q.f < q.len) {
        q.step();
        if (at < 0 && m.show.ok(q.s)) at = q.f;
      }
      assert.ok(at >= 0, `${p.id} ${i} ${m.name}: 動きが起きていない`);
      if (!m.show.die) assert.ok(!q.s.deaths && !q.s.dead, `${p.id} ${i} ${m.name}: やられている`);
      assert.ok(m.show.sec >= 2 && m.show.sec <= 9, `${p.id} ${i} ${m.name}: 長さ ${m.show.sec}`);
      assert.ok([...m.name].length <= 11 && [...m.say].length <= 46, `${p.id} ${i} ${m.name}: 言葉が長い`);
    });
});

const nofx = () => {};
function world(req: Parameters<typeof go>[1], open: 0 | 1 = 0): World {
  const p = (name: string): Person => ({ name, look: { hat: 0, color: 0 } });
  const w = newWorld(1, [p('あ'), p('い')], { ...newProgress(), open }, 0, endingScene());
  go(w, req);
  step(w, 0, 0, 80);
  return w;
}
function step(w: World, a = 0, b = 0, n = 1): void {
  for (let k = 0; k < n; k++) director.step(w, a, b, nofx);
}
const tap = (w: World, a: number, b = 0): void => {
  step(w, a, b);
  step(w);
};
const ids = (w: World): string[] => leaves(w).map((l) => l.p.id);

test('ステージでは、その縁のページが先、いつでもできる動きが後。まだ使えない動きは出さない', () => {
  assert.deepEqual(ids(world({ t: 'stage', id: '2-1' })), ['rope', 'karada']);
  assert.deepEqual(ids(world({ t: 'stage', id: '0-1' })), ['karada']);
  for (const p of pagesAll()) for (const m of p.moves) if (m.when) assert.equal(typeof m.when(p.rules, m.show.opt ?? {}), 'boolean', `${p.id} ${m.name}`);
});
test('章のどのステージのどの区画でも、その章のページが開く', () => {
  for (let ch = 1; ch <= 9; ch++)
    for (const d of stagesOf(ch))
      getLevel(d.id).secs.forEach((q, i) => {
        const w = world({ t: 'stage', id: d.id }, 1);
        assert.ok(w.scene.t === 'stage');
        if (i) jumpToSection(w.scene.s, i);
        assert.ok(leaves(w).some((l) => l.p.ch === ch), `${d.id} 区画${i + 1} ${JSON.stringify(q.rules)}`);
      });
});
test('境内では、入ったことのある章のページだけ', () => {
  assert.deepEqual(ids(world({ t: 'hub' })), ['karada']);
  const w = world({ t: 'hub' }, 1);
  assert.equal(ids(w).length, pagesAll().length);
});
test('一時停止: 眺めているだけなら見本が順に進み、右でしおりに入ると、選んだ動きをくり返す', () => {
  const w = world({ t: 'stage', id: '2-1' });
  tap(w, BTN.START);
  assert.ok(w.pause && !w.pause.on);
  step(w, 0, 0, Math.round(leaves(w)[0].moves[0].m.show.sec * 60) + 30);
  assert.equal(w.pause!.mv, 1, '次の見本へ');
  tap(w, BTN.RIGHT);
  assert.equal(w.pause!.on, 1);
  tap(w, 0, BTN.DOWN);
  assert.equal(w.pause!.mv, 2, '相方も選べる');
  step(w, 0, 0, 700);
  assert.equal(w.pause!.mv, 2, '選んだ動きのまま');
  tap(w, BTN.RIGHT);
  assert.deepEqual([w.pause!.pg, w.pause!.mv], [1, 0], '次のページ');
  tap(w, BTN.LEFT);
  tap(w, BTN.LEFT);
  assert.deepEqual([w.pause!.pg, w.pause!.on], [0, 0], '最初のページから左で、項目へ戻る');
  tap(w, BTN.RIGHT);
  tap(w, BTN.B);
  assert.ok(w.pause && !w.pause.on, 'しおりの中の「戻る」は、ゲームへは戻らない');
  tap(w, BTN.B);
  assert.equal(w.pause, null);
});
test('一時停止: しおりの中でも、一時停止のキーですぐ再開できる。マウスで動きとページを直接選べる', () => {
  const w = world({ t: 'stage', id: '2-1' });
  tap(w, BTN.START);
  tap(w, pickBits(PICK_MOVE + 2));
  assert.deepEqual([w.pause!.on, w.pause!.mv], [1, 2]);
  tap(w, pickBits(PICK_PAGE + 1));
  assert.deepEqual([w.pause!.pg, w.pause!.mv], [1, 0]);
  tap(w, pickBits(PICK_MOVE + 50));
  assert.deepEqual([w.pause!.pg, w.pause!.mv], [1, 0], '無い番号は無視');
  tap(w, 0, BTN.START);
  assert.equal(w.pause, null);
  tap(w, BTN.START);
  const go0 = pauseItems(w).findIndex((q) => q.id === 'go');
  tap(w, pickBits(go0));
  assert.equal(w.pause, null, '「つづける」を押した');
});
test('ミニゲームの一時停止には、しおりが無い(遊び方の札を出す)', () => {
  const w = world({ t: 'mini', id: 'taiko' });
  tap(w, BTN.A, BTN.A);
  step(w, 0, 0, 250);
  tap(w, BTN.START);
  assert.ok(w.pause);
  assert.deepEqual(ids(w), []);
  tap(w, BTN.RIGHT);
  assert.equal(w.pause!.on, 0);
  tap(w, BTN.B);
  assert.equal(w.pause, null);
});
