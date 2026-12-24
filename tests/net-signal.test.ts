// 待ち合わせの試験。本物の PeerServer と MQTT ブローカー(aedes)を手元で動かして確かめる。
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { startServers } from './net-servers.ts';
import type { Servers } from './net-servers.ts';
import { Meet, topicOf } from '../src/net/signal.ts';
import type { Letter, MeetOptions } from '../src/net/signal.ts';
import { Mqtt, sha256 } from '../src/net/mqtt.ts';

let srv: Servers;
before(async () => {
  srv = await startServers({ alive_timeout: 7000 });
});
after(() => srv.stop());

const sleep = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
async function until(what: string, ok: () => boolean, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) assert.fail(`時間切れ: ${what}`);
    await sleep(10);
  }
}

class Seat {
  meet: Meet;
  got: Letter[] = [];
  full = false;
  absent = 0;
  constructor(code: string, me: string, o: Partial<MeetOptions> = {}) {
    this.meet = new Meet({ code, me, token: 'token-' + me, server: srv.peer, brokers: [], ...o });
    this.meet.onLetter = (m) => this.got.push(m);
    this.meet.onFull = () => (this.full = true);
    this.meet.onAbsent = () => this.absent++;
  }
}
let codes = 0;
const newCode = (): string => (++codes).toString(16).padStart(4, '0');

test('先に来た方が h、次が g。3人目は満員', async () => {
  const code = newCode();
  const a = new Seat(code, 'a');
  await until('a が登録', () => a.meet.up);
  const b = new Seat(code, 'b');
  await until('b が登録', () => b.meet.up);
  assert.equal(a.meet.slot, 'h');
  assert.equal(b.meet.slot, 'g');
  const c = new Seat(code, 'c');
  await until('c は満員', () => c.full);
  assert.equal(c.meet.up, false);

  a.meet.send('hi', { n: 1 });
  b.meet.send('offer', { sdp: 'あ\r\nい' });
  await until('手紙が届く', () => a.got.length === 1 && b.got.length === 1);
  assert.equal(b.got[0].k, 'hi');
  assert.equal(b.got[0].from, 'a');
  assert.equal(b.got[0].n, 1);
  assert.equal(a.got[0].sdp, 'あ\r\nい');
  c.meet.close();
  a.meet.close();
  b.meet.close();
});

test('同じ鍵なら、前の接続が残っていても同じ ID を取り戻せる(OPEN は届かない)', async () => {
  const code = newCode();
  const a = new Seat(code, 'a');
  const b = new Seat(code, 'b', { slot: 'g' });
  await until('2人とも登録', () => a.meet.up && b.meet.up);
  assert.deepEqual([a.meet.slot, b.meet.slot], ['h', 'g']);
  // a が読み込み直した(札は変わり、鍵は同じ)。前の接続はまだ閉じていない
  const a2 = new Seat(code, 'a2', { token: 'token-a' });
  await until('a2 が登録', () => a2.meet.up, 2000);
  assert.equal(a2.meet.slot, 'h');
  b.meet.send('hi');
  await until('手紙は新しい方に届く', () => a2.got.length === 1);
  assert.equal(a.got.length, 0);
  // 古い接続が後から閉じても、新しい方は追い出されない
  a.meet.close();
  await sleep(300);
  b.meet.send('hi');
  await until('まだ届く', () => a2.got.length === 2);
  a2.meet.close();
  b.meet.close();
});

test('相手がまだ来ていないと分かる(EXPIRE)。5秒以内に来れば、出しておいた手紙が届く', async () => {
  const code = newCode();
  const a = new Seat(code, 'a');
  await until('登録', () => a.meet.up);
  a.meet.send('hi');
  await until('届かなかった知らせ', () => a.absent > 0, 8000);
  a.meet.send('hi', { n: 2 });
  await sleep(500);
  const b = new Seat(code, 'b');
  await until('後から来ても届く', () => b.got.length === 1);
  assert.equal(b.got[0].n, 2);
  a.meet.close();
  b.meet.close();
});

test('合図(HEARTBEAT)を送り続けるので、サーバーに切られない', async () => {
  const code = newCode();
  const a = new Seat(code, 'a');
  await until('登録', () => a.meet.up);
  let changes = 0;
  a.meet.onChange = () => changes++;
  await sleep(9000); // このサーバーは合図が7秒ないと切る
  assert.equal(changes, 0);
  assert.equal(a.meet.up, true);
  a.meet.close();
});

test('サーバーが落ちても、戻ればつなぎ直す', async () => {
  const own = await startServers();
  const port = Number(new URL(own.peer).port);
  const a = new Seat('beef', 'a', { server: own.peer });
  await until('登録', () => a.meet.up);
  own.stop();
  await until('切れたと分かる', () => !a.meet.up);
  const again = await startServers({ port });
  await until('つなぎ直した', () => a.meet.up, 8000);
  again.stop();
  a.meet.close();
});

test('本命に6秒つながらなければ、予備の MQTT で出会える', async () => {
  const dead = { server: 'ws://127.0.0.1:9', brokers: ['ws://127.0.0.1:9', srv.mqtt] };
  const a = new Seat('c0de', 'a', dead);
  const b = new Seat('c0de', 'b', dead);
  const other = new Seat('c0df', 'x', dead);
  await sleep(5000);
  assert.equal(a.meet.up, false);
  await until('予備で登録', () => a.meet.up && b.meet.up && other.meet.up);
  a.meet.send('offer', { sdp: 'x'.repeat(5000) + '鮭' });
  await until('手紙が届く', () => b.got.length === 1);
  assert.equal(b.got[0].sdp, 'x'.repeat(5000) + '鮭');
  await sleep(200);
  assert.equal(a.got.length, 0, '自分の手紙は読まない');
  assert.equal(other.got.length, 0, '合言葉が違えば届かない');
  for (const s of [a, b, other]) s.meet.close();
});

test('片方だけ本命につながらなくても、待っている側が予備を足せば出会える。同じ手紙は1回だけ', async () => {
  const code = newCode();
  const a = new Seat(code, 'a', { brokers: [srv.mqtt] });
  const b = new Seat(code, 'b', { server: 'ws://127.0.0.1:9', brokers: [srv.mqtt] });
  const c = new Seat(newCode(), 'c');
  a.meet.widen();
  b.meet.widen();
  await until('登録', () => a.meet.up && b.meet.up);
  await sleep(300);
  b.meet.send('hi');
  await until('届く', () => a.got.length === 1);
  a.meet.close();
  b.meet.close();
  c.meet.close();

  // 両方の路でつながっている2人
  const code2 = newCode();
  const p = new Seat(code2, 'p', { brokers: [srv.mqtt] });
  const q = new Seat(code2, 'q', { brokers: [srv.mqtt] });
  p.meet.widen();
  q.meet.widen();
  await sleep(1000);
  for (let i = 0; i < 20; i++) p.meet.send('n', { i });
  await sleep(500);
  assert.deepEqual(q.got.map((m) => m.i).sort((x, y) => x - y), Array.from({ length: 20 }, (_, i) => i));
  p.meet.close();
  q.meet.close();
});

test('MQTT: 大きい包み、まとめて届く包み、切断の知らせ', async () => {
  const topic = 'mz1/test';
  const [a, b] = [new Mqtt(srv.mqtt, topic, 'mz1a'), new Mqtt(srv.mqtt, topic, 'mz1b')];
  const got: Uint8Array[] = [];
  b.onMessage = (d) => got.push(d);
  await until('接続', () => a.up && b.up);
  const sizes = [0, 1, 100, 118, 119, 127, 128, 16000, 16384, 70000];
  for (const n of sizes) a.publish(new Uint8Array(n).fill(n & 255));
  await until('全部届く', () => got.length === sizes.length);
  assert.deepEqual(got.map((d) => d.length), sizes);
  for (const d of got) assert.ok(d.every((v) => v === (d.length & 255)));
  const states: boolean[] = [];
  b.onState = (up) => states.push(up);
  b.close();
  b.close();
  assert.deepEqual(states, [false]);
  a.close();
});

test('話題の名前から合言葉は読めない。SHA-256 は標準と同じ値', () => {
  assert.match(topicOf('3a0f'), /^mz1\/[0-9a-f]{40}$/);
  assert.notEqual(topicOf('3a0f'), topicOf('3a0e'));
  for (const s of ['', 'abc', 'ミチヅレ'.repeat(40), 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64)]) assert.equal(sha256(s), createHash('sha256').update(s).digest('hex'));
});
