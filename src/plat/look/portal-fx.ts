// 8章 出来事ごとの音・粒・揺れ。
// 音の決まり: 開く=紙をやぶる音+澄んだ高い音(つながると和音) 空振り=ペチッ 通過=すぽん(続けて回るほど高くなる) 危ない=低い太鼓
import { PAL } from '../../art/ink.ts';
import { registerPart, registerShape } from '../../art/parts.ts';
import { registerSfx } from '../../audio/index.ts';
import { registerFxLook } from '../look.ts';

const KAMI = '#fffdf6';
const SUMI = '#241d2c';
const COL = [PAL.michi, PAL.zure, '#8a6ca8'] as const;
const COL_L = [PAL.michiL, PAL.zureL, '#cbb0e0'] as const;

// ── 音 ──
registerSfx('po_shot', (k) => { k.wood({ kind: 'knock', rate: 1.7, vol: 0.5 }); k.noise({ f: [[0, 900], [0.08, 4200]], q: 1.4, dur: 0.1, vol: 0.8 }); k.tone({ f: [[0, 260], [0.07, 1300]], dur: 0.09, vol: 0.6 }); }, { gap: 0.03 });
registerSfx('po_biri', (k) => { k.noise({ f: [[0, 1500], [0.05, 5200], [0.16, 2600]], dur: 0.17, kind: 'bp', q: 0.9, vol: 1.1, am: [70, 0.6] }); k.taiko({ kind: 'pon', rate: 1.5, vol: 0.5 }); }, { gap: 0.04 });
registerSfx('po_open0', (k) => { k.mallet({ kind: 'dorei', f: k.deg(4), at: 0.03, vol: 0.9, rev: 0.6 }); }, { gap: 0.04 });
registerSfx('po_open1', (k) => { k.mallet({ kind: 'dorei', f: k.deg(7), at: 0.03, vol: 0.9, rev: 0.6 }); }, { gap: 0.04 });
registerSfx('po_tsunagu', (k) => { [4, 7, 9, 11].forEach((n, i) => k.mallet({ kind: 'dorei', f: k.deg(n), at: 0.03 + i * 0.045, vol: 0.85, rev: 0.7 })); }, { gap: 0.08 });
registerSfx('po_pechi', (k) => { k.noise({ f: 1300, dur: 0.05, kind: 'bp', q: 1.2, vol: 1.2 }); k.boing({ f: 300, to: 170, dur: 0.13, vol: 0.5 }); }, { gap: 0.05 });
registerSfx('po_supon', (k) => { k.boing({ f: 210, to: 760, dur: 0.15, vol: 0.9 }); k.noise({ f: [[0, 500], [0.12, 3000]], dur: 0.15, q: 1, vol: 0.7 }); }, { gap: 0.03 });
registerSfx('po_deru', (k) => { k.taiko({ kind: 'pon', rate: 1.2, vol: 0.8 }); k.mallet({ kind: 'dorei', f: k.deg(5), vol: 0.5, rev: 0.4 }); }, { gap: 0.03 });
registerSfx('po_dangan', (k) => { k.noise({ f: [[0, 600], [0.06, 3600], [0.4, 700]], dur: 0.44, q: 0.8, vol: 1.3 }); k.taiko({ kind: 'oo', rate: 1.3, vol: 0.9 }); k.flute({ kind: 'fue', f: 700, to: 1500, dur: 0.24, breath: 0.6, vol: 0.5 }); }, { gap: 0.08 });
registerSfx('po_yuka', (k) => { k.flute({ kind: 'fue', f: 1100, to: 260, dur: 0.42, breath: 0.4, vol: 0.8 }); k.voice({ say: 'a', dur: 0.24, pitch: [[0, 620], [1, 330]], vol: 0.6 }); }, { gap: 0.15 });
registerSfx('po_sode', (k) => { k.noise({ f: [[0, 500], [0.1, 1700], [0.24, 800]], dur: 0.26, kind: 'bp', q: 0.8, vol: 0.9 }); k.taiko({ kind: 'ta', rate: 0.7, vol: 0.4 }); }, { gap: 0.1 });
registerSfx('po_miri', (k) => { k.creak({ f: 420, to: 260, dur: 0.07, vol: 0.5 }); k.noise({ f: 3000, dur: 0.04, vol: 0.4 }); }, { gap: 0.06 });
registerSfx('po_yabure', (k) => { k.noise({ f: [[0, 700], [0.08, 4600], [0.4, 1300]], dur: 0.42, kind: 'bp', q: 0.7, vol: 1.4, am: [46, 0.6] }); k.taiko({ kind: 'oo', rate: 1.2, vol: 0.8 }); }, { gap: 0.06 });
registerSfx('po_haru', (k) => { k.noise({ f: [[0, 2600], [0.1, 1100]], dur: 0.13, vol: 0.5 }); k.wood({ kind: 'clap', vol: 0.6 }); }, { gap: 0.08 });
registerSfx('po_kuru', (k) => { k.wood({ kind: 'knock', rate: 0.75, vol: 0.9 }); k.wood({ kind: 'hyoshi', at: 0.05, vol: 0.5 }); }, { gap: 0.06 });
registerSfx('po_nuku', (k) => { k.noise({ f: [[0, 1100], [0.05, 5000]], dur: 0.12, kind: 'bp', q: 0.8, vol: 1.2 }); k.taiko({ kind: 'pon', vol: 0.9 }); k.mallet({ kind: 'dorei', f: k.deg(2), vol: 0.7, rev: 0.3 }); }, { gap: 0.02 });
registerSfx('po_rin', (k) => { k.bell({ kind: 'suzu', vol: 1.2 }); k.mallet({ kind: 'tekkin', f: k.deg(9), vol: 0.8, rev: 0.5 }); }, { gap: 0.05 });
registerSfx('po_agaru', (k) => { k.taiko({ kind: 'oo', rate: 0.6, vol: 1.3 }); k.noise({ f: [[0, 90], [0.8, 420]], dur: 1.1, kind: 'lp', vol: 1.2, env: 'swell' }); });
registerSfx('po_don', (k) => { k.taiko({ kind: 'oo', rate: 0.95, vol: 1.2 }); k.noise({ f: [[0, 900], [0.2, 200]], dur: 0.24, kind: 'lp', vol: 1 }); }, { gap: 0.05 });
registerSfx('po_bisha', (k) => { k.noise({ f: [[0, 2200], [0.1, 500]], dur: 0.2, kind: 'lp', vol: 1.3 }); k.grains({ kind: 'wood', dur: 0.16, n: 6, vol: 0.4 }); }, { gap: 0.05 });
registerSfx('po_hikaru', (k) => { k.bell({ kind: 'chan', vol: 0.5 }); k.mallet({ kind: 'dorei', f: k.deg(7), vol: 0.6 }); }, { gap: 0.08 });
registerSfx('po_tomaru', (k) => { k.wood({ kind: 'hyoshi', vol: 1.1 }); }, { gap: 0.08 });
registerSfx('po_kaesu', (k) => { k.boing({ f: 260, to: 620, dur: 0.18, vol: 0.9 }); k.wood({ kind: 'clap', vol: 1.1 }); k.voice({ say: 'e', dur: 0.14, pitch: [[0, 300], [1, 460]], growl: 0.5, vol: 0.7 }); }, { gap: 0.08 });
registerSfx('po_gong', (k) => { k.bell({ kind: 'gong', rate: 1.5, dur: 1.4, vol: 1, rev: 0.4 }); k.taiko({ kind: 'shime', vol: 0.9 }); }, { gap: 0.06 });
registerSfx('po_hanabi', (k) => { k.taiko({ kind: 'oo', rate: 0.7, vol: 1.5 }); k.grains({ kind: 'stone', dur: 0.9, n: 30, vol: 0.9 }); [0, 4, 7, 9].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 5), at: 0.12 + i * 0.07, vol: 0.9, rev: 0.5 })); });
registerSfx('po_dosun', (k) => { k.taiko({ kind: 'oo', rate: 0.85, vol: 0.9 }); }, { gap: 0.1 });
registerSfx('po_kage', (k) => { k.tone({ f: [[0, 120], [0.5, 90]], dur: 0.6, type: 'triangle', vol: 0.9 }); }, { gap: 0.1 });
registerSfx('po_kimeta', (k) => { k.wood({ kind: 'hyoshi', vol: 1.2 }); k.taiko({ kind: 'shime', at: 0.08, vol: 0.9 }); }, { gap: 0.1 });
registerSfx('po_doshin', (k) => { k.taiko({ kind: 'oo', rate: 0.6, vol: 1.6 }); k.noise({ f: [[0, 340], [0.3, 70]], dur: 0.4, kind: 'lp', vol: 1.4 }); }, { gap: 0.08 });
registerSfx('po_suka', (k) => { k.voice({ say: 'nya', dur: 0.2, pitch: [[0, 420], [1, 560]], vol: 0.7 }); k.noise({ f: [[0, 2000], [0.2, 600]], dur: 0.2, vol: 0.5 }); }, { gap: 0.1 });
registerSfx('po_nyaa', (k) => { k.voice({ say: 'nyaa', dur: 0.7, pitch: [[0, 380], [0.2, 760], [1, 300]], size: 1.3, growl: 0.6, vol: 1.5, rev: 0.3 }); k.taiko({ kind: 'oo', vol: 1.1 }); k.bell({ kind: 'chappa', vol: 0.6 }); }, { gap: 0.2 });
registerSfx('po_mimi', (k) => { k.voice({ say: 'u', dur: 0.3, pitch: [[0, 160], [1, 200]], growl: 0.8, size: 1.4, vol: 0.8 }); }, { gap: 0.2 });
registerSfx('po_guru', (k) => { k.voice({ say: 'nya', dur: 0.24, pitch: [[0, 700], [1, 420]], vol: 0.9 }); k.boing({ f: 300, to: 600, dur: 0.2, vol: 0.6 }); }, { gap: 0.1 });
registerSfx('po_goon', (k) => { k.bell({ kind: 'gong', rate: 0.75, dur: 3.2, vol: 1.6, rev: 0.6 }); k.taiko({ kind: 'oo', rate: 0.8, vol: 1.1 }); }, { gap: 0.1 });

// ── 粒 ──
registerShape('po_shihen', {
  hw: 9, hh: 7, frames: 3,
  draw(g, f, t) {
    // 破れた障子紙のかけら
    g.fillStyle = t.main;
    g.beginPath();
    const P = [[-7, -4, -1, -6, 7, -3, 4, 5, -3, 3], [-6, -5, 6, -4, 7, 3, 0, 1, -5, 5], [-8, 0, -2, -5, 8, -1, 3, 5]][f];
    for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]);
    g.fill();
    g.strokeStyle = t.dark;
    g.lineWidth = 1.2;
    g.stroke();
  },
});
/** 紙のかけら。a=向き(ラジアン) b=数 */
registerPart('po_kami', (k, x, y, a = -Math.PI / 2, b = 9) => {
  for (let i = 0; i < b; i++) {
    const p = k.add('po_shihen', KAMI, x + k.r(-16, 16), y + k.r(-5, 5), k.r(0.6, 1.3));
    k.shoot(p, a + k.r(-0.9, 0.9), k.r(90, 330));
    p.g = 420;
    p.drag = 2.4;
    p.rot = k.r(0, 6);
    p.vr = k.r(-8, 8);
    p.vf = k.r(5, 12);
    p.sway = 40;
    p.swayF = k.r(2, 4);
    p.frame = i % 3;
    p.size = k.r(0.6, 1.2);
  }
});
/** 墨の飛沫。a=向き b=数 */
registerPart('po_shibuki', (k, x, y, a = -Math.PI / 2, b = 10) => {
  for (let i = 0; i < b; i++) {
    const p = k.add('streak', i % 4 ? SUMI : '#5b5566', x + k.r(-6, 6), y + k.r(-6, 6), k.r(0.3, 0.65));
    const q = a + k.r(-0.7, 0.7);
    k.shoot(p, q, k.r(120, 420));
    p.g = 700;
    p.rot = q;
    p.aim = true;
    p.size = k.r(0.6, 1.3);
  }
});
/** 色の輪と線。a=人 b=強さ */
registerPart('po_wa', (k, x, y, a = 0, b = 1) => {
  const c = COL[a] ?? COL[2];
  k.ring(x, y, 34 + b * 20, c, 0.32, 5);
  k.ring(x, y, 20 + b * 12, KAMI, 0.24, 3);
  for (let i = 0; i < 6 + b * 4; i++) {
    const p = k.add('streak', i % 2 ? c : COL_L[a] ?? COL_L[2], x, y, k.r(0.2, 0.4));
    const q = (i / (6 + b * 4)) * Math.PI * 2 + k.r(-0.2, 0.2);
    k.shoot(p, q, k.r(140, 260 + b * 80));
    p.rot = q;
    p.drag = 3;
    p.size = k.r(0.6, 1.1);
  }
});

// ── 縁の力 ──
const ANG = [-Math.PI / 2, Math.PI / 2, Math.PI, 0]; // 口の向き f c l r
registerFxLook('po_shot', (f, x, y, i, a) => { f.play('po_shot', 0.9, i ? 1.12 : 1); f.emit('po_kami', x + Math.cos(a) * 18, y + Math.sin(a) * 18, a, 2); f.squash(i, -4); });
registerFxLook('po_close', (f, x, y) => { f.emit('smoke', x, y); });
registerFxLook('po_miss', (f, x, y, i) => { f.play('po_pechi', 1, i ? 1.1 : 0.95); f.emit('dust', x, y); });
registerFxLook('po_open', (f, x, y, i, b) => {
  const a = ANG[b & 3];
  const pair = b >= 4;
  f.play('po_biri', 1);
  f.play(pair ? 'po_tsunagu' : i ? 'po_open1' : 'po_open0', 0.9);
  f.emit('po_kami', x, y, a, pair ? 14 : 9);
  f.emit('po_wa', x, y, i, pair ? 1.4 : 0.6);
  f.shake(pair ? 3 : 1.6);
});
registerFxLook('po_yuka', (f, x, y, i) => { f.play('po_yuka', 0.9, i ? 1.15 : 1); f.emit('sweat', x, y); });
registerFxLook('po_go', (f, x, y, i, v) => {
  f.play('po_supon', 0.6 + Math.min(0.5, v / 30), 0.85 + Math.min(0.4, v / 40));
  f.emit('po_wa', x, y, i, 0.4);
  if (i < 2) f.squash(i, 9);
});
registerFxLook('po_out', (f, x, y, i, run) => {
  f.play('po_deru', 0.8, Math.pow(2, Math.min(14, run - 1) / 12));
  f.emit('po_wa', x, y, i, Math.min(2, 0.6 + run * 0.12));
  f.emit('po_kami', x, y, -Math.PI / 2, 4);
  if (i < 2) f.squash(i, 10);
  f.shake(2);
});
registerFxLook('po_bul', (f, x, y, i) => { f.play('po_dangan', 1); f.emit('po_wa', x, y, i, 2); f.emit('po_shibuki', x, y, -Math.PI / 2, 8); f.shake(6); });
registerFxLook('po_sode', (f, x, y, i) => { f.play('po_sode', 0.9, i ? 1.1 : 1); f.emit('wind', x, y); f.squash(i, -6); });

// ── 部品 ──
registerFxLook('po_miri', (f, x, y, q) => { f.play('po_miri', 0.5 + q * 0.6, 1 + q * 0.7); f.emit('po_kami', x, y + 16, Math.PI / 2, 1); });
registerFxLook('po_yabure', (f, x, y, w) => { f.play('po_yabure'); f.emit('po_kami', x - w * 0.25, y, -Math.PI / 2, 10); f.emit('po_kami', x + w * 0.25, y, -Math.PI / 2, 10); f.shake(4); });
registerFxLook('po_haru', (f, x, y) => { f.play('po_haru', 0.6); f.emit('sparkle', x, y); });
registerFxLook('po_kuru', (f, x, y, w) => { f.play('po_kuru', 0.6, w ? 1.3 : 0.85); f.emit('dust', x, y); });
registerFxLook('po_nuku', (f, x, y, dir, n) => { f.play('po_nuku', 1, Math.pow(2, Math.min(16, n - 1) / 12)); f.emit('po_kami', x, y, dir > 0 ? 0 : Math.PI, 12); f.shake(2 + Math.min(6, n * 0.5)); });
registerFxLook('po_rin', (f, x, y, _i, n) => { f.play('po_rin', 1, 1 + Math.min(6, n - 1) * 0.06); f.emit('sparkle', x, y); f.emit('ring', x, y); });
registerFxLook('po_agaru', (f) => { f.play('po_agaru'); f.shake(7); });
registerFxLook('po_don', (f, x, y, vx, vy) => { f.play('po_don'); f.emit('po_shibuki', x, y, Math.atan2(vy, vx), 10); f.shake(3); });
registerFxLook('po_bisha', (f, x, y) => { f.play('po_bisha'); f.emit('po_shibuki', x, y, -Math.PI / 2, 14); f.shake(2.5); });
registerFxLook('po_nerau', (f) => { f.play('po_hikaru', 0.6, 0.8); });
registerFxLook('po_tomaru', (f) => { f.play('po_tomaru', 0.9); });
registerFxLook('po_hikaru', (f, x, y) => { f.play('po_hikaru', 0.8); f.emit('sparkle', x, y); });
registerFxLook('po_hanabi', (f, x, y) => { f.play('po_hanabi'); f.emit('confetti', x, y); f.emit('po_shibuki', x, y, -Math.PI / 2, 24); f.shake(10); });
registerFxLook('po_kaesu', (f, x, y, n) => { f.play('po_kaesu', 1, 1 + n * 0.06); f.emit('po_wa', x, y, 2, 1); f.shake(4); });
registerFxLook('po_gong', (f, x, y, lit) => { f.play('po_gong', lit ? 1 : 0.5, lit ? 1 : 0.8); if (lit) f.emit('star', x, y); f.emit('ring', x, y); f.shake(lit ? 6 : 2); });
registerFxLook('po_dosun', (f, x, y) => { f.play('po_dosun'); f.emit('dust', x, y); f.shake(4); });
registerFxLook('po_tako', (f, x, y) => { f.play('po_gong', 0.8, 1.3); f.emit('star', x, y); f.shake(3); });
registerFxLook('po_ochiru', (f, x, y) => { f.play('po_yabure', 0.8); f.emit('confetti', x, y); });

// ── ボス ──
registerFxLook('po_kage', (f) => { f.play('po_kage', 0.9); });
registerFxLook('po_kimeta', (f, x, y) => { f.play('po_kimeta'); f.emit('dust', x, y); });
registerFxLook('po_suka', (f, x, y) => { f.play('po_suka'); f.emit('smoke', x, y); });
registerFxLook('po_doshin', (f, x, y) => { f.play('po_doshin'); f.emit('dust', x - 30, y); f.emit('dust', x + 30, y); f.shake(11); });
registerFxLook('po_nyaa', (f, x, y) => { f.play('po_nyaa'); f.emit('star', x, y); f.emit('po_kami', x, y, -Math.PI / 2, 20); f.shake(12); });
registerFxLook('po_nyan_end', (f, x, y) => { f.play('po_hanabi'); f.emit('confetti', x, y); f.shake(14); });
registerFxLook('po_koke', (f, x, y, i) => { f.play('po_pechi', 0.9, 0.7); f.emit('star', x, y); f.squash(i, -10); });
registerFxLook('po_shippo', (f) => { f.play('po_sode', 1, 0.6); });
registerFxLook('po_mimi', (f) => { f.play('po_mimi'); });
registerFxLook('po_kao', (f, x, y) => { f.play('po_biri', 1, 0.7); f.emit('po_kami', x, y, Math.PI / 2, 14); f.shake(4); });
registerFxLook('po_toro', (f, x, y) => { f.play('po_bisha', 1, 0.7); f.emit('po_shibuki', x, y, -Math.PI / 2, 16); });
registerFxLook('po_goon', (f, x, y) => { f.play('po_goon'); f.emit('po_wa', x, y, 2, 3); f.emit('break', x, y); f.shake(14); });
registerFxLook('po_guru', (f, x, y, n) => { f.play('po_guru', 0.9, 1 + n * 0.1); f.emit('po_wa', x, y, 2, 1); });
registerFxLook('po_oni', (f) => { f.play('po_nyaa', 1, 0.6); f.shake(12); });
registerFxLook('po_oni_step', (f) => { f.play('po_doshin', 0.6); f.shake(5); });
registerFxLook('po_tsukiyo', (f, x, y) => {
  // 屋根を突き破って夜空へ。紙が花びらのように散る
  f.play('po_hanabi');
  for (let j = -3; j <= 3; j++) f.emit('po_kami', x + j * 26, y - 10, -Math.PI / 2 + j * 0.16, 12);
  f.emit('sparkle', x, y - 40, 20);
  f.shake(13);
});
registerFxLook('po_ageru', (f) => { f.play('po_haru', 1); });
registerFxLook('po_pofu', (f, x, y, i) => { f.play('po_sode', 1.2, 0.7); f.play('po_mimi', 0.7, i ? 1.3 : 1.1); f.emit('smoke', x, y); f.emit('dust', x, y); f.shake(4); });
