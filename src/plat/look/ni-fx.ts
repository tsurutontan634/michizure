// 7章 出来事(fx)ごとの音・粒・揺れ
import { registerSfx } from '../../audio/index.ts';
import { registerPart } from '../../art/parts.ts';
import { PAL } from '../../art/ink.ts';
import { registerFxLook } from '../look.ts';
import type { FxLook } from '../look.ts';

const PITCH = [1, 0.8] as const;
// ── 爆弾 ──
registerSfx('ni_nage', (k) => { k.noise({ f: [[0, 700], [0.14, 2600]], dur: 0.18, kind: 'bp', q: 1.3, vol: 0.9 }); k.boing({ f: 240, to: 520, dur: 0.14, vol: 0.5 }); }, { gap: 0.04 });
registerSfx('ni_taka', (k) => { k.flute({ kind: 'fue', f: 520, to: 1250, dur: 0.42, vol: 0.6 }); k.noise({ f: [[0, 600], [0.2, 3000]], dur: 0.24, kind: 'bp', q: 1.2, vol: 0.8 }); }, { gap: 0.04 });
registerSfx('ni_korogasu', (k) => { k.wood({ kind: 'knock', rate: 0.8, vol: 0.9 }); k.grains({ kind: 'wood', dur: 0.4, n: 9, vol: 0.6 }); }, { gap: 0.04 });
registerSfx('ni_pashi', (k) => { k.wood({ kind: 'clap', vol: 1.4 }); k.taiko({ kind: 'shime', rate: 1.1, vol: 1 }); k.mallet({ kind: 'tekkin', f: k.deg(7), at: 0.03, vol: 0.6, rev: 0.3 }); }, { gap: 0.04 });
registerSfx('ni_girigiri', (k) => { k.wood({ kind: 'clap', vol: 1.4 }); [4, 7, 9, 12].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n), at: 0.03 + i * 0.05, vol: 0.8, rev: 0.4 })); }, { gap: 0.04 });
registerSfx('ni_hi', (k) => { k.noise({ f: [[0, 4200], [0.3, 1800]], dur: 0.4, kind: 'bp', q: 0.9, vol: 0.8 }); k.wood({ kind: 'clap', vol: 0.8 }); }, { gap: 0.05 });
registerSfx('ni_gotsun', (k) => { k.wood({ kind: 'knock', rate: 0.62, vol: 1.6 }); k.boing({ f: 330, to: 150, dur: 0.3, vol: 0.9 }); k.voice({ say: 'e', dur: 0.2, pitch: [[0, 520], [1, 300]], vol: 0.8, at: 0.04 }); }, { gap: 0.05 });
registerSfx('ni_koton', (k) => { k.wood({ kind: 'knock', rate: 0.9, vol: 0.7 }); }, { gap: 0.06 });
registerSfx('ni_kamae', (k) => { k.pluck({ kind: 'syami', f: 330, bend: 3, dur: 0.14, vol: 0.35 }); }, { gap: 0.06 });
registerSfx('ni_dokan', (k) => {
  k.taiko({ kind: 'oo', rate: 0.6, vol: 1.7 });
  k.noise({ f: [[0, 1800], [0.1, 500], [0.8, 60]], dur: 0.95, kind: 'lp', vol: 1.8, rev: 0.4 });
  k.grains({ kind: 'wood', dur: 0.5, n: 14, vol: 0.7, at: 0.12 });
}, { gap: 0.1, pri: 3 });
registerSfx('ni_paku', (k) => { k.boing({ f: 520, to: 140, dur: 0.2, vol: 1 }); k.wood({ kind: 'clap', at: 0.16, vol: 1.3 }); }, { gap: 0.1 });
registerSfx('ni_gokun', (k) => { k.voice({ say: 'mu', dur: 0.24, pitch: [[0, 260], [1, 110]], vol: 1.2 }); k.tone({ f: [[0, 130], [1, 620]], dur: 1, type: 'triangle', env: 'swell', vol: 0.7 }); }, { gap: 0.1 });
registerSfx('ni_daruma_boom', (k) => {
  k.taiko({ kind: 'oo', rate: 0.5, vol: 2 });
  k.noise({ f: [[0, 2600], [0.12, 700], [1.2, 50]], dur: 1.4, kind: 'lp', vol: 1.9, rev: 0.5 });
  k.bell({ kind: 'chappa', vol: 0.9, at: 0.04 });
  k.grains({ kind: 'stone', dur: 0.9, n: 26, vol: 1, at: 0.1 });
  [0, 4, 7, 12].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n), at: 0.2 + i * 0.07, vol: 0.8, rev: 0.5 }));
}, { gap: 0.2, pri: 3 });
registerSfx('ni_hanabi', (k) => { for (let i = 0; i < 5; i++) { k.taiko({ kind: 'oo', rate: 0.7 + i * 0.07, at: i * 0.22, vol: 1.1 }); k.grains({ kind: 'stone', dur: 0.5, n: 14, at: i * 0.22 + 0.1, vol: 0.6 }); } }, { gap: 0.5, pri: 3 });
registerSfx('ni_kaki', (k) => { k.pluck({ kind: 'futo', f: 110, bend: 6, vol: 1 }); k.wood({ kind: 'clap', vol: 0.5 }); }, { gap: 0.2 });
registerSfx('ni_dodo', (k) => { k.taiko({ kind: 'oo', rate: 0.8, vol: 0.8 }); k.taiko({ kind: 'pon', rate: 0.6, at: 0.14, vol: 0.6 }); }, { gap: 0.1 });
registerSfx('ni_chapu', (k) => { k.noise({ f: [[0, 900], [0.2, 300]], dur: 0.26, kind: 'bp', q: 1.4, vol: 0.9 }); k.creak({ f: 170, dur: 0.16, vol: 0.5 }); }, { gap: 0.08 });
// ── かけ声 ──
for (const i of [0, 1] as const) {
  registerSfx(`ni_wa${i}`, (k) => { k.voice({ say: 'wa', dur: 0.26, pitch: [[0, 380 * PITCH[i]], [0.4, 640 * PITCH[i]], [1, 560 * PITCH[i]]], vol: 1.5, rev: 0.2 }); k.taiko({ kind: 'shime', vol: 1 }); }, { gap: 0.05, pri: 2 });
  registerSfx(`ni_shoi${i}`, (k) => {
    k.voice({ say: 'soi', dur: 0.36, pitch: [[0, 660 * PITCH[i]], [0.5, 760 * PITCH[i]], [1, 420 * PITCH[i]]], vol: 1.6, rev: 0.3 });
    k.taiko({ kind: 'oo', vol: 1.4 });
    k.wood({ kind: 'hyoshi', vol: 1.2 });
    k.bell({ kind: 'chan', vol: 0.8, at: 0.04 });
    k.taiko({ kind: 'shime', at: 0.18, vol: 1 });
    k.taiko({ kind: 'shime', at: 0.3, vol: 1.1 });
  }, { gap: 0.05, pri: 3 });
}
registerSfx('ni_shiin', (k) => { k.flute({ kind: 'fue', f: 700, to: 420, dur: 0.5, breath: 0.9, vol: 0.5 }); k.wood({ kind: 'mokugyo', at: 0.5, vol: 0.7 } as any); }, { gap: 0.1 });
registerSfx('ni_yoi', (k) => { k.bell({ kind: 'suzu', vol: 0.5 }); }, { gap: 0.2 });
// ── 神輿 ──
registerSfx('ni_katsugu', (k) => { k.voice({ say: 'oi', dur: 0.3, pitch: [[0, 260], [1, 420]], vol: 1.1 }); k.wood({ kind: 'knock', rate: 0.6, vol: 1.2 }); k.bell({ kind: 'chan', at: 0.1, vol: 0.8 }); });
registerSfx('ni_orosu', (k) => { k.taiko({ kind: 'oo', rate: 0.9, vol: 1.3 }); [0, 4, 7].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 5), at: 0.1 + i * 0.07, vol: 0.8, rev: 0.3 })); });
registerSfx('ni_age', (k) => { k.creak({ f: 210, to: 330, dur: 0.12, vol: 0.5 }); }, { gap: 0.08 });
registerSfx('ni_shibire', (k) => { k.noise({ f: 3200, dur: 0.3, kind: 'bp', q: 6, vol: 0.8, am: [38, 0.9] }); k.boing({ f: 420, to: 130, dur: 0.34, vol: 0.9 }); }, { gap: 0.1 });
registerSfx('ni_gishi', (k) => { k.creak({ f: 130, to: 180, dur: 0.16, vol: 0.8 }); }, { gap: 0.1 });
registerSfx('ni_zuru', (k) => { k.noise({ f: [[0, 900], [0.1, 500]], dur: 0.12, kind: 'bp', q: 2, vol: 0.7 }); }, { gap: 0.08 });
registerSfx('ni_gatsu', (k) => { k.wood({ kind: 'knock', rate: 0.55, vol: 1.4 }); k.bell({ kind: 'clank', vol: 0.5 }); }, { gap: 0.1 });
registerSfx('ni_zo_ochi', (k) => { k.voice({ say: 'aa', dur: 0.6, pitch: [[0, 720], [1, 240]], vol: 1.4, growl: 0.2 }); k.taiko({ kind: 'oo', rate: 0.8, at: 0.55, vol: 1.4 }); k.grains({ kind: 'stone', dur: 0.4, n: 12, at: 0.55, vol: 1 }); }, { gap: 0.2, pri: 3 });
registerSfx('ni_don', (k) => { k.taiko({ kind: 'oo', rate: 0.72, vol: 1.8, rev: 0.4 }); k.boing({ f: 130, to: 420, dur: 0.24, vol: 0.8 }); }, { gap: 0.1 });
registerSfx('ni_kaa', (k) => { for (const a of [0, 0.26]) k.voice({ say: 'a', dur: 0.22, pitch: [[0, 640], [1, 450]], growl: 0.9, at: a, vol: 1 }); }, { gap: 0.2 });
registerSfx('ni_warau', (k) => { for (const a of [0, 0.12, 0.24]) k.voice({ say: 'a', dur: 0.1, pitch: 620, growl: 0.8, at: a, vol: 0.8 }); }, { gap: 0.3 });
registerSfx('ni_kaze', (k) => { k.noise({ f: [[0, 260], [0.6, 900], [1.3, 300]], dur: 1.4, kind: 'bp', q: 0.9, env: 'swell', vol: 1.1 }); }, { gap: 0.5 });
registerSfx('ni_hassha', (k) => { k.taiko({ kind: 'oo', rate: 0.45, vol: 2.2, rev: 0.5 }); k.flute({ kind: 'fue', f: 420, to: 1800, dur: 1.1, vol: 0.9, at: 0.05 }); k.noise({ f: [[0, 2200], [1, 80]], dur: 1.2, kind: 'lp', vol: 1.8 }); }, { gap: 0.5, pri: 3 });

/** 紙と花びらが、たくさん舞う(だるまの破裂)。a=横幅 */
registerPart('ni_chirakashi', (k, x, y, a) => {
  const w = a || 128;
  const n = w > 200 ? 44 : 22;
  const col = [PAL.red, PAL.gold, PAL.paperL, PAL.redD, PAL.purple];
  for (let i = 0; i < n; i++) {
    const p = k.add('streak', col[i % 5], x + k.r(-w / 2, w / 2) * 0.6, y + k.r(-60, 40), k.r(0.6, 1.3));
    k.shoot(p, k.r(-Math.PI, 0), k.r(180, 520));
    p.g = 620;
    p.size = k.r(1, 2.2);
  }
});

const fx = (name: string, f: FxLook): void => registerFxLook(name, f);
const snd = (name: string, s: string, vol = 1): void => fx(name, (f) => f.play(s, vol));
fx('ni_nage', (f, x, y, i) => { f.play('ni_nage', 1, PITCH[i] ?? 1); f.emit('dust', x, y + 40); f.squash(i, 8); });
fx('ni_taka', (f, x, y, i) => { f.play('ni_taka', 1, PITCH[i] ?? 1); f.emit('ring', x, y, 22, i); f.squash(i, 12); });
fx('ni_korogasu', (f, x, y, i) => { f.play('ni_korogasu'); f.emit('dust', x, y + 8); f.squash(i, -6); });
fx('ni_uke', (f, x, y, i, late) => {
  f.play(late ? 'ni_girigiri' : 'ni_pashi');
  f.emit('ring', x, y, late ? 46 : 32, i);
  f.emit('spark', x, y, i);
  if (late) f.emit('sparkle', x, y, 34);
  f.squash(i, -9);
  f.shake(late ? 4 : 2);
});
fx('ni_hi', (f, x, y, i) => { f.play('ni_hi'); f.emit('spark', x, y); if (i < 2) f.squash(i, -6); });
fx('ni_gotsun', (f, x, y, i) => { f.play('ni_gotsun'); f.emit('star', x, y, 6); f.squash(i, -12); f.shake(5); });
snd('ni_koton', 'ni_koton');
snd('ni_kamae', 'ni_kamae');
fx('ni_tsukare', (f, x, y) => { f.play('letgo'); f.emit('sweat', x, y); });
fx('ni_chichi', (f, x, y, t) => { f.play('bomb_tick', 1.1, t < 45 ? 1.35 : 1.1); if (t % 2 === 0) f.emit('spark', x, y - 14); });
fx('ni_dokan', (f, x, y) => { f.play('ni_dokan'); f.emit('boom', x, y, 110); f.emit('smoke', x, y, 2, 1); f.shake(14); });
fx('ni_petari', (f, x, y) => { f.play('grab'); f.emit('sparkle', x, y, 24); });
fx('ni_paku', (f, x, y) => { f.play('ni_paku'); f.emit('ring', x, y, 40); });
snd('ni_gokun', 'ni_gokun');
fx('ni_daruma_boom', (f, x, y, w, foot) => {
  const big = w > 200;
  f.play('ni_daruma_boom');
  f.emit('boom', x, y, big ? 330 : 150);
  f.emit('boom', x + w * 0.2, y - (big ? 150 : 110), big ? 200 : 90);
  f.emit('ni_chirakashi', x + w * 0.2, y, w);
  f.emit('confetti', x, y - 40, w);
  f.emit('smoke', x + w * 0.3, Math.min(foot, y + 60), big ? 4 : 2.4, 1);
  if (big) {
    f.play('ni_hanabi', 0.9);
    for (let i = 0; i < 5; i++) f.emit('boom', x + (i - 1) * 190, y - 170 - (i % 2) * 90, 120 + (i % 3) * 30);
    f.emit('confetti', x + 200, y - 260, 700, 1);
  }
  f.shake(big ? 26 : 18);
});
fx('ni_hana', (f, x, y, n) => { f.play('ni_dodo', 0.8); f.emit('boom', x, y, 90 + (n % 3) * 34); f.emit('sparkle', x, y, 90, n); });
fx('ni_kaki', (f, x, y) => { f.play('ni_kaki'); f.emit('sweat', x, y); });
snd('ni_giri', 'tick');
fx('ni_paka', (f, x, y) => { f.play('box'); f.emit('sparkle', x, y, 26); });
fx('ni_chapu', (f, x, y) => { f.play('ni_chapu'); f.emit('splash', x, y + 14, 0.5); });
fx('ni_buku', (f, x, y) => f.emit('dust', x, y));
fx('ni_oi_kita', (f, _x, _y, t) => { f.play(t ? 'ni_don' : 'boss_roar'); f.shake(10); });
fx('ni_dodo', (f, x, y) => { f.play('ni_dodo'); f.emit('land', x, y, 0.8); f.shake(2.4); });
// かけ声
fx('ni_wa', (f, x, y, i) => { f.play(`ni_wa${i}`); f.emit('ring', x, y, 40, i); f.squash(i, 14); f.shake(2); });
fx('ni_shoi', (f, x, y, i) => { f.play(`ni_shoi${i}`); f.emit('ring', x, y, 60, i); f.squash(0, 14); f.squash(1, 14); f.shake(7); });
fx('ni_wasshoi', (f, x, y) => { f.emit('confetti', x, y, 120); f.emit('sparkle', x, y, 80); });
fx('ni_shiin', (f, x, y, i) => { f.play('ni_shiin'); f.emit('leaf', x, y - 10); f.squash(i, -8); });
fx('ni_mada', (f, x, y) => { f.play('letgo', 0.8); f.emit('sweat', x, y); });
snd('ni_yoi', 'ni_yoi');
// 神輿
snd('ni_age', 'ni_age');
fx('ni_shibire', (f, x, y, i) => { f.play('ni_shibire'); f.emit('spark', x, y, i); f.squash(i, -10); f.shake(3); });
fx('ni_purupuru', (f, x, y) => { f.play('tick', 0.6); f.emit('sweat', x, y - 8); });
fx('ni_zuru', (f, x, y) => { f.play('ni_zuru'); f.emit('dust', x, y); });
fx('ni_gatsu', (f, x, y) => { f.play('ni_gatsu'); f.emit('star', x, y, 4); f.shake(4); });
fx('ni_gishi', (f, x, y, q) => { f.play('ni_gishi', 0.5 + q / 60); f.emit('sweat', x, y - 36); });
fx('ni_zo_ochi', (f, x, y) => { f.play('ni_zo_ochi'); f.emit('smoke', x, y); f.shake(9); });
fx('ni_katsugu', (f, x, y) => { f.play('ni_katsugu'); f.emit('ring', x, y - 20, 70); f.emit('sparkle', x, y - 30, 60); f.squash(0, -10); f.squash(1, -10); f.shake(4); });
fx('ni_orosu', (f, x, y) => { f.play('ni_orosu'); f.emit('land', x, y, 1.4); f.emit('confetti', x, y - 30, 90); f.shake(6); });
fx('ni_kaa', (f, x, y, g) => { f.play('ni_kaa'); if (g) f.emit('sparkle', x, y, 30); });
fx('ni_tomaru', (f, x, y) => { f.play('headstep'); f.emit('dust', x, y); });
fx('ni_nigeru', (f, x, y) => { f.play('ni_kaa'); f.emit('leaf', x, y); f.emit('star', x, y, 4); });
fx('ni_lift', (f, x, y) => { f.play('platform'); f.emit('dust', x, y + 12); });
snd('ni_warau', 'ni_warau');
fx('ni_mottetta', (f, x, y) => { f.play('ni_warau'); f.emit('sweat', x, y); });
fx('ni_kaze_kuru', (f) => { f.play('ni_kaze', 0.7); f.shake(2); });
fx('ni_kaze_fuku', (f, x, y) => { f.play('ni_kaze', 1.2); f.emit('ring', x, y, 90); f.shake(7); });
snd('ni_kaze_oto', 'ni_kaze', 0.5);
snd('ni_kaze_yamu', 'letgo');
fx('ni_ton', (f, x, y) => { f.play('ni_dodo', 0.7); f.emit('dust', x, y); });
fx('ni_tsuyoku', (f, x, y, i) => { f.play('ni_kamae', 1.4); f.emit('spark', x, y, i); });
fx('ni_haneru', (f, x, y, i, hard) => { f.emit('jump', x, y); f.squash(i, hard ? 16 : 9); if (hard) f.emit('ring', x, y, 40, i); });
fx('ni_don', (f, _x, _y, n) => { f.play('ni_don'); f.shake(5 + n * 4); });
fx('ni_suikomu', (f, x, y) => { f.play('ni_girigiri'); f.emit('ring', x, y, 80); f.shake(5); });
fx('ni_katahou', (f, x, y) => { f.play('ni_gatsu'); f.emit('star', x, y, 4); f.shake(5); });
fx('ni_suppori', (f, x, y) => { f.play('ni_paku'); f.emit('smoke', x, y, 2); f.shake(8); });
fx('ni_hassha', (f, x, y) => { f.play('ni_hassha'); f.emit('boom', x, y, 220); f.emit('smoke', x, y, 4); f.shake(26); });
fx('ni_omusubi', (f, _x, _y, n) => { if (!n) { f.play('ni_hanabi', 1.2); f.play('ni_dokan', 0.7); } f.shake(n ? 6 : 14); });
fx('ni_rail_go', (f) => { f.play('platform'); });
fx('ni_hinoko', (f, x, y) => { f.play('lava', 0.6); f.emit('spark', x, y); });
fx('ni_acchi', (f, x, y) => { f.play('ni_hi'); f.emit('star', x, y, 5); f.shake(5); });
snd('ni_juu', 'lava', 0.4);
