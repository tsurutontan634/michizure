// 天地の縁の試験。設計書の表の数値、境目、同時押し、でたらめな入力
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { registerStage } from '../src/plat/level.ts';
import type { SectionDef } from '../src/plat/level.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { skyOf } from '../src/plat/rules/sky.ts';
import type { PlatState } from '../src/plat/state.ts';

const T = 32;
type In = (k: number, s: PlatState) => [number, number];
const room = (W: number, H: number, mid: Record<number, string> = {}): string => {
  const rows = ['#'.repeat(W), '#'.repeat(W)];
  for (let r = 0; r < H; r++) rows.push((mid[r] ?? '').padEnd(W, '.'));
  rows.push('#'.repeat(W), '#'.repeat(W));
  return rows.join('\n');
};
/** 床と天井が両端にだけある、6行ずつ奈落の部屋。a..b が奈落 */
const gulf = (W: number, H: number, a: number, b: number, mid: Record<number, string>): string => {
  const edge = '#'.repeat(a) + '.'.repeat(b - a) + '#'.repeat(W - b);
  const rows: string[] = Array(5).fill('.'.repeat(W));
  rows.push(edge);
  for (let r = 0; r < H; r++) rows.push((mid[r] ?? '').padEnd(W, '.'));
  rows.push(edge, ...Array(5).fill('.'.repeat(W)));
  return rows.join('\n');
};
let n = 0;
function stage(map: string, sky: any = { c: 1 }, sec: Partial<SectionDef> = {}): PlatState {
  const id = 'sky-t' + n++;
  registerStage({ id, ch: -1, name: 't', theme: 'tenchi', music: 'ch6', rules: { sky }, sections: [{ map, ...sec }] });
  return initPlat(id, 1);
}
const fxs: string[] = [];
function run(s: PlatState, frames: number, f: In, each?: (s: PlatState, k: number) => void): void {
  let p: [number, number] = [(s as any).p0 ?? 0, (s as any).p1 ?? 0];
  for (let k = 0; k < frames; k++) {
    const w = f(k, s);
    stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], (nm) => { fxs.push(nm); });
    p = w;
    each?.(s, k);
  }
}
const C = word('C');
const A = word('A');
const B = word('B');
const R = word('R');
const col = (s: PlatState, i: number) => (s.h[i].x + 13) / T;
const flat = (H: number, a = 4, b = 12, W = 24) => room(W, H, { 0: '.'.repeat(b) + '2', [H - 1]: '.'.repeat(a) + '1' });

test('押してから着地までの時間は、設計書の表のとおり', () => {
  const want: Record<number, number> = { 3: 23, 4: 26, 5: 29, 6: 33, 7: 36, 8: 40, 9: 43, 10: 46, 12: 53, 14: 60 };
  for (const H of Object.keys(want).map(Number)) {
    const s = stage(flat(H));
    run(s, 5, () => [0, 0]);
    let at = [-1, -1];
    run(s, 90, (k) => [k === 0 ? C : 0, 0], (s, k) => {
      for (const i of [0, 1]) if (at[i] < 0 && skyOf(s).n && s.h[i].on) at[i] = k;
    });
    for (const i of [0, 1]) assert.ok(Math.abs(at[i] - want[H]) <= 1, `高さ${H} ${i}: ${at[i]} (表は ${want[H]})`);
    assert.equal(s.h[0].g, -1);
    assert.equal(s.h[1].g, 1);
  }
});

test('反転は押してから8フレーム後。2人が同時に押しても1回', () => {
  for (const lag of [0, 1, 5, 9, 20, 29]) {
    const s = stage(flat(7));
    run(s, 5, () => [0, 0]);
    run(s, 8, (k) => [k === 0 ? C : 0, k === lag ? C : 0]);
    assert.equal(s.h[0].g, 1, '8フレーム目まではそのまま');
    run(s, 70, (k) => [0, k + 8 === lag ? C : 0]);
    assert.equal(skyOf(s).n, 1, `ずれ ${lag}`);
    assert.equal(s.h[0].g, -1);
  }
});

test('空中の人は押せない。しがみついた人と、着いている人は押せる', () => {
  const s = stage(flat(7));
  run(s, 5, () => [0, 0]);
  run(s, 60, (k) => [k < 20 ? A : k === 21 ? C : 0, 0]);
  assert.equal(skyOf(s).n, 0);
  run(s, 60, (k) => [k < 20 ? A : 0, k === 15 ? C : 0]);
  assert.equal(skyOf(s).n, 1, '相方が押せば、空中でも反転する');
  assert.equal(s.h[0].on, 1);
  assert.equal(s.h[0].g, -1);
});

test('しがみついた人は残り、離すと落ちる。150フレームで手が離れる', () => {
  const s = stage(flat(7));
  run(s, 5, () => [0, 0]);
  run(s, 60, (k) => [B | (k === 10 ? C : 0), 0]);
  assert.equal(s.h[0].g, 1, '床に残る');
  assert.equal(s.h[1].g, 1, '天井の人は床へ');
  assert.ok(s.h[0].on && s.h[1].on);
  run(s, 2, () => [0, 0]);
  assert.equal(s.h[0].g, -1, '離したら、本来の向きへ');
  const q = stage(flat(7));
  run(q, 5, () => [0, 0]);
  let off = -1;
  run(q, 200, (k) => [B | (k === 10 ? C : 0), 0], (s, k) => { if (off < 0 && s.h[0].g === -1) off = k; });
  assert.ok(off >= 149 && off <= 154, `手が離れたのは ${off}`);
  assert.equal(q.h[0].grab, 0, '押しっぱなしでは、つかみ直せない');
});

test('足袋がなければ「ゴツン」と外側へずれて、すれ違う', () => {
  for (const b of [4, 5]) {
    fxs.length = 0;
    const s = stage(flat(7, 4, b));
    run(s, 5, () => [0, 0]);
    const x0 = [col(s, 0), col(s, 1)];
    run(s, 60, (k) => [k === 0 ? C : 0, 0]);
    assert.ok(fxs.includes('sky_bump') === (b - 4 <= 1));
    assert.ok(s.h[0].on === 1 && s.h[1].on === 1, '2人とも向かいに着く');
    assert.equal(skyOf(s).link, 0);
    for (const i of [0, 1]) assert.ok(Math.abs(Math.abs(col(s, i) - x0[i]) - 0.5) < 0.1, `ずれ ${col(s, i) - x0[i]}`);
  }
});

const pair = (b = 4) => {
  const s = stage(gulf(60, 8, 10, 50, { 0: '.'.repeat(b) + '2', 7: '....1' }), { c: 1, sock: 1 });
  run(s, 5, () => [0, 0]);
  return s;
};
test('足袋があれば、横のずれ1タイル以内で足裏が合う', () => {
  for (const [px, ok] of [[0, 1], [20, 1], [31, 1], [34, 0], [48, 0]] as const) {
    const s = pair();
    s.h[1].x = s.h[0].x + px;
    run(s, 26, (k) => [k === 0 ? C : 0, 0]);
    assert.equal(skyOf(s).link, ok, `ずれ ${px}px`);
    if (ok) {
      assert.ok(Math.abs(s.h[0].y - (s.h[1].y + s.h[1].h)) < 0.1, '足裏がぴったり');
      assert.ok(Math.abs(s.h[0].x - s.h[1].x) < 1);
    }
  }
});

/** 奈落の上で、つながった2人を作る */
const flying = () => {
  const s = pair();
  run(s, 30, (k) => [k === 0 ? C : 0, 0]);
  assert.equal(skyOf(s).link, 1);
  run(s, 600, () => [R, R]);
  return s;
};
test('横の速さは2人の平均', () => {
  for (const [a, b, v] of [[R, R, 3.3], [R, 0, 1.65], [R, word('L'), 0]] as const) {
    const s = pair();
    run(s, 30, (k) => [k === 0 ? C : 0, 0]);
    run(s, 20, () => [a, b]);
    const x = s.h[0].x;
    run(s, 10, () => [a, b]);
    assert.ok(Math.abs((s.h[0].x - x) / 10 - v) < 0.05);
    assert.equal(skyOf(s).link, 1);
  }
  const s = flying();
  assert.equal(skyOf(s).link, 1, '壁に当たっても、くっついたまま止まる');
  assert.equal(s.h[0].vx, 0);
});

test('上の人が跳ぶと上がり、下の人が跳ぶと下がる。押す長さで高さが変わる', () => {
  const tbl: [number, number, number][] = [[2, 1.1, 10], [6, 1.9, 13], [10, 2.6, 16], [14, 3.0, 17], [40, 3.3, 18]];
  for (const [hold, up, back] of tbl)
    for (const who of [0, 1]) {
      const s = stage(gulf(60, 20, 10, 50, { 0: '....2', 19: '....1' }), { c: 1, sock: 1 });
      run(s, 5, () => [0, 0]);
      run(s, 60, (k) => [k === 0 ? C : 0, 0]);
      assert.equal(skyOf(s).link, 1);
      const y0 = skyOf(s).fy;
      let at = -1;
      const w = (k: number) => (k < hold ? A : 0);
      run(s, 40, (k) => (who ? [0, w(k)] : [w(k), 0]), (s, k) => { if (at < 0 && k > 2 && !skyOf(s).sep) at = k; });
      // 反転の後は、ヅレが上・ミチが下
      const dy = ((y0 - skyOf(s).fy) / T) * (who ? 1 : -1);
      assert.ok(Math.abs(dy - up) < 0.35, `長さ${hold} ${who}: ${dy.toFixed(2)} (表は ${up})`);
      assert.ok(Math.abs(at - back) <= 3, `長さ${hold}: また合うまで ${at} (表は ${back})`);
    }
});
test('同時に跳ぶと高さは変わらない。C で離れて、それぞれの面へ戻る', () => {
  const s = pair();
  run(s, 30, (k) => [k === 0 ? C : 0, 0]);
  const y0 = skyOf(s).fy;
  run(s, 60, (k) => (k < 6 ? [A, A] : [0, 0]));
  assert.ok(Math.abs(skyOf(s).fy - y0) < 2);
  assert.equal(skyOf(s).link, 1);
  run(s, 60, (k) => [0, k === 0 ? C : 0]);
  assert.equal(skyOf(s).link, 0);
  assert.equal(s.h[0].g, 1);
  assert.ok(s.h[0].on === 1 && s.h[1].on === 1);
});

test('奈落: 越える前に反転させれば助かる。落ちたら、押した人のせい', () => {
  // 天井の無い所で反転されたミチ。押したのはヅレ
  const map = gulf(40, 7, 10, 30, { 0: '....2', 6: '.........1' });
  const s = stage(map);
  s.h[0].x = 9 * T;
  run(s, 5, () => [0, 0]);
  const t = stage(map.split('\n').map((r, i) => (i === 5 ? '#####' + '.'.repeat(35) : r)).join('\n'));
  run(t, 5, () => [0, 0]);
  const u = clone(t);
  run(t, 200, (k) => [0, k === 0 ? C : 0], (s) => { if (s.dead) return; });
  assert.ok(t.deaths > 0 || t.dead, '奈落で終わる');
  assert.equal(t.st.blame[1], 1, '押したヅレのせい');
  assert.equal(t.st.blame[0], 0);
  (u as any).$cp = (s as any).$cp;
  run(u, 45, (k) => [0, k === 0 || k === 38 ? C : 0]);
  assert.equal(u.dead, null, '落ち切る前');
  run(u, 90, () => [0, 0]);
  assert.equal(u.dead, null, 'もう一度押せば助かる');
  assert.equal(u.st.save[1], 1, '助けた数');
  assert.equal(u.h[0].on, 1);
});

test('でたらめな操作でも、値が壊れず、途中から再生しても同じ', () => {
  for (let seed = 1; seed <= 12; seed++) {
    let r = seed * 7919;
    const rnd = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) >>> 16) / 65536;
    const s = stage(gulf(40, 8, 12, 26, { 0: '....2', 7: '....1' }), { c: 1, sock: seed % 2, ...(seed % 3 ? {} : { wrap: [0, 20], cap: 5 }) });
    const log: [number, number][] = [];
    let cur: [number, number] = [0, 0];
    for (let k = 0; k < 1500; k++) {
      if (k % 5 === 0) cur = [0, 1].map(() => (rnd() < 0.4 ? R : rnd() < 0.5 ? word('L') : 0) | (rnd() < 0.25 ? A : 0) | (rnd() < 0.2 ? B : 0) | (rnd() < 0.12 ? C : 0) | (rnd() < 0.1 ? word('D') : 0)) as [number, number];
      log.push(cur);
    }
    let mid: PlatState | null = null;
    run(s, 700, (k) => log[k]);
    mid = clone(s);
    const last = log[699];
    const go = (q: PlatState) => {
      let p = last;
      for (let k = 700; k < 1500; k++) {
        stepPlat(q, [makePad(log[k][0], p[0]), makePad(log[k][1], p[1])], () => {});
        p = log[k];
        for (const h of q.h) assert.ok([h.x, h.y, h.vx, h.vy].every(Number.isFinite));
      }
    };
    go(s);
    go(mid);
    assert.equal(hashState(s), hashState(mid));
  }
});

// ── 部品 ──
const ROOM = (H: number, floor: string, ceil: string, W = 40, mid: Record<number, string> = {}): string => room(W, H, { ...mid, 0: ceil, [H - 1]: floor });
const go = (s: PlatState, frames: number, f: In = () => [0, 0], each?: (s: PlatState, k: number) => void): void => run(s, frames, f, each);

test('赤いボタン: 踏むと8フレーム待たずに反転する。乗りっぱなしでは1回だけ', () => {
  const s = stage(ROOM(7, '..1...a..', '..2......'), { c: 0 }, { ents: { a: { t: 'akabtn' } } });
  go(s, 120, () => [s.x.sky.n ? 0 : word('R'), 0]);
  assert.equal(s.x.sky.n, 1);
  assert.equal(s.h[0].g, -1);
  assert.equal(s.st.power[0], 1, '踏んだ人のせい');
});
test('反転太鼓: 内寸9では約35フレームごとに鳴り、自分の色で灯がともる', () => {
  const s = stage(ROOM(9, '1mmm', '2ZZZ'), { c: 0 }, { ents: { m: { t: 'sky_taiko', who: 0, w: 1 }, Z: { t: 'sky_taiko', who: 1, w: 1, side: 'U' } } });
  const at: number[] = [];
  let was = 0;
  go(s, 300, (k) => (s.x.sky.n ? [0, 0] : k < 40 ? [word('R'), word('R')] : [0, 0]), (_, k) => {
    if (s.x.sky.n !== was) at.push(k);
    was = s.x.sky.n;
  });
  assert.ok(at.length >= 6, `${at.length}回`);
  for (let i = 2; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 30 && at[i] - at[i - 1] <= 40, `間 ${at[i] - at[i - 1]}`);
  assert.ok(s.e.filter((e) => e.t === 'sky_taiko' && e.lit).length >= 1);
});
test('よろい蟹: 天井から落ちて踏めば割れ、地上の跳びでは弾かれる', () => {
  for (const flip of [true, false]) {
    const s = stage(ROOM(7, '..1.......k', '..........2'), { c: 1 }, { ents: { k: { t: 'yoroi', l: 0, r: 0 } } });
    s.h[1].x = 3 * T;
    s.h[0].x = 2 * T;
    go(s, 150);
    const e = s.e.find((q) => q.t === 'yoroi')!;
    if (e.st !== 2) go(s, 200);
    assert.equal(e.st, 2, '歩き出している');
    if (flip) {
      s.h[1].x = e.x + e.w / 2 - 13;
      go(s, 90, (k) => [k === 0 ? C : 0, 0]);
      assert.ok(e.st >= 3 || e.gone, '割れた');
    } else {
      s.h[1].x = 30 * T;
      s.h[0].x = e.x + e.w / 2 - 13;
      s.h[0].y = e.y - 34 - 2.6 * T;
      s.h[0].on = 0;
      s.x.sky.top[0] = s.h[0].y + 34;
      go(s, 40);
      assert.equal(e.st, 2, '割れていない');
      assert.equal(s.dead, null);
    }
  }
});
test('座布団と行列: 2枚に座ると行列が出て、通り過ぎたら信号。触れると無礼者', () => {
  const ents = { a: { t: 'za', ch: 'p' }, b: { t: 'za', ch: 'p', side: 'U' }, g: { t: 'gyoretsu', when: 'p', need: 2, ch: 'q', go: 24, delay: 10 } } as any;
  const s = stage(ROOM(7, '..1.a....................g', '....b.2'), { c: 1 }, { ents });
  s.h[0].x = 4 * T + 3;
  s.h[1].x = 4 * T + 3;
  go(s, 30);
  assert.equal(s.sig.p, 2);
  // ミチは床で待っている所へ行列が来るので、天井へ入れ替われない同じ列の2人は片方がやられる
  go(s, 900, () => [0, 0], () => {});
  assert.ok(s.deaths > 0 || s.dead, '床の人は無礼者');
  const u = stage(ROOM(7, '..1.a....................g', '....b.2'), { c: 1 }, { ents });
  u.h[0].x = u.h[1].x = 4 * T + 3;
  go(u, 30);
  u.h[0].x = 0; // 幕より左へ逃げる
  let q = 0;
  go(u, 700, () => [0, 0], () => { q ||= u.sig.q ?? 0; });
  assert.equal(u.dead, null);
  assert.ok(q > 0, '通り過ぎた');
});
test('回る畳: 回る間に反転すると裏と表が入れ替わる。しなければ外へ落ちる', () => {
  const gap = '#'.repeat(3) + '.'.repeat(4) + '#'.repeat(9);
  // 畳の列だけ、床と天井が抜けている。畳は部屋のまん中
  const map = [gap, gap, '................', '................', '...k............', '................', '................', gap, gap].join('\n').replace('................', '1..2............');
  for (const press of [false, true]) {
    const s = stage(map, { c: 1 }, { ents: { k: { t: 'kaeshi', every: 120 } } });
    const e = s.e.find((q) => q.t === 'kaeshi')!;
    s.h[0].x = e.x + 50; s.h[0].y = e.y - 34; s.h[0].g = 1;
    s.h[1].x = e.x + 50; s.h[1].y = e.y + e.h; s.h[1].g = -1;
    go(s, 60);
    assert.ok(s.h[0].on === 2 && s.h[1].on === 2, '両面に立てる');
    let k0 = -1;
    go(s, 150, (k) => {
      if (e.tm === 0 && k0 < 0) k0 = k;
      return [press && k0 >= 0 && k === k0 + 4 ? C : 0, 0];
    });
    if (press) {
      assert.equal(s.dead, null, '反転したら助かる');
      assert.ok(s.h[0].on === 2 && (s.h[0].g as number) === -1 && s.h[1].on === 2, `${s.h[0].on} ${s.h[0].g}`);
    } else assert.ok(s.deaths > 0 || s.dead || Math.abs(s.h[0].y - e.y) > 60, '外へ落ちた');
  }
});
test('裏表シーソー: 真裏どうしなら水平。ずれると傾いて滑る', () => {
  const map = room(16, 9, { 0: '2', 4: '...u', 8: '1' });
  const s = stage(map, { c: 1 }, { ents: { u: { t: 'uraita' } } });
  const e = s.e.find((q) => q.t === 'uraita')!;
  const put = (dx0: number, dx1: number): void => {
    s.h[0].x = e.x + e.w / 2 - 13 + dx0; s.h[0].y = e.y - 36; s.h[0].vy = 0;
    s.h[1].x = e.x + e.w / 2 - 13 + dx1; s.h[1].y = e.y + e.h + 2; s.h[1].vy = 0;
  };
  put(60, 60);
  go(s, 60);
  assert.ok(s.h[0].on === 2 && s.h[1].on === 2, '両面に乗れる');
  assert.ok(Math.abs(e.tilt) < 2, `真裏なのに傾いた ${e.tilt}`);
  put(80, -80);
  let most = 0;
  go(s, 120, () => [0, 0], () => { most = Math.max(most, Math.abs(e.tilt)); });
  assert.ok(most >= 20, `傾かない ${most}`);
});
test('花火: 輪郭のうちは無事、開いた瞬間に中にいるとやられる', () => {
  const s = stage(ROOM(9, '1', '2', 40, { 4: '..h' }), { c: 1 }, { ents: { h: { t: 'hanabi', r: 5 } } });
  go(s, 70);
  assert.equal(s.dead, null);
  go(s, 12);
  assert.equal((s.dead as any)?.why, 'hanabi');
});
test('迫る町・鐘・ため込み・色の門', () => {
  const s = stage(ROOM(9, '1..t..mm', '2..k....i'), { c: 1 }, {
    ents: { t: { t: 'tame', in: ['a'], time: 30, ch: 'z' }, a: { t: 'za', ch: 'a' }, k: { t: 'sky_kane', ch: 'kn' }, m: { t: 'machi', w: 1, h: 1, delay: 1, spd: 1, to: 3 }, i: { t: 'irogate', who: 0, h: 9 } },
  });
  go(s, 200, () => [0, word('R')]);
  assert.ok(s.sig.kn > 0, '鐘が鳴った');
  assert.ok(s.h[1].x < 8 * T, 'ミチの門をヅレは通れない');
  const m = s.e.find((q) => q.t === 'machi')!;
  assert.equal(m.u, 3 * T);
  const b = stage(ROOM(9, '1.a..t', '2'), { c: 1 }, { ents: { t: { t: 'tame', in: ['a'], time: 30, ch: 'z' }, a: { t: 'za', ch: 'a' } } });
  go(b, 20, () => [0, 0]);
  assert.ok(!b.sig.z);
  b.h[0].x = 2 * T + 3;
  go(b, 60, () => [0, 0]);
  assert.ok(b.sig.z > 0, 'たまった');
});
test('つっかえ棒: 光った列で2人が B、30フレーム以内に2人とも A。3回で信号', () => {
  const rows = Array(6).fill('.'.repeat(26)).concat(['.x' + '.'.repeat(24)], Array(8).fill('.'.repeat(26)), ['.'.repeat(26)], Array(6).fill('.'.repeat(26)));
  rows[6] = '.x....2' + '.'.repeat(19);
  rows[15] = '......1' + '.'.repeat(19);
  const s = stage(rows.join('\n'), { c: 1 }, { ents: { x: { t: 'tsukkae', ch: 'end' } } });
  const e = s.e.find((q) => q.t === 'tsukkae')!;
  const B = word('B');
  let t = 0;
  go(s, 2400, () => {
    if (!s.dead && e.st === 1) {
      const mx = e.x + [6, 18, 12][e.n % 3] * T - 13;
      for (const h of s.h) if (h.grab !== 2) h.x = mx;
    }
    t++;
    if (e.st === 2) return [B | (t % 40 === 5 ? A : 0), B | (t % 40 === 22 ? A : 0)];
    return e.st === 3 || e.st === 4 ? [0, 0] : [B, B];
  });
  assert.equal(s.deaths, 0, `つぶれた n=${e.n} st=${e.st} gap=${e.gap}`);
  assert.equal(e.st, 4, `n=${e.n} st=${e.st} gap=${e.gap}`);
  assert.ok(s.sig.end > 0);
  const u = stage(rows.join('\n'), { c: 1 }, { ents: { x: { t: 'tsukkae' } } });
  go(u, 400);
  assert.ok(u.deaths > 0 || u.dead, '何もしなければ、つぶれる');
});
test('つながった穴: 落ち続けると下から出てくる', () => {
  const s = stage(gulf(20, 7, 4, 16, { 0: '..2', 6: '..1' }), { c: 1, wrap: [-1, 20] });
  s.h[0].x = 9 * T;
  let up = 0;
  let y = 0;
  go(s, 300, () => [0, 0], () => { if (y - s.h[0].y > 10 * T) up++; y = s.h[0].y; });
  assert.equal(s.deaths, 0);
  assert.ok(up >= 1, '上へ戻った');
});
test('2人用の鐘: 1人で触れても鳴らず、くっついて触れると鳴って足が離れる', () => {
  const ents = { k: { t: 'sky_kane', pair: 1, off: 1, ch: 'kn' } };
  const one = stage(ROOM(9, '1....k', '2'), { c: 1, sock: 1 }, { ents });
  go(one, 120, () => [word('R'), 0]);
  assert.ok(!one.sig.kn, '1人では鳴らない');
  const rows = room(24, 9, { 0: '...2', 4: '..........k', 8: '...1' });
  const two = stage(rows, { c: 1, sock: 1 }, { ents });
  go(two, 5, () => [0, 0]);
  go(two, 200, (k) => (k === 0 ? [C, 0] : [skyOf(two).link ? R : 0, skyOf(two).link ? R : 0]));
  assert.ok(two.sig.kn > 0, 'くっついた2人なら鳴る');
  assert.equal(skyOf(two).link, 0, '足が離れた');
});
test('追ってくる物: 予告のあと進み、追いつかれるとやられ、終点で止まる', () => {
  const ents = { w: { t: 'oikake', kind: 'kumo', dx: -3, spd: 2, delay: 30, to: 8 } };
  const s = stage(ROOM(9, 'w..1', '...2'), { c: 1 }, { ents });
  go(s, 25, () => [0, 0]);
  const e = s.e.find((q) => q.t === 'oikake')!;
  assert.equal(e.x, e.bx, '予告の間は動かない');
  go(s, 30, () => [0, 0]);
  assert.ok(e.x > e.bx && !s.dead);
  let dead = false;
  for (let k = 0; k < 80 && !dead; k++) {
    go(s, 1, () => [0, 0]);
    dead = !!s.dead;
  }
  assert.ok(dead, '立ち止まっていると追いつかれる');
  const far = stage(ROOM(9, 'w..............1', '...............2'), { c: 1 }, { ents });
  go(far, 300, () => [0, 0]);
  const q = far.e.find((z) => z.t === 'oikake')!;
  assert.equal(q.x, q.bx + 8 * T);
  assert.ok(!far.dead);
});
