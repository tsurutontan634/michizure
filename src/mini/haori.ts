// 縁日「二人羽織 替え玉ラーメン」。盤面は haori/core.ts、絵と音は haori/look.ts と haori/draw.ts
import { BTN } from '../core/types.ts';
import type { ModeResult } from '../core/types.ts';
import { registerMini } from './reg.ts';
import { COOL, mode } from './haori/core.ts';
import type { State } from './haori/core.ts';
import { draw, icon, onFx } from './haori/look.ts';

type Award = { who: 0 | 1; name: string; why: string };
function awards(r: ModeResult): Award[] {
  const out: Award[] = [];
  const n = [0, 0];
  const S = r.stats;
  const add = (who: number, name: string, why: string): void => {
    if (n[who]++ < 2) out.push({ who: who as 0 | 1, name, why });
  };
  const top = (k: string, min: number, name: string, why: (m: number) => string): void => {
    const [a, b] = S[k];
    if (Math.max(a, b) >= min && a !== b) add(a > b ? 0 : 1, name, why(Math.max(a, b)));
  };
  top('bite', 1, '人食い', (m) => `相方の指をかむこと${m}回`);
  top('choke', 1, '鬼のおかわり', (m) => `止めずに注いで、${m}回噴かせた`);
  top('stain', 2, '顔面盛りつけ師', (m) => `相方の顔に${m}つ盛った`);
  top('hot', 1, '猫舌', (m) => `熱いまま${m}回食いついた`);
  top('lid', 1, 'まぶたになると', (m) => `目のまえが${m}回まっくら`);
  top('tick', 2, 'いたずら指', (m) => `食事中に${m}回くすぐった`);
  top('air', 5, '空気の達人', (m) => `何もない所を${m}回つまんだ`);
  top('snap', 1, '麺切り職人', (m) => `すすっている途中で${m}回切った`);
  top('drop', 2, 'お残し名人', (m) => `${m}つ落とした`);
  for (const i of [0, 1]) if (!n[i]) S.kuchi[i] ? add(i, '食いしんぼう', `大きな口で${S.kuchi[i]}口たいらげた`) : add(i, '腹ぺこ', '一口もありつけなかった');
  return out;
}

registerMini({
  id: 'haori',
  tell: true,
  name: '二人羽織',
  title: '替え玉ラーメン',
  kind: 'coop',
  how: ['顔の人には見えるが、手が使えない。', '手の人には何も見えない。声で口まで運べ!'],
  keys: [],
  roles: [
    { name: '顔', keys: [['←→↑↓', '顔を動かす'], ['A', '口をあける(長押し)'], ['B', 'ふーふー冷ます']] },
    { name: '手', keys: [['←→↑↓', '手を動かす'], ['B', 'つまむ(長押し)'], ['C', 'こちょこちょ']] },
  ],
  unit: '点',
  demo: {
    sec: 13,
    play(s: State, who) {
      if (s.ph !== 'eat') return 0;
      const { h, m } = s;
      const has = h.hold >= 0;
      if (who === s.face) {
        if (s.sl.on) return BTN.A;
        if (has && h.temp > COOL - 2) return h.y > 3 ? BTN.B : 0;
        return has && h.y > 4 ? BTN.A : 0;
      }
      const it = s.items[s.order[Math.min(s.at, 5)]];
      const tx = has ? m.x : it.x;
      const ty = has ? (h.temp > COOL ? m.y - 1.9 : m.y - 0.1) : it.y;
      const w = has ? BTN.B : 0;
      if (s.sl.on || m.chew > 14) return w;
      const dx = tx - h.x - h.vx * 5;
      const dy = ty - h.y - h.vy * 5;
      if (Math.abs(dx) < 0.18 && Math.abs(dy) < 0.18) return has ? w : BTN.B;
      // つまむ前は横から、つまんだら上から
      return w | (dx > 0.15 ? BTN.RIGHT : dx < -0.15 ? BTN.LEFT : 0) | (Math.abs(dx) < (has ? 9 : 1.5) ? (dy > 0.15 ? BTN.UP : dy < -0.15 ? BTN.DOWN : 0) : 0);
    },
  },
  icon,
  awards,
  mode: { ...mode, draw, onFx, music: () => 'ennichi' },
});
