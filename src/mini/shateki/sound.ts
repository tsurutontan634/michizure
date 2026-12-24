// 縁日「ふたり射的」の音。コルクの「ポンッ」が主役で、当たった物ごとに材料の音を変える
import { registerSfx } from '../../audio/index.ts';
import type { SynthKit } from '../../audio/index.ts';

const cork = (k: SynthKit, r: number, vol: number, at = 0): void => {
  k.tone({ f: [[0, 260 * r], [0.03, 980 * r], [0.075, 760 * r]], dur: 0.085, vol: 1.3 * vol, at });
  k.taiko({ kind: 'pon', rate: 1.2 * r, vol: 0.8 * vol, at });
  k.noise({ kind: 'hp', f: 2200, dur: 0.03, vol: 0.6 * vol, at });
};
registerSfx('sht_pon', (k) => cork(k, 1, 0.9), { gap: 0.05 });
registerSfx('sht_don', (k) => {
  cork(k, 0.62, 1.1);
  k.taiko({ kind: 'oo', rate: 1.1, vol: 0.9 });
  k.wood({ kind: 'clap', vol: 0.7 });
}, { gap: 0.05, pri: 2 });
registerSfx('sht_kachi', (k) => (k.wood({ kind: 'knock', vol: 0.45 }), k.bell({ kind: 'clank', vol: 0.12 })), { gap: 0.08 });
registerSfx('sht_cha', (k) => (k.wood({ kind: 'knock', vol: 0.3 }), k.noise({ kind: 'bp', f: [[0, 900], [0.06, 2600]], dur: 0.07, vol: 0.35, at: 0.02 })), { gap: 0.1, lv: -4 });
registerSfx('sht_box', (k) => (k.wood({ kind: 'moku', vol: 0.9 }), k.noise({ kind: 'lp', f: [[0, 1400], [0.1, 400]], dur: 0.1, vol: 0.6 }), k.wood({ kind: 'knock', at: 0.16, vol: 0.4 })));
registerSfx('sht_heavy', (k) => (k.taiko({ kind: 'oo', rate: 1.2, vol: 1 }), k.wood({ kind: 'moku', vol: 0.8 }), k.boing({ f: 240, to: 120, dur: 0.3, at: 0.05, vol: 0.5 })), { pri: 2 });
registerSfx('sht_cat', (k) => {
  k.wood({ kind: 'moku', vol: 0.7 });
  k.bell({ kind: 'suzu', vol: 0.5 });
  k.voice({ say: 'iao', dur: 0.4, pitch: [[0, 520], [0.35, 760], [1, 430]], size: 0.5, vol: 0.7, at: 0.04 });
}, { pri: 2 });
registerSfx('sht_water', (k) => (k.tone({ f: [[0, 300], [0.05, 130], [0.16, 420]], dur: 0.18, vol: 0.8 }), k.noise({ kind: 'lp', f: [[0, 700], [0.05, 2400], [0.3, 400]], dur: 0.32, vol: 0.7 })));
registerSfx('sht_paper', (k) => (k.noise({ kind: 'hp', f: 900, dur: 0.05, vol: 1.1 }), k.taiko({ kind: 'ta', rate: 1.5, vol: 0.8 })));
registerSfx('sht_kitsune', (k) => {
  [4, 7, 9, 11, 14].forEach((d, i) => (k.pluck({ kind: 'koto', f: k.deg(d), at: i * 0.055, vol: 0.9 }), k.bell({ kind: 'rin', at: i * 0.055, vol: 0.14 })));
  k.taiko({ kind: 'oo', vol: 0.8 });
}, { pri: 3, vary: 0 });
registerSfx('sht_wobble', (k) => (k.wood({ kind: 'moku', vol: 0.6 }), k.boing({ f: 180, to: 260, dur: 0.34, at: 0.03, vol: 0.55 })));
registerSfx('sht_suka', (k) => (k.noise({ kind: 'lp', f: [[0, 900], [0.12, 250]], dur: 0.13, vol: 0.6 }), k.boing({ f: 320, to: 190, dur: 0.16, at: 0.09, vol: 0.35 })));
registerSfx('sht_koro', (k) => k.pluck({ kind: 'koto', f: k.deg(7), vol: 0.75 }), { vary: 0, gap: 0.02 });
registerSfx('sht_oya', (k) => {
  k.wood({ kind: 'moku', vol: 0.9 });
  k.voice({ say: 'ae', dur: 0.5, pitch: [[0, 210], [0.25, 290], [1, 150]], size: 1.25, growl: 0.5, vol: 1, at: 0.05 });
  k.boing({ f: 420, to: 160, dur: 0.4, vol: 0.5 });
}, { pri: 3 });
registerSfx('sht_zeni', (k) => {
  for (let i = 0; i < 7; i++) k.bell({ kind: 'chan', at: i * 0.07 + (i & 1) * 0.02, vol: 0.45 - i * 0.04 });
  k.voice({ say: 'aa', dur: 0.45, pitch: [[0, 330], [0.3, 420], [1, 240]], size: 0.85, vol: 0.7, at: 0.08 });
}, { pri: 3 });
registerSfx('sht_hum', (k) => [2, 4, 2, 0].forEach((d, i) => k.voice({ say: 'u', dur: 0.2, pitch: k.deg(d) / 4, size: 1.3, vol: 0.5, at: i * 0.21 })), { vary: 0 });
registerSfx('sht_gasa', (k) => (k.noise({ kind: 'bp', f: 2600, dur: 0.12, vol: 0.4, am: [40, 0.8] }), k.noise({ kind: 'bp', f: 3000, dur: 0.16, vol: 0.4, at: 0.2, am: [40, 0.8] }), k.bell({ kind: 'suzu', at: 0.1, vol: 0.3 })), { pri: 2 });
registerSfx('sht_kon', (k) => (k.flute({ kind: 'fue', f: k.deg(9), to: k.deg(14), dur: 0.16, vol: 0.5 }), k.bell({ kind: 'rin', at: 0.1, vol: 0.3 })), { vary: 0, pri: 2 });
registerSfx('sht_hiji', (k) => (k.boing({ f: 210, to: 420, dur: 0.2, vol: 0.8 }), k.taiko({ kind: 'pon', vol: 0.7 })), { pri: 2 });
registerSfx('sht_naku', (k) => k.voice({ say: 'oeoeo', dur: 1.1, pitch: [[0, 260], [0.2, 330], [0.4, 230], [0.6, 300], [1, 160]], size: 1.25, vib: [9, 0.08], vol: 0.9 }), { pri: 3 });
registerSfx('sht_warau', (k) => k.voice({ say: 'aeaeae', dur: 1, pitch: [[0, 190], [0.2, 240], [0.4, 180], [0.6, 230], [1, 140]], size: 1.4, vol: 0.9 }), { pri: 3 });
