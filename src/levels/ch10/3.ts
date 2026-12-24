// 10-3「縁切りばさみ」。8つの縁を、鋏に追われながら1つ10秒ずつ使い捨てる。床の行は 12。どの区画も 右の床の先が、次の灯籠
import { registerStage } from '../../plat/level.ts';
import type { EntDef } from '../../plat/level.ts';

/** 左の文字から順に、[列, 行, 文字列] を置いた 17 行の地図。床は floor の列の範囲だけ(行12から下) */
function heya(w: number, floor: [number, number][], ...put: [number, number, string][]): string {
  const rows = Array.from({ length: 17 }, (_, r) => {
    let s = '';
    for (let x = 0; x < w; x++) s += r >= 12 && floor.some(([a, b]) => x >= a && x <= b) ? '#' : '.';
    return s;
  });
  for (const [c, r, s] of put) rows[r] = rows[r].slice(0, c) + s + rows[r].slice(c + s.length);
  return rows.join('\n');
}
/** 同じ文字列を、行 a から b まで */
const nuri = (c: number, a: number, b: number, s: string): [number, number, string][] => Array.from({ length: b - a + 1 }, (_, k) => [c, a + k, s]);
/** 鋏。左端の4タイル後ろから。to は区画の幅から決める */
const hasami = (w: number, spd: number, delay = 150): EntDef => ({ t: 'hasami', dx: -5, to: w + 2, spd, delay });

registerStage({
  id: '10-3', ch: 10, name: '縁切りばさみ', theme: 'shusho', music: 'shusho', par: { time: 210, deaths: 8 },
  intro: ['ええい、まだ ほどけんのか!', 'ならば 切る! 縁切りばさみじゃ!', '……これ、どうやって 止めるんじゃ?'],
  sections: [
    {
      // ① そろって跳べ
      hint: 'そろって跳べ。4回', opt: { flip0: 0 },
      rules: { flip: { clap: false }, moji: '跳' },
      map: heya(42, [[0, 7], [34, 41]], [0, 11, 'w..1.2'], [10, 12, 'rrrrrr'], [18, 12, 'rrrrrr'], [26, 12, 'rrrrrr'], [20, 6, '*']),
      ents: { w: hasami(42, 0.95) },
    },
    {
      // ② 担いで、引け
      hint: '担いで、引け。2段', rules: { flip: false, rope: true, moji: '縄' },
      map: heya(34, [[0, 9], [28, 33]], [0, 11, 'w.C'], ...nuri(10, 8, 16, 'XXXXXXXX'), ...nuri(18, 4, 16, 'XXXXXXXXXX')),
      ents: { w: hasami(34, 0.7, 180) },
    },
    {
      // ③ 撃って、吸え
      hint: '撃って、吸え', rules: { rope: false, mag: true, moji: '磁' },
      map: heya(28, [[0, 9], [17, 27]], [0, 11, 'w.C']),
      ents: { w: hasami(28, 0.75, 180) },
    },
    {
      // ④ 足の裏で飛べ
      hint: '同じ列でC。足の裏で飛べ', cam: 'both', rules: { mag: false, sky: { c: 1, sock: 1 }, moji: '天' },
      map: heya(32, [[0, 9], [22, 31]], [0, 11, 'w.C'], ...nuri(0, 0, 4, '##########'), ...nuri(22, 0, 4, '##########'), [16, 5, '*']),
      ents: { w: hasami(32, 0.95, 180) },
    },
    {
      // ⑤ くぐれ、ぶち破れ
      hint: 'ちびはくぐれ、でかはぶち破れ', rules: { sky: false, size: true, moji: '重' },
      map: heya(28, [[0, 27]], [0, 11, 'w.C'], ...nuri(8, 0, 7, '###'), [8, 8, 'd'], [12, 8, '==='], [13, 7, 'b'], ...nuri(18, 0, 7, '##'), [18, 8, 't']),
      ents: { w: hasami(28, 0.62, 180), d: { t: 'door', ch: 'kuguri', w: 3, h: 3, latch: true }, b: { t: 'btn', ch: 'kuguri', mode: 'once' }, t: { t: 'sz_tawara', w: 2, h: 4 } },
    },
    {
      // ⑥ 最後の一投
      hint: '最後の一投。先に行って、受けろ', rules: { size: false, ni: { mode: 'bomb' }, moji: '荷' },
      map: heya(30, [[0, 9], [14, 29]], [0, 11, 'w.C...o'], [26, 11, 'D'], [12, 4, '*']),
      ents: { w: hasami(30, 0.7, 180), o: { t: 'ni_dai' }, D: { t: 'ni_daruma', h: 12 } },
    },
    {
      // ⑦ 壁を抜けろ
      hint: '目の前の壁と、奥の天井', rules: { ni: false, portal: true, moji: '穴' },
      map: heya(30, [[0, 29]], [0, 11, 'w.C'], ...nuri(0, 0, 2, '#'.repeat(30)), [17, 2, 'd....'], [15, 3, '#'], [15, 4, '#'], [15, 5, 'k'], [15, 8, 'a']),
      ents: {
        w: hasami(30, 0.95, 180), k: { t: 'po_koshi', w: 1, h: 3 },
        a: { t: 'po_shoji', w: 1, h: 4, white: 'L' }, d: { t: 'po_shoji', w: 5, h: 1, white: 'D' },
      },
    },
    {
      // ⑧ 二人でひとり。雲の下の穴は腕役にだけ、岩戸は足役にだけ見える
      hint: '見えた方が言え。「跳べ!」「殴れ!」', opt: { leg: 0 }, rules: { portal: false, robo: true, moji: '体' },
      map: heya(38, [[0, 11], [16, 37]], [0, 11, 'w.C'], [6, 11, 'm'], [12, 11, 'm'], [19, 11, 'm'], [25, 11, 't'], [33, 11, 'G']),
      ents: { w: hasami(38, 1.1, 180), m: { t: 'kakushi', w: 4, who: 0 }, t: { t: 'rwall', k: 'tawara', w: 2, h: 4, see: 0 } },
    },
  ],
});
