// 4章のボス「大関やきもち」と胃の中の絵。焼き餅の力士。怒ると赤く、食べると腹がふくらむ
import { drawHero } from '../../art/hero.ts';
import { PAL, fade } from '../../art/ink.ts';
import { ON, TAU, circle, clamp, evilEye, face, flat, inner, lookAt, poly, put, putAt, rope, rr, sagPts, sin, slab, smooth, spr, tassel, wire } from '../../art/props/kit.ts';
import { keycap, panel, text } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { HERO_H, T } from '../consts.ts';
import { OZ } from '../ents/size-boss.ts';
import { SIZE_BOX } from '../hero.ts';
import { registerEntLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { RIM, only } from './size-ents.ts';

type C2D = CanvasRenderingContext2D;
const HOT = { edge: 3, edgeCol: '#ff5c94', shadow: 0.24 };
const MOCHI = '#f7e6c4';
const MOCHID = '#cfa770';
const MOCHIL = '#fffaf0';
/** 1マス=1単位(幅4×高さ4タイルを 128px で描く。二番は拡大) */
const body = () => spr('szoz_body', -80, -142, 80, 8, () => {
  for (const x of [-34, 34]) slab(x - 20, -26, 40, 26, 11, MOCHI, MOCHID, MOCHIL, 4, 2);
  face(poly(-50, -112, -20, -128, 20, -128, 50, -112, 66, -70, 64, -32, 42, -12, -42, -12, -64, -32, -66, -70), MOCHI, MOCHID, MOCHIL, 8, 4);
  // 焼き目
  for (const [x, y, w] of [[-34, -122, 30], [18, -120, 24], [44, -58, 16], [-60, -54, 14]] as const) inner(rr(x, y, w, 8, 4), '#b4743a');
  // まわしと下がり
  slab(-60, -44, 120, 20, 6, PAL.purple, PAL.purpleD, PAL.purpleL, 4, 2);
  rope(sagPts(-58, -44, 58, -44, 6, 14), 7, { base: '#e8dcc6' });
  for (const x of [-26, -9, 9, 26]) tassel(x, -28, 9, 20, x);
  inner(circle(0, -34, 8), PAL.gold);
}, RIM);
const mage = () => spr('szoz_mage', -26, -34, 26, 8, () => {
  face(poly(-20, 2, 20, 2, 14, -12, 6, -16, 12, -28, -8, -30, -6, -16, -14, -12), PAL.ink, '#120b16', '#4c3f57', 3, 1.4);
  flat(rr(-9, -18, 18, 4, 2), PAL.red);
}, RIM);
const hand = () => spr('szoz_te', -26, -30, 26, 28, () => {
  slab(-18, -12, 36, 32, 13, MOCHI, MOCHID, MOCHIL, 4, 2);
  for (const x of [-13, -4, 5, 14]) slab(x - 5, -24, 9, 22, 4, MOCHI, MOCHID, MOCHIL, 2, 1);
}, RIM);

function hud(c: C2D, name: string, done: number, hit: boolean, t: number): void {
  c.save();
  c.translate(796 + (hit ? sin(t * 60) * 3 : 0), 66);
  panel(c, -150, -17, 300, 34, { kind: 'dark', r: 12 });
  text(c, name, -56, 0, { size: 17, align: 'center', base: 'middle', color: PAL.paperL });
  // 体力は、残りの餅3つ。食べ破られると欠ける
  for (let i = 0; i < 3; i++) {
    c.globalAlpha = i < done ? 0.25 : 1;
    putAt(c, spr('szoz_hp', -15, -12, 15, 12, () => { slab(-12, -8, 24, 17, 7, MOCHI, MOCHID, MOCHIL, 3, 1.4); inner(rr(-7, -6, 14, 4, 2), '#b4743a'); }, RIM), 40 + i * 36, i < done ? 4 : 0, i < done ? 0.4 : 0, 1);
  }
  c.restore();
}
/** 腹の中の様子(どちらの画面からも、中の人の体格と残りが見える) */
function belly(c: C2D, e: Ent, k: LookCtx, y: number, s: number): void {
  const i = e.belly as 0 | 1;
  const h = k.s.h[i];
  const hold = OZ.HOLD[e.R > 4 ? 1 : 0];
  const r = 34 * s;
  c.save();
  c.translate(e.cx, y);
  c.fillStyle = fade('#7d2a3e', 0.9);
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 4;
  c.beginPath();
  c.ellipse(0, 0, r * 1.15, r, 0, 0, TAU);
  c.fill();
  c.stroke();
  drawHero(c, { who: i, x: 0, y: (SIZE_BOX[h.size + 1][1] / 2) * 0.8, face: 1, scale: (SIZE_BOX[h.size + 1][1] / HERO_H) * 0.8, act: h.size > 0 ? 'cheer' : 'panic', t: k.time, vx: 0, vy: 0, mood: h.size > 0 ? 'angry' : 'scared' });
  // 外の輪=破裂まで(金)  内の輪=消化まで(赤)
  for (const [rad, u, col] of [[r * 1.15 + 9, e.big / hold, PAL.gold], [r * 1.15 + 17, 1 - e.dig / OZ.DIG, e.dig > 200 && sin(k.time * 24) > 0 ? '#ffffff' : ON.r]] as const) {
    c.lineWidth = 6;
    c.strokeStyle = fade(PAL.ink, 0.65);
    c.beginPath();
    c.arc(0, 0, rad, 0, TAU);
    c.stroke();
    if (u <= 0) continue;
    c.strokeStyle = col;
    c.lineWidth = 4.4;
    c.beginPath();
    c.arc(0, 0, rad, -TAU / 4, -TAU / 4 + TAU * clamp(u, 0, 1));
    c.stroke();
  }
  // 中の人に、いま何をするか(外の人の画面にも出るので「押すな」と分かる)
  const y0 = -r - 40;
  if (h.size < 1) keycap(c, keyOf('C', i), -30, y0 - 7, { size: 24, align: 'center', hot: true, press: sin(k.time * 14) > 0 ? 0.6 : 0 });
  text(c, h.size < 1 ? '太れ!' : 'そのまま!', h.size < 1 ? 18 : 0, y0, { size: 18, align: 'center', color: h.size < 1 ? PAL.paperL : PAL.goldL, stroke: PAL.ink });
  c.restore();
}
/** 頭の上の吹き出し。いま食べたい相手(小さい体)を思いうかべる。二番では、まだ食べていないほう */
function craving(c: C2D, e: Ent, k: LookCtx, y: number, hot: boolean): void {
  const { s } = k;
  const got = e.R > 4 ? (s.x.szAte ?? -1) : -1;
  const who = (got >= 0 ? 1 - got : s.h[0].size < 0 ? 0 : s.h[1].size < 0 ? 1 : Math.floor(k.time / 1.2) % 2) as 0 | 1;
  const x = e.cx + (e.R > 4 ? 118 : 96);
  c.save();
  c.fillStyle = PAL.paperL;
  c.strokeStyle = PAL.ink;
  c.lineWidth = 3;
  const bob = sin(k.time * (hot ? 16 : 3)) * (hot ? 2 : 3);
  for (const [dx, dy, r] of [[-54, 46, 5], [-42, 34, 8]] as const) {
    c.beginPath();
    c.arc(x + dx, y + dy + bob * 0.5, r, 0, TAU);
    c.fill();
    c.stroke();
  }
  c.beginPath();
  c.ellipse(x, y + bob, 42, 34, 0, 0, TAU);
  c.fill();
  c.stroke();
  drawHero(c, { who, x, y: y + bob + 18, face: -1, scale: (SIZE_BOX[0][1] / HERO_H) * 1.3, act: 'panic', t: k.time, vx: 0, vy: 0, mood: 'scared' });
  c.restore();
}
registerEntLook('sz_ozeki', (c, e, d, k, layer) => {
  if (layer === 'hud') {
    if (k.s.sec === e.sec) hud(c, '大関やきもち', (d.ban ?? 1) - 1 + (e.st ? 1 : 0), e.st > 0, k.time);
    return;
  }
  if (layer === 'back' && e.act === 'nosi' && !e.st) {
    // 落ちてくる所の影。止まったら赤くなる
    const lock = e.tm <= OZ.NOS2;
    c.fillStyle = lock ? fade(ON.r, 0.4 + 0.25 * sin(k.time * 26)) : fade(PAL.ink, 0.35);
    c.beginPath();
    c.ellipse(e.cx, e.fy - 3, T * 3, 9, 0, 0, TAU);
    c.fill();
    return;
  }
  if (layer !== 'mid' || e.st) return;
  const s = e.R / 4;
  const t = e.tm;
  // 体のつぶれと傾き
  let sx = 1 + sin(k.time * 3) * 0.015;
  let sy = 2 - sx;
  let rot = 0;
  let foot = 0;
  let handL: [number, number] = [-66, -62];
  let handR: [number, number] = [66, -62];
  if (e.act === 'shiko') {
    const u = smooth(clamp((OZ.SHIKO - t) / 22, 0, 1));
    rot = -0.2 * u;
    foot = u;
    handL = [-52, -34];
    handR = [58, -30];
  } else if (e.act === 'hari') {
    const u = smooth((OZ.HARI - t) / 30);
    if (e.dir > 0) handR = [66 - u * 44, -74];
    else handL = [-66 + u * 44, -74];
    rot = -e.dir * 0.1 * u;
  } else if (e.act === 'sui') {
    const on = t < OZ.SUI_T;
    sx = on ? 1.1 + sin(k.time * 34) * 0.015 : 1 - 0.1 * clamp((OZ.SUI + OZ.SUI_T - t) / OZ.SUI, 0, 1);
    sy = on ? 1.02 : 1.08;
  } else if (e.act === 'mogu') {
    const u = e.big / OZ.HOLD[e.R > 4 ? 1 : 0];
    sx = 1.06 + u * 0.3 + sin(k.time * (12 + u * 40)) * (0.02 + u * 0.05);
    sy = 1 + u * 0.12;
  } else if (e.act === 'nosi') {
    sy = 1.08;
    handL = [-74, -108];
    handR = [74, -108];
  }
  if (e.hurt > 0) sx *= 1 + sin(e.hurt) * 0.05;
  const by = e.fy - e.up;
  c.save();
  c.translate(e.cx, by);
  c.scale(s, s);
  c.rotate(rot);
  c.scale(sx, sy);
  if (foot) putAt(c, spr('szoz_ashi', -26, -22, 26, 8, () => slab(-20, -18, 40, 22, 9, MOCHI, MOCHID, MOCHIL, 4, 2), RIM), 50, -18 - foot * 34, -0.4 * foot, 1);
  put(c, body(), 0, 0);
  put(c, mage(), 0, -126);
  const [lx, ly] = lookAt(k as never, e.cx, by - 90);
  const hot = e.act === 'wait' ? 0.2 : 0.8;
  for (const q of [-1, 1]) evilEye(c, q * 22, -92, 9, [lx, ly], e.act === 'mogu' ? 0.35 : 1, hot, q * 0.5);
  // 口
  if (e.act === 'sui') {
    const r = t < OZ.SUI_T ? 23 + sin(k.time * 40) * 2 : 8 + 8 * (1 - (t - OZ.SUI_T) / OZ.SUI);
    c.fillStyle = '#4a1224';
    c.strokeStyle = PAL.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0, -66, r, r * 0.86, 0, 0, TAU);
    c.fill();
    c.stroke();
  } else {
    c.strokeStyle = PAL.ink;
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-14, -68);
    c.quadraticCurveTo(0, e.act === 'mogu' ? -60 + sin(k.time * 14) * 6 : -76, 14, -68);
    c.stroke();
  }
  putAt(c, hand(), handL[0], handL[1], 0.2, -1, 1);
  putAt(c, hand(), handR[0], handR[1], -0.2, 1, 1);
  c.restore();
  // 吸い込みの風
  if (e.act === 'sui') {
    const on = t < OZ.SUI_T;
    c.save();
    c.strokeStyle = fade(PAL.paperL, on ? 0.7 : 0.35);
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    for (let i = 0; i < (on ? 26 : 8); i++) {
      const q = i % 2 ? 1 : -1;
      const u = 1 - ((k.time * 1.3 + i * 0.137) % 1);
      const x = e.cx + q * (30 + u * 380);
      const y = by - 66 * s + ((i * 37) % 110 - 70) * u;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + q * (20 + u * 26), y + ((i * 37) % 110 - 70) * 0.08);
      c.stroke();
    }
    c.restore();
  }
  if (e.act === 'wait' || e.act === 'sui') craving(c, e, k, by - e.h - (e.R > 4 ? 6 : 26), e.act === 'sui');
  if (e.act === 'mogu' && e.belly >= 0) belly(c, e, k, by - e.h * 0.4, s);
});
registerEntLook('sz_nami', only('mid', (c, e, _d, k) => {
  putAt(c, spr('sznami', -22, -32, 22, 5, () => {
    face(poly(-18, 0, -10, -16, 2, -27, 14, -24, 8, -17, 10, -10, 18, 0), ON.m, ON.b, ON.r, 3, 1.6);
    wire([-8, -5, 0, -15, 8, -18], ON.p, 2);
  }, HOT), e.x + 16, e.y + 26, sin(k.time * 30) * 0.05, e.dir, 1 + sin(k.time * 40) * 0.06);
}));
registerEntLook('sz_tegata', only('mid', (c, e, _d, k) => {
  putAt(c, spr('sztegata', -36, -38, 36, 36, () => {
    slab(-22, -14, 44, 42, 15, ON.m, ON.b, ON.r, 5, 2);
    for (const x of [-18, -6, 6, 18]) slab(x - 6, -32, 11, 26, 5, ON.m, ON.b, ON.r, 2, 1);
    slab(-31, -2, 18, 11, 5, ON.m, ON.b, ON.r, 2, 1);
  }, HOT), e.x + 32, e.y + 32, e.dir * (0.25 + sin(k.time * 20) * 0.06), e.dir, 1);
}));
registerEntLook('sz_ikabe', only('mid', (c, e, _d, k) => {
  // 胃の壁。迫ってくる側だけ、ひだが動く
  const d = e.side ? 1 : -1;
  const p = k.s.e.find((q) => q.t === 'sz_ibuk' && q.sec === e.sec);
  if (!p || (p.st && p.tb > 24)) return;
  const inX = (e.side ? e.x : e.x + e.w) + (p.st ? d * p.tb * p.tb * 0.6 : 0);
  c.save();
  c.beginPath();
  c.rect(p.x - 8, p.y, p.w + 16, p.h);
  c.clip();
  c.beginPath();
  c.moveTo(e.side ? e.x + e.w : e.x, e.y);
  for (let y = 0; y <= e.h; y += 8) c.lineTo(inX + d * (3 + 3 * sin(y * 0.09 + k.time * 4)), e.y + y);
  c.lineTo(e.side ? e.x + e.w : e.x, e.y + e.h);
  c.closePath();
  c.fillStyle = '#b8475f';
  c.fill();
  c.strokeStyle = '#ff9eb0';
  c.lineWidth = 5;
  c.stroke();
  c.restore();
  c.save();
  // ツボ
  const on = p.p[e.side] > 0;
  const ty = e.y + e.h - 24;
  c.fillStyle = on ? PAL.gold : PAL.paperL;
  c.strokeStyle = PAL.redD;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(inX + d * 10, ty, 13 + sin(k.time * 7) * 2, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = PAL.red;
  c.beginPath();
  c.arc(inX + d * 10, ty, 5.5, 0, TAU);
  c.fill();
  c.restore();
}));
registerEntLook('sz_ibuk', (c, e, d, k, layer) => {
  if (layer === 'hud') {
    if (k.s.sec !== e.sec) return;
    hud(c, '三番・はんぶんこ', e.st ? 3 : 2, e.sh > 0, k.time);
    for (let i = 0; i < (d.need ?? 3); i++) put(c, spr(`szibn${i < e.n ? 1 : 0}`, -9, -9, 9, 9, () => face(circle(0, 0, 6), i < e.n ? PAL.gold : PAL.inkL, i < e.n ? PAL.goldD : PAL.ink, '', 1.6, 0), RIM), 776 + i * 20, 96);
    return;
  }
  if (e.st && layer === 'mid') musubi(c, e, k);
  if (layer === 'front' && !e.go && !e.st) {
    // 飲まれるまでは、下に何があるか見せない
    c.fillStyle = '#4a2c27';
    c.fillRect(e.x - 4, e.y - 6, e.w + 8, e.h + 10);
  }
  if (layer !== 'back' || (e.st && e.tb > 30)) return;
  c.save();
  if (e.st) c.globalAlpha = 1 - e.tb / 31;
  // 残りが せまいほど、赤くどくどくする
  const close = clamp((e.in * 2) / (e.w - 66), 0, 1);
  c.fillStyle = '#7d2a3e';
  c.fillRect(e.x, e.y, e.w, e.h);
  if (close > 0.45) {
    c.fillStyle = fade(ON.r, (close - 0.45) * (0.5 + 0.4 * sin(k.time * 14)));
    c.fillRect(e.x, e.y, e.w, e.h);
  }
  c.fillStyle = '#93364c';
  for (let x = 20; x < e.w; x += 64) {
    c.beginPath();
    c.ellipse(e.x + x, e.y + e.h * 0.45 + sin(k.time * 1.4 + x) * 5, 20, e.h * 0.4, 0, 0, TAU);
    c.fill();
  }
  c.restore();
});
/** 結び。破裂した大関は、ちいさな丸餅になって落ちてくる */
function musubi(c: C2D, e: Ent, k: LookCtx): void {
  const t = e.tb + k.v.a;
  const x = e.x + e.w / 2;
  const fy = e.y + e.h;
  const u = 1 - t / 70;
  if (u > 0) {
    c.save();
    c.beginPath();
    c.rect(e.x, e.y, e.w, e.h);
    c.clip();
    c.translate(x, fy - 90);
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14 + t * 0.012;
      c.fillStyle = fade(i % 2 ? PAL.goldL : PAL.paperL, 0.6 * u);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(sin(a - 0.12) * 560, -sin(a - 0.12 + TAU / 4) * 560);
      c.lineTo(sin(a + 0.12) * 560, -sin(a + 0.12 + TAU / 4) * 560);
      c.fill();
    }
    c.restore();
  }
  // 弾んで着地 → ときどき、ぴょこん
  let up = 0;
  if (t < 40) up = 150 * (1 - (t / 40) ** 2);
  else if (t < 64) up = 44 * 4 * ((t - 40) / 24) * (1 - (t - 40) / 24);
  else {
    const q = (k.time % 1.5) / 0.4;
    if (q < 1) up = 14 * 4 * q * (1 - q);
  }
  const sq = up < 3 ? 0.08 + sin(k.time * 6) * 0.03 : -0.06;
  c.save();
  c.translate(x, fy - up);
  c.scale(1 + sq, 1 - sq);
  put(c, spr('szoz_maru', -34, -52, 34, 6, () => {
    face(poly(-26, 0, -30, -16, -18, -34, 0, -39, 18, -34, 30, -16, 26, 0), MOCHI, MOCHID, MOCHIL, 5, 2);
    inner(rr(-10, -37, 20, 6, 3), '#b4743a');
    for (const q of [-1, 1]) {
      inner(circle(q * 10, -19, 3.6), PAL.ink);
      inner(circle(q * 18, -12, 4), '#f29aa0');
    }
    wire([-5, -12, 0, -9, 5, -12], PAL.ink, 2.4);
    flat(rr(-8, -45, 16, 6, 3), PAL.ink);
  }, RIM), 0, 0);
  c.restore();
}
// 三番の入口。ふくれきった大関が、床すれすれで大口をあけている
registerEntLook('sz_kuchi', only('mid', (c, e, _d, k) => {
  if (e.st) return;
  const s = 2.1;
  const fy = e.y + e.h;
  const cx = e.x + e.w / 2 + 18;
  const u = smooth(clamp(e.go / 60, 0, 1));
  const on = e.go >= 60;
  const full = (e.got & 1) + (e.got >> 1);
  c.save();
  c.beginPath();
  c.rect(cx - 400, fy - 420, 800, 420);
  c.clip();
  c.translate(cx, fy + 84);
  c.scale(s * (1 + full * 0.06 + sin(k.time * (on ? 30 : 3)) * 0.008), s);
  put(c, body(), 0, 0);
  put(c, mage(), 0, -126);
  const [lx, ly] = lookAt(k as never, cx, fy - 110);
  for (const q of [-1, 1]) evilEye(c, q * 22, -100, 9, [lx, ly], 1, 0.4 + u * 0.5, q * 0.5);
  c.fillStyle = '#4a1224';
  c.strokeStyle = PAL.ink;
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(0, -62, 16 + u * 20 + (on ? sin(k.time * 40) : 0), 5 + u * 20, 0, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = '#d8566e';
  c.beginPath();
  c.ellipse(0, -62 + u * 14, 10 + u * 12, 1 + u * 6, 0, 0, TAU);
  c.fill();
  c.restore();
  if (!e.go) return;
  c.save();
  c.strokeStyle = fade(PAL.paperL, on ? 0.75 : 0.3);
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  for (let i = 0; i < 20; i++) {
    const q = 1 - ((k.time * 1.4 + i * 0.137) % 1);
    const o = ((i * 37) % 120) - 70;
    const x = cx - 50 - q * 300;
    c.beginPath();
    c.moveTo(x, fy - 48 + o * q);
    c.lineTo(x - 18 - q * 26, fy - 48 + o * q * 1.1);
    c.stroke();
  }
  c.restore();
}));
