// 自動操作でステージを確かめる。
//   node tools/stage.ts 1-2                 最後まで通す
//   node tools/stage.ts 1-2 --sec 3         区画3だけ(1から数える)
//   node tools/stage.ts 1-2 --sec 3 --view 20   20フレームごとに盤面を文字で出す
//   node tools/stage.ts 1-2 --map           地図全体と区画を表示
//   node tools/stage.ts 1-2 --human 10      反応の遅れ(最大10フレーム)を混ぜて20回試し、成功率を出す
//   node tools/stage.ts --all [--ch 2]      全部。区画ごとの秒数も出す
import '../src/levels/all.ts';
import { SOLVES } from '../src/levels/solve/all.ts';
import { asciiView } from '../src/plat/ascii.ts';
import { allStages, getLevel } from '../src/plat/level.ts';
import { runSolve } from '../src/plat/run.ts';
import { initPlat } from '../src/plat/step.ts';

const arg = process.argv.slice(2);
const has = (n: string) => arg.includes(n);
const val = (n: string, d: number) => (has(n) ? Number(arg[arg.indexOf(n) + 1]) : d);
const id = arg.find((a) => !a.startsWith('--') && !/^\d+$/.test(a)) ?? '';

/** 盤面に、送れない値(undefined NaN 関数など)が混ざっていないか */
export function badValue(v: unknown, path = ''): string {
  if (v === undefined) return `${path} が undefined`;
  if (typeof v === 'number') return Number.isFinite(v) ? '' : `${path} が ${v}`;
  if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') return `${path} が ${typeof v}`;
  if (v === null || typeof v !== 'object') return '';
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      const r = badValue(v[i], `${path}[${i}]`);
      if (r) return r;
    }
    return '';
  }
  const p = Object.getPrototypeOf(v);
  if (p !== Object.prototype && p !== null) return `${path} がただのオブジェクトではない`;
  for (const k in v as any) {
    const r = badValue((v as any)[k], `${path}.${k}`);
    if (r) return r;
  }
  return '';
}

if (has('--all')) {
  let bad = 0;
  const ch = val('--ch', -1);
  for (const d of allStages()) {
    if (d.hub || d.ch < 0 || (ch >= 0 && d.ch !== ch)) continue;
    const sv = SOLVES[d.id];
    if (!sv) {
      console.log(`✗ ${d.id} ${d.name}: 自動操作がない`);
      bad++;
      continue;
    }
    let why = '';
    const r = runSolve(d.id, sv, {
      onFrame: (s, f) => {
        if (f % 97 === 0 && !why) why = badValue(s);
      },
    });
    const ok = r.ok && !why;
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${d.id} ${d.name}  ${(r.frames / 60).toFixed(1)}秒 [${r.secFrames.map((f) => (f / 60).toFixed(0)).join(' ')}] ${why || r.why}`);
  }
  console.log(bad ? `${bad} 件の失敗` : '全部クリアできた');
  process.exit(bad ? 1 : 0);
} else if (!id) {
  console.log(allStages().map((d) => `${d.id} ${d.name} 区画${d.sections.length}`).join('\n'));
} else if (has('--map')) {
  const lv = getLevel(id);
  const s = initPlat(id, 1);
  console.log(asciiView(s, { full: true }));
  lv.secs.forEach((q) => console.log(`区画${q.i + 1}: 左上(${q.x / 32},${q.y / 32}) 大きさ ${q.w / 32}x${q.h / 32} 縁 ${JSON.stringify(q.rules)} ${q.hint}`));
} else {
  const sv = SOLVES[id];
  if (!sv) {
    console.log(`${id} の自動操作がない`);
    process.exit(1);
  }
  const sec = val('--sec', 0);
  const view = val('--view', 0);
  const human = val('--human', 0);
  if (human) {
    const lv = getLevel(id);
    const n = val('--tries', 20);
    lv.secs.forEach((q) => {
      if (sec && q.i !== sec - 1) return;
      let ok = 0;
      const whys: Record<string, number> = {};
      for (let k = 1; k <= n; k++) {
        const r = runSolve(id, sv, { from: q.i, only: true, jit: human, seed: k });
        if (r.ok) ok++;
        else {
          const w = r.why.replace(/ の \d+ フレーム目/, '').replace(/[\d.]+/g, '#');
          whys[w] = (whys[w] ?? 0) + 1;
        }
      }
      console.log(`区画${q.i + 1}: ${ok}/${n} 成功  ${Object.entries(whys).map(([w, c]) => `${c}回 ${w}`).join(' / ')}`);
    });
    process.exit(0);
  }
  const r = runSolve(id, sv, {
    from: sec ? sec - 1 : 0,
    only: !!sec,
    onFrame: (s, f) => {
      if (view && f % view === 0) console.log(asciiView(s, { w: val('--w', 48), h: val('--h', 16) }) + '\n');
    },
  });
  if (!r.ok) console.log(asciiView(r.s, { w: val('--w', 60), h: val('--h', 20) }));
  console.log(`${r.ok ? '✓ クリア' : '✗ 失敗: ' + r.why}  ${(r.frames / 60).toFixed(1)}秒 [${r.secFrames.map((f) => (f / 60).toFixed(1)).join(' ')}] 具 ${r.s.gu.toString(2)}`);
  const bv = badValue(r.s);
  if (bv) console.log('盤面に送れない値: ' + bv);
  process.exit(r.ok && !bv ? 0 : 1);
}
