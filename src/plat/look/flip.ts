// 1章「跳ねの縁」の絵・粒・音。部品の説明は ents/flip.ts、縁の力の決まりは rules/flip.ts の先頭
import { drawFace } from '../../art/hero.ts';
import { PAL, fade, pen } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { ON, abs, circle, clamp, cos, cut, face, glowAt, inner, lerp, lump, poly, put, putAt, rope, rr, sin, slab, smooth, spr, stud, wire } from '../../art/props/kit.ts';
import { drawPlate, sigIndex, sigTint } from '../../art/props/signal.ts';
import { text } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import type { Ent } from '../state.ts';
import { registerEntLook, registerFxLook, registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { FLIP } from '../rules/flip.ts';
import type { FlipState } from '../rules/flip.ts';
import { hands, puppet, sun } from './jo.ts';

type C2D = CanvasRenderingContext2D;
const T = 32;
const TAU = Math.PI * 2;
const RED = PAL.michi;
const BLUE = PAL.zure;
const colOf = (f: number): string => (f ? BLUE : RED);
const word = (c: C2D, s: string, x: number, y: number, size: number, color: string, stroke = ''): void => {
  text(c, s, x, y, { size, align: 'center', base: 'middle', color, font: 'head', ...(stroke ? { stroke, strokeW: size / 5 } : {}) });
};

// ======== 縁の力 ========
/** 跳ね床の札。朱=日の丸 青=三日月(床の柄と同じ) */
const fuda = (blue: boolean, on: boolean) => spr(`fl-fuda/${blue ? 1 : 0}/${on ? 1 : 0}`, -19, -19, 19, 19, (c) => {
  const p = rr(-14, -14, 28, 28, 6);
  if (on) {
    face(p, blue ? BLUE : RED, blue ? PAL.zureD : PAL.michiD, blue ? PAL.zureL : PAL.michiL, 2.4, 1.2);
    if (pen.edge > 0) return;
    if (blue) {
      inner(circle(0, 0, 8.4), PAL.paperL);
      inner(circle(3.6, -2, 7), BLUE);
    } else sun(0, 0, 9.4);
  } else if (pen.edge === 0) {
    c.fillStyle = 'rgba(255,250,240,.55)';
    c.fill(p);
    c.setLineDash([5, 4]);
    c.lineWidth = 2.6;
    c.strokeStyle = blue ? BLUE : RED;
    c.stroke(p);
  }
}, { edge: on ? 3 : 0, shadow: on ? 0.25 : 0 });
const han = (s: string) => spr(`fl-han/${s}`, -16, -18, 16, 18, (c) => {
  if (s === '犯') {
    // 額に貼るお札
    face(rr(-9, -12, 18, 24, 1.5), '#fff6dc', '#d9bf8d', '#ffffff', 1.6, 0.6);
    if (pen.edge > 0) return;
    inner(rr(-9, -12, 18, 3, 0), PAL.red);
    word(c, s, 0, 1.5, 15, PAL.red);
  } else {
    face(circle(0, 0, 13, 13), PAL.red, PAL.redD, PAL.redL, 1.6, 0.8);
    if (pen.edge > 0) return;
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 1.4;
    c.stroke(circle(0, 0, 10.6, 10.6));
    word(c, s, 0, 0.5, 15, PAL.paperL);
  }
}, { edge: 2.4, shadow: 0.25, text: true });
let lastFlip = -1;
let flipAt = -9;
registerRuleLook('flip', {
  pose(p, i, k) {
    const h = k.s.h[i];
    if (h.act === 'hane') {
      // 打ち上げ。羽根のように、くるくる回る
      p.act = 'cheer';
      p.angle = (p.angle ?? 0) + (i ? -1 : 1) * k.time * 11;
      p.mood = 'happy';
    } else if (h.act === 'clap') {
      p.act = h.actT > 15 ? 'push' : 'idle';
      p.squash = h.actT > 15 ? -0.45 : 0.12;
    }
    const q: FlipState | undefined = k.s.x.flip;
    if (!q) return;
    if (q.br[i] > 0) {
      // 消えた床の上。最後の30Fは足が震える
      p.act = 'brace';
      p.squash = -0.2;
      const late = q.br[i] > FLIP.BRACE - FLIP.SHAKE;
      p.x += sin(k.time * (late ? 95 : 40)) * (late ? 2.4 : 0.7);
      p.mood = 'panic' as typeof p.mood;
    }
  },
  back(c, k) {
    const q: FlipState | undefined = k.s.x.flip;
    if (!q) return;
    // 予告: 起こした人の足もとから、輪が広がる
    if (q.t > 0 && q.by < 2) {
      const h = k.s.h[q.by as 0 | 1];
      const u = 1 - q.t / FLIP.DELAY;
      c.strokeStyle = fade(colOf(1 - k.s.flip), 0.8 * (1 - u));
      c.lineWidth = 6 * (1 - u) + 1;
      c.beginPath();
      c.ellipse(k.at[q.by].x + h.w / 2, k.at[q.by].y + h.h + 8, 20 + u * 90, 8 + u * 30, 0, 0, TAU);
      c.stroke();
    }
    // こらえている足もとの、うすい札
    for (const i of [0, 1] as const) {
      if (!q.br[i]) continue;
      const h = k.s.h[i];
      const x = k.at[i].x + h.w / 2;
      const y = k.at[i].y + h.h;
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 3;
      c.beginPath();
      for (let j = 0; j <= 8; j++) c.lineTo(x - 24 + j * 6, y + 3 + (j & 1 ? 3 : -1) + sin(k.time * 40 + j) * 1.2);
      c.stroke();
    }
  },
  front(c, k) {
    const q: FlipState | undefined = k.s.x.flip;
    if (!q) return;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone) continue;
      const x = k.at[i].x + h.w / 2;
      const y = k.at[i].y;
      // 犯人のお札。両方の画面に出る
      if (q.mark > 0 && q.by === i) {
        const a = FLIP.MARK - q.mark;
        const s = a < 7 ? lerp(2.4, 1, a / 7) : q.mark < 14 ? q.mark / 14 : 1;
        putAt(c, han('犯'), x - h.face * 1.5, y - 7 + (q.mark < 14 ? -(14 - q.mark) * 2 : 0), sin(k.time * 7) * 0.09 - h.vx * 0.05, s);
      }
      if (q.two > 0) {
        const a = FLIP.TWO - q.two;
        const s = a < 6 ? lerp(2.2, 1, a / 6) : q.two < 10 ? q.two / 10 : 1;
        putAt(c, han('合'), x, y - 22, (i ? 1 : -1) * 0.12, s);
      }
      // こらえる残り時間の輪
      if (q.br[i] > 0) {
        const u = 1 - q.br[i] / FLIP.BRACE;
        const late = q.br[i] > FLIP.BRACE - FLIP.SHAKE;
        c.lineCap = 'butt';
        c.lineWidth = 8;
        c.strokeStyle = PAL.ink;
        c.beginPath();
        c.arc(x, y - 22, 11, 0, TAU);
        c.stroke();
        c.lineWidth = 4.6;
        c.strokeStyle = late ? ON.r : PAL.goldL;
        c.beginPath();
        c.arc(x, y - 22, 11, -Math.PI / 2, -Math.PI / 2 + TAU * u);
        c.stroke();
      }
      if (h.act === 'clap' && h.actT > 0) hands(c, x + h.face * 9, y + 17, h.actT);
    }
  },
  hud(c, k) {
    const q: FlipState | undefined = k.s.x.flip;
    if (!q) return;
    if (k.s.flip !== lastFlip) {
      lastFlip = k.s.flip;
      flipAt = k.time;
    }
    // いま実体の色が手前、消えている色が後ろ。予告の間は手前が震え、輪が縮む
    const x = 480;
    const y = 62;
    const u = clamp((k.time - flipAt) / 0.2, 0, 1);
    const on = k.s.flip;
    const w = q.t > 0 ? sin(k.time * 90) * 2 : 0;
    putAt(c, fuda(!on, false), x + 13, y - 7, 0.1, 0.86);
    putAt(c, fuda(!!on, true), x - 5 + w, y, -0.06 + (1 - u) * 0.5, lerp(1.45, 1, smooth(u)));
    if (q.t > 0) {
      const v = q.t / FLIP.DELAY;
      c.lineCap = 'butt';
      c.lineWidth = 7;
      c.strokeStyle = PAL.ink;
      c.beginPath();
      c.arc(x - 1, y - 2, 27, -Math.PI / 2, -Math.PI / 2 + TAU * v);
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = colOf(1 - on);
      c.stroke();
    }
    // だれが起こしたか
    const by = q.t > 0 ? q.by : q.mark > 0 ? q.last : -1;
    if (by === 0 || by === 1) drawFace(c, by, x - 38, y + 1, 9, 'normal');
  },
});
// ======== 餅 ========
registerEntLook('mochi', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  const h = e.held ? k.s.h[(e.held - 1) as 0 | 1] : null;
  const pull = h && h.buf > 0 ? 1 : 0;
  if (h) {
    // 足もとまで伸びる餅の糸
    const a = k.at[(e.held - 1) as 0 | 1];
    c.strokeStyle = '#fff8ea';
    c.lineCap = 'round';
    for (const q of [-1, 1]) {
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x + q * 9, y - 6);
      c.quadraticCurveTo(a.x + h.w / 2 + q * 17, a.y + 16, a.x + h.w / 2 + q * 8, a.y + h.h - 1);
      c.stroke();
    }
  }
  const s = spr(`fl-mochi/${e.held ? 1 : 0}`, -22, -30, 22, 4, () => {
    lump(circle(0, -9, 18, 9), '#fff6e6', '#dcc6b3', '#ffffff', 2.6, 1.2);
    lump(circle(0, -19, 11.6, 8), '#fff6e6', '#dcc6b3', '#ffffff', 2.2, 1);
    if (pen.edge > 0) return;
    for (const q of [-1, 1]) {
      if (e.held) inner(circle(q * 5.4, -10, 2, 2.6), PAL.ink);
      else wire([q * 5.4 - 2.2, -10, q * 5.4, -8.6, q * 5.4 + 2.2, -10], PAL.ink, 1.4);
      inner(circle(q * 10, -6.6, 2.4, 1.6), 'rgba(240,110,110,.5)');
    }
    inner(circle(0, -6.4, e.held ? 2.6 : 1.4, 1.4), PAL.umeD);
    inner(circle(0, -27.4, 3.4, 2.8), '#ef9640');
  }, { edge: 3, shadow: 0.2 });
  const w = sin(k.time * 5) * 0.04;
  if (!e.held && !e.set) glowAt(c, PAL.goldL, x, y - 12, 34, 0.5);
  putAt(c, s, x, y, 0, 1 + w - pull * 0.1, 1 - w + pull * 0.2);
});
registerEntLook('stand', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const t = sigTint(d.ch ?? '');
  const x = e.x + 16;
  if (!e.st) glowAt(c, t.l, x, e.y + 4, 36 + sin(k.time * 3) * 4, 0.6);
  put(c, spr(`fl-stand/${sigIndex(d.ch ?? '')}`, -26, -2, 26, 36, () => {
    slab(-22, 8, 44, 6, 2, '#e9c48c', '#a87b48', '#fbe6bd', 2, 1);
    face(poly(-15, 14, 15, 14, 19, 32, -19, 32), '#d8ab6c', '#96683a', '#f3d49b', 2.2, 1);
    if (pen.edge === 0) inner(circle(0, 23, 5.4), t.c);
  }, { edge: 3, shadow: 0.2 }), x, e.y);
  if (e.st) return;
  c.setLineDash([4, 4]);
  c.lineWidth = 2;
  c.strokeStyle = PAL.paperL;
  c.stroke(new Path2D(`M${x - 17} ${e.y + 7} a17 9 0 0 1 34 0`));
  c.stroke(new Path2D(`M${x - 11} ${e.y - 3} a11 8 0 0 1 22 0`));
  c.setLineDash([]);
});

// ======== カエル ========
type FrogMood = 'n' | 'mad' | 'zz';
const frogSpr = (m: FrogMood) => spr(`fl-frog/${m}`, -22, -32, 22, 4, () => {
  const g = ['#6fae3f', '#3c6d2c', '#b4dc72'] as const;
  for (const q of [-1, 1]) lump(circle(q * 12, -5, 7, 5.4), g[0], g[1], g[2], 1.8, 0.8);
  lump(circle(0, -11, 15, 11), g[0], g[1], g[2], 2.4, 1.2);
  if (pen.edge === 0) inner(circle(0, -6.4, 10, 6), '#f2f0c4');
  for (const q of [-1, 1]) lump(circle(q * 8, -21, 5.6, 5.6), g[0], g[1], g[2], 1.6, 0.8);
  if (pen.edge > 0) return;
  for (const q of [-1, 1]) {
    if (m === 'zz') wire([q * 8 - 3, -21, q * 8, -19.4, q * 8 + 3, -21], PAL.ink, 1.6);
    else {
      inner(circle(q * 8, -21, 3.8), PAL.white);
      inner(circle(q * 8 + 0.6, -20.8, 1.9), PAL.ink);
      if (m === 'mad') wire([q * 12.6, -27, q * 4, -24], PAL.ink, 2.2);
    }
  }
  wire(m === 'mad' ? [-7, -11, -3.5, -13.4, 0, -11, 3.5, -13.4, 7, -11] : [-8, -13.4, 0, -10.8, 8, -13.4], PAL.ink, 1.6);
}, { edge: 3, shadow: 0.2 });
/** 喉のふくらみ q=0〜1。次に鳴くまでの合図 */
function frogAt(c: C2D, x: number, y: number, q: number, m: FrogMood, time: number, s = 1): void {
  const p = q > 0 ? 1 + sin(time * (10 + q * 26)) * 0.03 : 1;
  putAt(c, frogSpr(m), x, y, m === 'mad' ? sin(time * 50) * 0.1 : 0, s * p * (1 + q * 0.12), s * p);
  if (q <= 0) return;
  const r = (4 + q * 12) * s;
  c.fillStyle = PAL.ink;
  c.beginPath();
  c.arc(x, y - 7 * s, r + 1.8, 0, TAU);
  c.fill();
  c.fillStyle = q > 0.7 ? '#ffd3a8' : '#f7f4cf';
  c.beginPath();
  c.arc(x, y - 7 * s, r, 0, TAU);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.8)';
  c.beginPath();
  c.arc(x - r * 0.35, y - 7 * s - r * 0.4, r * 0.24, 0, TAU);
  c.fill();
}
registerEntLook('frog', (c, e, d, k, layer) => {
  if (layer !== 'mid' || e.wet > 0 || e.caged) return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  const every = d.every ?? 180;
  const lim = d.limit ?? 360;
  if (e.held) {
    const u = e.hd / lim;
    frogAt(c, x, y, 0, e.hd > lim - 90 ? 'mad' : 'n', k.time);
    // 我慢の残り
    if (u > 0.3) {
      c.fillStyle = PAL.ink;
      c.fillRect(x - 18, y - 44, 36, 7);
      c.fillStyle = u > 0.75 ? ON.r : '#8fce55';
      c.fillRect(x - 16, y - 42, 32 * (1 - u), 3);
    }
    return;
  }
  frogAt(c, x, y, clamp((e.tm - every + 60) / 60, 0, 1), 'n', k.time);
});
const METRO_PRE = 45; // ents/flip.ts の metro と同じ
registerEntLook('metro', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const seq: number[] = d.seq ?? [90, 90, 90, 75, 75, 75, 75, 75];
  const x = e.x + 16;
  const y = e.y + 32;
  const done = e.n >= seq.length;
  c.fillStyle = 'rgba(255,246,222,.86)';
  c.fillRect(x - 32, y - 54, 64, 52);
  frogAt(c, x, y - 5, !e.go || done ? 0 : clamp((e.tm - seq[e.n] + METRO_PRE) / METRO_PRE, 0, 1), !e.go || done ? 'zz' : 'n', k.time, 1.35);
  put(c, spr('fl-ori', -40, -66, 40, 6, () => {
    slab(-36, -62, 72, 9, 3, '#8d5a3a', '#54302a', '#c08a58', 2, 1);
    slab(-36, -5, 72, 8, 3, '#8d5a3a', '#54302a', '#c08a58', 2, 1);
    for (const q of [-31, -19, 19, 31]) slab(q - 1.6, -55, 3.2, 52, 1, '#b98a55', '#7a5434', '#e6bf86', 1, 0.5);
  }, { edge: 3, shadow: 0.2 }), x, y);
  // 残りの回数
  for (let i = 0; i < seq.length; i++) {
    c.fillStyle = i < e.n ? fade(PAL.ink, 0.5) : PAL.goldL;
    c.beginPath();
    c.arc(x - (seq.length - 1) * 4.2 + i * 8.4, y - 71, 3.4, 0, TAU);
    c.fill();
  }
});
registerEntLook('pot', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const t = sigTint(d.ch ?? '');
  const x = e.x + 16;
  const y = e.y + 32;
  if (!e.st && e.open) {
    glowAt(c, t.l, x, y - 24, 40 + sin(k.time * 3) * 4, 0.6);
    // カエルを抱いた人がいたら、ここへ、の矢印
    if (k.s.e.some((q) => q.t === 'frog' && q.held && q.sec === e.sec)) {
      const q = y - 62 + sin(k.time * 6) * 4;
      c.fillStyle = PAL.ink;
      c.fill(poly(x - 13, q - 9, x + 13, q - 9, x, q + 8));
      c.fillStyle = t.c;
      c.fill(poly(x - 8.6, q - 6.4, x + 8.6, q - 6.4, x, q + 4.6));
    }
  }
  if (e.st) frogAt(c, x, y - 24, 0, 'zz', k.time, 0.9);
  put(c, spr(`fl-pot/${sigIndex(d.ch ?? '')}`, -26, -40, 26, 4, () => {
    lump(new Path2D('M-14,-34 C-26,-28 -25,-6 -13,0 L13,0 C25,-6 26,-28 14,-34 Z'), '#8a5648', '#4f2f35', '#bd8468', 3, 1.4);
    slab(-17, -38, 34, 7, 3, '#a86a55', '#633a3c', '#d99c7c', 2, 1);
    if (pen.edge > 0) return;
    // 腹にカエルの顔。入れる物を絵で示す。地の色は、つながる扉の色
    inner(circle(0, -15.4, 11), t.c);
    inner(new Path2D('M-8,-10.6 C-9.4,-18 -5,-19.6 0,-19.4 C5,-19.6 9.4,-18 8,-10.6 C5,-8.6 -5,-8.6 -8,-10.6 Z'), '#4f9a3c');
    for (const q of [-1, 1]) {
      inner(circle(q * 4.4, -20.2, 3.5), '#4f9a3c');
      inner(circle(q * 4.4, -20.4, 2.2), '#fffaf0');
      inner(circle(q * 4.4, -20.4, 1.1), PAL.ink);
    }
    wire([-4.6, -13.6, 0, -11.8, 4.6, -13.6], '#28502a', 1.4);
  }, { edge: 3, shadow: 0.2 }), x, y);
  if (!e.open) put(c, spr('fl-futa', -22, -10, 22, 4, () => {
    slab(-19, -5, 38, 7, 3, '#6d4634', '#3d2622', '#9a6a4b', 2, 1);
    slab(-5, -10, 10, 6, 3, '#9a6a4b', '#54302a', '#c08a58', 1.4, 0.7);
  }, { edge: 3 }), x, y - 37);
});

// ======== そろい板(大羽子板) ========
registerEntLook('duo', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const w = e.w;
  const x = e.x + w / 2;
  const q = e.tm > 0 ? e.tm / 40 : 0;
  const bend = q > 0 ? sin(q * 18) * q * (e.good ? 7 : 3) : 0;
  c.save();
  c.translate(x, e.y + bend);
  put(c, spr(`fl-duo/${w}`, -w / 2 - 34, -5, w / 2 + 6, 26, (g) => {
    // 柄は左。面は羽子板の絵
    slab(-w / 2 - 30, 3, 34, 8, 3, '#8d5a3a', '#54302a', '#c08a58', 1.6, 0.8);
    slab(-w / 2, 0, w, 14, 5, '#e2b36c', '#9b6a35', '#ffe2a8', 2.4, 1.2);
    if (pen.edge > 0) return;
    g.save();
    g.clip(rr(-w / 2 + 3, 2.6, w - 6, 9, 3));
    for (let i = -5; i <= 5; i++) inner(circle(i * 20, 14, 9), i & 1 ? PAL.red : PAL.zure);
    for (let i = -5; i <= 5; i++) inner(circle(i * 20, 14, 5.4), PAL.paperL);
    g.restore();
    inner(rr(-w / 2, 0, w, 2.6, 0), PAL.gold);
    for (const a of [-w / 2 + 6, w / 2 - 6]) stud(a, 7, 2.4);
  }, { edge: 3, shadow: 0.25 }), 0, 0);
  // 足あとの印が2つ。乗った人の色で点く。2つ同時に点けば飛べる
  for (const i of [0, 1] as const) {
    const px = (i ? 1 : -1) * w * 0.24;
    const lit = e.o[i];
    if (lit) glowAt(c, i ? PAL.zureL : PAL.michiL, px, 0, 34, 0.7);
    putAt(c, spr(`fl-ashi/${i}/${lit}`, -14, -9, 14, 5, () => {
      const col = lit ? (i ? BLUE : RED) : 'rgba(70,40,40,.45)';
      for (const a of [-5.4, 5.4]) {
        inner(circle(a, 0, 3.6, 2.2), col);
        inner(circle(a, -4, 2.4, 1.3), col);
      }
    }, { edge: 0 }), px, -4 - abs(sin(k.time * 3 + i)) * (lit ? 0 : 5), 0, 1.25);
  }
  c.restore();
});

// ======== 大餅 ========
registerEntLook('omochi', (c, e, d, k, layer) => {
  if (layer === 'front') return;
  const w = e.w;
  const x = e.x + w / 2;
  const base = e.y + e.h + (e.st >= 2 ? e.u : 0);
  const need = d.need ?? 6;
  const u = e.n / need;
  if (layer === 'back') {
    if (e.st < 2) return;
    // 伸びた餅の柱。上がるほど、まん中がくびれる
    const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, '#fff9ee');
    g.addColorStop(0.55, '#fbefdc');
    g.addColorStop(1, '#dfc6b2');
    const tall = base - e.y;
    const neck = w * clamp(0.46 - tall / 2600, 0.24, 0.46);
    const p = new Path2D(`M${x - w * 0.56},${base} C${x - neck * 0.9},${base - tall * 0.25} ${x - neck},${e.y + tall * 0.5} ${x - w * 0.46},${e.y + 12} L${x + w * 0.46},${e.y + 12} C${x + neck},${e.y + tall * 0.5} ${x + neck * 0.9},${base - tall * 0.25} ${x + w * 0.56},${base} Z`);
    c.lineWidth = 7;
    c.strokeStyle = PAL.paperL;
    c.stroke(p);
    c.fillStyle = g;
    c.fill(p);
    // ふもとの丸いふくらみ
    c.fillStyle = '#fff9ee';
    for (const [a, r] of [[-0.42, 22], [-0.2, 17], [0.04, 20], [0.28, 16], [0.46, 21]]) {
      c.beginPath();
      c.ellipse(x + a * w * 1.1, base - 2, r * 1.3, r * 0.7, 0, Math.PI, TAU);
      c.fill();
    }
    return;
  }
  const sq = e.sq > 0 ? sin((e.sq / 14) * Math.PI) : 0;
  const top = e.y - (e.st ? 0 : u * 8) + sq * 13;
  const bot = e.y + e.h;
  const wob = sin(k.time * 3) * 1.5;
  // つくほど、横にもふくらむ
  const fat = 12 + u * 14 + sq * 10;
  c.save();
  c.translate(x, bot);
  cut(c, () => {
    const h = top - bot;
    const p = new Path2D(`M${-w / 2 - sq * 8},0 C${-w / 2 - fat},${-6} ${-w / 2 - fat * 0.7},${h + 2} ${-w * 0.36},${h + wob * 0.4} L${w * 0.36},${h - wob * 0.4} C${w / 2 + fat * 0.7},${h + 2} ${w / 2 + fat},${-6} ${w / 2 + sq * 8},0 Z`);
    face(p, '#fffaf0', '#e3cdbb', '#ffffff', 4, 2);
  }, { edge: 4 });
  c.restore();
  // 顔。つくほど、ごきげん
  c.fillStyle = PAL.ink;
  const fy = (top + bot) / 2 + 3;
  for (const q of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + q * 18, fy - 1, 2.6, sq > 0.2 ? 0.8 : 3.2, 0, 0, TAU);
    c.fill();
    c.fillStyle = `rgba(240,110,110,${0.25 + u * 0.4})`;
    c.beginPath();
    c.ellipse(x + q * 30, fy + 5, 6, 3.4, 0, 0, TAU);
    c.fill();
    c.fillStyle = PAL.ink;
  }
  c.lineWidth = 2;
  c.strokeStyle = PAL.ink;
  c.beginPath();
  c.arc(x, fy + 1, 5, 0.2, Math.PI - 0.2);
  c.stroke();
  if (e.st) return;
  // あと何回つくか。小さな餅が並び、つくたびに1つずつ焼ける。上に、次につく人の顔(最初はどちらでもよい)
  for (let i = 0; i < need; i++) {
    const on = i < e.n;
    const now = i === e.n ? 1 + abs(sin(k.time * 5)) * 0.18 : 1;
    putAt(c, spr(`fl-komochi/${on ? 1 : 0}`, -10, -9, 10, 8, () => {
      lump(new Path2D('M-8,5 C-9.5,-3 -5,-7 0,-7 C5,-7 9.5,-3 8,5 C5,6.6 -5,6.6 -8,5 Z'), on ? '#ffdf9a' : '#fffaf0', on ? '#c98a3a' : '#d8c0ae', '#ffffff', 1.4, 0.7);
      if (on && pen.edge === 0) inner(circle(0, -2.4, 4.6, 2.4), '#d98f3e');
    }, { edge: 2.4, shadow: 0.2 }), x + (i - (need - 1) / 2) * 23, top - 92, 0, now);
  }
  if (e.last >= 0) {
    const n = (1 - e.last) as 0 | 1;
    drawFace(c, n, x, top - 118 + sin(k.time * 8) * 4, 11, 'happy');
  }
});

// ======== 大ガマ ========
registerEntLook('gama', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x;
  const y = e.y;
  const w = e.w;
  const h = e.h;
  const jump = e.st === 1;
  const sink = e.sink / (d.sinkT ?? 240);
  const shake = sink > 0.6 ? sin(k.time * 60) * 2 : 0;
  c.save();
  c.translate(x + w / 2 + shake, y + h);
  // 後ろ足と前足
  for (const q of [-1, 1]) {
    const s = jump ? 1 : 0;
    putAt(c, spr('fl-gamaleg', -40, -44, 40, 8, () => {
      lump(circle(0, -18, 32, 22), '#7a7f3c', '#474c29', '#b0b35c', 4, 2);
      for (const a of [-22, -4, 14]) lump(circle(a, 0, 11, 6), '#7a7f3c', '#474c29', '#b0b35c', 2, 1);
    }, { edge: 4 }), q * 104 - s * 26, s * 22, s * 0.5, 1);
  }
  put(c, spr('fl-gama', -134, -150, 156, 4, () => {
    const g = ['#8b9044', '#4f542b', '#c3c56c'] as const;
    // 目は背中より上へ出るが、乗る場所(背中)の外
    lump(circle(120, -118, 24, 24), g[0], g[1], g[2], 3, 1.5);
    lump(new Path2D('M-126,-128 L104,-128 C146,-126 154,-70 140,-34 C130,-6 90,0 60,0 L-96,0 C-132,-4 -140,-90 -126,-128 Z'), g[0], g[1], g[2], 6, 3);
    if (pen.edge > 0) return;
    inner(new Path2D('M-60,0 C-40,-46 90,-62 143,-46 C140,-16 110,0 60,0 Z'), '#efe9bd');
    wire([146, -62, 104, -58, 52, -66], PAL.ink, 4);
    inner(circle(122, -119, 15), PAL.goldL);
    inner(circle(126, -118, 11, 4.4), PAL.ink);
    for (const [a, b, r] of [[-96, -92, 9], [-66, -60, 7], [-40, -98, 8], [-10, -76, 6], [22, -104, 9], [60, -92, 6], [-104, -44, 6]]) {
      lump(circle(a, b, r), '#a7a953', '#5f6432', '#dcdc8c', 1.6, 0.8);
    }
    // 背中のござ。ここに乗る
    slab(-116, -132, 210, 9, 3, PAL.red, PAL.redD, PAL.redL, 2, 1);
    for (let a = -108; a < 90; a += 16) inner(rr(a, -131, 7, 7, 1), PAL.goldL);
  }, { edge: 5, shadow: 0.2 }), 0, 0);
  for (const i of [0, 1] as const) if (e.o[i] && !jump) glowAt(c, i ? PAL.zureL : PAL.michiL, k.at[i].x + 12 - x - w / 2, -h, 30, 0.7);
  c.restore();
  if (e.st === 0 && sink > 0) {
    // 沈むまでの残り
    c.fillStyle = PAL.ink;
    c.fillRect(x + 40, y + h + 10, w - 80, 11);
    c.fillStyle = sink > 0.6 ? ON.r : PAL.goldL;
    c.fillRect(x + 43, y + h + 13, (w - 86) * (1 - sink), 5);
  }
});

// ======== 大だるま ========
registerEntLook('daruma', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const r = e.r;
  const g = spr(`fl-daruma/${r | 0}`, -r - 8, -r - 8, r + 8, r + 8, () => {
    face(circle(0, 0, r - 1), PAL.red, PAL.redD, PAL.redL, 7, 3);
    if (pen.edge > 0) return;
    inner(circle(r * 0.1, -r * 0.2, r * 0.6, r * 0.5), '#ffe9cf');
    for (const q of [-1, 1]) {
      inner(circle(r * 0.1 + q * r * 0.26, -r * 0.24, r * 0.17), PAL.white);
      inner(circle(r * 0.16 + q * r * 0.24, -r * 0.22, r * 0.085), PAL.ink);
      wire([r * 0.1 + q * r * 0.5, -r * 0.6, r * 0.1 + q * r * 0.12, -r * 0.42], PAL.ink, r * 0.1);
      wire([r * 0.1 + q * r * 0.08, r * 0.04, r * 0.1 + q * r * 0.32, r * 0.02, r * 0.1 + q * r * 0.46, r * 0.14], PAL.ink, r * 0.06);
    }
    inner(circle(r * 0.1, r * 0.14, r * 0.14, r * 0.08), ON.x);
    for (const q of [-1, 0, 1]) wire([q * r * 0.3 - r * 0.1, r * 0.5, q * r * 0.3, r * 0.82, q * r * 0.3 + r * 0.1, r * 0.5], PAL.goldL, r * 0.05);
  }, { edge: 9, edgeCol: ON.r });
  if (e.st === 2) return;
  const x = e.x + r;
  const y = e.y + r;
  if (e.st === 0) {
    // 動く前も、少し前のめりにゆれる
    putAt(c, g, x, y, sin(k.time * 2) * 0.06, 1);
    return;
  }
  putAt(c, g, x, y, e.ang, 1);
  c.strokeStyle = fade(PAL.paperL, 0.7);
  c.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(x - r - 12 - i * 5, y - r * 0.5 + i * r * 0.5);
    c.lineTo(x - r - 34 - ((k.time * 200 + i * 20) % 24), y - r * 0.5 + i * r * 0.5);
    c.stroke();
  }
});

// ======== ためゲージ ========
function gaugeBar(c: C2D, x: number, y: number, w: number, u: number, on: boolean, t: string, time: number): void {
  c.fillStyle = PAL.ink;
  c.fill(rr(x - w / 2 - 4, y - 9, w + 8, 18, 9));
  c.fillStyle = 'rgba(255,250,240,.28)';
  c.fill(rr(x - w / 2, y - 5, w, 10, 5));
  if (u > 0.01) {
    c.fillStyle = on || u >= 1 ? t : fade(t, 0.55);
    c.fill(rr(x - w / 2, y - 5, Math.max(8, w * u), 10, 5));
  }
  if (on && u < 1) glowAt(c, PAL.goldL, x - w / 2 + w * u, y, 14 + sin(time * 14) * 3, 0.9);
}
registerEntLook('gauge', (c, e, d, k, layer) => {
  const u = e.n / (d.time ?? 600);
  const t = sigTint(d.ch ?? '');
  if (layer === 'hud') {
    if (k.s.sec !== e.sec) return;
    gaugeBar(c, 480, 112, 260, u, !!e.act, t.l, k.time);
    // 両端の札は2枚の板の紋。踏まれている方が点く(見えない相方の様子が分かる)
    const p = (d.in ?? []) as (string | number)[];
    if (p.length === 2) for (const i of [0, 1]) {
      const on = (k.s.sig[p[i]] ?? 0) > 0;
      if (on) glowAt(c, sigTint(p[i]).l, 480 + (i ? 1 : -1) * 156, 112, 30, 0.7);
      drawPlate(c, p[i], 480 + (i ? 1 : -1) * 156, 112, on, { r: 12 });
    }
    text(c, e.act ? 'いいぞ、そのまま!' : d.label ?? '2人とも踏んで、ためる', 480, 136, { size: 17, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 5 });
    return;
  }
  if (layer !== 'mid') return;
  put(c, spr(`fl-gauge/${sigIndex(d.ch ?? '')}`, -24, -30, 24, 36, () => {
    lump(new Path2D('M-15,-26 L15,-26 C24,-14 24,18 15,30 L-15,30 C-24,18 -24,-14 -15,-26 Z'), '#b98a55', '#7a5434', '#e6bf86', 2.4, 1.2);
    for (const q of [-18, 20]) slab(-20, q, 40, 5, 2, PAL.gold, PAL.goldD, PAL.goldL, 1.4, 0.7);
  }, { edge: 3, shadow: 0.2 }), e.x + 16, e.y);
  gaugeBar(c, e.x + 16, e.y + 4, 26, u, !!e.act, t.l, k.time);
});

// ======== つりひも ========
registerEntLook('himo', (c, e, d, k, layer) => {
  if (layer !== 'back' && layer !== 'mid') return;
  const x = e.x + 16;
  const free = e.who < 0 && e.st === 0;
  const sw = free ? sin(k.time * 1.8 + e.x) * 4 : 0;
  if (layer === 'back') {
    cut(c, () => rope([[x, e.by - T * ((d.up ?? 9) + 3)], [x + sw * 0.4, e.y + 10], [x + sw, e.y + e.h - 14]], 8, { base: '#d8443a', dark: '#8a2430', light: '#ff9a7a', twist: 10 }));
    return;
  }
  if (free) glowAt(c, PAL.goldL, x + sw, e.y + e.h - 14, 34 + sin(k.time * 4) * 4, 0.7);
  // 下から上へ流れる山形: ここへ跳びつく
  if (free && k.s.sec === e.sec) for (let i = 0; i < 3; i++) {
    const q = (k.time * 0.9 + i / 3) % 1;
    const y = e.y + e.h + 58 - q * 42;
    c.globalAlpha = sin(q * Math.PI);
    for (const [col, w] of [[PAL.ink, 8], [PAL.goldL, 4.4]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(x - 10, y + 7);
      c.lineTo(x, y - 2);
      c.lineTo(x + 10, y + 7);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // 鈴つきの玉。ここにつかまる
  putAt(c, spr('fl-suzu', -15, -22, 15, 20, () => {
    slab(-7, -20, 14, 9, 3, PAL.red, PAL.redD, PAL.redL, 1.6, 0.8);
    lump(circle(0, 2, 12), PAL.gold, PAL.goldD, PAL.goldL, 2.4, 1.2);
    if (pen.edge > 0) return;
    inner(rr(-10, 3, 20, 2.4, 1), PAL.goldD);
    inner(circle(0, 8, 2), PAL.ink);
  }, { edge: 3, shadow: 0.2 }), x + sw, e.y + e.h - 14, sw * 0.03, 1);
  // 片方だけのときの、手のすべる残り
  if (e.who >= 0 && e.st === 0 && e.tm > 60) {
    const u = 1 - e.tm / 240;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 8;
    c.beginPath();
    c.arc(x, e.y - 10, 11, 0, TAU);
    c.stroke();
    c.strokeStyle = u < 0.35 ? ON.r : PAL.goldL;
    c.lineWidth = 4.6;
    c.beginPath();
    c.arc(x, e.y - 10, 11, -Math.PI / 2, -Math.PI / 2 + TAU * u);
    c.stroke();
  }
});

// ======== 巨大な書き初め ========
/** 紙の下のはし。「合」は紙の一番下の、幅と同じ高さの所に書いてある */
const goGiant = (w: number) => spr(`fl-kaki/${w}`, -w / 2, -w, w / 2, 0, (c) => {
  if (pen.edge > 0) return;
  word(c, '合', 0, -w * 0.47, w * 0.94, '#17161f');
  // 筆のかすれと、はねた墨
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    inner(circle(cos(a) * w * (0.3 + ((i * 7) % 5) * 0.035), -w * 0.48 + sin(a) * w * (0.3 + ((i * 3) % 5) * 0.035), 1.6 + ((i * 5) % 4)), '#17161f');
  }
}, { edge: 0, shadow: 0 });
const hanko = () => spr('fl-hanko', -34, -34, 34, 34, (c) => {
  if (pen.edge > 0) return;
  inner(rr(-28, -28, 56, 56, 7), PAL.red);
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 2.4;
  c.stroke(rr(-23, -23, 46, 46, 4));
  word(c, '良', 0, 1, 36, PAL.paperL);
}, { edge: 0, shadow: 0 });
let kakiAt = -1;
registerEntLook('kaki', (c, e, _d, k, layer) => {
  if (layer !== 'back') return;
  const w = e.w;
  const x = e.x + w / 2;
  const top = e.y;
  const floor = e.y + e.h;
  const ink = k.s.e.reduce((m, a) => (a.t === 'rise' && a.go ? Math.min(m, a.y) : m), 1e9);
  // 紙の下のはし。はじめは床のずっと下(墨の中)、巻き上がると床より上まで来る
  const end = floor + w * 1.06 - smooth(e.u) * (w * 1.06 + T * 4.6);
  const cutY = e.u > 0 ? Math.max(top, ink + 4) : floor;
  c.save();
  c.beginPath();
  c.rect(x - w, top - 30, w * 2, cutY - top + 30);
  c.clip();
  c.fillStyle = 'rgba(40,30,60,.16)';
  c.fillRect(x - w / 2 + 2, top, w + 14, end - top + 8);
  // 緞子の縁と、白い紙
  c.fillStyle = '#6a4a86';
  c.fillRect(x - w / 2 - 12, top, w + 24, end - top + 16);
  c.fillStyle = '#d9a53a';
  c.fillRect(x - w / 2 - 4, top, w + 8, end - top + 6);
  c.fillStyle = '#fffaf0';
  c.fillRect(x - w / 2, top, w, end - top);
  c.fillStyle = 'rgba(120,96,60,.05)';
  for (let y = end - 24; y > top; y -= 48) c.fillRect(x - w / 2, y, w, 2);
  put(c, goGiant(w), x, end - 8);
  // 引き上げた紙から、墨がしたたる
  if (e.u > 0 && e.u < 1)
    for (let i = 0; i < 9; i++) {
      const t = (k.time * 1.5 + i * 0.37) % 1;
      c.fillStyle = '#17161f';
      c.beginPath();
      c.ellipse(x - w * 0.42 + ((i * 0.618) % 1) * w * 0.84, end + 14 + t * t * 220, 4 * (1 - t * 0.5), 8, 0, 0, TAU);
      c.fill();
    }
  c.restore();
  // 吸い上げられる墨の帯
  if (e.u > 0 && e.u < 1 && ink < 1e8) {
    c.fillStyle = '#17161f';
    for (let i = 0; i < 6; i++) {
      const cx = x - w * 0.4 + i * w * 0.16 + sin(k.time * 7 + i * 2) * 6;
      const y1 = Math.max(top + 40, ink - 120 - sin(k.time * 9 + i) * 40);
      c.beginPath();
      c.moveTo(cx - 13, ink + 30);
      c.quadraticCurveTo(cx - 3, (ink + y1) / 2, cx, y1);
      c.quadraticCurveTo(cx + 3, (ink + y1) / 2, cx + 13, ink + 30);
      c.fill();
    }
  }
  // 巻き軸。巻き取るほど太る
  const r = 12 + e.u * 13;
  const spin = e.u * 60;
  slab(x - w / 2 - 30, top - r, w + 60, r * 2, 7, '#8a5a34', '#5b371f', '#c08a56', 2.4, 1.2);
  for (const q of [-1, 1]) lump(circle(x + q * (w / 2 + 34), top, r + 5), PAL.gold, PAL.goldD, PAL.goldL, 2.4, 1.2);
  c.strokeStyle = 'rgba(60,30,14,.5)';
  c.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = top + cos(spin + i * 1.257) * r * 0.86;
    if (sin(spin + i * 1.257) < 0) continue;
    c.beginPath();
    c.moveTo(x - w / 2 - 24, y);
    c.lineTo(x + w / 2 + 24, y);
    c.stroke();
  }
  // できあがりの判
  if (e.u < 1) kakiAt = -1;
  else {
    if (kakiAt < 0 || kakiAt > k.time) kakiAt = k.time;
    const t = clamp((k.time - kakiAt) / 0.16, 0, 1);
    putAt(c, hanko(), x + w * 0.38, end - w * 0.42, -0.12, 2.4 - 1.4 * t, t);
  }
});

// ======== 見物のうさぎ ========
// 向かい風: 吹く前は葉が舞い、吹く間は白いすじが走る
const happa = (v: number) => spr(`fl-happa/${v}`, -9, -7, 9, 7, () => {
  face(new Path2D('M-8,1 C-4,-6 3,-6 8,0 C3,6 -4,6 -8,1Z'), v ? '#8fae4c' : '#d8763a', v ? '#5f7d31' : '#a94d22', v ? '#b9cf78' : '#f0a468', 1.4, 0.5);
}, { edge: 1.5, shadow: 0 });
registerEntLook('kaze', (c, e, d, k, layer) => {
  if (layer !== 'front' || k.s.sec !== e.sec) return;
  const cyc = d.onT + d.offT;
  const u = (e.tm % cyc) - d.offT; // 0 で吹き始め
  const pre = d.pre ?? 45;
  const a = u >= 0 ? 1 : clamp((u + pre) / 12, 0, 1);
  const tail = u < 0 ? 0 : clamp((d.onT - u) / 10, 0, 1);
  if (a <= 0) return;
  const pow = u >= 0 ? 1 : 0.34;
  const h = e.h;
  for (let i = 0; i < 26; i++) {
    const s = 0.7 + ((i * 37) % 10) / 14;
    const q = (((i * 0.618) % 1) * (e.w + 120) - (e.tm % 6000) * (u >= 0 ? 15 : 3.4) * s) % (e.w + 120);
    const x = e.x + (q < 0 ? q + e.w + 120 : q) - 60;
    const y = e.y + 20 + (((i * 0.382) % 1) * (h - 30)) + sin(e.tm * 0.09 * s + i) * (u >= 0 ? 8 : 16);
    putAt(c, happa(i % 2), x, y, e.tm * 0.13 * s + i, a * (i < 12 || u >= 0 ? 1 : 0));
  }
  if (tail <= 0) return;
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const L = 90 + ((i * 53) % 90);
    const q = (((i * 0.732) % 1) * (e.w + 260) - e.tm * (19 + (i % 5) * 2)) % (e.w + 260);
    const x = e.x + (q < 0 ? q + e.w + 260 : q) - 130;
    const y = e.y + 26 + (((i * 0.417) % 1) * (h - 40));
    c.strokeStyle = `rgba(255,255,255,${(0.75 * tail * pow).toFixed(3)})`;
    c.lineWidth = 2 + (i % 3);
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + L * 0.3, y - 7, x + L * 0.6, y + 7, x + L, y);
    c.stroke();
  }
  c.restore();
});
registerFxLook('kaze_mae', (f) => f.play('kaze_mae'));
registerFxLook('kaze_fuku', (f) => {
  f.play('kaze_fuku');
  f.shake(3);
});
registerEntLook('usagi', (c, e: Ent, d, k: LookCtx, layer) => {
  if (layer !== 'back') return;
  const n = d.n ?? 3;
  const q: FlipState | undefined = k.s.x.flip;
  const sad = !!k.s.dead || k.s.h[0].gone || k.s.h[1].gone;
  const joy = e.glad > 0 || (q?.two ?? 0) > 0;
  for (let i = 0; i < n; i++) {
    const x = e.x + ((i + 0.5) / n) * e.w;
    const a = abs(k.at[0].x - x) < abs(k.at[1].x - x) ? k.at[0] : k.at[1];
    const hop = joy ? abs(sin(k.time * 9 + i)) * 11 : 0;
    puppet(c, 'usagi', (i & 1) as 0 | 1, x, e.y + e.h - hop, 0.92 + (i % 3) * 0.07, {
      face: a.x < x ? -1 : 1,
      mood: sad ? 'x' : joy ? 'h' : 'n',
      arms: sad ? 2 : joy ? (sin(k.time * 26 + i) > 0 ? 1 : 2) : 0,
      sy: 1 + sin(k.time * 2.4 + i * 1.7) * 0.025,
    });
  }
});

// ======== 音 ========
registerSfx('hane_kata', (k) => {
  // 予告。3回鳴って、次の「カチン」で入れ替わる(15F=0.25秒)
  for (let i = 0; i < 3; i++) k.wood({ kind: 'moku', rate: 1.1 + i * 0.18, at: i * 0.075, vol: 0.5 + i * 0.12 });
}, { vary: 0.02, gap: 0.05 });
registerSfx('hane_kachi', (k) => {
  k.wood({ kind: 'hyoshi', vol: 0.95 });
  k.pluck({ kind: 'syami', f: k.deg(2), at: 0.01, vol: 1.1, dur: 0.18 });
}, { vary: 0, gap: 0.04 });
registerSfx('hane_ai', (k) => {
  // 「合」。息が合ったごほうび
  k.wood({ kind: 'clap', vol: 0.8 });
  k.pluck({ kind: 'koto', f: k.deg(5), vol: 0.75 });
  k.pluck({ kind: 'koto', f: k.deg(7), at: 0.05, vol: 0.75 });
  k.pluck({ kind: 'koto', f: k.deg(9), at: 0.1, vol: 0.85 });
}, { vary: 0, pri: 2 });
registerSfx('kashiwade', (k) => {
  k.wood({ kind: 'clap', vol: 1.1 });
  k.wood({ kind: 'hyoshi', vol: 0.35, rate: 0.8, at: 0.004 });
}, { gap: 0.05 });
for (const w of [0, 1]) registerSfx(`hane_a${w}`, (k) => {
  const f = w ? 300 : 440;
  k.voice({ say: 'a', dur: 0.26, pitch: [[0, f], [0.25, f * 1.45], [1, f * 0.7]], size: w ? 1.05 : 0.86, vol: 0.95 });
}, { gap: 0.2 });
registerSfx('hane_dosun', (k) => {
  k.taiko({ kind: 'oo_soft', vol: 0.8, rate: 0.7 });
  k.wood({ kind: 'moku', rate: 0.45, vol: 0.9 });
  k.noise({ f: [[0, 700], [0.2, 240]], dur: 0.22, vol: 0.8 });
}, { gap: 0.1 });
registerSfx('mochi_peta', (k, o) => {
  k.noise({ kind: 'lp', f: [[0, 1400], [0.1, 300]], dur: 0.12, vol: 0.8 });
  k.taiko({ kind: 'pon', vol: 0.8, rate: 0.8 * (o.rate ?? 1) });
}, { gap: 0.05 });
registerSfx('mochi_nyu', (k) => {
  k.tone({ f: [[0, 260], [0.12, 640], [0.24, 330]], dur: 0.26, type: 'triangle', env: 'hold', vol: 0.8 });
}, { gap: 0.1, lv: 1 });
registerSfx('kero', (k) => {
  for (const [a, f] of [[0, 210], [0.13, 260]]) k.horn({ f, from: f * 0.72, dur: 0.11, kind: 'pulse', at: a, vol: 0.75, bright: 1.3 });
}, { gap: 0.08 });
registerSfx('kero_fuku', (k) => {
  k.tone({ f: [[0, 220], [0.5, 460]], dur: 0.5, type: 'triangle', env: 'hold', vol: 0.95 });
}, { gap: 0.2 });
registerSfx('kero_iya', (k) => {
  for (let i = 0; i < 4; i++) k.horn({ f: 300 + (i % 2) * 70, dur: 0.07, kind: 'pulse', at: i * 0.09, vol: 0.7 });
}, { gap: 0.2 });
registerSfx('duo_kan', (k) => {
  k.wood({ kind: 'hyoshi', vol: 1.3, rate: 0.85 });
  k.bell({ kind: 'kane', vol: 0.8 });
  k.taiko({ kind: 'oo', vol: 1.1 });
  k.tone({ f: [[0, 340], [0.85, 1900]], dur: 0.9, type: 'triangle', at: 0.13, vol: 0.4 });
  k.voice({ say: 'ao', dur: 0.8, pitch: [[0, 480], [0.4, 900], [1, 700]], size: 0.9, at: 0.14, vol: 0.4 });
}, { vary: 0, pri: 3 });
registerSfx('duo_suka', (k) => {
  k.wood({ kind: 'moku', rate: 0.6, vol: 0.9 });
  k.noise({ f: [[0, 900], [0.3, 300]], dur: 0.3, vol: 0.35 });
}, { gap: 0.1 });
registerSfx('gama_boin', (k) => {
  k.horn({ f: 74, from: 52, dur: 0.4, kind: 'tuba', vol: 1 });
  k.tone({ f: [[0, 90], [0.4, 260]], dur: 0.42, type: 'triangle', vol: 0.5 });
}, { pri: 2, gap: 0.2 });
registerSfx('gama_mu', (k) => {
  k.horn({ f: 82, from: 98, dur: 0.34, kind: 'tuba', vol: 0.9 });
}, { gap: 0.2 });
registerSfx('himo_maki', (k) => {
  for (let i = 0; i < 9; i++) k.wood({ kind: 'knock', at: i * 0.1, rate: 0.8 + i * 0.06, vol: 0.6 });
  k.bell({ kind: 'suzu', vol: 0.9 });
}, { pri: 2 });

registerSfx('kaze_mae', (k) => {
  // 風の前ぶれ。葉のかさかさ
  for (let i = 0; i < 6; i++) k.noise({ kind: 'hp', f: 3000 + i * 240, dur: 0.06, vol: 0.16 + i * 0.05, at: i * 0.1 });
  k.noise({ f: [[0, 300], [0.7, 900]], dur: 0.75, vol: 0.4, a: 0.3 });
}, { gap: 0.3 });
registerSfx('kaze_fuku', (k) => {
  k.noise({ f: [[0, 500], [0.25, 1500], [0.95, 320]], q: 1.4, dur: 1, vol: 0.95, a: 0.08 });
  k.noise({ kind: 'lp', f: [[0, 260], [0.9, 160]], dur: 1, vol: 0.7, a: 0.1 });
}, { pri: 1, gap: 0.3 });

// ======== 粒 ========
registerPart('fl_fuda', (k, x, y, a = 0) => {
  // 消えた色の紙が、足もとから散る
  for (let i = 0; i < 9; i++) {
    const p = k.add('scrap', i % 3 ? colOf(1 - a) : PAL.paperL, x + k.r(-26, 26), y + k.r(-2, 8), k.r(0.4, 0.8));
    k.shoot(p, k.r(-Math.PI, 0), k.r(60, 210));
    p.g = 320;
    p.drag = 2;
    p.vr = k.r(-8, 8);
    p.size = k.r(0.6, 1.1);
  }
});
registerPart('fl_ai', (k, x, y) => {
  k.ring(x, y - 18, 46, PAL.goldL, 0.32, 5);
  for (let i = 0; i < 9; i++) {
    const p = k.add(i % 2 ? 'star' : 'scrap', [PAL.goldL, PAL.michiL, PAL.zureL][i % 3], x, y - 18, k.r(0.4, 0.75));
    k.shoot(p, (i / 9) * TAU, k.r(120, 260));
    p.drag = 3;
    p.vr = k.r(-6, 6);
    p.size = 0.9;
  }
});
/** 相方を乗せて着地した重さで、もう1回入れ替わる。跳んでいないのに床が替わるので、理由を言葉で出す */
registerPart('fl_dosun', (k, x, y) => {
  const v = k.view;
  const p = k.draw((c, q) => {
    const u = Math.min(1, q.t / 0.1);
    const s = u < 1 ? 0.5 + u * 0.8 : 1 + 0.3 * Math.max(0, 1 - (q.t - 0.1) / 0.12);
    const alpha = Math.min(1, (q.life - q.t) / 0.2);
    c.scale(s, s);
    text(c, 'どすん!', 0, -12, { size: 25, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 5, alpha });
    text(c, '2人分の重さで、もう1回', 0, 11, { size: 14, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 4, alpha });
  }, Math.max(v.x0 + 90, Math.min(v.x1 - 90, x)), Math.max(v.y0 + 70, y - 104), 1.25);
  p.vy = -14;
  p.top = true;
  p.front = true;
});
registerPart('fl_mochi', (k, x, y, a = 8) => {
  for (let i = 0; i < a; i++) {
    const p = k.add('blob', i % 3 ? '#fff6e6' : '#ecd9c5', x + k.r(-14, 14), y, k.r(0.35, 0.7));
    k.shoot(p, k.r(-2.8, -0.35), k.r(90, 260));
    p.g = 640;
    p.size = k.r(0.5, 1);
  }
});

// ======== 出来事 ========
registerFxLook('flip_req', (f, x, y, a, b) => {
  f.play('hane_kata', a === 2 ? 0.7 : 1, a === 1 ? 0.88 : 1);
  if (b === 0 && a < 2) f.emit('ring', x, y, 18, a);
});
registerFxLook('flip', (f, x, y, a, b) => {
  f.play('hane_kachi', 1, b ? 1.19 : 1);
  f.emit('fl_fuda', x, y, b);
  f.shake(2.2);
  if (a < 2) f.squash(a, 5);
});
registerFxLook('flip_cancel', (f, x, y, a, b) => {
  if (a === b) return f.play('hane_kachi', 0.4, 1.5);
  f.play('hane_ai');
  f.emit('fl_ai', x, y);
  f.squash(0, 5);
  f.squash(1, 5);
  f.shake(1.5);
});
registerFxLook('flip_ochi', (f, x, y, a) => {
  f.play(`hane_a${a}`);
  f.emit('sweat', x, y);
  f.squash(a, 10);
});
registerFxLook('kashiwade', (f, x, y, a) => {
  f.play('kashiwade', 1, a ? 0.9 : 1);
  f.squash(a, -6);
  f.shake(2);
});
registerFxLook('benkei', (f, x, y, a) => {
  f.play('brace');
  f.emit('dust', x, y, 1);
  f.squash(a, -7);
});
registerFxLook('benkei_puru', (f, x, y, a) => {
  f.play('kero_iya', 0.3, 1.8);
  f.emit('sweat', x, y - 40, a);
});
registerFxLook('benkei_ok', (f, x, y, a) => {
  f.play('hane_ai', 0.7);
  f.emit('fl_ai', x, y, a);
});
registerFxLook('dosun', (f, x, y, a) => {
  f.play('hane_dosun');
  f.emit('dust', x, y, 1);
  f.emit('fl_dosun', x, y);
  f.squash(a, -12);
  f.shake(6);
});
for (const n of ['mochi_no', 'mochi_nobi'] as const) registerFxLook(n, (f, x, y, a) => {
  f.play('mochi_nyu', n === 'mochi_no' ? 0.6 : 0.9, n === 'mochi_no' ? 0.8 : 1);
  f.squash(a, n === 'mochi_no' ? -4 : 9);
  if (n === 'mochi_nobi') f.emit('fl_mochi', x, y, 3);
});
registerFxLook('mochi_pita', (f, x, y, a) => {
  f.play('mochi_peta', 1, 1.2);
  f.emit('fl_mochi', x, y, 8);
  f.squash(a, -10);
  f.shake(2);
});
registerFxLook('mochi_shibo', (f, x, y) => {
  f.play('mochi_nyu', 0.8, 0.6);
  f.emit('smoke', x, y);
});
registerFxLook('stand_on', (f, x, y) => {
  f.play('sonae_ok');
  f.emit('sparkle', x, y);
  f.emit('ring', x, y, 40);
});
registerFxLook('frog_fuku', (f) => f.play('kero_fuku'));
registerFxLook('frog_kero', (f, x, y) => {
  f.play('kero');
  f.emit('ring', x, y, 30);
});
registerFxLook('frog_iya', (f, x, y) => {
  f.play('kero_iya');
  f.emit('sweat', x, y);
});
registerFxLook('frog_abare', (f, x, y) => {
  f.play('kero', 1.2, 1.4);
  f.emit('star', x, y);
  f.emit('dust', x, y);
  f.shake(4);
});
registerFxLook('pot_in', (f, x, y) => {
  f.play('sonae_ok');
  f.play('kero', 0.6, 0.7);
  f.emit('confetti', x, y);
});
registerFxLook('duo_land', (f, x, y, a, b) => {
  f.play('taiko_don', b ? 1 : 0.7, b ? 1.25 : 1);
  f.emit('ring', x, y, 26, a);
  f.squash(a, -8);
});
registerFxLook('duo_kan', (f, x, y) => {
  f.play('duo_kan');
  f.emit('boom', x, y, 40);
  f.emit('confetti', x, y - 10);
  f.squash(0, 16);
  f.squash(1, 16);
  f.shake(13);
});
registerFxLook('duo_suka', (f, x, y) => {
  f.play('duo_suka');
  f.emit('smoke', x, y);
});
registerFxLook('peta', (f, x, y, a, b) => {
  f.play('mochi_peta', 1, 1 + b * 0.09);
  f.emit('fl_mochi', x, y, 6 + b * 2);
  f.squash(a, 12);
  f.shake(2 + b * 0.6);
});
registerFxLook('omochi_fuku', (f, x, y) => {
  f.play('mochi_nyu', 1.2, 0.7);
  f.play('hane_ai');
  f.emit('fl_mochi', x, y, 30);
  f.shake(9);
});
registerFxLook('omochi_up', (f, x, y) => {
  f.play('mochi_nyu', 1, 0.5);
  f.emit('dust', x, y + 30);
  f.shake(4);
});
registerFxLook('gama_jump', (f, x, y) => {
  f.play('gama_boin');
  f.emit('dust', x, y, 1);
  f.shake(9);
});
registerFxLook('gama_land', (f, x, y) => {
  f.play('hane_dosun', 1.2, 0.8);
  f.emit('dust', x - 80, y, 1);
  f.emit('dust', x + 80, y, 1);
  f.squash(0, -10);
  f.squash(1, -10);
  f.shake(13);
});
registerFxLook('gama_mu', (f, x, y) => {
  f.play('gama_mu');
  f.emit('sweat', x + 110, y);
});
registerFxLook('gama_zubu', (f, x, y) => {
  f.play('gama_mu', 0.6, 0.8);
  f.emit('smoke', x, y);
  f.shake(2);
});
registerFxLook('gama_down', (f, x, y) => {
  f.play('gama_boin', 1, 0.6);
  f.emit('splash', x, y);
  f.shake(9);
});
registerFxLook('daruma_go', (f, x, y) => {
  f.play('boss_roar', 0.8);
  f.emit('dust', x, y + 70, 1);
  f.shake(9);
});
registerFxLook('daruma_back', (f, x, y) => {
  f.play('korori_up', 1, 1.3);
  f.play('spring');
  f.emit('smoke', x, y + 60);
  f.shake(7);
});
registerFxLook('daruma_suton', (f, x, y) => {
  f.play('korori_suto', 0.7, 1.15);
  f.emit('star', x, y);
});
registerFxLook('daruma_sink', (f, x, y) => {
  f.play('splash');
  f.play('taiko_don');
  f.emit('splash', x, y);
  f.emit('confetti', x, y - 60);
  f.shake(11);
});
registerFxLook('gauge_tick', (f, x, y, a) => {
  f.play('hane_kachi', 0.4, 0.8 + a * 0.6);
  f.emit('spark', x, y);
});
registerFxLook('gauge_full', (f, x, y) => {
  f.play('sonae_ok');
  f.emit('confetti', x, y);
  f.shake(4);
});
registerFxLook('himo_tsuka', (f, x, y, a) => {
  f.play('grab');
  f.emit('ring', x, y - 14, 22, a);
  f.squash(a, 9);
});
registerFxLook('himo_maki', (f, x, y) => {
  f.play('himo_maki');
  f.emit('sparkle', x, y);
  f.shake(4);
});
registerFxLook('kaki_go', (f) => {
  f.play('hane_dosun');
  f.play('kaze_fuku', 0.8, 0.7);
  f.shake(9);
});
registerFxLook('kaki_deki', (f, x, y) => {
  f.play('taiko_don');
  f.play('duo_kan', 0.7);
  f.emit('confetti', x - 90, y);
  f.emit('confetti', x + 90, y);
  f.shake(8);
});
registerFxLook('himo_top', (f, x, y) => {
  f.play('hane_ai', 0.8);
  f.emit('star', x, y);
});
