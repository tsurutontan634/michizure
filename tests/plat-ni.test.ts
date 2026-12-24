// 7章 荷: 設計書の数値(投げの届く距離、導火線、かけ声、すべり、腕の力)、部品、でたらめな操作
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad, word } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { registerStage } from '../src/plat/level.ts';
import type { SectionDef } from '../src/plat/level.ts';
import { BOMB, bombs, heldBomb } from '../src/plat/rules/ni-bomb.ts';
import { MIKO } from '../src/plat/rules/ni-miko.ts';
import { CALL, niOf } from '../src/plat/rules/ni.ts';
import type { PlatState } from '../src/plat/state.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { noise } from './plat-core.test.ts';

await import('../src/levels/ch07/1.ts');
await import('../src/levels/ch07/2.ts');
await import('../src/levels/ch07/3.ts');
await import('../src/levels/ch07/4.ts');
await import('../src/levels/ch07/5.ts');

const T = 32;
const stage = (id: string, ni: any, map: string, ents: SectionDef['ents'] = {}, opt: any = {}): void => {
  registerStage({ id, ch: 7, name: 't', theme: 'ni', music: 'ch7', rules: { ni }, sections: [{ map, ents, opt }] });
};
class Sim {
  s: PlatState;
  p: [number, number] = [0, 0];
  fx: string[] = [];
  constructor(id: string) { this.s = initPlat(id, 1); }
  /** a,b のキーを n フレーム */
  run(a: string, b: string, n = 1, stop?: () => boolean): number {
    for (let f = 0; f < n; f++) {
      const w: [number, number] = [word(...a), word(...b)];
      stepPlat(this.s, [makePad(w[0], this.p[0]), makePad(w[1], this.p[1])], (name) => this.fx.push(name));
      this.p = w;
      if (stop?.()) return f + 1;
    }
    return n;
  }
  col(i: 0 | 1): number { return (this.s.h[i].x + 13) / T; }
  put(i: 0 | 1, col: number, h: number): void {
    const q = this.s.h[i];
    q.x = col * T - q.w / 2;
    q.y = h * T - q.h;
    q.vx = q.vy = 0;
    q.on = 1;
  }
  get ni() { return niOf(this.s)!; }
  get m() { return this.ni.m!; }
  get b() { return bombs(this.s)[0]; }
}
const pad = (rows: string[]): string => '\n' + rows.join('\n') + '\n';
const W = 48;
const sky = (n: number): string[] => Array.from({ length: n }, () => '.'.repeat(W));
const line = (o: Record<number, string>, base = '.'): string => Array.from({ length: W }, (_, i) => o[i] ?? base).join('');

stage('t-ni', { mode: 'bomb' }, pad([...sky(13), line({ 1: '1', 3: 'o', 30: '2' }), '#'.repeat(W), '#'.repeat(W)]), { o: { t: 'ni_dai' } });
stage('t-ni-wall', { mode: 'bomb' }, pad([...sky(13), line({ 1: '1', 3: 'o', 5: '2' }), '#'.repeat(W), '#'.repeat(W)].map((r, i) => (i >= 11 && i < 14 ? r.slice(0, 12) + '#'.repeat(W - 12) : r))), { o: { t: 'ni_dai' } });
stage('t-ni-noren', { mode: 'bomb' }, pad([...sky(4), line({ 10: 'n' }), ...sky(8), line({ 1: '1', 3: 'o', 5: '2' }), '#'.repeat(W), '#'.repeat(W)]), { o: { t: 'ni_dai' }, n: { t: 'ni_noren', h: 10 } });
stage('t-ni-boom', { mode: 'bomb' }, pad([...sky(13), line({ 1: '1', 3: 'o', 5: '2', 24: 'D' }), '#'.repeat(W), '#'.repeat(W)]), { o: { t: 'ni_dai' }, D: { t: 'ni_daruma', h: 14, ch: 'ok' } });

function take(id = 't-ni'): Sim {
  const q = new Sim(id);
  q.run('', '', 5);
  q.put(0, 3.2, q.s.h[0].y / T + q.s.h[0].h / T);
  q.run('', '', 3);
  q.run('B', '', 4);
  q.run('', '', 12);
  assert.ok(heldBomb(q.s, 0), '台から取れる');
  return q;
}
/** 投げて、足元の高さに落ちるまでの距離(タイル)とフレーム */
function fly(q: Sim, keys: string): [number, number] {
  const x0 = q.s.h[0].x + 13;
  q.run(keys, '', 1);
  const f = q.run('', '', 200, () => q.b.st === 3 || q.fx.includes('ni_koton'));
  return [(q.b.x + 12 - x0) / T, f];
}

test('投げ: 横投げは約6.2先、高投げは約4.8先に届く', () => {
  const [a, fa] = fly(take(), 'B');
  assert.ok(Math.abs(a - 6.2) < 0.6, `横投げ ${a}`);
  assert.ok(Math.abs(fa - 43) < 6, `横投げ ${fa}f`);
  const [c, fc] = fly(take(), 'BU');
  assert.ok(Math.abs(c - 4.8) < 0.6, `高投げ ${c}`);
  assert.ok(Math.abs(fc - 70) < 7, `高投げ ${fc}f`);
});
test('投げ: 高投げは3段の上に届き、横投げは壁で跳ね返る', () => {
  const q = take('t-ni-wall');
  q.put(0, 8.5, 14);
  q.run('R', '', 1);
  q.run('BU', '', 1);
  q.run('', '', 140);
  assert.ok(q.b.y + 24 <= 11 * T + 1, '段の上');
});
test('導火線: 持っている間だけ燃え、240fで爆発。飛んでいる間は燃えない', () => {
  const q = take();
  const f0 = q.b.fuse;
  q.run('', '', 30);
  assert.equal(q.b.fuse, f0 - 30);
  q.run('B', '', 1);
  const f1 = q.b.fuse;
  q.run('', '', 20);
  assert.equal(q.b.st, 2);
  assert.equal(q.b.fuse, f1);
  const r = take();
  const n = r.run('', '', 400, () => !!r.s.dead);
  assert.ok(n < 240 && n > 200, `${n}`);
  assert.equal(r.s.dead!.why, 'boom');
});
test('投げた人は次に触れない。相方は受けられて、導火線が戻る', () => {
  const q = take();
  q.run('B', '', 1);
  q.run('', '', 90);
  q.put(0, (q.b.x + 12) / T, 14);
  q.run('B', '', 60);
  assert.equal(heldBomb(q.s, 0), null, '自分では拾えない');
  q.put(0, 2, 14);
  q.put(1, (q.b.x + 12) / T + 0.4, 14);
  q.run('', '', 2);
  q.run('', 'B', 10);
  assert.ok(heldBomb(q.s, 1), '相方は拾える');
  assert.ok(q.b.fuse > BOMB.FUSE - 12);
});
test('構えていない相方に当たると、転ぶ(顔面キャッチ)', () => {
  const q = take();
  q.put(1, q.col(0) + 5.7, 14);
  q.s.h[0].face = 1;
  q.run('B', '', 1);
  q.run('', '', 60, () => q.ni.tum[1] > 0);
  assert.ok(q.ni.tum[1] > 0);
  assert.equal(q.s.st.gan[1], 1);
});
test('受け構えは最長120f。そのあと30f構えられない', () => {
  const q = new Sim('t-ni');
  q.run('', 'B', 120);
  assert.ok(q.ni.st[1] > 0 || q.ni.stC[1] > 0);
  q.run('', 'B', 3);
  assert.equal(q.ni.st[1], 0);
  assert.ok(q.ni.stC[1] > 20);
});
test('2人が同じフレームに台へ手を出しても、持つのは1人', () => {
  const q = new Sim('t-ni');
  q.run('', '', 3);
  q.put(0, 3.1, 14);
  q.put(1, 4.2, 14);
  q.run('', '', 2);
  q.run('B', 'B', 20);
  assert.equal([heldBomb(q.s, 0), heldBomb(q.s, 1)].filter(Boolean).length, 1);
  assert.equal(bombs(q.s).length, 1);
});
test('火気厳禁のれん: 持っている人は通れず、手ぶらなら通れる', () => {
  const q = take('t-ni-noren');
  q.put(1, 6, 14);
  q.run('R', 'R', 90);
  assert.ok(q.col(0) < 10, `持ち手 ${q.col(0)}`);
  assert.ok(q.col(1) > 11, `手ぶら ${q.col(1)}`);
});
test('だるま岩: 口へ放ると、食べて膨らみ、道が開いて信号が出る', () => {
  const q = take('t-ni-boom');
  q.put(0, 19, 14);
  q.run('B', '', 1);
  q.run('', '', 200, () => q.s.e.find((e) => e.t === 'ni_daruma')!.ph === 3);
  const d = q.s.e.find((e) => e.t === 'ni_daruma')!;
  assert.equal(d.ph, 3);
  assert.equal(d.solid, 0);
  assert.ok(!q.s.dead, JSON.stringify(q.s.dead));
  q.run('', '', 12); // 爆発の瞬間は、盤面が少し止まる
  assert.ok(q.s.sig.ok > 0, JSON.stringify([q.s.sig, d.ph, q.s.sec]));
});
test('かけ声: 45f以内の返事で成立し、導火線が満タン。その後360f使えない', () => {
  for (const [wait, ok] of [[0, true], [20, true], [CALL.WAIT - 2, true], [CALL.WAIT + 6, false]] as const) {
    const q = take();
    q.run('', '', 60);
    if (wait === 0) q.run('C', 'C', 2);
    else {
      q.run('C', '', 2);
      q.run('', '', wait - 2);
      q.run('', 'C', 2);
    }
    if (ok) {
      assert.ok(q.fx.includes('ni_shoi') || q.fx.includes('ni_wasshoi'), `ずれ${wait}`);
      assert.ok(q.b.fuse > BOMB.FUSE - 6);
      assert.ok(q.ni.call.cd > CALL.CD - 60);
      q.fx.length = 0;
      q.run('', '', 40);
      q.run('C', '', 2);
      assert.ok(!q.fx.includes('ni_wa'), '続けては使えない');
    } else {
      assert.ok(q.fx.includes('ni_shiin'));
      assert.equal(q.s.st.kuchi[0], 1);
    }
  }
});

// ── 神輿 ──
for (const d of [0, 1, 2, 3, 4])
  stage(`t-mi${d}`, { mode: 'mikoshi' }, pad([...sky(13), line({ 6: 'C' }), '#'.repeat(W), '#'.repeat(W)].map((r, i) => (i >= 14 - d && i < 14 ? r.slice(0, 9) + '#'.repeat(W - 9) : r))));
/** 右の人だけ d 段高い所に立たせる */
function tilt(d: number): Sim {
  const q = new Sim(`t-mi${d}`);
  q.run('', '', 2);
  assert.equal(q.m.on, 1);
  const l = q.m.l;
  q.put(l, 6, 14);
  q.put((1 - l) as 0 | 1, 10, 14 - d);
  q.run('', '', 1);
  return q;
}
test('すべり: 差を放置すると、1段126f 2段78f 3段62f 4段53f くらいで落ちて2人ともやられる', () => {
  for (const [d, f] of [[1, 126], [2, 78], [3, 62], [4, 53]] as const) {
    const q = tilt(d);
    const n = q.run('', '', 300, () => !!q.s.dead);
    assert.ok(Math.abs(n - f) <= 5, `${d}段 ${n}f`);
    assert.equal(q.s.dead!.why, 'zo');
  }
});
test('低い側が差し上げれば落ちない。両方が上げても直らない', () => {
  const q = tilt(1);
  const l = q.m.l;
  q.run(l === 0 ? 'B' : '', l === 0 ? '' : 'B', 100);
  assert.ok(!q.s.dead);
  assert.ok(Math.abs(q.m.d) <= MIKO.DEAD);
  const r = tilt(1);
  r.run('B', 'B', 118);
  assert.ok(Math.abs(r.m.s) > 30, '両方だと、すべる');
});
test('腕は120fでしびれ、60fは上がらない', () => {
  const q = tilt(0);
  q.run('B', '', 119);
  assert.equal(q.m.up[0], MIKO.UP);
  q.run('B', '', 5);
  assert.ok(q.m.lk[0] > 50);
  assert.equal(q.s.st.ude[0], 1);
  q.run('B', '', 20);
  assert.equal(q.m.up[0], 0);
});
test('棒の長さは、どう動いても112〜144px', () => {
  const q = tilt(0);
  for (const [a, b, n] of [['L', 'R', 60], ['R', 'L', 60], ['RA', '', 40], ['', 'LA', 40], ['R', 'R', 60], ['LA', 'RA', 50]] as const)
    for (let i = 0; i < n; i++) {
      q.run(a, b, 1);
      const g = Math.abs(q.s.h[0].x - q.s.h[1].x);
      assert.ok(g >= MIKO.LO - 0.6 && g <= MIKO.HI + 0.6, `${a}/${b} ${g}`);
    }
});
test('かけ声で、像が真ん中に戻り、腕も戻る', () => {
  const q = tilt(1);
  q.run('', '', 80);
  assert.ok(Math.abs(q.m.s) > 8);
  q.run('C', 'C', 2);
  assert.ok(Math.abs(q.m.s) < 3);
  assert.equal(q.m.st[0], MIKO.ARM);
});

// ── 7-4・7-5 のための部品 ──
const flat = (o: Record<number, string>, up: Record<number, Record<number, string>> = {}): string =>
  pad([...sky(13).map((r, i) => (up[i] ? line(up[i]) : r)), line(o), '#'.repeat(W), '#'.repeat(W)]);
stage('t-mi-karasu', { mode: 'mikoshi' }, flat({ 4: 'C' }, { 8: { 10: 'k' } }), { k: { t: 'ni_karasu' } });
stage('t-mi-taiko', { mode: 'mikoshi' }, flat({ 4: 'C', 10: 't' }), { t: { t: 'ni_taiko', w: 10 } });
stage('t-mi-kaze', { mode: 'mikoshi' }, flat({ 4: 'C' }, { 1: { 8: 'k' } }), { k: { t: 'ni_kaze', w: 30, h: 13, pad: [0, 8], end: 20 } });
stage('t-mi-tsutsu', { mode: 'mikoshi', tama: 1 }, flat({ 4: 'C', 24: 't' }), { t: { t: 'ni_tsutsu', w: 5, h: 5, launch: [33, 14, 36, 14], ch: 'don' } });
stage('t-mi-rail', { mode: 'bomb' }, flat({ 1: '1', 3: '2' }, { 6: { 2: 'r' } }), { r: { t: 'ni_rail', w: 10, ch: 'end' } });
stage('t-mi-ami', { mode: 'mikoshi', tama: 1 }, flat({ 6: 'C' }, { 10: { 8: 'g' }, 11: { 8: 'a' } }), { a: { t: 'ni_ami' }, g: { t: 'gu' } });
stage('t-mi-hinoko', { mode: 'mikoshi', tama: 1 }, flat({ 6: 'C' }, { 3: { 8: 'h' } }), { h: { t: 'ni_hinoko', every: 120, h: 10 } });
stage('t-mi-lift', { mode: 'mikoshi' }, pad([...sky(13), line({ 4: 'C' }), line({ 0: '#', 1: '#', 2: '#', 3: '#', 4: '#', 5: '#', 6: '#', 7: '#', 8: '#', 9: '#', 10: 'a', 14: 'b' }), '~'.repeat(W)]), {
  a: { t: 'ni_lift', to: [9, 0], spd: 0.8, amp: 24, flip: 200 }, b: { t: 'ni_lift', to: [9, 0], spd: 0.8, amp: 24, side: -1, flip: 200 },
});
const ent = (q: Sim, t: string) => q.s.e.find((e) => e.t === t);

test('カラス: 像に止まって後ろへ押す。2人で跳ぶと逃げる', () => {
  const q = new Sim('t-mi-karasu');
  q.run('R', 'R', 300, () => ent(q, 'ni_karasu')?.ph === 2);
  assert.equal(ent(q, 'ni_karasu')!.ph, 2);
  const s0 = q.m.s;
  q.run('', '', 30);
  assert.ok(q.m.s < s0 - 1, '後ろへ押される');
  q.run('A', 'A', 12);
  assert.ok(q.fx.includes('ni_nigeru'));
});
test('大太鼓: 2人で乗ると跳ね、A を押した人は高く跳ぶ', () => {
  const top = (a: string, b: string): number[] => {
    const q = new Sim('t-mi-taiko');
    q.run('', '', 2);
    q.put(q.m.l, 13, 12.5);
    q.put((1 - q.m.l) as 0 | 1, 17, 12.5);
    q.run('', '', 100, () => (ent(q, 'ni_taiko')!.tm as number) > 1);
    q.fx.length = 0;
    q.run('', '', 1);
    q.run(a, b, 30, () => q.fx.includes('ni_don'));
    assert.ok(q.fx.includes('ni_don'), `跳ねる ${q.col(0)} ${q.col(1)} ${q.s.h[0].on} ${q.s.h[1].on} ${JSON.stringify(ent(q, 'ni_taiko'))} ${JSON.stringify(q.s.dead)}`);
    let y = [1e9, 1e9];
    q.run(a, b, 40, () => { y = y.map((v, i) => Math.min(v, q.s.h[i].y)); return !!q.s.dead; });
    return y;
  };
  const weak = top('', '');
  const hard = top('A', 'A');
  assert.ok(hard[0] < weak[0] - 60 && hard[1] < weak[1] - 60, `${hard} ${weak}`);
});
test('谷風: 2人が乗ると吹き、体が浮く。end の先で降りると止む', () => {
  const q = new Sim('t-mi-kaze');
  q.run('R', 'R', 400, () => (ent(q, 'ni_kaze')?.on ?? 0) > 0);
  assert.ok(ent(q, 'ni_kaze')!.on > 0);
  const y = q.s.h[0].y;
  q.run('', '', 220);
  assert.ok(q.s.h[0].y < y - 40, 'ゆっくり浮く');
  const y1 = q.s.h[0].y;
  q.run('U', 'U', 60);
  assert.ok(q.s.h[0].y < y1 - 55, '上を押すと速く上がる');
  q.run('R', 'R', 500, () => q.s.h.every((h) => h.x > 28.5 * T) || !!q.s.dead);
  q.run('D', 'D', 500, () => !ent(q, 'ni_kaze') || !!q.s.dead);
  assert.ok(!q.s.dead && !ent(q, 'ni_kaze'), '止む');
});
test('発射筒: 2人が宙で同時にBで尺玉が入り、4秒後に2人を飛ばす', () => {
  const q = new Sim('t-mi-tsutsu');
  q.run('R', 'R', 300, () => Math.max(q.col(0), q.col(1)) > 17);
  q.run('', '', 20);
  q.run('A', 'A', 8);
  q.run('AB', 'A', 6);
  q.run('A', 'AB', 4);
  assert.ok(q.fx.includes('ni_suikomu'));
  q.run('', '', 320, () => q.fx.includes('ni_hassha') || !!q.s.dead);
  assert.ok(!q.s.dead && q.fx.includes('ni_hassha'));
  q.run('', '', 270);
  assert.ok(q.col(0) > 31 && q.col(1) > 31 && !q.s.dead, `${q.col(0)} ${q.col(1)}`);
  assert.ok(q.s.sig.don > 0);
});
test('あべこべリフト: 1人では動かず、2人で乗ると逆向きにゆれながら進む', () => {
  const q = new Sim('t-mi-lift');
  q.run('', '', 2);
  const [a, b] = q.s.e.filter((e) => e.t === 'ni_lift').map((e) => e.id);
  const get = (id: number) => q.s.e.find((e) => e.id === id)!;
  const x0 = get(a).x;
  const l = q.m.l;
  q.put(l, 8.5, 14);
  q.put((1 - l) as 0 | 1, 11.5, 13.9);
  q.run('', '', 40);
  assert.equal(get(a).x, x0, '1人では動かない');
  q.put(l, 11.5, 13.9);
  q.put((1 - l) as 0 | 1, 15.5, 13.9);
  let far = 0;
  q.run(l === 0 ? 'B' : '', l === 0 ? '' : 'B', 110, () => { far = Math.max(far, Math.abs(get(a).y - get(b).y)); return !!q.s.dead; });
  assert.ok(!q.s.dead);
  assert.ok(far > 40 && far < 50, `高さの差 ${far}`);
  assert.ok(get(a).x > x0 + 60);
  assert.ok(q.s.h.every((h) => h.on === 2));
});
test('祭りレール: 尺玉が進み、端で信号が出る', () => {
  const q = new Sim('t-mi-rail');
  q.run('', '', 290);
  assert.ok(ent(q, 'ni_rail')!.end);
  assert.ok(q.s.sig.end > 0);
});
test('尺玉: 導火線は720f。かけ声で戻る。火の粉で減る', () => {
  const r = new Sim('t-mi-ami');
  const n = r.run('', '', 900, () => !!r.s.dead);
  assert.ok(Math.abs(n - MIKO.TAMA) < 6, `${n}`);
  const c = new Sim('t-mi-ami');
  c.run('', '', 300);
  c.run('C', 'C', 2);
  assert.ok(c.m.fuse > MIKO.TAMA - 6);
  const h = new Sim('t-mi-hinoko');
  h.put(0, 6, 14);
  h.put(1, 10, 14);
  h.run('', '', 300);
  assert.ok(h.fx.includes('ni_acchi'), '火の粉が当たる');
  assert.ok(h.m.fuse < MIKO.TAMA - 300 - 60);
});
test('焼き網: 残り90f以下の尺玉を近づけると、具が落ちてくる', () => {
  const q = new Sim('t-mi-ami');
  q.put(0, 6, 14);
  q.put(1, 10, 14);
  assert.equal(q.s.gu, 0);
  q.run('', '', MIKO.TAMA - 20, () => q.s.gu > 0);
  assert.ok(q.fx.includes('ni_juu'));
  assert.ok(q.s.gu > 0, '具が取れる');
});

test('でたらめな操作: 値が壊れず、巻き戻しても同じ', () => {
  for (const id of ['t-ni', 't-ni-wall', 't-ni-noren', 't-ni-boom', 't-mi1', 't-mi-karasu', 't-mi-taiko', 't-mi-kaze', 't-mi-tsutsu', 't-mi-ami', 't-mi-lift', '7-1', '7-2', '7-3', '7-4', '7-5'])
    for (const seed of [3, 77]) {
      const s = initPlat(id, seed);
      const nz = noise(seed);
      let p: [number, number] = [0, 0];
      let keep: PlatState | null = null;
      let log: [number, number][] = [];
      for (let f = 0; f < 1500; f++) {
        const w = nz(f) as [number, number];
        const x: [number, number] = [w[0] | (f % 97 < 4 ? word('C') : 0), w[1] | ((f + 9) % 97 < 4 ? word('C') : 0)];
        if (f % 50 === 0) {
          if (keep) {
            const q: PlatState = keep;
            let pp = log[0];
            for (const l of log.slice(1)) {
              stepPlat(q, [makePad(l[0], pp[0]), makePad(l[1], pp[1])], () => {});
              pp = l;
            }
            assert.equal(hashState(q), hashState(s), `${id} f${f} でズレた`);
          }
          keep = clone(s);
          log = [p];
        }
        stepPlat(s, [makePad(x[0], p[0]), makePad(x[1], p[1])], () => {});
        p = [x[0], x[1]];
        log.push(p);
        for (const h of s.h) assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy), `${id} f${f}`);
        for (const b of bombs(s)) assert.ok(Number.isFinite(b.x + b.y + b.fuse) && b.fuse <= BOMB.FUSE);
      }
    }
});
test('途中の提灯: ともしたあとに落とすと、そこから2人並んで始まる', async () => {
  const { SOLVE } = await import('../src/levels/solve/ch07/5.ts');
  const { Bot } = await import('../src/plat/bot.ts');
  const { jumpToSection } = await import('../src/plat/step.ts');
  const s = initPlat('7-5', 1);
  jumpToSection(s, 3);
  const g = [SOLVE[3].m(new Bot(s, 0, 3)), SOLVE[3].z(new Bot(s, 1, 3))];
  let p: [number, number] = [0, 0];
  const go = (w: [number, number]): void => {
    stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
    p = w;
  };
  for (let f = 0; f < 1500 && !niOf(s)!.mid; f++) go([g[0].next().value || 0, g[1].next().value || 0]);
  const mid = niOf(s)!.mid!;
  assert.ok(mid, 'ともる');
  for (let f = 0; f < 1500 && !s.dead; f++) go([0, 0]); // 立ち尽くして、導火線が切れる
  assert.ok(s.dead);
  for (let f = 0; f < 200 && s.dead; f++) go([0, 0]);
  go([0, 0]);
  const m = niOf(s)!.m!;
  assert.ok(m.on && m.fuse > 700, `担いで始まる on${m.on} fuse${m.fuse} dead${s.dead?.t} rt${s.rt} ${JSON.stringify(s.x.ni.mid)}`);
  const [a, b] = s.h;
  assert.ok(Math.abs(Math.abs(a.x - b.x) - MIKO.POLE) < 2);
  assert.ok(Math.abs(a.y + a.h - mid.y) < 3 && Math.abs(b.y + b.h - mid.y) < 3, '同じ床の上');
  for (let f = 0; f < 400 && !s.dead; f++) go([0, 0]);
  assert.ok(!s.dead, 'すぐには焼かれない');
});
test('置き台から始まる区画も、落としたあとは担いだ所から始まる', () => {
  for (const id of ['7-3', '7-5']) {
    const s = initPlat(id, 1);
    s.deaths = 0;
    let p: [number, number] = [0, 0];
    const go = (a: string, b: string): void => {
      const w: [number, number] = [word(...a), word(...b)];
      stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
      p = w;
    };
    for (let f = 0; f < 90; f++) go('', s.h[1].x < 9 * T ? 'R' : '');
    for (let f = 0; f < 60 && !niOf(s)!.m!.on; f++) go(s.h[0].x < 4.2 * T ? 'R' : '', '');
    assert.ok(niOf(s)!.m!.on, `${id} 担ぐ`);
    niOf(s)!.m!.s = 60;
    for (let f = 0; f < 90; f++) go('', '');
    assert.equal(s.deaths, 1);
    assert.ok(niOf(s)!.m!.on && !s.dead, `${id} 担ぎ直し`);
  }
});
