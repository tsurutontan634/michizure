// 終章の絵: 縁の替わり目の一文字、谷の立て札、ドミノ倒しの千本鳥居
import { PAL, hash } from '../../art/ink.ts';
import { PROPS } from '../../art/props.ts';
import { clamp, putA, putAt, sin, spr, viewOf } from '../../art/props/kit.ts';
import { TORII_RED, torii } from '../../art/props/floor.ts';
import { text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook, registerFxLook, registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { SNIP } from '../ents/shusho.ts';
import type { MojiState } from '../rules/moji.ts';
import { takoOf } from '../rules/tako.ts';

type C2D = CanvasRenderingContext2D;

// ── 縁の替わり目 ──
const SHOW = 84;
registerRuleLook('moji', {
  hud(c, k) {
    const m = k.s.x.moji as MojiState | undefined;
    const ch = k.s.rules.moji as string | undefined;
    if (!m || !ch || m.t >= SHOW || k.s.dead) return;
    const t = m.t + k.v.a;
    const q = clamp(t / 10, 0, 1);
    const out = clamp((SHOW - t) / 18, 0, 1);
    const z = 1 + (1 - q) * (1 - q) * 1.4;
    c.save();
    c.globalAlpha = q * out;
    c.translate(480, 236);
    c.scale(z, z);
    // 筆の丸
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a = -1.9 + (i / 26) * 6.1 * clamp(t / 16, 0, 1);
      c.strokeStyle = i < 13 ? PAL.michi : PAL.zure;
      c.lineWidth = 17 - i * 0.42 + hash(i, 3) * 3;
      c.beginPath();
      c.arc(0, 0, 118 + hash(i, 7) * 3, a, a + 0.26);
      c.stroke();
    }
    c.lineWidth = 16;
    text(c, ch, 0, 6, { size: 150, font: 'head', align: 'center', base: 'middle', color: PAL.ink, stroke: PAL.paper, strokeW: 14 });
    c.restore();
  },
});
registerFxLook('moji', (f) => f.play('taiko_don', 1, 0.8));

// ── 谷の立て札 ──
registerEntLook('tani', (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  const x = e.x + e.w / 2;
  const y = e.y + T;
  const who = d.who as 0 | 1 | undefined;
  const w = Math.max(92, [...String(d.text)].length * 21 + 26);
  c.save();
  c.translate(x, y);
  c.fillStyle = '#6b4a2f';
  c.fillRect(-4, -96, 8, 98);
  c.fillStyle = '#c79a62';
  c.strokeStyle = PAL.ink;
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(-w / 2, -140);
  c.lineTo(w / 2 - 3, -143);
  c.lineTo(w / 2, -98);
  c.lineTo(-w / 2 + 2, -95);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(80,45,20,.28)';
  c.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-w / 2 + 6, -130 + i * 12);
    c.quadraticCurveTo(0, -133 + i * 12 + hash(i, 4) * 4, w / 2 - 7, -131 + i * 12);
    c.stroke();
  }
  text(c, String(d.text), 0, -119, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  if (who !== undefined) {
    c.fillStyle = who ? PAL.zure : PAL.michi;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-39, -88, 78, 23, 5);
    c.fill();
    c.stroke();
    text(c, `先: ${who ? 'ヅレ' : 'ミチ'}`, 0, -76, { size: 14, align: 'center', base: 'middle', color: PAL.paper, weight: 700 });
  }
  c.restore();
  void k;
});

// ── 倒れてくる千本鳥居 ──
const GAP = 46; // 鳥居と鳥居の間
const HH = 240; // 高さ(廊下とほぼ同じ)
const Z = HH / 112;
function toriiFall(c: C2D, x: number, y: number, t: number): void {
  const v = viewOf(c);
  const g = spr('fin-torii', -46, -124, 46, 6, () => torii({ half: 38, h: 112, pw: 11, ...TORII_RED, up: 7, noPlaque: true }));
  // 倒れた後は、砂けむりの中
  const L = v.x0 - 20;
  const W = x - 190 - L;
  if (W > 0) {
    const gr = c.createLinearGradient(x - 330, 0, x - 60, 0);
    gr.addColorStop(0, 'rgba(58,34,30,.94)');
    gr.addColorStop(1, 'rgba(58,34,30,0)');
    c.fillStyle = gr;
    c.fillRect(L, y - HH - 60, x - 60 - L, HH + 90);
  }
  c.save();
  c.beginPath();
  c.rect(L, y - HH - 90, x + 200 - L, HH + 92);
  c.clip();
  // 根もとが x の鳥居はまだ立っていて、後ろほど倒れている。頭の先がそろって x に来る
  const n1 = Math.floor((x + 40) / GAP);
  const n0 = Math.ceil((x - HH - 60) / GAP);
  for (let n = n0; n <= n1; n++) {
    const bx = n * GAP;
    const q = clamp((x - bx) / HH, 0, 1);
    const a = q >= 1 ? 1.5 : Math.asin(q) * 0.97;
    const sh = q > 0 && q < 0.2 ? sin(t * 60 + n) * 1.6 : 0;
    putAt(c, g, bx + sh, y + 2, a, Z);
  }
  c.restore();
  for (let i = 0; i < 12; i++) {
    const q = (t * 1.3 + hash(i, 2)) % 1;
    c.fillStyle = `rgba(226,205,180,${0.5 * (1 - q)})`;
    c.beginPath();
    c.arc(x - 30 - hash(i, 5) * 170 + q * 26, y - 6 - q * 46 * hash(i, 9), 9 + q * 22, 0, 7);
    c.fill();
  }
}
registerEntLook('chase', (c, e, d, k, layer) => {
  if (d.kind !== 'torii') return PROPS.chase?.(c, e, d, k as never, layer as 'front');
  if (layer !== 'front' || !e.go) return;
  const x = e.x - Math.max(0, 40 - e.tm) * 9;
  toriiFall(c, x, k.lv.secs[e.sec].y + 11 * T, k.time);
});

// ── 縁切りばさみ ──
const LEN = 330; // 要から刃先まで
/** 刃の開き(ラジアン)。閉じるのは一瞬 */
function openOf(tm: number, wait: number): number {
  if (tm < wait) return 0.3 + 0.08 * sin(tm * 0.07);
  const p = (tm % SNIP) / SNIP;
  return p < 0.84 ? 0.03 + 0.5 * sin((p / 0.84) * 1.571) : 0.53 * (1 - (p - 0.84) / 0.1 > 0 ? 1 - (p - 0.84) / 0.1 : 0) + 0.03;
}
function blade(c: C2D, s: 1 | -1): void {
  // 持ち手の輪
  c.lineCap = 'round';
  for (const [col, w] of [[PAL.ink, 34], ['#c2402f', 25], ['#f0805a', 6]] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(-10, s * -6);
    c.quadraticCurveTo(-70, s * -14, -112, s * 26);
    c.stroke();
    c.beginPath();
    c.ellipse(-168, s * 62, 66, 44, s * -0.35, 0, 7);
    c.stroke();
  }
  // 刃
  c.fillStyle = '#c9d3de';
  c.strokeStyle = PAL.ink;
  c.lineWidth = 5;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-26, s * 14);
  c.lineTo(LEN, 0);
  c.quadraticCurveTo(LEN * 0.62, s * -78, -26, s * -40);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#f7fbff';
  c.beginPath();
  c.moveTo(0, s * 9);
  c.lineTo(LEN - 14, 0);
  c.lineTo(0, s * -7);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(70,84,110,.45)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(4, s * -27);
  c.quadraticCurveTo(LEN * 0.55, s * -52, LEN - 60, s * -13);
  c.stroke();
}
registerEntLook('hasami', (c, e, d, k, layer) => {
  if (layer !== 'front' || !e.go) return;
  const tm = e.tm + k.v.a;
  const x = e.x - Math.max(0, 50 - tm) * 5;
  const v = viewOf(c);
  const y = k.lv.secs[e.sec].y + 12 * T - 128 + sin(tm * 0.045) * 14;
  // 通った後は、切り取られた闇
  const L = v.x0 - 10;
  const R = x - LEN - 90;
  if (R > L) {
    c.fillStyle = 'rgba(28,15,38,.92)';
    c.beginPath();
    c.moveTo(L, v.y0 - 10);
    for (let n = Math.floor((v.y0 - 10) / 34); n * 34 < v.y1 + 40; n++) c.lineTo(R + (n % 2 ? 26 : -8) + hash(n, 3) * 14, n * 34);
    c.lineTo(L, v.y1 + 40);
    c.closePath();
    c.fill();
  }
  const a = openOf(tm, d.delay);
  c.save();
  c.translate(x - LEN, y);
  for (const s of [1, -1] as const) {
    c.save();
    c.rotate(-s * a);
    blade(c, s);
    c.restore();
  }
  c.fillStyle = '#e8b54a';
  c.strokeStyle = PAL.ink;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, 17, 0, 7);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(-8, -6);
  c.lineTo(8, 6);
  c.stroke();
  c.restore();
});
registerFxLook('hasami_kuru', (f) => { f.play('crumble', 1, 0.6); f.shake(5); });
registerFxLook('hasami_choki', (f) => { f.play('mag_gakin', 0.5, 1.45); f.shake(2); });

// ── 中の見えない雲だまり ──
const kumo = (w: number) => spr(`fin-kumo-${w}`, -34, -34, w + 34, 196, (c) => {
  const n = Math.round(w / 27);
  for (const pass of [0, 1]) {
    if (pass) {
      c.fillStyle = '#d9c4cc';
      c.fillRect(4, 12, w - 8, 170);
    }
    for (let j = 6; j >= 0; j--)
      for (let i = 0; i <= n; i++) {
        const x = (i / n) * w + (hash(i, j) - 0.5) * 12;
        c.fillStyle = pass ? (j < 1 ? '#fbf0e2' : j < 3 ? '#ecd9d2' : '#cdb5c6') : PAL.ink;
        c.beginPath();
        c.arc(x, 14 + j * 27, 17 + hash(j, i + 9) * 8 + (pass ? 0 : 3.5), 0, 7);
        c.fill();
      }
  }
});
registerEntLook('kakushi', (c, e, d, k, layer) => {
  if (layer !== 'front') return;
  putA(c, kumo(e.w), e.x + sin(k.time * 0.6 + e.x) * 3, e.y + 12, k.eye === (d.who ?? 0) ? 1 : k.eye < 0 ? 0.5 : 0.22);
});

// ── 色つきの板 ──
const ITA = [['#e0483a', '#8f2536', '#ff9a78'], ['#22a596', '#0f5f63', '#86ead4']] as const;
registerEntLook('iroita', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const [base, dark, light] = ITA[e.col as 0 | 1];
  const on = e.solid ? 1 : 0;
  c.save();
  c.translate(e.x, e.y);
  c.lineWidth = 2.5;
  if (!on) {
    c.globalAlpha = 0.55 + 0.12 * sin(k.time * 3 + e.x);
    c.strokeStyle = light;
    c.setLineDash([7, 5]);
    c.beginPath();
    c.roundRect(2, 1, e.w - 4, 17, 5);
    c.stroke();
    c.restore();
    return;
  }
  c.fillStyle = dark;
  c.strokeStyle = PAL.ink;
  c.beginPath();
  c.roundRect(0, 3, e.w, 18, 5);
  c.fill();
  c.stroke();
  c.fillStyle = base;
  c.beginPath();
  c.roundRect(0, 0, e.w, 14, 5);
  c.fill();
  c.stroke();
  c.fillStyle = light;
  c.fillRect(5, 3, e.w - 10, 2.5);
  // 朱は日、青緑は月
  c.fillStyle = '#fff4dc';
  for (let i = 0; i < e.w / T; i++) {
    const x = i * T + 16;
    c.beginPath();
    c.arc(x, 8.5, 3.6, 0, 7);
    c.fill();
    if (e.col) {
      c.fillStyle = base;
      c.beginPath();
      c.arc(x + 2, 7.5, 3, 0, 7);
      c.fill();
      c.fillStyle = '#fff4dc';
    }
  }
  c.restore();
});

// ── 雷雲 ──
const raikumo = (w: number, h: number) => spr(`fin-rai-${w}-${h}`, -26, -26, w + 26, h + 26, (c) => {
  // ふちに大きさの違う丸を並べ、中は塗りつぶす
  const edge: [number, number, number][] = [];
  const nx = Math.round(w / 30);
  const ny = Math.round(h / 34);
  for (let i = 0; i <= nx; i++) for (const s of [0, 1]) edge.push([(i / nx) * w, s * h, 17 + hash(i, s + 3) * 9]);
  for (let j = 1; j < ny; j++) for (const s of [0, 1]) edge.push([s * w, (j / ny) * h, 15 + hash(j, s + 9) * 9]);
  for (const pass of [0, 1]) {
    c.fillStyle = pass ? '#40345f' : PAL.ink;
    for (const [x, y, r] of edge) {
      c.beginPath();
      c.arc(x, y, r + (pass ? 0 : 3.5), 0, 7);
      c.fill();
    }
    c.fillRect(0, 0, w, h);
  }
  c.fillStyle = '#5d4c84';
  for (const [x, y, r] of edge) {
    if (y > h * 0.7) continue;
    c.beginPath();
    c.arc(x - 3, y - 4, r * 0.66, 0, 7);
    c.fill();
  }
  c.strokeStyle = 'rgba(20,12,40,.35)';
  c.lineWidth = 4;
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(w * (0.25 + hash(i, 1) * 0.5), h * (0.2 + i * 0.2), 13, 0.4, 2.7);
    c.stroke();
  }
});
registerEntLook('raiun', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  putA(c, raikumo(e.w, e.h), e.x, e.y + sin(k.time * 1.3) * 3, 1);
  // 稲光
  const f = Math.floor(k.time * 5);
  c.strokeStyle = '#ffe27a';
  c.lineWidth = 4;
  c.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    if (hash(f, i) > 0.42) continue;
    let x = e.x + e.w * (0.2 + hash(f, i + 5) * 0.6);
    let y = e.y + e.h * (0.05 + hash(f, i + 8) * 0.3);
    c.beginPath();
    c.moveTo(x, y);
    for (let n = 0; n < 5; n++) {
      x += (n % 2 ? -1 : 1) * (8 + hash(f, n + i * 7) * 12);
      y += e.h * 0.13;
      c.lineTo(x, y);
    }
    c.stroke();
  }
});

// ── 満月と、その下の鳥居 ──
const tsuki = (r: number) => spr(`fin-tsuki-${r}`, -r * 1.5, -r * 1.5, r * 1.5, r * 1.5, (c) => {
  const g = c.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.48);
  g.addColorStop(0, 'rgba(255,236,190,.55)');
  g.addColorStop(1, 'rgba(255,236,190,0)');
  c.fillStyle = g;
  c.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);
  c.fillStyle = '#ffeec2';
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fill();
  // もちつきの うさぎ ならぬ、おにぎりの影
  c.fillStyle = 'rgba(214,170,120,.42)';
  c.beginPath();
  c.moveTo(-r * 0.08, -r * 0.46);
  c.quadraticCurveTo(r * 0.12, -r * 0.62, r * 0.28, -r * 0.4);
  c.lineTo(r * 0.62, r * 0.26);
  c.quadraticCurveTo(r * 0.68, r * 0.5, r * 0.42, r * 0.5);
  c.lineTo(-r * 0.34, r * 0.5);
  c.quadraticCurveTo(-r * 0.58, r * 0.48, -r * 0.48, r * 0.24);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(150,104,84,.4)';
  c.fillRect(-r * 0.12, r * 0.16, r * 0.4, r * 0.34);
  c.strokeStyle = 'rgba(255,255,255,.65)';
  c.lineWidth = r * 0.03;
  c.beginPath();
  c.arc(0, 0, r * 0.95, 3.3, 5.1);
  c.stroke();
});
/** 向かい風のすじ。片方が手を離すと、濃く速くなる */
function kazeSuji(c: C2D, k: LookCtx, pow: number): void {
  const { x, y } = k.cam;
  c.strokeStyle = '#fff6e0';
  c.lineCap = 'round';
  for (let i = 0; i < 9 + pow * 7; i++) {
    const len = 60 + hash(i, 1) * 90;
    const sp = (pow > 1 ? 1500 : 620) * (0.7 + hash(i, 2) * 0.6);
    const px = x + 700 - ((k.time * sp + hash(i, 3) * 1500) % 1500);
    const py = y - 250 + hash(i, Math.floor((k.time * sp + hash(i, 3) * 1500) / 1500) + 4) * 470;
    c.globalAlpha = pow > 1 ? 0.62 : 0.3;
    c.lineWidth = pow > 1 ? 3 : 2;
    c.beginPath();
    c.moveTo(px, py);
    c.quadraticCurveTo(px + len * 0.5, py - 7, px + len, py + 2);
    c.stroke();
  }
  c.globalAlpha = 1;
}
registerEntLook('mangetsu', (c, e, d, k, layer) => {
  const kz = takoOf(k.s)?.k ?? 0;
  if (layer === 'front' && kz && k.s.sec === e.sec) kazeSuji(c, k, kz);
  if (layer !== 'back') return;
  const r = T * (d.r ?? 7);
  putA(c, tsuki(r), e.x, e.y + sin(k.time * 0.3) * 4, 1);
  const g = spr('fin-torii', -46, -124, 46, 6, () => torii({ half: 38, h: 112, pw: 11, ...TORII_RED, up: 7, noPlaque: true }));
  for (let i = 0; i < 9; i++) {
    c.globalAlpha = 0.9;
    putAt(c, g, e.x + (i - 4) * 118, e.y + T * 9.2 + Math.abs(i - 4) * -9, (i - 4) * 0.02, 0.86);
  }
  c.globalAlpha = 1;
});
registerFxLook('tako_haru', (f, x, y) => { f.play('rope_bin', 0.8, 1.25); f.emit('ring', x, y, 60); });
