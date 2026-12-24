// 本物のブラウザで「1人でためす」を通しで確かめる: 題名 → 屋台を選ぶ → 機械の相方が乗る → 遊ぶ → 一覧へ戻る → 閉じると題名。記録は残らない
//   node tests/e2e-solo.mjs [--shots <dir>]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle } from '../tools/build.mjs';

const { chromium } = createRequire('/')('playwright');
const at = process.argv.indexOf('--shots');
const dir = at > 0 ? process.argv[at + 1] : '';
if (dir) mkdirSync(dir, { recursive: true });
const html = join(tmpdir(), `mz-solo-${process.pid}.html`);
writeFileSync(html, (await bundle({ minify: false })).html.replace(/<link rel="(preconnect|stylesheet)"[^>]*>/g, ''));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
let bad = 0;
const must = (ok, name, more = '') => {
  if (!ok) bad++;
  console.log(`${ok ? '○' : '×'} ${name}${more ? ` (${more})` : ''}`);
};
p.on('pageerror', (e) => must(false, 'エラーが出ない', e.message.slice(0, 200)));
await p.goto(pathToFileURL(html).href + '?dev&title');
const click = async (x, y) => {
  const [X, Y] = await p.evaluate(([x, y]) => { const r = document.getElementById('c').getBoundingClientRect(); return [r.left + (x * r.width) / 960, r.top + (y * r.height) / 540]; }, [x, y]);
  await p.mouse.move(X, Y, { steps: 3 });
  await p.waitForTimeout(60);
  await p.mouse.down();
  await p.waitForTimeout(60);
  await p.mouse.up();
};
const until = async (f, name, ms = 15000) => {
  const ok = await p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
  must(ok, name);
  if (dir) await p.screenshot({ path: join(dir, `${name.slice(0, 12)}.png`) });
  return ok;
};
const press = async (k) => { await p.keyboard.down(k); await p.waitForTimeout(70); await p.keyboard.up(k); };
const page = () => p.evaluate(() => mz.client.front?.constructor.name ?? '');
const button = (id) => p.evaluate((id) => { const i = mz.client.front.items.find((q) => q.id === id); return i && [i.x + i.w / 2, i.y + i.h / 2]; }, id);

await until(() => window.mz?.client.front?.items.length > 3, '題名が出る');
const old = await p.evaluate(() => localStorage.getItem('michizure1'));
await click(...(await button('solo')));
await until(() => mz.client.front?.constructor.name.startsWith('SoloPage') && mz.client.front.items.length > 1, '1人でためす、の説明が出る');
await click(...(await button('go')));
await until(() => { const s = mz.world()?.scene; return !mz.client.front && s?.t === 'hub' && s.menu?.k > 12 && mz.client.curtain < 0; }, '題名から、屋台の一覧が開く');
// 屋台を押すと、機械の相方も乗る
await click(180, 170);
await until(() => mz.world().scene.t === 'mini' && !mz.world().wipe && mz.world().scene.k > 20 && mz.client.curtain < 0, '屋台を押すと、相方も乗って始まる');
await press('Space');
await until(() => mz.world().scene.phase === 'play', '相方も用意をして、本番になる');
const before = await p.evaluate(() => mz.world().f);
for (let i = 0; i < 12; i++) { await press('Space'); await p.waitForTimeout(250); }
must((await p.evaluate(() => mz.world().f)) > before + 60, '本番が進む');
if (dir) await p.screenshot({ path: join(dir, 'play.png') });
// 一時停止から一覧へ
await press('Escape');
await p.waitForTimeout(500);
const n = await p.evaluate(() => { const w = mz.world(); return w.pause ? 1 : 0; });
must(!!n, '一時停止できる');
for (let i = 0; i < 3; i++) { await press('KeyS'); await p.waitForTimeout(90); }
await press('Space');
await until(() => { const s = mz.world()?.scene; return s?.t === 'hub' && s.menu?.k > 12 && !mz.world().wipe; }, '「屋台の一覧へ」で、一覧に戻る');
// 一覧を閉じると題名
await press('KeyF');
if (!(await until(() => mz.client.front && !mz.world(), '一覧を閉じると、題名に戻る')))
  console.log('  ', await p.evaluate(() => { const w = mz.world(); const c = mz.client; return JSON.stringify({ t: w?.scene.t, menu: w?.scene.menu, phase: w?.scene.phase, pause: w?.pause, wipe: w?.wipe, curtain: c.curtain, front: c.front?.constructor.name, over: c.over?.constructor.name }); }));
must((await page()).startsWith('TitlePage'), '題名の画面', await page());
const now = await p.evaluate(() => localStorage.getItem('michizure1'));
const minis = (s) => JSON.stringify(s ? JSON.parse(s).prog?.minis ?? {} : {});
must(minis(old) === minis(now), '記録は残らない', minis(now));
await b.close();
console.log(bad ? `×が${bad}個` : '1人でためす、は全部よし');
process.exitCode = bad ? 1 : 0;
