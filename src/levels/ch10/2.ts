// 10-2「ほどける本殿」。縁を2つ重ねる。片方の縁の都合が、もう片方の邪魔をする
import { registerStage } from '../../plat/level.ts';
import { Zu } from './zu.ts';

/** 廊下と空。x から始まる長さ10の廊下(床 f、高さ6)の先に、幅 w の空。着地口は 床 a / 天井 b、長さ5。その先は2マスごとに1段ずつ 床 f2、高さ6へ絞る。終わりの列を返す */
function sora(z: Zu, x: number, f: number, w: number, a: number, b: number, f2: number): number {
  z.ji(x, x + 9, f).ten(x, x + 9, f + 6);
  const m = x + 10 + w;
  z.ji(m, m + 4, f + a).ten(m, m + 4, f + b);
  let lo = f + a;
  let hi = f + b;
  let c = m + 5;
  while (lo !== f + f2 || hi !== f + f2 + 6) {
    lo += Math.sign(f + f2 - lo);
    hi += Math.sign(f + f2 + 6 - hi);
    z.ji(c, c + 1, lo).ten(c, c + 1, hi);
    c += 2;
  }
  return c;
}
const HOLES_F: [number, number][] = [[8, 10], [19, 26], [35, 42], [51, 53]];
const HOLES_C: [number, number][] = [[12, 14], [30, 32], [56, 58]];

registerStage({
  id: '10-2', ch: 10, name: 'ほどける本殿', theme: 'shusho', music: 'shusho', par: { time: 420, deaths: 14 },
  intro: ['谷は 飽きたか。わしもじゃ', '次は 縁を2本、いちどに結ぶ。からまっても 知らんぞ', '……からまっとるのは、わしの帯か'],
  sections: [
    {
      // ① 落ちて、ぶら下がって、引き上げて: 先頭が跳ぶと、相方の足場が消える
      hint: '跳んだら ふんばれ。相方が ぶら下がる', opt: { flip0: 0 },
      rules: { flip: { clap: false }, rope: true, moji: '縄' },
      map: new Zu(60).ji(0, 7, 0).ji(10, 12, 1, 'b').ji(15, 17, 2, 'r').ji(20, 22, 3, 'b').ji(25, 29, 4).ji(30, 34, 8, 'X')
        .ji(37, 39, 9, 'r').ji(42, 44, 10, 'b').ji(47, 59, 11).put(3, 0, '1.2').put(27, 9, '*').map,
    },
    {
      // ② 足もとが無い: 相方にしか見えない板へ、声だけで跳ぶ
      hint: '板は 相方にだけ見える。跳ぶたびに 色が替わる', pats: 3, opt: { flip0: 1 },
      rules: { rope: false, see: true, moji: '目' },
      map: new Zu(51).ji(0, 7, 0).ji(22, 29, 0).ji(44, 50, 0).put(2, 0, 'C').put(10, 0, 'a').put(14, 0, 'b').put(18, 0, 'c').put(31, 0, 'd').put(36, 0, 'e').put(41, 0, 'f').map,
      ents: {
        a: { t: 'iroita', col: 0, see: 1, dy: 1, pos: [[0, 0], [1, -1], [-1, -1]] },
        b: { t: 'iroita', col: 1, see: 1, dy: 0 },
        c: { t: 'iroita', col: 0, see: 1, dy: 1, pos: [[0, -1], [-1, -2], [1, 0]] },
        d: { t: 'iroita', col: 1, see: 0, dy: 1, pos: [[0, -1], [1, 0], [2, -1]] },
        e: { t: 'iroita', col: 0, see: 0, dy: 0 },
        f: { t: 'iroita', col: 1, see: 0, dy: 1, pos: [[0, 0], [-1, -1], [-2, -2]] },
      },
    },
    {
      // ③ 二段ロケット: 爆弾を持った ちび を投げ、空中で もう1回投げる
      hint: '投げられた ちびが、上で もう1回投げる', cam: 'both', zoom: 0.8,
      rules: { flip: false, see: false, size: { pow: 1 }, ni: { mode: 'bomb' }, main: 'size', moji: '重' },
      map: new Zu(40).ji(0, 39, 0).ten(0, 39, 19).put(2, 0, 'C').put(4, 0, 'o').put(14, 0, 'D').put(22, 0, 'q').put(32, 0, 'E').map,
      ents: { o: { t: 'ni_dai' }, q: { t: 'ni_dai' }, D: { t: 'ni_daruma', h: 19, mouth: [0, 16.5] }, E: { t: 'ni_daruma', h: 19, mouth: [0, 16.5] } },
    },
    {
      // ④ 押していい?: 自分の足もとの穴は、相方にしか見えない
      hint: '押す前に 聞け。「いい?」「いいよ」', cam: 'both',
      rules: { size: false, ni: false, sky: { c: 1 }, see: true, main: 'sky', moji: '天' },
      map: new Zu(70).put(2, 0, 'C').put(31, 9, '*').put(0, 0, 'w').put(0, 19, 'u').put(1, 0, 'f').map,
      ents: {
        w: { t: 'chase', dx: -4, to: 66, spd: 1.25, delay: 150, catchup: 1 },
        f: { t: 'yuka', dx: -1, dy: 1, w: 70, h: 8, holes: [HOLES_F], see: 1 },
        u: { t: 'yuka', w: 70, h: 12, holes: [HOLES_C], see: 0, ten: 1 },
      },
    },
    {
      // ⑤ ふたり凧: 床へ落ちる人と天井へ落ちる人が、縄で引き合って浮く
      hint: '声をそろえて走り出せ。2人で 浮く', cam: 'both', zoom: 0.8,
      rules: { see: false, sky: { c: 0 }, rope: true, main: '', tako: true, moji: '凧' },
      map: (() => {
        const z = new Zu(101);
        let c = sora(z, 0, 0, 10, -2, 8, 0);
        const c2 = c;
        c = sora(z, c, 0, 12, 1, 12, 4);
        const c3 = c;
        c = sora(z, c, 4, 12, -6, 5, -4);
        z.ji(c, 100, 0).ten(c, 100, 6);
        z.put(2, 0, 'C').put(c2 + 14, 0, 'a').put(c3 + 14, 4 + 10, 'b');
        return z.map;
      })(),
      ents: { a: { t: 'raiun', w: 3, h: 6 }, b: { t: 'raiun', w: 3, h: 6 } },
    },
    {
      // ⑥ 月わたり: ごほうびの景色。向かい風なので、片方が → を離すと押し戻される
      hint: '2人で → を、押しつづける', cam: 'both', zoom: 0.8, rules: { tako: { kaze: 1 }, moji: '結' },
      map: (() => {
        const z = new Zu(66);
        const c = sora(z, 0, 0, 34, -2, 8, 0);
        z.ji(c, 65, 0).ten(c, 65, 6);
        return z.put(2, 0, 'C').put(27, 3, 'm').put(23, 5, '*').put(61, 0, 'G').put(61, 5, 'K').map;
      })(),
      ents: { m: { t: 'mangetsu', r: 7 }, K: { t: 'goal', sky: 1, dy: 2 } },
    },
  ],
});
