// 縁日「綱引き 意地っぱり」。盤面は tsuna/core.ts、絵と音は tsuna/look.ts
import { BTN } from '../core/types.ts';
import type { ModeResult } from '../core/types.ts';
import { registerMini } from './reg.ts';
import { mode } from './tsuna/core.ts';
import type { State } from './tsuna/core.ts';
import { draw, icon, onFx } from './tsuna/look.ts';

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
  top('uragiri', 1, (w, m) => add(w, '裏切り者', `味方の綱を${m}回ゆるめた`));
  top('damasare', 2, (w, m) => add(w, 'だまされ上手', `ニヤリに${m}回引っかかった`));
  top('shiri', 2, (w, m) => add(w, '尻もち職人', `相方の前で尻もち${m}回`));
  top('nuki', 2, (w, m) => add(w, '綱抜き師', `ふっと抜くこと${m}回`));
  top('sukashi', 2, (w, m) => add(w, '空振り名人', `抜いたつもりが${m}回スカッ`));
  if (r.winner >= 0) {
    const l: 0 | 1 = r.winner ? 0 : 1;
    add(l, S.win[l] ? '惜しい泥パック' : '泥パック二枚', S.win[l] ? '一本返したのに、最後は池の中' : '一本も取れず、肌つやつや');
    add(r.winner as 0 | 1, '意地の勝ち', `${S.win[1 - l]}本取って、まだ引きたそう`);
  }
  if (S.hazure[0] + S.hazure[1] === 0) add(0, '阿吽の呼吸', 'ムスビさま相手に一度もずれず'), add(1, '阿吽の呼吸', 'ムスビさま相手に一度もずれず');
  return out;
}

registerMini({
  id: 'tsuna',
  name: '綱引き',
  title: '意地っぱり',
  kind: 'vs',
  how: ['「エス!」で引け。二本先取。', '引いた瞬間に「抜く」をくらうと尻もち'],
  keys: [['A', '引く(長押し)'], ['B', 'ふんばる(長押し)'], ['C', 'ふっと抜く']],
  unit: '秒',
  low: true,
  fmt: (n) => `${n.toFixed(1)}秒`,
  demo: {
    sec: 9,
    play(s: State, who) {
      if (s.ph !== 'vs') return 0;
      const beat = Math.floor((s.t + 1) / 80);
      const es = s.bt >= s.half - 2 && s.bt < s.half + 32;
      // 1拍目: 引き合い 2拍目: ヅレがふんばる 3拍目: ミチが抜く 4拍目からミチが引く
      const plan = [[BTN.A, BTN.A], [BTN.A, BTN.B], [BTN.C, BTN.A], [BTN.A, 0], [BTN.A, BTN.A], [BTN.B, BTN.A], [BTN.A, BTN.C]][beat % 7][who];
      if (plan === BTN.C) return s.bt === s.half + 16 ? BTN.C : 0;
      return es ? plan : 0;
    },
  },
  icon,
  awards,
  mode: { ...mode, draw, onFx, music: (s: State) => (s.ph === 'god' || (s.ph === 'turn' && s.t > 105) ? 'boss' : 'mini_fast') },
});
