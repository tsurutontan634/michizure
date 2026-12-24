// 縁日「おぼえ太鼓・次、なんだっけ」。節を覚えて返し、1つ足して、相方へ。盤面は oboe/rule.ts、絵と音は oboe/look.ts、舞台は oboe/scene.ts
import { BTN } from '../core/types.ts';
import type { ModeResult } from '../core/types.ts';
import { LAG_C } from './beat.ts';
import { registerMini } from './reg.ts';
import { draw, icon, onFx } from './oboe/look.ts';
import { CELL, FU, MEDAL, create, result, step } from './oboe/rule.ts';
import type { S } from './oboe/rule.ts';

type Award = { who: 0 | 1; name: string; why: string };
function awards(r: ModeResult): Award[] {
  const t = r.stats;
  const out: Award[] = [];
  for (const i of [0, 1] as const) {
    const notes = t.made[i] ? t.hard[i] / t.made[i] : 0;
    const c: [number, string, string][] = [
      [t.selfmiss[i] * 6, '自作自忘', `自分で作った節を、自分で${t.selfmiss[i]}回忘れた`],
      [t.miss[i] * 2.6, '鳥あたま', `三歩も歩かずに${t.miss[i]}回忘れた`],
      [t.miss[i] ? 0 : t.kept[i] / 4, '生き字引', `${t.kept[i]}節打って、ひとつも忘れず`],
      [t.help[i] * 2.4, '尻ぬぐい係', `相方が忘れた所から${t.help[i]}回引きついだ`],
      [t.mute[i] * 4, 'だんまり作曲家', `節を足す番に${t.mute[i]}回だまっていた`],
      [t.dup[i] * 3.5, '二番せんじ', `前と同じ節を${t.dup[i]}回出した`],
      [t.tease[i] * 0.9, '横からヨッ!', `相方が思い出している横で${t.tease[i]}回さけんだ`],
      [notes >= 3.3 && t.made[i] > 1 ? 3 : 0, '詰めこみ屋', '1つの節に音を入れすぎて、覚えにくい'],
      [notes && notes <= 2.3 && t.made[i] > 1 ? 2.2 : 0, 'やさしい作曲家', '覚えやすい節ばかり。気をつかった?'],
    ];
    c.sort((a, b) => b[0] - a[0]);
    for (const [v, name, why] of c.slice(0, 2)) if (v > 1.5) out.push({ who: i, name, why });
  }
  return out;
}

registerMini({
  id: 'oboe',
  name: 'おぼえ太鼓',
  title: '次、なんだっけ',
  kind: 'coop',
  how: ['はじめから順に全部打って、最後に1つ足す。次は相方の番。', '忘れたら相方と交代。提灯が3つ消えるまでに、長くつなげ!'],
  keys: [['A', 'ドン'], ['B', 'カッ'], ['C', 'ヨッ!']],
  unit: '点',
  demo: {
    sec: 11.4,
    from(s: S) {
      s.song = [[1, 0, 1, 0], [2, 0, 2, 0]];
      s.by = [s.who, 1 - s.who];
      s.hit = [[0, 0, 0, 0], [0, 0, 0, 0]];
      s.err = [0, 0];
      s.go = 30;
    },
    play(s: S, who) {
      const u = s.f + 1 - s.go - LAG_C;
      const c = Math.floor(u / CELL);
      if (s.ph > 1 || who !== s.who || u < 0 || u % CELL > 5) return 0;
      const n = s.song.length;
      const i = s.from + (c >> 2);
      let k = i < n ? s.song[i][c & 3] : i === n ? [1, 1, 2, 0][c & 3] : 0;
      // 3つたまった所で、2つめを忘れて交代して見せる
      if (n === 3 && !s.relay && i === 1) k = c & 3 ? 0 : 1;
      return [0, BTN.A, BTN.B, BTN.C][k ?? 0];
    },
  },
  icon,
  awards,
  mode: { init: ({ first }, seed) => create(first, seed), step, result, draw, onFx, music: () => null },
});
