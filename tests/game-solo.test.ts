// 1人でためす: 機械の相方が、選ぶ・用意する・遊ぶ・結果で返事をする、を最後までやり切る
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickBits } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { clone } from '../src/core/state.ts';
import { Cpu } from '../src/game/cpu.ts';
import { director, freshWorld, resultItems } from '../src/game/director.ts';
import { newProgress } from '../src/game/world.ts';
import type { World } from '../src/game/world.ts';
import { MINIS } from '../src/mini/index.ts';
import { BOTS } from '../src/mini/bots/all.ts';

const look = { hat: 0, color: 0 };
function start(seed: number): { w: World; cpu: Cpu; tick(a: number): void } {
  const w = freshWorld([{ name: '私', look: { ...look } }, { name: 'からくり', look: { ...look } }], { ...newProgress(), open: 1 }, seed, { t: 'hub', at: 'fair', menu: { kind: 'fair', at: 0 } });
  w.solo = 1;
  const o = {
    w, cpu: new Cpu(),
    tick(a: number): void {
      const b = o.cpu.word(o.w);
      const n = clone(o.w);
      director.step(n, a, b, () => {});
      o.w = n;
    },
  };
  return o;
}
const wait = (o: ReturnType<typeof start>, ok: () => boolean, max: number, say: string, a = 0): void => {
  let f = 0;
  while (!ok()) {
    o.tick(a);
    assert.ok(++f < max, say);
  }
};

for (const [n, d] of MINIS.entries())
  test(`${d.name}: 1人で選んで、機械の相方と最後まで遊べる`, () => {
    const o = start(7 + n);
    wait(o, () => o.w.scene.t === 'hub' && !!o.w.scene.menu && o.w.scene.menu.k > 8, 60, '一覧が開かない');
    o.tick(pickBits(n));
    wait(o, () => o.w.scene.t === 'mini' && !o.w.wipe, 400, '相方が同意しない');
    assert.ok(o.w.scene.t === 'mini' && o.w.scene.id === d.id);
    for (let f = 0; f < 20; f++) o.tick(0);
    o.tick(BTN.A);
    wait(o, () => o.w.scene.t === 'mini' && o.w.scene.phase === 'play', 400, '相方の用意ができない');
    // 自分の側は、ふつうの人のまね
    const me = BOTS[d.id]['普通'][0];
    const seen: World[] = [];
    const mem = {};
    let r = 12345;
    const rnd = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296);
    for (let f = 0; o.w.scene.t === 'mini' && o.w.scene.phase === 'play'; f++) {
      assert.ok(f < 60 * 60 * 6, '終わらない');
      seen.push(o.w);
      if (seen.length > 13) seen.shift();
      const q = seen[0].scene;
      // 二人三脚の自動操作は、本番の始まりから数えた時計で足を出す。機械の相方と時計がそろわないように、ずらしておく
      o.tick(q.t === 'mini' && q.m ? me(q.m, 0, d.id === 'sankyaku' ? f + 17 : f, mem, rnd) : 0);
    }
    wait(o, () => o.w.scene.t === 'result', 200, '結果が出ない');
    const s = o.w.scene as World['scene'];
    if (s.t !== 'result') return assert.fail();
    assert.ok(resultItems(o.w, s).includes('おしまい'));
    if (d.kind === 'coop') assert.ok(s.score > 0, '機械の相方が、役に立っていない');
    if (d.id === 'sankyaku') assert.ok(s.medal >= 1, `二人三脚を走り切れない(${s.score}秒)`);
    // もう一回、を選べば相方も乗る
    wait(o, () => o.w.scene.t === 'result' && o.w.scene.k > 320, 500, '結果の選択が出ない');
    o.tick(pickBits(0));
    wait(o, () => o.w.scene.t === 'mini', 400, 'もう一回に、相方が同意しない');
  });

test('二人三脚: 機械の相方は、こちらがどんな間で足を出しても付いてくる', () => {
  // 1歩の間と、押す長さを変えながら、手だけで歩く人。坂や水たまりは見ていない
  for (const [every, press] of [[26, 14], [40, 18], [70, 10]]) {
    const o = start(3);
    wait(o, () => o.w.scene.t === 'hub' && !!o.w.scene.menu && o.w.scene.menu.k > 8, 60, '一覧が開かない');
    o.tick(pickBits(MINIS.findIndex((d) => d.id === 'sankyaku')));
    wait(o, () => o.w.scene.t === 'mini' && !o.w.wipe, 400, '始まらない');
    for (let f = 0; f < 20; f++) o.tick(0);
    o.tick(BTN.A);
    wait(o, () => o.w.scene.t === 'mini' && o.w.scene.phase === 'play', 400, '始まらない');
    const m = () => (o.w.scene.t === 'mini' ? o.w.scene.m : null);
    let n = 0;
    for (let f = 0; f < 60 * 14 && m().x < 14; f++) {
      const k = f % every;
      if (k === 0) n = m().p[0].n & 1;
      o.tick(k < press ? (n ? BTN.B : BTN.A) : 0);
    }
    assert.equal(m().falls, 0, `間${every}: 転んだ`);
    assert.ok(m().x > 6, `間${every}: 進んでいない ${m().x}`);
    assert.equal(m().stats.late[0] + m().stats.late[1], 0, `間${every}: ずれた`);
  }
});
test('遊び方の文に、キーの記号(A B C)をそのまま書かない(キーは操作の札に出る)', () => {
  for (const d of MINIS) for (const h of d.how) assert.ok(!/(^|[^A-Za-z])[ABC]([^A-Za-z]|$)/.test(h), `${d.name}: ${h}`);
});
