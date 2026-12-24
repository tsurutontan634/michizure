// 本物のブラウザで、マウスの操作を通しで確かめる: 題名を押して始める → 指さし → 穴 → つかむ → 一時停止としおり → 結果の選択
//   node tests/e2e-mouse.mjs [--shots <dir>]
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
const html = join(tmpdir(), `mz-mouse-${process.pid}.html`);
writeFileSync(html, (await bundle({ minify: false })).html.replace(/<link rel="(preconnect|stylesheet)"[^>]*>/g, ''));
const b = await chromium.launch();
// 画面の拡大率が1でなくても、押した所がずれないこと
const p = await b.newPage({ viewport: { width: 1200, height: 700 } });
let bad = 0;
const must = (ok, name, more = '') => {
  if (!ok) bad++;
  console.log(`${ok ? '○' : '×'} ${name}${more ? ` (${more})` : ''}`);
};
p.on('pageerror', (e) => must(false, 'エラーが出ない', e.message.slice(0, 200)));
await p.goto(pathToFileURL(html).href + '?dev&title');
await p.waitForTimeout(700);
/** 画面(960x540)の座標を、窓の座標へ */
const pos = async (x, y) => p.evaluate(([X, Y]) => { const r = document.getElementById('c').getBoundingClientRect(); return [r.left + (X * r.width) / 960, r.top + (Y * r.height) / 540]; }, [x, y]);
const move = async (x, y) => { await p.mouse.move(...(await pos(x, y)), { steps: 3 }); await p.waitForTimeout(60); };
const click = async (x, y, button = 'left', hold = 60) => { await move(x, y); await p.mouse.down({ button }); await p.waitForTimeout(hold); await p.mouse.up({ button }); await p.waitForTimeout(120); };
const get = (f) => p.evaluate(`(() => { const w = mz.world(); const s = w?.scene; const k = mz.client.gv.plat.ctx; return (${f})(w, s, k); })()`);
let n = 0;
const shot = (name) => dir && p.screenshot({ path: join(dir, `${String(n++).padStart(2, '0')}-${name}.png`) });
const stage = async (id, sec = 0) => { await p.evaluate(([i, q]) => { mz.stage(i, q, 0); }, [id, sec]); await p.waitForTimeout(900); };

// 題名から、押すだけで始まる
await p.waitForFunction(() => window.mz?.client.front?.items.length > 3, null, { timeout: 15000 });
must(!(await get('(w) => !!w')), '題名が出ている');
await click(400, 427); // 1台で2人
await p.waitForTimeout(700);
await click(385, 444); // はじめる
await p.waitForFunction(() => window.mz.world(), null, { timeout: 8000 }).catch(() => 0);
await p.waitForTimeout(1200);
must(await get('(w) => !!w'), '題名と「1台で2人」を、マウスだけで始められる');

// 指さし
await stage('3-1');
await move(500, 200);
await move(560, 300);
await shot('yubi');
await click(560, 300);
const mk = await get('(w, s, k) => { const m = s.s.x.see.m.at(-1); return m ? [k.sx(m.x), k.sy(m.y)] : null; }');
must(mk && Math.hypot(mk[0] - 560, mk[1] - 300) < 8, '指さし: 押した所に印が付く', String(mk?.map(Math.round)));
must((await p.evaluate(() => document.getElementById('c').style.cursor)) === 'none', '狙いを付ける章では、矢印の代わりに印が出る');

// 左右反対に見える部屋でも、押した所に付く
await p.evaluate(() => { for (const i of [0, 1]) { mz.stage('3-4', 0, i); if (mz.world().scene.s.x.see.mir === (i ^ 0)) break; } });
await p.waitForTimeout(900);
const mir = await get('(w, s, k) => k.mir');
await click(300, 200);
const mm = await get('(w, s, k) => { const m = s.s.x.see.m.at(-1); return m ? [k.sx(m.x), k.sy(m.y)] : null; }');
must(mir && mm && Math.hypot(mm[0] - 300, mm[1] - 200) < 10, '指さし: 鏡の部屋でも、押した所に付く', `鏡=${mir} ${mm?.map(Math.round)}`);

// 穴
await stage('8-1');
await move(12, 330);
await shot('ana');
await click(12, 330);
await p.waitForTimeout(500);
const hole = await get('(w, s, k) => { const h = s.s.x.portal.h[0]; return h ? [h.k, k.sx(h.k === "l" || h.k === "r" ? h.p : h.c), k.sy(h.k === "l" || h.k === "r" ? h.c : h.p)] : null; }');
must(hole && Math.abs(hole[2] - 330) < 20, '穴: 押した先の障子に開く', String(hole));
await shot('ana-ato');

// 右クリックでふんばり、押したまま左クリックもできる。右クリックのメニューは出ない
await stage('2-1');
const menu = p.evaluate(() => new Promise((ok) => { document.getElementById('c').addEventListener('contextmenu', (e) => setTimeout(() => ok(e.defaultPrevented), 0), { once: true }); setTimeout(() => ok('来ない'), 3000); }));
await move(480, 270);
await p.mouse.down({ button: 'right' });
await p.waitForTimeout(150);
must((await get('(w, s) => s.s.h[0].grab')) === 2, '右クリックで、ふんばる');
await p.mouse.down({ button: 'left' });
await p.waitForTimeout(80);
must((await get('(w) => w.p[0]')) & 32 && (await get('(w) => w.p[0]')) & 64, '右を押したまま、左も届く');
await p.mouse.up({ button: 'left' });
await p.mouse.up({ button: 'right' });
must((await menu) !== false, '右クリックのメニューが出ない');
await p.waitForTimeout(100);
must((await get('(w, s) => s.s.h[0].grab')) === 0, '放すと、ふんばりが解ける');

// 画面の外側の帯の上でも、つかめる(窓の縦横比が合わないとき)
await p.setViewportSize({ width: 1400, height: 600 });
await p.waitForTimeout(300);
await p.mouse.move(40, 300);
await p.mouse.down({ button: 'right' });
await p.waitForTimeout(150);
must((await get('(w, s) => s.s.h[0].grab')) === 2, '画面の外側の帯で右クリックしても、ふんばれる');
await p.mouse.up({ button: 'right' });
await p.setViewportSize({ width: 1200, height: 700 });
await p.waitForTimeout(300);

// 一時停止: しおりの動きを押して選び、「つづける」を押す。押した勢いで力が出ない
await p.keyboard.press('Escape');
await p.waitForTimeout(900);
await click(400, 170);
must((await get('(w) => w.pause.on')) === 1 && (await get('(w) => w.pause.mv')) >= 1, 'しおりの動きを、押して選べる', JSON.stringify(await get('(w) => [w.pause.on, w.pause.mv]')));
await p.waitForTimeout(700);
await shot('siori');
// 止めたまま設定を開いて閉じる。閉じた勢いで、また開いたり、ゲームが動き出したりしない
await click(154, 332); // 設定
must(await p.evaluate(() => !!mz.client.over), '一時停止から、設定が開く');
await p.keyboard.down('Escape');
await p.waitForTimeout(120);
await p.keyboard.up('Escape');
await p.waitForTimeout(150);
must((await p.evaluate(() => !mz.client.over)) && (await get('(w) => !!w.pause')), '設定を閉じても、止まったまま');
const power = await get('(w, s) => s.s.st.power[0]');
await click(154, 236, 'left', 200);
must((await get('(w) => w.pause')) === null, '「つづける」を押して再開');
await p.waitForTimeout(200);
must((await get('(w, s) => s.s.st.power[0]')) === power, '再開を押した勢いで、縁の力が出ない');

// 結果の画面
await p.evaluate(() => { const w = mz.world(); w.scene = { t: 'result', kind: 'mini', id: 'taiko', k: 300, medal: 2, best: 1, time: 0, deaths: 0, score: 820, winner: -1, gu: 0, guMax: 0, blame: [0, 0], awards: [], at: [0, 0], ready: [0, 0] }; w.n++; });
await p.waitForTimeout(300);
await click(480, 465);
must(JSON.stringify(await get('(w, s) => [s.at[0], s.ready[0]]')) === '[1,1]', '結果の「ほかの屋台」を、押して決められる');
await shot('kekka');
await b.close();
console.log(bad ? `×が${bad}個` : 'マウスの操作は全部よし');
process.exitCode = bad ? 1 : 0;
