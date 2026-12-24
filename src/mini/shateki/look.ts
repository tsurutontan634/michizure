// 縁日「ふたり射的」の絵と演出。盤面は core.ts、屋台は stall.ts、景品は goods.ts、音は sound.ts
import './sound.ts';
import { drawFace } from '../../art/hero.ts';
import type { HeroAct, HeroMood } from '../../art/hero.ts';
import { PAL, fade } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { bubble, keycap, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { banner, drawPops, hero, hudScore, hudTime, pop, shade, snd } from '../kit.ts';
import { arm, cut, glow, warm } from '../matsuri.ts';
import type { C2D } from '../matsuri.ts';
import { AIM, CUT, ELBOW, FLY, FUNE, FUSEN, KIND, KINGYO, KITSUNE, LIMIT, MARKS, NEKO, REACH, SAIFU, SHELF, SWAP, river, stageOf } from './core.ts';
import type { State, Thing } from './core.ts';
import { corkAt, goods, oyaji } from './goods.ts';
import { COUNTER, back, boards, front, lamps, roof, waves } from './stall.ts';

const PI2 = Math.PI * 2;
const sin = Math.sin;
const COL: [string, string, string][] = [
  [PAL.michi, PAL.michiX, PAL.michiL],
  [PAL.zure, PAL.zureX, PAL.zureL],
];
const mineOf = (v: View, who: number): boolean => v.me < 0 || v.me === who;

// ───────── 相方の軸は、予測が外れて跳ぶ分をならして見せる ─────────
const soft = { x: 0, y: 0, f: -9, me: 9 };
function aimPos(v: View, s: State, prev: State): [number, number] {
  const a = s.stop ? 1 : v.a;
  const x = lerp(prev.x, s.x, a);
  const y = lerp(prev.y, s.y, a);
  if (v.demo || v.me < 0) return [x, y];
  const f = s.f + a;
  const gap = f - soft.f;
  if (soft.me !== v.me || gap < -20 || gap > 20 || Math.hypot(soft.x - x, soft.y - y) > 200) Object.assign(soft, { x, y, me: v.me });
  else {
    const k = 1 - Math.pow(0.62, Math.max(0, gap));
    soft.x += (x - soft.x) * k;
    soft.y += (y - soft.y) * k;
  }
  soft.f = f;
  return s.xr === v.me ? [x, soft.y] : [soft.x, y];
}

// ───────── 景品 ─────────
function thing(v: View, s: State, q: Thing, p: Thing | undefined, a: number): void {
  const c = v.c;
  const k = KIND[q.k];
  const same = p && p.st === q.st;
  const t = q.t - 1 + (q.lock || s.stop ? 1 : a);
  const x = same ? lerp(p!.x, q.x, a) : q.x;
  let y = same ? lerp(p!.y, q.y, a) : q.y;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  if (q.st === 0) {
    if (q.k === KITSUNE && t < 40) {
      // 耳だけ出して、がさごそ
      y += k.h * 0.68 + sin(t * 1.3) * 2.5;
      rot = sin(t * 0.9) * 0.07;
    } else if (q.k === KITSUNE) {
      const z = smooth((t - 40) / 7);
      y += k.h * 0.68 * (1 - z) - sin(z * Math.PI) * 10;
    } else if (q.sl >= 0) {
      const z = clamp(t / 13, 0, 1);
      y += k.h * (1 - z) - sin(z * Math.PI) * 9;
      sy = 1 + (z < 1 ? 0.12 : 0.1 * Math.max(0, 1 - (t - 13) / 9) * -sin((t - 13) * 0.7));
      y += (k.h / 2) * (1 - sy);
    } else if (q.k === FUNE) rot = sin(v.time * 2.4 + q.id) * 0.05;
    else if (q.k === FUSEN) rot = sin(v.time * 1.8 + q.id) * 0.1;
  } else if (q.st === 2) y += k.h * smooth(t / 14);
  if (q.wob > 0) {
    const w = q.wob - 1 + a;
    rot += (q.d >= 0 ? 1 : -1) * sin(w * 0.42) * 0.3 * Math.max(0, 1 - w / 40);
  } else if (k.hp === 2 && q.hp === 1 && q.st === 0) rot += 0.07 * (q.d >= 0 ? 1 : -1);
  c.save();
  if (q.st === 1) {
    const g = t / 46;
    if (q.k === FUSEN) {
      // 紙風船は、しぼんで落ちる
      c.globalAlpha = clamp((1 - g) * 2, 0, 1);
      c.translate(x + sin(t * 0.3) * 8, y + t * t * 0.1);
      c.scale(1 + 0.2 * g, Math.max(0.15, 1 - t / 14));
    } else if (Math.abs(q.d) > 0.42) {
      // 端に当たった: くるくる回って手前へ落ちる
      const dir = q.d > 0 ? -1 : 1;
      c.translate(x + dir * t * 2.1, y - t * 5.2 + t * t * 0.27);
      c.rotate(dir * t * 0.24);
      const z = 1 + g * 0.5;
      c.scale(z, z);
    } else {
      // 真ん中に当たった: 後ろへぱたん
      const z = smooth(t / 13);
      c.translate(x, y + k.h / 2 + (t > 16 ? (t - 16) ** 2 * 0.09 : 0));
      c.scale(1 - z * 0.12, Math.max(0.1, 1 - z * 0.86));
      c.translate(0, -k.h / 2 - 4);
      c.globalAlpha = clamp((40 - t) / 8, 0, 1);
    }
  } else {
    c.translate(x, y + k.h / 2);
    c.rotate(rot);
    c.scale(sx, sy);
    c.translate(0, -k.h / 2);
    if (q.k === KINGYO || q.k === FUNE) c.scale(q.vx < 0 && q.k === KINGYO ? -1 : 1, 1);
  }
  if (q.k === KITSUNE && q.st === 0 && t > 40) glow(c, 0, 0, 74, PAL.goldL, 0.55 + sin(v.time * 9) * 0.12);
  goods(c, q.k, q.v, k.hp === 2 && q.hp < 2, v.px);
  if (q.k === SAIFU) drawFace(c, q.v as 0 | 1, 0, 7, 10.5, q.st === 1 ? 'dizzy' : 'happy');
  c.restore();
}
/** 前へ転げ落ちる物は、棚より手前に描く */
const tumbling = (q: Thing): boolean => q.k === FUSEN || (q.st === 1 && Math.abs(q.d) > 0.42);

function shelves(v: View, s: State, prev: State, a: number): void {
  const c = v.c;
  const g = s.ph === 'end' ? 4 : stageOf(s.el);
  const kind = g < 2 ? 0 : g === 2 ? 1 : 2;
  const rv = [0, 1, 2].map((j) => river(g, j));
  back(v, kind, rv);
  lamps(v);
  const o = s.oy;
  if (o.on) {
    const x = prev.oy.on ? lerp(prev.oy.x, o.x, a) : o.x;
    const hit = o.hit !== 0;
    c.save();
    if (hit && o.hit > 0 && o.hit < 24) c.translate(sin(o.hit * 1.9) * 5 * (1 - o.hit / 24), 0);
    const walk = !hit && !(o.t > 130 && o.rest < 70);
    oyaji(c, { x, y: 256 - (walk ? Math.abs(sin(v.time * 7)) * 4 : 0), scale: 1, t: v.time, mood: hit ? 'ouch' : 'hum', bumps: o.n, cork: o.hit > 0, dir: walk ? o.dir : 0 });
    c.restore();
    boards(v, kind, rv);
  }
  const old = new Map(prev.things.map((q) => [q.id, q]));
  for (let j = 0; j < 3; j++) {
    c.save();
    c.beginPath();
    c.rect(128, SHELF[j] - 112, 704, rv[j] ? 116 : 111);
    c.clip();
    for (const q of s.things) if (q.sh === j && !tumbling(q)) thing(v, s, q, old.get(q.id), a);
    c.restore();
    if (rv[j]) waves(v, SHELF[j] - 5, j ? -1 : 1);
  }
  for (const q of s.things) if (q.k === FUSEN) thing(v, s, q, old.get(q.id), a);
  front(v);
  // 取った景品の山。ミチの側とヅレの側へ交互に積む
  s.loot.forEach((n, i) => {
    const side = i & 1;
    const m = i >> 1;
    const row = m < 6 ? 0 : m < 11 ? 1 : 2;
    const col = m - [0, 6, 11][row];
    const x = 28 + col * 40 + row * 20;
    c.save();
    c.translate(side ? 960 - x : x, COUNTER + 14 - row * 30);
    const kk = KIND[n >> 2];
    const z = 36 / kk.h;
    c.scale(z, z);
    c.rotate((((i * 37) % 11) - 5) * 0.025);
    c.translate(0, -kk.h / 2);
    goods(c, n >> 2, n & 3, false, v.px);
    c.restore();
  });
  for (const q of s.things) if (q.st === 1 && q.k !== FUSEN && tumbling(q)) thing(v, s, q, old.get(q.id), a);
  if (o.on && o.hit > 0) bubble(c, clamp(o.x, 190, 770) + 34, 196, ['こらーっ!', 'またか!', 'わざとだろ!'][Math.min(2, o.n - 1)], { size: 17, k: smooth(o.hit / 8) * smooth((120 - o.hit) / 8) });
}

// ───────── 銃と2人 ─────────
const GX = 480;
const GY = 540;
/** ねらいの点へ向けた、銃の傾きと銃口 */
function gunPose(x: number, y: number): { r: number; len: number; mx: number; my: number } {
  const r = Math.atan2((x - GX) * 0.5, 290);
  const len = 160 + (AIM.y1 - y) * 0.07;
  return { r, len, mx: GX + sin(r) * len, my: GY - Math.cos(r) * len };
}
function gun(c: C2D, r: number, len: number, kick: number, loaded: number): void {
  c.save();
  c.translate(GX, GY + kick * 10);
  c.rotate(r);
  const m = -len;
  // 銃身。手前が太く、先が細い
  if (loaded > 0) corkAt(c, 0, m - 1 + (1 - loaded) * 9, 10.5, 0);
  cut(c, (k) => (k.moveTo(-14, -52), k.lineTo(-10, m + 10), k.lineTo(10, m + 10), k.lineTo(14, -52), k.closePath()), '#56607a', { edge: 3.5, dark: '#363c55', light: '#8d99b4', k: 8, kl: 4 });
  cut(c, (k) => k.roundRect(-15, m + 3, 30, 13, 4), '#6d7896', { edge: 3, dark: '#434a66', light: '#a5b0c8', k: 4, kl: 2 });
  // 先の照星
  cut(c, (k) => k.roundRect(-2.5, m - 1, 5, 12, 2), PAL.gold, { edge: 0 });
  // 先台(銃身を支える木)と金の輪
  cut(c, (k) => (k.moveTo(-15, m * 0.68), k.quadraticCurveTo(0, m * 0.62, 15, m * 0.68), k.lineTo(20, -48), k.lineTo(-20, -48), k.closePath()), PAL.wood, { edge: 3, dark: PAL.woodD, light: PAL.woodL, k: 7, kl: 3 });
  cut(c, (k) => k.roundRect(-18, m * 0.52, 36, 9, 3), PAL.gold, { edge: 0, dark: PAL.goldD, light: PAL.goldL, k: 4, kl: 2 });
  // 弾込めの取っ手。撃ったあとは引かれて、戻る
  const pull = (1 - loaded) * 12;
  cut(c, (k) => (k.roundRect(14, -60 + pull, 24, 8, 4), k.moveTo(47, -56 + pull), k.arc(40, -56 + pull, 7, 0, PI2)), '#8d99b4', { edge: 3, dark: '#56607a', k: 4 });
  // 機関部
  cut(c, (k) => k.roundRect(-21, -76, 42, 46, 7), '#6d7896', { edge: 3.5, dark: '#434a66', light: '#a5b0c8', k: 8, kl: 3.5 });
  c.fillStyle = PAL.gold;
  c.beginPath();
  c.arc(0, -55, 8, 0, PI2);
  c.fill();
  text(c, '縁', 0, -54.5, { size: 10.5, font: 'head', align: 'center', base: 'middle', color: PAL.woodX });
  // 銃床
  cut(c, (k) => (k.moveTo(-14, -32), k.lineTo(14, -32), k.quadraticCurveTo(17, -14, 30, 4), k.lineTo(34, 40), k.lineTo(-34, 40), k.lineTo(-30, 4), k.quadraticCurveTo(-17, -14, -14, -32)), PAL.wood, { edge: 3.5, dark: PAL.woodD, light: PAL.woodL, k: 9, kl: 4 });
  c.restore();
}
/** 銃をつかむ手。どちらの人も、体の側から銃へ腕をのばす */
function grip(c: C2D, who: 0 | 1, sx: number, sy: number, g: { r: number; len: number }, up: number, kick: number): void {
  const side = who ? 1 : -1;
  const x = GX + sin(g.r) * up + side * Math.cos(g.r) * 13;
  const y = GY + kick * 10 - Math.cos(g.r) * up + side * sin(g.r) * 13;
  const col = who ? PAL.zure : PAL.michi;
  const d = who ? PAL.zureD : PAL.michiD;
  arm(c, sx, sy, (sx + x) / 2 + side * 6, Math.max(sy, y) + 16, x, y, 15, col, d);
  cut(c, (k) => (k.ellipse(x, y, 11.5, 10.5, 0, 0, PI2), k.closePath()), col, { edge: 3, dark: d, k: 4 });
  c.strokeStyle = d;
  c.lineWidth = 2;
  c.beginPath();
  for (let i = -1; i <= 1; i++) {
    c.moveTo(x - side * 2, y + i * 5.5);
    c.lineTo(x - side * 9, y + i * 5.5);
  }
  c.stroke();
}
function people(v: View, s: State, x: number, y: number): void {
  const c = v.c;
  const h = s.shot;
  const kick = h ? Math.max(0, 1 - (h.t + v.a) / 9) * (h.both ? 1.5 : 1) : 0;
  const g = gunPose(x, y);
  const lean = g.r;
  const busy = [s.vx, s.vy];
  // 動かしている間だけ、力をこめる
  const act = [0, 1].map((i): HeroAct => (Math.abs(busy[i === s.xr ? 0 : 1]) > 0.5 ? 'push' : 'idle'));
  const mood: HeroMood[] = ['normal', 'normal'];
  const dx = [0, 0];
  const dy = [0, 0];
  for (const i of [0, 1]) {
    if (s.joy > 0) mood[i] = 'happy';
    if (s.sad > 0) mood[i] = 'scared';
    if (s.purse[i] > 0) mood[i] = 'dizzy', act[i] = 'panic';
    else if (s.purse[1 - i] > 0) mood[i] = 'smug';
    if (s.el8[i] > 0) dx[i] = (i ? 1 : -1) * 9 * smooth((ELBOW.wind + 1 - s.el8[i]) / 6);
    const since = ELBOW.cd - s.cd[i] - ELBOW.wind;
    if (s.cd[i] > 0 && since >= 0 && since < 22) {
      dx[i] = (i ? -1 : 1) * 16 * (1 - since / 22);
      act[1 - i] = 'panic';
      dx[1 - i] = (i ? -1 : 1) * 12 * sin((since / 22) * Math.PI);
    }
    if (s.joy > 34) dy[i] = -sin(((s.joy - 34) / 12) * Math.PI) * 9;
  }
  if (s.ph === 'end' && s.t > 30) for (const i of [0, 1]) (act[i] = s.medal ? 'cheer' : 'sad'), (mood[i] = s.medal ? 'happy' : 'normal');
  // 交代: 入れ替わらず、その場で「横」「縦」の札を取り替える
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1;
    const hx = GX + side * (98 + Math.max(0, lean * side) * 34) + lean * 26 + dx[i];
    shade(c, hx, 531, 44, 0.32);
    hero(v, i, hx, 531 + dy[i], { scale: 2.95, act: act[i], mood: mood[i], t: 2.3 + 2.2 * sin(v.time * 0.45 + i * 2), vx: 0, squash: -kick * 0.35, angle: lean * 0.16 - side * kick * -0.05, look: [clamp((x - hx) / 260, -1, 1), clamp((y - 440) / 260, -1, 0.2)] });
  }
  const at = [0, 1].map((i) => GX + (i ? 1 : -1) * (98 + Math.max(0, lean * (i ? 1 : -1)) * 34) + lean * 26 + dx[i] - (i ? 1 : -1) * 30);
  gun(c, g.r, g.len, kick, s.shot || s.ph === 'end' ? 0 : s.load > 0 ? smooth((14 - s.load) / 14) : 1);
  if (s.ph !== 'end') {
    grip(c, 1, at[1], 492 + dy[1], g, 58, kick);
    grip(c, 0, at[0], 486 + dy[0], g, 88, kick);
  }
  // 弾込めの目盛り(銃の胴の横)
  if (s.load > 0 && s.ph === 'play') {
    c.strokeStyle = fade(PAL.ink, 0.6);
    c.lineWidth = 6;
    c.beginPath();
    c.arc(g.mx, g.my - 12, 12, 0, PI2);
    c.stroke();
    c.strokeStyle = PAL.goldL;
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(g.mx, g.my - 12, 12, -Math.PI / 2, -Math.PI / 2 + PI2 * (1 - s.load / 40));
    c.stroke();
  }
}

// ───────── 飛んでいる弾と照準 ─────────
function flying(v: View, s: State): void {
  const h = s.shot;
  if (!h) return;
  const g = gunPose(h.x, h.y);
  const k = clamp((h.t + v.a) / FLY, 0, 1);
  const big = h.both ? smooth((h.t - h.gap + 1) / 4) : 0;
  const x = lerp(g.mx, h.x, k);
  const y = lerp(g.my, h.y, k) - sin(k * Math.PI) * 26;
  const r = lerp(15, 7.5, k) * (1 + big * 1.05);
  corkAt(v.c, x, y, r, h.t * 0.5 + v.a * 0.5);
}
function arrow(c: C2D, x: number, y: number, rot: number, z: number, who: number, on: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(z, z);
  cut(c, (k) => (k.moveTo(13, 0), k.lineTo(-4, -12), k.lineTo(-1, 0), k.lineTo(-4, 12), k.closePath()), on ? COL[who][2] : COL[who][0], { edge: 3, rim: on ? PAL.paperL : COL[who][1] });
  c.restore();
}
function sight(v: View, s: State, x: number, y: number): void {
  if (s.ph === 'end') return;
  const c = v.c;
  const yr = 1 - s.xr;
  c.save();
  if (s.ph === 'swap') c.globalAlpha = 0.45;
  // 大きい弾の広さ
  c.strokeStyle = fade(PAL.ink, 0.55);
  c.lineWidth = 6;
  c.beginPath();
  c.arc(x, y, REACH[1], 0, PI2);
  c.stroke();
  c.strokeStyle = s.load > 0 ? PAL.stoneL : PAL.paperL;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x, y, REACH[1], 0, PI2);
  c.stroke();
  c.fillStyle = PAL.ink;
  c.beginPath();
  c.arc(x, y, 5.6, 0, PI2);
  c.fill();
  c.fillStyle = s.load > 0 ? PAL.stoneL : PAL.goldL;
  c.beginPath();
  c.arc(x, y, 3.4, 0, PI2);
  c.fill();
  // 横の矢印は横の役の色、縦の矢印は縦の役の色
  for (const q of [-1, 1]) {
    const hx = s.vx * q > 0.3 ? 1 : 0;
    const hy = s.vy * q > 0.3 ? 1 : 0;
    const zx = mineOf(v, s.xr) ? 0.92 : 0.66;
    const zy = mineOf(v, yr) ? 0.92 : 0.66;
    arrow(c, x + q * (35 + hx * 5), y, q > 0 ? 0 : Math.PI, zx, s.xr, hx);
    arrow(c, x, y + q * (35 + hy * 5), (q * Math.PI) / 2, zy, yr, hy);
  }
  // 始めの数秒と交代のあとは、だれの矢印かを顔でも見せる
  const age = s.ph === 'swap' ? (s.t > 44 ? 99 : 0) : s.el < CUT.swap ? 420 - s.el : 420 - (s.el - CUT.swap);
  if (age > 0) {
    c.globalAlpha *= clamp(age / 30, 0, 1);
    drawFace(c, s.xr, x + (x > 700 ? -68 : 68), y, 11, 'normal');
    drawFace(c, yr as 0 | 1, x, y + (y < 220 ? 68 : -68), 11, 'normal');
  }
  c.restore();
}

/** 足もとに、役とキー。自分の分は大きく、相方の分は小さく */
function role(v: View, s: State, who: 0 | 1): void {
  const c = v.c;
  const mine = mineOf(v, who);
  const h = who === s.xr;
  const turn = s.ph === 'swap' ? s.t : 999;
  const z = 1 + 0.25 * (turn > 44 ? Math.max(0, 1 - (turn - 44) / 14) : 0);
  const word = h ? '横' : '縦';
  c.save();
  c.translate(who ? 948 : 12, 502);
  c.scale(z, z);
  const w = mine ? 236 : 114;
  const x0 = who ? -w : 0;
  c.fillStyle = fade(PAL.ink, 0.78);
  c.beginPath();
  c.roundRect(x0, -24, w, 48, 12);
  c.fill();
  c.fillStyle = COL[who][0];
  c.beginPath();
  c.roundRect(x0, -24, 46, 48, 12);
  c.fill();
  text(c, word, x0 + 23, 1, { size: 29, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
  if (mine) {
    const on = h ? s.vx : s.vy;
    let x = x0 + 54;
    for (const i of [0, 1]) x += keycap(c, keyOf(h ? '←→'[i] : '↑↓'[i], who), x, 0, { size: 26, hot: on * (i ? 1 : -1) > 0.3 }) + 3;
    x += 5;
    x += keycap(c, keyOf('A', who), x, -10, { size: 19, hot: s.shot?.who === who }) + 4;
    text(c, '撃つ', x, -9, { size: 13, base: 'middle', color: PAL.paperL });
    const x2 = x0 + 54 + 62;
    const kx = keycap(c, keyOf('C', who), x2, 12, { size: 17 }) + 4;
    text(c, 'ひじ打ち', x2 + kx, 13, { size: 11.5, base: 'middle', color: s.cd[who] ? fade(PAL.paperL, 0.4) : fade(PAL.paperL, 0.85) });
  } else {
    drawFace(c, who, x0 + 72, 0, 14, 'normal');
    text(c, h ? '←→' : '↑↓', x0 + 101, 1, { size: 12, align: 'center', base: 'middle', color: fade(PAL.paperL, 0.8), max: 22 });
  }
  c.restore();
}

function notice(s: State): [string, boolean, number] {
  const since = (at: number): number => s.el - at;
  if (s.ph === 'end') return ['店じまい', false, s.t];
  if (s.things.some((q) => q.k === KITSUNE && q.st === 0)) return ['金の狐だ! 逃げる前に撃て', true, s.things.find((q) => q.k === KITSUNE)!.t];
  if (s.oy.on) return [s.oy.hit > 0 ? 'おやじに当てたら 減点50' : 'おやじが通る。撃つな!', true, s.oy.t];
  const w = s.things.find((q) => q.k === SAIFU && q.st === 0);
  switch (stageOf(s.el)) {
    case 0:
      return ['まずは大きい箱。声を出して合わせる', false, 99];
    case 1:
      return ['だるまと招き猫は、2人いっしょに撃て', false, since(CUT.warm)];
    case 4:
      return ['総ざらい! あるだけ撃て', true, since(CUT.all)];
  }
  return w && w.t < 260 ? ['財布は撃つな。中身が散る', true, w.t] : [s.el < CUT.three ? '船と金魚が流れてきた' : '流れが2本になった', false, since(s.el < CUT.three ? CUT.two : CUT.three)];
}

export function draw(v: View, s: State, prev: State): void {
  const c = v.c;
  const a = s.stop > 0 ? 1 : v.a;
  const [x, y] = aimPos(v, s, prev);
  shelves(v, s, prev, a);
  v.parts.draw(c, 'back');
  // 終わり: おやじが棚の前へ出てくる
  if (s.ph === 'end' && s.t > 24) {
    const k = smooth((s.t - 24 + a) / 16);
    c.save();
    c.beginPath();
    c.rect(0, 90, 960, COUNTER - 94);
    c.clip();
    oyaji(c, { x: 480, y: 262 + (1 - k) * 260, scale: 1.75, t: v.time, mood: s.medal >= 2 ? 'cry' : s.medal ? 'nod' : 'laugh', bumps: s.oy.n });
    c.restore();
    bubble(c, 632, 214, ['はっはっは! 弾は当たらなきゃ、ただのコルクだ', 'なかなかやるねぇ。また来な', '棚が、すかすかだ……', 'もう勘弁してくれぇ! 店がからっぽだ'][s.medal], { size: 19, max: 250, k: smooth((s.t - 44) / 10) });
  }
  const [say, hot, age] = notice(s);
  roof(v, s.chain, say, hot, age);
  const h = s.shot;
  // 撃った向きのまま少し止まってから、いまのねらいへ戻る
  const hold = h ? 1 - smooth((h.t + a - 7) / 8) : 0;
  people(v, s, h ? lerp(x, h.x, hold) : x, h ? lerp(y, h.y, hold) : y);
  sight(v, s, x, y);
  flying(v, s);
  v.parts.draw(c, 'front');
  role(v, s, 0);
  role(v, s, 1);
  hudScore(v, s.score, MARKS, { unit: '点' });
  hudTime(v, LIMIT - s.el);
  if (s.ph === 'swap') {
    // 前半44フレームまでは、まだ役が替わっていない
    const x2 = s.t >= 44 ? s.xr : 1 - s.xr;
    banner(v, '交代! 横と縦が入れ替わる', s.t - 4, 116, { color: PAL.gold, sub: v.me < 0 ? `${v.names[0]}は${x2 ? '縦' : '横'}、${v.names[1]}は${x2 ? '横' : '縦'}` : `こんどは、きみが${x2 === v.me ? '横' : '縦'}` });
  }
  if (s.f < 3) warm(c, '横縦がずれた弾込め中せーの撃ち');
  drawPops(v);
}

// ───────── 出来事 ─────────
registerPart('sht_corkfall', (k, x, y, a = 1) => {
  const p = k.draw((c, q) => corkAt(c, 0, 0, 8, q.rot), x, y, 0.7);
  k.shoot(p, -Math.PI / 2 + k.r(0.3, 0.8) * k.sign(), k.r(130, 210) * a);
  p.g = 900;
  p.vr = k.r(-12, 12);
});
registerPart('sht_coins', (k, x, y) => {
  for (let i = 0; i < 11; i++) {
    // 穴あき銭。裏返りながら散らばる
    const p = k.draw((c, q) => {
      const w = Math.max(0.15, Math.abs(Math.cos(q.t * 11 + i)));
      c.scale(w, 1);
      cut(c, (z) => z.arc(0, 0, 8, 0, PI2), PAL.gold, { edge: 1.8, dark: PAL.goldD, k: 3 });
      c.fillStyle = PAL.woodD;
      c.fillRect(-2.4, -2.4, 4.8, 4.8);
      c.scale(1 / w, 1);
    }, x + k.r(-10, 10), y - 6, k.r(0.75, 1.2));
    k.shoot(p, -Math.PI / 2 + (i - 5) * 0.19 + k.r(-0.1, 0.1), k.r(230, 420));
    p.g = 980;
    p.vr = k.r(-3, 3);
  }
});
registerPart('sht_scrap', (k, x, y, a = 0) => {
  const cols = [[PAL.gold, PAL.paperL], [PAL.red, PAL.paperL], [PAL.waterL, PAL.water], [PAL.goldL, PAL.gold]][a] ?? [PAL.paperL];
  for (let i = 0; i < (a === 3 ? 18 : 8); i++) {
    const p = k.add(a === 2 ? 'drop' : a === 3 ? 'star' : 'scrap', cols[i % cols.length], x + k.r(-14, 14), y + k.r(-14, 14), k.r(0.4, 0.8));
    k.shoot(p, -Math.PI / 2 + k.r(-1.3, 1.3), k.r(90, 260));
  }
});

const HIT = ['sht_box', 'sht_box', 'sht_heavy', 'sht_cat', 'sht_water', 'sht_water', 'sht_paper', 'sht_kitsune'];
export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  switch (name) {
    case 'sht_fire':
      snd('sht_pon', x);
      break;
    case 'sht_joint':
      snd('sht_don', x);
      pop(v, b <= 6 ? 'ぴったり!' : 'せーの撃ち', 236, 452, { size: 22, color: PAL.goldL });
      v.shake(2);
      break;
    case 'sht_empty':
      snd('sht_kachi', x, { vol: 0.7 });
      if (v.me < 0 || v.me === a) pop(v, '弾込め中', a ? 640 : 320, 418, { size: 15, life: 0.5 });
      break;
    case 'sht_ready':
      snd('sht_cha', x, { vol: 0.7 });
      break;
    case 'sht_hit':
      snd(HIT[a], x);
      v.parts.emit('sht_scrap', x, y, a === KITSUNE ? 3 : a === FUNE || a === KINGYO ? 2 : a === NEKO ? 0 : a === 2 ? 1 : a & 1);
      v.parts.emit('sht_corkfall', x, y, 0.8);
      pop(v, `+${b}`, x, y - 34, { size: a === KITSUNE ? 34 : 24, color: PAL.goldL, edge: PAL.redD, life: 0.8 });
      if (a === KITSUNE) v.shake(4);
      break;
    case 'sht_ohineri':
      snd('sht_koro', x, { rate: Math.pow(2, [0, 2, 4, 7, 9][a] / 12) });
      break;
    case 'sht_wob':
      snd('sht_wobble', x);
      v.parts.emit('sht_corkfall', x, y, 1);
      pop(v, 'あと1発!', x, y - 46, { size: 19 });
      break;
    case 'sht_miss':
      snd('sht_suka', x);
      v.parts.emit('sht_corkfall', x, y, 0.7);
      pop(v, a === 1 ? '横がずれた' : a === 2 ? '縦がずれた' : 'はずれ', x, y - 26, a ? { size: 18, color: COL[b][2], edge: COL[b][1] } : { size: 17 });
      break;
    case 'sht_ouch':
      snd('sht_oya', x);
      v.shake(5);
      v.parts.emit('star', x, 190);
      pop(v, '-50', x - 50, 170, { size: 28, color: PAL.redL });
      break;
    case 'sht_purse':
      snd('sht_zeni', x);
      v.shake(3);
      v.parts.emit('sht_coins', x, y);
      pop(v, `${v.names[a]}の財布! -30`, clamp(x, 160, 800), y - 40, { size: 21, color: COL[a][2], edge: COL[a][1], life: 1.3 });
      break;
    case 'sht_oyaji':
      snd('sht_hum', 480, { vol: 0.8 });
      break;
    case 'sht_rustle':
      snd('sht_gasa', x);
      break;
    case 'sht_fox':
      snd('sht_kon', x);
      break;
    case 'sht_wind':
      snd('sht_cha', x, { vol: 0.5 });
      break;
    case 'sht_elbow':
      snd('sht_hiji', a ? 560 : 400);
      v.shake(3);
      pop(v, 'ひじっ!', a ? 560 : 400, 408, { size: 19, color: COL[a][2], edge: COL[a][1] });
      break;
    case 'sht_shelf':
    case 'sht_news':
      snd('drum_don', 480);
      snd('sht_box', 480, { vol: 0.6 });
      break;
    case 'sht_all':
      snd('drum_don', 480);
      snd('sht_kitsune', 480, { vol: 0.6 });
      break;
    case 'sht_change':
      snd('whistle');
      break;
    case 'sht_swap':
      snd('sht_hiji', 480);
      break;
    case 'sht_tick':
      snd('drum_ka', 480, { vol: 0.8 });
      break;
    case 'sht_end':
      snd('whistle');
      snd('drum_don', 480);
      break;
    case 'sht_cry':
      snd('sht_naku', 480);
      break;
    case 'sht_bye':
    case 'sht_laugh':
      snd('sht_warau', 480);
      break;
  }
}

/** 一覧の札の絵。だるまに、照準と2人の矢印 */
export function icon(c: C2D, r: number, t: number): void {
  const k = r / 50;
  c.save();
  c.scale(k, k);
  const x = sin(t * 1.6) * 7;
  const y = Math.cos(t * 1.1) * 5;
  c.save();
  c.translate(0, 4);
  c.scale(0.94, 0.94);
  goods(c, 2, 0, false, 2);
  c.restore();
  c.strokeStyle = PAL.ink;
  c.lineWidth = 6;
  c.beginPath();
  c.arc(x, y, 17, 0, PI2);
  c.stroke();
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 3;
  c.stroke();
  for (const q of [-1, 1]) {
    arrow(c, x + q * 30, y, q > 0 ? 0 : Math.PI, 0.8, 0, 0);
    arrow(c, x, y + q * 30, (q * Math.PI) / 2, 0.8, 1, 0);
  }
  c.restore();
}
