// 終章の絵の共通部品: 体に巻いた海苔、のびる海苔の帯、赤い糸の表示、神様のひとこと
import { PAL, fade, hash } from '../../art/ink.ts';
import { drawMusubi, halfW } from '../../art/musubi.ts';
import type { MusubiMood } from '../../art/musubi.ts';
import { clamp, lerp, sin } from '../../art/props/kit.ts';
import { bow, panel, text, textWidth } from '../../art/ui.ts';
import type { Ent } from '../state.ts';
import type { LookCtx } from '../look.ts';

type C2D = CanvasRenderingContext2D;
export const COL = [PAL.michi, PAL.zure] as const;
export const COLD = [PAL.michiD, PAL.zureD] as const;

/** 神様の体に巻いた海苔。体の座標(高さ100、中心0)で描く。a〜b は左端0〜右端1のどこまで巻いたか */
export function noriBand(c: C2D, y0: number, y1: number, a = 0, b = 1, seed = 0): void {
  if (b - a < 0.01) return;
  const n = 14;
  const sag = 7;
  const at = (y: number, u: number): [number, number] => {
    const q = lerp(-1, 1, u);
    return [q * (halfW(y) + 2.6), y + sag * (1 - q * q)];
  };
  const path = (): void => {
    c.beginPath();
    for (let j = 0; j <= n; j++) c.lineTo(...at(y0, a + ((b - a) * j) / n));
    for (let j = n; j >= 0; j--) c.lineTo(...at(y1, a + ((b - a) * j) / n));
    c.closePath();
  };
  c.save();
  path();
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.stroke();
  c.fillStyle = PAL.nori;
  c.fill();
  c.clip();
  c.fillStyle = fade(PAL.noriL, 0.75);
  for (let i = 0; i < 26; i++) {
    const [x, y] = at(lerp(y0, y1, hash(i, seed + 7)), hash(i, seed + 3));
    c.fillRect(x, y, 2 + hash(i, seed) * 5, 1);
  }
  c.strokeStyle = PAL.noriL;
  c.lineWidth = 1.6;
  c.beginPath();
  for (let j = 0; j <= n; j++) {
    const [x, y] = at(y0, j / n);
    c.lineTo(x, y + 1.2);
  }
  c.stroke();
  c.fillStyle = fade(PAL.noriX, 0.5);
  c.fillRect(halfW(y0) * 0.45, y0 - 4, 60, y1 - y0 + 20);
  c.restore();
}
/** 巻き終わった海苔の高さ。1周目=口をふさぐ 2周目=おでこ 3周目=ほっぺたまで */
export const BANDS: [number, number][] = [[4, 19], [-46, -27], [-25, -15]];

/** 宙にのびる海苔の帯。pull 0〜1 で、ぴんと張る */
export function noriRibbon(c: C2D, x0: number, y0: number, x1: number, y1: number, t: number, o: { w?: number; sag?: number; pull?: number; seed?: number } = {}): void {
  const n = 18;
  const w = o.w ?? 15;
  const pull = o.pull ?? 0;
  const d = Math.hypot(x1 - x0, y1 - y0);
  const sag = (o.sag ?? Math.min(46, d * 0.16)) * (1 - pull);
  const P: [number, number][] = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    const k = sin(u * Math.PI);
    P.push([lerp(x0, x1, u) + sin(t * 3 + u * 7 + (o.seed ?? 0)) * 2 * k, lerp(y0, y1, u) + sag * k + sin(t * 4.4 + u * 10 + (o.seed ?? 0)) * 3.2 * k * (1 - pull) + (pull > 0.4 ? sin(t * 60 + u * 9) * 1.4 * pull : 0)]);
  }
  const side = (s: number): void => {
    for (let q = 0; q <= n; q++) {
      const j = s > 0 ? q : n - q;
      const a = P[Math.max(0, j - 1)];
      const b = P[Math.min(n, j + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ww = (w / 2) * (1 - pull * 0.25) * (0.82 + 0.18 * Math.abs(sin(j * 0.9 + t * 1.6)));
      c.lineTo(P[j][0] - ((b[1] - a[1]) / l) * ww * s, P[j][1] + ((b[0] - a[0]) / l) * ww * s);
    }
  };
  c.save();
  c.lineJoin = 'round';
  c.beginPath();
  side(1);
  side(-1);
  c.closePath();
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = PAL.nori;
  c.fill();
  c.strokeStyle = PAL.noriL;
  c.lineWidth = 2;
  c.beginPath();
  for (const [j, q] of P.entries()) c.lineTo(q[0], q[1] - w * 0.22 + (j % 2));
  c.stroke();
  c.restore();
}

/** 赤い糸9本。切れた分は、ほどけて薄くなる */
export function threads(c: C2D, left: number, flash: number, time: number): void {
  c.fillStyle = fade(PAL.ink, 0.72);
  c.beginPath();
  c.roundRect(268, 46, 424, 44, 10);
  c.fill();
  text(c, 'ムスビさま', 330, 68, { size: 18, align: 'center', base: 'middle', color: PAL.paperL });
  for (let i = 0; i < 9; i++) {
    const x = 408 + i * 29 + Math.floor(i / 3) * 9;
    const on = i < left;
    const hit = i === left && flash > 0;
    c.save();
    c.globalAlpha = on ? 1 : hit ? flash : 0.2;
    if (hit) c.translate(0, (1 - flash) * 26);
    bow(c, x, 66 + (on ? sin(time * 3 + i) * 1 : 0), 23, { angle: hit ? (1 - flash) * 1.4 : 0 });
    c.restore();
  }
}

const LINES: Record<number, [string, MusubiMood]> = {
  0: ['ふん! これ以上の海苔など いらん!', 'angry'],
  1: ['むぐっ!? 口が……!', 'shock'],
  2: ['む、むむ! 前が よう見えん!', 'shock'],
  3: ['もご……もごもご!(まだ早い! まだ早い!)', 'shock'],
  4: ['もごーー!!(にげる!)', 'angry'],
  10: ['上から 下から、せわしない やつらめ!', 'angry'],
  11: ['ぐにっ!?', 'shock'],
  12: ['つ、つぶれる! 具が出る!', 'shock'],
  13: ['ぺちゃんこ……これでは せんべいじゃ……', 'sad'],
  14: ['あ、いかん。くずれる。', 'shock'],
  20: ['くずれてしもうた……にぎり直してくれ。いますぐ!', 'sad'],
  21: ['もっと やさしく!', 'shock'],
  22: ['いや、もっと強く! どっちじゃ!', 'angry'],
  23: ['お……おお……三角に もどっていく……', 'laugh'],
  25: ['そう、そこじゃ。……うむ。よい塩加減じゃ', 'laugh'],
};
/** 神様のひとこと。画面の上に、短い札で出す */
export function sayStrip(c: C2D, e: Ent, k: LookCtx, long = 170): void {
  const l = LINES[e.say];
  const t = k.s.f + k.v.a - e.sayF;
  if (!l || t < 0 || t > long || k.s.dead) return;
  const q = clamp(t / 9, 0, 1) * clamp((long - t) / 9, 0, 1);
  const w = textWidth(c, l[0], { size: 18 }) + 86;
  c.save();
  c.globalAlpha = q;
  c.translate(480, 118 + (1 - q) * -10);
  panel(c, -w / 2, -18, w, 38, { kind: 'paper', r: 12 });
  drawMusubi(c, { x: -w / 2 + 26, y: 17, size: 40, t: k.time, mood: l[1], talk: t < 70 ? 0.5 + 0.5 * sin(t * 0.9) : 0, paddle: false });
  text(c, l[0], 20, 2, { size: 18, align: 'center', base: 'middle', color: PAL.ink });
  c.restore();
}
/** 点線の矢印(道すじ)。pts は折れ線 */
export function pathArrow(c: C2D, pts: [number, number][], col: string, t: number, a = 1): void {
  c.save();
  c.globalAlpha *= a;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [w, s] of [[9, PAL.paperL], [5, col]] as const) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.setLineDash([12, 13]);
    c.lineDashOffset = -t * 46;
    c.beginPath();
    for (const p of pts) c.lineTo(p[0], p[1]);
    c.stroke();
  }
  c.setLineDash([]);
  const e = pts[pts.length - 1];
  const f = pts[pts.length - 2];
  c.translate(e[0], e[1]);
  c.rotate(Math.atan2(e[1] - f[1], e[0] - f[0]));
  c.beginPath();
  c.moveTo(16, 0);
  c.lineTo(-7, -12);
  c.lineTo(-7, 12);
  c.closePath();
  c.fillStyle = col;
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 5;
  c.stroke();
  c.fill();
  c.restore();
}
export const arc = (x0: number, y0: number, x1: number, y1: number, up: number, n = 18): [number, number][] => {
  const p: [number, number][] = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    p.push([lerp(x0, x1, u), lerp(y0, y1, u) - up * 4 * u * (1 - u)]);
  }
  return p;
};
