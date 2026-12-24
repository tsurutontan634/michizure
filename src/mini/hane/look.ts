// 縁日「羽根つき 墨だらけ」の絵。羽根・羽子板・落ちる所の印と、場面ごとの組み立て。
// 顔の墨は face.ts、庭先は yard.ts、筆の場面と写真は scene.ts、音は sound.ts
import { drawFace, lastFace } from '../../art/hero.ts';
import type { HeroAct, HeroMood } from '../../art/hero.ts';
import { PAL, bake, fade, hash, whenLost } from '../../art/ink.ts';
import { hint, panel, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { banner, cue, drawPops, hero, hudScore, hudTime, shade } from '../kit.ts';
import { cut } from '../matsuri.ts';
import { BIG, FAN, FLOOR, LOSE, MARKS, MID, SWEET, TURN, WORN, ballH, ballX, standX } from './core.ts';
import type { Fly, State } from './core.ts';
import { INK, inkFace, toBody, toFace } from './face.ts';
import { drawInk, drawOver, drawPhoto } from './scene.ts';
import { drawFence, drawYard } from './yard.ts';

type C2D = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const sin = Math.sin;
/** 主役の大きさ */
export const SC = 2.9;
const hump = (t: number): number => (t <= 0 || t >= 1 ? 0 : sin(t * Math.PI));

// ───────── 羽子板 ─────────
const boards = new Map<string, HTMLCanvasElement>();
whenLost(() => boards.clear());
const BW = 60;
const BH = 104;
/** 羽子板。持ち手の下が (BW/2, BH-6)。ミチは朱に富士と日の出、ヅレは青緑に波と月 */
function board(who: 0 | 1, px: number): HTMLCanvasElement {
  const key = `${who}|${px}`;
  let g = boards.get(key);
  if (g) return g;
  g = bake(BW, BH, px, (c) => {
    c.translate(BW / 2, BH - 6);
    const body = (k: C2D): void => {
      k.moveTo(-5, 0);
      k.lineTo(5, 0);
      k.lineTo(5.5, -28);
      k.quadraticCurveTo(8, -36, 16, -42);
      k.lineTo(21, -88);
      k.quadraticCurveTo(0, -96, -21, -88);
      k.lineTo(-16, -42);
      k.quadraticCurveTo(-8, -36, -5.5, -28);
      k.closePath();
    };
    cut(c, body, PAL.woodL, { edge: 3.5, dark: PAL.wood, light: '#ffdf9f', k: 7, kl: 3 });
    c.save();
    c.beginPath();
    c.moveTo(-13.4, -45);
    c.lineTo(13.4, -45);
    c.lineTo(17.4, -85);
    c.quadraticCurveTo(0, -91, -17.4, -85);
    c.closePath();
    c.clip();
    c.fillStyle = who ? PAL.zure : PAL.michi;
    c.fillRect(-30, -100, 60, 60);
    if (who) {
      c.fillStyle = PAL.goldL;
      c.beginPath();
      c.arc(5, -75, 7.5, 0, TAU);
      c.fill();
      c.fillStyle = PAL.zure;
      c.beginPath();
      c.arc(1.8, -77, 6.6, 0, TAU);
      c.fill();
      for (let r = 0; r < 3; r++)
        for (let i = -2; i <= 2; i++) {
          const x = i * 11 + (r % 2) * 5.5;
          const y = -58 + r * 6;
          for (const [q, col] of [[7, PAL.paperL], [5.2, PAL.zureD], [3.4, PAL.paperL], [1.8, PAL.zureD]] as const) c.beginPath(), (c.fillStyle = col), c.arc(x, y, q, Math.PI, TAU), c.fill();
        }
    } else {
      c.fillStyle = PAL.goldL;
      c.beginPath();
      c.arc(-6, -76, 7, 0, TAU);
      c.fill();
      c.fillStyle = PAL.indigo;
      c.beginPath();
      c.moveTo(-22, -44);
      c.lineTo(1, -73);
      c.lineTo(8, -73);
      c.lineTo(28, -44);
      c.fill();
      c.fillStyle = PAL.paperL;
      c.beginPath();
      c.moveTo(1, -73);
      c.lineTo(8, -73);
      c.lineTo(13.4, -65);
      c.lineTo(9, -67);
      c.lineTo(6, -62);
      c.lineTo(2, -67);
      c.lineTo(-3, -63);
      c.lineTo(-4.5, -66);
      c.fill();
    }
    c.fillStyle = fade(PAL.ink, 0.18);
    c.beginPath();
    c.moveTo(13.4, -45);
    c.lineTo(17.4, -90);
    c.lineTo(11, -90);
    c.lineTo(8, -45);
    c.fill();
    c.restore();
    // 持ち手のひもと、鈴
    c.fillStyle = who ? PAL.zureD : PAL.red;
    for (let i = 0; i < 5; i++) c.fillRect(-5.6, -26 + i * 5, 11.2, 3.2);
    c.fillStyle = PAL.goldL;
    c.beginPath();
    c.arc(-7, -30, 3.4, 0, TAU);
    c.arc(7, -30, 3.4, 0, TAU);
    c.fill();
  });
  boards.set(key, g);
  return g;
}
/** 体の座標(1倍)で、手 (hx,hy) から板をのばす。ang は前へ倒す角度 */
export function racket(v: View, who: 0 | 1, hx: number, hy: number, ang: number): void {
  const c = v.c;
  c.save();
  c.translate(hx, hy);
  c.rotate(ang);
  const k = 0.35;
  c.drawImage(board(who, Math.max(1, v.px) * 2), (-BW / 2) * k, (-BH + 6 + 10) * k, BW * k, BH * k);
  c.restore();
  const col = who ? PAL.zure : PAL.michi;
  c.fillStyle = who ? PAL.zureD : PAL.michiD;
  c.beginPath();
  c.arc(hx, hy, 3.5, 0, TAU);
  c.fill();
  c.fillStyle = col;
  c.beginPath();
  c.arc(hx - 0.4, hy - 0.5, 2.9, 0, TAU);
  c.fill();
}
/** うちわ。手もとが原点、上へのびる */
export function uchiwa(c: C2D, z: number, who: number): void {
  c.save();
  c.scale(z, z);
  cut(c, (k) => k.roundRect(-1.6, -12, 3.2, 14, 1.4), PAL.strawL, { edge: 1.2, dark: PAL.strawD, k: 1.6 });
  cut(c, (k) => k.ellipse(0, -21, 12.5, 11.5, 0, 0, TAU), who ? PAL.zureL : PAL.michiL, { edge: 1.6, dark: who ? PAL.zure : PAL.michi, k: 4 });
  c.strokeStyle = fade(PAL.paperL, 0.7);
  c.lineWidth = 0.7;
  c.beginPath();
  for (let i = -4; i <= 4; i++) c.moveTo(0, -10.5), c.lineTo(i * 2.9, -31 + Math.abs(i) * 1.6);
  c.stroke();
  c.fillStyle = PAL.paperL;
  c.beginPath();
  c.arc(0, -22, 5, 0, TAU);
  c.fill();
  text(c, '風', 0, -21.6, { size: 7.4, font: 'head', align: 'center', base: 'middle', color: who ? PAL.zureX : PAL.michiX });
  c.restore();
}

// ───────── 羽根 ─────────
const FEATHER = ['#ff6b81', '#ffd35c', '#fff6e2', '#6fd6c5', '#ff9f5a'];
/** 羽根。黒い玉が進む向き(rot)の先。n が多いほど、羽が抜けてぼろぼろ */
export function shuttle(c: C2D, x: number, y: number, rot: number, n: number, z = 1, flap = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(z, z);
  const lost = n >= WORN + 8 ? 3 : n >= WORN + 3 ? 2 : n >= WORN ? 1 : 0;
  for (const pass of [0, 1])
    for (let i = 0; i < 5; i++) {
      if ((lost > 0 && i === 3) || (lost > 1 && i === 0) || (lost > 2 && i === 2)) continue;
      const a = (i - 2) * (0.34 + flap * 0.1);
      c.save();
      c.rotate(a);
      c.beginPath();
      c.moveTo(-3, 0);
      c.quadraticCurveTo(-16, -8.5, -32 + Math.abs(i - 2) * 2, -3);
      c.quadraticCurveTo(-29, 3, -31 + Math.abs(i - 2) * 2, 5);
      c.quadraticCurveTo(-16, 7, -3, 0);
      if (!pass) {
        c.lineJoin = 'round';
        c.lineWidth = 4.4;
        c.strokeStyle = PAL.paperL;
        c.stroke();
      } else {
        c.fillStyle = FEATHER[i];
        c.fill();
        c.strokeStyle = fade(PAL.ink, 0.3);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-6, 0);
        c.lineTo(-27, 0);
        c.stroke();
      }
      c.restore();
    }
  c.fillStyle = PAL.paperL;
  c.beginPath();
  c.arc(3, 0, 10, 0, TAU);
  c.fill();
  c.fillStyle = INK;
  c.beginPath();
  c.arc(3, 0, 7.6, 0, TAU);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.beginPath();
  c.arc(1, -2.6, 2.2, 0, TAU);
  c.fill();
  c.restore();
}
const TRAIL = ['#fff6e2', '#bfeaff', '#ff9a5c'];
/** 尾。球の種類で色が変わる(ふつう=白、高い=水色、低い=橙) */
function trail(c: C2D, b: Fly, t: number): void {
  const n = b.kind === 2 ? 13 : 9;
  const up: number[] = [];
  const dn: number[] = [];
  for (let i = 0; i <= n; i++) {
    const q = Math.max(0, t - i * 0.9);
    const x = ballX(b, q);
    const y = FLOOR - ballH(b, q);
    const dx = ballX(b, q + 0.6) - x;
    const dy = FLOOR - ballH(b, q + 0.6) - y;
    const l = Math.hypot(dx, dy) || 1;
    const w = (b.kind === 2 ? 11 : 8) * (1 - i / n);
    up.push(x - (dy / l) * w, y + (dx / l) * w);
    dn.push(x + (dy / l) * w, y - (dx / l) * w);
  }
  c.fillStyle = fade(TRAIL[b.kind], b.kind === 2 ? 0.55 : 0.36);
  c.beginPath();
  for (let i = 0; i < up.length; i += 2) i ? c.lineTo(up[i], up[i + 1]) : c.moveTo(up[i], up[i + 1]);
  for (let i = dn.length - 2; i >= 0; i -= 2) c.lineTo(dn[i], dn[i + 1]);
  c.fill();
}
/** 落ちる所の印。足もとの輪に入って、縮む輪が玉に重なったときが打ちごろ */
function mark(v: View, b: Fly, t: number, soft: boolean): void {
  const c = v.c;
  const x = standX(b);
  const mine = v.me < 0 || v.me === b.to;
  const col = b.to ? PAL.zureL : PAL.michiL;
  const born = smooth(clamp(t / 7, 0, 1));
  const left = b.T - t;
  c.save();
  c.globalAlpha = (mine ? 1 : 0.55) * born;
  c.translate(x, FLOOR + 6);
  c.lineWidth = 7;
  c.strokeStyle = fade(PAL.ink, 0.3);
  c.beginPath();
  c.ellipse(0, 0, 40, 12, 0, 0, TAU);
  c.stroke();
  c.lineWidth = 4;
  c.strokeStyle = PAL.paperL;
  c.stroke();
  c.fillStyle = fade(col, 0.55);
  c.fill();
  // 足あと
  c.fillStyle = fade(PAL.paperL, 0.9);
  for (const d of [-12, 12]) {
    c.beginPath();
    c.ellipse(d, 0, 8, 3.6, 0, 0, TAU);
    c.fill();
  }
  c.restore();
  if (left < -b.G) return;
  // 打ちごろの場所の輪
  const y = FLOOR - SWEET;
  const near = clamp(1 - Math.abs(left) / 34, 0, 1);
  c.save();
  c.translate(b.xs, y);
  c.globalAlpha = (mine ? 0.95 : 0.4) * born * (left < -4 ? Math.max(0, 1 + (left + 4) / 8) : 1);
  c.lineWidth = 3;
  c.strokeStyle = PAL.paperL;
  c.setLineDash([7, 5]);
  c.beginPath();
  c.arc(0, 0, 21, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  if (left < 44 && left > -5) {
    c.lineWidth = 3 + near * 2.5;
    c.strokeStyle = near > 0.85 ? PAL.goldL : col;
    c.beginPath();
    c.arc(0, 0, 21 + Math.max(0, left) * (soft ? 1.5 : 1.8), 0, TAU);
    c.stroke();
  }
  c.restore();
}

// ───────── 主役 ─────────
/** 2人を描く。x は補間ずみ、f は出来事からの細かい時間 */
function player(v: View, s: State, prev: State, i: 0 | 1, bx: number, bh: number): void {
  const c = v.c;
  const p = s.p[i];
  const q = prev.p[i];
  const x = lerp(q.x, p.x, v.a);
  const sw = p.sw < q.sw ? p.sw : lerp(q.sw, p.sw, v.a);
  const hop = lerp(q.hop, p.hop, v.a);
  const face = i ? -1 : 1;
  const b = s.fl;
  const mine = s.ph === 'rally' && b.to === i;
  const wait = b.T - b.t;
  const whiff = p.lock + p.sw >= 20 && p.sw < 22 && p.lock > 0;
  let act: HeroAct = Math.abs(p.vx) > 0.7 ? 'run' : 'idle';
  let mood: HeroMood = 'normal';
  let t = v.time;
  let ang = 0.55 + sin(v.time * 3 + i) * 0.05;
  let body = 0;
  let squash = 0;
  let touch = 0;
  if (hop > 1) act = 'jump';
  if (sw < 20) {
    // 打った瞬間の3フレームは、板が羽根に届いたまま止まる
    const k = clamp((sw - 3) / 7, 0, 1);
    act = 'throw';
    t = 0.03 + (Math.max(0, sw - 3) / 60) * 1.15;
    const gone = b.to !== i && b.t < 9 && s.ph === 'rally';
    const low = gone && b.kind === 2;
    const high = gone && b.kind === 1;
    ang = high ? -0.7 : low ? 2.5 : 1.7;
    touch = 1 - smooth(k);
    if (!gone) (ang = lerp(0.5, ang, smooth(k))), (touch = 0);
    if (sw > 11) ang = lerp(ang, 0.55, smooth((sw - 11) / 9));
    body = hump(sw / 14) * (low ? 0.2 : high ? -0.12 : 0.1) * face;
    squash = gone ? 0.25 * (1 - k) : 0;
    if (whiff) {
      mood = 'scared';
      body = hump(sw / 22) * 0.34 * face;
      if (sw > 8) act = 'panic';
    }
  } else if (mine && wait < 24 && act !== 'jump') {
    act = Math.abs(p.vx) > 2 ? 'run' : 'throw';
    t = act === 'throw' ? 0 : v.time;
    ang = lerp(0.55, -0.75, smooth(clamp((24 - wait) / 12, 0, 1)));
    mood = 'angry';
  }
  if (s.ph === 'fall' && s.t > 10 && s.m !== 0) {
    if (s.lose === i) (act = s.t < 34 ? 'panic' : 'sad'), (mood = 'scared'), (t = (s.t - 10) / 60), (body = 0);
    else if (s.m === 1) (act = 'cheer'), (mood = 'happy');
  }
  const fan = p.fan ? lerp(q.fan || p.fan, p.fan, v.a) : 0;
  if (fan) act = 'throw', (t = fan < FAN.wait ? 0 : (fan - FAN.wait) / 60 + 0.03), (mood = 'smug');
  const y = FLOOR - hop;
  shade(c, x, FLOOR + 5, 40 * (1 - hop / 160));
  const eye = bx - x;
  const ey = FLOOR - bh - (y - 60);
  const l = Math.hypot(eye, ey) || 1;
  hero(v, i, x, y, { scale: SC, act, mood, t, angle: body, squash, vx: act === 'run' ? p.vx * 0.7 : 0, vy: act === 'jump' ? -1 : 0, look: [(eye / l) * face, ey / l] });
  const H = lastFace().hands;
  if (p.marks.length) {
    c.save();
    toFace(c, x, y, face, SC, body);
    inkFace(c, p.marks, face);
    c.restore();
  }
  c.save();
  toBody(c, x, y, face, SC, body);
  // 手前の手に板、奥の手にうちわ
  const [hx, hy] = H[1];
  if (touch) ang = lerp(ang, aim(((b.x0 - x) * face) / SC - hx, (y - FLOOR + b.h0) / SC + hy), touch);
  if (sw < 9 && b.to !== i && s.ph === 'rally' && b.t < 10) smear(c, hx, hy, ang, sw, b.kind);
  if (fan) {
    c.save();
    c.translate(H[0][0] + 6, H[0][1]);
    c.rotate(fan < FAN.wait ? -0.9 * smooth(fan / FAN.wait) : -0.9 + 2.3 * smooth((fan - FAN.wait) / 6) + sin(fan * 0.8) * 0.12);
    uchiwa(c, 0.95, i);
    c.restore();
  }
  racket(v, i, hx, hy, ang);
  c.restore();
}
/** 手から羽根の場所(体の座標での差)へ向く、板の角度 */
const aim = (dx: number, up: number): number => clamp(Math.atan2(dx, Math.max(3, up)), -0.6, 1.5);
/** 板を振った跡。三日月 */
function smear(c: C2D, hx: number, hy: number, ang: number, sw: number, kind: number): void {
  const k = 1 - sw / 9;
  const back = (kind === 1 ? 1.9 : -1.5) * k;
  c.save();
  c.translate(hx, hy);
  c.fillStyle = fade(TRAIL[kind], 0.55 * k);
  c.beginPath();
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = ang + (back * i) / n;
    c.lineTo(sin(a) * 31, -Math.cos(a) * 31);
  }
  for (let i = n; i >= 0; i--) {
    const a = ang + (back * i) / n;
    const r = 14 + (17 * i) / n;
    c.lineTo(sin(a) * r, -Math.cos(a) * r);
  }
  c.fill();
  c.restore();
}

// ───────── 表示 ─────────
/** 墨の付いた数。5つの白い紙に、墨が落ちていく */
function hudInk(v: View, s: State, i: 0 | 1): void {
  const c = v.c;
  const w = 214;
  const x = i ? 960 - 16 - w : 16;
  const p = s.p[i];
  panel(c, x, 14, w, 56, { kind: 'dark', r: 14 });
  const fx = i ? x + w - 29 : x + 29;
  drawFace(c, i, fx, 42, 19, p.ink >= LOSE - 1 ? 'scared' : 'normal');
  for (let j = 0; j < LOSE; j++) {
    const k = i ? LOSE - 1 - j : j;
    const cx = (i ? x + 8 : x + 54) + 14 + j * 27;
    const on = k < p.ink;
    c.fillStyle = on ? PAL.paperL : fade(PAL.paperL, 0.22);
    c.beginPath();
    c.arc(cx, 42, on ? 12.5 : 10.5, 0, TAU);
    c.fill();
    if (!on) continue;
    c.fillStyle = INK;
    c.beginPath();
    c.arc(cx, 42, 6.6, 0, TAU);
    for (let a = 0; a < 5; a++) {
      const g = a * 1.26 + hash(k, i + 3) * 3;
      const r = 6.4 + hash(k * 7 + a, i) * 2.4;
      const z = 1.5 + hash(k * 5 + a, i + 1) * 1.6;
      c.moveTo(cx + Math.cos(g) * r + z, 42 + sin(g) * r);
      c.arc(cx + Math.cos(g) * r, 42 + sin(g) * r, z, 0, TAU);
    }
    c.fill();
  }
  // うちわが残っているか
  if (s.m === 1 && (s.ph === 'serve' || s.ph === 'rally' || s.ph === 'fall')) {
    c.save();
    c.globalAlpha = p.used ? 0.28 : 1;
    c.translate(i ? x - 22 : x + w + 22, 58);
    c.rotate(i ? -0.2 : 0.2);
    uchiwa(c, 1.05, i);
    c.restore();
    if ((v.me < 0 || v.me === i) && !p.used) hint(c, [[keyOf('C', i), '']], i ? x - 50 : x + w + 38, 44, { size: 20, align: i ? 'right' : 'left' });
  }
}
/** 続いた回数。10回で、筆が大きくなる */
function hudRally(v: View, s: State): void {
  if (s.m !== 1 || (s.ph !== 'rally' && s.ph !== 'fall' && s.ph !== 'serve')) return;
  const c = v.c;
  const big = s.n >= BIG;
  if (s.last) text(c, 'これが最後の1点', MID, 92, { size: 17, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 4 });
  if (!s.n) return;
  const z = 1 + 0.18 * clamp(1 - s.fl.t / 9, 0, 1);
  c.save();
  c.translate(MID, 40);
  c.scale(z, z);
  text(c, `${s.n}`, 0, 0, { size: 36, font: 'head', align: 'center', base: 'middle', color: big ? PAL.goldL : PAL.paperL, stroke: PAL.ink, strokeW: 6 });
  c.restore();
  text(c, big ? '落とすと大筆!' : '回', MID, 70, { size: big ? 15 : 13, font: 'head', align: 'center', base: 'middle', color: big ? PAL.goldL : PAL.paperL, stroke: PAL.ink, strokeW: 4 });
}
/** 手引き。足ならしの間は、次にすることを1つだけ。本番は球の打ち分け */
function coach(v: View, s: State, i: 0 | 1): void {
  if (v.me >= 0 && v.me !== i) return;
  const p = s.p[i];
  const b = s.fl;
  if (s.ph === 'serve') {
    if (s.server === i && s.t > 14) cue(v, i, '打つ!', p.x - (i ? 20 : 6), FLOOR - 172, 'A');
    return;
  }
  if (s.ph !== 'rally' || b.to !== i) return;
  if (s.m !== 0) return;
  // 羽根と輪を隠さないよう、足もとに出す
  const d = standX(b) - p.x;
  const left = b.T - b.t;
  if (Math.abs(d) > 30) cue(v, i, 'ここへ', p.x - 12, 506, d > 0 ? '→' : '←');
  else if (left < 40) cue(v, i, left < 13 ? '打て!' : '輪が重なったら', p.x - (left < 13 ? 12 : 60), 506, 'A', left < 13);
}
function help(v: View, s: State): void {
  if (v.demo || s.m !== 1 || s.el > 900 || (s.ph !== 'serve' && s.ph !== 'rally' && s.ph !== 'fall')) return;
  for (const i of [0, 1] as const) {
    if (v.me >= 0 && v.me !== i) continue;
    const a = clamp(s.el / 20, 0, 1) * clamp((900 - s.el) / 40, 0, 1);
    hint(v.c, [[[keyOf('↑', i), keyOf('A', i)], '高い球'], [[keyOf('↓', i), keyOf('A', i)], '速い球'], [keyOf('C', i), 'うちわで押し戻す']], i ? 940 : 20, 516, { size: 22, align: i ? 'right' : 'left', color: PAL.paperL, stroke: PAL.ink, alpha: a });
  }
}

// ───────── 場面 ─────────
/** 庭先の、いつもの場面 */
export function court(v: View, s: State, prev: State): void {
  const c = v.c;
  const b = s.fl;
  const same = prev.fl.id === b.id;
  const t = same ? lerp(prev.fl.t, b.t, v.a) : b.t;
  drawYard(v);
  drawFence(c);
  const live = s.ph === 'rally' || s.ph === 'fall';
  const sv = s.p[s.server];
  const f = s.server ? -1 : 1;
  const bx = live ? ballX(b, t) : sv.x + f * 30;
  const bh = live ? ballH(b, t) : 104 + 20 * hump((s.t % 46) / 46);
  if (s.ph === 'rally') mark(v, b, t, s.m === 0);
  if (live) shade(c, bx, FLOOR + 8, 11 + 9 * clamp(1 - bh / 300, 0, 1), 0.42);
  v.parts.draw(c, 'back');
  const far: 0 | 1 = s.ph === 'rally' ? ((1 - b.to) as 0 | 1) : 0;
  player(v, s, prev, far, bx, bh);
  player(v, s, prev, (1 - far) as 0 | 1, bx, bh);
  if (s.ph === 'rally') {
    trail(c, b, t);
    const dx = ballX(b, t + 1) - bx;
    const dy = bh - ballH(b, t + 1);
    shuttle(c, bx, FLOOR - bh, Math.atan2(dy, dx), s.m === 2 ? s.cnt : s.n, 0.92, sin(t * 0.7));
  } else if (s.ph === 'fall') {
    const k = s.t + v.a;
    const h = 16 * hump(k / 14) + 5;
    shuttle(c, b.x1 + (b.to ? 1 : -1) * Math.min(k, 14) * 0.8, FLOOR + 4 - h, (b.to ? 1 : -1) * 0.2 + Math.PI / 2 + smooth(k / 14) * 1.2 * (b.to ? 1 : -1), s.m === 2 ? s.cnt : s.n, 0.92);
  } else if (s.ph === 'serve') shuttle(c, bx, FLOOR - bh, Math.PI / 2, 0, 0.92, sin(v.time * 9) * 0.6);
  v.parts.draw(c, 'front');
}
export function draw(v: View, s: State, prev: State): void {
  if (prev.ph !== s.ph && s.ph !== 'rally') prev = s;
  if (s.ph === 'end') {
    drawPhoto(v, s);
    drawPops(v);
    return;
  }
  if (s.ph === 'over') {
    drawOver(v, s);
    hudInk(v, s, 0);
    hudInk(v, s, 1);
    drawPops(v);
    return;
  }
  court(v, s, prev);
  if (s.ph === 'pick' || s.ph === 'brush') drawInk(v, s);
  if (s.m === 2) {
    hudScore(v, s.cnt, MARKS, { unit: '回' });
    hudTime(v, s.left);
  } else {
    hudInk(v, s, 0);
    hudInk(v, s, 1);
    hudRally(v, s);
  }
  if (s.m === 0) {
    text(v.c, '足ならし', MID, 42, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 5 });
    text(v.c, 'まだ墨はなし', MID, 68, { size: 14, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 4 });
  }
  coach(v, s, 0);
  coach(v, s, 1);
  help(v, s);
  if (s.ph === 'turn') banner(v, '仲直りラリー', s.t - 6, TURN - 12, { sub: '今度は味方。続けたぶんだけ、2人のメダル', color: PAL.gold, y: 190 });
  drawPops(v);
}
