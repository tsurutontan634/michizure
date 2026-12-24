// 通信の通し試験(e2e-net.mjs)が開くページ。部屋に入り、つながったら、おもちゃのゲームを同期する。
// 画面側の使い方の見本も兼ねる。
import { hashToCode, Room } from '../src/net/room.ts';
import { RollbackSession } from '../src/net/rollback.ts';
import { toyBot, toySim, toyWorld } from './net-toy.ts';
import type { Toy } from './net-toy.ts';

const url = new URLSearchParams(location.search);

const room: Room = new Room({
  name: url.get('name') ?? '',
  look: { hat: 0, color: 0 },
  save: { ch: 1 },
  build: url.get('build') ?? 'test',
  ice: JSON.parse(url.get('ice') ?? '[]'),
  live: () => (t.session?.ready ? t.session.frame : -1),
});

const t = {
  room,
  session: null as RollbackSession<Toy> | null,
  /** 確定した盤面の照合値 [番号, 値] */
  hashes: [] as [number, number][],
  /** 状態の移り変わり [時刻, 状態] */
  log: [] as [number, string][],
  desyncs: [] as unknown[],
  errors: [] as string[],
  got: [] as unknown[],
  fx: 0,
  /** 計算の種を壊して、わざとズレを起こす */
  breakWorld(): void {
    t.session!.world.men[0].x += 1;
  },
};
Object.assign(window, { t });
addEventListener('error', (e) => t.errors.push(e.message));
addEventListener('unhandledrejection', (e) => t.errors.push(String(e.reason)));

room.onMessage = (m) => t.got.push(m);
room.subscribe((r) => {
  t.log.push([Date.now(), r.reason ? `${r.state}/${r.reason}` : r.state]);
  if (r.state !== 'connected' || t.session) return;
  t.session = new RollbackSession<Toy>({
    sim: toySim,
    link: r.link,
    me: r.me,
    init: () => toyWorld(Date.now() >>> 0),
    fx: () => t.fx++,
    onHash: (f, h) => t.hashes.push([f, h]),
    onDesync: (d) => t.desyncs.push(d.diff),
  });
});

const bot = toyBot(Math.random);
const STEP = 1000 / 60;
let last = performance.now();
let acc = 0;
function loop(now: number): void {
  requestAnimationFrame(loop);
  acc = Math.min(acc + now - last, 250);
  last = now;
  for (; acc >= STEP; acc -= STEP) t.session?.tick(bot());
}
requestAnimationFrame(loop);

// 悪い回線の試験: 相手の候補を、試験側が用意した中継の口(net-badline.ts)に差し替える
const viaLine = (window as any).viaLine as undefined | ((ip: string, port: number) => Promise<{ ip: string; port: number }>);
if (viaLine) {
  /** 候補の行を書き換える。中継を通せない TCP の候補は使わせない */
  const bend = async (line: string): Promise<string | null> => {
    const m = /^(.*candidate:\S+ \d udp \d+ )(\S+) (\d+)( typ .*)$/i.exec(line);
    if (!m) return null;
    const to = await viaLine(m[2], Number(m[3]));
    return `${m[1]}${to.ip} ${to.port}${m[4]}`;
  };
  const { addIceCandidate, setRemoteDescription } = RTCPeerConnection.prototype as any;
  Object.assign(RTCPeerConnection.prototype, {
    async addIceCandidate(c: RTCIceCandidateInit) {
      const candidate = await bend(c.candidate!);
      if (candidate) await addIceCandidate.call(this, { ...c, candidate });
    },
    async setRemoteDescription(d: RTCSessionDescriptionInit) {
      const lines = await Promise.all(d.sdp!.split('\r\n').map((l) => (l.startsWith('a=candidate') ? bend(l) : l)));
      await setRemoteDescription.call(this, { type: d.type, sdp: lines.filter((l) => l !== null).join('\r\n') });
    },
  });
}

const code = hashToCode(location.hash);
if (code) room.join(code);
