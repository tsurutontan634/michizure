// src/main.ts を1つにまとめて、リポジトリ直下の index.html に書き出す。
//   node tools/build.mjs            公開用(圧縮)
//   node tools/build.mjs --dev      圧縮なし。out を変えるなら --out <path>
//   node tools/build.mjs --serve    http://localhost:8123 で配り、変更を見て作り直す
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => process.argv.includes(n);
const val = (n, d) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d);
const dev = arg('--dev') || arg('--serve');
const out = val('--out', join(root, 'index.html'));

/** 2人の版が違うと計算がズレるので、中身から版番号を作る */
function versionOf(js) {
  let h = 0x811c9dc5;
  for (let i = 0; i < js.length; i++) h = Math.imul(h ^ js.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
export async function bundle({ minify }) {
  const r = await build({
    entryPoints: [join(root, 'src/main.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    target: ['es2022', 'chrome100', 'firefox110', 'safari16'],
    minify,
    charset: 'utf8',
    legalComments: 'none',
    define: { __DEV__: minify ? 'false' : 'true' },
    logLevel: 'warning',
    // 音の本体ができるまでの仮の差し替え
    plugins: existsSync(join(root, 'src/audio/index.ts'))
      ? []
      : [
          {
            name: 'no-audio-yet',
            setup(b) {
              b.onResolve({ filter: /audio\/index\.ts$/ }, () => ({ path: 'stub', namespace: 'stub' }));
              b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const audio={unlock(){},sfx(){},music(){},tension(){},setVolume(){},duck(){}};export function registerSfx(){}' }));
            },
          },
        ],
  });
  let js = r.outputFiles[0].text;
  const ver = versionOf(js);
  js = js.replaceAll('__MZ_BUILD__', ver).replaceAll('</script', '<\\/script');
  const css = readFileSync(join(root, 'src/style.css'), 'utf8');
  const html = readFileSync(join(root, 'src/index.tpl.html'), 'utf8')
    .replace('/*CSS*/', () => css)
    .replace('/*JS*/', () => js);
  return { html, ver };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { html, ver } = await bundle({ minify: !dev });
  writeFileSync(out, html);
  console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB  版 ${ver}`);
  if (arg('--serve')) {
    const port = Number(val('--port', '8123'));
    let cache = html;
    let at = Date.now();
    createServer(async (req, res) => {
      const u = new URL(req.url, 'http://x');
      if (u.pathname !== '/' && u.pathname !== '/index.html') {
        res.writeHead(404).end();
        return;
      }
      if (Date.now() - at > 500) {
        try {
          cache = (await bundle({ minify: false })).html;
          at = Date.now();
        } catch (e) {
          cache = `<pre>${String(e)}</pre>`;
        }
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(cache);
    }).listen(port, () => console.log(`http://localhost:${port}`));
  }
}
