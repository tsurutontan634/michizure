// 画面を撮る。盤面は時計を止めて手で進めるので、いつ撮っても同じ絵になる。
//   node tools/shot.mjs --out a.png --js "mz.stage('1-1',0,0); mz.run(60)"
//   node tools/shot.mjs --list shots.mjs --dir /tmp/x        shots.mjs は [[名前, JS], …] を default export
//   node tools/shot.mjs --solve 1-1 --sec 2 --at 60,200,400 --me 0 --dir /tmp/x   自動操作を再生して、その区画の指定フレームで撮る
//   共通: --px 2(解像度の倍率) --size 1280x720 --html <作ったHTMLを使い回す>
//         --fonts 見出しの書体(Google Fonts)も本番どおりに読み込む。1枚ごとに2回描くので遅い。付けないと、手元の代わりの字で描く
// mz の中身は src/game/devtools.ts。mz.run(n, ミチの入力, ヅレの入力) は n フレーム進めながら描く。
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
if (has('--fonts')) {
  // ブラウザの代わりに curl で取ってきて渡す(中継や証明書の設定が、curl の方にしか無い環境があるため)
  const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
  const keep = join(tmpdir(), 'mz-fonts');
  mkdirSync(keep, { recursive: true });
  await p.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, async (r) => {
    const url = r.request().url();
    const f = join(keep, createHash('sha1').update(url).digest('hex'));
    if (!existsSync(f)) execFileSync('curl', ['-sSf', '-A', UA, '-o', f, url]);
    await r.fulfill({ body: readFileSync(f), headers: { 'access-control-allow-origin': '*' }, contentType: url.includes('googleapis') ? 'text/css' : 'font/woff2' });
  });
}
await p.goto(pathToFileURL(html).href + '?dev');
await p.waitForTimeout(150);
await p.evaluate('mz.manual(true)');
for (const [name, js] of list) {
  const r = await p.evaluate(js).catch((e) => {
    bad++;
    console.log('エラー:', name, String(e).slice(0, 900));
  });
  if (r !== undefined && r !== null) console.log(name, JSON.stringify(r).slice(0, 1500));
  if (has('--fonts')) {
    // 1回目に描いたときに、使う字の書体を取りにいく。届いてから描き直す
    await p.waitForTimeout(300);
    await p.waitForFunction("document.fonts.status === 'loaded'", null, { timeout: 20000 });
    await p.evaluate(js).catch(() => {});
    await p.waitForTimeout(200);
    await p.waitForFunction("document.fonts.status === 'loaded'", null, { timeout: 20000 });
    await p.evaluate(js).catch(() => {});
  }
  const out = join(dir, `${name}.png`);
  await p.screenshot({ path: out });
  console.log(out);
}
await b.close();
process.exit(bad ? 1 : 0);
