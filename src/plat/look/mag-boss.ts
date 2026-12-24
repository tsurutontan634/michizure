// 5章 鉄くずの山と、くず鉄番長の絵。へそ(弱点)は、いまの色の N・S が大きく光る。危ない場所は「怨」の色の点線で先に見せる
import { PAL, fade, hash } from '../../art/ink.ts';
import { bubble, text } from '../../art/ui.ts';
import { ON, ON_EDGE } from '../../art/props/kit.ts';
import { T } from '../consts.ts';
import { registerEntLook, registerFxLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { BAN, heso } from '../ents/mag-boss.ts';
import { registerSfx } from '../../audio/index.ts';
import { IRON, POLC, RUST, TAU, badge, circle, clamp, face, flat, glowAt, inner, letter, pen, poly, put, putAt, rr, sin, slab, spr, stud, wire } from './mag-kit.ts';

type C2D = CanvasRenderingContext2D;
const E = { edge: 4.4, edgeCol: PAL.ink, shadow: 0.3 };

/** くず鉄を積んだ壁。鍋・歯車・板・ばね。(0,0)-(w,h) */
const heap = (w: number, h: number, seed: number) => spr(`磁屑${w}:${h}:${seed}`, -8, -8, w + 10, h + 4, () => {
  slab(0, 0, w, h, 5, IRON.d, IRON.x, IRON.m, 4, 2);
  const nx = Math.max(2, Math.round(w / 30));
  const ny = Math.round(h / 27);
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const r = hash(x + seed * 7, y + seed * 3);
      const px = ((x + 0.5) * w) / nx + (hash(y, x + seed) - 0.5) * 8;
      const py = ((y + 0.5) * h) / ny + (hash(x, y + seed + 5) - 0.5) * 6;
      const q = r < 0.3 ? RUST : r < 0.65 ? IRON : { m: '#54708a', d: '#33475c', l: '#93b2c8' };
      if (r < 0.25) {
        const p = new Path2D();
        for (let i = 0; i < 32; i++) p.lineTo(px + Math.cos((i / 32) * TAU) * (i % 4 < 2 ? 16 : 12.5), py + Math.sin((i / 32) * TAU) * (i % 4 < 2 ? 16 : 12.5));
        p.closePath();
        face(p, q.m, q.d, q.l, 2, 1);
        if (!pen.edge) inner(circle(px, py, 5), IRON.x);
      } else if (r < 0.5) {
        // 鍋
        face(poly(px - 15, py - 6, px + 15, py - 6, px + 11, py + 11, px - 11, py + 11), q.m, q.d, q.l, 2.4, 1.2);
        slab(px - 18, py - 10, 36, 6, 3, q.l, q.m, '#fff', 1.4, 0.8);
      } else if (r < 0.75) {
        slab(px - 16, py - 11, 32, 22, 3, q.m, q.d, q.l, 2.4, 1.2);
        if (!pen.edge) for (const a of [-1, 1]) for (const b of [-1, 1]) stud(px + a * 11, py + b * 6, 1.8);
      } else {
        face(circle(px, py, 14, 13), q.m, q.d, q.l, 2.6, 1.3);
        if (!pen.edge) inner(circle(px, py, 6), q.d);
      }
    }
}, E);
/** へそ。中心が原点、2×2 */
function navel(c: C2D, x: number, y: number, pol: number, on: boolean, t: number, hot = 0): void {
  const q = POLC[on ? pol : 0];
  if (on) glowAt(c, q.g, x, y, 66 + sin(t * 5) * 6, 0.8);
  putAt(c, spr(`磁臍${on ? pol : 0}`, -36, -36, 37, 38, () => {
    face(circle(0, 0, 30), IRON.m, IRON.x, IRON.l, 3, 1.6);
    if (pol > 0 || !on) face(poly(-22, -9, -9, -22, 9, -22, 22, -9, 22, 9, 9, 22, -9, 22, -22, 9), q.m, q.d, q.l, 3, 1.6);
    else face(circle(0, 0, 23), q.m, q.d, q.l, 3, 1.6);
    if (on) letter(pol, 24, '#fff');
    else if (!pen.edge) wire([-12, 0, 12, 0], q.d, 4);
  }, E), x, y, 0, 1 + hot * 0.12);
}
/** 取り込まれた人。へそから足がじたばた、残り時間の輪 */
function held(c: C2D, e: Ent, x: number, y: number, k: LookCtx): void {
  if (e.held < 0) return;
  const h = k.s.h[e.held];
  const m = e.held ? PAL.zure : PAL.michi;
  for (const s of [-1, 1]) {
    const a = sin(k.time * 22 + s * 1.4) * 12;
    c.lineCap = 'round';
    for (const [w, col] of [[13, PAL.ink], [8, m]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x + s * 8, y + 2);
      c.quadraticCurveTo(x + s * 14 - 10, y + 14, x - 20 + s * 8 + a, y + 26 - a * 0.4);
      c.stroke();
    }
  }
  put(c, badge(h.pol), x, y - 40);
  for (const [r, u, col] of [[36, e.heldT / BAN.HELD, PAL.red], [43, e.res / BAN.SAVE, PAL.goldL]] as const) {
    if (u <= 0) continue;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 8;
    c.beginPath();
    c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * u);
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 4.4;
    c.stroke();
  }
  if (Math.floor(k.time * 2) % 3) bubble(c, x, y - 58, '出して〜!', { size: 15 });
}
registerEntLook('magscrap', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h - T * ((d.navel ?? 1) + 1);
  if (e.done) {
    if (e.brk < 40) {
      // 上下に割れて沈む
      const u = (e.brk + k.v.a) / 40;
      c.save();
      c.globalAlpha *= 1 - u;
      c.beginPath();
      c.rect(e.x - 60, e.y - 20, e.w + 120, e.h + 20);
      c.clip();
      for (const s of [-1, 1]) {
        c.save();
        c.beginPath();
        c.rect(s < 0 ? e.x - 60 : x, e.y - 20, e.w / 2 + 60, e.h + 60);
        c.translate(s * u * 40, u * u * 160);
        c.clip();
        put(c, heap(e.w, e.h, 1), e.x, e.y);
        c.restore();
      }
      c.restore();
    }
    return;
  }
  put(c, heap(e.w, e.h, 1), e.x, e.y);
  navel(c, x, y, e.pol, true, k.time);
  held(c, e, x, y, k);
});

/** 番長の顔。目つきが悪いが、眉は困り気味 */
const kao = (mood: number) => spr('番顔' + mood, -58, -46, 60, 48, () => {
  slab(-50, -34, 100, 74, 20, '#8d99a6', '#56616e', '#d7dfe6', 5, 2.4);
  slab(-28, 12, 56, 24, 9, '#c9d2d9', '#8d99a6', '#fff', 2, 1);
  if (pen.edge) return;
  for (const s of [-1, 1]) {
    inner(circle(s * 22, -4, 13, mood === 2 ? 4 : 11), '#fff');
    if (mood !== 2) inner(circle(s * 22 - 5, -2, 5), ON.x);
    wire(mood === 1 ? [s * 36, -14, s * 10, -22] : [s * 36, -24, s * 9, -12], PAL.ink, 6);
    stud(s * 43, 22, 3);
  }
  wire(mood ? [-12, 26, -4, 20, 4, 27, 12, 20] : [-14, 22, 14, 22], PAL.ink, 4);
  // ほっぺの、ばつ印のばんそうこう
  wire([28, 10, 40, 18], PAL.paperL, 5);
  wire([39, 9, 29, 19], PAL.paperL, 5);
}, E);
/** 馬蹄磁石のリーゼント。左の端が S、右の端が N */
const rize = () => spr('番髪', -96, -66, 66, 40, () => {
  const p = new Path2D();
  p.moveTo(-86, 26);
  p.lineTo(-86, -10);
  p.quadraticCurveTo(-84, -56, -20, -56);
  p.quadraticCurveTo(54, -56, 56, 0);
  p.lineTo(56, 26);
  p.lineTo(28, 26);
  p.lineTo(28, 2);
  p.quadraticCurveTo(26, -28, -16, -28);
  p.quadraticCurveTo(-56, -28, -58, -4);
  p.lineTo(-58, 26);
  p.closePath();
  face(p, '#3b4252', '#20242f', '#77839a', 5, 2.6);
  slab(-88, 14, 32, 20, 3, POLC[-1].m, POLC[-1].d, POLC[-1].l, 2.4, 1.2);
  slab(26, 14, 32, 20, 3, POLC[1].m, POLC[1].d, POLC[1].l, 2.4, 1.2);
  if (pen.edge) return;
  wire([-70, -20, -56, -38, -20, -44, 20, -38], '#aeb9cc', 5);
}, E);
const kobushi = () => spr('番拳', -44, -36, 46, 36, () => {
  slab(4, -20, 36, 40, 6, IRON.d, IRON.x, IRON.m, 3, 1.4);
  slab(-36, -29, 52, 58, 15, RUST.m, RUST.d, RUST.l, 5, 2.4);
  if (!pen.edge) for (const y of [-14, 0, 14]) wire([-35, y, -10, y], RUST.d, 3.4);
  for (const y of [-19, 0, 19]) face(circle(-31, y, 7), IRON.l, IRON.d, '#fff', 1.6, 0.8);
}, E);
/** 危ない範囲の点線 */
function danger(c: C2D, x: number, y: number, w: number, h: number, t: number): void {
  c.save();
  c.fillStyle = fade(ON.r, 0.16 + 0.1 * sin(t * 22));
  c.fillRect(x, y, w, h);
  c.setLineDash([10, 8]);
  c.lineDashOffset = -t * 60;
  c.strokeStyle = ON_EDGE;
  c.lineWidth = 3;
  c.strokeRect(x, y, w, h);
  c.restore();
}
const SAY: Record<string, string[]> = {
  wait: ['来たな、赤いの、青いの'], pull0: ['集合!'], fist0: ['歯ァ、くいしばれ!'], arm0: ['頭が高い!'], rain0: ['鍋でもかぶっとけ!'], open: ['はあ、はあ……'], head0: ['頭突きだ!'], stuck: ['ぬ、抜けん……'], hand0: ['かゆい……'],
};
registerEntLook('magtsuno', (c, e, _d, k, layer) => {
  if (layer !== 'mid' || e.off) return;
  const pol = e.side ? 1 : -1;
  const x = e.x + e.w / 2;
  glowAt(c, POLC[pol].g, x, e.y, 44, 0.6 + 0.2 * sin(k.time * 6));
  put(c, spr('番角' + pol, -30, -8, 31, 42, () => {
    const q = POLC[pol];
    slab(-24, 0, 48, 32, 4, q.m, q.d, q.l, 3, 1.6);
    if (pen.edge) return;
    pen.c.save();
    pen.c.translate(0, 17);
    letter(pol, 17, '#fff');
    pen.c.restore();
  }, E), x, e.y);
});

registerEntLook('bancho', (c, e, d, k, layer) => {
  const t = k.time;
  const L = e.bx - T * (d.len ?? 20);
  if (layer === 'hud') {
    // 体力
    if (!e.hud || e.done || e.form > 2) return;
    c.fillStyle = fade(PAL.ink, 0.82);
    c.fill(rr(340, 44, 280, 28, 14));
    text(c, 'くず鉄番長', 356, 59, { size: 15, base: 'middle', color: PAL.paperL, font: 'head' });
    for (let i = 0; i < e.max; i++) {
      c.fillStyle = i < e.hp ? (e.hurt > 0 && Math.floor(t * 16) % 2 ? '#fff' : ON.r) : '#4d5563';
      c.fill(rr(462 + (i * 146) / e.max, 51, 146 / e.max - 6, 14, 5));
    }
    return;
  }
  if (e.mode === 'wait' && k.s.sec < e.sec && e.form > 2) return;
  const say = SAY[e.mode as string];
  if (e.form === 3) {
    if (layer !== 'front' || (e.mode !== 'hand0' && e.mode !== 'hand')) return;
    const [a, b] = (d.lanes ?? [[10, 12], [16, 18]])[e.lane];
    const y = e.by - b * T;
    danger(c, e.x, y, e.w, (b - a) * T, t);
    const u = e.mode === 'hand' ? clamp((e.t0 + k.v.a) / BAN.HAND, 0, 1) : -0.12 + sin(t * 20) * 0.02;
    putAt(c, kobushi(), e.x + e.w * (1.15 - u * 1.4), y + ((b - a) * T) / 2, 0, 1.15);
    if (e.mode === 'hand0') bubble(c, e.x + e.w / 2, y - 8, 'かゆい……', { size: 16 });
    return;
  }
  if (e.form === 4) {
    const len = T * (d.len ?? 9);
    const x = e.bx + len / 2 + T / 2;
    if (layer === 'mid') {
      if (e.mode === 'head0') {
        const u = clamp(e.t0 / BAN.HEAD0, 0, 1);
        c.fillStyle = fade(PAL.ink, 0.2 + u * 0.4);
        c.beginPath();
        c.ellipse(x, e.by, len * 0.3 + u * len * 0.35, 9, 0, 0, TAU);
        c.fill();
        danger(c, e.bx - T * 0.5, e.by - T * 2, len + T * 2, T * 2, t);
      }
      const sit = e.mode === 'stuck' || e.mode === 'up';
      const y = sit ? e.by - e.up : e.mode === 'end' ? 0 : e.by - T * 9 + (e.mode === 'head0' ? (e.t0 / BAN.HEAD0) ** 6 * T * 9 : 0);
      if (e.mode === 'end') return;
      // 逆さの頭と、2本の角をつなぐリーゼント
      c.save();
      c.translate(x, y - T * 0.4);
      c.lineCap = 'butt';
      for (const [w, col] of [[40, PAL.ink], [31, '#3b4252'], [7, '#77839a']] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(-len / 2 + T * 0.6, 0);
        c.bezierCurveTo(-len / 2 + T * 1.7, -T * 0.2, -len / 2 + T * 1.1, -T * 2.6, 0, -T * 2.6);
        c.bezierCurveTo(len / 2 - T * 1.1, -T * 2.6, len / 2 - T * 1.7, -T * 0.2, len / 2 - T * 0.6, 0);
        c.stroke();
      }
      putAt(c, kao(sit ? 2 : 0), 0, -T * 4 + sin(t * (sit ? 30 : 3)) * (sit ? 1.6 : 3), 0, 1.2, -1.2);
      c.restore();
    }
    if (layer === 'front') {
      if (e.mode === 'up' && e.up >= T * 9 - 1) {
        const u = 1 + sin(t * 12) * 0.06;
        text(c, 'せーの!', x, e.by - e.up - T * 1.6, { size: 46 * u, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 12, font: 'head' });
      } else if (say && e.t0 < 70) bubble(c, x + T * 3.4, e.by - e.up - T * 3.6, say[0], { size: 18 });
    }
    return;
  }
  const n = heso(e);
  const nx = n.x + T;
  const ny = n.y + T;
  const down = e.done;
  if (layer === 'mid') {
    if (down && e.t0 > 0 && k.s.sec > e.sec) return;
    const sh = e.hurt > 0 ? sin(t * 90) * 5 : 0;
    const bob = sin(t * 2.4) * 2 + (e.mode === 'open' ? 5 : 0);
    // 予告
    if (e.mode === 'fist0') danger(c, L, e.by - T * 2, e.x - L, T * 1.7, t);
    if (e.mode === 'arm0') danger(c, L, e.by - T * 3, e.x - L, T * 1.6, t);
    if (e.mode === 'pull0' || e.mode === 'pull') {
      // 引き寄せる線。番長の色
      const q = POLC[e.pol];
      const a = e.mode === 'pull' ? 0.9 : 0.4;
      c.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const u = (t * (e.mode === 'pull' ? 1.6 : 0.7) + i / 9) % 1;
        const x = L + (e.x - L) * u;
        const y = e.by - 14 - ((i * 53) % 150) * (1 - u * 0.5);
        c.strokeStyle = fade(i % 2 ? q.l : q.m, a * Math.min(1, u * 4));
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 34, y + 3);
        c.stroke();
      }
    }
    const top = e.y + (down ? 40 : 0);
    put(c, heap(e.w, e.h - (down ? 40 : 0), 3), e.x + sh, top + (down ? 0 : bob * 0.3));
    const fx = e.x + e.w / 2 - 8 + sh;
    const fy = top - 12 + bob;
    putAt(c, kao(down ? 2 : e.mode === 'open' ? 1 : 0), fx, fy, down ? 0.3 : 0);
    putAt(c, rize(), fx - 8, fy - 38, down ? 0.4 : e.mode === 'pull0' || e.mode === 'pull' ? sin(t * 30) * 0.04 - 0.08 : sin(t * 2) * 0.02);
    if (e.mode === 'pull0' || e.mode === 'pull') {
      glowAt(c, POLC[e.pol].g, fx - 60, fy - 30, 70, 0.8);
      putAt(c, badge(e.pol), fx - 8, fy - 112, 0, 1.7);
    }
    const on = e.mode === 'open' && !down;
    const blink = e.form === 2 && on && e.t0 > BAN.SWAP - BAN.BLINK && e.t0 < BAN.SWAP && Math.floor(t * 10) % 2;
    navel(c, nx + sh, ny, blink ? -e.pol : e.pol, on, t, e.hurt > 0 ? 1 : 0);
    held(c, e, nx, ny, k);
  }
  if (layer !== 'front') return;
  if (e.mode === 'fist0') putAt(c, kobushi(), e.ax + T + 22 + sin(t * 40) * 3, e.ay + T, 0);
  if (e.mode === 'fist') putAt(c, kobushi(), e.ax + T, e.ay + T, 0);
  if (e.mode === 'arm') {
    slabLine(c, e.x + 20, e.ay + T * 0.8, e.ax + T);
    putAt(c, kobushi(), e.ax + T, e.ay + T * 0.8, 0, 0.95);
  }
  for (let r = 0; r < e.rocks.length; r += 2) {
    const x = e.rocks[r] + T / 2;
    const y = e.rocks[r + 1] + T / 2;
    if (e.mode === 'rain0' || y < e.by - T) {
      const u = e.mode === 'rain0' ? clamp(e.t0 / BAN.PRE, 0, 1) : 1;
      danger(c, e.rocks[r] + 2, e.by - 8, T - 4, 8, t);
      c.fillStyle = fade(PAL.ink, 0.25 + u * 0.4);
      c.beginPath();
      c.ellipse(x, e.by - 3, 8 + u * 12, 5, 0, 0, TAU);
      c.fill();
    }
    if (e.mode !== 'rain0') putAt(c, nabe(), x, y, e.mode === 'pull' ? t * 9 : 0);
  }
  if (say && e.t0 < 80 && !down) bubble(c, e.x - 70, e.y + 4, say[0], { size: 18 });
  else if (down && e.t0 < 200) bubble(c, e.x - 70, e.y + 30, 'や、やるじゃねえか……', { size: 18 });
});
const nabe = () => spr('番鍋', -20, -20, 21, 20, () => {
  face(poly(-14, -5, 14, -5, 11, 14, -11, 14), RUST.m, RUST.d, RUST.l, 2.6, 1.3);
  slab(-17, -10, 34, 7, 3, IRON.l, IRON.d, '#fff', 1.6, 0.8);
  flat(circle(0, -13, 4), IRON.d);
}, { edge: 3.6, edgeCol: ON_EDGE });
function slabLine(c: C2D, x0: number, y: number, x1: number): void {
  c.lineCap = 'butt';
  for (const [w, col] of [[36, PAL.ink], [28, IRON.m], [6, IRON.l]] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x1, y);
    c.stroke();
  }
}

// ── 音と粒 ──
registerSfx('ban_ya', (k) => { k.voice({ say: 'o', dur: 0.34, pitch: [[0, 150], [0.3, 210], [1, 110]], growl: 1, size: 1.7, vol: 1.3 }); }, { gap: 0.2 });
registerSfx('ban_ita', (k) => { k.bell({ kind: 'gong', rate: 1.2, dur: 1.4, vol: 1.2 }); k.voice({ say: 'a', dur: 0.4, pitch: [[0, 260], [1, 130]], growl: 1, size: 1.6, vol: 1.2 }); k.grains({ kind: 'stone', dur: 0.5, n: 24, vol: 0.9 }); }, { gap: 0.2 });
registerFxLook('mag_wareta', (f, x, y, pol, h) => {
  f.play('ban_ita');
  f.play('mag_don');
  f.emit('mag_chiri', x, y, pol, 2);
  f.emit('ring', x, y, 110);
  for (let i = 0; i < 4; i++) f.emit('mag_kuzu', x, y + h * 0.4 - (h * i) / 4, 9, 2);
  f.shake(10);
});
registerFxLook('mag_baku', (f, x, y, i) => { f.play('mag_gakin'); f.play('ban_ya', 0.8, 1.3); f.emit('mag_kuzu', x, y, 6); f.squash(1 - i, 6); f.shake(5); });
registerFxLook('mag_nuku', (f, x, y, u) => { f.play('mag_kikori', 0.9, 0.7 + u * 0.7); f.emit('mag_hibana', x, y, 4); });
registerFxLook('mag_nuketa', (f, x, y, i) => { f.play('mag_boyon'); f.play('mag_akita', 0.7); f.emit('mag_kuzu', x, y, 8); f.squash(i, 14); f.shake(4); });
registerFxLook('mag_itai', (f, x, y, hp, pol) => { f.play('ban_ita', 1, hp ? 1 : 0.8); f.emit('mag_chiri', x, y, pol, 2); f.emit('mag_kuzu', x, y, 16); f.emit('ring', x, y, 100); f.shake(11); });
registerFxLook('mag_taosu', (f, x, y) => { f.play('ban_ita', 1.1, 0.7); f.emit('boom', x, y, 90); for (const o of [-60, 0, 60]) f.emit('mag_kuzu', x + o, y, 12, 3); f.emit('confetti', x, y - 80); f.shake(15); });
registerFxLook('mag_atsumare', (f) => f.play('mag_suu', 0.5));
registerFxLook('mag_dosa', (f, x, y) => { f.play('mag_gakin', 0.6); f.emit('mag_kuzu', x, y, 4); f.emit('dust', x, y); f.shake(2); });
registerFxLook('mag_oreta', (f, x, y) => { f.play('mag_goon3', 1); f.play('ban_ita', 1.1, 0.8); f.emit('boom', x, y, 90); f.emit('mag_shogeki', x, y, 0, 1); f.emit('mag_shogeki', x, y, Math.PI, -1); for (const o of [-120, 0, 120]) { f.emit('mag_kuzu', x + o, y, 14, 3); f.emit('confetti', x + o, y); } f.shake(18); });
/** a: 技の番号(mag-boss.ts の next の並び) b: 形態 */
registerFxLook('mag_waza', (f, x, y, n) => {
  if (n === 0) f.play('ban_ya'), f.play('mag_bi');
  else if (n === 2 || n === 4 || n === 6 || n === 10) f.play('mag_bi'), f.play('ban_ya', 0.7, 1.1);
  else if (n === 3 || n === 5 || n === 11) f.play('mag_don', 0.8, 0.8), f.shake(4);
  else if (n === 8) f.play('mag_kachi'), f.emit('smoke', x, y);
  else if (n === 12) f.play('ban_ya', 1, 0.8);
  else if (n === 13) f.play('mag_goon1', 0.8), f.emit('boom', x, y, 40), f.shake(14);
  else if (n === 14) f.play('mag_uuu', 0.8);
});
