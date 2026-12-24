// 9章 ボス「カミダノミ」の絵。社(やしろ)に手足が生えた、ご利益の押し売りロボ。胸の窓に、米粒の双子
import { PAL, fade, pen } from '../../art/ink.ts';
import { ON, ON_EDGE, TAU, abs, circle, clamp, cos, evilEye, face, flat, glowAt, inner, lerp, poly, putAt, rr, sin, slab, smooth, spr, stud, twinkle, wire } from '../../art/props/kit.ts';
import type { Spr } from '../../art/props/kit.ts';
import { registerSfx } from '../../audio/index.ts';
import { bubble, text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook, registerFxLook } from '../look.ts';
import type { FxLook, LookCtx } from '../look.ts';
import { FUTA, KAMI, ROCKET, hatLow, yoroi } from '../ents/robo-boss.ts';
import { BR, COL, FE, armTo, kick, roboFist } from './robo-body.ts';
import { lerpEnt } from './robo-ents.ts';

type C2D = CanvasRenderingContext2D;
const E = { edge: 4.6, edgeCol: ON_EDGE, shadow: 0.3 };
const col = (c: number) => (c < 0 ? { m: ON.b, d: ON.d, l: ON.l, x: ON.x } : COL[c as 0 | 1]);

const body = (c: number, hurt: number): Spr => spr(`神胴${c}${hurt}`, -66, -56, 66, 52, () => {
  const q = col(c);
  slab(-50, -44, 100, 88, 12, q.m, q.d, q.l, 6, 2.6);
  // 金の飾りと、しめ縄
  for (const y of [-42, 32]) slab(-54, y, 108, 11, 3, BR.m, BR.d, BR.l, 2, 1);
  if (!pen.edge) for (const x of [-42, -28, 28, 42]) for (const y of [-36, 38]) stud(x, y, 2.6);
  // 賽銭箱の口
  slab(-26, 14, 52, 15, 2, PAL.wood, PAL.woodD, PAL.woodL, 2, 1);
  if (!pen.edge) {
    for (let x = -20; x < 24; x += 8) inner(rr(x, 16, 4, 11, 1), PAL.ink);
    if (hurt) {
      wire([-40, -20, -30, -6, -38, 6, -26, 22], PAL.ink, 2);
      wire([38, 24, 30, 10, 42, -4], PAL.ink, 2);
    }
  }
}, E);
const head = (): Spr => spr('神頭', -78, -62, 78, 14, () => {
  // 社の屋根が、かぶと
  slab(-30, -22, 60, 28, 6, ON.b, ON.d, ON.l, 4, 2);
  face(poly(-70, -14, -54, -22, -26, -46, 26, -46, 54, -22, 70, -14, 62, -8, -62, -8), BR.m, BR.d, BR.l, 5, 2.4);
  slab(-30, -52, 60, 9, 4, FE.m, FE.d, FE.l, 2, 1);
  for (const s of [-1, 1]) flat(poly(s * 18, -50, s * 32, -62, s * 25, -49), BR.m);
  if (!pen.edge) inner(circle(0, -28, 8), ON.r);
}, E);
const foot = (): Spr => spr('神足', -30, -24, 30, 6, () => {
  slab(-24, -19, 48, 19, 6, FE.m, FE.d, FE.l, 3, 1.4);
  slab(-26, -6, 52, 7, 3, ON.m, ON.d, ON.r, 1.6, 0.8);
}, E);
const fist = (c: number): Spr => spr('神拳' + c, -30, -30, 34, 30, () => {
  const q = col(c);
  slab(-24, -13, 16, 26, 4, BR.m, BR.d, BR.l, 2, 1);
  slab(-12, -23, 42, 46, 13, q.m, q.d, q.l, 5, 2.2);
  if (!pen.edge) for (const y of [-10, 1, 12]) wire([12, y, 28, y], q.d, 2.6);
  for (const y of [-14, 0, 14]) face(poly(28, y - 5, 37, y, 28, y + 5), ON.r, ON.m, ON.p, 1, 0.6);
}, E);
/** 米粒の双子。コメ太とコメ助 */
function kome(c: C2D, x: number, y: number, t: number, mood: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(sin(t * 3 + x) * 0.08);
  c.fillStyle = '#fffaf0';
  c.strokeStyle = PAL.ink;
  c.lineWidth = 1.4;
  c.beginPath();
  c.ellipse(0, 0, 9, 12.5, 0, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = PAL.ink;
  for (const s of [-1, 1]) {
    if (mood === 1) {
      c.beginPath();
      c.moveTo(s * 5.6, -5);
      c.lineTo(s * 2, -2.6);
      c.lineTo(s * 5.6, -0.4);
      c.stroke();
    } else {
      c.beginPath();
      c.arc(s * 3.6, -2, 1.7, 0, TAU);
      c.fill();
    }
  }
  c.beginPath();
  c.ellipse(0, 4.6, mood ? 3.4 : 2.4, mood === 2 ? 3.6 : 1.6, 0, 0, TAU);
  c.fill();
  c.restore();
}
const CRY = ['せーの……', 'せーの……', 'せーの……', 'せーの!'];
registerEntLook('kami', (c, e, d, k, layer) => {
  if (e.off) return;
  const t = k.time;
  const [x0, y0] = lerpEnt(k, e);
  const cx = x0 + e.w / 2 + (e.shk > 0 ? sin(t * 90) * e.shk * 0.5 : 0);
  const F = y0 + e.h;
  const f = e.dir;
  if (layer === 'back') {
    if (e.rd === 5 && e.st < 8) line(c, k.lv.secs[e.sec].x + (d.line ?? 20) * T, F, t);
    if (e.rd === 3 && e.st === 7) ring(c, e, d, F);
    return;
  }
  if (layer !== 'front') return;
  if (e.st === 9) {
    // 星になって飛んでいく
    const q = clamp(e.tm / 80, 0, 1);
    if (e.tm >= 70) {
      twinkle(c, cx, y0 + 60, 60 * (1 - (e.tm - 70) / 20), PAL.goldL);
      return;
    }
    const z = 1 - q * 0.86;
    c.save();
    c.translate(cx, y0 + 75);
    c.scale(z, z);
    c.rotate(e.tm * 0.32);
    figure(c, e, t, 2, f);
    if (e.rd === 5) for (const i of [0, 1] as const) putAt(c, roboFist(i), i ? 30 : -30, i ? 12 : -8, 0, 1.3);
    c.restore();
    if (e.tm < 40) bubble(c, cx, y0 - 20, e.rd === 5 ? 'い、息ぴったりぃー!' : 'おぼえてろぉー!', { size: 24 });
    return;
  }
  const dizzy = e.rd === 5 && e.wake === 0 && e.st === 6;
  const down = e.st === 4 ? 1 : 0;
  const koke = e.st === 4 && e.zk === 2;
  c.save();
  c.translate(cx, F - 75);
  if (dizzy) c.rotate(sin(t * 2.6) * 0.13);
  if (e.st === 10) c.rotate(sin(e.tm * 0.34) * 0.05 * (e.tm / 14) - (f * smooth(clamp((e.tm - 32) / 14, 0, 1))) * 0.7);
  if (koke) {
    // あおむけに ずっこけている。起きる前に、もぞもぞする
    const up = smooth(clamp((e.tm - e.rec + 22) / 22, 0, 1));
    c.translate(-f * 6, (1 - up) * 22 + Math.max(0, 1 - e.tm / 10) * -14);
    c.rotate(-f * (1.32 + sin(t * 9) * 0.03) * (1 - up));
  }
  figure(c, e, t, down || dizzy || e.shk > 0 ? 1 : 0, f);
  c.restore();
  if (e.st === 2 || e.st === 3) zone(c, e, F, t);
  if (dizzy || down) for (let i = 0; i < 4; i++) {
    const q = t * 4 + (i / 4) * TAU;
    twinkle(c, cx + cos(q) * 54, y0 - 34 + sin(q) * 11, 9, i % 2 ? PAL.goldL : PAL.paperL);
  }
  if (e.st === 8) return rocket(c, e, k, cx, F);
  // ことば
  const cyc = e.tm % (KAMI.PUSH + KAMI.CALL + KAMI.BACK);
  if (e.st === 2) bubble(c, cx, y0 - 50, CRY[e.ak], { size: 24, k: clamp(e.tm / 7, 0, 1) });
  else if (e.st === 10) {
    bubble(c, cx - 58, y0 - 56, 'せー……', { size: 22, k: clamp(e.tm / 7, 0, 1) });
    if (e.tm > 14) bubble(c, cx + 62, y0 - 30, 'の!', { size: 26, k: clamp((e.tm - 14) / 6, 0, 1) });
  } else if (koke) {
    bubble(c, cx - f * 40, y0 - 20, e.tm < 70 ? 'ずれたぁーっ!' : 'お前が早い!', { size: 22, k: clamp(e.tm / 6, 0, 1) });
    text(c, 'ずっこけた! いまだ!', cx + f * 60, y0 - 138 - abs(sin(t * 6)) * 6, { size: 30, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 7, font: 'head' });
  } else if (e.st === 7 && cyc >= KAMI.PUSH) bubble(c, cx, y0 - 50, cyc < KAMI.PUSH + KAMI.CALL ? 'せーの!' : 'ふんぬぅ!', { size: 26 });
  else if (hatLow(e) && k.s.e.some((q) => q.t === 'gu' && !q.off && q.sec === e.sec)) bubble(c, cx + f * -70, y0 - 60, 'わ、わさびが落ちる!', { size: 20 });
  else if (down && e.tm < 60) bubble(c, cx, y0 - 50, e.hot === 2 ? 'ぬ、抜けない!' : e.n % 2 ? 'ずれた!' : 'お前がずれた!', { size: 18 });
  else if (dizzy && e.tm % 200 < 70) bubble(c, cx, y0 - 50, 'め、めが回る……', { size: 18 });
  // 体力
  if (e.st > 0 && e.rd !== 3 && e.rd !== 5) {
    const max = d.hp ?? KAMI.HP[e.rd - 1];
    const w = 168;
    const by = y0 - (koke || e.st === 10 ? 2 : 46);
    c.fillStyle = PAL.paperL;
    c.fill(rr(cx - w / 2 - 5, by, w + 10, 20, 10));
    c.fillStyle = PAL.ink;
    c.fill(rr(cx - w / 2 - 2, by + 3, w + 4, 14, 7));
    for (let i = 0; i < max; i++) {
      if (i >= e.hp) break;
      c.fillStyle = e.rd === 2 ? COL[(Math.floor((max - 1 - i) / 2) % 2) as 0 | 1].m : ON.r;
      c.fillRect(cx - w / 2 + (i * w) / max + 0.8, by + 5, w / max - 1.6, 10);
    }
  }
});
/** 二人パンチ。2つの拳が、ねじれ合いながら飛んでいく */
function rocket(c: C2D, e: any, k: LookCtx, cx: number, F: number): void {
  const p = clamp((e.tm + k.v.a) / ROCKET, 0, 1);
  const q = p * p * (3 - 2 * p) * 0.35 + p * p * 0.65;
  const y1 = F - 84;
  const at = (v: number, i: number): [number, number] => {
    const a = v * 15 + i * Math.PI;
    return [lerp(e.f0, cx - 40, v), lerp(e.by0, y1, v) + sin(a) * 34 * (1 - v * 0.5) - 40 * 4 * v * (1 - v) * 0.5];
  };
  // 集中線
  c.save();
  c.globalAlpha = 0.5 * (1 - p * 0.4);
  c.fillStyle = PAL.paperL;
  for (let i = 0; i < 26; i++) {
    const yy = F - 330 + i * 13 + sin(i * 7.3) * 6;
    const w = 90 + (i * 53) % 170;
    const x = e.f0 - 420 + (((i * 211 + k.time * 2600) % 1200) + 1200) % 1200;
    c.fillRect(x, yy, w, 3);
  }
  c.restore();
  for (const i of [0, 1] as const) glowAt(c, COL[i].l, ...at(q, i), 80, 0.8);
  for (const i of [0, 1] as const) {
    for (let n = 13; n > 0; n--) {
      const [x, y] = at(Math.max(0, q - n * 0.022), i);
      c.globalAlpha = 1 - n / 14;
      c.fillStyle = n > 8 ? COL[i].d : n > 4 ? COL[i].m : PAL.lantern;
      c.beginPath();
      c.arc(x, y, 30 - n * 1.7, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    const [x, y] = at(q, i);
    putAt(c, roboFist(i), x, y, sin(p * 20 + i * 3) * 0.2, 1.5 + p * 0.7);
  }
  const z = 1 + Math.max(0, 1 - e.tm / 7) * 1.2;
  text(c, '二人パンチ!!', (e.f0 + cx) / 2, F - 282, { size: 58 * z, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.red, strokeW: 13, font: 'head' });
  if (e.tm > 14) bubble(c, cx + 96, F - 176, 'えっ', { size: 22, k: 1 });
}
/** 体。原点は体の中心 */
export function figure(c: C2D, e: any, t: number, mood: number, f: number): void {
  const y = yoroi(e);
  const down = e.st === 4 && e.zk !== 2 ? 14 : 0;
  const w = e.st === 1 ? sin(e.wk * 0.08) : 0;
  const pull = e.st === 2 ? smooth(clamp(e.tm / 26, 0, 1)) : 0;
  const out = e.st === 3 ? clamp(e.tm / 3, 0, 1) : e.st === 4 && (e.hot === 2 || e.tm < 14) ? (e.hot === 2 ? 1 : 1 - e.tm / 14) : 0;
  for (const s of [-1, 1]) {
    c.fillStyle = FE.d;
    c.fillRect(s * 26 - 9, 26, 18, 40);
    putAt(c, foot(), s * 28 + (s > 0 ? w : -w) * 12 + (e.st === 7 ? s * 10 : 0), 75 - Math.max(0, s * w) * 12, 0);
  }
  c.save();
  c.translate(-f * pull * 8 + f * out * 16, down + abs(sin(t * 2.4)) * 2);
  c.rotate((-pull * 0.12 + out * 0.16) * f + (e.st === 7 ? f * 0.16 : 0));
  const arm = (side: number): void => {
    const main = side === f;
    let hx = side * 74;
    let hy = 26 + sin(t * 2.4 + side) * 3;
    if (e.st === 1 || e.st === 0 || e.st === 2) {
      hx = f * (main ? 62 : 48);
      hy = main ? 4 : -10; // 腕を組んで、受ける構え
    }
    if (main && (e.st === 2 || out > 0)) {
      const far = KAMI.ATK[e.ak][5] * T;
      const ty = [-64, 58, 4][e.ak];
      hx = lerp(lerp(f * 60, -f * 34, pull), f * (30 + far - 14), out);
      hy = lerp(lerp(4, [-70, 40, 4][e.ak], pull), ty, out);
    }
    if (e.st === 5 && e.ak) {
      hx = f * 70;
      hy = -56;
    }
    if (e.st === 4 && e.zk === 2) {
      // ひっくり返って、両手をばたばた
      hx = f * (74 + sin(t * 13 + side) * 14);
      hy = side * f * 34 - 4;
    }
    if (e.st === 7) {
      hx = f * (main ? 78 : 66);
      hy = main ? -8 : 14;
    }
    armTo(c, side * 46, -16, hx, hy, fist(y), mood === 1 && !out ? 8 : 0, hx < side * 46 && side < 0);
    face2(c, side * 46, -16, y);
  };
  arm(-f);
  putAt(c, body(y, e.hp <= 2 && e.rd !== 5 && e.rd !== 3 ? 1 : 0), 0, 0, 0);
  c.save();
  c.fillStyle = '#ffd98c';
  c.fill(rr(-30, -26, 60, 32, 14));
  c.strokeStyle = BR.d;
  c.lineWidth = 4;
  c.stroke(rr(-30, -26, 60, 32, 14));
  c.clip(rr(-28, -24, 56, 28, 12));
  kome(c, -12, -9 + (mood === 1 ? sin(t * 30) : 0), t, mood);
  kome(c, 12, -9 + (mood === 1 ? cos(t * 30) : 0), t + 1, mood);
  c.restore();
  putAt(c, head(), f * 3, -44, sin(t * 2) * 0.03 + (mood === 1 ? 0.12 * f : 0));
  for (const s of [-13, 13]) evilEye(c, f * 5 + s, -48, 8, [f * 0.7, 0.2], mood === 1 ? 0.35 : 1, e.st === 2 ? 1 : 0, s > 0 ? -0.35 : 0.35);
  arm(f);
  c.restore();
}
function face2(c: C2D, x: number, y: number, cc: number): void {
  putAt(c, spr('神肩' + cc, -20, -20, 20, 20, () => {
    const q = col(cc);
    face(circle(0, 0, 17), q.m, q.d, q.l, 3, 1.4);
    face(circle(0, 0, 10), BR.m, BR.d, BR.l, 2, 1);
    if (!pen.edge) inner(circle(0, 0, 4), ON.r);
  }, E), x, y, 0);
}
/** 攻撃が届く範囲。予告の間に、赤紫が満ちていく */
function zone(c: C2D, e: any, F: number, t: number): void {
  const a = KAMI.ATK[e.ak];
  const w = a[5] * T;
  const x = e.dir > 0 ? e.x + e.w - 20 : e.x - w + 20;
  const all = e.rd === 2 ? (e.two === 2 ? KAMI.GAP2 : KAMI.WARN2) : a[0];
  const p = e.st === 3 ? 1 : clamp(e.tm / all, 0, 1);
  const y = F - a[4];
  const h = a[4] - a[3];
  c.fillStyle = fade(ON.r, 0.14);
  c.fill(rr(x, y, w, h, 8));
  c.fillStyle = fade(e.st === 3 ? ON.w : ON.r, e.st === 3 ? 0.6 : 0.34);
  c.fill(rr(e.dir > 0 ? x : x + w * (1 - p), y, w * p, h, 8));
  c.strokeStyle = fade(ON.r, 0.6 + sin(t * 22) * 0.3);
  c.lineWidth = 4;
  c.setLineDash([14, 8]);
  c.stroke(rr(x, y, w, h, 8));
  c.setLineDash([]);
}
function line(c: C2D, x: number, F: number, t: number): void {
  glowAt(c, ON.r, x, F - 40, 70, 0.5 + sin(t * 6) * 0.2);
  c.fillStyle = PAL.paperL;
  c.fillRect(x - 6, F - 262, 12, 262);
  c.fillStyle = PAL.red;
  c.fillRect(x - 3.5, F - 262, 7, 262);
  text(c, 'ここで、せーの!', x, F - 286, { size: 28, align: 'center', base: 'middle', color: PAL.red, stroke: PAL.paperL, strokeW: 5, font: 'head' });
}
/** 土俵。押した分だけ目盛りが光る */
function ring(c: C2D, e: any, d: any, F: number): void {
  const win = d.win ?? 8;
  const lose = d.lose ?? 6;
  const x = (e.f0 + 2.7) * T;
  for (let i = -lose; i <= win; i++) {
    const on = i <= e.hot;
    c.fillStyle = i === win ? PAL.gold : i === -lose ? ON.r : on ? PAL.goldL : fade(PAL.paperL, 0.6);
    c.fill(rr(x + i * T - 5, F + 6, 10, i === win || i === -lose ? 20 : 11, 3));
  }
  // 押し出せば勝ちの線。俵と、のぼり
  const gx = x + win * T + 40;
  for (const s of [-1, 0, 1]) {
    c.fillStyle = PAL.ink;
    c.fill(rr(gx + s * 24 - 13, F - 17, 26, 19, 8));
    c.fillStyle = s ? '#d8b36a' : '#eccb84';
    c.fill(rr(gx + s * 24 - 10.5, F - 14.5, 21, 14, 6));
    c.fillStyle = '#a97f42';
    for (const q of [-5, 3]) c.fillRect(gx + s * 24 + q, F - 14, 2.4, 13);
  }
  c.fillStyle = PAL.ink;
  c.fillRect(gx - 3, F - 206, 6, 190);
  c.fillStyle = PAL.paperL;
  c.fill(rr(gx - 1, F - 206, 142, 40, 4));
  c.fillStyle = PAL.red;
  c.fill(rr(gx + 3, F - 202, 134, 32, 3));
  text(c, 'ここまで押せ!', gx + 70, F - 186, { size: 19, align: 'center', base: 'middle', color: PAL.paperL, font: 'head' });
}

// ── 戦う場所の飾り ──
/** 石垣と白壁の塀 */
function hei(c: C2D, a: number, b: number, F: number): void {
  c.fillStyle = '#6b5a72';
  c.fillRect(a, F - 34, b - a, 34);
  c.fillStyle = '#7d6b84';
  for (let x = a, i = 0; x < b; x += 30, i++) c.fill(rr(x + 2, F - 32 + (i % 2) * 3, 26, 14, 5));
  for (let x = a - 14, i = 0; x < b; x += 30, i++) c.fill(rr(x + 2, F - 15, 26, 13, 5));
  c.fillStyle = '#e8d8c6';
  c.fillRect(a, F - 104, b - a, 70);
  c.fillStyle = '#c9b2a6';
  c.fillRect(a, F - 44, b - a, 10);
  c.fillStyle = '#5b4a62';
  for (let x = a + 60; x < b; x += 150) c.fill(rr(x, F - 84, 14, 22, 2));
  kawara(c, a, b, F - 104);
}
function kawara(c: C2D, a: number, b: number, y: number): void {
  c.fillStyle = '#3c4a62';
  c.fillRect(a, y - 16, b - a, 20);
  c.fillStyle = '#5a6a86';
  for (let x = a; x < b; x += 14) {
    c.beginPath();
    c.arc(x + 7, y + 2, 6, 0, Math.PI);
    c.fill();
  }
  c.fillRect(a, y - 20, b - a, 5);
}
function matsu(c: C2D, x: number, F: number, s: number): void {
  c.strokeStyle = '#5a3a44';
  c.lineWidth = 12 * s;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, F - 90);
  c.quadraticCurveTo(x + 26 * s, F - 150 * s, x - 8 * s, F - 210 * s);
  c.stroke();
  for (const [dx, dy, w] of [[-34, -160, 50], [36, -186, 46], [-10, -224, 56]] as const) {
    c.fillStyle = '#3d5a50';
    c.beginPath();
    c.ellipse(x + dx * s, F + dy * s, w * s, 17 * s, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#577a66';
    c.beginPath();
    c.ellipse(x + dx * s, F + dy * s - 5, w * s * 0.8, 9 * s, 0, 0, TAU);
    c.fill();
  }
}
const MISE = ['すし', 'ゆ', 'だんご', 'くすり', 'かさ', 'とうふ'];
registerEntLook('rbutai', (c, e, _d, k, layer) => {
  if (layer !== 'back') return;
  const sec = k.lv.secs[e.sec];
  const F = e.y + T;
  const x0 = sec.x;
  const mid = k.at[0].x;
  const a = Math.max(x0, mid - 27 * T);
  const b = Math.min(x0 + 38 * T, mid + 32 * T);
  if (a >= b) return;
  const t = k.time;
  c.save();
  c.beginPath();
  c.rect(a, F - 700, b - a, 760);
  c.clip();
  if (e.n === 1) {
    for (const q of [9, 30]) matsu(c, x0 + q * T, F, 1.1);
    hei(c, x0, b, F);
  } else if (e.n === 2) {
    // 見渡すかぎりの屋根
    for (let r = 2; r >= 0; r--) for (let i = -1; i < 9; i++) {
      const x = x0 + (i * 5.2 + r * 1.7) * T;
      const y = F - 16 - r * 46;
      c.fillStyle = ['#56607c', '#6a6a88', '#80779a'][r];
      c.beginPath();
      c.moveTo(x, y + 60);
      c.lineTo(x + 26, y - 34);
      c.lineTo(x + 4.1 * T, y - 34);
      c.lineTo(x + 5 * T, y + 60);
      c.fill();
      c.fillStyle = ['#414b66', '#565876', '#6c6688'][r];
      c.fill(rr(x + 16, y - 42, 4 * T - 4, 12, 5));
      for (let q = 0; q < 7; q++) c.fillRect(x + 34 + q * 16, y - 30, 3, 80);
    }
  } else if (e.n === 3) {
    // 土俵。つり屋根と、四色の房
    for (let i = 0; i < 26; i++) {
      const x = x0 + (i * 1.5 + 0.4) * T;
      const y = F - 34 - (i % 3) * 20 - abs(sin(t * 5 + i * 1.7)) * 7;
      c.fillStyle = ['#7a5f86', '#8d6f8c', '#6c5a80'][i % 3];
      c.beginPath();
      c.arc(x, y, 13, 0, TAU);
      c.fill();
      c.fill(rr(x - 17, y + 10, 34, 60, 12));
    }
    const c0 = x0 + 15 * T;
    c.fillStyle = '#4a3a54';
    c.fillRect(c0 - 3 * T, F - 700, 6, 400);
    c.fillRect(c0 + 3 * T, F - 700, 6, 400);
    c.fillStyle = '#7d5068';
    c.beginPath();
    c.moveTo(c0 - 7 * T, F - 300);
    c.quadraticCurveTo(c0 - 3 * T, F - 330, c0 - 2 * T, F - 400);
    c.lineTo(c0 + 2 * T, F - 400);
    c.quadraticCurveTo(c0 + 3 * T, F - 330, c0 + 7 * T, F - 300);
    c.fill();
    c.fillStyle = PAL.gold;
    c.fillRect(c0 - 7 * T, F - 302, 14 * T, 7);
    [PAL.red, PAL.paperL, '#2f8f6a', PAL.ink].forEach((q, i) => {
      const x = c0 + (i - 1.5) * 4.2 * T;
      c.fillStyle = q;
      c.fill(rr(x - 7 + sin(t * 1.6 + i) * 4, F - 296, 14, 62, 6));
    });
    c.fillStyle = '#d9b48a';
    c.fill(rr(x0 + 3 * T, F - 9, 24 * T, 12, 6));
    c.fillStyle = PAL.straw;
    for (let q = 0; q < 24; q++) c.fill(rr(x0 + (3 + q) * T + 2, F - 11, 28, 7, 3.5));
  } else if (e.n === 4) {
    for (let i = 0; i < 6; i++) {
      const x = x0 + (i * 6.2 + 1) * T;
      c.fillStyle = ['#b98a86', '#a88aa0', '#c39a80'][i % 3];
      c.fillRect(x, F - 120, 5.4 * T, 120);
      c.fillStyle = '#6d4a56';
      c.fillRect(x, F - 26, 5.4 * T, 26);
      c.fillRect(x + 10, F - 92, 60, 66);
      kawara(c, x - 8, x + 5.4 * T + 8, F - 118);
      // のれんと看板
      const col = i % 2 ? '#2f7f86' : '#b9483f';
      c.fillStyle = col;
      for (let q = 0; q < 4; q++) c.fill(rr(x + 80 + q * 21, F - 92, 19, 34 + sin(t * 2 + q + i) * 2, 2));
      c.fillStyle = PAL.paperL;
      c.fill(rr(x + 88, F - 174, 66, 34, 5));
      text(c, MISE[i], x + 121, F - 157, { size: 20, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
    }
  } else {
    // 大橋の欄干
    c.fillStyle = '#7c86b0';
    c.fillRect(a, F - 26, b - a, 30);
    c.fillStyle = 'rgba(255,240,214,0.5)';
    for (let i = 0; i < 30; i++) c.fillRect(x0 + ((i * 97 + t * 26) % (38 * T)), F - 22 + (i % 4) * 6, 34, 2);
    c.fillStyle = '#c4473c';
    c.fillRect(a, F - 66, b - a, 10);
    c.fillRect(a, F - 38, b - a, 7);
    c.fillStyle = '#e06a56';
    c.fillRect(a, F - 66, b - a, 3);
    for (let i = 0; i < 14; i++) {
      const x = x0 + (i * 3 + 0.5) * T;
      c.fillStyle = '#a83a34';
      c.fillRect(x, F - 82, 16, 86);
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.arc(x + 8, F - 88, 9, 0, TAU);
      c.moveTo(x + 2, F - 94);
      c.lineTo(x + 8, F - 108);
      c.lineTo(x + 14, F - 94);
      c.fill();
    }
  }
  c.restore();
});

// ── 双子の仲直り ──
registerEntLook('rfutago', (c, e, _d, k, layer) => {
  if (layer !== 'front' || !e.st) return;
  const tm = e.tm + k.v.a;
  const F = e.y + T;
  const t = k.time;
  const p = clamp(tm / FUTA.FALL, 0, 1);
  if (tm < FUTA.FALL * 0.5) return;
  const q = clamp((p - 0.5) * 2, 0, 1);
  const after = tm - FUTA.FALL;
  const hug = smooth(clamp((tm - FUTA.SAY[3]) / 16, 0, 1));
  const bump = after > 0 ? abs(sin(after * 0.16)) * 46 * Math.exp(-after * 0.05) : 0;
  for (const s of [-1, 1]) {
    const x = e.x + 16 + s * lerp(48, 13, hug);
    const y = after < 0 ? lerp(F - 700, F - 26, q * q) : F - 26 - bump - (tm > FUTA.SAY[3] ? abs(sin(t * 7)) * 8 : 0);
    c.fillStyle = 'rgba(30,12,36,0.25)';
    c.beginPath();
    c.ellipse(x, F - 1, 22 * q, 5, 0, 0, TAU);
    c.fill();
    c.save();
    c.translate(x, y);
    c.rotate(after < 0 ? t * 9 * s : -s * 0.24 * hug);
    c.scale(2.1, 2.1);
    kome(c, 0, 0, t + s, after < 0 || (after > 0 && after < 24) ? 2 : hug > 0.5 ? 1 : 0);
    c.restore();
  }
  const say = (i: number, x: number, w: string): void => {
    if (tm > FUTA.SAY[i] && tm < FUTA.SAY[i] + (i === 3 ? 90 : 60)) bubble(c, e.x + 16 + x, F - 82, w, { size: 22, k: clamp((tm - FUTA.SAY[i]) / 7, 0, 1) });
  };
  say(0, -90, '「せーの」が、ずれた');
  say(1, 70, 'ずれたの、おまえ');
  say(2, -70, '……ごめん');
  say(3, 0, 'おれも、ごめん!');
  if (hug > 0) glowAt(c, PAL.goldL, e.x + 16, F - 30, 80, 0.4 * hug);
});

// ── 音と粒 ──
const S = registerSfx;
S('robo_kamiyo', (k) => { k.voice({ say: 'oo', dur: 0.6, pitch: [[0, 140], [0.4, 230], [1, 110]], size: 1.7, growl: 0.8, vol: 1.7 }); k.bell({ kind: 'gong', vol: 1 }); k.taiko({ kind: 'oo', rate: 0.5, vol: 1.6 }); }, { gap: 0.3, pri: 3 });
S('robo_kamiseno', (k) => { k.voice({ say: 'eeo', dur: 0.42, pitch: [[0, 560], [0.6, 600], [1, 760]], vol: 1.3, size: 0.85 }); k.voice({ say: 'eeo', dur: 0.42, pitch: [[0, 640], [0.6, 690], [1, 860]], vol: 1.1, size: 0.8, at: 0.05 }); k.creak({ f: 120, to: 200, dur: 0.4, vol: 0.7 }); }, { gap: 0.2, pri: 3 });
S('robo_kamifuri', (k) => { k.noise({ f: [[0, 260], [0.16, 1500]], dur: 0.3, kind: 'bp', q: 0.9, vol: 1.6 }); k.taiko({ kind: 'oo', rate: 0.7, vol: 1.1 }); }, { gap: 0.1, pri: 2 });
S('robo_kamiita', (k) => { k.bell({ kind: 'clank', vol: 1 }); k.voice({ say: 'ia', dur: 0.24, pitch: [[0, 860], [1, 520]], vol: 1.1, size: 0.8 }); k.grains({ kind: 'stone', dur: 0.3, n: 8, vol: 0.7 }); }, { gap: 0.08, pri: 2 });
S('robo_kamitobu', (k) => { k.taiko({ kind: 'oo', rate: 0.45, vol: 2 }); k.noise({ f: [[0, 3000], [0.2, 400], [1, 60]], dur: 1.1, kind: 'lp', vol: 1.8, rev: 0.4 }); k.flute({ kind: 'fue', f: 500, to: 2100, dur: 1.1, vol: 0.9, at: 0.15 }); k.voice({ say: 'aa', dur: 1.1, pitch: [[0, 600], [1, 1100]], vol: 1.2, size: 0.8, at: 0.15 }); }, { gap: 0.5, pri: 3 });
S('robo_hoshi', (k) => { [0, 4, 7, 12, 16].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 5), at: i * 0.05, vol: 0.9, rev: 0.6 })); k.bell({ kind: 'suzu', vol: 0.8 }); }, { gap: 0.5, pri: 3 });
S('robo_kamiwarau', (k) => { [0, 0.13, 0.26, 0.39].forEach((a, i) => k.voice({ say: 'a', dur: 0.1, pitch: 720 - i * 40, vol: 1.2, size: 0.8, at: a })); }, { gap: 0.4, pri: 2 });
S('robo_osareru', (k) => { k.taiko({ kind: 'oo', rate: 0.7, vol: 1.5 }); k.creak({ f: 200, to: 90, dur: 0.4, vol: 1 }); k.noise({ f: [[0, 700], [0.4, 200]], dur: 0.4, kind: 'bp', q: 1, vol: 1 }); }, { gap: 0.1, pri: 2 });
S('robo_funbari', (k) => { k.taiko({ kind: 'oo', rate: 0.8, vol: 1.5 }); k.wood({ kind: 'hyoshi', vol: 1.3 }); k.voice({ say: 'u', dur: 0.24, pitch: [[0, 300], [1, 420]], vol: 1.2 }); }, { gap: 0.1, pri: 3 });
S('robo_rocket', (k) => { k.voice({ say: 'aoa', dur: 0.8, pitch: [[0, 420], [0.4, 760], [1, 700]], vol: 1.5 }); k.taiko({ kind: 'oo', rate: 0.42, vol: 2.2 }); k.noise({ f: [[0, 400], [0.5, 4200]], dur: 0.8, kind: 'bp', q: 0.7, vol: 1.8 }); k.horn({ kind: 'brass', f: 196, dur: 0.8, vol: 1.2 }); k.horn({ kind: 'brass', f: 294, dur: 0.8, vol: 1 }); }, { gap: 0.5, pri: 3 });
const fx = (n: string, f: FxLook): void => registerFxLook('robo_' + n, f);
fx('kamiyo', (f, x, y) => { f.play('robo_kamiyo'); f.emit('smoke', x, y + 60); f.shake(8); });
fx('kamiseno', (f) => f.play('robo_kamiseno'));
fx('zukko', (f, x, y) => { f.play('robo_osareru'); f.play('robo_kamiita'); f.emit('robo_jihibiki', x, y, 110); f.emit('dust', x, y); f.emit('rice', x, y - 40); f.shake(15); });
fx('kamifuri', (f, x, y, a) => { f.play('robo_kamifuri'); if (a === 1) f.emit('robo_jihibiki', x, y + 16, 70); f.shake(5); });
fx('kamiita', (f, x, y, a) => { f.play('robo_kamiita'); f.emit('robo_neji', x, y); f.emit('rice', x, y); f.shake(a > 1 ? 9 : 5); });
fx('yoroi', (f, x, y, a) => { f.play('robo_kaneko'); f.emit('ring', x, y, 100, a); f.emit('sparkle', x, y, 60); });
fx('kamitobu', (f, x, y) => { f.play('robo_kamitobu'); f.emit('boom', x, y, 110); f.emit('rice', x, y); f.emit('confetti', x, y); f.emit('coin', x, y); f.shake(16); kick(-120); });
fx('hoshi', (f, x, y) => { f.play('robo_hoshi'); f.emit('sparkle', x, y, 60); });
fx('kamiwarau', (f) => f.play('robo_kamiwarau'));
fx('osareru', (f, x, y, a) => { f.play('robo_osareru'); f.emit('dust', x, y + 70); f.shake(3 + a * 2); kick(80, -2); });
fx('funbari', (f, x, y) => { f.play('robo_funbari'); f.emit('robo_jihibiki', x, y, 70); f.emit('sparkle', x, y - 60, 50); f.shake(6); kick(140); });
fx('posu2', (f, x, y) => { f.play('robo_posu'); f.emit('smoke', x, y); });
fx('rocket', (f, x, y) => { f.play('robo_rocket'); f.emit('robo_bashi', x, y, 1, 0); f.emit('robo_bashi', x, y, 1, 1); f.shake(14); });
fx('futago', (f, x, y) => { f.play('robo_posu'); f.emit('dust', x, y); f.emit('rice', x, y - 20); f.shake(5); });
fx('nakanaori', (f, x, y) => { f.play('robo_hoshi'); f.emit('confetti', x, y - 40); f.emit('heart', x, y - 40); });
