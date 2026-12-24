// 8章 部品の絵。白い紙(穴が開く)・格子(弾だけ通る)・木(開かない)を、色だけでなく形で見分けられるようにする
//   白い紙+細い桟 = 開く   こげ茶の太い縦横の桟だけで紙がない = 格子   板目と渦の節 = 木
//   朱・青緑の札と飾り紐がついた障子 = その人だけ
import { PAL, fade, hash, mix, pattern, pen } from '../../art/ink.ts';
import { ON, TAU, abs, circle, clamp, cos, evilEye, flat, glowAt, grain, inner, lerp, lookAt, poly, put, putAt, rr, sin, slab, smooth, spr, stud, wire } from '../../art/props/kit.ts';
import type { PropCtx } from '../../art/props/kit.ts';
import { PROPS } from '../../art/props.ts';
import { text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { portalOf } from '../rules/portal.ts';

export type C2D = CanvasRenderingContext2D;
/** 障子紙。この白は、穴が開く所だけに使う */
export const KAMI = '#fffdf6';
/** 桟と枠の木 */
export const WAKU = '#4a3b33';
export const KANA = '#c9a24b';
const COL = [PAL.michi, PAL.zure] as const;
const COL_D = [PAL.michiD, PAL.zureD] as const;
const RIM = { edge: 2.4, edgeCol: PAL.paperL, shadow: 0.2 };

/** 補間した位置 */
export function posOf(e: Ent, k: LookCtx): [number, number] {
  const p = k.prev === k.s ? null : k.prev.e.find((q) => q.id === e.id);
  if (!p || abs(p.x - e.x) + abs(p.y - e.y) > 80) return [e.x, e.y];
  return [lerp(p.x, e.x, k.v.a), lerp(p.y, e.y, k.v.a)];
}
/** いま映っている世界の範囲 [x0,y0,x1,y1] */
export function viewBox(k: LookCtx): [number, number, number, number] {
  const w = 490 / k.cam.z;
  const h = 280 / k.cam.z;
  return [k.cam.x - w, k.cam.y - h, k.cam.x + w, k.cam.y + h];
}
const hole = (e: Ent, k: LookCtx): boolean => !!portalOf(k.s)?.h.some((h) => h && h.ent === e.id);

/** 障子1枚。who があれば、枠がその人の色になり、名札が下がる */
function shojiSpr(w: number, h: number, who: number) {
  return spr(`pshoji${w}/${h}/${who}`, -2, -2, w + 2, h + 2, (q) => {
    const frame = who < 0 ? WAKU : COL_D[who];
    flat(rr(0, 0, w, h, 2), frame);
    if (pen.edge > 0) return;
    const b = 4;
    q.fillStyle = KAMI;
    q.fillRect(b, b, w - b * 2, h - b * 2);
    q.fillStyle = fade('#cfc8ba', 0.5);
    q.fillRect(b, h - b - 3, w - b * 2, 3);
    q.strokeStyle = who < 0 ? fade(WAKU, 0.6) : mix(COL[who], WAKU, 0.35);
    q.lineWidth = 1.6;
    q.beginPath();
    for (let x = 16; x < w; x += 16) { q.moveTo(x, b); q.lineTo(x, h - b); }
    for (let y = 16; y < h; y += 16) { q.moveTo(b, y); q.lineTo(w - b, y); }
    q.stroke();
    if (who >= 0) {
      q.strokeStyle = COL[who];
      q.lineWidth = 3;
      q.strokeRect(1.5, 1.5, w - 3, h - 3);
    }
  });
}
/** 名札。ミチは丸、ヅレは四角(色が見分けにくい人のために形も変える) */
export function nameTag(c: C2D, x: number, y: number, who: number, z = 1): void {
  putAt(c, spr(`pfuda${who}`, -14, -14, 14, 14, () => {
    flat(who ? rr(-10, -10, 20, 20, 4) : circle(0, 0, 11), COL[who]);
  }, RIM), x, y, 0, z);
  text(c, who ? 'ヅ' : 'ミ', x, y + 0.5, { size: 14 * z, align: 'center', base: 'middle', color: PAL.paperL, weight: 800 });
}

registerEntLook('po_shoji', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const [x, y] = posOf(e, k);
  const w = e.white as string;
  const cx = x + e.w / 2;
  const cy = y + e.h / 2;
  let who = d.who ?? -1;
  if (who >= 0 && d.near) {
    const far = Math.min(...k.s.h.map((h) => Math.hypot(h.x - cx, h.y - cy)));
    if (far > d.near * T) who = -1;
  }
  if (!w) {
    // 信号待ち。雨戸が閉まっている
    put(c, woodSpr(e.w, e.h), x, y);
    return;
  }
  put(c, shojiSpr(e.w, e.h, who), x, y);
  if (who >= 0 && !hole(e, k)) nameTag(c, cx, cy, who, 1 + sin(k.time * 3) * 0.05);
});

/** 木の面。板目と節 */
function woodSpr(w: number, h: number) {
  return spr(`pwood${w}/${h}`, -2, -2, w + 2, h + 2, (q) => {
    slab(0, 0, w, h, 3, '#8a6448', '#5c4032', '#b58a62', 2.4, 1.2);
    if (pen.edge > 0) return;
    grain(3, 4, w - 6, h - 7, fade('#4a3026', 0.6), fade('#c79c70', 0.6), w + h, 6);
    for (let x = T * 1.5; x < w - 8; x += T * 2) {
      q.strokeStyle = fade('#4a3026', 0.7);
      q.lineWidth = 1.5;
      for (const r of [3, 6]) { q.beginPath(); q.ellipse(x, h / 2, r * 1.6, r * 0.8, 0, 0, TAU); q.stroke(); }
    }
    stud(6, h / 2, 2.6, KANA);
    stud(w - 6, h / 2, 2.6, KANA);
  });
}
function koshiSpr(w: number, h: number) {
  return spr(`pkoshi${w}/${h}`, -2, -2, w + 2, h + 2, (q) => {
    // 枠と桟だけ。すき間は向こうが見える
    const bar = (x: number, y: number, bw: number, bh: number): void => {
      flat(rr(x, y, bw, bh, 1.5), WAKU);
      if (pen.edge > 0) return;
      q.fillStyle = '#7a6252';
      q.fillRect(x + 1, y + 1, bw > bh ? bw - 2 : 1.6, bw > bh ? 1.6 : bh - 2);
    };
    for (let x = 0; x <= w - 5; x += (w - 5) / Math.max(1, Math.round(w / 16))) bar(x, 0, 5, h);
    for (let y = 0; y <= h - 5; y += (h - 5) / Math.max(1, Math.round(h / 32))) bar(0, y, w, 5);
  }, { edge: 1.4, edgeCol: PAL.paperL });
}
/** 信号がいくつかそろうと架かる橋の下書き。そろった分だけ、左から半分透けた橋が見える */
function hashigake(c: C2D, x: number, y: number, e: { w: number; h: number }, need: number, n: number, time: number): void {
  const w = e.w / need;
  c.save();
  c.globalAlpha *= 0.4;
  c.beginPath();
  c.rect(x - 3, y - 3, w * Math.min(n, need) + 3, e.h + 6);
  c.clip();
  put(c, koshiSpr(e.w, e.h), x, y);
  c.restore();
  for (let j = 0; j < need; j++) {
    const on = j < n;
    const cx = x + w * (j + 0.5);
    const cy = y + e.h / 2;
    c.fillStyle = fade(PAL.paperL, on ? 0.95 : 0.8);
    c.beginPath();
    c.arc(cx, cy, 9 + (on ? 0 : sin(time * 3 + j) * 0.8), 0, TAU);
    c.fill();
    c.strokeStyle = on ? KANA : fade(WAKU, 0.55);
    c.lineWidth = 2.4;
    c.stroke();
    if (!on) continue;
    c.fillStyle = KANA;
    c.beginPath();
    c.arc(cx, cy, 5, 0, TAU);
    c.fill();
  }
}
registerEntLook('po_koshi', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const [x, y] = posOf(e, k);
  const o = clamp(e.o ?? 0, 0, 1);
  if (o >= 1) {
    c.save();
    c.setLineDash([4, 6]);
    c.strokeStyle = fade(WAKU, 0.45);
    c.lineWidth = 2;
    c.strokeRect(x + 2, y + 2, e.w - 4, e.h - 4);
    c.restore();
    if (d.inv && (d.need ?? 1) > 1) hashigake(c, x, y, e, d.need, k.s.sig[d.ch] ?? 0, k.time);
    return;
  }
  c.save();
  if (o > 0) {
    c.beginPath();
    c.rect(x - 3, y - 3, e.w + 6, e.h + 6);
    c.clip();
    if (e.w > e.h) c.translate(-e.w * smooth(o), 0);
    else c.translate(0, -e.h * smooth(o));
  }
  put(c, koshiSpr(e.w, e.h), x, y);
  c.restore();
});

registerEntLook('po_kami', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const { x, y, w, h } = e;
  const delay = d.delay ?? 30;
  if (e.st) {
    // 破れた残り。枠と、ひらひらの紙
    const back = d.back ?? 240;
    const u = back ? clamp((e.bt - back + 40) / 40, 0, 1) : 0;
    c.fillStyle = WAKU;
    c.fillRect(x, y, 5, h);
    c.fillRect(x + w - 5, y, 5, h);
    c.fillStyle = KAMI;
    for (const s of [0, 1]) {
      const bx = s ? x + w - 5 : x + 5;
      const g = s ? -1 : 1;
      c.beginPath();
      c.moveTo(bx, y + 1);
      c.lineTo(bx + g * 15, y + 8 + sin(k.time * 5 + s) * 3);
      c.lineTo(bx + g * 6, y + 9);
      c.lineTo(bx + g * 9, y + 17 + sin(k.time * 6 + s) * 2);
      c.lineTo(bx, y + 12);
      c.fill();
    }
    if (u > 0) {
      c.globalAlpha = u * (0.4 + 0.3 * sin(k.time * 30));
      put(c, kamiSpr(w, h), x, y);
      c.globalAlpha = 1;
    }
    return;
  }
  const u = clamp(e.tm / delay, 0, 1);
  const on = u > 0 && k.s.h.some((q) => q.onId === e.id);
  const sh = on ? sin(k.time * 60) * (0.6 + u * 1.6) : 0;
  put(c, kamiSpr(w, h), x + sh, y);
  if (u > 0) {
    // 乗っている間、下へたわみ、ひびが広がる
    c.strokeStyle = '#8a3a2c';
    c.lineWidth = 1.6 + u;
    c.beginPath();
    const n = Math.ceil(u * 7);
    for (let j = 0; j < n; j++) {
      const bx = x + w * (0.12 + 0.76 * hash(j, e.id));
      c.moveTo(bx, y + 2);
      c.lineTo(bx + (hash(j, 3) - 0.5) * 14, y + 7);
      c.lineTo(bx + (hash(j, 5) - 0.5) * 20, y + 14);
    }
    c.stroke();
    c.fillStyle = '#d8402a';
    c.fillRect(x + 4, y + h + 2, (w - 8) * (1 - u), 3);
  }
});
function kamiSpr(w: number, h: number) {
  return spr(`pkami${w}`, -2, -2, w + 2, h + 2, (q) => {
    flat(rr(0, 0, w, h, 2), WAKU);
    if (pen.edge > 0) return;
    q.fillStyle = KAMI;
    q.fillRect(4, 1.5, w - 8, h - 4);
    q.strokeStyle = fade(WAKU, 0.45);
    q.lineWidth = 1.4;
    q.setLineDash([4, 3]);
    q.beginPath();
    for (let x = 16; x < w - 6; x += 16) { q.moveTo(x, 2); q.lineTo(x, h - 3); }
    q.stroke();
    q.setLineDash([]);
  }, { edge: 1.6, edgeCol: PAL.paperL });
}

registerEntLook('po_donden', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const on = d.on ?? 120;
  const all = on + (d.off ?? 60);
  const u = e.u + (k.prev === k.s ? 0 : k.v.a - 1);
  const white = e.u < on;
  const left = (white ? on : all) - u; // 裏返るまで
  const past = white ? u : u - on;
  // 裏返る瞬間は、薄くなって回る
  const flip = Math.min(1, Math.min(past, left) / 5);
  const sh = left < 22 ? sin(k.time * 70) * 1.8 : 0;
  const x = e.x + sh;
  const cy = e.y + e.h / 2;
  c.save();
  c.translate(x, cy);
  c.scale(1, Math.max(0.12, flip));
  if (white) {
    put(c, shojiSpr(e.w, e.h, -1), 0, -e.h / 2);
    // 残りの時間。墨がにじんでくる
    const q = clamp(1 - left / on, 0, 1);
    c.fillStyle = fade('#241d2c', 0.82);
    c.fillRect(4, e.h / 2 - 8, (e.w - 8) * q, 4);
  } else {
    put(c, woodSpr(e.w, e.h), 0, -e.h / 2);
    const q = clamp(1 - left / (all - on), 0, 1);
    c.fillStyle = KAMI;
    c.fillRect(4, e.h / 2 - 8, (e.w - 8) * q, 4);
  }
  c.restore();
  for (const s of [0, 1]) {
    c.fillStyle = KANA;
    c.beginPath();
    c.arc(e.x + s * e.w, cy, 5, 0, TAU);
    c.fill();
    c.fillStyle = '#7d6226';
    c.beginPath();
    c.arc(e.x + s * e.w, cy, 2, 0, TAU);
    c.fill();
  }
});

// 白い動く床。基本の絵の上に、障子の面をのせる
const baseMover = PROPS.mover;
registerEntLook('mover', (c, e, d, k, layer) => {
  if (!d.white) {
    baseMover?.(c, e, d, k as unknown as PropCtx, layer as 'mid');
    return;
  }
  baseMover?.(c, e, d, k as unknown as PropCtx, layer as 'mid');
  if (layer !== 'mid') return;
  const [x, y] = posOf(e, k);
  put(c, spr(`pmv${e.w}/${e.h}`, -2, -2, e.w + 2, e.h + 2, (q) => {
    flat(rr(0, 0, e.w, e.h, 2), WAKU);
    if (pen.edge > 0) return;
    q.fillStyle = KAMI;
    q.fillRect(4, 2, e.w - 8, e.h - 6);
    q.strokeStyle = fade(WAKU, 0.55);
    q.lineWidth = 1.5;
    q.beginPath();
    for (let a = 16; a < e.w; a += 16) { q.moveTo(a, 2); q.lineTo(a, e.h - 4); }
    q.stroke();
  }, RIM), x, y);
});

registerEntLook('po_fusuma', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const { h } = e;
  const x = e.x + 4;
  const y = e.y;
  const s = spr(`pfusuma${h}/${e.id % 3}`, -9, -2, 9, h + 2, (q) => {
    slab(-7, 0, 14, h, 1.5, '#2a2627', '#17131a', '#4a4144', 1.5, 1);
    if (pen.edge > 0) return;
    q.fillStyle = ['#d8c9a4', '#cdbb93', '#dccfb0'][e.id % 3];
    q.fillRect(-4.5, 4, 9, h - 8);
    q.fillStyle = pattern(q, 'seigaiha', fade('#8a6d3a', 0.5), 0.4);
    q.fillRect(-4.5, 4, 9, h - 8);
    flat(circle(0, h * 0.5, 3.4), KANA);
  });
  if (!e.st) {
    put(c, s, x, y);
    return;
  }
  // 破れた形。人(猫)の形の抜けた跡が残る
  const r = e.by === 2 ? 34 : 19;
  c.save();
  c.beginPath();
  c.rect(x - 10, y - 3, 20, Math.max(0, e.hy - r) + 3);
  c.rect(x - 10, y + e.hy + r, 20, h - e.hy - r + 3);
  c.clip();
  put(c, s, x, y);
  c.restore();
  c.fillStyle = KAMI;
  const f = Math.max(0, 1 - e.at / 30);
  for (const g of [-1, 1])
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      const by = y + clamp(e.hy + g * r, 2, h - 2);
      c.moveTo(x - 7 + j * 4, by);
      c.lineTo(x - 5 + j * 4 + e.dir * (9 + f * 14 + sin(k.time * 6 + j) * 1.5), by - g * (7 + hash(j, e.id) * 6));
      c.lineTo(x - 3 + j * 4, by);
      c.fill();
    }
});

registerEntLook('po_suzu', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const [x0, y] = posOf(e, k);
  const x = x0 + T / 2;
  const who = d.who ?? -1;
  const on = e.tm > 0;
  const sw = e.hit < 40 ? sin(e.hit * 0.7) * (1 - e.hit / 40) * 0.7 : d.sway ? cos((e.ph / (d.per ?? 120)) * TAU) * 0.18 : sin(k.time * 2 + e.id) * 0.05;
  if (on) glowAt(c, '#ffe9a8', x, y + 16, 40, 0.45);
  c.save();
  c.translate(x, y - 6);
  c.rotate(sw);
  // 紐の色が、鳴らせる人の色
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(0, d.sway ? -8 : -18);
  c.lineTo(0, 10);
  c.stroke();
  c.strokeStyle = who < 0 ? '#b3382c' : COL[who];
  c.lineWidth = 3.4;
  c.stroke();
  put(c, spr(`psuzu${on ? 1 : 0}`, -19, -4, 19, 38, (q) => {
    const b = on ? '#f6d77a' : KANA;
    slab(-14, 6, 28, 27, 13, b, '#7d6226', '#fff0b8', 3, 1.6);
    if (pen.edge > 0) return;
    q.fillStyle = '#4a3514';
    q.fillRect(-13, 21, 26, 2.6);
    q.beginPath();
    q.arc(0, 27, 3, 0, TAU);
    q.fill();
    q.fillRect(-1.2, 27, 2.4, 7);
  }, RIM), 0, 0);
  c.restore();
  if (who >= 0) nameTag(c, x, y + 14, who, 0.72);
  if (on && d.time !== 0) {
    // 鳴っている残り
    c.strokeStyle = fade(PAL.ink, 0.5);
    c.lineWidth = 6;
    c.beginPath();
    c.arc(x, y + 14, 25, 0, TAU);
    c.stroke();
    c.strokeStyle = '#ffd257';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(x, y + 14, 25, -TAU / 4, -TAU / 4 + TAU * clamp(e.tm / (d.time ?? 60), 0, 1));
    c.stroke();
  }
});

const DIR: Record<string, number> = { R: 0, DR: 45, D: 90, DL: 135, L: 180, UL: 225, U: 270, UR: 315 };
registerEntLook('po_zabu', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + T / 2;
  const y = e.y + T;
  const who = d.who ?? -1;
  const base = who < 0 ? '#7c5a86' : COL[who];
  const dark = who < 0 ? '#4d3758' : COL_D[who];
  const on = k.s.h.some((h, i) => (who < 0 || i === who) && h.on && abs(h.x + h.w / 2 - x) < 24 && abs(h.y + h.h - y) < 6);
  putAt(c, spr(`pzabu${who}`, -27, -13, 27, 5, (q) => {
    flat(poly(-24, 0, -25, -4, -21, -8, 21, -8, 25, -4, 24, 0), base);
    if (pen.edge > 0) return;
    q.fillStyle = dark;
    q.fillRect(-23, -3, 46, 3);
    q.fillStyle = KANA;
    for (const s of [-1, 1]) { q.beginPath(); q.arc(s * 24, -4, 2.6, 0, TAU); q.fill(); }
    q.fillRect(-3, -8, 6, 4);
  }, RIM), x, y, 0, 1, on ? 0.6 : 1);
  if (d.dir === undefined) return;
  // 撃つ向き。畳に描いた手の矢印
  const a = (DIR[d.dir] / 180) * Math.PI;
  const q = 5 * smooth(0.5 + 0.5 * sin(k.time * 4));
  c.save();
  c.globalAlpha = on ? 1 : 0.8;
  c.translate(x + cos(a) * (34 + q), y - 20 + sin(a) * (d.dir[0] === 'D' ? 6 : 30 + q));
  c.rotate(a);
  c.beginPath();
  c.moveTo(13, 0);
  c.lineTo(0, -10);
  c.lineTo(0, -4);
  c.lineTo(-12, -4);
  c.lineTo(-12, 4);
  c.lineTo(0, 4);
  c.lineTo(0, 10);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = PAL.paperL;
  c.stroke();
  c.fillStyle = base;
  c.fill();
  c.restore();
});

registerEntLook('po_sumi', (c, e, d, k, layer) => {
  if (layer !== 'front' || !e.go) return;
  const [, y] = posOf(e, k);
  const [x0, , x1, y1] = viewBox(k);
  if (y > y1 + 30) return;
  const top = (x: number, n: number): number => y + sin(x * 0.021 + k.time * (1.6 + n * 0.4) + n) * 5 + sin(x * 0.053 - k.time * 2.1 + n * 2) * 2.4 + n * 9;
  for (const [n, col] of [[0, ON.r], [0.32, '#17111f'], [1.4, '#0c0812']] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x0 - 20, y1 + 40);
    for (let x = Math.floor(x0 / 16) * 16 - 16; x <= x1 + 16; x += 16) c.lineTo(x, top(x, n));
    c.lineTo(x1 + 20, y1 + 40);
    c.fill();
  }
  // 水面から手まねきする墨の手
  for (let j = Math.floor(x0 / 210); j <= x1 / 210; j++) {
    const x = j * 210 + 90;
    const u = sin(k.time * 1.3 + j * 2.2);
    if (u < 0) continue;
    const by = top(x, 0.3);
    c.fillStyle = '#17111f';
    c.strokeStyle = ON.r;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 12, by + 8);
    c.quadraticCurveTo(x - 7, by - 16 * u, x - 9 + sin(k.time * 6) * 3, by - 34 * u);
    c.lineTo(x - 2, by - 25 * u);
    c.lineTo(x + 3, by - 38 * u);
    c.lineTo(x + 6, by - 24 * u);
    c.lineTo(x + 13, by - 30 * u);
    c.quadraticCurveTo(x + 8, by - 10 * u, x + 13, by + 8);
    c.fill();
    c.stroke();
  }
});

// ── 墨玉・大砲・的・だるま・凧 ──
registerEntLook('po_tama', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const [x0, y0] = posOf(e, k);
  const r = e.w / 2;
  const x = x0 + r;
  const y = y0 + r;
  const a = Math.atan2(e.vy, e.vx);
  c.save();
  c.translate(x, y);
  c.rotate(a);
  for (const [w, col] of [[3, e.back ? '#ffd257' : ON.r], [0, '#17111f']] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(0, 0, r + w, -Math.PI / 2, Math.PI / 2);
    c.lineTo(-r * 2.4 - w - sin(k.time * 30) * 4, r * 0.35);
    c.lineTo(-r * 1.5, 0);
    c.lineTo(-r * 2.8 - w + sin(k.time * 26) * 4, -r * 0.4);
    c.closePath();
    c.fill();
  }
  c.restore();
  evilEye(c, x, y, r * 0.55, lookAt(k as unknown as PropCtx, x, y), 1, 0);
});
/** 大筒ドン。鉢巻きの丸い大砲。しゃもじで墨玉を打ち返す */
function donLook(c: C2D, e: Ent, k: LookCtx, x: number, y: number, warn: boolean): void {
  const hurt = e.hurt > 0;
  const j = hurt ? sin(k.time * 70) * 4 : 0;
  // しゃもじ: 構え(振りかぶる)→57フレーム目に振り切る
  const a = e.st === 3 ? (e.tm < 44 ? -0.5 - smooth(e.tm / 30) * 1.5 : -2 + smooth((e.tm - 44) / 11) * 3) : e.st === 1 ? -0.9 : -0.3 + sin(k.time * 3) * 0.08;
  putAt(c, spr('pdon', -44, -52, 56, 50, (q) => {
    flat(circle(8, 0, 40), '#3a3340');
    slab(-40, -20, 34, 40, 6, KANA, '#7d6226', '#fff0b8', 3, 1.4);
    if (pen.edge > 0) return;
    q.fillStyle = '#1f1a26';
    q.beginPath();
    q.ellipse(-37, 0, 5, 14, 0, 0, TAU);
    q.fill();
    q.fillStyle = '#fbf4e6';
    q.fillRect(-26, -34, 70, 10);
    q.fillStyle = '#c23b2e';
    q.beginPath();
    q.arc(8, -29, 5, 0, TAU);
    q.fill();
    q.strokeStyle = '#5a5064';
    q.lineWidth = 3;
    q.beginPath();
    q.arc(8, 0, 33, 0.3, 1.5);
    q.stroke();
  }, { edge: 3, edgeCol: ON.r, shadow: 0.2 }), x + j, y, 0, 1 + (warn ? sin(k.time * 40) * 0.02 : 0));
  for (const s of [0, 1]) {
    const ex = x + j + 2 + s * 20;
    if (hurt) {
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 3.4;
      c.beginPath();
      c.moveTo(ex - 6, y - 14); c.lineTo(ex + 4, y - 9); c.lineTo(ex - 6, y - 4);
      c.stroke();
    } else evilEye(c, ex, y - 9, 8 + e.lv * 0.6, lookAt(k as unknown as PropCtx, x, y), 1, e.lv / 6, s ? -0.25 : 0.25);
  }
  c.save();
  c.translate(x + j - 6, y + 26);
  c.rotate(a);
  putAt(c, spr('pshamoji', -13, -66, 13, 12, () => {
    slab(-4, -30, 8, 40, 3, '#c99a5b', '#7a5a34', '#ecc88e', 1, 1);
    flat(rr(-12, -64, 24, 38, 11), '#dcb277');
  }, RIM), 0, 0, 0, 1.15);
  c.restore();
}
registerEntLook('po_kago', (c, e, d, k, layer) => {
  if (layer !== 'front' || e.st === 2) return;
  const [x, y] = posOf(e, k);
  if (!e.st) wire([x + T / 2, k.lv.secs[e.sec].y + T * 2, x + T / 2, y - 4], WAKU, 2.4);
  put(c, spr('pkago', -6, -8, T + 6, T + 6, (q) => {
    flat(rr(-4, T - 5, T + 8, 8, 3), '#8a6a3c');
    flat(rr(4, -6, T - 8, 6, 3), '#8a6a3c');
    if (pen.edge > 0) return;
    q.strokeStyle = '#a8834c';
    q.lineWidth = 2.6;
    q.beginPath();
    for (const a of [0, 8, 16, 24, 32]) { q.moveTo(a, T - 4); q.lineTo(a * 0.7 + 5, -3); }
    q.stroke();
  }, RIM), x, y);
});
registerEntLook('po_taiho', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const [x, y] = posOf(e, k);
  const cy = y + e.h / 2;
  const track = d.mode === 'track';
  if (e.st === 9) {
    if (!track) return;
    c.fillStyle = '#2a2627';
    c.fillRect(x, y + e.h * 0.4, e.w, e.h * 0.6);
    return;
  }
  const dir = track ? Math.PI / 2 : ((DIR[d.dir ?? 'L'] ?? 180) / 180) * Math.PI;
  const warn = e.st === 1 || e.st === 3;
  const sh = warn ? sin(k.time * 60) * 2 : 0;
  // 光る口の段
  if (d.rows)
    (d.rows as number[]).forEach((r, j) => {
      const on = j === e.row && e.st > 0;
      const yy = e.by + r * T + T / 2;
      c.fillStyle = on ? '#ffd257' : '#4c4654';
      c.beginPath();
      c.arc(e.x - 12, yy, on ? 8 + sin(k.time * 12) * 2 : 5, 0, TAU);
      c.fill();
    });
  // 玉の通る段(赤紫の帯)と、返す段(金の帯)を、撃つ前に見せる
  if (d.rows && warn && e.row >= 0) {
    const x1 = k.lv.secs[e.sec].x + T;
    for (const [r, col, dx] of [[d.rows[e.row], ON.r, -1], [d.rows[e.out], '#e0a52a', 1]] as [number, string, number][]) {
      const yy = e.by + r * T + T / 2;
      c.fillStyle = fade(col, 0.13 + 0.07 * sin(k.time * 14));
      c.fillRect(x1, yy - 13, e.x - 24 - x1, 26);
      c.strokeStyle = fade(col, 0.6);
      c.lineWidth = 4;
      c.lineJoin = 'round';
      const p = ((k.time * 90) % 96) * dx;
      for (let a = x1 + 60; a < e.x - 70; a += 96) {
        c.beginPath();
        c.moveTo(a + p - dx * 7, yy - 8);
        c.lineTo(a + p + dx * 5, yy);
        c.lineTo(a + p - dx * 7, yy + 8);
        c.stroke();
      }
    }
  }
  if (d.mode === 'rally') {
    donLook(c, e, k, x + e.w / 2 + sh, cy, warn);
    return;
  }
  c.save();
  c.translate(x + e.w / 2 + sh, cy);
  c.rotate(dir);
  put(c, spr(`ptaiho${e.w}`, -26, -20, 34, 20, (q) => {
    slab(-18, -13, 42, 26, 8, '#3a3340', '#1f1a26', '#6d6478', 3, 1.4);
    slab(20, -16, 9, 32, 3, KANA, '#7d6226', '#fff0b8', 2, 1);
    if (pen.edge > 0) return;
    q.fillStyle = '#c23b2e';
    q.fillRect(-8, -13, 6, 26);
    q.fillRect(6, -13, 6, 26);
  }, RIM), 0, 0);
  if (warn) {
    c.fillStyle = fade('#ff8a3a', 0.6 + 0.4 * sin(k.time * 20));
    c.beginPath();
    c.arc(30, 0, 9, 0, TAU);
    c.fill();
  }
  c.restore();
  if (track && e.st < 2) {
    const col = COL[e.aim];
    c.save();
    c.setLineDash(e.st ? [] : [8, 8]);
    c.lineDashOffset = -k.time * 60;
    c.strokeStyle = fade(col, e.st ? 0.9 : 0.55);
    c.lineWidth = e.st ? 4 : 2.6;
    c.beginPath();
    c.moveTo(x + e.w / 2, y + e.h);
    c.lineTo(x + e.w / 2, k.s.h[e.aim].y);
    c.stroke();
    c.restore();
  }
});
registerEntLook('po_mato', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h / 2;
  const g = d.side === 'R' ? 1 : -1;
  const sh = e.hit < 30 ? sin(e.hit * 1.4) * (30 - e.hit) * 0.25 : 0;
  if (e.lit) glowAt(c, '#ffd257', x, y, 58, 0.5 + 0.2 * sin(k.time * 10));
  putAt(c, spr(`pmato${e.lit}`, -12, -35, 12, 35, (q) => {
    flat(circle(0, 0, 9, 32), e.lit ? '#ffd257' : KANA);
    if (pen.edge > 0) return;
    for (const [r, col] of [[0.78, e.lit ? '#d8402a' : '#7d6226'], [0.52, KAMI], [0.26, e.lit ? '#d8402a' : '#7d6226']] as const) {
      q.fillStyle = col;
      q.beginPath();
      q.ellipse(0, 0, 9 * r, 32 * r, 0, 0, TAU);
      q.fill();
    }
  }, RIM), x + sh, y, 0, g, 1);
});
registerEntLook('po_daruma', (c, e, _d, k, layer) => {
  if (layer !== 'mid' || e.st) return;
  const [x, y] = posOf(e, k);
  const r = e.w / 2;
  putAt(c, spr('pdaruma', -32, -32, 32, 32, (q) => {
    flat(circle(0, 0, 27.5), '#d8402a');
    if (pen.edge > 0) return;
    inner(circle(3, 4, 25), '#b02c22');
    inner(circle(0, 0, 25), '#d8402a');
    inner(circle(0, -3, 17, 14), '#f4dcc0');
    q.fillStyle = PAL.ink;
    for (const s of [-1, 1]) { q.beginPath(); q.ellipse(s * 8, -4, 3.4, 4.4, 0, 0, TAU); q.fill(); }
    q.lineWidth = 3;
    q.strokeStyle = PAL.ink;
    q.beginPath();
    q.moveTo(-14, -13); q.lineTo(-4, -11);
    q.moveTo(14, -13); q.lineTo(4, -11);
    q.moveTo(-6, 6); q.quadraticCurveTo(0, 3, 6, 6);
    q.stroke();
    q.strokeStyle = KANA;
    q.beginPath();
    q.arc(0, 4, 19, 0.5, Math.PI - 0.5);
    q.stroke();
  }, RIM), x + r, y + r, e.rot, r / 27.5);
});
registerEntLook('po_tsuki', (c, e, d, k, layer) => {
  // 満月。前にいる2人の影が、少し大きく映る
  if (layer !== 'back' || k.s.sec !== e.sec) return;
  const r = T * (d.r ?? 7);
  const x = e.x + T / 2;
  const y = e.y + T / 2;
  // 上へ行くほど夜になる
  const [vx0, vy0, vx1] = viewBox(k);
  const low = y + r + T * 9;
  if (vy0 < low) {
    const g = c.createLinearGradient(0, y + r - T * 2, 0, low);
    g.addColorStop(0, fade('#232a45', 0.9));
    g.addColorStop(1, fade('#232a45', 0));
    c.fillStyle = g;
    c.fillRect(vx0 - 20, vy0 - 20, vx1 - vx0 + 40, low - vy0 + 20);
  }
  glowAt(c, '#fff3cf', x, y, r * 1.7, 0.55);
  put(c, spr(`ptsuki${r}`, -r - 6, -r - 6, r + 6, r + 6, (q) => {
    flat(circle(0, 0, r), '#f4e3b2');
    if (pen.edge > 0) return;
    q.fillStyle = fade('#cbb384', 0.4);
    for (const [a, b, z] of [[-0.35, -0.3, 0.26], [0.28, 0.1, 0.34], [-0.2, 0.42, 0.2], [0.45, -0.45, 0.13]]) {
      q.beginPath();
      q.arc(a * r, b * r, z * r, 0, TAU);
      q.fill();
    }
  }, { edge: 3, edgeCol: '#fff8e2', shadow: 0 }), x, y);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  c.fillStyle = fade('#5a4630', 0.3);
  for (const i of [0, 1]) {
    const h = k.s.h[i];
    if (h.gone) continue;
    const px = x + (k.at[i].x + h.w / 2 - x) * 0.72;
    const py = y + (k.at[i].y + h.h / 2 - y) * 0.72 - 34;
    c.beginPath();
    c.ellipse(px, py - 12, 26, 24, 0, 0, TAU);
    c.ellipse(px, py + 18, 20, 26, 0, 0, TAU);
    c.moveTo(px - 24, py - 22);
    c.lineTo(px - 18, py - 50);
    c.lineTo(px - 4, py - 30);
    c.lineTo(px + 4, py - 30);
    c.lineTo(px + 18, py - 50);
    c.lineTo(px + 24, py - 22);
    c.fill('nonzero');
  }
  c.restore();
});
registerEntLook('po_tako', (c, e, d, k, layer) => {
  if (layer !== 'mid' || e.st === 2) return;
  const [x0, y0] = posOf(e, k);
  const x = x0 + e.w / 2;
  const y = y0 + e.h / 2;
  const who = d.who ?? -1;
  if (!e.st) wire([x, y + e.h / 2, x - 8, y + e.h, x + 10, y + e.h + 44], fade(PAL.paperL, 0.8), 1.6);
  putAt(c, spr(`ptako${e.w}/${who}`, -e.w / 2 - 3, -e.h / 2 - 3, e.w / 2 + 3, e.h / 2 + 3, (q) => {
    flat(rr(-e.w / 2, -e.h / 2, e.w, e.h, 3), who < 0 ? '#e8b04a' : COL[who]);
    if (pen.edge > 0) return;
    q.fillStyle = pattern(q, 'ichimatsu', fade(PAL.paperL, 0.25), 0.7);
    q.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
  }, RIM), x, y, e.st ? e.tm * 0.12 : sin(k.time * 2 + e.id) * 0.12);
  if (!e.st) text(c, e.hit[0] > 0 || e.hit[1] > 0 ? 'いて' : '凧', x, y, { size: 26, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, font: 'head' });
});
