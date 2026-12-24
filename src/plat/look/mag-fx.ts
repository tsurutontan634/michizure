// 5章 出来事ごとの音・粒・揺れ。
// 音の決まり: くっつく=鉄と鉄の「ガキン」 発射=低い太鼓+びよーん 色替え=高い金(N)と低い金(S) だめ=ブッ
import { PAL } from '../../art/ink.ts';
import { registerPart, registerShape } from '../../art/parts.ts';
import { registerSfx } from '../../audio/index.ts';
import { registerFxLook } from '../look.ts';
import { POLC } from './mag-kit.ts';

const HOT = '#ffd35a';
const TETU = '#8a97a8';

// ── 音 ──
registerSfx('mag_gakin', (k) => { k.mallet({ kind: 'tekkin', f: k.deg(2), vol: 1, rev: 0.25 }); k.mallet({ kind: 'tekkin', f: k.deg(6), at: 0.02, vol: 0.7, rev: 0.25 }); k.taiko({ kind: 'pon', rate: 1.1, vol: 1.2 }); k.noise({ f: [[0, 5200], [0.05, 1800]], dur: 0.07, kind: 'bp', q: 0.8, vol: 0.9 }); }, { gap: 0.05 });
registerSfx('mag_iteh', (k) => { k.voice({ say: 'a', dur: 0.13, pitch: [[0, 520], [1, 300]], vol: 0.7 }); k.voice({ say: 'e', at: 0.05, dur: 0.15, pitch: [[0, 380], [1, 210]], vol: 0.7 }); }, { gap: 0.4 });
registerSfx('mag_bachi', (k) => { k.noise({ f: [[0, 3000], [0.02, 7000], [0.05, 2600]], dur: 0.05, kind: 'bp', q: 1.6, vol: 0.9 }); k.tone({ f: [[0, 620], [0.05, 860]], dur: 0.05, type: 'square', vol: 0.16 }); }, { gap: 0.02 });
registerSfx('mag_don', (k) => { k.taiko({ kind: 'oo', rate: 1.05, vol: 1.5 }); k.boing({ f: 170, to: 620, dur: 0.26, vol: 1 }); k.noise({ f: [[0, 700], [0.08, 4200], [0.36, 900]], dur: 0.38, q: 0.8, vol: 1.1 }); k.mallet({ kind: 'tekkin', f: k.deg(4), vol: 0.7, rev: 0.4 }); }, { gap: 0.05 });
registerSfx('mag_hyuu', (k) => { k.flute({ kind: 'fue', f: 520, to: 1250, dur: 0.34, breath: 0.6, vol: 0.55 }); }, { gap: 0.1 });
registerSfx('mag_boyon', (k) => { k.boing({ f: 240, to: 560, dur: 0.2, vol: 1 }); k.taiko({ kind: 'pon', rate: 1.35, vol: 0.9 }); }, { gap: 0.04 });
registerSfx('mag_pitat', (k) => { k.wood({ kind: 'clap', vol: 0.8 }); k.mallet({ kind: 'tekkin', f: k.deg(1), vol: 0.45, rev: 0.1 }); k.noise({ f: 900, dur: 0.05, kind: 'lp', vol: 0.8 }); }, { gap: 0.05 });
registerSfx('mag_suu', (k) => { k.noise({ f: [[0, 300], [0.2, 1700]], dur: 0.24, kind: 'bp', q: 1.4, vol: 0.8, env: 'swell' }); k.tone({ f: [[0, 90], [0.24, 170]], dur: 0.26, type: 'triangle', vol: 0.6 }); }, { gap: 0.12 });
registerSfx('mag_zuzu', (k) => { k.noise({ f: 520, dur: 0.07, kind: 'bp', q: 1.2, vol: 0.5 }); }, { gap: 0.08 });
registerSfx('mag_kururi', (k) => { k.boing({ f: 420, to: 700, dur: 0.09, vol: 0.5 }); k.wood({ kind: 'knock', rate: 1.4, vol: 0.5 }); }, { gap: 0.03 });
registerSfx('mag_bu', (k) => { k.tone({ f: [[0, 150], [0.12, 120]], dur: 0.14, type: 'square', vol: 0.3 }); }, { gap: 0.1 });
registerSfx('mag_pyon', (k) => { k.boing({ f: 200, to: 380, dur: 0.12, vol: 0.7 }); }, { gap: 0.05 });
registerSfx('mag_pyoon', (k) => { k.boing({ f: 260, to: 640, dur: 0.2, vol: 0.95 }); k.mallet({ kind: 'dorei', f: k.deg(7), vol: 0.4 }); }, { gap: 0.05 });
registerSfx('mag_kuru2', (k) => { [2, 5, 7].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n), at: i * 0.05, vol: 0.7, rev: 0.4 })); k.wood({ kind: 'hyoshi', vol: 0.8 }); }, { gap: 0.1 });
for (const [n, r] of [[1, 0.86], [2, 0.92], [3, 1]] as const)
  registerSfx('mag_goon' + n, (k) => { k.bell({ kind: 'gong', rate: r * 0.7, dur: n === 3 ? 5 : 3.4, vol: 1.5 + n * 0.15, rev: 0.7 }); k.taiko({ kind: 'oo', rate: 0.7, vol: 1.2 }); if (n === 3) [0, 2, 4, 7, 9].forEach((d, i) => k.mallet({ kind: 'dorei', f: k.deg(d + 3), at: 0.25 + i * 0.08, vol: 0.7, rev: 0.6 })); }, { gap: 0.2 });
registerSfx('mag_jet', (k) => { k.noise({ f: [[0, 900], [0.1, 3200], [0.6, 1500]], dur: 0.66, kind: 'bp', q: 0.6, vol: 0.9 }); }, { gap: 0.1 });
registerSfx('mag_boo', (k) => { k.noise({ f: [[0, 300], [0.12, 900], [0.6, 240]], dur: 0.7, kind: 'lp', vol: 1.5 }); k.taiko({ kind: 'oo', rate: 0.6, vol: 0.7 }); }, { gap: 0.1 });
registerSfx('mag_kusari', (k) => { k.grains({ kind: 'stone', dur: 0.1, n: 5, vol: 0.4 }); }, { gap: 0.09 });
registerSfx('mag_kachi', (k) => { k.wood({ kind: 'knock', rate: 0.8, vol: 0.8 }); k.mallet({ kind: 'tekkin', f: k.deg(5), vol: 0.6, rev: 0.3 }); k.tone({ f: [[0, 90], [0.2, 200]], dur: 0.22, type: 'sawtooth', vol: 0.18 }); }, { gap: 0.06 });
registerSfx('mag_uuu', (k) => { k.flute({ kind: 'fue', f: 330, to: 700, dur: 0.9, breath: 0.2, vol: 0.9 }); k.tone({ f: [[0, 165], [0.9, 350]], dur: 0.95, type: 'sawtooth', vol: 0.25 }); }, { gap: 0.4 });
registerSfx('mag_bi', (k) => { k.tone({ f: 740, dur: 0.09, type: 'square', vol: 0.22 }); }, { gap: 0.1 });
registerSfx('mag_gachan', (k) => { k.wood({ kind: 'hyoshi', vol: 1 }); k.mallet({ kind: 'tekkin', f: k.deg(0), at: 0.03, vol: 0.8 }); k.taiko({ kind: 'pon', vol: 0.7 }); }, { gap: 0.05 });
registerSfx('mag_kikori', (k) => { k.creak({ f: 520, to: 640, dur: 0.12, vol: 0.6 }); }, { gap: 0.08 });
registerSfx('mag_akita', (k) => { [4, 6, 9].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n), at: i * 0.07, vol: 0.9, rev: 0.4 })); }, { gap: 0.1 });
registerSfx('mag_mushi', (k) => { k.grains({ kind: 'stone', dur: 0.12, n: 9, vol: 0.5 }); }, { gap: 0.1 });
registerSfx('mag_ookami', (k) => { k.voice({ say: 'o', dur: 0.6, pitch: [[0, 120], [0.3, 190], [1, 90]], growl: 1, size: 1.6, vol: 1.1 }); k.grains({ kind: 'stone', dur: 0.6, n: 30, vol: 0.8 }); }, { gap: 0.3 });

// ── 粒 ──
registerShape('mag_satetsu', { hw: 5, hh: 2.6, frames: 1, draw(g, _f, t) { g.lineCap = 'round'; g.strokeStyle = t.deep; g.lineWidth = 4.4; g.beginPath(); g.moveTo(-2.4, 0); g.lineTo(2.4, 0); g.stroke(); g.strokeStyle = t.main; g.lineWidth = 2.4; g.stroke(); } });
registerShape('mag_neji', {
  hw: 8, hh: 8, frames: 3,
  draw(g, f, t) {
    // 歯車・釘・座金
    g.fillStyle = t.dark;
    g.strokeStyle = t.deep;
    g.lineWidth = 1.2;
    g.beginPath();
    if (f === 0) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; const r = i % 4 < 2 ? 6.6 : 4.8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    else if (f === 1) for (const [x, y] of [[-6, -2.4], [-4, -2.4], [-4, -1], [6.6, 0], [-4, 1], [-4, 2.4], [-6, 2.4]]) g.lineTo(x, y);
    else g.arc(0, 0, 5.4, 0, 6.2832);
    g.closePath();
    g.fill();
    g.stroke();
    if (f !== 1) { g.fillStyle = t.light; g.beginPath(); g.arc(-0.6, -0.8, f ? 4 : 3.4, 0, 6.2832); g.fill(); g.fillStyle = t.deep; g.beginPath(); g.arc(0, 0, 1.9, 0, 6.2832); g.fill(); }
  },
});
/** 砂鉄が輪に散る。a=色(1 -1 0) b=強さ */
registerPart('mag_chiri', (k, x, y, a = 0, b = 1) => {
  const n = Math.round(10 * b);
  for (let i = 0; i < n; i++) {
    const p = k.add('mag_satetsu', a ? POLC[a > 0 ? 1 : -1].m : TETU, x, y, k.r(0.25, 0.5));
    k.shoot(p, (i / n) * 6.2832 + k.r(-0.2, 0.2), k.r(150, 330) * (0.6 + b * 0.4));
    p.aim = true;
    p.drag = 4;
    p.size = k.r(0.8, 1.5);
  }
});
/** 打ち出しの衝撃波。a=向き(ラジアン) b=色 */
registerPart('mag_shogeki', (k, x, y, a = -Math.PI / 2, b = 0) => {
  k.ring(x, y, 46, PAL.paperL, 0.32, 7);
  k.ring(x, y, 72, POLC[b > 0 ? 1 : b < 0 ? -1 : 0].m, 0.42, 4);
  k.flash(x, y, 40, HOT, 0.12);
  for (let i = 0; i < 16; i++) {
    const p = k.add(i % 3 ? 'streak' : 'mag_neji', i % 3 ? HOT : TETU, x, y, k.r(0.3, 0.6));
    k.shoot(p, a + k.r(-0.7, 0.7) + (i % 2 ? 0 : Math.PI), k.r(180, 520));
    p.drag = 3.4;
    p.g = 380;
    if (i % 3) p.aim = true;
    else p.vr = k.r(-9, 9);
    p.frame = i % 2;
  }
  for (let i = 0; i < 6; i++) {
    const p = k.add('puff', '#d8cfc6', x + k.r(-12, 12), y + k.r(-3, 3), k.r(0.35, 0.6));
    k.shoot(p, a + Math.PI + k.r(-1.2, 1.2), k.r(40, 130));
    p.anim = 1;
    p.size = k.r(0.5, 0.9);
    p.drag = 2;
  }
});
/** ねじと釘が飛び散る。a=数 */
registerPart('mag_kuzu', (k, x, y, a = 8, b = 1) => {
  for (let i = 0; i < a; i++) {
    const p = k.add('mag_neji', i % 4 ? TETU : '#a9683f', x + k.r(-8, 8) * b, y + k.r(-8, 8) * b, k.r(0.6, 1.1));
    k.shoot(p, -Math.PI / 2 + k.r(-1.4, 1.4), k.r(120, 380));
    p.g = 900;
    p.vr = k.r(-12, 12);
    p.frame = i % 3;
    p.size = k.r(0.8, 1.5);
  }
});
registerPart('mag_hibana', (k, x, y, a = 6) => {
  for (let i = 0; i < a; i++) {
    const p = k.add('ember', i % 2 ? HOT : '#fff3c4', x, y, k.r(0.18, 0.4));
    k.shoot(p, k.r(0, 6.283), k.r(90, 300));
    p.g = 500;
    p.drag = 2;
  }
});
/** 噴き出し。a=0 蒸気 1 火 b=高さ */
registerPart('mag_fukidashi', (k, x, y, a = 0, b = 160) => {
  for (let i = 0; i < 9; i++) {
    const p = k.add(a ? 'ember' : 'puff', a ? HOT : '#e8edf0', x + k.r(-8, 8), y - k.r(0, 20), k.r(0.4, 0.8));
    p.vy = -k.r(0.8, 1.5) * b;
    p.vx = k.r(-30, 30);
    p.drag = 1.2;
    p.anim = a ? 0 : 1;
    p.size = a ? k.r(1, 1.9) : k.r(0.5, 0.9);
  }
});

// ── 出来事 → 音・粒・揺れ ──
registerFxLook('mag_gotsun', (f, x, y, v, hard) => {
  const p = Math.min(1, hard / 7);
  f.play('mag_gakin', 0.7 + p * 0.5, 0.94 + p * 0.1);
  if (hard > 4) f.play('mag_iteh', 0.8);
  f.emit('mag_chiri', x, y, 0, 1 + p);
  f.emit('mag_hibana', x, y, 4 + p * 8);
  f.emit('ring', x, y, 26 + p * 22);
  f.squash(0, v ? -9 : -7 - p * 6);
  f.squash(1, v ? -9 : -7 - p * 6);
  f.shake(1.5 + p * 4);
});
registerFxLook('mag_fuse', (f, x, y, i, kind) => {
  f.play('mag_bachi', 1.1, kind === 1 ? 1.3 : 1);
  if (kind === 1) f.play('mag_kururi', 0.8, 1.2);
  f.emit('mag_hibana', x, y, 7);
  f.squash(i, 5);
});
registerFxLook('mag_tick', (f, x, y, both, u) => {
  f.play('mag_bachi', 0.55 + u * 0.6, 0.8 + u * 1.0 + both * 0.2);
  f.emit('mag_hibana', x, y, 2 + Math.round(u * 5));
});
/** b: 0=真上 1=右 2=左 3=真下 4=右上 5=左上 */
registerFxLook('mag_fire', (f, x, y, i, dir) => {
  f.play('mag_don');
  f.play('mag_push', 0.6);
  if (dir !== 3) f.play('mag_hyuu', 0.8);
  f.emit('mag_shogeki', x, y, [-Math.PI / 2, 0, Math.PI, Math.PI / 2, -Math.PI / 4, (-3 * Math.PI) / 4][dir], f.s.h[i as 0 | 1].pol);
  f.squash(i, dir === 1 || dir === 2 ? 8 : 15);
  f.squash(1 - i, -12);
  f.shake(dir === 0 ? 8 : 6);
});
registerFxLook('mag_boing', (f, x, y, i, kind) => {
  f.play('mag_boyon', kind === 1 ? 1 : 0.8, kind === 2 ? 0.8 : 1);
  f.emit('ring', x, y, kind === 1 ? 34 : 24);
  f.emit('mag_chiri', x, y, i < 2 ? f.s.h[i as 0 | 1].pol : 0, 1);
  if (i < 2) f.squash(i, kind === 1 ? 12 : -8);
  else for (const q of [0, 1]) f.squash(q, 9);
  f.shake(kind === 1 ? 2.5 : 2);
});
registerFxLook('mag_pita', (f, x, y, i, _s) => {
  f.play('mag_pitat');
  f.play('mag_stick', 0.45);
  f.emit('mag_chiri', x, y, f.s.h[i as 0 | 1].pol, 0.8);
  f.squash(i, -10);
});
registerFxLook('mag_pol', (f, x, y, i, pol) => {
  f.play(pol > 0 ? 'mag_n' : 'mag_s');
  f.emit('mag_chiri', x, y, pol, 1.3);
  f.emit('ring', x, y, 26);
  f.squash(i, 7);
});
registerFxLook('mag_irokae', (f, x, y, ok) => {
  f.play('mag_kuru2');
  f.emit('mag_chiri', x, y, 1, 1.4);
  f.emit('mag_chiri', x, y, -1, 1.4);
  if (ok) f.emit('sparkle', x, y);
  f.shake(2);
});
registerFxLook('mag_butsu', (f, x, y, pol) => {
  // 同じ色どうしが触れた。この後6フレーム止まって、弾ける
  f.play('mag_bachi', 1.2, 0.7);
  f.play('squash', 0.8);
  f.emit('mag_hibana', x, y, 10);
  f.emit('mag_chiri', x, y, pol, 1);
  f.squash(0, -14);
  f.squash(1, -14);
  f.shake(3);
});
registerFxLook('mag_hiku', (f, x, y, i) => { f.play('mag_suu'); f.emit('mag_chiri', x, y, f.s.h[i as 0 | 1].pol, 0.6); f.squash(i, 8); });
registerFxLook('mag_zuru', (f, x, y, _i, dir) => { f.play('mag_zuzu'); f.emit('run', x + dir * 8, y, dir); });
registerFxLook('mag_kuru', (f, x, y, i) => { f.play('mag_kururi', 1, i ? 0.92 : 1.08); f.emit('ring', x, y, 18); f.squash(i, 7); });
registerFxLook('mag_dame', (f, _x, _y, i) => { f.play('mag_bu'); f.squash(i, -4); });
registerFxLook('mag_hanasu', (f, x, y, i) => { f.play('letgo'); f.squash(i, 6); f.emit('dust', x, y); });
registerFxLook('mag_hanare', (f, x, y) => { f.play('mag_kururi', 0.8, 0.8); f.emit('ring', x, y, 18); });
registerFxLook('mag_hop', (f, x, y) => { f.play('mag_pyon'); f.emit('jump', x, y); for (const i of [0, 1]) f.squash(i, 5); });
registerFxLook('mag_hop2', (f, x, y) => { f.play('mag_pyoon'); f.emit('jump', x, y); f.emit('ring', x, y, 30); for (const i of [0, 1]) f.squash(i, 11); });
// 部品
registerFxLook('mag_kane', (f, x, y, n) => {
  f.play('mag_goon' + Math.min(3, n));
  f.emit('ring', x, y, 90);
  f.emit('ring', x, y, 150);
  f.emit('boom', x, y, 24);
  f.emit('sparkle', x, y);
  f.emit('mag_hibana', x, y, 14);
  if (n === 3) for (const o of [-90, 0, 90]) f.emit('confetti', x + o, y - 20);
  f.shake(n === 3 ? 13 : 9);
});
registerFxLook('mag_kane0', (f, x, y) => { f.play('mag_bu', 0.7, 0.8); f.emit('smoke', x, y + 30); });
registerFxLook('mag_ita', (f, x, y, on) => { f.play(on ? 'mag_gachan' : 'switch_off', on ? 0.8 : 1); f.emit('dust', x, y); });
registerFxLook('mag_tomoru', (f, x, y) => { f.play('lantern1'); f.emit('sparkle', x, y); });
registerFxLook('mag_fuku', (f, x, y, kind, h) => { f.play(kind ? 'mag_boo' : 'mag_jet', kind ? 0.8 : 0.6); f.emit('mag_fukidashi', x, y, kind, h); });
registerFxLook('mag_jara', (f) => f.play('mag_kusari', 0.6));
registerFxLook('mag_kawaru', (f, x, y, p) => { f.play('mag_kachi', p === 0 ? 0.7 : 1, p === 0 ? 0.8 : 1); f.emit('ring', x, y, p === 2 ? 60 : 26); if (p === 2) f.shake(3); });
registerFxLook('mag_yokoku', (f, _x, _y, k) => f.play(k ? 'mag_bi' : 'mag_kusari', k ? 0.8 : 1));
registerFxLook('mag_siren', (f) => f.play('mag_uuu', 0.8));
registerFxLook('mag_gacha', (f, x, y, i) => { f.play('mag_gachan'); f.emit('mag_hibana', x, y, 5); f.squash(i, -6); });
registerFxLook('mag_kiri', (f, x, y, u) => { f.play('mag_kikori', 0.8, 0.8 + u * 0.5); f.emit('mag_hibana', x, y, 2); });
registerFxLook('mag_mawatta', (f, x, y) => { f.play('mag_akita'); f.emit('sparkle', x, y); f.emit('mag_kuzu', x, y, 8); f.shake(4); });
registerFxLook('mag_mushi', (f, x, y) => { f.play('mag_ookami', 0.9); f.emit('mag_kuzu', x, y, 10, 3); f.shake(4); });
registerFxLook('mag_kasa', (f, x, y) => { f.play('mag_mushi', 0.5); f.emit('dust', x, y); });
registerFxLook('mag_hanabi', (f, x, y, i) => {
  f.play(i ? 'mag_don' : 'mag_goon3', 0.8, 1 + (i % 4) * 0.12);
  f.emit('ring', x, y, 60);
  f.emit('ring', x, y, 110);
  f.emit('confetti', x, y);
  f.emit('mag_hibana', x, y, 18);
  f.emit('sparkle', x, y);
  f.shake(i ? 3 : 9);
});
registerFxLook('mag_chiru', (f, x, y) => { f.play('mag_akita'); f.play('mag_mushi', 0.9, 1.4); f.emit('mag_kuzu', x, y, 22, 4); f.emit('smoke', x, y); f.shake(6); });
