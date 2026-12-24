// 屋台戦車の画面。場ぜんぶを真上から映す
import { PAL, fade, hash, pattern, roundRect } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { drawFace } from '../../art/hero.ts';
import { keycap, panel, text } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { banner, cue, drawPops, hero, hudScore, hudTime, pop, snd } from '../kit.ts';
import { chochin, firework } from '../kawa/art.ts';
import type { C2 } from '../kawa/art.ts';
import { legs } from '../kawa/draw.ts';
import { OX, OY, T, baleArt, body, bossArt, cork, daruma, frog, ground, shieldArt, targetArt, turret, uncleArt } from './art.ts';
import { BALES, D, H, K, KIND, MARKS, UNCLES, W, driver, gunner, uncleRay } from './sim.ts';
import type { Sensha, Target } from './sim.ts';

const TAU = Math.PI * 2;
const X = (x: number): number => OX + x * T;
const Y = (y: number): number => OY + y * T;
const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const ease = (k: number): number => ((k = clamp(k)), k * k * (3 - 2 * k));
const lp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** ぽんと出て、少し行きすぎて戻る */
const spring = (k: number): number => (k >= 1 ? 1 : k <= 0 ? 0 : 1 + 0.28 * Math.sin(k * Math.PI) - (1 - k) * (1 - k));
const COL = [PAL.michi, PAL.zure];

function moat(v: View, t: number): void {
  const c = v.c;
  c.fillStyle = PAL.waterD;
  c.fillRect(0, 0, 960, 540);
  c.save();
  const o = (t * 14) % 240;
  c.translate(o - 240, Math.sin(t) * 3);
  c.fillStyle = pattern(c, 'seigaiha', fade(PAL.water, 0.75), 1.6);
  c.fillRect(0, -10, 1240, 570);
  c.restore();
  // 流し灯籠
  for (let i = 0; i < 12; i++) {
    const q = (t * 12 + i * 170) % 2760;
    const [x, y] = q < 960 ? [q, 528] : q < 1500 ? [934, 528 - (q - 960)] : q < 2420 ? [934 - (q - 1500), 56] : [26, 56 + (q - 2420) * 1.4];
    chochin(c, v.px, x, y + Math.sin(t * 2 + i) * 2, 0.7, i % 2);
  }
  c.strokeStyle = fade(PAL.waterL, 0.8);
  c.lineWidth = 3;
  const g = 21 + Math.sin(t * 2.2) * 3;
  roundRect(c, OX - g, OY - g + 4, W * T + g * 2, H * T + g * 2 + 12, 26);
  c.stroke();
}

// ---- 戦車 ----
interface Pose {
  x: number;
  y: number;
  th: number;
  tur: number;
}
function tank(v: View, s: Sensha, p: Pose, t: number): void {
  const c = v.c;
  const x = X(p.x);
  const y = Y(p.y);
  if (s.moat > 0) {
    drown(v, s, x, y, t);
    return;
  }
  const dr = driver(s);
  const gu = gunner(s);
  const kick = s.cd > 8 ? (s.cd - 8) / 10 : 0;
  const fl = s.flat > 0 ? (s.flat > 12 ? 1 : s.flat / 12) : 0;
  const boing = s.flat > 0 && s.flat <= 12 ? Math.sin((s.flat / 12) * Math.PI) * 0.35 : 0;
  c.fillStyle = 'rgba(28,12,40,0.3)';
  c.beginPath();
  c.ellipse(x + 6, y + 10, 50, 46, 0, 0, TAU);
  c.fill();
  c.save();
  c.translate(x, y);
  // ぺちゃんこは、画面の上下につぶす
  c.scale(1.12 * (1 + fl * 0.5 - boing * 0.3), 1.12 * (1 - fl * 0.72 + boing));
  if (s.stun > 0 && !s.flat) c.translate(0, -Math.abs(Math.sin(s.stun * 0.35)) * 12);
  const blink = s.safe > 0 && s.stun === 0 && s.ph !== 1 && Math.floor(s.safe / 5) % 2 === 1;
  if (blink) c.globalAlpha = 0.55;
  c.save();
  c.rotate(p.th * D + Math.PI / 2);
  body(c, v.px, -(p.x * Math.cos(p.th * D) + p.y * Math.sin(p.th * D)) * T);
  if (s.st.moat[0] + s.st.moat[1] > 0) {
    c.save();
    c.translate(18, 32);
    frog(c, v.px);
    c.restore();
  }
  c.restore();
  c.globalAlpha = 1;
  // 2人の席。交代のあいだは、とび移る
  const q = s.ph === 1 ? ease((s.t + v.a - 46) / 46) : 0;
  const hop = s.ph === 1 ? Math.sin(clamp((s.t + v.a - 46) / 46) * Math.PI) * 62 : 0;
  const a = (p.th + p.tur) * D;
  const seat: [number, number] = [Math.cos(p.th * D) * 27, Math.sin(p.th * D) * 27];
  const drive = (): void => {
    const act = s.ph === 3 ? (s.score >= MARKS[0] ? 'cheer' : 'sad') : s.stun > 0 ? 'panic' : s.load > 0 ? 'duck' : Math.abs(s.v) > 1 ? 'push' : 'sit';
    hero(v, dr, lp(seat[0], 0, q) - hop * 0.8, lp(seat[1] + 14, 8, q) - hop, { scale: 1.3, act, t, face: Math.cos(p.th * D) >= 0 ? 1 : -1, mood: s.ph === 3 ? (s.score >= MARKS[0] ? 'happy' : 'normal') : s.stun > 0 ? 'dizzy' : s.boss.st === 1 ? 'scared' : s.streak >= 3 ? 'happy' : 'normal', squash: s.load > 0 ? Math.sin((s.load / K.load) * Math.PI) * -0.5 : 0 });
  };
  const gun = (): void => {
    c.save();
    c.rotate(a);
    turret(c, v.px, kick, COL[s.ph === 1 && q > 0.5 ? dr : gu]);
    c.restore();
    const act = s.ph === 3 ? (s.score >= MARKS[0] ? 'cheer' : 'sad') : s.stun > 0 ? 'panic' : kick > 0.2 ? 'brace' : 'idle';
    hero(v, gu, lp(-Math.cos(a) * (7 + kick * 9), seat[0], q) + hop * 0.8, lp(9 - Math.sin(a) * (4 + kick * 7), seat[1] + 14, q) - hop * 0.7, { scale: 1.45, act, t: t + 0.4, face: Math.cos(a) >= 0 ? 1 : -1, mood: s.ph === 3 ? (s.score >= MARKS[0] ? 'happy' : 'normal') : s.stun > 0 || s.dizzy > 0 ? 'dizzy' : s.streak >= 3 ? 'happy' : 'normal', squash: kick * -0.4, angle: s.dizzy > 0 ? Math.sin(t * 12) * 0.2 * (s.dizzy / 60) : 0 });
  };
  if (seat[1] < 0) {
    drive();
    gun();
  } else {
    gun();
    drive();
  }
  c.restore();
  if (s.stun > 0 || s.dizzy > 0)
    for (let i = 0; i < 4; i++) {
      const b = t * 7 + (i / 4) * TAU;
      c.fillStyle = PAL.goldL;
      star(c, x + Math.cos(b) * 44, y - 46 + Math.sin(b) * 13, 9);
    }
  // 弾ごめの輪
  if (s.load > 0) {
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.strokeStyle = fade(PAL.ink, 0.55);
    c.beginPath();
    c.arc(x, y, 60, 0, TAU);
    c.stroke();
    c.strokeStyle = PAL.goldL;
    c.beginPath();
    c.arc(x, y, 60, -Math.PI / 2, -Math.PI / 2 + ((s.load + v.a) / K.load) * TAU);
    c.stroke();
  }
}
function star(c: C2, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    c.lineTo(x + Math.cos(a) * r * (i % 2 ? 0.45 : 1), y + Math.sin(a) * r * (i % 2 ? 0.45 : 1));
  }
  c.closePath();
  c.fill();
}
/** 堀へどぼん。屋根がぷかり、片方は足だけ */
function drown(v: View, s: Sensha, x: number, y: number, t: number): void {
  const c = v.c;
  const k = K.moat - s.moat + v.a;
  const out = s.x < 1 ? [-1, 0] : s.x > W - 1 ? [1, 0] : s.y < 1 ? [0, -1] : [0, 1];
  const q = clamp(k / 16);
  const px = clamp(x + out[0] * 26 * q, lp(70, 188, q), lp(890, 772, q));
  const py = clamp(y + out[1] * 20 * q, lp(80, 172, q), lp(486, 432, q));
  if (q < 1) {
    c.save();
    c.translate(px, py - Math.sin(q * Math.PI) * 60);
    c.rotate(s.th * D + Math.PI / 2 + q * 5);
    c.scale(1.12 - q * 0.4, 1.12 - q * 0.4);
    body(c, v.px, 0);
    c.restore();
    return;
  }
  // 大写しにして見せる
  const z = 1.45 * spring((k - 14) / 12) * clamp(s.moat / 8);
  c.save();
  c.translate(px, py);
  c.scale(z, z);
  c.translate(-px, -py);
  for (const [g, col] of [[9, PAL.paperL], [5, PAL.waterL], [0, PAL.waterD]] as const) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU;
      const w = 1 + 0.05 * Math.sin(a * 9 + t * 4);
      c.lineTo(px + Math.cos(a) * (116 + g) * w, py + 6 + Math.sin(a) * (46 + g) * w);
    }
    c.fill();
  }
  c.strokeStyle = fade(PAL.paperL, 0.8);
  c.lineWidth = 4;
  for (let i = 0; i < 2; i++) {
    const r = (t * 0.8 + i * 0.5) % 1;
    c.globalAlpha = 1 - r;
    c.beginPath();
    c.ellipse(px, py + 8, 70 + r * 60, 24 + r * 22, 0, 0, TAU);
    c.stroke();
  }
  c.globalAlpha = 1;
  // 浮いた屋根
  c.save();
  c.translate(px, py + Math.sin(t * 3) * 3 - 6);
  c.rotate(0.12 + Math.sin(t * 2) * 0.06);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = PAL.paperL;
    c.fillRect(-44 + i * 14 - 3, -18, 20, 34);
    c.fillStyle = i % 2 ? PAL.paperL : PAL.red;
    c.fillRect(-42 + i * 14, -15, 14, 28);
  }
  c.restore();
  const up = clamp((k - 14) / 10);
  legs(v, gunner(s), px + 70, py + 24, 1.9, t, up);
  // 運転手は顔だけ出して、あっぷあっぷ
  const dr = driver(s);
  c.save();
  c.beginPath();
  c.rect(px - 150, py - 120, 130, 140);
  c.clip();
  hero(v, dr, px - 76, py + 52 - Math.sin(t * 8) * 7 + (1 - up) * 40, { act: 'panic', mood: 'scared', scale: 2, t: t * 1.4, face: 1 });
  c.restore();
  c.strokeStyle = PAL.waterL;
  c.lineWidth = 5;
  c.beginPath();
  c.ellipse(px - 76, py + 20, 38, 8, 0, 0, TAU);
  c.stroke();
  c.restore();
}
/** 砲の先の、ねらいの点線 */
function sight(v: View, s: Sensha, p: Pose, t: number): void {
  if (s.moat || s.stun || s.ph === 1 || s.ph === 3) return;
  const c = v.c;
  const mine = v.me < 0 || v.me === gunner(s);
  const a = (p.th + p.tur) * D;
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  c.fillStyle = s.ammo ? fade(PAL.paperL, mine ? 0.95 : 0.5) : fade(PAL.redL, 0.7);
  const o = (t * 1.6) % 0.62;
  for (let d = 1.9 + o; d < (mine ? 8.5 : 5); d += 0.62) {
    const x = p.x + cs * d;
    const y = p.y + sn * d;
    if (BALES.some(([bx, by]) => Math.abs(x - bx) < 1 && Math.abs(y - by) < 0.5) || x < 0 || x > W || y < 0 || y > H) break;
    c.beginPath();
    c.arc(X(x), Y(y), 4.4 - d * 0.28, 0, TAU);
    c.fill();
  }
}

// ---- 的 ----
function target(v: View, s: Sensha, g: Target, x: number, y: number, t: number): void {
  const c = v.c;
  const k = g.t + v.a;
  const left = K.life - k;
  const z = Math.min(spring(k / 13), clamp(left / 12));
  const hot = g.k === KIND.bomb ? clamp((k - K.fuse + 80) / 80) : 0;
  const late = g.k !== KIND.bomb && left < 70 && left > 12 ? Math.sin(left * 0.9) * 2.4 : 0;
  c.save();
  c.translate(x + late, y);
  if (g.k === KIND.bomb) {
    if (hot > 0) {
      c.fillStyle = fade(PAL.red, 0.12 + 0.14 * (Math.floor(k / 6) % 2));
      c.strokeStyle = PAL.red;
      c.lineWidth = 4;
      c.setLineDash([12, 9]);
      c.beginPath();
      c.arc(0, 0, K.boom * T, 0, TAU);
      c.fill();
      c.stroke();
      c.setLineDash([]);
    }
    c.lineWidth = 6;
    c.strokeStyle = hot > 0 ? PAL.redL : PAL.goldL;
    c.beginPath();
    c.arc(0, 0, 41, -Math.PI / 2, -Math.PI / 2 + clamp(1 - k / K.fuse) * TAU);
    c.stroke();
  }
  c.save();
  // 地面からぬっと起き上がる
  c.translate(0, 34);
  const fat = 1 + hot * 0.16 * (1 + Math.sin(k * 0.8));
  c.scale(1.06 * fat * (z < 1 ? 1.1 : 1), 1.06 * fat * z);
  c.translate(0, -34);
  if (g.k === KIND.fox) c.rotate(Math.sin(t * 7 + g.id) * 0.14 + (g.vx > 0 ? 0.08 : -0.08));
  else if (g.k === KIND.daruma) c.rotate(Math.sin(t * 2.4 + g.id) * 0.07);
  targetArt(c, v.px, g.k);
  if (g.k === KIND.cat) {
    // 手まねき
    const w = Math.sin(t * 6);
    c.fillStyle = PAL.paperX;
    c.beginPath();
    c.ellipse(-28, -20 + w * 6, 10, 13, -0.3, 0, TAU);
    c.fill();
    c.fillStyle = PAL.white;
    c.beginPath();
    c.ellipse(-28, -20 + w * 6, 7.5, 10.5, -0.3, 0, TAU);
    c.fill();
  }
  c.restore();
  if (g.k === KIND.bomb && z > 0.9) {
    c.fillStyle = PAL.goldL;
    star(c, 0, -40, 9 + Math.sin(t * 40) * 4 + hot * 6);
    c.fillStyle = PAL.redL;
    star(c, 0, -40, 5);
  }
  if (g.k === KIND.shield && z > 0.5) {
    c.rotate(g.a * D);
    c.translate(33, 0);
    c.scale(z, z);
    shieldArt(c, v.px);
  }
  c.restore();
}
function uncle(v: View, s: Sensha, i: number, t: number): void {
  const u = s.uncles[i];
  if (!u.st) return;
  const c = v.c;
  const x = X(UNCLES[i][0]) + (i ? 6 : -6);
  const y = Y(UNCLES[i][1]) + (i ? 2 : -2);
  const warn = u.st === 1 && u.t > K.uncle - K.warn;
  const a = warn ? u.a * D : Math.atan2(s.y - UNCLES[i][1], s.x - UNCLES[i][0]);
  if (warn) {
    const k = (u.t + v.a - K.uncle + K.warn) / K.warn;
    const L = uncleRay(s, i) * T;
    c.save();
    c.translate(X(UNCLES[i][0]), Y(UNCLES[i][1]));
    c.rotate(a);
    c.fillStyle = fade(PAL.red, 0.25 + 0.5 * k * (Math.floor(u.t / 4) % 2 ? 1 : 0.55));
    c.fillRect(30, -2 - k * 5, L - 30, 4 + k * 10);
    c.fillStyle = PAL.paperL;
    c.fillRect(30, -1.4, L - 30, 2.8);
    c.restore();
  }
  c.save();
  c.translate(x, y + (u.st === 2 ? 20 : 0));
  if (u.st === 2) c.rotate((i ? 1 : -1) * 1.25 * Math.min(1, u.t / 10));
  const pop1 = u.st === 1 ? 1 + 0.12 * Math.max(0, 1 - u.t / 10) : 1;
  c.scale(pop1, pop1);
  uncleArt(c, v.px, u.st === 2 ? 1 : 0);
  c.restore();
  if (u.st === 1) {
    c.save();
    c.translate(x, y + 16);
    c.rotate(a);
    if (Math.cos(a) < 0) c.scale(1, -1);
    c.fillStyle = PAL.paperL;
    c.fillRect(-12, -8, 58, 16);
    c.fillStyle = PAL.woodD;
    c.fillRect(-9, -5, 30, 11);
    c.fillStyle = PAL.stoneD;
    c.fillRect(20, -4, 23, 7);
    c.restore();
    if (warn) text(c, '!', x, y - 48, { size: 36, font: 'head', align: 'center', base: 'middle', color: PAL.redL, stroke: PAL.paperL, strokeW: 7 });
  } else if (u.t < 200) text(c, 'きゅう…', x + (i ? -34 : 44), y - 34, { size: 16, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.indigoD, strokeW: 4 });
}
const BR = 66;
function bossDraw(v: View, s: Sensha, p: Sensha, t: number): void {
  const b = s.boss;
  if (!b.st) return;
  const c = v.c;
  const x = X(lp(p.boss.st ? p.boss.x : b.x, b.x, v.a));
  let y = Y(lp(p.boss.st ? p.boss.y : b.y, b.y, v.a));
  const k = b.t + v.a;
  if (b.st === 2) {
    // まっぷたつ。中から小さなだるまがあふれる
    if (k > 100) return;
    const q = k / 100;
    for (const d of [-1, 1]) {
      c.save();
      c.translate(x + d * (18 + q * 120), y - Math.sin(clamp(q * 1.5) * Math.PI) * 90 + q * 20);
      c.rotate(d * q * 2.4);
      c.globalAlpha = clamp((1 - q) * 3);
      c.beginPath();
      c.rect(d > 0 ? 0 : -90, -90, 90, 180);
      c.clip();
      bossArt(c, v.px, 7, BR);
      c.restore();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.3;
      const r = (60 + hash(i, 5) * 170) * (1 - (1 - q) * (1 - q));
      c.save();
      c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 - Math.abs(Math.sin(q * 9 + i)) * 50 * (1 - q));
      c.rotate(q * 9 * (i % 2 ? 1 : -1));
      c.globalAlpha = clamp((1 - q) * 3);
      daruma(c, 13, 0);
      c.restore();
    }
    return;
  }
  // 空から降ってくる
  const drop = clamp(k / 26);
  const sh = 0.4 + 0.6 * drop;
  c.fillStyle = 'rgba(28,12,40,0.34)';
  c.beginPath();
  c.ellipse(x + 8, y + 46, 66 * sh, 24 * sh, 0, 0, TAU);
  c.fill();
  y -= (1 - drop * drop) * 420 + (k > 26 && k < 44 ? Math.sin(((k - 26) / 18) * Math.PI) * 26 : 0);
  const flat = s.flat > 40 ? (s.flat - 40) / 20 : 0;
  const sq = k > 26 && k < 34 ? 0.2 : b.hit > 0 ? (b.hit / 14) * 0.18 : 0;
  c.save();
  c.translate(x + (b.hit > 8 ? Math.sin(b.hit * 3) * 6 : 0), y - flat * 26);
  c.scale(1 + sq, 1 - sq);
  c.rotate(k < 60 ? Math.sin(k * 0.5) * 0.06 : lp(p.boss.roll, b.roll, v.a) * 1.1);
  bossArt(c, v.px, K.bossHp - b.hp, BR);
  if (b.hit > 9) {
    c.globalAlpha = (b.hit - 9) / 6;
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.arc(0, 0, BR, 0, TAU);
    c.fill();
  }
  c.restore();
  if (s.ph !== 3) for (let i = 0; i < K.bossHp; i++) {
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(x - 56 + i * 16, y - 88, 8, 0, TAU);
    c.fill();
    c.fillStyle = i < b.hp ? PAL.redL : fade(PAL.paperL, 0.25);
    c.beginPath();
    c.arc(x - 56 + i * 16, y - 88, 5.6, 0, TAU);
    c.fill();
  }
}

// ---- 下の帯: 残り弾と、自分の役 ----
function belt(v: View, s: Sensha): void {
  const c = v.c;
  // 交代の帯が出たら、次の役を見せる
  const pilot = s.ph === 1 && s.t > 46 ? gunner(s) : driver(s);
  panel(c, 10, 492, 190, 46, { kind: 'dark', r: 14 });
  const empty = s.ammo === 0 && Math.floor(s.f / 10) % 2 === 0;
  for (let i = 0; i < K.ammo; i++) {
    const x = 45 + i * 52;
    c.save();
    c.translate(x, 515);
    const fresh = i === s.ammo && s.load > 0 ? s.load / K.load : 0;
    if (i < s.ammo || fresh) {
      c.globalAlpha = i < s.ammo ? 1 : 0.35 + fresh * 0.4;
      const z = 1.25 * (i < s.ammo ? 1 : fresh);
      c.scale(z, z);
      c.rotate(-0.25);
      cork(c, v.px);
    } else {
      c.strokeStyle = empty ? PAL.redL : fade(PAL.paperL, 0.35);
      c.lineWidth = 3;
      c.setLineDash([5, 5]);
      roundRect(c, -18, -13, 36, 26, 6);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }
  const card = (who: 0 | 1, x: number, w: number): void => {
    const dr = pilot === who;
    panel(c, x, 492, w, 46, { kind: 'dark', r: 14 });
    drawFace(c, who, x + 28, 515, 15, s.stun > 0 ? 'dizzy' : 'normal');
    text(c, dr ? '運転' : '砲手', x + 50, 515, { size: 20, font: 'head', base: 'middle', color: who ? PAL.zureL : PAL.michiL });
    const cd = dr ? s.spinCd / K.spinCd : s.airCd / K.air;
    const ks: [string, string, number][] = dr ? [['←→', '回る', 0], ['↑↓', '進む', 0], ['B', 'こめる', 0], ['C', '急旋回', cd]] : [['←→', '回す', 0], ['A', '撃つ', 0], ['C', '空気砲', cd]];
    let cx = x + 104;
    const wide = w > 500;
    for (const [q, say, off] of ks) {
      c.globalAlpha = off > 0 ? 0.4 : 1;
      const hot = dr ? q === 'B' && s.ammo === 0 : q === 'A' && s.ammo > 0 && s.t < 240;
      for (const one of [...q]) cx += keycap(c, keyOf(one, who), cx, 515, { size: wide ? 26 : 19, hot }) + 3;
      cx += text(c, say, cx + 3, 515, { size: wide ? 17 : 12, base: 'middle', color: PAL.paperL }) + (wide ? 17 : 8);
      c.globalAlpha = 1;
    }
  };
  if (v.me >= 0) card(v.me as 0 | 1, 380, 570);
  else {
    card(pilot, 208, 378);
    card((1 - pilot) as 0 | 1, 592, 358);
  }
}
/** その場でやってほしいことを、戦車の上に出す */
function calls(v: View, s: Sensha, p: Pose): void {
  if (s.ph === 1 || s.ph === 3 || s.moat || s.stun) return;
  const x = clamp(X(p.x), 130, 830);
  const up = p.y > 2.3;
  const y = Y(p.y) + (up ? -84 : 84);
  if (s.ammo === 0 && !s.load) cue(v, driver(s), 'こめろ!', v.me === gunner(s) ? x : x - 10, y, 'B');
  else if (s.ph === 0 && s.t < 200) {
    cue(v, gunner(s), '撃て!', x - 10, y, 'A');
  }
}

export function draw(v: View, s: Sensha, p: Sensha): void {
  const c = v.c;
  const t = v.time;
  const jump = Math.abs(s.x - p.x) > 1.2 || Math.abs(s.y - p.y) > 1.2 || Math.abs(s.th - p.th) > 40;
  const b: Pose = jump ? s : { x: lp(p.x, s.x, v.a), y: lp(p.y, s.y, v.a), th: lp(p.th, s.th, v.a), tur: lp(p.tur, s.tur, v.a) };
  c.fillStyle = PAL.waterD;
  c.fillRect(0, 0, 960, 540);
  c.save();
  // 急旋回のあと、砲手の画面だけ目が回る
  const diz = s.dizzy > 0 ? (s.dizzy / 60) * (v.me < 0 ? 0.25 : v.me === gunner(s) ? 1 : 0) : 0;
  if (diz) {
    const q = 60 - s.dizzy + v.a;
    c.translate(480, 280);
    c.rotate(Math.sin(q * 0.22) * 0.13 * diz);
    c.scale(1 + 0.16 * diz + Math.sin(q * 0.31) * 0.05 * diz, 1 + 0.16 * diz - Math.sin(q * 0.31) * 0.05 * diz);
    c.translate(-480, -280);
  }
  // 終わりは戦車に寄る
  if (s.ph === 3) {
    const z = 1 + ease((s.t + v.a) / 40) * 0.95;
    const fx = X(b.x);
    const fy = Y(b.y);
    const k = ease((s.t + v.a) / 40);
    c.translate(lp(fx, 480, k), lp(fy, 330, k));
    c.scale(z, z);
    c.translate(-fx, -fy);
  }
  moat(v, t);
  ground(c, v.px);
  v.parts.draw(c, 'back');
  sight(v, s, b, t);
  // 奥から順に
  const list: [number, () => void][] = BALES.map(([x, y]) => [y, () => {
    c.save();
    c.translate(X(x), Y(y));
    baleArt(c, v.px);
    c.restore();
  }]);
  for (const g of s.ts) {
    const o = p.ts.find((q) => q.id === g.id) ?? g;
    list.push([g.y, () => target(v, s, g, X(lp(o.x, g.x, v.a)), Y(lp(o.y, g.y, v.a)), t)]);
  }
  UNCLES.forEach((u, i) => list.push([u[1], () => uncle(v, s, i, t)]));
  list.push([s.moat ? 99 : b.y, () => tank(v, s, b, t)]);
  list.push([s.flat > 30 ? 98 : s.boss.y, () => bossDraw(v, s, p, t)]);
  list.sort((q, r) => q[0] - r[0]).forEach((q) => q[1]());
  // 弾
  for (const q of s.shots) {
    const o = p.shots.find((r) => r.id === q.id) ?? q;
    const x = X(lp(o.x, q.x, v.a));
    const y = Y(lp(o.y, q.y, v.a));
    c.save();
    c.translate(x, y);
    c.rotate(q.a * D);
    c.fillStyle = fade(PAL.paperL, 0.55);
    c.beginPath();
    c.moveTo(-12, -9);
    c.lineTo(-Math.min(80, q.d * 30), 0);
    c.lineTo(-12, 9);
    c.fill();
    cork(c, v.px);
    c.restore();
  }
  for (const q of s.peas) {
    const o = p.peas.find((r) => r.id === q.id) ?? q;
    const x = X(lp(o.x, q.x, v.a));
    const y = Y(lp(o.y, q.y, v.a));
    for (const [r, col] of [[12, PAL.paperL], [9, PAL.redD], [5.5, PAL.redL]] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  }
  // 空気砲
  if (s.airT > 0) {
    const q = 1 - (s.airT - v.a) / 20;
    c.save();
    c.translate(X(b.x), Y(b.y));
    c.rotate((b.th + b.tur) * D);
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const r = (0.9 + q * 2.6 - i * 0.45) * T;
      if (r < 30) continue;
      c.strokeStyle = fade(i % 2 ? PAL.waterL : PAL.paperL, 1 - q);
      c.lineWidth = 13 - i * 2;
      c.beginPath();
      c.arc(0, 0, r, -0.85, 0.85);
      c.stroke();
    }
    c.restore();
  }
  v.parts.draw(c, 'front');
  calls(v, s, b);
  c.restore();
  // 大だるまを倒した花火
  if (s.boss.st === 2 && (s.boss.t < 150 || s.ph === 3)) {
    const k = s.ph === 3 ? s.t + v.a : s.boss.t + v.a;
    const F = [[220, 150, 110, 4, PAL.goldL], [720, 130, 130, 16, PAL.pink], [460, 110, 100, 34, PAL.zureL], [160, 340, 100, 52, PAL.redL], [800, 330, 110, 62, PAL.gold], [500, 180, 140, 82, PAL.paperL]] as const;
    for (const [x, y, r, at0, col] of F) firework(c, x, y, r, (k - at0) / 50, col);
  }
  if (s.ph !== 3) belt(v, s);
  hudScore(v, s.score, MARKS, { unit: '点' });
  hudTime(v, s.ph === 0 || s.ph === 2 ? K.half - s.t : s.ph === 1 ? K.half : 0);
  if (s.ph !== 3) {
    c.fillStyle = fade(PAL.ink, 0.7);
    roundRect(c, 790, 20, 48, 34, 10);
    c.fill();
    text(c, s.ph === 2 ? '後半' : '前半', 814, 38, { size: 15, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
  }
  if (s.streak >= 3 && s.ph !== 3) {
    const z = 1 + (s.stop > 0 ? 0.35 : 0);
    c.save();
    c.translate(340, 40);
    c.scale(z, z);
    text(c, `${s.streak}連続!`, 0, 0, { size: 27, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.redD, strokeW: 7 });
    c.restore();
  }
  if (s.ph === 1) {
    const nd = (1 - s.first) as 0 | 1;
    banner(v, '交代!', s.t, 170, { y: 410, color: PAL.gold, sub: v.me < 0 ? `${v.names[nd]}が運転、${v.names[1 - nd]}が砲手` : v.me === nd ? '今度はあなたが運転と弾ごめ' : '今度はあなたが砲手' });
  }
  if (s.boss.st === 1) banner(v, '大だるま、参上!', s.boss.t - 20, 90, { y: 150, sub: '下がりながら 8発当てろ!' });
  if (s.ph === 3) {
    const m = MARKS.filter((q) => s.score >= q).length;
    banner(v, `${s.score}点`, s.t - 14, 200, { y: 120, color: PAL.gold, sub: ['まだまだ、弾の無駄づかい', '屋台のおやじも苦笑い', 'いい腕だ!', '的中号、天下一!'][m] });
  }
  drawPops(v);
}

// ---- 出来事 → 音・言葉・粒 ----
registerPart('sensha_break', (k, x, y, a = 0) => {
  const cols = [[PAL.red, PAL.redD, PAL.paper], [PAL.paperL, PAL.red, PAL.ink], [PAL.zure, PAL.paperL, PAL.gold], [PAL.white, PAL.orange, PAL.pink], [PAL.gold, PAL.red, PAL.indigo]][a] ?? [PAL.red];
  k.flash(x, y, 46, PAL.paperL, 0.1);
  k.ring(x, y, 54, PAL.goldL, 0.3, 7);
  for (let i = 0; i < 14; i++) {
    const p = k.add('plank', cols[i % cols.length], x, y, k.r(0.5, 0.85));
    k.shoot(p, (i / 14) * TAU + k.r(-0.2, 0.2), k.r(150, 380));
    p.g = 700;
    p.vr = k.r(-14, 14);
    p.size = k.r(0.6, 1.2);
    p.frame = i % 3;
    p.out = 0.15;
  }
});
registerSfx('sensha_pon', (k) => {
  k.taiko({ kind: 'pon', rate: 1.25, vol: 1.1 });
  k.tone({ f: [[0, 300], [0.03, 1250], [0.09, 900]], dur: 0.1, vol: 1.1 });
  k.noise({ kind: 'hp', f: 2200, dur: 0.05, vol: 0.6 });
}, { gap: 0.05 });
registerSfx('sensha_kon', (k, o) => {
  const n = Math.round((o.rate ?? 1) * 10) - 10;
  k.wood({ kind: 'hyoshi', vol: 1, rate: 1.05 });
  k.mallet({ kind: 'mokkin', f: k.deg(5 + n), vol: 0.9 });
  k.mallet({ kind: 'tekkin', f: k.deg(9 + n), at: 0.05, vol: 0.5 });
}, { vary: 0, gap: 0.03, pri: 2 });
registerSfx('sensha_kacha', (k, o) => {
  k.wood({ kind: 'knock', rate: 1.5, vol: 0.9 });
  k.bell({ kind: 'clank', rate: 1.8 * (o.rate ?? 1), at: 0.05, vol: 0.4 });
  k.wood({ kind: 'knock', rate: 1.1, at: 0.08, vol: 1 });
}, { vary: 0 });
registerSfx('sensha_kan', (k) => {
  k.bell({ kind: 'clank', rate: 1.3, vol: 1 });
  k.bell({ kind: 'chiki', rate: 0.8, vol: 0.5 });
  k.tone({ f: [[0, 1800], [0.2, 700]], dur: 0.22, at: 0.04, vol: 0.35 });
});
registerSfx('sensha_neko', (k) => {
  k.voice({ say: 'iaao', dur: 0.5, pitch: [[0, 620], [0.3, 900], [1, 420]], size: 0.5, vol: 1 });
}, { gap: 0.3 });
registerSfx('sensha_air', (k) => {
  k.noise({ kind: 'bp', f: [[0, 300], [0.08, 1800], [0.4, 350]], q: 0.8, dur: 0.45, vol: 1.1 });
  k.taiko({ kind: 'oo_soft', rate: 1.2, vol: 0.9 });
});
registerSfx('sensha_goro', (k) => {
  k.taiko({ kind: 'oo_soft', rate: 0.62, vol: 0.9 });
  k.noise({ kind: 'lp', f: 220, dur: 0.4, a: 0.1, vol: 0.7 });
}, { gap: 0.2 });
registerSfx('sensha_guru', (k) => {
  k.tone({ f: [[0, 300], [0.25, 900], [0.5, 260]], dur: 0.52, a: 0.03, vol: 1.3 });
  k.creak({ f: 300, dur: 0.45, vol: 0.3 });
});

export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const sx = X(x);
  const sy = Y(y);
  const P = v.parts;
  switch (name) {
    case 'fire':
      snd('sensha_pon', sx);
      P.emit('smoke', sx, sy);
      v.shake(4);
      break;
    case 'hit':
      P.emit('sensha_break', sx, sy, a);
      if (a === KIND.cat) {
        snd('sensha_neko', sx);
        snd('ui_error', sx, { vol: 0.5 });
        v.shake(8);
        pop(v, 'ニャッ!?', sx, sy - 62, { size: 40, color: PAL.pink, edge: PAL.redD, tilt: -0.1, life: 0.95 });
      } else {
        snd('sensha_kon', sx, { rate: 1 + Math.min(9, b - 1) * 0.1 });
        v.shake(a === KIND.bomb ? 12 : 5);
        if (a === KIND.bomb) {
          snd('boom', sx, { vol: 0.8 });
          P.emit('boom', sx, sy, 60);
          P.emit('confetti', sx, sy);
          pop(v, 'たまや〜!', sx, sy - 66, { size: 36, color: PAL.goldL, edge: PAL.michiD });
        }
      }
      break;
    case 'pt': pop(v, a > 0 ? `+${a}` : `−${-a}`, a >= 100 ? 480 : clamp(sx, 40, 920), a >= 100 ? 326 : clamp(sy - (a > 0 ? 24 : 34), 96, 470), { size: a >= 100 ? 58 : 24 + Math.min(14, Math.abs(a) / 3), color: a > 0 ? PAL.goldL : PAL.redL, edge: a > 0 ? PAL.woodX : PAL.ink, life: a >= 100 ? 1.5 : 0.8 }); break;
    case 'clang':
      snd('sensha_kan', sx);
      P.emit('spark', sx, sy);
      pop(v, 'カーン!', sx, sy - 40, { size: 30, color: PAL.paperL, edge: PAL.stoneD, tilt: 0.12 });
      break;
    case 'bale':
      snd('arrow_hit', sx);
      P.emit('break', sx, sy, 3, 30);
      break;
    case 'miss': snd('splash', sx, { vol: 0.35, rate: 1.4 }); break;
    case 'load':
      snd('sensha_kacha', sx, { rate: 1 + a * 0.12 });
      pop(v, a >= K.ammo ? '満タン!' : 'カチャ', sx, sy + 66, { size: a >= K.ammo ? 25 : 20, color: PAL.goldL, life: 0.5 });
      break;
    case 'full': snd('ui_error', sx, { vol: 0.4 }); break;
    case 'empty':
      snd('switch_off', sx);
      pop(v, 'スカッ', sx, sy - 60, { size: 28, color: PAL.paperD, edge: PAL.inkL, tilt: 0.15 });
      break;
    case 'air':
      snd('sensha_air', sx);
      v.shake(5);
      break;
    case 'uturn':
      snd('sensha_guru', sx);
      P.emit('dust', sx, sy + 20);
      pop(v, 'ぐるんっ', sx, sy - 70, { size: 32, color: PAL.zureL, edge: PAL.zureX });
      break;
    case 'plop':
      snd('splash', sx, { vol: 0.7 });
      P.emit('splash', clamp(sx, 40, 920), clamp(sy, 60, 500), 0.8);
      pop(v, 'ぽちゃん', clamp(sx, 60, 900), clamp(sy, 90, 480), { size: 24, color: PAL.waterL, edge: PAL.indigoD });
      break;
    case 'moat':
      snd('splash', sx);
      snd('land_hard', sx);
      snd(`voice_wow${a}`, sx);
      v.shake(20);
      P.emit('splash', clamp(sx, 60, 900), clamp(sy, 90, 500), 2.3);
      pop(v, 'どっぼーん!', clamp(sx, 190, 770), sy < 230 ? 318 : clamp(sy - 150, 110, 300), { size: 58, color: PAL.waterL, edge: PAL.indigoD, life: 1.4, tilt: -0.08 });
      break;
    case 'back': snd('respawn', sx); break;
    case 'boom':
      snd('boom', sx);
      v.shake(18);
      P.emit('boom', sx, sy, K.boom * T);
      P.emit('smoke', sx, sy);
      pop(v, 'ドーン!', sx, sy - 30, { size: 48, color: PAL.goldL, edge: PAL.redD, life: 0.9 });
      break;
    case 'spun':
      snd('sensha_guru', sx, { rate: 1.3 });
      snd('bonk', sx);
      v.shake(12);
      P.emit('star', sx, sy - 20);
      pop(v, a ? 'あちちち!' : '痛っ!', sx, sy - 78, { size: 36, color: PAL.paperL, edge: PAL.redD, tilt: 0.1 });
      break;
    case 'uncle': snd('voice_hey1', sx, { rate: 0.7 }); if (a === 0) pop(v, '射的屋、怒る', 200, 130, { size: 26, color: PAL.redL, life: 1.3 }); break;
    case 'aim': snd('enemy_alert', sx, { vol: 0.8 }); break;
    case 'pea': snd('sensha_pon', sx, { rate: 0.75, vol: 0.8 }); break;
    case 'uhit':
      snd('sensha_kon', sx, { rate: 1.6 });
      snd('enemy_hit', sx);
      v.shake(9);
      P.emit('star', sx, sy - 20);
      pop(v, 'まいった!', sx + (a ? -40 : 50), sy + (a ? -70 : 70), { size: 32, color: PAL.goldL, edge: PAL.indigoD });
      break;
    case 'boss':
      snd('boss_roar', sx);
      v.shake(20);
      break;
    case 'roll': snd('sensha_goro', sx); break;
    case 'bhit':
      snd('boss_hit', sx);
      snd('sensha_kon', sx, { rate: 1 + (K.bossHp - a) * 0.1 });
      v.shake(8);
      P.emit('spark', sx, sy);
      if (a > 0) pop(v, a <= 3 ? `あと${a}発!` : 'ゴッ!', sx, sy - 40, { size: a <= 3 ? 36 : 28, color: PAL.goldL, edge: PAL.redD });
      break;
    case 'bdown':
      snd('boss_down', sx);
      snd('boom', sx);
      snd('fanfare', sx);
      v.shake(26);
      P.emit('boom', sx, sy, 110);
      P.emit('confetti', 480, 80);
      pop(v, '大当たり〜!!', 480, 250, { size: 66, color: PAL.goldL, edge: PAL.michiD, life: 1.8, tilt: -0.04 });
      break;
    case 'crush':
      snd('press_down', sx);
      snd('voice_wow0', sx);
      snd('voice_wow1', sx);
      v.shake(26);
      P.emit('land', sx, sy + 20, 1);
      pop(v, 'ぺっちゃんこ!', clamp(sx, 200, 760), clamp(sy - 100, 130, 420), { size: 48, color: PAL.paperL, edge: PAL.redD, life: 1.3, tilt: 0.06 });
      break;
    case 'swap': snd('swap', 480); break;
    case 'go': snd('whistle', 480); break;
    case 'fin':
      snd('drum_don', 480);
      if (a >= MARKS[1]) P.emit('confetti', sx, sy - 80);
      break;
    case 'up': if (a === KIND.bomb) snd('bomb_tick', sx); else snd('platform', sx, { vol: 0.25 }); break;
  }
}
export function icon(c: C2, r: number, t: number): void {
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.clip();
  c.fillStyle = '#e3bd77';
  c.fillRect(-r, -r, r * 2, r * 2);
  c.fillStyle = PAL.water;
  c.beginPath();
  c.arc(-r * 0.95, r * 1.05, r * 0.95, 0, TAU);
  c.fill();
  c.save();
  c.translate(r * 0.48, -r * 0.46);
  c.rotate(Math.sin(t * 4) * 0.12);
  daruma(c, r * 0.32, 0);
  c.restore();
  const z = r / 78;
  c.translate(-r * 0.18, r * 0.2);
  c.scale(z, z);
  c.save();
  c.rotate(0.6);
  body(c, 2, t * 20);
  c.restore();
  const k = Math.max(0, Math.sin(t * 5));
  c.save();
  c.rotate(-0.78);
  turret(c, 2, k * k * 0.7, COL[1]);
  c.restore();
  c.restore();
}
