// 2章 出来事(fx)ごとの音・粒・揺れ。音はここで合成して登録する
import { registerSfx } from '../../audio/index.ts';
import { registerFxLook } from '../look.ts';

// ── 音 ──
registerSfx('rope_wind', (k) => { k.creak({ f: 190, to: 330, dur: 0.12, vol: 0.5 }); }, { gap: 0.05 });
registerSfx('rope_guitt', (k) => {
  k.pluck({ kind: 'futo', f: 98, bend: 5, dur: 0.4, vol: 1.1 });
  k.taiko({ kind: 'shime', rate: 0.8, vol: 0.8 });
  k.noise({ f: [[0, 500], [0.16, 2600]], dur: 0.2, kind: 'bp', q: 1.4, vol: 0.5 });
}, { gap: 0.04 });
registerSfx('rope_dossin', (k) => {
  k.pluck({ kind: 'futo', f: 82, bend: 8, dur: 0.5, vol: 1.3 });
  k.taiko({ kind: 'oo', rate: 1.25, vol: 0.9 });
  k.noise({ f: [[0, 400], [0.18, 3200]], dur: 0.24, kind: 'bp', q: 1.2, vol: 0.7 });
}, { gap: 0.04 });
registerSfx('rope_suka', (k) => {
  k.flute({ kind: 'fue', f: 880, to: 330, dur: 0.34, breath: 0.9, vol: 0.7 });
  k.noise({ f: [[0, 2400], [0.3, 500]], dur: 0.3, kind: 'bp', q: 0.8, vol: 0.5 });
}, { gap: 0.05 });
registerSfx('rope_bin', (k) => { k.pluck({ kind: 'syami', f: 196, bend: 6, vol: 1.2 }); k.pluck({ kind: 'syami', f: 294, bend: 6, vol: 0.8, at: 0.03 }); }, { gap: 0.05 });
registerSfx('rope_pin', (k) => { k.pluck({ kind: 'bass', f: 130, bend: 4, dur: 0.3, vol: 0.9 }); k.creak({ f: 240, dur: 0.14, vol: 0.5 }); }, { gap: 0.08 });
registerSfx('rope_tsuru', (k) => { k.boing({ f: 520, to: 210, dur: 0.18, vol: 0.5 }); }, { gap: 0.1 });
registerSfx('rope_omoi', (k) => { k.tone({ f: [[0, 210], [0.22, 70]], dur: 0.26, type: 'triangle', vol: 0.8 }); }, { gap: 0.08 });
registerSfx('rope_onjin', (k) => { [0, 2, 4, 7].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 5), at: i * 0.055, vol: 0.8, rev: 0.3 })); }, { gap: 0.1 });
registerSfx('rope_pucci', (k) => { k.pluck({ kind: 'futo', f: 160, to: 60, vol: 1.4 }); k.noise({ f: 1800, dur: 0.12, vol: 1 }); k.wood({ kind: 'clap', vol: 0.9 }); });
registerSfx('ring_on', (k) => { k.wood({ kind: 'knock', rate: 0.9, vol: 0.9 }); k.bell({ kind: 'suzu', vol: 0.8 }); k.creak({ f: 170, dur: 0.14, vol: 0.4 }); }, { gap: 0.05 });
registerSfx('ring_off', (k) => { k.boing({ f: 300, to: 480, dur: 0.12, vol: 0.45 }); }, { gap: 0.05 });
registerSfx('fuda_on', (k) => { k.wood({ kind: 'clap', vol: 1 }); [0, 4, 7].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 5), at: 0.05 + i * 0.06, vol: 0.9, rev: 0.3 })); });
for (const [n, r] of [['kane_a', 1], ['kane_b', 1.12]] as const)
  registerSfx(n, (k) => { k.bell({ kind: 'gong', rate: r, dur: 2.6, vol: 1.3, rev: 0.5 }); k.taiko({ kind: 'oo', rate: 0.9, vol: 0.9 }); k.voice({ say: 'o', dur: 0.2, pitch: [[0, 420], [1, 240]], vol: 0.5 }); }, { gap: 0.1 });
registerSfx('kane_weak', (k) => { k.bell({ kind: 'clank', vol: 0.9 }); k.boing({ f: 220, dur: 0.2, vol: 0.5 }); }, { gap: 0.1 });
registerSfx('kane_break', (k) => { k.bell({ kind: 'gong', rate: 0.7, dur: 3.4, vol: 1.6, rev: 0.7 }); k.grains({ kind: 'stone', dur: 0.8, n: 26, vol: 1 }); k.taiko({ kind: 'oo', rate: 0.7, vol: 1.3 }); });
registerSfx('hibi_ki', (k) => { k.creak({ f: 150, to: 90, dur: 0.3, vol: 0.9 }); k.grains({ kind: 'wood', dur: 0.2, n: 5, vol: 0.6 }); }, { gap: 0.1 });
registerSfx('koma_wan', (k) => { k.voice({ say: 'ao', dur: 0.24, pitch: [[0, 260], [0.3, 380], [1, 170]], growl: 0.7, vol: 1.3 }); k.wood({ kind: 'knock', rate: 0.6, vol: 0.6 }); }, { gap: 0.2 });
registerSfx('koma_go', (k) => { k.voice({ say: 'ao', dur: 0.4, pitch: [[0, 300], [0.4, 520], [1, 260]], growl: 0.6, vol: 1.3 }); k.noise({ f: [[0, 300], [0.4, 1800]], dur: 0.5, vol: 0.7, env: 'swell' }); k.taiko({ kind: 'oo', vol: 1 }); });
registerSfx('koma_ashi', (k) => { k.taiko({ kind: 'pon', rate: 0.75, vol: 0.42 }); }, { gap: 0.08 });
registerSfx('koma_kiki', (k) => { k.noise({ f: [[0, 2600], [0.3, 900]], dur: 0.34, q: 5, vol: 0.8 }); k.creak({ f: 330, to: 160, dur: 0.3, vol: 0.6 }); }, { gap: 0.08 });
registerSfx('koma_pita', (k) => { k.wood({ kind: 'hyoshi', vol: 1.3 }); k.wood({ kind: 'hyoshi', at: 0.09, vol: 1 }); k.noise({ f: [[0, 2000], [0.4, 400]], dur: 0.4, vol: 0.7 }); });
registerSfx('koma_koke', (k) => { k.boing({ f: 260, to: 520, dur: 0.24, vol: 0.9 }); k.taiko({ kind: 'pon', vol: 0.8 }); k.voice({ say: 'ae', dur: 0.24, pitch: [[0, 560], [1, 280]], vol: 0.6 }); }, { gap: 0.05 });
registerSfx('wara_zubo', (k) => { k.noise({ f: [[0, 700], [0.2, 260]], dur: 0.26, kind: 'lp', vol: 1.3 }); k.grains({ kind: 'wood', dur: 0.3, n: 12, vol: 0.7 }); k.voice({ say: 'mo', dur: 0.2, pitch: 220, vol: 0.4 }); }, { gap: 0.04 });
registerSfx('wara_pon', (k) => { k.boing({ f: 180, to: 520, dur: 0.24, vol: 0.9 }); k.taiko({ kind: 'pon', vol: 1 }); });
registerSfx('ino_fugo', (k) => { k.voice({ say: 'u', dur: 0.26, pitch: [[0, 120], [0.5, 170], [1, 90]], growl: 1, vol: 1.2 }); k.noise({ f: 400, dur: 0.2, vol: 0.5 }); }, { gap: 0.08 });
registerSfx('ino_kaku', (k) => { k.noise({ f: [[0, 900], [0.12, 400]], dur: 0.14, vol: 0.8, am: [40, 0.7] }); }, { gap: 0.08 });
registerSfx('ino_dash', (k) => { k.voice({ say: 'i', dur: 0.4, pitch: [[0, 500], [0.3, 760], [1, 420]], growl: 0.8, vol: 1.1 }); k.taiko({ kind: 'shime', vol: 1 }); });
registerSfx('ino_pyon', (k) => { k.boing({ f: 200, to: 600, dur: 0.26, vol: 0.9 }); k.voice({ say: 'e', dur: 0.2, pitch: [[0, 420], [1, 640]], growl: 0.4, vol: 0.7 }); });
registerSfx('ino_zudon', (k) => { k.taiko({ kind: 'oo', rate: 0.8, vol: 1.4 }); k.voice({ say: 'ai', dur: 0.4, pitch: [[0, 700], [1, 240]], growl: 0.6, vol: 1 }); k.pluck({ kind: 'futo', f: 110, bend: 9, vol: 1 }); });
registerSfx('karasu_kaa', (k) => { for (const a of [0, 0.3]) k.voice({ say: 'a', dur: 0.24, pitch: [[0, 620], [1, 440]], growl: 0.9, at: a, vol: 1 }); }, { gap: 0.2 });
registerSfx('domino_batan', (k) => { k.taiko({ kind: 'oo', rate: 1.1, vol: 1.1 }); k.grains({ kind: 'wood', dur: 0.4, n: 14, vol: 1 }); k.bell({ kind: 'chan', vol: 0.4 }); }, { gap: 0.04 });
registerSfx('daikon_zu', (k) => { k.boing({ f: 90, to: 190, dur: 0.34, vol: 1 }); k.noise({ f: [[0, 200], [0.3, 700]], dur: 0.34, kind: 'lp', vol: 1 }); k.taiko({ kind: 'pon', vol: 0.9 }); });
registerSfx('daikon_supon', (k) => { k.boing({ f: 130, to: 900, dur: 0.3, vol: 1.2 }); k.taiko({ kind: 'oo', vol: 1.2 }); k.flute({ f: 660, to: 1500, dur: 0.6, vol: 0.7, at: 0.1 }); });
registerSfx('nawa_shu', (k) => { k.noise({ f: [[0, 500], [0.2, 1900], [0.4, 500]], dur: 0.42, env: 'swell', vol: 0.8 }); }, { gap: 0.2 });
registerSfx('nawa_pan', (k) => { k.taiko({ kind: 'ta', vol: 1 }); k.noise({ f: 1500, dur: 0.07, vol: 0.7 }); }, { gap: 0.1 });
registerSfx('bk_don', (k) => { k.taiko({ kind: 'oo', rate: 0.6, vol: 1.6 }); k.noise({ f: [[0, 260], [0.5, 60]], dur: 0.6, kind: 'lp', vol: 1.4 }); });
registerSfx('bk_koe', (k) => { k.voice({ say: 'uo', dur: 0.7, pitch: [[0, 90], [0.4, 150], [1, 70]], size: 1.5, growl: 1, vol: 1.6, rev: 0.4 }); }, { gap: 0.2 });
registerSfx('bk_itai', (k) => { k.voice({ say: 'aia', dur: 0.8, pitch: [[0, 240], [0.3, 330], [1, 120]], size: 1.4, growl: 0.5, vol: 1.5, rev: 0.4 }); k.taiko({ kind: 'oo', vol: 1.2 }); k.bell({ kind: 'chappa', vol: 0.7 }); });
registerSfx('bk_hora', (k) => { k.horn({ kind: 'tuba', f: 110, from: 80, dur: 1.4, vol: 1, rev: 0.6 }); k.horn({ kind: 'tuba', f: 165, dur: 1, at: 0.5, vol: 0.8, rev: 0.6 }); });

// ── 縄の力 ──
registerFxLook('rope_wind', (f, _x, _y, i) => { f.play('rope_wind', 0.8); f.squash(i, -5); });
registerFxLook('rope_yank', (f, x, y, i, held) => {
  f.play(held ? 'rope_dossin' : 'rope_guitt');
  f.emit('ring', x, y, held ? 46 : 30);
  f.emit('dust', x, y + 17);
  if (held) f.emit('spark', x, y);
  f.squash(i, held ? 9 : 5);
  f.squash(1 - i, 12);
  f.shake(held ? 5 : 2);
});
registerFxLook('rope_miss', (f, x, y, i) => { f.play('rope_suka'); f.emit('sweat', x, y - 18); f.emit('wind', x, y, i ? -1 : 1, 0); f.squash(i, 8); });
registerFxLook('rope_draw', (f, x, y) => { f.play('rope_bin'); f.emit('spark', x, y); f.emit('ring', x, y, 26); f.squash(0, -5); f.squash(1, -5); f.shake(3); });
registerFxLook('rope_tight', (f, x, y, a) => { f.play('rope_pin', 0.35 + a * 0.6, 1 - a * 0.2); if (a > 0.5) { f.emit('spark', x, y); f.shake(2 * a); } });
registerFxLook('rope_creak', (f) => f.play('rope_creak', 0.5));
registerFxLook('rope_moss', (f, x, y, i) => { f.play('rope_tsuru', 0.7); f.emit('leaf', x, y); f.squash(i, 4); });
registerFxLook('rope_heavy', (f, x, y, i) => { f.play('rope_omoi'); f.emit('wind', x, y, 0, 1); f.squash(i, -8); });
registerFxLook('rope_saved', (f, x, y, i) => { f.play('rope_onjin'); f.emit('sparkle', x, y); f.emit('heart', x, y - 20); f.squash(i, 8); });
registerFxLook('rope_tired', (f, x, y, i) => { f.play('letgo'); f.emit('sweat', x, y - 14); f.emit('sweat', x + 8, y - 8); f.squash(i, 8); });
registerFxLook('rope_snap', (f, x, y) => { f.play('rope_pucci'); f.emit('boom', x, y, 40); f.emit('thread', x, y); f.shake(8); });

// ── 部品 ──
registerFxLook('ring_on', (f, x, y, i) => { f.play('ring_on'); f.emit('sparkle', x, y); f.squash(i, 8); });
registerFxLook('ring_off', (f, x, y, i) => { f.play('ring_off'); f.emit('dust', x, y); f.squash(i, 4); });
registerFxLook('fuda_on', (f, x, y) => { f.play('fuda_on'); f.emit('sparkle', x, y); f.emit('ring', x, y, 40); });
registerFxLook('hibi_break', (f, x, y, i) => { f.play('break'); f.play('hibi_ki', 0.8); f.emit('break', x, y, 1); f.emit('dust', x - 20, y); f.emit('dust', x + 20, y); f.shake(7); f.squash(i, -8); });
registerFxLook('hibi_creak', (f, x, y, i) => { f.play('hibi_ki'); f.emit('dust', x, y + 14); f.squash(i, -6); });
registerFxLook('kane_hit', (f, x, y, i, v) => { f.play(i ? 'kane_b' : 'kane_a'); f.emit('ring', x, y, 40 + v * 9); f.emit('ring', x, y, 24 + v * 4); f.emit('star', x, y); f.squash(i, -12); f.shake(3 + v * 0.6); });
registerFxLook('kane_weak', (f, x, y, i) => { f.play('kane_weak'); f.emit('sweat', x, y - 10); f.squash(i, -6); });
registerFxLook('kane_break', (f, x, y) => { f.play('kane_break'); f.emit('boom', x, y, 90); f.emit('confetti', x, y); for (const o of [60, 110, 170]) f.emit('ring', x, y, o); f.shake(14); });
registerFxLook('koma_bite', (f, x, y) => { f.play('koma_wan'); f.emit('star', x, y); });
registerFxLook('koma_go', (f, x, y) => { f.play('koma_go'); f.emit('smoke', x, y + 20); f.emit('dust', x, y + 30); f.squash(0, 14); f.squash(1, 14); f.shake(7); });
registerFxLook('koma_step', (f, x, y) => { f.play('koma_ashi'); f.emit('dust', x, y); f.shake(1.2); });
registerFxLook('koma_count', (f, _x, _y, n) => { f.play(n === 0 ? 'count_go' : 'count'); });
registerFxLook('koma_brake', (f, x, y, i) => { f.play('koma_kiki'); f.emit('dust', x, y); f.emit('spark', x, y); f.squash(i, -9); });
registerFxLook('koma_stop', (f, x, y, good) => { f.play('koma_pita'); f.emit('dust', x - 30, y); f.emit('dust', x + 30, y); f.emit('smoke', x, y); if (good) f.emit('sparkle', x, y - 40); f.shake(9); });
registerFxLook('koma_trip', (f, x, y, i) => { f.play('koma_koke'); f.emit('star', x, y); f.emit('dust', x, y + 14); f.squash(i, -12); f.shake(3); });
registerFxLook('wara_in', (f, x, y, i) => { f.play('wara_zubo'); for (let n = 0; n < 3; n++) f.emit('dust', x, y + n * 8 - 8); f.emit('rice', x, y); f.squash(i, 12); f.shake(6); });
registerFxLook('wara_out', (f, x, y) => { f.play('wara_pon'); f.emit('smoke', x, y, 0.8); f.emit('rice', x, y - 30); f.emit('rice', x, y + 30); f.shake(5); });
registerFxLook('kago_go', (f) => { f.play('door_open'); f.shake(2); });
registerFxLook('kago_roll', (f) => f.play('rope_creak', 0.25));
registerFxLook('kago_stuck', (f, x, y) => { f.play('rope_bin', 0.5); f.emit('sweat', x, y + 40); });
registerFxLook('kago_clunk', (f, x, y) => { f.play('drum_ka', 0.6); f.emit('dust', x, y); });
registerFxLook('kago_stop', (f, x, y) => { f.play('koma_pita', 0.6); f.emit('dust', x, y); f.shake(3); });
registerFxLook('onawa_let', (f, x, y) => { f.play('ring_off'); f.emit('sweat', x, y); });
registerFxLook('onawa_miss', (f, x, y, i) => { f.play('rope_suka'); f.emit('sweat', x, y - 10); f.squash(i, 8); });
registerFxLook('onawa_fight', (f, x, y) => { f.play('rope_bin', 0.7); f.emit('spark', x, y); });
registerFxLook('onawa_creak', (f, _x, _y, a) => f.play('rope_creak', 0.4 + a * 0.4, 0.8));
registerFxLook('onawa_fly', (f, x, y) => { f.play('rope_dossin'); f.play('nawa_shu'); f.emit('ring', x, y, 90); f.emit('confetti', x, y); f.squash(0, 14); f.squash(1, 14); f.shake(8); });

// ── 敵と道具 ──
registerFxLook('ino_alert', (f, x, y) => { f.play('ino_fugo'); f.emit('smoke', x, y + 20); });
registerFxLook('ino_scratch', (f, x, y) => { f.play('ino_kaku'); f.emit('dust', x, y); });
registerFxLook('ino_go', (f, x, y) => { f.play('ino_dash'); f.emit('smoke', x, y); f.shake(3); });
registerFxLook('ino_step', (f, x, y, big) => { f.play('koma_ashi', big ? 1.2 : 0.8); f.emit('dust', x, y); if (big) f.shake(2.4); });
registerFxLook('ino_know', (f, x, y) => { f.play('enemy_alert'); f.emit('star', x, y - 12); });
registerFxLook('ino_jump', (f, x, y) => { f.play('ino_pyon'); f.emit('jump', x, y); });
registerFxLook('ino_trip', (f, x, y, big) => { f.play('ino_zudon'); f.emit('star', x, y); f.emit('ring', x, y, 60); f.emit('dust', x, y); f.shake(big === 2 ? 13 : 8); });
registerFxLook('ino_drag', (f, x, y, i) => { f.play('rope_guitt'); f.emit('sweat', x, y); f.squash(i, 12); });
registerFxLook('karasu_cry', (f) => f.play('karasu_kaa'));
registerFxLook('karasu_go', (f, x, y) => { f.play('karasu_kaa', 0.6, 1.2); f.emit('wind', x, y, 1, 0); });
registerFxLook('karasu_hit', (f, x, y) => { f.play('bonk'); f.play('karasu_kaa', 0.8, 1.5); f.emit('star', x, y); f.emit('smoke', x, y, 0.8); f.shake(4); });
registerFxLook('domino_hit', (f, x, y) => { f.play('bonk'); f.emit('dust', x, y); f.shake(2); });
registerFxLook('domino_down', (f, x, y) => { f.play('domino_batan'); f.emit('smoke', x, y); f.emit('dust', x - 30, y); f.emit('dust', x + 30, y); f.emit('rice', x, y - 20); f.shake(7); });
registerFxLook('daikon_up', (f, x, y, n) => { f.play('daikon_zu', 1, 1 + n * 0.12); f.emit('dust', x - 20, y + 40); f.emit('dust', x + 20, y + 40); f.emit('ring', x, y, 50); f.shake(6); });
registerFxLook('daikon_out', (f, x, y) => { f.play('daikon_supon'); f.emit('ring', x, y, 70); f.emit('ring', x, y, 120); f.emit('break', x, y + 30, 1); for (const o of [-24, 0, 24]) { f.emit('leaf', x + o, y); f.emit('dust', x + o, y + 50); } f.emit('confetti', x, y); f.shake(12); });
registerFxLook('daikon_tilt', (f, x, y) => { f.play('hibi_ki', 0.7); f.emit('sweat', x, y - 20); });
registerFxLook('daikon_land', (f, x, y) => { f.play('land_hard'); f.play('break'); f.emit('smoke', x, y); f.emit('break', x, y, 1); f.shake(12); });
registerFxLook('kobu_pull', (f, x, y) => { f.play('rope_dossin'); f.emit('ring', x, y, 50); f.shake(5); });
registerFxLook('kobu_wob', (f, x, y) => { f.play('hibi_ki', 0.7); f.emit('dust', x, y + 40); });
registerFxLook('kobu_down', (f, x, y) => { f.play('land_hard'); f.play('break'); f.emit('smoke', x, y); f.emit('dust', x - 30, y); f.shake(10); });
registerFxLook('tyochin_on', (f, x, y) => { f.play('switch_on'); f.emit('spark', x, y); f.emit('sparkle', x, y); });
registerFxLook('hibachi_burn', (f, x, y, a) => { f.play('rope_creak', 0.4 + a * 0.6, 1.4 + a * 0.6); f.emit('spark', x, y); f.emit('smoke', x, y - 6); });
registerFxLook('ohnawa_up', (f) => f.play('nawa_shu'));
registerFxLook('ohnawa_slap', (f, x, y) => { f.play('nawa_pan'); for (const o of [-80, 0, 80]) f.emit('dust', x + o, y); f.shake(1.6); });
registerFxLook('ohnawa_ok', (f, x, y, n) => { f.play('rope_onjin', 0.7, 0.9 + n * 0.08); f.emit('sparkle', x, y); });
registerFxLook('ohnawa_done', (f, x, y) => { f.play('fuda_on'); f.emit('confetti', x, y); f.shake(3); });
registerFxLook('ohnawa_trip', (f, x, y, who) => { f.play('koma_koke'); f.emit('star', x, y - 20); f.squash(0, -12); f.squash(1, -12); f.shake(6); void who; });
registerFxLook('tawara_break', (f, x, y) => { f.play('break'); f.emit('rice', x, y); f.emit('rice', x, y - 10); f.emit('smoke', x, y, 0.8); });
registerFxLook('ukeguchi_in', (f, x, y) => { f.play('fuda_on'); f.emit('rice', x, y); f.emit('sparkle', x, y); });
registerFxLook('nawadama_go', (f, x, y) => { f.play('boss_roar'); f.emit('smoke', x, y); f.shake(8); });
registerFxLook('nawadama_roll', (f, x, y) => { f.play('koma_ashi', 1.2, 0.7); f.emit('dust', x, y); f.shake(1.8); });
registerFxLook('nawadama_ram', (f, x, y, first) => { f.play('bk_don', first ? 1 : 0.6); f.emit('dust', x, y); f.emit('break', x, y, 1); f.shake(first ? 10 : 5); });
registerFxLook('nawadama_burst', (f, x, y) => { f.play('break'); f.play('bk_don'); f.emit('boom', x, y, 80); f.shake(12); });
registerFxLook('shizuku_off', (f) => f.play('rope_tsuru', 0.3, 1.8));
registerFxLook('shizuku_hit', (f, x, y, i) => { f.play('rope_tsuru', 0.6, 1.5); f.emit('splash', x, y); if (i < 2) f.squash(i, -7); });

// ── 弁慶 ──
registerFxLook('bk_shadow', (f) => f.play('bk_koe', 0.6));
registerFxLook('bk_stomp', (f, x, y) => { f.play('bk_don'); for (const o of [-50, 0, 50]) f.emit('smoke', x + o, y); f.emit('ring', x, y, 120); f.shake(16); });
registerFxLook('bk_wave', (f, x, y) => { f.emit('dust', x, y); f.emit('break', x, y, 1); });
registerFxLook('bk_pull', (f, x, y) => { f.play('rope_dossin'); f.emit('ring', x, y, 80); f.emit('spark', x, y); f.shake(8); });
registerFxLook('bk_fall', (f, x, y) => { f.play('bk_don'); f.play('bk_itai', 0.8); for (const o of [-90, -40, 0, 40, 90]) f.emit('smoke', x + o, y); f.shake(18); });
registerFxLook('bk_hurt', (f, x, y) => { f.play('bk_itai'); f.play('boss_hit'); f.emit('boom', x, y, 60); f.emit('star', x, y); f.emit('confetti', x, y); f.shake(12); });
registerFxLook('bk_up', (f, x, y) => { f.play('bk_koe', 0.7); f.emit('smoke', x, y); });
registerFxLook('bk_tell', (f, x, y) => { f.play('bk_koe'); f.emit('smoke', x, y); });
registerFxLook('bk_nagi_tell', (f) => f.play('enemy_alert'));
registerFxLook('bk_nagi', (f, x, y, dir) => { f.play('nawa_shu', 1.3); f.emit('wind', x, y, dir, 0); });
registerFxLook('bk_dash', (f, x, y) => { f.play('bk_koe', 1, 1.2); f.emit('smoke', x, y); f.shake(5); });
registerFxLook('bk_wall', (f, x, y) => { f.play('bk_don', 0.8); f.emit('smoke', x, y); f.shake(10); });
registerFxLook('bk_tame', (f, x, y) => { f.play('ino_fugo', 1.2, 0.7); f.emit('sweat', x - 60, y); f.emit('sweat', x + 60, y); });
registerFxLook('bk_shake', (f) => { f.play('bk_koe', 0.9, 1.4); f.shake(9); });
registerFxLook('bk_even', (f, x, y) => { f.play('rope_bin'); f.emit('sweat', x, y); });
registerFxLook('bk_end', (f, x, y, dan) => { f.play('bk_hora'); f.play('bk_don'); for (const o of [-80, 0, 80]) f.emit('confetti', x + o, y); if (dan !== 5) f.emit('ring', x, y, 140); f.shake(18); });
registerFxLook('bk_lean', (f, x, y, u) => { f.play('rope_bin', 0.8, 1.2 - u * 0.5); f.emit('dust', x, y); f.shake(3 + u * 6); });
registerFxLook('bk_crash', (f, x, y) => { f.play('bk_don', 1.4); f.play('bk_itai'); for (let i = -5; i <= 5; i++) f.emit('smoke', x + i * 34, y); f.emit('ring', x, y, 220); f.emit('confetti', x, y - 80); f.shake(26); });
registerFxLook('bk_boyon', (f, x, y) => { f.play('spring', 1, 0.7); f.emit('ring', x, y, 50); f.emit('star', x, y); });
