// 題名の「見本」に流す名場面を録る。ステージや縁の力を直して tests/reel.test.ts が落ちたら、これを動かし直す。
//   node tools/reel.ts           自動操作を動かして入力を録り、src/game/reel.data.ts を書き出す
//   node tools/reel.ts --list    書き出さずに、場面ごとの長さと、そのとき起きた出来事だけを見る
//   画面で見るには npm run dev で題名の「見本を見る」
import '../src/levels/all.ts';
import { writeFileSync } from 'node:fs';
import { ReelPlay, packWords } from '../src/game/reel.ts';
import type { ReelShot, StageShot } from '../src/game/reel.ts';
import { BTN } from '../src/core/types.ts';
import { script } from '../src/game/siori/kit.ts';
import { SOLVES } from '../src/levels/solve/all.ts';
import { miniOf } from '../src/mini/index.ts';
import { runSolve } from '../src/plat/run.ts';

/**
 * 場面の書き方。id=ステージ sec=区画(1から) from〜to=映すフレーム(区画の始まりから。60で1秒)
 *   say   字幕。途中で替えるなら [[フレーム, 言葉], …]
 *   hit   映っている間に起きるはずの出来事(fx の名前)。ここが起きなくなったら試験が落ちる
 *   edit  自動操作の途中から台本に替える。[フレーム, ミチの操作, ヅレの操作](書き方は src/game/siori/kit.ts の先頭)
 *   縁日は mini と first(先の役の人)。from〜to は MiniDef.demo の始まりから
 */
interface Take extends Omit<StageShot, 'log' | 'say' | 'sec'> {
  sec: number;
  say: string | [number, string][];
  edit?: [number, string, string];
  /** この人の、このフレームから先の、このボタンを離したままにする */
  drop?: [who: 0 | 1, from: number, bits: number];
}
interface Fair {
  y?: number;
  mini: string;
  first: 0 | 1;
  from: number;
  to: number;
  say: string | [number, string][];
}
const TAKES: (Take | Fair)[] = [
  { id: '2-1', sec: 5, from: 50, to: 428, die: 1, drop: [1, 230, BTN.A], say: [[0, '2人は、1本の縄でつながっている'], [348, '1人落ちると、道連れ!']], hit: ['die', 'michizure'], zoom: 1.4 },
  { id: '1-2', sec: 3, from: 205, to: 560, say: '下の人が跳ぶと、上の人の床が消える', hit: ['flip'], zoom: 1.2 },
  { id: '4-3', sec: 4, from: 20, to: 330, say: '相方を転がして、ストライク', hit: ['sz_strike'], zoom: 1.25 },
  { mini: 'mochi', first: 0, from: 30, to: 390, say: '縁日には、2人で遊ぶミニゲーム', y: 100 },
  { id: '3-1', sec: 1, from: 85, to: 470, say: '同じ場所なのに、見えている物が違う', hit: ['see_ita'], split: 1 },
  { id: '7-1', sec: 5, from: 30, to: 440, say: '爆弾を投げて渡して、食べさせる', hit: ['ni_uke', 'ni_paku', 'ni_daruma_boom'] },
  { id: '5-4', sec: 5, from: 30, to: 440, say: '磁石の2人。くっつくか、弾け飛ぶか', hit: ['mag_fire', 'mag_boing', 'mag_hanabi'], zoom: 1.35 },
  { mini: 'haori', first: 0, from: 30, to: 430, say: '二人羽織。食べる人には、手が無い' },
  { id: '6-5', sec: 3, from: 150, to: 540, say: '重力が逆の2人が、くっついて飛ぶ', hit: ['sky_link', 'sky_kick'], zoom: 1.3 },
  { id: '8-5', sec: 2, from: 40, to: 400, say: '猫の手は、穴を通して猫に返す', hit: ['po_open', 'po_nyaa'] },
  { id: '9-1', sec: 5, from: 110, to: 500, say: '1つの体を、足の人と腕の人で動かす', hit: ['robo_kowasu', 'robo_yen'], zoom: 1.35 },
  { id: '10-2', sec: 6, from: 100, to: 500, say: '引き合って、2人で空を渡る', hit: ['tako_haru'], zoom: 1.5 },
];

const list = process.argv.includes('--list');
const say = (s: Take['say']): [number, string][] => (typeof s === 'string' ? [[0, s]] : s);
const out: ReelShot[] = [];
let bad = 0;
let sec = 0;
for (const t of TAKES) {
  sec += (t.to - t.from) / 60;
  if ('mini' in t) {
    if (!miniOf(t.mini)?.demo) throw new Error(`縁日の ${t.mini} に、見本(demo)が無い`);
    out.push({ ...t, say: say(t.say) });
    console.log(`○ ${t.mini} ${((t.to - t.from) / 60).toFixed(1)}秒`);
    continue;
  }
  const { edit, drop, ...d } = t;
  let log = runSolve(t.id, SOLVES[t.id], { from: t.sec - 1, only: true }).log.map((w): [number, number] => [...w]);
  if (drop) for (let f = drop[1]; f < log.length; f++) log[f][drop[0]] &= ~drop[2];
  if (edit) {
    const [m, z] = [script(edit[1]), script(edit[2])];
    log = log.slice(0, edit[0]);
    for (let i = 0; i < Math.max(m.length, z.length); i++) log.push([m[i]?.w ?? 0, z[i]?.w ?? 0]);
  }
  log = log.slice(0, t.to);
  const shot: StageShot = { ...d, sec: t.sec - 1, say: say(t.say), log: [0, 1].map((i) => packWords(log.map((w) => w[i]))).join('|') };
  out.push(shot);
  const p = new ReelPlay(shot);
  const seen: string[] = [];
  while (p.f < t.to) {
    p.step((n) => p.f >= t.from && !seen.includes(`${n}@`) && !/^(step|land|jump)$/.test(n) && seen.push(`${n}@${p.f}`));
    if (p.s.dead && !t.die) {
      bad++;
      console.log(`× ${t.id} 区画${t.sec}: ${p.f} フレーム目にやられた(${p.s.dead.why})`);
      break;
    }
  }
  const miss = t.hit.filter((n) => !seen.some((q) => q.startsWith(`${n}@`)));
  if (miss.length) bad++;
  console.log(`${miss.length ? `× (${miss} が起きない)` : '○'} ${t.id} 区画${t.sec} ${((t.to - t.from) / 60).toFixed(1)}秒 前置き${(t.from / 60).toFixed(1)}秒 入力${shot.log.length}字${list ? `\n    ${seen.join(' ')}` : ''}`);
}
const src = `// tools/reel.ts が書き出した物。手で直さず、場面はそちらで直して「node tools/reel.ts」で作り直す
import type { ReelShot } from './reel.ts';

export const REEL: ReelShot[] = [
${out.map((d) => `  ${JSON.stringify(d)},`).join('\n')}
];
`;
console.log(`${out.length}場面 合わせて${sec.toFixed(1)}秒 ${(src.length / 1024).toFixed(1)}KB`);
if (bad) process.exitCode = 1;
else if (!list) writeFileSync(new URL('../src/game/reel.data.ts', import.meta.url), src);
