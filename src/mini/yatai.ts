// 縁日「てんてこ屋台」。盤面は yatai/core.ts、絵は yatai/look.ts と goods.ts、音は yatai/sound.ts
import type { ModeResult } from '../core/types.ts';
import { registerMini } from './reg.ts';
import { think } from './yatai/auto.ts';
import { mode } from './yatai/core.ts';
import type { State } from './yatai/core.ts';
import { draw, icon } from './yatai/look.ts';
import { onFx } from './yatai/sound.ts';

type Award = { who: 0 | 1; name: string; why: string };
function awards(r: ModeResult): Award[] {
  const out: Award[] = [];
  const n = [0, 0];
  const add = (who: 0 | 1, name: string, why: string): void => {
    if (n[who]++ < 2) out.push({ who, name, why });
  };
  const S = r.stats;
  const top = (k: string, min: number, name: string, why: (m: number) => string): void => {
    const [a, b] = S[k];
    if (a !== b && Math.max(a, b) >= min) add(a > b ? 0 : 1, name, why(Math.max(a, b)));
  };
  top('kaji', 1, '火の用心', (m) => `屋台を${m}回燃やした`);
  top('koge', 2, '炭火職人', (m) => `炭にした舟、${m}つ`);
  top('tai', 2, '営業妨害', (m) => `相方に体当たり${m}回`);
  top('atama', 2, '頭上注意', (m) => `相方の頭に${m}回ぶつけた`);
  top('chigai', 1, '聞きまちがい', (m) => `ちがう品を${m}回出した`);
  top('otoshi', 2, '床にごちそう', (m) => `${m}回落とした`);
  top('keshi', 1, '町火消し', (m) => `${m}回も水をかけた`);
  top('gari', 24, '削りの鬼', (m) => `ガリガリ${m}回。腕がぱんぱん`);
  top('dashi', 4, '看板役者', (m) => `お客に出したの、ほぼ自分(${m}皿)`);
  top('nage', 5, '投げ渡しの達人', (m) => `${m}回投げて、受け取らせた`);
  top('watashi', 6, '台の番人', (m) => `まん中の台に${m}回置いた`);
  return out;
}
const SHOW = { think: 5, look: 1, toss: 0.6, slip: 0, ahead: 1 };
/** 見本の2人が覚えておくこと。盤面ごと */
const memo = new WeakMap<object, [any, any]>();

registerMini({
  id: 'yatai',
  name: 'てんてこ屋台',
  title: 'へい、お待ち!',
  kind: 'coop',
  how: ['客のほしい物を作って出す。作り方は上の絵', '道具は左右で別々。相方に投げて渡せ'],
  keys: [['←→↑↓', '歩く'], ['A', '取る・置く・削る'], ['B', '投げて渡す'], ['C', '体当たり']],
  unit: '点',
  demo: {
    sec: 12,
    play(s: State, who, f) {
      const m = memo.get(s) ?? [{}, {}];
      memo.set(s, m);
      return think(s, who, f, m[who], () => 0.4, SHOW);
    },
  },
  icon,
  awards,
  mode: { ...mode, draw, onFx, music: () => 'mini_fast' },
});
