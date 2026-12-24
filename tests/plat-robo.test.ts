// 9章 体: 設計書の数値(歩き、跳び、拳、盾、投げ、交代、一歩、よじ登り)、境目、同時押し、でたらめな操作
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { registerStage } from '../src/plat/level.ts';
import type { SectionDef } from '../src/plat/level.ts';
import type { PlatState } from '../src/plat/state.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { RB, cxOf, footOf } from '../src/plat/rules/robo-core.ts';
import type { Robo } from '../src/plat/rules/robo-core.ts';
import { noise } from './plat-core.test.ts';

await import('../src/levels/ch09/1.ts');
await import('../src/levels/ch09/2.ts');
await import('../src/levels/ch09/3.ts');
await import('../src/levels/ch09/4.ts');

const T = 32;
const F = 14;
/** 平らな地図。holes=穴の列 put=[列, 行, 文字] */
const map = (w: number, holes: number[] = [], put: [number, number, string][] = [[2, 13, 'C']]): string => {
  const g = Array.from({ length: 20 }, (_, r) => Array.from({ length: w }, (_, c): string => (r < F ? '.' : holes.includes(c) ? (r > 17 ? '~' : '.') : '#')));
  for (const [c, r, ch] of put) g[r][c] = ch;
  return '\n' + g.map((r) => r.join('')).join('\n') + '\n';
};
const stage = (id: string, m: string, ents: SectionDef['ents'] = {}, robo: any = true, opt: any = {}): void => {
  registerStage({ id, ch: 9, name: 't', theme: 'karada', music: 'ch9', rules: { robo }, sections: [{ map: m, ents, opt }] });
};
class Sim {
  s: PlatState;
  fx: string[] = [];
  p: [number, number] = [0, 0];
  constructor(id: string) { this.s = initPlat(id, 1); }
  get r(): Robo { return this.s.x.robo as Robo; }
  /** ミチ・ヅレのキーを n フレーム */
  run(a: string, b: string, n = 1, stop?: () => boolean): number {
    for (let f = 0; f < n; f++) {
      const w: [number, number] = [word(...a), word(...b)];
      stepPlat(this.s, [makePad(w[0], this.p[0]), makePad(w[1], this.p[1])], (n) => this.fx.push(n));
      this.p = w;
      if (stop?.()) return f + 1;
    }
    return n;
  }
  tap(a: string, b: string, n = 0): void { this.run(a, b); this.run('', '', n); }
}
const walls = (s: PlatState) => s.e.filter((e) => e.t === 'rwall' && !e.gone);

stage('t9-flat', map(60));
stage('t9-hole', map(60, [15, 16, 17, 18]));
stage('t9-wall', map(60, [], [[2, 13, 'C'], [9, 13, 'w']]), { w: { t: 'rwall', k: 'tawara', h: 6, hp: 4 } });
stage('t9-red', map(60, [], [[2, 13, 'C'], [6, 13, 'w']]), { w: { t: 'rwall', k: 'fuin', c: 0, h: 6 } });
stage('t9-step', map(40, [8]), {}, { mode: 'step' });
stage('t9-climb', map(24, [], [[11, 13, 'C']]), {}, { mode: 'climb' }, { climb: { x: 12, L: [0, 2, 4, 7], R: [1, 3, 5] } });
stage('t9-kami', map(40, [], [[2, 13, 'C'], [12, 13, 'k']]), { k: { t: 'kami', round: 1 } });
stage('t9-koro', map(40, [], [[12, 13, 'C'], [2, 13, 'o']]), { o: { t: 'rkoro' } });
for (const leg of [0, 1]) stage('t9-hako' + leg, map(40, [], [[12, 13, 'C'], [12, 8, 'h'], [12, 8, 'h'], [13, 8, '*']]), { h: { t: 'rhako', c: 1 } }, true, { leg });
stage('t9-taru', map(60, [], [[14, 13, 'C'], [15, 13, 't'], [40, 13, 'm']]), { t: { t: 'rmono', k: 'taru' }, m: { t: 'rwall', k: 'mon' } });
stage('t9-teppen', '\n' + ('.'.repeat(24) + '\n').repeat(12) + map(24, [], [[8, 13, 'C'], [1, 13, 'z'], [20, 13, 'G']]).slice(1), { z: { t: 'rteppen' } }, { mode: 'climb' }, { climb: { x: 12, L: [0, 2, 4], R: [1, 3, 5] } });
stage('t9-kami5', map(40, [], [[2, 13, 'C'], [27, 13, 'k']]), { k: { t: 'kami', round: 5 } });

test('歩きは最高 2.4、2人の位置はロボに合う', () => {
  const m = new Sim('t9-flat');
  m.run('', '', 5);
  assert.equal(m.r.w, 80);
  assert.equal(m.r.h, 116);
  m.run('R', '', 60);
  assert.ok(Math.abs(m.r.vx - RB.WALK) < 1e-6);
  for (const h of m.s.h) assert.ok(Math.abs(h.x + h.w / 2 - cxOf(m.r)) < 1e-6 && Math.abs(h.y + h.h - footOf(m.r)) < 1e-6);
});
test('腕の人の左右では歩かない。足の人のBは拳にならない', () => {
  const m = new Sim('t9-flat');
  m.run('', '', 5);
  const x = m.r.x;
  m.run('', 'R', 30);
  assert.equal(m.r.x, x);
  m.tap('B', '', 2);
  assert.equal(m.r.arms[0].ph, 0);
  assert.ok(m.r.sk > 0);
});
test('4幅の穴を跳べる。盾を構えていると跳べずに沈む', () => {
  const m = new Sim('t9-hole');
  m.run('', '', 5);
  m.run('R', '', 400, () => m.r.x + m.r.w >= 15 * T + 50);
  m.run('RA', '');
  m.run('R', '', 80);
  assert.equal(m.s.dead, null);
  assert.ok(cxOf(m.r) > 19 * T);
  const q = new Sim('t9-flat');
  q.run('', '', 5);
  q.run('', 'A', 12);
  assert.equal(q.r.sh, RB.SHIELD);
  const y = q.r.y;
  q.run('A', 'A', 10);
  assert.equal(q.r.y, y);
  assert.equal(q.r.stunK, 'gaku');
});
test('しゃがむと高さ76、離すと戻る', () => {
  const m = new Sim('t9-flat');
  m.run('', '', 5);
  m.run('D', '', 3);
  assert.equal(m.r.h, 76);
  assert.ok(Math.abs(footOf(m.r) - F * T) < 0.1);
  m.run('', '', 3);
  assert.equal(m.r.h, 116);
});
test('拳は3タイル先まで。続けて3発目は大振り(威力2)', () => {
  const m = new Sim('t9-wall');
  m.run('', '', 5);
  m.run('R', '', 300, () => 9 * T - m.r.x - m.r.w < 2.5 * T);
  m.run('', '', 20);
  const hp = [walls(m.s)[0].hp];
  for (let i = 0; i < 3; i++) {
    m.tap('', 'B');
    m.run('', '', 60, () => m.r.arms[0].ph === 0);
    hp.push(walls(m.s)[0]?.hp ?? 0);
  }
  assert.deepEqual(hp, [4, 3, 2, 0]);
  const far = new Sim('t9-wall');
  far.run('', '', 5);
  far.tap('', 'B', 40);
  assert.equal(walls(far.s)[0].hp, 4);
});
test('朱の壁は、ミチが腕の時だけ壊れる。Cは相方の返事で成立', () => {
  const m = new Sim('t9-red');
  m.run('', '', 5);
  for (let i = 0; i < 4; i++) m.tap('', 'B', 40);
  assert.equal(walls(m.s).length, 1);
  m.tap('C', '', 30);
  assert.equal(m.r.leg, 0);
  assert.ok(m.r.call.t > 0);
  m.tap('', 'C', 40);
  assert.equal(m.r.leg, 1);
  for (let i = 0; i < 3; i++) m.tap('B', '', 50);
  assert.equal(walls(m.s).length, 0);
  assert.ok(m.s.st.bensho[0] > 0);
});
test('Cを2人が同時に押しても、1回だけ入れ替わる。返事がなければ45fで消える', () => {
  const m = new Sim('t9-flat');
  m.run('', '', 5);
  m.tap('C', 'C', 60);
  assert.equal(m.r.leg, 1);
  const q = new Sim('t9-flat');
  q.run('', '', 5);
  q.tap('', 'C', 50);
  assert.equal(q.r.leg, 0);
  assert.equal(q.r.call.t, 0);
  assert.equal(q.s.st.musi[0], 1);
});
test('一歩: 後ろの足だけが前へ出る。同じ人が続けると股裂き', () => {
  const m = new Sim('t9-step');
  m.run('', '', 5);
  const [a, b] = m.r.st.f;
  assert.equal(b, a + 1);
  m.tap('R', '', 20);
  assert.deepEqual(m.r.st.f, [b + 1, b]);
  m.tap('R', '', 4);
  assert.equal(m.r.stunK, 'mata');
  assert.equal(m.s.st.matasaki[0], 1);
  m.run('', '', 60);
  m.tap('', 'A', 30);
  assert.deepEqual(m.r.st.f, [b + 1, b + 3]);
});
test('一歩: 2人が同時に押すと、しりもち。足は元に戻り、どちらの番でも同じ結果', () => {
  for (const turn of [0, 1]) {
    const m = new Sim('t9-step');
    m.run('', '', 5);
    if (turn) m.tap('R', '', 40);
    const f = [...m.r.st.f];
    m.tap('R', 'R', 4);
    assert.equal(m.r.stunK, 'siri');
    m.run('', '', 80);
    assert.deepEqual(m.r.st.f, f);
    assert.equal(m.r.stun, 0);
    assert.equal(m.s.dead, null);
  }
});
test('一歩: 穴へ踏み出すと落ちる', () => {
  const m = new Sim('t9-step');
  m.run('', '', 5);
  let i = 0;
  m.run('', '', 1);
  while (!m.s.dead && i++ < 12) m.tap(m.r.st.f[0] < m.r.st.f[1] ? 'R' : '', m.r.st.f[0] < m.r.st.f[1] ? '' : 'R', 40);
  assert.ok(m.s.dead);
});
test('よじ登り: 相方の手+2段まで。2人とも離すと、ねじ−1', () => {
  const m = new Sim('t9-climb');
  m.run('', '', 5);
  assert.deepEqual(m.r.cl.n, [0, 1]);
  m.tap('B', '', 22);
  assert.equal(m.r.cl.n[0], 2);
  m.tap('B', '', 22);
  assert.equal(m.r.cl.n[0], 2); // 4 は遠い
  m.tap('', 'B', 22);
  m.tap('B', '', 22);
  assert.equal(m.r.cl.n[0], 4);
  m.run('D', 'D', 40);
  assert.ok(m.r.hp < RB.HP);
});
test('ボス: はじめの3回は 上段・下段・正面 の順', () => {
  const m = new Sim('t9-kami');
  const seen: number[] = [];
  let st = 0;
  m.run('', '', 1600, () => {
    const e = m.s.e.find((q) => q.t === 'kami')!;
    if (e.st === 2 && st !== 2) seen.push(e.ak);
    st = e.st;
    m.r.hp = 3;
    return seen.length >= 3;
  });
  assert.deepEqual(seen, [0, 1, 2]);
});
test('二人パンチ: 片方だけだと出ない。40fずれても出る', () => {
  for (const [gap, ok] of [[-1, false], [0, true], [40, true]] as const) {
    const m = new Sim('t9-kami5');
    m.run('', '', 130, () => m.r.fin === 1);
    m.run('R', 'B', 600, () => cxOf(m.r) >= 18 * T);
    m.run('R', '', 60, () => cxOf(m.r) >= 20 * T + 4);
    m.r.vx = 0;
    if (gap === 0) m.run('B', 'B', 3);
    else {
      m.run('', 'B');
      m.run('', '', gap < 0 ? 60 : gap);
      if (gap > 0) m.run('B', '', 3);
    }
    m.run('', '', 30);
    assert.equal(m.s.e.find((q) => q.t === 'kami')!.st >= 8, ok, `ずれ ${gap}`);
  }
});
test('転がる俵は、その場で跳んでよけられる。猶予は15フレーム', () => {
  let ok = 0;
  for (let wait = 60; wait < 130; wait++) {
    const m = new Sim('t9-koro');
    m.run('', '', 200, () => m.s.e.some((q) => q.t === 'rtawara'));
    m.run('', '', wait);
    m.run('A', '', 3);
    m.run('', '', 110);
    if (m.r.hp === 3) ok++;
  }
  assert.ok(ok >= 15, `跳べるフレームは ${ok}`);
});
test('色の箱の具は、箱の色の人の拳でだけ取れる', () => {
  for (const [leg, ok] of [[0, true], [1, false]] as const) {
    const m = new Sim('t9-hako' + leg);
    m.run('', '', 10);
    for (let i = 0; i < 3; i++) m.run(leg ? 'UB' : '', leg ? '' : 'UB', 3), m.run('', '', 40);
    assert.equal(m.s.e.some((q) => q.t === 'gu'), !ok);
  }
});
test('火薬樽を門から離れて置いても、同じ所に次の樽が降ってくる', () => {
  const m = new Sim('t9-taru');
  m.run('', '', 30);
  m.run('', 'B', 3);
  m.run('', '', 20);
  assert.ok(m.r.held >= 0);
  m.run('', 'B', 3);
  m.run('L', '', 1);
  m.run('L', '', 20);
  const old = m.s.e.find((q) => q.t === 'rmono')!.id;
  m.run('L', '', 160);
  m.run('', '', 140);
  const now = m.s.e.find((q) => q.t === 'rmono')!;
  assert.notEqual(now.id, old);
  assert.equal(now.st, 0);
  assert.equal(footOf(m.r), now.y + now.h);
});
test('天守の頂上: 2人の手が上に着くと場面が始まり、鳥居が開いて終わる', () => {
  const m = new Sim('t9-teppen');
  for (let i = 0; i < 6; i++) m.run('B', '', 3), m.run('', '', 22), m.run('', 'B', 3), m.run('', '', 22);
  assert.equal(m.r.cl.end, 1);
  m.run('D', 'D', 200); // 何を押しても、ずり落ちない
  assert.equal(m.r.hp, 3);
  m.run('', '', 400, () => !!m.s.over);
  assert.ok(m.s.over);
});
test('でたらめな操作でも壊れず、やり直しても同じになる', () => {
  for (const id of ['9-1', '9-2', '9-3', '9-4', 't9-climb', 't9-kami']) {
    const run = (back: boolean): string => {
      let s = initPlat(id, 5);
      const n = noise(3);
      let p: [number, number] = [0, 0];
      for (let f = 0; f < 2400; f++) {
        const w = n(f);
        if (back && f % 400 === 200) s = clone(s);
        stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
        p = [w[0], w[1]];
      }
      return String(hashState(s));
    };
    assert.equal(run(true), run(false), id);
  }
});
