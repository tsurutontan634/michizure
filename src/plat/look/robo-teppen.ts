// 9章 天守の頂上の絵。大屋根が割れて、中からカミダノミが立ち上がる
import { PAL } from '../../art/ink.ts';
import { TAU, abs, clamp, glowAt, lerp, rr, sin, smooth, twinkle } from '../../art/props/kit.ts';
import { registerSfx } from '../../audio/index.ts';
import { bubble } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook, registerFxLook } from '../look.ts';
import { TEP } from '../ents/robo-teppen.ts';
import { climbDef, holdY } from '../rules/robo-ride.ts';
import { robo } from '../rules/robo-core.ts';
import { figure } from './robo-boss.ts';
import { BR, kick } from './robo-body.ts';

type C2D = CanvasRenderingContext2D;
const H = TEP.ROOF * T;
const BASE = 6 * T; // 軒の半分の幅
const RIDGE = 4 * T;
/** 割れ目の形(大屋根の中央からの x, 上の端からの y) */
const HOLE = [[-0.6, -0.4], [-0.1, 1.1], [0.5, 0.7], [0.9, 2.1], [1.6, 1.5], [2.2, 2.5], [2.9, 1.6], [3.5, 2.3], [4.1, 1.2], [4.5, 1.6], [4.6, -0.4]];

/** 大屋根。y0=軒の高さ(壁の上の端)。broken なら右側が割れて、下の方だけ残る */
function roof(c: C2D, x: number, y0: number, broken: boolean, t: number, rattle: number): void {
  const y = y0 - H;
  const shape = (): void => {
    c.beginPath();
    c.moveTo(x - RIDGE, y);
    if (broken) for (const [a, b] of HOLE) c.lineTo(x + a * T, y + Math.max(0, b * T));
    c.lineTo(x + (broken ? 4.6 * T : RIDGE), y + (broken ? 1.2 * T : 0));
    c.quadraticCurveTo(x + RIDGE + 28, y0 - 34, x + BASE + 20, y0 - 8);
    c.lineTo(x + BASE + 4, y0 + 14);
    c.lineTo(x - BASE - 4, y0 + 14);
    c.lineTo(x - BASE - 20, y0 - 8);
    c.quadraticCurveTo(x - RIDGE - 28, y0 - 34, x - RIDGE, y);
    c.closePath();
  };
  c.lineJoin = 'round';
  shape();
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 12;
  c.stroke();
  c.fillStyle = '#4a5a73';
  c.fill();
  c.strokeStyle = PAL.ink;
  c.lineWidth = 3;
  c.stroke();
  c.save();
  shape();
  c.clip();
  // 瓦の段。鳴っている間は、1枚ずつ跳ねる
  for (let r = 0; r < 7; r++) {
    const ry = y + (r * H) / 6.4;
    c.fillStyle = r % 2 ? '#42516a' : '#536582';
    c.fillRect(x - BASE - 30, ry, BASE * 2 + 60, H / 6.4);
    for (let q = -11; q <= 11; q++) {
      const hop = rattle > 0 ? Math.max(0, sin(t * 26 + q * 2.1 + r * 1.7)) * 9 * rattle : 0;
      const tx = x + q * 20 + (r % 2 ? 10 : 0);
      c.fillStyle = '#2c374c';
      c.beginPath();
      c.arc(tx, ry + H / 6.4 - 6 - hop, 11, 0, Math.PI);
      c.fill();
      c.fillStyle = '#8296b4';
      c.beginPath();
      c.arc(tx, ry + H / 6.4 - 9 - hop, 8, 0.15, Math.PI - 0.15);
      c.fill();
    }
  }
  c.restore();
  // 棟と、金のしゃちほこ
  const w = broken ? RIDGE - 0.6 * T : RIDGE * 2;
  c.fillStyle = PAL.ink;
  c.fill(rr(x - RIDGE - 13, y - 9, w + 26, 20, 8));
  c.fillStyle = '#2c374c';
  c.fill(rr(x - RIDGE - 10, y - 6, w + 20, 14, 6));
  c.fillStyle = '#8296b4';
  c.fill(rr(x - RIDGE - 6, y - 4, w + 12, 4, 2));
  c.fillStyle = PAL.ink;
  c.fill(rr(x - BASE - 26, y0 + 4, BASE * 2 + 52, 20, 9));
  c.fillStyle = BR.m;
  c.fill(rr(x - BASE - 23, y0 + 7, BASE * 2 + 46, 14, 7));
  c.fillStyle = BR.l;
  c.fill(rr(x - BASE - 18, y0 + 9, BASE * 2 + 36, 4, 2));
  shachi(c, x - RIDGE - 4, y - 4, -1, t, rattle);
  if (!broken) shachi(c, x + RIDGE + 4, y - 4, 1, t, rattle);
}
function shachi(c: C2D, x: number, y: number, s: number, t: number, rattle: number): void {
  c.save();
  c.translate(x, y - (rattle > 0 ? abs(sin(t * 24)) * 8 * rattle : 0));
  c.scale(s * 1.25, 1.25);
  c.rotate(sin(t * 2) * 0.03);
  c.beginPath();
  c.moveTo(-16, 4);
  c.quadraticCurveTo(-24, -14, -6, -22);
  c.quadraticCurveTo(6, -30, 2, -46);
  c.quadraticCurveTo(16, -42, 22, -54);
  c.quadraticCurveTo(26, -34, 16, -26);
  c.quadraticCurveTo(18, -4, 8, 4);
  c.closePath();
  c.strokeStyle = PAL.ink;
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = PAL.gold;
  c.fill();
  c.fillStyle = PAL.goldL;
  c.beginPath();
  c.ellipse(-6, -12, 7, 5, -0.5, 0, TAU);
  c.fill();
  c.fillStyle = PAL.ink;
  c.beginPath();
  c.arc(-11, -10, 2.6, 0, TAU);
  c.fill();
  c.restore();
}
registerEntLook('rteppen', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const r = robo(k.s);
  if (!r || k.s.sec !== e.sec) {
    // まだ着いていない。区画の手がかりから場所を決める
    const sec = k.lv.secs[e.sec];
    const d = sec.opt.climb ?? {};
    const sp = sec.spawn[0];
    const top = Math.max(...(d.L ?? [0]), ...(d.R ?? [0]));
    roof(c, sec.x + ((d.x ?? 0) + 0.5) * T, sp.y - (4.2 + top + 2.4) * T, false, k.time, 0);
    return;
  }
  const d = climbDef(k as any);
  const y0 = r.mode === 'climb' ? holdY(r, Math.max(...(d.L ?? [0]), ...(d.R ?? [0]))) - 2.4 * T : e.y0;
  const x = r.mode === 'climb' ? r.cl.x0 : e.x0;
  const tm = e.st ? e.tm + k.v.a : 0;
  const t = k.time;
  if (tm < TEP.CRACK) {
    const q = clamp((tm - TEP.RUMBLE) / (TEP.CRACK - TEP.RUMBLE), 0, 1);
    roof(c, x, y0, false, t, q);
    if (q > 0) {
      // 割れ目が走り、下から光がもれる
      glowAt(c, PAL.lantern, x + 2.2 * T, y0 - H + 50, 60 + q * 90, q * 0.8);
      const n = 1 + Math.floor(q * (HOLE.length - 2));
      for (const [w, col] of [[9, PAL.ink], [4, PAL.goldL]] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x + HOLE[0][0] * T, y0 - H);
        for (let i = 1; i <= n; i++) c.lineTo(x + HOLE[i][0] * T, y0 - H + HOLE[i][1] * T);
        c.stroke();
      }
    }
    return;
  }
  const p = smooth(clamp((tm - TEP.CRACK) / TEP.RISE, 0, 1));
  const kx = x + TEP.KX * T;
  const Z = 1.7;
  // 屋根の中の暗がりと、後ろの光
  glowAt(c, PAL.lantern, kx, y0 - H - 90 * p, 260, 0.75);
  c.save();
  c.translate(kx, y0 - H);
  c.rotate(t * 0.12);
  c.globalAlpha = 0.34 * p;
  c.fillStyle = PAL.goldL;
  for (let i = 0; i < 12; i++) {
    c.rotate(TAU / 12);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-44, -430);
    c.lineTo(44, -430);
    c.fill();
  }
  c.restore();
  c.fillStyle = '#2a1430';
  c.beginPath();
  for (const [a, b] of HOLE) c.lineTo(x + a * T, y0 - H + Math.max(0, b * T) + 14);
  c.lineTo(x + 4.6 * T, y0 - H);
  c.lineTo(x - 0.6 * T, y0 - H);
  c.fill();
  const ky = lerp(y0 + 40, y0 - H - 84, p) + (p < 1 ? sin(t * 60) * 3 : 0);
  c.save();
  c.translate(kx, ky);
  c.scale(Z, Z);
  const zure = tm >= TEP.SENO;
  figure(c, { st: zure && tm < TEP.ZURE ? 5 : 1, ak: 1, tm: 40, hp: 12, rd: 1, wk: 0, hot: 0 }, t, tm > TEP.ZURE && tm < TEP.ZURE + 50 ? 1 : 0, -1);
  c.restore();
  roof(c, x, y0, true, t, p < 1 ? 1 - p : 0);
  // 双子のことば
  const by = ky - 75 * Z - 74;
  if (tm > TEP.SENO - 40 && tm < TEP.SENO) bubble(c, kx, by, 'いらっしゃい!', { size: 28, k: clamp((tm - TEP.SENO + 40) / 7, 0, 1) });
  else if (zure && tm < TEP.ZURE) {
    bubble(c, kx - 90, by + 6, 'せーの!', { size: 26, k: clamp((tm - TEP.SENO) / 7, 0, 1) });
    if (tm > TEP.SENO + 18) bubble(c, kx + 90, by - 34, 'せーの!', { size: 26, k: clamp((tm - TEP.SENO - 18) / 7, 0, 1) });
  } else if (tm >= TEP.ZURE) bubble(c, kx, by, tm < TEP.ZURE + 34 ? '……ずれた。' : 'お前がな!', { size: 26, k: 1 });
  if (p >= 1) for (const s of [-1, 1]) twinkle(c, kx + s * 118, ky - 70, 16 + sin(t * 9 + s) * 5, PAL.goldL);
});
const S = registerSfx;
S('robo_kawara', (k) => { k.grains({ kind: 'stone', dur: 0.35, n: 14, vol: 1 }); k.taiko({ kind: 'oo', rate: 0.6, vol: 0.8 }); }, { gap: 0.08, pri: 2 });
S('robo_yanewari', (k) => { k.taiko({ kind: 'oo', rate: 0.4, vol: 2.2 }); k.noise({ f: [[0, 3200], [0.2, 500], [1, 60]], dur: 1.4, kind: 'lp', vol: 2, rev: 0.4 }); k.grains({ kind: 'stone', dur: 1.2, n: 40, vol: 1.2 }); k.horn({ kind: 'brass', f: 98, dur: 1.4, vol: 1.2 }); k.horn({ kind: 'brass', f: 147, dur: 1.4, vol: 0.9 }); }, { gap: 0.5, pri: 3 });
registerFxLook('robo_teppen', (f, x, y) => { f.play('robo_funbari'); f.emit('confetti', x, y); f.emit('ring', x, y + 50, 120); f.shake(5); });
registerFxLook('robo_kawara', (f, x, y, a) => { f.play('robo_kawara', 0.6 + a * 0.5); f.emit('dust', x - 60 + a * 120, y + 30); f.shake(3 + a * 7); kick(20 + a * 40); });
registerFxLook('robo_yanewari', (f, x, y) => { f.play('robo_yanewari'); f.emit('boom', x, y, 130); f.emit('robo_hahen', x - 60, y - 30, 7, 200); f.emit('robo_hahen', x + 60, y - 30, 7, 200); f.emit('robo_bara', x, y - 40, 1, 90); f.emit('smoke', x, y - 40); f.emit('coin', x, y - 60); f.shake(20); kick(150); });
