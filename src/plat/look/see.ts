// 3章 目の絵・粒・音(3-1、3-2 と、指さし・目の札・闇)。3-3〜3-5 の部品は see2.ts
import { registerSfx } from '../../audio/index.ts';
import { drawHero } from '../../art/hero.ts';
import type { HeroPose } from '../../art/hero.ts';
import { PAL, fade, hash, mix, pattern, pen } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { ON, circle, clamp, cos, evilEye, face, flame, FIRE, flat, glowAt, grain, inner, lampion, lerp, lookAt, plank, poly, put, putA, putAt, rr, sin, slab, smooth, spr, stud, tassel, wire } from '../../art/props/kit.ts';
import type { PropCtx } from '../../art/props/kit.ts';
import { keycap, panel, text, textWidth } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { DEAD_TIME, T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import { ENT_LOOK, registerEntLook, registerFxLook, registerHiddenLook, registerRuleLook } from '../look.ts';
import { PROPS } from '../../art/props.ts';
import type { EntLook, LookCtx } from '../look.ts';
import type { Ent, PlatState } from '../state.ts';
import { FINGERS, FINGER_BACK, MARK_LIFE, MOUSE_MAX, TAP, isMirror, seeOf, tonOf } from '../rules/see.ts';
import type { SeeState } from '../rules/see.ts';
import { holesOf } from '../ents/see.ts';
import { VIEW_H, VIEW_W } from '../../core/types.ts';
import { gear, icons2 } from './see2.ts';

export type C2D = CanvasRenderingContext2D;
export const PC = (k: LookCtx): PropCtx => k as unknown as PropCtx;
export const INKN = { sky: '#1b2140', mist: '#5a6c94', paper: '#efe6d2', wood: '#5c4336', lamp: '#ffb84d', white: '#f7f3e8', red: '#c8324a' };
export const colOf = (who: number): string => (who ? PAL.zure : PAL.michi);
export const colL = (who: number): string => (who ? PAL.zureL : PAL.michiL);
/** 部品が見えている人(see がなければ -1) */
export const seer = (k: LookCtx, e: Ent, d: EntDef): -1 | 0 | 1 => {
  const v = d.see ?? e.see;
  return v === undefined ? -1 : ((v ^ k.s.swap) as 0 | 1);
};
/** 自分にだけ見える物の輪郭。ミチは実線、ヅレは点線 */
export function outline(c: C2D, p: Path2D, who: number, t: number, w = 2.4): void {
  if (who < 0) return;
  c.save();
  c.lineJoin = 'round';
  c.strokeStyle = PAL.paperL;
  c.globalAlpha = 0.5;
  c.lineWidth = w + 2.4;
  c.stroke(p);
  c.globalAlpha = 1;
  if (who === 1) {
    c.setLineDash([7, 5]);
    c.lineDashOffset = -t * 9;
  }
  c.strokeStyle = colOf(who);
  c.lineWidth = w;
  c.stroke(p);
  c.restore();
}
/** 小さな目。相方には見えていない、の印 */
export function eyeMark(c: C2D, x: number, y: number, r: number, who: number, open = 1): void {
  putAt(c, spr(`eyem${who}`, -13, -10, 13, 10, () => {
    const p = new Path2D('M-10,0 Q0,-10 10,0 Q0,10 -10,0Z');
    face(p, INKN.white, '#d8cfc0', '#ffffff', 1, 0.8);
    inner(circle(0, 0, 4), colOf(who));
    inner(circle(0, 0, 1.9), PAL.ink);
    inner(circle(-1.4, -1.4, 1), '#ffffff');
  }, { edge: 2, edgeCol: PAL.ink }), x, y, 0, r / 10, (r / 10) * Math.max(0.12, open));
}
/** まばたき 0〜1 */
export const blink = (t: number, seed: number): number => {
  const q = (t * 0.7 + seed * 3.7) % 3.4;
  return q < 0.16 ? Math.abs(q / 0.08 - 1) : 1;
};
/** 補間した部品の位置 */
const pv = new Map<number, Ent>();
let pvF = -1;
export function posOf(e: Ent, k: LookCtx): [number, number] {
  if (pvF !== k.prev.f * 2 + (k.prev === k.s ? 1 : 0)) {
    pvF = k.prev.f * 2 + (k.prev === k.s ? 1 : 0);
    pv.clear();
    for (const q of k.prev.e) pv.set(q.id, q);
  }
  const p = pv.get(e.id);
  if (!p || Math.abs(p.x - e.x) + Math.abs(p.y - e.y) > 60) return [e.x, e.y];
  return [lerp(p.x, e.x, k.v.a), lerp(p.y, e.y, k.v.a)];
}
export const only = (layer: string, f: (c: C2D, e: Ent, d: EntDef, k: LookCtx) => void): EntLook => (c, e, d, k, l) => {
  if (l === layer) f(c, e, d, k);
};

// ======== 見えない足場 ========
/** 和紙の板。上の面が y=0 */
const washi = (w: number, who: number) => spr(`washi${w},${who}`, -6, -5, w + 6, 24, () => {
  slab(0, 0, w, 13, 3, '#f6eeda', '#cdbf9f', '#fffdf4', 2, 1.2);
  if (pen.edge) return;
  for (let x = 16; x < w - 4; x += 16) inner(rr(x - 0.7, 2, 1.4, 9, 0), fade('#a08a6a', 0.55));
  inner(rr(2, 6, w - 4, 1.2, 0), fade('#a08a6a', 0.45));
  inner(rr(2, 1, w - 4, 2.4, 1), fade(colOf(who < 0 ? 0 : who), who < 0 ? 0 : 0.35));
}, { shadow: 0.25 });
registerEntLook('ita', only('mid', (c, e, d, k) => {
  if (e.st === 2) return;
  // mix: 本物と幻を見分けられないように、だれの目にも自分の色で映す
  const who = d.mix && k.eye >= 0 ? k.eye : seer(k, e, d);
  const [x, y] = posOf(e, k);
  const wob = sin(k.time * 2.1 + e.x * 0.02) * 1.2;
  const sh = e.st === 1 && e.tm < 50 ? sin(k.time * 60) * 1.4 : 0;
  c.save();
  c.globalAlpha *= 0.94;
  put(c, washi(e.w, who), x + sh, y);
  c.restore();
  outline(c, rr(x - 1.5 + sh, y - 1, e.w + 3, 15.5, 4), who, k.time);
  if (who >= 0) eyeMark(c, x + e.w / 2, y + 22 + wob, 8, who, blink(k.time, e.id));
}));
// 見えない側: 相方が乗っている間だけ、足もとに薄い波がゆれる
const waves: EntLook = only('mid', (c, e, _d, k) => {
  for (let i = 0; i < 2; i++) {
    const h = k.s.h[i];
    if (h.on !== 2 || h.onId !== e.id || h.gone) continue;
    const q = k.at[i];
    c.save();
    c.strokeStyle = fade(INKN.white, 0.6);
    c.lineWidth = 1.8;
    for (let j = 0; j < 2; j++) {
      const t = (k.time * 0.9 + j * 0.5) % 1;
      c.globalAlpha = (1 - t) * 0.7;
      c.beginPath();
      c.ellipse(q.x + h.w / 2, q.y + h.h + 1, 10 + t * 20, 2 + t * 3, 0, 0, 7);
      c.stroke();
    }
    c.restore();
  }
});
registerHiddenLook('ita', waves);
registerHiddenLook('fune', waves);

// ======== とげ・穴・梁・杭 ========
const togeSpr = (n: number, who: number) => spr(`toge${n},${who}`, -5, -30, n * T + 5, 7, () => {
  for (let i = 0; i < n * 2; i++) {
    const x = i * 16 + 8;
    const h = 20 + hash(i, 5) * 5;
    const lean = (hash(i, 9) - 0.5) * 5;
    face(poly(x - 8, 3, x + lean, -h, x + 8, 3), ON.b, ON.x, ON.l, 2, 1);
    if (!pen.edge) inner(poly(x + lean - 2.2, -h + 6, x + lean, -h, x + lean + 2.2, -h + 6), ON.r);
  }
}, { edge: 3, edgeCol: who < 0 ? PAL.paperL : colL(who), shadow: 0.25 });
registerEntLook('toge', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const n = Math.round((e.w + 10) / T);
  const x = e.x - 5;
  const y = e.y + 18;
  const who = d.room !== undefined ? -1 : seer(k, e, d);
  if (d.room !== undefined && k.eye >= 0 && seeOf(k.s).rm[k.eye as 0 | 1] === d.room) return;
  put(c, togeSpr(n, who), x, y);
  if (who >= 0) {
    outline(c, rr(x - 3, y - 28, n * T + 6, 32, 6), who, k.time, 1.8);
    eyeMark(c, x + n * 16, y - 38 + sin(k.time * 2.4 + e.x) * 2, 9, who, blink(k.time, e.id));
  }
});

/** 板張りの床の1タイル。v=木目の番号 */
const board = (v: number, h: number) => spr(`yuka${v},${h}`, 0, -4, T, h, () => {
  inner(rr(0, 0, T, h, 0), '#30283d');
  for (let y = 26; y < h; y += 22) {
    slab(-1, y + 2, T + 2, 19, 1, (y / 22 + v) % 2 < 1 ? '#443447' : '#3d3043', '#2b2236', '#57435a', 1.4, 0.8);
    grain(1, y + 4, T - 2, 14, fade('#2b2236', 0.5), fade('#6a536c', 0.4), v + y, 6);
  }
  slab(-1, 8, T + 2, 18, 0.5, '#6b4b3c', '#45302b', '#8b6650', 1.6, 0.9);
  slab(-1, -1, T + 2, 11, 1.5, ['#9a7557', '#927052', '#a07b5c'][v % 3], '#6d4f3e', '#c6a37e', 2, 1.4);
  if (pen.edge) return;
  grain(0, 1, T, 8, fade('#6d4f3e', 0.6), fade('#d7b791', 0.6), v * 3, 4);
  inner(rr(-0.6, -1, 1.3, 11, 0), fade('#2b1d2e', 0.6));
  inner(circle(6 + (v % 3) * 8, 17, 1.6), '#2b1d2e');
  inner(rr(0, -1, T, 1.6, 0), fade('#b9c8ea', 0.7));
});
registerEntLook('yuka', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  // ten: 天井の板。上下を逆さに描く
  c.save();
  if (d.ten) {
    c.translate(0, 2 * e.y + e.h);
    c.scale(1, -1);
  }
  const n = d.w ?? 1;
  let holes = holesOf(d, k.s.pat[e.sec] ?? 0);
  const who = seer(k, e, d);
  if (k.eye >= 0 && ((who >= 0 && who !== k.eye) || (d.room !== undefined && seeOf(k.s).rm[k.eye as 0 | 1] === d.room))) holes = [];
  const inHole = (x: number): boolean => holes.some(([a, b]) => x >= a && x <= b);
  const x0 = Math.max(0, Math.floor((k.cam.x - 560 / k.cam.z - e.x) / T));
  const x1 = Math.min(n - 1, Math.ceil((k.cam.x + 560 / k.cam.z - e.x) / T));
  for (let i = x0; i <= x1; i++) if (!inHole(i)) put(c, board(Math.floor(hash(i, e.id) * 6), e.h), e.x + i * T, e.y);
  for (const [a, b] of holes) {
    const x = e.x + a * T;
    const w = (b - a + 1) * T;
    // 折れた板の口
    for (const s of [0, 1]) putAt(c, spr('yukabr', -2, -5, 16, 34, () => {
      face(poly(0, 0, 10, 2, 5, 6, 12, 10, 4, 14, 7, 22, 0, 26), '#8a6750', '#4b352e', '#c6a37e', 1.6, 1);
    }), x + s * w, e.y, 0, s ? -1 : 1, 1);
    const g = c.createLinearGradient(0, e.y, 0, e.y + Math.min(e.h, 150));
    g.addColorStop(0, fade(ON.x, 0.2));
    g.addColorStop(1, fade(ON.x, 0.85));
    c.fillStyle = g;
    c.fillRect(x, e.y, w, e.h);
    if (who >= 0) {
      outline(c, poly(x, e.y + 26, x, e.y, x + w, e.y, x + w, e.y + 26), who, k.time, 2);
      eyeMark(c, x + w / 2, e.y + 20 + sin(k.time * 2 + a) * 2, 9, who, blink(k.time, a));
    }
  }
  c.restore();
});
registerHiddenLook('yuka', (c, e, d, k, layer) => ENT_LOOK.yuka(c, e, d, k, layer));

const hariSpr = (w: number, h: number, kill: boolean, who: number) => spr(`hari${w},${h},${kill},${who}`, -7, -6, w + 7, h + 7, () => {
  // 上の柱
  slab(w / 2 - 7, -4, 14, h - 24, 1, '#4a3a4a', '#2e2434', '#6a566a', 1.6, 0.9);
  for (let y = 10; y < h - 44; y += 34) slab(w / 2 - 9, y, 18, 6, 1, '#7a3b44', '#4c2230', '#b0606a', 1, 0.7);
  // 頭がつかえる所
  if (kill) {
    slab(0, h - 40, w, 40, 4, ON.b, ON.x, ON.l, 2.4, 1.2);
    slab(5, h - 35, w - 10, 30, 2, '#e9ddc4', '#b9a789', '#fff9ea', 1.6, 1);
  } else {
    slab(0, h - 32, w, 32, 3, '#87604a', '#54382f', '#b98d68', 2.4, 1.3);
    for (const x of [4, w - 4]) stud(x, h - 26, 2);
    if (!pen.edge) {
      grain(2, h - 28, w - 4, 20, fade('#54382f', 0.6), fade('#d0a67e', 0.5), 3, 6);
      inner(rr(0, h - 6, w, 6, 2), ON.r);
      for (let x = 0; x < w; x += 9) inner(poly(x, h, x + 4, h, x + 8, h - 6, x + 4, h - 6), ON.x);
    }
  }
}, { edge: 2.4, edgeCol: who < 0 ? PAL.paperL : colL(who), shadow: 0.25 });
registerEntLook('hari', only('mid', (c, e, d, k) => {
  const who = seer(k, e, d);
  const w = sin(k.time * 45) * (e.wob > 0 ? e.wob * 0.08 : 0);
  put(c, hariSpr(e.w, e.h, !!d.kill, who), e.x + w, e.y);
  if (d.kill) evilEye(c, e.x + e.w / 2 + w, e.y + e.h - 20, 10, lookAt(PC(k), e.x + e.w / 2, e.y + e.h), blink(k.time, e.id), 0.3);
  if (who >= 0) {
    outline(c, rr(e.x - 3 + w, e.y + e.h - 36, e.w + 6, 39, 5), who, k.time, 2);
    if (!d.kill) {
      // 「しゃがむ」の印
      const y = e.y + e.h + 9 + sin(k.time * 5) * 2;
      c.fillStyle = colOf(who);
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 2;
      c.stroke(poly(e.x + e.w / 2 - 7, y - 4, e.x + e.w / 2 + 7, y - 4, e.x + e.w / 2, y + 5));
      c.fill(poly(e.x + e.w / 2 - 7, y - 4, e.x + e.w / 2 + 7, y - 4, e.x + e.w / 2, y + 5));
    }
  }
}));
registerEntLook('kui', only('mid', (c, e, d, k) => {
  const who = seer(k, e, d);
  const w = sin(k.time * 45) * (e.wob > 0 ? e.wob * 0.08 : 0);
  put(c, spr(`kui${e.w},${e.h},${who}`, -6, -6, e.w + 6, 90, () => {
    slab(3, 0, e.w - 6, 84, 3, '#5b4a5a', '#352a3c', '#837086', 2, 1.1);
    slab(0, 0, e.w, 12, 3, '#87604a', '#54382f', '#c49a72', 1.8, 1.1);
    if (!pen.edge) for (let y = 20; y < 80; y += 14) inner(rr(4, y, e.w - 8, 4, 1), '#d9b063');
  }, { edge: 2.4, edgeCol: who < 0 ? PAL.paperL : colL(who), shadow: 0.25 }), e.x + w, e.y);
  if (who >= 0) {
    outline(c, rr(e.x - 3 + w, e.y - 3, e.w + 6, e.h + 8, 5), who, k.time, 2);
    const y = e.y - 13 - sin(k.time * 5) * 2;
    const p = poly(e.x + e.w / 2 - 7, y + 4, e.x + e.w / 2 + 7, y + 4, e.x + e.w / 2, y - 5);
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 2;
    c.stroke(p);
    c.fillStyle = colOf(who);
    c.fill(p);
  }
}));
registerEntLook('fune', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const who = seer(k, e, d);
  const [x, y] = posOf(e, k);
  const w = e.w;
  const bob = sin(k.time * 2.2) * 1.2;
  put(c, spr(`fune${w},${who}`, -26, -34, w + 26, 40, () => {
    face(new Path2D(`M-14,-9 Q-4,0 6,0 L${w - 6},0 Q${w + 6},0 ${w + 16},-11 Q${w + 14},22 ${w - 14},30 L14,30 Q-10,22 -14,-9Z`), '#8a5f45', '#503529', '#c0906a', 3, 1.6);
    if (!pen.edge) {
      inner(rr(-6, 12, w + 14, 2, 1), fade('#503529', 0.8));
      inner(rr(0, 20, w, 2, 1), fade('#503529', 0.8));
      inner(rr(0, 0, w, 3, 1), '#e2bd92');
    }
    slab(w + 9, -30, 3, 22, 1, '#54382f', '#382420', '#87604a', 0.8, 0.5);
    lampion(w + 10.5, -30, 13, 16, { col: PAL.lantern, dark: '#c4702a', light: '#ffe2a0', glow: 1 });
  }, { edge: 2.4, edgeCol: who < 0 ? PAL.paperL : colL(who), shadow: 0.2 }), x, y + bob * 0.4);
  if (who >= 0) {
    outline(c, new Path2D(`M${x - 16},${y - 11} Q${x - 4},${y - 2} ${x + 6},${y - 2} L${x + w - 6},${y - 2} Q${x + w + 6},${y - 2} ${x + w + 18},${y - 13} Q${x + w + 16},${y + 24} ${x + w - 13},${y + 33} L${x + 13},${y + 33} Q${x - 12},${y + 24} ${x - 16},${y - 11}Z`), who, k.time, 1.8);
    eyeMark(c, x + w / 2, y + 17, 10, who, blink(k.time, e.id));
  }
  void d;
});

// ======== 布団 / とげの谷 ========
const futonSpr = (w: number, h: number) => spr(`futon${w},${h}`, -6, -22, w + 6, h + 4, () => {
  const cols = [['#d65a4a', '#9a3340', '#f59a78'], ['#3c8f9c', '#23596e', '#7fd0c8'], ['#e0a83c', '#a06f22', '#ffdf90']];
  for (let r = Math.ceil(h / 24) - 1; r >= 0; r--) {
    const seg = 5 * T;
    for (let x = r % 2 ? -seg / 2 : 0, i = 0; x < w; x += seg, i++) {
      const a = Math.max(0, x) + 1;
      const b = Math.min(w, x + seg) - 1;
      if (b - a < 12) continue;
      const q = cols[(i + r) % 3];
      slab(a, r * 24 - (r ? 2 : 0), b - a, 27, 10, q[0], q[1], q[2], 3, 1.8);
      if (pen.edge) continue;
      inner(rr(a + 10, r * 24 + 2, b - a - 20, 8, 4), fade('#fff6e2', 0.9));
      for (let z = a + 24; z < b - 14; z += 30) inner(circle(z, r * 24 + 17, 3.4), fade(q[2], 0.75));
    }
  }
}, { edge: 2.6, edgeCol: PAL.paperL, shadow: 0.25 });
const taniSpr = (w: number, h: number) => spr(`tani${w},${h}`, -6, -34, w + 6, h + 4, () => {
  inner(rr(0, 4, w, h, 0), ON.x);
  for (let r = 0; r < 3; r++)
    for (let x = r * 9; x < w - 8; x += 26) {
      const q = hash(x, r + 3);
      const hh = 34 + q * 14 - r * 10;
      const y = 14 + r * 12;
      face(poly(x, y, x + 13 + (q - 0.5) * 6, y - hh, x + 26, y), [ON.d, ON.b, ON.d][r], ON.x, ON.l, 2, 1);
      if (!pen.edge) inner(poly(x + 10 + (q - 0.5) * 6, y - hh + 8, x + 13 + (q - 0.5) * 6, y - hh, x + 16 + (q - 0.5) * 6, y - hh + 8), ON.r);
    }
}, { edge: 2.6, edgeCol: '#ff5c94', shadow: 0 });
registerEntLook('futon', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const fake = d.fake !== undefined && k.eye >= 0 && ((d.fake ^ k.s.swap) as number) === k.eye;
  const t = clamp(e.rev / 34, 0, 1); // 正体がばれていく
  const dip = e.dip > 0 ? sin((e.dip / 12) * Math.PI) * 0.22 : e.up > 28 ? -((e.up - 28) / 12) * 0.3 : 0;
  if (!fake || e.rev > 0) putAt(c, futonSpr(e.w, e.h), e.x, e.y + e.h * dip, 0, 1, 1 - dip);
  // 1人ずつ跳ねていたら「2人いっしょに」、1人だけ谷底にいたら「相方も来て」と教える
  const low = k.s.h.map((h) => h.y + h.h > e.y - 1.4 * T && h.y < e.y && h.x + h.w > e.x && h.x < e.x + e.w);
  const both = low[0] && low[1];
  const one = low[0] !== low[1] && k.s.h[low[0] ? 1 : 0].on === 1;
  if (e.rev >= 60 && e.up === 0 && !k.s.dead && (both || one)) {
    const X = both ? (k.at[0].x + k.at[1].x) / 2 + 13 : k.at[low[0] ? 0 : 1].x + 13;
    const Y = e.y - 126 + sin(k.time * 5) * 3;
    const w = both ? 62 : 76;
    panel(c, X - w, Y - 19, w * 2, 38, { kind: 'paper', r: 8, alpha: 0.95 });
    text(c, both ? 'せーので' : '相方も、下へ', X + (both ? -24 : 0), Y, { size: 16, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
    if (both) keycap(c, keyOf('A'), X + 36, Y, { size: 22, align: 'center' });
  }
  if (!fake || t >= 1) return;
  const g = c.globalAlpha;
  c.globalAlpha = g * (1 - t);
  putAt(c, taniSpr(e.w, e.h), e.x, e.y + t * 26, 0, 1, 1);
  for (let i = 0; i < Math.floor(e.w / 96); i++) evilEye(c, e.x + 50 + i * 96, e.y + 30 + (i % 2) * 8 + t * 26, 9, lookAt(PC(k), e.x + 50 + i * 96, e.y), blink(k.time, i), 0.2);
  c.globalAlpha = g;
});

// ======== とりかえ障子 ========
registerEntLook('shoji', (c, e, d, k, layer) => {
  const x = e.x + 4;
  const y = e.y;
  const h = e.h;
  const mir = d.mir !== undefined;
  if (layer === 'back') {
    // 敷居と鴨居、柱
    put(c, spr(`shojif${h}`, -36, -14, 36, h + 6, () => {
      slab(-34, -12, 68, 12, 2, '#6b4b3c', '#45302b', '#9a7557', 2, 1.1);
      for (const s of [-1, 1]) slab(s * 28 - 4, 0, 8, h, 1, '#5c4336', '#3a2a28', '#8a6750', 1.6, 0.9);
      slab(-32, h - 4, 64, 6, 1, '#6b4b3c', '#45302b', '#9a7557', 1.2, 0.8);
    }, { shadow: 0.25 }), x, y);
  }
  if (layer !== 'mid') return;
  const col = mir ? '#b48ad6' : INKN.lamp;
  const torn = e.st > 0;
  const f = torn ? clamp((60 - e.tm) / 60, 0, 1) : 0;
  // 裏返って色が変わる1枚
  const flip = e.st === 1 ? cos(f * Math.PI) : 1;
  c.save();
  c.translate(x, y);
  c.scale(Math.max(0.06, Math.abs(flip)), 1);
  put(c, spr(`shojip${h},${torn ? 1 : 0}`, -26, -2, 26, h, () => {
    inner(rr(-23, 1, 46, h - 6, 1), '#efe6d2');
    inner(rr(-23, 1, 46, h * 0.4, 1), fade('#fffaf0', 0.7));
    if (torn) {
      // 人の形の穴
      const m = h - 44;
      inner(new Path2D(`M-13,${h - 5} L-15,${m} L-19,${m - 8} L-10,${m - 7} L-9,${m - 20} L0,${m - 13} L8,${m - 22} L10,${m - 8} L19,${m - 10} L14,${m + 2} L15,${h - 5}Z`), '#1b2140');
    }
    for (const gx of [-23, -8.6, 5.8, 20]) inner(rr(gx, 0, 3, h - 5, 0), '#6b4b3c');
    for (let gy = 0; gy < h - 6; gy += 26) if (!torn || gy < h - 66) inner(rr(-23, gy, 46, 2.6, 0), '#6b4b3c');
  }), 0, 0);
  c.restore();
  // のぞく目。破る前は2人をにらみ、破った後はびっくりする
  const n = Math.max(2, Math.floor(h / 46));
  for (let i = 0; i < n; i++) {
    const ey = y + 26 + i * 40;
    const ex = x + (i % 2 ? 7 : -8);
    const o = torn ? 1.15 : blink(k.time, i + e.id);
    putAt(c, spr('shojime', -11, -9, 11, 9, () => {
      face(new Path2D('M-9,0 Q0,-9 9,0 Q0,9 -9,0Z'), INKN.white, '#cfc4b0', '#fff', 1, 0.6);
    }, { edge: 1.6, edgeCol: PAL.ink }), ex, ey, 0, 1, Math.max(0.1, o));
    if (o > 0.3) {
      const l = lookAt(PC(k), ex, ey);
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(ex + l[0] * 3, ey + l[1] * 2, torn ? 1.8 : 3, 0, 7);
      c.fill();
    }
  }
  if (e.st === 1 && !d.kara) {
    c.save();
    c.strokeStyle = col;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(x, y - 30, 13, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
    c.stroke();
    c.restore();
  }
  if (e.st < 2 && !d.kara) swapIcon(c, x, y - 30, 1, k.time, mir);
});
/** 入れ替えの印: 2色の矢が回る */
export function swapIcon(c: C2D, x: number, y: number, s: number, t: number, mir = false): void {
  putAt(c, spr('swapi' + (mir ? 1 : 0), -15, -13, 15, 13, () => {
    slab(-13, -11, 26, 22, 11, '#30283d', '#1b1428', '#57435a', 1.4, 0.8);
    if (mir) {
      inner(poly(-3, -7, -10, 0, -3, 7), PAL.michi);
      inner(poly(3, -7, 10, 0, 3, 7), PAL.zure);
    } else {
      inner(poly(-8, -6, 3, -6, 3, -9, 9, -4, 3, 1, 3, -2, -8, -2), PAL.michi);
      inner(poly(8, 7, -3, 7, -3, 10, -9, 5, -3, 0, -3, 3, 8, 3), PAL.zure);
    }
  }, { edge: 2, edgeCol: PAL.paperL }), x, y + sin(t * 3) * 2, 0, s);
}
registerEntLook('seki', () => {});
registerEntLook('yukaL', () => {});

// ======== 3-2 提灯 ========
export const tonSpr = (lit: number, scare: boolean) => spr(`ton${lit}${scare}`, -14, -5, 14, 38, () => {
  slab(-1, -5, 2, 6, 0.6, '#54382f', '#382420', '#87604a', 0.5, 0.4);
  lampion(0, 0, 23, 27, lit ? { col: '#ffb84d', dark: '#d9702a', light: '#ffe9b0', glow: 1.3, warm: '#fff4c8' } : { col: '#5a5372', dark: '#383250', light: '#7f789a' });
  if (pen.edge) return;
  inner(circle(0, 10, scare ? 4.4 : 3.6), '#fffaf0');
  inner(circle(scare ? 0 : 1, 10.4, scare ? 1.4 : 2), PAL.ink);
  if (scare) inner(new Path2D('M-5,17 Q0,14 5,17 L4,24 Q0,26 -4,24Z'), '#8f1f35');
  else inner(new Path2D('M-5,17 Q0,21 5,17 L4,20 Q2,21 1.6,25 Q0,27 -1.6,25 Q-2,21 -4,20Z'), '#c8324a');
}, { edge: 2, edgeCol: lit ? PAL.paperL : '#8f8aa8', shadow: 0.2 });
registerEntLook('ton', (c, e, _d, k, layer) => {
  if (layer !== 'front' || e.lost) return;
  let [x, y] = posOf(e, k);
  if (e.held) {
    const h = k.s.h[e.held - 1];
    const q = k.at[e.held - 1];
    x = q.x + h.w / 2 - e.w / 2;
    y = q.y - e.h + 2;
  }
  const cx = x + e.w / 2;
  const flying = !e.held && !e.on;
  if (e.lit) glowAt(c, '#ffb84d', cx, y + 13, 74 + sin(k.time * 7) * 3, 0.55);
  putAt(c, tonSpr(e.lit, flying || !!e.out), cx + (e.out ? sin(k.time * 40) * 0.8 : 0), y - 1, flying ? sin(k.time * 16) * 0.35 : clamp((e.vx ?? 0) * -0.05, -0.25, 0.25));
  if (!e.held && e.lit) {
    // 消えるまでの残り
    const r = 1 - (k.s.f - e.tf) / 90;
    c.strokeStyle = fade(PAL.paperL, 0.9);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, y + 12, 21, -Math.PI / 2, -Math.PI / 2 + r * Math.PI * 2);
    c.stroke();
  }
});
registerEntLook('noren', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  c.save();
  put(c, spr(`noren${e.w}`, -8, -12, e.w + 8, 6, () => {
    slab(-6, -10, e.w + 12, 12, 5, '#6fae6a', '#3a6b4c', '#b6dd90', 2, 1.1);
    if (!pen.edge) for (const x of [8, e.w / 2, e.w - 8]) inner(rr(x, -10, 2, 12, 0), '#3a6b4c');
  }, { shadow: 0.2, edge: 1.8 }), e.x, e.y);
  const n = Math.floor(e.w / 7);
  for (let i = 0; i <= n; i++) {
    const x = e.x + 3 + (i * (e.w - 6)) / n;
    c.strokeStyle = fade(i % 2 ? PAL.waterL : PAL.water, 0.55 + (e.wet > 0 ? 0.3 : 0));
    c.lineWidth = 3;
    c.setLineDash([16, 6]);
    c.lineDashOffset = -k.time * 190 - i * 13;
    c.beginPath();
    c.moveTo(x, e.y + 2);
    c.lineTo(x, e.y + e.h - 3);
    c.stroke();
  }
  c.setLineDash([]);
  c.fillStyle = fade(PAL.waterL, 0.8);
  for (let i = 0; i < 6; i++) {
    const t = (k.time * 2.4 + i / 6) % 1;
    c.beginPath();
    c.arc(e.x + ((i * 37) % e.w) + (i % 2 ? t : -t) * 8, e.y + e.h - 3 - sin(t * Math.PI) * 10, 2.2 * (1 - t) + 0.6, 0, 7);
    c.fill();
  }
  c.restore();
});
registerEntLook('kago', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const [x, y] = posOf(e, k);
  const run = e.dx ? k.time * 15 : 0;
  // 担ぐ小鬼の足。走るときだけ回る
  for (const [i, px] of [14, 26, e.w - 26, e.w - 14].entries()) {
    const a = run + i * 1.9;
    c.strokeStyle = i % 2 ? '#7f4a5a' : '#a06070';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x + px, y + 26);
    c.lineTo(x + px + cos(a) * 8 * (e.dx ? 1 : 0), y + 41 + sin(a) * 5 * (e.dx ? 1 : 0));
    c.stroke();
  }
  put(c, spr(`kago${e.w}`, -22, -8, e.w + 22, 34, () => {
    slab(-20, 4, e.w + 40, 7, 3, '#54382f', '#33231f', '#87604a', 1.4, 0.9);
    slab(0, 0, e.w, 26, 4, '#c8324a', '#86203a', '#f0707a', 2.6, 1.4);
    if (!pen.edge) {
      inner(rr(3, 1, e.w - 6, 3, 1), '#ffe2a0');
      for (let q = 10; q < e.w - 8; q += 16) inner(poly(q, 21, q + 7, 10, q + 14, 21), '#f6b93b');
    }
    for (const q of [6, e.w - 6]) tassel(q, 22, 7, 12);
  }, { edge: 2.2, shadow: 0.25 }), x, y + (e.dx ? sin(k.time * 30) * 1 : 0));
});
const medamaSpr = (st: number) => spr(`medama${st}`, -18, -30, 18, 6, () => {
  for (const s of [-1, 1]) slab(s * 6 - 3, -7, 6, 9, 2, '#7a3b52', '#4a2036', '#b06a84', 1, 0.6);
  face(circle(0, -15, 13), INKN.white, '#d2c4c4', '#ffffff', 3, 1.4);
  if (pen.edge) return;
  if (st) {
    wire([-6, -20, 5, -10], ON.m, 3);
    wire([5, -20, -6, -10], ON.m, 3);
  } else for (const a of [2.4, 3.2, 4]) wire([cos(a) * 12, -15 + sin(a) * 12, cos(a) * 8, -15 + sin(a) * 9], INKN.red, 1.2);
}, { edge: 2.4, edgeCol: ON.r, shadow: 0.25 });
export function medamaDraw(c: C2D, e: Ent, k: LookCtx): void {
  const [x, y] = posOf(e, k);
  const cx = x + e.w / 2;
  const fy = y + e.h;
  const st = e.stun > 0;
  putAt(c, medamaSpr(st ? 1 : 0), cx, fy, st ? sin(k.time * 20) * 0.1 : sin(k.time * 12) * 0.1, 1, st ? 0.7 : 1 + sin(k.time * 12) * 0.04);
  if (st) return;
  const l = e.dir * 4;
  c.fillStyle = ON.r;
  c.beginPath();
  c.arc(cx + l, fy - 15, 6, 0, 7);
  c.fill();
  c.fillStyle = ON.x;
  c.beginPath();
  c.arc(cx + l + e.dir, fy - 15, 3, 0, 7);
  c.fill();
}
registerEntLook('medama', only('mid', (c, e, _d, k) => medamaDraw(c, e, k)));
export function gaDraw(c: C2D, e: Ent, k: LookCtx): void {
  const [x, y] = posOf(e, k);
  const f = Math.abs(sin(k.time * 22 + e.id));
  c.save();
  c.translate(x + 6, y + 5);
  if (e.bye) c.rotate(k.time * 14);
  for (const s of [-1, 1]) putAt(c, spr('gaw', -2, -13, 17, 11, () => {
    face(new Path2D('M0,0 Q6,-13 15,-10 Q16,-2 7,1 Q12,5 8,9 Q3,8 0,2Z'), '#b48ad6', '#6d4a94', '#e6cdf6', 1.4, 0.9);
    if (!pen.edge) {
      inner(circle(9, -6, 2.6), INKN.white);
      inner(circle(9, -6, 1.2), ON.x);
    }
  }, { edge: 1.8, edgeCol: ON.p }), 0, 0, 0, s * (0.35 + f * 0.65), 1);
  c.fillStyle = ON.d;
  c.beginPath();
  c.ellipse(0, 0, 3, 7, 0, 0, 7);
  c.fill();
  c.restore();
}
registerEntLook('gaB', only('front', (c, e, _d, k) => gaDraw(c, e, k)));
registerEntLook('ga', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  put(c, spr('gasu', -18, -4, 18, 24, () => {
    face(new Path2D('M-14,-2 L14,-2 Q16,14 4,20 Q-2,23 -7,18 Q-16,10 -14,-2Z'), '#9a86a8', '#5e4d70', '#cdbedb', 2.4, 1.2);
    if (!pen.edge) for (const [x, y] of [[-5, 6], [5, 9], [-1, 14]]) inner(circle(x, y, 2.6), ON.x);
  }, { edge: 2 }), e.x + 16, e.y);
  void k;
});

// ======== 大灯籠。火が入ると、壁一面の障子の目が開く ========
registerEntLook('oi', (c, e, d, k, layer) => {
  if (k.s.sec === e.sec) PROPS.chase?.(c, e, d, k as PropCtx, layer as 'front');
});
registerEntLook('oto', (c, e, _d, k, layer) => {
  const cx = e.x + e.w / 2;
  const by = e.y + e.h;
  const t = e.tm / 60;
  if (layer === 'back') {
    // 壁一面の障子
    for (let r = 0; r < 5; r++)
      for (let q = -10; q <= 8; q++) {
        const x = cx + q * 84;
        const y = by - 96 - r * 92 + 8;
        const d = Math.hypot(x - cx, y - by) / 420;
        const on = clamp((t - 0.35 - d) * 4, 0, 1);
        put(c, spr('otos', -40, -44, 40, 44, () => {
          slab(-39, -43, 78, 86, 1, '#4c3a3a', '#2f2430', '#6b5450', 1.6, 0.9);
          inner(rr(-34, -38, 68, 76, 0), '#55608a');
          for (const g of [-12, 10]) inner(rr(g, -38, 2.4, 76, 0), '#3c2f36');
          for (const g of [-14, 12]) inner(rr(-34, g, 68, 2.4, 0), '#3c2f36');
        }), x, y);
        if (on > 0) {
          putA(c, spr('otol', -36, -40, 36, 40, () => {
            inner(rr(-34, -38, 68, 76, 0), '#ffe2a0');
            for (const g of [-12, 10]) inner(rr(g, -38, 2.4, 76, 0), '#a8703c');
            for (const g of [-14, 12]) inner(rr(-34, g, 68, 2.4, 0), '#a8703c');
          }), x, y, on);
          const o = clamp((t - 0.8 - d) * 6, 0, 1) * (t > 1.2 ? blink(k.time, q * 3 + r) : 1);
          if (o > 0)
            for (const s of [-1, 1]) {
              putAt(c, spr('otome', -15, -11, 15, 11, () => face(new Path2D('M-13,0 Q0,-13 13,0 Q0,13 -13,0Z'), INKN.white, '#d8cfc0', '#fff', 1.4, 0.8), { edge: 2, edgeCol: PAL.ink }), x + s * 16, y, 0, 1, Math.max(0.08, o));
              if (o > 0.4) {
                const dx = cx - x - s * 16;
                const dy = by - 50 - y;
                const l = Math.hypot(dx, dy) || 1;
                c.fillStyle = PAL.ink;
                c.beginPath();
                c.arc(x + s * 16 + (dx / l) * 5, y + (dy / l) * 3, 4.4, 0, 7);
                c.fill();
              }
            }
        }
      }
    return;
  }
  if (layer !== 'mid') return;
  const lit = e.tm > 0;
  if (lit) glowAt(c, '#ffb84d', cx, by - 52, 120 + smooth(t * 1.4) * 330 + sin(k.time * 6) * 6, 0.8);
  putAt(c, spr(`oto${lit ? 1 : 0}`, -46, -112, 46, 5, () => {
    slab(-34, -12, 68, 14, 2, '#6b4b3c', '#45302b', '#a47c5c', 2, 1.2);
    slab(-6, -24, 12, 14, 1, '#54382f', '#33231f', '#87604a', 1.4, 0.8);
    lampion(0, -98, 62, 76, lit ? { col: '#ffb84d', dark: '#d9702a', light: '#fff0c0', glow: 1.4, warm: '#fffbe0' } : { col: '#6a6284', dark: '#3f3858', light: '#8e86a8' });
    face(new Path2D('M-42,-94 Q0,-116 42,-94 L36,-88 Q0,-104 -36,-88Z'), '#c8324a', '#86203a', '#f0707a', 2, 1.2);
    text(pen.c, '灯', 0, -58, { size: 30, font: 'head', align: 'center', base: 'middle', color: pen.edge > 0 ? 'transparent' : lit ? '#a8401f' : '#2b2440' });
  }, { edge: 2.6, shadow: 0.3, text: true }), cx, by, lit && t < 0.5 ? sin(k.time * 50) * 0.03 : 0, lit ? 1 + Math.max(0, 0.18 - t * 0.3) : 1);
  if (lit) for (const s of [-1, 1]) flame(c, cx + s * 54, by - 8, 30, k.time, FIRE as any, s + 2);
});

// ======== 指さし・しるし・目の札・闇 ========
const handSpr = (who: number) => spr('yubi' + who, -20, -13, 16, 13, () => {
  // 右を指す手。指先が原点の右
  const [a, b, l] = who ? [PAL.zure, PAL.zureD, PAL.zureL] : [PAL.michi, PAL.michiD, PAL.michiL];
  slab(-18, -8, 10, 16, 4, a, b, l, 1.6, 1);
  slab(-10, -9, 13, 17, 6, '#fff1dc', '#d8b898', '#ffffff', 1.8, 1);
  slab(-2, -7, 16, 7, 3.5, '#fff1dc', '#d8b898', '#ffffff', 1.4, 0.9);
  if (!pen.edge) for (const y of [1.5, 5]) inner(rr(-3, y, 6, 1.2, 0.6), '#d8b898');
}, { edge: 2, edgeCol: PAL.ink });
/** しるし。両方の画面に出る */
function drawMark(c: C2D, x: number, y: number, who: number, age: number, t: number, a: number): void {
  const p = clamp(age / 8, 0, 1);
  const s = p < 1 ? 1.7 - 0.7 * p : 1;
  c.save();
  c.globalAlpha *= a;
  c.strokeStyle = colOf(who);
  c.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    const q = (t * 0.9 + i * 0.5) % 1;
    c.globalAlpha = a * (1 - q) * 0.9;
    c.beginPath();
    c.ellipse(x, y, 8 + q * 22, (8 + q * 22) * 0.42, 0, 0, 7);
    c.stroke();
  }
  c.globalAlpha = a;
  const bob = Math.abs(sin(t * 6)) * 7;
  putAt(c, handSpr(who), x, y - 18 - bob, Math.PI / 2, s);
  c.restore();
}
const last: { p: HeroPose | null }[] = [{ p: null }, { p: null }];

/** 闇の絵。小さく描いて引きのばす */
let dark: HTMLCanvasElement | null = null;
let shade = 1; // 0=明るい 1=闇
let rad = 192;
export function darkness(c: C2D, k: LookCtx, holes: [number, number, number, number][], a: number, tint = '#0a0818'): void {
  if (a <= 0.01) return;
  const Q = 0.5;
  dark ??= document.createElement('canvas');
  if (dark.width !== VIEW_W * Q) {
    dark.width = VIEW_W * Q;
    dark.height = VIEW_H * Q;
  }
  const g = dark.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, dark.width, dark.height);
  g.fillStyle = tint;
  g.fillRect(0, 0, dark.width, dark.height);
  g.globalCompositeOperation = 'destination-out';
  for (const [x, y, r, s] of holes) {
    const X = k.sx(x) * Q;
    const Y = k.sy(y) * Q;
    const R = r * k.cam.z * Q;
    if (X < -R || Y < -R || X > dark.width + R || Y > dark.height + R || R < 1) continue;
    const q = g.createRadialGradient(X, Y, 0, X, Y, R);
    q.addColorStop(0, `rgba(0,0,0,${s})`);
    q.addColorStop(0.82, `rgba(0,0,0,${s})`);
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.beginPath();
    g.arc(X, Y, R, 0, 7);
    g.fill();
  }
  c.save();
  c.globalAlpha = a;
  c.imageSmoothingEnabled = true;
  c.drawImage(dark, 0, 0, VIEW_W, VIEW_H);
  c.restore();
}

/** 目の札に描く小さな絵。中心が原点、およそ 34x26 */
const ICON: Record<string, (c: C2D, k: LookCtx, who: number) => void> = {
  ita: (c, _k, who) => {
    putAt(c, washi(64, who), -20, -3, 0, 0.62, 0.8);
    outline(c, rr(-21, -4, 42, 12, 3), who, 0, 1.8);
  },
  // 本物そっくりの幻
  maboroshi: (c, k, who) => {
    c.save();
    c.globalAlpha *= 0.55 + 0.25 * sin(k.time * 3);
    putAt(c, washi(64, who), -20, -3, 0, 0.62, 0.8);
    c.restore();
    outline(c, rr(-21, -4, 42, 12, 3), who, 0, 1.8);
    text(c, 'ニセ', 0, 2, { size: 13, align: 'center', base: 'middle', color: PAL.red, font: 'head', edge: PAL.paperL, edgeW: 3 });
  },
  toge: (c) => putAt(c, togeSpr(2, -1), -19, 9, 0, 0.6),
  ana: (c) => {
    putAt(c, board(1, 40), -21, -5, 0, 0.42, 0.5);
    putAt(c, board(2, 40), 8, -5, 0, 0.42, 0.5);
    inner2(c, rr(-7.6, -5, 15.6, 18, 0), ON.x);
  },
  fune: (c) => putAt(c, spr('icfune', -30, -20, 30, 16, () => {
    face(new Path2D('M-22,-4 Q-16,1 -10,1 L10,1 Q16,1 24,-6 Q20,12 8,13 L-8,13 Q-20,12 -22,-4Z'), '#8a5f45', '#503529', '#c0906a', 2, 1.2);
  }, { edge: 2 }), 0, 0, 0, 0.95),
  hari: (c) => putAt(c, spr('ichari', -24, -20, 24, 18, () => {
    slab(-20, -16, 6, 8, 1, '#4a3a4a', '#2e2434', '#6a566a', 1, 0.6);
    slab(-24, -10, 16, 16, 2, '#87604a', '#54382f', '#b98d68', 1.6, 1);
    slab(6, -4, 14, 20, 2, '#87604a', '#54382f', '#c49a72', 1.6, 1);
    if (pen.edge) return;
    inner(rr(-24, 3, 16, 3, 1), ON.r);
    inner(poly(-20, 9, -12, 9, -16, 14), PAL.red);
    inner(poly(9, -9, 17, -9, 13, -14), PAL.red);
  }, { edge: 2 }), 0, 0, 0, 0.85),
  futon: (c) => putAt(c, spr('icfuton', -26, -14, 26, 14, () => {
    slab(-23, 0, 46, 12, 6, '#3c8f9c', '#23596e', '#7fd0c8', 2, 1);
    slab(-22, -10, 44, 12, 6, '#d65a4a', '#9a3340', '#f59a78', 2, 1);
    if (!pen.edge) inner(rr(-16, -8, 32, 4, 2), '#fff6e2');
  }, { edge: 2 }), 0, 1, 0, 0.85),
  tani: (c) => putAt(c, togeSpr(2, -1), -19, 9, 0, 0.6),
  medama: (c) => {
    putAt(c, medamaSpr(0), 0, 12, 0, 0.85);
    inner2(c, circle(2, -1, 5), ON.r);
    inner2(c, circle(3, -1, 2.4), ON.x);
  },
  ga: (c, k) => {
    c.save();
    c.scale(1.1, 1.1);
    gaDraw(c, { x: -6, y: -5, id: 1, bye: 0 } as unknown as Ent, { ...k, time: k.time * 0.3, prev: k.s } as LookCtx);
    c.restore();
  },
  kanban: (c) => putAt(c, hariSpr(64, 60, true, -1), -14, -13, 0, 0.42),
  ton: (c) => putAt(c, tonSpr(1, false), 0, -14, 0, 0.95),
  hito: () => {},
};
const inner2 = (c: C2D, p: Path2D, col: string): void => {
  c.fillStyle = col;
  c.fill(p);
};
export const addIcon = (name: string, f: (c: C2D, k: LookCtx, who: number) => void): void => {
  ICON[name] = f;
};
let cardAt = -99;
let cardKey = '';
/** 受け持ちの札。いつも左上。区画に入ったときと、入れ替わったときだけ大きい(足場や相方を隠さないよう、真ん中には出さない) */
function drawCard(c: C2D, k: LookCtx, x: number, y: number, s: number, a: number, turn: number): void {
  const eyes = k.lv.secs[k.s.sec].opt.eyes as [string[], string[]] | undefined;
  if (!eyes || a <= 0 || !(eyes[0].length + eyes[1].length)) return;
  c.save();
  c.globalAlpha = a;
  c.translate(x, y);
  c.scale(s * Math.max(0.05, Math.abs(cos(turn * Math.PI))), s);
  const list: (0 | 1)[] = k.me < 0 ? [0, 1] : [k.me as 0 | 1];
  let ox = 0;
  for (const w of list) {
    const mine = eyes[w ^ k.s.swap] ?? [];
    const his = eyes[(w ^ k.s.swap) ^ 1] ?? [];
    const row = (yy: number, ids: string[], open: boolean) => {
      if (s > 1.2 && k.me >= 0) text(c, open ? '自分だけ見える' : '相方だけ見える', ox + 8, yy - 13, { size: 6.6, align: 'left', base: 'middle', color: open ? colOf(w) : PAL.inkL });
      if (s > 1.2) yy += 3;
      eyeMark(c, ox + 18, yy, open ? 11 : 10, open ? w : 1 - w, open ? blink(k.time, 1) : 0.12);
      if (!open) {
        c.strokeStyle = PAL.red;
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(ox + 9, yy + 8);
        c.lineTo(ox + 27, yy - 8);
        c.stroke();
      }
      if (!ids.length) text(c, 'なし', ox + 58, yy, { size: 11, align: 'center', base: 'middle', color: PAL.inkL });
      ids.forEach((id, n) => {
        c.save();
        c.translate(ox + 58 + n * 44, yy);
        if (!open) c.globalAlpha = a * 0.85;
        ICON[id]?.(c, k, open ? w : 1 - w);
        c.restore();
      });
    };
    const n = Math.max(1, mine.length, his.length);
    if (s > 1.2) c.translate(0, -3);
    panel(c, ox - 2, -4, 44 + n * 44, 76, { kind: 'paper', r: 10, alpha: 0.94 });
    row(16, mine, true);
    c.strokeStyle = fade(PAL.paperX, 0.7);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(ox + 8, 34);
    c.lineTo(ox + 30 + n * 44, 34);
    c.stroke();
    row(52, his, false);
    ox += 54 + n * 44;
  }
  c.restore();
}

icons2(addIcon);
/** うす目: 同じ所で5回続けてやられると、5秒ごとに少しの間だけ、相方にしか見えない物も透けて見える */
const PEEK = 48;
const peeking = (s: PlatState): boolean => !s.dead && s.fails >= 5 && s.f % 300 < PEEK;
/** 隠れた物が急に見えるのは、わざとか不具合か分からない。わざと見せている間は、理由を言葉で出す */
function whySeen(c: C2D, k: LookCtx): void {
  const { s } = k;
  if (k.me < 0 || (!s.dead && !peeking(s))) return;
  const t = s.dead ? s.dead.t : s.f % 300;
  const end = s.dead ? DEAD_TIME : PEEK;
  const a = clamp((t - (s.dead ? 8 : 0)) / 6, 0, 1) * clamp((end - t) / 6, 0, 1);
  if (a <= 0 || !(k.lv.hasSee || s.e.some((e) => ((e.d >= 0 ? k.lv.ents[e.d].see : undefined) ?? e.see) !== undefined))) return;
  const [name, say] = s.dead ? ['種明かし', 'やられた時だけ、相方の見ていた物も見える'] : ['うす目', '何度もやられたので、相方の物も少しだけ見える'];
  const w0 = textWidth(c, name, { size: 17, font: 'head' });
  const w = w0 + textWidth(c, say, { size: 14 }) + 52;
  c.save();
  c.globalAlpha = a;
  panel(c, VIEW_W / 2 - w / 2, 52, w, 32, { kind: 'dark', r: 11 });
  text(c, name, VIEW_W / 2 - w / 2 + 20, 68, { size: 17, font: 'head', base: 'middle', color: PAL.goldL });
  text(c, say, VIEW_W / 2 - w / 2 + 32 + w0, 68, { size: 14, base: 'middle', color: PAL.paperL });
  c.restore();
}
/** マウスで指す所。届かないときは、届くいちばん先を示す */
function aimRing(c: C2D, k: LookCtx, x: SeeState): void {
  const m = k.v.mouse;
  if (m && !k.s.dead && !k.s.h[m.who].gone && (k.s.rules.main ?? 'see') === 'see') {
    const h = k.s.h[m.who];
    const ox = k.sx(k.at[m.who].x + h.w / 2);
    const oy = k.sy(k.at[m.who].y + h.h * 0.4);
    const l = Math.hypot(m.x - ox, m.y - oy) || 1;
    const q = Math.min(1, (MOUSE_MAX * k.cam.z) / l);
    const X = ox + (m.x - ox) * q;
    const Y = oy + (m.y - oy) * q;
    const left = x.f[m.who].n > 0;
    c.save();
    c.globalAlpha = left ? 1 : 0.4;
    if (q < 1) {
      c.strokeStyle = fade(PAL.paperL, 0.6);
      c.lineWidth = 2;
      c.setLineDash([4, 5]);
      c.beginPath();
      c.moveTo(X, Y);
      c.lineTo(m.x, m.y);
      c.stroke();
      c.setLineDash([]);
    }
    for (const [w, col] of [[5.5, PAL.ink], [2.6, left ? colL(m.who) : PAL.paperX]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.arc(X, Y, 11, 0, 7);
      c.stroke();
    }
    putAt(c, handSpr(m.who), X + 9, Y + 13, -2.2, 0.8);
    c.restore();
  }
}
registerRuleLook('see', {
  eye(k) {
    return peeking(k.s) ? -1 : undefined;
  },
  mirror: (k) => k.me >= 0 && !!seeOf(k.s) && isMirror(seeOf(k.s), k.me),
  pose(p, i, k) {
    const t = seeOf(k.s)?.f[i];
    for (const e of k.s.e) if (e.t === 'oto' && e.tm > 0) {
      p.act = 'cheer';
      p.mood = 'happy';
    }
    if (t && t.t > TAP && p.act === 'idle') p.look = [clamp(t.dx / 80, -1, 1), clamp(t.dy / 80, -1, 1)];
    last[i].p = { ...p };
  },
  front(c, k) {
    const x = seeOf(k.s);
    if (!x) return;
    // ダメ出し三択では、2人が段に乗って時計が動き出すまでは、ふつうの1人に見える(灯籠の前で、増えた体だけが宙に浮かないように)
    const wait = k.s.e.find((e) => e.t === 'dame');
    const clones = (k.lv.secs[k.s.sec].opt.clones && !(wait && !wait.r && !wait.st)) || (k.eye >= 0 && x.me[k.eye as 0 | 1] === 'bunshin');
    if (clones && k.me >= 0 && !k.s.dead) {
      const p = last[1 - k.me].p;
      const step = (typeof clones === 'number' && clones > 1 ? clones : 6) * T;
      if (p) for (const d of cloneAt(k, step)) drawHero(c, { ...p, x: p.x + d, t: p.t + Math.abs(d) * 1.3 });
    }
    gear(c, k);
    // 伸びる腕
    for (const i of [0, 1] as const) {
      const f = x.f[i];
      const h = k.s.h[i];
      if (f.t < 0 || (f.t <= TAP && !f.ms) || h.gone || k.s.dead) continue;
      const ax = k.at[i].x + h.w / 2;
      const ay = k.at[i].y + h.h * 0.55;
      const bx = ax + f.dx;
      const by = ay + f.dy;
      const l = Math.hypot(f.dx, f.dy) || 1;
      const nx = -f.dy / l;
      const ny = f.dx / l;
      const w = Math.min(10, l * 0.06) * sin(k.time * 11);
      c.save();
      c.lineCap = 'round';
      for (const [lw, col] of [[13, PAL.ink], [9, colOf(i)], [3, colL(i)]] as const) {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.beginPath();
        c.moveTo(ax, ay);
        c.quadraticCurveTo((ax + bx) / 2 + nx * w, (ay + by) / 2 + ny * w, bx - (f.dx / l) * 14, by - (f.dy / l) * 14);
        c.stroke();
      }
      const fl = f.dx < 0 ? -1 : 1;
      putAt(c, handSpr(i), bx - (f.dx / l) * 10, by - (f.dy / l) * 10, Math.atan2(f.dy, f.dx), 1.15, 1.15 * fl);
      c.restore();
    }
    if (!isDark(k)) for (const m of x.m) if (m.tm > 0) drawMark(c, m.x, m.y, m.i, MARK_LIFE - m.tm, k.time, clamp(m.tm / 14, 0, 1));
  },
  screen(c, k) {
    const x = seeOf(k.s);
    if (!x) return;
    drawDark(c, k);
    aimRing(c, k, x);
  },
  cam(t, k) {
    const x = seeOf(k.s);
    // 飛び降りる前に、谷底まで見せる
    const pk = k.lv.secs[k.s.sec].opt.peek as [number, number, number, number, number] | undefined;
    if (pk) {
      const q = k.lv.secs[k.s.sec];
      if (k.s.h.every((h) => h.y + h.h < q.y + pk[4] * T)) {
        t.x = q.x + (pk[0] + pk[2] / 2) * T;
        t.y = q.y + (pk[1] + pk[3] / 2) * T;
        t.z = Math.min(VIEW_W / (pk[2] * T), VIEW_H / (pk[3] * T));
        t.free = true;
      }
    }
    // 縦穴では、横は動かさず、穴の幅がいつも全部入るようにする
    const ln = k.lv.secs[k.s.sec].opt.lane as [number, number, number, number] | undefined;
    if (ln) {
      const q = k.lv.secs[k.s.sec];
      const x0 = q.x + ln[0] * T;
      if (k.s.h.every((h) => h.x > x0 - 4 * T && h.x < x0 + (ln[1] + 1) * T)) {
        t.x = x0 + (ln[1] * T) / 2;
        t.y += (ln[2] ?? 0) * T;
        t.z = Math.min(ln[3] ?? 1, VIEW_W / ((ln[1] + 1) * T));
        t.free = true;
      }
    }
    if (x && k.lv.secs[k.s.sec].opt.trade && k.me >= 0 && !k.s.dead) {
      const o = (1 - k.me) as 0 | 1;
      t.x = k.at[o].x + 13 + clamp(k.s.h[o].vx * 26, -90, 90);
      t.y = k.at[o].y - 10;
    }
    for (const e of k.s.e)
      if (e.t === 'oto' && e.tm > 0) {
        // 大灯籠の見せ場: ぐっと寄ってから、壁一面が入るまで引く
        const q = e.tm / 60;
        t.x = e.x + 32 - 60;
        t.y = e.y - 60;
        t.z = q < 0.5 ? 1.25 : 0.78;
        t.free = true;
      }
  },
  hud(c, k) {
    const x = seeOf(k.s);
    if (!x) return;
    whySeen(c, k);
    // 目の札。区画に入ったときと入れ替わったときは大きく出す
    const key = `${k.s.id},${k.s.sec},${k.s.swap}`;
    if (key !== cardKey) {
      cardKey = key;
      cardAt = k.time;
    }
    const q = k.time - cardAt;
    const big = q < 2.4 ? 1 : clamp(1 - (q - 2.4) / 0.35, 0, 1);
    const b = smooth(big);
    if (!k.s.dead) drawCard(c, k, 14, lerp(46, 58, b), lerp(k.me < 0 ? 0.72 : 0.86, k.me < 0 ? 1.3 : 1.75, b), 1, q < 0.3 ? 0.5 - q / 0.6 : 0);
    // 指の残り。体の上に、3本の指で
    for (const i of [0, 1] as const) {
      if (k.me >= 0 && i !== k.me) continue;
      const f = x.f[i];
      const X = k.me < 0 && i === 1 ? VIEW_W - 92 : 16;
      const Y = VIEW_H - 26;
      for (let j = 0; j < FINGERS; j++) {
        const on = j < f.n;
        c.globalAlpha = on ? 1 : 0.32;
        putAt(c, handSpr(i), X + 12 + j * 26, Y, -Math.PI / 2, 0.72 * (f.jam > 0 ? 1 + sin(k.time * 40) * 0.08 : 1));
        c.globalAlpha = 1;
        if (j === f.n && f.rc > 0) {
          c.fillStyle = fade(PAL.paperL, 0.8);
          c.fillRect(X + 3 + j * 26, Y + 16, (18 * f.rc) / FINGER_BACK, 3);
        }
      }
    }
  },
});
/** 相方の分身の位置(6タイルおき。盤面の端からはみ出さない側へ) */
function cloneAt(k: LookCtx, step: number): number[] {
  const sec = k.lv.secs[k.s.sec];
  const o = (1 - k.me) as 0 | 1;
  const x = k.at[o].x - sec.x;
  const o2 = sec.opt.lane as number[] | undefined;
  // 列の左端。opt.lane があれば、その1つ右から
  const n = Math.floor((x - (o2 ? o2[0] + 1 : 3) * T) / step);
  const out: number[] = [];
  for (let j = 0; j < 3; j++) if (j !== clamp(n, 0, 2)) out.push((j - clamp(n, 0, 2)) * step);
  return out;
}
const isDark = (k: LookCtx): boolean => k.lv.secs[k.s.sec].opt.ton !== undefined;

function drawDark(c: C2D, k: LookCtx): void {
  const { s } = k;
  const x = seeOf(s);
  const o = k.lv.secs[s.sec].opt;
  if (isDark(k)) {
    const t = tonOf(s);
    let bright = s.dead ? 1 : 0;
    const holes: [number, number, number, number][] = [];
    if (t) {
      const hh = t.held ? k.at[t.held - 1] : null;
      const cx = hh ? hh.x + s.h[t.held - 1].w / 2 : posOf(t, k)[0] + 10;
      const cy = hh ? hh.y - 10 : posOf(t, k)[1] + 13;
      rad += ((t.lit ? t.r : 0) - rad) * (1 - Math.exp(-k.v.dt * 14));
      holes.push([cx, cy, rad * (1 + sin(k.time * 5) * 0.012), 1]);
    }
    for (const e of s.e) {
      if (e.off || e.gone) continue;
      if (e.t === 'oto' && e.tm > 0) bright = 1;
      const g = e.t === 'btn' ? 0.55 : e.t === 'lantern' ? (e.lit === 3 ? 0.9 : 0.5) : e.t === 'goal' || e.t === 'oto' ? 0.6 : e.t === 'gu' ? 0.35 : e.glow ?? k.lv.ents[e.d]?.glow ?? 0;
      if (g) holes.push([e.x + e.w / 2, e.y + e.h / 2, e.t === 'lantern' ? 84 : e.t === 'btn' ? Math.max(40, e.w * 0.8) : 54, g]);
    }
    shade += ((bright ? 0 : 1) - shade) * (1 - Math.exp(-k.v.dt * (bright ? 5 : 9)));
    darkness(c, k, holes, shade * (k.me < 0 ? 0.8 : 0.975));
    if (shade < 0.05) return;
    // 闇の中でも光る物: 2人の目、敵の目、しるし
    const view = () => {
      c.save();
      if (k.mir) {
        c.translate(VIEW_W, 0);
        c.scale(-1, 1);
      }
      c.translate(VIEW_W / 2, VIEW_H / 2);
      c.scale(k.cam.z, k.cam.z);
      c.translate(-k.cam.x, -k.cam.y);
    };
    view();
    c.globalAlpha = shade;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (s.dead || h.gone) continue;
      const q = k.at[i];
      const hx = q.x + h.w / 2;
      const hy = q.y + h.h * 0.36;
      if (t && t.lit && Math.hypot(hx - t.x - 10, hy - t.y - 13) < t.r * 0.85) continue;
      const b = blink(k.time, i + 0.5);
      for (const d of [-5, 6]) {
        c.fillStyle = INKN.white;
        c.beginPath();
        c.ellipse(hx + d + h.face * 2, hy, 4.4, 5.4 * Math.max(0.1, b), 0, 0, 7);
        c.fill();
        c.fillStyle = colOf(i);
        c.beginPath();
        c.ellipse(hx + d + h.face * 3.6, hy, 2.1, 2.8 * Math.max(0.1, b), 0, 0, 7);
        c.fill();
      }
    }
    for (const e of s.e) {
      const v = k.lv.ents[e.d]?.see ?? e.see;
      if (e.off || (v !== undefined && k.eye >= 0 && (v ^ s.swap) !== k.eye)) continue;
      if (e.t === 'medama') medamaDraw(c, e, k);
      else if (e.t === 'gaB') gaDraw(c, e, k);
    }
    for (const m of x.m) if (m.tm > 0) drawMark(c, m.x, m.y, m.i, MARK_LIFE - m.tm, k.time, clamp(m.tm / 14, 0, 1));
    c.restore();
    return;
  }
  shade = 0;
  rad = 192;
  if (k.me < 0 || s.dead) return;
  if (o.trade) {
    // 目玉交換: 相方の周りだけ
    const h = s.h[(1 - k.me) as 0 | 1];
    const q = k.at[(1 - k.me) as 0 | 1];
    // 半径は、8タイル下(上)の階にいる自分が映らない大きさ
    const holes: [number, number, number, number][] = [[q.x + h.w / 2, q.y + h.h / 2, 6.2 * T, 1]];
    for (const e of s.e) if (e.t === 'koko' && !e.done) holes.push([e.x + 16, e.y, 58, 0.85]);
    darkness(c, k, holes, 1, '#060410');
  } else if (o.oni && s.h[(1 - k.me) as 0 | 1].on === 3 && s.h[(1 - k.me) as 0 | 1].onId === k.me) {
    // だーれだ? 目をふさがれて、足もとしか見えない
    const h = s.h[k.me as 0 | 1];
    const q = k.at[k.me as 0 | 1];
    darkness(c, k, [[q.x + h.w / 2, q.y + h.h - 4, T, 1]], 0.99);
  } else if (x.me[k.me as 0 | 1] === 'yami') {
    const h = s.h[k.me as 0 | 1];
    const q = k.at[k.me as 0 | 1];
    darkness(c, k, [[q.x + h.w / 2, q.y + h.h / 2, 1.5 * T, 1]], 0.97);
  }
}

// ======== 粒 ========
registerPart('see_wave', (k, x, y, a = 0) => {
  // 見えない板に着いた波紋
  for (let i = 0; i < 3; i++) {
    const p = k.draw((c, q) => {
      const t = q.t / q.life;
      c.globalAlpha = (1 - t) * 0.95;
      c.lineWidth = 3.4 * (1 - t) + 0.6;
      c.strokeStyle = i === 1 ? colOf(a) : INKN.white;
      c.beginPath();
      c.ellipse(0, 0, 8 + t * (34 + i * 9), 2.4 + t * 7, 0, 0, 7); // 位置は、呼ぶ側が合わせてある
      c.stroke();
      c.globalAlpha = 1;
    }, x, y + 1, 0.42);
    p.wait = i * 0.055;
  }
  for (let i = 0; i < 6; i++) {
    const p = k.add('dot', i % 2 ? INKN.white : colL(a), x + k.r(-12, 12), y, k.r(0.25, 0.45));
    k.shoot(p, k.r(-2.7, -0.4), k.r(60, 170));
    p.g = 420;
    p.size = k.r(0.4, 0.8);
  }
});
registerPart('see_paper', (k, x, y, a = 1) => {
  // 障子が破れる
  for (let i = 0; i < 22; i++) {
    const p = k.add(i % 4 === 0 ? 'strip' : 'scrap', i % 5 === 0 ? '#8a6750' : i % 2 ? '#efe6d2' : '#fffaf0', x + k.r(-6, 6), y + k.r(-34, 30), k.r(0.6, 1.3));
    k.shoot(p, (a > 0 ? 0 : Math.PI) + k.r(-1.1, 1.1), k.r(140, 460));
    p.g = 520;
    p.drag = 2.2;
    p.vr = k.r(-9, 9);
    p.flip = k.r(0, 6);
    p.vf = k.r(4, 12);
    p.size = k.r(0.7, 1.5);
  }
  k.flash(x, y, 40, '#fff6dd', 0.14);
});
registerPart('see_poof', (k, x, y, a = 0) => {
  for (let i = 0; i < 9; i++) {
    const p = k.add('puff', i % 3 ? '#5a6c94' : '#8ea2c8', x + k.r(-8, 8), y + k.r(-14, 14), k.r(0.4, 0.8));
    k.shoot(p, k.r(0, 6.3), k.r(20, 90));
    p.vx += (a || 0) * -60;
    p.drag = 2;
    p.fade = true;
    p.size = k.r(0.5, 1);
  }
});
registerPart('futon_feather', (k, x, y, a = 1) => {
  for (let i = 0; i < 16 * a; i++) {
    const p = k.add('leaf', i % 3 ? '#fffaf0' : '#ffe2c8', x + k.r(-90, 90) * Math.min(1, a), y + k.r(-8, 6), k.r(1, 2.2));
    k.shoot(p, k.r(-2.6, -0.5), k.r(120, 460) * (0.6 + a * 0.2));
    p.g = 130;
    p.drag = 2.4;
    p.sway = k.r(20, 60);
    p.swayF = k.r(2, 5);
    p.vr = k.r(-4, 4);
    p.size = k.r(0.6, 1.2);
    p.fade = true;
  }
});
registerPart('oto_burst', (k, x, y) => {
  k.flash(x, y, 150, '#fff3c0', 0.3);
  k.ring(x, y, 260, '#ffb84d', 0.7, 12);
  k.ring(x, y, 480, '#ffe9b0', 1.1, 7);
  for (let i = 0; i < 46; i++) {
    const p = k.add(i % 3 ? 'ember' : 'star', i % 2 ? '#ffb84d' : '#fff0c0', x, y, k.r(0.8, 2.2));
    k.shoot(p, k.r(0, 6.3), k.r(120, 620));
    p.drag = 1.6;
    p.g = -30;
    p.size = k.r(0.6, 1.5);
  }
});
registerPart('ton_spark', (k, x, y, a = 1) => {
  for (let i = 0; i < 10 * a; i++) {
    const p = k.add('ember', i % 2 ? '#ffb84d' : '#ffe9b0', x, y, k.r(0.3, 0.8));
    k.shoot(p, k.r(0, 6.3), k.r(50, 220));
    p.drag = 2;
    p.size = k.r(0.5, 1.1);
  }
  k.glow(x, y, 70, '#ffb84d', 0.4);
});

// ======== 音 ========
const V = { vary: 0, pri: 2 } as const;
registerSfx('see_ita', (k) => k.mallet({ kind: 'dorei', f: k.deg(4), vol: 1, rev: 0.45 }), { gap: 0.05 });
registerSfx('see_reach', (k) => k.boing({ f: 240, to: 620, dur: 0.28, vol: 0.5 }), { gap: 0.1 });
registerSfx('see_mark0', (k) => { k.bell({ kind: 'suzu', vol: 0.8 }); k.mallet({ kind: 'tekkin', f: k.deg(7), vol: 0.9, rev: 0.3 }); k.wood({ kind: 'clap', vol: 0.5 }); }, V);
registerSfx('see_mark1', (k) => { k.bell({ kind: 'suzu', rate: 0.8, vol: 0.8 }); k.mallet({ kind: 'tekkin', f: k.deg(4), vol: 0.9, rev: 0.3 }); k.wood({ kind: 'clap', rate: 0.8, vol: 0.5 }); }, V);
registerSfx('see_jam', (k) => { k.wood({ kind: 'knock', rate: 1.4, vol: 0.9 }); k.voice({ say: 'ie', dur: 0.24, pitch: [[0, 520], [0.4, 700], [1, 380]], vol: 0.6 }); }, V);
registerSfx('see_shoji', (k) => {
  k.noise({ kind: 'hp', f: [[0, 1500], [0.07, 5200]], dur: 0.12, vol: 1.5 });
  k.noise({ kind: 'bp', f: [[0, 900], [0.12, 2600]], q: 1, am: [60, 0.8], dur: 0.2, at: 0.02, vol: 1 });
  k.taiko({ kind: 'pon', vol: 0.8 });
  k.wood({ kind: 'knock', at: 0.1, vol: 0.5 });
}, V);
registerSfx('see_swap', (k) => {
  k.wood({ kind: 'hyoshi', vol: 0.9 });
  k.pluck({ kind: 'koto', f: k.deg(2), at: 0.04, vol: 0.8 });
  k.pluck({ kind: 'koto', f: k.deg(5), at: 0.12, vol: 0.8 });
  k.pluck({ kind: 'koto', f: k.deg(9), at: 0.2, vol: 0.9 });
  k.taiko({ kind: 'oo_soft', vol: 0.9 });
}, V);
registerSfx('see_bonk', (k) => { k.wood({ kind: 'moku', rate: 0.8, vol: 1 }); k.taiko({ kind: 'oo_soft', rate: 1.5, vol: 0.5 }); }, { gap: 0.15 });
registerSfx('see_bell', (k) => { k.bell({ kind: 'rin', vol: 0.9 }); k.bell({ kind: 'suzu', at: 0.1, vol: 0.7 }); }, V);
registerSfx('futon_in', (k) => { k.noise({ kind: 'lp', f: [[0, 900], [0.12, 220]], dur: 0.16, vol: 1.3 }); k.boing({ f: 210, to: 130, dur: 0.18, vol: 0.6 }); }, { gap: 0.03 });
registerSfx('futon_hop', (k) => k.boing({ f: 170, to: 290, dur: 0.2, vol: 0.6 }), {});
registerSfx('futon_go', (k) => {
  k.taiko({ kind: 'oo', vol: 1.2 });
  k.boing({ f: 150, to: 900, dur: 0.6, depth: 0.25, wob: [12, 26], bright: 2, vol: 1.1 });
  k.noise({ kind: 'bp', f: [[0, 500], [0.5, 3600]], q: 1, dur: 0.55, env: 'swell', vol: 0.8 });
  k.voice({ say: 'aia', dur: 0.6, pitch: [[0, 360], [0.5, 760], [1, 620]], at: 0.05, vol: 0.7 });
}, { vary: 0, pri: 3 });
registerSfx('futon_reveal', (k) => { k.noise({ kind: 'lp', f: [[0, 1400], [0.2, 200]], dur: 0.3, vol: 1.6 }); k.taiko({ kind: 'oo_soft', vol: 1.1 }); k.voice({ say: 'oa', dur: 0.4, pitch: [[0, 300], [0.5, 240], [1, 330]], at: 0.12, vol: 0.5 }); }, V);
registerSfx('ton_yell', (k) => k.voice({ say: 'iaa', dur: 0.7, pitch: [[0, 620], [0.2, 980], [1, 520]], size: 0.6, vib: [11, 0.08], vol: 0.95 }), { vary: 0.06, pri: 2, gap: 0.2 });
registerSfx('ton_on', (k) => { k.noise({ kind: 'bp', f: [[0, 700], [0.12, 2600]], q: 1, dur: 0.2, vol: 0.9 }); k.flute({ f: k.deg(7), dur: 0.3, at: 0.06, vol: 0.5 } as any); }, V);
registerSfx('ton_off', (k) => { k.noise({ kind: 'hp', f: 2400, dur: 0.4, vol: 0.7 }); k.tone({ f: [[0, 420], [0.3, 160]], dur: 0.3, vol: 0.5 }); }, V);
registerSfx('ton_catch', (k) => { k.wood({ kind: 'clap', rate: 1.2, vol: 0.9 }); k.mallet({ kind: 'tekkin', f: k.deg(5), vol: 0.8 }); k.mallet({ kind: 'tekkin', f: k.deg(9), at: 0.07, vol: 0.9, rev: 0.3 }); }, V);
registerSfx('ga_hit', (k) => { k.wood({ kind: 'clap', rate: 1.5, vol: 0.9 }); k.noise({ kind: 'bp', f: [[0, 2600], [0.1, 900]], q: 2, dur: 0.12, vol: 0.7 }); }, {});
registerSfx('oto_on', (k) => {
  k.taiko({ kind: 'oo', vol: 1.3 });
  k.bell({ kind: 'gong', vol: 1 });
  [0, 2, 4, 7, 9, 11].forEach((n, i) => k.pluck({ kind: 'koto', f: k.deg(n), at: 0.25 + i * 0.09, vol: 0.8 }));
  k.bell({ kind: 'suzu', at: 0.8, vol: 0.9 });
  k.wood({ kind: 'clap', at: 0.86, vol: 0.8 });
}, { vary: 0, pri: 3 });

// ======== 出来事 ========
registerFxLook('see_ita', (f, x, y, a) => { f.play('see_ita', 0.8, a ? 0.84 : 1); f.emit('see_wave', x, y, a); f.squash(a, -5); });
registerFxLook('see_reach', (f) => f.play('see_reach', 0.7));
registerFxLook('see_mark', (f, x, y, a) => { f.play('see_mark' + a); f.emit('ring', x, y, 26); f.emit('spark', x, y, a); f.squash(a, 6); });
registerFxLook('see_jam', (f, x, y, a) => { f.play('see_jam'); f.emit('star', x, y); f.emit('sweat', x, y - 14); f.squash(a, -9); });
registerFxLook('see_ready', (f) => f.play('tick', 0.5, 1.5));
registerFxLook('see_fog', (f, x, y, _a, b) => f.emit('see_poof', x, y, b));
registerFxLook('see_shoji', (f, x, y, a, b) => { f.play('see_shoji'); f.emit('see_paper', x, y, b); f.shake(3); f.squash(a, 8); });
registerFxLook('see_swap', (f, x, y) => { f.play('see_swap'); f.emit('ring', x + 13, y, 90); f.squash(0, 8); f.squash(1, 8); f.shake(2); });
registerFxLook('see_mirror', (f, x, y) => { f.play('see_swap', 1, 0.8); f.emit('ring', x, y, 80); });
registerFxLook('see_bonk', (f, x, y, a) => { f.play('see_bonk'); f.emit('star', x, y); f.squash(a, -8); f.shake(1.5); });
registerFxLook('see_bell', (f, x, y) => { f.play('see_bell'); f.emit('sparkle', x, y); });
registerFxLook('futon_reveal', (f, x, y) => { f.play('futon_reveal'); f.emit('smoke', x, y); f.emit('futon_feather', x, y, 1.6); f.shake(5); });
registerFxLook('futon_in', (f, x, y, a) => { f.play('futon_in'); f.emit('futon_feather', x, y, 0.35); f.squash(a, -14); });
registerFxLook('futon_hop', (f, x, y, a) => { f.play('futon_hop'); f.emit('jump', x, y); f.squash(a, 6); });
registerFxLook('futon_go', (f, x, y) => { f.play('futon_go'); f.emit('futon_feather', x, y, 2.4); f.emit('ring', x, y, 110); f.squash(0, 16); f.squash(1, 16); f.shake(6); });
registerFxLook('ton_fly', (f, x, y, a) => { f.play('ton_catch'); f.emit('ton_spark', x, y - 10, 1.5); f.squash(a, 8); });
registerFxLook('ton_take', (f, x, y, a) => { f.play('grab'); f.play('ton_on', 0.7); f.emit('ton_spark', x, y - 10, 0.8); f.squash(a, 5); });
registerFxLook('ton_catch', (f, x, y, a) => { f.play('ton_catch'); f.emit('ton_spark', x, y - 10, 1.6); f.emit('ring', x, y - 10, 34); f.squash(a, -7); });
registerFxLook('ton_on', (f, x, y) => { f.play('ton_on'); f.emit('ton_spark', x, y, 1); });
registerFxLook('ton_off', (f, x, y) => { f.play('ton_off'); f.emit('smoke', x, y); });
registerFxLook('ton_wet', (f, x, y) => { f.play('splash', 0.7); f.play('ton_yell', 0.7); f.emit('splash', x, y); });
registerFxLook('ton_lost', (f, x, y) => { f.play('ton_yell'); f.emit('smoke', x, y); });
registerFxLook('medama_hit', (f, x, y, a) => { f.play('enemy_hit'); f.emit('star', x, y); f.squash(a, 9); f.shake(2); });
registerFxLook('ga_hit', (f, x, y) => { f.play('ga_hit'); f.emit('star', x, y); f.emit('see_poof', x, y); });
registerFxLook('ga_eat', (f, x, y) => { f.play('ton_off'); f.play('ton_yell', 0.8); f.emit('smoke', x, y); });
registerFxLook('oto_on', (f, x, y) => { f.play('oto_on'); f.emit('oto_burst', x, y); f.shake(8); });
void flat;
void mix;
void pattern;
void plank;
