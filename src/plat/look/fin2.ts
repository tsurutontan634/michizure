// 終章 10-4 の絵・粒・音。第2段階(上下からはさむ)と、第3段階(大きな手でにぎり直す)
import { PAL, fade, hash, mix } from '../../art/ink.ts';
import { drawFace } from '../../art/hero.ts';
import { drawMusubi } from '../../art/musubi.ts';
import type { MusubiMood } from '../../art/musubi.ts';
import { FIRE, TAU, circle, clamp, cos, face, flame, flat, glowAt, inner, lerp, lump, outBack, putAt, rr, sin, slab, spr, twinkle, wire } from '../../art/props/kit.ts';
import { keycap, stamp, text } from '../../art/ui.ts';
import { registerPart } from '../../art/parts.ts';
import { keyOf } from '../../game/labels.ts';
import { K2 } from '../ents/fin2.ts';
import { K3 } from '../ents/fin3.ts';
import { finOf } from '../rules/fin.ts';
import { registerEntLook, registerFxLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { T } from '../consts.ts';
import type { Ent } from '../state.ts';
import { COL, COLD, noriBand, noriRibbon, sayStrip, threads } from './fin-kit.ts';

type C2D = CanvasRenderingContext2D;
const mid = (e: Ent, k: LookCtx, key: string): number => {
  const p = k.prev.e.find((o) => o.id === e.id)?.[key];
  return typeof p === 'number' && Math.abs(e[key] - p) < 90 ? lerp(p, e[key], k.v.a) : e[key];
};

// ---- 第2段階: はさみ打ち ----

const SAKE = () =>
  spr('fin_sake', -34, -22, 34, 22, () => {
    const p = new Path2D('M-26,8 C-27,-6 -14,-15 2,-14 C17,-13 27,-6 26,4 C25,12 12,13 0,12 C-12,14 -24,15 -26,8Z');
    face(p, '#ff8a63', '#e0603f', '#ffb08c', 2.4, 1.4);
    for (const x of [-15, -5, 5, 15]) wire([x - 2, 10, x + 3, 0, x - 1, -11], '#ffd9c4', 2.6);
    wire([-25, 9, -12, 13, 0, 12, 13, 12.6, 25, 5], '#8fa6b8', 3.4);
  }, { edge: 4, edgeCol: PAL.paperL, shadow: 0.2 });

registerEntLook('sake', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const x = mid(e, k, 'x') + e.w / 2;
  const y = e.y + e.h / 2 - e.side * 3;
  const dir = Math.sign(e.vx);
  if (e.wait > 0) {
    // 来る側と高さを、先に見せる
    const a = 0.55 + 0.45 * sin(k.time * 18);
    c.save();
    c.globalAlpha = a;
    putAt(c, SAKE(), x + dir * 4, y, 0, 1, e.side);
    c.fillStyle = PAL.umeD;
    for (let i = 0; i < 3; i++) {
      const q = x + dir * (44 + i * 22 + ((k.time * 60) % 22));
      c.beginPath();
      c.moveTo(q + dir * 12, y);
      c.lineTo(q - dir * 5, y - 10);
      c.lineTo(q - dir * 5, y + 10);
      c.fill();
    }
    c.restore();
    return;
  }
  const w = sin(k.time * 22) * 0.05;
  for (let i = 1; i < 4; i++) {
    c.fillStyle = fade(PAL.paperL, 0.32 - i * 0.08);
    c.fillRect(x - dir * (26 + i * 13) - 6, y - 8 + i * 4, 12, 3);
  }
  putAt(c, SAKE(), x, y, w * e.side, 1, e.side);
});

/** 焼ける床・天井。塗りの色の人だけが熱い */
function koge(c: C2D, e: Ent, k: LookCtx): void {
  const g = e.koge;
  if (!g || e.act !== 'fight') return;
  const q = k.lv.secs[e.sec];
  const y = g.side === 1 ? e.cy + e.fr * T : e.cy - e.cr * T;
  const col = COL[g.who as 0 | 1];
  const t = g.t + k.v.a;
  const on = t > K2.kogeT;
  const u = clamp(t / K2.kogeT, 0, 1);
  const out = clamp((K2.kogeT + K2.kogeOn - t) / 14, 0, 1);
  c.save();
  c.beginPath();
  c.rect(q.x, y - (g.side === 1 ? 4 : 13), q.w, 17);
  c.clip();
  c.fillStyle = on ? mix(col, '#3a1a10', 0.35) : fade(col, 0.25 + 0.4 * u * (0.6 + 0.4 * sin(k.time * (6 + u * 16))));
  c.fillRect(q.x, y - 16, q.w, 32);
  c.fillStyle = on ? fade('#ffd257', 0.5 * out) : fade(PAL.paperL, 0.35);
  for (let i = 0; i < 40; i++) {
    const x = q.x + i * 26 + (on ? 0 : (k.time * 30) % 26);
    c.beginPath();
    c.moveTo(x, y + 14);
    c.lineTo(x + 11, y + 14);
    c.lineTo(x + 21, y - 14);
    c.lineTo(x + 10, y - 14);
    c.fill();
  }
  c.restore();
  if (on) {
    c.save();
    c.translate(0, y);
    c.scale(1, g.side);
    for (let i = 0; i < 24; i++) flame(c, q.x + 20 + i * 40 + sin(i * 7) * 9, 3, (25 + 9 * hash(i, 5)) * out, k.time + i, g.who ? FIRE.zure : FIRE.michi, i);
    c.restore();
  }
  // だれが熱いかの札を、面の左右に
  const s = g.who ? 'ヅレだけ あつい' : 'ミチだけ あつい';
  for (const x of [q.x + 86, q.x + q.w - 86]) {
    const yy = y + g.side * 26;
    c.save();
    c.translate(x, yy);
    const b = on ? 1 : 1 + 0.06 * sin(k.time * 12);
    c.scale(b, b);
    c.fillStyle = col;
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(-74, -14, 148, 28, 10);
    c.stroke();
    c.fill();
    text(c, s, 12, 1, { size: 15, align: 'center', base: 'middle', color: PAL.white });
    drawFace(c, g.who as 0 | 1, -56, 0, 11, on ? 'scared' : 'normal');
    c.restore();
  }
}

/** はさめる幅。入った人の側が、その人の色で光る */
function column(c: C2D, e: Ent, k: LookCtx): void {
  if (e.act !== 'fight' || k.s.dead) return;
  const cx = mid(e, k, 'cx');
  const hw = K2.hw + 6;
  let both = true;
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    const x = k.at[i].x + h.w / 2;
    const near = Math.abs(x - cx) < hw;
    if (!near) both = false;
    const y0 = h.g === 1 ? e.cy + K2.hh : e.cy - e.cr * T;
    const y1 = h.g === 1 ? e.cy + e.fr * T : e.cy - K2.hh;
    c.fillStyle = fade(near ? COL[i] : PAL.paperL, near ? 0.3 + 0.08 * sin(k.time * 10) : 0.13);
    c.fillRect(cx - hw, y0, hw * 2, y1 - y0);
    c.strokeStyle = fade(near ? COL[i] : PAL.paperL, near ? 0.95 : 0.45);
    c.lineWidth = 3;
    c.setLineDash([9, 8]);
    c.beginPath();
    c.moveTo(cx - hw, y0);
    c.lineTo(cx - hw, y1);
    c.moveTo(cx + hw, y0);
    c.lineTo(cx + hw, y1);
    c.stroke();
    c.setLineDash([]);
    // 神様へ向かう矢印
    c.fillStyle = fade(near ? PAL.paperL : COL[i], near ? 0.95 : 0.5);
    const u = (k.time * 1.3) % 1;
    const ym = h.g === 1 ? lerp(y1 - 22, y0 + 18, u) : lerp(y0 + 22, y1 - 18, u);
    c.beginPath();
    c.moveTo(cx, ym - h.g * 11);
    c.lineTo(cx - 15, ym + h.g * 6);
    c.lineTo(cx + 15, ym + h.g * 6);
    c.fill();
  }
  if (!both) return;
  const p = 1 + 0.12 * sin(k.time * 16);
  c.save();
  c.translate(cx + (cx > k.lv.W * T * 0.7 ? -1 : 1) * 128, e.cy);
  c.scale(p, p);
  text(c, 'いま!', 0, -14, { size: 34, align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 7 });
  keycap(c, keyOf('C'), 0, 24, { size: 24, align: 'center', hot: true });
  c.restore();
}

function god2(c: C2D, e: Ent, k: LookCtx): void {
  const cx = mid(e, k, 'cx');
  const cy = mid(e, k, 'cy');
  const t = e.k;
  let mood: MusubiMood = 'angry';
  let talk = 0;
  let arms = 0;
  let sy = 1;
  let tilt = sin(k.time * 1.7) * 0.05;
  if (e.act === 'hurt') {
    mood = 'shock';
    const u = clamp((e.at + k.v.a) / (e.n >= 3 ? 999 : K2.hurt), 0, 1);
    // ぎゅっと平たく、それから、ぼよんと戻る。3回目は せんべいのまま
    sy = e.n >= 3 ? 0.3 + 0.03 * sin(e.at * 0.9) * Math.max(0, 1 - e.at / 50) : lerp(0.42, 1, clamp((u - 0.25) * 1.6, 0, 1)) + 0.18 * sin(u * 30) * (1 - u) * (u > 0.3 ? 1 : 0);
    tilt = 0;
  } else if (e.act === 'end') {
    mood = 'sad';
    sy = 0.3;
    tilt = sin(e.at * 0.3) * 0.12;
  } else if (e.moan) {
    mood = 'sad';
    talk = 0.5;
  } else {
    if (t > K2.sake - 12 && t < K2.sake + K2.sakeT) arms = 1;
    if (t > K2.koge - 10 && t < K2.koge + K2.kogeT) {
      talk = 1;
      mood = t % 24 < 12 ? 'angry' : 'laugh';
    }
  }
  const bob = e.act === 'fight' ? sin(k.time * 2.3) * 5 : 0;
  c.save();
  c.translate(cx, cy + bob);
  c.scale(1 / Math.sqrt(sy), sy);
  c.rotate(tilt);
  const H = 128;
  if (e.act === 'fight') glowAt(c, PAL.gold, 0, 0, 120, 0.3);
  drawMusubi(c, { x: 0, y: H / 2, size: H, t: k.time, mood, talk, arms, look: [clamp((k.at[0].x + k.at[1].x) / 2 - cx, -160, 160) / 160, 0] });
  c.scale(H / 100, H / 100);
  // 第1段階で巻いた海苔。1回はさむごとに、1枚ずつはがれる
  if (e.n < 1) noriBand(c, -25, -15, 0, 1, 18);
  if (e.n < 2) noriBand(c, -46, -27, 0, 1, 9);
  c.restore();
  if (sy < 0.5) {
    // せんべいの焼き色と、つぶれた星
    for (let i = 0; i < 4; i++) twinkle(c, cx + cos(k.time * 3 + i * 1.6) * 110, cy + sin(k.time * 3 + i * 1.6) * 30, 9, i % 2 ? PAL.gold : PAL.paperL);
  }
}

/** 先に張りついた人の、相方を待てる残り */
function wait(c: C2D, e: Ent, k: LookCtx): void {
  if (e.act !== 'fight') return;
  for (const i of [0, 1] as const) {
    if (!e.grip[i]) continue;
    const u = clamp(1 - (k.s.f + k.v.a - e.grip[i]) / K2.hold, 0, 1);
    const x = k.at[i].x + k.s.h[i].w / 2;
    const y = k.at[i].y + k.s.h[i].h / 2;
    c.lineWidth = 9;
    c.strokeStyle = PAL.paperL;
    c.beginPath();
    c.arc(x, y, 36, -TAU / 4, TAU * 0.75);
    c.stroke();
    c.lineWidth = 6;
    c.strokeStyle = COL[1 - i];
    c.beginPath();
    c.arc(x, y, 36, -TAU / 4, -TAU / 4 + TAU * u);
    c.stroke();
  }
}

registerEntLook('kami2', (c, e, _d, k, layer) => {
  if (k.s.sec !== e.sec) return;
  if (layer === 'hud') {
    threads(c, 6 - e.n, e.act === 'hurt' ? clamp(1 - e.at / 40, 0, 1) : 0, k.time);
    sayStrip(c, e, k);
  } else if (layer === 'mid') {
    koge(c, e, k);
    column(c, e, k);
    god2(c, e, k);
  } else if (layer === 'front') wait(c, e, k);
});

registerFxLook('fin_sake_ready', (f) => f.play('voice_musubi', 1, 1.1));
registerFxLook('fin_sake', (f, x, y) => { f.play('splash', 0.7, 1.2); f.play('throw', 0.8, 0.9); f.emit('dust', x, y, 26); });
registerFxLook('fin_koge_ready', (f, _x, _y, who) => { f.play('lava', 0.8, who ? 1.25 : 0.9); f.play('voice_musubi', 1, 0.85); });
registerFxLook('fin_koge', (f, x, y) => { f.play('boom', 0.5, 1.4); f.play('lava', 1); f.emit('smoke', x, y, 1.5); f.shake(5); });
registerFxLook('fin_achi', (f, x, y, i) => { f.play('lava', 1.1, 1.4); f.play(i ? 'voice_wow1' : 'voice_wow0'); f.emit('smoke', x, y, 1); });
registerFxLook('fin_pita', (f, x, y, i) => { f.play('catch', 1, i ? 0.95 : 1.1); f.play('squash', 0.6); f.emit('rice', x, y, 12); f.squash(i, -8); });
registerFxLook('fin_hajiku', (f, x, y, i) => { f.play('spring', 0.9, 0.8); f.play(i ? 'voice_wow1' : 'voice_wow0'); f.emit('star', x, y, 7); f.shake(4); });
registerFxLook('fin_hasami', (f, x, y, n) => {
  f.play('squash', 1.3, 0.8);
  f.play('boss_hit');
  f.play('drum_don', 1, 1 - n * 0.06);
  f.emit('ring', x, y, 130);
  f.emit('ring', x, y, 80);
  f.emit('rice', x - 60, y, 60);
  f.emit('rice', x + 60, y, 60);
  f.emit('sparkle', x, y, 90);
  if (n >= 3) f.play('boss_down', 0.8);
  f.shake(14);
});

// ---- 第3段階: にぎり直し ----

/** 巨大な手(+x の向きに神様がいる)。0=開いている 1=にぎっている */
const HAND = (i: 0 | 1, shut: 0 | 1) =>
  spr(`fin_te${i}${shut}`, -104, -78, 100, 84, () => {
    const col = COL[i];
    const dark = COLD[i];
    const light = i ? PAL.zureL : PAL.michiL;
    // 袖口
    slab(-98, -34, 34, 68, 10, PAL.paper, '#cdb9a6', PAL.white, 3);
    inner(rr(-92, -34, 8, 68, 3), dark);
    // 指(ミトン)
    if (shut) lump(rr(8, -50, 52, 78, 30), col, dark, light, 5, 2);
    else {
      const p = new Path2D();
      p.addPath(rr(-20, -43, 112, 70, 34), new DOMMatrix().rotate(-5));
      lump(p, col, dark, light, 5, 2);
    }
    // 手のひら
    lump(circle(-24, -2, 50, 44), col, dark, light, 6, 2.4);
    // 親指
    const t = new Path2D();
    t.addPath(rr(-14, -16, shut ? 68 : 60, 32, 16), new DOMMatrix().translate(-4, 34).rotate(shut ? -14 : 34));
    lump(t, col, dark, light, 4, 1.6);
    if (shut) for (const y of [-26, -8, 10]) wire([42, y, 57, y + 2], dark, 3);
    flat(circle(-26, -4, 27), light);
  }, { edge: 7, edgeCol: PAL.paperL, shadow: 0.24 });

/** くずれた神様。n=0 でこぼこ → 3 三角 */
const LUMPS: [number, number, number][] = [[-52, -18, 27], [-36, -44, 24], [2, -54, 25], [42, -38, 28], [58, -2, 25], [46, 36, 28], [8, 50, 24], [-30, 44, 27], [-60, 16, 24]];
const BLOB = (n: number) =>
  spr(`fin_kuzu${n}`, -112, -106, 112, 106, (c) => {
    const L = 1 - n / 3;
    const p = new Path2D();
    for (const [j, [x, y, r]] of LUMPS.entries()) {
      const q = 0.62 + 0.42 * L;
      p.addPath(circle(x * q, y * q, r * (0.75 + 0.3 * L) * (0.9 + 0.2 * hash(j, n))));
    }
    p.addPath(circle(0, 0, 56, 52));
    lump(p, PAL.rice, '#d9c3b8', PAL.white, 6, 2);
    c.fillStyle = fade('#cdb4a8', 0.55);
    for (let i = 0; i < 90; i++) {
      const a = hash(i, 3) * TAU;
      const d = 30 + hash(i, 4) * (38 + 26 * L);
      c.beginPath();
      c.ellipse(cos(a) * d, sin(a) * d * 0.94, 4.4, 2, hash(i, 5) * 3, 0, TAU);
      if (hash(i, 6) < 0.6) c.fill();
    }
  }, { edge: 6, edgeCol: PAL.paperL, shadow: 0.22 });

function god3(c: C2D, e: Ent, k: LookCtx): void {
  const st = finOf(k.s);
  const cx = mid(e, k, 'cx');
  const cy = mid(e, k, 'cy');
  const v = e.act;
  const whole = v === 'katachi' ? clamp((e.at - 20) / 40, 0, 1) : v === 'todome' || v === 'fin' ? 1 : 0;
  let mood: MusubiMood = 'sad';
  if (v === 'hurt') mood = e.at < 46 ? 'shock' : 'angry';
  else if (v === 'fin') mood = e.at < 24 ? 'shock' : 'laugh';
  else if (v === 'katachi') mood = e.at < 60 ? 'shock' : 'laugh';
  else if (v === 'todome') mood = 'normal';
  else if (e.slip > 0) mood = 'laugh';
  else if (Math.min(...st.te.map((h) => Math.hypot(h.x - cx, h.y - cy))) < K3.reach) mood = 'shock';
  const L = (3 - Math.min(3, e.n)) / 3;
  const sq = v === 'hurt' || v === 'katachi' ? 1 - 0.3 * Math.exp(-e.at / 13) * cos(e.at * 0.42) : 1;
  const wob = L * 0.12 + (e.slip > 0 ? 0.1 : 0);
  c.save();
  c.translate(cx, cy);
  if (e.slip > 0) c.rotate(sin(e.slip * 0.5) * 0.35);
  c.transform(sq, sin(k.time * 3.1) * wob, sin(k.time * 2.3) * wob, 2 - sq, 0, 0);
  // こぼれるごはん粒
  if (L > 0 && v !== 'hurt')
    for (let i = 0; i < 9; i++) {
      const u = (k.time * (0.5 + 0.2 * hash(i, 1)) + hash(i, 2)) % 1;
      c.fillStyle = fade(PAL.rice, 1 - u);
      c.beginPath();
      c.ellipse((hash(i, 3) - 0.5) * 130, 40 + u * 90, 6, 3.2, i + u * 4, 0, TAU);
      c.fill();
    }
  if (whole < 1) {
    c.globalAlpha = 1 - whole;
    putAt(c, BLOB(Math.min(2, v === 'hurt' || v === 'katachi' ? Math.max(0, e.n - (e.at < 10 ? 1 : 0)) : e.n)), 0, 0, sin(k.time * 1.3) * 0.12 * L);
    c.globalAlpha = 1;
  }
  const H = lerp(112, 150, whole);
  drawMusubi(c, { x: 0, y: H * 0.5, size: H, t: k.time, mood, talk: k.s.f - e.sayF < 60 && e.say ? 0.6 : 0, bare: v !== 'fin' || e.at < 10, paddle: false, arms: v === 'fin' ? 1 : 0, crown: v === 'fin' && e.at > 60 });
  if (v === 'todome') {
    // おでこの札
    const bad = e.bad > 0;
    const b = 1 + 0.05 * sin(k.time * 7);
    c.translate(0, -34);
    c.scale(b, b);
    c.rotate(bad ? sin(k.time * 40) * 0.06 : -0.04);
    c.fillStyle = PAL.paperL;
    c.strokeStyle = PAL.michi;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-46, -19, 92, 36, 5);
    c.fill();
    c.stroke();
    text(c, bad ? 'ずれた!' : 'せーの!', 0, 0, { size: 21, align: 'center', base: 'middle', color: PAL.michi });
  }
  c.restore();
}

/** にぎれる向きの案内。2人とも届いて、向かい合えば金の輪 */
function reach(c: C2D, e: Ent, k: LookCtx): void {
  if (e.act !== 'fight' || e.tm < 70) return;
  const st = finOf(k.s);
  const cx = mid(e, k, 'cx');
  const cy = mid(e, k, 'cy');
  const a = st.te.map((h) => Math.atan2(h.y - cy, h.x - cx));
  const near = st.te.map((h) => Math.hypot(h.x - cx, h.y - cy) < K3.reach);
  let d = Math.abs(a[0] - a[1]);
  if (d > Math.PI) d = TAU - d;
  const ok = near[0] && near[1] && d > K3.ang;
  c.lineWidth = 5;
  c.strokeStyle = fade(ok ? PAL.gold : PAL.paperL, ok ? 0.95 : 0.35);
  c.setLineDash(ok ? [] : [10, 12]);
  c.beginPath();
  c.arc(cx, cy, K3.reach + (ok ? sin(k.time * 14) * 3 : 0), 0, TAU);
  c.stroke();
  c.setLineDash([]);
  for (const i of [0, 1] as const) {
    if (!near[i]) continue;
    c.lineWidth = 13;
    c.lineCap = 'round';
    c.strokeStyle = PAL.paperL;
    c.beginPath();
    c.arc(cx, cy, K3.reach, a[i] - 0.5, a[i] + 0.5);
    c.stroke();
    c.lineWidth = 8;
    c.strokeStyle = COL[i];
    c.stroke();
    c.lineCap = 'butt';
  }
  const y = cy - K3.reach - 26 < 150 ? cy + K3.reach + 30 : cy - K3.reach - 26;
  if (ok) text(c, 'いまだ!', cx, y, { size: 34 + 3 * sin(k.time * 16), align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 7 });
  else if (near[0] && near[1]) text(c, 'むかい合って!', cx, y, { size: 22, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 6 });
}

function hands(c: C2D, e: Ent | undefined, k: LookCtx): void {
  const st = finOf(k.s);
  for (const i of [0, 1] as const) {
    const h = st.te[i];
    const p = k.prev.x.fin?.te?.[i] ?? h;
    let x = lerp(p.x, h.x, k.v.a);
    let y = lerp(p.y, h.y, k.v.a);
    if (h.t < 2) continue;
    const since = k.s.f + k.v.a - h.at;
    const shut = since < 15 || (e?.act === 'fin' && e.at < 40) || (e?.act === 'hurt' && e.at < 16) || (e?.act === 'katachi' && e.at < 16);
    const cx = e ? mid(e, k, 'cx') : x + (i ? -100 : 100);
    const cy = e ? mid(e, k, 'cy') : y;
    let a = Math.atan2(cy - y, cx - x);
    const grow = outBack(clamp((h.t - 2) / 34, 0, 1));
    const lunge = shut ? 1 : 0;
    // とどめの後は、にぎった形のまま神様のわきへ
    if (e && (e.act === 'fin' || ((e.act === 'hurt' || e.act === 'katachi') && e.at < 22))) {
      const u = e.act === 'fin' ? clamp(e.at / 7, 0, 1) * clamp((110 - e.at) / 30, 0, 1) : 1;
      const d = Math.hypot(cx - x, cy - y);
      const to = Math.max(0, d - 108) * u;
      x += cos(a) * to;
      y += sin(a) * to;
    }
    x += cos(a) * lunge * 13;
    y += sin(a) * lunge * 13;
    if (h.numb > 0) {
      x += sin(k.time * 70) * 4;
      a += sin(k.time * 60) * 0.12;
    }
    const left = cos(a) < 0;
    if (e?.act === 'todome' || (e?.act === 'fin' && e.at < 9)) {
      // 海苔を半分ずつ構える
      c.save();
      c.translate(x + cos(a) * 66, y + sin(a) * 66);
      c.rotate(a);
      c.fillStyle = PAL.nori;
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(-12, -46, 36, 92, 3);
      c.stroke();
      c.fill();
      c.fillStyle = fade(PAL.noriL, 0.8);
      for (let j = 0; j < 9; j++) c.fillRect(-8 + hash(j, i) * 26, -42 + j * 9.4, 7, 1.6);
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.scale(grow, grow);
    putAt(c, HAND(i, shut ? 1 : 0), 0, 0, a, 1, left ? -1 : 1);
    drawFace(c, i, cos(a) * -26, sin(a) * -26, 21, h.numb > 0 ? 'dizzy' : shut ? 'angry' : e?.act === 'fin' ? 'happy' : 'normal');
    c.restore();
    if (h.numb > 0) {
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.lineJoin = 'miter';
      for (let j = 0; j < 3; j++) {
        const q = j * 2.1 + ((k.time * 9) | 0);
        c.beginPath();
        for (let m = 0; m < 4; m++) c.lineTo(x + cos(q) * (64 + m * 9) + (m % 2 ? 8 : -8), y + sin(q) * (56 + m * 8));
        c.stroke();
      }
    }
    if (h.t > 20 && h.t < 104) text(c, i ? 'ヅレの手' : 'ミチの手', x, y + 84, { size: 18, align: 'center', base: 'middle', color: PAL.white, stroke: COLD[i], strokeW: 6 });
  }
}

/** 清めの塩。帯で予告してから、ざーっと降る */
function shio(c: C2D, e: Ent, k: LookCtx): void {
  if (!e.shio.length) return;
  const q = k.lv.secs[e.sec];
  const u = k.s.f + k.v.a - e.shioF;
  const on = u > K3.shioT;
  const w = K3.shioW;
  for (const x of e.shio) {
    c.fillStyle = fade(PAL.white, on ? 0.34 : 0.12 + 0.1 * sin(u * 0.5));
    c.fillRect(x - w / 2, q.y, w, q.h);
    c.strokeStyle = fade(PAL.white, on ? 0.7 : 0.6);
    c.lineWidth = 3;
    c.setLineDash([10, 9]);
    c.beginPath();
    c.moveTo(x - w / 2, q.y);
    c.lineTo(x - w / 2, q.y + q.h);
    c.moveTo(x + w / 2, q.y);
    c.lineTo(x + w / 2, q.y + q.h);
    c.stroke();
    c.setLineDash([]);
    if (on) {
      c.fillStyle = PAL.white;
      for (let i = 0; i < 46; i++) {
        const yy = ((hash(i, 8) + (u / 60) * (1.6 + hash(i, 9))) % 1) * q.h;
        const s = 3 + hash(i, 10) * 5;
        c.save();
        c.translate(x + (hash(i, 7) - 0.5) * (w - 8), q.y + yy);
        c.rotate(0.78 + i);
        c.fillRect(-s / 2, -s / 2, s, s);
        c.restore();
      }
    } else stamp(c, '塩', x, q.y + 176, 46, { color: PAL.indigo, angle: sin(u * 0.4) * 0.12 });
  }
}

registerEntLook('kami3', (c, e, _d, k, layer) => {
  if (k.s.sec !== e.sec || finOf(k.s).mode !== 'te') return;
  if (layer === 'hud') {
    threads(c, e.act === 'fin' ? 0 : Math.max(e.act === 'katachi' || e.act === 'todome' ? 1 : 0, 3 - e.n), e.act === 'hurt' ? clamp(1 - e.at / 40, 0, 1) : 0, k.time);
    sayStrip(c, e, k, e.act === 'fin' ? 230 : 170);
    if (e.act === 'todome' && !e.bad) {
      text(c, '2人いっしょに にぎる', 480, 424, { size: 26, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 7 });
      keycap(c, keyOf('A'), 480, 456, { size: 26, align: 'center', hot: true });
    }
  } else if (layer === 'back') {
    const q = k.lv.secs[e.sec];
    const x = q.x + q.w / 2;
    const y = q.y + q.h / 2 - 24;
    glowAt(c, PAL.goldL, x, y, 330, 0.5);
    c.fillStyle = '#ffe9b0';
    c.beginPath();
    c.arc(x, y, 206, 0, TAU);
    c.fill();
    c.fillStyle = '#f7d98e';
    for (const [dx, dy, r] of [[-86, -70, 34], [60, -110, 20], [108, 30, 40], [-120, 62, 24], [-10, 128, 30], [30, 20, 16]]) {
      c.beginPath();
      c.arc(x + dx, y + dy, r, 0, TAU);
      c.fill();
    }
  } else if (layer === 'front') {
    shio(c, e, k);
    god3(c, e, k);
    reach(c, e, k);
    hands(c, e, k);
    if (e.act === 'fin' && e.at > 6) {
      // 2人の手から出た海苔が、くるりと巻きつく
      const u = clamp((e.at - 6) / 22, 0, 1);
      if (u < 1) for (const s of [-1, 1]) noriRibbon(c, e.cx + s * 200 * (1 - u), e.cy + 26, e.cx + s * 60 * (1 - u), e.cy + 26, k.time, { pull: 0.5, w: 34 });
    }
  }
});

registerPart('fin_hibana', (k, x, y, a = 130, b = 0) => {
  const cols = [PAL.goldL, PAL.michiL, PAL.zureL, PAL.pink, PAL.paperL];
  for (let i = 0; i < 48; i++) {
    const p = k.add('streak', cols[(b + (i % 2) * 4) % 5], x, y, k.r(0.6, 1.15));
    const q = (i / 48) * TAU + k.r(-0.08, 0.08);
    k.shoot(p, q, a * (i % 2 ? k.r(1.4, 1.7) : k.r(2.2, 2.6)));
    p.rot = q;
    p.drag = 2.2;
    p.g = 40;
    p.size = k.r(0.9, 1.7);
  }
  k.ring(x, y, a * 0.9, cols[b % 5], 0.5, 6);
});
registerFxLook('fin_nigi', (f, x, y, i) => { f.play('throw', 0.7, i ? 0.8 : 0.95); f.emit('dust', x, y, 26); });
registerFxLook('fin_shio_ready', (f) => f.play('tick', 1, 0.8));
registerFxLook('fin_shio', (f, x, y) => { f.play('crumble', 0.9, 1.6); f.emit('sparkle', x, y, 60); f.shake(3); });
registerFxLook('fin_shimi', (f, x, y, i) => { f.play('lava', 1, 1.6); f.play(i ? 'voice_wow1' : 'voice_wow0'); f.emit('star', x, y, 7); f.shake(4); });
registerFxLook('fin_giu', (f, x, y, n) => {
  f.play('squash', 1.4, 0.9);
  f.play('boss_hit');
  f.play('drum_don', 1, 0.9 - n * 0.05);
  f.play('gu', 0.8, 0.8 + n * 0.12);
  for (const r of [150, 100, 60]) f.emit('ring', x, y, r);
  f.emit('rice', x, y, 110);
  f.emit('sparkle', x, y, 120);
  f.shake(15);
});
registerFxLook('fin_tsurun', (f, x, y) => { f.play('spring', 1, 1.4); f.play('voice_musubi', 1, 1.4); f.emit('rice', x, y, 40); });
registerFxLook('fin_fuda', (f, x, y) => { f.play('drum_ka'); f.play('drum_don'); f.emit('ring', x, y, 90); f.shake(6); });
registerFxLook('fin_zure', (f) => { f.play('ui_error'); f.play('voice_wow0', 0.7); f.play('voice_wow1', 0.7); });
registerFxLook('fin_peta', (f, x, y) => {
  f.play('squash', 1.4, 0.7);
  f.play('boom', 0.8);
  f.play('boss_down');
  f.play('drum_don', 1.2, 0.8);
  f.play('bell', 1, 0.7);
  for (const r of [260, 190, 120, 70]) f.emit('ring', x, y, r);
  f.emit('confetti', x, y - 40, 90);
  f.emit('sparkle', x, y, 180);
  f.emit('rice', x, y, 140);
  f.shake(22);
});
registerFxLook('fin_hanabi', (f, x, y, n) => { f.play('boom', 0.6, 0.9 + n * 0.1); f.emit('fin_hibana', x, y, 150, n); f.emit('confetti', x, y, 60); f.shake(4); });
