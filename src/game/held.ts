// 2人がいま押しているキーの帯。左下にミチ、右下にヅレ(しおりの見本と、題名の「見本」で使う)
import { drawFace } from '../art/hero.ts';
import { PAL, fade, roundRect } from '../art/ink.ts';
import { keyWidth, keycap } from '../art/ui.ts';
import { BTN } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { each, keyC, keyOf } from './labels.ts';

const KEYS: [number, string][] = [[BTN.LEFT, '←'], [BTN.RIGHT, '→'], [BTN.UP, '↑'], [BTN.DOWN, '↓'], [BTN.A, 'A'], [BTN.B, 'B'], [BTN.C, 'C'], [BTN.CALL, 'Q']];

export class HeldKeys {
  /** 2人が、それぞれのキーを最後に押した時刻 */
  private lit: [Record<string, number>, Record<string, number>] = [{}, {}];

  /** 別の見本に替わったとき */
  reset(): void {
    this.lit = [{}, {}];
  }
  /** x0〜x1 の両はしに描く。y は帯の中央、size はキーの大きさ。軽くたたいただけのキーも見えるように、少し残す。aims はマウスで狙っている人 */
  draw(v: View, held: readonly [number, number], x0: number, x1: number, y: number, size = 21, aims: (w: 0 | 1) => boolean = () => false): void {
    const c = v.c;
    const r = size / 21;
    for (const w of [0, 1] as const) {
      const lit = this.lit[w];
      const on = KEYS.filter(([bit, key]) => {
        if (held[w] & bit) lit[key] = v.time;
        return v.time - (lit[key] ?? -9) < 0.28;
      });
      if (!on.length) continue;
      const names = on.map(([bit, key]): [string, boolean] => [key === 'Q' ? each[w].CALL : key === 'C' && !aims(w) ? keyC(w) : keyOf(key, w), (held[w] & bit) !== 0]);
      const wide = names.reduce((a, [q]) => a + keyWidth(c, q, size) + 3 * r, 30 * r);
      let X = w ? x1 - 8 - wide : x0 + 8;
      c.fillStyle = fade(PAL.ink, 0.62);
      roundRect(c, X - 3, y - 14 * r, wide + 4, 28 * r, 10 * r);
      c.fill();
      drawFace(c, w, X + 11 * r, y, 9.5 * r, 'normal');
      X += 26 * r;
      for (const [q, down] of names) X += keycap(c, q, X, y, { size, hot: down, press: down ? 1 : 0, alpha: down ? 1 : 0.7 }) + 3 * r;
    }
  }
}
