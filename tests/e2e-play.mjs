// 2つのブラウザを、遅れと欠けのある回線でつなぎ、自動で遊ぶ2人(tools/play.ts)の操作を本物の時間で流す。
// 境内 → 鳥居 → 会話 → ステージ → 結果 → 縁日 → 塔。最後まで2台と手元の計算が一致し、ズレの修復が1度も起きないことを見る。
//   node tests/e2e-play.mjs [--delay 45] [--jitter 12] [--loss 0.02] [--plan 0-1,mochi,tower] [--shots <dir>]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { bundle } from '../tools/build.mjs';
import { startServers } from './net-servers.ts';
import { BadLine } from './net-badline.ts';
import { MINIS, Player, stagesOf } from '../tools/play.ts';
import { getLevel } from '../src/plat/level.ts';

const { chromium } = createRequire('/')('playwright');
const arg = process.argv.slice(2);
const val = (n, d) => (arg.includes(n) ? arg[arg.indexOf(n) + 1] : d);
const shots = val('--shots', '');
const plan = val('--plan', '0-1,mochi,tower').split(',');
if (shots) mkdirSync(shots, { recursive: true });
const line = new BadLine();
Object.assign(line, { delay: Number(val('--delay', 45)), jitter: Number(val('--jitter', 12)), loss: Number(val('--loss', 0.02)) });
const { html } = await bundle({ minify: false });
const page = html.replace(/<link rel="(preconnect|stylesheet)"[^>]*>/g, '');
const web = createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page));
await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
const servers = await startServers();
const base = `http://127.0.0.1:${web.address().port}/?signal=${encodeURIComponent(servers.peer)}&mqtt=${encodeURIComponent(servers.mqtt)}`;
let bad = 0;
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) bad++;
};
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });

/** 相手の候補を、中継の口に差し替える(ページの中で動く) */
const bendAll = () => {
  const bend = async (l) => {
    const m = /^(.*candidate:\S+ \d udp \d+ )(\S+) (\d+)( typ .*)$/i.exec(l);
    if (!m) return null;
    const to = await window.viaLine(m[2], Number(m[3]));
    return `${m[1]}${to.ip} ${to.port}${m[4]}`;
  };
  const { addIceCandidate, setRemoteDescription } = RTCPeerConnection.prototype;
  Object.assign(RTCPeerConnection.prototype, {
    async addIceCandidate(c) {
      const candidate = c?.candidate && (await bend(c.candidate));
      if (candidate) await addIceCandidate.call(this, { ...(c.toJSON?.() ?? c), candidate });
    },
    async setRemoteDescription(d) {
      const ls = await Promise.all(d.sdp.split('\r\n').map((l) => (l.startsWith('a=candidate') ? bend(l) : l)));
      await setRemoteDescription.call(this, { type: d.type, sdp: ls.filter((l) => l !== null).join('\r\n') });
    },
  });
};
const open = async (name, url) => {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await ctx.addInitScript((n) => localStorage.getItem('michizure1') ?? localStorage.setItem('michizure1', JSON.stringify({ me: { name: n, look: { hat: 0 } }, prog: { open: 1 } })), name);
  const p = await ctx.newPage();
  await p.exposeFunction('viaLine', (ip, port) => line.front(ip, port));
  await p.addInitScript(bendAll);
  p.on('pageerror', (e) => {
    bad++;
    console.log(`✗ [${name}] ${(e.stack ?? e.message).slice(0, 600)}`);
  });
  p.on('console', (m) => m.type() === 'error' && console.log(`[${name}] ${m.text().slice(0, 300)}`));
  await p.goto(url);
  return p;
};
try {
  const a = await open('あおい', base);
  await a.waitForTimeout(400);
  await a.evaluate(() => window.mzClient.front.items.find((i) => i.id === 'make').go());
  await a.waitForFunction(() => location.hash.startsWith('#r='));
  const b = await open('みなと', base + (await a.evaluate(() => location.hash)));
  await b.waitForTimeout(400);
  await b.evaluate(() => window.mzClient.front.items.find((i) => i.id === 'join').go());
  await Promise.all([a, b].map((p) => p.waitForFunction(() => window.mzClient.session?.ready && !window.mzClient.front, null, { timeout: 30000 })));
  await a.waitForTimeout(1500);

  // いまの盤面をもらい、そこから先の入力を手元で作る
  const seat = await a.evaluate(() => window.mzClient.seat);
  const snap = JSON.parse(await a.evaluate(() => JSON.stringify({ f: window.mzClient.session.frame, w: window.mzClient.session.world })));
  const t0 = Date.now();
  const p = new Player(snap.w);
  const LEAD = 900;
  const marks = [];
  const mark = (s) => marks.push([snap.f + p.log.length, s]);
  p.idle(LEAD);
  for (const id of plan) {
    mark(id);
    if (/^\d+-\d+$/.test(id)) {
      const ch = Number(id.split('-')[0]);
      p.gate(`ch${ch}`);
      p.choose(stagesOf(ch).findIndex((d) => d.id === id));
      const r = p.stage();
      console.log(`  手元の計算: ${id} ${getLevel(id).def.name} ${(r.time / 60).toFixed(0)}秒`);
      mark(`${id} の結果`);
      p.result('境内へ');
    } else if (id === 'tower') {
      p.gate('tower');
      p.tap('A', '');
      p.tap('', 'A');
      console.log(`  手元の計算: 塔 ${p.tower(3)}階`);
      p.tap('S', '');
      for (let k = 0; k < 3; k++) p.tap('D', '');
      p.tap('A', '');
      p.toScene('hub');
    } else {
      p.gate('fair');
      p.choose(MINIS.findIndex((d) => d.id === id));
      const r = p.mini();
      console.log(`  手元の計算: ${id} ${r.score} メダル${r.medal}`);
      mark(`${id} の結果`);
      p.result('境内へ');
    }
  }
  const end = snap.f + p.log.length;
  const words = p.log.slice();
  const want = new Map();
  for (let k = 0; k < 900; k++) {
    if (k % 15 === 0) want.set(end + k, JSON.stringify(p.w));
    p.step();
  }
  const used = Date.now() - t0;
  console.log(`  入力 ${(words.length / 60).toFixed(0)}秒分を ${used}ミリ秒で用意`);
  if (used > (LEAD * 1000) / 60 - 2000) throw new Error('用意に時間がかかりすぎた。LEAD を増やす');
  // 番号ごとに決めた入力を、そのまま通信に乗せる
  const wire = (pg, side) =>
    pg.evaluate(
      ({ start, w, end }) => {
        const s = window.mzClient.session;
        const mask = s.local.length - 1;
        s.commit = function (_, upto) {
          while (this.localTop < upto) {
            const f = ++this.localTop;
            this.local[f & mask] = w[f - start] ?? 0;
          }
        };
        window.tail = {};
        const id = setInterval(() => {
          const f = s.frame;
          // 確定した(相手の入力がそろった)盤面だけを残す
          for (const v of s.saved) if (v && v.f >= end && v.f <= s.remoteTop && v.f % 15 === (end % 15) && !window.tail[v.f]) window.tail[v.f] = JSON.stringify(v.w);
          if (f > end + 700) clearInterval(id);
        }, 4);
      },
      { start: snap.f, w: words.map((x) => x[side]), end },
    );
  await Promise.all([wire(a, seat ? 1 : 0), wire(b, seat ? 0 : 1)]);
  const t1 = Date.now();
  const seen = {};
  let n = 0;
  for (;;) {
    const st = await a.evaluate(() => ({ f: window.mzClient.session.frame, s: window.mzClient.session.status, t: window.mzClient.session.totals, n: window.mzClient.session.world.scene.t, over: !!window.mzClient.over }));
    if (st.over) seen.over = (seen.over ?? 0) + 1;
    if (st.f > end + 320) break;
    if (Date.now() - t1 > (words.length / 60 + 90) * 1000) throw new Error(`時間切れ(${st.f} / ${end})`);
    if (shots) {
      const m = marks.filter((x) => x[0] <= st.f).at(-1);
      const k = String(n++).padStart(3, '0');
      if (m) await Promise.all([a.screenshot({ path: `${shots}/${k}-a.png` }), b.screenshot({ path: `${shots}/${k}-b.png` })]);
    }
    await a.waitForTimeout(shots ? 4000 : 1000);
  }
  await a.waitForTimeout(800);
  const [sa, sb] = await Promise.all([a, b].map((x) => x.evaluate(() => ({ st: window.mzClient.session.status, to: window.mzClient.session.totals, f: window.mzClient.session.frame, tail: window.tail, prog: JSON.parse(localStorage.getItem('michizure1')).prog }))));
  let same = 0;
  let diff = 0;
  for (const [f, w] of want) for (const t of [sa.tail, sb.tail]) if (t[f]) t[f] === w ? same++ : diff++;
  check(same > 8 && !diff, `最後の盤面が、2台と手元の計算で一致(比べた ${same + diff} 枚、違い ${diff} 枚)`);
  check(!sa.st.desyncs && !sb.st.desyncs, 'ズレの修復が1度も起きていない');
  if (shots) console.log(`  (画面を撮ると止まるので、「相方が応答しない」の札は見ない。出たのは ${seen.over ?? 0} 回)`);
  else check(!seen.over, '「相方が応答しない」の札が出ていない');
  for (const id of plan) {
    if (id === 'tower') check(sa.prog.tower >= 1 && sb.prog.tower >= 1, '塔の記録が2台とも残っている');
    else if (/^\d/.test(id)) check(sa.prog.stages[id]?.n === 1 && sb.prog.stages[id]?.n === 1, `${id} の記録が2台とも残っている`);
    else check(sa.prog.minis[id]?.n === 1 && sb.prog.minis[id]?.n === 1, `${id} の記録が2台とも残っている`);
  }
  for (const [n, s] of [['A', sa], ['B', sb]]) console.log(`  ${n}: 往復 ${s.st.rtt}ms 遅延 ${s.st.delay} 計算し直し ${(s.to.redone / s.f).toFixed(2)}/フレーム 休み ${s.to.rests} 止まった ${s.st.stalled} / ${s.f} フレーム`);
  console.log(`  UDP ${line.passed} 個中 ${line.dropped} 個欠落、実時間 ${((Date.now() - t1) / 1000).toFixed(0)}秒`);
} catch (e) {
  bad++;
  console.log(`✗ ${e.stack ?? e}`);
} finally {
  await browser.close();
  servers.stop();
  await line.close();
  web.close();
}
console.log(bad ? `${bad} 件の問題` : '全部よし');
process.exit(bad ? 1 : 0);
