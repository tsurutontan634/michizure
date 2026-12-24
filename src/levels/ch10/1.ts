// 10-1「またこの谷」。幅9の同じ谷を、6つの縁で渡る。左岸 x0-9、谷 x10-18、右岸 x19-29。床の行は 11
import { registerStage } from '../../plat/level.ts';

/** どの谷も同じ形。over=行ごとの上書き [行, 列, 文字列] */
function tani(...over: [number, number, string][]): string {
  const rows = Array.from({ length: 17 }, (_, r) => (r < 11 ? '.'.repeat(30) : `${'#'.repeat(10)}${'.'.repeat(9)}${'#'.repeat(11)}`));
  for (const [r, c, s] of over) rows[r] = rows[r].slice(0, c) + s + rows[r].slice(c + s.length);
  return rows.join('\n');
}
const col = (c: number, from: number, to: number, ch: string): [number, number, string][] => Array.from({ length: to - from + 1 }, (_, k) => [from + k, c, ch]);

registerStage({
  id: '10-1', ch: 10, name: 'またこの谷', theme: 'shusho', music: 'shusho', par: { time: 200, deaths: 8 },
  intro: ['縁は九つ。ぜんぶ 結べたつもりか', 'ならば 同じ谷を、六度 こえてみよ', '……谷は 使い回しじゃ。米粒が 足りん'],
  sections: [
    {
      // 一の谷: 合いの手。渡る人が跳んだら、岸の人もその場で跳んで打ち消す
      hint: '相方が跳んだら、その場で跳んで打ち消す', cam: 'fix', opt: { flip0: 0 },
      rules: { flip: { clap: false }, moji: '跳' },
      map: tani([10, 1, 'n..1.2'], [11, 11, 'rr'], [11, 16, 'rr']),
      ents: { n: { t: 'tani', text: '一の谷', who: 0 } },
    },
    {
      // 例の谷: 担ぐ → 引き上げる → せーの
      hint: '柱へ上げて、引いて、せーので向こうへ', cam: 'fix',
      rules: { flip: false, rope: true, moji: '縄' },
      map: tani([10, 1, 'C.n'], [1, 13, '*'], ...Array.from({ length: 10 }, (_, k): [number, number, string] => [7 + k, 12, 'XXX'])),
      ents: { n: { t: 'tani', text: '例の谷', who: 1 } },
    },
    {
      // おなじみの谷: 投げる → もらう → 受け止める
      hint: '投げて、太って、受け止めろ', cam: 'fix',
      rules: { rope: false, size: { pow: 1 }, moji: '重' },
      map: tani([10, 1, 'C.n']),
      ents: { n: { t: 'tani', text: 'おなじみの谷', who: 0 } },
    },
    {
      // また谷: 撃って渡し、吸って呼ぶ
      hint: '撃つ人はふんばる。渡ったら、吸い寄せる', cam: 'fix',
      rules: { size: false, mag: true, moji: '磁' },
      map: tani([10, 1, 'C.n']),
      ents: { n: { t: 'tani', text: 'また谷', who: 1 } },
    },
    {
      // 谷(略): 跳ばないのが正解。歩いて落ちると、右岸の衝立から出る
      hint: '跳ぶな。歩いて落ちろ', cam: 'fix',
      rules: { mag: false, portal: true, moji: '穴' },
      map: tani([10, 1, 'C.n'], [12, 13, '*'], [13, 14, '^^^^^'], ...[14, 15, 16].map((r): [number, number, string] => [r, 10, r === 14 ? 'PPPP#####' : '#########']), ...col(24, 8, 10, 'P')),
      ents: { n: { t: 'tani', text: '谷(略)', who: 0 } },
    },
    {
      // たに: 谷の方が来る。床と天井の谷を、かわりばんこに
      hint: '谷の無い方が先。渡ったら、相方のために', cam: 'both', zoom: 0.94,
      rules: { portal: false, sky: { c: 1 }, moji: '天' },
      map: (() => {
        const W = 74;
        const rows = Array.from({ length: 17 }, (_, r) => (r < 3 || r > 10 ? '#' : '.').repeat(W));
        const cut = (a: number, b: number, up: boolean): void => {
          for (let r = up ? 0 : 11; r <= (up ? 2 : 16); r++) rows[r] = rows[r].slice(0, a) + '.'.repeat(b - a + 1) + rows[r].slice(b + 1);
        };
        cut(10, 18, false);
        cut(24, 32, true);
        cut(38, 46, true);
        cut(52, 60, false);
        const put = (r: number, c: number, s: string): void => void (rows[r] = rows[r].slice(0, c) + s + rows[r].slice(c + s.length));
        put(10, 1, 'C.n');
        put(6, 63, '*');
        put(10, 0, 'w');
        put(10, 70, 'G');
        put(3, 70, 'K');
        return rows.join('\n');
      })(),
      ents: { n: { t: 'tani', text: 'たに', who: 1 }, K: { t: 'goal', sky: 1, dy: 2 }, w: { t: 'chase', kind: 'torii', dx: -7, to: 71, spd: 1.2, delay: 110, back: 19, catchup: 1 } },
    },
  ],
});
