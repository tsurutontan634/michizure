// 8章 化け猫ビリの絵。白い大猫。足の先としっぽの先は墨だらけ。体のふちは全部、怨の赤紫(触ると危ない)。金の肉球だけが「返してよい手」
import { PAL, fade, pen } from '../../art/ink.ts';
import { ON, TAU, circle, clamp, evilEye, flat, glowAt, inner, lookAt, outBack, poly, put, putAt, rr, sin, smooth, spr } from '../../art/props/kit.ts';
import type { PropCtx } from '../../art/props/kit.ts';
import { panel, text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { TM } from '../ents/portal-boss.ts';
import type { Paw } from '../ents/portal-boss.ts';
import { KAMI, KANA, posOf, viewBox } from './portal-ents.ts';
import type { C2D } from './portal-ents.ts';

const COL = [PAL.michi, PAL.zure] as const;
/** 猫の毛の色(障子紙の白とは分ける)と、その影 */
const KE = '#e9dfd6';
const KE_D = '#c3b4b4';
const RIM = { edge: 3, edgeCol: ON.r, shadow: 0.2 };
const px = (e: Ent, k: LookCtx, col: number): number => k.lv.secs[e.sec].x + col * T;
const py = (e: Ent, k: LookCtx, row: number): number => k.lv.secs[e.sec].y + row * T;

/** 8-5⑤: 次にすることが変わったときだけ出す一言 */
function serifu(c: C2D, e: Ent, k: LookCtx): void {
  const q = k.s.e.find((n) => n.t === 'po_nyan' && !n.gone);
  let line = '';
  if (e.st === 'end') {
    if (e.tm > 90 && k.s.h.every((h) => h.x < px(e, k, 11))) line = '今度は2人で回って、左の壁から飛び出せ!';
  } else if (q?.st === 1) line = '目を回した! 扉を開けて、左の壁へ撃て!';
  if (!line || k.s.dead) return;
  panel(c, 480 - 190, 480, 380, 38, { kind: 'paper', r: 12 });
  text(c, line, 480, 499, { size: 18, align: 'center', base: 'middle', color: PAL.ink });
}
/** 猫の顔。原点が顔の中心、耳を入れて高さ約170 */
const head = () => spr('pbhead', -92, -100, 92, 74, (q) => {
  for (const s of [-1, 1]) flat(poly(s * 76, -10, s * 74, -92, s * 24, -56), KE);
  flat(circle(0, 0, 80, 64), KE);
  if (pen.edge > 0) return;
  for (const s of [-1, 1]) inner(poly(s * 66, -34, s * 66, -76, s * 38, -52), ON.p);
  inner(circle(0, 30, 38, 24), '#f7f0ea');
  q.fillStyle = ON.r;
  q.beginPath();
  q.moveTo(-7, 14); q.lineTo(7, 14); q.lineTo(0, 22);
  q.fill();
  q.strokeStyle = ON.x;
  q.lineWidth = 2.6;
  q.beginPath();
  q.moveTo(0, 22); q.quadraticCurveTo(-8, 36, -20, 28);
  q.moveTo(0, 22); q.quadraticCurveTo(8, 36, 20, 28);
  for (const s of [-1, 1]) for (const n of [0, 1]) { q.moveTo(s * 34, 22 + n * 9); q.lineTo(s * 74, 16 + n * 15); }
  q.stroke();
  q.fillStyle = ON.d;
  for (const x of [-20, 0, 20]) q.fillRect(x - 3, -62, 6, 22 - Math.abs(x) * 0.3);
}, RIM);
function face(c: C2D, k: LookCtx, x: number, y: number, z: number, mood: 'n' | 'x' | 'guru', rot = 0): void {
  putAt(c, head(), x, y, rot, z);
  for (const s of [-1, 1]) {
    const ex = x + s * 32 * z;
    const ey = y - 12 * z;
    if (mood === 'n') evilEye(c, ex, ey, 17 * z, lookAt(k as unknown as PropCtx, x, y), 1, 0, s * 0.3);
    else {
      c.strokeStyle = ON.x;
      c.lineWidth = 5 * z;
      c.lineCap = 'round';
      c.beginPath();
      if (mood === 'x') {
        c.moveTo(ex - s * 12 * z, ey - 10 * z);
        c.lineTo(ex + s * 8 * z, ey);
        c.lineTo(ex - s * 12 * z, ey + 10 * z);
      } else for (let n = 0; n < 22; n++) c.lineTo(ex + Math.cos(n * 0.6 + k.time * 9) * n * 0.8 * z, ey + sin(n * 0.6 + k.time * 9) * n * 0.8 * z);
      c.stroke();
    }
  }
}
/** 前足。(0,0) が足先の下。上へ len のびる */
function arm(c: C2D, x: number, y: number, len: number, gold: number, rot = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  for (const [w, col] of [[30, ON.r], [27, KE]] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-w + 4, -len);
    c.lineTo(w - 4, -len);
    c.lineTo(w - 6, -34);
    c.lineTo(-w + 6, -34);
    c.fill();
  }
  c.fillStyle = KE_D;
  for (let a = 70; a < len; a += 44) c.fillRect(-23, -a - 10, 30, 7);
  putAt(c, spr(`pbpaw${gold}`, -36, -48, 36, 6, (q) => {
    flat(rr(-30, -42, 60, 42, 19), ON.d);
    if (pen.edge > 0) return;
    const p = gold ? '#ffd257' : ON.b;
    inner(circle(0, -15, 13, 10), p);
    for (const a of [-19, -7, 7, 19]) inner(circle(a, -31 + Math.abs(a) * 0.25, 5.4), p);
    if (gold) { q.strokeStyle = '#fff3b8'; q.lineWidth = 2; q.beginPath(); q.arc(0, -15, 9, 3.6, 5); q.stroke(); }
  }, gold ? { ...RIM, edgeCol: '#ffd257' } : RIM), 0, 0, 0);
  c.restore();
}
/** これから落ちてくる所。q=濃さ who=狙っている人の色 */
function kage(c: C2D, k: LookCtx, x: number, y: number, r: number, q: number, who: number, stop: boolean): void {
  c.save();
  c.fillStyle = fade('#130819', 0.25 + q * 0.6);
  c.beginPath();
  c.ellipse(x, y - 2, r * (0.7 + q * 0.3), 8, 0, 0, TAU);
  c.fill();
  c.lineWidth = stop ? 4 : 2.6;
  c.strokeStyle = COL[who];
  if (!stop) { c.setLineDash([8, 7]); c.lineDashOffset = -k.time * 50; }
  c.stroke();
  if (stop) {
    c.setLineDash([]);
    c.globalAlpha = 0.16 + 0.1 * sin(k.time * 40);
    c.fillStyle = ON.r;
    c.fillRect(x - r, y - 600, r * 2, 598);
  }
  c.restore();
}

registerEntLook('po_biri', (c, e, d, k, layer) => {
  const live = k.s.sec === e.sec;
  if (layer === 'hud') {
    if (!live || e.st === 'wait' && !e.n && e.tm < 5) return;
    // 体力は肉球の数。天井の障子と鐘を隠さないように、左下の床の下に出す
    const w = 150 + e.max * 34;
    const x0 = 18;
    c.save();
    c.translate(0, 446);
    c.fillStyle = fade('#241d2c', 0.82);
    c.fill(rr(x0, 44, w, 34, 8));
    text(c, '化け猫ビリ', x0 + 14, 68, { size: 19, color: KAMI, font: 'head' });
    for (let i = 0; i < e.max; i++) {
      const x = x0 + 142 + i * 34;
      const on = i < e.hp;
      const z = i === e.hp && e.hurt > 0 ? 1 + e.hurt / 40 : 1;
      c.fillStyle = on ? '#ffd257' : fade(KAMI, 0.25);
      c.beginPath();
      c.ellipse(x, 65, 7.5 * z, 5.6 * z, 0, 0, TAU);
      for (const a of [-8, -2.8, 2.8, 8]) { c.moveTo(x + a * z + 3, 56 + Math.abs(a) * 0.3); c.arc(x + a * z, 56 + Math.abs(a) * 0.3, 2.7 * z, 0, TAU); }
      c.fill();
    }
    c.restore();
    if (d.mode === 'liquid') serifu(c, e, k);
    return;
  }
  if (!live) return;
  const fy = py(e, k, d.floor);
  const ty = py(e, k, d.top);
  const wx = px(e, k, d.wins?.[e.win] ?? 15);
  if (layer === 'back' && (d.mode ?? 'hand') !== 'head' && d.mode !== 'liquid') {
    // 窓の顔。耳がのぞき、破って出てくる
    if (e.st === 'ear') {
      // 窓の下のふちから、耳とおでこだけ
      c.save();
      c.beginPath();
      c.rect(wx - T * 2.4, ty + T * 2.4, T * 4.8, T * 4.6 - 12);
      c.clip();
      face(c, k, wx + sin(k.time * 7) * 3, ty + T * 7 + 78 - 66 * smooth(e.tm / 40), 0.95, 'n');
      c.restore();
    } else if (e.st === 'paw' || e.st === 'rest' || e.st === 'end') {
      const q = e.st === 'paw' ? outBack(e.tm / 16) : e.st === 'rest' ? 1 - smooth(e.tm / 24) : 1;
      if (q > 0.02) face(c, k, wx + (e.hurt > 0 ? sin(k.time * 60) * 6 : 0), ty + T * 3.4, 0.95 * q, e.hurt > 0 || e.st === 'end' ? 'x' : 'n');
    }
  }
  if (layer !== 'front') return;
  if (e.tail) {
    const q = e.tail;
    const wait = q.t <= TM.tail;
    if (wait) {
      c.fillStyle = fade(ON.r, 0.2 + 0.14 * sin(k.time * 30));
      c.fillRect(px(e, k, d.x0 ?? 1), fy - T * 0.9, ((d.x1 ?? 29) - (d.x0 ?? 1)) * T, T * 0.9);
    }
    const x = q.x + (wait ? q.dir * (T * 1.6) * smooth(q.t / 20) : 0);
    for (const [w, col] of [[34, ON.r], [28, KE]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x - q.dir * 420, fy - 30 + sin(k.time * 9) * 8);
      c.quadraticCurveTo(x - q.dir * 160, fy - 26 - sin(k.time * 9) * 8, x, fy - 17);
      c.stroke();
    }
  }
  for (const w of e.wave ?? []) {
    c.fillStyle = '#cfc8ba';
    c.beginPath();
    c.moveTo(w.x - 24, fy);
    c.quadraticCurveTo(w.x + Math.sign(w.v) * 4, fy - 46, w.x + Math.sign(w.v) * 20, fy - 22);
    c.lineTo(w.x + 24, fy);
    c.fill();
    c.strokeStyle = ON.r;
    c.lineWidth = 2.5;
    c.stroke();
  }
  for (const p of (e.paw ?? []) as Paw[]) {
    if (p.st === 1 || p.st === 2) {
      const q = p.st === 1 ? (p.t / TM.chase) * 0.6 : 0.6 + 0.4 * clamp(p.t / TM.lock, 0, 1);
      kage(c, k, p.x, fy, T * 0.95, q, p.who, p.st === 2);
      // 天井から足先だけのぞく
      arm(c, p.x, ty + 30 * q + 10, 60, p.gold);
    } else if (p.st >= 3 && p.st <= 5) {
      const q = p.st === 3 ? (p.t / TM.hit) ** 2 : p.st === 4 ? 1 : 1 - smooth(p.t / TM.pull);
      const y = ty + (fy - ty) * q;
      arm(c, p.x, p.out && p.st === 4 ? fy + 26 : y, Math.max(40, y - ty + 40), p.gold);
      if (p.out && p.st !== 3) {
        const o = p.out;
        const r = o.k === 'c' ? 0 : o.k === 'f' ? Math.PI : o.k === 'l' ? Math.PI / 2 : -Math.PI / 2;
        const L = T * 3 * (p.st === 4 ? outBack(p.t / 8) : 1 - smooth(p.t / TM.pull));
        const nx = o.k === 'l' ? -1 : o.k === 'r' ? 1 : 0;
        const ny = o.k === 'c' ? 1 : o.k === 'f' ? -1 : 0;
        if (L > 8) {
          c.save();
          c.beginPath();
          c.rect(o.x - (o.k === 'r' ? 0 : 400), o.y - (o.k === 'c' ? 0 : 400), o.k === 'l' || o.k === 'r' ? 400 : 800, o.k === 'c' || o.k === 'f' ? 400 : 800);
          c.clip();
          arm(c, o.x + nx * L, o.y + ny * L, L + 10, p.gold, r);
          c.restore();
        }
      }
    }
  }
  if (e.st === 'chase' || e.st === 'lock') kage(c, k, e.hx, fy, T * 1.5, e.st === 'chase' ? (e.tm / TM.chase) * 0.6 : 1, e.tgt, e.st === 'lock');
  if (e.st === 'dive') {
    // 天井から頭まで、のびた胴
    const y = ty + (fy - ty - 40) * Math.min(1, e.tm / 14) ** 2;
    for (const [w, col] of [[41, ON.r], [38, KE]] as const) {
      c.fillStyle = col;
      c.fillRect(e.hx - w, ty, w * 2, Math.max(0, y - ty));
    }
    c.fillStyle = KE_D;
    for (let a = y - 80; a > ty + 8; a -= 52) c.fillRect(e.hx - 32, a, 42, 8);
  }
  if (e.st === 'dive') face(c, k, e.hx, ty + (fy - ty - 40) * Math.min(1, e.tm / 14) ** 2, 0.7, 'n', Math.PI * 0);
  if (e.st === 'back' && !e.out) face(c, k, e.hx, ty + (fy - ty - 40) * (1 - smooth(e.tm / 60)), 0.7, e.hurt > 0 ? 'x' : 'n');
  if (e.st === 'stuck') {
    // 尻としっぽだけが床の穴から出て、ばたつく
    const w = sin(k.time * 28) * 7;
    for (const s of [-1, 1]) arm(c, e.hx + s * 30, fy - 70 + (s > 0 ? w : -w), 40, 0, Math.PI + s * 0.35);
    c.fillStyle = KE;
    c.strokeStyle = ON.r;
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(e.hx, fy - 6, 46, 40, 0, Math.PI, TAU);
    c.fill();
    c.stroke();
    if (e.out) {
      const o = e.out;
      const n = o.k === 'c' ? [0, 1] : o.k === 'f' ? [0, -1] : o.k === 'l' ? [-1, 0] : [1, 0];
      const q = outBack(e.tm / 10);
      face(c, k, o.x + n[0] * 46 * q, o.y + n[1] * 46 * q, 0.7, e.hurt > 0 ? 'x' : 'n');
    }
  }
});
registerEntLook('po_kane', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y;
  if (e.st) return;
  glowAt(c, '#ffd257', x, y + e.h / 2, e.w * 0.8, 0.25 + 0.1 * sin(k.time * 4));
  putAt(c, spr('pbkane', -34, -4, 34, 66, (q) => {
    flat(poly(-22, 6, -12, 0, 12, 0, 22, 6, 27, 48, 31, 58, -31, 58, -27, 48), KANA);
    if (pen.edge > 0) return;
    q.fillStyle = '#7d6226';
    q.fillRect(-26, 40, 52, 4);
    q.fillRect(-21, 14, 42, 3);
    q.fillStyle = '#fff0b8';
    q.fillRect(-16, 18, 5, 20);
  }, { edge: 2.6, edgeCol: PAL.paperL }), x, y, d.side === 'U' ? 0 : sin(k.time * 2) * 0.04, e.w / 64, e.h / 64);
});
registerEntLook('po_nyan', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const [x0, y0] = posOf(e, k);
  const x = x0 + e.w / 2;
  const y = y0 + e.h / 2;
  const v = Math.hypot(e.vx, e.vy);
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(e.vy, e.vx || 0.01));
  const L = 34 + v * 2.2;
  for (const [w, col] of [[4, ON.r], [0, KE]] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(30 + w, 0);
    c.quadraticCurveTo(26, 30 + w, -8, 24 + w);
    c.quadraticCurveTo(-L * 0.6, 14 + sin(k.time * 22) * 6, -L - w * 2, sin(k.time * 14) * 9);
    c.quadraticCurveTo(-L * 0.6, -14, -8, -24 - w);
    c.quadraticCurveTo(26, -30 - w, 30 + w, 0);
    c.fill();
  }
  c.restore();
  face(c, k, x, y, 0.36, e.st >= 1 ? 'guru' : 'n', e.st === 2 ? k.time * 12 : 0);
});
registerEntLook('po_oni', (c, e, _d, k, layer) => {
  if (layer !== 'front' || !e.go || k.s.sec !== e.sec) return;
  const [x] = posOf(e, k);
  const [x0, y0, , y1] = viewBox(k);
  if (x < x0 - 40) {
    // 画面の外。近さを左端の爪で知らせる
    return;
  }
  // 障子を破って迫る。破れた紙の縁
  c.fillStyle = ON.x;
  c.beginPath();
  c.moveTo(x0 - 40, y0 - 20);
  for (let y = y0 - 20, n = 0; y <= y1 + 20; y += 26, n++) c.lineTo(x - (n % 2 ? 26 : 2) + sin(k.time * 8 + n) * 3, y);
  c.lineTo(x0 - 40, y1 + 20);
  c.fill();
  c.strokeStyle = KAMI;
  c.lineWidth = 7;
  c.lineJoin = 'round';
  c.stroke();
  c.strokeStyle = ON.r;
  c.lineWidth = 2.5;
  c.stroke();
  face(c, k, x - 92, (k.s.h[0].y + k.s.h[1].y) / 2 - 10 + sin(k.time * 5) * 8, 1.35, 'n');
});
registerEntLook('po_mado', (c, e, _d, _k, layer) => {
  if (layer !== 'back') return;
  put(c, spr(`pbmado${e.w}/${e.h}`, -8, -8, e.w + 8, e.h + 8, (q) => {
    flat(rr(-5, -5, e.w + 10, e.h + 10, 4), '#4a3b33');
    if (pen.edge > 0) return;
    q.fillStyle = '#3b3644';
    q.fillRect(3, 3, e.w - 6, e.h - 6);
    q.fillStyle = '#e4dccb';
    // 破れて枠に残った紙
    for (const [a, b, n, m] of [[3, 3, 40, 34], [e.w - 3, 3, -46, 26], [3, e.h - 3, 34, -22], [e.w - 3, e.h - 3, -30, -30]]) {
      q.beginPath();
      q.moveTo(a, b);
      q.lineTo(a + n, b);
      q.lineTo(a + n * 0.55, b + m * 0.4);
      q.lineTo(a + n * 0.4, b + m * 0.35);
      q.lineTo(a, b + m);
      q.fill();
    }
    q.fillStyle = '#4a3b33';
    q.fillRect(-2, e.h - 12, e.w + 4, 9);
  }, { edge: 0, edgeCol: PAL.ink, shadow: 0.15 }), e.x, e.y);
});
registerEntLook('po_hara', (c, e, _d, k, layer) => {
  // 丸くなって寝ているビリ。体はやわらかく、踏むとへこむ
  if (layer !== 'mid' || !e.st) return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  const q = outBack(e.tm / 24);
  const br = sin(k.time * 1.6) * 0.02 - (e.pof > 0 ? sin(e.pof * 0.5) * e.pof * 0.006 : 0);
  putAt(c, spr(`pbhara${e.w}/${e.h}`, -e.w / 2 - 50, -e.h - 24, e.w / 2 + 40, 6, (g) => {
    const p = new Path2D();
    p.ellipse(0, -e.h * 0.5, e.w / 2 + 14, e.h * 0.5 + 12, 0, 0, TAU);
    flat(p, KE);
    if (pen.edge > 0) return;
    g.fillStyle = '#f7f0ea';
    g.beginPath();
    g.ellipse(10, -e.h * 0.62, e.w * 0.34, e.h * 0.34, 0, 0, TAU);
    g.fill();
    g.strokeStyle = KE_D;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(e.w * 0.42, -e.h * 0.34);
    g.quadraticCurveTo(e.w * 0.1, e.h * 0.04, -e.w * 0.2, -12);
    g.stroke();
  }, { edge: 3, edgeCol: PAL.paperL, shadow: 0.2 }), x, y, 0, q * (1 - br), q * (1 + br * 2));
  putAt(c, head(), x - e.w * 0.42, y - e.h * 0.42, -0.12, 0.62 * q);
  c.strokeStyle = ON.x;
  c.lineWidth = 4;
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(x - e.w * 0.42 + s * 20 - 1, y - e.h * 0.42 - 8 - s * 2, 8, 0.2, Math.PI - 0.2);
    c.stroke();
  }
  for (let n = 0; n < 3; n++) {
    const u = (k.time * 0.4 + n / 3) % 1;
    text(c, 'ぐう', x - e.w * 0.42 - 56 - u * 30, y - e.h * 0.42 - 44 - u * 74, { size: 15 + u * 9, color: fade(KAMI, Math.min(1, 3 - u * 3)), font: 'head', align: 'center' });
  }
});
