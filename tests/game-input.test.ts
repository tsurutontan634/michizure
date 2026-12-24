// 入力: マウスの読み方(場面ごと)、狙いの詰め方、押し始めた場面をまたがないこと、一覧の直接選択
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimBits, farBits, makePad, pickBits } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { Input } from '../src/game/input.ts';
import { CLICK, labels, useLabels } from '../src/game/labels.ts';
import { stepPick } from '../src/game/pick.ts';
import type { Pick2 } from '../src/game/pick.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { portalOf } from '../src/plat/rules/portal.ts';
import { seeOf } from '../src/plat/rules/see.ts';
import { registerStage } from '../src/plat/level.ts';
import { director, go } from '../src/game/director.ts';
import { endingScene } from '../src/game/ending.ts';
import { newProgress, newWorld } from '../src/game/world.ts';
import type { Menu, Person } from '../src/game/world.ts';

/** 窓のまね。押す・放すを、本物と同じ形の出来事で渡す */
function desk() {
  const f: Record<string, (e: any) => void> = {};
  const inp = new Input({ addEventListener: (n: string, g: (e: any) => void) => void (f[n] = g) } as unknown as Window);
  inp.aimer = () => [0.5, 200];
  const key = (on: boolean, code: string): void => f[on ? 'keydown' : 'keyup']({ code, preventDefault() {}, target: null });
  /** 1フレーム進めて、できた入力を読む */
  const tick = () => {
    const w = inp.one();
    inp.endTick();
    return w;
  };
  return { inp, key, tick, blur: () => f.blur({}), focus: () => f.focus({}) };
}

test('狙いの角度と距離、一覧の番号は、入力の整数に入れて取り出せる', () => {
  const p = makePad(BTN.C | aimBits(1.2) | farBits(333), 0);
  assert.ok(Math.abs(p.aim! - 1.2) < 0.01 && Math.abs(p.far! - 333) <= 2);
  assert.equal(p.pick, null, '狙いの間は、番号としては読まない');
  assert.equal(makePad(BTN.C | aimBits(1.2), 0).far, null, 'スティックには距離が無い');
  assert.equal(makePad(farBits(1e9) | aimBits(0), 0).far, 511 * 4, '遠すぎても、あふれない');
  const q = pickBits(7);
  assert.equal(makePad(q, 0).pick, 7);
  assert.equal(makePad(q, q).pick, null, '続けて届いても、選ぶのは1回');
  assert.equal(makePad(pickBits(0), pickBits(7)).pick, 0);
  assert.equal(makePad(BTN.A, 0).pick, null);
});
test('ステージの左クリックは、狙いつきの縁の力。キーの縁の力には狙いが付かない', () => {
  const d = desk();
  d.inp.mouseAs = 'act';
  d.inp.pointer(300, 200, 1);
  let p = makePad(d.tick(), 0);
  assert.ok(p.pressed & BTN.C && p.aim !== null && Math.abs(p.far! - 200) <= 2);
  d.inp.pointer(300, 200, 0);
  p = makePad(d.tick(), BTN.C);
  assert.ok(!(p.held & BTN.C) && p.aim !== null, '放した瞬間も、狙いは残る(指さしは放した所に付く)');
  for (let i = 0; i < 8; i++) d.tick();
  d.key(true, 'KeyE');
  p = makePad(d.tick(), 0);
  assert.ok(p.pressed & BTN.C && p.aim === null);
  assert.equal(d.inp.hand, 'key');
});
test('1フレームに満たないクリックも拾う', () => {
  const d = desk();
  d.inp.mouseAs = 'act';
  d.inp.pointer(300, 200, 1);
  d.inp.pointer(300, 200, 0);
  assert.ok(d.tick() & BTN.C);
  assert.ok(!(d.tick() & BTN.C));
});
test('右を押したまま左を押しても、両方が届く。窓を離れたら全部放す', () => {
  const d = desk();
  d.inp.mouseAs = 'act';
  d.inp.pointer(300, 200, 2);
  assert.equal(d.tick() & (BTN.B | BTN.C), BTN.B);
  d.inp.pointer(301, 200, 3);
  assert.equal(d.tick() & (BTN.B | BTN.C), BTN.B | BTN.C);
  d.inp.pointer(301, 200, 2);
  assert.equal(d.tick() & (BTN.B | BTN.C), BTN.B);
  d.blur();
  assert.equal(d.tick() & (BTN.B | BTN.C), 0);
});
test('別の窓から戻るためのクリックでは、力が出ない', async () => {
  const d = desk();
  d.inp.mouseAs = 'act';
  d.blur();
  d.focus();
  d.inp.pointer(300, 200, 1);
  assert.equal(d.tick() & BTN.C, 0);
  d.inp.pointer(300, 200, 0);
  await new Promise((ok) => setTimeout(ok, 220));
  d.inp.pointer(300, 200, 1);
  assert.ok(d.tick() & BTN.C);
});
test('一覧を押した指が残っていても、ゲームに戻った瞬間に力は出ない', () => {
  const d = desk();
  d.inp.mouseAs = 'menu';
  d.inp.pointer(300, 200, 1);
  d.inp.pick(2);
  let p = makePad(d.tick(), 0);
  assert.equal(p.pick, 2);
  assert.equal(p.held & (BTN.A | BTN.B | BTN.C), 0);
  d.inp.mouseAs = 'act';
  d.tick();
  assert.equal(d.tick() & (BTN.A | BTN.B | BTN.C), 0, '押したまま場面が替わった');
  d.inp.pointer(300, 200, 0);
  for (let i = 0; i < 6; i++) d.tick();
  d.inp.pointer(300, 200, 1);
  p = makePad(d.tick(), 0);
  assert.ok(p.pressed & BTN.C, '押し直せば出る');
});
test('会話とミニゲームでは左が決定・右が戻る。読まない場面では何も起きない', () => {
  const d = desk();
  d.inp.mouseAs = 'tap';
  d.inp.pointer(10, 10, 1);
  assert.equal(d.tick() & 0xff, BTN.A);
  d.inp.pointer(10, 10, 0);
  d.tick();
  d.inp.pointer(10, 10, 2);
  assert.equal(d.tick() & 0xff, BTN.B);
  d.inp.pointer(10, 10, 0);
  d.inp.mouseAs = 'off';
  d.inp.pointer(10, 10, 1);
  assert.equal(d.tick(), 0);
});
test('画面のキー案内: ふだんはWASDのまわり、マウスを使う人にはマウスの絵', () => {
  useLabels(['key']);
  assert.deepEqual([labels.LEFT, labels.UP, labels.A, labels.B, labels.C, labels.CALL], ['A', 'W', 'Space', 'F', 'E', 'Q']);
  useLabels(['mouse']);
  assert.deepEqual([labels.LEFT, labels.A, labels.B, labels.C], ['A', 'Space', CLICK.R, CLICK.L]);
  useLabels(['key']);
});
test('選ぶ画面で押した物に決まり、まだの相方のカーソルも寄ってくる', () => {
  const q: Pick2 = { at: [0, 0], ready: [0, 0] };
  const rule = { n: 3, move: (n: number) => n };
  assert.equal(stepPick(q, [makePad(pickBits(2), 0), makePad(0, 0)], rule, () => {}), -1);
  assert.deepEqual(q, { at: [2, 2], ready: [1, 0] });
  assert.equal(stepPick(q, [makePad(0, 0), makePad(pickBits(9), 0)], rule, () => {}), -1, '一覧にない番号は無視する');
  assert.equal(stepPick(q, [makePad(0, 0), makePad(pickBits(2), 0)], rule, () => {}), 2);
});

const open = (id: string, rules: Record<string, any>, opt?: Record<string, any>): void => {
  registerStage({ id, ch: -1, name: 't', theme: 'me', music: 'ch3', rules, sections: [{ opt, map: `
PPPPPPPPPPPPPPPPPPPP
P..................P
P..................P
P..................P
P..................P
P..................P
P2.1..............P
PPPPPPPPPPPPPPPPPPPP` }] });
};
/** 人の肩から (x,y) を狙う入力 */
const at = (h: { x: number; y: number; w: number; h: number }, x: number, y: number): number => {
  const dx = x - (h.x + h.w / 2);
  const dy = y - (h.y + h.h * 0.4);
  return aimBits(Math.atan2(dy, dx)) | farBits(Math.hypot(dx, dy));
};
test('指さし: クリックした所に、すぐ印が付く。歩きながらでも足は止まらない', () => {
  open('aim-see', { see: true });
  const s = initPlat('aim-see', 1);
  let p = 0;
  const go = (w: number): void => {
    stepPlat(s, [makePad(w, p), makePad(0, 0)], () => {});
    p = w;
  };
  for (let i = 0; i < 30; i++) go(BTN.RIGHT);
  const v = s.h[0].vx;
  for (let i = 0; i < 3; i++) go(BTN.RIGHT | BTN.C | at(s.h[0], 420, 90));
  go(BTN.RIGHT | at(s.h[0], 420, 90));
  const m = seeOf(s).m.at(-1)!;
  assert.ok(Math.hypot(m.x - 420, m.y - 90) < 8, `印は ${m.x},${m.y}`);
  assert.ok(s.h[0].vx >= v - 0.01, '走ったまま');
});
test('指さし: 左右反対に見える人でも、クリックした所に付く。スティックは、見えている向きに合わせて反転する', () => {
  open('aim-mir', { see: true }, { mir: 0 });
  for (const mouse of [true, false]) {
    const s = initPlat('aim-mir', 1);
    let p = 0;
    const go = (w: number): void => {
      stepPlat(s, [makePad(w, p), makePad(0, 0)], () => {});
      p = w;
    };
    for (let i = 0; i < 10; i++) go(0);
    const h = s.h[0];
    if (mouse) {
      for (let i = 0; i < 3; i++) go(BTN.C | at(h, 420, 90));
      go(at(h, 420, 90));
      const m = seeOf(s).m.at(-1)!;
      assert.ok(Math.hypot(m.x - 420, m.y - 90) < 8, `印は ${m.x},${m.y}`);
    } else {
      for (let i = 0; i < 14; i++) go(BTN.C | aimBits(Math.PI)); // 画面の左へ倒す = 盤面では右
      assert.ok(seeOf(s).f[0].dx > 30, `指は ${seeOf(s).f[0].dx}`);
    }
  }
});
test('着替え: 「役を入れ替える」は、押している間も1回だけ。マウスでもキーでも', () => {
  const who = (name: string): Person => ({ name, look: { hat: 0, color: 0 } });
  for (const word of [pickBits(3), BTN.C]) {
    const w = newWorld(1, [who('あ'), who('い')], newProgress(), 0, endingScene());
    go(w, { t: 'hub' });
    for (let i = 0; i < 80; i++) director.step(w, 0, 0, () => {});
    assert.ok(w.scene.t === 'hub');
    w.scene.menu = { kind: 'closet', at: [0, 0], k: 0, ready: [0, 0] } as Menu;
    for (let i = 0; i < 10; i++) director.step(w, 0, 0, () => {});
    let n = 0;
    for (let i = 0; i < 30; i++) {
      const was = w.swap;
      director.step(w, i < 9 ? word : 0, 0, () => {});
      if (w.swap !== was) n++;
    }
    assert.equal(n, 1);
  }
});
test('自分で割り当てたキーは、ほかの働きの「はじめのキー」からは外れる', () => {
  const d = desk();
  d.inp.custom = { call: ['KeyF'] };
  d.key(true, 'KeyF');
  assert.equal(d.tick() & (BTN.CALL | BTN.B), BTN.CALL);
  useLabels(['key'], d.inp.custom);
  assert.deepEqual([labels.CALL, labels.B], ['F', 'X']);
  useLabels(['key']);
});
test('1台で2人: ヅレがキーを押しても、マウスで遊ぶミチの案内は変わらない', () => {
  const d = desk();
  d.inp.mouseAs = 'act';
  d.inp.pointer(300, 200, 1);
  d.inp.two();
  d.inp.endTick();
  assert.equal(d.inp.hand, 'mouse');
  d.inp.pointer(300, 200, 0);
  d.key(true, 'Slash');
  const [a, b] = d.inp.two();
  assert.ok(b & BTN.B && !(a & BTN.B));
  assert.equal(d.inp.hand, 'mouse');
  d.key(true, 'KeyG');
  d.inp.two();
  assert.equal(d.inp.hand, 'key');
});
test('穴: クリックした先の白い面に、自分の穴が開く', () => {
  open('aim-portal', { portal: true });
  const s = initPlat('aim-portal', 1);
  for (let i = 0; i < 20; i++) stepPlat(s, [makePad(0, 0), makePad(0, 0)], () => {});
  stepPlat(s, [makePad(BTN.C | at(s.h[0], 19 * 32, 3 * 32), 0), makePad(0, 0)], () => {});
  for (let i = 0; i < 60; i++) stepPlat(s, [makePad(0, 0), makePad(0, 0)], () => {});
  const o = portalOf(s).h[0]!;
  assert.ok(o && o.k === 'l' && Math.abs(o.c - 3 * 32) < 6, `穴は ${JSON.stringify(o)}`);
});
