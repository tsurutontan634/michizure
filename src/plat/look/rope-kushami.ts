// 2章 井戸のくしゃみの絵と音: 追ってくる水、むずむず、2人を空へ運ぶ水柱
import { PAL, fade, hash } from '../../art/ink.ts';
import { TAU, abs, clamp, sin } from '../../art/props/kit.ts';
import { text } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import { T } from '../consts.ts';
import { registerEntLook, registerFxLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';

type C2D = CanvasRenderingContext2D;
const DEEP = '#2c6f8f';
const MID = '#4aa3bd';
const FOAM = '#eefaf8';

/** 波打つ水面。x0〜x1、上端 y、下端 y1 */
function water(c: C2D, x0: number, x1: number, y: number, y1: number, time: number, a: number, wild: number): void {
  const top = (x: number): number => y + sin(x * 0.055 + time * 3.2) * (2 + wild * 5) + sin(x * 0.13 - time * 5) * (1 + wild * 4);
  const trace = (d: number): void => {
    c.beginPath();
    c.moveTo(x0, y1);
    for (let x = x0; x <= x1; x += 6) c.lineTo(x, top(x) + d);
    c.lineTo(x1, top(x1) + d);
    c.lineTo(x1, y1);
    c.closePath();
  };
  const g = c.createLinearGradient(0, y, 0, y + 260);
  g.addColorStop(0, fade(MID, a));
  g.addColorStop(1, fade(DEEP, Math.min(1, a * 1.25)));
  c.fillStyle = g;
  trace(0);
  c.fill();
  c.lineWidth = 5 + wild * 5;
  c.strokeStyle = fade(FOAM, 0.95);
  c.beginPath();
  for (let x = x0; x <= x1; x += 6) c.lineTo(x, top(x) + 1);
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = fade(FOAM, 0.5);
  c.beginPath();
  for (let x = x0; x <= x1; x += 6) c.lineTo(x, top(x) + 12);
  c.stroke();
}
/** むずむず: 井戸の声。くしゃみは2人の後ろに、むずむずは手前に出す */
function voice(c: C2D, e: Ent, k: LookCtx, x0: number, room: number, ledge: number, y: number): void {
  const shot = e.ph === 2;
  if (e.ph === 1 || (shot && e.tm < 56)) {
    const n = shot ? 3 : e.tm < 34 ? 0 : e.tm < 66 ? 1 : 2;
    const word = ['へっ', 'へっ……', 'へ、へ、', 'くしょん!'][n];
    const t = shot ? e.tm : e.tm - [0, 34, 66][n];
    const cx = (x0 + room) / 2;
    const cy = shot ? Math.min(ledge - T * 5 - Math.min(e.tm, 24) * 6, y - 52) : // 水の頭より上に出す(泡に隠れない)
      ledge - T * 3.1;
    const s = (shot ? 1.12 : 0.8 + n * 0.16) * (1 + 0.35 * Math.max(0, 1 - t / 8));
    c.save();
    c.translate(cx + sin(k.time * 60) * (shot ? 3 : 1 + n), cy);
    c.rotate(shot ? -0.1 : sin(k.time * 50) * 0.02 * n);
    c.scale(s, s);
    c.globalAlpha = shot ? clamp((56 - e.tm) / 20, 0, 1) : 1;
    text(c, word, 0, 0, { size: 40, align: 'center', base: 'middle', color: shot ? PAL.red : PAL.ink, font: 'head', stroke: PAL.paperL, strokeW: 10 });
    c.restore();
  }
}
registerEntLook('kushami', (c, e, d, k, layer) => {
  const p = k.prev === k.s ? null : k.prev.e.find((q) => q.id === e.id);
  const y = p && abs(p.top - e.top) < 90 ? p.top + (e.top - p.top) * k.v.a : e.top;
  const x0 = e.x;
  const shaft = e.x + e.w;
  const room = e.x + T * (d.room ?? 8);
  const ledge = e.floor - T * (d.ledge ?? 17);
  const shot = e.ph === 2;
  if (layer === 'back') {
    // 踊り場から上は広い。左の入口も水につかる(手前の岩が隠す)
    if (y < e.floor + T) water(c, x0 - T * 5, shaft, Math.max(y, e.floor - T * 3), e.floor + 6, k.time, 0.9, 0);
    if (y < e.floor + T) water(c, x0, shaft, y, e.floor + 6, k.time, 0.9, shot ? 1 : 0.15);
    if (shot) {
      water(c, x0, room, y, ledge + 4, k.time * 2, 0.86, 1);
      // 勢いの筋
      c.save();
      c.beginPath();
      c.rect(x0, y, room - x0, e.floor - y);
      c.clip();
      for (let i = 0; i < 16; i++) {
        const x = x0 + 8 + hash(i, 3) * (room - x0 - 16);
        const l = 60 + hash(i, 5) * 120;
        const yy = e.floor - ((k.time * (900 + hash(i, 7) * 500) + hash(i, 9) * 900) % (e.floor - y + l));
        c.fillStyle = fade(FOAM, 0.5);
        c.fillRect(x, yy, 3 + hash(i, 1) * 4, l);
      }
      c.restore();
      voice(c, e, k, x0, room, ledge, y);
    }
    return;
  }
  if (layer !== 'front') return;
  if (e.ph === 0 && y < e.floor + T) {
    // 水面の近くに、上を向いた矢じりの泡
    for (let i = 0; i < 5; i++) {
      const u = (k.time * 0.5 + hash(i, 2)) % 1;
      c.fillStyle = fade(FOAM, 0.8 * (1 - u));
      c.beginPath();
      c.arc(x0 + 10 + hash(i, 4) * (e.w - 20), y + 60 - u * 56, 2 + hash(i, 6) * 3, 0, TAU);
      c.fill();
    }
  }
  if (shot) {
    // 口からあふれる泡
    const n = 9;
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) / n) * (room - x0);
      const r = 13 + sin(k.time * 14 + i * 2) * 4 + hash(i, 8) * 7;
      c.fillStyle = FOAM;
      c.beginPath();
      c.arc(x, y + 2 + sin(k.time * 9 + i) * 5, r, 0, TAU);
      c.fill();
    }
  }
  if (!shot) voice(c, e, k, x0, room, ledge, y);
});

registerSfx('kushami_mizu', (k) => { k.noise({ f: [[0, 180], [0.6, 420], [1.2, 160]], dur: 1.2, kind: 'lp', vol: 0.8, env: 'swell' }); k.grains({ kind: 'stone', dur: 0.5, n: 6, vol: 0.3 }); }, { gap: 0.5 });
registerSfx('kushami_awa', (k) => { k.boing({ f: 170, to: 330, dur: 0.12, vol: 0.3 }); }, { gap: 0.2 });
registerSfx('kushami_he', (k) => { k.voice({ say: 'e', dur: 0.34, pitch: [[0, 150], [1, 330]], size: 1.5, vol: 1.3, rev: 0.5 }); k.noise({ f: [[0, 700], [0.34, 2400]], dur: 0.36, kind: 'bp', q: 1.2, vol: 0.6, env: 'swell' }); }, { gap: 0.1 });
registerSfx('kushami_don', (k) => {
  k.voice({ say: 'uo', dur: 0.7, pitch: [[0, 460], [0.12, 520], [1, 120]], size: 1.4, growl: 0.4, vol: 1.7, rev: 0.6 });
  k.taiko({ kind: 'oo', rate: 0.7, vol: 1.6 });
  k.noise({ f: [[0, 3200], [0.3, 1500], [1.6, 260]], dur: 1.7, vol: 1.3 });
  k.flute({ f: 440, to: 1700, dur: 1, vol: 0.6, at: 0.15 });
});
registerFxLook('kushami_sui', (f) => { f.play('kushami_mizu'); f.shake(3); });
registerFxLook('kushami_koro', (f, x, y) => { f.play('kushami_awa', 0.6); f.emit('splash', x, y); });
registerFxLook('kushami_muzu', (f, x, y, n) => { f.play('kushami_he', 0.8 + n * 0.2, 1 + n * 0.16); f.emit('wind', x, y, 0, 1); f.shake(2 + n * 2); });
registerFxLook('kushami_don', (f, x, y) => { f.play('kushami_don'); f.emit('ring', x, y, 90); f.emit('ring', x, y, 170); for (const o of [-90, -40, 20, 70]) f.emit('splash', x + o, y); f.squash(0, -14); f.squash(1, -14); f.shake(18); });
registerFxLook('kushami_fly', (f, x, y, i) => { f.squash(i, 14); f.emit('splash', x, y); });
registerFxLook('kushami_out', (f, x, y, i) => { f.play('jump_boost'); f.emit('splash', x, y); f.emit('ring', x, y, 60); f.emit('confetti', x, y); f.squash(i, 14); f.shake(5); });
registerFxLook('kushami_land', (f, x, y, i) => { f.play('land_hard'); f.emit('splash', x, y); f.emit('dust', x, y); f.squash(i, -14); f.shake(5); });
registerFxLook('kushami_foam', (f, x, y, w) => { f.emit('splash', x + (((x * 7 + y * 3) % 100) / 100 - 0.5) * w * 0.8, y); });
