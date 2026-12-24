// 縁日「ふたり射的」の景品の絵。(0,0) が真ん中。動かない物なので、画面の細かさごとに焼いておく。
import { PAL, bake, fade, mix, pattern, whenLost } from '../../art/ink.ts';
import { text } from '../../art/ui.ts';
import { cut } from '../matsuri.ts';
import type { C2D } from '../matsuri.ts';
import { BOX, DARUMA, FUNE, FUSEN, KASHI, KIND, KINGYO, KITSUNE, NEKO, SAIFU } from './core.ts';

const PI2 = Math.PI * 2;
const rr = (x: number, y: number, w: number, h: number, r: number) => (c: C2D) => c.roundRect(x, y, w, h, r);
const oval = (x: number, y: number, a: number, b = a, rot = 0) => (c: C2D) => {
  c.moveTo(x + a * Math.cos(rot), y + a * Math.sin(rot));
  c.ellipse(x, y, a, b, rot, 0, PI2);
};
const dot = (c: C2D, x: number, y: number, a: number, col: string, b = a, rot = 0): void => {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, a, b, rot, 0, PI2);
  c.fill();
};
const stroke = (c: C2D, col: string, w: number, f: (c: C2D) => void): void => {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  f(c);
  c.stroke();
};

/** 箱。正面と、上のふたの面 */
function box(c: C2D, w: number, h: number, col: string, dark: string, light: string, body: () => void): void {
  const l = -w / 2;
  const t = -h / 2;
  const d = h * 0.2;
  cut(c, (k) => (k.moveTo(l + d * 0.7, t), k.lineTo(-l - d * 0.7, t), k.lineTo(-l, t + d), k.lineTo(-l, -t), k.lineTo(l, -t), k.lineTo(l, t + d), k.closePath()), col, { edge: 3, dark, k: 6 });
  c.fillStyle = light;
  c.beginPath();
  c.moveTo(l + d * 0.7, t);
  c.lineTo(-l - d * 0.7, t);
  c.lineTo(-l, t + d);
  c.lineTo(l, t + d);
  c.fill();
  c.save();
  c.beginPath();
  c.rect(l, t + d, w, h - d);
  c.clip();
  body();
  c.restore();
  c.fillStyle = fade(PAL.ink, 0.16);
  c.fillRect(l, t + d, w, 2.5);
}
const label = (c: C2D, s: string, x: number, y: number, size: number, color: string, stroke = ''): void => {
  text(c, s, x, y, { size, font: 'head', align: 'center', base: 'middle', color, ...(stroke ? { stroke, strokeW: size * 0.2 } : {}) });
};

const DRAW: Record<number, (c: C2D, v: number, hurt: boolean) => void> = {
  [BOX](c, v) {
    const [a, b, l, s] = [
      [PAL.gold, PAL.goldD, PAL.goldL, '飴'],
      [PAL.zure, PAL.zureD, PAL.zureL, '豆'],
      [PAL.purple, PAL.purpleD, PAL.purpleL, '餡'],
    ][v];
    box(c, 50, 44, a, b, l, () => {
      c.fillStyle = PAL.paperL;
      c.fillRect(-25, 14, 50, 3);
      dot(c, 0, 2, 12.5, PAL.paperL);
      label(c, s, 0, 2.5, 16, b);
    });
  },
  [KASHI](c, v) {
    const [a, b, l, s, p] = [
      [PAL.red, PAL.redD, PAL.redL, 'ラムネ', 'ichimatsu'],
      [PAL.indigo, PAL.indigoD, PAL.indigoL, '金平糖', 'asanoha'],
      [PAL.leaf, PAL.leafD, PAL.leafL, 'せんべい', 'seigaiha'],
    ][v] as [string, string, string, string, 'ichimatsu'];
    box(c, 88, 68, a, b, l, () => {
      c.fillStyle = pattern(c, p, fade(PAL.paperL, 0.26), 0.55);
      c.fillRect(-44, -24, 88, 60);
      cut(c, rr(-36, -9, 72, 27, 6), PAL.paperL, { edge: 0 });
      stroke(c, a, 2, rr(-33, -6, 66, 21, 4));
      label(c, s, 0, 5, s.length > 3 ? 14.5 : 18, b);
    });
    // 熨斗の結び
    cut(c, (k) => (oval(-8, -24, 8, 5, 0.4)(k), oval(8, -24, 8, 5, -0.4)(k)), PAL.gold, { edge: 2, dark: PAL.goldD, k: 3 });
    dot(c, 0, -23, 4, PAL.goldL);
  },
  [DARUMA](c, _v, hurt) {
    cut(c, (k) => (k.moveTo(0, -33), k.bezierCurveTo(24, -33, 33, -12, 33, 4), k.bezierCurveTo(33, 24, 18, 33, 0, 33), k.bezierCurveTo(-18, 33, -33, 24, -33, 4), k.bezierCurveTo(-33, -12, -24, -33, 0, -33)), PAL.red, { edge: 3, dark: PAL.redD, light: PAL.redL, k: 8, kl: 3 });
    cut(c, (k) => (k.moveTo(0, -19), k.bezierCurveTo(30, -30, 30, 9, 0, 9), k.bezierCurveTo(-30, 9, -30, -30, 0, -19)), PAL.paper, { edge: 0, dark: PAL.paperD, k: 3 });
    for (const q of [-1, 1]) {
      dot(c, q * 9.5, -7, 6.6, PAL.white);
      stroke(c, PAL.ink, 1.6, (k) => k.ellipse(q * 9.5, -7, 6.6, 6.6, 0, 0, PI2));
      // 1発当たると、片目が入る
      if (hurt && q < 0) dot(c, q * 9.5, -7, 4.6, PAL.ink), dot(c, q * 9.5 - 1.5, -8.6, 1.4, PAL.white);
      stroke(c, PAL.ink, 4, (k) => (k.moveTo(q * 3.5, -15), k.quadraticCurveTo(q * 11, hurt ? -24 : -21, q * 19, -15)));
    }
    stroke(c, PAL.ink, 2.4, (k) => (k.moveTo(-9, 2), k.quadraticCurveTo(-4, -2, 0, 1.6), k.quadraticCurveTo(4, -2, 9, 2)));
    stroke(c, PAL.ink, 1.8, (k) => (hurt ? k.ellipse(0, 5.4, 2.4, 2, 0, 0, PI2) : (k.moveTo(-3, 5.6), k.lineTo(3, 5.6))));
    label(c, '福', 0, 20.5, 14, PAL.goldL);
    for (const q of [-1, 1]) stroke(c, PAL.gold, 2.2, (k) => (k.moveTo(q * 13, 15), k.quadraticCurveTo(q * 25, 13, q * 24, 23)));
    if (hurt) plaster(c, 18, -22, 0.6);
  },
  [NEKO](c, _v, hurt) {
    // 上げた手は体の後ろ、耳、体、頭の順
    cut(c, (k) => (oval(27, -20, 8, 10)(k), k.moveTo(19, -16), k.lineTo(35, -16), k.lineTo(29, 10), k.lineTo(14, 10)), PAL.rice, { edge: 3, dark: PAL.riceD, k: 4 });
    cut(c, (k) => (k.moveTo(-22, 40), k.bezierCurveTo(-34, 20, -22, 0, 0, 0), k.bezierCurveTo(22, 0, 34, 20, 22, 40), k.closePath()), PAL.rice, { edge: 3, dark: PAL.riceD, k: 6 });
    cut(c, (k) => {
      k.moveTo(-25, -16);
      k.lineTo(-25, -40);
      k.lineTo(-9, -32);
      k.quadraticCurveTo(0, -34, 9, -32);
      k.lineTo(25, -40);
      k.lineTo(25, -16);
      k.bezierCurveTo(27, 2, 12, 8, 0, 8);
      k.bezierCurveTo(-12, 8, -27, 2, -25, -16);
    }, PAL.rice, { edge: 3, dark: PAL.riceD, k: 5 });
    for (const q of [-1, 1]) {
      c.fillStyle = PAL.redL;
      c.beginPath();
      c.moveTo(q * 21.5, -33);
      c.lineTo(q * 21.5, -23);
      c.lineTo(q * 13.5, -28);
      c.fill();
      if (hurt) stroke(c, PAL.ink, 2.6, (k) => (k.moveTo(q * 7, -17), k.lineTo(q * 15, -9), k.moveTo(q * 15, -17), k.lineTo(q * 7, -9)));
      else stroke(c, PAL.ink, 2.8, (k) => (k.moveTo(q * 5.5, -11), k.quadraticCurveTo(q * 11, -18, q * 16.5, -11)));
      stroke(c, fade(PAL.ink, 0.5), 1.3, (k) => (k.moveTo(q * 17, -5), k.lineTo(q * 25, -7), k.moveTo(q * 17, -2), k.lineTo(q * 25, -1)));
      dot(c, q * 15, -5, 3.6, fade(PAL.pink, 0.8), 2.4);
    }
    c.fillStyle = PAL.umeD;
    c.fillRect(-1.8, -9, 3.6, 2.8);
    stroke(c, PAL.ink, 1.8, (k) => (k.moveTo(-5, -4), k.quadraticCurveTo(-2.4, -1, 0, -5), k.quadraticCurveTo(2.4, -1, 5, -4)));
    c.fillStyle = PAL.red;
    c.fillRect(-17, 6, 34, 6);
    dot(c, 0, 12, 4.6, PAL.gold);
    cut(c, oval(-3, 25, 10.5, 13), PAL.gold, { edge: 0, dark: PAL.goldD, light: PAL.goldL, k: 3, kl: 2 });
    label(c, '福', -3, 25.5, 12, PAL.woodD);
    cut(c, oval(-19, 20, 7, 8), PAL.rice, { edge: 1.5, dark: PAL.riceD, k: 3 });
  },
  [FUNE](c, v) {
    const [col, d] = [[PAL.red, PAL.redD], [PAL.purple, PAL.purpleD], [PAL.zure, PAL.zureD]][v];
    stroke(c, PAL.woodD, 4, (k) => (k.moveTo(2, 14), k.lineTo(2, -27)));
    cut(c, (k) => (k.moveTo(-26, -24), k.quadraticCurveTo(2, -30, 30, -24), k.quadraticCurveTo(38, -8, 28, 8), k.quadraticCurveTo(2, 2, -24, 8), k.quadraticCurveTo(-16, -8, -26, -24)), PAL.paperL, { edge: 3, dark: PAL.paperD, k: 5 });
    dot(c, 6, -9, 10.5, col);
    label(c, '宝', 6, -8.5, 14, PAL.paperL);
    cut(c, (k) => (k.moveTo(-44, 0), k.quadraticCurveTo(-40, 11, -30, 11), k.lineTo(32, 11), k.quadraticCurveTo(42, 9, 44, -3), k.quadraticCurveTo(42, 24, 26, 28), k.lineTo(-26, 28), k.quadraticCurveTo(-42, 24, -44, 0)), col, { edge: 3, dark: d, k: 5 });
    c.fillStyle = PAL.gold;
    c.fillRect(-33, 14, 66, 3.6);
    for (let i = -2; i <= 2; i++) dot(c, i * 13, 22, 2.4, PAL.goldL);
  },
  [KINGYO](c, v) {
    const [col, d, l] = [[PAL.michi, PAL.michiD, PAL.michiL], [PAL.ink, '#160e1a', PAL.inkL], [PAL.orange, PAL.redD, PAL.goldL]][v];
    // 右向き
    cut(c, (k) => (k.moveTo(-10, 0), k.bezierCurveTo(-20, -24, -36, -20, -33, -12), k.quadraticCurveTo(-26, -6, -28, 0), k.quadraticCurveTo(-26, 8, -33, 14), k.bezierCurveTo(-34, 22, -18, 22, -10, 4)), l, { edge: 3, dark: col, k: 4 });
    cut(c, (k) => (k.moveTo(-4, -12), k.quadraticCurveTo(4, -24, 14, -17), k.lineTo(12, -8)), l, { edge: 2.5 });
    cut(c, oval(10, 1, 23, 16), col, { edge: 3, dark: d, light: l, k: 5, kl: 2.5 });
    for (let i = 0; i < 3; i++) stroke(c, fade(l, 0.7), 1.8, (k) => k.arc(-2 + i * 7, 2, 5, -1.1, 1.1));
    dot(c, 23, -3, 6, PAL.white);
    dot(c, 24.4, -3, 3.4, PAL.ink);
    dot(c, 23, -4.6, 1.2, PAL.white);
    dot(c, 32, 5, 2.2, d, 1.7);
    cut(c, (k) => (k.moveTo(8, 8), k.quadraticCurveTo(-2, 14, -4, 21), k.quadraticCurveTo(10, 20, 15, 10)), l, { edge: 2 });
  },
  [FUSEN](c, v) {
    // 紙風船
    const set = [[PAL.red, PAL.paperL, PAL.gold], [PAL.zure, PAL.paperL, PAL.pink], [PAL.purple, PAL.goldL, PAL.zureL]][v];
    cut(c, oval(0, -4, 24, 24), PAL.paperL, { edge: 3 });
    c.save();
    c.beginPath();
    oval(0, -4, 24)(c);
    c.clip();
    for (let i = 0; i < 6; i++) {
      c.fillStyle = set[i % 3];
      c.beginPath();
      c.ellipse(0, -4, 24 - i * 8 > 0 ? 24 - i * 8 : 0.1, 26, 0, 0, PI2);
      if (i < 3) c.fill();
    }
    c.fillStyle = fade(PAL.ink, 0.16);
    c.beginPath();
    c.rect(-30, -34, 60, 60);
    c.ellipse(-6, -11, 25, 25, 0, 0, PI2, true);
    c.fill();
    c.restore();
    dot(c, 0, -26, 6, PAL.paperL, 3);
    dot(c, -9, -13, 3, fade(PAL.white, 0.9), 5, 0.5);
    stroke(c, PAL.paperL, 1.8, (k) => (k.moveTo(0, 20), k.quadraticCurveTo(6, 25, 0, 29)));
  },
  [KITSUNE](c) {
    // 金の狐。座って、しっぽを立てる
    cut(c, (k) => (k.moveTo(12, 34), k.bezierCurveTo(46, 34, 36, -2, 24, -14), k.bezierCurveTo(20, 4, 8, 8, 6, 24)), PAL.gold, { edge: 3, dark: PAL.goldD, light: PAL.goldL, k: 5, kl: 3 });
    cut(c, (k) => (k.moveTo(24, -15), k.quadraticCurveTo(33, -5, 32, 4), k.quadraticCurveTo(24, 0, 20, -2)), PAL.paperL, { edge: 0 });
    cut(c, (k) => (k.moveTo(-20, 37), k.bezierCurveTo(-24, 14, -14, 2, 0, 2), k.bezierCurveTo(14, 2, 22, 14, 18, 37), k.closePath()), PAL.gold, { edge: 3, dark: PAL.goldD, k: 5 });
    cut(c, (k) => (k.moveTo(-9, 37), k.quadraticCurveTo(-12, 14, 0, 12), k.quadraticCurveTo(10, 14, 7, 37)), PAL.paperL, { edge: 0 });
    cut(c, (k) => (k.moveTo(-29, -37), k.lineTo(-10, -25), k.lineTo(8, -25), k.lineTo(27, -37), k.quadraticCurveTo(30, -14, 20, -4), k.lineTo(-1, 13), k.lineTo(-22, -4), k.quadraticCurveTo(-32, -14, -29, -37)), PAL.gold, { edge: 3, dark: PAL.goldD, light: PAL.goldL, k: 5, kl: 3 });
    cut(c, (k) => (k.moveTo(-24, -5), k.quadraticCurveTo(-8, -6, -1, -1), k.quadraticCurveTo(6, -6, 22, -5), k.lineTo(-1, 13)), PAL.paperL, { edge: 0 });
    for (const q of [-1, 1]) {
      stroke(c, PAL.ink, 2.8, (k) => (k.moveTo(-1 + q * 6, -9), k.quadraticCurveTo(-1 + q * 12, -16, -1 + q * 18, -13)));
      c.fillStyle = PAL.red;
      c.beginPath();
      c.moveTo(-1 + q * 25, -32);
      c.lineTo(-1 + q * 24, -22);
      c.lineTo(-1 + q * 14, -25.5);
      c.fill();
      stroke(c, PAL.red, 2, (k) => (k.moveTo(-1 + q * 12, -2), k.lineTo(-1 + q * 18, -4)));
    }
    dot(c, -1, 10, 3.6, PAL.ink, 2.8);
    dot(c, -1, -20, 3.6, PAL.red);
  },
  [SAIFU](c, v) {
    // がま口。持ち主の顔は、あとで重ねる
    const [a, b, l] = v ? [PAL.zure, PAL.zureD, PAL.zureL] : [PAL.michi, PAL.michiD, PAL.michiL];
    cut(c, (k) => (k.moveTo(-20, -11), k.bezierCurveTo(-34, 0, -34, 24, -18, 24), k.lineTo(18, 24), k.bezierCurveTo(34, 24, 34, 0, 20, -11), k.closePath()), a, { edge: 3, dark: b, light: l, k: 6, kl: 3 });
    cut(c, rr(-23, -15, 46, 7, 3), PAL.gold, { edge: 2, dark: PAL.goldD, k: 2.5 });
    cut(c, (k) => (oval(-4, -19, 4.6)(k), oval(5, -20, 4.6)(k)), PAL.goldL, { edge: 2, dark: PAL.goldD, k: 2.5 });
  },
};
/** ばんそうこう */
function plaster(c: C2D, x: number, y: number, r: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(r);
  for (const q of [0.8, -0.8]) {
    c.save();
    c.rotate(q);
    cut(c, rr(-9, -3, 18, 6, 3), PAL.strawL, { edge: 0.8, rim: PAL.strawD });
    c.restore();
  }
  c.restore();
}

const baked = new Map<string, HTMLCanvasElement>();
whenLost(() => baked.clear());
const PAD = 8;
/** 景品をひとつ。真ん中が (0,0) */
export function goods(c: C2D, k: number, v: number, hurt: boolean, px: number): void {
  const { w, h } = KIND[k];
  const key = `${k}/${v}/${hurt}/${px}`;
  let b = baked.get(key);
  if (!b) {
    b = bake(w + PAD * 2, h + PAD * 2, px * 1.15, (z) => {
      z.translate(w / 2 + PAD, h / 2 + PAD);
      DRAW[k](z, v, hurt);
    });
    baked.set(key, b);
  }
  c.drawImage(b, -w / 2 - PAD, -h / 2 - PAD, w + PAD * 2, h + PAD * 2);
}

// ───────── 店のおやじ ─────────
export interface OyajiPose {
  x: number;
  /** あごの下の高さ */
  y: number;
  scale: number;
  t: number;
  mood: 'hum' | 'ouch' | 'cry' | 'laugh' | 'nod';
  /** たんこぶの数と、おでこのコルク */
  bumps: number;
  cork?: boolean;
  dir?: number;
}
/** 半身のおやじ。顔の真ん中は (x, y-30*scale) あたり */
export function oyaji(c: C2D, o: OyajiPose): void {
  const skin = o.mood === 'ouch' ? mix('#f0b98a', PAL.red, 0.45) : '#f0b98a';
  const skinD = mix(skin, PAL.woodD, 0.35);
  const s = Math.sin;
  c.save();
  c.translate(o.x, o.y);
  c.scale(o.scale, o.scale);
  const sway = o.mood === 'cry' ? s(o.t * 16) * 1.6 : o.mood === 'laugh' ? s(o.t * 14) * 1.2 : s(o.t * 3) * 0.8;
  // 法被
  cut(c, (k) => (k.moveTo(-26, -4), k.quadraticCurveTo(-52, 4, -54, 34), k.lineTo(-56, 130), k.lineTo(56, 130), k.lineTo(54, 34), k.quadraticCurveTo(52, 4, 26, -4), k.closePath()), PAL.indigo, { edge: 3.5, dark: PAL.indigoD, light: PAL.indigoL, k: 9, kl: 3 });
  c.fillStyle = PAL.paper;
  c.beginPath();
  c.moveTo(-15, -5);
  c.lineTo(15, -5);
  c.lineTo(0, 34);
  c.fill();
  for (const q of [-1, 1]) {
    c.fillStyle = PAL.red;
    c.beginPath();
    c.moveTo(q * 13, -7);
    c.lineTo(q * 22, -7);
    c.lineTo(q * 7, 40);
    c.lineTo(q * 7, 130);
    c.lineTo(q * -1, 130);
    c.lineTo(q * -1, 36);
    c.fill();
  }
  c.save();
  c.translate(sway, o.mood === 'hum' || o.mood === 'nod' ? s(o.t * 3 + 1) * 1 : 0);
  // 耳・頭
  cut(c, (k) => (oval(-30, -26, 7, 9)(k), oval(30, -26, 7, 9)(k)), skin, { edge: 3, dark: skinD, k: 4 });
  cut(c, (k) => (k.moveTo(0, -66), k.bezierCurveTo(26, -66, 32, -46, 31, -26), k.bezierCurveTo(31, -4, 16, 6, 0, 6), k.bezierCurveTo(-16, 6, -31, -4, -31, -26), k.bezierCurveTo(-32, -46, -26, -66, 0, -66)), skin, { edge: 3.5, dark: skinD, k: 6 });
  dot(c, -11, -58, 6, fade(PAL.white, 0.7), 3, -0.5);
  // ねじり鉢巻き
  cut(c, (k) => (k.moveTo(-32, -44), k.quadraticCurveTo(0, -56, 32, -44), k.lineTo(32, -36), k.quadraticCurveTo(0, -48, -32, -36), k.closePath()), PAL.paperL, { edge: 1.5, rim: PAL.redD });
  for (let i = -3; i <= 3; i++) stroke(c, PAL.red, 2.4, (k) => (k.moveTo(i * 9 - 2, -50 + i * i * 0.7), k.lineTo(i * 9 + 3, -43 + i * i * 0.7)));
  cut(c, (k) => (oval(35, -48, 7, 4, -0.6)(k), oval(36, -38, 7, 4, 0.5)(k)), PAL.paperL, { edge: 1.5, rim: PAL.redD });
  // たんこぶ
  for (let i = 0; i < Math.min(3, o.bumps); i++) {
    const bx = [2, -14, 16][i];
    const by = [-69, -65, -64][i];
    cut(c, oval(bx, by, 8, 9), PAL.redL, { edge: 2.5, dark: PAL.red, k: 4 });
    dot(c, bx - 2, by - 3, 2.4, fade(PAL.white, 0.85), 1.6);
  }
  // 顔つき
  for (const q of [-1, 1]) {
    const up = o.mood === 'cry' ? -5 : o.mood === 'ouch' ? 4 : 0;
    stroke(c, PAL.ink, 5, (k) => (k.moveTo(q * 6, -31 + up), k.quadraticCurveTo(q * 13, -37, q * 21, -32 - up)));
    if (o.mood === 'ouch') stroke(c, PAL.ink, 3, (k) => (k.moveTo(q * 18, -27), k.lineTo(q * 9, -22), k.lineTo(q * 18, -17)));
    else if (o.mood === 'laugh' || o.mood === 'nod') stroke(c, PAL.ink, 3, (k) => (k.moveTo(q * 7, -20), k.quadraticCurveTo(q * 13, -28, q * 19, -20)));
    else if (o.mood === 'cry') {
      stroke(c, PAL.ink, 3, (k) => (k.moveTo(q * 7, -23), k.quadraticCurveTo(q * 13, -17, q * 19, -23)));
      cut(c, (k) => (k.moveTo(q * 10, -19), k.lineTo(q * 17, -19), k.lineTo(q * 21, 8 + s(o.t * 20) * 2), k.lineTo(q * 12, 8)), PAL.waterL, { edge: 1.2 });
    } else {
      dot(c, q * 12, -22, 5.6, PAL.white);
      dot(c, q * 12 + (o.dir ?? 0) * 2, -22, 3, PAL.ink);
    }
    dot(c, q * 21, -11, 5, fade(PAL.redL, 0.55), 3.4);
  }
  cut(c, oval(0, -13, 6.5, 5), mix(skin, PAL.redL, 0.3), { edge: 0, dark: skinD, k: 3 });
  // ひげ・口
  cut(c, (k) => (k.moveTo(0, -8), k.quadraticCurveTo(12, -11, 19, -1), k.quadraticCurveTo(8, 0, 0, -3), k.quadraticCurveTo(-8, 0, -19, -1), k.quadraticCurveTo(-12, -11, 0, -8)), PAL.inkL, { edge: 0 });
  if (o.mood === 'hum') dot(c, 0, 0, 2.6, PAL.umeD, 2.2);
  else cut(c, (k) => k.ellipse(0, 0, o.mood === 'nod' ? 5 : 9, o.mood === 'nod' ? 2 : 5 + Math.abs(s(o.t * 12)) * 1.6, 0, 0, PI2), PAL.umeD, { edge: 0 });
  if (o.cork) corkAt(c, 0, -37, 9, 0.15);
  c.restore();
  c.restore();
}

/** コルクの弾。r は半径 */
export function corkAt(c: C2D, x: number, y: number, r: number, rot: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(r / 10, r / 10);
  cut(c, (k) => (k.moveTo(-8, -10), k.lineTo(8, -10), k.lineTo(10.5, 10), k.lineTo(-10.5, 10), k.closePath()), PAL.woodL, { edge: 2.6, dark: PAL.wood, light: PAL.strawL, k: 5, kl: 2.4 });
  dot(c, -3, -2, 1.5, PAL.woodD);
  dot(c, 3, 3, 1.8, PAL.woodD);
  dot(c, 2, -5, 1.1, PAL.woodD);
  c.restore();
}
