// 2つのブラウザで本物のゲームを開き、合言葉でつないで遊ばせ、盤面が一致し続けるかを見る。
//   node tests/e2e-game.mjs [--shots <dir>] [--frames 1200]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { bundle } from '../tools/build.mjs';
import { startServers } from './net-servers.ts';

const { chromium } = createRequire('/')('playwright');
const arg = process.argv.slice(2);
const val = (n, d) => (arg.includes(n) ? arg[arg.indexOf(n) + 1] : d);
const shots = val('--shots', '');
if (shots) mkdirSync(shots, { recursive: true });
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
const open = async (name, url) => {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await ctx.addInitScript((n) => localStorage.setItem('michizure1', JSON.stringify({ me: { name: n, look: { hat: 0 } }, prog: { open: 1 } })), name);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => {
    bad++;
    console.log(`✗ [${name}] ${(e.stack ?? e.message).slice(0, 500)}`);
  });
  p.on('console', (m) => m.type() === 'error' && console.log(`[${name}] ${m.text().slice(0, 200)}`));
  await p.goto(url);
  return p;
};
const shot = async (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` });
try {
  const a = await open('あおい', base);
  await a.waitForTimeout(500);
  await a.evaluate(() => window.mzClient.front.items.find((i) => i.id === 'make').go());
  await a.waitForFunction(() => location.hash.startsWith('#r='));
  await a.waitForTimeout(700);
  await shot(a, 'e1-wait');
  const hash = await a.evaluate(() => location.hash);
  console.log('合言葉', hash);
  const b = await open('みなと', base + hash);
  await b.waitForTimeout(500);
  await shot(b, 'e2-invited');
  await b.evaluate(() => window.mzClient.front.items.find((i) => i.id === 'join').go());
  const on = (p) => p.waitForFunction(() => window.mzClient.session?.ready && !window.mzClient.front, null, { timeout: 20000 });
  await a.waitForFunction(() => window.mzClient.room?.state === 'connected', null, { timeout: 15000 });
  await a.waitForTimeout(350);
  await shot(a, 'e3-met');
  await Promise.all([on(a), on(b)]);
  await a.waitForTimeout(600);
  const info = (p) => p.evaluate(() => ({ seat: window.mzClient.seat, names: window.mzClient.session.world.who.map((q) => q.name), scene: window.mzClient.session.world.scene.t, route: window.mzClient.session.status.route }));
  const [ia, ib] = [await info(a), await info(b)];
  console.log(ia, ib);
  check(ia.seat !== ib.seat, '2人の役が違う');
  check(ia.names.join() === ib.names.join() && ia.names.includes('あおい') && ia.names.includes('みなと'), '名前が両方に伝わる');
  await shot(a, 'e4-hub-a');
  await shot(b, 'e4-hub-b');
  // 2人とも、でたらめにキーを押す
  const keys = ['ArrowLeft', 'ArrowRight', 'Space', 'KeyX', 'ArrowRight', 'Space', 'ArrowLeft', 'Digit1', 'KeyQ'];
  const mash = async (p, seed) => {
    let r = seed;
    for (let i = 0; i < 40; i++) {
      r = (r * 1103515245 + 12345) & 0x7fffffff;
      const k = keys[r % keys.length];
      await p.keyboard.down(k);
      await p.waitForTimeout(40 + (r % 170));
      await p.keyboard.up(k);
    }
  };
  await Promise.all([mash(a, 7), mash(b, 99)]);
  await a.waitForTimeout(500);
  // 同じ番号の盤面どうしを比べる
  const grab = (p) =>
    p.evaluate(
      () =>
        new Promise((ok) => {
          const c = window.mzClient;
          const m = {};
          const id = setInterval(() => {
            m[c.session.frame] = JSON.stringify(c.session.world);
            if (Object.keys(m).length > 60) {
              clearInterval(id);
              ok(m);
            }
          }, 4);
        }),
    );
  const [ma, mb] = await Promise.all([grab(a), grab(b)]);
  const same = Object.keys(ma).filter((f) => f in mb);
  const diff = same.filter((f) => ma[f] !== mb[f]);
  check(same.length > 10 && diff.length === 0, `止まっている間の盤面が一致(比べた ${same.length} 枚、違い ${diff.length} 枚)`);
  const st = await a.evaluate(() => window.mzClient.session.status);
  console.log(st);
  check(st.desyncs === 0, 'ズレの修復が起きていない');
  // 片方がステージへ。境内の序の鳥居から始めると時間がかかるので、2人で同じ鳥居に立たせて ↑
  await shot(a, 'e5-after');
  // 読み込み直しても戻れる
  await b.reload();
  await b.waitForTimeout(400);
  await a.waitForTimeout(1500);
  await shot(a, 'e6-away');
  await b.evaluate(() => window.mzClient.front.items.find((i) => i.id === 'join').go());
  await on(b);
  await b.waitForTimeout(600);
  const [fa, fb] = [await a.evaluate(() => window.mzClient.session.frame), await b.evaluate(() => window.mzClient.session.frame)];
  check(Math.abs(fa - fb) < 40 && fb > 300, `読み込み直した側が続きに戻る(盤面 ${fa} と ${fb})`);
  await a.waitForTimeout(700);
  check(await a.evaluate(() => !window.mzClient.over), '待ちの札が消える');
  await shot(b, 'e7-back');
} finally {
  await browser.close();
  servers.stop();
  web.close();
}
console.log(bad ? `${bad} 件の問題` : '全部よし');
process.exit(bad ? 1 : 0);
