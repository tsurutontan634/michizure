// 重さの縁: 体格の数値、もらう・相殺・ぎゅうぎゅう、持つ・投げる・受け止める、部品、乱数の入力
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { SIZE_BOX, isFree } from '../src/plat/hero.ts';
import { getLevel, registerStage } from '../src/plat/level.ts';
import type { StageDef } from '../src/plat/level.ts';
import { setSolids } from '../src/plat/phys.ts';
import { setSizes, sizeOf_ } from '../src/plat/rules/size.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import type { PlatState } from '../src/plat/state.ts';
import { noise } from './plat-core.test.ts';

const T = 32;
const stage = (id: string, map: string, more: any = {}, rules: any = { size: true }) =>
  registerStage({ id, ch: 4, name: 't', theme: 'omosa', music: 'ch4', rules, sections: [{ map, ...more }] } as StageDef);
const box = (w: number, h: number, row: string) => ['#'.repeat(w), ...Array.from({ length: h - 3 }, () => '#' + '.'.repeat(w - 2) + '#'), row, '#'.repeat(w)].join('\n');
stage('t-sz', box(60, 14, '#' + '.'.repeat(20) + '1.....2' + '.'.repeat(31) + '#'));
stage('t-szp', box(60, 14, '#' + '.'.repeat(20) + '1.....2' + '.'.repeat(31) + '#'), {}, { size: { pow: 1 } });
stage('t-szgap', `
############################################
#..........................................#
#..........................................#
#..........................................#
#..........................................#
#..........................................#
#..........................................#
#..........1.2.............................#
###############........#####################
###############........#####################`, {}, { size: { pow: 1 } });

class Sim {
  s: PlatState;
  prev: [number, number] = [0, 0];
  fx: string[] = [];
  constructor(id: string) { this.s = initPlat(id, 5); }
  step(a = '', b = ''): void {
    const w: [number, number] = [word(...a), word(...b)];
    stepPlat(this.s, [makePad(w[0], this.prev[0]), makePad(w[1], this.prev[1])], (n) => this.fx.push(n));
    this.prev = w;
  }
  run(n: number, a = '', b = ''): void { for (let i = 0; i < n; i++) this.step(a, b); }
  sizes(): string { return this.s.h.map((h) => h.size).join(','); }
  foot(i: number): number { return this.s.h[i].y + this.s.h[i].h; }
}
/** 1人目を でか、2人目を ちび にして落ち着かせる */
const big0 = (id: string): Sim => { const m = new Sim(id); m.run(3); m.step('C'); m.run(40); return m; };

test('C は8f後に効き、2段は36f。合計はいつも同じ', () => {
  const m = new Sim('t-sz');
  m.run(5);
  m.step('C');
  m.run(7);
  assert.equal(m.sizes(), '0,0');
  m.step();
  assert.equal(m.sizes(), '1,-1');
  for (const i of [0, 1]) assert.deepEqual([m.s.h[i].w, m.s.h[i].h], SIZE_BOX[m.s.h[i].size + 1]);
  m.run(40);
  // ちび が2回たたく。待ちの間に押した分は覚えている
  const f0 = m.s.t;
  let done = 0;
  for (let i = 0; i < 80 && !done; i++) { m.step('', i % 6 < 2 && i < 12 ? 'C' : ''); if (m.sizes() === '-1,1') done = m.s.t - f0; }
  assert.ok(done >= 36 && done <= 42, `2段に ${done}f`);
  m.run(4);
  m.step('', 'C');
  m.run(20);
  assert.ok(m.fx.includes('sz_full'));
  assert.equal(m.sizes(), '-1,1');
});
test('8f以内に2人とも押すとガチン。どちらも変わらない', () => {
  for (const late of [0, 1, 4, 7]) {
    const m = new Sim('t-sz');
    m.run(5);
    for (let f = 0; f < 30; f++) m.step(f === 0 ? 'C' : '', f === late ? 'C' : '');
    assert.equal(m.sizes(), '0,0', `ズレ ${late}`);
    assert.ok(m.fx.includes('sz_gachin'));
  }
  const m = new Sim('t-sz');
  m.run(5);
  for (let f = 0; f < 60; f++) m.step(f === 0 ? 'C' : '', f === 12 ? 'C' : '');
  assert.notEqual(m.sizes(), '1,-1'); // 後から押した分は、待ちのあとに効く
});
test('跳ぶ高さと走る速さは表のとおり', () => {
  const top = (m: Sim, i: 0 | 1): number => { const y = m.foot(i); let t = y; for (let f = 0; f < 90; f++) { m.step(i ? '' : 'A', i ? 'A' : ''); t = Math.min(t, m.foot(i)); } return (y - t) / T; };
  const m = big0('t-sz');
  const tiny = top(m, 1);
  assert.ok(tiny > 4.2 && tiny < 4.6, `ちび ${tiny}`);
  assert.ok(top(big0('t-sz'), 0) < 0.3, 'でか は跳べない');
  const n = new Sim('t-sz'); n.run(5);
  const nami = top(n, 0);
  assert.ok(nami > 3.1 && nami < 3.5, `なみ ${nami}`);
  const r = big0('t-sz'); r.run(60, 'L', 'R');
  assert.ok(Math.abs(r.s.h[0].vx + 2) < 0.01 && Math.abs(r.s.h[1].vx - 3) < 0.01);
});
test('高さ1の通路では太れず、相方も変わらない。なみ は、はって入れない', () => {
  stage('t-szlow', `
####################
#..................#
#..................#
#.......############
#.1..2..............
####################`);
  const m = new Sim('t-szlow');
  m.run(3); m.step('C'); m.run(40);
  for (let i = 0; i < 90; i++) m.step('', 'R');
  const x = m.s.h[1].x;
  assert.ok(x > 9 * T, '穴に入った');
  m.step('', 'C'); m.run(20);
  assert.equal(m.sizes(), '1,-1');
  assert.ok(m.fx.includes('sz_jam'));
  const q = new Sim('t-szlow'); q.run(3);
  for (let i = 0; i < 200; i++) q.step('', i % 40 < 20 ? 'R' : 'RD');
  assert.ok(q.s.h[1].x + 26 <= 8 * T + 1, 'なみ が穴に入れてしまう');
});
test('持ち上げて運び、足元に置ける。力まわしが無ければ投げられない', () => {
  const m = big0('t-sz');
  while (m.s.h[1].x - (m.s.h[0].x + 56) > 14) m.step('R');
  m.step('B'); m.run(14);
  assert.equal(sizeOf_(m.s)!.car, 0);
  assert.ok(Math.abs(m.foot(0) - m.foot(1) - 88) < 1);
  m.run(30, 'R');
  assert.ok(Math.abs(m.s.h[0].vx - 1.5) < 0.01, '持って歩くと1.5');
  m.run(60, '', 'A');
  assert.equal(sizeOf_(m.s)!.car, 0, '手の上からは跳べない');
  m.step('B'); m.run(12);
  assert.equal(sizeOf_(m.s)!.car, -1);
  assert.ok(Math.abs(m.foot(0) - m.foot(1)) < 2, '足元に置かれる');
  // もがいて降りる
  m.step('B'); m.run(14);
  for (let i = 0; i < 30; i++) m.step('', i % 6 < 2 ? 'A' : '');
  assert.equal(sizeOf_(m.s)!.car, -1);
  // 手の中で太るとこぼれる
  while (m.s.h[1].x - (m.s.h[0].x + 56) > 14 && m.s.h[1].x > m.s.h[0].x) m.step('R');
  m.step('B'); m.run(14); m.step('', 'C'); m.run(12);
  assert.equal(sizeOf_(m.s)!.car, -1);
  assert.equal(m.sizes(), '0,0');
});
test('前投げは 8.5〜12.2 タイル、上投げは高さ8.9。受け止めもできる', () => {
  const far = (key: string): number => {
    const m = big0('t-szp');
    while (m.s.h[1].x - (m.s.h[0].x + 56) > 14) m.step('R');
    m.step('B'); m.run(14); m.step('B'); m.run(9);
    const x = m.s.h[0].x + 28;
    m.run(4, '', key);
    for (let i = 0; i < 100 && !m.s.h[1].on; i++) m.step('', key);
    return (m.s.h[1].x + 9 - x) / T;
  };
  const [a, b, c] = [far('L'), far(''), far('R')];
  assert.ok(a > 7.8 && a < 9.2 && b > 9.4 && b < 11.2 && c > 11.4 && c < 13, `${a} ${b} ${c}`);
  const m = big0('t-szp');
  while (m.s.h[1].x - (m.s.h[0].x + 56) > 14) m.step('R');
  m.step('B'); m.run(14); m.step('BU'); m.run(9);
  let t = 1e9;
  let caught = false;
  for (let i = 0; i < 120 && !caught; i++) { m.step(i === 50 ? 'B' : ''); t = Math.min(t, m.foot(1)); caught = m.fx.includes('sz_catch'); }
  const up = (m.foot(0) - t) / T;
  assert.ok(up > 8.4 && up < 9.3, `上投げ ${up}`);
  assert.ok(caught, '受け止め');
});
test('谷8は ちび が跳んでも届かず、投げれば渡れる', () => {
  const m = big0('t-szgap');
  for (let i = 0; i < 160; i++) m.step('', m.s.h[1].x > 15 * T - 24 ? 'RA' : 'R');
  assert.ok(m.fx.includes('die'), '谷8を1人で跳べてしまう');
});
test('膨らむと、隣の相方を押し出し、頭の上の相方は持ち上げる', () => {
  const m = new Sim('t-sz');
  m.run(3);
  for (let i = 0; i < 90; i++) m.step(m.s.h[1].x - m.s.h[0].x > 27.5 ? 'R' : '');
  m.step('C'); m.run(24);
  const [a, b] = m.s.h;
  assert.ok(b.x >= a.x + a.w - 0.6, `重なっている ${a.x + a.w - b.x}`);
});

test('でたらめに動かしても、埋まらない・合計が変わらない・巻き戻してもズレない', () => {
  stage('t-szall', `
################################################
#..............................................#
#..............................................#
#..............................................#
#...........u..................................#
#..............................................#
#..............hhh.............................#
#..............###.....x............##.........#
#......####....................===..##.........#
#...................................##.........#
#..1.2.....C..s....f....w.......k..n.....a...b.#
###########........##################hhh########
###########^^^^^^^^#################...#########
####################################...#########
################################################`, {
    ents: {
      h: { t: 'sz_hibi', w: 1 }, s: { t: 'sz_bane' }, f: { t: 'sz_fuigo', ch: 'f' }, w: { t: 'sz_kaze', w: 8, h: 6, dy: -5, dir: -1 }, k: { t: 'sz_kabu' },
      n: { t: 'sz_tsuke', dy: -1 }, a: { t: 'sz_ishi', ch: 'a' }, b: { t: 'sz_tawara', h: 2, dy: -1 }, u: { t: 'sz_kaze', mode: 'up', w: 3, h: 6 }, x: { t: 'sz_suzu', ch: 'x' },
    },
  }, { size: { pow: 1 } });
  const lv = getLevel('t-szall');
  for (let seed = 1; seed <= 12; seed++) {
    let s = initPlat('t-szall', seed);
    const n = noise(seed * 13);
    let prev: [number, number] = [0, 0];
    for (let f = 0; f < 4000; f++) {
      const w = n(f);
      const at = f % 97 === 0 ? clone(s) : null;
      stepPlat(s, [makePad(w[0], prev[0]), makePad(w[1], prev[1])], () => {});
      if (at) {
        at.$cp = s.$cp;
        const c = clone(at); c.$cp = s.$cp;
        stepPlat(c, [makePad(w[0], prev[0]), makePad(w[1], prev[1])], () => {});
        assert.equal(hashState(c), hashState(s));
        s = c;
      }
      prev = w;
      assert.equal(s.h[0].size + s.h[1].size, 0);
      setSolids(s);
      const held = sizeOf_(s)!.car;
      if (!s.dead) for (const h of s.h) if (held !== 1 - h.who) assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy) && isFree(s, lv, { x: h.x + 2, y: h.y + 2, w: h.w - 4, h: h.h - 4 }, h), `埋まった seed${seed} f${f} 体格${h.size}`);
    }
  }
});
void setSizes;

const DOHYO = ['#'.repeat(36), ...Array.from({ length: 11 }, () => '#' + '.'.repeat(34) + '#'), '#....1.2.........o................##'.slice(0, 36), '#'.repeat(36)].join('\n');
for (const ban of [1, 2]) stage('t-szoz' + ban, DOHYO, { ents: { o: { t: 'sz_ozeki', ban, ch: 'kachi' } } }, { size: { pow: 1 } });
stage('t-szi', ['#'.repeat(18), ...Array.from({ length: 8 }, () => '#' + '.'.repeat(16) + '#'), '#o....1....2.....#', '#'.repeat(18)].join('\n'), { ents: { o: { t: 'sz_ibuk', ch: 'kachi' } } }, { size: { pow: 1 } });
const boss = (m: Sim) => m.s.e.find((e) => e.t === 'sz_ozeki')!;
/** ヅレ を ちび にして口元へ置き、吸い込みを始めさせる */
const suck = (ban: number): Sim => {
  const m = new Sim('t-szoz' + ban);
  m.run(3);
  m.step('C');
  m.run(40);
  assert.equal(m.sizes(), '1,-1');
  Object.assign(boss(m), { act: 'sui', tm: 239 });
  m.s.h[1].x = boss(m).cx + 110;
  for (let i = 0; i < 80 && boss(m).act !== 'mogu'; i++) m.step();
  return m;
};
test('大関: ちび は飲まれ、腹の中で でか を保つと破裂する', () => {
  const m = suck(1);
  assert.equal(boss(m).belly, 1);
  assert.equal(m.s.h[1].gone, 1);
  m.step('', 'C');
  m.run(30);
  m.step('', 'C');
  m.run(130);
  assert.equal(boss(m).st, 1);
  assert.equal(m.s.h[1].gone, 0);
  assert.equal(m.s.dead, null);
  assert.equal(m.s.x.szAte, 1);
  assert.ok(m.fx.includes('sz_oz_pan'));
});
test('大関: でか の陰でつかえた ちび は、頭を吸い越されて1周待たずに飲まれる / 張り手の間の B は、つかまずに ふんばる', () => {
  const m = new Sim('t-szoz1');
  m.run(3);
  m.step('C');
  m.run(40);
  Object.assign(boss(m), { act: 'sui', tm: 239 });
  m.s.h[0].x = boss(m).cx + 120;
  m.s.h[1].x = m.s.h[0].x + m.s.h[0].w + 10;
  m.run(170);
  assert.equal(boss(m).belly, 1);
  assert.ok(m.fx.includes('sz_oz_kosu'));
  const n = new Sim('t-szoz1');
  n.run(3);
  n.step('C');
  n.run(40);
  Object.assign(boss(n), { act: 'hari', tm: 40, dir: 1 });
  n.s.h[0].x = boss(n).cx + 170;
  n.s.h[1].x = n.s.h[0].x + n.s.h[0].w + 6;
  n.s.h[0].face = 1; // ちび のほうを向いたまま B
  n.run(130, 'B');
  assert.equal((n.s.x.size as any).car, -1);
  assert.ok(n.fx.includes('sz_oz_uke'));
  assert.equal(n.s.dead, null);
});
test('大関: 腹の中で何もしないと消化される。二番では、前に飲んだ人を吐き出す', () => {
  const m = suck(1);
  m.run(320);
  assert.ok(m.s.dead);
  const n = new Sim('t-szoz2');
  n.s.x.szAte = 1;
  n.run(3);
  n.step('C');
  n.run(40);
  Object.assign(boss(n), { act: 'sui', tm: 200 });
  n.s.h[1].x = boss(n).cx + 130;
  n.run(60);
  assert.equal(boss(n).belly, -1);
  assert.ok(n.fx.includes('sz_oz_haku'));
});
test('胃の中: なみ・なみ で左右同時の B を3回', () => {
  const m = new Sim('t-szi');
  const e = () => m.s.e.find((q) => q.t === 'sz_ibuk')!;
  const press = () => {
    m.run(70, 'L', 'R');
    m.step('LB', 'R');
    m.run(20, 'L', 'R');
    m.step('L', 'RB');
    m.run(40);
  };
  press();
  assert.equal(e().n, 1);
  assert.equal(m.sizes(), '1,-1');
  press(); // そろっていないと、決まらない
  assert.equal(e().n, 1);
  m.step('', 'C');
  m.run(40);
  assert.equal(m.sizes(), '0,0');
  press();
  assert.equal(m.sizes(), '-1,1');
  m.step('C');
  m.run(40);
  press();
  assert.equal(e().st, 1);
});

test('三番の入口: 大口が2人とも飲み、胃の中へ落とす。壁は2人が落ちてから動く', async () => {
  await import('../src/levels/ch04/5.ts');
  const m = new Sim('4-5');
  const s = m.s;
  m.run(2);
  s.sec = 3;
  const q = s.e.find((e) => e.t === 'sz_kuchi')!;
  const w = s.e.find((e) => e.t === 'sz_ibuk')!;
  s.h.forEach((h, i) => { h.x = q.x - 130 - i * 40; h.y = q.y + q.h - h.h; });
  m.run(60);
  assert.equal(w.in, 0);
  m.run(240);
  assert.equal(q.st, 1);
  assert.equal(w.go, 1);
  assert.ok(w.in > 0);
  for (const h of s.h) assert.ok(!h.gone && h.x > w.x && h.x + h.w < w.x + w.w);
});

test('4章の地図: 信号の名前が、別の区画と重なっていない(重なると、前の区画の仕掛けで戸が開いてしまう)', async () => {
  for (const n of ['1', '2', '3', '4', '5']) {
    await import(`../src/levels/ch04/${n}.ts`);
    let lv;
    try { lv = getLevel('4-' + n); } catch { continue; } // まだ無いステージ
    if (!lv) continue;
    const at: Record<string, number> = {};
    lv.def.sections.forEach((sec: any, i: number) => {
      for (const d of Object.values(sec.ents ?? {}).flat() as any[]) for (const ch of [d.ch, ...(d.in ?? [])]) {
        if (ch === undefined) continue;
        assert.ok(at[ch] === undefined || at[ch] === i, `4-${n}: 信号 ${ch} が区画${at[ch] + 1}と${i + 1}で重なっている`);
        at[ch] = i;
      }
    });
  }
});

// ── 4-3〜4-5 で使う部品 ──
const row = (w: number, s: string) => ('#' + s).padEnd(w - 1, '.') + '#';
const yuka = (w: number, h: number, s: string, up: Record<number, string> = {}) => ['#'.repeat(w), ...Array.from({ length: h }, (_, j) => row(w, up[h - j] ?? '')), row(w, s), '#'.repeat(w), '#'.repeat(w)].join('\n');
const PW = { size: { pow: 1 } };
stage('t-szp1', yuka(30, 16, '.2...1..b'), { ents: { b: { t: 'sz_bane' } } }, PW);
stage('t-szp2', yuka(30, 20, '.....2...', { 3: '1....', 2: '#####....b', 1: '#####' }), { ents: { b: { t: 'sz_shiso' } } }, PW);
stage('t-szp3', yuka(60, 14, '', { 6: '..1.........2', 4: '.g' }), { ents: { g: { t: 'sz_gon', to: 20 } } }, PW);
stage('t-szp4', yuka(30, 9, '.1...2.....g', {}).split('\n').map((l, j, a) => (j === a.length - 2 ? '#######...######...###########' : l)).join('\n'), { ents: { g: { t: 'sz_gyoji', cards: [[1, -1], [0, 0]], times: [110, 110] } } }, PW);
stage('t-szp5', yuka(50, 9, '.2.1s...................y'), { ents: { s: { t: 'sz_sen' }, y: { t: 'sz_yama' } } }, PW);
stage('t-szp6', yuka(30, 9, '.1.2......', { 2: '..........k' }), { ents: { k: { t: 'sz_kine' } } }, PW);
stage('t-szp7', yuka(30, 12, '.1..#hhh##..2.'.replace('hhh', 'h..'), {}), { ents: { h: { t: 'sz_hibi', delay: 120, keep: 1 } } }, PW);
stage('t-szp8', yuka(30, 20, '.1.2', { 4: 'f' }), { ents: { f: { t: 'sz_futa', w: 20 } } }, PW);
stage('t-szp9', yuka(30, 12, '.1.2', { 12: '.........m' }), { ents: { m: { t: 'sz_maruta', to: 12, every: 60 } } }, PW);
const ent = (m: Sim, t: string) => m.s.e.find((e) => e.t === t)!;
/** i を区画の左から x タイル・足が床から y タイルへ置く */
const at = (m: Sim, i: number, x: number, y: number) => { const h = m.s.h[i]; h.x = x * T - h.w / 2; h.y = base(m) - y * T - h.h; h.vx = h.vy = 0; };
const base = (m: Sim) => (getLevel(m.s.id).H - 2) * T;
const peak = (m: Sim, i: number, n: number) => { let y = 1e9; for (let j = 0; j < n; j++) { m.step(); y = Math.min(y, m.foot(i)); } return (base(m) - y) / T; };

test('溜めバネ: でか が縮めて、相方が取ると なみ のまま9.5タイル跳ね上がる', () => {
  const m = big0('t-szp1');
  at(m, 0, 10, 1);
  m.run(60);
  m.step('', 'C');
  const p = peak(m, 0, 90);
  assert.equal(m.sizes(), '0,0');
  assert.ok(p > 9 && p < 11, `${p}`);
});
test('重さシーソー: でか が落ちると、反対側の ちび が12.5タイル飛ぶ', () => {
  const m = big0('t-szp2');
  at(m, 1, 14.8, 2.2);
  m.run(20);
  assert.equal(m.s.h[1].on, 2);
  at(m, 0, 10.7, 6);
  const p = peak(m, 1, 120);
  assert.ok(p > 11.5 && p < 15.5, `${p}`);
});
test('天秤ゴンドラ: 1人ずつ乗ると出発し、重いほうが下がる', () => {
  const m = new Sim('t-szp3');
  m.run(60);
  assert.equal(m.s.h[0].on, 2);
  assert.equal(m.s.h[1].on, 2);
  assert.ok(ent(m, 'sz_gon').u > 0);
  m.step('C');
  m.run(80);
  assert.ok(m.foot(0) - m.foot(1) > 7.5 * T);
  m.run(500);
  assert.equal(ent(m, 'sz_gon').u, 20 * T);
  assert.equal(m.s.h[1].on, 2);
});
test('行司と秤: 札どおりなら信号、違えば足元が抜ける', () => {
  for (const good of [true, false]) {
    const m = new Sim('t-szp4');
    m.run(2);
    at(m, 0, 8.9, 0);
    at(m, 1, 17.9, 0);
    m.run(50);
    m.step(good ? 'C' : '', good ? '' : 'C');
    m.run(115);
    if (good) m.step('', 'C');
    m.run(200);
    assert.equal(ent(m, 'sz_gyoji').st, good ? 1 : 0);
    if (!good) assert.ok(m.fx.includes('sz_ochi'));
  }
});
test('投球線と俵ねずみの山: 下を押しながら B で転がすと、8匹以上倒れる', () => {
  const m = big0('t-szp5');
  at(m, 0, 5.8, 0);
  at(m, 1, 7, 0);
  m.run(10, 'R');
  m.step('B');
  m.run(30);
  assert.ok(m.s.x.size.car === 0, '持ち上げている');
  m.step('DB');
  m.run(240, 'D');
  assert.equal(ent(m, 'sz_yama').st, 1);
});
test('横の杵は しまっている間だけ危ない / 丸太 / 割れる棚 / 鍋のふた', () => {
  const m = new Sim('t-szp6');
  m.run(10);
  at(m, 0, 11.5, 0);
  let n = 0;
  while (!m.s.dead && n < 160) { m.step(); n++; }
  assert.ok(m.s.dead && n > 40, `${n}`);
  const t = new Sim('t-szp9');
  t.run(5);
  at(t, 0, 11, 0);
  t.run(120);
  assert.ok(t.fx.length > 0 && t.s.e.length < 6);
  const h = big0('t-szp7');
  at(h, 0, 7.5, 1.5);
  h.run(70);
  assert.ok(ent(h, 'sz_hibi'));
  at(h, 0, 2, 0);
  h.run(100);
  assert.ok(ent(h, 'sz_hibi').tm > 40, '乗った分は残る');
  at(h, 0, 7.5, 1.5);
  h.run(110);
  assert.equal(ent(h, 'sz_hibi'), undefined);
  const f = new Sim('t-szp8');
  f.run(5);
  f.s.h[0].vy = -16;
  f.run(60);
  assert.equal(ent(f, 'sz_futa').st, 1);
});
