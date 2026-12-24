// 2-3① 高い柱: 頭の上の合図のとおりにしか押さない2人が、人の反応の遅れを入れても、相方を引き上げて越えられること
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/levels/all.ts';
import { makePad } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { SOLVES } from '../src/levels/solve/all.ts';
import { getLevel } from '../src/plat/level.ts';
import { tsurubeCues } from '../src/plat/look/rope.ts';
import { runSolve } from '../src/plat/run.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';

const log = runSolve('2-3', SOLVES['2-3'], { from: 0, only: true }).log;
/** 1人が木にぶら下がり、もう1人が柱の上に立った所から、合図だけで動く。react は、合図が出てから手が動くまで */
function pillar(react: number): string {
  const s = initPlat('2-3', 1);
  const q = getLevel('2-3').secs[0];
  let p = [0, 0];
  const step = (w: number[]): void => {
    stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
    p = w;
  };
  const col = (i: number): number => (s.h[i].x + 13 - q.x) / 32;
  const ready = (): number => [0, 1].find((i) => s.h[i].grab === 1 && !s.h[i].on && s.h[1 - i].on > 0 && s.h[1 - i].y < s.h[i].y - 60 && col(1 - i) > 19) ?? -1;
  let f = 0;
  while (ready() < 0) {
    if (f >= log.length) return '柱の上に立つ所まで行けない';
    step([...log[f++]]);
  }
  const low = ready();
  const since: Record<string, number> = {};
  const said = new Set<string>();
  let hold = true; // 下の人は、もうつかまっている
  for (let n = 0; n < 900; n++) {
    const w = [0, 0];
    const now = new Set(tsurubeCues(s).map((c) => `${c.i}${c.n}${c.n === 'B' && c.go ? '離' : ''}`));
    for (const k of Object.keys(since)) if (!now.has(k)) delete since[k];
    for (const k of now) {
      said.add(k.slice(1));
      since[k] = (since[k] ?? 0) + 1;
      if (since[k] <= react) continue;
      const i = Number(k[0]);
      if (k.endsWith('離')) hold = false;
      else if (k[1] === '→') w[i] |= BTN.RIGHT;
      else if (k[1] === '↓') w[i] |= BTN.DOWN;
    }
    if (hold) w[low] |= BTN.B;
    step(w);
    if (s.dead) return `やられた(${s.dead.why})`;
    if (!hold && [0, 1].every((i) => s.h[i].on > 0 && col(i) > 21)) return [...said].join('');
  }
  return `越えられない 列${[0, 1].map((i) => col(i).toFixed(1))} 出た合図 ${[...said]}`;
}
test('2-3① 高い柱: 飛び降りて、↓で重くなり、相方が離す。合図のとおりに動けば、遅れても越えられる', () => {
  for (const r of [12, 24, 40]) assert.equal(pillar(r), '→B↓B離', `反応${r}`);
});
