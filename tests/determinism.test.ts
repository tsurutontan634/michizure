// 盤面の計算に、端末によって答えが変わる書き方が混ざっていないかの試験。
// 2台が同じ入力から同じ結果を出すことで同期しているので、1か所でもあると、2人の画面がだんだん食い違う
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BAD: [RegExp, string][] = [
  [/\bMath\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|pow|exp|expm1|log|log2|log10|log1p|hypot|cbrt|random)\b/, 'dmath.ts か rnd(s) を使う'],
  [/\bMath\b(?!\s*\.)/, 'Math をまとめて別名にしない(中身の検査ができなくなる)'],
  [/\bDate\b|\bperformance\b|\bsetTimeout\b|\brequestAnimationFrame\b/, '時計を見ない。フレーム数で数える'],
  [/\*\*\s*(?![23]\b)/, 'べき乗は端末で値が違うことがある。2乗と3乗のほかは掛け算で'],
  [/\b(window|document|localStorage|navigator)\b/, '画面や端末の状態を見ない'],
  [/\blocaleCompare\b|\btoLocale\w+/, '端末の言語で変わる'],
];
/** 計算だけを置く所。絵(look, view)と、自動操作(solve, bots)は入れない */
const DIRS = ['src/core', 'src/plat', 'src/plat/rules', 'src/plat/ents', 'src/levels'];
const SKIP = /\/(look|view|cam|reg|ascii|bot|run)\.ts$|\/solve\//;
const EXTRA = ['src/game/director.ts', 'src/game/tower.ts', 'src/game/ending.ts', 'src/game/minirun.ts', 'src/game/world.ts', 'src/game/chapters.ts'];

const list = (): string[] => {
  const o = EXTRA.filter((f) => existsSync(f));
  for (const d of DIRS) for (const f of readdirSync(d)) if (f.endsWith('.ts') && !SKIP.test(`${d}/${f}`)) o.push(join(d, f));
  for (const d of readdirSync('src/levels')) if (statSync(join('src/levels', d)).isDirectory() && d !== 'solve') for (const f of readdirSync(join('src/levels', d))) if (f.endsWith('.ts')) o.push(join('src/levels', d, f));
  // ミニゲームは、計算を sim / core / rule / course / beat に分けて置いている
  for (const d of ['src/mini', ...readdirSync('src/mini').map((q) => join('src/mini', q)).filter((q) => statSync(q).isDirectory() && !q.endsWith('bots'))])
    for (const f of readdirSync(d)) if (/^(sim|core|rule|course|beat)\.ts$/.test(f)) o.push(join(d, f));
  return o;
};
/** 注釈と文字列を空にする(行の数は変えない) */
const strip = (t: string): string =>
  t
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
    .replace(/`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, (m) => m.replace(/[^\n]/g, ''))
    .replace(/\/\/.*$/gm, '');

test('盤面の計算は、どの端末でも同じ答えになる書き方だけ', () => {
  const fs = list();
  assert.ok(fs.length > 80, `${fs.length} 個しか見ていない`);
  const bad: string[] = [];
  for (const f of fs)
    strip(readFileSync(f, 'utf8')).split('\n').forEach((l, i) => {
      for (const [re, why] of BAD) if (re.test(l)) bad.push(`${f}:${i + 1} ${l.trim().slice(0, 90)} … ${why}`);
    });
  assert.deepEqual(bad, []);
});
