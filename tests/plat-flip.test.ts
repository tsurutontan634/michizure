// 1章 跳ねの縁: 予告・取り消し・柏手・ふんばり・どすん・だれのせい、章の部品
import assert from 'node:assert/strict';
import test from 'node:test';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { registerStage } from '../src/plat/level.ts';
import type { StageDef } from '../src/plat/level.ts';
import { FLIP } from '../src/plat/rules/flip.ts';
import type { Ent, PlatState } from '../src/plat/state.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { noise } from './plat-core.test.ts';

const T = 32;
/** 1区画の小さな地図を作る。rows は 下から2段目(足元の行)まで、その下は床 */
function stage(id: string, rows: string[], ents: Record<string, unknown> = {}, rules: unknown = { flip: true }, floor = '#'): void {
  const w = Math.max(...rows.map((r) => r.length), 30);
  const pad = Array.from({ length: 18 - rows.length }, () => '.'.repeat(w));
  const map = [...pad, ...rows.map((r) => r.padEnd(w, '.')), ...Array.from({ length: 4 }, () => floor.padEnd(w, '#'))].join('\n');
  registerStage({ id, ch: 1, name: 't', theme: 'hane', music: 'ch1', rules, sections: [{ map: `\n${map}\n`, ents }] } as unknown as StageDef);
}
class Run {
  s: PlatState;
  w = [0, 0];
  fx: [string, number, number][] = [];
  constructor(id: string) {
    this.s = initPlat(id, 7);
    this.go(30);
    this.fx = [];
  }
  one(a = 0, b = 0): void {
    stepPlat(this.s, [makePad(a, this.w[0]), makePad(b, this.w[1])], (n, _x, _y, p, q) => this.fx.push([n, p ?? 0, q ?? 0]));
    this.w = [a, b];
  }
  go(n: number, a = 0, b = 0): this {
    for (let i = 0; i < n; i++) this.one(a, b);
    return this;
  }
  /** 主役 i を列 c に立たせる(足が行 r の上) */
  put(i: 0 | 1, c: number, r = 18): void {
    const h = this.s.h[i];
    h.x = c * T + T / 2 - h.w / 2;
    h.y = r * T - h.h;
    h.vx = h.vy = 0;
    h.on = 1;
    h.gone = 0 as typeof h.gone;
  }
  ent(t: string): Ent {
    return this.s.e.find((e) => e.t === t)!;
  }
  has(n: string): boolean {
    return this.fx.some((f) => f[0] === n);
  }
}
const A = word('A');
const B = word('B');
const C = word('C');

stage('t-flip', ['..1.2.........................'], {}, { flip: true }, '#######rrr###bbb##############');
stage('t-flip0', ['..1.2.........................'], {}, { flip: { clap: false } });

test('予告は15フレーム。ちょうどその時に入れ替わる', () => {
  const r = new Run('t-flip');
  r.one(A);
  assert.equal(r.s.x.flip.t > 0, true);
  let n = 0;
  while (r.s.flip === 0 && n < 60) (r.one(A), n++);
  assert.ok(Math.abs(n - FLIP.DELAY) <= 1, `${n}F`);
  assert.equal(r.s.x.flip.last, 0);
  assert.ok(r.s.x.flip.mark > 170);
});

test('2人がずれて跳ぶ: 予告のうちなら取り消し、過ぎれば2回入れ替わる', () => {
  for (const [gap, n] of [[0, 0], [5, 0], [13, 0], [18, 2], [28, 2]] as const) {
    const r = new Run('t-flip');
    for (let f = 0; f < 70; f++) r.one(f < 8 ? A : 0, f >= gap && f < gap + 8 ? A : 0);
    assert.equal(r.fx.filter((q) => q[0] === 'flip').length, n, `ずれ${gap}F`);
    assert.equal(r.s.flip, 0);
    assert.equal(r.has('flip_cancel'), n === 0);
    assert.deepEqual(r.s.st.pitari ?? [0, 0], n ? [0, 0] : [1, 1]);
  }
});

test('柏手: 入れ替わる。28フレーム動けない。空中では打てない。相方のジャンプを打ち消せる', () => {
  const r = new Run('t-flip');
  const x = r.s.h[0].x;
  r.one(C);
  r.go(FLIP.CLAP - 3, word('L'));
  assert.equal(r.s.h[0].x, x);
  assert.equal(r.s.flip, 1);
  r.go(12, word('L'));
  assert.ok(r.s.h[0].x < x);
  const q = new Run('t-flip');
  q.go(8, 0, A);
  q.go(4, C);
  q.go(30);
  assert.equal(q.s.flip, 0);
  assert.deepEqual(q.s.st.aite, [1, 0]);
  const air = new Run('t-flip');
  air.go(6, A);
  air.go(24, C);
  assert.equal(air.fx.filter((f) => f[0] === 'kashiwade').length, 0);
});

test('clap:false なら手が鳴るだけ', () => {
  const r = new Run('t-flip0');
  r.go(4, C);
  r.go(30);
  assert.equal(r.s.flip, 0);
  assert.ok(r.has('pechi'));
});

test('足元が消えると落ちて、入れ替えた人のせいになる', () => {
  const r = new Run('t-flip');
  r.put(1, 8);
  r.go(5);
  r.go(6, A);
  r.go(14);
  assert.ok(r.fx.some((f) => f[0] === 'flip_ochi' && f[1] === 1 && f[2] === 0));
  assert.ok(r.s.h[1].pushT > 0);
  assert.deepEqual(r.s.st.oops, [1, 0]);
});

test('ふんばり: 消えた床に90フレームだけ残る。実体に戻れば助かる', () => {
  const r = new Run('t-flip');
  r.put(1, 8);
  r.go(5);
  r.go(10, 0, B);
  r.go(6, A, B);
  r.go(12, 0, B);
  assert.equal(r.s.flip, 1);
  const y = r.s.h[1].y;
  let n = r.s.x.flip.br[1];
  while (r.s.x.flip.br[1] > 0 && n < 200) (r.one(0, B), (n = Math.max(n + 1, 0)));
  assert.ok(Math.abs(n - FLIP.BRACE) <= 3, `${n}F`);
  r.go(10);
  assert.ok(r.s.h[1].y > y + 4);
  const q = new Run('t-flip');
  q.put(1, 8);
  q.go(5);
  q.go(10, 0, B);
  q.go(6, A, B);
  q.go(50, 0, B);
  q.go(2, C, B);
  q.go(40, 0, B);
  assert.equal(q.s.flip, 0);
  assert.ok(q.has('benkei_ok'));
  assert.ok(q.s.h[1].on > 0);
});

test('どすん: 相方を乗せたまま跳ぶと、着地でもう1回入れ替わる', () => {
  const r = new Run('t-flip');
  r.put(0, 11);
  r.put(1, 11, 18);
  r.s.h[1].y = r.s.h[0].y - r.s.h[1].h - 2;
  r.s.h[1].on = 0;
  r.go(20);
  assert.equal(r.s.h[1].on, 3);
  r.fx = [];
  r.go(8, A);
  r.go(80);
  assert.ok(r.has('dosun'));
  assert.equal(r.fx.filter((f) => f[0] === 'flip').length, 2);
  assert.equal(r.s.flip, 0);
});

stage('t-mochi', ['..1.2...m....s....'], { m: { t: 'mochi' }, s: { t: 'stand', ch: 1 } });
test('餅: くっついたら跳べない・打てない。相方が受け取れる。台に置ける', () => {
  const r = new Run('t-mochi');
  r.put(0, 8);
  r.go(4);
  assert.equal(r.s.h[0].hold, r.ent('mochi').id);
  const y = r.s.h[0].y;
  r.go(6, A);
  assert.equal(r.s.h[0].y, y);
  r.go(4, C);
  r.go(4, B);
  r.go(30);
  assert.equal(r.s.h[0].hold, r.ent('mochi').id);
  assert.equal(r.s.flip, 0);
  r.put(1, 9);
  r.s.h[1].face = -1;
  r.go(3, 0, B);
  assert.equal(r.s.h[1].hold, r.ent('mochi').id);
  assert.equal(r.s.h[0].hold, -1);
  r.go(20);
  r.put(1, 13);
  r.go(3);
  assert.equal(r.s.h[1].hold, -1);
  assert.equal(r.s.sig[1] > 0, true);
});

stage('t-frog', ['..1.2...f....p....'], { f: { t: 'frog' }, p: { t: 'pot', ch: 1 } });
test('カエル: 180Fごとに入れ替える。抱けば黙り、360Fで暴れ、壺に入る', () => {
  const r = new Run('t-frog');
  r.go(400);
  assert.equal(r.fx.filter((f) => f[0] === 'frog_kero').length, 2);
  r.put(0, 7);
  r.s.h[0].face = 1;
  r.go(3, B);
  assert.equal(r.s.h[0].hold, r.ent('frog').id);
  r.fx = [];
  r.go(330);
  assert.equal(r.has('frog_kero'), false);
  r.go(40);
  assert.ok(r.has('frog_abare'));
  assert.equal(r.s.h[0].hold, -1);
  const q = new Run('t-frog');
  q.put(0, 7);
  q.s.h[0].face = 1;
  q.go(3, B);
  q.put(0, 13);
  q.go(3);
  assert.ok(q.s.sig[1] > 0);
  q.fx = [];
  q.go(400);
  assert.equal(q.has('frog_kero'), false);
});

stage('t-metro', ['..1.2...M.........'], { M: { t: 'metro', seq: [90, 75, 75] } });
test('檻のカエル: 拍子どおりに鳴いて、終わる', () => {
  const r = new Run('t-metro');
  const at: number[] = [];
  for (let f = 0; f < 600; f++) {
    r.fx = [];
    r.one();
    if (r.has('frog_kero')) at.push(f);
  }
  assert.equal(at.length, 3);
  assert.deepEqual([at[1] - at[0], at[2] - at[1]], [75, 75]);
});

stage('t-duo', ['..1.2.............'], { d: { t: 'duo', w: 6, pow: 12, ch: 1 } }, { flip: true }, '########d.....####');
test('そろい板: 着地の差30Fまでは打ち上げ、超えると小さく浮くだけ', () => {
  for (const [gap, ok] of [[0, true], [28, true], [36, false], [60, false]] as const) {
    const r = new Run('t-duo');
    const drop = (i: 0 | 1, c: number): void => {
      r.put(i, c, 16);
      r.s.h[i].on = 0;
    };
    drop(0, 9);
    r.go(gap);
    drop(1, 12);
    r.go(24);
    assert.equal(r.has('duo_kan'), ok, `差${gap}F`);
    assert.equal(r.has('duo_suka'), !ok, `差${gap}F`);
  }
});

stage('t-omochi', ['..1.2...o.........'], { o: { t: 'omochi', w: 6, up: 5, ch: 1 } });
test('大餅: 交互に6回つくとふくらむ。続けて踏むとしぼむ。2人乗ると上がる', () => {
  const r = new Run('t-omochi');
  const step = (i: 0 | 1, wait: number): void => {
    r.put(i, 10, 15);
    r.s.h[i].on = 0;
    r.s.h[i].vy = 2;
    r.go(12);
    r.put(i, i ? 4 : 2);
    r.go(wait - 12);
  };
  for (let n = 0; n < 4; n++) step((n & 1) as 0 | 1, 60);
  assert.equal(r.ent('omochi').n, 4);
  step(1, 15);
  step(0, 20);
  assert.ok(r.ent('omochi').n < 5);
  while (r.ent('omochi').st === 0 && r.s.f < 3000) step((1 - r.ent('omochi').last) as 0 | 1, 60);
  assert.equal(r.ent('omochi').st, 1);
  r.put(0, 9, 17);
  r.put(1, 12, 17);
  const y = r.s.h[0].y;
  r.go(140);
  assert.equal(r.ent('omochi').st, 3);
  assert.ok(Math.abs(y - r.s.h[0].y - 5 * T) < 12);
  assert.ok(r.s.sig[1] > 0);
});

stage('t-gama', ['........................................', '......G.................................', '........................................', '........................................', '..1.2...................................'], { G: { t: 'gama', legs: 1, ch: 1 } }, { flip: true }, '#'.repeat(40));
test('大ガマ: 背中でそろって着地すると15.5タイル跳び、1回だけ入れ替わる', () => {
  const r = new Run('t-gama');
  const x = r.ent('gama').x;
  const top = r.ent('gama').y / T;
  r.put(0, 8, top - 1);
  r.put(1, 11, top - 1);
  r.s.h[0].on = r.s.h[1].on = 0;
  r.go(130);
  assert.ok(Math.abs(r.ent('gama').x - x - 15.5 * T) < 1);
  assert.equal(r.fx.filter((f) => f[0] === 'flip').length, 1);
  assert.ok(r.s.h[0].on && r.s.h[1].on && !r.s.dead);
  assert.ok(r.s.h[0].x > x + 15.5 * T);
  assert.ok(r.s.sig[1] > 0);
});

stage('t-gauge', ['..1.2...g..a..b...'], { g: { t: 'gauge', in: [1, 2], time: 100, ch: 3 }, a: { t: 'btn', ch: 1 }, b: { t: 'btn', ch: 2 } });
test('ためゲージ: 2つ同時に踏んだ間だけ増え、減らない', () => {
  const r = new Run('t-gauge');
  r.put(0, 11);
  r.go(60);
  assert.equal(r.ent('gauge').n, 0);
  r.put(1, 14);
  r.go(60);
  const n = r.ent('gauge').n;
  assert.ok(n > 50);
  r.put(1, 4);
  r.go(60);
  assert.ok(r.ent('gauge').n - n <= 2);
  r.put(1, 14);
  r.go(60);
  assert.ok(r.s.sig[3] > 0);
});

stage('t-himo', ['..h...h...........', '..................', '..................', '..................', '..1.2.............'], { h: { t: 'himo', up: 4, ch: 1 } });
test('つりひも: 片方だけなら手がすべる。2人そろうと巻き上がる', () => {
  const r = new Run('t-himo');
  const [a, b] = r.s.e.filter((e) => e.t === 'himo');
  const at = (i: 0 | 1, e: Ent): void => {
    r.put(i, e.x / T, (e.y + e.h) / T);
    r.s.h[i].on = 0;
  };
  at(0, a);
  r.go(5);
  assert.equal(a.who, 0);
  r.go(250);
  assert.equal(a.who, -1);
  r.go(60);
  at(0, a);
  r.go(20);
  at(1, b);
  r.go(110);
  assert.ok(r.has('himo_maki') && r.has('himo_top'));
  assert.ok(r.s.sig[1] > 0);
});

stage('t-daruma', ['...D......1.2...............................'], { D: { t: 'daruma', start: 8, sink: 21, pts: [[4, 18]], rest: 1 }, e: { t: 'dsig', n: 1, ch: 1 } }, { flip: true }, '#'.repeat(44));
test('大だるま: 転がって追い、触れるとやられる', () => {
  const r = new Run('t-daruma');
  assert.equal(r.ent('daruma').st, 1);
  for (let f = 0; f < 300 && !r.s.dead; f++) r.one();
  assert.ok(r.s.dead);
});

// ── 1-4、1-5 で足した部品 ──
stage('t-kaze', ['..1.2.........................'.replace('.', 'w')], { w: { t: 'kaze', w: 20, h: 1, fx: -0.8, max: 5, onT: 54, offT: 100, pre: 45 } });
test('向かい風: 45F前に知らせ、立っていると流され、ふんばると動かない', () => {
  const q = new Run('t-kaze');
  q.put(0, 10);
  q.put(1, 14);
  const at = [q.s.h[0].x, q.s.h[1].x];
  while (!q.has('kaze_mae')) q.go(1, B, 0);
  assert.ok(Math.abs(q.s.h[1].x - at[1]) < 1);
  q.go(44, B, 0);
  assert.equal(q.has('kaze_fuku'), false);
  q.go(20, B, 0);
  assert.ok(q.has('kaze_fuku'));
  assert.ok(Math.abs(q.s.h[0].x - at[0]) < 1, 'ふんばる人は動かない');
  assert.ok(q.s.h[1].x < at[1] - 20, '忘れた人は流される');
});
test('頭の上でふんばっても、相方がどいたら落ちる', () => {
  const q = new Run('t-flip');
  q.put(0, 4);
  q.put(1, 4);
  q.s.h[1].y -= q.s.h[0].h;
  q.go(4);
  assert.equal(q.s.h[1].on, 3);
  q.go(4, 0, B);
  assert.equal(q.s.h[1].grab, 2);
  q.go(60, word('L'), B);
  assert.equal(q.s.h[1].on, 1, '床まで落ちている');
});
stage('t-kaki', ['....K.............', '..h...h...........', '..................', '..................', '..................', '..1.2.............'], { h: { t: 'himo', up: 3, ch: 1 }, K: { t: 'kaki', w: 4, h: 5 } });
test('書き初め: 2人が紐で巻き上げると、1回だけ仕上がる', () => {
  const q = new Run('t-kaki');
  q.put(0, 2);
  q.put(1, 6);
  q.go(10);
  assert.equal(q.ent('kaki').u, 0);
  q.go(25, A, A);
  q.go(200);
  assert.equal(q.ent('kaki').u, 1);
  assert.equal(q.fx.filter((f) => f[0] === 'kaki_go').length, 1);
  assert.equal(q.fx.filter((f) => f[0] === 'kaki_deki').length, 1);
});

test('でたらめな入力でも壊れず、同じ入力なら同じ結果', () => {
  for (const id of ['t-flip', 't-mochi', 't-frog', 't-duo', 't-omochi', 't-gama', 't-himo']) {
    const r = new Run(id);
    const n = noise(3);
    let mid: { s: PlatState; w: number[] } | null = null;
    const log: [number, number][] = [];
    for (let f = 0; f < 2400; f++) {
      if (f === 1200) mid = { s: clone(r.s), w: [...r.w] };
      const [a, b] = n(f);
      r.one(a, b);
      if (mid) log.push([a, b]);
      for (const h of r.s.h) assert.ok(Number.isFinite(h.x) && Number.isFinite(h.y), `${id} ${f}`);
    }
    // 途中からやり直しても、同じ所へ着く(巻き戻しの確かめ)
    const q = new Run(id);
    q.s = mid!.s;
    q.w = mid!.w;
    for (const [a, b] of log) q.one(a, b);
    assert.equal(hashState(q.s), hashState(r.s), id);
  }
});
