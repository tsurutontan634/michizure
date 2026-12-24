// 仕掛けと、持ったり押したりする物の絵。ボタン・扉・錠・鍵・箱・大砲・風。
import type { EntDef } from '../../plat/level.ts';
import type { Ent } from '../../plat/state.ts';
import { drawFace } from '../hero.ts';
import { PAL, fade, hash, mix, pattern, pen } from '../ink.ts';
import {
  FIRE, TAU, abs, circle, clamp, cos, face, flame, flat, glowAt, grain, inner, lerp, poly, put, putA, putAt, rope, rr, sin, slab, smooth, spr, stud, tassel,
  twinkle, wire,
} from './kit.ts';
import type { C2D, PropCtx, PropDraw } from './kit.ts';
import { RIM } from './floor.ts';
import { drawPlate, drawSignal, sigHave, sigIndex, sigLeft, sigOn, sigTint } from './signal.ts';

// ======== ボタン ========

const SIDE_ROT: Record<string, number> = { D: 0, L: Math.PI / 2, U: Math.PI, R: -Math.PI / 2 };
/** その人専用のボタンの色。主役の体と同じ色と柄 */
const OWN = [
  { b: PAL.michi, d: PAL.michiD, l: PAL.michiL, k: 'ichimatsu' },
  { b: PAL.zure, d: PAL.zureD, l: PAL.zureL, k: 'seigaiha' },
] as const;
const isOn = (e: Ent, d: EntDef): boolean => ((d.mode ?? 'hold') === 'hold' ? !!e.down : d.mode === 'timed' ? e.tm > 0 : !!e.st);

/** 分銅の形。重さの印に使う */
const weight = (x: number, y: number, s: number): Path2D =>
  new Path2D(`M${x - 1.6 * s},${y - 4.6 * s} h${3.2 * s} v${1.8 * s} h${-0.5 * s} C${x + 3 * s},${y - 2 * s} ${x + 5 * s},${y + 1.6 * s} ${x + 4.4 * s},${y + 4.4 * s} h${-8.8 * s} C${x - 5 * s},${y + 1.6 * s} ${x - 3 * s},${y - 2 * s} ${x - 1.1 * s},${y - 2.8 * s} h${-0.5 * s}Z`);

export const btn: PropDraw = (c, e, d, k, layer) => {
  if (layer === 'back') return;
  const side: string = d.side ?? 'D';
  const vert = side === 'L' || side === 'R';
  const L = vert ? e.h : e.w; // 面に沿った長さ
  const ch = d.ch ?? '';
  const on = isOn(e, d);
  const mode = d.mode ?? 'hold';
  // 面に付いている側の中央。(nx,ny) は出っぱる向き
  const nx = side === 'L' ? 1 : side === 'R' ? -1 : 0;
  const ny = side === 'D' ? -1 : side === 'U' ? 1 : 0;
  const x = side === 'L' ? e.x : side === 'R' ? e.x + e.w : e.x + e.w / 2;
  const y = side === 'D' ? e.y + e.h : side === 'U' ? e.y : e.y + e.h / 2;
  const who = d.who as 0 | 1 | undefined;
  if (layer === 'front') {
    // その人専用の印。頭の上に出るので、乗っていても見える
    if (who === undefined) return;
    const b = sin(k.time * 2.6 + e.id) * 1.6;
    const fx = x + nx * 34;
    const fy = y + (vert ? -2 : ny * 40) + b;
    const a = e.down ? 0.35 : 1;
    putA(c, spr('btn-who' + who, -17, -17, 17, 24, (q) => {
      const t = OWN[who];
      flat(poly(-5, 11, 5, 11, 0, 19), t.d);
      flat(circle(0, 0, 13.6), t.d);
      inner(circle(0, 0, 12), PAL.paperL);
      drawFace(q, who, 0, 1, 8.2, 'normal');
    }, { shadow: 0.25 }), fx, fy, a);
    return;
  }
  // 台座の奥の壁に埋めた板。人が乗っていても紋が見える
  const pd = 18.5;
  const left = mode === 'timed' ? (e.down ? 1 : e.tm / (d.time ?? 180)) : undefined;
  drawPlate(c, ch, x - nx * pd, y - ny * pd, on, { left, r: 9.6 });
  if (mode === 'timed' && !on)
    // 時限の印。輪に時の目盛り
    put(c, spr('btn-time', -15, -15, 15, 15, () => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const r = i % 3 ? 11.6 : 11;
        wire([cos(a) * r, sin(a) * r, cos(a) * 13, sin(a) * 13], i % 3 ? '#cbb8c8' : '#ffe9ae', i % 3 ? 1.1 : 1.8);
      }
    }), x - nx * pd, y - ny * pd);
  if (mode === 'toggle')
    for (const s of [-1, 1]) {
      // 踏むたびに切り替わる印。左右2つの灯り
      const lit = s > 0 ? on : !on;
      put(c, spr('btn-tg' + (lit ? 1 : 0), -5, -5, 5, 5, () => {
        inner(circle(0, 0, 3.6), PAL.ink);
        inner(circle(0, 0, 2.5), lit ? '#ffe9a0' : '#5b4d63');
      }), x - nx * pd + (vert ? 0 : s * 16.5), y - ny * pd + (vert ? s * 16.5 : 0));
    }
  // 沈み具合。時限は、戻る直前にゆっくりせり上がる
  let sink = e.down ? 1 : (mode === 'once' && e.st) || (mode === 'timed' && e.tm > 0) ? 0.86 : 0;
  if (mode === 'timed' && e.tm > 0 && !e.down) sink = 0.86 * smooth(clamp((e.tm / (d.time ?? 180)) * 1.15, 0, 1));
  const lift = 5.2 * (1 - sink);
  const heavy = !!d.heavy;
  const i = sigIndex(ch);
  const t = sigTint(ch);
  const rot = SIDE_ROT[side];
  const l = Math.round(L);
  const own = who === undefined ? '' : 'w' + who;
  put(c, spr(`btn-base${side}${l}${heavy ? 'h' : ''}`, -l / 2 - 8, -l / 2 - 8, l / 2 + 8, l / 2 + 8, () => {
    if (heavy) slab(-l / 2 - 2.6, -3.4, l + 5.2, 4.2, 1.2, '#5d6072', '#363848', '#a0a4b8', 1.3, 0.7);
    else slab(-l / 2 - 1.6, -2.8, l + 3.2, 3.6, 1.2, '#5a4660', '#362640', '#8f7a9c', 1.2, 0.7);
  }, { ...RIM, rot }), x, y);
  put(c, spr(`btn-cap${i}${side}${l}${heavy ? 'h' : ''}${own}${on ? 1 : 0}`, -l / 2 - 8, -l / 2 - 8, l / 2 + 8, l / 2 + 8, (q) => {
    const w = l / 2 - (heavy ? 0.4 : 1.4);
    if (heavy) {
      // 分厚い鉄の踏み板。2人分の重さが要る
      slab(-w, -3.6, w * 2, 4.4, 0.8, '#7b7f94', '#474a5e', '#c9cddd', 1.5, 0.9);
      if (pen.edge > 0) return;
      inner(rr(-w, -3.6, w * 2, 1.4, 0.4), on ? t.l : t.c);
      for (const s of [-1, 1]) stud(s * (w - 3.4), -0.6, 1.2, '#c9cddd', '#474a5e', '#ffffff');
      return;
    }
    const b = who === undefined ? { b: on ? mix(t.c, t.l, 0.35) : t.c, d: t.d, l: t.l } : OWN[who];
    const p = new Path2D(`M${-w},0.8 L${w},0.8 C${w + 0.4},-2.4 ${w - 2.6},-3.8 ${w - 6},-3.8 L${-w + 6},-3.8 C${-w + 2.6},-3.8 ${-w - 0.4},-2.4 ${-w},0.8Z`);
    face(p, b.b, b.d, b.l, 1.5, 1);
    if (pen.edge > 0 || who === undefined) return;
    q.save();
    q.clip(p);
    q.fillStyle = pattern(q, OWN[who].k, fade(who ? OWN[1].d : '#ffd9b0', 0.6), who ? 0.36 : 0.3);
    q.fillRect(-w, -2.6, w * 2, 4);
    q.restore();
  }, { ...RIM, rot }), x + nx * (2.2 + lift), y + ny * (2.2 + lift));
  if (heavy) {
    // 重さの札。いくつ分の重さが要るか
    const n = Math.max(1, Math.min(4, Math.round(typeof d.heavy === 'number' ? d.heavy : 2)));
    const hx = x - nx * pd + (vert ? 0 : 23 + n * 2);
    const hy = y - ny * pd + (vert ? 25 : 0);
    put(c, spr('btn-heavy' + n, -n * 6 - 6, -11, n * 6 + 6, 12, () => {
      slab(-n * 5.4 - 2.6, -7.6, n * 10.8 + 5.2, 15.2, 3, '#5d6072', '#363848', '#a0a4b8', 1.6, 0.9);
      for (let j = 0; j < n; j++) inner(weight((j - (n - 1) / 2) * 10.4, 0.2, 1.02), '#f4f0e4');
    }, { edge: 1.8, edgeCol: PAL.ink, shadow: 0.25 }), hx, hy);
  }
  if (on && !e.down && mode !== 'hold') return;
  if (e.down) {
    // 押された瞬間から出る、短い光の線
    c.strokeStyle = fade(t.l, 0.55 + 0.25 * sin(k.time * 9));
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    c.beginPath();
    for (const s of [-1, 1]) {
      const u = s * (L / 2 + 3.5);
      const v = s * (L / 2 + 8);
      c.moveTo(x + (vert ? nx * 5 : u), y + (vert ? u : ny * 5));
      c.lineTo(x + (vert ? nx * 8 : v), y + (vert ? v : ny * 8.4));
    }
    c.stroke();
  }
};

// ======== 扉 ========

export const door: PropDraw = (c, e, d, k, layer) => {
  if (layer === 'front') return;
  const W = 32 * (d.w ?? 1);
  const H = 32 * (d.h ?? 3);
  const dir: string = d.dir ?? 'up';
  const hor = dir === 'left' || dir === 'right';
  const ch = d.ch ?? '';
  const t = sigTint(ch);
  const { bx, by } = e;
  const on = sigOn(k, d);
  if (layer === 'back') {
    // 扉の通り道。開いていても、ここに扉があったと分かる細い敷居
    c.fillStyle = 'rgba(40,24,48,.2)';
    if (hor) c.fillRect(bx, by + H / 2 - 5, W, 10);
    else c.fillRect(bx + W / 2 - 5, by, 10, H);
    c.fillStyle = fade(t.l, 0.35);
    if (hor) {
      c.fillRect(bx, by + H / 2 - 5, W, 1.2);
      c.fillRect(bx, by + H / 2 + 3.8, W, 1.2);
    } else {
      c.fillRect(bx + W / 2 - 5, by, 1.2, H);
      c.fillRect(bx + W / 2 + 3.8, by, 1.2, H);
    }
    return;
  }
  const i = sigIndex(ch);
  if (e.solid !== 0) {
    const s = spr(`door${i}/${W}/${H}/${hor ? 1 : 0}`, -4, -4, W + 5, H + 6, (q) => {
      slab(0, 0, W, H, 3, '#7a4f43', '#472c31', '#b98567', 2.8, 1.4);
      if (pen.edge > 0) return;
      const m = 4.6;
      // 信号の色の漆を塗った鏡板と、桟
      slab(m, m, W - m * 2, H - m * 2, 1.4, mix(t.d, '#2d2138', 0.35), mix(t.d, '#1d1428', 0.6), '', 0, 0);
      q.save();
      q.clip(rr(m, m, W - m * 2, H - m * 2, 1.4));
      q.fillStyle = pattern(q, 'asanoha', fade(t.c, 0.34), 0.62);
      q.fillRect(m, m, W, H);
      q.fillStyle = 'rgba(20,10,28,.4)';
      q.fillRect(m, m, W, 2);
      q.fillRect(m, m, 1.6, H);
      q.restore();
      const rows = Math.max(1, Math.round(H / 32));
      const cols = Math.max(1, Math.round(W / 32));
      for (let r = 1; r < rows; r++) slab(m - 1, (H * r) / rows - 2.6, W - m * 2 + 2, 5.2, 0.6, '#8b5c4b', '#553639', '#c4926f', 1.4, 0.8);
      for (let r = 1; r < cols; r++) slab((W * r) / cols - 2.6, m - 1, 5.2, H - m * 2 + 2, 0.6, '#8b5c4b', '#553639', '#c4926f', 1.4, 0.8);
      grain(1, 1, W - 2, m - 1.4, '#553639', '#c4926f', i, 4);
      // 角の金具
      for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
        const g = new Path2D();
        g.addPath(new Path2D('M0,0 L11,0 Q10.6,3 7.6,4 Q4.6,4.6 4,7.6 Q3,10.6 0,11Z'), new DOMMatrix([sx, 0, 0, sy, x, y]));
        face(g, PAL.gold, PAL.goldD, PAL.goldL, 1.1, 0.7);
      }
    }, RIM);
    c.save();
    c.beginPath();
    // 引き込む側の壁に隠れていくように、敷居から出ている分だけ見せる
    const M = 4;
    if (dir === 'up') c.rect(bx - M, by, W + M * 2, e.h + M + 2);
    else if (dir === 'down') c.rect(bx - M, e.y - M, W + M * 2, e.h + M);
    else if (dir === 'left') c.rect(bx, by - M, e.w + M, H + M * 2 + 2);
    else c.rect(e.x - M, by - M, e.w + M, H + M * 2 + 2);
    c.clip();
    const ox = dir === 'left' ? e.x + e.w - W : e.x;
    const oy = dir === 'up' ? e.y + e.h - H : e.y;
    const jit = e.o > 0 && e.o < 1 ? sin(k.time * 70) * 0.5 : 0;
    put(c, s, ox + (hor ? 0 : jit), oy + (hor ? jit : 0));
    c.restore();
  }
  // 紋の板。閉じている間は扉の真ん中、開いたら枠に残る
  const shut = 1 - e.o;
  const px = hor ? (dir === 'left' ? bx + Math.max(-14, W * shut - W / 2) : bx + W - Math.max(-14, W * shut - W / 2)) : bx + W / 2;
  const py = hor ? by + H / 2 : dir === 'up' ? by + Math.max(-14, H * shut - H / 2) : by + H - Math.max(-14, H * shut - H / 2);
  drawPlate(c, ch, px, py, on, { left: sigLeft(k, d.ch), need: d.need, have: sigHave(k, d), r: Math.min(W, H) >= 64 ? 13 : 10.4 });
};

// ======== 錠のかかった扉と鍵 ========

const KEY_GOLD = { b: '#f6bd3c', d: '#b26a1c', l: '#fff0a8' };
export const lock: PropDraw = (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const { w, h } = e;
  put(c, spr(`lock${w}/${h}`, -4, -4, w + 5, h + 6, (q) => {
    slab(0, 0, w, h, 3, '#74584a', '#432f33', '#b08d70', 2.8, 1.4);
    if (pen.edge > 0) return;
    const n = Math.max(2, Math.round(w / 11));
    for (let i = 1; i < n; i++) wire([(w * i) / n, 2, (w * i) / n, h - 2], '#432f33', 1.3);
    grain(2, 3, w - 4, h - 6, fade('#432f33', 0.6), fade('#b08d70', 0.7), 3, 9);
    // 鉄の帯
    for (const y of [h * 0.1, h * 0.82]) {
      slab(-0.6, y, w + 1.2, 8, 1, '#5d6072', '#383a4a', '#a0a4b8', 1.7, 0.9);
      for (let x = 5; x < w; x += 11) stud(x, y + 4, 1.7, '#c4c8d8', '#7c8094', '#ffffff');
    }
    // ばってんの鎖
    q.lineCap = 'round';
    const chain = (x0: number, y0: number, x1: number, y1: number): void => {
      const L = Math.hypot(x1 - x0, y1 - y0);
      const m = Math.round(L / 5.6);
      const a = Math.atan2(y1 - y0, x1 - x0);
      for (let i = 0; i <= m; i++) {
        q.save();
        q.translate(lerp(x0, x1, i / m), lerp(y0, y1, i / m));
        q.rotate(a);
        q.strokeStyle = i % 2 ? '#6d7288' : '#b9bfd2';
        q.lineWidth = i % 2 ? 2.6 : 1.9;
        q.beginPath();
        if (i % 2) {
          q.moveTo(-2.4, 0);
          q.lineTo(2.4, 0);
        } else q.ellipse(0, 0, 3.6, 2.3, 0, 0, TAU);
        q.stroke();
        q.restore();
      }
    };
    chain(1, h * 0.24, w - 1, h * 0.76);
    chain(w - 1, h * 0.24, 1, h * 0.76);
  }, RIM), e.x, e.y);
  // 南京錠。鍵穴の光がゆっくり息をする
  const x = e.x + w / 2;
  const y = e.y + h / 2;
  glowAt(c, '#ffe08a', x, y, 27, 0.5 + 0.18 * sin(k.time * 2.4));
  put(c, spr('padlock', -17, -20, 17, 18, () => {
    const p = new Path2D('M-7.4,-4 L-7.4,-8.6 A7.4,7.6 0 0 1 7.4,-8.6 L7.4,-4 L3.6,-4 L3.6,-8.4 A3.6,3.8 0 0 0 -3.6,-8.4 L-3.6,-4Z');
    face(p, '#b9bfd2', '#6d7288', '#ffffff', 1.4, 0.9);
    slab(-12, -5.4, 24, 19, 4.4, KEY_GOLD.b, KEY_GOLD.d, KEY_GOLD.l, 2.2, 1.2);
    inner(circle(0, 2.2, 3.4), '#4c2a1e');
    inner(poly(-1.7, 3, 1.7, 3, 2.8, 10, -2.8, 10), '#4c2a1e');
    stud(-9, -2.4, 1.2, KEY_GOLD.l, KEY_GOLD.d, PAL.white);
    stud(9, -2.4, 1.2, KEY_GOLD.l, KEY_GOLD.d, PAL.white);
  }, RIM), x, y);
};
/** 鍵。頭が左、歯が右。中心が原点 */
function keyShape(): void {
  const g = KEY_GOLD;
  face(new Path2D('M-1,-2 L14,-2 L14,-2 L14,8 L10.8,8 L10.8,4.6 L8.6,4.6 L8.6,7 L5.4,7 L5.4,2 L-1,2Z'), g.b, g.d, g.l, 1.4, 0.9);
  // 頭は梅の形
  const p = new Path2D();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    p.addPath(circle(-7.6 + cos(a) * 4.6, sin(a) * 4.6, 3.9));
  }
  p.addPath(circle(-7.6, 0, 4.6));
  flat(p, g.b);
  if (pen.edge > 0) return;
  const c = pen.c;
  c.save();
  c.clip(p);
  c.translate(1.2, 1.7);
  const inv = new Path2D();
  inv.rect(-60, -60, 120, 120);
  c.restore();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    inner(circle(-7.6 + cos(a) * 4.6 - 0.8, sin(a) * 4.6 - 1.1, 1.5), g.l);
  }
  inner(circle(-7.6, 0, 3), '#7c431c');
  inner(circle(-7.4, 0.3, 2.1), '#fff3cf');
  slab(-1.4, -3.4, 3.2, 6.8, 0.8, g.b, g.d, g.l, 1, 0.6);
}
export const key: PropDraw = (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + 11;
  const y = e.y + 11;
  const t = k.time;
  glowAt(c, '#ffe9a0', x, y, 25 + sin(t * 3) * 1.5, 0.75, t * 0.4);
  // 房は動きに遅れてなびく
  const sw = clamp(-(e.vx ?? 0) * 0.12, -0.9, 0.9) + sin(t * 2.2) * 0.1;
  putAt(c, spr('key-tassel', -7, -2, 7, 17, () => {
    wire([0, -1, 0, 3.4], '#a8322f', 1.4, true);
    face(new Path2D('M-1.8,3 L1.8,3 L3.6,14 L1.2,12.6 L0,14.6 L-1.2,12.6 L-3.6,14Z'), '#d24a3c', '#8c2a34', '#f58a6a', 1.2, 0.7);
    slab(-2.2, 2.2, 4.4, 2.6, 0.8, PAL.gold, PAL.goldD, PAL.goldL, 0.8, 0.5);
  }, { edge: 2, edgeCol: PAL.paperL }), x - 9.4, y + 4, sw);
  putAt(c, spr('key', -19, -15, 19, 15, keyShape, { edge: 3.4, edgeCol: PAL.paperL, shadow: 0.3 }), x, y, -0.32);
  for (let i = 0; i < 2; i++) {
    const q = (t * 0.7 + i * 0.5) % 1;
    twinkle(c, x + (hash(i, Math.floor(t * 0.7 + i * 0.5)) - 0.5) * 26, y + (hash(i + 5, Math.floor(t * 0.7 + i * 0.5)) - 0.5) * 22, 4 * sin(q * Math.PI), '#fffbe6');
  }
};

// ======== 箱 ========

export const box: PropDraw = (c, e, d, _k, layer) => {
  if (layer !== 'mid') return;
  const { w, h } = e;
  const m = d.mass ?? 1;
  const kind = m >= 2 ? 'iron' : m <= 0.6 ? 'cage' : 'wood';
  put(c, spr(`box${kind}${w}/${h}`, -4, -4, w + 5, h + 6, (q) => {
    const cx = w / 2;
    const cy = h / 2;
    const f = Math.min(6.4, w * 0.2);
    if (kind === 'cage') {
      // 竹で編んだ軽いかご
      slab(0, 0, w, h, 4, '#d9b560', '#94702f', '#f9e4a4', 2.4, 1.2);
      if (pen.edge > 0) return;
      q.save();
      q.clip(rr(2.4, 4, w - 4.8, h - 7, 2));
      q.fillStyle = '#7b5a2c';
      q.fillRect(0, 0, w, h);
      for (let y = 4, r = 0; y < h; y += 5.2, r++)
        for (let x = -6 + (r & 1) * 5.6; x < w; x += 11.2) {
          slab(x, y, 9, 4.2, 1.6, '#e3c274', '#a07a35', '#fbe8b0', 1, 0.7);
        }
      q.restore();
      slab(-0.6, -0.4, w + 1.2, 5.6, 2, '#c99c45', '#85602a', '#f4d68c', 1.4, 0.9);
      slab(-0.6, h - 4.6, w + 1.2, 5, 2, '#c99c45', '#85602a', '#f4d68c', 1.4, 0.9);
      return;
    }
    const T = kind === 'iron' ? { b: '#767b91', d: '#434659', l: '#b9bed0', p: '#5b5f74', pd: '#3d4053', g: '#d5d9e6', gd: '#7c8096' } : { b: '#c58a52', d: '#7d4c33', l: '#f1c388', p: '#a86f42', pd: '#7a4a33', g: PAL.gold, gd: PAL.goldD };
    slab(0, 0, w, h, 2.6, T.b, T.d, T.l, 2.6, 1.3);
    if (pen.edge > 0) return;
    // 枠と、くぼんだ鏡板
    slab(f, f, w - f * 2, h - f * 2, 1, T.p, T.pd, '', 0, 0);
    q.save();
    q.clip(rr(f, f, w - f * 2, h - f * 2, 1));
    if (kind === 'wood') {
      const n = Math.max(3, Math.round((h - f * 2) / 7));
      for (let i = 1; i < n; i++) wire([f, f + ((h - f * 2) * i) / n, w - f, f + ((h - f * 2) * i) / n], T.pd, 1);
      grain(f, f, w - f * 2, h - f * 2, fade(T.pd, 0.6), fade(T.l, 0.5), w + h, 7);
    } else {
      q.fillStyle = pattern(q, 'ichimatsu', 'rgba(30,30,46,.16)', 0.5);
      q.fillRect(0, 0, w, h);
    }
    q.fillStyle = 'rgba(40,18,30,.42)';
    q.fillRect(f, f, w, 2.2);
    q.fillRect(f, f, 1.8, h);
    q.restore();
    if (kind === 'wood') {
      // 筋交い
      const b = 3.1;
      face(poly(f, h - f - b * 1.4, f, h - f, f + b * 1.4, h - f, w - f, f + b * 1.4, w - f, f, w - f - b * 1.4, f), T.b, T.d, T.l, 1.4, 0.9);
      // 荷札
      const r = Math.min(w, h) * 0.24;
      slab(cx - r * 0.82, cy - r, r * 1.64, r * 2, 1.4, '#fff3d6', '#d9bd90', PAL.white, 1.4, 0.8);
      const s = r / 7.4;
      inner(weight(cx, cy + 0.2, s * 1.05), '#8a4a34');
    } else {
      slab(cx - w * 0.22, cy - h * 0.24, w * 0.44, h * 0.48, 2, '#8c91a7', '#4e5166', '#d5d9e6', 1.6, 1);
      inner(weight(cx, cy + 0.4, Math.min(w, h) / 32 * 1.15), '#2f3142');
      for (let i = 0; i < Math.round(w / 15); i++) {
        const x = f * 0.5 + 0.4 + (i * (w - f - 0.8)) / Math.max(1, Math.round(w / 15) - 1);
        stud(x, f * 0.5 + 0.4, 1.5, T.g, T.gd, PAL.white);
        stud(x, h - f * 0.5 - 0.4, 1.5, T.g, T.gd, PAL.white);
      }
    }
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
      const g = new Path2D();
      g.addPath(new Path2D('M0,0 L9.6,0 Q9,2.8 6.6,3.6 Q4.2,4.2 3.6,6.6 Q2.8,9 0,9.6Z'), new DOMMatrix([sx, 0, 0, sy, x, y]));
      face(g, T.g, T.gd, kind === 'iron' ? PAL.white : PAL.goldL, 1, 0.7);
    }
  }, RIM), e.x, e.y);
};

// ======== 人間大砲(花火の筒) ========

export const cannon: PropDraw = (c, e, d, k, layer) => {
  const cx = e.x + 16;
  const cy = e.y + 16;
  const a = ((d.ang ?? -60) * Math.PI) / 180;
  const rot = a + Math.PI / 2; // 筒は上向きに描く
  const t = k.time;
  const kick = e.cool > 28 ? (e.cool - 28) / 12 : 0;
  const ox = -cos(a) * kick * 7;
  const oy = -sin(a) * kick * 7;
  const swell = e.who >= 0 ? 1 + 0.025 * sin(t * 22) * clamp(e.tm / (d.time ?? 50), 0.2, 1) : 1 + kick * 0.1;
  const q = Math.round(a * 100);
  if (layer === 'back') {
    // 飛んでいく向きの点線。撃ち出される前から見える
    const pow = d.pow ?? 14;
    let px = cx;
    let py = cy;
    const vx = cos(a) * pow;
    let vy = sin(a) * pow;
    const run = (t * 1.6) % 1;
    for (let i = 0; i < 26; i++) {
      px += vx;
      py += vy;
      vy += 0.5;
      if (i < 2) continue;
      const m = (i % 3) / 3;
      if (m) continue;
      c.fillStyle = fade('#fff2c4', (0.75 * (26 - i)) / 26);
      c.beginPath();
      c.arc(px + vx * run * 0, py, 2.6 - i * 0.05, 0, TAU);
      c.fill();
    }
    return;
  }
  if (layer === 'mid') {
    // 台と、筒の奥の口。人はこの間に入る
    put(c, spr('can-base', -24, -8, 24, 20, () => {
      face(new Path2D('M-20,15.8 L-15,3 L15,3 L20,15.8Z'), '#8a5f4c', '#523638', '#c4906c', 2, 1);
      slab(-21, 11.4, 42, 4.8, 1.2, '#74503f', '#44302f', '#b07f5e', 1.4, 0.8);
      for (const s of [-1, 1]) {
        face(circle(s * 14.4, 11, 5.2), '#6d6076', '#403649', '#ab9cb4', 1.4, 0.8);
        stud(s * 14.4, 11, 1.6);
      }
    }, RIM), cx, cy);
    putAt(c, spr('can-in' + q, -28, -32, 28, 28, () => {
      flat(new Path2D('M-15,-16 L15,-16 L15,6 L-15,6Z'), '#2c1c2c');
      face(circle(0, -16.5, 17.6, 5.4), '#d64a3a', '#8c2a34', '#ff8f66', 1.4, 0.8);
      inner(circle(0, -16.5, 13.8, 3.6), '#241524');
    }, { edge: 2.6, edgeCol: PAL.paper, rot }), cx + ox, cy + oy, 0, swell);
    return;
  }
  // 手前側。顔だけ筒から出る
  putAt(c, spr('can' + q, -30, -34, 30, 34, (g) => {
    const p = new Path2D('M-17.4,-15.4 C-10,-11 10,-11 17.4,-15.4 L15.6,14 C15,20.4 9,23 0,23 C-9,23 -15,20.4 -15.6,14Z');
    face(p, '#4a68ac', '#2a3f78', '#8fb0e6', 3.6, 1.6);
    if (pen.edge > 0) return;
    g.save();
    g.clip(p);
    // 筒に貼った千代紙
    g.fillStyle = pattern(g, 'seigaiha', 'rgba(255,244,221,.3)', 0.62);
    g.fillRect(-20, -8, 40, 20);
    // 口の巻き紙
    const lip = new Path2D('M-19,-17 C-10,-12 10,-12 19,-17 L18.4,-9.6 C10,-4.8 -10,-4.8 -18.4,-9.6Z');
    face(lip, '#d64a3a', '#8c2a34', '#ff8f66', 1.8, 0.9);
    // 縄を2か所で締める
    for (const y of [1.6, 13]) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 14; i++) pts.push([-18 + (36 * i) / 14, y + 3.4 * sin((i / 14) * Math.PI)]);
      rope(pts, 5.4);
    }
    g.fillStyle = 'rgba(24,12,40,.26)';
    g.fillRect(9.4, -20, 14, 50);
    g.restore();
  }, { ...RIM, rot }), cx + ox, cy + oy, 0, swell);
  // 導火線。筒の尻から出て、火が近づいてくる
  const bx = cx + ox - cos(a) * 22;
  const by = cy + oy - sin(a) * 22;
  const partner = d.fuse === 'partner';
  const p = e.who < 0 ? 0 : partner ? 0.35 : clamp(e.tm / (d.time ?? 50), 0, 1);
  const side = cos(a) >= 0 ? -1 : 1;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    pts.push([bx + side * (3 + u * 15), by + sin(u * 5) * 4.4 - u * 9]);
  }
  const end = Math.max(1, Math.round((1 - p) * 12));
  c.lineCap = c.lineJoin = 'round';
  for (const [w, col] of [[4, '#5a3a34'], [2.2, '#f1d9a6']] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i <= end; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
  }
  const [fx, fy] = pts[end];
  if (e.who >= 0 && (!partner || e.tm > 0)) {
    if (!partner) {
      glowAt(c, '#ffb03a', fx, fy, 15 + 4 * sin(t * 40), 1, t * 5);
      flame(c, fx, fy + 3, 12, t * 1.6, FIRE.warm, 2);
      for (let i = 0; i < 6; i++) {
        const r = (t * 3.4 + i / 6) % 1;
        const g = i * 2.4 + Math.floor(t * 3.4 + i / 6) * 1.7;
        c.fillStyle = i % 2 ? '#fff3b8' : '#ffb03a';
        c.globalAlpha = 1 - r;
        c.beginPath();
        c.arc(fx + cos(g) * r * 15, fy + sin(g) * r * 15 + r * r * 8, 1.7 * (1 - r * 0.5), 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    } else {
      // 相方に火を付けてもらう待ち。相方の顔と火の札
      const o = (1 - e.who) as 0 | 1;
      const b = sin(t * 5) * 2;
      put(c, spr('can-ask' + o, -30, -22, 30, 26, (g) => {
        const w = OWN[o];
        flat(poly(-6, 13, 6, 13, 0, 22), w.d);
        flat(rr(-26, -16, 52, 31, 11), w.d);
        inner(rr(-23.6, -13.6, 47.2, 26.2, 9), PAL.paperL);
        drawFace(g, o, -10, 0.4, 8.6, 'normal');
        flame(g, 12, 10, 20, 0.4, FIRE.warm, 1);
      }, { shadow: 0.3 }), cx, cy - 50 + b);
    }
  } else if (partner && e.cool === 0) {
    c.fillStyle = '#ffb03a';
    c.beginPath();
    c.arc(fx, fy, 1.6 + 0.6 * sin(t * 4), 0, TAU);
    c.fill();
  }
  if (e.cool > 20) {
    // 撃った直後の煙の輪
    const r = (40 - e.cool) / 20;
    const mx = cx + cos(a) * (24 + r * 26);
    const my = cy + sin(a) * (24 + r * 26);
    for (let i = 0; i < 7; i++) {
      const g = (i / 7) * TAU;
      c.fillStyle = fade(i % 2 ? '#fff4dd' : '#e4d3c0', 0.9 * (1 - r));
      c.beginPath();
      c.arc(mx + cos(g) * (8 + r * 16), my + sin(g) * (8 + r * 12), 8 * (1 - r * 0.5), 0, TAU);
      c.fill();
    }
  }
};

// ======== 風 ========

/** 風の吹き出し口。1タイルごとに並べる。上向きに描いて回す */
export const fan: PropDraw = (c, e, d, k, layer) => {
  const fx = d.fx ?? 0;
  const fy = d.fy ?? 0;
  const ver = abs(fy) >= abs(fx);
  const s = ver ? Math.sign(fy) || -1 : Math.sign(fx) || 1;
  const W = ver ? e.w : e.h; // 吹き出し口の幅
  const L = ver ? e.h : e.w; // 届く長さ
  const t = k.time;
  // u: 口に沿った位置、v: 口からの距離 → 世界座標
  const X = (u: number, v: number): number => (ver ? e.x + u : s > 0 ? e.x + v : e.x + e.w - v);
  const Y = (u: number, v: number): number => (ver ? (s > 0 ? e.y + v : e.y + e.h - v) : e.y + u);
  // 点く前から羽根が回り始める
  let spin = e.lit ? 1 : 0;
  if (!e.lit && d.offT) {
    const q = e.tm % ((d.onT ?? 90) + d.offT);
    spin = clamp(1 - (d.offT - q) / 26, 0, 1) * 0.8;
  }
  if (layer === 'back') {
    // 届く範囲を、ごく薄い紙で見せる
    if (e.lit) {
      c.fillStyle = 'rgba(255,252,243,.1)';
      c.fillRect(e.x, e.y, e.w, e.h);
    }
    return;
  }
  if (layer === 'mid') {
    const n = Math.max(1, Math.round(W / 32));
    const rot = ver ? (s < 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2;
    const key = ver ? (s < 0 ? 'U' : 'D') : s > 0 ? 'R' : 'L';
    for (let i = 0; i < n; i++) {
      const x = X(i * 32 + 16, 0);
      const y = Y(i * 32 + 16, 0);
      put(c, spr('fan-case' + key, -20, -20, 20, 20, () => {
        slab(-15.6, -10, 31.2, 10.4, 2.4, '#5f7f9c', '#36506e', '#a9c6da', 2, 1);
        inner(rr(-12.6, -7.6, 25.2, 6, 2.4), '#22344c');
      }, { ...RIM, rot }), x, y);
      // 羽根。横から見た回転
      const ph = t * 26 * spin + i;
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      for (let j = 0; j < 3; j++) {
        const g = cos(ph + (j / 3) * TAU);
        c.fillStyle = sin(ph + (j / 3) * TAU) > 0 ? '#eef6f8' : '#9fbccd';
        c.beginPath();
        c.ellipse(g * 5.6, -4.6, 5.4 * abs(g) + 0.8, 1.7, 0, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#ffd36b';
      c.beginPath();
      c.arc(0, -4.6, 1.9, 0, TAU);
      c.fill();
      c.restore();
    }
    if (d.ch !== undefined) drawSignal(c, d.ch, X(W / 2, -13), Y(W / 2, -13), sigOn(k, d) !== !!d.inv, 9);
    return;
  }
  if (spin < 0.05) return;
  // 風の流れ。長さの違う紙の帯が、口から先へ走る
  const n = Math.max(3, Math.round((W * L) / 2600));
  c.lineCap = 'round';
  const sp = 150 + 60 * Math.min(1, Math.hypot(fx, fy));
  for (let i = 0; i < n; i++) {
    const len = 34 + hash(i, 3) * 40;
    const per = L + len;
    const v = ((t * sp * (0.75 + hash(i, 5) * 0.5) + hash(i, 1) * per) % per) - len;
    const u0 = ((i + 0.5) / n) * W + (hash(i, 2) - 0.5) * 18;
    const v0 = Math.max(4, v);
    const v1 = Math.min(L, v + len);
    if (v1 - v0 < 4) continue;
    const al = Math.min(1, (L - v0) / (L * 0.4)) * (e.lit ? 0.75 : 0.3 * spin);
    c.strokeStyle = fade('#ffffff', al);
    c.lineWidth = 1.2 + hash(i, 7) * 1.5;
    c.beginPath();
    for (let j = 0; j <= 6; j++) {
      const q = v0 + ((v1 - v0) * j) / 6;
      const u = u0 + sin(q * 0.045 + i * 1.7 + t * 2) * 5;
      c.lineTo(X(u, q), Y(u, q));
    }
    // 先がくるりと巻く
    if (i % 3 === 0 && v1 < L - 6) {
      const u = u0 + sin(v1 * 0.045 + i * 1.7 + t * 2) * 5;
      c.quadraticCurveTo(X(u + 2, v1 + 9), Y(u + 2, v1 + 9), X(u + 8, v1 + 6), Y(u + 8, v1 + 6));
      c.quadraticCurveTo(X(u + 11, v1 + 1), Y(u + 11, v1 + 1), X(u + 6, v1 - 1), Y(u + 6, v1 - 1));
    }
    c.stroke();
  }
  if (e.lit)
    for (let i = 0; i < Math.min(8, n); i++) {
      // いっしょに流れる葉っぱと紙片
      const v = (t * sp * 0.8 + hash(i, 21) * L) % L;
      const u = hash(i, 22) * W + sin(v * 0.05 + i) * 6;
      const g = t * 7 + i;
      c.fillStyle = i % 2 ? fade('#cfe39a', 0.9) : fade('#fff4dd', 0.9);
      c.save();
      c.translate(X(u, v), Y(u, v));
      c.rotate(g);
      c.beginPath();
      c.ellipse(0, 0, 3.6, 1.7 * abs(cos(g * 0.7)) + 0.4, 0, 0, TAU);
      c.fill();
      c.restore();
    }
};
void tassel;
