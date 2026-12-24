// 画面を撮る。盤面は時計を止めて手で進めるので、いつ撮っても同じ絵になる。
//   node tools/shot.mjs --out a.png --js "mz.stage('1-1',0,0); mz.run(60)"
//   node tools/shot.mjs --list shots.mjs --dir /tmp/x        shots.mjs は [[名前, JS], …] を default export
//   node tools/shot.mjs --solve 1-1 --sec 2 --at 60,200,400 --me 0 --dir /tmp/x   自動操作を再生して、その区画の指定フレームで撮る
//   共通: --px 2(解像度の倍率) --size 1280x720 --html <作ったHTMLを使い回す>
// mz の中身は src/game/devtools.ts。mz.run(n, ミチの入力, ヅレの入力) は n フレーム進めながら描く。
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle } from './build.mjs';

const { chromium } = createRequire('/')('playwright');
const a = process.argv.slice(2);
const has = (n) => a.includes(n);
const val = (n, d) => (has(n) ? a[a.indexOf(n) + 1] : d);
const dir = resolve(val('--dir', '.'));
mkdirSync(dir, { recursive: true });

let list = [];
if (has('--js')) list.push([val('--out', 'shot.png').replace(/\.png$/, ''), val('--js')]);
if (has('--list')) list.push(...(await import(pathToFileURL(resolve(val('--list'))).href)).default);
if (has('--solve')) {
  const id = val('--solve');
  const sec = Number(val('--sec', '1')) - 1;
  await import('../src/levels/all.ts');
  const { SOLVES } = await import('../src/levels/solve/all.ts');
  const { runSolve } = await import('../src/plat/run.ts');
  const r = runSolve(id, SOLVES[id], { from: sec, only: has('--sec') });
  console.log(r.ok ? 'クリア' : `失敗: ${r.why}`, r.frames, 'フレーム');
  let at = 0;
  const me = Number(val('--me', '-1'));
  for (const f of val('--at', '60').split(',').map(Number)) {
    const words = r.log.slice(at, f);
    const lead = Math.max(0, words.length - 90);
    list.push([
      `${id}-s${sec + 1}-f${f}`,
      `${at === 0 ? `mz.stage(${JSON.stringify(id)}, ${sec}, ${me});` : ''} mz.feed(${JSON.stringify(words.slice(0, lead))}); for (const [p, q] of ${JSON.stringify(words.slice(lead))}) mz.run(1, p, q);`,
    ]);
    at = f;
  }
}
let html = val('--html');
if (!html) {
  html = join(tmpdir(), `mz-dev-${process.pid}.html`);
  writeFileSync(html, (await bundle({ minify: false })).html.replace(/<link rel="(preconnect|stylesheet)"[^>]*>/g, ''));
}
const [w, h] = val('--size', '1280x720').split('x').map(Number);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(val('--px', '1')) });
let bad = 0;
p.on('pageerror', (e) => {
  bad++;
  console.log('エラー:', (e.stack ?? e.message).slice(0, 900));
});
p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log('警告:', m.text().slice(0, 300)));
await p.goto(pathToFileURL(html).href + '?dev');
await p.waitForTimeout(150);
await p.evaluate('mz.manual(true)');
for (const [name, js] of list) {
  const r = await p.evaluate(js).catch((e) => {
    bad++;
    console.log('エラー:', name, String(e).slice(0, 900));
  });
  if (r !== undefined && r !== null) console.log(name, JSON.stringify(r).slice(0, 1500));
  const out = join(dir, `${name}.png`);
  await p.screenshot({ path: out });
  console.log(out);
}
await b.close();
process.exit(bad ? 1 : 0);
