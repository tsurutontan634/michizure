// 縁日「二人羽織」の画面と音。顔の人は卓の全部が見え、手の人は羽織の中のまっ暗やみ。
import { registerSfx } from '../../audio/index.ts';
import { PAL, bake, fade, hash, whenLost } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { keycap, panel, progress, stamp, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import { clone } from '../../core/state.ts';
import { VIEW_H, VIEW_W } from '../../core/types.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { banner, cue, drawPops, fair, hero, hudScore, hudTime, player, pop, snd } from '../kit.ts';
import { BOWL, COOL, MARKS, PTS, ROUND, SLURP, SOUP, sx, sy } from './core.ts';
import type { State } from './core.ts';
import { TAU, arm, bigFace, bowl, cos, cut, fillOval, food, hand, haori, oval, sin, sleeve, steam, strands } from './draw.ts';
import type { C2D, EyeKind, MouthKind } from './draw.ts';

/** いま顔をやっている人。onFx で画面を分けるのに使う */
let faceNow: 0 | 1 = 0;
/** この画面が、手の人(まっ暗)の画面か */
const dark = (v: View, s: State): boolean => v.me >= 0 && v.me !== s.face;
const FEEL = ['', 'もちっ', 'ぶにっ', 'つるん', 'ぬるっ', '空気', '汁', 'するん…', 'いだだだ!', '熱っ!', 'ぴーん'];

// ───────── 顔の人の画面 ─────────
interface Pose {
  hx: number;
  hy: number;
  mx: number;
  my: number;
}
const poseOf = (s: State, p: State, a: number): Pose => ({
  hx: sx(lerp(p.h.x, s.h.x, a)),
  hy: sy(lerp(p.h.y, s.h.y, a)),
  mx: sx(lerp(p.m.x, s.m.x, a)),
  my: sy(lerp(p.m.y, s.m.y, a)),
});
/** 箸先から見た、手の場所 */
const gripOf = (x: number, y: number): [number, number] => {
  const k = smooth((y - 200) / 220);
  return [x + lerp(96, 104, k), y + lerp(44, -58, k)];
};

function table(c: C2D): void {
  c.fillStyle = PAL.paperL;
  c.fillRect(0, 476, VIEW_W, 6);
  c.fillStyle = PAL.wood;
  c.fillRect(0, 480, VIEW_W, 60);
  c.fillStyle = PAL.woodL;
  c.fillRect(0, 480, VIEW_W, 9);
  c.fillStyle = fade(PAL.woodD, 0.5);
  for (let i = 0; i < 12; i++) c.fillRect(hash(i, 1) * 900, 496 + hash(i, 2) * 40, 60 + hash(i, 3) * 90, 2.5);
}

function scene(v: View, s: State, p: State, a: number): void {
  const c = v.c;
  const t = v.time;
  const q = poseOf(s, p, a);
  const { m, h } = s;
  const who = s.face;
  const other = (1 - who) as 0 | 1;
  const soup = s.at >= s.order.length;
    const tilt = lerp(p.soup.tilt, s.soup.tilt, a);
  const done = s.ph === 'done';
  const clear = done && !!s.sum[s.sum.length - 1]?.[1];
  const over = done && !clear;
  const lift = smooth(lerp(p.soup.lift, s.soup.lift, a)) * (clear ? 1 - smooth(s.t / 22) : 1);

  fair(v, 0, 0.36);
  // 卓を照らす灯り
  const g = c.createRadialGradient(480, 230, 40, 480, 230, 470);
  g.addColorStop(0, fade(clear ? PAL.goldL : PAL.glow, 0.5));
  g.addColorStop(1, fade(PAL.glow, 0));
  c.fillStyle = g;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  if (clear) {
    c.fillStyle = fade(PAL.goldL, 0.5);
    for (let i = 0; i < 18; i++) {
      const r = (i / 18) * TAU + t * 0.3;
      c.beginPath();
      c.moveTo(480, 200);
      c.arc(480, 200, 640, r, r + 0.17);
      c.fill();
    }
  }

  // 羽織。中の相方がもぞもぞ動く
  const breathe = sin(t * 2.4) * 2;
  const lean = (q.mx - 480) * 0.35;
  haori(c, v.px, 480 + lean, 236 + breathe);
  // えり首から、手の人の頭の飾りがのぞく
  c.save();
  c.translate(480 + lean + 150, 262 + breathe + sin(t * 9) * clamp((Math.abs(h.vx) + Math.abs(h.vy)) * 30, 0, 4));
  c.rotate(0.35 + h.vx * 1.5);
  if (other) {
    cut(c, (k) => (k.moveTo(-11, 6), k.bezierCurveTo(-16, -22, -32, -42, -10, -50), k.bezierCurveTo(12, -58, 30, -42, 16, -22), k.lineTo(11, 6), k.closePath()), PAL.ink, '#160d1a', 4, 3);
    c.fillStyle = PAL.gold;
    c.fillRect(-13, -9, 26, 10);
  } else for (const r of [-0.4, 0.25]) c.save(), c.rotate(r + sin(t * 5 + r) * 0.1), cut(c, (k) => (k.moveTo(-9, 4), k.quadraticCurveTo(-20, -30, -4, -58), k.lineTo(6, -46), k.lineTo(18, -54), k.quadraticCurveTo(14, -20, 9, 4), k.closePath()), PAL.paper, PAL.paperD, 4, 3), c.restore();
  c.restore();
  table(c);
  v.parts.draw(c, 'back');

  // 顔
  const holding = h.hold >= 0;
  let mo: MouthKind = 'closed';
  let ey: EyeKind = 'look';
  let cheek = 0;
  let red = 0;
  if (s.sl.on) (mo = 'slurp'), (cheek = 0.15 + 0.12 * sin(t * 30)), (ey = 'look');
  else if (h.stun > 8 && !soup) (mo = 'bite'), (ey = 'shock');
  else if (m.hot > 0) (mo = 'hot'), (ey = m.hot > 30 ? 'shock' : 'cry'), (red = clamp(m.hot / 20, 0, 1));
  else if (m.spit > 0) (mo = 'spit'), (ey = 'shut');
  else if (m.chew > 0) (mo = 'chew'), (ey = 'happy'), (cheek = 0.35 + 0.15 * sin(t * 22));
  else if (m.open) mo = 'open';
  else if (m.blow) (mo = 'blow'), (cheek = 0.3 + 0.1 * sin(t * 30));
  if (m.shut > 0) (ey = 'shut'), (red = 0.4);
  if (soup && s.soup.thr > 1) (cheek = clamp(s.soup.thr / 100, 0, 1)), (ey = s.soup.thr > 72 ? 'shock' : ey), (red = Math.max(red, clamp((s.soup.thr - 60) / 50, 0, 0.8))), m.open && (mo = 'gulp');
  if (clear) (mo = 'joy'), (ey = s.t % 60 < 40 ? 'star' : 'happy'), (cheek = 0);
  if (over) (mo = 'sad'), (ey = 'cry');
  const target = holding ? [q.hx, q.hy] : s.items[s.order[Math.min(s.at, 5)]] ? [sx(s.items[s.order[Math.min(s.at, 5)]].x), 440] : [480, 440];
  const shakeA = m.shake > 0 ? sin(m.shake * 0.95) : 0;
  const mx = q.mx + shakeA * 40 + (m.hot > 30 ? sin(t * 70) * 5 : 0);
  const my = q.my + (s.sl.on ? sin(t * 24) * 3 : 0) - (clear ? Math.abs(sin(t * 6)) * 14 : 0) + (over ? 14 : 0);
  c.save();
  c.translate(mx, my);
  c.scale(1 - 0.05 * Math.abs(shakeA), 1);
  bigFace(c, { who, mouth: mo, eye: ey, look: [(target[0] - mx) / 190, (target[1] - my + 74) / 200], red, cheek, on: s.on, t, tilt: shakeA * 0.22 + (over ? 0.12 : 0) + (m.chew > 0 ? sin(t * 12) * 0.03 : 0) });
  if (m.blow) breath(c, q.hx - mx, q.hy + 22 - my, t);
  c.restore();

  // 丼
  const by = lerp(452, my + 66 - tilt * 34, lift);
  const bx = lerp(480, q.hx, lift);
  const grip = (): void => {
    if (!soup || s.soup.left <= 0) return;
    // 両手で抱える
    const w = 176;
    for (const f of [-1, 1]) {
      const x0 = 480 + lean + f * 205;
      const x1 = bx + f * w;
      const y1 = lerp(500, by + 34, lift);
      sleeve(c, x0, 356, lerp(x0, x1, 0.45) + f * 24, lerp(356, y1, 0.5) + 26);
      arm(c, lerp(x0, x1, 0.45) + f * 24, lerp(356, y1, 0.5) + 28, x1 + f * 34, y1 + 22, x1, y1, 38, other ? PAL.zure : PAL.michi, other ? PAL.zureD : PAL.michiD);
      cut(c, oval(x1, y1, 30, 27), other ? PAL.zure : PAL.michi, other ? PAL.zureD : PAL.michiD, 5, 5);
    }
  };
  c.save();
  c.translate(bx, by);
  c.scale(1, 1);
  if (done && clear) {
    c.translate(0, 8);
    bowl(c, 0, 0, null);
  } else {
    bowl(c, tilt * 0.95, soup ? s.soup.left / SOUP : 1, () => {
      c.save();
      c.translate(-bx, -by);
      for (const it of [...s.items].sort((x, y) => y.y - x.y)) {
        if (!it.on || (it.k && s.order.indexOf(it.k) < s.at) || (!it.k && s.order.indexOf(0, s.at) < 0)) continue;
        const want = !soup && s.order[s.at] === it.k && !holding;
        c.save();
        c.translate(sx(it.x), sy(it.y) + sin(t * 2 + it.k) * 2);
        if (want) {
          // 次に食べる物
          c.strokeStyle = fade(PAL.goldL, 0.95);
          c.lineWidth = 5;
          c.setLineDash([13, 9]);
          c.lineDashOffset = -t * 40;
          c.beginPath();
          c.ellipse(0, 2, 49 + 3 * sin(t * 8), 36 + 2 * sin(t * 8), 0, 0, TAU);
          c.stroke();
          c.setLineDash([]);
        }
        c.scale(1, 0.8);
        food(c, it.k, it.k ? 31 : 35);
        c.restore();
      }
      c.restore();
    });
  }
  c.restore();
  if (!clear) steam(c, bx, by - 14, 130, 0.42 * (1 - lift * 0.6), t, 5, 90);
  if (soup && m.open && tilt > 0.05 && Math.abs(h.x - m.x) >= 0.9) pour(c, bx, by, my, t);

  // 落ちる具
  if (s.fall) {
    c.save();
    c.translate(sx(s.fall.x), sy(s.fall.y));
    c.rotate(s.fall.vy * 9);
    s.fall.k ? food(c, s.fall.k, 32) : strands(c, 6, 40, 70, 0, t);
    c.restore();
  }

  // 手
  if (soup && s.soup.left > 0) grip();
  else if (!clear) {
    const red2 = h.stun > 0 ? 0.6 + 0.3 * sin(t * 20) : 0;
    const buzz = h.stun > 8 ? sin(t * 80) * 4 : 0;
    const tx = (h.stun > 8 ? mx : q.hx) + buzz;
    const ty = h.stun > 8 ? my + 6 : q.hy;
    const [gx, gy] = h.stun > 8 ? [tx + 26, ty + 8] : gripOf(tx, ty);
    // 具。箸先からぶら下がる
    const th = lerp(p.h.th, h.th, a);
    const x0 = 480 + lean + 218;
    const y0 = 332 + breathe;
    const dl = Math.max(1, Math.hypot(gx - x0, gy - y0));
    const sl = Math.min(118, dl * 0.72);
    const cx = x0 + ((gx - x0) / dl) * sl + 26;
    const cy = y0 + ((gy - y0) / dl) * sl + 34;
    sleeve(c, x0, y0, cx, cy);
    arm(c, cx, cy, lerp(cx, gx, 0.5) + 16, lerp(cy, gy, 0.5) + 26, gx + 12, gy + 6, 40, other ? PAL.zure : PAL.michi, other ? PAL.zureD : PAL.michiD);
    if (holding) {
      const k = s.items[h.hold].k;
      const hot = clamp((h.temp - COOL) / 60, 0, 1);
      c.save();
      c.translate(tx, ty);
      if (hot > 0) {
        c.fillStyle = fade(PAL.redL, 0.34 * hot + 0.08 * sin(t * 14));
        c.beginPath();
        c.arc(0, 14, 58, 0, TAU);
        c.fill();
      }
      c.rotate(-th);
      if (s.sl.on) {
        // すすられて、口へ吸いこまれる麺
        c.rotate(th);
        noodleTo(c, mx - tx, my - ty, 1 - s.sl.k / SLURP, t);
      } else if (k === 0) strands(c, 8, 52, 104, th * 60, t);
      else {
        c.translate(0, 16);
        food(c, k, 36);
      }
      c.restore();
      if (!s.sl.on) {
        steam(c, tx, ty - 10, 70, 0.75 * hot, t * 1.6, 4, 28);
        heat(c, tx - 66, ty + 6, h.temp, t);
      }
    }
    hand(c, other, gx, gy, tx, ty, h.shut ? 0 : 1, red2);
    if (h.tick > 44) for (let i = 0; i < 3; i++) text(c, 'こちょ', gx - 90 + i * 40, gy - 44 - ((60 - h.tick) * 3 + i * 14), { size: 20, font: 'head', color: PAL.goldL, stroke: PAL.ink, strokeW: 5, align: 'center' });
  }
  if (m.hot > 0) {
    c.save();
    c.translate(mx, my);
    soup ? spew(c, m.hot, t) : fire(c, m.hot, t);
    c.restore();
  }
  if (clear) {
    // 両手で万歳
    const u = smooth((s.t - 14) / 14);
    for (const f of [-1, 1]) {
      const x1 = 480 + lean + f * (250 + 16 * sin(t * 9));
      const y1 = lerp(420, 176, u) - Math.abs(sin(t * 6)) * 18;
      const x0 = 480 + lean + f * 214;
      sleeve(c, x0, 336, x0 + f * 34, lerp(400, 270, u));
      arm(c, x0 + f * 34, lerp(400, 266, u), x0 + f * 60, lerp(420, 232, u), x1, y1, 40, other ? PAL.zure : PAL.michi, other ? PAL.zureD : PAL.michiD);
      cut(c, oval(x1, y1 - 4, 31, 29), other ? PAL.zure : PAL.michi, other ? PAL.zureD : PAL.michiD, 5, 5);
    }
  }
  if (over) {
    // 残ったどんぶりを前に、力つきる
    c.fillStyle = fade(PAL.night, 0.35);
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  v.parts.draw(c, 'front');
}
function heat(c: C2D, x: number, y: number, temp: number, t: number): void {
  const ok = temp <= COOL;
  const k = clamp(temp / 100, 0, 1);
  fillOval(c, PAL.paperL, x, y, 23, 23);
  fillOval(c, PAL.ink, x, y, 20, 20);
  c.lineCap = 'butt';
  c.lineWidth = 7;
  c.strokeStyle = ok ? PAL.leafL : PAL.redL;
  c.beginPath();
  c.arc(x, y, 15.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.03, k));
  c.stroke();
  const z = ok ? 1 + 0.12 * sin(t * 12) : 1;
  text(c, ok ? '良' : '熱', x, y + 1, { size: 17 * z, font: 'head', align: 'center', base: 'middle', color: ok ? PAL.leafL : PAL.redL });
}
function noodleTo(c: C2D, dx: number, dy: number, k: number, t: number): void {
  c.lineCap = 'round';
  for (const [lw, col] of [[13, PAL.paperL], [7.5, '#d99a35'], [4.6, '#ffd978']] as const) {
    c.lineWidth = lw;
    c.strokeStyle = col;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const o = (i - 2.5) * 6;
      c.moveTo(dx + o * 0.5, dy);
      c.bezierCurveTo(dx + o + 12 * sin(t * 30 + i), dy + 40 + 46 * k, o + 10 * sin(t * 26 + i), 30 + 50 * k, o, 4);
      if (k > 0.05) (c.moveTo(o, 0), c.lineTo(o * 1.3 + 8 * sin(t * 24 + i), 92 * k));
    }
    c.stroke();
  }
}
/** 口から火 */
function fire(c: C2D, k: number, t: number): void {
  const z = clamp(k / 14, 0, 1);
  for (const [w, col] of [[1, PAL.red], [0.72, PAL.orange], [0.42, PAL.goldL]] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-26 * w, 4);
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const r = (i & 1 ? 1 : 0.66) * (196 + 34 * sin(t * 26 + i * 2)) * w * z;
      const q = lerp(2.5, 0.64, u);
      c.lineTo(cos(q) * r * 1.1, 6 + sin(q) * r);
    }
    c.lineTo(26 * w, 4);
    c.closePath();
    c.fill();
  }
  // 耳から湯気
  for (const f of [-1, 1]) for (let i = 0; i < 3; i++) {
    const u = (t * 2.4 + i / 3) % 1;
    fillOval(c, fade(PAL.white, 0.85 * (1 - u)), f * (132 + u * 90), -66 - u * 26, 13 + u * 18, 11 + u * 15);
  }
}
/** のみすぎて噴く */
function spew(c: C2D, k: number, t: number): void {
  const z = clamp((k - 14) / 40, 0, 1);
  c.lineCap = 'round';
  for (const [w, col] of [[30, PAL.paperL], [22, '#c26a1e'], [15, '#f0a24a']] as const) {
    c.strokeStyle = col;
    c.lineWidth = w * (0.5 + 0.5 * z);
    c.beginPath();
    for (const q of [-1, -0.45, 0.45, 1]) {
      c.moveTo(q * 14, 6);
      c.quadraticCurveTo(q * 130, -170 * z + 10 * sin(t * 30 + q * 5), q * 250, (90 + 60 * Math.abs(q)) * z);
    }
    c.stroke();
  }
}
function breath(c: C2D, dx: number, dy: number, t: number): void {
  const l = Math.hypot(dx, dy) || 1;
  const n = Math.min(l, 170);
  c.lineCap = 'round';
  c.lineWidth = 7;
  for (let i = 0; i < 9; i++) {
    const k = (t * 2.2 + i / 9) % 1;
    const o = (((i * 4) % 9) - 4) * 8 * k;
    const x = (dx / l) * n * k - (dy / l) * o;
    const y = (dy / l) * n * k + (dx / l) * o;
    c.strokeStyle = fade(PAL.white, 0.9 * (1 - k));
    c.beginPath();
    c.arc(x, y, 8 + 11 * k, 0.4 + i, 3.6 + i);
    c.stroke();
  }
}
function pour(c: C2D, x: number, y: number, my: number, t: number): void {
  c.lineCap = 'round';
  c.lineWidth = 26;
  c.strokeStyle = '#e8963a';
  c.beginPath();
  c.moveTo(x, y - 20);
  c.quadraticCurveTo(x + sin(t * 20) * 6, my + 60, x + sin(t * 14) * 10, 480);
  c.stroke();
}

/** 顔の人だけに見える物: まぶたの具、とじた目 */
function lids(v: View, s: State): void {
  const c = v.c;
  for (const o of s.on) {
    if (o.w !== 3 && o.w !== 4) continue;
    const left = o.w === 3;
    c.save();
    const g = c.createLinearGradient(left ? 0 : VIEW_W, 0, left ? 520 : 440, 0);
    g.addColorStop(0, fade(PAL.nightX, 0.96));
    g.addColorStop(0.86, fade(PAL.nightX, 0.9));
    g.addColorStop(1, fade(PAL.nightX, 0));
    c.fillStyle = g;
    c.fillRect(left ? 0 : 440, 0, 520, VIEW_H);
    c.translate(left ? 196 : 764, 286);
    c.rotate(sin(v.time * 1.7) * 0.08 + (left ? -0.2 : 0.2));
    if (o.k === 0) {
      c.scale(3, 3);
      c.translate(0, -60);
      strands(c, 9, 110, 150, 10 * sin(v.time * 3), v.time);
    } else food(c, o.k, 196);
    c.restore();
  }
  if (s.m.shut > 0) {
    const k = smooth(Math.min(1, s.m.shut / 5, (21 - s.m.shut) / 3));
    c.fillStyle = s.face ? PAL.zureD : PAL.michiD;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(960, 0);
    c.lineTo(960, 270 * k);
    c.quadraticCurveTo(480, 330 * k, 0, 270 * k);
    c.fill();
    c.beginPath();
    c.moveTo(0, 540);
    c.lineTo(960, 540);
    c.lineTo(960, 540 - 272 * k);
    c.quadraticCurveTo(480, 540 - 212 * k, 0, 540 - 272 * k);
    c.fill();
  }
}

// ───────── 手の人の画面: 羽織の中 ─────────
let cave: HTMLCanvasElement | null = null;
whenLost(() => (cave = null));
let cavePx = 0;
function inside(v: View, s: State, p: State, a: number): void {
  const c = v.c;
  const t = v.time;
  const me = (1 - s.face) as 0 | 1;
  if (!cave || cavePx !== v.px) {
    cavePx = v.px;
    cave = bake(960, 540, v.px, (k) => {
      k.fillStyle = '#120d22';
      k.fillRect(0, 0, 960, 540);
      // 布のひだ
      for (let i = 0; i < 9; i++) {
        const x = i * 124 - 20;
        k.fillStyle = i & 1 ? '#1b1531' : '#181230';
        k.beginPath();
        k.moveTo(480 + (x - 480) * 0.32, -10);
        k.quadraticCurveTo(x - 30, 260, x - 40, 560);
        k.lineTo(x + 34, 560);
        k.quadraticCurveTo(x + 30, 260, 480 + (x + 40 - 480) * 0.32, -10);
        k.fill();
      }
      k.strokeStyle = '#2c2450';
      k.lineWidth = 3;
      k.setLineDash([14, 10]);
      for (const x of [140, 820]) {
        k.beginPath();
        k.moveTo(480 + (x - 480) * 0.35, 0);
        k.quadraticCurveTo(x, 250, x, 540);
        k.stroke();
      }
    });
  }
  c.drawImage(cave, 0, 0, 960, 540);
  const q = poseOf(s, p, a);
  const { h } = s;
  const soup = s.at >= s.order.length;
  // 丼が近いと、下から湯気の明かりがにじむ
  const d = Math.hypot(h.x - BOWL.x, (h.y - BOWL.y) * 1.1);
  const warm = clamp(1 - (d - 1.4) / 3.6, 0, 1) * (0.86 + 0.14 * sin(t * 3)) + (soup ? 0.3 : 0);
  const g = c.createRadialGradient(480, 600, 40, 480, 600, 430);
  g.addColorStop(0, fade('#ff9a4a', 0.1 + 0.55 * clamp(warm, 0, 1)));
  g.addColorStop(1, fade('#ff9a4a', 0));
  c.fillStyle = g;
  c.fillRect(0, 100, 960, 440);
  if (warm > 0.2) steam(c, 480, 520, 200, 0.16 * warm, t, 6, 190);
  // 暗やみに光る、自分の目
  const blink = t % 3.4 < 0.12 || s.wordT > 40;
  const pain = h.stun > 0;
  for (const f of [-1, 1]) {
    const x = 480 + f * 62;
    const y = 118 + sin(t * 2) * 3;
    if (pain || blink) {
      c.strokeStyle = PAL.paperL;
      c.lineCap = 'round';
      c.lineWidth = 9;
      c.beginPath();
      if (pain) (c.moveTo(x - f * 26, y - 20), c.lineTo(x + f * 18, y), c.lineTo(x - f * 26, y + 20));
      else (c.moveTo(x - 30, y), c.lineTo(x + 30, y));
      c.stroke();
      if (pain) fillOval(c, PAL.waterL, x + f * 40, y + 26 + ((t * 60) % 26), 7, 10);
    } else {
      fillOval(c, PAL.paperL, x, y, 35, 40);
      const lx = clamp((q.hx - x) / 260, -1, 1) * 15;
      const ly = clamp((q.hy - y) / 260, -1, 1) * 18;
      fillOval(c, PAL.ink, x + lx, y + ly, 16, 18);
      fillOval(c, PAL.white, x + lx - 5, y + ly - 7, 5, 6);
      if (me) {
        c.fillStyle = '#120d22';
        c.fillRect(x - 40, y - 44, 80, 26);
      }
    }
  }
  // 手の輪郭
  const col = me ? PAL.zureL : PAL.michiL;
  const shake = pain ? sin(t * 80) * 6 : 0;
  const line = (f: () => void, w = 5): void => {
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = fade(col, 0.22);
    c.lineWidth = w + 11;
    f();
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = w;
    f();
    c.stroke();
  };
  if (soup) {
    const y = lerp(470, 250, smooth(s.soup.lift));
    for (const f of [-1, 1]) {
      const x = q.hx + f * 180;
      line(() => (c.beginPath(), c.arc(x, y, 34, 0, TAU)));
      line(() => (c.beginPath(), c.moveTo(x + f * 30, y + 16), c.quadraticCurveTo(x + f * 90, y + 60, 480 + f * 330, 560)));
    }
    c.save();
    c.translate(q.hx, y);
    c.rotate(0);
    c.globalAlpha = 0.35 + 0.2 * sin(t * 4);
    line(() => (c.beginPath(), c.ellipse(0, -16, 150, 34 * (1 - s.soup.tilt * 0.8), 0, 0, Math.PI), c.quadraticCurveTo(-120, 90, 0, 92), c.quadraticCurveTo(120, 90, 150, -16)), 4);
    c.restore();
  } else {
    const tx = q.hx + shake;
    const ty = q.hy;
    const [gx, gy] = gripOf(tx, ty);
    c.fillStyle = fade(col, 0.16);
    c.beginPath();
    c.arc(gx, gy, 36, 0, TAU);
    c.fill();
    line(() => (c.beginPath(), c.arc(gx, gy, 36, 0, TAU)));
    line(() => (c.beginPath(), c.moveTo(gx + 32, gy - 16), c.quadraticCurveTo(gx + 130, gy + 10, 900, 420)));
    line(() => (c.beginPath(), c.moveTo(gx + 26, gy + 26), c.quadraticCurveTo(gx + 90, gy + 70, 850, 520)));
    const o = h.shut ? 2 : 15;
    line(() => (c.beginPath(), c.moveTo(gx - 6, gy - 8), c.lineTo(tx, ty - o), c.moveTo(gx - 6, gy + 8), c.lineTo(tx, ty + o)), 4);
    for (let i = 0; i < 3; i++) line(() => (c.beginPath(), c.arc(gx - 22, gy - 16 + i * 16, 9, 1.4, 4.9)), 3.5);
    if (h.hold >= 0 && !s.sl.on) {
      // 何かをつまんでいる重み。形は分からない
      c.globalAlpha = 0.6 + 0.3 * sin(t * 6);
      text(c, '?', tx - 4, ty + 34 + Math.abs(h.th) * 20, { size: 40, font: 'head', align: 'center', base: 'middle', color: h.temp > COOL ? PAL.redL : PAL.goldL });
      c.globalAlpha = 1;
    }
  }
  // 手ざわりの言葉
  if (s.wordT > 0 && s.word) {
    const k = clamp((50 - s.wordT) / 6, 0, 1);
    const hot = s.word >= 8;
    text(c, FEEL[s.word], clamp(q.hx - 30, 170, 790), clamp(q.hy - 86, 285, 470), {
      size: (s.word === 5 || s.word === 6 ? 42 : 66) * (0.6 + 0.4 * k + 0.05 * sin(t * 30)), font: 'head', align: 'center', base: 'middle',
      color: hot ? PAL.redL : s.word === 5 ? PAL.stoneL : PAL.goldL, stroke: PAL.nightX, strokeW: 10, alpha: clamp(s.wordT / 10, 0, 1),
    });
  }
  // 顔の人からの合図
  if (s.emT > 0 && s.em) {
    const k = smooth(Math.min(1, s.emT / 8));
    c.save();
    c.globalAlpha = k;
    c.translate(480, 300);
    if (s.em <= 4) {
      c.rotate([Math.PI, 0, -Math.PI / 2, Math.PI / 2][s.em - 1]);
      c.translate(60 + 14 * sin(t * 14), 0);
      cut(c, (r) => (r.moveTo(-90, -34), r.lineTo(10, -34), r.lineTo(10, -78), r.lineTo(104, 0), r.lineTo(10, 78), r.lineTo(10, 34), r.lineTo(-90, 34), r.closePath()), s.face ? PAL.zure : PAL.michi, s.face ? PAL.zureD : PAL.michiD, 7, 8);
    } else text(c, 'そこ!', 0, 0, { size: 110, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: s.face ? PAL.zureD : PAL.michiD, strokeW: 18 });
    c.restore();
  }
}

// ───────── 表示 ─────────
function orders(v: View, s: State, blind: boolean): void {
  const c = v.c;
  const x = 838;
  panel(c, x, 74, 106, 176, { kind: 'paper', r: 12 });
  text(c, 'つぎ', x + 53, 92, { size: 15, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  for (let i = 0; i < 3; i++) {
    const k = s.at + i;
    const y = [134, 190, 226][i];
    const r = [27, 16, 14][i];
    c.save();
    c.translate(x + (i ? 53 : 53), y);
    c.globalAlpha = i ? 0.75 : 1;
    if (blind) text(c, '?', 0, 0, { size: r * 1.7, font: 'head', align: 'center', base: 'middle', color: PAL.paperX });
    else if (k < s.order.length) food(c, s.order[k], r);
    else if (k === s.order.length) {
      c.scale(r / 150, r / 150);
      c.translate(0, -40);
      bowl(c, 0, 1, null);
    }
    c.restore();
  }
  c.globalAlpha = 1;
}
const KEYS: Record<'face' | 'hand' | 'soup', [string, string][]> = {
  face: [['A', '口をあける'], ['B', 'ふーふー'], ['C', '首を振る'], ['1', '〜4 矢印の合図']],
  hand: [['B', 'つまむ'], ['C', 'こちょこちょ']],
  soup: [['A', '丼を持つ'], ['↑', 'かたむける']],
};
function legend(v: View, s: State): void {
  const me = player(v);
  if (me < 0) return;
  const c = v.c;
  const soup = s.at >= s.order.length;
  const isFace = me === s.face;
  const list = KEYS[isFace ? 'face' : soup ? 'soup' : 'hand'];
  const on = isFace ? [s.m.open, s.m.blow, s.m.shake > 0] : soup ? [s.soup.lift > 0.1, s.soup.tilt > 0.05] : [s.h.shut, s.h.tick > 44];
  const h = 14 + list.length * 32;
  panel(c, 14, 530 - h, 186, h, { kind: 'dark', r: 12 });
  list.forEach(([k, name], i) => {
    const y = 530 - h + 23 + i * 32;
    const w = keycap(c, keyOf(k), 26, y, { size: 25, hot: !!on[i], press: on[i] ? 1 : 0 });
    text(c, name, 34 + w, y + 1, { size: 17, font: 'head', base: 'middle', color: on[i] ? PAL.goldL : PAL.paperL, max: 158 - w });
  });
}
/** のど袋 */
function throat(v: View, s: State): void {
  const c = v.c;
  const k = clamp(s.soup.thr / 100, 0, 1.1);
  const x = 716;
  const y = 150;
  const r = 38 + 22 * k;
  const hot = k > 0.7;
  c.save();
  c.translate(x + (hot ? sin(v.time * 60) * 3 : 0), y);
  cut(c, (q) => (q.moveTo(-13, -r - 18), q.lineTo(13, -r - 18), q.lineTo(15, -r + 8), q.arc(0, 0, r, -1.2, Math.PI + 1.2), q.closePath()), PAL.pink, '#c95f78', 5, 5);
  c.save();
  c.beginPath();
  c.arc(0, 0, r - 7, 0, TAU);
  c.clip();
  c.fillStyle = hot ? PAL.red : '#e8963a';
  c.beginPath();
  const top = r - 7 - 2 * (r - 7) * Math.min(1, k);
  c.moveTo(-r, r);
  for (let i = 0; i <= 12; i++) c.lineTo(-r + (i / 12) * 2 * r, top + sin(v.time * 9 + i) * 3);
  c.lineTo(r, r);
  c.fill();
  c.restore();
  text(c, hot ? 'とめて!' : 'のど袋', 0, r + 22, { size: hot ? 28 : 18, font: 'head', align: 'center', base: 'middle', color: hot ? PAL.redL : PAL.paperL, stroke: PAL.ink, strokeW: 5 });
  c.restore();
  panel(c, 666, 250, 100, 30, { kind: 'dark', r: 8 });
  progress(c, 676, 260, 80, 10, clamp(s.soup.left / SOUP, 0, 1), PAL.orange);
}
function hints(v: View, s: State): void {
  const soup = s.at >= s.order.length;
  const { h, m } = s;
  const f = s.face;
  const hd = (1 - f) as 0 | 1;
  if (v.me < 0 || v.me === f) {
    const x = clamp(sx(m.x), 380, 560) + 168;
    const y = sy(m.y) - 4;
    const near = h.hold >= 0 && Math.hypot(h.x - m.x, h.y - m.y) < 2.5;
    if (m.hot > 0 || m.chew > 0 || s.sl.on || m.shake > 0) {
      if (s.sl.on) cue(v, f, 'すすれ!', x, y, 'A', true);
    } else if (soup) !m.open && s.soup.lift > 0.3 && cue(v, f, 'あーん', x, y, 'A');
    else if (near && h.temp > COOL) !m.blow && cue(v, f, 'さませ', x, y, 'B');
    else if (near) !m.open && cue(v, f, 'あーん', x, y, 'A');
    else if (s.on.some((o) => o.w === 3 || o.w === 4)) cue(v, f, '首を振れ!', 440, 300, 'C');
  }
  if (player(v) === hd) {
    if (soup) s.soup.lift < 1 ? cue(v, hd, '丼を持ち上げろ', 430, 214, 'A') : cue(v, hd, '声を聞いて かたむけろ', 410, 214, '↑');
    else if (s.sl.on) cue(v, hd, '動くな!', 480, 214, '');
    else if (s.b === 0 ? s.t < 260 : s.t < 200) cue(v, hd, '相方の声だけが たより', 480, 214, '');
    else if (h.hold >= 0 && !s.sl.on && s.at === 0) cue(v, hd, 'つまんだまま 口まで', 420, 214, 'B');
  }
}

// ───────── 早回し ─────────
let tape: State[] = [];
let tapeAt = -1;
let cutAt = -1;
function record(s: State): void {
  const i = Math.floor(s.f / 6);
  if (i < tapeAt - 20) {
    tape = [];
    cutAt = -1;
  }
  if (i === tapeAt && tape.length) return;
  tapeAt = i;
  tape.push(clone(s));
}
const mess = (s: State): number => ['stain', 'hot', 'bite', 'choke', 'snap', 'drop', 'wrong'].reduce((n, k) => n + s.st[k][0] + s.st[k][1], 0);
/** いちばんひどかった24秒を選ぶ */
function pickCut(): number {
  const n = 240;
  let best = Math.max(0, tape.length - n);
  let top = -1;
  for (let i = 0; i + 30 < tape.length; i += 8) {
    const e = tape[Math.min(tape.length - 1, i + n - 20)];
    if (e.b !== tape[i].b) continue;
    const m = mess(e) - mess(tape[i]);
    if (m > top) {
      top = m;
      best = i;
    }
  }
  return best;
}
function replay(v: View, s: State): void {
  const c = v.c;
  if (cutAt < 0 && tape.length) cutAt = pickCut();
  const at = cutAt + (Math.max(0, s.t - 24 + v.a) * 4) / 6;
  const i = Math.min(tape.length - 1, Math.floor(at));
  const s1 = tape[Math.min(tape.length - 1, i + 1)];
  if (!s1) {
    fair(v, 0, 0.4);
    return;
  }
  const s0 = tape[i].b === s1.b ? tape[i] : s1;
  c.save();
  c.translate(480, 282);
  c.rotate(-0.012);
  c.scale(0.86, 0.86);
  c.translate(-480, -270);
  c.fillStyle = PAL.paperL;
  c.fillRect(-14, -14, 988, 568);
  c.beginPath();
  c.rect(0, 0, 960, 540);
  c.clip();
  scene(v, s1, s0, at - i);
  c.restore();
}

export function draw(v: View, s: State, prev: State): void {
  const c = v.c;
  faceNow = s.face;
  const p = prev.ph === s.ph && prev.b === s.b ? prev : s;
  if (!v.demo && (s.ph === 'eat' || (s.ph === 'done' && s.t < 50))) record(s);
  if (s.ph === 'swap') {
    drawSwap(v, s);
    drawPops(v);
    return;
  }
  if (s.ph === 'replay') {
    c.fillStyle = PAL.nightX;
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    replay(v, s);
    c.save();
    c.translate(480, 34);
    c.rotate(-0.02);
    text(c, '本当は、こうでした', 0, 0, { size: 36, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.redD, strokeW: 9 });
    c.restore();
    if (Math.floor(v.time * 3) & 1) text(c, '▶▶ 4倍速', 940, 520, { size: 18, font: 'head', align: 'right', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 4 });
    return;
  }
  const blind = dark(v, s) && s.ph === 'eat';
  if (blind) {
    inside(v, s, p, v.a);
    v.parts.draw(c, 'front');
  } else {
    scene(v, s, p, v.a);
    if (s.ph === 'eat') lids(v, s);
  }
  if (s.ph === 'eat') {
    if (player(v) < 0) {
      // 1台で2人のときは、羽織の中を小窓にする
      panel(c, 10, 366, 276, 164, { kind: 'dark', r: 12 });
      c.save();
      c.beginPath();
      c.roundRect(18, 374, 260, 148, 8);
      c.clip();
      c.translate(18, 374);
      c.scale(260 / 960, 260 / 960);
      inside(v, s, p, v.a);
      c.restore();
      text(c, `${v.names[1 - s.face]}の見ている物`, 148, 356, { size: 14, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 4 });
    }
    if (s.at >= s.order.length && !blind) throat(v, s);
    hints(v, s);
    orders(v, s, blind);
    legend(v, s);
    hudTime(v, ROUND - s.t);
  } else tally(v, s);
  hudScore(v, s.score, MARKS, { unit: '点' });
  drawPops(v);
}
/** 1杯の終わり */
function tally(v: View, s: State): void {
  const c = v.c;
  const r = s.sum[s.sum.length - 1];
  if (!r) return;
  const t = s.t;
  if (r[1]) stamp(c, '完食', 130, 330, 130, { angle: -0.16, k: clamp((t - 8) / 14, 0, 1) });
  else if (t > 6) text(c, '時間切れ', 170, 190, { size: 50, font: 'head', align: 'center', base: 'middle', color: PAL.stoneL, stroke: PAL.ink, strokeW: 10 });
  const rows: [string, string][] = [[`${r[0]}口`, `+${r[0] * PTS.bite}`]];
  if (r[1]) rows.push(['スープ', `+${PTS.soup}`], [`残り${r[2]}秒`, `+${r[2] * PTS.sec}`]);
  if (r[3]) rows.push([`顔に${r[3]}つ`, `-${r[3] * PTS.stain}`]);
  rows.forEach(([a, b], i) => {
    const k = smooth(clamp((t - 22 - i * 12) / 10, 0, 1));
    if (k <= 0) return;
    const y = 120 + i * 46;
    c.globalAlpha = k;
    panel(c, 700 + (1 - k) * 60, y, 236, 40, { kind: 'dark', r: 10 });
    text(c, a, 716 + (1 - k) * 60, y + 21, { size: 19, font: 'head', base: 'middle', color: PAL.paperL });
    text(c, b, 922 + (1 - k) * 60, y + 21, { size: 23, font: 'head', align: 'right', base: 'middle', color: b[0] === '-' ? PAL.redL : PAL.goldL });
    c.globalAlpha = 1;
  });
}
/** 交代。羽織から飛び出して、入れ替わって、またかぶる */
function drawSwap(v: View, s: State): void {
  const c = v.c;
  const t = s.t - 1 + v.a;
  fair(v, 0, 0.2);
  table(c);
  const f = s.t < 100 ? s.face : ((1 - s.face) as 0 | 1);
  const k = clamp((t - 16) / 66, 0, 1);
  const drop = clamp((t - 112) / 22, 0, 1);
  const y0 = 470;
  if (t < 150) {
    for (const [i, dir] of [[f, 1], [(1 - f) as 0 | 1, -1]] as const) {
      const x = 480 - dir * 150 + dir * 300 * smooth(k);
      const h = sin(k * Math.PI) * (dir > 0 ? 150 : 40);
      hero(v, i, x, y0 - h, { scale: 4.4, act: k <= 0 || k >= 1 ? 'idle' : 'jump', face: dir as 1 | -1, mood: 'happy', angle: dir > 0 ? smooth(k) * TAU : 0 });
    }
  }
  // 羽織が舞って、2人にかぶさる
  if (t < 24) haori(c, v.px, 480 + t * 6, 236 - t * 26);
  if (drop > 0) {
    const y = lerp(-340, 236, drop * drop);
    haori(c, v.px, 480 + sin(t * 0.3) * 12 * (1 - drop), y);
    if (t >= 134) {
      const up = smooth((t - 140) / 22);
      c.save();
      c.beginPath();
      c.rect(0, 0, 960, 262);
      c.clip();
      c.translate(480, lerp(470, 200, up));
      bigFace(c, { who: s.face, mouth: t > 170 ? 'joy' : 'closed', eye: t > 170 ? 'happy' : 'look', look: [0, 0.6], red: 0, cheek: 0, on: [], t: v.time, tilt: sin(t * 0.1) * 0.05 });
      c.restore();
      table(c);
      c.save();
      c.translate(lerp(1200, 480, smooth((t - 158) / 24)), 452);
      bowl(c, 0, 1, () => {
        c.translate(-480, -452);
        for (const it of s.items) c.save(), c.translate(sx(it.x), sy(it.y)), c.scale(1, 0.8), food(c, it.k, 32), c.restore();
        c.translate(480, 452);
      });
      c.restore();
    }
  }
  hudScore(v, s.score, MARKS, { unit: '点' });
  const nf = s.t < 100 ? ((1 - s.face) as 0 | 1) : s.face;
  banner(v, '交代! もう1杯', s.t - 8, 100, { y: 150, sub: `こんどは ${v.names[nf]}が顔、${v.names[1 - nf]}が手`, color: nf ? PAL.zure : PAL.michi });
  if (s.t > 165) {
    const me = player(v);
    text(c, me < 0 ? `${v.names[s.face]}が食べる番` : me === s.face ? 'あなたは 顔' : 'あなたは 手', 200, 200, { size: 38, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: (me < 0 ? s.face : me) ? PAL.zureX : PAL.michiX, strokeW: 9 });
  }
}

/** 一覧の札 */
export function icon(c: C2D, r: number, t: number): void {
  c.save();
  c.scale(r / 128, r / 128);
  c.translate(0, -4);
  c.save();
  c.translate(-6, -8);
  c.scale(0.5, 0.5);
  bigFace(c, { who: 0, mouth: 'open', eye: 'look', look: [0.5, 0.8], red: 0, cheek: 0, on: [{ k: 2, w: 4 }], t, tilt: 0 });
  c.restore();
  c.save();
  c.translate(0, 62);
  c.scale(0.42, 0.42);
  bowl(c, 0, 1, () => (c.translate(-40, 0), food(c, 0, 40), c.translate(90, 4), food(c, 3, 34), c.translate(-50, -4)));
  c.restore();
  c.save();
  c.scale(0.7, 0.7);
  c.translate(16, 4 + sin(t * 4) * 4);
  strands(c, 5, 34, 54, 0, t);
  hand(c, 1, 84, -20, 0, 0, 0);
  c.restore();
  c.restore();
}

// ───────── 音 ─────────
registerSfx('hao_zuzu', (k) => k.noise({ kind: 'bp', f: [[0, 700], [0.12, 2300]], q: 1.3, dur: 0.16, a: 0.03, vol: 0.9, am: [46, 0.75] }), { gap: 0.06 });
registerSfx('hao_fuu', (k) => k.noise({ kind: 'bp', f: [[0, 900], [0.1, 1500], [0.24, 900]], q: 0.7, dur: 0.26, a: 0.06, vol: 0.55 }), { gap: 0.1 });
registerSfx('hao_achi', (k) => {
  k.voice({ say: 'ai', dur: 0.3, pitch: [[0, 420], [0.3, 640], [1, 380]], size: 0.8, vol: 1 });
  k.noise({ kind: 'hp', f: 3400, dur: 0.6, a: 0.04, vol: 0.7, at: 0.1 });
  k.taiko({ kind: 'shime', vol: 0.8 });
}, { pri: 2 });
registerSfx('hao_pecho', (k) => {
  k.tone({ f: [[0, 520], [0.05, 160], [0.11, 260]], dur: 0.13, vol: 1 });
  k.noise({ kind: 'lp', f: [[0, 2400], [0.1, 400]], dur: 0.11, vol: 0.9 });
}, { pri: 2 });
registerSfx('hao_goku', (k) => k.tone({ f: [[0, 210], [0.05, 130], [0.11, 300]], dur: 0.12, vol: 0.9 }), { gap: 0.08 });
registerSfx('hao_gabu', (k) => {
  k.wood({ kind: 'clap', vol: 1 });
  k.taiko({ kind: 'ta', vol: 1 });
  k.voice({ say: 'ia', dur: 0.4, pitch: [[0, 300], [0.25, 560], [1, 300]], size: 1, vol: 1, at: 0.05 });
}, { pri: 2 });
registerSfx('hao_tsumami', (k) => (k.wood({ kind: 'knock', vol: 0.7 }), k.tone({ f: [[0, 260], [0.07, 420]], dur: 0.09, vol: 0.7 })));
registerSfx('hao_uma', (k) => [4, 6, 8].forEach((d, i) => k.mallet({ kind: 'mokkin', f: k.deg(d), at: i * 0.06, vol: 0.8 })), { vary: 0, pri: 2 });
registerSfx('hao_kucho', (k) => { for (let i = 0; i < 4; i++) k.voice({ say: 'i', dur: 0.07, pitch: 420 + i * 60, size: 0.75, vol: 0.6, at: i * 0.075 }); });
registerPart('hao_soupp', (k, x, y, a = 1) => {
  for (let i = 0; i < 10 * a; i++) {
    const p = k.add('drop', '#e8963a', x + k.r(-24, 24), y, k.r(0.5, 0.9));
    k.shoot(p, -Math.PI / 2 + k.r(-1.1, 1.1), k.r(180, 460));
    p.g = 1100;
    p.size = k.r(0.7, 1.7);
    p.aim = true;
  }
});

export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const P = v.parts;
  const blind = v.me >= 0 && v.me !== faceNow;
  /** 暗やみでは、声と音だけが布ごしに届く */
  const say = (s: string, o: Parameters<typeof pop>[4] = {}, far = ''): void => {
    if (!blind) pop(v, s, clamp(x, 130, 830), y, o);
    else if (far) pop(v, far, 480 + ((x * 7) % 200) - 100, 52, { size: 26, color: PAL.purpleL, edge: PAL.nightX, life: 1.1 });
  };
  /** 大きな言葉は、顔をかくさないように左の空いた所へ */
  const shout = (s: string, o: Parameters<typeof pop>[4] = {}, far = ''): void => {
    if (blind) say(s, o, far);
    else pop(v, s, 196, 250, { edge: PAL.redD, tilt: -0.1, ...o });
  };
  const fx = (n: string, dy = 0): void => {
    if (!blind) P.emit(n, x, y + dy);
  };
  switch (name) {
    case 'hao_grab':
      snd('hao_tsumami', x);
      if (!blind) P.emit('hao_soupp', x, y, 0.6);
      break;
    case 'hao_air':
      snd('letgo', x);
      say('スカッ', { size: 26, color: PAL.stoneL });
      break;
    case 'hao_drop':
      snd('letgo', x);
      break;
    case 'hao_slip':
      snd('hao_pecho', x, { rate: 1.3 });
      say('つるっ', { size: 34, color: PAL.goldL, tilt: 0.15 }, '「あーっ!」');
      break;
    case 'hao_plop':
      snd('splash', x, { vol: 0.5, rate: 1.5 });
      if (!blind) P.emit('hao_soupp', x, y, 1.2);
      say('ぽちゃん', { size: 28, color: PAL.goldL });
      break;
    case 'hao_table':
      snd('hao_pecho', x);
      say('べちょ', { size: 32, color: PAL.paperL, tilt: -0.1 }, '「べちょ」');
      break;
    case 'hao_open':
      break;
    case 'hao_blow':
      snd('hao_fuu', x);
      break;
    case 'hao_shake':
      snd('wind', x, { vol: 0.6 });
      break;
    case 'hao_fling':
      snd('throw', x);
      fx('sweat');
      say('ぺいっ', { size: 34, color: PAL.goldL });
      break;
    case 'hao_stain':
      snd('hao_pecho', x);
      if (!blind) v.shake(9);
      fx('splash');
      shout(b === 3 || b === 4 ? '見えない!' : a === 0 ? 'べろーん' : ['ほっぺ!', 'ほっぺ!', '鼻!', '', '', 'おでこ!'][b], { size: 40, color: PAL.paperL, edge: PAL.redD, life: 1.1, tilt: -0.1 }, '「べちゃっ」');
      break;
    case 'hao_eat':
      snd('hao_uma', x);
      snd(faceNow ? 'voice_yay1' : 'voice_yay0', x, { vol: 0.6 });
      fx('sparkle', -40);
      shout('うまい!', { size: 46, color: PAL.goldL, edge: PAL.redD, life: 1 }, '「もぐもぐ」');
      pop(v, `+${PTS.bite}`, 132, 96, { size: 28, color: PAL.goldL, life: 0.9 });
      break;
    case 'hao_slurp':
      snd('hao_zuzu', x, { rate: 1 + a / 130 });
      if (a % 18 === 0) shout('ずずっ', { size: 34, color: PAL.paperL, tilt: a % 36 ? 0.15 : -0.15, life: 0.45 }, '「ずずずっ」');
      break;
    case 'hao_hot':
      snd('hao_achi', x);
      if (!blind) v.shake(16);
      else v.shake(7);
      fx('smoke');
      shout('あちちちち!', { size: 54, color: PAL.goldL, edge: PAL.redD, life: 1.1, tilt: -0.08 }, '「あちちち!」');
      break;
    case 'hao_wrong':
      snd('push', x);
      shout('それじゃない!', { size: 40, color: PAL.waterL, edge: PAL.indigoD, life: 1 }, '「それじゃない!」');
      break;
    case 'hao_bite':
      snd('hao_gabu', x);
      v.shake(16);
      fx('star');
      shout('がぶっ!', { size: 64, color: PAL.paperL, edge: PAL.redD, life: 0.9, tilt: 0.1 });
      break;
    case 'hao_snap':
      snd('rope_yank', x);
      shout('ぶちっ!', { size: 50, color: PAL.goldL, edge: PAL.redD, life: 1 }, '「ぶちっ」');
      break;
    case 'hao_tickle':
      snd('hao_kucho', x);
      if (a) {
        snd(b ? 'voice_yay1' : 'voice_yay0', x);
        shout('ひゃひゃひゃ', { size: 38, color: PAL.pink, edge: PAL.redD }, '「ひゃひゃひゃ」');
      }
      break;
    case 'hao_sign':
      snd('ping', x);
      break;
    case 'hao_soup':
      snd('drum_don');
      pop(v, '仕上げの スープ!', 480, 330, { size: 46, color: PAL.goldL, edge: PAL.redD, life: 1.3 });
      break;
    case 'hao_gulp':
      snd('hao_goku', x, { rate: 0.8 + a / 160 });
      shout('ごくっ', { size: 34, color: PAL.paperL, edge: PAL.ink, life: 0.4 }, a > 70 ? '「んーっ!」' : '「ごくごく」');
      break;
    case 'hao_spill':
      snd('splash', x, { vol: 0.35 });
      fx('hao_soupp');
      break;
    case 'hao_choke':
      snd('hao_achi', x);
      snd('splash', x);
      v.shake(20);
      if (!blind) P.emit('hao_soupp', x, y, 4);
      shout('ぶはーっ!', { size: 66, color: PAL.goldL, edge: PAL.redD, life: 1.2, tilt: 0.08 }, '「ぶはーっ!」');
      break;
    case 'hao_last':
      snd('bell');
      break;
    case 'hao_clear':
      snd('fanfare');
      snd(a ? 'voice_yay1' : 'voice_yay0', x);
      P.emit('confetti', 300, 140);
      P.emit('confetti', 660, 140);
      break;
    case 'hao_timeup':
      snd('gravity');
      break;
    case 'hao_swap':
      snd('swap');
      snd('drum_roll', 480, { vol: 0.6 });
      break;
    case 'hao_replay':
      snd('drum_don');
      break;
    default:
      snd(name, x);
  }
}
