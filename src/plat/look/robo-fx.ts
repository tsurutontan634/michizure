// 9章 出来事(fx)ごとの音・粒・揺れ・体のばね
import { registerSfx } from '../../audio/index.ts';
import { registerPart } from '../../art/parts.ts';
import type { PartKit } from '../../art/parts.ts';
import { PAL } from '../../art/ink.ts';
import { text } from '../../art/ui.ts';
import { registerFxLook } from '../look.ts';
import type { FxKit, FxLook } from '../look.ts';
import { BR, COL, FE, kick } from './robo-body.ts';
import { yenText } from './robo-yen.ts';

const P = [1, 0.8] as const;
type K = Parameters<Parameters<typeof registerSfx>[1]>[0];
/** 2人の声。朱は高め、青緑は低め */
const voice = (k: K, i: number, say: any, dur: number, a: number, b: number, vol = 1.2, at = 0): void => k.voice({ say, dur, pitch: [[0, a * P[i]], [1, b * P[i]]], vol, at });
const S = (n: string, f: (k: K) => void, gap = 0.05, pri: 0 | 1 | 2 | 3 = 1): void => registerSfx('robo_' + n, f, { gap, pri });

// ── 体 ──
S('henkei', (k) => { [0, 0.09, 0.18, 0.27].forEach((a, i) => k.wood({ kind: 'knock', rate: 0.7 + i * 0.16, at: a, vol: 1 })); k.bell({ kind: 'chan', at: 0.36, vol: 1 }); k.taiko({ kind: 'oo', at: 0.36, vol: 1.2 }); }, 0.3);
S('kousan', (k) => { k.creak({ f: 220, to: 420, dur: 0.12, vol: 0.7 }); k.wood({ kind: 'hyoshi', at: 0.1, vol: 1.3 }); k.bell({ kind: 'clank', at: 0.12, vol: 0.9 }); [0, 4, 9].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 4), at: 0.14 + i * 0.06, vol: 0.7, rev: 0.3 })); }, 0.1, 2);
S('kaneko', (k) => { k.bell({ kind: 'gong', vol: 1.5, rev: 0.4 }); k.taiko({ kind: 'oo', rate: 0.8, vol: 1 }); }, 0.15, 3);
S('musi', (k) => { k.horn({ kind: 'tuba', f: 104, dur: 0.3, vol: 1 }); }, 0.2);
S('ashi', (k) => { k.wood({ kind: 'knock', rate: 0.55, vol: 0.8 }); k.taiko({ kind: 'oo_soft', rate: 1.2, vol: 0.55 }); }, 0.12);
S('kusshin', (k) => { k.creak({ f: 260, to: 180, dur: 0.1, vol: 0.5 }); }, 0.05);
S('jump', (k) => { k.boing({ f: 110, to: 330, dur: 0.24, vol: 1.1 }); k.wood({ kind: 'clap', vol: 0.7 }); k.noise({ f: [[0, 400], [0.2, 1600]], dur: 0.24, kind: 'bp', q: 1, vol: 0.6 }); });
S('chaku', (k) => { k.taiko({ kind: 'oo', rate: 0.85, vol: 1.2 }); k.wood({ kind: 'knock', rate: 0.5, vol: 1 }); k.bell({ kind: 'clank', vol: 0.3, at: 0.03 }); }, 0.08);
S('shiko0', (k) => { k.voice({ say: 'oo', dur: 0.4, pitch: [[0, 180], [1, 420]], vol: 0.9 }); k.creak({ f: 140, to: 240, dur: 0.3, vol: 0.6 }); }, 0.1);
S('shiko', (k) => { k.taiko({ kind: 'oo', rate: 0.5, vol: 2, rev: 0.4 }); k.noise({ f: [[0, 900], [0.4, 60]], dur: 0.5, kind: 'lp', vol: 1.5 }); k.grains({ kind: 'stone', dur: 0.4, n: 12, vol: 0.7, at: 0.05 }); }, 0.1, 3);
S('gaku', (k) => { k.boing({ f: 300, to: 110, dur: 0.22, vol: 1.2 }); k.creak({ f: 300, dur: 0.1, vol: 0.5 }); }, 0.1);
S('gochin', (k) => { k.wood({ kind: 'knock', rate: 0.6, vol: 1.6 }); k.bell({ kind: 'clank', vol: 1.2 }); k.boing({ f: 380, to: 90, dur: 0.5, vol: 1, at: 0.04 }); [0, 0.13, 0.26].forEach((a, i) => k.bell({ kind: 'suzu', at: 0.25 + a, vol: 0.4, rate: 1 + i * 0.1 })); }, 0.1, 3);
S('goto', (k) => { k.wood({ kind: 'knock', rate: 0.7, vol: 0.9 }); }, 0.15);
// ── 腕 ──
S('furi', (k) => { k.noise({ f: [[0, 500], [0.12, 2200]], dur: 0.16, kind: 'bp', q: 1.2, vol: 0.9 }); k.creak({ f: 300, to: 620, dur: 0.1, vol: 0.4 }); });
S('furi2', (k) => { k.noise({ f: [[0, 300], [0.2, 1800]], dur: 0.26, kind: 'bp', q: 1, vol: 1.2 }); k.voice({ say: 'oa', dur: 0.26, pitch: [[0, 420], [1, 280]], vol: 1.1 }); });
S('hit', (k) => { k.taiko({ kind: 'oo', vol: 1.3 }); k.taiko({ kind: 'shime', vol: 0.9 }); k.noise({ f: [[0, 2600], [0.1, 500]], dur: 0.16, kind: 'lp', vol: 1.1 }); }, 0.05, 2);
S('hit2', (k) => { k.taiko({ kind: 'oo', rate: 0.65, vol: 1.9 }); k.wood({ kind: 'hyoshi', vol: 1.2 }); k.noise({ f: [[0, 3000], [0.2, 300]], dur: 0.32, kind: 'lp', vol: 1.5 }); }, 0.05, 3);
S('kaan', (k) => { k.bell({ kind: 'clank', vol: 1.7, rev: 0.3 }); k.bell({ kind: 'chappa', vol: 0.5 }); k.boing({ f: 700, to: 260, dur: 0.4, vol: 0.6, at: 0.03 }); }, 0.1, 2);
S('suka', (k) => { k.noise({ f: [[0, 1400], [0.2, 400]], dur: 0.2, kind: 'bp', q: 1.4, vol: 0.5 }); }, 0.08);
S('hiza', (k) => { k.boing({ f: 420, to: 160, dur: 0.18, vol: 0.9 }); k.bell({ kind: 'clank', vol: 0.4 }); }, 0.08);
S('tate', (k) => { k.wood({ kind: 'clap', vol: 1.1 }); k.bell({ kind: 'clank', vol: 0.5 }); k.creak({ f: 200, to: 320, dur: 0.08, vol: 0.5 }); }, 0.06);
S('tate1', (k) => { k.wood({ kind: 'knock', rate: 1.1, vol: 0.6 }); }, 0.06);
S('uke', (k) => { k.wood({ kind: 'clap', vol: 1.5 }); k.bell({ kind: 'chappa', vol: 0.7 }); k.mallet({ kind: 'tekkin', f: k.deg(9), at: 0.03, vol: 0.7, rev: 0.3 }); k.taiko({ kind: 'pon', vol: 0.9 }); }, 0.06, 2);
S('hurt', (k) => { k.taiko({ kind: 'oo', rate: 0.75, vol: 1.5 }); k.bell({ kind: 'clank', vol: 1 }); voice(k, 0, 'ua', 0.25, 700, 380, 1, 0.04); voice(k, 1, 'ia', 0.28, 640, 320, 0.9, 0.09); k.grains({ kind: 'wood', dur: 0.3, n: 6, vol: 0.7, at: 0.05 }); }, 0.1, 3);
S('boom', (k) => { k.taiko({ kind: 'oo', rate: 0.5, vol: 2 }); k.noise({ f: [[0, 2400], [0.1, 600], [1, 60]], dur: 1.1, kind: 'lp', vol: 1.7, rev: 0.4 }); k.grains({ kind: 'wood', dur: 0.8, n: 20, vol: 1, at: 0.1 }); k.boing({ f: 600, to: 80, dur: 0.8, vol: 0.8, at: 0.15 }); voice(k, 0, 'aa', 0.6, 520, 900, 1, 0.12); voice(k, 1, 'aa', 0.6, 500, 860, 1, 0.16); }, 0.3, 3);
S('tsukamu', (k) => { k.wood({ kind: 'clap', vol: 1.3 }); k.voice({ say: 'io', dur: 0.2, pitch: [[0, 330], [1, 560]], vol: 1.1 }); k.taiko({ kind: 'shime', vol: 0.8 }); }, 0.06, 2);
S('nageru', (k) => { k.voice({ say: 'oi', dur: 0.3, pitch: [[0, 620], [1, 340]], vol: 1.2 }); k.noise({ f: [[0, 500], [0.3, 2400]], dur: 0.34, kind: 'bp', q: 1, vol: 1 }); }, 0.06, 2);
// ── 声 ──
for (const i of [0, 1] as const) {
  S(`yobu${i}`, (k) => { voice(k, i, 'o', 0.14, 460, 540); voice(k, i, 'oi', 0.24, 560, 700, 1.3, 0.15); k.wood({ kind: 'clap', vol: 0.6 }); }, 0.1, 2);
  S(`mada${i}`, (k) => voice(k, i, 'u', 0.12, 260, 190, 0.8), 0.1);
  S(`ichi${i}`, (k) => { voice(k, i, i ? 'ui' : 'ii', 0.13, i ? 470 : 520, i ? 430 : 600, 1.1); k.taiko({ kind: i ? 'pon' : 'shime', rate: i ? 0.8 : 1, vol: 0.9 }); k.wood({ kind: 'knock', rate: i ? 0.6 : 0.75, vol: 0.9 }); }, 0.06);
  S(`ichio${i}`, (k) => { voice(k, i, 'io', 0.24, 420, 640, 1.2); k.taiko({ kind: 'oo', rate: i ? 0.9 : 1.1, vol: 1.1 }); k.wood({ kind: 'knock', rate: i ? 0.5 : 0.62, vol: 1 }); }, 0.06);
  S(`otto${i}`, (k) => voice(k, i, 'oo', 0.4, 380, 720, 1), 0.2);
}
// ── 一歩 ──
S('mata', (k) => { k.noise({ f: [[0, 2600], [0.3, 1200]], dur: 0.34, kind: 'bp', q: 2.2, vol: 1.3 }); k.creak({ f: 180, to: 620, dur: 0.3, vol: 1 }); k.voice({ say: 'aa', dur: 0.7, pitch: [[0, 420], [0.3, 980], [1, 700]], vol: 1.3, at: 0.24 }); k.taiko({ kind: 'oo', at: 0.28, vol: 1.2 }); }, 0.2, 3);
S('siri', (k) => { k.boing({ f: 300, to: 90, dur: 0.24, vol: 1 }); k.taiko({ kind: 'oo', rate: 0.8, at: 0.1, vol: 1.5 }); k.voice({ say: 'uu', dur: 0.4, pitch: [[0, 640], [1, 360]], vol: 1.1, at: 0.14 }); }, 0.2, 3);
S('achi', (k) => { k.noise({ f: 4200, dur: 0.4, kind: 'bp', q: 1.4, vol: 0.9 }); [0, 0.13].forEach((a) => k.voice({ say: 'a', dur: 0.1, pitch: [[0, 800], [1, 980]], vol: 1.3, at: a })); }, 0.2, 2);
S('nuku', (k) => { k.noise({ f: [[0, 400], [0.2, 1500]], dur: 0.2, kind: 'bp', q: 3, vol: 1.2 }); k.boing({ f: 160, to: 640, dur: 0.12, vol: 0.9, at: 0.12 }); }, 0.1);
S('nuta', (k) => { k.noise({ f: [[0, 800], [0.2, 260]], dur: 0.28, kind: 'bp', q: 1.6, vol: 1.2 }); }, 0.1);
S('posu', (k) => { k.noise({ f: [[0, 700], [0.2, 200]], dur: 0.24, kind: 'lp', vol: 0.8 }); k.voice({ say: 'e', dur: 0.2, pitch: [[0, 400], [1, 300]], vol: 0.7, at: 0.2 }); }, 0.1);
S('seno', (k) => { k.voice({ say: 'e', dur: 0.3, pitch: [[0, 380], [1, 520]], vol: 1.1 }); k.creak({ f: 160, to: 260, dur: 0.26, vol: 0.6 }); }, 0.1);
S('kaikyaku', (k) => { k.voice({ say: 'oi', dur: 0.45, pitch: [[0, 700], [1, 900]], vol: 1.4 }); k.boing({ f: 120, to: 620, dur: 0.4, vol: 1.2 }); k.taiko({ kind: 'oo', vol: 1.4 }); k.wood({ kind: 'hyoshi', vol: 1.2 }); k.bell({ kind: 'chan', at: 0.1, vol: 0.8 }); }, 0.2, 3);
S('karaburi', (k) => { k.noise({ f: [[0, 400], [0.2, 1900]], dur: 0.24, kind: 'bp', q: 1, vol: 0.8 }); k.boing({ f: 240, to: 170, dur: 0.2, vol: 0.5, at: 0.14 }); }, 0.1);
S('pecha', (k) => { k.noise({ f: [[0, 1200], [0.3, 160]], dur: 0.34, kind: 'lp', vol: 1.6 }); k.taiko({ kind: 'oo', rate: 0.6, vol: 1.7 }); k.horn({ kind: 'tuba', f: 73, dur: 0.5, vol: 0.9, at: 0.25 }); }, 0.2, 3);
// ── トロッコ・よじ登り ──
S('gatan', (k) => { k.bell({ kind: 'clank', vol: 0.3 }); k.wood({ kind: 'knock', rate: 0.7, vol: 0.5 }); }, 0.08);
S('gashi', (k) => { k.bell({ kind: 'clank', vol: 0.8 }); k.wood({ kind: 'clap', vol: 0.9 }); }, 0.06);
S('zuru', (k) => { k.creak({ f: 420, to: 160, dur: 0.5, vol: 0.9 }); k.voice({ say: 'aa', dur: 0.5, pitch: [[0, 700], [1, 400]], vol: 1 }); }, 0.2, 2);
S('don', (k) => { k.taiko({ kind: 'oo', rate: 0.55, vol: 1.9 }); k.noise({ f: [[0, 2000], [0.1, 500], [0.7, 60]], dur: 0.8, kind: 'lp', vol: 1.6, rev: 0.3 }); }, 0.08, 3);
// ── 物 ──
S('kowasu', (k) => { k.taiko({ kind: 'oo', rate: 0.6, vol: 1.6 }); k.noise({ f: [[0, 2400], [0.3, 200]], dur: 0.6, kind: 'lp', vol: 1.3 }); k.grains({ kind: 'wood', dur: 0.7, n: 18, vol: 1.1, at: 0.03 }); k.grains({ kind: 'stone', dur: 0.6, n: 10, vol: 0.7, at: 0.12 }); }, 0.08, 3);
S('yaburu', (k) => { k.noise({ f: [[0, 5200], [0.16, 2200]], dur: 0.24, kind: 'bp', q: 0.9, vol: 1.4 }); k.grains({ kind: 'wood', dur: 0.4, n: 10, vol: 0.9 }); k.taiko({ kind: 'pon', vol: 1 }); }, 0.06, 2);
S('hibi', (k) => { k.wood({ kind: 'knock', rate: 0.7, vol: 1 }); k.grains({ kind: 'wood', dur: 0.2, n: 5, vol: 0.7 }); }, 0.05);
S('ya', (k) => { k.pluck({ kind: 'bass', f: 180, bend: 5, dur: 0.16, vol: 0.9 }); k.noise({ f: [[0, 3000], [0.16, 1200]], dur: 0.2, kind: 'bp', q: 1.6, vol: 0.6 }); }, 0.05);
S('kiri', (k) => { k.pluck({ kind: 'syami', f: 740, dur: 0.12, vol: 0.4 }); }, 0.1);
S('sasaru', (k) => { k.wood({ kind: 'clap', rate: 1.3, vol: 0.8 }); k.boing({ f: 320, to: 260, dur: 0.24, vol: 0.4 }); }, 0.05);
S('oi', (k) => { k.voice({ say: 'o', dur: 0.24, pitch: [[0, 180], [1, 150]], vol: 1.6, size: 1.6, growl: 0.8 }); k.voice({ say: 'a', dur: 0.4, pitch: [[0, 210], [1, 120]], vol: 1.7, size: 1.6, growl: 0.9, at: 0.24 }); k.taiko({ kind: 'oo', rate: 0.6, vol: 1.6, at: 0.24 }); }, 0.5, 3);
S('neko', (k) => { k.voice({ say: 'ia', dur: 0.7, pitch: [[0, 380], [0.4, 720], [1, 420]], vol: 1.5, size: 1.5 }); k.bell({ kind: 'suzu', vol: 1, at: 0.1 }); k.taiko({ kind: 'oo', rate: 0.6, vol: 1.5 }); }, 0.5, 3);
S('oiashi', (k) => { k.taiko({ kind: 'oo', rate: 0.5, vol: 0.9 }); }, 0.1);
S('oiashi1', (k) => { k.taiko({ kind: 'oo_soft', rate: 0.6, vol: 0.9 }); k.bell({ kind: 'suzu', vol: 0.25 }); }, 0.1);
S('toru', (k) => { k.wood({ kind: 'clap', vol: 0.9 }); k.voice({ say: 'e', dur: 0.14, pitch: [[0, 760], [1, 900]], vol: 0.8 }); }, 0.05);
S('zako', (k) => { k.boing({ f: 520, to: 180, dur: 0.16, vol: 0.7 }); k.voice({ say: 'e', dur: 0.12, pitch: [[0, 900], [1, 560]], vol: 0.8 }); k.wood({ kind: 'knock', rate: 1.2, vol: 0.8 }); }, 0.04);
S('oni', (k) => { k.voice({ say: 'a', dur: 0.4, pitch: [[0, 150], [1, 210]], vol: 1.3, size: 1.5, growl: 0.9 }); }, 0.2, 2);
S('kanabo', (k) => { k.taiko({ kind: 'oo', rate: 0.6, vol: 1.6 }); k.bell({ kind: 'clank', vol: 0.9 }); }, 0.1, 2);
S('goro', (k) => { k.taiko({ kind: 'pon', rate: 0.6, vol: 0.8 }); k.grains({ kind: 'wood', dur: 0.4, n: 8, vol: 0.6 }); }, 0.1);
S('wave', (k) => { k.horn({ kind: 'brass', f: 175, dur: 0.6, vol: 1 }); k.taiko({ kind: 'oo', vol: 1 }); }, 0.3, 2);
S('wave1', (k) => { [0, 4, 7, 12].forEach((n, i) => k.mallet({ kind: 'tekkin', f: k.deg(n + 2), at: i * 0.07, vol: 0.9, rev: 0.3 })); k.wood({ kind: 'hyoshi', at: 0.3, vol: 1.1 }); }, 0.3, 2);
S('yure', (k) => { k.noise({ f: [[0, 500], [0.2, 900]], dur: 0.2, kind: 'bp', q: 3, vol: 0.7 }); k.wood({ kind: 'knock', rate: 0.8, vol: 0.4 }); }, 0.14);
S('mogu', (k) => { [0, 0.15, 0.3].forEach((a) => { k.wood({ kind: 'clap', rate: 0.8, at: a, vol: 0.8 }); k.voice({ say: 'u', dur: 0.12, pitch: 260, at: a, vol: 1 }); }); }, 0.2);
S('mari', (k) => { k.taiko({ kind: 'pon', vol: 1.2 }); k.boing({ f: 200, to: 460, dur: 0.18, vol: 0.7 }); }, 0.05);
S('hyu', (k) => { k.flute({ kind: 'fue', f: 1400, to: 500, dur: 0.6, vol: 0.6 }); }, 0.2);
S('ochiru', (k) => { k.voice({ say: 'aa', dur: 1, pitch: [[0, 900], [1, 220]], vol: 1.3 }); k.taiko({ kind: 'oo', rate: 0.5, at: 0.95, vol: 1.8 }); }, 0.5, 3);

// ── 粒 ──
/** 壁が割れて、奥へ手前へ飛び散る。a=種類 b=高さ */
const DEB: readonly (readonly [string, string][])[] = [
  [['scrap', PAL.paperL], ['strip', PAL.paper], ['plank', PAL.wood], ['plank', PAL.woodL]], // 障子
  [['streak', PAL.straw], ['streak', PAL.strawL], ['puff', PAL.strawL], ['chip', PAL.strawD]], // 俵
  [['plank', PAL.wood], ['plank', PAL.woodD], ['chunk', '#4a5a73'], ['chunk', '#e9dcc2'], ['scrap', PAL.paperL]], // 長屋
  [['plank', PAL.wood], ['chunk', '#4a5a73'], ['chunk', '#e9dcc2'], ['scrap', PAL.michi], ['scrap', PAL.zure]], // 家
  [['chunk', PAL.michi], ['chunk', PAL.zure], ['strip', PAL.paperL], ['chunk', PAL.paperD]], // 封印
  [['plank', '#7a4636'], ['chunk', '#4a5a73'], ['chunk', '#fdf1e2'], ['scrap', PAL.red]], // 扉
  [['chunk', FE.m], ['chunk', FE.l], ['chunk', BR.m], ['spark', BR.l]], // 門
  [['chunk', PAL.gold], ['chunk', '#4a5a73'], ['chunk', '#e9dcc2'], ['plank', PAL.woodD], ['twinkle', PAL.goldL]], // 天守
];
const SAFE: Record<string, string> = { spark: 'ember' };
registerPart('robo_hahen', (k, x, y, a = 0, b = 128) => {
  const t = DEB[a] ?? DEB[2];
  const n = Math.round(10 + b * 0.16);
  for (let i = 0; i < n; i++) {
    const [sh, col] = t[i % t.length];
    const p = k.add(SAFE[sh] ?? sh, col, x + k.r(-20, 20), y + k.r(-0.5, 0.5) * b, k.r(0.7, 1.4));
    p.vx = k.r(-160, 460) * (i % 5 ? 1 : -0.8);
    p.vy = k.r(-460, 40);
    p.g = 900;
    p.vr = k.r(-9, 9);
    p.rot = k.r(0, 6);
    p.size = sh === 'plank' ? k.r(0.9, 1.9) : k.r(0.9, 2.1);
    p.floor = y + b * 0.5 - 3;
    p.bounce = 0.35;
  }
  for (let i = 0; i < 7; i++) {
    const p = k.add(i % 2 ? 'puff' : 'puff2', PAL.paperD, x + k.r(-30, 60), y + k.r(-0.4, 0.5) * b, k.r(0.5, 0.95));
    p.vx = k.r(-60, 160);
    p.vy = k.r(-70, 0);
    p.size = k.r(1.2, 2.3);
  }
  k.flash(x, y, 60 + b * 0.14, PAL.paperL, 0.13);
});
/** 弁償額が飛び出す */
registerPart('robo_yenp', (k, x, y, a = 0) => {
  const s = `弁償 +${yenText(a)}`;
  const big = a >= 10000 ? 34 : a >= 1000 ? 27 : 21;
  const p = k.draw((c, q) => {
    const u = q.t / q.life;
    c.globalAlpha = Math.min(1, (1 - u) * 3);
    text(c, s, 0, 0, { size: big * Math.min(1.12, 0.4 + q.t * 7), align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.redD, strokeW: 5, font: 'head' });
    c.globalAlpha = 1;
  }, x, y, 1.25);
  p.vy = -64;
  p.drag = 1.4;
});
/** 殴った所。a=大 b=色 */
registerPart('robo_bashi', (k, x, y, a = 0, b = 0) => {
  k.flash(x, y, a ? 84 : 54, PAL.paperL, 0.13);
  k.flash(x, y, a ? 54 : 34, COL[b === 1 ? 1 : 0].l, 0.17);
  k.ring(x, y, a ? 120 : 74, COL[b === 1 ? 1 : 0].l, 0.3, a ? 10 : 6);
  for (let i = 0; i < (a ? 18 : 10); i++) {
    const p = k.add('streak', i % 2 ? PAL.goldL : PAL.paperL, x, y, k.r(0.2, 0.42));
    k.shoot(p, k.r(-Math.PI, Math.PI), k.r(200, a ? 620 : 420));
    p.aim = true;
    p.drag = 4;
    p.size = k.r(1, 1.9);
  }
});
/** 地響き。両側へ走る砂けむり。a=幅 */
registerPart('robo_jihibiki', (k, x, y, a = 90) => {
  for (const d of [-1, 1]) for (let i = 0; i < 9; i++) {
    const p = k.add(i % 2 ? 'puff' : 'puff2', i % 3 ? PAL.paperD : PAL.strawL, x + d * 20, y - 4, k.r(0.35, 0.7));
    p.vx = d * k.r(0.5, 1) * a * 5;
    p.vy = k.r(-90, -10);
    p.drag = 5;
    p.size = k.r(0.8, 1.7);
  }
  k.ring(x, y - 4, a * 1.5, PAL.paperL, 0.3, 8);
});
const bits = (k: PartKit, x: number, y: number, n: number, col: string[], sh = 'chunk', sp = 340): void => {
  for (let i = 0; i < n; i++) {
    const p = k.add(sh, col[i % col.length], x, y, k.r(0.5, 1));
    k.shoot(p, k.r(-2.8, -0.35), k.r(sp * 0.3, sp));
    p.g = 800;
    p.vr = k.r(-10, 10);
    p.size = k.r(0.7, 1.6);
  }
};
/** つかめる物が砕けた。a=MONO の番号 b=大きさ */
const MC: readonly (readonly [string, string[]])[] = [
  ['chunk', [PAL.stone, PAL.stoneD, PAL.stoneL]], ['plank', [PAL.woodL, PAL.wood, PAL.leaf]], ['chunk', ['#f7ecd2', '#4a5a73', PAL.wood]], ['plank', ['#7c3b2c', '#ad5c3c', FE.m]],
  ['scrap', [PAL.red, PAL.paperL, PAL.rice ?? PAL.paper]], ['plank', ['#c8503c', '#4a5a73', PAL.gold]], ['chunk', ['#6f9a86', '#a9d0b4', BR.m]], ['ember', ['#d0428a', PAL.goldL]],
  ['chunk', [PAL.paperL, PAL.gold, PAL.red]], ['chunk', [PAL.stone, PAL.stoneL]],
];
registerPart('robo_bara', (k, x, y, a = 0, b = 48) => {
  const [sh, col] = MC[a] ?? MC[0];
  bits(k, x, y, Math.round(8 + b * 0.12), col, sh, 280 + b * 2);
  for (let i = 0; i < 4; i++) k.add('puff', PAL.paperD, x + k.r(-b, b) * 0.4, y + k.r(-b, b) * 0.4, k.r(0.4, 0.7)).size = 0.8 + b / 60;
});
registerPart('robo_neji', (k, x, y) => bits(k, x, y, 7, [BR.m, BR.l, FE.l], 'chip', 420));

registerSfx('robo_zeni', (k) => { k.bell({ kind: 'suzu', vol: 0.5 }); [0, 0.06].forEach((a, i) => k.mallet({ kind: 'tekkin', f: 1560 + i * 520, at: a, vol: 0.7 })); }, { gap: 0.06, pri: 1 });

// ── 出来事 ──
const fx = (n: string, f: FxLook): void => registerFxLook('robo_' + n, f);
const one = (n: string, s = n, vol = 1, more?: FxLook): void => fx(n, (f, x, y, a, b) => { f.play('robo_' + s, vol); more?.(f, x, y, a, b); });
const by = (n: string, s = n): void => fx(n, (f, _x, _y, a) => f.play(`robo_${s}${a === 1 ? 1 : 0}`));
fx('kuru', (f) => f.play('robo_kiri', 0.9, 1.3));
fx('yen', (f, x, y, a) => { f.emit('robo_yenp', x, y, a); f.play('robo_zeni', 0.7, a >= 10000 ? 0.8 : 1.1); });
one('guard', 'uke', 1, (f, x, y) => { f.emit('spark', x, y); f.emit('ring', x, y, 44); f.shake(3); kick(30); });
one('hurt', 'hurt', 1, (f, x, y, a) => { f.emit('robo_neji', x, y); f.emit('robo_bashi', x, y, 0); f.shake(9); kick(130, -a * 1.6); });
one('boom', 'boom', 1, (f, x, y, a) => { if (!a) f.emit('boom', x, y, 80); f.emit('robo_neji', x, y); f.emit('robo_bara', x, y, 1, 90); f.emit('smoke', x, y); f.shake(12); });
fx('swap', (f, x, y, _a, why) => {
  f.play(why === 1 ? 'robo_kaneko' : 'robo_kousan');
  if (why === 1) f.play('robo_kousan');
  f.emit('ring', x, y, 96, 0);
  f.emit('ring', x, y, 66, 1);
  f.emit('sparkle', x, y, 60);
  f.shake(4);
  kick(-90);
});
one('henkei', 'henkei', 1, (f, x, y) => { f.emit('smoke', x, y, 0.8); f.emit('sparkle', x, y, 70); kick(-120); });
one('musi');
by('mada');
by('yobu');
one('kusshin', 'kusshin', 0.8, () => kick(60));
one('shiko0');
one('shiko', 'shiko', 1, (f, x, y, a) => { f.emit('robo_jihibiki', x, y, a); f.shake(10); kick(220); });
one('gaku', 'gaku', 1, () => kick(150));
one('jump', 'jump', 1, (f, x, y) => { f.emit('jump', x, y); f.emit('dust', x, y); kick(-110); });
one('ashi', 'ashi', 0.75, (f, x, y) => { f.emit('run', x, y); f.shake(1); kick(26); });
one('gochin', 'gochin', 1, (f, x, y, a) => { f.emit('star', x, y); f.emit('robo_bashi', x, y, 0); f.shake(7); kick(90, -a * 2.6); });
one('land', 'chaku', 1, (f, x, y, a) => { f.emit('land', x, y, 12); if (a > 9) f.emit('robo_jihibiki', x, y, 60); f.shake(Math.min(8, 1 + a * 0.5)); kick(50 + a * 14); });
one('goto', 'goto', 1, (f, x, y) => { f.emit('dust', x, y); f.shake(2); });
fx('furi', (f, _x, _y, a) => { f.play(a ? 'robo_furi2' : 'robo_furi'); kick(0, a ? 1 : 0.5); });
fx('hit', (f, x, y, a) => { f.play(a ? 'robo_hit2' : 'robo_hit'); f.emit('robo_bashi', x, y, a, 1 - (((f.s.x.robo as any)?.leg ?? 0) as number)); f.shake(a ? 9 : 5); });
one('kaan', 'kaan', 1, (f, x, y) => { f.emit('spark', x, y); f.emit('ring', x, y, 40); f.shake(5); });
one('suka', 'suka', 0.7);
one('hiza', 'hiza', 1, () => kick(110));
one('tate0', 'tate');
one('tate1');
one('tsukamu', 'tsukamu', 1, (f, x, y, a) => { f.emit('ring', x, y, 60, a); f.emit('sparkle', x, y, 40); f.shake(4); kick(130); });
one('mata', 'mata', 1, (f, x, y) => { f.emit('star', x, y - 20); f.emit('dust', x, y); f.shake(7); });
one('siri', 'siri', 1, (f, x, y) => { f.emit('land', x, y, 14); f.emit('star', x, y - 30); f.shake(7); });
one('achi', 'achi', 1, (f, x, y) => f.emit('smoke', x, y - 6));
one('yakedo', 'achi', 1, (f, x, y) => { f.emit('smoke', x, y - 6); f.emit('spark', x, y - 6); });
one('nuku', 'nuku', 1, (f, x, y) => f.emit('splash', x, y));
one('keri0', 'furi', 0.8);
one('fumidasu', 'furi', 0.4);
fx('fumihazusi', (f, x, y, a) => { f.play(`robo_otto${a === 1 ? 1 : 0}`); f.emit('sweat', x, y - 60); });
one('nuta', 'nuta', 1, (f, x, y) => f.emit('splash', x, y));
fx('ichini', (f, x, y, a, b) => { f.play(`robo_ichi${b === 2 ? 'o' : ''}${a === 1 ? 1 : 0}`); f.emit('dust', x, y); f.emit('ring', x, y - 4, b === 2 ? 34 : 24, a); f.shake(b === 2 ? 3 : 1.6); kick(b === 2 ? 90 : 55); });
one('posu', 'posu', 1, (f, x, y) => f.emit('smoke', x, y));
one('seno', 'seno', 1, () => kick(110));
one('kaikyaku', 'kaikyaku', 1, (f, x, y) => { f.emit('jump', x, y); f.emit('ring', x, y, 80); f.shake(5); kick(-160); });
one('kaikyaku1', 'chaku', 1, (f, x, y) => { f.emit('robo_jihibiki', x, y, 80); f.emit('confetti', x, y - 100); f.shake(9); kick(200); });
one('karaburi');
one('pecha', 'pecha', 1, (f, x, y) => { f.emit('robo_jihibiki', x, y, 80); f.emit('star', x, y - 20); f.shake(11); });
one('gatan', 'gatan', 0.5, (f, x, y) => f.emit('spark', x - 30, y));
one('gashi', 'gashi', 1, (f, x, y, a) => { f.emit('ring', x, y, 30, a); f.emit('spark', x, y); f.shake(2); kick(40); });
one('hanasu', 'furi', 0.7);
one('nobasu', 'furi', 0.8);
one('todokanai', 'karaburi');
one('zuru', 'zuru', 1, (f, x, y) => { f.emit('sweat', x, y); kick(120); });
one('hibi', 'hibi', 1, (f, x, y) => f.emit('break', x, y));
fx('kowasu', (f, x, y, a, b) => {
  f.play(a === 0 ? 'robo_yaburu' : 'robo_kowasu', b >= 128 ? 1 : 0.8);
  f.emit('robo_hahen', x, y, a, b);
  if (a === 1 || a === 7) f.emit('rice', x, y - 20);
  f.shake(a === 0 ? 5 : b >= 128 ? 11 : 6);
});
one('yuka', 'hibi', 1, (f, x, y) => f.emit('break', x, y));
one('kane', 'kaneko', 1, (f, x, y) => { f.emit('sparkle', x, y, 50); f.emit('ring', x, y, 90); f.shake(6); });
one('kiri', 'kiri', 0.8);
one('ya', 'ya', 1, (f, x, y) => f.emit('smoke', x, y));
one('yasasaru', 'sasaru', 0.8, (f, x, y) => f.emit('spark', x, y));
fx('oi', (f, x, y, a) => { f.play(a ? 'robo_neko' : 'robo_oi'); f.emit('smoke', x, y); f.shake(12); });
fx('oiashi', (f, x, y, a) => { f.play(a ? 'robo_oiashi1' : 'robo_oiashi', 0.9); f.emit('dust', x, y); if (a) f.emit('coin', x, y - 20); f.shake(a ? 1.2 : 3); });
one('ochiru', 'ochiru', 1, (f, x, y) => { f.emit('sweat', x, y - 60); f.emit('coin', x, y); f.shake(6); });
one('don', 'don', 1, (f, x, y, a) => { f.emit('boom', x, y, a); f.emit('smoke', x, y); f.shake(11); });
fx('kudake', (f, x, y, a, b) => { f.play('break', 1, 0.8); f.play('robo_hibi', 1, 0.8); f.emit('robo_bara', x, y, a, b); f.shake(b > 60 ? 6 : 3); });
one('yure', 'yure', 0.8);
one('inasu', 'toru', 0.7, (f, x, y) => f.emit('sweat', x, y));
one('oku', 'chaku', 0.8, (f, x, y) => { f.emit('land', x, y, 8); f.shake(2); });
one('taberu', 'mogu', 1, (f, x, y) => { f.emit('rice', x, y); f.emit('heart', x, y); });
one('nageru', 'nageru', 1, (f, x, y) => { f.emit('smoke', x, y, 0.8); f.shake(4); kick(-60, 1.4); });
one('tou', 'furi', 0.8, (f, x, y) => f.emit('dust', x, y));
one('marikuru', 'mari', 0.8, (f, x, y) => f.emit('ring', x, y, 40));
one('keru', 'hit2', 1, (f, x, y, a) => { f.play('robo_mari'); f.emit('robo_bashi', x, y, 1, a); f.shake(8); });
one('hazumu', 'mari', 0.7);
one('okekuru', 'kiri', 0.9);
one('taosu', 'zako', 1, (f, x, y) => { f.emit('smoke', x, y, 0.8); f.emit('robo_neji', x, y); });
one('ashigaru', 'zako', 0.8, (f, x, y) => f.emit('smoke', x, y, 0.8));
one('toritsuku', 'toru', 1, (f, x, y) => { f.emit('dust', x, y); f.shake(1.5); });
one('oni', 'oni');
one('kanabo', 'kanabo', 1, (f, x, y) => { f.emit('robo_jihibiki', x, y, 50); f.shake(7); });
one('gorogoro', 'goro', 1, (f, x, y) => f.emit('dust', x, y));
one('wave');
one('wave1');
one('deru', 'zako', 0.5, (f, x, y) => f.emit('smoke', x, y, 0.8));
one('otoshi', 'hyu', 1, (f, x, y) => f.emit('sparkle', x, y, 30));
export type { FxKit };
