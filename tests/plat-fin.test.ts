// 終章 10-4「決戦 ムスビさま」の試験。3つの段階の決まりと、場の移り方
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import '../src/levels/ch10/4.ts';
import { finOf } from '../src/plat/rules/fin.ts';
import { skyOf } from '../src/plat/rules/sky.ts';
import { initPlat, jumpToSection, stepPlat } from '../src/plat/step.ts';
import { K2 } from '../src/plat/ents/fin2.ts';
import type { Ent, PlatState } from '../src/plat/state.ts';

const T = 32;
type W = [number, number];
const fx: [string, number, number][] = [];
function run(s: PlatState, frames: number, f: (k: number) => W = () => [0, 0]): void {
  let p: W = (s as any).$p ?? [0, 0];
  for (let k = 0; k < frames; k++) {
    const w = f(k);
    stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], (n, _x, _y, a = 0, b = 0) => { fx.push([n, a, b]); });
    p = w;
  }
  (s as any).$p = p;
}
const start = (sec: number, seed = 5): PlatState => {
  const s = initPlat('10-4', seed);
  if (sec) jumpToSection(s, sec);
  fx.length = 0;
  return s;
};
const boss = (s: PlatState): Ent => s.e.find((e) => e.t === `kami${s.sec + 1}` && e.sec === s.sec)!;
const seen = (n: string): number => fx.filter((q) => q[0] === n).length;
const C = word('C');
const A = word('A');

/** 1段階目: 人 i を神様の軸の右左へ、上か下から渡す */
function cross(s: PlatState, i: 0 | 1, to: 1 | -1, over: boolean): void {
  const e = boss(s);
  const h = s.h[i];
  e.act = 'fight';
  e.k = 60;
  e.z = 0;
  e.furi = 0;
  for (const side of [-to, to]) {
    h.x = e.cx + side * (over ? 30 : 100) - h.w / 2;
    h.y = over ? e.fy - T * 7.4 : e.fy - h.h;
    h.vx = h.vy = 0;
    run(s, 1);
  }
}

test('海苔は、ミチが時計まわり・ヅレが反対まわりにそろって半周したときだけ巻ける', () => {
  const s = start(0);
  run(s, 3);
  const st = () => finOf(s);
  assert.deepEqual(st().side, [-1, -1]);
  cross(s, 0, 1, true); // ミチは左から上を越えて右へ
  assert.equal(st().p[0], 1);
  assert.equal(boss(s).n, 0, '1人だけでは巻けない');
  cross(s, 0, -1, true); // 来た道を戻ると、ほどける
  assert.equal(st().p[0], 0);
  assert.equal(s.st.hodoke[0], 1);
  cross(s, 0, 1, true);
  cross(s, 1, 1, false); // ヅレは下をくぐって右へ
  assert.equal(boss(s).n, 1);
  assert.equal(boss(s).act, 'maki');
  assert.equal(seen('fin_maki'), 1);
  // 2周目は右から左へ。上下が入れ替わる
  run(s, 130);
  assert.equal(boss(s).act, 'fight');
  cross(s, 0, -1, true);
  assert.equal(st().p[0], -1, '同じ人が続けて上を越えると、逆まわり');
});

test('3周巻くと次の場へ運ばれ、灯籠がともり、ヅレは天井に立つ', () => {
  const s = start(0);
  run(s, 3);
  boss(s).n = 3;
  boss(s).act = 'end';
  boss(s).at = 0;
  run(s, 260);
  assert.equal(s.sec, 1);
  assert.equal(finOf(s).go, null);
  assert.equal(s.h[1].g, -1);
  assert.ok(!s.h[0].gone && !s.h[1].gone);
  assert.ok(s.h[0].on && s.h[1].on, '2人とも足がついている');
  run(s, 1, () => [0, 0]);
  assert.equal(s.dead, null);
  assert.equal(finOf(s).mode, 'hasami');
});

test('はさみ打ち: 片方だけだと待ちきれずにはじかれ、2人そろえば糸が切れる', () => {
  const s = start(1);
  const e = boss(s);
  const put = (dx0: number, dx1: number) => {
    e.act = 'fight';
    e.k = 60;
    e.cx = T * 15;
    e.dir = 1;
    s.h[0].x = e.cx + dx0 - 13;
    s.h[1].x = e.cx + dx1 - 13;
    s.h[0].vx = s.h[1].vx = 0;
  };
  run(s, 40);
  put(0, -T * 6);
  run(s, K2.hold + 40, (k) => [k === 0 ? C : 0, 0]);
  assert.equal(seen('fin_pita'), 1);
  assert.equal(seen('fin_hajiku'), 1);
  assert.equal(s.st.kata[0], 1, '返した人の「見切り発車」');
  assert.equal(e.n, 0);
  run(s, 90);
  put(0, 0);
  run(s, 40, (k) => [k === 0 ? C : 0, 0]);
  assert.equal(e.n, 1);
  assert.equal(skyOf(s).stuck.every((q: number) => q <= s.f + 2), true);
  run(s, K2.hurt + 60);
  assert.ok(s.h[0].on && s.h[1].on, 'はさんだ後は、また床と天井に戻る');
  assert.equal(s.dead, null);
});

test('おこげは、色の合う人だけが熱い', () => {
  for (const who of [0, 1] as const) {
    const s = start(1);
    run(s, 40);
    const e = boss(s);
    e.k = 60;
    e.koge = { t: K2.kogeT - 1, who, side: s.h[who].g };
    run(s, 4);
    assert.equal(s.dead?.why, 'koge');
    assert.equal(s.dead?.who, who);
    const u = start(1);
    run(u, 40);
    const b = boss(u);
    b.k = 60;
    b.koge = { t: K2.kogeT - 1, who, side: -u.h[who].g };
    run(u, 60);
    assert.equal(u.dead, null, '相方の色なら平気');
  }
});

test('にぎり直し: 反対側から26フレーム以内にそろえば戻り、片方だけならつるんと逃げる', () => {
  const s = start(2);
  run(s, 90);
  const e = boss(s);
  const st = finOf(s);
  const put = (a: [number, number], b: [number, number]) => {
    e.cx = T * 15;
    e.cy = T * 9;
    e.vx = e.vy = 0;
    e.slip = 0;
    for (const [i, q] of [a, b].entries()) {
      st.te[i].x = e.cx + q[0];
      st.te[i].y = e.cy + q[1];
      st.te[i].vx = st.te[i].vy = 0;
      st.te[i].at = -999;
    }
  };
  put([-90, 0], [300, 0]);
  run(s, 40, (k) => [k === 0 ? A : 0, 0]);
  assert.equal(e.n, 0);
  assert.equal(s.st.tsurun[0], 1);
  put([-90, 0], [-80, 20]); // 同じ側から
  run(s, 40, (k) => [k === 0 ? A : 0, k === 4 ? A : 0]);
  assert.equal(e.n, 0, '同じ側からでは、にぎれない');
  for (const n of [1, 2, 3]) {
    put([-90, 0], [90, 0]);
    run(s, 30, (k) => [k === 0 ? A : 0, k === 20 ? A : 0]); // 20フレームずれても、そろったことになる
    assert.equal(e.n, n);
    if (n < 3) run(s, 110);
  }
  run(s, 180);
  assert.equal(e.act, 'todome');
  run(s, 60, (k) => [k === 0 ? A : 0, k === 45 ? A : 0]);
  assert.equal(e.act, 'todome', '45フレームずれると、やり直し');
  assert.equal(seen('fin_zure'), 1);
  run(s, 60);
  run(s, 300, (k) => [k === 0 ? A : 0, k === 15 ? A : 0]);
  assert.equal(seen('fin_peta'), 1);
  assert.equal(s.over, 1);
});

test('2回やられたら、切った糸は残したまま、やり直せる', () => {
  const s = start(0);
  run(s, 3);
  boss(s).n = 0;
  cross(s, 0, 1, true);
  cross(s, 1, 1, false);
  assert.equal(boss(s).n, 1);
  for (let d = 0; d < 2; d++) {
    s.h[0].y = 9999;
    run(s, 80);
    assert.equal(s.dead, null);
  }
  assert.equal(s.fails, 2);
  assert.equal(boss(s).n, 1);
});

test('写し取った盤面から続けても、同じ結果になる', () => {
  for (const sec of [0, 1, 2]) {
    const s = start(sec, 77);
    let r = 9 + sec;
    const w: W[] = Array.from({ length: 900 }, () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return [(r >> 8) & 0x7f, (r >> 16) & 0x7f]; });
    run(s, 400, (k) => w[(k / 9) | 0]);
    const c = clone(s);
    (c as any).$p = (s as any).$p;
    run(s, 300, (k) => w[300 + ((k / 7) | 0)]);
    run(c, 300, (k) => w[300 + ((k / 7) | 0)]);
    assert.equal(hashState(s), hashState(c));
  }
});
