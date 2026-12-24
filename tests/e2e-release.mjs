// 公開する index.html そのもの(開発用の入口なし)を、遊ぶ人と同じ操作だけで動かす。
//   node tests/e2e-release.mjs [--file <index.html>] [--shots <dir>]
// 題名 → 名前 → 部屋をつくる → もう1つのブラウザがリンクで入る → 会話 → 0-1 を歩いて「せーの!」。画面の中身は、--shots で撮って人が見る。
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServers } from './net-servers.ts';

const { chromium } = createRequire('/')('playwright');
const arg = process.argv.slice(2);
const val = (n, d) => (arg.includes(n) ? arg[arg.indexOf(n) + 1] : d);
const file = val('--file', fileURLToPath(new URL('../index.html', import.meta.url)));
const dir = val('--shots', '');
if (dir) mkdirSync(dir, { recursive: true });
const page = readFileSync(file, 'utf8').replace(/<link rel="(preconnect|stylesheet)"[^>]*>/g, '');
const web = createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page));
await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
const servers = await startServers();
const base = `http://127.0.0.1:${web.address().port}/?signal=${encodeURIComponent(servers.peer)}&mqtt=${encodeURIComponent(servers.mqtt)}`;
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
let bad = 0;
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) bad++;
};
const open = async (name, url) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => {
    bad++;
    console.log(`✗ [${name}] ${(e.stack ?? e.message).slice(0, 600)}`);
  });
  await p.goto(url);
  await p.waitForTimeout(1200);
  return p;
};
let n = 0;
const shot = async (tag, ...ps) => {
  if (dir) for (const [i, p] of ps.entries()) await p.screenshot({ path: `${dir}/${String(n).padStart(2, '0')}-${tag}-${'ab'[i]}.png` });
  n++;
};
const tap = async (p, key, ms = 70) => {
  await p.keyboard.down(key);
  await p.waitForTimeout(ms);
  await p.keyboard.up(key);
  await p.waitForTimeout(140);
};
const frame = (p) => p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.4));
try {
  const a = await open('A', base);
  check(!(await a.evaluate(() => 'mzClient' in window || 'mz' in window)), '開発用の入口が残っていない');
  await shot('title', a);
  await tap(a, 'Enter');
  await a.waitForTimeout(400);
  await a.keyboard.type('Aoi', { delay: 40 }); // 初めての人には、先に名前を聞く
  await shot('name', a);
  await tap(a, 'Enter');
  await a.waitForFunction(() => location.hash.startsWith('#r='), null, { timeout: 8000 });
  await a.waitForTimeout(1500);
  await shot('room', a);
  check(true, `部屋ができた(${await a.evaluate(() => decodeURIComponent(location.hash))})`);
  const b = await open('B', base + (await a.evaluate(() => location.hash)));
  await shot('invited', b);
  await tap(b, 'Enter');
  await b.waitForTimeout(400);
  await b.keyboard.type('Minato', { delay: 40 });
  await tap(b, 'Enter');
  await a.waitForTimeout(7000);
  await shot('talk', a, b);
  // 会話を2人で送って、序章の最初のステージへ
  for (let k = 0; k < 14; k++) await tap(k % 2 ? b : a, 'Space');
  await a.waitForTimeout(2500);
  await shot('stage', a, b);
  const before = await frame(b);
  await Promise.all([a, b].map((p) => p.keyboard.down('ArrowRight')));
  await a.waitForTimeout(1100);
  await shot('walk', a, b);
  await Promise.all([a, b].map((p) => p.keyboard.up('ArrowRight')));
  check((await frame(b)) !== before, '画面が動き続けている');
  await tap(a, 'KeyQ');
  await a.waitForTimeout(500);
  await shot('call', a, b);
  const saved = await b.evaluate(() => Object.keys(localStorage));
  check(saved.some((k) => k.startsWith('michizure')), `記録がブラウザに残る(${saved.join(', ')})`);
} catch (e) {
  bad++;
  console.log(`✗ ${e.stack ?? e}`);
} finally {
  await browser.close();
  servers.stop();
  web.close();
}
console.log(bad ? `${bad} 件の問題` : '全部よし');
process.exit(bad ? 1 : 0);
