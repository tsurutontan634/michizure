// 6-3〜6-5 の自動操作で共通に使う、足の裏の飛び方
import type { Bot } from '../../../plat/bot.ts';
import { word } from '../../../core/pad.ts';

export type Gen = Generator<number, void, void>;
export const T = 32;
export const sky = (b: Bot): any => b.s.x.sky;
/** この部屋で反転した回数 */
export const flips = (b: Bot): number => b.s.x.sky.n;
export const down = (b: Bot): boolean => b.me.on !== 0;
/** 足の裏の高さ(行)。くっついている間だけ意味がある */
export const fy = (b: Bot): number => sky(b).fy / T - b.oy;
/** くっついた2人の列 */
export const both = (b: Bot): number => (b.col + b.mateCol) / 2;

/** 同じ列に立って C。足の裏が合うまで */
export function* meet(b: Bot, col: number, o: { who?: 0 | 1; go?: boolean } = {}): Gen {
  if (o.go !== false) yield* b.go(col);
  yield* b.until(() => sky(b).link || (down(b) && !!b.mate.on && Math.abs(b.col - b.mateCol) < 0.55 && sky(b).cd === 0 && Math.abs(b.me.vx) < 0.3), '', 1500, '同じ列');
  if (sky(b).link) return;
  if (b.i === (o.who ?? 0)) yield* b.tap('C');
  yield* b.until(() => sky(b).link === 1, '', 240, '足の裏');
}
/** C で離れて、それぞれの面に着くまで */
export function* part(b: Bot, who: 0 | 1 = 0): Gen {
  const at = flips(b);
  if (b.i === who) {
    yield* b.react();
    yield* b.until(() => !sky(b).sep && sky(b).cd === 0, '', 90, '離れる前');
    yield word('C');
    yield word('C');
  }
  yield* b.until(() => flips(b) > at && down(b), '', 200, '着地');
}
export interface Way {
  /** ここまで来たら次へ */
  x: number;
  /** 足の裏の高さ(行) */
  y: number;
  tol?: number;
  /** 高さが合うまでは、この列の手前で待つ */
  gate?: number;
  /** この条件が成り立つまで、その場で待ってから動き出す */
  pre?: (b: Bot) => boolean;
  /** この条件が成り立つまで gate の手前で待つ */
  ok?: (b: Bot) => boolean;
}
/** くっついたまま、道順どおりに飛ぶ。上げ係(下向き重力の人)と下げ係が、それぞれ自分の番だけ跳ぶ */
export function* fly(b: Bot, ways: Way[]): Gen {
  let lag = 0; // 気づいてから押すまで
  let hold = 0;
  let rest = 0;
  for (const w of ways) {
    const tol = w.tol ?? 0.5;
    if (w.pre) {
      const at = both(b);
      yield* b.react();
      for (let k = 0; !w.pre(b); k++) {
        if (k > 900 || !sky(b).link) throw new Error('fly pre');
        const go = at - both(b) - b.me.vx * 0.12;
        yield word(...(go > 0.3 ? 'R' : go < -0.3 ? 'L' : ''));
      }
    }
    for (let k = 0; ; k++) {
      if (k > 2000) throw new Error(`fly x=${w.x} y=${w.y} に着かない。列 ${b.col.toFixed(2)} 足 ${fy(b).toFixed(2)} link=${sky(b).link}`);
      if (!sky(b).link) throw new Error(`fly の途中で離れた。列 ${b.col.toFixed(2)}`);
      const x = both(b);
      const err = fy(b) - w.y; // 正なら、低すぎる
      const fit = Math.abs(err) <= tol && (!w.ok || w.ok(b));
      if (x >= w.x) break;
      let key = '';
      if (w.gate === undefined || fit || x > w.gate) key = 'R';
      else {
        const go = w.gate - 1.6 - x - b.me.vx * 0.12;
        key = go > 0.25 ? 'R' : go < -0.25 ? 'L' : '';
      }
      const mine = err > 0 ? b.me.g === 1 : b.me.g === -1;
      if (rest > 0) rest--;
      if (hold > 0) {
        hold--;
        key += 'A';
        if (!hold) rest = 4;
      } else if (Math.abs(err) > tol && mine && !sky(b).sep && !rest) {
        if (lag < b.jit * 0.6) lag++;
        else {
          lag = 0;
          const need = Math.abs(err);
          hold = need < 1.3 ? 2 : need < 2 ? 6 : need < 2.8 ? 10 : 18;
          key += 'A';
        }
      }
      yield word(...key);
    }
  }
}
