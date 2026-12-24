// 5章 磁: 設計書の数値(引き合う距離、発射の高さ、色替え、床の弾み)、境目、同時押し、でたらめな操作、番長の骨組み
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { registerStage } from '../src/plat/level.ts';
import type { SectionDef } from '../src/plat/level.ts';
import type { PlatState } from '../src/plat/state.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { MAG, bondOf, magOf, shot } from '../src/plat/rules/mag.ts';
import { noise } from './plat-core.test.ts';

await import('../src/levels/ch05/1.ts');
await import('../src/levels/ch05/2.ts');

const T = 32;
const F = 20;
/** 床の上面が行 F の、平らな地図。put=[列, 行, 文字] fl=床の文字 */
const map = (w: number, put: [number, number, string][] = [], fl = '#'): string => {
  const g = Array.from({ length: 24 }, (_, r) => Array.from({ length: w }, (): string => (r < F ? '.' : r === F ? fl : '#')));
  for (const [c, r, ch] of put) g[r][c] = ch;
  return '\n' + g.map((r) => r.join('')).join('\n') + '\n';
};
const stage = (id: string, m: string, ents: SectionDef['ents'] = {}, opt: any = {}): void => {
  registerStage({ id, ch: 5, name: 't', theme: 'ji', music: 'ch5', rules: { mag: true }, sections: [{ map: m, ents, opt }] });
};
class Sim {
  s: PlatState;
  fx: string[] = [];
  p: [number, number] = [0, 0];
  constructor(id: string, x0?: number, x1?: number, pol?: [1 | -1, 1 | -1], seed = 1) {
    this.s = initPlat(id, seed);
    if (x0 !== undefined) this.put(0, x0);
    if (x1 !== undefined) this.put(1, x1);
    if (pol) for (const i of [0, 1] as const) this.s.h[i].pol = pol[i];
  }
  /** 中心の列 x、足の行 row に置く */
  put(i: 0 | 1, x: number, row = F): void {
    const h = this.s.h[i];
    h.x = x * T - h.w / 2;
    h.y = row * T - h.h;
    h.vx = h.vy = 0;
    h.on = 1;
  }
  run(a: string, b: string, n = 1, stop?: () => boolean): number {
    for (let f = 0; f < n; f++) {
      const w: [number, number] = [word(...a), word(...b)];
      stepPlat(this.s, [makePad(w[0], this.p[0]), makePad(w[1], this.p[1])], (q) => this.fx.push(q));
      this.p = w;
      if (stop?.()) return f + 1;
    }
    return n;
  }
  gap(): number { return Math.abs(this.s.h[0].x - this.s.h[1].x); }
  foot(i: 0 | 1): number { return F - (this.s.h[i].y + this.s.h[i].h) / T; }
  /** くっつかせて、i を上の肩車にする */
  tower(i: 0 | 1): void {
    this.run('', '', 200, () => !!bondOf(this.s));
    this.run('', '', 20);
    this.run(i ? '' : 'U', i ? 'U' : '');
    this.run('', '', 20);
    const b = bondOf(this.s);
    assert.ok(b && b.v === 1 && b.up === i, '肩車になる');
  }
  dead(n = 900): string { this.run('', '', n, () => !!this.s.dead); return this.s.dead ? 'dead' : ''; }
}

stage('t5-flat', map(60, [[2, F - 1, 'C']]));
stage('t5-n', map(60, [[2, F - 1, 'C']], 'N'));
stage('t5-ban', map(60, [[2, F - 1, 'C']]), {}, { magBan: [1] });
stage('t5-pair', map(60, [[2, F - 1, 'C']]), {}, { magPair: true });
stage('t5-scrap', map(40, [[2, F - 1, 'C'], [16, F - 1, 's']]), { s: { t: 'magscrap', pol: -1, navel: 0, h: 9 } });
stage('t5-scrap2', map(40, [[2, F - 1, 'C'], [16, F - 1, 's']]), { s: { t: 'magscrap', pol: 1, navel: 0, h: 9 } });
for (const f of [1, 2]) stage('t5-ban' + f, map(30, [[2, F - 1, 'C'], [21, F - 1, 'b']]), { b: { t: 'bancho', form: f, len: 20 } });
stage('t5-ban3', map(8, [[2, F - 1, 'C'], [1, F - 1, 'b']]), { b: { t: 'bancho', form: 3, lanes: [[3, 5]], w: 5 } });
stage('t5-ban4', map(30, [[2, F - 1, 'C'], [8, F - 1, 'b'], [1, 2, 'l'], [2, 2, 'r']]), { b: { t: 'bancho', form: 4 }, l: { t: 'magtsuno', side: 0 }, r: { t: 'magtsuno', side: 1 } });

test('引き合い: 6タイル以内で始まり、7.5までは続く。離れていれば何も起きない', () => {
  const far = new Sim('t5-flat', 10, 16.3, [1, -1]);
  far.run('', '', 60);
  assert.ok(Math.abs(far.gap() - 6.3 * T) < 2, '6.3タイルでは動かない');
  const near = new Sim('t5-flat', 10, 15.8, [1, -1]);
  near.run('', '');
  assert.equal(magOf(near.s)!.link, 1);
  near.run('', '', 200, () => !!bondOf(near.s));
  assert.ok(bondOf(near.s), 'くっつく');
  assert.equal(bondOf(near.s)!.v, 0, '床の上では横に並ぶ');
  const same = new Sim('t5-flat', 10, 12, [1, 1]);
  same.run('', '', 60);
  assert.ok(Math.abs(same.gap() - 2 * T) < 2, '同じ色は引き合わない');
});

test('ふんばる人は動かず、相方だけが引き寄せられる', () => {
  const g = new Sim('t5-flat', 10, 15.5, [1, -1]);
  const x = g.s.h[0].x;
  g.run('B', '', 200, () => !!bondOf(g.s));
  assert.ok(bondOf(g.s));
  assert.ok(Math.abs(g.s.h[0].x - x) < 3);
});

test('真上の打ち上げは10タイル。24フレームの火花のあと', () => {
  const g = new Sim('t5-flat', 10, 12, [1, -1]);
  g.tower(1);
  g.run('C', '');
  const n = g.run('', '', 60, () => !bondOf(g.s));
  assert.ok(n >= MAG.FUSE - 2 && n <= MAG.FUSE + 3, `${n}フレーム`);
  assert.equal(g.s.h[0].pol, g.s.h[1].pol, '2人とも、押さなかった人の色');
  assert.equal(g.s.h[1].pol, -1);
  assert.ok(shot(g.s, 1));
  let hi = 0;
  g.run('', '', 60, () => ((hi = Math.max(hi, g.foot(1))), false));
  assert.ok(hi > 9.9 && hi < 10.2, `足の高さ ${hi}`);
  assert.ok(!shot(g.s, 1) || !g.s.h[1].on, '床についたら印は消える');
});

test('2人とも押すと、くっついたまま色だけ入れ替わる。ずれは火花の間なら許す', () => {
  for (const d of [0, 8, 15, 22]) {
    const g = new Sim('t5-flat', 10, 12, [1, -1]);
    g.run('', '', 200, () => !!bondOf(g.s));
    g.run('', '', 20);
    if (d) {
      g.run('C', '');
      if (d > 1) g.run('', '', d - 1);
      g.run('', 'C');
    } else g.run('C', 'C');
    g.run('', '', 40);
    assert.ok(bondOf(g.s), `ずれ${d}: 離れない`);
    assert.deepEqual([g.s.h[0].pol, g.s.h[1].pol], [-1, 1], `ずれ${d}`);
  }
  const late = new Sim('t5-flat', 10, 12, [1, -1]);
  late.run('', '', 200, () => !!bondOf(late.s));
  late.run('', '', 20);
  late.run('C', '');
  late.run('', '', 40);
  assert.ok(!bondOf(late.s), '1人だけなら飛ぶ');
});

test('磁石の床: 違う色は張りついて跳べず、同じ色は6.5タイル弾む', () => {
  const g = new Sim('t5-n', 10, 20, [-1, 1]);
  g.put(1, 30, F - 0.5);
  let hi = 0;
  g.run('', '', 90, () => ((hi = Math.max(hi, g.foot(1))), false));
  assert.ok(hi > 6 && hi < 7, `弾み ${hi}`);
  assert.equal(magOf(g.s)!.st[0]?.f, 't');
  const x = g.s.h[0].x;
  g.run('R', '', 30);
  assert.ok(g.s.h[0].x > x + 30, '歩ける');
  assert.ok(Math.abs(g.foot(0)) < 0.05);
});

test('封じ札と連名の札', () => {
  const a = new Sim('t5-ban', 10, 30, [1, -1]);
  a.run('C', 'C');
  a.run('', '', 20);
  assert.deepEqual([a.s.h[0].pol, a.s.h[1].pol], [-1, -1], 'ヅレの C は効かない');
  const b = new Sim('t5-pair', 10, 30, [1, 1]);
  b.run('C', '');
  b.run('', '', 40);
  assert.equal(b.s.h[0].pol, 1, '1人では替わらない');
  b.run('C', '');
  b.run('', '', 18);
  b.run('', 'C');
  b.run('', '', 20);
  assert.deepEqual([b.s.h[0].pol, b.s.h[1].pol], [-1, -1], '24フレーム以内なら2人とも替わる');
});

/** 山へ横に撃つ。押すのは後ろ(ふんばる人) */
const fireAt = (g: Sim, back: 0 | 1): void => {
  g.run('', '', 200, () => !!bondOf(g.s));
  g.run('', '', 20);
  const k = (c: string): [string, string] => (back ? ['', c] : [c, '']);
  g.run(...k('B'), 6);
  g.run(...k('BC'));
  g.run(...k('B'), 40, () => !bondOf(g.s));
};
test('鉄くずの山: 同じ色で割れ、違う色だと取り込まれて、相方が引っこ抜ける', () => {
  const a = new Sim('t5-scrap', 10, 11, [1, -1]);
  fireAt(a, 0);
  a.run('', '', 60);
  assert.ok(a.fx.includes('mag_wareta'));
  assert.equal(a.s.e.find((e) => e.t === 'magscrap')!.solid, 0);
  const b = new Sim('t5-scrap2', 10, 11, [1, -1]);
  fireAt(b, 0);
  b.run('', '', 60, () => b.fx.includes('mag_baku'));
  const e = b.s.e.find((q) => q.t === 'magscrap')!;
  assert.equal(e.held, 1);
  assert.equal(b.s.h[1].gone, 1);
  b.run('', '', 20);
  b.run('C', '');
  b.run('', '', 12);
  b.run('R', '', 200, () => b.s.h[0].x > 11 * T);
  b.run('B', '', 90, () => e.held < 0 || b.fx.includes('mag_nuketa'));
  assert.ok(b.fx.includes('mag_nuketa'), '助かる');
  assert.equal(b.s.h[1].gone, 0);
  const c = new Sim('t5-scrap2', 10, 11, [1, -1]);
  fireAt(c, 0);
  assert.equal(c.dead(420), 'dead', '放っておくとやられ');
});

test('番長 1形態: へその間に同じ色で撃つと1減り、2回で倒れる', () => {
  const g = new Sim('t5-ban1', 4, 26, [1, 1]);
  const e = () => g.s.e.find((q) => q.t === 'bancho')!;
  const modes = new Set<string>();
  for (let n = 0; n < 2; n++) {
    // へそが出るまで、2人とも画面の外側で待たせる
    g.run('', '', 1200, () => {
      modes.add(e().mode);
      if (e().mode !== 'open') for (const i of [0, 1] as const) g.put(i, i ? 3 : 1, F - 6);
      return e().mode === 'open';
    });
    assert.equal(e().mode, 'open');
    g.put(0, 14);
    g.put(1, 15);
    g.s.h[1].pol = e().pol;
    g.s.h[0].pol = -e().pol as 1 | -1;
    fireAt(g, 0);
    g.run('', '', 60, () => e().hp === 1 - n);
    assert.equal(e().hp, 1 - n);
    g.run('', '', 5);
  }
  assert.equal(e().done, 1);
  for (const m of ['pull0', 'pull', 'fist0', 'fist', 'open']) assert.ok(modes.has(m), m);
});

test('番長 2形態: 薙ぎ払いと雨が続けて同じにならず、胸の色が途中で変わる', () => {
  const g = new Sim('t5-ban2', 2, 3, [1, 1], 5);
  const e = () => g.s.e.find((q) => q.t === 'bancho')!;
  const seq: string[] = [];
  let was = '';
  let swaps = 0;
  g.run('', '', 4000, () => {
    for (const i of [0, 1] as const) g.put(i, i ? 3 : 1, F - 12);
    const m = e().mode;
    if (m !== was && (m === 'arm' || m === 'rain')) seq.push(m);
    was = m;
    return false;
  });
  swaps = g.fx.filter((n) => n === 'mag_kawaru').length;
  assert.ok(seq.length >= 4, seq.join());
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1]);
  assert.ok(swaps >= 3);
});

test('番長 3形態: 手の高さにいるとやられ、よければ無事', () => {
  const a = new Sim('t5-ban3', 2.5, 4.5, [1, 1]);
  assert.equal(a.dead(500), '');
  const b = new Sim('t5-ban3', 2.5, 4.5, [1, 1]);
  b.run('', '', 500, () => (b.put(0, 3, F - 3.2), !!b.s.dead));
  assert.ok(b.s.dead);
});

test('番長 とどめ: 両端に張りつき、30フレーム以内に2人とも C で折れる。1人だけなら頭突きから', () => {
  for (const d of [0, 20, 60]) {
    const g = new Sim('t5-ban4', 4, 24, [1, -1]);
    const e = () => g.s.e.find((q) => q.t === 'bancho')!;
    g.run('', '', 300, () => e().mode === 'stuck');
    g.run('', '', 5);
    for (const i of [0, 1] as const) {
      const q = g.s.e.find((v) => v.t === 'magtsuno' && v.side === i)!;
      g.put(i, (q.x + q.w / 2) / T, q.y / T - 0.2);
    }
    g.run('', '', 60, () => e().mode === 'up');
    assert.equal(e().mode, 'up', '2人とも張りつく');
    g.run('', '', 60);
    g.run('C', d ? '' : 'C');
    if (d) {
      g.run('', '', d - 1);
      g.run('', 'C');
    }
    g.run('', '', 30);
    assert.equal(!!e().done, d <= 30, `ずれ${d}`);
  }
});

test('でたらめな操作でも、値が壊れず、写しから同じ結果になる', () => {
  for (const id of ['5-1', '5-2', 't5-n', 't5-ban1', 't5-ban2', 't5-ban4', 't5-scrap']) {
    const s = initPlat(id, 3);
    const n = noise(id.length * 7 + 5);
    let p: [number, number] = [0, 0];
    let copy: PlatState | null = null;
    let was: [number, number] = [0, 0];
    const log: [number, number][] = [];
    for (let f = 0; f < 1500; f++) {
      const w: [number, number] = [...n(f)];
      if (f === 900) copy = clone(s), was = p;
      if (f >= 900) log.push([w[0], w[1]]);
      stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
      p = w;
      for (const h of s.h) for (const v of [h.x, h.y, h.vx, h.vy]) assert.ok(Number.isFinite(v), `${id} ${f}`);
    }
    // 900フレーム目の写しから、同じ操作でやり直す
    p = was;
    for (const w of log) {
      stepPlat(copy!, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
      p = w;
    }
    assert.equal(hashState(copy!), hashState(s), id);
  }
});

const ent = (S: Sim, t: string): any => S.s.e.find((e) => e.t === t)!;

test('ゼンマイの床: レバーで逆になり、time で勝手に戻る', () => {
  stage('t-zenmai', map(24, [[0, F - 1, 'C'], [2, F - 1, 'l'], [6, F - 1, 'w']]), {
    l: { t: 'maglever', ch: 'y', mode: 'pulse' }, w: { t: 'magswap', mode: 'ch', ch: 'y', time: 70, w: 4, h: 2 },
  });
  const S = new Sim('t-zenmai', 2.5, 20, [1, 1]);
  S.run('', '', 5);
  assert.equal(ent(S, 'magswap').minv, 0);
  S.run('B', '');
  assert.ok(S.run('', '', 30, () => ent(S, 'magswap').minv === 1) < 30);
  const n = S.run('', '', 200, () => ent(S, 'magswap').minv === 0);
  assert.ok(n >= 65 && n <= 75, `戻るまで ${n}`);
  // 引くと変わり、また引くとすぐ戻る
  S.run('B', '');
  S.run('', '', 25);
  S.run('B', '');
  assert.ok(S.run('', '', 30, () => ent(S, 'magswap').minv === 0) < 15);
});

test('grip の金具は、ぶら下がった人が A を押しても離れない', () => {
  for (const grip of [1, 0]) {
    stage('t-grip' + grip, map(24, [[0, F - 1, 'C'], [10, F - 3, 'h']]), { h: { t: 'maghook', pol: -1, grip } });
    const S = new Sim('t-grip' + grip, 10.5, 20, [1, 1]);
    S.run('A', '', 60, () => !!magOf(S.s)!.st[0]);
    assert.ok(magOf(S.s)!.st[0], 'つかまる');
    S.run('', '', 10);
    S.run('A', '', 3);
    assert.equal(!!magOf(S.s)!.st[0], !!grip);
  }
});

test('壁の板を登り切ると、上の床へ乗り越える', () => {
  const put: [number, number, string][] = [[0, F - 1, 'C']];
  for (let r = F - 6; r < F; r++) {
    put.push([10, r, 'N']);
    for (let c = 11; c < 16; c++) put.push([c, r, '#']);
  }
  stage('t-vault', map(24, put));
  const S = new Sim('t-vault', 9.5, 2, [-1, -1]);
  S.run('R', '', 60, () => !!magOf(S.s)!.st[0]);
  assert.ok(magOf(S.s)!.st[0], '張りつく');
  S.run('U', '', 200, () => S.s.h[0].x > 10.6 * T && !!S.s.h[0].on);
  assert.ok(Math.abs(S.foot(0) - 6) < 0.1, `足の高さ ${S.foot(0)}`);
});

test('番長 2形態: くっついて片方がふんばれば、飛んでくるくず鉄に耐える', () => {
  for (const key of ['B', '']) {
    stage('t-kuzu' + key, map(32, [[1, F - 1, 'C'], [21, F - 1, 'X']]), { X: { t: 'bancho', form: 2, ch: 1, len: 21 } });
    const S = new Sim('t-kuzu' + key, 12.4, 13.2, [1, -1]);
    S.run('', '', 30, () => !!bondOf(S.s));
    const e = ent(S, 'bancho');
    e.mode = 'pull';
    e.t0 = 60;
    e.rocks = [e.bx - 12 * T, e.by - T];
    S.run(key, '', 45);
    assert.equal(!!S.s.dead, key === '', `ふんばり「${key}」`);
  }
});

test('くず鉄の雨にまじる具: 撃たれた人が当たると手に入る。歩いて触れても取れない', () => {
  stage('t-sake', map(34, [[1, F - 1, 'C'], [25, F - 1, 'X'], [3, F - 5, 'g']]), { X: { t: 'bancho', form: 2, ch: 1, len: 24 }, g: { t: 'gu', ban: 1 } });
  const S = new Sim('t-sake', 10, 11, [1, -1]);
  const e = ent(S, 'bancho');
  const oku = (): void => {
    e.mode = 'rest';
    e.t0 = -400;
    e.rocks = [e.bx - 9 * T, e.by - T];
    e.sake = 0;
  };
  oku();
  fireAt(S, 0);
  S.run('', '', 60);
  assert.ok(S.s.gu, '具が取れた');
  const W = new Sim('t-sake', 17, 4, [1, 1]);
  Object.assign(ent(W, 'bancho'), { mode: 'rest', t0: -400, rocks: [e.bx - 9 * T, e.by - T], sake: 0 });
  W.run('L', '', 40);
  assert.equal(W.s.gu, 0);
});
