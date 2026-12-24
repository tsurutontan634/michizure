// 縁日「ふたり射的」。盤面は shateki/core.ts、手つきは shateki/hand.ts、絵は shateki/look.ts(屋台 stall.ts・景品 goods.ts)、音は shateki/sound.ts
import type { ModeResult } from '../core/types.ts';
import { registerMini } from './reg.ts';
import { mode } from './shateki/core.ts';
import type { State } from './shateki/core.ts';
import { GOOD, hand } from './shateki/hand.ts';
import { draw, icon, onFx } from './shateki/look.ts';

type Award = { who: 0 | 1; name: string; why: string };
function awards(r: ModeResult): Award[] {
  const out: Award[] = [];
  const n = [0, 0];
  const add = (who: 0 | 1, name: string, why: string): void => {
    if (n[who]++ < 2) out.push({ who, name, why });
  };
  const S = r.stats;
  /** その数が多い方の人へ */
  const top = (k: string, min: number, name: string, why: (m: number) => string): void => {
    const [a, b] = S[k];
    if (a !== b && Math.max(a, b) >= min) add(a > b ? 0 : 1, name, why(Math.max(a, b)));
  };
  top('oyaji', 1, 'おやじの天敵', (m) => `店のおやじに${m}発。わざとではない(本人談)`);
  top('saifu', 1, '家計の敵', (m) => `財布を${m}回撃ちぬいた`);
  top('kitsune', 1, '狐つき', (m) => `金の狐を${m}匹。運だけは本物`);
  top('hiji', 3, 'ひじの人', (m) => `ひじ打ち${m}回。銃より当たる`);
  top('hazure', 5, '見切り発射', (m) => `合う前に撃って、はずれ${m}発`);
  top('iki', 12, '行き過ぎ名人', (m) => `行っては戻ること${m}回`);
  top('nuke', 4, 'せっかち指', (m) => `弾が無いのに引き金${m}回`);
  top('uchi', 8, '撃ちたがり', (m) => `先に引き金を引いたのは${m}回`);
  if (S.seno[0] >= 22) for (const w of [0, 1] as const) add(w, '息ぴったり', `せーの撃ち${S.seno[0]}発`);
  for (const w of [0, 1] as const) if (!n[w]) add(w, '無口な相棒', '目立たず騒がず、最後まで銃を支えた');
  return out;
}

const pro = hand(GOOD);
const mems: [any, any] = [{}, {}];
const seeds = [1, 2];
let seen = -1;
registerMini({
  id: 'shateki',
  name: 'ふたり射的',
  title: '右、右、行き過ぎ!',
  kind: 'coop',
  how: ['1丁の銃を、1人は横だけ、1人は縦だけ動かす。', '2人いっしょに撃つと、大きな弾。重い景品も一発'],
  keys: [],
  roles: [
    { name: '横の役', keys: [['←→', '横にねらう'], ['A', '撃つ(どちらが押しても出る)'], ['C', 'ひじ打ち(照準が飛ぶ)']] },
    { name: '縦の役', keys: [['↑↓', '縦にねらう'], ['A', '撃つ(どちらが押しても出る)'], ['C', 'ひじ打ち(照準が飛ぶ)']] },
  ],
  unit: '点',
  demo: {
    sec: 11,
    from(s: State) {
      // だるまと招き猫が並ぶ棚から見せる
      s.el = 15 * 60 + 1;
    },
    play(s: State, who, f) {
      if (f < seen || f === 0) {
        mems[0] = {};
        mems[1] = {};
        seeds[0] = 11;
        seeds[1] = 12;
      }
      seen = f;
      const rnd = (): number => ((seeds[who] = (Math.imul(seeds[who], 1103515245) + 12345) >>> 0) / 4294967296);
      return pro(s, who, f, mems[who], rnd);
    },
  },
  icon,
  awards,
  mode: { ...mode, draw, onFx, music: (s: State) => (s.ph === 'end' ? null : 'mini_fast') },
});
