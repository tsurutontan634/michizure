// 4章 出来事(fx)ごとの音・粒・揺れ。音はここで合成して登録する
import { PAL, fade } from '../../art/ink.ts';
import { registerPart, registerShape } from '../../art/parts.ts';
import { text } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import { registerFxLook } from '../look.ts';

// ── 音 ──
registerSfx('sz_pre', (k) => { k.boing({ f: 150, to: 240, dur: 0.12, vol: 0.5 }); k.noise({ f: [[0, 400], [0.12, 1500]], dur: 0.13, kind: 'bp', q: 1.2, vol: 0.4 }); }, { gap: 0.05 });
registerSfx('sz_puku', (k) => {
  // ぷくう → ぼんっ
  k.boing({ f: 130, to: 420, dur: 0.26, wob: [14, 0.2], vol: 1.1 });
  k.taiko({ kind: 'pon', rate: 0.8, at: 0.1, vol: 1 });
  k.voice({ say: 'mu', dur: 0.18, pitch: [[0, 260], [1, 200]], size: 1.3, vol: 0.5 });
}, { gap: 0.04 });
registerSfx('sz_shibo', (k) => {
  // 風船がしぼむ
  k.flute({ kind: 'fue', f: 700, to: 1500, dur: 0.2, breath: 0.7, vol: 0.55 });
  k.noise({ f: [[0, 1500], [0.24, 4200]], dur: 0.26, kind: 'bp', q: 1, vol: 0.4 });
}, { gap: 0.04 });
registerSfx('sz_manpuku', (k) => { k.voice({ say: 'ue', dur: 0.26, pitch: [[0, 170], [0.4, 120], [1, 95]], size: 1.4, growl: 0.8, vol: 1.1 }); k.taiko({ kind: 'pon', rate: 0.7, vol: 0.6 }); }, { gap: 0.1 });
registerSfx('sz_tsukae', (k) => { k.creak({ f: 260, to: 180, dur: 0.18, vol: 0.8 }); k.boing({ f: 300, to: 200, dur: 0.16, vol: 0.6 }); }, { gap: 0.08 });
registerSfx('sz_gachin', (k) => { k.bell({ kind: 'clank', vol: 1 }); k.wood({ kind: 'hyoshi', vol: 1.1 }); k.boing({ f: 420, to: 180, dur: 0.24, vol: 0.7 }); }, { gap: 0.05 });
registerSfx('sz_dosun', (k) => {
  k.taiko({ kind: 'oo', rate: 0.95, vol: 1.2 });
  k.noise({ f: [[0, 320], [0.2, 80]], dur: 0.26, kind: 'lp', vol: 1 });
}, { gap: 0.04 });
registerSfx('sz_dogon', (k) => {
  k.taiko({ kind: 'oo', rate: 0.7, vol: 1.6 });
  k.noise({ f: [[0, 420], [0.4, 60]], dur: 0.5, kind: 'lp', vol: 1.5 });
  k.grains({ kind: 'stone', dur: 0.4, n: 14, vol: 0.8 });
}, { gap: 0.05 });
registerSfx('sz_mugyu', (k) => { k.voice({ say: 'gu', dur: 0.2, pitch: [[0, 300], [1, 160]], vol: 0.9 }); k.boing({ f: 240, to: 120, dur: 0.16, vol: 0.7 }); }, { gap: 0.1 });
registerSfx('sz_ishi_on', (k) => { k.grains({ kind: 'stone', dur: 0.16, n: 6, vol: 0.8 }); k.taiko({ kind: 'oo', rate: 1.2, vol: 0.8 }); k.wood({ kind: 'knock', rate: 0.7, vol: 0.8 }); }, { gap: 0.08 });
registerSfx('sz_ishi_off', (k) => { k.grains({ kind: 'stone', dur: 0.12, n: 4, vol: 0.5 }); k.boing({ f: 200, to: 320, dur: 0.12, vol: 0.4 }); }, { gap: 0.08 });
registerSfx('sz_karui', (k) => { k.wood({ kind: 'knock', rate: 1.6, vol: 0.5 }); k.voice({ say: 'u', dur: 0.1, pitch: 460, vol: 0.3 }); }, { gap: 0.2 });
registerSfx('sz_ware', (k) => { k.creak({ f: 140, to: 80, dur: 0.16, vol: 0.9 }); k.grains({ kind: 'wood', dur: 0.4, n: 16, vol: 1.1 }); k.taiko({ kind: 'oo', rate: 1.1, vol: 0.9 }); }, { gap: 0.03 });
registerSfx('sz_miri', (k) => { k.creak({ f: 200, to: 130, dur: 0.18, vol: 0.8 }); }, { gap: 0.1 });
registerSfx('sz_iga', (k) => { k.grains({ kind: 'wood', dur: 0.08, n: 3, rate: 1.4, vol: 0.6 } as never); }, { gap: 0.08 });
registerSfx('sz_suzu', (k) => { k.bell({ kind: 'suzu', vol: 1.2 }); k.mallet({ kind: 'tekkin', f: k.deg(9), vol: 0.7, rev: 0.3 }); k.mallet({ kind: 'tekkin', f: k.deg(12), at: 0.07, vol: 0.6, rev: 0.3 }); }, { gap: 0.08 });
registerSfx('sz_hashi', (k) => { [0, 2, 4, 7].forEach((n, i) => k.wood({ kind: 'knock', rate: 1 + n * 0.08, at: i * 0.05, vol: 0.8 })); }, { gap: 0.08 });
registerSfx('sz_fuigo', (k) => { k.taiko({ kind: 'oo', rate: 0.9, vol: 1 }); k.noise({ f: [[0, 300], [0.12, 2200], [0.7, 700]], dur: 0.75, env: 'swell', vol: 1.2 }); }, { gap: 0.1 });
registerSfx('sz_toppu', (k) => { k.noise({ f: [[0, 300], [0.3, 1700], [1.4, 500]], dur: 1.6, env: 'swell', vol: 1 }); k.flute({ kind: 'noh', f: 520, to: 640, dur: 0.7, breath: 0.9, vol: 0.3 }); }, { gap: 0.4 });
registerSfx('sz_updraft', (k) => { k.noise({ f: [[0, 400], [0.6, 2100]], dur: 0.9, env: 'swell', vol: 0.7 }); }, { gap: 0.2 });
registerSfx('sz_tobu', (k) => { k.voice({ say: 'ai', dur: 0.4, pitch: [[0, 520], [0.4, 900], [1, 700]], size: 0.7, vol: 0.9 }); k.noise({ f: [[0, 700], [0.3, 2500]], dur: 0.35, vol: 0.6 }); }, { gap: 0.1 });
registerSfx('sz_kane', (k) => { k.bell({ kind: 'gong', rate: 0.85, dur: 3.2, vol: 1.6, rev: 0.6 }); k.taiko({ kind: 'oo', rate: 0.8, vol: 1.2 }); k.voice({ say: 'o', dur: 0.3, pitch: [[0, 700], [1, 300]], size: 0.7, at: 0.05, vol: 0.7 }); });
registerSfx('sz_kabu', (k) => { k.bell({ kind: 'clank', rate: 1.3, vol: 0.7 }); k.voice({ say: 'i', dur: 0.12, pitch: [[0, 900], [1, 500]], size: 0.6, vol: 0.7 }); k.taiko({ kind: 'pon', vol: 0.8 }); }, { gap: 0.03 });
registerSfx('sz_tai', (k) => { k.horn({ kind: 'tuba', f: 147, from: 110, dur: 0.5, vol: 0.6 }); k.taiko({ kind: 'shime', at: 0.2, vol: 0.6 }); k.taiko({ kind: 'shime', at: 0.35, vol: 0.6 }); }, { gap: 0.4 });
registerSfx('sz_goro', (k) => { k.noise({ f: 150, dur: 0.22, kind: 'lp', vol: 0.9, am: [18, 0.6] }); k.taiko({ kind: 'oo', rate: 0.6, vol: 0.35 }); }, { gap: 0.12 });
registerSfx('sz_ukeru', (k) => { k.taiko({ kind: 'oo', rate: 0.85, vol: 1.3 }); k.grains({ kind: 'stone', dur: 0.3, n: 10, vol: 0.9 }); k.voice({ say: 'nu', dur: 0.36, pitch: [[0, 150], [1, 190]], size: 1.4, growl: 0.7, vol: 0.9 }); }, { gap: 0.1 });
registerSfx('sz_kudake', (k) => { k.grains({ kind: 'stone', dur: 0.8, n: 34, vol: 1.3 }); k.taiko({ kind: 'oo', rate: 0.65, vol: 1.5 }); }, { gap: 0.1 });
registerSfx('sz_mochi', (k) => { k.voice({ say: 'yo', dur: 0.2, pitch: [[0, 170], [0.6, 260], [1, 230]], size: 1.3, vol: 0.9 }); k.noise({ f: [[0, 500], [0.18, 1600]], dur: 0.2, vol: 0.4 }); }, { gap: 0.05 });
registerSfx('sz_poi', (k) => { k.noise({ f: [[0, 500], [0.14, 3000], [0.35, 900]], dur: 0.38, vol: 0.9 }); k.voice({ say: 'wa', dur: 0.4, pitch: [[0, 480], [0.3, 860], [1, 620]], size: 0.65, at: 0.04, vol: 0.9 }); k.taiko({ kind: 'pon', vol: 0.9 }); }, { gap: 0.05 });
registerSfx('sz_kyatchi', (k) => { k.taiko({ kind: 'pon', rate: 1.2, vol: 1.2 }); [0, 4, 7].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 5), at: i * 0.05, vol: 0.8, rev: 0.3 })); }, { gap: 0.05 });
registerSfx('sz_suka', (k) => { k.flute({ kind: 'fue', f: 820, to: 300, dur: 0.34, breath: 0.9, vol: 0.6 }); k.noise({ f: [[0, 2000], [0.3, 500]], dur: 0.3, vol: 0.4 }); }, { gap: 0.08 });
registerSfx('sz_jita', (k) => { k.voice({ say: 'ia', dur: 0.12, pitch: [[0, 800], [1, 980]], size: 0.6, vol: 0.7 }); k.wood({ kind: 'knock', rate: 1.8, vol: 0.4 }); }, { gap: 0.05 });
registerSfx('sz_kinko', (k) => { k.bell({ kind: 'clank', rate: 1.6, vol: 0.9 }); k.bell({ kind: 'suzu', vol: 0.5 }); }, { gap: 0.05 });
registerSfx('sz_pin', (k) => { k.wood({ kind: 'hyoshi', rate: 1.1, vol: 0.9 }); k.boing({ f: 380, to: 620, dur: 0.1, vol: 0.4 }); }, { gap: 0.03 });
registerSfx('sz_batan', (k) => { k.wood({ kind: 'clap', rate: 0.7, vol: 1.2 }); k.taiko({ kind: 'oo', vol: 1 }); }, { gap: 0.05 });
registerSfx('sz_kine', (k) => { k.wood({ kind: 'knock', rate: 0.6, vol: 1 }); k.taiko({ kind: 'oo', rate: 1.2, vol: 0.7 }); }, { gap: 0.1 });
registerSfx('sz_gyoji', (k) => { k.wood({ kind: 'hyoshi', vol: 1.2 }); k.voice({ say: 'aoi', dur: 0.6, pitch: [[0, 330], [0.5, 460], [1, 380]], growl: 0.4, vol: 0.9 }); }, { gap: 0.2 });
registerSfx('sz_oz_koe', (k) => { k.voice({ say: 'uo', dur: 0.7, pitch: [[0, 80], [0.4, 130], [1, 65]], size: 1.6, growl: 1, vol: 1.6, rev: 0.4 }); }, { gap: 0.2 });
registerSfx('sz_oz_su', (k) => { k.noise({ f: [[0, 300], [1.6, 1500], [3.6, 600]], dur: 3.8, env: 'swell', vol: 1.2 }); k.voice({ say: 'u', dur: 1.4, pitch: [[0, 90], [1, 200]], size: 1.6, vol: 0.7 }); }, { gap: 0.5 });
registerSfx('sz_oz_goku', (k) => { k.boing({ f: 300, to: 70, dur: 0.34, vol: 1.3 }); k.taiko({ kind: 'oo', rate: 0.8, vol: 0.9 }); }, { gap: 0.1 });
registerSfx('sz_oz_bon', (k) => { k.taiko({ kind: 'oo', rate: 0.55, vol: 1.8 }); k.boing({ f: 90, to: 700, dur: 0.4, vol: 1.3 }); k.grains({ kind: 'wood', dur: 0.6, n: 22, vol: 1 }); k.voice({ say: 'aia', dur: 0.8, pitch: [[0, 260], [0.3, 360], [1, 110]], size: 1.5, vol: 1.4, rev: 0.4 }); });

// ── 粒 ──
const COL = [PAL.michi, PAL.zure, PAL.gold] as const;
registerShape('sz_kome', {
  hw: 8, hh: 6, frames: 1,
  draw(g, _f, t) {
    g.fillStyle = t.dark;
    g.beginPath();
    g.ellipse(0, 0, 6.4, 3.8, 0, 0, 7);
    g.fill();
    g.fillStyle = t.main;
    g.beginPath();
    g.ellipse(-0.6, -0.5, 5.4, 2.9, 0, 0, 7);
    g.fill();
  },
});
/** 米つぶがはじける。b=数 */
registerPart('sz_tsubu', (k, x, y, _a = 0, b = 10) => {
  for (let i = 0; i < b; i++) {
    const p = k.add('sz_kome', PAL.rice, x + k.r(-10, 10), y + k.r(-10, 10), k.r(0.4, 0.8));
    k.shoot(p, k.r(-Math.PI, 0), k.r(90, 300));
    p.g = 700;
    p.rot = k.r(0, 6);
    p.vr = k.r(-9, 9);
    p.size = k.r(0.7, 1.2);
    p.front = true;
  }
});
/** 足元を左右へ走る土けむり。b=届く長さ */
registerPart('sz_kemuri', (k, x, y, _a = 0, b = 100) => {
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) {
    const p = k.add('puff', i % 2 ? PAL.paper : PAL.paperD, x + d * 14, y - 5, k.r(0.35, 0.65));
    p.vx = d * b * k.r(1.4, 3.6);
    p.vy = k.r(-50, -8);
    p.drag = 3.2;
    p.size = k.r(0.5, 1.15);
    p.grow = 1.5;
    p.fade = true;
  }
});
const WORDS = ['どすん!', 'ガチン!', 'ぎゅうぎゅう', '満腹!', 'むぎゅっ', 'どっしーん!!', 'おっとっと', 'すかっ', 'ごーん!!', 'ナイス!', 'かるい…', 'ひゅるる〜'];
/** 書き文字。a=WORDS の番号 b=色 0ミチ 1ヅレ 2金 */
registerPart('sz_moji', (k, x, y, a = 0, b = 2) => {
  const w = WORDS[a] ?? '';
  const v = k.view;
  const big = a === 5 || a === 8 ? 34 : a === 10 ? 17 : 23;
  const p = k.draw((c, q) => {
    const u = Math.min(1, q.t / 0.12);
    const s = u < 1 ? 0.5 + u * 0.75 : 1 + 0.25 * Math.max(0, 1 - (q.t - 0.12) / 0.1);
    c.save();
    c.translate(0, -18 * u); // 位置は、呼ぶ側が合わせてある
    c.rotate(q.a);
    c.scale(s, s);
    text(c, w, 0, 0, { size: big, align: 'center', base: 'middle', color: b === 2 ? PAL.goldL : PAL.paperL, stroke: b === 0 ? PAL.michiD : b === 1 ? PAL.zureD : PAL.ink, strokeW: 4, alpha: Math.min(1, (q.life - q.t) / 0.16) });
    c.restore();
  }, Math.max(v.x0 + 70, Math.min(v.x1 - 70, x)), Math.max(v.y0 + 60, y), a === 5 || a === 8 ? 1.1 : 0.75);
  p.a = k.r(-0.12, 0.12);
  p.top = true;
  p.front = true;
});
/** 俵と石のかけら */
registerPart('sz_kakera', (k, x, y, a = 0, b = 60) => {
  for (let i = 0; i < 12; i++) {
    const p = k.add(i % 3 ? 'chunk' : 'plank', a ? '#8d8496' : '#b98a4c', x + k.r(-b / 2, b / 2), y + k.r(-8, 8), k.r(0.6, 1.1));
    k.shoot(p, k.r(-2.7, -0.4), k.r(90, 330));
    p.g = 1000;
    p.rot = k.r(0, 6);
    p.vr = k.r(-10, 10);
    p.size = k.r(0.6, 1.2);
  }
});
void fade;

// ── 力 ──
registerFxLook('sz_pre', (f, x, y, i) => { f.play('sz_pre', 0.9); f.squash(i, -7); f.squash(1 - i, 5); f.emit('ring', x, y, 22); });
registerFxLook('sz_grow', (f, x, y, i, size) => {
  f.play('sz_puku', 1, size > 0 ? 0.8 : 1.1);
  f.emit('smoke', x, y - 20);
  f.emit('sz_tsubu', x, y - 30, i, size > 0 ? 14 : 8);
  f.emit('ring', x, y - 28, size > 0 ? 62 : 38);
  if (size > 0) f.emit('sz_kemuri', x, y, i, 60);
  f.squash(i, 14);
  f.shake(size > 0 ? 4 : 1.5);
});
registerFxLook('sz_shrink', (f, x, y, i, size) => { f.play('sz_shibo', 0.9, size < 0 ? 1.25 : 1); f.emit('sweat', x, y - 10); f.emit('sz_tsubu', x, y, i, 5); f.squash(i, -14); });
registerFxLook('sz_full', (f, x, y, i) => { f.play('sz_manpuku'); f.emit('sz_moji', x, y - 14, 3, i); f.squash(i, 8); });
registerFxLook('sz_jam', (f, x, y, i) => { f.play('sz_tsukae'); f.emit('sz_moji', x, y - 20, 2, i); f.emit('sweat', x, y - 14); f.squash(i, -9); });
registerFxLook('sz_gachin', (f, x, y) => { f.play('sz_gachin'); f.emit('star', x, y); f.emit('ring', x, y, 46); f.emit('sz_moji', x, y - 34, 1, 2); f.squash(0, 12); f.squash(1, 12); f.shake(5); });
registerFxLook('sz_mugyu', (f, x, y, i) => { f.play('sz_mugyu'); f.emit('sz_moji', x + 34, y - 4, 4, i); f.emit('star', x, y); f.squash(i, -16); f.shake(2); });
registerFxLook('sz_stomp0', (f, _x, _y, i) => { f.play('sz_pre', 0.7, 0.8); f.squash(i, 9); });
registerFxLook('sz_dosun', (f, x, y, i, v) => {
  const hard = v >= 3;
  f.play(hard ? 'sz_dogon' : 'sz_dosun', Math.min(1.2, 0.8 + v * 0.05));
  f.emit('sz_kemuri', x, y, i, hard ? 150 : 90);
  f.emit('ring', x, y, hard ? 74 : 40);
  if (hard && i < 2) f.emit('sz_moji', x, y - 80, v >= 7 ? 5 : 0, i);
  f.squash(i, -16);
  if (i < 2) f.squash(1 - i, 6);
  f.shake(hard ? Math.min(11, 5 + v * 0.5) : 4);
});
registerFxLook('sz_spill', (f, x, y, i) => { f.play('sz_tobu', 0.8); f.emit('sz_moji', x, y - 20, 6, i); f.emit('sweat', x, y); });
registerFxLook('sz_oyagame', (f, x, y) => { f.play('sz_kyatchi'); f.emit('sparkle', x, y); f.emit('ring', x, y, 60); });
registerFxLook('sz_kin', (f, x, y, i) => { f.play('sz_kinko'); f.emit('spark', x, y); f.squash(i, -4); });
registerFxLook('sz_mogaku', (f, x, y, i, n) => { f.play('sz_jita', 0.9, 1 + n * 0.12); f.emit('sweat', x, y - 10); f.squash(i, 12); });
registerFxLook('sz_no', (f, _x, _y, i) => { f.play('sz_karui', 0.7); f.squash(i, 5); });
registerFxLook('sz_hanasu', (f, x, y, i) => { f.play('sz_poi'); f.emit('wind', x, y, 1, 0); f.emit('sz_moji', x, y - 30, 11, i); f.squash(i, 12); });
registerFxLook('sz_roll', (f, x, y, i) => { f.play('sz_poi', 0.9, 0.85); f.emit('sz_kemuri', x, y, i, 50); });
registerFxLook('sz_tame', (f, _x, _y, i) => { f.play('sz_pre', 0.8); f.squash(i, -9); });
registerFxLook('sz_catch', (f, x, y, i) => { f.play('sz_kyatchi'); f.emit('sparkle', x, y); f.emit('ring', x, y, 50); f.emit('sz_moji', x, y - 34, 9, i); f.squash(i, -9); f.squash(1 - i, 14); f.shake(3); });
registerFxLook('sz_hoist', (f, x, y, i) => { f.play('sz_kyatchi'); f.emit('sparkle', x, y); f.squash(i, 9); f.shake(2); });
registerFxLook('sz_miss', (f, x, y, i) => { f.play('sz_suka'); f.emit('sz_moji', x, y - 18, 7, i); f.squash(i, 9); });
registerFxLook('sz_lift', (f, x, y, i) => { f.play('sz_mochi'); f.emit('dust', x, y); f.squash(i, 8); f.squash(1 - i, 10); });
registerFxLook('sz_arm', (f, _x, _y, i) => { f.play('sz_pre', 0.7, 1.3); f.squash(i, 7); });
registerFxLook('sz_tired', (f, x, y, i) => { f.play('sz_manpuku', 0.7, 1.2); f.emit('sweat', x, y - 8); f.emit('sweat', x + 14, y); f.squash(i, -8); });
registerFxLook('sz_put', (f, x, y, i) => { f.play('land', 0.6); f.emit('dust', x, y); f.squash(i, -7); });
registerFxLook('sz_throw', (f, x, y, i, up) => { f.play('sz_poi', 1, up ? 1.15 : 1); f.emit('wind', x, y, up ? 0 : 1, up ? -1 : 0); f.emit('ring', x, y, 40); f.squash(i, 14); f.squash(1 - i, 9); f.shake(3); });
registerFxLook('sz_bonk', (f, x, y, i) => { f.play('headstep'); f.play('sz_tsukae', 0.6); f.emit('star', x, y); f.squash(i, -14); f.shake(2); });
registerFxLook('sz_tako', (f, x, y, i) => { f.play('sz_tobu'); f.emit('wind', x, y, 1, 0); f.squash(i, 12); });
registerFxLook('sz_balljump', (f, x, y) => { f.play('jump0', 0.9, 0.9); f.emit('dust', x, y); });
registerFxLook('sz_ballend', (f, x, y, i) => { f.play('sz_mugyu', 0.8, 1.2); f.emit('star', x, y); f.squash(i, -12); f.shake(3); });
registerFxLook('sz_tobasare', (f, x, y, i) => { f.play('sz_tobu'); f.emit('sweat', x, y); f.emit('sz_moji', x, y - 24, 11, i); });

// ── 部品 ──
registerFxLook('sz_ishi_on', (f, x, y, i) => { f.play('sz_ishi_on'); f.emit('sz_kemuri', x, y, i, 40); f.squash(i, -5); f.shake(2); });
registerFxLook('sz_ishi_off', (f) => f.play('sz_ishi_off'));
registerFxLook('sz_karui', (f, x, y) => { f.play('sz_karui'); f.emit('sz_moji', x, y - 34, 10, 2); });
registerFxLook('sz_hibi', (f, x, y) => { f.play('sz_miri'); f.emit('dust', x, y); });
registerFxLook('sz_ware', (f, x, y, w, fall) => { f.play('sz_ware', 1, 1 - Math.min(0.3, fall * 0.02)); f.emit('sz_kakera', x, y, 0, w); f.emit('sz_kemuri', x, y, 0, 60); f.shake(5); });
registerFxLook('sz_tawara_out', (f, x, y, _w, h) => { f.play('sz_ware'); f.emit('sz_kakera', x, y, 0, 30); f.emit('sz_tsubu', x, y, 0, 18); f.emit('sz_kakera', x, y + h / 3, 0, 30); f.shake(6); });
registerFxLook('sz_iga_pari', (f, x, y) => { f.play('sz_iga'); f.emit('dust', x, y); });
registerFxLook('sz_suzu', (f, x, y, i, again) => { f.play('sz_suzu', again ? 0.5 : 1); f.emit('sparkle', x, y); if (!again) f.emit('ring', x, y, 44); f.squash(i, 7); });
registerFxLook('sz_hashi_on', (f, x, y) => { f.play('sz_hashi'); f.emit('sparkle', x, y); });
registerFxLook('sz_hashi_off', (f, x, y) => { f.play('crumble', 0.7); f.emit('dust', x, y); });
registerFxLook('sz_fuigo', (f, x, y) => { f.play('sz_fuigo'); f.emit('wind', x, y - 8, 1, 0); f.shake(3); });
registerFxLook('sz_toppu', (f, x, y, dir) => { f.play('sz_toppu'); f.emit('wind', x, y, dir, 0); f.shake(2); });
registerFxLook('sz_updraft', (f, x, y) => { f.play('sz_updraft'); f.emit('wind', x, y, 0, -1); });
registerFxLook('sz_fusha_hit', (f, x, y, i) => { f.play('sz_mugyu'); f.emit('star', x, y); f.squash(i, -14); f.shake(3); });
registerFxLook('sz_kane', (f, x, y, i) => { f.play('sz_kane'); for (const r of [50, 100, 170]) f.emit('ring', x, y, r); f.emit('star', x, y); f.emit('confetti', x, y); f.emit('sz_moji', x, y - 70, 8, 2); f.squash(i, -18); f.shake(12); });
registerFxLook('sz_kabu_gone', (f, x, y) => { f.play('sz_kabu'); f.emit('star', x, y - 10); f.emit('sz_tsubu', x, y - 8, 0, 6); f.emit('dust', x, y); f.shake(1.5); });
registerFxLook('sz_tai', (f) => f.play('sz_tai'));
registerFxLook('sz_oiwa_go', (f, x, y) => { f.play('sz_goro', 1.2); f.play('boulder', 0.9); f.emit('dust', x, y + 40); f.shake(6); });
registerFxLook('sz_oiwa_goro', (f, x, y) => { f.play('sz_goro', 0.8); f.emit('dust', x, y); f.shake(1.6); });
registerFxLook('sz_oiwa_stop', (f, x, y, i) => { f.play('sz_ukeru'); f.emit('spark', x, y); f.emit('sz_kemuri', x, y + 44, i, 50); f.squash(i, -14); f.shake(8); });
registerFxLook('sz_oiwa_free', (f, x, y) => { f.play('sz_ishi_off', 1, 0.7); f.emit('dust', x, y + 40); f.shake(2); });
registerFxLook('sz_oiwa_break', (f, x, y) => { f.play('sz_kudake'); f.emit('boom', x, y, 60); f.emit('sz_kakera', x, y, 1, 80); f.emit('sz_kakera', x, y - 20, 1, 60); f.shake(12); });
registerFxLook('sz_maruta_pre', (f, x, y) => { f.play('sz_miri', 0.8, 0.8); f.emit('dust', x, y); });
registerFxLook('sz_kine', (f, x, y) => { f.play('sz_kine'); f.emit('dust', x, y); });
registerFxLook('sz_pin', (f, x, y, _i, n) => { f.play('sz_pin', 1, 0.9 + n * 0.07); f.emit('star', x, y); f.shake(1.5); });
registerFxLook('sz_strike', (f, x, y) => { f.play('sz_kyatchi'); f.play('sz_kane', 0.4); f.emit('confetti', x, y); f.shake(6); });
registerFxLook('sz_launch', (f, x, y, i, n) => { f.play('sz_poi', 1, 0.8 + n * 0.02); f.emit('ring', x, y, 50); f.emit('dust', x, y); f.squash(i, 18); f.shake(4); });
registerFxLook('sz_bane_nobi', (f, x, y) => { f.play('spring', 0.6); f.emit('dust', x, y); });
registerFxLook('sz_bane_ok', (f, x, y) => { f.play('tick'); f.emit('sparkle', x, y); });
registerFxLook('sz_batan', (f, x, y, heavy) => { f.play('sz_batan', heavy ? 1 : 0.5); f.emit('dust', x, y); f.shake(heavy ? 5 : 1); });
registerFxLook('sz_futa', (f, x, y, w) => { f.play('sz_kudake', 0.6); f.play('sz_dogon'); f.emit('sz_kakera', x, y, 0, w); f.emit('confetti', x, y - 40); f.emit('confetti', x - 120, y - 40); f.emit('confetti', x + 120, y - 40); f.emit('ring', x, y, 160); f.shake(18); });
registerFxLook('sz_gyoji', (f, x, y, ph) => { f.play(ph === 3 ? 'bonk' : 'sz_gyoji', 1, ph === 2 ? 1.25 : 1); if (ph === 2) f.emit('confetti', x, y - 20); });
registerFxLook('sz_ochi', (f, x, y) => { f.play('sz_batan'); f.emit('dust', x, y); f.shake(4); });
// 大関
registerFxLook('sz_oz_step', (f, x, y) => { f.play('sz_dogon'); f.emit('sz_kemuri', x, y, 2, 200); f.shake(10); });
registerFxLook('sz_oz_up', (f, x, y) => { f.play('sz_oz_koe'); f.emit('dust', x, y); f.shake(2); });
registerFxLook('sz_oz_hari', (f, x, y) => { f.play('sz_poi', 1, 0.6); f.emit('wind', x, y, 1, 0); f.shake(4); });
registerFxLook('sz_oz_uke', (f, x, y, i) => { f.play('sz_ukeru'); f.emit('spark', x, y); f.emit('ring', x, y, 50); f.squash(i, -14); f.shake(7); });
registerFxLook('sz_oz_sui', (f) => { f.play('sz_oz_su'); f.shake(3); });
registerFxLook('sz_oz_goro', (f) => { f.play('sz_oz_goku', 1, 0.6); f.play('sz_oz_koe', 0.7); f.shake(6); });
registerFxLook('sz_oz_nomu', (f, x, y) => { f.play('sz_oz_goku'); f.emit('sweat', x, y); f.shake(4); });
registerFxLook('sz_oz_haku', (f, x, y, i) => { f.play('sz_tobu'); f.emit('smoke', x, y); f.squash(i, 14); });
registerFxLook('sz_oz_kosu', (f, x, y, i) => { f.play('sz_tobu', 1.2, 0.7); f.emit('dust', x, y); f.squash(i, 10); });
registerFxLook('sz_oz_mogu', (f, x, y) => { f.play('sz_miri', 1, 0.7); f.emit('sz_tsubu', x, y, 0, 3); f.shake(1.5); });
registerFxLook('sz_oz_pan', (f, x, y) => { f.play('sz_oz_bon'); f.emit('boom', x, y, 110); f.emit('sz_tsubu', x, y, 0, 40); f.emit('confetti', x, y); for (const r of [70, 130, 210]) f.emit('ring', x, y, r); f.shake(16); });
registerFxLook('sz_tsubo', (f, x, y, i) => { f.play('sz_pin'); f.emit('ring', x, y, 40); f.squash(i, 8); });
registerFxLook('sz_tsubo_ok', (f, x, y) => { f.play('sz_oz_goku'); f.play('sz_kyatchi'); f.emit('star', x, y); f.shake(9); });
