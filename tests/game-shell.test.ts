// 章の解放、賞の選び方、せーの!の答え合わせ
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN } from '../src/core/types.ts';
import { newStats } from '../src/plat/step.ts';
import { platAwards } from '../src/game/awards.ts';
import { CHAPTERS, chapterOpen, finalLeft, stagesOf } from '../src/game/chapters.ts';
import { CALL_END, CALL_GO, director } from '../src/game/director.ts';
import { endingScene } from '../src/game/ending.ts';
import { NO_TAP, newProgress, newWorld } from '../src/game/world.ts';
import type { Person, Progress } from '../src/game/world.ts';

const done = (p: Progress, ids: string[]) => ids.forEach((id) => (p.stages[id] = { time: 1, deaths: 0, medal: 1, gu: 0, n: 1 }));
const ids = (ch: number, n = 99): string[] => stagesOf(ch).slice(0, n).map((d) => d.id);

test('章は、序章の後に3つ。3つ目のステージを終えるたびに1つ開く', () => {
  const p = newProgress();
  assert.ok(chapterOpen(p, 0) && !chapterOpen(p, 1));
  done(p, ids(0));
  const real = CHAPTERS.map((c) => c.ch).filter((ch) => ch >= 1 && ch <= 9 && stagesOf(ch).length);
  for (const ch of real) assert.equal(chapterOpen(p, ch), ch <= 3, `章${ch}`);
  done(p, ids(1, 3));
  if (stagesOf(4).length) assert.ok(chapterOpen(p, 4));
  if (stagesOf(5).length) assert.ok(!chapterOpen(p, 5));
});
test('終章は、途中の章の約6割で開く', () => {
  const p = newProgress();
  done(p, ids(0));
  const need = finalLeft(p);
  assert.ok(need > 0 && need <= 28);
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((ch) => ids(ch));
  done(p, all.slice(0, need));
  assert.equal(finalLeft(p), 0);
});
test('賞は1人2つまで。1度も落ちなければ2人とも「息ぴったり」', () => {
  const st = newStats();
  st.jumps = [40, 10];
  st.sorry = [0, 6];
  const a = platAwards(st);
  for (const i of [0, 1]) {
    const mine = a.filter((x) => x.who === i);
    assert.ok(mine.length >= 1 && mine.length <= 2);
    assert.ok(mine.some((x) => x.name === '息ぴったり'));
  }
  assert.ok(a.some((x) => x.who === 0 && x.name === 'バッタの生まれ変わり'));
  assert.ok(a.some((x) => x.who === 1 && x.name === 'ごめん屋'));
});
test('踏み台の賞は踏まれた側に、前に出た賞は出にくくなる', () => {
  const st = newStats();
  st.blame = [3, 0];
  st.heads = [5, 0];
  const a = platAwards(st);
  assert.ok(a.some((x) => x.who === 1 && x.name === '人間踏み台'));
  assert.ok(a.some((x) => x.who === 1 && x.name === '巻き込まれ体質'));
  assert.ok(a.some((x) => x.who === 0 && x.name === '道連れ大臣'));
  st.jumps = [0, 25];
  st.idle = [0, 700];
  const b = platAwards(st, ['人間踏み台', '巻き込まれ体質']);
  assert.ok(b.some((x) => x.who === 1 && x.name === '置物'));
});
test('せーの!の後のジャンプのズレを数える。ハイ!から遠いジャンプは数えない', () => {
  const p = (name: string): Person => ({ name, look: { hat: 0, color: 0 } });
  const w = newWorld(1, [p('あ'), p('い')], newProgress(), 0, endingScene());
  const press = new Map<number, [number, number]>([[0, [BTN.CALL, 0]], [CALL_GO - 60, [BTN.A, 0]], [CALL_GO - 3, [BTN.A, 0]], [CALL_GO + 8, [0, BTN.A]]]);
  for (let f = 0; f <= CALL_GO + 40; f++) {
    const [a, b] = press.get(f) ?? [0, 0];
    director.step(w, a, b, () => {});
  }
  assert.deepEqual(w.call?.a, [-3, 8]);
  assert.equal(w.call?.by, 0);
  for (let f = 0; f < CALL_END - CALL_GO - 40; f++) director.step(w, 0, 0, () => {});
  assert.ok(!w.call);
  director.step(w, 0, BTN.CALL, () => {});
  assert.deepEqual(w.call, { t: 0, by: 1, a: [NO_TAP, NO_TAP] });
});
