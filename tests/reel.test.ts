// 題名の「見本」: 録った入力が、いまの盤面でも、見せたい所まで動くか。大きさと長さが収まっているか
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../src/levels/all.ts';
import { ReelPlay, packWords, readWords } from '../src/game/reel.ts';
import { REEL } from '../src/game/reel.data.ts';
import { Demo } from '../src/game/howto.ts';
import { miniOf } from '../src/mini/index.ts';
import { getLevel } from '../src/plat/level.ts';

const AGAIN = 'ステージや縁の力を直して、録った入力が合わなくなった。「node tools/reel.ts」で録り直す(それでも合わなければ、その中の場面の一覧を直す)';

for (const d of REEL) {
  const name = 'id' in d ? `${d.id} 区画${d.sec + 1}` : d.mini;
  test(`見本: ${name}「${d.say[0][1]}」`, () => {
    assert.ok(d.to - d.from >= 300 && d.to - d.from <= 540, `長さ ${(d.to - d.from) / 60}秒`);
    assert.ok(d.to <= 40 * 60, '映す前の分を入れて40秒まで');
    for (const [, s] of d.say) assert.ok([...s].length <= 20, `字幕が長い: ${s}`);
    if (!('id' in d)) {
      const m = miniOf(d.mini);
      assert.ok(m?.demo, '縁日のゲームか、その見本(demo)が無くなった。tools/reel.ts の場面を直す');
      const p = new Demo();
      p.start(m, d.first);
      while (p.f < d.to) {
        p.tick(m);
        assert.ok(!m.mode.result(p.s), 'まだ映している間に、ゲームが終わる。tools/reel.ts の長さを直す');
      }
      return;
    }
    assert.ok(d.sec < getLevel(d.id).secs.length, AGAIN);
    const p = new ReelPlay(d);
    const seen = new Set<string>();
    while (p.f < d.to) {
      p.step((n) => p.f >= d.from && seen.add(n), false);
      if (!d.die) assert.ok(!p.s.dead, `${p.f} フレーム目にやられた(${p.s.dead?.why})。${AGAIN}`);
      assert.equal(p.s.sec, d.sec, `${p.f} フレーム目に、別の区画へ進んだ。${AGAIN}`);
    }
    for (const n of d.hit) assert.ok(seen.has(n), `見せたい出来事 ${n} が起きない。${AGAIN}`);
  });
}

test('見本: 全部で60〜90秒、40KB以内。いちばん初めは道連れの場面', () => {
  const sec = REEL.reduce((a, d) => a + (d.to - d.from) / 60, 0);
  assert.ok(sec > 60 && sec < 87, `${sec}秒`);
  assert.ok(REEL.length >= 10 && REEL.length <= 12);
  assert.ok(readFileSync(new URL('../src/game/reel.data.ts', import.meta.url)).length < 40 * 1024);
  const first = REEL[0];
  assert.ok('id' in first && first.die);
});

test('見本: 入力の短い書き方が、元に戻る', () => {
  const w = [0, 0, 18, 18, 18, 4097, 0, 2 ** 30 + 5];
  assert.deepEqual(readWords(packWords(w)), w);
});
