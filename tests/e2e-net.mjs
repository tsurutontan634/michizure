// 通信の通し試験。本物の Chromium 2つを、手元の待ち合わせサーバーと WebRTC で実際につなぐ。
//   node tests/e2e-net.mjs            … 全部(3分ほど)
//   node tests/e2e-net.mjs 悪い回線   … 名前にその文字を含むものだけ
// 要るもの: playwright と Chromium(どこかに入っていればよい)、esbuild、peer、aedes。
import http from 'node:http';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { startServers } from './net-servers.ts';
import { BadLine } from './net-badline.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ---- 試験ページを束ねて配る ----

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('./e2e-net-page.ts', import.meta.url))],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
});
const html = `<!doctype html><meta charset="utf-8"><title>通信の試験</title><script>${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`;
const web = http.createServer((_, res) => res.setHeader('content-type', 'text/html; charset=utf-8').end(html));
await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
const site = `http://127.0.0.1:${web.address().port}/`;

const servers = await startServers();
const DEAD = 'ws://127.0.0.1:9'; // だれも待っていない接続先

// ---- 道具 ----

const opened = [];
const browsers = [];
async function launch(args = []) {
  const b = await chromium.launch({ args });
  browsers.push(b);
  return b;
}
/** 1人分のページ。記憶(sessionStorage など)が別々になるよう、コンテキストを分ける */
async function person(browser, name, code, o = {}) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  opened.push(ctx);
  page.on('pageerror', (e) => console.log(`  [${name}] ページの例外: ${e.message}`));
  if (o.line) await page.exposeFunction('viaLine', (ip, port) => o.line.front(ip, port));
  const q = new URLSearchParams({ name, signal: o.signal ?? servers.peer, ...(o.mqtt && { mqtt: o.mqtt }), ...(o.build && { build: o.build }) });
  await page.goto(`${site}?${q}${code ? '#r=' + code : ''}`);
  return page;
}
const look = (page) =>
  page.evaluate(() => ({
    state: t.room.reason ? `${t.room.state}/${t.room.reason}` : t.room.state,
    me: t.room.me,
    partner: t.room.partner?.name ?? null,
    live: t.room.partner?.live ?? null,
    route: t.room.link.route,
    linkRtt: Math.round(t.room.link.rtt),
    frame: t.session?.frame ?? -1,
    ready: !!t.session?.ready,
    away: t.session?.status.away ?? true,
    status: t.session ? { ...t.session.status } : null,
    totals: t.session ? { ...t.session.totals } : null,
    desyncs: t.desyncs.length,
    errors: t.errors,
    log: t.log.map((l) => l[1]),
  }));
async function until(what, ok, ms = 15000) {
  const start = Date.now();
  while (!(await ok())) {
    if (Date.now() - start > ms) throw new Error(`時間切れ(${ms}ms): ${what}`);
    await sleep(50);
  }
  return Date.now() - start;
}
const inState = (page, state, ms) => until(state, async () => (await look(page)).state === state, ms).catch(async (e) => {
  throw new Error(`${e.message} いまは ${(await look(page)).log.join(' → ')}`);
});
/** 2人とも盤面が動いている */
const playing = (a, b, ms) =>
  until('2人とも動いている', async () => {
    const [p, q] = [await look(a), await look(b)];
    return p.state === 'connected' && q.state === 'connected' && p.ready && q.ready && !p.away && !q.away;
  }, ms);
/** 2人の確定盤面の照合値が、重なる範囲で全部同じ。比べた数を返す */
async function sameHashes(a, b, atLeast) {
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => t.hashes)));
  const map = new Map(x);
  const both = y.filter(([f]) => map.has(f));
  for (const [f, h] of both) assert.equal(map.get(f), h, `${f} フレーム目の照合値が違う`);
  assert.ok(both.length >= atLeast, `比べた数が少なすぎる: ${both.length} < ${atLeast}`);
  return both.length;
}
const clean = async (...pages) => {
  for (const p of pages) assert.deepEqual((await look(p)).errors, []);
};

// ---- 試験 ----

const all = [];
const test = (name, fn) => all.push({ name, fn });
let codes = 0x1000;
const newCode = () => (codes++).toString(16);
const fine = await launch(); // 何も指定しない、ふつうの起動

test('つながる・役が決まる・盤面がそろう・3人目は満員', async () => {
  const code = newCode();
  const a = await person(fine, 'a', code);
  await inState(a, 'waiting');
  const start = Date.now();
  const b = await person(fine, 'b', code);
  await inState(b, 'connected');
  const ms = Date.now() - start;
  await playing(a, b);
  const c = await person(fine, 'c', code);
  await inState(c, 'full');
  await sleep(10000);
  const [p, q] = [await look(a), await look(b)];
  assert.deepEqual([p.me, q.me, p.partner, q.partner, p.route], [0, 1, 'b', 'a', 'direct']);
  assert.equal(p.desyncs + q.desyncs, 0);
  const n = await sameHashes(a, b, 15);
  await a.evaluate(() => t.room.send({ hello: 'こんにちは' }));
  await until('room.send が届く', () => b.evaluate(() => t.got.length === 1 && t.got[0].hello === 'こんにちは'));
  await clean(a, b, c);
  return `ページを開いてから ${ms}ms でつながった。照合 ${n} 回一致、${p.frame} フレーム、往復 ${p.status.rtt}ms、遅延 ${p.status.delay}、止まった ${p.status.stalled} 回`;
});

test('どちらを読み込み直しても、同じ役で続きから戻る', async () => {
  const code = newCode();
  const a = await person(fine, 'a', code);
  await inState(a, 'waiting');
  const b = await person(fine, 'b', code);
  await playing(a, b);
  await sleep(4000);
  const out = [];
  for (const [who, other, me] of [[b, a, 1], [a, b, 0], [b, a, 1]]) {
    const before = (await look(other)).frame;
    const start = Date.now();
    await who.reload();
    await playing(a, b);
    out.push(Date.now() - start);
    const now = await look(who);
    assert.equal(now.me, me, '役が変わった');
    assert.ok(now.frame >= before - 30, `続きではない: ${before} → ${now.frame}`);
    assert.ok(now.live >= before - 30, '挨拶に盤面番号が入っていない');
    assert.ok((await look(other)).log.includes('lost/left'), '相方が消えたことに気づいていない');
    await sleep(2500);
    await sameHashes(a, b, 3);
  }
  // 2人同時
  const start = Date.now();
  await Promise.all([a.reload(), b.reload()]);
  await playing(a, b);
  out.push(Date.now() - start);
  assert.deepEqual([(await look(a)).me, (await look(b)).me], [0, 1]);
  await sleep(2500);
  const n = await sameHashes(a, b, 3);
  await clean(a, b);
  return `戻るまで ${out.join(' / ')}ms(最後は2人同時)。最後の照合 ${n} 回一致`;
});

test('わざとズレさせても、直って続く', async () => {
  const code = newCode();
  const [a, b] = [await person(fine, 'a', code), await person(fine, 'b', code)];
  await playing(a, b);
  await sleep(2000);
  const ms = await until('ズレに気づく', async () => {
    const [p, q] = [await look(a), await look(b)];
    // 予測中の盤面を壊しても、計算し直しで元に戻ってしまうことがある。気づくまで壊す
    if (!p.status.desyncs && !q.status.desyncs) await b.evaluate(() => t.breakWorld());
    return p.status.desyncs > 0 && q.status.desyncs > 0;
  });
  await playing(a, b);
  const from = (await look(a)).frame;
  await sleep(3000);
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate((f) => t.hashes.filter((h) => h[0] > f), from)));
  const map = new Map(x);
  const both = y.filter(([f]) => map.has(f));
  assert.ok(both.length >= 3 && both.every(([f, h]) => map.get(f) === h));
  const diff = await a.evaluate(() => t.desyncs[0]);
  assert.match(diff[0], /^\.men/);
  return `${ms}ms で気づいて直した。食い違いの場所: ${diff[0]}`;
});

test('待ち合わせのサーバーが落ちても遊び続けられ、戻れば読み込み直しもできる', async () => {
  const own = await startServers();
  const code = newCode();
  const [a, b] = [await person(fine, 'a', code, { signal: own.peer }), await person(fine, 'b', code, { signal: own.peer })];
  await playing(a, b);
  own.stop();
  await sleep(3000);
  const f = (await look(a)).frame;
  await sleep(1000);
  assert.ok((await look(a)).frame > f + 40);
  const back = await startServers({ port: Number(new URL(own.peer).port) });
  await b.reload();
  const ms = await playing(a, b, 40000);
  await sleep(2000);
  await sameHashes(a, b, 2);
  back.stop();
  return `読み込み直してから ${ms}ms で戻った`;
});

test('本命につながらなくても、予備の MQTT でつながる', async () => {
  const code = newCode();
  const o = { signal: DEAD, mqtt: servers.mqtt };
  const start = Date.now();
  const [a, b] = [await person(fine, 'a', code, o), await person(fine, 'b', code, o)];
  await playing(a, b, 20000);
  const ms = Date.now() - start;
  await sleep(2000);
  await sameHashes(a, b, 2);
  await b.reload();
  await playing(a, b, 20000);
  await sleep(2000);
  await sameHashes(a, b, 2);
  // 片方だけが本命につながらない組
  const code2 = newCode();
  const start2 = Date.now();
  const [c, d] = [await person(fine, 'c', code2, { mqtt: servers.mqtt }), await person(fine, 'd', code2, o)];
  await playing(c, d, 30000);
  return `2人とも予備: ${ms}ms、片方だけ予備: ${Date.now() - start2}ms`;
});

test('版が違えば、2人とも再読み込みを促される', async () => {
  const code = newCode();
  const [a, b] = [await person(fine, 'a', code, { build: '41' }), await person(fine, 'b', code, { build: '42' })];
  await inState(a, 'failed/build');
  await inState(b, 'failed/build');
  await sleep(2500);
  assert.equal((await look(a)).state, 'failed/build');
  return await a.evaluate(() => t.room.message);
});

test('タブを複製しても、元のタブの席を奪わない', async () => {
  const code = newCode();
  const a = await person(fine, 'a', code);
  await inState(a, 'waiting');
  await a.evaluate(() => t.room.memory && sessionStorage.length); // 記憶はもう書かれている
  const [copy] = await Promise.all([a.context().waitForEvent('page'), a.evaluate(() => void window.open(location.href))]);
  await copy.waitForFunction(() => window.t?.room.state === 'connected');
  await playing(a, copy);
  const tokens = await Promise.all([a, copy].map((p) => p.evaluate(() => JSON.parse(sessionStorage.getItem('michizure-room')).token)));
  assert.notEqual(tokens[0], tokens[1]);
  assert.deepEqual([(await look(a)).me, (await look(copy)).me], [0, 1]);
  return '複製は、別の人としてつながった';
});

test('タブを閉じて新しいタブで開き直しても、同じ人として戻る', async () => {
  const code = newCode();
  const [a, b] = [await person(fine, 'a', code), await person(fine, 'b', code)];
  await playing(a, b);
  const token = (p) => p.evaluate(() => JSON.parse(sessionStorage.getItem('michizure-room')).token);
  const [before, me] = [await token(b), (await look(b)).me];
  const out = [];
  let tab = b;
  for (const how of ['閉じた', '突然落ちた']) {
    const ctx = tab.context();
    const start = Date.now();
    if (how === '閉じた') await tab.close({ runBeforeUnload: true });
    else tab.goto('chrome://crash').catch(() => {}); // 後始末をする間もなく消える
    await inState(a, 'lost/left');
    out.push(`${how}のに気づくまで ${Date.now() - start}ms`);
    tab = await ctx.newPage();
    await tab.goto(b.url());
    await playing(a, tab);
    assert.deepEqual([await token(tab), (await look(tab)).me], [before, me]);
  }
  return out.join('、');
});

test('手動: コードを貼り合うだけでつながる。返事を貼るまで45秒かかってもよい', async () => {
  const [a, b] = [await person(fine, 'a', '', { signal: DEAD }), await person(fine, 'b', '', { signal: DEAD })];
  const invite = await a.evaluate(() => t.room.invite());
  const reply = await b.evaluate((s) => t.room.reply(`これ貼って → ${s}\nよろしく`), invite);
  const trouble = (p, s) => p.evaluate((s) => t.room.finish(s).then(() => '', (e) => e.message), s);
  assert.match(await trouble(a, invite), /これは招待コードです/);
  assert.match(await trouble(a, reply.slice(0, -3)), /読めません/);
  const older = await a.evaluate(() => t.room.invite()); // 作り直すと、前の招待への返事は使えない
  assert.match(await trouble(a, reply), /前の招待コード/);
  assert.notEqual(older, invite);
  const reply2 = await b.evaluate((s) => t.room.reply(s), older);
  await sleep(45000);
  const start = Date.now();
  await a.evaluate((s) => t.room.finish(s), reply2);
  await playing(a, b);
  const ms = Date.now() - start;
  assert.deepEqual([(await look(a)).me, (await look(b)).me], [0, 1]);
  await sleep(2000);
  await sameHashes(a, b, 2);
  await clean(a, b);
  return `招待 ${invite.length} 文字、返事 ${reply.length} 文字。貼ってから ${ms}ms でつながった`;
});

test('悪い回線: 片道40〜65ms・5%欠落でも、全部そろう', async () => {
  const line = new BadLine();
  Object.assign(line, { delay: 40, jitter: 25, loss: 0.05 });
  const open = await launch(['--disable-features=WebRtcHideLocalIpsWithMdns']); // 中継に差し替えるため、IP を隠させない
  const code = newCode();
  const [a, b] = [await person(open, 'a', code, { line }), await person(open, 'b', code, { line })];
  await playing(a, b, 20000);
  await sleep(20000);
  const [p, q] = [await look(a), await look(b)];
  assert.equal(p.desyncs + q.desyncs, 0);
  const n = await sameHashes(a, b, 30);
  await clean(a, b);
  await line.close();
  return `照合 ${n} 回一致、往復 ${p.status.rtt}ms(getStats は ${p.linkRtt}ms)、遅延 ${p.status.delay}、計算し直し ${(p.totals.redone / p.frame).toFixed(1)}/フレーム、止まった ${p.status.stalled}+${q.status.stalled} 回(${p.frame} フレーム中)、UDP ${line.passed} 個中 ${line.dropped} 個欠落`;
});

test('悪い回線: 断線から戻る。IP が変わっても、つなぎ直して続きから', async () => {
  const line = new BadLine();
  line.delay = 15;
  const open = await launch(['--disable-features=WebRtcHideLocalIpsWithMdns']);
  const code = newCode();
  const [a, b] = [await person(open, 'a', code, { line }), await person(open, 'b', code, { line })];
  await playing(a, b);
  await sleep(2000);
  const out = [];
  for (const [what, down, moved] of [['1.5秒', 1500, false], ['8秒', 8000, false], ['IP変更', 0, true]]) {
    const f = (await look(a)).frame;
    line.cut = true;
    if (moved) line.moveAway();
    const cutAt = Date.now();
    if (down >= 5000 || moved) {
      await inState(a, 'lost/net', 12000);
      out.push(`気づくまで ${Date.now() - cutAt}ms`);
    }
    await sleep(Math.max(0, down - (Date.now() - cutAt)));
    line.cut = false;
    const ms = await playing(a, b, 30000);
    const back = (await look(a)).frame;
    assert.ok(back >= f && back < f + 120, `続きではない: ${f} → ${back}`);
    out.push(`${what} → ${ms}ms で復帰`);
    await sleep(2500);
    await sameHashes(a, b, 3);
  }
  const [p, q] = [await look(a), await look(b)];
  assert.equal(p.desyncs + q.desyncs, 0);
  await clean(a, b);
  await line.close();
  return out.join('、');
});

// ---- 実行 ----

const want = process.argv[2] ?? '';
let bad = 0;
for (const { name, fn } of all) {
  if (!name.includes(want)) continue;
  const start = Date.now();
  try {
    const note = await fn();
    console.log(`ok   ${name}(${((Date.now() - start) / 1000).toFixed(1)}秒)${note ? '\n     ' + note : ''}`);
  } catch (e) {
    bad++;
    console.log(`NG   ${name}\n     ${e.stack}`);
  }
  for (const c of opened.splice(0)) await c.close();
}
for (const b of browsers) await b.close();
servers.stop();
web.close();
console.log(bad ? `${bad} 件が失敗` : '全部通った');
process.exit(bad ? 1 : 0);
