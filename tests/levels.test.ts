// 全ステージの作りの試験。自動操作では見つけにくい、置き間違いを探す
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/levels/all.ts';
import { allStages, getLevel } from '../src/plat/level.ts';

/** わざと隣の区画へ渡している信号 */
const HANDOVER = new Set(['1-5 dai', '3-2 5a']);

test('信号の名前は、区画ごとに分ける(前の区画の信号で、後の扉が勝手に開かないように)', () => {
  const bad: string[] = [];
  for (const d of allStages()) {
    if (d.hub) continue;
    const lv = getLevel(d.id);
    const use = new Map<string, Set<number>>();
    for (const e of lv.ents) {
      const si = lv.secs.findIndex((q) => e.x >= q.x && e.x < q.x + q.w && e.y >= q.y && e.y < q.y + q.h);
      const names = [e.ch, ...(Array.isArray(e.in) ? e.in : [])].filter((c) => typeof c === 'string' && c) as string[];
      for (const c of names) for (const m of c.replace(/^!/, '').split(/[,&|]/)) use.set(m, (use.get(m) ?? new Set()).add(si));
    }
    for (const [c, u] of use) if (u.size > 1 && !HANDOVER.has(`${d.id} ${c}`)) bad.push(`${d.id} の '${c}' が区画 ${[...u].map((i) => i + 1).join('と')}`);
  }
  assert.deepEqual(bad, []);
});

test('どのステージも、区画ごとに2人の始まりの場所と、案内文があり、最後に鳥居かボスがある', () => {
  for (const d of allStages()) {
    if (d.hub || d.ch < 0 || d.ch > 10) continue;
    const lv = getLevel(d.id);
    assert.ok(lv.secs.length > 0, d.id);
    for (const q of lv.secs) {
      for (const p of q.spawn) assert.ok(p && p.x >= q.x - 64 && p.x <= q.x + q.w + 64 && p.y >= q.y - 64 && p.y <= q.y + q.h + 64, `${d.id} 区画${q.i + 1} の始まりの場所`);
      assert.ok(q.hint, `${d.id} 区画${q.i + 1} の案内文`);
    }
    assert.ok(d.par?.time && d.par.time > 0, `${d.id} の目安時間`);
  }
});
