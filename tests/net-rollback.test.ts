// ロールバック同期の試験。模擬の線の上で、おもちゃのゲームを2台分回して突き合わせる。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Clock, seeded, SimNet } from './net-sim.ts';
import type { Cond } from './net-sim.ts';
import { toyBot, toySim, toyWorld } from './net-toy.ts';
import type { Toy } from './net-toy.ts';
import { BTN, EMOTE_SHIFT } from '../src/core/types.ts';
import type { Fx, Sim } from '../src/core/types.ts';
import { clone, hashState } from '../src/core/state.ts';
import { LocalSession, MAX_AHEAD, RollbackSession } from '../src/net/rollback.ts';
import type { DesyncInfo, RollbackOptions } from '../src/net/rollback.ts';
import { replay, rollbackTest } from '../src/net/record.ts';

type Side = 0 | 1;
const FRAME = 1000 / 60;

interface Given {
  a: number;
  emote: number;
  call: number;
}

/** 2台分の「画面」。時計の速さ・タブの停止・ページの読み込み直しを個別に起こせる */
class Match {
  clock = new Clock();
  net: SimNet;
  ses: [RollbackSession<Toy>, RollbackSession<Toy>];
  hashes: [Map<number, number>, Map<number, number>] = [new Map(), new Map()];
  events: [string[], string[]] = [[], []];
  desyncs: DesyncInfo[] = [];
  given: [Given, Given] = [
    { a: 0, emote: 0, call: 0 },
    { a: 0, emote: 0, call: 0 },
  ];
  /** true の間は何も押さない */
  quiet = false;
  sims: [Sim<Toy>, Sim<Toy>] = [toySim, toySim];
  extra: Partial<RollbackOptions<Toy>>;
  each: ((side: Side, before: number) => void) | null = null;
  private asleep: [number, number] = [0, 0];
  private rate: [number, number];
  private seed: number;

  constructor(cond: Cond, o: { seed?: number; rate?: [number, number]; sims?: [Sim<Toy>, Sim<Toy>] } & Partial<RollbackOptions<Toy>> = {}) {
    const { seed = 1, rate = [1, 1], sims, ...extra } = o;
    this.seed = seed;
    this.rate = rate;
    this.extra = extra;
    if (sims) this.sims = sims;
    this.net = new SimNet(this.clock, seed, cond);
    this.ses = [this.make(0), this.make(1)];
    this.loop(0);
    this.loop(1);
  }
  make(side: Side, extra: Partial<RollbackOptions<Toy>> = {}): RollbackSession<Toy> {
    return new RollbackSession<Toy>({
      sim: this.sims[side],
      link: this.net.ends[side],
      me: side,
      now: () => this.clock.t,
      init: () => toyWorld(77 + this.seed),
      hashEvery: 1,
      fx: (name, _x, _y, a) => this.events[side].push(`${name}${a}`),
      onHash: (f, h) => this.hashes[side].set(f, h),
      onDesync: (d) => this.desyncs.push(d),
      ...this.extra,
      ...extra,
    });
  }
  private loop(side: Side): void {
    const bot = toyBot(seeded(this.seed * 100 + side));
    const r = seeded(this.seed * 7 + side);
    let due = this.clock.t + side * 7;
    let last = 0;
    const go = (): void => {
      if (this.clock.t < this.asleep[side]) {
        due = this.asleep[side];
        this.clock.at(due, go);
        return;
      }
      const w = this.quiet ? 0 : bot();
      if (w & ~last & BTN.A) this.given[side].a++;
      if (w & ~last & BTN.CALL) this.given[side].call++;
      if ((w >> EMOTE_SHIFT) & 7) this.given[side].emote++;
      last = w;
      const before = this.ses[side].frame;
      this.ses[side].tick(w);
      this.each?.(side, before);
      due += FRAME / this.rate[side];
      this.clock.at(due + r() * 4, go); // 画面の更新のゆらぎ
    };
    this.clock.at(due, go);
  }
  run(sec: number): this {
    this.clock.run(this.clock.t + sec * 1000);
    return this;
  }
  /** タブが裏に回って、その間まったく呼ばれない */
  sleep(side: Side, sec: number): this {
    this.asleep[side] = this.clock.t + sec * 1000;
    return this;
  }
  reload(side: Side, gapMs: number): this {
    this.ses[side].destroy();
    this.hashes[side].clear();
    this.net.reload(side, gapMs, () => {
      this.ses[side] = this.make(side);
    });
    return this;
  }
  /** 両方で確定した盤面のうち、照合値が一致した数。1つでも違えば失敗 */
  agree(from = 0): number {
    let n = 0;
    for (const [f, h] of this.hashes[0]) {
      if (f < from || !this.hashes[1].has(f)) continue;
      assert.equal(this.hashes[1].get(f), h, `盤面 ${f} がズレている`);
      n++;
    }
    return n;
  }
  get gap(): number {
    return this.ses[0].frame - this.ses[1].frame;
  }
  get tags(): [number, number] {
    return [(this.ses[0] as any).tag, (this.ses[1] as any).tag];
  }
}

const LINES: [string, Cond][] = [
  ['同じ家の中', { base: 1, jitter: 2, loss: 0 }],
  ['国内の光回線', { base: 12, jitter: 8, loss: 0.01 }],
  ['無線どうし', { base: 30, jitter: 25, loss: 0.03, dup: 0.01, spike: 0.01 }],
  ['遠くて不安定', { base: 65, jitter: 40, loss: 0.08, dup: 0.03, spike: 0.01 }],
  ['海外くらい遠い', { base: 140, jitter: 30, loss: 0.1, dup: 0.05, spike: 0.01 }],
  ['行きと帰りで違う', { base: [10, 90], jitter: 10, loss: 0.02 }],
];

test('どんな線でも、確定した盤面が1フレーム残らず一致する', () => {
  let total = 0;
  let redone = 0;
  for (const [name, cond] of LINES) {
    for (const seed of [1, 2]) {
      const m = new Match(cond, { seed }).run(60);
      const n = m.agree();
      total += n;
      redone += m.ses[0].totals.redone + m.ses[1].totals.redone;
      assert.ok(n > 3500, `${name}: 60秒で ${n} フレームしか確定していない`);
      assert.equal(m.ses[0].status.desyncs + m.ses[1].status.desyncs, 0, name);
      assert.ok(Math.abs(m.gap) <= 3, `${name}: 進み具合の差が ${m.gap}`);
    }
  }
  assert.ok(total > 42000, `合計 ${total}`);
  assert.ok(redone > 20000, `巻き戻しが十分に起きていない(${redone})`);
  console.log(`  確定盤面 ${total} 個が全部一致、計算し直し ${redone} フレーム`);
});

test('時計の進みが違っても、片方が置いていかれない', () => {
  for (const rate of [[1.01, 1], [1, 1.03], [0.9, 1]] as [number, number][]) {
    const m = new Match({ base: 25, jitter: 15, loss: 0.03 }, { rate, seed: 3 });
    let worst = 0;
    m.run(10);
    m.each = () => (worst = Math.max(worst, Math.abs(m.gap)));
    m.run(50);
    assert.ok(m.agree() > 3600 * Math.min(...rate) * 0.97);
    assert.ok(worst <= 5, `時計 ${rate}: 進み具合の差が最大 ${worst}`);
    assert.equal(m.ses[0].status.stalled + m.ses[1].status.stalled, 0);
  }
});

test('本番の設定(30フレームごとの照合)でも、記録から計算し直した結果と同じになる', () => {
  for (const [name, cond] of LINES) {
    const m = new Match(cond, { hashEvery: undefined, seed: 11 }).run(100);
    assert.ok(m.agree() > 190, name);
    const [r0, r1] = [m.ses[0].record()!, m.ses[1].record()!];
    assert.equal(r0.frame, r1.frame);
    const n = Math.min(r0.in0.length, r1.in0.length);
    assert.ok(n > 5700, name);
    assert.deepEqual(r0.in0.slice(0, n), r1.in0.slice(0, n));
    assert.deepEqual(r0.in1.slice(0, n), r1.in1.slice(0, n));
    let checked = 0;
    replay(toySim, r0, (f, w) => {
      const h = m.hashes[1].get(f);
      if (h === undefined) return;
      assert.equal(hashState(w), h, `${name}: 盤面 ${f}`);
      checked++;
    });
    assert.ok(checked > 190);
  }
});

test('遅延の自動調整や休みがあっても、押した回数は増えも減りもしない', () => {
  // 往復時間を 20ms → 90ms → 200ms → 20ms と動かし、遅延 1〜3 を行き来させる
  for (const seed of [1, 2, 3, 4]) {
    const m = new Match({ base: 8, jitter: 4, loss: 0.02 }, { seed, rate: [1.02, 1] });
    const seen = new Set<number>();
    m.each = (side) => seen.add(side * 10 + m.ses[side].status.delay);
    for (const base of [8, 42, 95, 42, 8, 95, 8]) {
      m.net.cond = { base, jitter: 4, loss: 0.02 };
      m.run(8);
    }
    m.quiet = true;
    m.run(2);
    assert.deepEqual([...seen].sort((a, b) => a - b), [1, 2, 3, 11, 12, 13]);
    m.agree();
    for (const side of [0, 1]) {
      const man = m.ses[side].world.men;
      for (const who of [0, 1]) {
        const g = m.given[who];
        assert.ok(g.a > 100 && g.emote > 8 && g.call > 5);
        assert.deepEqual([man[who].pressed, man[who].emotes, man[who].calls], [g.a, g.emote, g.call]);
      }
    }
    assert.ok(m.ses[0].totals.rests > 20);
  }
});

test('予測で進むのは最大14フレーム。超えたら待ち、待った回数を数える', () => {
  const m = new Match({ base: 20, jitter: 5, loss: 0.01 }).run(5);
  let ahead = 0;
  m.each = (side) => side === 0 && (ahead = Math.max(ahead, m.ses[0].frame - ((m.ses[0] as any).remoteTop + 1)));
  const at = m.ses[0].frame;
  m.sleep(1, 10).run(3);
  assert.equal(ahead, MAX_AHEAD);
  assert.ok(m.ses[0].frame - at <= MAX_AHEAD + 3);
  assert.ok(m.ses[0].status.stalled > 150);
  assert.equal(m.ses[0].status.away, true);
  assert.equal(m.ses[0].prev, m.ses[0].world, '待っている間は補間しない');
});

test('タブが裏に回って長く止まっても、戻れば追いつく。1回で進む数には上限がある', () => {
  const m = new Match({ base: 20, jitter: 10, loss: 0.02 }).run(5);
  let most = 0;
  m.each = (side, before) => (most = Math.max(most, m.ses[side].frame - before));
  for (const side of [1, 0, 1] as Side[]) {
    m.sleep(side, 20).run(20.6);
    assert.ok(Math.abs(m.gap) <= 4, `戻って0.6秒後の差 ${m.gap}`);
    m.run(1.5);
    assert.ok(Math.abs(m.gap) <= 2, `戻って2秒後の差 ${m.gap}`);
    assert.equal(m.ses[0].status.away || m.ses[1].status.away, false);
  }
  assert.ok(most >= 2 && most <= 3, `1回で ${most} 進んだ`);
  assert.ok(m.agree() > 500);
  assert.equal(m.ses[0].status.desyncs, 0);
});

test('裏のタブが1秒に1回だけ動く場合も壊れず、相方には「応答なし」と見える', () => {
  const m = new Match({ base: 20, jitter: 10, loss: 0.02 }).run(3);
  let away = 0;
  let n = 0;
  m.each = (side) => {
    if (side === 1) return;
    n++;
    if (m.ses[0].status.away) away++;
  };
  for (let i = 0; i < 20; i++) {
    m.sleep(1, 1 - 0.06).run(1);
  }
  assert.ok(away / n > 0.8, `応答なしの割合 ${away / n}`);
  m.run(3);
  assert.equal(m.ses[0].status.away, false);
  m.agree();
});

test('ズレたら見つけて、盤面をまるごと送って直す。食い違った場所も分かる', () => {
  for (const broken of [0, 1] as Side[]) {
    // 片方だけ、600フレーム目でほんの少し違う計算をする
    const bad: Sim<Toy> = {
      step(w, a, b, fx) {
        toySim.step(w, a, b, fx);
        if (w.t === 600) w.men[1].vx += 1e-9;
      },
    };
    const sims: [Sim<Toy>, Sim<Toy>] = broken === 0 ? [bad, toySim] : [toySim, bad];
    const m = new Match({ base: 30, jitter: 20, loss: 0.05 }, { sims, hashEvery: 30 }).run(9.5);
    m.agree();
    m.run(3);
    assert.deepEqual([m.ses[0].status.desyncs, m.ses[1].status.desyncs], [1, 1]);
    assert.equal(m.desyncs.length, 2, '両方の画面に知らせる');
    for (const d of m.desyncs) {
      assert.equal(d.frame, 600);
      assert.deepEqual(d.diff.map((s) => s.split(':')[0]), ['.men[1].vx']);
      assert.ok(d.record);
    }
    // 直した後は最後まで一致
    m.hashes[0].clear();
    m.hashes[1].clear();
    m.run(30);
    assert.ok(m.agree() > 55);
    assert.equal(m.ses[0].status.desyncs, 1);
    assert.equal(m.tags[0], m.tags[1]);
  }
});

test('計算が決定論になっていない盤面でも、止まってばかりにならない', () => {
  const bad: Sim<Toy> = {
    step(w, a, b, fx) {
      toySim.step(w, a, b, fx);
      w.men[0].x += 1e-7;
    },
  };
  const m = new Match({ base: 20, jitter: 10, loss: 0.02 }, { sims: [toySim, bad], hashEvery: 30 }).run(60);
  assert.ok(m.ses[0].status.desyncs >= 5, `直した回数 ${m.ses[0].status.desyncs}`);
  assert.ok(m.ses[0].status.desyncs <= 25, `直した回数 ${m.ses[0].status.desyncs}`);
  assert.ok(m.ses[0].frame > 3300, `進んだフレーム ${m.ses[0].frame}`);
});

test('どちらが読み込み直しても、相手が持っている盤面から続けられる', () => {
  const m = new Match({ base: 30, jitter: 20, loss: 0.05 }).run(20);
  for (const side of [1, 0, 1, 0] as Side[]) {
    const before = m.ses[1 - side].frame;
    const old = m.ses[1 - side];
    m.reload(side, 1500).run(3);
    assert.equal(m.ses[1 - side], old, '残った側は作り直さない');
    assert.equal(m.ses[side].ready, true);
    assert.ok(m.ses[side].frame > before, `${m.ses[side].frame} > ${before}`);
    assert.equal(m.ses[side].world.$posts.length, 5, '$ のデータも届く');
    m.run(10);
    assert.ok(m.agree() > 500);
    assert.equal(m.tags[0], m.tags[1]);
    assert.equal(m.ses[0].status.away || m.ses[1].status.away, false);
  }
  assert.equal(m.ses[0].status.desyncs + m.ses[1].status.desyncs, 0);
});

test('線が切れてつながり直したら、盤面を送り直さずそのまま続ける', () => {
  const m = new Match({ base: 30, jitter: 20, loss: 0.05 }).run(5);
  const tags = m.tags;
  for (let i = 0; i < 3; i++) {
    m.net.cut();
    m.run(4);
    assert.ok(m.ses[0].status.away && m.ses[1].status.away);
    const f = m.ses[0].frame;
    m.net.heal();
    m.run(4);
    assert.ok(m.ses[0].frame > f + 200);
    assert.equal(m.ses[0].status.away || m.ses[1].status.away, false);
  }
  assert.deepEqual(m.tags, tags, '世代が変わっていない');
  assert.ok(m.agree() > 700);
});

test('2人が同時に盤面を送っても、必ず1つに決まる', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const m = new Match({ base: 30, jitter: 40, loss: 0.1 }, { seed }).run(3);
    m.sleep(seed & 1 ? 0 : 1, 0.1).run(0.1); // 進み具合に差をつける
    (m.ses[0] as any).sendWorld(false);
    (m.ses[1] as any).sendWorld(false);
    m.hashes[0].clear();
    m.hashes[1].clear();
    m.run(4);
    assert.equal(m.tags[0], m.tags[1]);
    assert.ok(m.agree() > 150);
    assert.equal(m.ses[0].status.desyncs, 0);
  }
});

test('2人とも盤面を持っていれば、進んでいる方に合わせる。同じならミチ側', () => {
  for (const [f0, f1, winner] of [[500, 300, 0], [300, 500, 1], [400, 400, 0]]) {
    const clock = new Clock();
    const net = new SimNet(clock, 1, { base: 20, jitter: 5, loss: 0 });
    const made = [f0, f1].map((frame, side) => {
      const world = toyWorld(5 + side);
      world.scene = `${side}の盤面`;
      return new RollbackSession<Toy>({ sim: toySim, link: net.ends[side], me: side as Side, now: () => clock.t, world, frame });
    });
    for (let i = 0; i < 60; i++) {
      clock.run(clock.t + FRAME);
      for (const s of made) s.tick(0);
    }
    for (const s of made) {
      assert.equal(s.world.scene, `${winner}の盤面`);
      assert.ok(s.frame > Math.max(f0, f1) && !s.status.away);
    }
    assert.equal((made[0] as any).tag, (made[1] as any).tag);
  }
});

test('相手の準備が遅れても、始まる', () => {
  for (const late of [0, 1] as Side[]) {
    const m = new Match({ base: 20, jitter: 5, loss: 0 });
    for (const s of m.ses) s.destroy();
    m.run(1);
    m.ses[1 - late] = m.make((1 - late) as Side);
    m.clock.at(m.clock.t + 2600, () => (m.ses[late] = m.make(late)));
    m.run(2);
    assert.equal(m.ses[1 - late].ready, false);
    m.run(3);
    assert.ok(m.ses[0].frame > 60 && m.ses[1].frame > 60);
    m.agree();
  }
});

test('古い世代の包みや、壊れた包みは捨てる', () => {
  const m = new Match({ base: 20, jitter: 5, loss: 0 }).run(3);
  const old: Uint8Array[] = [];
  const real = m.net.fast.bind(m.net);
  m.net.fast = (from, d) => {
    if (from.side === 1 && old.length < 60) old.push(d.slice());
    real(from, d);
  };
  m.run(2);
  (m.ses[0] as any).sendWorld(false); // 世代を進める
  m.run(1);
  const link = m.net.ends[0];
  for (const d of old) link.onFast!(d);
  link.onFast!(new Uint8Array(0));
  link.onFast!(new Uint8Array(3).fill(255));
  for (const d of old) link.onFast!(d.slice(0, 5));
  m.run(5);
  m.agree();
  assert.equal(m.ses[0].status.desyncs, 0);
});

test('音は1つの出来事につき1回。巻き戻しで後から分かった出来事も鳴る', () => {
  for (const [name, cond] of LINES.slice(0, 5)) {
    const m = new Match(cond, { seed: 21 }).run(40);
    m.quiet = true;
    m.run(1);
    const truth = new Map<string, number>();
    const rec = m.ses[0].record()!;
    const w = clone(rec.world);
    const fx: Fx = (n, _x, _y, a = 0) => truth.set(n + a, (truth.get(n + a) ?? 0) + 1);
    for (let i = 0; i < rec.in0.length; i++) toySim.step(w, rec.in0[i], rec.in1[i], fx);
    for (const side of [0, 1]) {
      const got = new Map<string, number>();
      for (const e of m.events[side]) got.set(e, (got.get(e) ?? 0) + 1);
      // 押して起きることは予測では起きないので、回数がぴったり合う
      for (const k of ['dash0', 'dash1', 'emote0', 'emote1', 'call0', 'call1']) assert.equal(got.get(k), truth.get(k), `${name} ${k}`);
      // 位置で起きることは、外れた予測で余分に鳴ることがある。大きくは増えないこと
      for (const k of ['shot0', 'shot1', 'hit0', 'hit1', 'bump0']) {
        const [g, t] = [got.get(k) ?? 0, truth.get(k) ?? 0];
        assert.ok(g >= t * 0.8 - 2 && g <= t * 1.25 + 3, `${name} ${k}: ${g} 回(本当は ${t} 回)`);
      }
    }
  }
});

test('間違いだと困る出来事(wait)は、確かになってから1回だけ。外れた先読みでは鳴らない', () => {
  // 相方がAを3フレーム続けて押すと「やられた」になる盤面。2フレームで放すことが多いので、「押し続ける」という先読みはよく外れる
  interface Hold { n: number; hits: number }
  const sim: Sim<Hold> = {
    step(w, _a, b, fx) {
      w.n = b & BTN.A ? w.n + 1 : 0;
      if (w.n !== 3) return;
      w.hits++;
      fx('die', w.hits);
      fx('tick', w.hits);
    },
  };
  const clock = new Clock();
  const net = new SimNet(clock, 5, { base: 70, jitter: 30, loss: 0.03 });
  const heard: string[] = [];
  const ses = ([0, 1] as const).map((me) => new RollbackSession<Hold>({
    sim, link: net.ends[me], me, now: () => clock.t, init: () => ({ n: 0, hits: 0 }), delay: 1,
    wait: (n) => n === 'die', fx: (n) => void (me === 0 && heard.push(n)),
  }));
  for (let i = 0; i < 6000; i++) {
    clock.run(clock.t + FRAME);
    ses[0].tick(0);
    const k = i % 40;
    ses[1].tick(i < 5900 && k < ((i / 40) | 0) % 5 ? BTN.A : 0); // 0〜4フレーム押す
    assert.ok(ses[0].ahead >= 0 && ses[0].ahead <= MAX_AHEAD);
  }
  const hits = ses[0].world.hits;
  const count = (n: string): number => heard.filter((q) => q === n).length;
  assert.ok(hits > 40, `本当に起きた回数 ${hits}`);
  assert.equal(count('die'), hits, '待たせる出来事は、起きた回数だけ');
  assert.ok(count('tick') > hits, `待たせない出来事は、外れた先読みでも鳴ってしまう(${count('tick')} / ${hits})`);
  assert.equal(new LocalSession<Hold>({ sim, world: { n: 0, hits: 0 } }).ahead, 0);
});
test('盤面の計算が例外を出しても、2台はズレずに続く', () => {
  const bad: Sim<Toy> = {
    step(w, a, b, fx) {
      toySim.step(w, a, b, fx);
      if (w.t % 100 === 0) {
        w.hits[0]++;
        throw new Error('わざと');
      }
    },
  };
  const errors: unknown[] = [];
  const m = new Match({ base: 30, jitter: 20, loss: 0.05 }, { sims: [bad, bad], onError: (e) => errors.push(e) }).run(20);
  assert.ok(m.agree() > 1100);
  assert.equal(errors.length, 2, '同じ例外は1回だけ知らせる');
});

test('1台で2人(LocalSession)も同じ形で使える', () => {
  const w = toyWorld(3);
  const direct = clone(w);
  const events: string[] = [];
  const s = new LocalSession<Toy>({ sim: toySim, world: w, fx: (n) => events.push(n) });
  const [a, b] = [toyBot(seeded(1)), toyBot(seeded(2))];
  let direct_events = 0;
  for (let i = 0; i < 3000; i++) {
    const [p, q] = [a(), b()];
    const before = s.world;
    s.tick(p, q);
    assert.equal(s.prev, before);
    toySim.step(direct, p, q, () => direct_events++);
  }
  assert.equal(hashState(s.world), hashState(direct));
  assert.equal(events.length, direct_events);
  assert.equal(s.frame, 3000);
  assert.equal(hashState(w), hashState(toyWorld(3)), '渡した盤面は書き換えない');
  assert.equal(hashState(replay(toySim, s.record()!)), hashState(direct));
});

test('ズレる盤面を、通信なしで見つける道具(rollbackTest)', () => {
  const r = seeded(4);
  const bots = [toyBot(r), toyBot(r)];
  const in0 = Array.from({ length: 600 }, () => bots[0]());
  const in1 = Array.from({ length: 600 }, () => bots[1]());
  assert.deepEqual(rollbackTest(toySim, toyWorld(9), in0, in1), []);
  // 盤面の外に覚えている数がある
  let hidden = 0;
  const leaky: Sim<Toy> = {
    step(w, a, b, fx) {
      toySim.step(w, a, b, fx);
      if (++hidden % 50 === 0) w.men[0].x += 1;
    },
  };
  assert.match(rollbackTest(leaky, toyWorld(9), in0, in1).join(), /ズレた.*men\[0\]\.x/);
  // $ のデータを書き換えている
  const dirty: Sim<Toy> = {
    step(w, a, b, fx) {
      toySim.step(w, a, b, fx);
      w.$posts[0].x += 0.5;
    },
  };
  assert.match(rollbackTest(dirty, toyWorld(9), in0, in1).join(), /ズレた/);
  // 送ると変わってしまう値
  const w = toyWorld(9) as any;
  w.men[0].x = NaN;
  assert.match(rollbackTest(toySim, w, in0, in1).join(), /JSON/);
});
