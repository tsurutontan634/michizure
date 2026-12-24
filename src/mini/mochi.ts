// 縁日「餅つき・ぺったん阿吽」。1人がつき、1人が返す。調子がよいほど速くなり、ズレると手をつく。
import { registerSfx } from '../audio/index.ts';
import { PAL, bake, fade, mix, whenLost } from '../art/ink.ts';
import { registerPart } from '../art/parts.ts';
import { text } from '../art/ui.ts';
import { clamp, lerp, smooth } from '../core/dmath.ts';
import { BTN } from '../core/types.ts';
import type { ModeResult, View } from '../core/types.ts';
import { banner, cue, drawPops, fair, hero, hudScore, hudTime, pop, shade, snd } from './kit.ts';
import { arm, burst, chochin, crowd, cut, glow, maku, warm } from './matsuri.ts';
import { registerMini } from './reg.ts';
import { HIT, UP, STOP, HALF, READY, FIN, MEDAL, per, ret, lead, step, result, create } from './mochi/rule.ts';
import type { S } from './mochi/rule.ts';

// ───────── 絵 ─────────
const MX = 480; // 臼
const TOP = 356; // 餅の底(臼の口)
const FLOOR = 474;
const PX = 238; // つき手の足もと
const RX = 704; // 返し手の足もと
const GRIP = { x: 318, y: 338 }; // 杵を握る所
const HS = 4.1;
type Mood = 'normal' | 'happy' | 'angry' | 'scared' | 'smug' | 'dizzy';
const COL = [PAL.michi, PAL.zure];
const DARK = [PAL.michiD, PAL.zureD];
const LITE = [PAL.michiL, PAL.zureL];
/** 手の腫れ。5段階で、最後は臼より大きい */
const SWELL = [17, 27, 40, 56, 76, 104];
const swell = (n: number) => SWELL[Math.min(5, n)];

const font = (c: CanvasRenderingContext2D) => (s: string, x: number, y: number, size: number, col: string) => {
  text(c, s, x, y, { size, font: 'head', align: 'center', base: 'middle', color: col });
};
let props: { px: number; usu: HTMLCanvasElement; kine: HTMLCanvasElement; mat: HTMLCanvasElement } | null = null;
whenLost(() => (props = null));
function art(px: number) {
  if (props?.px === px) return props;
  return (props = {
    px,
    // 臼。口の楕円の手前半分は、餅の後ろと前で描き分ける
    usu: bake(260, 170, px, (c) => {
      c.translate(130, 34);
      cut(c, (k) => {
        k.moveTo(-104, 0);
        k.bezierCurveTo(-108, 40, -66, 62, -62, 78);
        k.bezierCurveTo(-60, 92, -84, 104, -88, 122);
        k.quadraticCurveTo(0, 136, 88, 122);
        k.bezierCurveTo(84, 104, 60, 92, 62, 78);
        k.bezierCurveTo(66, 62, 108, 40, 104, 0);
        k.closePath();
      }, PAL.wood, { dark: PAL.woodD, light: PAL.woodL, k: 20, kl: 7, edge: 5 });
      // しめ縄
      c.save();
      c.beginPath();
      c.rect(-92, 18, 184, 28);
      c.clip();
      for (let i = -8; i < 9; i++) cut(c, (k) => k.ellipse(i * 13, 34 - Math.abs(i) * 0.8, 6.5, 13, 0.6, 0, 7), PAL.straw, { edge: 1, dark: PAL.strawD, k: 4, rim: PAL.strawD });
      c.restore();
      for (const x of [-44, 0, 44]) cut(c, (k) => { k.moveTo(x - 8, 42); k.lineTo(x + 8, 42); k.lineTo(x + 2, 56); k.lineTo(x + 11, 56); k.lineTo(x - 3, 78); k.lineTo(x, 62); k.lineTo(x - 9, 62); k.closePath(); }, PAL.paperL, { edge: 0, dark: PAL.paperD, k: 3 });
      cut(c, (k) => k.ellipse(0, 0, 104, 25, 0, 0, 7), PAL.woodL, { edge: 0 });
      cut(c, (k) => k.ellipse(0, 2, 86, 18, 0, 0, 7), PAL.woodX, { edge: 0 });
      c.strokeStyle = fade(PAL.woodD, 0.6);
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(0, 0, 96, 22, 0, 3.4, 5.6);
      c.stroke();
    }),
    // 杵。柄の右端(頭の中心)が (0,0)。柄は左へ伸びる
    kine: bake(260, 120, px, (c) => {
      c.translate(218, 60);
      cut(c, (k) => k.roundRect(-212, -8, 214, 15, 7), PAL.woodL, { dark: PAL.wood, k: 6, edge: 4 });
      cut(c, (k) => { k.moveTo(-23, -52); k.quadraticCurveTo(0, -57, 23, -52); k.lineTo(27, 46); k.quadraticCurveTo(0, 57, -27, 46); k.closePath(); }, PAL.straw, { dark: PAL.strawD, light: PAL.strawL, k: 10, kl: 5, edge: 4 });
      c.fillStyle = PAL.red;
      c.fillRect(-25, 18, 50.5, 9);
      c.fillStyle = PAL.paperL;
      c.fillRect(-25.5, 29, 51.5, 4);
    }),
    // 土間とござ
    mat: bake(960, 120, px, (c) => {
      c.fillStyle = '#5b3a4d';
      c.beginPath();
      c.moveTo(0, 26);
      c.quadraticCurveTo(480, 8, 960, 26);
      c.lineTo(960, 120);
      c.lineTo(0, 120);
      c.fill();
      cut(c, (k) => { k.moveTo(96, 34); k.lineTo(864, 34); k.lineTo(930, 104); k.lineTo(30, 104); k.closePath(); }, PAL.strawL, { edge: 4, dark: PAL.straw, k: 10 });
      c.strokeStyle = fade(PAL.strawD, 0.35);
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 1; i < 26; i++) {
        c.moveTo(96 + (768 * i) / 26, 36);
        c.lineTo(30 + (900 * i) / 26, 102);
      }
      c.stroke();
      c.fillStyle = PAL.red;
      c.beginPath();
      c.moveTo(96, 34); c.lineTo(112, 34); c.lineTo(52, 104); c.lineTo(30, 104);
      c.moveTo(864, 34); c.lineTo(848, 34); c.lineTo(908, 104); c.lineTo(930, 104);
      c.fill();
    }),
  });
}

/** 餅のかたまり。w 半分の幅、h 高さ、dent へこみ、lean 横への引っぱり、tw ねじれ */
function mochi(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, dent: number, lean: number, tw: number): void {
  cut(c, (k) => {
    k.moveTo(x - w * 0.9, y + 7);
    k.bezierCurveTo(x - w * 1.18, y - h * 0.42, x - w * 0.78 + lean * 0.5, y - h * 1.02, x - w * 0.36 + lean, y - h);
    k.quadraticCurveTo(x + lean, y - h + dent * 2, x + w * 0.36 + lean, y - h);
    k.bezierCurveTo(x + w * 0.78 + lean * 0.5, y - h * 1.02, x + w * 1.18, y - h * 0.42, x + w * 0.9, y + 7);
    k.quadraticCurveTo(x, y + 22, x - w * 0.9, y + 7);
  }, PAL.rice, { edge: 3, dark: PAL.riceD, k: 9, rim: PAL.riceX, drop: 0 });
  c.strokeStyle = fade(PAL.riceX, 0.9);
  c.lineCap = 'round';
  c.lineWidth = 3;
  c.beginPath();
  if (tw > 0.05) {
    // ねじれのしわ
    for (let i = -1; i <= 1; i++) {
      c.moveTo(x + i * w * 0.42 - 12 * tw + lean * 0.3, y - h * 0.18);
      c.quadraticCurveTo(x + i * w * 0.3 + 14 * tw + lean * 0.6, y - h * 0.5, x + i * w * 0.2 - 8 * tw + lean, y - h * 0.82);
    }
  } else if (dent > 4) {
    c.moveTo(x - w * 0.5, y - h + dent * 1.3 + 2);
    c.quadraticCurveTo(x, y - h + dent * 2.1, x + w * 0.5, y - h + dent * 1.3 + 2);
  }
  c.stroke();
  c.fillStyle = PAL.white;
  c.beginPath();
  c.ellipse(x - w * 0.52 + lean * 0.7, y - h * 0.66, w * 0.13, h * 0.09, -0.6, 0, 7);
  c.fill();
}

/** ぷっくりした手。r 大きさ、n 腫れの段、ang 指の向き。beat で脈打つ */
function mitt(v: View, who: 0 | 1, x: number, y: number, r: number, n: number, ang: number, flat = 0): void {
  const c = v.c;
  const m = Math.min(5, n);
  const hot = m / 5;
  const throb = n ? 1 + Math.sin(v.time * 7) * 0.025 * Math.min(3, n) : 1;
  const base = mix(COL[who], who ? '#ff6f73' : '#ff86a0', Math.min(1, hot * 1.3));
  const dark = mix(DARK[who], '#b8233f', Math.min(1, hot * 1.4));
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(throb * (1 + flat * 0.45), throb * (1 - flat * 0.5));
  cut(c, (k) => {
    // 指は、腫れるほど太く短い
    const f = 0.36 + hot * 0.06;
    for (let i = 0; i < 4; i++) {
      const g = -0.72 + i * 0.48;
      const px = Math.cos(g) * r * 0.86;
      const py = Math.sin(g) * r * 0.92;
      k.moveTo(px + r * f, py);
      k.ellipse(px + Math.cos(g) * r * 0.16, py, r * f * 1.18, r * f * 0.82, g, 0, 7);
    }
    k.moveTo(r * 0.1, -r * 0.7);
    k.ellipse(-r * 0.06, -r * 0.82, r * 0.42, r * 0.3, -0.9, 0, 7);
    k.moveTo(r * 0.8, 0);
    k.ellipse(0, 0, r * 0.88, r * 0.8, 0, 0, 7);
  }, base, { edge: r > 40 ? 5 : 3.5, dark, k: r * 0.22, light: m > 1 ? '#ffc0c4' : LITE[who], kl: r * 0.09 });
  if (m >= 2) {
    // ばんそうこう
    c.save();
    c.rotate(-0.5);
    for (const q of m >= 4 ? [0, 1.57] : [0]) {
      c.save();
      c.rotate(q);
      cut(c, (k) => k.roundRect(-r * 0.42, -r * 0.13, r * 0.84, r * 0.26, r * 0.12), PAL.straw, { edge: 0, dark: PAL.strawD, k: r * 0.05 });
      c.restore();
    }
    c.fillStyle = PAL.paperL;
    c.fillRect(-r * 0.13, -r * 0.12, r * 0.26, r * 0.24);
    c.restore();
  }
  if (m >= 3) {
    // じんじん
    c.strokeStyle = PAL.redL;
    c.lineWidth = 4;
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const g = -0.9 + i * 0.9;
      const q = r * (1.52 + (Math.sin(v.time * 7) + 1) * 0.05);
      c.moveTo(Math.cos(g - 0.16) * q, Math.sin(g - 0.16) * q);
      c.quadraticCurveTo(Math.cos(g) * q * 1.1, Math.sin(g) * q * 1.1, Math.cos(g + 0.16) * q, Math.sin(g + 0.16) * q);
    }
    c.stroke();
  }
  c.restore();
}

function steam(c: CanvasRenderingContext2D, x: number, y: number, t: number, k: number): void {
  c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const u = (t * 0.45 + i * 0.21) % 1;
    const px = x + (i - 2) * 30 + Math.sin(t * 1.6 + i * 2) * 8;
    const py = y - 16 - u * 92;
    c.strokeStyle = fade(PAL.white, k * Math.sin(u * Math.PI) * 0.5);
    c.lineWidth = 6 + u * 7;
    c.beginPath();
    c.moveTo(px, py);
    c.bezierCurveTo(px + 11, py - 10, px - 11, py - 20, px + 3, py - 30);
    c.stroke();
  }
}
/** 腫れた手を頭の上に掲げる */
function aloft(v: View, who: 0 | 1, x: number, y: number, side: number, n: number, wag: number): void {
  if (!n) return;
  const q = swell(n);
  const hx = x + side * (24 + q * 0.2) + wag * 6;
  const hy = y - 142 - q * 0.8;
  arm(v.c, x + side * 40, y - 58, x + side * 74, y - 110, hx, hy + q * 0.5, 21, COL[who], DARK[who]);
  mitt(v, who, hx, hy, q, n, -Math.PI / 2 + wag * 0.2);
}
const back = (u: number) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; // 少し行きすぎて戻る

function draw(v: View, s: S): void {
  const c = v.c;
  const A = art(v.px);
  const T = s.f + v.a - 1;
  const at = (n: number) => (n < 0 ? -1 : Math.max(0, n + v.a - 1));
  const sw = at(s.sw);
  const hd = at(s.hd);
  const up = at(s.up);
  const fe = at(s.fe);
  const sk = at(s.sk);
  const kk = at(s.k);
  const fl = at(s.fl);
  const p = s.a;
  const r = (1 - s.a) as 0 | 1;
  const free = s.ph === 4;
  const heat = free ? 1 : (s.lv - 1) / 9;
  warm(c, '最高潮痛仕返間立派小振特大餅');
  const live = (s.ph === 0 || s.ph === 2 || free) && !s.stop;
  const hurtNow = s.stop === 1;
  const ouch = hurtNow && sk >= 10;
  const shut = s.ph === 5;

  // 背景
  fair(v, 0, 0.12);
  if (heat > 0.6) glow(c, MX, 330, 420, PAL.lantern, (heat - 0.6) * 0.8);
  const hopT = clamp((T - s.hop) / 14, 0, 1);
  const hop = shut ? Math.abs(Math.sin(v.time * 7)) : free ? Math.abs(Math.sin(v.time * 9)) : Math.sin(hopT * Math.PI);
  crowd(v, 330, ouch || s.stop ? 0 : hop, shut ? (s.medal ? 1 : 0) : heat, ouch || (shut && !s.medal) ? 1 : 0);
  maku(c, 372, 62, v.time);
  c.drawImage(A.mat, 0, 420, 960, 120);
  if (free && live) burst(c, MX, 340, 330, 34, PAL.goldL, 0.2 + 0.12 * Math.sin(v.time * 20), Math.floor(v.time * 12));
  if (ouch && sk < 34) burst(c, RX - 30, 330, 210, 40, PAL.redL, 0.5 * (1 - (sk - 10) / 24), Math.floor(sk / 3));

  if (!shut) lanterns(v, s, T);
  if (shut) {
    finale(v, s, kk);
    hudScore(v, s.score, MEDAL, { unit: '点' });
    front(v);
    return;
  }
  if (s.ph === 1) {
    swapScene(v, s, kk);
    hudScore(v, s.score, MEDAL, { unit: '点' });
    front(v);
    return;
  }

  // 杵の角度。0 で餅の上、-78度で振り上げ
  let ang = -78;
  if (!free && s.turn === 0 && live) ang -= 18 * smooth(clamp(1 - (s.bp - T) / (per(s) * 0.45), 0, 1));
  if (free && s.turn === 0) ang -= 14;
  let grab = 0; // 杵に餅がくっついている
  let slam = 0; // 着いた瞬間のつぶれ
  if (sw >= 0) {
    if (sw < HIT) ang = lerp(-100, 3, (sw / HIT) ** 1.6);
    else if (sw < HIT + 5) {
      ang = 3 - Math.sin(((sw - HIT) / 5) * Math.PI) * 5;
      slam = 1 - (sw - HIT) / 5;
    } else ang = lerp(3, -78, smooth(clamp((sw - HIT - 5) / 9, 0, 1)));
  } else if (fe >= 0) {
    ang = fe < 5 ? lerp(-104, -30, (fe / 5) ** 1.5) : fe < 14 ? -30 + Math.sin(fe * 3) * 2 : lerp(-30, -90, smooth(clamp((fe - 14) / 10, 0, 1)));
  } else if (s.hold && live) ang = -104 + Math.sin(v.time * 38) * 2;
  let px = PX;
  let py = FLOOR;
  let pm = (heat > 0.5 ? 'happy' : 'normal') as Mood;
  let rm = (heat > 0.5 ? 'happy' : 'normal') as Mood;
  if ((s.hold || fe >= 0) && live) pm = 'smug';
  if (up >= 0 && up < UP + 20) rm = 'smug';
  if (s.hurt[r] >= 3 && live && s.turn === 1) rm = 'scared';
  let rx = RX;
  let ry = FLOOR;
  let rAng = 0;
  let pLean = lerp(-0.16, 0.2, clamp((ang + 90) / 90, 0, 1));
  if (hurtNow) {
    ang = sk < 14 ? 3 : lerp(3, -46, smooth(clamp((sk - 14) / 14, 0, 1)));
    slam = sk < 10 ? 0.7 : 0;
    pm = sk < 10 ? 'normal' : 'scared';
    rm = sk < 10 ? 'normal' : 'dizzy';
    pLean = sk < 14 ? 0.2 : -0.1;
  } else if (s.stop === 2) {
    const pull = smooth(clamp(sk / 34, 0, 1));
    ang = sk < 36 ? lerp(3, -58, pull) + Math.sin(sk * 1.4) * 2 : -86 + Math.exp(-(sk - 36) / 4) * 20;
    grab = sk < 36 ? pull : 0;
    pm = sk < 36 ? 'angry' : 'dizzy';
    pLean = lerp(0.1, -0.35, pull);
  } else if (s.stop === 3) {
    const u = sk / STOP[3];
    ang = -34 - 26 * smooth(clamp(sk / 6, 0, 1)) + Math.sin(sk * 2.7) * 7 * (1 - u);
    px += Math.sin(sk * 3.1) * 7 * (1 - u);
    py += Math.cos(sk * 3.7) * 3 * (1 - u);
    pm = 'dizzy';
    rm = 'smug';
  }

  // 主役
  const rad = (ang * Math.PI) / 180;
  const n = s.hurt[r];
  const R = swell(n);
  shade(c, px, FLOOR + 2, 62);
  shade(c, MX, FLOOR + 4, 120);
  let jump = 0;
  if (ouch) {
    const u = clamp((sk - 10) / 30, 0, 1);
    jump = Math.sin(u * Math.PI) * 118;
    rAng = Math.sin(sk * 1.1) * 0.22 * (1 - clamp((sk - 40) / 40, 0, 1));
    rx += Math.sin(sk * 1.7) * 9 * (1 - clamp((sk - 50) / 36, 0, 1)) + smooth(u) * 24;
  }
  shade(c, rx, FLOOR + 2, 62 - jump * 0.25);
  ry -= jump;
  const inK = hurtNow && sk < 10 ? 1 : hd < 0 ? 0 : hd < 3 ? smooth(hd / 3) : hd < 9 ? 1 : hd < 15 ? 1 - smooth((hd - 9) / 6) : 0;
  const lift = up >= 0 && up < UP ? smooth(clamp(up / 5, 0, 1)) * smooth(clamp((UP - up) / 6, 0, 1)) : s.stop === 3 ? 1 - smooth(clamp((sk - 30) / 10, 0, 1)) : 0;
  hero(v, p, px, py, { scale: HS, act: 'brace', angle: pLean, mood: pm, squash: slam ? -0.25 * slam : 0, t: v.time % 3, look: [0.8, 0.3] });
  hero(v, r, rx, ry, {
    scale: HS, face: -1, t: ouch ? sk / 60 : v.time % 3, act: ouch ? 'panic' : lift > 0.5 ? 'cheer' : 'idle', angle: rAng - inK * 0.2, mood: rm, squash: ouch && jump > 10 ? 0.35 : -0.06 - inK * 0.1, look: [0.8, inK ? 0.6 : 0.1],
  });

  // 臼と餅
  c.drawImage(A.usu, MX - 130, TOP - 34, 260, 170);
  const spin = fl < 14 ? 1 - fl / 14 : 0;
  const bob = Math.sin(v.time * 5) * 1.5;
  let mw = 74;
  let mh = 50 + bob + heat * 14;
  let dent = 0;
  if (s.turn === 1 && live) {
    dent = 12;
    mw = 82;
    mh = 38;
  }
  if (slam) {
    mw = 74 + 32 * slam;
    mh = 34 - 10 * slam;
    dent = 9;
  }
  const flipUp = Math.sin(spin * Math.PI) * 58;
  mh += flipUp;
  mw -= flipUp * 0.34;
  const my = TOP + 2 - lift * 128;
  const head = { x: GRIP.x + Math.cos(rad) * 162, y: GRIP.y + Math.sin(rad) * 162 };
  if (hurtNow && sk < 14) mochi(c, MX, my, 96, 24, 6, 0, 0);
  else if (grab > 0.02) {
    // 杵にくっついて、びよーん
    const tx = head.x + 6;
    const ty = head.y + 30;
    const w = 30 - 19 * grab;
    cut(c, (k) => {
      k.moveTo(MX - 82, TOP + 8);
      k.bezierCurveTo(MX - 60, TOP - 40, lerp(MX, tx, 0.3) - w, lerp(TOP, ty, 0.45), tx - 36, ty + 6);
      k.quadraticCurveTo(tx, ty - 30, tx + 36, ty + 6);
      k.bezierCurveTo(lerp(MX, tx, 0.3) + w, lerp(TOP, ty, 0.45), MX + 60, TOP - 40, MX + 82, TOP + 8);
      k.quadraticCurveTo(MX, TOP + 24, MX - 82, TOP + 8);
    }, PAL.rice, { edge: 3, dark: PAL.riceD, k: 8, rim: PAL.riceX });
  } else mochi(c, MX, my, mw, mh, dent, spin * 26 * Math.sin(spin * 6), spin > 0 ? spin : 0);
  if (live || s.ph === 3) steam(c, MX, my - mh * 0.6, v.time, 0.7 + heat * 0.3);

  // 拍の輪。大きい輪=つく / 小さい輪=返す
  if (live && !free) {
    const w = s.turn ? r : p;
    const beat = (s.turn ? s.br : s.bp) + 3;
    const span = s.turn ? Math.max(20, per(s) * 0.4) : Math.max(24, per(s) * 0.6);
    const d = beat - T;
    if (d < span && d > -12) {
      const mine = v.me < 0 || v.me === w;
      const base = s.turn ? 44 : 78;
      const k = clamp(d / span, 0, 1);
      const cy = TOP - 22;
      const q = d < 0 ? 1 + d / 12 : 1;
      c.globalAlpha = (mine ? 1 : 0.55) * q;
      const ring = (rr: number, lw: number, col: string) => {
        c.beginPath();
        c.ellipse(MX, cy, rr, rr * 0.62, 0, 0, 7);
        c.lineWidth = lw;
        c.strokeStyle = col;
        c.stroke();
      };
      ring(base, mine ? 9 : 6, PAL.paperL);
      ring(base, mine ? 4 : 2.5, DARK[w]);
      const rr = base + k * (s.turn ? 74 : 130);
      ring(rr, mine ? 14 : 8, PAL.paperL);
      ring(rr, mine ? 8 : 4, COL[w]);
      c.globalAlpha = 1;
    }
  }

  // 返し手の腕と手
  const sx = rx - 36;
  const sy = ry - 62;
  const big = clamp((R - 40) / 50, 0, 1);
  let hx = lerp(604, rx + 6, big);
  let hy = lerp(372, ry - 150 - R * 0.86, big) + Math.sin(v.time * 3) * 3;
  let ha = lerp(Math.PI, -Math.PI / 2, big);
  if (hd >= 0 && hd < 3 && !hurtNow) hx += 0;
  hx = lerp(hx, MX + 14 + R * 0.12, inK);
  hy = lerp(hy, TOP - 24 - R * 0.35 - Math.sin(clamp((hd - 3) / 6, 0, 1) * Math.PI) * 34, inK);
  ha = lerp(ha, Math.PI + 0.3, inK);
  let flat = 0;
  if (hurtNow && sk < 10) flat = 1;
  if (ouch) {
    const u = back(clamp((sk - 10) / 9, 0, 1));
    hx = rx - 62 + Math.sin(sk * 2.3) * 12 * (1 - sk / 90) - R * 0.25;
    hy = ry - 118 - R * 0.55 + Math.cos(sk * 2.9) * 8 * (1 - sk / 90);
    ha = -2.0 + Math.sin(sk * 0.9) * 0.4 * (1 - sk / 90);
    const r0 = swell(n - 1);
    const pop1 = lerp(r0 * 0.7, R, u);
    arm(c, sx + 6, sy, sx - 40, sy - 20, hx, hy + pop1 * 0.6, 22, COL[r], DARK[r]);
    mitt(v, r, hx, hy, pop1, n, ha);
  } else if (lift > 0.05 && big < 0.5) {
    // おあずけ。両手で餅を持ち上げる
    arm(c, sx, sy, sx - 20, my - 10, MX + mw * 0.8, my - 4, 20, COL[r], DARK[r]);
    mitt(v, r, MX + mw * 0.72, my - 6, Math.min(40, R), n, Math.PI);
  } else {
    arm(c, sx, sy, (sx + hx) / 2 + 12, Math.max(sy, hy) + 14 - big * 40, hx + Math.cos(ha + Math.PI) * R * 0.5, hy + Math.sin(ha + Math.PI) * R * 0.5, 21, COL[r], DARK[r]);
    mitt(v, r, hx, hy, R, n, ha, flat);
  }

  // 杵とつき手の腕
  const vib = s.stop === 3 ? Math.sin(sk * 5) * 0.05 * (1 - sk / 45) : 0;
  c.save();
  c.translate(GRIP.x + px - PX, GRIP.y + py - FLOOR);
  c.rotate(rad + vib);
  if (sw >= 1 && sw < HIT + 2) {
    // 振りの残像
    c.fillStyle = fade(PAL.paperL, 0.34);
    c.beginPath();
    c.arc(0, 0, 196, -1.5, 0);
    c.arc(0, 0, 128, 0, -1.1, true);
    c.fill();
  }
  const tall = slam ? 1 - slam * 0.12 : 1;
  c.scale(1, tall);
  c.drawImage(A.kine, 162 - 218, -60, 260, 120);
  c.restore();
  const pr = Math.min(38, swell(s.hurt[p]));
  for (const [d, ox, oy] of [[-30, 30, 14], [24, 40, 20]] as const) {
    const gx = GRIP.x + px - PX + Math.cos(rad) * d;
    const gy = GRIP.y + py - FLOOR + Math.sin(rad) * d;
    arm(c, px + ox, py - 66 + oy, px + ox + 34, py - 34, gx, gy, 20, COL[p], DARK[p]);
    mitt(v, p, gx, gy, pr * 0.95, s.hurt[p], rad - 1.2);
  }

  // 痛みの前の、しーんとした間
  if (hurtNow && sk < 10) {
    c.fillStyle = fade(PAL.ink, 0.34);
    c.fillRect(0, 0, 960, 540);
    text(c, '……っ', RX - 6, FLOOR - 196, { size: 40, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 7 });
  }

  // 合図
  if (live) {
    if (!free && s.lead >= 0) {
      const u = T - s.lead;
      const go = u >= ret(s);
      if (u >= 0 && lift < 0.1) text(c, go ? 'はい!' : 'さん', MX, 226, { size: go ? 62 : 52, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 10 });
    }
    cue(v, p, 'つけ!', px - 10, 512, 'A', s.turn === 0);
    cue(v, r, '返せ!', RX - 10, 512, 'A', s.turn === 1);
    if (free) {
      const z = 1 + 0.35 * (1 - clamp(fl / 9, 0, 1));
      c.save();
      c.translate(MX, 176);
      c.scale(z, z);
      text(c, `${s.fin}`, 0, 0, { size: 76, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.michiX, strokeW: 13 });
      text(c, '回', 58 + (s.fin > 9 ? 16 : 0), 16, { size: 26, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.michiX, strokeW: 6 });
      c.restore();
    }
  }
  hudScore(v, s.score, MEDAL, { unit: '点' });
  hudTime(v, free ? FIN - s.k : s.ph === 3 ? FIN : HALF - s.k);
  if (s.ph === 3) banner(v, '仕上げ!', s.k, READY, { sub: '太鼓なし。順番に、好きなだけ速く!', color: PAL.gold, y: 215 });
  front(v);
}
function front(v: View): void {
  v.c.save();
  v.c.scale(2, 2);
  v.parts.draw(v.c, 'back');
  v.parts.draw(v.c, 'front');
  v.c.restore();
  drawPops(v);
}

/** 囃子の段。10個の提灯 */
function lanterns(v: View, s: S, T: number): void {
  const c = v.c;
  const lv = s.ph >= 3 ? 10 : s.lv;
  c.strokeStyle = PAL.woodD;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(262, 12);
  c.quadraticCurveTo(550, 34, 838, 12);
  c.stroke();
  for (let i = 0; i < 10; i++) {
    const x = 322 + i * 51;
    const u = (x - 550) / 288;
    const y = 23 - u * u * 11;
    const top = i === lv - 1 && s.ph < 3;
    const hop = top ? Math.max(0, 1 - (T - s.hop) / 12) * 4 : 0;
    chochin(c, x + Math.sin(v.time * 1.6 + i) * 1.5, y + 23 - hop, top ? 21 : 16.5, i < lv ? 1 : 0, `${i + 1}`, font(c));
  }
}

/** 交代。入れ違いに走る。手が腫れた方は、仕返しの顔 */
function swapScene(v: View, s: S, k: number): void {
  const c = v.c;
  const A = art(v.px);
  const u = smooth(clamp((k - 52) / 62, 0, 1));
  const now = s.a; // これからつく人(いまは右にいる)
  const old = (1 - s.a) as 0 | 1;
  const mad = s.hurt[now] > 0;
  const run = u > 0 && u < 1;
  const x1 = lerp(RX, PX, u);
  const x0 = lerp(PX, RX, u);
  const h = Math.abs(Math.sin(k * 0.45)) * (run ? 18 : 0);
  shade(c, x0, FLOOR + 2, 62);
  hero(v, old, x0, FLOOR - h, { scale: HS, face: u >= 1 ? -1 : 1, act: run ? 'run' : 'idle', vx: run ? 3 : 0, t: v.time % 3, mood: mad ? 'scared' : 'normal' });
  aloft(v, old, x0, FLOOR - h, u >= 1 ? -1 : 1, s.hurt[old], Math.sin(k * 0.3));
  c.drawImage(A.usu, MX - 130, TOP - 34, 260, 170);
  mochi(c, MX, TOP + 2, 74, 50 + Math.sin(v.time * 5) * 2, 0, 0, 0);
  steam(c, MX, TOP - 30, v.time, 0.7);
  c.save();
  c.translate(MX - 122, FLOOR - 6);
  c.rotate(-1.75);
  c.drawImage(A.kine, -218 + 160, -60, 260, 120);
  c.restore();
  shade(c, x1, FLOOR + 4, 62);
  if (mad) glow(c, x1, FLOOR - 70, 150, PAL.red, 0.35 + 0.15 * Math.sin(v.time * 9));
  hero(v, now, x1, FLOOR + 2 - h, { scale: HS * 1.06, face: u >= 1 ? 1 : -1, act: run ? 'run' : 'idle', vx: run ? 3 : 0, t: v.time % 3, mood: mad ? 'angry' : 'happy' });
  aloft(v, now, x1, FLOOR - h, u >= 1 ? 1 : -1, s.hurt[now], Math.sin(k * 0.4));
  const n = s.hurt[now];
  banner(v, '交代!', k, 116, { sub: n ? `${v.names[now]}、手を${n}回つかれた。仕返しの時間だ` : `こんどは${v.names[now]}がつく番`, y: 190, color: COL[now] });
  if (k > 122) text(c, 'つき手と返し手が、入れ替わった', MX, 210, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 6 });
}

/** できあがり。餅の大きさがそのままメダルの大きさ */
function finale(v: View, s: S, k: number): void {
  const c = v.c;
  const A = art(v.px);
  const m = s.medal;
  const size = [0.34, 0.66, 0.9, 1.12][m];
  const u = k < 30 ? 0 : Math.max(0.02, back(clamp((k - 30) / 16, 0, 1)));
  const beat = Math.abs(Math.sin(v.time * 6.5));
  if (m && k >= 30) burst(c, MX, 280, 150 + 120 * size, 26, m === 3 ? PAL.goldL : PAL.paperL, 0.3, Math.floor(v.time * 7));
  const hop = m && k >= 34 ? beat * (12 + m * 9) : 0;
  const gap = m === 3 ? 34 : 0;
  shade(c, PX - gap, FLOOR + 2, 62);
  shade(c, RX + gap, FLOOR + 2, 62);
  const shiver = k < 30 ? Math.sin(k * 2.4) * (k / 30) * 6 : 0;
  c.drawImage(A.usu, MX - 130 + shiver, TOP - 34, 260, 170);
  // 重ね餅
  const one = (y: number, w: number, h: number) =>
    cut(c, (q) => { q.moveTo(MX - w, y - h * 0.4); q.bezierCurveTo(MX - w, y - h * 1.08, MX + w, y - h * 1.08, MX + w, y - h * 0.4); q.bezierCurveTo(MX + w, y + h * 0.12, MX - w, y + h * 0.12, MX - w, y - h * 0.4); }, PAL.rice, { edge: 5, dark: PAL.riceD, k: 20 * size, rim: PAL.riceX });
  if (k < 30) mochi(c, MX + shiver, TOP + 2, 74 + k * 0.7, 46 + k * 1.1, 0, shiver * 2, 0);
  else {
    const sq = 1 + Math.sin(clamp((k - 30) / 40, 0, 1) * 18) * 0.12 * (1 - clamp((k - 30) / 40, 0, 1));
    const w = 140 * size * u * (2 - sq);
    const h = 118 * size * u * sq;
    one(TOP + 6, w, h);
    one(TOP + 6 - h * 0.78, w * 0.7, h * 0.78);
    const ty = TOP + 6 - h * 1.42;
    cut(c, (q) => q.ellipse(MX, ty - 20 * size, 30 * size * u, 25 * size * u, 0, 0, 7), PAL.orange, { edge: 4, dark: PAL.goldD, light: PAL.goldL, k: 9 * size, kl: 4 });
    cut(c, (q) => { q.moveTo(MX, ty - 42 * size); q.quadraticCurveTo(MX + 12 * size, ty - 74 * size, MX + 38 * size, ty - 62 * size); q.quadraticCurveTo(MX + 28 * size, ty - 42 * size, MX, ty - 42 * size); }, PAL.leaf, { edge: 2.5, dark: PAL.leafD, k: 5 });
    // 餅の顔
    const fy = TOP + 6 - h * 0.44;
    c.strokeStyle = c.fillStyle = PAL.ink;
    c.lineWidth = 5 * Math.max(0.6, size);
    c.lineCap = 'round';
    c.beginPath();
    const ex = 34 * size;
    if (m) {
      for (const q of [-1, 1]) { c.moveTo(MX + q * ex - 11 * size, fy); c.quadraticCurveTo(MX + q * ex, fy - 15 * size, MX + q * ex + 11 * size, fy); }
      c.moveTo(MX - 14 * size, fy + 12 * size);
      c.quadraticCurveTo(MX, fy + 28 * size, MX + 14 * size, fy + 12 * size);
    } else {
      for (const q of [-1, 1]) { c.moveTo(MX + q * 14, fy - 2); c.lineTo(MX + q * 14, fy + 2); }
      c.moveTo(MX - 5, fy + 12); c.quadraticCurveTo(MX, fy + 8, MX + 5, fy + 12);
    }
    c.stroke();
    c.fillStyle = fade(PAL.pink, 0.75);
    c.beginPath();
    c.ellipse(MX - ex * 1.6, fy + 10 * size, 12 * size, 7 * size, 0, 0, 7);
    c.ellipse(MX + ex * 1.6, fy + 10 * size, 12 * size, 7 * size, 0, 0, 7);
    c.fill();
  }
  for (const w of [0, 1] as const) {
    const left = s.a === w;
    const x = left ? PX - gap : RX + gap;
    hero(v, w, x, FLOOR - hop, { scale: HS, face: left ? 1 : -1, act: k < 30 ? 'idle' : m ? 'cheer' : 'sad', t: v.time % 3, mood: k < 30 ? 'normal' : m ? 'happy' : 'normal', look: [0.7, -0.5] });
    aloft(v, w, x, FLOOR - hop, left ? -1 : 1, s.hurt[w], m ? Math.sin(v.time * 6 + w) : 0);
  }
  if (k >= 40) {
    const z = Math.max(0.02, back(clamp((k - 40) / 12, 0, 1)));
    c.save();
    c.translate(MX, 58);
    c.scale(z, z);
    text(c, ['……ひとくち分', '小ぶりのお餅!', '立派なお餅!', '特大のお餅!!'][m], 0, 0, { size: m === 3 ? 56 : 48, font: 'head', align: 'center', base: 'middle', color: m === 3 ? PAL.goldL : PAL.paperL, stroke: m ? PAL.michiX : PAL.ink, strokeW: 11 });
    c.restore();
  }
}

/** 一覧の札: 臼と杵と、のびる餅 */
function icon(c: CanvasRenderingContext2D, r: number, t: number): void {
  c.save();
  c.scale(r / 50, r / 50);
  const k = (t * 1.4) % 1;
  const hit = k < 0.12 ? k / 0.12 : 1 - smooth(clamp((k - 0.25) / 0.6, 0, 1));
  const sq = k > 0.1 && k < 0.3 ? 1 : 0;
  cut(c, (p) => { p.moveTo(-28, 12); p.bezierCurveTo(-28, 26, -14, 26, -16, 32); p.lineTo(-23, 44); p.lineTo(23, 44); p.lineTo(16, 32); p.bezierCurveTo(14, 26, 28, 26, 28, 12); p.closePath(); }, PAL.wood, { edge: 2.5, dark: PAL.woodD, light: PAL.woodL, k: 5, kl: 2 });
  cut(c, (p) => p.ellipse(0, 12, 28, 6, 0, 0, 7), PAL.woodL, { edge: 0 });
  cut(c, (p) => p.ellipse(0, 7 + sq * 3, 21 + sq * 5, 12 - sq * 5, 0, 0, 7), PAL.rice, { edge: 1.5, rim: PAL.riceX, dark: PAL.riceD, k: 3 });
  c.save();
  c.translate(-40, 6);
  c.rotate(-1.15 * (1 - hit) - 0.12);
  cut(c, (p) => p.roundRect(-4, -3, 44, 6, 3), PAL.woodL, { edge: 1.8, dark: PAL.wood, k: 2 });
  cut(c, (p) => p.roundRect(31, -17, 16, 31, 4), PAL.straw, { edge: 2.2, dark: PAL.strawD, light: PAL.strawL, k: 4, kl: 1.5 });
  c.fillStyle = PAL.red;
  c.fillRect(31, 4, 16, 4);
  c.restore();
  if (hit > 0.95) { c.strokeStyle = PAL.goldL; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); for (const g of [-2.6, -2.1, -1, -0.5]) { c.moveTo(Math.cos(g) * 28, 4 + Math.sin(g) * 22); c.lineTo(Math.cos(g) * 40, 4 + Math.sin(g) * 34); } c.stroke(); }
  c.restore();
}

// ───────── 音と粒 ─────────
const KEY = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
registerSfx('mo_petan', (k) => {
  k.noise({ kind: 'lp', f: [[0, 1500], [0.09, 260]], dur: 0.13, vol: 1 });
  k.taiko({ kind: 'pon', rate: 0.95, vol: 0.3 });
  k.tone({ f: [[0, 210], [0.06, 120], [0.16, 175]], dur: 0.2, vol: 0.8 });
  k.noise({ kind: 'bp', f: [[0, 900], [0.05, 2300]], q: 2, dur: 0.06, at: 0.05, vol: 0.9 });
}, { vary: 0, pri: 2, lv: 3 });
registerSfx('mo_kaesu', (k) => {
  k.wood({ kind: 'clap', vol: 0.8 });
  k.noise({ kind: 'bp', f: [[0, 500], [0.09, 1900]], q: 3, dur: 0.1, vol: 0.9 });
}, { vary: 0, pri: 2 });
registerSfx('mo_nicha', (k) => {
  for (let i = 0; i < 5; i++) k.noise({ kind: 'bp', f: [[0, 500 + i * 190], [0.07, 1500 + i * 260]], q: 5, dur: 0.08, at: i * 0.1, vol: 1.1 });
  k.tone({ f: [[0, 120], [0.55, 330]], dur: 0.55, env: 'swell', type: 'triangle', vol: 0.5 });
}, { pri: 2, lv: 5 });
registerSfx('mo_kaan', (k) => {
  k.bell({ kind: 'clank', vol: 0.8 });
  k.wood({ kind: 'hyoshi', vol: 0.5 });
  k.tone({ f: 1870, dur: 0.9, vol: 0.35, shape: (u) => 1 + 0.012 * Math.sin(u * 160) });
}, { pri: 3, vary: 0 });
registerSfx('mo_hai', (k) => {
  for (const [i, p] of [[0, 250], [1, 330], [2, 196], [3, 410]] as const) k.voice({ say: [{ v: 'a', ms: 80 }, { v: 'i', ms: 90 }], pitch: [[0, p * 1.1], [1, p * 0.94]], size: 0.8 + i * 0.12, at: i * 0.008, vol: 0.42 });
}, { vary: 0.02 });
for (const w of [0, 1] as const)
  registerSfx('mo_itta' + w, (k) => {
    const b = w ? 210 : 390;
    k.voice({ say: [{ v: 'i', ms: 90 }, { v: 'a', ms: 520 }], pitch: [[0, b], [0.2, b * 2.1], [0.55, b * 1.75], [1, b * 0.9]], size: w ? 0.94 : 0.72, vib: [9, 0.05], vol: 1.25 });
    k.taiko({ kind: 'pon', vol: 0.8 });
  }, { pri: 3 });
/** 餅のかけら */
registerPart('mo_bits', (k, x, y, a = 6) => {
  for (let i = 0; i < a; i++) {
    const p = k.draw((c, q) => { const z = q.a * (1 - q.t / q.life); c.fillStyle = PAL.riceX; c.beginPath(); c.arc(0.6, 0.8, z + 0.6, 0, 7); c.fill(); c.fillStyle = PAL.rice; c.beginPath(); c.arc(0, 0, z, 0, 7); c.fill(); }, x + k.r(-24, 24), y, k.r(0.35, 0.65));
    k.shoot(p, -Math.PI / 2 + k.r(-1.1, 1.1), k.r(90, 200));
    p.g = 520;
    p.a = k.r(2, 4.6);
  }
});

function onFx(v: View, name: string, _x: number, _y: number, a: number, b: number): void {
  const em = (n: string, x: number, y: number, p?: number, q?: number) => v.parts.emit(n, x / 2, y / 2, p, q);
  const up = (n: number) => 2 ** (KEY[Math.min(10, n)] / 12);
  switch (name) {
    case 'mo_don': snd('drum_don', MX, { vol: b ? 0.75 : 1, rate: 1 + a * 0.012 }); if (a >= 4 && !b) snd('mo_hai', MX, { vol: 0.25 + a * 0.05 }); break;
    case 'mo_ka': snd('drum_ka', MX, { vol: b ? 0.75 : 0.9 }); break;
    case 'mo_swing': snd('throw', PX, { vol: 0.25 }); break;
    case 'mo_land':
      snd('mo_petan', MX, { vol: a ? 1 : 0.7, rate: a === 2 ? up(b) : a ? 0.86 : 0.7 });
      em('mo_bits', MX, TOP - 26, a === 2 ? 7 : 3);
      v.shake(a === 2 ? 5 : 3);
      grade(v, a, 376, 268, 0);
      break;
    case 'mo_ret':
      snd('mo_kaesu', MX, { rate: a === 2 ? up(b) * 1.1 : 0.9 });
      em('mo_bits', MX + 20, TOP - 40, 4);
      grade(v, a, 588, 268, 1);
      break;
    case 'mo_count': snd('bell', MX, { vol: 0.5, rate: 2 ** (Math.min(20, a) / 12) }); if (a % 5 === 0) { em('confetti', 170, 230); em('confetti', 790, 230); snd('mo_hai', MX); } break;
    case 'mo_touch': snd('step', RX); break;
    case 'mo_hit': snd('squash', MX); v.shake(4); break;
    case 'mo_ouch':
      snd('mo_itta' + a, RX, { vol: 1 });
      snd('boom', MX, { vol: 0.35 });
      pop(v, ['痛っ!', '痛ったぁ!', '痛ったたた!', '痛ったぁーい!!', 'もう、いやぁぁ!!'][Math.min(4, b - 1)], b >= 4 ? 690 : 720, 158, { size: 42 + Math.min(4, b) * 6, color: PAL.paperL, edge: PAL.redD, life: 1.25, tilt: 0.08 });
      em('star', RX - 40, 300);
      em('mo_bits', MX, TOP - 20, 10);
      v.shake(15);
      break;
    case 'mo_stick': snd('mo_nicha', MX); pop(v, 'べちゃ……', 380, 196, { size: 38, life: 0.8 }); break;
    case 'mo_snap': snd('mag_push', PX); em('mo_bits', 380, 270, 9); v.shake(6); pop(v, 'まだ返してない!', 480, 216, { size: 28, color: PAL.goldL }); break;
    case 'mo_kan': snd('mo_kaan', MX); v.shake(13); em('spark', MX, TOP - 6); pop(v, 'カーーン!', 430, 206, { size: 58, color: PAL.goldL, edge: PAL.woodX, life: 0.95, tilt: -0.08 }); break;
    case 'mo_up': snd('jump_boost', RX, { vol: 0.5 }); pop(v, 'おあずけ!', 650, 206, { size: 30, color: PAL.goldL }); break;
    case 'mo_feint': snd('throw', PX, { vol: 0.5 }); snd('step', PX); break;
    case 'mo_tricked': snd('voice_wow' + a, RX, { vol: 0.8 }); pop(v, 'だまされた!', RX - 20, 236, { size: 32, color: PAL.goldL }); break;
    case 'mo_miss': snd('ui_error', a ? RX : PX, { vol: 0.6 }); pop(v, 'おーい', MX, 236, { size: 30 }); break;
    case 'mo_lvup': snd('swap', MX, { rate: up(a) }); snd('mo_hai', MX, { vol: 0.9 }); em('confetti', 322 + (a - 1) * 51, 50); pop(v, a === 10 ? '最高潮!!' : '速くなる!', MX, 122, { size: a === 10 ? 40 : 30, color: PAL.goldL, edge: PAL.michiX }); break;
    case 'mo_max': snd('mo_hai', MX); em('confetti', MX, 120); break;
    case 'mo_swap': snd('drum_roll', MX, { vol: 0.7 }); break;
    case 'mo_run': snd('step', MX); snd('voice_hey0', 700, { vol: 0.4 }); break;
    case 'mo_fin': snd('drum_roll', MX); break;
    case 'mo_go': snd('count_go', MX); break;
    case 'mo_over': snd('whistle', MX); snd('drum_roll', MX, { vol: 0.6 }); break;
    case 'mo_end':
      if (a) { snd('drum_don', MX); snd('mo_hai', MX); snd('voice_yay0', PX); snd('voice_yay1', RX); em('confetti', 210, 170); em('confetti', 750, 170); v.shake(6 + a * 3); }
      else { snd('mo_petan', MX, { rate: 1.6 }); snd('voice_sorry0', PX); }
      break;
  }
}
function grade(v: View, g: number, x: number, y: number, side: number): void {
  const tilt = side ? 0.1 : -0.1;
  if (g === 2) pop(v, '良', x, y, { size: 44, color: PAL.goldL, edge: PAL.redD, life: 0.5, tilt });
  else if (g === 1) pop(v, '可', x, y, { size: 32, color: PAL.paperL, edge: PAL.indigoD, life: 0.45, tilt });
  else pop(v, 'ズレた', x, y, { size: 24, color: PAL.stoneL, life: 0.45, tilt });
}

registerMini({
  id: 'mochi',
  name: '餅つき',
  title: 'ぺったん阿吽',
  kind: 'coop',
  how: ['1人がつき、1人が返す。順番に、拍に合わせて。', '調子がいいほど速くなる。ズレると手をつく!'],
  keys: [],
  roles: [
    { name: 'つき手', keys: [['A', 'つく'], ['C', 'つくふり']] },
    { name: '返し手', keys: [['A', '餅を返す'], ['C', 'おあずけ']] },
  ],
  unit: '点',
  demo: {
    sec: 9,
    from(s: S) {
      s.lv = 3;
      lead(s, 1);
    },
    play(s: S, who) {
      if (s.stop || s.ph !== 0) return 0;
      const at = (s.a === who ? s.bp : s.br) + 2;
      return s.f >= at && s.f < at + 7 ? BTN.A : 0;
    },
  },
  icon,
  awards,
  mode: { init: ({ first }) => create(first), step, result, draw, onFx, music: () => null },
});
function awards(r: ModeResult): { who: 0 | 1; name: string; why: string }[] {
  const t = r.stats;
  const out: { who: 0 | 1; name: string; why: string }[] = [];
  for (const i of [0, 1] as const) {
    const o = 1 - i;
    const c: [number, string, string][] = [
      [t.hitHand[i] * 3, t.hitHand[i] >= 3 ? '相方たたき職人' : '手もつく名人', `相方の手をつくこと${t.hitHand[i]}回`],
      [t.cheat[i] * 5, 'ふり上手', `つくふりで${t.cheat[i]}回だました`],
      [t.prank[i] * 4, 'おあずけの鬼', `空の臼を${t.prank[i]}回つかせた`],
      [t.stick[i] * 3, 'せっかち', `返す前についた ${t.stick[i]}回`],
      [t.miss[i] * 2, 'うわの空', `${t.miss[i]}回ぼんやりした`],
      [t.hitHand[o] * 2 - 1, '手の皮あつし', `${t.hitHand[o]}回つかれても、まだ返す`],
      [t.good[i] / 14, '拍の申し子', `「良」が${t.good[i]}回`],
    ];
    c.sort((a, b) => b[0] - a[0]);
    for (const [v, name, why] of c.slice(0, 2)) if (v > 1) out.push({ who: i, name, why });
  }
  return out;
}
