// ブラウザが GPU を立て直すと、それまでに焼いた絵(空・地面・顔など)が全部まっさらになることがある。
// そのまま使い続けると、画面が真っ黒や真っ白のまま戻らない。わざと全部消して、同じ絵に戻るかを場面ごとに画素で比べる。
//   node tests/e2e-lost.mjs [--only 10-1,hub] [--shots <dir>]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle } from '../tools/build.mjs';

const { chromium } = createRequire('/')('playwright');
const arg = process.argv.slice(2);
const val = (n, d) => (arg.includes(n) ? arg[arg.indexOf(n) + 1] : d);
const only = val('--only', '').split(',').filter(Boolean);
const dir = val('--shots', '');
if (dir) mkdirSync(dir, { recursive: true });

const scenes = [];
// 章ごとに2部屋ずつ。舞台と縁の絵を一通り
for (const [id, n] of [['0-1', 3], ['0-2', 2], ['1-2', 4], ['1-4', 2], ['1-5', 4], ['2-1', 4], ['2-4', 4], ['2-6', 3], ['3-2', 2], ['3-3', 3], ['3-5', 3], ['4-2', 4], ['4-4', 3], ['4-5', 2], ['5-3', 2], ['5-4', 1], ['5-5', 3], ['6-1', 3], ['6-3', 4], ['6-5', 2], ['7-2', 3], ['7-4', 1], ['7-5', 4], ['8-1', 2], ['8-3', 1], ['8-5', 2], ['9-1', 1], ['9-3', 5], ['9-4', 2], ['10-1', 2], ['10-2', 3], ['10-3', 6], ['10-4', 0], ['10-4', 2]])
  scenes.push([`${id}-${n + 1}`, `mz.stage('${id}',${n},${(scenes.length % 3) - 1}); mz.run(90, 2, 0);`]);
// 縁日の屋台は、登録してある物を全部
const minis = [...readFileSync(new URL('../src/mini/all.ts', import.meta.url), 'utf8').matchAll(/import '\.\/(\w+)\.ts'/g)].map((m) => m[1]);
for (const id of minis) {
  scenes.push([`${id}-how`, `mz.start({t:'mini',id:'${id}'}); mz.client.seat=0; mz.run(40);`]);
  scenes.push([`${id}-play`, `mz.start({t:'mini',id:'${id}'}); mz.client.seat=${scenes.length % 2}; mz.run(20); mz.run(2,16,16); mz.run(330, 16, 0);`]);
}
scenes.push(
  ['hub', `mz.start({t:'hub'}); mz.client.seat=0; mz.run(80);`],
  ['fair', `mz.start({t:'hub',at:'fair',menu:{kind:'fair',at:5}}); mz.client.seat=0; mz.run(60);`],
  ['talk', `mz.start({t:'talk',lines:['……むにゃ。参拝は静かにな'],then:{t:'hub'}}); mz.run(90);`],
  ['tower', `mz.start({t:'tower'}); mz.run(120);`],
  ['siori', `mz.stage('2-1',1,0); mz.run(60); mz.world().pause = {by:0,sel:0,t:60,on:0,pg:0,mv:1,mt:40}; mz.run(12);`],
  ['siori-mini', `mz.start({t:'mini',id:'taiko'}); mz.client.seat=0; mz.run(20); mz.run(2,16,16); mz.run(330, 16, 0); mz.world().pause = {by:0,sel:0,t:60,on:0,pg:0,mv:0,mt:40}; mz.run(12);`],
  ['ending', `mz.start({t:'ending'}); mz.run(200);`],
  ['title', `mz.client.session = null; mz.client.boot(); for (let i = 0; i < 60; i++) mz.client.draw(1/60, 0);`],
);

const html = join(tmpdir(), `mz-lost-${process.pid}.html`);
writeFileSync(html, (await bundle({ minify: false })).html.replace(/<link rel="(preconnect|stylesheet)"[^>]*>/g, ''));
const b = await chromium.launch();
let bad = 0;
const open = async () => {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('✗ エラー', e.message.slice(0, 200));
  });
  await p.addInitScript(() => {
    const all = [];
    const mk = document.createElement.bind(document);
    document.createElement = (t, o) => {
      const e = mk(t, o);
      if (t === 'canvas') all.push(new WeakRef(e));
      return e;
    };
    // 画面の canvas のほかを、全部まっさらに
    window.lose = () => {
      let n = 0;
      for (const r of all) {
        const e = r.deref();
        if (e && e.id !== 'c' && e.width) {
          e.width = e.width;
          n++;
        }
      }
      return n;
    };
    window.grab = () => {
      const c = document.querySelector('canvas');
      return c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    };
    window.diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
      return (n * 400) / a.length;
    };
  });
  await p.goto(pathToFileURL(html).href + '?dev');
  await p.waitForTimeout(200);
  await p.evaluate('mz.manual(true)');
  return p;
};
const list = scenes.filter(([n]) => !only.length || only.some((o) => n.startsWith(o)));
let least = 100;
// 3枚の窓で手分けする
await Promise.all([0, 1, 2].map(async (w) => {
  const p = await open();
  for (const [name, js] of list.filter((_, i) => i % 3 === w)) {
    const r = await p.evaluate((js) => {
      localStorage.clear();
      (0, eval)(js);
      const again = () => {
        for (let i = 0; i < 40; i++) window.mz.client.draw(0, 0);
        return window.grab();
      };
      const a = again();
      const noise = window.diff(a, again());
      const n = window.lose();
      window.mz.client.draw(0, 0);
      const lost = window.diff(a, window.grab());
      return { n, noise, lost, back: window.diff(a, again()) };
    }, js).catch((e) => ({ why: String(e).slice(0, 200) }));
    const ok = !r.why && r.back <= r.noise + (name === 'siori-mini' ? 1 : 0.35); // 見本が動き続ける場面は、少し広く
    if (!ok) {
      bad++;
      if (dir) await p.screenshot({ path: `${dir}/lost-${name}.png` });
    }
    if (!r.why) least = Math.min(least, r.lost);
    if (!ok || only.length) console.log(ok ? '✓' : '✗', name, r.why ?? `消した ${r.n}枚  消えた直後の違い ${r.lost.toFixed(1)}%  描き直した後の違い ${r.back.toFixed(2)}%`);
  }
}));
await b.close();
console.log(bad ? `${bad} 件の問題` : `全部よし(${list.length} 場面。消えた直後は最低でも ${least.toFixed(0)}% が崩れ、どれも元の絵に戻った)`);
process.exit(bad ? 1 : 0);
