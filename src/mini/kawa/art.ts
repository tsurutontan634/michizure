// 川下りの絵の部品。動かない物は焼いて使い回す
import { PAL, bake, fade, hash, mix, pattern, whenLost } from '../../art/ink.ts';

export type C2 = CanvasRenderingContext2D;
export const T = 38; // 1タイルの大きさ(px)
const TAU = Math.PI * 2;

const shelf = new Map<string, HTMLCanvasElement>();
whenLost(() => shelf.clear());
/** 中央を (0,0) にした絵を焼いて、(x,y) に貼る */
export function spr(c: C2, px: number, key: string, w: number, h: number, x: number, y: number, draw: (k: C2) => void): void {
  const id = `${key}@${px}`;
  let b = shelf.get(id);
  if (!b) {
    b = bake(w, h, px * 1.15, (k) => {
      k.translate(w / 2, h / 2);
      draw(k);
    });
    shelf.set(id, b);
  }
  c.drawImage(b, x - w / 2, y - h / 2, w, h);
}
const poly = (c: C2, p: readonly number[]): void => {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
};
const disc = (c: C2, x: number, y: number, rx: number, ry = rx, rot = 0): void => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
};

// ---- 舟 ----
export const BW = 74;
export const BL = 126;
const hull = (c: C2, g: number): void => {
  const w = BW / 2 + g;
  const l = BL / 2 + g;
  c.beginPath();
  c.moveTo(0, -l);
  c.bezierCurveTo(w * 0.72, -l * 0.78, w, -l * 0.36, w, l * 0.1);
  c.bezierCurveTo(w, l * 0.62, w * 0.86, l * 0.9, w * 0.62, l);
  c.lineTo(-w * 0.62, l);
  c.bezierCurveTo(-w * 0.86, l * 0.9, -w, l * 0.62, -w, l * 0.1);
  c.bezierCurveTo(-w, -l * 0.36, -w * 0.72, -l * 0.78, 0, -l);
  c.closePath();
};
const LOST = [2, 4, 1, 3, 0]; // 船板が割れていく順
export function boatHull(c: C2, px: number, planks: number): void {
  const n = Math.max(0, planks);
  spr(c, px, `舟${n}`, 100, 156, 0, 0, (k) => {
    hull(k, 5);
    k.fillStyle = PAL.paperL;
    k.fill();
    hull(k, 0);
    k.fillStyle = PAL.woodD;
    k.fill();
    k.save();
    hull(k, 0);
    k.clip();
    k.fillStyle = PAL.wood;
    k.fillRect(-BW / 2, -BL / 2, BW * 0.44, BL);
    k.restore();
    hull(k, -8);
    k.save();
    k.clip();
    k.fillStyle = PAL.woodX;
    k.fillRect(-60, -90, 120, 180);
    for (let i = 0; i < 5; i++) {
      const y = -46 + i * 21.5;
      const lost = LOST.slice(0, 5 - n).includes(i);
      if (lost) {
        k.fillStyle = PAL.waterD;
        k.fillRect(-60, y, 120, 20);
        k.fillStyle = PAL.waterL;
        for (let j = 0; j < 3; j++) k.fillRect(-26 + j * 19, y + 6 + (j % 2) * 6, 13, 2.6);
        k.fillStyle = PAL.woodL;
        poly(k, [-40, y, -22, y, -14, y + 7, -21, y + 11, -17, y + 20, -40, y + 20]);
        k.fill();
        poly(k, [40, y, 19, y, 23, y + 8, 14, y + 13, 24, y + 20, 40, y + 20]);
        k.fill();
      } else {
        k.fillStyle = i % 2 ? PAL.woodL : mix(PAL.woodL, PAL.strawL, 0.4);
        k.fillRect(-60, y, 120, 19.5);
        k.fillStyle = fade(PAL.woodD, 0.5);
        k.fillRect(-60, y + 16.5, 120, 3);
        k.fillRect(-20 + (i % 3) * 13, y + 5, 13, 1.6);
        if (n < 5 && (i + n) % 2 === 0) {
          // 割れ目と、貼った膏薬
          k.strokeStyle = PAL.woodX;
          k.lineWidth = 2;
          k.beginPath();
          k.moveTo(-16, y);
          k.lineTo(-9, y + 7);
          k.lineTo(-14, y + 12);
          k.lineTo(-7, y + 19);
          k.stroke();
        }
      }
    }
    k.restore();
    // ふちの光
    k.strokeStyle = fade(PAL.strawL, 0.85);
    k.lineWidth = 2.4;
    hull(k, -3);
    k.stroke();
    // へさきの朱の飾り
    k.fillStyle = PAL.red;
    poly(k, [0, -62, 11, -47, 0, -40, -11, -47]);
    k.fill();
    k.fillStyle = PAL.goldL;
    disc(k, 0, -49, 3.6);
    k.fill();
    if (n > 0 && n < 4) {
      // 絆創膏
      for (const [x, y, a] of [[24, 26, 0.6], [-25, -14, -0.5]] as const) {
        k.save();
        k.translate(x, y);
        k.rotate(a);
        k.fillStyle = PAL.paper;
        k.fillRect(-13, -4.5, 26, 9);
        k.fillStyle = PAL.paperD;
        k.fillRect(-4.5, -4.5, 9, 9);
        k.restore();
      }
    }
  });
}
/** 櫂。根元が (0,0)、外へ(+x)のびる。k は大きさ */
export function oar(c: C2, L: number, col: string, k = 1): void {
  c.lineCap = 'round';
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 9 * k;
  c.beginPath();
  c.moveTo(-L * 0.3, 0);
  c.lineTo(L * 0.7, 0);
  c.stroke();
  c.strokeStyle = PAL.woodD;
  c.lineWidth = 5.4 * k;
  c.stroke();
  c.beginPath();
  c.ellipse(L * 0.86, 0, L * 0.25, 9.5 * k, 0, 0, TAU);
  c.fillStyle = col;
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 3 * k;
  c.fill();
  c.stroke();
}

// ---- 岩 ----
/** 岩。mood 0=寝ている 1=ぶつけられて怒る */
export function rock(c: C2, px: number, r: number, kind: number, mood: number): void {
  const R = r * T * 1.22;
  spr(c, px, `岩${kind}${mood}${r}`, R * 2.9, R * 2.9, 0, 0, (k) => {
    const ring = (g: number, dy = 0): number[] => {
      const p: number[] = [];
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU + kind;
        const q = (R + g) * (0.9 + hash(i * 7 + kind * 31, 3) * 0.2);
        p.push(Math.cos(a) * q, Math.sin(a) * q * 0.95 + dy);
      }
      return p;
    };
    k.lineJoin = 'round';
    poly(k, ring(5, 5));
    k.fillStyle = PAL.paperL;
    k.fill();
    poly(k, ring(0, 4));
    k.fillStyle = PAL.stoneD;
    k.fill();
    poly(k, ring(-3, -2));
    k.fillStyle = PAL.stone;
    k.fill();
    k.save();
    poly(k, ring(-3, -2));
    k.clip();
    k.fillStyle = PAL.stoneL;
    disc(k, -R * 0.32, -R * 0.5, R * 0.72, R * 0.46, -0.5);
    k.fill();
    k.fillStyle = PAL.leafD;
    disc(k, R * 0.62, -R * 0.62, R * 0.42, R * 0.3, 0.7);
    k.fill();
    k.fillStyle = PAL.leaf;
    disc(k, R * 0.56, -R * 0.7, R * 0.33, R * 0.2, 0.7);
    k.fill();
    k.restore();
    // 顔
    const ey = R * 0.06;
    k.strokeStyle = PAL.ink;
    k.fillStyle = PAL.ink;
    k.lineCap = 'round';
    k.lineWidth = R * 0.085;
    if (mood) {
      for (const d of [-1, 1]) {
        k.fillStyle = PAL.white;
        disc(k, d * R * 0.32, ey, R * 0.19);
        k.fill();
        k.fillStyle = PAL.ink;
        disc(k, d * R * 0.3, ey + R * 0.03, R * 0.075);
        k.fill();
        k.beginPath();
        k.moveTo(d * R * 0.56, ey - R * 0.36);
        k.lineTo(d * R * 0.14, ey - R * 0.17);
        k.stroke();
      }
      k.fillStyle = PAL.redD;
      disc(k, 0, ey + R * 0.42, R * 0.2, R * 0.15);
      k.fill();
    } else {
      for (const d of [-1, 1]) {
        k.beginPath();
        k.arc(d * R * 0.31, ey - R * 0.06, R * 0.14, 0.25, Math.PI - 0.25);
        k.stroke();
      }
      k.beginPath();
      k.moveTo(-R * 0.1, ey + R * 0.36);
      k.lineTo(R * 0.12, ey + R * 0.34);
      k.stroke();
    }
    k.fillStyle = fade(PAL.pink, 0.5);
    for (const d of [-1, 1]) {
      disc(k, d * R * 0.55, ey + R * 0.22, R * 0.13, R * 0.08);
      k.fill();
    }
  });
}

// ---- 桃 ----
export function peach(c: C2, px: number, x: number, y: number, z = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  spr(c, px, '桃', 46, 48, 0, 0, (k) => {
    const body = (g: number): void => {
      k.beginPath();
      k.moveTo(0, -11 - g);
      k.bezierCurveTo(12 + g, -17 - g, 18 + g, 2, 9 + g * 0.6, 10 + g * 0.7);
      k.quadraticCurveTo(3, 15 + g, 0, 17 + g * 1.3);
      k.quadraticCurveTo(-3, 15 + g, -9 - g * 0.6, 10 + g * 0.7);
      k.bezierCurveTo(-18 - g, 2, -12 - g, -17 - g, 0, -11 - g);
      k.closePath();
    };
    k.fillStyle = PAL.leafD;
    disc(k, -8, -13, 8, 4, 0.5);
    k.fill();
    disc(k, 8, -13, 8, 4, -0.5);
    k.fill();
    body(3);
    k.fillStyle = PAL.paperL;
    k.fill();
    body(0);
    k.fillStyle = '#f7768e';
    k.fill();
    k.save();
    body(0);
    k.clip();
    k.fillStyle = '#ffc2c4';
    disc(k, -4, -3, 10, 11);
    k.fill();
    k.restore();
    k.strokeStyle = '#c93f63';
    k.lineWidth = 1.8;
    k.beginPath();
    k.moveTo(0, -10);
    k.quadraticCurveTo(5, 0, 1, 11);
    k.stroke();
    k.fillStyle = PAL.leaf;
    disc(k, -7, -13.5, 7, 3, 0.5);
    k.fill();
    disc(k, 7, -13.5, 7, 3, -0.5);
    k.fill();
  });
  c.restore();
}

// ---- 河童 ----
/** 河童の上半身(幅およそ90)。mood 0=にやり 1=やられた 2=飽きた。up は腕を上げて櫂をつかむ */
export function kappa(c: C2, px: number, mood: number): void {
  spr(c, px, `河童${mood}`, 120, 124, 0, 0, (k) => {
    const g = '#5fb35a';
    const gd = '#2f7a4c';
    k.lineJoin = 'round';
    // 甲羅
    k.fillStyle = PAL.paperL;
    disc(k, 0, 30, 39, 32);
    k.fill();
    k.fillStyle = PAL.leafD;
    disc(k, 0, 31, 35, 28);
    k.fill();
    // 腕
    for (const d of [-1, 1]) {
      k.strokeStyle = PAL.paperL;
      k.lineCap = 'round';
      k.lineWidth = 17;
      k.beginPath();
      k.moveTo(d * 24, 26);
      k.quadraticCurveTo(d * 48, 14, d * (mood === 1 ? 50 : 40), mood === 1 ? -24 : -8);
      k.stroke();
      k.strokeStyle = gd;
      k.lineWidth = 11;
      k.stroke();
    }
    k.fillStyle = PAL.strawL;
    disc(k, 0, 38, 19, 18);
    k.fill();
    // 髪
    k.fillStyle = PAL.paperL;
    disc(k, 0, -8, 40, 35);
    k.fill();
    k.fillStyle = PAL.nori;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU;
      poly(k, [Math.cos(a - 0.3) * 28, -14 + Math.sin(a - 0.3) * 20, Math.cos(a) * 40, -12 + Math.sin(a) * 31, Math.cos(a + 0.3) * 28, -14 + Math.sin(a + 0.3) * 20]);
      k.fill();
    }
    k.fillStyle = g;
    disc(k, 0, -3, 31, 28);
    k.fill();
    k.fillStyle = '#8ed46d';
    disc(k, -9, -9, 18, 13, -0.4);
    k.fill();
    // 皿
    k.fillStyle = PAL.nori;
    disc(k, 0, -25, 27, 11);
    k.fill();
    k.fillStyle = PAL.paperL;
    disc(k, 0, -28, 20, 8.5);
    k.fill();
    k.fillStyle = mood === 1 ? PAL.paperD : PAL.water;
    disc(k, 0, -28, 15, 5.6);
    k.fill();
    // 目
    k.strokeStyle = PAL.ink;
    k.lineWidth = 3.4;
    for (const d of [-1, 1]) {
      if (mood === 1) {
        k.beginPath();
        k.moveTo(d * 13 - 6, -10);
        k.lineTo(d * 13 + 6, 0);
        k.moveTo(d * 13 + 6, -10);
        k.lineTo(d * 13 - 6, 0);
        k.stroke();
      } else {
        k.fillStyle = PAL.white;
        disc(k, d * 13, -6, 9, mood === 2 ? 5 : 9);
        k.fill();
        k.fillStyle = PAL.ink;
        disc(k, d * 11, -5, 4.2, mood === 2 ? 3 : 4.2);
        k.fill();
        if (mood === 0) {
          k.beginPath();
          k.moveTo(d * 23, -19);
          k.lineTo(d * 5, -13);
          k.stroke();
        }
      }
    }
    // くちばし
    k.fillStyle = PAL.goldD;
    disc(k, 0, 13, 17, 9);
    k.fill();
    k.fillStyle = PAL.gold;
    disc(k, 0, 9.5, 16, 6.5);
    k.fill();
    if (mood === 0) {
      k.fillStyle = PAL.redD;
      disc(k, 0, 15.5, 10, 3.4);
      k.fill();
    }
  });
}

// ---- 岸の物 ----
export function tree(c: C2, px: number, kind: number): void {
  spr(c, px, `木${kind}`, 128, 134, 0, 0, (k) => {
    const cols = [
      [PAL.pine, PAL.leafD, PAL.leaf],
      ['#8a2f5a', '#d9568a', '#ff9eb0'],
      ['#9c3a1e', PAL.orange, PAL.gold],
      ['#2a2a50', '#4a4a80', '#6e6eaa'],
    ][kind];
    k.fillStyle = PAL.shadow;
    disc(k, 8, 14, 46, 40);
    k.fill();
    const puff = (r: number, dx: number, dy: number, col: string): void => {
      k.fillStyle = col;
      k.beginPath();
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * TAU;
        const q = r * (1 + 0.09 * Math.abs(Math.sin(a * 4.5 + kind)));
        k.lineTo(dx + Math.cos(a) * q, dy + Math.sin(a) * q);
      }
      k.fill();
    };
    puff(45, 0, 2, PAL.paperL);
    puff(42, 0, 3, cols[0]);
    puff(33, -3, -4, cols[1]);
    puff(19, -9, -12, cols[2]);
  });
}
/** 灯籠。lit で灯る */
export function lamp(c: C2, px: number, lit: boolean): void {
  spr(c, px, `灯籠${lit ? 1 : 0}`, 90, 116, 0, 0, (k) => {
    if (lit) {
      const g = k.createRadialGradient(0, -8, 4, 0, -8, 45);
      g.addColorStop(0, fade(PAL.glow, 0.85));
      g.addColorStop(1, fade(PAL.glow, 0));
      k.fillStyle = g;
      k.fillRect(-45, -58, 90, 100);
    }
    const part = (p: number[], col: string): void => {
      poly(k, p);
      k.lineJoin = 'round';
      k.strokeStyle = PAL.paperL;
      k.lineWidth = 6;
      k.stroke();
      k.fillStyle = col;
      k.fill();
    };
    const a = [[-9, 12, 9, 12, 13, 48, -13, 48], [-20, 6, 20, 6, 16, 15, -16, 15], [-15, -18, 15, -18, 15, 8, -15, 8], [-28, -18, 0, -40, 28, -18]];
    a.forEach((p) => part(p, PAL.stoneD));
    a.forEach((p, i) => {
      poly(k, p);
      k.fillStyle = i === 2 ? (lit ? PAL.lantern : PAL.inkL) : i % 2 ? PAL.stoneL : PAL.stone;
      k.fill();
    });
    if (lit) {
      k.fillStyle = PAL.glow;
      disc(k, 0, -5, 8, 10);
      k.fill();
    }
  });
}
export function chochin(c: C2, px: number, x: number, y: number, z = 1, col = 0): void {
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  spr(c, px, `提灯${col}`, 34, 44, 0, 0, (k) => {
    const main = col ? PAL.paper : PAL.red;
    k.fillStyle = PAL.ink;
    k.fillRect(-7, -17, 14, 34);
    k.fillStyle = main;
    disc(k, 0, 0, 13, 14);
    k.fill();
    k.fillStyle = col ? PAL.white : PAL.orange;
    disc(k, -2, -1, 8, 11);
    k.fill();
    k.fillStyle = col ? PAL.glow : PAL.goldL;
    disc(k, -2, 1, 4.5, 7);
    k.fill();
  });
  c.restore();
}

// ---- 滝の場面(横から見る) ----
export function fallScene(c: C2, px: number): void {
  spr(c, px, '滝の夜', 960, 540, 480, 270, (k) => {
    k.translate(-480, -270);
    const g = k.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, '#171638');
    g.addColorStop(0.55, '#3b2f73');
    g.addColorStop(1, '#8a4f8f');
    k.fillStyle = g;
    k.fillRect(0, 0, 960, 540);
    k.fillStyle = PAL.goldL;
    for (let i = 0; i < 70; i++) {
      const r = 0.8 + hash(i, 4) * 1.6;
      disc(k, hash(i, 1) * 960, hash(i, 2) * 330, r);
      k.fill();
    }
    // 大きな月
    for (const [r, a] of [[205, 0.1], [176, 0.16]] as const) {
      k.fillStyle = fade(PAL.goldL, a);
      disc(k, 560, 190, r);
      k.fill();
    }
    k.fillStyle = PAL.paperL;
    disc(k, 560, 190, 150);
    k.fill();
    k.fillStyle = PAL.goldL;
    disc(k, 560, 190, 145);
    k.fill();
    k.fillStyle = mix(PAL.goldL, PAL.gold, 0.45);
    for (const [x, y, r] of [[498, 150, 26], [600, 262, 32], [640, 170, 17], [540, 250, 14], [585, 108, 12]] as const) {
      disc(k, x, y, r, r * 0.9);
      k.fill();
    }
    // 山
    for (const [y, col, sd] of [[372, '#4a3a80', 1], [412, '#33295f', 9]] as const) {
      k.fillStyle = col;
      k.beginPath();
      k.moveTo(0, 540);
      for (let x = 0; x <= 960; x += 60) k.quadraticCurveTo(x + 30, y - 46 * hash(x, sd), x + 60, y + 14 * hash(x + 60, sd + 1));
      k.lineTo(960, 540);
      k.fill();
    }
    // 向こう岸の見物の屋台
    for (let i = 0; i < 5; i++) {
      const x = 520 + i * 96;
      k.fillStyle = PAL.nightX;
      k.fillRect(x, 402, 66, 40);
      k.fillStyle = fade(PAL.lantern, 0.95);
      k.fillRect(x + 7, 412, 52, 22);
      for (let j = 0; j < 6; j++) {
        k.fillStyle = j % 2 ? PAL.paper : i % 2 ? PAL.zure : PAL.red;
        k.fillRect(x - 5 + j * 12.7, 392, 12.7, 16);
      }
      k.fillStyle = PAL.nightX;
      disc(k, x + 20, 432, 8, 9);
      k.fill();
      disc(k, x + 44, 434, 7, 8);
      k.fill();
    }
    // 滝つぼ
    k.fillStyle = PAL.indigoD;
    k.fillRect(0, 438, 960, 102);
    k.fillStyle = pattern(k, 'seigaiha', fade(PAL.indigoL, 0.5), 0.9);
    k.fillRect(0, 446, 960, 94);
    k.fillStyle = fade(PAL.goldL, 0.45);
    for (let i = 0; i < 9; i++) k.fillRect(560 - 90 + hash(i, 7) * 60 - i * 3, 450 + i * 10, 110 + hash(i, 8) * 60, 3.4);
    // 崖
    const cliff = (dx: number, col: string): void => {
      k.fillStyle = col;
      poly(k, [0, 262, 186 + dx, 262, 200 + dx, 300, 188 + dx, 360, 208 + dx, 410, 196 + dx, 470, 0, 470]);
      k.fill();
    };
    cliff(8, PAL.paperL);
    cliff(0, '#3a2c55');
    k.fillStyle = '#574173';
    poly(k, [0, 270, 40, 270, 52, 340, 36, 420, 44, 470, 0, 470]);
    k.fill();
  });
}

/** 花火。q は 0〜1 の進み */
export function firework(c: C2, x: number, y: number, r: number, q: number, col: string): void {
  if (q <= 0 || q >= 1) return;
  const g = 1 - (1 - q) * (1 - q) * (1 - q);
  c.save();
  c.globalAlpha = Math.min(1, (1 - q) * 2);
  c.lineCap = 'round';
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 10 : 18;
    c.strokeStyle = ring ? PAL.paperL : col;
    c.lineWidth = ring ? 4 : 5.5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const R = r * g * (ring ? 0.55 : 1);
      c.beginPath();
      c.moveTo(x + Math.cos(a) * R * (0.55 + q * 0.35), y + Math.sin(a) * R * (0.55 + q * 0.35) + q * q * 24);
      c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R + q * q * 30);
      c.stroke();
    }
  }
  c.restore();
}
