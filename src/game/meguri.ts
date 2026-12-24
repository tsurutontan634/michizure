// 縁日めぐり: おまかせの屋台4軒を、続けて回る。最後は必ず対決で締めて、合わせたメダルと勝ち負けを出す
import { rndInt } from '../core/state.ts';
import { MINIS } from '../mini/index.ts';
import { go, stick } from './director.ts';
import { betterScore } from './world.ts';
import type { Fes, MiniRec, ResultScene, World } from './world.ts';

/** 回る屋台の数 */
export const FES_N = 4;
/** 記録の置き場(prog.minis の鍵) */
export const FES_ID = 'meguri';
/** 合わせたメダルの点(1軒3点)が、これ以上なら 金・銀・銅 */
const RANK = [10, 7, 4];

/** 次に入る屋台。もう無ければ null */
export const fesNext = (f: Fes): string | null => f.list[f.got.length] ?? null;

export function startFes(w: World): void {
  // 遊んだ回数の少ない屋台を選びやすく
  const pick = (kind: 'coop' | 'vs', n: number): string[] =>
    MINIS.filter((d) => d.kind === kind)
      .map((d) => ({ id: d.id, n: Math.min(6, w.prog.minis[d.id]?.n ?? 0) * 2 + rndInt(w, 7) }))
      .sort((a, b) => a.n - b.n || (a.id < b.id ? -1 : 1))
      .slice(0, n)
      .map((q) => q.id);
  const vs = pick('vs', 1 + rndInt(w, 2));
  const co = pick('coop', FES_N - vs.length);
  // 協力から始めて、対決で終わる。対決が2つなら、もう1つは2軒目
  const list = [co[0], ...(vs[1] ? [vs[1]] : []), ...co.slice(1), vs[0]].filter(Boolean);
  w.fes = { list, got: [] };
  go(w, { t: 'mini', id: list[0] });
}

/** 締めくくりの結果。記録は、合わせたメダルの点 */
export function fesResult(w: World): ResultScene {
  const f = w.fes ?? { list: [], got: [] };
  const wins: [number, number] = [0, 0];
  let pt = 0;
  for (const g of f.got) {
    pt += g.medal;
    if (g.winner >= 0) wins[g.winner as 0 | 1]++;
  }
  const medal = RANK.filter((n) => pt >= n).length;
  const winner = wins[0] > wins[1] ? 0 : wins[1] > wins[0] ? 1 : -1;
  const old = w.prog.minis[FES_ID];
  const rec: MiniRec = old ? { ...old, wins: [old.wins[0], old.wins[1]] } : { best: -1, low: 0, medal: 0, n: 0, wins: [0, 0] };
  const best = betterScore(rec, pt);
  if (best) rec.best = pt;
  const gain = Math.max(0, medal - rec.medal);
  rec.medal += gain;
  rec.n++;
  if (winner >= 0) rec.wins[winner as 0 | 1]++;
  w.prog.minis[FES_ID] = rec;
  w.progN++;
  stick(w, winner >= 0 ? ((1 - winner) as 0 | 1) : -1, 2);
  return {
    t: 'result', kind: 'fes', id: FES_ID, k: 0, medal, best: best ? 1 : 0, time: 0, deaths: 0, score: pt, winner, gu: gain, guMax: f.list.length * 3, blame: wins,
    fes: { list: [...f.list], got: f.got.map((g) => ({ ...g })) },
    awards: winner !== -1
      ? [{ who: winner, name: '本日の旦那', why: `対決で${wins[winner]}勝` }, { who: (1 - winner) as 0 | 1, name: '本日の荷物持ち', why: '負けた分だけ、持て' }]
      : ([0, 1] as const).map((who) => ({ who, name: '看板コンビ', why: wins[0] ? `${wins[0]}勝${wins[0]}敗。決着つかず` : '勝ち負けなし。珍しい' })),
    at: [0, 0], ready: [0, 0],
  };
}
