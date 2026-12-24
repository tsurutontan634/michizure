// 目の縁の試験。設計書の表の数値、境目、同時押し、部品ごとの決まり、でたらめな入力
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { getLevel, registerStage } from '../src/plat/level.ts';
import type { EntDef, SectionDef } from '../src/plat/level.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { seeOf } from '../src/plat/rules/see.ts';
import { safeMats, shelfY, zureAt, zureCycle } from '../src/plat/ents/see2.ts';
import type { Ent, PlatState } from '../src/plat/state.ts';

const T = 32;
const [A, B, C, L, R, U, D] = ['A', 'B', 'C', 'L', 'R', 'U', 'D'].map((c) => word(c));
type In = (k: number, s: PlatState) => [number, number];
/** 床と両側の壁だけの部屋。line=床のすぐ上の行、rows=上からの行 */
const room = (line: string, up: Record<number, string> = {}, H = 9): string => {
  const W = line.length;
  const rows: string[] = [];
  for (let r = 0; r < H; r++) rows.push((up[r] ?? '').padEnd(W, '.'));
  rows.push(line, '#'.repeat(W), '#'.repeat(W));
  return rows.join('\n');
};
let n = 0;
function stage(map: string, ents: Record<string, EntDef> = {}, sec: Partial<SectionDef> = {}, seed = 1, opt?: Record<string, any>): PlatState {
  const id = 'see-t' + n++;
  registerStage({ id, ch: -1, name: 't', theme: 'me', music: 'ch3', rules: { see: true }, opt, sections: [{ map, ents, ...sec }] });
  return initPlat(id, seed);
}
let fxs: string[] = [];
const last = new WeakMap<PlatState, [number, number]>();
function run(s: PlatState, frames: number, f: In = () => [0, 0], each?: (s: PlatState, k: number) => void): void {
  let p = last.get(s) ?? [0, 0];
  for (let k = 0; k < frames; k++) {
    const w = f(k, s);
    stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], (nm) => { fxs.push(nm); });
    p = w;
    last.set(s, p);
    each?.(s, k);
  }
}
const ent = (s: PlatState, t: string): Ent => s.e.find((e) => e.t === t && !e.gone)!;
const mid = (s: PlatState, i: number) => s.h[i].x + 13;
const put = (s: PlatState, i: number, col: number, feet: number): void => { s.h[i].x = col * T + 3; s.h[i].y = feet * T - s.h[i].h; s.h[i].vx = s.h[i].vy = 0; };
/** x 列まで歩く入力 */
const to = (s: PlatState, i: number, x: number): number => (mid(s, i) < x - 4 ? R : mid(s, i) > x + 4 ? L : 0);
const flat = () => stage(room('..1...2.................'));

test('指は3本。480fに1本戻り、0本で押すと60f つき指', () => {
  const s = flat();
  run(s, 5);
  run(s, 30, (k) => [k % 10 === 0 ? C : 0, 0]);
  const f = seeOf(s).f[0];
  assert.equal(f.n, 0);
  assert.equal(seeOf(s).f[1].n, 3);
  run(s, 1, () => [C, 0]);
  assert.equal(f.jam, 60);
  const rc = f.rc;
  run(s, 58);
  assert.equal(f.rc, rc, 'つき指の間は回復しない');
  run(s, 482 - rc);
  assert.equal(f.n, 1);
  assert.equal(s.st.yubi[0], 3);
});

test('8f以下は足もと、9f以上は伸ばした先。最大10タイル。しるしは150f残る', () => {
  for (const hold of [1, 8]) {
    const s = flat();
    run(s, 5);
    run(s, hold + 1, (k) => [k < hold ? C : 0, 0]);
    const m = seeOf(s).m[0];
    assert.equal(m.y, s.h[0].y + s.h[0].h, `押した長さ ${hold}`);
    run(s, 149);
    assert.ok(m.tm > 0);
    run(s, 2);
    assert.ok(m.tm <= 0);
  }
  const s = flat();
  run(s, 5);
  const x = s.h[0].x;
  run(s, 61, (k) => [k < 60 ? C | R : 0, 0]);
  const m = seeOf(s).m[0];
  assert.ok(Math.abs(m.x - mid(s, 0) - 320) < 6, `${m.x - mid(s, 0)}`);
  assert.ok(s.h[0].x - x < 50, '伸ばしている間は足が止まる');
});

test('しるしは、自分に見えている動く物にだけ貼りつく', () => {
  for (const [see, want] of [[0, true], [1, false]] as const) {
    const s = stage(room('...1m.....2...'), { m: { t: 'medama', len: 4, see } });
    run(s, 5);
    const e = ent(s, 'medama');
    run(s, 11, (k) => [k < 10 ? C : 0, 0]);
    assert.equal(seeOf(s).m.length, 1);
    if (Math.abs(seeOf(s).m[0].x - e.x - e.w / 2) > 60) assert.fail('指が届いていない');
    assert.equal(seeOf(s).m[0].id === e.id, want);
  }
});

test('2人が同じフレームに指さしても、しるしは2つ', () => {
  const s = flat();
  run(s, 5);
  run(s, 3, (k) => [k === 0 ? C : 0, k === 0 ? C : 0]);
  assert.deepEqual(seeOf(s).m.map((m) => m.i), [0, 1]);
});

test('とりかえ障子: 破ってから60f後に入れ替わる。2人同時でも1回', () => {
  for (const both of [false, true]) {
    const s = stage(room('.12s........'), { s: { t: 'shoji' } });
    run(s, 5);
    if (both) put(s, 0, 2, 10), put(s, 1, 2, 10), (s.rules.ghost = true);
    let torn = -1;
    let at = -1;
    run(s, 120, () => [both ? R : 0, R], (s, k) => {
      if (torn < 0 && fxs.includes('see_shoji')) torn = k;
      if (at < 0 && s.swap) at = k;
      if (torn < 0) fxs = fxs.filter((q) => q !== 'see_shoji');
    });
    fxs = [];
    assert.ok(Math.abs(at - torn - 60) <= 1, `${at - torn}`);
    assert.equal(s.swap, 1);
  }
});

test('見えない人がとげを踏むと、見えていた相方の見殺しに数える', () => {
  for (const [see, misu] of [[1, [0, 1]], [0, [0, 0]]] as const) {
    const s = stage(room('2.1..z.....'), { z: { t: 'toge', see } });
    run(s, 80, () => [R, 0]);
    assert.deepEqual(s.st.misu, misu);
  }
});

test('2人布団: 30f以内にそろえば高く、1人なら低い', () => {
  const top = (lag: number): number[] => {
    const s = stage([...Array(14).fill('.'.repeat(9)), '...1.2...', '##f....##', '#########'].join('\n'), { f: { t: 'futon', w: 5 } });
    run(s, 10);
    const y = [s.h[0].y, s.h[1].y];
    const hi = [0, 0];
    run(s, 110, (k) => [k === 0 ? A : 0, lag >= 0 && k === lag ? A : 0], (s) => { for (const i of [0, 1]) hi[i] = Math.max(hi[i], y[i] - s.h[i].y); });
    return hi;
  };
  for (const lag of [0, 15, 29]) assert.ok(top(lag).every((v) => v > 8 * T), `ずれ ${lag}: ${top(lag)}`);
  assert.ok(top(-1)[0] < 3 * T, `${top(-1)}`);
});

test('提灯: 手を離れて90fで消える。手ぶらの人は触れるだけで受け取り、受け持ちが替わる', () => {
  const s = stage(room('.1.............2.....'), {}, { opt: { ton: 0 } });
  run(s, 5);
  const e = ent(s, 'ton');
  assert.equal(e.held, 1);
  assert.equal(s.swap, 0);
  run(s, 1, () => [B | D, 0]);
  run(s, 60);
  assert.equal(e.held, 0);
  assert.ok(e.lit);
  run(s, 40);
  assert.ok(!e.lit);
  run(s, 170, (_k, s) => [0, e.held ? 0 : to(s, 1, e.x + 10)]);
  assert.equal(e.held, 2);
  assert.equal(s.swap, 1);
});

test('鏡: 左右が入れ替わる。途中で替わったら、押していた向きは30fだけ元のまま', () => {
  const s = stage(room('.....1....2.........'), {}, { opt: { mir: 1 } });
  run(s, 5);
  const x = [s.h[0].x, s.h[1].x];
  run(s, 20, () => [R, R]);
  assert.ok(s.h[0].x > x[0] && s.h[1].x < x[1]);
  const q = stage(room('.2..........1...s........................'), { s: { t: 'shoji', mir: 0 } });
  run(q, 5);
  let at = -1;
  let turn = -1;
  run(q, 200, () => [R, 0], (q, k) => {
    if (at < 0 && seeOf(q).mir === 0) at = k;
    if (at >= 0 && turn < 0 && seeOf(q).dir[0] < 0) turn = k;
  });
  assert.ok(at > 0 && Math.abs(turn - at - 30) <= 2, `${turn - at}`);
});

test('離れすぎ止め: 22タイルより遠くへは歩けない', () => {
  const s = stage(room('1.2' + '.'.repeat(40)));
  run(s, 400, () => [0, R]);
  const d = (s.h[1].x - s.h[0].x) / T;
  assert.ok(d > 21 && d < 23.5, `${d}`);
});

// ── 3-3 ──
const mats = (seed: number) => stage(room('.', {}, 1), {}, { map: ['', '', '', '', '', '', '', '.1..............2.....', '####t.............####', '####..............####', '####..............####', '~~~~~~~~~~~~~~~~~~~~~~'].map((r) => r.padEnd(22, '.')).join('\n'), ents: { t: { t: 'tatami' } } }, seed);
test('色畳: 安全な畳に乗り続ければ6回で開き、だめな畳は落ちる', () => {
  for (const seed of [1, 2, 3, 4]) {
    const s = mats(seed);
    s.rules.ghost = true;
    run(s, 3);
    const e = ent(s, 'tatami');
    put(s, 0, 6, 8);
    put(s, 1, 14, 8);
    const seen = new Set<number>();
    run(s, 2400, (_k, s) => [0, 1].map((i) => {
      if (e.st !== 1 && e.st !== 2) return 0;
      seen.add(e.r);
      const m = safeMats(e, i as 0 | 1).map((q) => e.x + (q + 0.5) * 3 * T).sort((a, b) => Math.abs(a - mid(s, i)) - Math.abs(b - mid(s, i)))[0];
      return to(s, i, m);
    }) as [number, number]);
    assert.equal(e.st, 3, `種 ${seed}`);
    assert.equal(seen.size, 6);
    assert.ok(!s.e.some((q) => q.t === 'kakoi' && !q.gone));
  }
  const s = mats(5);
  run(s, 3);
  const e = ent(s, 'tatami');
  put(s, 0, 6, 8);
  put(s, 1, 14, 8);
  run(s, 700, (_k, s) => [0, 1].map((i) => (e.st === 1 ? to(s, i, e.x + ([0, 1, 2, 3, 4, 5].find((q) => !safeMats(e, 0).includes(q))! + 0.5) * 3 * T) : 0)) as [number, number]);
  assert.ok(s.dead || s.st.blame[0] + s.st.blame[1] > 0);
});

test('残像の床: 位置は時刻だけで決まり、1周で戻る。人を乗せて運ぶ', () => {
  const d = { t: 'zure', go: 5, spd: 1.6, wait: 12, x: 0, y: 0 } as EntDef;
  assert.equal(zureCycle(d), 224);
  assert.deepEqual(zureAt(d, 0), [0, 1]);
  assert.deepEqual(zureAt(d, 112 + 5), [160, 1]);
  assert.equal(zureAt(d, 224 + 40)[0], zureAt(d, 40)[0]);
  const b = { t: 'zure', blink: [90, 90], x: 0, y: 0 } as unknown as EntDef;
  assert.deepEqual([zureAt(b, 89)[1], zureAt(b, 90)[1], zureAt(b, 180)[1]], [1, 0, 1]);
  const s = stage(room('.1................', { 6: '....z.....2' }), { z: { t: 'zure', go: 4, w: 3, full: 1 } });
  run(s, 2);
  put(s, 0, 5, 5.9);
  run(s, 60);
  assert.equal(s.h[0].on, 2);
  assert.ok(s.h[0].x > 6 * T, '床と一緒に動く');
});

test('見張り目玉: 全開の間に動くとやられ、止まっていれば平気', () => {
  for (const [move, dead] of [[false, 0], [true, 1]] as const) {
    const s = stage(room('.1................2.', { 1: '......m' }), { m: { t: 'miharu', who: 0, from: 0, to: 30 } });
    const e = () => ent(s, 'miharu');
    run(s, 700, (k) => [(e().st === 2 ? move : true) && k > 5 ? (Math.floor(k / 40) % 2 ? R : L) * (e().st === 2 && !move ? 0 : e().st === 1 && e().tm < 30 ? 0 : 1) : 0, 0]);
    assert.equal(s.st.blame[0] + s.st.blame[1] > 0 ? 1 : 0, dead);
    if (dead) assert.ok(s.st.misu[1] > 0, '見えていた相方のせい');
  }
});

const dame = (seed: number) => {
  const W = 20;
  const rows = Array(5 * 7 + 6).fill('#' + '.'.repeat(18) + '#');
  rows[5] = '#..1.......2.......#';
  rows[6] = '#d' + '.'.repeat(17) + '#';
  rows.push('#'.repeat(W));
  return stage(rows.join('\n'), { d: { t: 'dame' } }, {}, seed);
};
test('ダメ出し三択: 正解の列に入れば5段落ちる。だめな列はつぶれ、見えていた方のせいになる', () => {
  const s = dame(3);
  const e = ent(s, 'dame');
  s.rules.ghost = true;
  run(s, 2200, (_k, s) => [0, 1].map((i) => (e.st === 1 ? to(s, i, e.x + (e.ok * 6 + 3) * T) : 0)) as [number, number]);
  assert.equal(e.st, 4);
  assert.equal(s.st.blame[0] + s.st.blame[1], 0);
  const q = dame(4);
  const f = ent(q, 'dame');
  q.rules.ghost = true;
  run(q, 400, (_k, q) => [f.st === 1 ? to(q, 0, f.x + (f.ok * 6 + 3) * T) : 0, f.st === 1 ? to(q, 1, f.x + (f.bad[0] * 6 + 3) * T) : 0]);
  assert.ok(q.st.misu[0] > 0, `${q.st.misu} ${q.st.blame} ${f.st} ${f.tm} ${f.bad} ${mid(q, 1)}`);
});

// ── 3-4 ──
test('二人箱: 同じ向きに2人で押すと1.3px/f。1人でも、逆向きでも動かない', () => {
  const mk = () => {
    const s = stage(room('.12..n.......................'), { n: { t: 'niko', to: [2, 20] } });
    run(s, 60, () => [R, R]);
    return s;
  };
  const s = mk();
  const x = ent(s, 'niko').x;
  run(s, 60, () => [R, R]);
  assert.ok(Math.abs(ent(s, 'niko').x - x - 78) < 6, `${ent(s, 'niko').x - x}`);
  run(s, 1);
  const one = ent(s, 'niko').x;
  run(s, 60, () => [0, R]);
  assert.equal(ent(s, 'niko').x, one);
  run(s, 900, () => [R, R]);
  assert.equal(ent(s, 'niko').x, 20 * T);
});

test('矢の廊下: 向いてふんばれば平気、背中に当たるとやられる', () => {
  const map = ['###############', '#.............#', 'y......1.......', '###############', '###############', '###############', '#.............#', '.......2.......', '###############'].map((r) => r.padEnd(15, '#')).join('\n').replace(/#([.])/g, '#$1');
  const mk = (seed: number) => stage(map, { y: { t: 'yabu', w: 15, row: 5 } }, {}, seed);
  for (const face of [true, false]) {
    const s = mk(2);
    const e = ent(s, 'yabu');
    run(s, 2600, (_k, s) => [0, 1].map((i) => {
      if (!e.q) return 0;
      const a = s.e.find((q) => q.t === 'ya' && !q.gone && q.i === i);
      const q = e.q.find((v: any) => v.r === i);
      const d = a ? -Math.sign(a.vx) : q ? q.d * -1 : 0;
      const w = a ? -Math.sign(a.vx) : q ? -(q.d > 0 ? 1 : -1) : 0;
      void d;
      if (!w) return 0;
      const f = face ? w : -w;
      return s.h[i].face !== f ? (f > 0 ? R : L) : a ? B : 0;
    }) as [number, number]);
    if (face) {
      assert.equal(s.st.blame[0] + s.st.blame[1], 0);
      assert.equal(e.st, 2);
    } else assert.ok(s.st.misu[0] + s.st.misu[1] > 0);
  }
});

test('鉄下駄: まきびしは履いた人だけ平気。やすりで脱げる。棒はスイカを割り、30fに1回', () => {
  const map = room('2.1g..mmmm..o...', {});
  const E = { g: { t: 'geta' }, m: { t: 'maki' }, o: { t: 'getaoff', h: 3 } } as Record<string, EntDef>;
  const s = stage(map, E);
  run(s, 100, () => [R, 0]);
  assert.equal(s.st.blame[0], 0);
  run(s, 60, () => [R, 0]);
  assert.equal(seeOf(s).geta, -1);
  const q = stage(room('2.1...mmmm......', {}), E);
  run(q, 100, () => [R, 0]);
  assert.equal(q.st.blame[0], 1);
  const w = stage(room('..1.2...........', { 7: '......s' }), { s: { t: 'suika' } }, { opt: { oni: 1 } });
  run(w, 3);
  put(w, 1, 2, 8.6);
  run(w, 30);
  assert.equal(w.h[1].on, 3, '肩車');
  run(w, 34, () => [R, 0]);
  w.h[1].face = 1;
  const had = !!ent(w, 'suika');
  run(w, 3, (k) => [0, k === 0 ? B : 0]);
  assert.ok(had && !ent(w, 'suika'), `${w.h[1].x / T} ${w.h[1].y / T}`);
});

test('鏡の床: ズレが24f続くと割れ、そろうと戻る', () => {
  const s = stage(room('.....1.......2.......', { 6: '..k...........' }), { k: { t: 'kyu' } }, { opt: { sym: 9.5 + 0 } });
  s.rules.ghost = true;
  run(s, 40);
  assert.equal(ent(s, 'kyu').solid, 2);
  let at = -1;
  run(s, 60, () => [0, R], (s, k) => { if (at < 0 && !ent(s, 'kyu').solid) at = k; });
  assert.ok(at > 24, `${at}`);
  run(s, 60, (_k, s) => [to(s, 0, 19 * T - mid(s, 1)), 0]);
  assert.equal(ent(s, 'kyu').solid, 2);
});

test('半分の具: 45f以内に両方取ると1個', () => {
  for (const [lag, got] of [[0, 1], [40, 1], [70, 0]] as const) {
    const s = stage(room('.1.h.......h.2.......'), { h: { t: 'hangu', n: 1 } });
    run(s, 5);
    run(s, 160, (k) => [k < 40 ? R : 0, k >= lag && k < lag + 40 ? L : 0]);
    assert.equal((s.gu >> 1) & 1, got, `ずれ ${lag}`);
  }
});

const pit = (seed: number, mir?: any) => {
  const N = 9;
  const rows = Array(16 + N * 16 + 10).fill('#' + '.'.repeat(20) + '#');
  rows[0] = '#g...................#';
  rows[2] = '#........12..........#';
  rows[3] = '#........==..........#';
  rows.push('#'.repeat(22));
  return stage(rows.join('\n'), { g: { t: 'gasa', mir, w: 20 } }, {}, seed);
};
test('相合い傘: 口を見て2人で押せば9段抜ける。1人の力では抜けられない', () => {
  let solo = 0;
  for (const seed of [1, 2, 3]) {
    for (const both of [true, false]) {
      const s = pit(seed, both ? { 3: 1, 6: 0 } : undefined);
      const e = ent(s, 'gasa');
      run(s, 1800, (_k, s) => {
        const c = e.bx + ([2, 6, 11][e.g[e.k] ?? 1] + 3.5) * T;
        const w = e.st !== 1 || e.k > 8 ? 0 : Math.sign(c - e.x - 64) * (Math.abs(c - e.x - 64) > 12 ? 1 : 0);
        const m = seeOf(s).mir;
        const v = (i: number) => (m === i ? -w : w) > 0 ? R : (m === i ? -w : w) < 0 ? L : 0;
        return [v(0), both ? v(1) : 0];
      });
      if (both) assert.equal(e.st, 2, `種 ${seed} 段 ${e.k} 死 ${s.st.blame}`);
      else if (e.st === 2) solo++;
      if (both) assert.equal(seeOf(s).ride[0], -1);
    }
  }
  assert.ok(solo < 3);
  const s = pit(1);
  assert.equal(shelfY(ent(s, 'gasa'), { t: 'gasa' }, 2), ent(s, 'gasa').by + 48 * T);
});

// ── 3-5 ──
test('大目玉: 鳴子3回で起きて2人ともやられる。同じ鳴子は1回だけ', () => {
  const s = stage(room('.1n.n.n.....e.......2', {}, 12), { n: { t: 'naruko', see: 0 }, e: { t: 'nemuri', w: 5, h: 5 } });
  const e = ent(s, 'nemuri');
  run(s, 14, () => [R, 0]);
  assert.equal(e.n, 1);
  run(s, 40, (k) => [k % 20 < 10 ? L : R, 0]);
  assert.ok(e.n <= 2);
  run(s, 60, () => [R, 0]);
  assert.equal(e.n, 3);
  run(s, 50);
  assert.ok(s.dead || s.st.blame[0] > 0);
});

test('追ってくる大目玉: 差が開くと速くなり、触れるとやられる', () => {
  const s = stage(room('o............1.2' + '.'.repeat(60)), { o: { t: 'oome', spd: 1, fast: 3, gap: 12, delay: 1, to: 60 } });
  const e = ent(s, 'oome');
  run(s, 4);
  const x = e.x;
  run(s, 10);
  assert.ok(Math.abs(e.x - x - 30) < 4, `${e.x - x}`);
  run(s, 60);
  const y = e.x;
  run(s, 10);
  assert.ok(Math.abs(e.x - y - 10) < 1);
  run(s, 400);
  assert.ok(s.st.blame[0] + s.st.blame[1] > 0);
});

test('部屋の目: 入った人だけ変わり、出ると戻る。うらがえしの部屋では左右が逆', () => {
  const s = stage(room('1..a......b.........c.....2......'), { a: { t: 'mado', len: 7, me: 'yami', room: 1 }, b: { t: 'mado', len: 5, me: 'kagami', room: 2 }, c: { t: 'mado', len: 3, me: '', room: 3 } });
  const log: string[] = [];
  run(s, 400, (_k, s) => [seeOf(s).me[0] === 'kagami' ? L : R, 0], (s) => { const m = seeOf(s).me[0] || '-'; if (log[log.length - 1] !== m) log.push(m); });
  assert.deepEqual(log, ['-', 'yami', 'kagami', '-']);
  assert.equal(seeOf(s).me[1], '');
});

test('お迎えの傘: 45f以内に2人つかむと終わり。1人だと手が滑る', () => {
  const mk = () => stage(room('.....1..2.....', { 9: '' }), { m: { t: 'omukae' } }, { map: room('.....1m...2...') });
  const s = mk();
  run(s, 300, (k) => [k < 30 ? R : 0, k > 20 ? L : 0]);
  assert.ok(s.over, '開いて、ステージが終わる');
  const q = mk();
  fxs = [];
  run(q, 120, (k) => [k < 20 ? R : 0, 0]);
  assert.ok(!q.over && fxs.includes('omukae_slip'));
});

test('合わせ鏡: 渡し板は左右に1人ずつ立つと落ち、鏡の床は2人そろうと割れる', () => {
  const s = stage(room('.a..fff..b...', {}, 6) , { f: { t: 'futa', ch: ['1a', '1b'] }, a: { t: 'btn', ch: '1a' }, b: { t: 'btn', ch: '1b' } }, { map: room('1a..f....b..2', {}, 6) });
  put(s, 0, 1, 7);
  run(s, 90);
  assert.equal(ent(s, 'futa').st, 0, '1人では落ちない');
  put(s, 1, 9, 7);
  run(s, 60);
  assert.equal(ent(s, 'futa').st, 2);
  assert.equal(ent(s, 'futa').solid, 0);
  const q = stage(room('1.........2', { 5: '...k' }), { k: { t: 'kagami', w: 4 } });
  put(q, 0, 3, 5);
  run(q, 90);
  assert.equal(ent(q, 'kagami').st, 0, '1人では割れない');
  put(q, 0, 3, 5);
  put(q, 1, 5, 5);
  run(q, 80);
  assert.equal(ent(q, 'kagami').st, 2);
});

test('below: 次の区画が真下につながり、横へずらせる', () => {
  const id = 'see-t' + n++;
  registerStage({ id, ch: -1, name: 't', theme: 'me', music: 'ch3', sections: [{ map: room('1.2.......') }, { map: room('.C........'), below: true, shift: 2 }] });
  const [a, b] = getLevel(id).secs;
  assert.equal(b.x - a.x, 2 * T);
  assert.equal(b.y - a.y, 12 * T);
});

test('大目玉の最期: 屋根の端で池へ落ち、きれいな目で浮いてくる', () => {
  const s = stage(room('o........1.2...'), { o: { t: 'oome', spd: 3, gap: 99, delay: 0, to: 40, pond: [6, 14] } });
  put(s, 0, 13, 9);
  s.h.forEach((h) => { h.gone = 1; });
  fxs = [];
  run(s, 200);
  assert.ok(ent(s, 'oome').wet > 0);
  assert.equal(fxs.filter((f) => f === 'oome_splash').length, 1);
});

// ── でたらめな入力 ──
const all = () => stage(
  ['', '', '....t', '', '..h...i...z.......m', '', '######..k..####..######....######', '.1.2a.b..f.....s..n..j..e...g..w.o.q....', '########################################', '########################################'].map((r) => r.padEnd(40, '.')).join('\n'),
  { t: { t: 'miharu', who: 1 }, h: { t: 'suika' }, i: { t: 'ita', see: 0, stay: 60 }, z: { t: 'zure', lagTo: 0, lag: 0.4 }, m: { t: 'hangu', n: 0 }, k: { t: 'kyu' }, a: { t: 'mado', len: 6, me: 'kagami', room: 1 }, b: { t: 'geta' }, f: { t: 'toge', see: 1 }, s: { t: 'shoji' }, n: { t: 'niko' }, j: { t: 'omoshi' }, e: { t: 'medama', len: 3 }, g: { t: 'maki' }, w: { t: 'naruko' }, o: { t: 'futon', w: 2 }, q: { t: 'omukae' } },
  { opt: { sym: 12, oni: 1, clones: 1 } }, 7, { shuffle: true });
test('でたらめな入力でも壊れず、途中の写しから同じ結果になる', () => {
  let seed = 12345;
  const rnd = (m: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) % m;
  for (const mk of [all, () => pit(9, { 1: 0 }), () => mats(9), () => dame(9), () => stage(room('.12.......n....', { 2: '...g' }), { n: { t: 'noren' }, g: { t: 'ga' } }, { opt: { ton: 1 } }, 3)]) {
    const s = mk();
    const keys = [0, 0];
    for (let q = 0; q < 12; q++) {
      const c = clone(s);
      last.set(c, [...(last.get(s) ?? [0, 0])] as [number, number]);
      const tape: [number, number][] = [];
      run(s, 200, () => {
        for (const i of [0, 1]) if (rnd(9) === 0) keys[i] = [L, R, R, R | A, L | A, A, B, D, D | B, U | B, C, C | R, 0][rnd(13)];
        tape.push([keys[0], keys[1]]);
        return [keys[0], keys[1]];
      });
      run(c, 200, (k) => tape[k]);
      assert.equal(hashState(s), hashState(c));
      for (const h of s.h) assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy));
    }
  }
});
