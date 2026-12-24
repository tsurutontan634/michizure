// 境内の入口と立て札の絵。章の鳥居は、くぐる所がその章の景色をのぞく箱庭になっている。
import type { EntDef } from '../../plat/level.ts';
import type { Ent } from '../../plat/state.ts';
import { PAL, fade, hash, mix, pattern, pen } from '../ink.ts';
import { getTheme } from '../theme.ts';
import type { Theme } from '../theme.ts';
import { keyText } from '../../game/labels.ts';
import { bubble, text } from '../ui.ts';
import {
  TAU, circle, clamp, cos, face, fitting, flat, glowAt, grain, inner, lampion, lerp, plank, poly, put, putAt, rope, rr, sagPts, shide, sin, slab, spr, stud,
  tassel, twinkle, wire,
} from './kit.ts';
import type { C2D, PropCtx, PropDraw, Spr } from './kit.ts';
import { RIM, plaque, torii } from './floor.ts';
import type { ToriiLook } from './floor.ts';

// ======== 章の箱庭 ========
// 開口は x -30〜30、y -62〜0。奥から平らな紙を数枚重ねるだけにして、前に立つ主役より目立たせない

type Mini = (c: C2D, t: Theme) => void;
const hill = (y: number, a: number, off: number, col: string, n = 1): void => {
  const p = new Path2D();
  p.moveTo(-34, 4);
  for (let i = 0; i <= 16; i++) {
    const x = -34 + i * 4.25;
    p.lineTo(x, y - a * (0.5 + 0.5 * sin(x * 0.075 * n + off)));
  }
  p.lineTo(34, 4);
  p.closePath();
  inner(p, col);
};
const cedar = (x: number, y: number, h: number, col: string): void => {
  for (let i = 0; i < 4; i++) {
    const w = h * (0.13 + i * 0.045);
    const ty = y - h + i * h * 0.21;
    inner(poly(x, ty, x + w, ty + h * 0.34, x - w, ty + h * 0.34), col);
  }
};
const cloud = (x: number, y: number, r: number, col: string): void => {
  for (const [dx, dy, q] of [[-1.3, 0.2, 0.6], [0, 0, 1], [1.4, 0.24, 0.66], [0.6, -0.1, 0.8]]) inner(circle(x + dx * r, y + dy * r, q * r, q * r * 0.62), col);
};
const MINI: Mini[] = [
  // 序 境内の昼
  (_c, t) => {
    inner(circle(-13, -46, 6.4), '#fff7df');
    hill(-22, 12, 1, t.far);
    hill(-14, 8, 3, t.mid);
    inner(poly(0, -28, 22, -17, 18, -15, 18, 0, 4, 0, 4, -15, 0, -17, -0, -17), t.near);
    inner(poly(-6, -17, 11, -31, 28, -17), mix(t.near, '#3c5a52', 0.4));
    cedar(-20, 0, 34, mix(t.near, '#3c5a52', 0.25));
    cedar(-9, 0, 25, t.near);
  },
  // 1 跳ねる正月の里
  (_c, t) => {
    hill(-15, 10, 2, t.far);
    inner(new Path2D('M-22,-50 L-9,-54 L-6,-41 L-19,-37Z'), '#d9828f');
    wire([-19, -37, -16, -29, -19, -22], '#c9a0a8', 0.9);
    inner(circle(-14, -46, 3.2), '#fff1dc');
    inner(new Path2D('M12,-52 L22,-49 L19,-28 L17,-27 L16,-14 L12.6,-14.4 L13.4,-28 L10,-30Z'), t.mid);
    inner(circle(16, -39, 4), '#f2dfb4');
    inner(poly(-14, -14, 6, -14, -2, 0, -6, 0), t.near);
    inner(circle(-4, -14.6, 10, 3.6), '#e6c06a');
    inner(circle(-4, -15.2, 5.6, 1.9), t.near);
    wire([-4, -15, -4, -23], t.near, 2);
  },
  // 2 縄の渡る雪の峰
  (_c, t) => {
    inner(poly(-34, 0, -12, -46, 6, 0), t.mid);
    inner(poly(-12, -46, -19.4, -31, -14, -34, -10, -29, -5, -32), '#f7fafc');
    inner(poly(0, 0, 20, -38, 36, 0), t.far);
    inner(poly(20, -38, 14, -26.6, 19, -29, 24, -25, 26.4, -26), '#f7fafc');
    wire([-31, -30, -14, -20, 4, -18, 31, -28], '#d2a55c', 3);
    for (const [x, y] of [[-16, -21], [2, -18], [19, -23]]) inner(poly(x - 1.6, y, x + 1.6, y, x + 3, y + 5, x - 0.4, y + 5, x + 1.6, y + 10, x - 1.8, y + 10, x - 3.4, y + 4.6), '#fffdf4');
    cloud(-18, -3, 12, t.liquid.top);
    cloud(14, -1, 14, t.liquid.glow);
  },
  // 3 霧の夜の竹林
  (_c, t) => {
    inner(circle(9, -44, 10.4), '#f4e6b0');
    inner(circle(6, -46, 2), '#dcca8c');
    hill(-9, 7, 0, t.far);
    for (const [x, w, q] of [[-24, 4, 0], [-14, 3, 1], [21, 4.4, 0], [28, 3, 1]]) {
      inner(rr(x - w / 2, -64, w, 66, 0), q ? t.mid : t.near);
      for (let y = -54; y < 0; y += 13) inner(rr(x - w / 2 - 0.5, y, w + 1, 1.4, 0), q ? t.near : '#142030');
    }
    for (const [x, y] of [[-3, -17], [8, -13]]) {
      inner(circle(x, y, 4, 2.6), '#ffe9a0');
      inner(circle(x, y, 1.2, 2.3), '#1a2334');
    }
  },
  // 4 大きな台所
  (_c, t) => {
    inner(rr(-34, -30, 68, 4, 0), t.near);
    inner(new Path2D('M-20,-24 L20,-24 C20,-7 12,-1 0,-1 C-12,-1 -20,-7 -20,-24Z'), t.near);
    inner(rr(-25, -27.4, 50, 5, 2), '#5e4034');
    inner(new Path2D('M-15,-27 C-12,-34 12,-34 15,-27Z'), '#fff3dc');
    for (const [x, y, r] of [[-7, -41, 5.4], [3, -49, 6.4], [-3, -58, 5]]) inner(circle(x, y, r), fade('#fff8ea', 0.75));
    inner(rr(-31, -9, 11, 10, 1), '#b98654');
    inner(rr(20, -14, 11, 15, 1), '#a2714a');
    inner(circle(0, -1, 9, 3), t.liquid.glow);
  },
  // 5 たたら場の歯車
  (_c, t) => {
    const gear = (x: number, y: number, r: number, col: string): void => {
      const p = circle(x, y, r * 0.82);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        const [u, v] = [cos(a), sin(a)];
        p.addPath(poly(x + u * r * 0.7 - v * r * 0.16, y + v * r * 0.7 + u * r * 0.16, x + u * r - v * r * 0.13, y + v * r + u * r * 0.13, x + u * r + v * r * 0.13, y + v * r - u * r * 0.13, x + u * r * 0.7 + v * r * 0.16, y + v * r * 0.7 - u * r * 0.16));
      }
      inner(p, col);
    };
    inner(circle(4, 2, 34, 17), fade(t.liquid.glow, 0.45));
    inner(circle(4, 2, 24, 10), fade(t.liquid.top, 0.5));
    gear(-15, -36, 17, t.near);
    inner(circle(-15, -36, 5), t.sky[2]);
    gear(15, -21, 12.6, '#5b6c7d');
    inner(circle(15, -21, 3.8), t.near);
    inner(rr(-34, -5, 68, 8, 0), t.liquid.body);
    inner(rr(-34, -5, 68, 1.8, 0), t.liquid.top);
  },
  // 6 上からも下からも塔が伸びる空
  (_c, t) => {
    const tower = (s: number, col: string, col2: string): void => {
      for (let i = 0; i < 3; i++) {
        const y = (s > 0 ? 0 : -62) - s * i * 9.4;
        const w = 15 - i * 3.4;
        const x = s > 0 ? -12 : 13;
        inner(poly(x - w * 0.56, y, x + w * 0.56, y, x + w * 0.5, y - s * 7, x - w * 0.5, y - s * 7), col);
        inner(poly(x - w, y - s * 5.4, x + w, y - s * 5.4, x + w * 0.62, y - s * 9.8, x - w * 0.62, y - s * 9.8), col2);
      }
      wire([s > 0 ? -12 : 13, s > 0 ? -28 : -34, s > 0 ? -12 : 13, s > 0 ? -36 : -26], col2, 1.6);
    };
    cloud(16, -13, 11, '#fff6ee');
    cloud(-17, -48, 10, '#fff6ee');
    tower(1, '#c7a0b8', t.near);
    tower(-1, '#c7a0b8', t.near);
    cloud(-12, 0, 13, '#fbe4de');
    cloud(15, -62, 13, '#fbe4de');
  },
  // 7 夜祭りの町
  (_c, t) => {
    for (const [x, y, r, col] of [[-12, -45, 11, '#f3b562'], [15, -51, 8, '#e88d8d']] as [number, number, number, string][])
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        inner(poly(x + cos(a) * r * 0.32, y + sin(a) * r * 0.32, x + cos(a - 0.08) * r, y + sin(a - 0.08) * r, x + cos(a + 0.08) * r, y + sin(a + 0.08) * r), col);
      }
    inner(poly(-34, 0, -34, -19, -24, -27, -14, -19, -14, 0), t.near);
    inner(poly(8, 0, 8, -16, 20, -25, 34, -16, 34, 0), t.mid);
    for (const [x, y] of [[-28, -13], [-21, -13], [15, -11], [24, -11]]) inner(rr(x - 2, y, 4.4, 5, 0.4), t.light);
    inner(rr(-34, -5, 68, 8, 0), t.liquid.body);
    const p = sagPts(-31, -33, 31, -33, 5, 12);
    wire(p.flat(), '#151938', 1);
    for (const i of [2, 5, 8, 11]) lampion(p[i][0], p[i][1], 7, 8.4, { col: '#f0943c', dark: '#b8582c', light: '#ffd27a', rim: '#2b1d2e', glow: 1 });
  },
  // 8 白い蔵と丸い穴
  (_c, t) => {
    hill(-28, 17, 2.4, t.mid, 1.4);
    hill(-17, 11, 0, '#77777f', 1.2);
    inner(poly(-24, 0, -24, -24, 6, -24, 6, 0), '#fbfaf5');
    inner(poly(-28, -23, -9, -36, 10, -23), '#34343c');
    inner(rr(-24, -7, 30, 7, 0), '#55555e');
    inner(circle(-9, -14, 5.4), '#17171d');
    inner(circle(19, -15, 12), '#17171d');
    inner(circle(19, -15, 9.8), '#f4f1e8');
    inner(circle(19, -15, 8), '#8d8d94');
    inner(poly(11.4, -12, 19, -20, 26.6, -12, 26, -8.4, 12, -8.4), '#c9c7c2');
  },
  // 9 夕焼けの小さな町
  (_c, t) => {
    inner(circle(7, -24, 15.6), '#ffcf8f');
    inner(circle(7, -24, 11.6), '#ffe3ae');
    for (const [x, w, h] of [[-32, 13, 17], [-18, 10, 11], [-7, 13, 15], [9, 9, 10], [19, 14, 20]]) inner(rr(x, -h, w, h + 2, 0), t.mid);
    for (const [x, w, h] of [[-34, 9, 9], [-24, 14, 13], [1, 11, 9], [13, 8, 13], [26, 10, 9]]) inner(rr(x, -h, w, h + 2, 0), t.near);
    for (const x of [-15, 23]) {
      wire([x, 0, x, -45], '#4b3a58', 1.8);
      wire([x - 6, -41, x + 6, -41], '#4b3a58', 1.4);
      wire([x - 4.4, -36, x + 4.4, -36], '#4b3a58', 1.2);
    }
    wire([-34, -38, -21, -41, -2, -34.6, 17, -41, 34, -37], '#4b3a58', 0.8);
  },
  // 10 赤い糸の宙
  (_c, t) => {
    inner(circle(0, -34, 21), fade(t.light, 0.3));
    inner(circle(0, -34, 13), fade(t.light, 0.45));
    inner(poly(-16, -8, -12, -26, -10, -26, -13, -8), t.near);
    inner(poly(-20, -26, 4, -31, 4, -28, -19, -23), t.near);
    cloud(-10, -2, 13, '#c99a4c');
    cloud(17, -5, 10, '#dbb050');
    for (const [y0, y1, y2] of [[-56, -30, -50], [-42, -58, -22], [-20, -44, -34], [-60, -12, -40]]) wire([-34, y0, -8, (y0 + y1) / 2, 8, y1, 34, y2], '#d8425a', 1.4);
  },
];
/** 開口に景色をはめる。縁に落ち影を付けて、奥まって見せる */
function scenery(ch: number, x0: number, x1: number, y0: number, closed: boolean): void {
  if (pen.edge > 0) return;
  const c = pen.c;
  const t = getTheme(['keidai', 'hane', 'nawa', 'me', 'omosa', 'ji', 'tenchi', 'ni', 'ana', 'karada', 'shusho'][ch] ?? 'keidai');
  c.save();
  c.beginPath();
  c.rect(x0, y0, x1 - x0, -y0);
  c.clip();
  if (closed) {
    c.fillStyle = '#2a2136';
    c.fillRect(x0, y0, x1 - x0, -y0);
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = fade('#6a5b80', 0.36 - i * 0.045);
      c.lineWidth = 4.6;
      c.beginPath();
      c.arc(0, -29, 7 + i * 7.4, i * 1.4, i * 1.4 + 4.4);
      c.stroke();
    }
  } else {
    for (const [i, y] of [[0, y0], [1, y0 * 0.62], [2, y0 * 0.3]]) {
      c.fillStyle = t.sky[i as 0 | 1 | 2];
      c.beginPath();
      c.moveTo(x0, y + 3);
      c.quadraticCurveTo(0, y - (i ? 5 : 9), x1, y + 2);
      c.lineTo(x1, 2);
      c.lineTo(x0, 2);
      c.fill();
    }
    c.save();
    const k = (x1 - x0) / 61;
    c.scale(k, k);
    MINI[ch]?.(c, t);
    c.restore();
  }
  c.fillStyle = 'rgba(30,16,42,.34)';
  c.fillRect(x0, y0, x1 - x0, 4.4);
  c.fillRect(x0, y0, 3, -y0);
  c.fillStyle = 'rgba(30,16,42,.16)';
  c.fillRect(x0, y0 + 4.4, x1 - x0, 3);
  c.fillRect(x0 + 3, y0, 2, -y0);
  c.restore();
}

// ======== 章の鳥居 ========

const KANJI = '境跳縄目重磁天荷穴体結';
type Col = [string, string, string];
interface Style {
  wood: Col;
  cap: Col;
  foot?: Col;
  pw?: number;
  up?: number;
  board?: string;
  frame?: Col;
  ink?: string;
  pillar?: ToriiLook['pillar'];
  /** 鳥居の手前に足す飾り */
  extra?: () => void;
}
const A = 38; // 柱の中心までの幅
const STYLE: Style[] = [
  // 序 削りたての白木
  {
    wood: ['#d3a673', '#946349', '#f8dcab'], cap: ['#6b5560', '#43323f', '#a08a90'],
    extra: () => rope(sagPts(-33, -60, 33, -60, 2.4), (t) => 6 * (0.5 + 0.5 * sin(clamp(t, 0, 1) * Math.PI))),
  },
  // 1 だんだら縞。足もとに独楽と羽根
  {
    wood: ['#5e73b4', '#39467f', '#a9b9ea'], cap: ['#e2b04a', '#9c6b28', '#ffe5a0'], foot: ['#e2b04a', '#9c6b28', '#ffe5a0'], board: '#39467f',
    pillar: (x, y0, y1) => {
      for (let y = y0 - 8; y > y1 + 4; y -= 13) inner(poly(x - 5.6, y, x + 5.6, y - 5, x + 5.6, y - 10.4, x - 5.6, y - 5.4), '#f6edd6');
    },
    extra: () => {
      face(new Path2D('M39,-7.6 L61,-7.6 L52,0.6 L48,0.6Z'), '#d5838c', '#93525f', '#f6b9b6', 1.6, 0.8);
      face(circle(50, -8, 11, 3.4), '#f0cd72', '#ad7f33', '#fff0b8', 1.2, 0.7);
      inner(circle(50, -8.4, 6, 1.8), '#5e73b4');
      wire([50, -9, 50, -16], '#6b4a3c', 2.6, true);
    },
  },
  // 2 岩の柱に太い縄。笠に雪
  {
    wood: ['#8092a9', '#51617a', '#bccbdc'], cap: ['#f5f8fa', '#b3c4d4', '#ffffff'], foot: ['#6b7d94', '#465469', '#a4b5c8'], board: '#465469', frame: ['#d2a55c', '#94692f', '#f4dc9c'],
    pillar: (x, y0, y1) => {
      for (let y = y0 - 4; y > y1 + 8; y -= 6.4) wire([x - 6.4, y, x + 6.4, y - 3], '#8d6430', 5.6);
      for (let y = y0 - 4; y > y1 + 8; y -= 6.4) wire([x - 6, y - 0.6, x + 6, y - 3.6], '#e0b468', 3.6);
    },
    extra: () => {
      rope(sagPts(-36, -60, 36, -60, 3.6), (t) => 11 * (0.42 + 0.58 * sin(clamp(t, 0, 1) * Math.PI)));
      for (const x of [-18, 0, 18]) tassel(x, -52 + (x ? -1.4 : 1), 8, 13, x);
    },
  },
  // 3 竹の柱に、目の提灯
  {
    wood: ['#7f9a5c', '#4c6644', '#c3d68e'], cap: ['#2f3f56', '#1b2638', '#647a92'], foot: ['#38475c', '#212c3f', '#6d8098'], board: '#1f2b40', ink: '#ffe08a',
    pillar: (x, y0, y1) => {
      for (let y = y0 - 12; y > y1 + 2; y -= 15) {
        inner(rr(x - 6, y, 12, 1.5, 0), '#3c5338');
        inner(rr(x - 6, y - 1.3, 12, 1.3, 0), '#d8e6a8');
      }
    },
    extra: () => {
      for (const s of [-1, 1]) {
        const x = s * 56;
        wire([x, -63, x, -56], '#3c5338', 1.6, true);
        lampion(x, -56, 17, 20, { col: '#f1dfa4', dark: '#a98f58', light: '#fffbe0', rim: '#2f3f56', rimL: '#647a92' });
        inner(circle(x, -46, 5.4, 4.2), '#fffef4');
        inner(circle(x - s * 1, -46, 2.8), '#2f3f56');
        inner(circle(x - s * 1 - 0.8, -47, 0.9), '#fffef4');
      }
    },
  },
  // 4 太い大黒柱に、大きな分銅
  {
    wood: ['#966341', '#5b392d', '#cf9c6a'], cap: ['#5e3e35', '#392423', '#96705c'], pw: 13.4, up: 4, board: '#4a2c24', foot: ['#8f8a99', '#5f5a70', '#c3bfca'],
    pillar: (x, y0, y1) => {
      for (const y of [y0 - 12, y1 + 16]) {
        slab(x - 7.4, y, 14.8, 6.4, 0.8, '#c9912f', '#865a1d', '#f2cf7a', 1.2, 0.7);
        stud(x, y + 3.2, 1.4);
      }
    },
    extra: () => {
      for (const s of [-1, 1]) {
        const x = s * 62;
        wire([x, -62, x, -47], '#5f5a70', 2, true);
        const p = new Path2D(`M${x - 4},-48 h8 v4 h-1.6 C${x + 9},-41 ${x + 13},-31 ${x + 11.4},-24 h-22.8 C${x - 13},-31 ${x - 9},-41 ${x - 2.4},-44 h-1.6Z`);
        face(p, '#7d8297', '#4a4d61', '#c3c8d8', 2, 1);
        text(pen.c, '重', x, -33, { size: 11, font: 'head', align: 'center', base: 'middle', color: pen.edge > 0 ? 'transparent' : '#f4f0e4' });
      }
    },
  },
  // 5 鉄の柱。左右の頭が磁石
  {
    wood: ['#617080', '#38444f', '#a7b6c4'], cap: ['#46525f', '#28313b', '#8496a6'], foot: ['#46525f', '#28313b', '#8496a6'], board: '#28313b', frame: ['#d98a3c', '#94531f', '#ffca82'], up: 1.6,
    pillar: (x, y0, y1, s) => {
      for (let y = y0 - 8; y > y1 + 4; y -= 11) stud(x, y, 1.7, '#a7b6c4', '#28313b', '#ffffff');
      inner(rr(x - 6, y1 + 6, 12, 13, 0), s < 0 ? '#b4544a' : '#4b8a96');
    },
    extra: () => {
      for (const s of [-1, 1]) {
        slab(s * 54 - 6, -104, 12, 16, 2, s < 0 ? '#c25a4c' : '#4f95a2', s < 0 ? '#863a38' : '#2f6371', s < 0 ? '#ef9a82' : '#96d2d8', 1.6, 0.9);
        slab(s * 54 - 6, -104, 12, 5, 1.6, '#c8d2dc', '#7f8d9b', '#ffffff', 1.2, 0.7);
      }
    },
  },
  // 6 雲に浮く金の鳥居
  {
    wood: ['#c2a3cc', '#83688f', '#f0dcef'], cap: ['#e3b553', '#9c6f28', '#fff0b4'], foot: ['#e3b553', '#9c6f28', '#fff0b4'], board: '#59467a', up: 9,
    extra: () => {
      for (const s of [-1, 1]) {
        const p = circle(s * 40, -5, 13, 7.4);
        p.addPath(circle(s * 53, -3.4, 9.4, 5.4));
        p.addPath(circle(s * 29, -3, 8, 4.6));
        face(p, '#fff6ee', '#d8bfd6', '#ffffff', 1.8, 0.8);
      }
    },
  },
  // 7 提灯を下げた夜の門
  {
    wood: ['#575a86', '#33365c', '#9195c0'], cap: ['#33365c', '#1f2142', '#6c70a0'], foot: ['#33365c', '#1f2142', '#6c70a0'], board: '#262a50', ink: '#ffd27a',
    extra: () => {
      const p = sagPts(-33, -60, 33, -60, 3, 12);
      wire(p.flat(), '#1f2142', 1.4);
      for (const i of [1, 4, 8, 11]) lampion(p[i][0], p[i][1], 12, 15, { col: '#ef8f36', dark: '#b2542a', light: '#ffd488', glow: 1 });
    },
  },
  // 8 白い漆喰に墨の笠
  {
    wood: ['#f1eee6', '#aeabb0', '#ffffff'], cap: ['#3b3b44', '#1d1d24', '#7e7e88'], foot: ['#3b3b44', '#1d1d24', '#7e7e88'], board: '#f6f3ea', ink: '#1d1d24', frame: ['#3b3b44', '#1d1d24', '#7e7e88'],
    pillar: (x, y0, y1, s) => {
      // 墨だまり
      inner(new Path2D(`M${x - 6},${y1 - 2} h12 v9 q-1,8 -3,8 t-2.4,-6 q-1,14 -3,14 t-2,-15 q-1,-2 -1.6,-3Z`), '#26262e');
      inner(circle(x + s * 1.5, y0 - 17, 3.4), '#26262e');
      inner(circle(x + s * 1.5, y0 - 17, 1.7), '#f1eee6');
    },
  },
  // 9 からくり人形の腕。関節とねじ
  {
    wood: ['#cf9355', '#875636', '#f5cb92'], cap: ['#71495a', '#46293f', '#a77e8e'], foot: ['#71495a', '#46293f', '#a77e8e'], board: '#46293f', up: 3,
    pillar: (x, y0, y1) => {
      const y = (y0 + y1) / 2 + 9;
      inner(circle(x, y, 7), '#46293f');
      inner(circle(x, y, 5.4), '#e4b457');
      inner(circle(x - 0.8, y - 1, 3.4), '#ffe5a0');
      wire([x - 2.4, y + 1.6, x + 2.4, y - 1.6], '#875636', 1.6);
      for (const d of [-20, 20]) inner(rr(x - 5.4, y + d, 10.8, 2, 0), '#875636');
    },
    extra: () => {
      for (const s of [-1, 1]) {
        slab(s * 58 - 3, -84, 6, 13, 1, '#cf9355', '#875636', '#f5cb92', 1.4, 0.8);
        for (let i = 0; i < 3; i++) slab(s * 58 - 6.8 + i * 4.7, -92, 4.2, 9.6, 2, '#cf9355', '#875636', '#f5cb92', 1.1, 0.7);
      }
    },
  },
  // 10 赤い糸で結んだ金の鳥居
  {
    wood: ['#7d4a74', '#472647', '#b987ac'], cap: ['#dbb050', '#94692c', '#fff0ae'], foot: ['#dbb050', '#94692c', '#fff0ae'], board: '#3a1f41',
    extra: () => {
      for (const [a, b, d] of [[-60, -66, 4], [-56, -40, -6], [-30, -60, 5], [-14, -44, -4]]) wire([-38, a, -12, (a + b) / 2 + d, 14, (a + b) / 2 - d, 38, b], '#d8425a', 1.8, false);
    },
  },
];
const chapterGate = (ch: number, open: boolean): Spr =>
  spr(`gate${ch}${open ? 'o' : 'c'}`, -78, -112, 78, 7, () => {
    const s = STYLE[ch] ?? STYLE[0];
    const pw = s.pw ?? 10.4;
    const look: ToriiLook = {
      half: A, h: 99, pw, base: s.wood[0], dark: s.wood[1], light: s.wood[2], cap: s.cap[0], capD: s.cap[1], capL: s.cap[2],
      foot: s.foot?.[0], footD: s.foot?.[1], footL: s.foot?.[2], up: s.up ?? 5.6, pillar: s.pillar,
    };
    if (pen.edge > 0) flat(rr(-A, -62, A * 2, 62, 0), '#000');
    scenery(ch, -A + pw * 0.4, A - pw * 0.4, -64, !open);
    // 敷居の石
    slab(-A - pw, -4, A * 2 + pw * 2, 4.6, 1.4, '#a39cae', '#6f6881', '#d9d4e0', 1.4, 0.8);
    torii(look);
    s.extra?.();
    const f = s.frame ?? [PAL.gold, PAL.goldD, PAL.goldL];
    plaque(0, -80, 23, 25, KANJI[ch] ?? '縁', { base: s.board, ink: s.ink, frame: f[0], frameD: f[1], frameL: f[2], size: 17 });
  }, { ...RIM, text: true, tone: open ? undefined : 'rgba(58,48,78,.5)' });

/** 封印。ばってんの注連縄と札 */
const sealed = (): Spr =>
  spr('gate-seal', -52, -84, 52, 8, () => {
    rope(sagPts(-42, -62, 42, -6, 3), 8.4);
    rope(sagPts(42, -62, -42, -6, 3), 8.4);
    for (const [x, y] of [[-25, -47], [25, -47], [-23, -15], [23, -15]]) {
      pen.c.save();
      pen.c.translate(x, y);
      pen.c.scale(0.62, 0.62);
      shide();
      pen.c.restore();
    }
    slab(-11, -55, 22, 40, 1.2, '#fff3d6', '#d8bf94', PAL.white, 1.8, 1);
    if (pen.edge > 0) return;
    wire([-8, -51.6, 8, -51.6, 8, -18.4, -8, -18.4, -8, -51.6], '#8a5a66', 1);
    text(pen.c, '封', 0, -40.5, { size: 15, font: 'head', align: 'center', base: 'middle', color: '#43304c' });
    text(pen.c, '印', 0, -25.5, { size: 13, font: 'head', align: 'center', base: 'middle', color: '#43304c' });
  }, { ...RIM, text: true });

/** 2人のどちらが入っているかの灯り。左がミチ、右がヅレ */
function lamps(c: C2D, e: Ent, x: number, y: number, half: number, t: number): void {
  for (const i of [0, 1] as const) {
    const on = e.in & (1 << i) ? 1 : 0;
    const s = i ? 1 : -1;
    const lx = x + s * half;
    if (on) glowAt(c, i ? '#35d3bf' : '#ff7a45', lx, y + 11, 25 + sin(t * 5) * 1.4, 0.95, t);
    putAt(c, spr(`gate-lamp${i}${on}`, -12, -7, 12, 28, () => {
      wire([0, -5, 0, 1], PAL.ink, 1.6, true);
      const col = i ? { col: PAL.zure, dark: PAL.zureD, light: PAL.zureL } : { col: PAL.michi, dark: PAL.michiD, light: PAL.michiL };
      lampion(0, 0, 16, 20, on ? { ...col, glow: 1.3 } : { col: mix(col.dark, '#6b6078', 0.45), dark: mix(col.dark, '#2b1d2e', 0.45), light: mix(col.col, '#a79db0', 0.5) });
    }, { ...RIM, edge: 2.2 }), lx, y, sin(t * 1.6 + i * 2) * 0.05 + (on ? sin(t * 8) * 0.04 : 0));
  }
}
const isOpen = (d: EntDef, k: PropCtx): boolean => {
  const o = k.s.x.open;
  return Array.isArray(o) ? o.includes(d.ch) : true;
};

// ======== 縁日・塔・着替え・記録 ========

const stall = (): Spr =>
  spr('gate-fair', -92, -114, 92, 7, (c) => {
    // 奥に夜の屋台通り
    if (pen.edge > 0) flat(rr(-56, -64, 112, 64, 0), '#000');
    else {
      c.save();
      c.beginPath();
      c.rect(-56, -66, 112, 66);
      c.clip();
      for (const [y, col] of [[-66, '#25224e'], [-46, '#3d3263'], [-26, '#74506d']] as [number, string][]) {
        c.fillStyle = col;
        c.fillRect(-56, y, 112, 70);
      }
      for (const [x, h, col] of [[-48, 25, '#4a3a66'], [-22, 31, '#54406e'], [8, 27, '#4a3a66'], [34, 33, '#54406e']] as [number, number, string][]) {
        inner(rr(x - 12, -h + 8, 25, h, 0), col);
        for (let i = 0; i < 5; i++) inner(poly(x - 14 + i * 6, -h + 1, x - 8 + i * 6, -h + 1, x - 8 + i * 6, -h + 10, x - 11 + i * 6, -h + 13, x - 14 + i * 6, -h + 10), i % 2 ? '#cdb9a8' : '#a3606c');
        inner(rr(x - 9, -h + 16, 19, 6, 0), '#f3b562');
      }
      const p = sagPts(-56, -54, 56, -54, 7, 18);
      wire(p.flat(), '#1b1a3d', 1.2);
      for (const i of [2, 5, 9, 13, 16]) inner(circle(p[i][0], p[i][1] + 5, 4, 4.8), '#f6b45a');
      inner(circle(0, 1, 36, 6), fade('#ffc061', 0.3));
      c.fillStyle = 'rgba(24,12,40,.4)';
      c.fillRect(-56, -66, 112, 8);
      c.fillRect(-56, -66, 4, 66);
      c.restore();
    }
    slab(-68, -4, 136, 4.6, 1.4, '#a39cae', '#6f6881', '#d9d4e0', 1.4, 0.8);
    // 竹を束ねた柱
    for (const s of [-1, 1]) {
      for (const [o, b] of [[-3.4, 0], [3.4, 1]]) slab(s * 59 + o - 3.2, -98, 6.4, 98, 1.4, b ? '#b9a45e' : '#c9b46c', '#7a6638', '#efe0a0', 1.6, 0.9);
      for (const y of [-84, -34]) rope([[s * 59 - 8, y], [s * 59 + 8, y + 1]], 6);
    }
    // 幕。だんだら
    const n = 10;
    for (let i = 0; i < n; i++) {
      const x0 = -75 + i * 15;
      const p = new Path2D(`M${x0},-91 L${x0 + 15},-91 L${x0 + 15},-69 Q${x0 + 7.5},-59.4 ${x0},-69Z`);
      face(p, i % 2 ? '#fbeed3' : '#b0434d', i % 2 ? '#d0b48e' : '#7a2a3e', i % 2 ? PAL.white : '#e07f74', 2, 1);
    }
    face(new Path2D('M-80,-90 L80,-90 L73,-103 L-73,-103Z'), '#6b4a55', '#43303f', '#a27f84', 2.2, 1.1);
    // 看板
    slab(-33, -108, 66, 25, 4, '#f3bc45', '#a86f22', '#ffe9a4', 2.2, 1.2);
    if (pen.edge > 0) return;
    slab(-30, -105.2, 60, 19.4, 2.4, '#fff3d6', '#dfc69a', '', 1.2, 0);
    text(c, '縁日', 0, -95.4, { size: 17, font: 'head', align: 'center', base: 'middle', color: '#8c2f3e', track: 0.12 });
  }, { ...RIM, text: true });

const towerGate = (): Spr =>
  spr('gate-tower', -72, -114, 72, 7, (c) => {
    const wood: Col = ['#a8674f', '#693b3a', '#dd9f78'];
    const roof = (y: number, w: number, h: number): void =>
      face(new Path2D(`M${-w},${y + 2} Q${-w * 0.62},${y - 1} ${-w * 0.46},${y - h} L${w * 0.46},${y - h} Q${w * 0.62},${y - 1} ${w},${y + 2} Q${w * 1.02},${y + 6} ${w * 0.86},${y + 6} L${-w * 0.86},${y + 6} Q${-w * 1.02},${y + 6} ${-w},${y + 2}Z`), '#4d5a80', '#2d3657', '#8c9ac2', 2.4, 1.2);
    // 上の重(遠くへ小さくなる)
    slab(-15, -94, 30, 12, 0, ...wood, 1.6, 0.9);
    roof(-94, 27, 8);
    wire([0, -102, 0, -112], '#d9a441', 2.4, true);
    for (const y of [-105, -108.4]) inner(rr(-3, y, 6, 1.6, 0.8), '#ffe08a');
    slab(-24, -78, 48, 15, 0, ...wood, 1.8, 1);
    for (const x of [-15, 0, 15]) inner(rr(x - 4, -75, 8, 9, 1), '#ffd27a');
    for (const x of [-15, 0, 15]) inner(rr(x - 0.6, -75, 1.2, 9, 0), '#693b3a');
    roof(-79, 40, 9);
    // 初重
    slab(-44, -62, 88, 62, 0, ...wood, 2.4, 1.2);
    if (pen.edge === 0) {
      // 上へ続く階段と星空
      const p = new Path2D('M-24,0 L-24,-34 C-24,-50 24,-50 24,-34 L24,0Z');
      inner(p, '#221f47');
      c.save();
      c.clip(p);
      inner(circle(0, -32, 17), '#3b3768');
      inner(circle(5, -37, 7), '#ffe9b0');
      inner(circle(8, -39, 6), '#3b3768');
      for (let i = 0; i < 9; i++) inner(circle(-20 + hash(i, 5) * 40, -46 + hash(i, 6) * 25, 0.9), '#fff3d0');
      for (let i = 0; i < 5; i++) slab(-22 + i * 3.6, -5 - i * 4.6, 44 - i * 7.2, 5.4, 0.4, mix('#a48bb0', '#4b4378', i / 5), mix('#6b567c', '#2f2a56', i / 5), '#d9c4dc', 1.1, 0.8);
      c.fillStyle = 'rgba(16,10,36,.4)';
      c.translate(3, 4.4);
      const inv = new Path2D();
      inv.rect(-200, -200, 400, 400);
      inv.addPath(p);
      c.fill(inv, 'evenodd');
      c.restore();
    }
    for (const s of [-1, 1]) {
      slab(s * 34 - 5.4, -58, 10.8, 58, 0.6, '#c27c5c', '#7b4540', '#f0b68a', 2, 1);
      slab(s * 34 - 7.4, -8, 14.8, 8.6, 1.4, '#8f8a99', '#5f5a70', '#c3bfca', 1.6, 0.9);
    }
    roof(-60, 60, 11);
    slab(-52, -3.4, 104, 4, 1.2, '#a39cae', '#6f6881', '#d9d4e0', 1.2, 0.7);
    plaque(0, -54, 21, 21, '塔', { base: '#2d3657', size: 15 });
  }, { ...RIM, text: true });

const dressing = (): Spr =>
  spr('gate-closet', -74, -112, 74, 7, (c) => {
    slab(-46, -80, 92, 80, 1, '#c79a72', '#80573f', '#eec99a', 2.4, 1.2);
    if (pen.edge === 0) {
      grain(-46, -80, 92, 80, fade('#80573f', 0.5), fade('#eec99a', 0.6), 3, 10);
      // 中の姿見と、掛けてある衣装
      inner(rr(-34, -62, 68, 62, 0), '#4a3548');
      inner(rr(-34, -10, 68, 10, 0), '#8f6a56');
      inner(circle(-15, -29, 11, 17), '#c98f3f');
      inner(circle(-15, -29, 8.8, 14.6), '#cfe3e6');
      inner(poly(-20, -22, -12, -41, -9, -41, -17, -21), '#ffffff');
      inner(rr(-17, -13, 4, 9, 0), '#c98f3f');
      wire([4, -42, 32, -42], '#c98f3f', 1.8);
      for (const [x, col, col2] of [[11, '#5f86cf', '#f1e4c8'], [25, '#c86a78', '#f4d18a']] as [number, string, string][]) {
        inner(new Path2D(`M${x - 8},-41 h16 v11 h-4.4 v21 h-7.2 v-21 h-4.4Z`), col);
        inner(poly(x - 2.4, -41, x + 2.4, -41, x, -33), col2);
        inner(rr(x - 3.6, -27, 7.2, 3.6, 0), col2);
      }
      c.fillStyle = 'rgba(30,14,36,.36)';
      c.fillRect(-34, -62, 68, 7);
      c.fillRect(-34, -62, 4, 62);
    }
    for (const s of [-1, 1]) slab(s * 40 - 6, -76, 12, 76, 1, '#a8744f', '#6b4536', '#dba878', 2, 1);
    // 瓦屋根
    face(new Path2D('M-66,-76 Q-44,-82 -34,-97 L34,-97 Q44,-82 66,-76 L64,-70 L-64,-70Z'), '#66789a', '#3f4d6e', '#a7b7d2', 2.6, 1.3);
    if (pen.edge === 0) for (let i = -5; i <= 5; i++) wire([i * 6.2, -95, i * 11, -72], '#3f4d6e', 1.2);
    slab(-37, -101, 74, 6.4, 2.6, '#56688a', '#354262', '#97a8c6', 1.6, 0.9);
    slab(-58, -4, 116, 4.6, 1.4, '#a39cae', '#6f6881', '#d9d4e0', 1.4, 0.8);
    // 帽子の看板
    face(new Path2D('M50,-50 h22 v3.4 h-22Z'), '#e2b04a', '#9c6b28', '#ffe5a0', 1.2, 0.7);
    wire([61, -46, 61, 0], '#6b4536', 3, true);
    face(new Path2D('M61,-63 C67,-63 68,-58 68,-52 L54,-52 C54,-58 55,-63 61,-63Z'), '#c86a78', '#8a4454', '#f0a5a2', 1.4, 0.8);
  }, { ...RIM });
/** のれん1枚。上の辺が原点 */
const noren = (i: number): Spr =>
  spr('gate-noren' + i, -11, -2, 11, 36, (c) => {
    slab(-8.8, 0, 17.6, 31, 0.6, '#3d5f9e', '#263f72', '#7d9ed4', 1.6, 0.9);
    if (pen.edge > 0) return;
    c.save();
    c.clip(rr(-8.8, 0, 17.6, 31, 0));
    c.fillStyle = pattern(c, 'seigaiha', 'rgba(255,244,221,.22)', 0.56);
    c.fillRect(-9, 20, 18, 12);
    c.restore();
    inner(rr(-8.8, 0, 17.6, 2, 0), '#263f72');
    if (i > 0 && i < 4) text(c, '着替え'[i - 1], 0, 12, { size: 13.5, font: 'head', align: 'center', base: 'middle', color: '#fff4dd' });
  }, { text: true, shadow: 0.25 });

const board = (): Spr =>
  spr('gate-board', -64, -108, 64, 7, (c) => {
    for (const s of [-1, 1]) slab(s * 42 - 4.6, -84, 9.2, 84, 1, '#a8744f', '#6b4536', '#dba878', 2, 1);
    slab(-44, -78, 88, 58, 1.6, '#c79a72', '#80573f', '#eec99a', 2.4, 1.2);
    if (pen.edge === 0) grain(-44, -78, 88, 58, fade('#80573f', 0.5), fade('#eec99a', 0.6), 7, 9);
    face(new Path2D('M-58,-82 L0,-100 L58,-82 L56,-75 L0,-92.6 L-56,-75Z'), '#6b5560', '#43323f', '#a08a90', 2.2, 1.1);
    if (pen.edge > 0) return;
    // 貼り出した紙。順位と印
    for (const [x, y, w, h, r, col] of [[-28, -46, 22, 34, -0.05, '#d9904a'], [0, -49, 25, 38, 0.02, '#f3bc45'], [28, -45, 21, 32, 0.06, '#93a8bd']] as [number, number, number, number, number, string][]) {
      c.save();
      c.translate(x, y);
      c.rotate(r);
      slab(-w / 2, -h / 2, w, h, 0.8, '#fff6e2', '#d8c09a', PAL.white, 1.6, 0.9);
      inner(circle(0, -h / 2 + 9.6, 5.4), col);
      inner(circle(-1.2, -h / 2 + 8.4, 2.4), fade(PAL.white, 0.6));
      for (let i = 0; i < 3; i++) inner(rr(-w / 2 + 4, -h / 2 + 18.6 + i * 5, w - 8 - (i === 2 ? 5 : 0), 1.8, 0.8), '#a98e84');
      inner(circle(0, -h / 2 + 1.6, 1.8), '#b0434d');
      c.restore();
    }
    slab(-24, -92, 48, 15, 2.4, '#4a3548', '#2c1e34', '#7c6484', 1.4, 0.8);
    text(c, '記録', 0, -84.4, { size: 11.4, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, track: 0.14 });
  }, { ...RIM, text: true });

export const gate: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  const t = k.time;
  const open = d.to === 'tower' ? k.s.x.tower !== 0 : d.to !== 'chapter' || isOpen(d, k);
  const both = e.in === 3;
  if (open && both) {
    glowAt(c, '#ffe2a0', x, y - 46, 96 + sin(t * 6) * 3, 1, t * 0.2);
    glowAt(c, '#fff6d8', x, y - 46, 58, 0.9, -t * 0.3);
  }
  if (d.to === 'fair') {
    put(c, stall(), x, y);
    // 屋根の提灯。1つずつ順に明るくなる
    for (let i = 0; i < 6; i++) {
      const lx = x - 62.5 + i * 25;
      const q = 0.5 + 0.5 * sin(t * 2.6 - i * 0.9);
      glowAt(c, '#ffc061', lx, y - 57, 15 + q * 6, 0.35 + q * 0.4);
      putAt(c, spr('fair-lamp', -9, -3, 9, 19, () => lampion(0, 0, 14, 16, { col: '#f3a344', dark: '#bb6330', light: '#ffe0a0', glow: 1.2 }), { edge: 1.8, edgeCol: PAL.paperL, shadow: 0.2 }), lx, y - 66, sin(t * 1.7 + i) * 0.06);
    }
    // 看板の横で回る風車
    for (const s of [-1, 1]) {
      putAt(c, pinwheel(s > 0 ? 1 : 0), x + s * 48, y - 101, t * 2.4 * s, 0.92);
      put(c, spr('pin-hub', -4, -4, 4, 4, () => stud(0, 0, 2.4)), x + s * 48, y - 101);
    }
    lamps(c, e, x, y - 44, 78, t);
    return;
  }
  if (d.to === 'tower') {
    put(c, towerGate(), x, y);
    if (!open) {
      put(c, sealed(), x, y);
      return;
    }
    for (let i = 0; i < 4; i++) {
      const q = (t * 0.22 + i / 4) % 1;
      twinkle(c, x - 15 + hash(i, 3) * 30, y - 8 - q * 36, 3.4 * sin(q * Math.PI), '#fff3c4');
    }
    lamps(c, e, x, y - 48, 57, t);
    return;
  }
  if (d.to === 'closet') {
    put(c, dressing(), x, y);
    for (let i = 0; i < 4; i++) {
      const g = sin(t * 1.4 + i * 0.7) * 0.05 + (e.in ? sin(t * 5 + i) * 0.08 : 0);
      putAt(c, noren(i + (i > 2 ? 1 : 1)), x - 26.6 + i * 17.7, y - 63, g);
    }
    put(c, spr('noren-bar', -40, -4, 40, 5, () => slab(-38, -2, 76, 4.4, 2, '#a8744f', '#6b4536', '#dba878', 1.1, 0.7), { shadow: 0.2 }), x, y - 63.4);
    lamps(c, e, x, y - 56, 53, t);
    return;
  }
  if (d.to === 'board') {
    put(c, board(), x, y);
    lamps(c, e, x, y - 66, 56, t);
    return;
  }
  const ch = d.ch ?? 0;
  put(c, chapterGate(ch, open), x, y);
  if (!open) {
    put(c, sealed(), x, y);
    return;
  }
  lamps(c, e, x, y - 60, ch === 3 ? 26 : ch === 4 ? 27 : 55, t);
  // くぐり口からこぼれる光の粒
  for (let i = 0; i < 3; i++) {
    const q = (t * 0.26 + i / 3 + ch * 0.13) % 1;
    twinkle(c, x - 22 + hash(i, ch) * 44, y - 6 - q * 48, 3 * sin(q * Math.PI), '#fffbe2');
  }
};
/** 折り紙の風車。中心が原点 */
export const pinwheel = (v: number): Spr =>
  spr('pinw' + v, -16, -16, 16, 16, () => {
    const cols = [['#e8b64a', '#c0604f'], ['#7fb4d8', '#efe2c4'], ['#d98a9a', '#f0d58c']][v];
    for (let i = 0; i < 4; i++) {
      pen.c.save();
      pen.c.rotate((i * TAU) / 4);
      flat(poly(0, 0, 13, 0, 9.4, -9.4), cols[0]);
      inner(poly(0, 0, 9.4, -9.4, 0, -8.4), cols[1]);
      inner(poly(0, 0, 13, 0, 7, -2.4), fade(PAL.white, 0.35));
      pen.c.restore();
    }
  }, { edge: 1.6, edgeCol: PAL.paperL });

// ======== 立て札 ========

export const sign: PropDraw = (c, e, d, k, layer) => {
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  // 近い方の主役との距離で、ふきだしの開き具合を決める
  let near = 0;
  for (const h of k.s.h) {
    if (h.gone) continue;
    const q = Math.hypot(h.x + h.w / 2 - x, (h.y + h.h / 2 - (y - 16)) * 1.1);
    near = Math.max(near, clamp((104 - q) / 26, 0, 1));
  }
  if (layer === 'back') {
    putAt(c, spr('sign', -25, -46, 25, 5, () => {
      slab(-3.4, -20, 6.8, 21, 1, '#8d5f45', '#573931', '#c08f66', 1.6, 0.9);
      face(new Path2D('M-9,0.6 C-7,-4 -3,-4.6 0,-3 C4,-5 8,-3 9.6,0.6Z'), '#87a066', '#54703f', '#c0d288', 1.2, 0.8);
      slab(-19, -36, 38, 22.4, 1.8, '#d3a673', '#8f6147', '#f8dcab', 2, 1.1);
      if (pen.edge === 0) {
        grain(-18, -35, 36, 20, fade('#8f6147', 0.5), fade('#f8dcab', 0.7), 4, 6);
        // 墨で書いた文と、感嘆の印
        for (const [px, py, w] of [[-14.6, -31.4, 17], [-14.6, -26.6, 19], [-14.6, -21.8, 13]]) inner(rr(px, py, w, 2.3, 1), '#6b4538');
        inner(rr(8.4, -32, 4.2, 8.4, 1.8), '#b4483c');
        inner(circle(10.5, -19.6, 2.2), '#b4483c');
      }
      face(new Path2D('M-24,-34.4 L0,-43.4 L24,-34.4 L22.6,-30.8 L0,-38.6 L-22.6,-30.8Z'), '#6b5560', '#43323f', '#a08a90', 1.6, 0.9);
    }, RIM), x, y, near > 0 ? sin(k.time * 9) * 0.014 * near : 0);
    return;
  }
  if (layer !== 'front' || near <= 0 || !d.text) return;
  const m = c.getTransform().a < 0; // 左右反対に映す画面でも、字は読める向きにする
  if (m) {
    c.save();
    c.translate(x, 0);
    c.scale(-1, 1);
    c.translate(-x, 0);
  }
  bubble(c, x, y - 48 - (1 - near) * 4, keyText(String(d.text)), { size: 15, max: d.max ?? 232, k: near });
  if (m) c.restore();
};
void fitting;
void lerp;
void plank;
void cos;
