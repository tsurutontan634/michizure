// 部屋の試験。待ち合わせの場と WebRTC の線を模擬のものに差し替え、時計も模擬にして、
// 同時入室・読み込み直し・手紙の紛失・回線断が、でたらめな順で起きても必ずつながり直すことを確かめる。
// 本物の部品どうしをつないだ確認は tests/e2e-net.mjs。
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { codeToHash, hashToCode, randomCode, Room, validCode } from '../src/net/room.ts';
import type { Memory, RoomOptions } from '../src/net/room.ts';
import type { Letter, Meet, MeetOptions, Slot } from '../src/net/signal.ts';
import type { Cause, Wire } from '../src/net/rtc.ts';
import { seeded } from './net-sim.ts';

type Fn<A extends unknown[]> = ((...a: A) => void) | null;

/** 模擬の世界1つ分 */
class World {
  readonly rnd: () => number;
  /** 手紙がなくなる確率 */
  loss = 0;
  /** 直接の線が通らない */
  blocked = false;
  /** 2人の間の線が止まっている */
  cut = false;
  /** 待ち合わせの場が止まっている */
  down = false;
  readonly seats = new Map<string, FakeMeet[]>();
  readonly wires: FakeWire[] = [];
  constructor(seed: number) {
    this.rnd = seeded(seed);
  }
  lag(): number {
    return 10 + 120 * this.rnd();
  }
}

/** PeerServer のまね: 部屋には鍵(token)の違う2人まで */
class FakeMeet {
  onLetter: Fn<[Letter]> = null;
  onChange: Fn<[]> = null;
  onFull: Fn<[]> = null;
  onAbsent: Fn<[]> = null;
  up = false;
  slot: Slot | null = null;
  widened = false;
  private closed = false;
  private readonly w: World;
  private readonly o: MeetOptions;
  constructor(w: World, o: MeetOptions) {
    this.w = w;
    this.o = o;
    setTimeout(() => this.login(), w.lag());
  }
  private get list(): FakeMeet[] {
    let l = this.w.seats.get(this.o.code);
    if (!l) this.w.seats.set(this.o.code, (l = []));
    return l;
  }
  private login(): void {
    if (this.closed) return;
    if (this.w.down) {
      setTimeout(() => this.login(), 1000);
      return;
    }
    const mine = this.list.findIndex((m) => m.o.token === this.o.token);
    if (mine >= 0) this.list[mine] = this;
    else if (this.list.length < 2) this.list.push(this);
    else {
      setTimeout(() => this.login(), 2000);
      this.onFull?.();
      return;
    }
    this.up = true;
    this.slot = this.list.some((m) => m !== this && m.slot === 'h') ? 'g' : 'h';
    this.onChange?.();
  }
  send(k: string, items: object = {}): void {
    if (!this.up || this.w.down) return;
    const text = JSON.stringify({ ...items, k, from: this.o.me, id: '' });
    for (const m of this.list) {
      if (m === this || this.w.rnd() < this.w.loss) continue;
      setTimeout(() => !m.closed && m.onLetter?.(JSON.parse(text)), this.w.lag());
    }
  }
  widen(): void {
    this.widened = true;
  }
  nudge(): void {}
  close(): void {
    this.closed = true;
    this.up = false;
    this.onLetter = this.onChange = this.onFull = this.onAbsent = null;
    setTimeout(() => {
      const i = this.list.indexOf(this);
      if (i >= 0) this.list.splice(i, 1);
    }, this.w.lag());
  }
}

/** Wire のまね。申し出と返事がそろうと、少し後に両側が(ばらばらに)開く */
class FakeWire {
  onOpen: Fn<[]> = null;
  onDead: Fn<[Cause]> = null;
  onWeak: Fn<[boolean]> = null;
  onSafe: Fn<[string]> = null;
  onFast: Fn<[Uint8Array]> = null;
  onIce: Fn<[RTCIceCandidateInit[]]> = null;
  open = false;
  dead = false;
  sdp = '';
  peer: FakeWire | null = null;
  private inbox: string[] = [];
  private at = 0;
  private readonly w: World;
  constructor(w: World) {
    this.w = w;
    w.wires.push(this);
  }
  async offer(): Promise<string> {
    await null;
    return (this.sdp = `offer ${this.w.wires.indexOf(this)}`);
  }
  async answer(sdp: string): Promise<string> {
    await null;
    this.peer = this.w.wires[Number(sdp.split(' ')[1])];
    return (this.sdp = `answer ${this.w.wires.indexOf(this)}`);
  }
  async accept(sdp: string): Promise<void> {
    await null;
    const p = (this.peer = this.w.wires[Number(sdp.split(' ')[1])]);
    if (this.w.blocked || p.peer !== this) return;
    for (const x of [this, p]) setTimeout(() => x.start(), this.w.lag());
  }
  private start(): void {
    if (this.dead || this.peer!.dead || this.w.cut) return;
    this.open = true;
    this.onOpen?.();
    this.read();
  }
  /** 開き終わる前や、線が止まっている間に届いた分はためておく */
  private read(): void {
    while (this.open && !this.w.cut && this.inbox.length > 0) this.onSafe?.(this.inbox.shift()!);
  }
  sendSafe(s: string): void {
    const p = this.peer;
    if (!this.open || !p) return;
    this.at = Math.max(this.at, Date.now() + this.w.lag());
    setTimeout(() => {
      if (p.dead) return;
      p.inbox.push(s);
      p.read();
    }, this.at - Date.now());
  }
  sendFast(d: Uint8Array): void {
    const p = this.peer;
    if (this.open && p && !this.w.cut) setTimeout(() => !this.w.cut && p.onFast?.(d.slice()), this.w.lag());
  }
  addIce(): void {}
  async gathered(): Promise<void> {}
  async stats(): Promise<{ route: 'direct'; rtt: number }> {
    return { route: 'direct', rtt: 80 };
  }
  close(): void {
    if (this.dead) return;
    this.dead = true;
    this.open = false;
    this.onOpen = this.onDead = this.onWeak = this.onSafe = this.onFast = this.onIce = null;
    const p = this.peer;
    if (p && !this.w.cut) setTimeout(() => p.die('left'), this.w.lag());
  }
  die(why: Cause): void {
    if (this.dead) return;
    const tell = this.onDead;
    this.close();
    tell?.(why);
  }
}

/** 1人分のページ。読み込み直しても記憶は残る */
class Person {
  room!: Room;
  memory: Memory;
  got: any[] = [];
  /** たどった状態 */
  log: string[] = [];
  private readonly w: World;
  private readonly o: Partial<RoomOptions>;
  constructor(w: World, name: string, o: Partial<RoomOptions> = {}) {
    this.w = w;
    this.memory = { token: 'token-' + name };
    this.o = { name, ...o };
    this.load();
  }
  load(): void {
    this.room = new Room({
      name: '',
      look: { hat: 0, color: 0 },
      save: null,
      build: '1',
      memory: this.memory,
      makeMeet: (o) => new FakeMeet(this.w, o) as unknown as Meet,
      makeWire: () => new FakeWire(this.w) as unknown as Wire,
      ...this.o,
    });
    this.room.onMessage = (m) => this.got.push(m);
    this.room.subscribe((r) => this.log.push(r.reason ? `${r.state}/${r.reason}` : r.state));
  }
  /** ページが消える。何も言い残さず、線だけが閉じる */
  unload(): void {
    (this.room as any).shut();
    this.room.subscribe(() => assert.fail('閉じたページが動いている'));
  }
}

const CODE = [3, 10, 0, 15];

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 });
});
afterEach(() => mock.timers.reset());
/** 札の乱数も種から作り、失敗した回を再現できるようにする */
function world(seed: number): World {
  const w = new World(seed);
  mock.method(crypto, 'getRandomValues', (a: Uint8Array) => a.map(() => Math.floor(w.rnd() * 256)).forEach((v, i) => (a[i] = v)) ?? a);
  return w;
}
async function pass(ms: number, each?: () => void): Promise<void> {
  for (let t = 0; t < ms; t += 20) {
    mock.timers.tick(20);
    await new Promise((ok) => setImmediate(ok));
    each?.();
  }
}
/** 2人がつながっていて、役が違い、話が両方向に通じる */
async function assertTogether(a: Person, b: Person, hint: string): Promise<void> {
  assert.equal(a.room.state, 'connected', `${hint}: ${a.log.join(' ')}`);
  assert.equal(b.room.state, 'connected', `${hint}: ${b.log.join(' ')}`);
  assert.equal(a.room.me + b.room.me, 1, `${hint}: 役が同じ`);
  assert.equal(a.room.link.state, 'open', hint);
  assert.equal(b.room.link.state, 'open', hint);
  a.got = [];
  b.got = [];
  a.room.send({ to: 'b' });
  b.room.send({ to: 'a' });
  await pass(400);
  assert.deepEqual([a.got, b.got], [[{ to: 'a' }], [{ to: 'b' }]], hint);
}

test('先に来た方がミチ。挨拶で互いのことが分かる', async () => {
  const w = world(1);
  const a = new Person(w, 'あお', { save: { ch: 3 }, live: () => 120 });
  const b = new Person(w, 'べに', { look: { hat: 2, color: 1 } });
  a.room.join(CODE);
  await pass(3000);
  assert.equal(a.room.state, 'waiting');
  b.room.join(CODE);
  await pass(3000);
  await assertTogether(a, b, '');
  assert.deepEqual([a.room.me, b.room.me], [0, 1]);
  assert.deepEqual(b.room.partner, { name: 'あお', look: { hat: 0, color: 0 }, save: { ch: 3 }, build: '1', live: 120 });
  assert.deepEqual(a.room.partner, { name: 'べに', look: { hat: 2, color: 1 }, save: null, build: '1', live: -1 });
  assert.deepEqual(a.log, ['joining', 'waiting', 'connecting', 'connected']);

  // 途中で名前や見た目を変えると、相方の画面にも知らせが行く
  const before = b.log.length;
  a.room.setProfile({ name: 'あか' });
  await pass(300);
  assert.equal(b.room.partner!.name, 'あか');
  assert.equal(b.log.length, before + 1);
});

test('版が違えば、2人とも「再読み込みしてください」になる', async () => {
  const w = world(2);
  const a = new Person(w, 'a');
  const b = new Person(w, 'b', { build: '2' });
  a.room.join(CODE);
  b.room.join(CODE);
  await pass(5000);
  for (const p of [a, b]) {
    assert.equal(`${p.room.state}/${p.room.reason}`, 'failed/build');
    assert.match(p.room.message, /再読み込み/);
  }
  await pass(20000);
  assert.equal(a.room.state, 'failed');
});

test('3人目は満員。先の2人は続けられる', async () => {
  const w = world(3);
  const [a, b, c] = ['a', 'b', 'c'].map((n) => new Person(w, n));
  a.room.join(CODE);
  b.room.join(CODE);
  await pass(4000);
  c.room.join(CODE);
  await pass(4000);
  assert.equal(c.room.state, 'full');
  assert.match(c.room.message, /満員/);
  await assertTogether(a, b, '');
  // 1人が抜けたら入れる
  b.room.leave();
  await pass(1000);
  assert.equal(`${a.room.state}/${a.room.reason}`, 'lost/left');
  assert.equal(b.room.state, 'idle');
  c.room.join(CODE);
  await pass(6000);
  await assertTogether(a, c, '');
});

test('待ち合わせの場が3人目を止められなくても、つながっている2人に「先客」と言われて満員になる', async () => {
  const w = world(4);
  const [a, b, c] = ['a', 'b', 'c'].map((n) => new Person(w, n));
  a.room.join(CODE);
  b.room.join(CODE);
  await pass(4000);
  w.seats.get('3a0f')!.pop(); // 片方の待ち合わせの接続だけが切れて、席が空いた
  c.room.join(CODE);
  await pass(15000);
  assert.equal(c.room.state, 'full');
  await assertTogether(a, b, '');
});

test('線がつながらないときは理由を出し、裏で続けて、つながるようになればつながる', async () => {
  const w = world(5);
  w.blocked = true;
  const [a, b] = ['a', 'b'].map((n) => new Person(w, n));
  a.room.join(CODE);
  b.room.join(CODE);
  await pass(50000);
  for (const p of [a, b]) assert.equal(`${p.room.state}/${p.room.reason}`, 'failed/ice');
  const n = a.log.length;
  await pass(30000);
  assert.equal(a.log.length, n, '表示がちらつかない');
  w.blocked = false;
  await pass(15000);
  await assertTogether(a, b, '');
});

test('待ち合わせの場につながらないときは理由を出し、つながれば続きをする', async () => {
  const w = world(6);
  w.down = true;
  const [a, b] = ['a', 'b'].map((n) => new Person(w, n));
  a.room.join(CODE);
  b.room.join(CODE);
  await pass(22000);
  for (const p of [a, b]) assert.equal(`${p.room.state}/${p.room.reason}`, 'failed/signal');
  w.down = false;
  await pass(6000);
  await assertTogether(a, b, '');
});

test('短い途切れは、線を作り直さなくても戻る。待ち合わせの場が止まっていてもよい', async () => {
  const w = world(7);
  const [a, b] = ['a', 'b'].map((n) => new Person(w, n));
  a.room.join(CODE);
  b.room.join(CODE);
  await pass(4000);
  const wires = w.wires.length;
  w.down = true;
  w.cut = true;
  await pass(8000);
  assert.equal(`${a.room.state}/${a.room.reason}`, 'lost/net');
  assert.equal(b.room.link.state, 'lost');
  a.room.send({ late: 1 }); // 切れている間に送ったもの
  w.cut = false;
  for (const x of w.wires) (x as any).read();
  await pass(3000);
  assert.ok(b.got.some((m) => m.late === 1), 'つながったら届く');
  await assertTogether(a, b, '');
  assert.equal(w.wires.length, wires);
});

test('抜けて、すぐ入り直す。別の部屋に移る', async () => {
  const w = world(8);
  const [a, b] = ['a', 'b'].map((n) => new Person(w, n));
  a.room.join(CODE);
  b.room.join(CODE);
  await pass(4000);
  a.room.leave();
  a.room.join(CODE);
  a.room.join(CODE);
  await pass(8000);
  await assertTogether(a, b, '');
  a.room.join([1, 2, 3, 4]);
  await pass(5000);
  assert.equal(a.room.state, 'waiting');
  assert.equal(a.room.partner, null);
  b.room.join([1, 2, 3, 4]);
  await pass(5000);
  await assertTogether(a, b, '');
});

test('でたらめな入室・読み込み直し・回線断・手紙の紛失のあとでも、必ずつながり直す', async (t) => {
  let slowest = 0;
  let reloads = 0;
  for (let seed = 100; seed < 220; seed++) {
    const w = world(seed);
    const r = w.rnd;
    w.loss = seed % 3 === 0 ? 0.3 : seed % 3 === 1 ? 0.1 : 0;
    const people = ['a', 'b'].map((n) => new Person(w, n));
    const roles: (number | undefined)[] = [undefined, undefined];
    /** つながっている2人が同じ役になる瞬間は、一度もあってはならない */
    const check = (): void => {
      const [a, b] = people;
      if (a.room.link.state !== 'open' || b.room.link.state !== 'open') return;
      assert.equal(a.room.me + b.room.me, 1, `seed ${seed}: 同じ役でつながった`);
      if (roles[0] === undefined) people.forEach((p, i) => (roles[i] = p.room.me));
      else assert.deepEqual(people.map((p) => p.room.me), roles, `seed ${seed}: 役が入れ替わった`);
    };
    people[0].room.join(CODE);
    await pass(r() < 0.5 ? 0 : r() * 6000, check);
    people[1].room.join(CODE);
    for (let i = 0; i < 6; i++) {
      await pass(r() * 5000, check);
      const p = people[Math.floor(r() * 2)];
      const what = r();
      if (what < 0.5) {
        // 読み込み直し。ごく短い間に2人同時のこともある
        p.unload();
        await pass(r() * 1500, check);
        p.load();
        p.room.join(CODE);
        reloads++;
      } else if (what < 0.75) {
        w.cut = true;
        await pass(r() * 12000, check);
        w.cut = false;
        for (const x of w.wires) (x as any).read();
      } else if (what < 0.9) {
        w.down = true;
        for (const m of w.seats.get('3a0f') ?? []) m.up = false;
        await pass(r() * 4000, check);
        w.down = false;
        for (const m of [...(w.seats.get('3a0f') ?? [])]) (m as any).login();
      } else {
        const open = w.wires.filter((x) => x.open);
        open[open.length - 1]?.die('net');
      }
    }
    // 落ち着いてから、つながるまでの時間
    let ms = 0;
    const both = (): boolean => people.every((p) => p.room.link.state === 'open');
    while (ms < 60000 && !both()) {
      await pass(200, check);
      ms += 200;
    }
    slowest = Math.max(slowest, ms);
    await pass(3000, check);
    await assertTogether(people[0], people[1], `seed ${seed}`);
    for (const p of people) p.unload();
    mock.timers.tick(5000);
  }
  t.diagnostic(`120回、読み込み直し ${reloads} 回。落ち着いてからつながるまで、最も長くて ${slowest / 1000} 秒`);
});

test('合言葉と URL', () => {
  assert.equal(codeToHash(CODE), '#r=3a0f');
  assert.deepEqual(hashToCode('#r=3a0f'), CODE);
  assert.deepEqual(hashToCode('#r=3A0F'), CODE);
  assert.deepEqual(hashToCode('#x=1&r=0000'), [0, 0, 0, 0]);
  for (const bad of ['', '#', '#r=', '#r=3a0', '#r=3a0ff', '#r=3a0g', '#br=3a0f']) assert.equal(hashToCode(bad), null, bad);
  for (let i = 0; i < 200; i++) {
    const c = randomCode();
    assert.ok(validCode(c));
    assert.deepEqual(hashToCode(codeToHash(c)), c);
  }
  for (const bad of [null, 'abcd', [1, 2, 3], [1, 2, 3, 16], [1, 2, 3, 1.5], [1, 2, 3, -1]]) assert.equal(validCode(bad), false);
  assert.throws(() => new Person(new World(1), 'x').room.join([1, 2, 3]));
});
