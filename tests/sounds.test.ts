// 書いた音の名前が、本当にある音かの試験。間違えても遊べてしまい、気づきにくいので
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SFX } from '../src/audio/names.ts';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith('.ts') ? [join(dir, f.name)] : []));

test('鳴らしている音は、どれも用意してある', () => {
  const src = files('src').map((f) => [f, readFileSync(f, 'utf8')] as const);
  const known = new Set<string>(Object.keys(SFX));
  // 章やミニゲームごとに足した音
  // 書き方は4通り: registerSfx('名前') / 別名 S('名前') / 頭を付ける別名 S('名前') → 'robo_名前' / 番号つきのくり返し
  const heads: string[] = [];
  for (const [, t] of src) {
    const alias = t.match(/const (\w+) = .*?registerSfx(?:;|\((?:'(\w+)' \+)?)/);
    for (const m of t.matchAll(/registerSfx\('(\w+)'( \+)?/g)) m[2] ? heads.push(m[1]) : known.add(m[1]);
    for (const m of t.matchAll(/registerSfx\(`(\w+)\$/g)) heads.push(m[1]);
    if (alias) for (const m of t.matchAll(new RegExp(`\\b${alias[1]}\\('(\\w+)'`, 'g'))) known.add((alias[2] ?? '') + m[1]);
  }
  const loop = (n: string): boolean => heads.some((h) => n.startsWith(h) && /^\d/.test(n.slice(h.length)));
  assert.ok(known.size > 100, `音の名前が ${known.size} 個しか見つからない`);
  const bad = src.flatMap(([f, t]) => [...t.matchAll(/\b(?:play|sfx)\('([a-z_0-9]+)'\s*[,)]/g)].filter((m) => !known.has(m[1]) && !loop(m[1])).map((m) => `${f}: ${m[1]}`));
  assert.deepEqual(bad, []);
});
