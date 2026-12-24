// 8章 穴の縁: 設計書の表の数値、入れる・入れないの境目、2人が同時に押したとき、でたらめな操作で壊れないこと
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimBits, makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { getLevel, registerStage } from '../src/plat/level.ts';
import type { StageDef } from '../src/plat/level.ts';
import { isFree } from '../src/plat/hero.ts';
import { portalOf, PO } from '../src/plat/rules/portal.ts';
import type { Face, Hole } from '../src/plat/rules/portal.ts';
import { ENTS } from '../src/plat/reg.ts';
import type { PlatState } from '../src/plat/state.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { noise } from './plat-core.test.ts';

const T = 32;
const row = (s: string, n: number): string[] => Array.from({ length: n }, () => s);
const stage = (id: string, map: string[], ents: any = {}, o: any = {}): void => {
  registerStage({ id, ch: 8, name: 't', theme: 'ana', music: 'ch8', rules: { portal: true }, sections: [{ map: map.join('\n'), ents, ...o }] } as StageDef);
};
// 高い部屋。床と左右の壁と天井が白い
stage('t-po-tall', ['P'.repeat(40), ...row(`P${'.'.repeat(38)}P`, 28), `P1.2${'.'.repeat(35)}P`, 'P'.repeat(40)]);
stage('t-po-mix', [
  '#PPPPPPPPP####################',
  ...row('P............................P', 3),
  'P......==........PPPP........P',
  ...row('P............................P', 3),
  'P...###.....a................P',
  ...row('P............................P', 3),
  'P1.2......d......k....m......P',
  'PPPPP#..............PPPP..####',
  '#####~~~~~~~~~~~~~~~~~~~~~####',
], {
  a: { t: 'po_koshi', w: 2, h: 3 },
  d: { t: 'po_donden', w: 5, dy: 1, on: 50, off: 30 },
  k: { t: 'po_kami', w: 3, dy: 1, delay: 20, back: 60 },
  m: { t: 'mover', w: 3, white: 'U', path: [[-6, -4]], spd: 2 },
});

const put = (s: PlatState, i: 0 | 1, k: Face, p: number, c: number): void => {
  portalOf(s).h[i] = { k, p, c, ent: -1, dp: 0, dc: 0, t: 0 } as Hole;
};
class Run {
  s: PlatState;
  p: [number, number] = [0, 0];
  fx: string[] = [];
  constructor(id: string, seed = 1) { this.s = initPlat(id, seed); }
  go(n: number, a = 0, b = 0): this {
    for (let k = 0; k < n; k++) {
      stepPlat(this.s, [makePad(a, this.p[0]), makePad(b, this.p[1])], (q) => { this.fx.push(q); });
      this.p = [a, b];
    }
    return this;
  }
  at(i: 0 | 1, col: number, foot: number): this {
    const h = this.s.h[i];
    h.x = col * T - h.w / 2;
    h.y = foot * T - h.h;
    h.vx = h.vy = 0;
    h.on = 0;
    h.coy = 0;
    return this;
  }
}

const B = 30; // 床の行
test('落ちた高さと、床の穴から上がる高さ(設計書の表)', () => {
  for (const [fall, v, up] of [[4, 12.2, 5], [6, 15.1, 7.5], [8, 17.4, 10], [9, 18, 10.7], [12, 18, 10.7], [14, 18, 10.7]]) {
    const r = new Run('t-po-tall');
    put(r.s, 0, 'f', B * T, 10 * T);
    put(r.s, 1, 'f', B * T, 30 * T);
    r.at(1, 5, B).go(1).at(0, 10.3, B - fall);
    let top = 1e9;
    let sp = 0;
    for (let k = 0; k < 120; k++) {
      const vy = r.s.h[0].vy;
      r.go(1);
      if (r.s.h[0].vy < 0 && vy > 0 && !sp) sp = -r.s.h[0].vy;
      if (r.s.h[0].x > 20 * T) top = Math.min(top, r.s.h[0].y + 34);
    }
    assert.ok(Math.abs(sp - v) < 0.7, `${fall}タイル落ちた速さ ${sp.toFixed(1)}(表は${v})`);
    const h = B - top / T;
    assert.ok(Math.abs(h - up) < 0.45, `${fall}タイル落ちて ${h.toFixed(2)} 上がる(表は${up})`);
  }
});
test('袖を広げると勢いが消える', () => {
  const r = new Run('t-po-tall');
  put(r.s, 0, 'f', B * T, 10 * T);
  put(r.s, 1, 'f', B * T, 30 * T);
  r.at(1, 5, B).at(0, 10, B - 12);
  let top = 1e9;
  let n = 0;
  let n0 = 0;
  for (let k = 0; k < 130; k++) {
    const before = portalOf(r.s).run[0] === 0 && !n0;
    r.go(1, before ? word('B') : 0);
    if (r.s.h[0].x < 20 * T && !n0) n++;
    else n0 = 1;
    if (n0) top = Math.min(top, r.s.h[0].y + 34);
  }
  assert.ok(n > 74 && n < 90, `12タイルを ${n} フレーム(表は81)`);
  assert.ok(B - top / T < 1.9, `上がるのは ${(B - top / T).toFixed(2)}(表は1.4)`);
});
test('壁から飛び出した弾丸の、下がり方(設計書の表)', () => {
  for (const [fall, tab] of [[4, [1.3, 2.9, 6.7]], [6, [0.9, 1.6, 3.4, 6.7]], [9, [0.6, 1.2, 2.1, 3.7]]] as const) {
    const r = new Run('t-po-tall');
    put(r.s, 0, 'f', B * T, 20 * T);
    put(r.s, 1, 'r', 1 * T, 8 * T);
    r.at(1, 5, B).at(0, 20, B - fall);
    const got: number[] = [];
    for (let k = 0; k < 150; k++) {
      const x0 = r.s.h[0].x;
      r.go(1);
      const x = r.s.h[0].x + 13;
      if (portalOf(r.s).run[0] < 1) continue;
      for (const m of [10, 14, 18, 22]) if (x0 + 13 < (m + 1) * T && x >= (m + 1) * T && x0 < 25 * T) got.push((r.s.h[0].y + 34) / T - 9);
    }
    tab.forEach((want, j) => assert.ok(got[j] !== undefined && Math.abs(got[j] - want) < 0.75 + want * 0.14, `${fall}落ちて ${10 + j * 4}先: ${got[j]?.toFixed(2)} 下がる(表は${want})`));
  }
});
test('口の境目: 中心から23pxまでは入り、それより外は床に立つ', () => {
  for (const [d, ok] of [[22, 1], [-22, 1], [25, 0], [-25, 0]] as const) {
    const r = new Run('t-po-tall');
    put(r.s, 0, 'f', B * T, 10 * T);
    put(r.s, 1, 'f', B * T, 30 * T);
    r.at(1, 5, B).at(0, 10 + d / T, B);
    r.s.h[0].on = 1; // 立っている(落ちてくる人だけが中心へ寄る)
    r.go(3);
    assert.equal(r.s.h[0].x > 20 * T, !!ok, `ずれ ${d}px`);
  }
});
test('片方しか開いていない穴は、ただの床。通った直後8フレームは入れない', () => {
  const r = new Run('t-po-tall');
  put(r.s, 0, 'f', B * T, 10 * T);
  r.at(1, 5, B).at(0, 10, B).go(20);
  assert.ok(r.s.h[0].on === 1 && Math.abs(r.s.h[0].x + 13 - 10 * T) < 1);
  put(r.s, 1, 'f', B * T, 30 * T);
  r.go(1);
  assert.ok(r.s.h[0].x > 20 * T);
  assert.equal(portalOf(r.s).np[0], PO.NP);
});
test('撃つ: 方向+C はすぐ、C だけは離した時に相方の足元、角度つき(右スティック)', () => {
  const r = new Run('t-po-tall');
  r.at(0, 5, B).at(1, 20, B).go(20);
  r.go(1, word('L', 'C'));
  assert.ok(portalOf(r.s).b[0], '押した瞬間に弾が出る');
  r.go(20);
  assert.equal(portalOf(r.s).h[0]?.k, 'r');
  r.go(30).go(4, word('C'));
  assert.equal(portalOf(r.s).b[0], null, 'C だけは、離すまで出ない');
  r.go(40);
  const h = portalOf(r.s).h[0]!;
  assert.ok(h.k === 'f' && Math.abs(h.c - 20 * T) < 4, `相方の足元 ${h.c / T}`);
  r.go(1, 0, word('C') | aimBits(-0.3)).go(80);
  const z = portalOf(r.s).h[1]!;
  assert.ok(z.k === 'l' && z.c < B * T - 3 * T, `${z?.k}`);
});
test('構え: C を押したまま方向を押すと、角度を決めて離すと撃つ。その間は歩かない', () => {
  const r = new Run('t-po-tall');
  r.at(0, 20, B).at(1, 5, B).go(20);
  const x = r.s.h[0].x;
  r.go(14, word('C')).go(20, word('C', 'R')).go(10, word('C', 'U')).go(3);
  assert.ok(Math.abs(r.s.h[0].x - x) < 1.5, '動いていない');
  r.go(40);
  const h = portalOf(r.s).h[0]!;
  assert.ok(h.k === 'l' && h.c < B * T - 3 * T && h.c > B * T - 14 * T, `${h.k} ${h.c / T}`);
});
test('2人が同じフレームに同じ所へ撃つと、横に並んで開く。重ねるしかない2タイルの面には、片方しか開かない', () => {
  const r = new Run('t-po-tall');
  r.at(0, 10, B).at(1, 10, B - 2).go(30);
  r.s.h[1].x = r.s.h[0].x;
  r.go(1, word('D', 'C'), word('D', 'C')).go(14);
  const [a, b] = portalOf(r.s).h;
  assert.ok(a && b && Math.abs(a.c - b.c) >= 2 * T - 0.6, `${a?.c} ${b?.c}`);
  stage('t-po-two', ['##########', ...row('#........#', 4), '#..1.2...#', '####PP####']);
  const q = new Run('t-po-two');
  q.at(0, 4.6, 6).at(1, 5.4, 6).go(10);
  q.go(1, word('D', 'C'), word('D', 'C')).go(12);
  assert.equal(portalOf(q.s).h.filter(Boolean).length, 1);
  assert.ok(q.fx.includes('po_miss'));
});
test('動く面の穴は面と一緒に動き、裏返る・破れる面の穴は消える', () => {
  const r = new Run('t-po-mix');
  const m = r.s.e.find((e) => e.t === 'mover')!;
  const d = r.s.e.find((e) => e.t === 'po_donden')!;
  const o = portalOf(r.s);
  o.h[0] = { k: 'f', p: m.y, c: m.x + 48, ent: m.id, dp: 0, dc: 48, t: 0 };
  o.h[1] = { k: 'f', p: d.y, c: d.x + 60, ent: d.id, dp: 0, dc: 60, t: 0 };
  r.go(30);
  assert.ok(Math.abs(portalOf(r.s).h[0]!.c - (r.s.e.find((e) => e.t === 'mover')!.x + 48)) < 4);
  r.go(30);
  assert.equal(portalOf(r.s).h[1], null);
});
test('でたらめな操作(2万フレーム×6)で、値が壊れず、体が埋まらず、巻き戻しても同じ', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const id = seed % 2 ? 't-po-mix' : 't-po-tall';
    const a = initPlat(id, seed);
    const lv = getLevel(id);
    const n0 = noise(seed * 31);
        let p: [number, number] = [0, 0];
    let copy: PlatState | null = null;
    const log: [number, number][] = [];
    let passed = 0;
    for (let f = 0; f < 20000; f++) {
      let [w0, w1] = n0(f);
      if (f % 37 === 0) w0 |= aimBits((f % 100) * 0.0628);
      if (f % 41 === 0) w1 |= word('C');
      if (f % 90 === 5) w0 = word('L', 'C');
      if (f % 90 === 6) w1 = word('D', 'C');
      if (f % 400 === 0) {
        copy = clone(a);
        log.length = 0;
        log.push(p);
      }
      stepPlat(a, [makePad(w0, p[0]), makePad(w1, p[1])], (q) => { if (q === 'po_go') passed++; });
      p = [w0, w1];
      log.push(p);
      for (const h of a.h) {
        assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy) && Math.abs(h.vy) <= PO.CAP + 0.1 && Math.abs(h.vx) <= PO.CAP + 0.1, `変な値 ${f}`);
        if (!a.dead) assert.ok(isFree(a, lv, { x: h.x + 1, y: h.y + 1, w: h.w - 2, h: h.h - 2 }), `埋まった seed${seed} f${f} ${(h.x / T).toFixed(2)},${(h.y / T).toFixed(2)}`);
      }
      if (f % 400 === 200 && copy) {
        for (let j = 1; j < log.length; j++) stepPlat(copy, [makePad(log[j][0], log[j - 1][0]), makePad(log[j][1], log[j - 1][1])], () => {});
        assert.equal(hashState(copy), hashState(a), `巻き戻しでズレた seed${seed} f${f}`);
      }
    }
    assert.ok(passed > 5, `${id} seed${seed} 通ったのは ${passed} 回だけ`);
  }
});
test('8章の部品が全部登録されている', () => {
  for (const t of ['shoji', 'koshi', 'kami', 'donden', 'fusuma', 'suzu', 'zabu', 'sumi', 'tama', 'taiho', 'mato', 'daruma', 'tako', 'biri', 'kane', 'nyan', 'oni']) assert.ok(ENTS[`po_${t}`], t);
});
stage('t-po-biri', ['P'.repeat(30), ...row(`#${'.'.repeat(28)}#`, 13), `#12B${'.'.repeat(25)}#`, 'P'.repeat(30)], {
  B: { t: 'po_biri', mode: 'hand', floor: 15, top: 1, wins: [6, 15.5, 24.5], x0: 1, x1: 29 },
});
test('猫の手: 足元と窓の上に穴があると、自分の顔をはたく。3回で倒れる', () => {
  const r = new Run('t-po-biri');
  const b = r.s.e.find((e) => e.t === 'po_biri')!;
  for (let k = 0; k < 2400 && !b.done; k++) {
    const p = b.paw[0];
    const hide = p && p.st >= 2 && p.st < 6;
    r.s.h[0].x = (hide ? 20 : 8) * T;
    r.s.h[1].x = (hide ? 22 : 10) * T;
    if (p?.st === 2) {
      put(r.s, 0, 'f', 15 * T, p.x);
      put(r.s, 1, 'c', T, [6, 15.5, 24.5][b.win] * T);
    } else if (!hide) portalOf(r.s).h = [null, null];
    r.go(1);
  }
  assert.equal(b.hp, 0);
  assert.equal(b.done, 1);
  assert.equal(r.fx.filter((q) => q === 'po_nyaa').length, 3);
});
stage('t-po-up', [...row(`#${'.'.repeat(8)}#`, 8), '#..k.....#', ...row(`#${'.'.repeat(8)}#`, 4), '#12......#', 'P'.repeat(10)], { k: { t: 'po_kami', w: 4, up: 9, white: '' } });
test('屋根の障子(up)は、勢いよく下から当たった人だけが突き破る', () => {
  for (const [v, st] of [[-8, 0], [-15, 1]]) {
    const r = new Run('t-po-up');
    r.at(0, 5, 11).at(1, 2, 14);
    r.s.h[0].vy = v;
    r.go(12);
    assert.equal(r.s.e.find((e) => e.t === 'po_kami')!.st, st, `速さ ${v}`);
  }
});
stage('t-po-kane', ['P'.repeat(30), ...row(`#${'.'.repeat(28)}#`, 5), `${'P'}.x${'.'.repeat(26)}#`, ...row(`#${'.'.repeat(28)}#`, 7), `#12B${'.'.repeat(25)}#`, 'P'.repeat(30)], {
  B: { t: 'po_biri', mode: 'head', floor: 15, top: 1, x0: 1, x1: 29, hp: 1, ch: 'win' }, x: { t: 'po_kane', side: 'L' },
});
test('頭だけ入っちゃった: 鐘のわきの穴から顔を出させると、鳴って倒れる。はずすと鳴らない', () => {
  for (const [row0, hp] of [[7, 0], [13, 1]]) {
    const r = new Run('t-po-kane');
    const b = r.s.e.find((e) => e.t === 'po_biri')!;
    for (let k = 0; k < 330 && b.st !== 'stuck' && !b.hp === false; k++) {
      const hide = b.st === 'lock' || b.st === 'dive';
      r.s.h[0].x = (hide ? 22 : 12) * T;
      r.s.h[1].x = 25 * T;
      if (b.st === 'lock') {
        put(r.s, 0, 'f', 15 * T, b.hx);
        put(r.s, 1, 'r', T, row0 * T);
      }
      r.go(1);
    }
    assert.equal(b.hp, hp, `穴の行 ${row0}`);
  }
});
test('ビリの新しい部品と、満月とかごが登録されている', () => {
  for (const t of ['po_mado', 'po_hara', 'po_tsuki', 'po_kago']) assert.ok(ENTS[t], t);
});
