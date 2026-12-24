// 5章の部品の絵。鉄は冷たい灰、火と鐘は金。触ると危ない物(蒸気・火柱・くぎ虫)は、ほかの章と同じ「怨」の縁取り
import { PAL, fade, mix } from '../../art/ink.ts';
import { text } from '../../art/ui.ts';
import { ON, ON_EDGE } from '../../art/props/kit.ts';
import { drawSignal } from '../../art/props.ts';
import { T } from '../consts.ts';
import { registerEntLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { TL, tileAt } from '../level.ts';
import { swapPol } from '../rules/mag.ts';
import { IRON, POLC, RUST, TAU, circle, clamp, face, flame, flat, glowAt, inner, letter, pen, plate, poly, put, putAt, rr, sin, slab, spr, stud, wire } from './mag-kit.ts';

type C2D = CanvasRenderingContext2D;
/** 補間した位置 */
export function lerpAt(e: Ent, k: LookCtx): { x: number; y: number } {
  const p = k.prev.e.find((q) => q.id === e.id);
  if (!p || Math.abs(p.x - e.x) + Math.abs(p.y - e.y) > 60) return { x: e.x, y: e.y };
  return { x: p.x + (e.x - p.x) * k.v.a, y: p.y + (e.y - p.y) * k.v.a };
}
const BR = { m: '#c08a3a', d: '#7a4a24', l: '#f0cf82', x: '#4a2a1c' };

/** 大鐘 */
const gong = (w: number, h: number) => spr(`磁鐘${w}:${h}`, -w / 2 - 10, -14, w / 2 + 12, h + 10, () => {
  const W = w / 2;
  slab(-10, -10, 20, 14, 5, IRON.m, IRON.d, IRON.l, 2, 1);
  const p = new Path2D();
  p.moveTo(-W * 0.62, 8);
  p.quadraticCurveTo(-W * 0.6, 0, -W * 0.3, 0);
  p.lineTo(W * 0.3, 0);
  p.quadraticCurveTo(W * 0.6, 0, W * 0.62, 8);
  p.lineTo(W * 0.78, h * 0.72);
  p.quadraticCurveTo(W * 0.84, h * 0.86, W, h);
  p.lineTo(-W, h);
  p.quadraticCurveTo(-W * 0.84, h * 0.86, -W * 0.78, h * 0.72);
  p.closePath();
  face(p, BR.m, BR.d, BR.l, 6, 2.6);
  if (pen.edge) return;
  for (const y of [h * 0.2, h * 0.62, h * 0.7]) wire([-W * 0.74, y, W * 0.74, y], BR.d, 2);
  for (const x of [-0.42, -0.14, 0.14, 0.42]) for (const y of [0.32, 0.46]) stud(W * x, h * y, 3.2, BR.m, BR.x, BR.l);
  inner(circle(0, h * 0.86, 7), BR.d);
  inner(circle(-1, h * 0.86 - 1, 5), BR.l);
}, { edge: 4, edgeCol: PAL.ink, shadow: 0.35 });
registerEntLook('maggong', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const at = lerpAt(e, k);
  const x = at.x + e.w / 2;
  // レールと滑車
  const st = d.stops ?? [0, 3, -3];
  const x0 = e.bx + Math.min(...st) * T - 10;
  const x1 = e.bx + Math.max(...st) * T + e.w + 10;
  c.fillStyle = PAL.ink;
  c.fillRect(x0, at.y - 27, x1 - x0, 9);
  c.fillStyle = IRON.m;
  c.fillRect(x0 + 1.5, at.y - 25.5, x1 - x0 - 3, 3.4);
  const swing = e.swing > 0 ? sin(k.time * 17) * 0.16 * (e.swing / 60) : sin(k.time * 1.3) * 0.012;
  putAt(c, spr('磁滑車', -12, -10, 13, 12, () => { slab(-9, -7, 18, 14, 4, IRON.m, IRON.d, IRON.l, 2, 1); if (!pen.edge) stud(0, 0, 3); }, { edge: 3, edgeCol: PAL.ink }), x, at.y - 21, 0);
  // 次に動く場所の、薄い影
  if (!e.done && e.swing > 0 && e.n < st.length) {
    c.save();
    c.setLineDash([6, 6]);
    c.lineDashOffset = -k.time * 40;
    c.strokeStyle = fade(PAL.goldL, 0.8);
    c.lineWidth = 2.5;
    c.strokeRect(e.bx + st[e.n] * T + 5, e.y + 4, e.w - 10, e.h - 8);
    c.restore();
  }
  putAt(c, gong(e.w, e.h), x, at.y - 14, swing);
  // 数え玉。鳴らした数だけ光る
  const need = d.need ?? 3;
  for (let i = 0; i < need; i++) {
    const on = i < e.n || e.done;
    const px = x + (i - (need - 1) / 2) * 22;
    const py = at.y - 42;
    if (on) glowAt(c, PAL.goldL, px, py, 20, 0.8);
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(px, py, 8.5, 0, TAU);
    c.fill();
    c.fillStyle = on ? PAL.gold : '#4d5563';
    c.beginPath();
    c.arc(px, py, 6, 0, TAU);
    c.fill();
  }
  if (!e.done && !e.swing) {
    // ここに当てる、の矢印
    const u = (k.time * 1.6) % 1;
    c.fillStyle = fade(PAL.goldL, 0.85 * (1 - u));
    c.beginPath();
    const y = at.y + e.h + 40 - u * 22;
    c.moveTo(x - 11, y);
    c.lineTo(x, y - 12);
    c.lineTo(x + 11, y);
    c.lineTo(x + 5, y);
    c.lineTo(x + 5, y + 9);
    c.lineTo(x - 5, y + 9);
    c.lineTo(x - 5, y);
    c.fill();
  }
});

/** 引き出しの板 */
registerEntLook('magita', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const W = T * (d.w ?? 4);
  if (e.o < 1) {
    // 出てくる場所の点線
    c.save();
    c.setLineDash([7, 6]);
    c.strokeStyle = fade(PAL.paperL, 0.55);
    c.lineWidth = 2;
    c.strokeRect(e.bx + 2, e.y + 2, W - 4, 11);
    c.restore();
  }
  const rx = d.from === 'R' ? e.bx + W : e.bx;
  if (d.ch !== undefined) drawSignal(c, d.ch, rx + (d.from === 'R' ? -12 : 12), e.y + 27, !!e.op);
  if (e.w < 4) return;
  c.save();
  c.beginPath();
  c.rect(e.x - 3, e.y - 6, e.w + 6, 30);
  c.clip();
  // 板の先が見えるように、根もとの側から押し出される
  const s = spr(`磁引板${W}`, -3, -4, W + 4, 20, () => {
    slab(0, 0, W, 13, 2.5, IRON.m, IRON.d, IRON.l, 2.4, 1.4);
    if (pen.edge) return;
    for (let x = 8; x < W; x += 32) for (const q of [0, 16]) stud(x + q, 7, 1.8, IRON.l, IRON.d, '#fff');
    inner(rr(0, 0, W, 2.4, 1), '#dbe3ec');
  }, { edge: 3, edgeCol: PAL.ink, shadow: 0.3 });
  put(c, s, d.from === 'R' ? e.x : e.x + e.w - W, e.y);
  c.restore();
});

/** 触れると点く提灯 */
const lamp = (on: number) => spr('磁提灯' + on, -15, -20, 16, 18, () => {
  slab(-6, -17, 12, 5, 1.5, IRON.m, IRON.d, IRON.l, 1, 0.6);
  face(circle(0, -1, 11.5, 11), on ? '#ffc24a' : '#6b5f63', on ? '#d97b28' : '#473d44', on ? '#fff0b8' : '#8a7f83', 2.6, 1.4);
  if (!pen.edge) for (const y of [-6, -1, 4]) wire([-10, y, 0, y + 1.4, 10, y], on ? '#d97b28' : '#473d44', 1.4);
  slab(-6, 9, 12, 4.4, 1.5, IRON.m, IRON.d, IRON.l, 1, 0.6);
}, { edge: 3.4, edgeCol: PAL.ink, shadow: 0.3 });
registerEntLook('maglamp', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h / 2;
  const time = d.time ?? 300;
  const on = e.tm > 0;
  if (on) glowAt(c, '#ffb84a', x, y, 62, e.tm < 60 && Math.floor(k.time * 8) % 2 ? 0.35 : 0.85);
  putAt(c, lamp(on ? 1 : 0), x, y, sin(k.time * 2 + e.x) * 0.06, on ? 1.08 : 1);
  if (on) {
    c.strokeStyle = PAL.ink;
    c.lineWidth = 5.5;
    c.beginPath();
    c.arc(x, y, 19, 0, TAU);
    c.stroke();
    c.strokeStyle = e.tm < 60 ? PAL.red : PAL.goldL;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + (TAU * e.tm) / time);
    c.stroke();
  } else {
    // さわって、の合図
    const u = (k.time * 0.9 + e.x * 0.01) % 1;
    c.strokeStyle = fade('#ffd98a', 0.9 * (1 - u));
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(x, y, 14 + u * 10, 0, TAU);
    c.stroke();
  }
  if (d.ch !== undefined) drawSignal(c, d.ch, x, y - 32, on);
});

/** 蒸気と火柱 */
const nozzle = (fire: number, w: number) => spr(`磁口${fire}:${w}`, -w / 2 - 5, -14, w / 2 + 6, 5, () => {
  slab(-w / 2, -8, w, 10, 2, fire ? RUST.m : IRON.m, fire ? RUST.d : IRON.d, fire ? RUST.l : IRON.l, 2, 1);
  slab(-w / 2 + 3, -12, w - 6, 5, 2, ON.m, ON.d, ON.r, 1.2, 0.7);
}, { edge: 3, edgeCol: PAL.ink });
registerEntLook('magjet', (c, e, d, k, layer) => {
  const fire = d.kind === 'fire';
  const x = e.x + e.w / 2;
  const base = e.y + e.h;
  if (layer === 'mid') {
    const sh = e.pre ? sin(k.time * 60) * 1.8 : 0;
    if (e.pre) {
      glowAt(c, fire ? '#ff8a3a' : '#ffffff', x, base - 10, 36, 0.8);
      c.fillStyle = fade(ON_EDGE, 0.3 + 0.2 * sin(k.time * 24));
      c.fillRect(e.x, e.y, e.w, e.h);
    }
    putAt(c, nozzle(fire ? 1 : 0, e.w + 8), x + sh, base, 0);
    if (!e.lit) {
      // どこまで噴くか
      c.strokeStyle = fade(ON_EDGE, 0.55);
      c.lineWidth = 2;
      c.setLineDash([4, 7]);
      c.beginPath();
      c.moveTo(x - 9, e.y);
      c.lineTo(x + 9, e.y);
      c.stroke();
      c.setLineDash([]);
    }
  }
  if (layer !== 'front' || !e.lit) return;
  const t = k.time;
  // 噴流。縁を「怨」の色で囲って、触れてはいけない形を見せる
  const L = (o: number, amp: number) => {
    c.beginPath();
    const n = Math.ceil(e.h / 14);
    for (let i = 0; i <= n; i++) {
      const y = base - (e.h * i) / n;
      c.lineTo(x - e.w / 2 + o + sin(i * 1.7 + t * 26) * amp, y);
    }
    for (let i = n; i >= 0; i--) {
      const y = base - (e.h * i) / n;
      c.lineTo(x + e.w / 2 - o + sin(i * 1.9 - t * 24) * amp, y);
    }
    c.closePath();
  };
  c.save();
  L(-2.5, 2.4);
  c.fillStyle = ON_EDGE;
  c.fill();
  L(0.6, 2);
  c.fillStyle = fire ? '#e2541f' : '#a9b7c3';
  c.fill();
  L(4, 1.8);
  c.fillStyle = fire ? '#ffab2e' : '#e6edf1';
  c.fill();
  L(e.w * 0.36, 1.4);
  c.fillStyle = fire ? '#fff0b0' : '#ffffff';
  c.fill();
  for (let i = 0; i < 5; i++) {
    const u = (t * 2.4 + i * 0.21) % 1;
    const y = base - e.h * u;
    c.fillStyle = fire ? '#fff0b0' : '#ffffff';
    c.beginPath();
    c.ellipse(x + sin(i * 9 + t * 9) * 5, y, 3, 9, 0, 0, TAU);
    c.fill();
  }
  c.fillStyle = fire ? '#ffab2e' : '#e6edf1';
  c.strokeStyle = ON_EDGE;
  c.lineWidth = 2.4;
  for (const [o, r] of [[-9, 8], [9, 8], [0, 11]]) {
    c.beginPath();
    c.arc(x + o, e.y + 4 + sin(t * 20 + o) * 2, r, Math.PI, TAU);
    c.fill();
    c.stroke();
  }
  c.restore();
});

/** 吊り金具 */
const clamp0 = (pol: number) => spr('磁金具' + pol, -22, -24, 23, 22, () => {
  const q = POLC[pol];
  slab(-6, -21, 12, 12, 3, IRON.m, IRON.d, IRON.l, 1.6, 1);
  slab(-14, -13, 28, 14, 4, IRON.m, IRON.d, IRON.l, 2.4, 1.2);
  face(poly(-17, 0, 17, 0, 17, 14, 8, 14, 8, 8, -8, 8, -8, 14, -17, 14), q.m, q.d, q.l, 2, 1);
  if (pen.edge) return;
  inner(rr(-17, 11, 9, 4, 0), PAL.paperL);
  inner(rr(8, 11, 9, 4, 0), PAL.paperL);
  const c = pen.c;
  c.save();
  c.translate(0, -5.6);
  if (pol) letter(pol, 8.5, '#fff');
  else for (const x of [-6, 0, 6]) wire([x - 2, 3, x + 2, -3], IRON.d, 2);
  c.restore();
}, { edge: 3.6, edgeCol: PAL.ink, shadow: 0.3 });
function chainLine(c: C2D, x0: number, y0: number, x1: number, y1: number): void {
  c.save();
  c.strokeStyle = PAL.ink;
  c.lineWidth = 6.4;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
  c.strokeStyle = IRON.l;
  c.lineWidth = 3;
  c.setLineDash([7, 4]);
  c.stroke();
  c.restore();
}
registerEntLook('maghook', (c, e, d, k, layer) => {
  if (layer !== 'mid' || !e.mf) return;
  const at = lerpAt(e, k);
  const x = at.x + 16;
  const y = at.y;
  if (d.mode === 'swing') {
    chainLine(c, e.bx, e.by, x, y + 12);
    putAt(c, spr('磁支点', -16, -14, 17, 16, () => { slab(-13, -10, 26, 20, 5, IRON.m, IRON.d, IRON.l, 2.4, 1.2); if (!pen.edge) stud(0, 0, 5); }, { edge: 3.4, edgeCol: PAL.ink }), e.bx, e.by, 0);
  } else {
    // レールは動ける範囲ぶん。金具の上 rail タイル
    const top = e.by - (d.rail ?? 1.2) * T + Math.min(0, (d.wire?.[0] ?? 0) * T);
    const L = d.mode === 'drive' || d.mode === 'cross' ? (d.range ?? [0, 20]) : d.mode ? [Math.min(0, d.len ?? 20), Math.max(0, d.len ?? 20)] : [0, 0];
    if (!d.at) {
      const x0 = e.bx + L[0] * T;
      const x1 = e.bx + (L[1] + 1) * T;
      c.fillStyle = PAL.ink;
      c.fillRect(x0 - 3, top - 5, x1 - x0 + 6, 10);
      c.fillStyle = IRON.m;
      c.fillRect(x0 - 1, top - 3, x1 - x0 + 2, 3);
      // 色の変わる所を、レールの下の帯で前もって見せる
      if (d.zones) {
        const z = [[0, d.pol ?? 1], ...d.zones] as [number, number][];
        z.forEach(([zx, p], i) => {
          const a = e.bx + zx * T;
          const b = i + 1 < z.length ? e.bx + z[i + 1][0] * T : x1;
          const w = Math.round(b - a);
          if (w > 12) putAt(c, plate(p, w, 16), a + w / 2, top + 21, 0);
          if (p && w > 60) putAt(c, spr('磁帯字' + p, -9, -9, 9, 9, () => letter(p, 11, '#fff'), { edge: 0 }), a + w / 2, top + 13, 0);
        });
      }
    }
    chainLine(c, x, top, x, y + 10);
    putAt(c, spr('磁車', -13, -8, 14, 10, () => { slab(-10, -5, 20, 10, 4, IRON.m, IRON.d, IRON.l, 1.6, 1); if (!pen.edge) for (const q of [-5, 5]) stud(q, 0, 2.2); }, { edge: 3, edgeCol: PAL.ink }), x, top, 0);
  }
  // つかめる合図の、下向きの磁力
  if (e.who < 0) {
    const q = POLC[e.mpol];
    for (let i = 0; i < 2; i++) {
      const u = (k.time * 1.1 + i * 0.5) % 1;
      c.strokeStyle = fade(q.l, 0.8 * (1 - u));
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(x, y + 24, 8 + (1 - u) * 16, 0.5, Math.PI - 0.5);
      c.stroke();
    }
  }
  putAt(c, clamp0(e.mpol), x, y + 18, 0);
});

/** 金具の上を走る、運転席の籠 */
registerEntLook('magcart', (c, e, d, k, layer) => {
  if (layer !== 'back' && layer !== 'front') return;
  const w = T * (d.w ?? 4);
  const x = lerpAt(e, k).x + w / 2;
  if (layer === 'back') {
    putAt(c, spr('磁籠奥' + w, -w / 2 - 6, -66, w / 2 + 8, 20, () => {
      for (const q of [-w / 2 + 6, w / 2 - 6]) slab(q - 3, -56, 6, 58, 2, IRON.m, IRON.d, IRON.l, 2, 1);
      face(poly(-w / 2 - 2, -52, -w / 2 + 8, -62, w / 2 - 8, -62, w / 2 + 2, -52), RUST.m, RUST.d, RUST.l, 2.4, 1.2);
      slab(-w / 2, 0, w, 14, 3, IRON.m, IRON.d, IRON.l, 2.4, 1.2);
      if (pen.edge) return;
      for (let q = -w / 2 + 14; q < w / 2 - 6; q += 22) stud(q, 7, 2.4);
    }, { edge: 3.6, edgeCol: PAL.ink, shadow: 0.3 }), x, e.y, 0);
  } else {
    // 手前の柵
    putAt(c, spr('磁籠前' + w, -w / 2 - 6, -26, w / 2 + 8, 6, () => {
      slab(-w / 2 + 2, -20, w - 4, 5, 2, RUST.m, RUST.d, RUST.l, 1.6, 1);
      for (let q = -w / 2 + 6; q <= w / 2 - 5; q += (w - 12) / 6) slab(q - 2, -17, 4, 18, 1, RUST.m, RUST.d, RUST.l, 1.4, 1);
    }, { edge: 2.6, edgeCol: PAL.ink }), x, e.y, 0);
  }
});

/** 色の変わる範囲。地形の磁石を、いまの色の板でおおう */
registerEntLook('magswap', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x0 = Math.round(e.x / T);
  const y0 = Math.round(e.y / T);
  const lv = k.lv;
  const open = (x: number, y: number) => {
    const q = tileAt(lv, x, y);
    return q === 0 || q === TL.LIQUID || q === TL.ONEWAY;
  };
  const blink = e.warn && Math.floor(k.time * 7) % 2;
  for (let y = y0; y < y0 + e.h / T; y++)
    for (let x = x0; x < x0 + e.w / T; x++) {
      const t = tileAt(lv, x, y);
      if (t !== TL.MAG_N && t !== TL.MAG_S) continue;
      const base = t === TL.MAG_N ? 1 : -1;
      const p = blink ? -swapPol(e, base) || 0 : swapPol(e, base);
      const q = POLC[p];
      const X = x * T;
      const Y = y * T;
      c.fillStyle = q.d;
      c.fillRect(X, Y, T, T);
      c.fillStyle = mix(q.m, q.d, 0.35);
      c.fillRect(X + 2, Y + 2, T - 4, T - 4);
      // 開いた面に、縞の板
      if (open(x, y - 1)) putAt(c, plate(p, T, 14), X + 16, Y, Math.PI);
      if (open(x, y + 1)) putAt(c, plate(p, T, 14), X + 16, Y + T, 0);
      if (open(x - 1, y)) putAt(c, plate(p, T, 14), X, Y + 16, Math.PI / 2);
      if (open(x + 1, y)) putAt(c, plate(p, T, 14), X + T, Y + 16, -Math.PI / 2);
      if (p) putAt(c, spr('磁帯字' + p, -9, -9, 9, 9, () => letter(p, 11, '#fff'), { edge: 0 }), X + 16, Y + 16, 0);
    }
});
registerEntLook('magfuda', (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  if (d.kind === 'arrow') {
    // 運転席の、左右と色の案内
    const q = d.to as string;
    put(c, spr('磁矢' + q, -22, -22, 24, 24, () => {
      face(rr(-17, -17, 34, 34, 4), PAL.paperL, '#d8c6a6', '#fffdf2', 3, 1.4);
      if (pen.edge) return;
      const s = q === 'L' ? -1 : 1;
      flat(poly(-11 * s, -5, 1 * s, -5, 1 * s, -12, 12 * s, 0, 1 * s, 12, 1 * s, 5, -11 * s, 5), PAL.ink);
    }, { edge: 4, edgeCol: PAL.ink, shadow: 0.35 }), e.x + e.w / 2, e.y + e.h / 2);
    return;
  }
  const pair = d.kind === 'pair';
  const w = d.who as number;
  put(c, spr(`磁貼紙${pair ? 'p' : w}`, -34, -36, 36, 38, () => {
    face(rr(-28, -30, 56, 60, 2), PAL.paperL, '#d8c6a6', '#fffdf2', 3, 1.4);
    if (pen.edge) return;
    if (pair) {
      for (const [x, p] of [[-13, 1], [13, -1]]) flat(circle(x, -8, 10), POLC[p].m);
      wire([-3, -8, 3, -8], PAL.ink, 3);
    } else {
      flat(circle(0, -8, 13), w ? PAL.zure : PAL.michi);
      wire([-15, -23, 15, 7], PAL.red, 5);
    }
  }, { edge: 4, edgeCol: PAL.ink, shadow: 0.35 }), e.x + e.w / 2, e.y + e.h / 2);
  text(c, pair ? '2人でC' : 'C 禁止', e.x + e.w / 2, e.y + e.h / 2 + 19, { size: 13, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
  void k;
});

registerEntLook('maglever', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  const u = e.cd > 10 ? 1 - (e.cd - 10) / 10 : 1;
  const a = (e.st ? 1 : -1) * 0.62 * (u * 2 - 1);
  putAt(c, spr('磁柄', -9, -40, 10, 8, () => { wire([0, 0, 0, -28], IRON.l, 6, true); face(circle(0, -31, 7), '#ffcf4a', '#c4852a', '#fff2b8', 2, 1); }, { edge: 3.6, edgeCol: PAL.ink }), x, y - 6, a);
  putAt(c, spr('磁台', -20, -16, 21, 5, () => { slab(-16, -12, 32, 13, 4, IRON.m, IRON.d, IRON.l, 2.4, 1.2); if (!pen.edge) for (const q of [-11, 11]) stud(q, -5, 2); }, { edge: 3.6, edgeCol: PAL.ink, shadow: 0.3 }), x, y, 0);
  if (d.ch !== undefined) drawSignal(c, d.ch, x, y - 56, !!e.st);
});
registerEntLook('magvalve', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h - 20;
  const need = d.need ?? 90;
  if (e.done) glowAt(c, PAL.goldL, x, y, 40, 0.6);
  putAt(c, spr('磁弁軸', -8, -6, 9, 26, () => slab(-4, 0, 8, 20, 2, IRON.m, IRON.d, IRON.l, 1.6, 1), { edge: 3, edgeCol: PAL.ink }), x, y, 0);
  putAt(c, spr('磁弁' + (e.done ? 1 : 0), -20, -20, 21, 21, () => {
    const p = new Path2D();
    p.arc(0, 0, 15, 0, TAU);
    p.arc(0, 0, 9.4, 0, TAU, true);
    face(p, e.done ? PAL.gold : '#c8563a', e.done ? PAL.goldD : '#7e2d2a', e.done ? PAL.goldL : '#f09a72', 2, 1);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; wire([Math.cos(a) * 11, Math.sin(a) * 11, -Math.cos(a) * 11, -Math.sin(a) * 11], e.done ? PAL.goldD : '#7e2d2a', 4, true); }
    face(circle(0, 0, 4.6), IRON.m, IRON.d, IRON.l, 1.2, 0.6);
  }, { edge: 3.6, edgeCol: PAL.ink, shadow: 0.3 }), x, y, (e.k / need) * TAU * 1.5);
  if (!e.done && e.k > 0) {
    c.lineWidth = 6;
    c.strokeStyle = PAL.ink;
    c.beginPath();
    c.arc(x, y, 23, 0, TAU);
    c.stroke();
    c.lineWidth = 3.4;
    c.strokeStyle = PAL.goldL;
    c.beginPath();
    c.arc(x, y, 23, -Math.PI / 2, -Math.PI / 2 + (TAU * e.k) / need);
    c.stroke();
  }
  void flame;
  void k;
});

/** くぎ虫1匹 */
const mushi = (f: number) => spr('磁虫' + f, -13, -12, 14, 9, () => {
  for (const x of [-6, 0, 6]) wire([x, 0, x + (f ? 3 : -3), 6], ON.x, 2.2, true);
  face(poly(-10, 1, -7, -6, 0, -8.6, 7, -5, 11, -1, 7, 3, -8, 3), ON.b, ON.d, ON.l, 2, 1);
  face(poly(6, -3, 13, -5, 8, 1), IRON.l, IRON.d, '#fff', 1, 0.5);
  if (!pen.edge) { inner(circle(5, -3, 2.3), '#fff'); inner(circle(5.7, -2.9, 1.2), ON.x); }
}, { edge: 3, edgeCol: ON_EDGE });
registerEntLook('magmushi', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const at = lerpAt(e, k);
  const rows = Math.max(1, Math.round(e.h / 17));
  const dir = e.vx < 0 ? -1 : 1;
  const run = Math.abs(e.vx) > 0.3;
  for (let r = rows - 1; r >= 0; r--) {
    const n = Math.max(2, Math.round((e.w / 20) * (1 - (r / rows) * 0.45)));
    for (let i = 0; i < n; i++) {
      const w = (n - 1) * 18;
      const px = at.x + e.w / 2 - w / 2 + i * 18 + (r % 2 ? 6 : 0) + sin(k.time * 19 + i * 2 + r) * 1.6;
      const py = e.fy - 8 - r * 16 - Math.abs(sin(k.time * 21 + i * 1.7 + r * 2)) * (run ? 5 : 2);
      putAt(c, mushi(Math.floor(k.time * 14 + i + r) % 2), px, py, 0, dir, 1);
    }
  }
  if (e.tgt >= 0) {
    // だれを追っているか
    const u = clamp(e.vx / 3, -1, 1);
    const px = at.x + e.w / 2 + u * 10;
    text(c, '!', px, e.y - 22, { size: 24, align: 'center', base: 'middle', color: ON_EDGE, stroke: PAL.ink, strokeW: 6, font: 'head' });
  }
});
