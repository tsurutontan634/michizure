// 5章の絵で共通に使う色と形。N=朱・三角の縞、S=青緑・波の縞、灰=斜線
import { PAL, pen } from '../../art/ink.ts';
import { circle, face, flat, inner, poly, rr, spr, wire } from '../../art/props/kit.ts';
import type { Spr } from '../../art/props/kit.ts';

export * from '../../art/props/kit.ts';
export { pen };
/** 磁石の色。m=面 d=影 l=光 g=体の光 x=いちばん暗い所。0 は鉄・灰色 */
export const POLC: Record<number, { m: string; d: string; l: string; g: string; x: string; ch: string }> = {
  1: { m: '#f04e2e', d: '#a02a26', l: '#ffc2a3', g: '#ff7a4a', x: '#6d1b2c', ch: 'N' },
  [-1]: { m: '#16a79b', d: '#0d6a72', l: '#b4f5e6', g: '#38dccb', x: '#0a4a58', ch: 'S' },
  0: { m: '#8a97a8', d: '#566274', l: '#dbe3ec', g: '#cfd8e2', x: '#303b48', ch: '' },
};
export const IRON = { m: '#6d7884', d: '#414c59', l: '#aab4bc', x: '#1f2833' } as const;
export const RUST = { m: '#8d5a3c', d: '#5a3428', l: '#c98a5a' } as const;

/** N の字・S の字を、切り抜きの形で描く(中心が原点、高さ h) */
export function letter(pol: number, h: number, col: string): void {
  if (pen.edge > 0 || !pol) return;
  const w = h * 0.4;
  const q = h / 2;
  if (pol > 0) wire([-w, q, -w, -q, w, q, w, -q], col, h * 0.24);
  else wire([w, -q * 0.72, w * 0.5, -q, -w * 0.5, -q, -w, -q * 0.55, -w * 0.6, -q * 0.1, w * 0.6, q * 0.12, w, q * 0.55, w * 0.5, q, -w * 0.5, q, -w, q * 0.72], col, h * 0.22);
}
/** 色の札。N は角ばった八角、S は丸。色が分からなくても形で見分けられる */
export const badge = (pol: number): Spr => spr('磁札' + pol, -13, -13, 14, 15, () => {
  const q = POLC[pol];
  if (pol > 0) face(poly(-9.5, -4, -4, -9.5, 4, -9.5, 9.5, -4, 9.5, 4, 4, 9.5, -4, 9.5, -9.5, 4), q.m, q.d, q.l, 2, 1);
  else face(circle(0, 0, 10), q.m, q.d, q.l, 2, 1);
  letter(pol, 9.5, '#ffffff');
}, { edge: 4, edgeCol: PAL.ink, shadow: 0.3 });

/** 磁石の面の板。原点が面のまん中、外向きが下(-y が土台)。w は幅。縞は N=三角 S=波 灰=斜線 */
export const plate = (pol: number, w: number, h = 14): Spr => spr(`磁板${pol}:${w}:${h}`, -w / 2 - 4, -h - 4, w / 2 + 5, 6, () => {
  const q = POLC[pol];
  face(rr(-w / 2, -h, w, h, 3), q.m, q.d, q.l, 2.4, 1.2);
  if (pen.edge) return;
  const c = pen.c;
  c.save();
  c.clip(rr(-w / 2 + 2, -h + 2, w - 4, h - 4, 2));
  for (let x = -w / 2; x < w / 2; x += 10) {
    if (pol > 0) inner(poly(x + 1, -h + 2, x + 9, -h + 2, x + 5, -3), q.d);
    else if (pol < 0) wire([x, -h / 2 + 2, x + 2.5, -h / 2 - 2, x + 5, -h / 2 + 2, x + 7.5, -h / 2 + 5, x + 10, -h / 2 + 2], q.l, 2.2);
    else wire([x, -2, x + 8, -h + 2], q.d, 2.4);
  }
  c.restore();
}, { edge: 2.6, edgeCol: '#1b2130' });
void flat;
