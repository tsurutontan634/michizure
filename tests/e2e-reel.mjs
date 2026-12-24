// 本物のブラウザで、題名の「見本」を確かめる
//   node tests/e2e-reel.mjs            題名の「見本を見る」を押し、最後まで流れて題名へ戻る(約80秒)。続けて、キー・クリックで戻る、放っておくと始まる
//   node tests/e2e-reel.mjs 0 6        場面0〜5だけを流す(末尾は12。最後の題名の絵まで)
//   node tests/e2e-reel.mjs --back     戻る・ひとりでに始まる、だけ
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle } from '../tools/build.mjs';

const { chromium } = createRequire('/')('playwright');
const args = process.argv.slice(2);
const only = args[0] === '--back';
const [a, z] = only ? [0, 0] : [Number(args[0] ?? 0), Number(args[1] ?? 99)];
const html = join(tmpdir(), `mz-reel-${process.pid}.html`);
writeFileSync(html, (await bundle({ minify: false })).html.replace(/<link rel="(preconnect|stylesheet)"[^>]*>/g, ''));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
let bad = 0;
const must = (ok, name, more = '') => {
  if (!ok) bad++;
  console.log(`${ok ? '○' : '×'} ${name}${more ? ` (${more})` : ''}`);
};
p.on('pageerror', (e) => must(false, 'エラーが出ない', e.message.slice(0, 200)));
p.on('console', (m) => m.type() === 'error' && must(false, 'エラーが出ない', m.text().slice(0, 200)));
await p.goto(pathToFileURL(html).href);
await p.waitForTimeout(600);
const on = () => p.evaluate(() => 'quiet' in mzClient.front);
const press = async () => {
  const at = await p.evaluate(() => { const i = mzClient.front.items.find((q) => q.id === 'reel'); return [i.x + i.w / 2, i.y + i.h / 2]; });
  await p.mouse.move(...at, { steps: 3 });
  await p.waitForTimeout(80);
  await p.mouse.down();
  await p.waitForTimeout(50);
  await p.mouse.up();
  await p.waitForTimeout(900);
};
await press();
must(await on(), '「見本を見る」で始まる');
if (!only) {
  if (a) await p.evaluate((n) => { const r = mzClient.front; r.n = n; r.next = null; r.enter(); }, a);
  const seen = [];
  const t0 = Date.now();
  for (;;) {
    const q = await p.evaluate(() => { const r = mzClient.front; return 'quiet' in r ? { n: r.n, m: r.music, f: r.play ? r.play.f : r.demo.f } : null; });
    if (!q || q.n >= z) break;
    if (seen.at(-1)?.n !== q.n) seen.push({ ...q, t: Date.now() - t0 });
    if (Date.now() - t0 > 300e3) break;
    await p.waitForTimeout(100);
  }
  for (const s of seen) console.log(`   ${(s.t / 1000).toFixed(1)}秒 場面${s.n} 曲 ${s.m}`);
  must(seen.every((s, i) => s.n === a + i) && seen.length > 1, '場面が順に流れる', `${seen.length}場面 ${((Date.now() - t0) / 1000).toFixed(1)}秒`);
  if (z >= 99) must(!(await on()), '最後まで流れると、題名へ戻る');
}
if (only || !args.length) {
  if (!(await on())) await press();
  for (const [name, f] of [
    ['割り当ての無いキー(M)', () => p.keyboard.press('KeyM')],
    ['Enter', () => p.keyboard.press('Enter')],
    ['クリック', () => p.mouse.click(20, 300)],
    ['右クリック', () => p.mouse.click(20, 300, { button: 'right' })],
  ]) {
    if (!(await on())) await press();
    const was = await on();
    await f();
    await p.waitForTimeout(120);
    must(was && !(await on()) && (await p.evaluate(() => mzClient.front.items.length > 3 && !mzClient.session)), `${name}で、すぐ題名へ戻る`);
  }
  await p.evaluate(() => { mzClient.front.idle = 43; });
  await p.waitForTimeout(1000);
  must(!(await on()), '43秒では、まだ始まらない');
  await p.waitForTimeout(3500);
  must(await p.evaluate(() => mzClient.front.quiet === true), '45秒なにもしないと、ひとりでに始まる(効果音なし)');
  await p.mouse.move(300, 200, { steps: 4 });
  await p.waitForTimeout(100);
  must(await on(), 'マウスを動かしただけでは戻らない');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(120);
  must(!(await on()), 'Esc で題名へ戻る');
}
await b.close();
console.log(bad ? `${bad}件の問題` : '全部よし');
process.exitCode = bad ? 1 : 0;
