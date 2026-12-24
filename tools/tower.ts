// 無限塔の検査。
//   node tools/tower.ts               部屋の型ごとに、階の決まりで出うる組み合わせ(反転・縄・目・きつさ)を20回ずつ通す
//   node tools/tower.ts kata --view 20 [--mir] [--over rope] [--q 1] [--seed 3]   1部屋だけ、文字で見る
//   node tools/tower.ts --climb 6 --parts 4    ふつうの塔を種6つ、4本目(40階)まで通す。巻き戻しのズレも見る
import './only.mjs';
import { clone, hashState } from '../src/core/state.ts';
import { makePad } from '../src/core/pad.ts';
import { asciiView } from '../src/plat/ascii.ts';
import { getLevel, registerStage } from '../src/plat/level.ts';
import { runSolve } from '../src/plat/run.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { ROOMS, bandOf, buildTower, floorsOf, towerId } from '../src/levels/ch11.ts';
import type { Floor } from '../src/levels/ch11.ts';
import { towerSolve } from '../src/levels/solve/ch11.ts';

const arg = process.argv.slice(2);
const has = (n: string) => arg.includes(n);
const val = (n: string, d: number) => (has(n) ? Number(arg[arg.indexOf(n) + 1]) : d);
const key = arg.find((a) => ROOMS.some((r) => r.key === a));

/** 1部屋だけの塔(下に踊り場、上に踊り場) */
function single(f: Omit<Floor, 'n'>, seed: number): { id: string; floors: Floor[] } {
  const floors = [{ ...f, n: 1 }];
  const id = `t-${f.key}-${f.mir}-${f.over}-${f.q}-${f.rise}-${seed}`;
  registerStage(buildTower(id, floors, seed));
  return { id, floors };
}
function one(f: Omit<Floor, 'n'>, seed: number, view = 0) {
  const { id, floors } = single(f, seed);
  return runSolve(id, towerSolve(id, floors, seed), {
    seed, maxFrames: 60 * 150,
    onFrame: view ? (s, n) => { if (n % view === 0) console.log(`f${n}\n${asciiView(s, { w: 32, h: 26 } as any)}`); } : undefined,
  });
}

if (key) {
  const f = { key, mir: (has('--mir') ? 1 : 0) as 0 | 1, over: (has('--over') ? arg[arg.indexOf('--over') + 1] : '') as Floor['over'], q: val('--q', 0), rise: val('--rise', 0) };
  const r = one(f, val('--seed', 1), val('--view', 0));
  if (has('--map')) console.log(getLevel(r.s.id).def.sections[0].map);
  console.log(key, r.ok ? `通った ${r.frames}f` : `だめ: ${r.why}`);
} else if (has('--climb')) {
  let bad = 0;
  for (let seed = 1; seed <= val('--climb', 3); seed++)
    for (let part = 0; part < val('--parts', 3); part++) {
      const id = towerId(seed, part);
      const fl = floorsOf(seed, part);
      const r = runSolve(id, towerSolve(id, undefined, seed), { seed, maxFrames: 60 * 60 * 8 });
      const at = r.ok ? '' : ` ${fl[r.s.sec]?.key}${fl[r.s.sec]?.mir ? '(反)' : ''}${fl[r.s.sec]?.over} ${r.why}`;
      let roll = '';
      if (r.ok) {
        // 送り直しと同じこと: 途中で複製した盤面でも、同じ入力なら同じ結果になるか
        const a = initPlat(id, seed);
        let b = initPlat(id, seed);
        let p: [number, number] = [0, 0];
        r.log.forEach((w, f) => {
          if (f % 97 === 0) b = clone(b);
          for (const s of [a, b]) stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
          p = w;
        });
        if (hashState(a) !== hashState(b)) roll = ' 巻き戻しでズレる';
      }
      if (!r.ok || roll) bad++;
      console.log(`種${seed} ${part * 10 + 1}〜${part * 10 + 10}階 ${r.ok ? `通った ${(r.frames / 60).toFixed(0)}秒` : 'だめ'}${at}${roll}`);
    }
  process.exitCode = bad ? 1 : 0;
} else {
  let bad = 0;
  for (const room of ROOMS) {
    const row: string[] = [];
    for (const [over, q] of [['', 0], ['', 1], ['rope', 0.5], ['rope', 1], ['see', 0.5], ['see', 1]] as [Floor['over'], number][]) {
      const used = [13, 28].some((n) => bandOf(n).pool.includes(room.key));
      if (over === 'rope' && !used && !has('--rope')) continue;
      if (over === 'see' && room.key === 'hashigo') continue;
      let ok = 0;
      let t = 0;
      const why: Record<string, number> = {};
      const N = val('--n', 20);
      for (let seed = 1; seed <= N; seed++) {
        const r = one({ key: room.key, mir: (seed & 1) as 0 | 1, over, q, rise: 0 }, seed);
        if (r.ok) {
          ok++;
          t += r.secFrames[0] ?? r.frames;
        } else why[r.why.slice(0, 40)] = (why[r.why.slice(0, 40)] ?? 0) + 1;
      }
      if (ok < N * 0.8) bad++;
      row.push(`${over || '素'}${q} ${ok}/${N} ${Math.round(t / Math.max(1, ok))}f${ok < N ? ` [${Object.entries(why).slice(0, 2).map(([a, n]) => `${a}×${n}`).join(' / ')}]` : ''}`);
    }
    console.log(`${room.name}  ${row.join('  |  ')}`);
  }
  process.exitCode = bad ? 1 : 0;
}
