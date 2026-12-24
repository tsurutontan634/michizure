// 縁日めぐり: 屋台4軒を続けて回り、最後にまとめの結果が出る
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshPlay } from '../tools/play.ts';
import { pickBits } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { MINIS, miniOf } from '../src/mini/index.ts';
import { FES_ID, FES_N } from '../src/game/meguri.ts';
import { newProgress } from '../src/game/world.ts';

test('4軒を回りきると、合わせたメダルの結果が出て、もう一回りできる', () => {
  const p = freshPlay({ ...newProgress(), open: 1 }, { req: { t: 'hub' }, seed: 5 });
  p.gate('fair');
  p.choose(MINIS.length);
  let pt = 0;
  const ids: string[] = [];
  for (let k = 0; k < FES_N; k++) {
    p.toScene('mini');
    if (p.w.scene.t === 'mini') ids.push(p.w.scene.id);
    pt += p.mini(0).medal;
    assert.equal(p.w.fes?.got.length, k + 1);
    p.result(k < FES_N - 1 ? 'つぎの屋台へ' : `${FES_N}軒の成績を見る`);
  }
  assert.equal(new Set(ids).size, FES_N, '同じ屋台が2回出ない');
  assert.equal(miniOf(ids[0])?.kind, 'coop');
  assert.equal(miniOf(ids[FES_N - 1])?.kind, 'vs', '最後は対決');
  const s = p.w.scene;
  assert.ok(s.t === 'result' && s.kind === 'fes');
  assert.equal(s.score, pt);
  assert.equal(s.guMax, FES_N * 3);
  assert.equal(p.w.prog.minis[FES_ID].best, pt);
  p.result('もう一回り');
  p.toScene('mini');
  assert.equal(p.w.fes?.got.length, 0);
});

test('途中で境内へ戻ると、めぐりは終わる。1軒ずつ遊ぶ方には影響しない', () => {
  const p = freshPlay({ ...newProgress(), open: 1 }, { req: { t: 'hub' }, seed: 8 });
  p.gate('fair');
  p.choose(MINIS.length);
  // 説明の画面での押し間違い(つかむ・戻る)では、めぐりは消えない
  p.toScene('mini');
  for (let f = 0; f < 30; f++) p.step(0, f === 20 ? BTN.B : 0);
  assert.ok(p.w.fes && p.w.scene.t === 'mini');
  p.mini(0);
  p.result('めぐりをやめる');
  p.toScene('hub');
  assert.equal(p.w.fes, null);
  p.gate('fair');
  p.choose(1);
  p.toScene('mini');
  assert.equal(p.w.fes, null);
  assert.ok(p.w.scene.t === 'mini' && p.w.scene.id === MINIS[1].id);
});

test('盤面は素のデータだけで、同じ種なら同じ屋台が並ぶ', () => {
  const list = [3, 3, 4, 5, 6].map((seed) => {
    const p = freshPlay({ ...newProgress(), open: 1 }, { req: { t: 'hub' }, seed });
    p.gate('fair');
    p.choose(MINIS.length);
    p.toScene('mini');
    assert.deepEqual(JSON.parse(JSON.stringify(p.w.fes)), p.w.fes);
    return p.w.fes!.list.join();
  });
  assert.equal(list[0], list[1]);
  assert.ok(new Set(list).size > 1, '種が違えば、並びも変わる');
});

test('縁日の一覧は、縁日めぐりの札も含めて、クリックでもキーでも選べる', () => {
  const p = freshPlay({ ...newProgress(), open: 1 }, { req: { t: 'hub' }, seed: 9 });
  p.gate('fair');
  const menu = () => (p.w.scene.t === 'hub' ? p.w.scene.menu : null);
  for (let f = 0; f < 60 && !(menu() && menu()!.k > 8); f++) p.step(0, 0);
  // クリックの番号は、札の並び順。めぐりの札は最後
  p.step(pickBits(MINIS.length), 0);
  p.step(0, 0);
  assert.equal(menu()?.at[0], MINIS.length);
  p.step(0, pickBits(MINIS.length));
  p.toScene('mini');
  assert.equal(p.w.fes?.list.length, FES_N);
});

test('一覧のカーソルは、いちばん下の段からも横の端からも、迷わず動く', () => {
  const p = freshPlay({ ...newProgress(), open: 1 }, { req: { t: 'hub' }, seed: 9 });
  p.gate('fair');
  const menu = () => (p.w.scene.t === 'hub' ? p.w.scene.menu : null);
  for (let f = 0; f < 60 && !(menu() && menu()!.k > 8); f++) p.step(0, 0);
  const push = (b: number) => {
    p.step(b, 0);
    p.step(0, 0);
    return menu()!.at[0];
  };
  const seen = new Set<number>();
  // 下を押し続けると、必ずめぐりの札に着き、そこから上へ戻れる
  let at = menu()!.at[0];
  for (let n = 0; n < 6 && at !== MINIS.length; n++) at = push(BTN.DOWN);
  assert.equal(at, MINIS.length);
  assert.ok(push(BTN.UP) < MINIS.length);
  // 右を押し続けると、全部の屋台を通る
  for (let n = 0; n < MINIS.length; n++) seen.add(push(BTN.RIGHT));
  assert.equal(seen.size, MINIS.length);
});
