// ニコイチ号の絵。酒樽の胴、提灯の頭、太鼓の肩、下駄の足。受け持つ人の色が、下駄(足)と拳(腕)につく。
// 形は焼き置き、毎フレームは貼って回すだけ。体の動きはばねで少し遅れてついてくる。
import { PAL, fade, mix, pen } from '../../art/ink.ts';
import { drawFace } from '../../art/hero.ts';
import type { HeroMood } from '../../art/hero.ts';
import { TAU, abs, circle, clamp, cos, face, flat, fitting, glowAt, inner, lampion, lerp, outBack, poly, putAt, rope, rr, sin, slab, smooth, spr, stud, twinkle, wire } from '../../art/props/kit.ts';
import type { Spr } from '../../art/props/kit.ts';
import { text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import type { LookCtx } from '../look.ts';
import { RB, armOf, cxOf, feet, footOf, footOwner, turnOwner } from '../rules/robo-core.ts';
import type { Arm, Robo } from '../rules/robo-core.ts';
import { handY, holdX } from '../rules/robo-ride.ts';

type C2D = CanvasRenderingContext2D;
export const COL = [
  { m: PAL.michi, d: PAL.michiD, l: PAL.michiL, x: PAL.michiX },
  { m: PAL.zure, d: PAL.zureD, l: PAL.zureL, x: PAL.zureX },
] as const;
export const BR = { m: '#c98f3a', d: '#8a5a24', l: '#f2cd7c', x: '#4b2f1c' }; // 真鍮
export const FE = { m: '#4c5463', d: '#2c323f', l: '#8b94a6' }; // 鉄
const E = { edge: 4.2, shadow: 0.26 };

// ── 部品の焼き置き ──
const geta = (w: 0 | 1): Spr => spr('nk足' + w, -26, -22, 28, 6, () => {
  const c = COL[w];
  slab(-15, -7, 8, 7, 1, PAL.woodD, PAL.woodX, PAL.wood, 1.4, 0.7);
  slab(7, -7, 8, 7, 1, PAL.woodD, PAL.woodX, PAL.wood, 1.4, 0.7);
  slab(-21, -15, 44, 10, 4, c.m, c.d, c.l, 2.4, 1.2);
  wire([-4, -15, 8, -19, 18, -14], PAL.paperL, 3, true);
  stud(-14, -10, 1.8);
}, E);
const legTube = (): Spr => spr('nk脛', -9, -2, 9, 34, () => {
  slab(-6, 0, 12, 32, 5, BR.m, BR.d, BR.l, 2.4, 1.2);
  for (const y of [7, 15, 23]) inner(rr(-6, y, 12, 2.4, 1), fade(BR.x, 0.55));
}, { edge: 3.4 });
const knee = (): Spr => spr('nk膝', -10, -10, 10, 10, () => {
  face(circle(0, 0, 7.5), FE.m, FE.d, FE.l, 2, 1);
  stud(0, 0, 3);
}, { edge: 3 });
const fist = (w: 0 | 1): Spr => spr('nk拳' + w, -24, -24, 26, 24, () => {
  const c = COL[w];
  slab(-18, -9, 12, 18, 3, BR.m, BR.d, BR.l, 2, 1);
  slab(-9, -17, 30, 34, 11, c.m, c.d, c.l, 3.4, 1.6);
  for (const y of [-7, 1, 9]) wire([8, y, 19, y], c.d, 2);
  face(rr(-3, 2, 15, 11, 5), c.m, c.d, c.l, 1.8, 1);
}, E);
const open = (w: 0 | 1): Spr => spr('nk手' + w, -20, -24, 24, 22, () => {
  const c = COL[w];
  slab(-16, -8, 10, 16, 3, BR.m, BR.d, BR.l, 2, 1);
  for (const [x, y] of [[8, -14], [14, -5], [13, 5]]) face(circle(x, y, 6), c.m, c.d, c.l, 1.6, 1);
  slab(-9, -13, 22, 27, 10, c.m, c.d, c.l, 3, 1.4);
  face(circle(0, 13, 6), c.m, c.d, c.l, 1.6, 1);
}, E);
const bellows = (): Spr => spr('nk蛇腹', -5, -9, 5, 9, () => {
  slab(-3.4, -7, 6.8, 14, 3, '#7b4a36', '#4b2a26', '#b87a55', 1.6, 0.9);
}, { edge: 2.2, edgeCol: PAL.paperL });
const drum = (w: 0 | 1): Spr => spr('nk肩' + w, -17, -17, 17, 17, () => {
  const c = COL[w];
  face(circle(0, 0, 14), c.m, c.d, c.l, 2.6, 1.4);
  face(circle(0, 0, 10), PAL.paper, PAL.paperD, PAL.paperL, 1.6, 0.8);
  // 二つ巴のかわりに、担当の印の丸
  inner(circle(0, 0, 5.4), c.m);
  inner(circle(-1.4, -1.6, 2), c.l);
  for (let i = 0; i < 8; i++) stud(cos((i / 8) * TAU) * 12, sin((i / 8) * TAU) * 12, 1.2);
}, E);
/** 盾は、大きな鍋のふた。横から見た形 */
const lid = (w: 0 | 1): Spr => spr('nk盾' + w, -20, -56, 22, 56, () => {
  const c = COL[w];
  slab(-14, -8, 12, 16, 4, PAL.woodD, PAL.woodX, PAL.wood, 1.6, 0.8);
  const p = new Path2D();
  p.moveTo(-3, -48);
  p.quadraticCurveTo(22, 0, -3, 48);
  p.quadraticCurveTo(-9, 48, -9, 42);
  p.lineTo(-9, -42);
  p.quadraticCurveTo(-9, -48, -3, -48);
  face(p, PAL.wood, PAL.woodD, PAL.woodL, 3, 1.4);
  for (const y of [-24, 0, 24]) inner(rr(-8, y - 0.8, 15 - abs(y) * 0.16, 1.6, 0.8), fade(PAL.woodX, 0.5));
  const q = new Path2D();
  q.moveTo(-3, -48);
  q.quadraticCurveTo(22, 0, -3, 48);
  q.lineTo(1, 51);
  q.quadraticCurveTo(30, 0, 1, -51);
  q.closePath();
  face(q, c.m, c.d, c.l, 2, 1.2);
  stud(9, -14, 2.4);
  stud(9, 14, 2.4);
}, E);
const torso = (boss = 0): Spr => spr('nk胴' + boss, -48, -36, 48, 36, (c) => {
  const p = new Path2D();
  p.moveTo(-31, -30);
  p.bezierCurveTo(-46, -14, -46, 14, -31, 30);
  p.lineTo(31, 30);
  p.bezierCurveTo(46, 14, 46, -14, 31, -30);
  p.closePath();
  face(p, '#b5763f', '#6f4029', '#e2a968', 5, 2);
  if (pen.edge === 0) {
    c.save();
    c.clip(p);
    c.strokeStyle = fade('#5a3022', 0.55);
    c.lineWidth = 1.2;
    for (const x of [-30, -20, -9, 2, 13, 24, 33]) {
      c.beginPath();
      c.moveTo(x * 0.84, -31);
      c.quadraticCurveTo(x * 1.24, 0, x * 0.84, 31);
      c.stroke();
    }
    c.restore();
  }
  // 竹のたが
  for (const [y, w] of [[-26, 34], [24, 36]]) {
    slab(-w, y - 3, w * 2, 6, 3, PAL.leaf, PAL.leafD, PAL.leafL, 1.6, 0.8);
    for (let x = -w + 6; x < w; x += 9) inner(poly(x, y - 3, x + 3, y - 3, x, y + 3, x - 3, y + 3), fade(PAL.leafD, 0.7));
  }
  fitting(-42, 2, 13, 14, 1, { base: BR.m, dark: BR.d, light: BR.l });
  fitting(29, 2, 13, 14, -1, { base: BR.m, dark: BR.d, light: BR.l });
}, { edge: 4.6, shadow: 0.3 });
/** 胸の窓の枠と、看板 */
const frame = (): Spr => spr('nk窓', -36, -22, 36, 36, (c) => {
  if (pen.edge) return;
  const p = new Path2D();
  p.addPath(rr(-30, -17, 60, 32, 15));
  p.addPath(rr(-25, -12.5, 50, 23, 11.5));
  c.fillStyle = BR.d;
  c.save();
  c.translate(0.8, 1.6);
  c.fill(p, 'evenodd');
  c.restore();
  c.fillStyle = BR.m;
  c.fill(p, 'evenodd');
  c.strokeStyle = BR.l;
  c.lineWidth = 1;
  c.stroke(rr(-28.8, -16, 57.6, 30, 14));
  for (const [x, y] of [[-24, -11], [24, -11], [-24, 10], [24, 10]]) stud(x, y, 1.6);
}, {});
const sign = (): Spr => spr('nk看板', -28, -10, 28, 12, (c) => {
  slab(-24, -7, 48, 15, 2.5, PAL.paper, PAL.paperD, PAL.paperL, 1.6, 0.8);
  if (pen.edge === 0) text(c, 'ニコイチ', 0, 1, { size: 11, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
}, { edge: 2.4, edgeCol: PAL.woodD, text: true });
const head = (): Spr => spr('nk頭', -34, -44, 34, 8, () => {
  // 煙突(やかん)
  slab(-6, -39, 12, 10, 3, FE.m, FE.d, FE.l, 2, 1);
  slab(-9, -41, 18, 4, 2, BR.m, BR.d, BR.l, 1, 0.7);
  lampion(0, -33, 50, 34, { col: '#f7e6bf', dark: '#c99a62', light: '#fffaf0', rim: '#3a2a2e', rimL: '#6b5350', glow: 0.8 });
}, E);

// ── 画面側だけの記憶(ばね) ──
const mem = { f: -1, bob: 0, bv: 0, lean: 0, lv: 0, head: 0, hv: 0, vy: 0, blink: 0, vx: 0 };
/** 着地や衝撃を体のばねに伝える(fx から) */
export function kick(p: number, lean = 0): void {
  mem.bv += p;
  mem.lv += lean;
}
function spring(r: Robo, dt: number): void {
  const d = Math.min(dt, 0.04);
  mem.bv += (-mem.bob * 320 - mem.bv * 15) * d;
  mem.bob += mem.bv * d;
  const want = clamp((r.vx - mem.vx) * 0.22, -0.11, 0.11) + r.vx * 0.014;
  mem.vx += (r.vx - mem.vx) * Math.min(1, d * 6);
  mem.lv += ((want - mem.lean) * 180 - mem.lv * 13) * d;
  mem.lean += mem.lv * d;
  mem.hv += ((mem.lean * 1.6 - mem.head) * 130 - mem.hv * 7) * d;
  mem.head += mem.hv * d;
  mem.blink = (mem.blink + d) % 3.7;
}

/** 蛇腹の腕を (x0,y0) から (x1,y1) へ。先に手をつける */
export function armTo(c: C2D, x0: number, y0: number, x1: number, y1: number, hand: Spr, sag = 0, flip = false): void {
  const l = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(3, Math.min(16, Math.round(l / 8)));
  const b = bellows();
  let px = x0;
  let py = y0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = lerp(x0, x1, t);
    const y = lerp(y0, y1, t) + sag * 4 * t * (1 - t);
    if (i) putAt(c, b, (x + px) / 2, (y + py) / 2, Math.atan2(y - py, x - px), Math.max(0.8, l / n / 6.4), 1);
    px = x;
    py = y;
  }
  const a = Math.atan2(y1 - y0 - sag * 2, x1 - x0);
  putAt(c, hand, x1, y1, a, 1, flip || abs(a) > 1.7 ? -1 : 1);
}
/** ひざを曲げた足。つけ根→足首 */
function leg(c: C2D, hx: number, hy: number, fx: number, fy: number, w: 0 | 1, out: number, rot = 0): void {
  const ay = fy - 13;
  const dx = fx - hx;
  const dy = ay - hy;
  const l = Math.max(8, Math.hypot(dx, dy));
  const S = Math.max(24, l / 2 + 1);
  const b = Math.sqrt(Math.max(0, S * S - (l / 2) * (l / 2)));
  const kx = (hx + fx) / 2 + (dy / l) * b * out;
  const ky = (hy + ay) / 2 - (dx / l) * b * out;
  const t = legTube();
  const seg = (x0: number, y0: number, x1: number, y1: number): void => {
    const q = Math.hypot(x1 - x0, y1 - y0);
    putAt(c, t, x0, y0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2, 1, q / 31);
  };
  seg(hx, hy, kx, ky);
  seg(kx, ky, fx, ay + 2);
  putAt(c, knee(), kx, ky, 0);
  putAt(c, geta(w), fx, fy, rot);
}

export interface Pose {
  x: number; y: number; // 足もとの中央
  face: 1 | -1;
  t: number;
}
type Mood = 'normal' | 'effort' | 'ouch' | 'dizzy' | 'scared' | 'happy';

/** 胴と頭。原点は胴の中心 */
function body(c: C2D, k: LookCtx, r: Robo, mood: Mood, fdir: number): void {
  const t = k.time;
  const { s } = k;
  putAt(c, torso(), 0, 0, 0);
  // 窓の中。2人が並んで操縦している
  c.save();
  c.clip(rr(-26, -18.5, 52, 25, 12));
  const hot = r.inv > RB.INV - 26 && r.hp < RB.HP ? 1 : 0;
  c.fillStyle = hot ? '#7a1f2c' : '#4a2b33';
  c.fillRect(-28, -22, 56, 32);
  c.fillStyle = hot && sin(t * 40) > 0 ? '#ff7a5e' : '#ffcf7c';
  c.globalAlpha = 0.8;
  c.fillRect(-28, 1, 56, 10);
  c.globalAlpha = 1;
  const fm: HeroMood = mood === 'dizzy' ? 'dizzy' : mood === 'ouch' ? 'scared' : mood === 'scared' ? 'scared' : mood === 'effort' ? 'angry' : mood === 'happy' ? 'happy' : 'normal';
  for (const i of [0, 1] as const) {
    const em = s.h[i].emo;
    const jig = mood === 'normal' ? sin(t * 2.4 + i * 2) * 0.5 : sin(t * 34 + i * 3) * 1.4;
    drawFace(c, i, (i ? 12.4 : -12.4) + fdir * 0.8, -5 + jig + (abs(r.vx) > 0.4 && r.on ? abs(sin(r.walk * 0.0714 + i)) * 1.6 : 0), 10.6, em ? (['normal', 'happy', 'scared', 'angry', 'dizzy'] as const)[em] ?? fm : fm);
  }
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.beginPath();
  c.moveTo(-18, -20);
  c.lineTo(-9, -20);
  c.lineTo(-21, 8);
  c.lineTo(-28, 8);
  c.fill();
  c.restore();
  putAt(c, frame(), 0, -5, 0);
  putAt(c, sign(), 0, 18.5, sin(t * 3) * 0.02 + mem.lean * 0.4);
  // こわれ具合: 絆創膏と、飛び出したばね
  if (r.hp <= 2) {
    c.save();
    c.translate(-30, -20);
    c.rotate(-0.7);
    c.fillStyle = '#f0c9a0';
    c.strokeStyle = PAL.woodX;
    c.lineWidth = 0.8;
    for (const a of [0, 1.5]) {
      c.save();
      c.rotate(a);
      c.fill(rr(-9, -3, 18, 6, 3));
      c.stroke(rr(-9, -3, 18, 6, 3));
      c.restore();
    }
    c.restore();
  }
  if (r.hp <= 1) {
    c.strokeStyle = FE.l;
    c.lineWidth = 1.8;
    c.beginPath();
    for (let i = 0; i <= 26; i++) c.lineTo(36 + i * 0.7, 14 + sin(i * 1.5) * 4 + sin(t * 9) * i * 0.12);
    c.stroke();
  }
}
/** 提灯の頭。原点は首 */
function drawHead(c: C2D, r: Robo, mood: Mood, fdir: number, t: number): void {
  putAt(c, head(), 0, 0, 0);
  const look = fdir * 3.4;
  const up = r.sh > 0 && r.shD === 2 ? -3 : r.warn.t > 0 && r.warn.d === 2 ? -3 : 0;
  const shut = mem.blink < 0.12 && mood === 'normal';
  for (const i of [-1, 1]) {
    const x = i * 10 + look;
    const y = -17;
    if (mood === 'ouch' || mood === 'dizzy') {
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.6;
      c.lineCap = 'round';
      c.beginPath();
      if (mood === 'dizzy') for (let q = 0; q < 14; q++) c.lineTo(x + cos(q * 0.9 + t * 9) * q * 0.5, y + sin(q * 0.9 + t * 9) * q * 0.5);
      else {
        c.moveTo(x - i * 5, y - 5);
        c.lineTo(x + i * 4, y);
        c.lineTo(x - i * 5, y + 5);
      }
      c.stroke();
      continue;
    }
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.ellipse(x, y, 7.6, shut ? 1.4 : mood === 'scared' ? 8.6 : 7.6, 0, 0, TAU);
    c.fill();
    if (shut) continue;
    c.fillStyle = PAL.white;
    c.beginPath();
    c.arc(x, y, 6, 0, TAU);
    c.fill();
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(x + fdir * 1.6, y + up * 0.7, mood === 'scared' ? 1.8 : 3.2, 0, TAU);
    c.fill();
    if (mood === 'effort') {
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - i * 7, y - 5);
      c.lineTo(x + i * 6, y - 9);
      c.stroke();
    }
  }
}

const moodOf = (k: LookCtx, r: Robo): Mood => {
  if (k.s.dead) return 'scared';
  if (k.s.clearT > 0 || k.s.over) return 'happy';
  if (r.stunK === 'gochin' || r.stunK === 'siri' || r.stunK === 'pecha' || r.swT > 0) return 'dizzy';
  if (r.stun > 0 || r.inv > RB.INV - 24 && r.hp < RB.HP) return 'ouch';
  if (r.air > 34 || r.st.fall) return 'scared';
  if (r.arms[0].ph === 1 || r.arms[0].ph === 2 || r.sk > 0 || r.arms[1].ph === 2 || r.rush > 0 || r.st.kd === 6 || r.chg > 10) return 'effort';
  return 'normal';
};

/** 拳の伸び 0〜1(負なら引いている) */
export function reachOf(a: Arm): number {
  if (a.ph === 1) return -smooth(a.t / (a.big ? 10 : 6)) * (a.big ? 1.3 : 0.8);
  if (a.ph === 2) return Math.min(1, (a.t + 1) / 3);
  if (a.ph === 3) return 1 - smooth(a.t / (a.big ? 20 : 12));
  return 0;
}

/** 補間した足もとの中央 */
export function rootOf(k: LookCtx, r: Robo): [number, number] {
  if (k.s.dead) return [cxOf(r), footOf(r)];
  const h = k.s.h[0];
  return [(k.at[0].x + k.at[1].x) / 2 + h.w / 2, (k.at[0].y + k.at[1].y) / 2 + h.h];
}

export function drawRobo(c: C2D, k: LookCtx, r: Robo): void {
  if (k.s.f !== mem.f) mem.f = k.s.f;
  spring(r, k.v.dt);
  const [x, y] = rootOf(k, r);
  if (k.s.dead) return wreck(c, k, r, x, y);
  c.save();
  // 無敵の間は、うすく点滅
  if (r.inv > 0 && r.hp < RB.HP && r.swT === 0 && Math.floor(k.time * 16) % 2 === 0) c.globalAlpha = 0.62;
  if (r.mode === 'step') stepPose(c, k, r, x, y);
  else if (r.mode === 'cart') cartPose(c, k, r, x, y);
  else if (r.mode === 'climb' && !r.cl.end) climbPose(c, k, r);
  else walkPose(c, k, r, x, y);
  c.restore();
}

function walkPose(c: C2D, k: LookCtx, r: Robo, x: number, y: number): void {
  const t = k.time;
  const L = r.leg;
  const A = armOf(r);
  const f = r.face;
  const mood = moodOf(k, r);
  const mv = r.on ? clamp(abs(r.vx) / 2, 0, 1) : 0;
  const ph = (r.walk / 44) * Math.PI * f;
  const land = r.land < 14 && r.on ? 1 - r.land / 14 : 0;
  const sq = r.jp > 0 ? 9 : 0;
  const gaku = r.stunK === 'gaku' ? sin((r.stun / 12) * Math.PI) * 16 : 0;
  const duck = r.duck ? 40 : 0;
  const down = duck + sq + gaku + land * 12 + mem.bob;
  const breath = sin(t * 2.6) * 0.9 * (1 - mv);
  const bob = mv * abs(cos(ph)) * -4;
  const hipY = y - 36 + Math.min(22, down) + bob;
  let lean = mem.lean + (r.stunK === 'gochin' ? -f * 0.16 : 0);
  // 足
  const feet: [number, number, number][] = [0, 1].map((i) => {
    const q = ph + i * Math.PI;
    let fx = (i ? 19 : -19) + sin(q) * 15 * mv;
    let fy = y - Math.max(0, cos(q)) * 13 * mv;
    let rot = -Math.max(0, cos(q)) * 0.25 * mv * f;
    if (!r.on) {
      const up = clamp(-r.vy / 9, -1, 1);
      fx = (i ? 20 : -20) + f * (i ? 5 : -5) * up;
      fy = y - 6 - (i ? 8 : 0) * up;
      rot = up * 0.3 * f;
    }
    return [x + fx, fy, rot];
  }) as any;
  if (r.sk > 0) {
    // 四股: 片足を高く上げて、落とす
    const p = r.sk / RB.SHIKO;
    const up = p < 0.8 ? smooth(p / 0.7) : 1 - smooth((p - 0.8) / 0.2);
    const i = f > 0 ? 1 : 0;
    feet[i] = [x + f * (19 + up * 34), y - up * 48, -f * up * 0.7];
    lean -= f * up * 0.34;
  }
  leg(c, x - 14, hipY, feet[0][0], feet[0][1], L, 1, feet[0][2]);
  leg(c, x + 14, hipY, feet[1][0], feet[1][1], L, -1, feet[1][2]);
  // 胴
  const ty = y - 61 + Math.min(34, down) + bob + breath;
  c.save();
  c.translate(x, ty);
  c.rotate(lean);
  arms(c, k, r, A, f, mood, t, mv, ph, false);
  const stretch = !r.on ? clamp(abs(r.vy) / 60, 0, 0.1) : -land * 0.08;
  c.save();
  c.translate(0, 28);
  c.scale(1 - stretch * 0.7, 1 + stretch);
  c.translate(0, -28);
  body(c, k, r, mood, f);
  c.restore();
  c.save();
  c.translate(f * 2, -27 + (duck ? 12 : 0) - mem.bob * 0.15);
  c.rotate(mem.head - lean * 0.6 + (r.hp <= 1 ? 0.13 : 0));
  drawHead(c, r, mood, f, t);
  c.restore();
  arms(c, k, r, A, f, mood, t, mv, ph, true);
  c.restore();
  dizzy(c, r, x, ty - 66, t);
  if (r.swT > 0) change(c, r, x, y - 58, t);
}

/** 腕。原点は胴の中心。over=胴の手前に描く側 */
function arms(c: C2D, k: LookCtx, r: Robo, A: 0 | 1, f: number, mood: Mood, t: number, mv: number, ph: number, over: boolean): void {
  const a = r.arms[0];
  const sy = -14;
  const act: 1 | -1 = (a.ph && a.d !== 2 ? a.d : r.sh && r.shD !== 2 ? r.shD : f) as 1 | -1; // 動いている腕の側
  for (const side of [-1, 1] as const) {
    const main = side === act;
    if (main !== over) continue;
    const sx = side * 37;
    if (k.s.x.roboFin) {
      // 両手は飛んでいった
      putAt(c, bellows(), sx + side * 14, sy, 0, 1.4, 1);
      putAt(c, drum(A), sx, sy, 0);
      continue;
    }
    let hx = side * 47 + sin(ph + (side > 0 ? 0 : Math.PI)) * 9 * mv;
    let hy = 16 + sin(t * 2.6 + side) * 1.5;
    let hand = fist(A);
    let sag = 5;
    if (r.held >= 0) {
      hx = side * 25;
      hy = -62 + (r.knee > 0 ? 6 : 0);
      hand = open(A);
      sag = 0;
    } else if (mood === 'happy') {
      hx = side * 44;
      hy = -58 + sin(t * 12 + side) * 8;
    } else if (!r.on && !a.ph && !r.sh) {
      hx = side * 54;
      hy = -18;
    } else if (r.sk > 0) {
      hx = side * 40;
      hy = 22;
    }
    if (main && a.ph) {
      const q = reachOf(a);
      const L = (a.big ? 4 : 3) * T;
      sag = 0;
      if (a.d === 2) {
        const U = (a.big ? 2.6 : 2) * T;
        hx = lerp(side * 30, 2, Math.max(0, q));
        hy = q < 0 ? lerp(-6, 14, -q) : lerp(-6, -61 - U + 20, q);
      } else {
        hx = q < 0 ? lerp(side * 44, -side * 10, clamp(-q, 0, 1)) : lerp(side * 44, side * (30 + L - 16), q);
        hy = 1 - (q < 0 ? 6 : 0);
      }
      if (a.ph === 2) speed(c, a, hx, hy, side);
    }
    if (main && r.sh > 0 && !a.ph) {
      const q = outBack(r.sh / RB.SHIELD);
      if (r.shD === 2) {
        hx = 0;
        hy = lerp(-20, -66, q);
      } else {
        hx = side * lerp(34, 50, q);
        hy = -2;
      }
      armTo(c, sx, sy, hx, hy, open(A), 0);
      const g = r.shT > 0 ? 1 : 0.5;
      glowAt(c, COL[A].l, hx, hy, 60, 0.35 * g);
      putAt(c, lid(A), hx + (r.shD === 2 ? 0 : side * 6), hy - (r.shD === 2 ? 6 : 0), r.shD === 2 ? -Math.PI / 2 : 0, r.shD === 2 ? 1 : side, 1);
    } else {
      if (r.fin && r.chg > 0 && main) {
        hx = -side * 20 + sin(t * 60) * r.chg * 0.03;
        hy = -4;
        glowAt(c, '#ff5a2a', hx, hy, 24 + r.chg * 0.5, r.chg / 70);
      }
      armTo(c, sx, sy, hx, hy, hand, sag, side < 0 && a.d !== 2);
      if (r.astun > 0 && main) twinkle(c, hx + sin(t * 40) * 6, hy - 14, 8, PAL.goldL);
    }
    putAt(c, drum(A), sx, sy, 0);
  }
}
function speed(c: C2D, a: Arm, hx: number, hy: number, side: number): void {
  c.strokeStyle = fade(PAL.paperL, 0.75 * (1 - a.t / 10));
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  for (const o of [-14, 0, 14]) {
    if (a.d === 2) {
      c.moveTo(hx + o, hy + 24);
      c.lineTo(hx + o, hy + 60);
    } else {
      c.moveTo(hx - side * 24, hy + o);
      c.lineTo(hx - side * (54 + abs(o)), hy + o);
    }
  }
  c.stroke();
}
/** 目を回したときの星 */
function dizzy(c: C2D, r: Robo, x: number, y: number, t: number): void {
  if (r.stun <= 0 || r.stunK === 'gaku' || r.stunK === 'hit') return;
  for (let i = 0; i < 4; i++) {
    const q = t * 5 + (i / 4) * TAU;
    twinkle(c, x + cos(q) * 36, y + sin(q) * 9, 7 + sin(q) * 2, i % 2 ? PAL.goldL : PAL.paperL);
  }
}
/** 交代の瞬間。2人の色の輪が入れ替わる */
function change(c: C2D, r: Robo, x: number, y: number, t: number): void {
  const p = 1 - r.swT / RB.SWAP;
  c.lineWidth = 9 * (1 - p) + 2;
  c.lineCap = 'round';
  for (const i of [0, 1] as const) {
    c.strokeStyle = COL[i].l;
    c.globalAlpha = 1 - p * 0.6;
    c.beginPath();
    const a = p * Math.PI * 1.4 + (i ? Math.PI : 0) - Math.PI / 2;
    c.arc(x, y, 74 + p * 16, a, a + 2);
    c.stroke();
  }
  c.globalAlpha = 1;
  void t;
}

// ── 一歩モード ──
function stepPose(c: C2D, k: LookCtx, r: Robo, x: number, y: number): void {
  const t = k.time;
  const now = feet(r);
  const pr = (k.prev.x.robo as Robo | undefined);
  const was = pr && pr.mode === 'step' ? feet(pr) : now;
  const fp = now.map((q, i) => (abs(q.x - was[i].x) > 60 ? q : { x: lerp(was[i].x, q.x, k.v.a), y: lerp(was[i].y, q.y, k.v.a) }));
  const cx = (fp[0].x + fp[1].x) / 2;
  const gap = abs(fp[0].x - fp[1].x);
  const mood = moodOf(k, r);
  const lift = Math.min(fp[0].y, fp[1].y);
  const air = r.st.kd === 6 && r.st.dur > 0;
  let hip = (air ? lift : y) - 46 + Math.max(0, gap - 34) * 0.2 + mem.bob - (r.st.mv >= 0 ? (y - lift) * 0.12 : 0);
  let lean = mem.lean + clamp((r.st.mv >= 0 ? 1 : 0) * 0.05, 0, 1);
  let sx = 1;
  let sy = 1;
  const e = r.stun > 0 ? smooth(Math.min(1, r.stun / 8)) : 0;
  const pose = fp.map((q) => ({ ...q, rot: 0 }));
  if (r.stunK === 'mata') {
    // 股が裂けて、べたっ
    hip += 30 * e;
    const l = fp[0].x < fp[1].x ? 0 : 1;
    pose[l].x -= 34 * e;
    pose[1 - l].x += 34 * e;
    pose[l].rot = 0.5 * e;
    pose[1 - l].rot = -0.5 * e;
    lean += sin(t * 30) * 0.03 * e;
  } else if (r.stunK === 'siri') {
    hip += 27 * e;
    pose[0].x += 26 * e;
    pose[1].x += 34 * e;
    pose[0].rot = pose[1].rot = -0.9 * e;
    pose[0].y -= 8 * e;
    pose[1].y -= 8 * e;
    lean -= 0.2 * e;
  } else if (r.stunK === 'achi') {
    hip -= abs(sin(t * 18)) * 12 * e;
  } else if (r.stunK === 'pecha') {
    const q = r.stun > 14 ? 1 : r.stun / 14;
    sy = lerp(1, 0.24 + sin(t * 26) * 0.02, q);
    sx = lerp(1, 1.5, q);
  }
  if (r.st.fall) lean += r.st.fall * 0.022 * (r.st.mv === 0 ? -1 : 1);
  c.save();
  c.translate(cx, y);
  c.scale(sx, sy);
  c.translate(-cx, -y);
  // 奥の足から
  const turn = turnOwner(r);
  for (const i of [0, 1] as const) {
    const w = footOwner(r, i);
    const q = pose[i];
    if (r.stun === 0 && r.st.mv < 0 && !r.st.fall && w === turn && fp[i].x < fp[1 - i].x) glowAt(c, COL[w].l, q.x, q.y - 8, 34, 0.55 + sin(t * 8) * 0.25);
    const left = fp[i].x < fp[1 - i].x;
    leg(c, cx + (left ? -15 : 15), hip, q.x, q.y, w, left ? 1 : -1, q.rot - (fp[i].y < y - 2 ? 0.2 : 0));
  }
  c.save();
  c.translate(cx, hip - 22);
  c.rotate(lean);
  // 腕は、つり合いをとって振る
  const br = r.st.br[0] > 0 || r.st.br[1] > 0;
  const sw = clamp((fp[0].x - fp[1].x) / 40, -1.4, 1.4);
  for (const side of [-1, 1] as const) {
    let hx = side * 52 + sw * 5 * side;
    let hy = -2 + sw * side * 12 + sin(t * 3 + side) * 2;
    if (e > 0 || r.st.fall || air) hy = -44 + sin(t * 30 + side) * 7;
    if (br) {
      hx = side * 40 + 14;
      hy = -6;
    }
    const w = (side < 0 ? r.leg : 1 - r.leg) as 0 | 1;
    armTo(c, side * 37, -14, hx, hy, open(w), 4, side < 0);
    putAt(c, drum(w), side * 37, -14, 0);
  }
  body(c, k, r, mood, 1);
  c.save();
  c.translate(2, -27);
  c.rotate(mem.head - lean * 0.5 + (r.hp <= 1 ? 0.13 : 0));
  drawHead(c, r, mood, 1, t);
  c.restore();
  c.restore();
  c.restore();
  dizzy(c, r, cx, hip - 88, t);
  if (r.swT > 0) change(c, r, cx, y - 70, t);
}

// ── トロッコ ──
const cart = (): Spr => spr('nk車', -60, -48, 60, 4, () => {
  for (const x of [-32, 32]) {
    face(circle(x, -11, 12), FE.m, FE.d, FE.l, 2.4, 1.2);
    face(circle(x, -11, 5), BR.m, BR.d, BR.l, 1.4, 0.8);
  }
  face(poly(-52, -44, 52, -44, 44, -14, -44, -14), PAL.wood, PAL.woodD, PAL.woodL, 3.4, 1.4);
  slab(-55, -47, 110, 8, 2, BR.m, BR.d, BR.l, 1.8, 0.9);
  for (const x of [-24, 0, 24]) inner(rr(x - 0.8, -38, 1.6, 22, 0.8), fade(PAL.woodX, 0.5));
}, E);
function cartPose(c: C2D, k: LookCtx, r: Robo, x: number, y: number): void {
  const t = k.time;
  const mood = moodOf(k, r);
  const j = sin(r.walk * 0.157) * 1.6;
  const up = armOf(r);
  const lo = r.leg;
  c.save();
  c.translate(x, y - 70 + j + mem.bob);
  c.rotate(mem.lean * 0.6);
  body(c, k, r, mood, 1);
  c.save();
  c.translate(2, -27);
  c.rotate(mem.head);
  drawHead(c, r, mood, 1, t);
  c.restore();
  const one = (a: Arm, w: 0 | 1, sy: number, hy: number): void => {
    const q = reachOf(a);
    const hx = a.ph ? (q < 0 ? lerp(56, 26, -q) : lerp(56, 30 + 3 * T - 16, q)) : 56 + sin(t * 5 + sy) * 2;
    if (w === up && r.sh > 0 && !a.ph) {
      armTo(c, 34, sy, 54, hy, open(w), 0);
      putAt(c, lid(w), 60, hy, 0, 1, 0.8);
    } else armTo(c, 34, sy, hx, hy, fist(w), 0);
    if (a.ph === 2) speed(c, a, hx, hy, 1);
    putAt(c, drum(w), 34, sy, 0);
  };
  one(r.arms[1], lo, 22, 31);
  one(r.arms[0], up, -18, -26);
  c.restore();
  putAt(c, cart(), x, y, j * 0.004);
  if (r.swT > 0) change(c, r, x, y - 60, t);
}

// ── よじ登り ──
function climbPose(c: C2D, k: LookCtx, r: Robo): void {
  const t = k.time;
  const mood = r.cl.slip > 0 ? 'scared' : moodOf(k, r);
  const x = cxOf(r);
  const y = r.y + 58;
  c.save();
  const sw = r.cl.sway;
  for (const i of [0, 1] as const) leg(c, x + (i ? 13 : -13), y + 22, x + (i ? 15 : -15) + sin(t * 2.2 + i) * 4 - sw * 10, y + 66 + sin(t * 3 + i * 2) * 3, i ? armOf(r) : r.leg, i ? -1 : 1, sin(t * 2 + i) * 0.2);
  c.translate(x, y);
  c.rotate(sw * -0.12 + mem.lean * 0.3);
  body(c, k, r, mood, sw > 0 ? 1 : -1);
  c.save();
  c.translate(0, -27);
  c.rotate(mem.head);
  drawHead(c, r, mood, 1, t);
  c.restore();
  c.restore();
  for (const i of [0, 1] as const) {
    const w = i ? armOf(r) : r.leg;
    const s = i ? 1 : -1;
    const off = r.cl.off[i];
    const hx = off ? x + s * 58 : holdX(r, i);
    const hy = off ? y - 6 + sin(t * 9) * 5 : handY(r, i);
    armTo(c, x + s * 36, y - 14, hx, hy, open(w), 0, s < 0);
    putAt(c, drum(w), x + s * 36, y - 14, 0);
  }
}

// ── 壊れたとき ──
function wreck(c: C2D, k: LookCtx, r: Robo, x: number, y: number): void {
  const d = k.s.dead!;
  const t = d.t + k.v.a;
  const fall = d.why === 'fall' || d.why === 'lava';
  const at = (vx: number, vy: number, x0: number, y0: number, spr2: Spr, vr: number): void => {
    putAt(c, spr2, x + x0 + vx * t, y + y0 + vy * t + 0.16 * t * t * (fall ? 0.7 : 1), vr * t);
  };
  if (fall && t < 6) {
    c.save();
    walkPose(c, k, r, x, y + t * 5);
    c.restore();
    return;
  }
  at(-4.2, -6, -20, -20, geta(footOwner(r, 0)), -0.14);
  at(4.6, -5.4, 20, -20, geta(r.mode === 'walk' ? r.leg : footOwner(r, 1)), 0.17);
  at(-6, -8, -40, -60, fist(r.mode === 'step' ? r.leg : armOf(r)), -0.2);
  at(6.4, -7.4, 40, -60, fist(armOf(r)), 0.21);
  at(0.5, -4, 0, -60, torso(), 0.03);
  at(-1.4, -9.6, 0, -90, head(), -0.09);
  // 2人は日傘で脱出
  for (const i of [0, 1] as const) {
    const s = i ? 1 : -1;
    const q = Math.min(1, t / 16);
    const px = x + s * (14 + 46 * smooth(q)) + sin(t * 0.12 + i) * 8;
    const py = y - 66 - 92 * smooth(q) + Math.max(0, t - 18) * 1.1;
    if (t > 8) {
      const o = outBack((t - 8) / 9);
      c.strokeStyle = PAL.woodD;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(px, py - 6);
      c.lineTo(px, py - 34 * o);
      c.stroke();
      putAt(c, kasa(i), px, py - 34 * o, sin(t * 0.1 + i) * 0.12, o);
    }
    drawFace(c, i, px, py, 13, i ? 'dizzy' : 'scared');
  }
}
const kasa = (w: 0 | 1): Spr => spr('nk傘' + w, -30, -18, 30, 8, () => {
  const c = COL[w];
  const p = new Path2D();
  p.moveTo(-25, 4);
  p.quadraticCurveTo(-14, -14, 0, -14);
  p.quadraticCurveTo(14, -14, 25, 4);
  for (let i = 0; i < 5; i++) p.quadraticCurveTo(20 - i * 10, -1, 15 - i * 10, 4);
  p.closePath();
  face(p, c.m, c.d, c.l, 2.2, 1.2);
  for (const x of [-12, 0, 12]) wire([0, -14, x, 2], fade(PAL.paperL, 0.8), 1.4);
}, { edge: 3 });

export { fist as roboFist, geta as roboGeta, mix, rope, flat };
