// 7章 部品の絵(爆弾まわり): 爆弾・台・だるま岩・のれん・運び床・籠・沈む舟・だるま行列と大太鼓
import { PAL, fade, hash, mix, pen } from '../../art/ink.ts';
import { FIRE, TAU, circle, clamp, cos, face, flame, glowAt, grain, inner, lerp, lookAt, outBack, plank, poly, put, putA, putAt, rr, sin, slab, spr, stud, wire } from '../../art/props/kit.ts';
import type { C2D } from '../../art/props/kit.ts';
import { text, vtext } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook } from '../look.ts';
import type { EntLook, LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { sigOn, sigTint } from '../../art/props/signal.ts';
import { BOMB, bombs } from '../rules/ni-bomb.ts';
import { DARUMA } from '../ents/ni.ts';

const only = (layer: string, f: (c: C2D, e: Ent, d: any, k: LookCtx) => void): EntLook => (c, e, d, k, l) => {
  if (l === layer) f(c, e, d, k);
};
export function posOf(e: Ent, k: LookCtx, far = 60): [number, number] {
  const p = k.prev === k.s ? null : k.prev.e.find((q) => q.id === e.id);
  if (!p || Math.abs(p.x - e.x) + Math.abs(p.y - e.y) > far) return [e.x, e.y];
  return [lerp(p.x, e.x, k.v.a), lerp(p.y, e.y, k.v.a)];
}
const EDGE = { edge: 3, edgeCol: PAL.paperL, shadow: 0.24 };

// ── 爆弾: 和紙を貼った花火玉。帯の色が「次に触れる人」 ──
const BAND: [string, string, string][] = [[PAL.michi, PAL.michiD, PAL.michiL], [PAL.zure, PAL.zureD, PAL.zureL], [PAL.gold, PAL.goldD, PAL.goldL]];
const bombSpr = (who: number) => spr(`ni_bomb${who}`, -20, -24, 20, 20, () => {
  slab(-4, -18, 8, 7, 2, PAL.strawD, PAL.woodD, PAL.straw, 1, 0.6);
  face(circle(0, 0, 13), '#2f2740', '#1b1528', '#5a4d74', 2.6, 1.2);
  const [b, d, l] = BAND[who];
  face(poly(-12.6, -4, 12.6, -4, 12.6, 5, -12.6, 5), b, d, l, 1.4, 0.8);
  inner(circle(0, 0.5, 5.4), PAL.paperL);
}, { edge: 3, edgeCol: PAL.paperL, shadow: 0.3 });
export function drawBomb(c: C2D, x: number, y: number, o: { who: number; roll: number; fuse: number; lit: boolean; t: number; z?: number; look?: number }): void {
  const u = o.fuse / BOMB.FUSE;
  const hot = o.lit && o.fuse <= BOMB.WARN;
  const beat = hot ? 0.5 + 0.5 * sin((o.fuse / (o.fuse > 45 ? 15 : 8)) * TAU) : 0;
  const z = (o.z ?? 1) * (1 + beat * 0.16);
  if (o.lit) glowAt(c, hot ? PAL.red : PAL.lantern, x, y - 8, 34 + beat * 26, 0.5 + beat * 0.4);
  putAt(c, bombSpr(o.who), x, y, o.roll, z);
  if (hot && beat > 0.5) {
    c.fillStyle = fade('#ff5a4a', (beat - 0.4) * 0.8);
    c.beginPath();
    c.arc(x, y, 14 * z, 0, TAU);
    c.fill();
  }
  // 顔は回らず、まっすぐ。残りが減ると青ざめる
  c.fillStyle = PAL.ink;
  const w = hot ? 2.6 : 2;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(x + s * 3.4 + (o.look ?? 0) * 1.4, y - 0.4, w, 0, TAU);
    c.fill();
  }
  c.lineWidth = 1.6;
  c.strokeStyle = PAL.ink;
  c.beginPath();
  if (hot) c.arc(x, y + 6.4, 2.4, 0, TAU);
  else c.arc(x, y + 2, 2.6, 0.3, Math.PI - 0.3);
  c.stroke();
  if (!o.lit) {
    c.lineCap = 'round';
    for (const [w, col] of [[5.5, PAL.ink], [3, PAL.straw]] as const) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(x, y - 17);
      c.quadraticCurveTo(x + 3, y - 27, x + 12, y - 24);
      c.stroke();
    }
    return;
  }
  // 導火線は、残りが輪になって燃えていく
  const r = 20;
  c.lineCap = 'round';
  c.lineWidth = 6;
  c.strokeStyle = fade(PAL.ink, 0.55);
  c.beginPath();
  c.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * clamp(u, 0, 1));
  c.stroke();
  c.lineWidth = 3.4;
  c.strokeStyle = hot ? (beat > 0.5 ? '#ffffff' : PAL.red) : mix(PAL.red, PAL.gold, clamp((u - 0.35) * 2, 0, 1));
  c.stroke();
  const a = -TAU / 4 + TAU * u;
  const fx = x + cos(a) * r;
  const fy = y + sin(a) * r;
  glowAt(c, PAL.lantern, fx, fy, 14, 0.9);
  flame(c, fx, fy + 4, hot ? 15 : 11, o.t, FIRE.warm, 3);
}
registerEntLook('ni_bomb', only('front', (c, e, _d, k) => {
  let [x, y] = posOf(e, k, 90);
  if (e.held) {
    const i = (e.held - 1) as 0 | 1;
    x = k.at[i].x + 1;
    y = k.at[i].y - 25 + Math.abs(sin(k.time * 14)) * Math.min(2.5, Math.abs(k.s.h[i].vx));
  }
  const who = e.st === 0 || e.next < 0 ? (e.held ? 2 - e.held : 2) : e.next;
  drawBomb(c, x + 12, y + 12, { who, roll: e.roll + (e.st === 2 ? k.time * 7 * Math.sign(e.vx || 1) : 0), fuse: e.fuse, lit: !!e.lit, t: k.time, look: Math.sign(e.vx) });
}));

const daiSpr = () => spr('ni_dai', -20, -4, 20, 24, () => {
  // 三方の形の台(足をつけると、爆弾が歩いて見える)
  face(poly(-15, 9, 15, 9, 18, 23, -18, 23), PAL.wood, PAL.woodD, PAL.woodL, 1.6, 0.8);
  inner(circle(0, 16, 4), '#3d2530');
  plank(-18, 3, 36, 7, { r: 2, seed: 3 });
  face(poly(-13, 4, 13, 4, 9, -1, -9, -1), PAL.red, PAL.redD, PAL.redL, 1.2, 0.8);
}, EDGE);
registerEntLook('ni_dai', (c, e, d, k, layer) => {
  if (d.ch !== undefined) return;
  if (layer === 'back') put(c, daiSpr(), e.x + 16, e.y + 9);
  // まだだれも取っていない爆弾: 名札と、はずむ矢印。近くに来たら「取る」のキーに替わる(ni.ts の teach)
  if (layer !== 'front' || k.s.sec !== e.sec || k.s.dead) return;
  const b = k.s.e.find((q) => q.id === e.b);
  if (!b || b.gone || b.st !== 0) return;
  const x = e.x + 16;
  if (k.s.h.some((h) => Math.abs(h.x + 13 - x) < 56 && Math.abs(h.y - e.y) < 60)) return;
  const y = e.y - 34 - Math.abs(sin(k.time * 5)) * 6;
  text(c, '爆弾', x, y - 14, { size: 19, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.redD, strokeW: 4, weight: 800 });
  c.fillStyle = PAL.gold;
  c.strokeStyle = PAL.ink;
  c.lineWidth = 4;
  const p = new Path2D(`M${x - 9},${y} L${x + 9},${y} L${x},${y + 11}Z`);
  c.stroke(p);
  c.fill(p);
});

// ── だるま岩 ──
type Tone = [string, string, string];
const TONES: Tone[] = [['#c8394a', '#8e1f3c', '#ec6a63'], ['#d9a441', '#a06a26', '#f6d27a'], ['#e9dcc7', '#b9a48e', '#fff8ea'], ['#7b5aa5', '#4f3576', '#a988cf']];
/** 積まれている、眠っただるま */
const sleepSpr = (n: number, w: number) => spr(`ni_dsleep${n}_${w}`, -w / 2 - 8, -124, w / 2 + 8, 8, () => {
  const t = TONES[n];
  const h = w / 2;
  face(new Path2D(`M${-h},-8 C${-h - 3},-50 ${-h + 8},-116 0,-118 C${h - 8},-116 ${h + 3},-50 ${h},-8 Q${h},0 ${h - 10},0 L${-h + 10},0 Q${-h},0 ${-h},-8Z`), t[0], t[1], t[2], 4, 2);
  inner(circle(0, -64, h * 0.56, 28), '#f3e2c8');
  for (const s of [-1, 1]) {
    wire([s * 24, -72, s * 14, -67, s * 6, -71], PAL.ink, 3);
    wire([s * 26, -86, s * 14, -90, s * 6, -84], PAL.ink, 4);
  }
  wire([-7, -52, 0, -49, 7, -52], PAL.ink, 2.6);
  for (const s of [-1, 1]) wire([s * h * 0.5, -26, s * h * 0.66, -18, s * h * 0.5, -10, s * h * 0.36, -18, s * h * 0.5, -26], PAL.goldL, 2.4);
}, { edge: 4, edgeCol: PAL.paperL, shadow: 0.25 });
/** 口を開けるだるまの体(顔は毎フレーム描く)。箱いっぱいの大きさ */
const bodySpr = (w: number, h: number, mx: number, my: number, r: number) => spr(`ni_dbody${w}x${h}_${my}`, -8, -8, w + 8, h + 6, () => {
  const [b, d, l] = TONES[0];
  const cap = Math.min(w * 0.42, 150);
  face(new Path2D(`M0,${h - 14} L0,${cap} Q0,0 ${cap},0 L${w - cap},0 Q${w},0 ${w},${cap} L${w},${h - 14} Q${w},${h} ${w - 14},${h} L14,${h} Q0,${h} 0,${h - 14}Z`), b, d, l, 5, 2);
  grain(10, 14, w - 20, h - 24, fade(d, 0.5), fade(l, 0.35), 7, 16);
  // 顔の白い所
  face(circle(mx + r * 1.02, my - r * 0.34, r * 1.16, r * 1.02), '#f3e2c8', '#cbb394', '#fff8ea', 3, 1.4);
  // 腹の金の模様と、福の字の丸
  const y = my + r * 1.24;
  if (w > 200) {
    const cx = w * 0.55;
    for (const [q, lw] of [[0, 9], [26, 5]] as const) {
      for (const s of [-1, 1]) {
        const p: number[] = [];
        for (let a = 0; a <= 20; a++) p.push(cx + s * (w * 0.4 - q) * cos((a / 20) * 1.5), y + 10 + q + (h - y) * 0.62 * sin((a / 20) * 1.5));
        wire(p, PAL.goldL, lw);
      }
    }
    face(circle(cx, y + 92, 58), PAL.gold, PAL.goldD, PAL.goldL, 4, 2);
    text(pen.c as C2D, '福', cx, y + 92, { size: 78, align: 'center', base: 'middle', color: PAL.redD, font: 'head' });
  } else if (y < h - 20) for (const s of [0.3, 0.72]) wire([w * s, y + 24, w * s + 16, y + 8, w * s, y - 8, w * s - 16, y + 8, w * s, y + 24], PAL.goldL, 3.4);
}, { edge: 4, edgeCol: PAL.paperL, shadow: 0.28, text: true });

function darumaFace(c: C2D, k: LookCtx, x: number, y: number, r: number, open: number, mood: number, look: readonly [number, number]): void {
  // x,y=口の中心(左の端)から少し入った所
  const cx = x + r * 0.62;
  c.lineCap = c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    const ex = cx + r * 0.34 + s * r * 0.5;
    const ey = y - r * 0.66;
    const er = r * 0.25;
    c.fillStyle = PAL.paperL;
    c.strokeStyle = PAL.ink;
    c.lineWidth = r * 0.055;
    c.beginPath();
    c.arc(ex, ey, er, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(ex + look[0] * er * 0.45, ey + look[1] * er * 0.45, er * (mood > 0 ? 0.3 : 0.5), 0, TAU);
    c.fill();
    // 鶴と亀のまゆ
    c.lineWidth = r * 0.13;
    c.beginPath();
    const up = open * 0.12 + mood * 0.1;
    c.moveTo(ex - s * er * 0.7, ey - er * (1.2 + up * 3) + (mood > 0 ? 0 : 4));
    c.quadraticCurveTo(ex + s * er * 0.3, ey - er * (1.9 + up * 3), ex + s * er * 1.25, ey - er * 0.9);
    c.stroke();
  }
  // 口
  const mw = r * (0.44 + open * 0.1);
  const mh = r * (0.06 + open * 0.44);
  c.fillStyle = '#4a0f24';
  c.strokeStyle = PAL.ink;
  c.lineWidth = r * 0.07;
  c.beginPath();
  c.ellipse(cx - r * 0.12, y + r * 0.06, mw, mh, 0, 0, TAU);
  c.fill();
  c.stroke();
  if (open > 0.3) {
    c.save();
    c.beginPath();
    c.ellipse(cx - r * 0.12, y + r * 0.06, mw * 0.94, mh * 0.94, 0, 0, TAU);
    c.clip();
    c.fillStyle = PAL.umeL;
    c.beginPath();
    c.ellipse(cx - r * 0.12, y + r * 0.06 + mh * 0.85, mw * 0.66, mh * 0.6, 0, 0, TAU);
    c.fill();
    c.restore();
  }
}
const seen = new Map<number, { o: number }>();
registerEntLook('ni_daruma', (c, e, _d, k, layer) => {
  const big = e.w > T * 6;
  if (layer === 'back' && e.ph === 3) {
    // 割れた跡: 床に残る紙くず
    for (let i = 0; i < (big ? 0 : 7); i++) {
      const x = e.x + 8 + hash(i, e.id) * (e.w - 16);
      c.fillStyle = TONES[i % 3][i % 2];
      c.beginPath();
      c.moveTo(x - 9, e.y + e.h);
      c.lineTo(x - 2, e.y + e.h - 8 - hash(i, 3) * 6);
      c.lineTo(x + 10, e.y + e.h);
      c.fill();
    }
    return;
  }
  if (layer !== 'mid' || e.ph === 3) return;
  let m = seen.get(e.id);
  if (!m) seen.set(e.id, (m = { o: 0 }));
  // 爆弾が近いほど口を開ける
  let want = 0;
  let look = lookAt(k as any, e.mx + 20, e.my - 40);
  for (const b of bombs(k.s)) {
    const dx = b.x + 12 - e.mx;
    const dy = b.y + 12 - e.my;
    const q = Math.hypot(dx, dy);
    if (b.lit && q < T * 9 && dx < 20) {
      want = clamp(1.35 - q / (T * 8), 0, 1);
      look = [dx / q, dy / q];
    }
  }
  if (e.ph === 1) want = e.tm < 9 ? 1 : 0;
  if (e.ph === 2) want = 0;
  m.o += (want - m.o) * Math.min(1, k.v.dt * 14);
  const u = e.ph === 2 ? e.tm / DARUMA.SWELL : 0;
  const shake = u > 0 ? sin(k.time * 60) * 4 * u : 0;
  const r = big ? T * 3.7 : 58;
  const bh = big ? e.h : Math.min(e.h, 150);
  const by = e.y + e.h - bh;
  c.save();
  if (!big) {
    // 上に積まれた、眠っただるま
    let y = by + 6;
    for (let i = 0; y > e.y - 40; i++, y -= 116) {
      const wob = u > 0 ? sin(k.time * 50 + i) * 3 * u : 0;
      put(c, sleepSpr((i + e.id) % 4, e.w), e.x + e.w / 2 + wob, y);
    }
  }
  const cx = e.x + e.w / 2;
  const foot = e.y + e.h;
  c.translate(cx + shake, foot);
  const z = 1 + u * (big ? 0.1 : 0.22) + (e.ph === 1 ? 0.03 * sin(e.tm) : 0);
  c.scale(z + (e.ph === 0 ? sin(k.time * 2.4) * 0.006 : 0), z);
  c.translate(-cx, -foot);
  put(c, bodySpr(e.w, bh, e.mx - e.x, e.my - by, r), e.x, by);
  darumaFace(c, k, e.mx, e.my, r, m.o, u > 0 ? 1 : 0, u > 0 ? [sin(k.time * 40) * 0.6, cos(k.time * 33) * 0.6] : look);
  if (u > 0) {
    // 膨らんで赤く、白く光る
    c.globalAlpha = clamp(u * 0.75 * (0.6 + 0.4 * sin(e.tm * (0.3 + u * 0.5))), 0, 1);
    c.fillStyle = u > 0.75 ? '#fff6d8' : '#ff8a3a';
    c.fill(rr(e.x, by, e.w, bh, big ? 120 : 50));
    c.globalAlpha = 1;
  }
  c.restore();
  if (e.ph === 1) {
    // 吸い込まれる爆弾
    const v = clamp(e.tm / 9, 0, 1);
    if (v < 1) drawBomb(c, lerp(e.fx, e.mx + r * 0.4, v), lerp(e.fy, e.my, v), { who: 2, roll: e.tm, fuse: 200, lit: false, t: k.time, z: 1 - v * 0.5 });
  }
  if (m.o < 0.2 && e.ph === 0 && k.s.sec === e.sec && k.s.t > 20) {
    // 食べたい物の吹き出し。的が「口」だと分かるように、しっぽを口へ向ける
    const g = big ? 1.7 : 1;
    const bx = e.mx - 34 * g;
    const y = e.my - 62 * g + sin(k.time * 2.6) * 3;
    c.fillStyle = PAL.paperL;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 3;
    const p = new Path2D(`M${bx + 12 * g},${y + 17 * g} L${e.mx - 4 * g},${e.my - 14 * g} L${bx + 21 * g},${y + 9 * g} A${25 * g},${22 * g} 0 1 0 ${bx + 12 * g},${y + 17 * g}Z`);
    c.stroke(p);
    c.fill(p);
    drawBomb(c, bx, y + 1, { who: 2, roll: 0, fuse: 200, lit: false, t: k.time, z: g * 0.86 });
  }
  if ((e.ph === 1 && e.tm > 9) || (e.ph === 2 && e.tm < 46)) {
    const v = Math.min(1, (e.ph === 1 ? e.tm - 9 : e.tm + 5) / 9);
    text(c, 'ごっくん!', e.mx - (big ? 90 : 34), e.my - (big ? 60 : r * 1.35), { size: (big ? 44 : 30) * outBack(v), align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.redD, strokeW: 6, font: 'head' });
  }
  if (m.o >= 0.2 && e.ph === 0)
    text(c, 'あーん', e.mx - (big ? 74 : 4 + r * 0.1), e.my - (big ? 40 : r * 1.5) + sin(k.time * 6) * 2, { size: (big ? 34 : 22) * outBack(m.o), align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.redD, strokeW: 5, font: 'head' });
});

// ── 火気厳禁のれん ──
const norenSpr = (h: number, hot: number) => spr(`ni_noren${h}_${hot}`, -10, -10, 42, h + 8, () => {
  const [b, d, l] = hot ? ['#b8354a', '#7a1a34', '#e2616a'] : ['#2f4a94', '#1c2d62', '#5f80cc'];
  slab(-7, -5, 46, 8, 3, PAL.wood, PAL.woodD, PAL.woodL, 1.4, 0.8);
  face(rr(0, 2, 15.2, h - 6, 2), b, d, l, 2, 1);
  face(rr(16.8, 2, 15.2, h - 10, 2), b, d, l, 2, 1);
  const n = Math.max(1, Math.round(h / 150));
  for (let i = 0; i < n; i++) vtext(pen0(), '火気厳禁', 16, (h / n) * (i + 0.5) - 50, { size: 23, align: 'center', color: PAL.paperL, stroke: d, strokeW: 3, font: 'head' });
}, { edge: 3, edgeCol: PAL.paperL, shadow: 0.22, text: true });
const pen0 = (): C2D => pen.c as C2D;
registerEntLook('ni_noren', only('mid', (c, e, _d, k) => {
  const hot = e.sw > 0 ? 1 : 0;
  const near = k.s.h.some((h, i) => e.only !== i && h.x + h.w > e.x - 4 && h.x < e.x + 36 && h.y + h.h > e.y);
  c.save();
  c.translate(e.x + (hot ? sin(e.sw * 2) * 2 : 0), e.y);
  c.transform(1, 0, sin(k.time * 1.6 + e.x) * 0.012 + (near ? sin(k.time * 9) * 0.03 : 0), 1, 0, 0);
  putA(c, norenSpr(e.h, hot), 0, 0, near ? 0.6 : 0.93);
  c.restore();
}));

// ── 運ぶ床 ──
registerEntLook('ni_belt', only('mid', (c, e, d, k) => {
  const y = e.y + T;
  const v = d.spd ?? 1.2;
  slabRaw(c, e.x, y - 1, e.w, 9);
  c.save();
  c.beginPath();
  c.rect(e.x, y, e.w, 7);
  c.clip();
  const off = ((((k.s.f + k.v.a) * v) % 24) + 24) % 24;
  c.lineWidth = 3;
  c.lineCap = 'butt';
  c.strokeStyle = PAL.gold;
  c.beginPath();
  for (let x = e.x - 24 + off; x < e.x + e.w + 12; x += 24) {
    c.moveTo(x, y);
    c.lineTo(x + 5 * Math.sign(v), y + 3.5);
    c.lineTo(x, y + 7);
  }
  c.stroke();
  c.restore();
}));
function slabRaw(c: C2D, x: number, y: number, w: number, h: number): void {
  c.fillStyle = PAL.paperL;
  c.fillRect(x, y - 1, w, h + 2);
  c.fillStyle = '#4a3448';
  c.fillRect(x, y + 0.6, w, h);
}

// ── 具の籠 ──
const kagoSpr = (open: number) => spr(`ni_kago${open}`, -30, -46, 30, 30, () => {
  if (!open) {
    for (let i = -2; i <= 2; i++) wire([i * 10, 18, i * 9, -12, i * 3, -24], PAL.straw, 3);
    for (const y of [-12, 2, 16]) wire([-22, y, 22, y], PAL.strawD, 3.4);
  } else {
    wire([-20, 18, -30, -6, -14, -24], PAL.straw, 3);
    wire([20, 18, 30, -6, 14, -24], PAL.straw, 3);
  }
  slab(-9, -31, 18, 8, 3, PAL.red, PAL.redD, PAL.redL, 1.2, 0.7);
}, EDGE);
registerEntLook('ni_kago', only('front', (c, e, d, k) => {
  const x = e.gx + 16;
  const y = e.gy + 14;
  c.lineWidth = 4;
  c.strokeStyle = PAL.strawD;
  c.beginPath();
  c.moveTo(x, y - 30);
  c.lineTo(x, y - 30 - T * 3);
  c.stroke();
  const sh = e.tm > 0 ? sin(e.tm) * 2 : 0;
  put(c, kagoSpr(e.open ? 1 : 0), x + sh, y);
  if (e.tm > 0 && !e.open) {
    c.lineWidth = 5;
    c.strokeStyle = PAL.gold;
    c.beginPath();
    c.arc(x, y - 2, 27, -TAU / 4, -TAU / 4 + TAU * (e.tm / (d.hold ?? 40)));
    c.stroke();
  }
}));

// ── 沈む舟 ──
const funeSpr = (w: number) => spr(`ni_fune${w}`, -14, -12, w + 14, 34, () => {
  face(new Path2D(`M-10,-6 L${w + 10},-6 L${w - 6},24 Q${w / 2},30 6,24Z`), PAL.wood, PAL.woodD, PAL.woodL, 3, 1.4);
  slab(-6, 0, w + 12, 6, 2, PAL.woodL, PAL.wood, PAL.strawL, 1.2, 0.8);
  slab(-10, -8, 8, 12, 2, PAL.red, PAL.redD, PAL.redL, 1, 0.6);
  slab(w + 2, -8, 8, 12, 2, PAL.red, PAL.redD, PAL.redL, 1, 0.6);
}, EDGE);
registerEntLook('ni_fune', only('mid', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  const deep = clamp((e.y - e.by) / 74, 0, 1);
  c.save();
  c.translate(x + e.w / 2, y);
  c.rotate(sin(k.time * 1.7 + e.x) * 0.012);
  put(c, funeSpr(e.w), -e.w / 2, 0);
  c.restore();
  if (deep > 0.12) {
    // どこまで沈んだら終わりか。舟の脇の目盛り
    const col = deep > 0.6 && sin(k.time * 20) > 0 ? '#ffffff' : deep > 0.6 ? PAL.red : PAL.gold;
    c.fillStyle = fade(PAL.ink, 0.6);
    c.fillRect(x + e.w + 13, y - 32, 8, 36);
    c.fillStyle = col;
    c.fillRect(x + e.w + 15, y - 30 + 32 * deep, 4, 32 * (1 - deep));
  }
}));

// ── 後ろから来る物 ──
const rollSpr = (n: number) => spr(`ni_droll${n}`, -36, -36, 36, 36, () => {
  const t = n === 9 ? (['#3a2448', '#22132e', '#7b3a78'] as Tone) : TONES[n];
  face(circle(0, 0, 29), t[0], t[1], t[2], 4, 2);
  inner(circle(0, -5, 18, 14), '#f3e2c8');
  for (const s of [-1, 1]) {
    inner(circle(s * 7.5, -6, 4.6), PAL.paperL);
    inner(circle(s * 7.5 + 1.4, -5, 2.4), PAL.ink);
    wire([s * 14, -13, s * 8, -15, s * 3, -10], PAL.ink, 3.4);
  }
  inner(poly(-8, 2, 8, 2, 5, 8, -5, 8), '#4a0f24');
}, { edge: 3.4, edgeCol: '#ff8a9a', shadow: 0.3 });
const taikoSpr = () => spr('ni_otaiko', -110, -110, 110, 110, () => {
  face(circle(0, 0, 100), PAL.woodD, PAL.woodX, PAL.wood, 6, 3);
  for (let i = 0; i < 20; i++) stud(cos((i / 20) * TAU) * 91, sin((i / 20) * TAU) * 91, 5);
  face(circle(0, 0, 80), '#f0dcb8', '#c5a67c', PAL.paperL, 4, 2);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    face(circle(cos(a) * 27, sin(a) * 27, 23), '#3a2448', '#22132e', '#643072', 2, 1);
    inner(circle(cos(a) * 30, sin(a) * 30, 9), '#f0dcb8');
  }
}, { edge: 5, edgeCol: '#ff8a9a', shadow: 0.3 });
const ground = (k: LookCtx, x: number, y0: number): number => {
  const col = Math.floor(x / T);
  let r = Math.floor(y0 / T) - 9;
  const lv = k.lv;
  for (; r < lv.H; r++) if (r >= 0 && col >= 0 && col < lv.W && lv.t[r * lv.W + col] && lv.t[r * lv.W + col] !== 11) return r * T;
  return y0;
};
registerEntLook('ni_oi', only('front', (c, e, d, k) => {
  if (e.ph === 0) return;
  const [ex] = posOf(e, k);
  const t = k.time;
  const out = e.ph === 2 ? e.tm : 0;
  if (d.kind === 'taiko') {
    const x = ex - 84;
    const y = ground(k, x, e.y) - 100 - out * 9;
    if (out > 90) return;
    glowAt(c, PAL.red, x, y, 170, 0.35);
    putAt(c, taikoSpr(), x - out * 5, y + Math.abs(sin(t * 9)) * -5, ex / 100);
    return;
  }
  if (out > 0 && e.tm0 === undefined && out > 110) return;
  for (let i = 9; i >= 0; i--) {
    const lane = i % 3;
    let x = ex - 30 - i * 40;
    const hop = Math.abs(sin(t * 8 + i * 1.7)) * (18 + lane * 9);
    let y = ground(k, x, e.y) - 28 - hop - (lane === 2 ? 26 : 0);
    let a = ex / 26 + i;
    if (out) {
      x += (i % 2 ? 5 : -7) * out * 0.8;
      y -= out * (9 - lane) - out * out * 0.05;
      a += out * 0.3;
    }
    putAt(c, rollSpr(i === 0 ? 9 : i % 4), x, y, a, i === 0 ? 1.15 : 1);
    if (!out) flame(c, x + 4, y - 26, 20, t, FIRE.warm, i);
  }
}));

// ── ボタンと扉をつなぐ火縄 ──
registerEntLook('ni_sen', only('mid', (c, e, d, k) => {
  const t = sigTint(d.ch);
  const on = sigOn(k as any, d);
  const y = e.y + 16;
  c.lineCap = 'round';
  for (const [w, col] of [[9, PAL.ink], [5, on ? t.l : t.c]] as const) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(e.x + 16, y);
    c.lineTo(e.x + e.w - 16, y);
    c.stroke();
  }
  // 両端のボタンから、まん中の扉へ流れる粒
  const half = (e.w - 32) / 2;
  const cx = e.x + e.w / 2;
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const u = (k.time * (on ? 1.4 : 0.35) + i / 3) % 1;
      c.fillStyle = on ? '#ffffff' : fade(PAL.paperL, 0.55);
      c.beginPath();
      c.arc(cx + s * half * (1 - u), y, on ? 3.4 : 2.4, 0, TAU);
      c.fill();
    }
  c.fillStyle = on ? t.l : t.c;
  c.strokeStyle = PAL.ink;
  c.lineWidth = 3;
  const p = new Path2D(`M${cx - 10},${y + 3} L${cx + 10},${y + 3} L${cx},${y - 11}Z`);
  c.stroke(p);
  c.fill(p);
}));
