// 縁日「化けだぬき まぎれ食い」。盤面は tanuki/core.ts、絵は tanuki/look.ts と art.ts、音は tanuki/sound.ts
import { BTN } from '../core/types.ts';
import type { ModeResult } from '../core/types.ts';
import { registerMini } from './reg.ts';
import { STALLS, mode } from './tanuki/core.ts';
import type { State } from './tanuki/core.ts';
import { draw, icon } from './tanuki/look.ts';
import { onFx } from './tanuki/sound.ts';

type Award = { who: 0 | 1; name: string; why: string };
function awards(r: ModeResult): Award[] {
  const out: Award[] = [];
  const n = [0, 0];
  const add = (who: 0 | 1, name: string, why: string): void => {
    if (n[who]++ < 2) out.push({ who, name, why });
  };
  const S = r.stats;
  const top = (k: string, min: number, f: (who: 0 | 1, m: number) => void): void => {
    const [a, b] = S[k];
    if (a !== b && Math.max(a, b) >= min) f(a > b ? 0 : 1, Math.max(a, b));
  };
  top('kakatta', 1, (w) => add(w, '踊らされ名人', '相方が踊らせた客に、お札をぺたり'));
  top('hazu', 3, (w, m) => add(w, '出入り禁止', `無実の客${m}人の おでこにお札`));
  for (const w of [0, 1] as const) if (S.mita[w] >= 2) add(w, '相方の匂いがわかる', '2回とも、化けた相方を見破った');
  for (const w of [0, 1] as const) if (S.bare[w] >= 2) add(w, 'しっぽ丸出し', '化けるたびに見破られた');
  for (const w of [0, 1] as const) if (!S.tabe[w]) add(w, '断食だぬき', '屋台の前まで来て、一口も食べず');
  top('manpuku', 1, (w) => add(w, 'まんぷく大将', '見破られずに、腹がぽんぽこ'));
  top('tabe', 5, (w, m) => add(w, '食い逃げ常習犯', `だまって${m}つ平らげた`));
  top('bmiss', 2, (w, m) => add(w, '親分ちがい', `客を${m}回、親分あつかい`));
  top('fue', 3, (w, m) => add(w, '笛の吹きすぎ', `客を${m}回も止めた`));
  return out;
}

const L = BTN.LEFT;
const R = BTN.RIGHT;
const U = BTN.UP;
const DN = BTN.DOWN;
const go = (dx: number, dy: number, e: number): number => (dx < -e ? L : dx > e ? R : 0) | (dy < -e ? U : dy > e ? DN : 0);

registerMini({
  id: 'tanuki',
  name: '化けだぬき',
  title: 'まぎれ食い',
  kind: 'vs',
  how: ['1人は客に化けて、つまみ食い。もう1人は、にせものの客を当てろ。', '役を替えて4本。最後は2人で、親分だぬきを見破る'],
  keys: [],
  roles: [
    { name: '化ける役', keys: [['←→↑↓', '歩く'], ['A', '屋台の前で つまみ食い(長押し)'], ['C', '近くの客を踊らせる(1回)']] },
    { name: '見破る役', keys: [['←→↑↓', 'お札でねらう'], ['A', 'お札を投げる(3枚)'], ['C', '笛。客がみんな止まる(2回)']] },
  ],
  unit: '秒',
  low: true,
  fmt: (n) => `${n.toFixed(1)}秒`,
  demo: {
    sec: 11,
    from(s: State) {
      s.ph = 'play';
      s.t = 300;
      const me = s.g[s.id];
      me.x = 470;
      me.y = 330;
      s.aim[1 - s.tan].x = 700;
    },
    // 屋台まで歩いて、もぐもぐ。1つ食べた所で見破られる
    play(s: State, who) {
      if (s.ph !== 'play') return 0;
      const me = s.g[s.id];
      if (who === s.tan) {
        if (s.t < 340) return 0;
        const to = STALLS[s.ate ? 2 : 1];
        if (s.ate && s.t < 540) return 0;
        return go(to.x + 20 - me.x, to.y + 6 - me.y, 4) || (s.stock[s.ate ? 2 : 1] === 2 ? BTN.A : 0);
      }
      const a = s.aim[who];
      if (!s.ate) return s.t < 420 ? go(560 - a.x, 250 - a.y, 40) : 0;
      if (s.t < 590) return 0;
      return go(me.x - a.x, me.y - 34 - a.y, 9) || (s.t % 12 === 0 && s.t > 640 ? BTN.A : 0);
    },
  },
  icon,
  awards,
  mode: { ...mode, draw, onFx, music: (s: State) => (s.ph === 'boss' || (s.ph === 'turn' && s.t > 146) ? 'boss' : s.ph === 'fin' ? null : 'mini_fast') },
});
