// 縁日「羽根つき」の音と、一瞬の言葉
import { registerSfx } from '../../audio/index.ts';
import type { SynthKit } from '../../audio/index.ts';
import { PAL, hash } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { clamp } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { pop, snd } from '../kit.ts';
import { FLOOR, MID } from './core.ts';
import { DOODLES, INK } from './face.ts';

// 板で打つ「カンッ」。芯ほど澄んで高い
const kon = (k: SynthKit, r: number, vol: number, hot: number): void => {
  k.wood({ kind: 'hyoshi', rate: 1.05 * r, vol });
  k.wood({ kind: 'knock', rate: 1.7 * r, vol: vol * 0.7 });
  if (hot) k.mallet({ kind: 'mokkin', f: 880 * r, vol: 0.35, at: 0.004 });
};
registerSfx('hane_kan', (k, o) => kon(k, o.rate ?? 1, 0.88, 1), { vary: 0, pri: 2 });
registerSfx('hane_kon', (k, o) => kon(k, (o.rate ?? 1) * 0.86, 0.85, 0), { vary: 0.02, pri: 2 });
registerSfx('hane_poko', (k, o) => (k.wood({ kind: 'moku', rate: 0.72 * (o.rate ?? 1), vol: 0.9 }), k.taiko({ kind: 'pon', rate: 0.9, vol: 0.4 })), { vary: 0.04, pri: 2 });
// 低い球は「シュッ」、高い球は「ひゅう」
registerSfx('hane_shu', (k) => k.noise({ kind: 'bp', f: [[0, 1400], [0.16, 3600]], dur: 0.2, vol: 1.1 }));
registerSfx('hane_hyuu', (k) => k.flute({ kind: 'fue', f: k.deg(7), to: k.deg(12), dur: 0.3, vol: 0.22 }), { vary: 0 });
registerSfx('hane_swish', (k) => k.noise({ kind: 'bp', f: [[0, 500], [0.09, 1600], [0.18, 600]], dur: 0.19, vol: 0.9 }));
registerSfx('hane_suka', (k) => (k.noise({ kind: 'bp', f: [[0, 700], [0.12, 1900], [0.26, 420]], dur: 0.28, vol: 0.6 }), k.boing({ f: 300, to: 150, dur: 0.28, at: 0.07, vol: 0.45 })), { gap: 0.08 });
registerSfx('hane_pasa', (k) => {
  k.noise({ kind: 'hp', f: 2400, dur: 0.07, vol: 0.5 });
  k.noise({ kind: 'hp', f: 1700, dur: 0.12, at: 0.11, vol: 0.35 });
  k.wood({ kind: 'moku', rate: 0.6, vol: 0.6 });
}, { pri: 2 });
registerSfx('hane_ha', (k) => k.noise({ kind: 'lp', f: [[0, 300], [0.12, 1500], [0.5, 240]], dur: 0.55, vol: 0.95, am: [9, 0.4] }), { pri: 2 });
// 筆が紙をなでる「ぬりぬり」
registerSfx('hane_nuri', (k, o) => {
  const r = o.rate ?? 1;
  for (let i = 0; i < 5; i++) k.noise({ kind: 'bp', f: [[0, 420 * r + i * 60], [0.09, 900 * r + i * 60]], dur: 0.12, a: 0.03, at: i * 0.13, vol: 1.1 });
  k.tone({ f: [[0, 150 * r], [0.6, 210 * r]], dur: 0.62, a: 0.1, vol: 0.16 });
}, { pri: 2 });
registerSfx('hane_kyu', (k) => (k.boing({ f: 420, to: 640, dur: 0.12, vol: 1 }), k.noise({ kind: 'bp', f: 1100, dur: 0.06, vol: 0.7 })), { gap: 0.05 });
registerSfx('hane_pettan', (k) => (k.taiko({ kind: 'pon', rate: 0.8, vol: 1 }), k.noise({ kind: 'lp', f: 800, dur: 0.1, vol: 0.6 }), k.bell({ kind: 'rin', at: 0.12, vol: 0.3 })), { vary: 0, pri: 2 });
registerSfx('hane_sel', (k) => k.pluck({ kind: 'syami', f: k.deg(5), vol: 0.5 }), { vary: 0 });
registerSfx('hane_photo', (k) => (k.wood({ kind: 'clap', vol: 0.7 }), k.noise({ kind: 'hp', f: 3000, dur: 0.05, at: 0.07, vol: 0.5 }), k.bell({ kind: 'kane', at: 0.1, vol: 0.3 })), { vary: 0, pri: 2 });
/** 打つときのかけ声。続くほど高く、力む */
for (const who of [0, 1])
  registerSfx(`hane_ei${who}`, (k, o) => {
    const r = (o.rate ?? 1) * (who ? 0.78 : 1);
    const say = ['ei', 'oi', 'a', 'uo'][Math.floor((o.rate ?? 1) * 97) % 4];
    k.voice({ say, dur: 0.13, pitch: [[0, 330 * r], [0.3, 420 * r], [1, 300 * r]], size: who ? 0.94 : 0.72, vol: 0.42, breath: 0.15 });
  }, { gap: 0.1, vary: 0 });

registerPart('hane_feather', (k, x, y, a = 3) => {
  for (let i = 0; i < a; i++) {
    const p = k.add('petal', ['#ff6b81', '#ffd35c', '#fff6e2', '#6fd6c5'][i % 4], x + k.r(-8, 8), y + k.r(-8, 4), k.r(0.7, 1.2));
    k.shoot(p, -Math.PI / 2 + k.r(-1.2, 1.2), k.r(60, 190));
    p.g = 210;
    p.vr = k.r(-6, 6);
    p.size = k.r(0.7, 1.1);
  }
});
registerPart('hane_sumi', (k, x, y, a = 1) => {
  for (let i = 0; i < 9 * a; i++) {
    const p = k.add('blob', i % 4 ? INK : '#4a3a56', x, y, k.r(0.4, 0.8));
    k.shoot(p, k.r(-Math.PI, 0), k.r(120, 380));
    p.g = 900;
    p.size = k.r(0.35, 0.95);
  }
});

const rateOf = (n: number): number => 1 + Math.min(n, 24) * 0.022;
const MISS = ['早い!', '遅い!', '届かない!'];
export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const P = v.parts;
  switch (name) {
    case 'hane_hit': {
      const who = a & 1;
      const kind = (a >> 1) & 3;
      const q = a >> 3;
      snd(q === 2 ? 'hane_kan' : q ? 'hane_kon' : 'hane_poko', x, { rate: rateOf(b) });
      snd(`hane_ei${who}`, x, { rate: rateOf(b) + hash(b, who) * 0.06, vol: q === 2 ? 1 : 0.7 });
      if (kind) snd(kind === 1 ? 'hane_hyuu' : 'hane_shu', x, { vol: 0.8 });
      if (q === 2) P.emit('spark', x, y), P.emit('hane_feather', x, y, 2);
      else if (q === 0) pop(v, 'へろっ', x, y - 46, { size: 18, color: PAL.stoneL, life: 0.6 });
      if (kind === 2 && q === 2) pop(v, 'ズバッ', x, y - 46, { size: 22, color: PAL.orange, life: 0.55, tilt: who ? 0.12 : -0.12 });
      break;
    }
    case 'hane_serve':
      snd('hane_kon', x);
      snd(`hane_ei${a}`, x);
      break;
    case 'hane_miss':
      snd('hane_suka', x);
      pop(v, MISS[b] ?? 'スカッ', x, y - 26, { size: 22, color: PAL.waterL, edge: a ? PAL.zureX : PAL.michiX, life: 0.7 });
      P.emit('sweat', x, y + 40);
      break;
    case 'hane_fan':
      snd('hane_swish', x);
      break;
    case 'hane_nofan':
      snd('ui_error', x, { vol: 0.4 });
      pop(v, '間に合わない', x, y - 20, { size: 17, color: PAL.stoneL, life: 0.7 });
      break;
    case 'hane_wind':
      snd('hane_ha', x);
      P.emit('wind', x + (a ? -70 : 70), y, a ? -7 : 7, -0.6);
      break;
    case 'hane_push':
      P.emit('wind', x, y, a ? -5 : 5, -0.5);
      pop(v, '押し戻し!', x, y - 34, { size: 19, color: a ? PAL.zureL : PAL.michiL, life: 0.8 });
      break;
    case 'hane_start':
      snd('whistle');
      pop(v, 'ここから本番! 落としたら墨', MID, 118, { size: 24, color: PAL.goldL, life: 1.5 });
      break;
    case 'hane_big':
      snd('drum_roll', MID, { vol: 0.6 });
      break;
    case 'hane_worn':
      snd('hane_pasa', MID);
      pop(v, a ? '羽根がこわれた! もう打てない' : '羽根がぼろぼろ', MID, 116, { size: 19, color: PAL.goldL, life: 1.2 });
      break;
    case 'hane_drop':
      snd('hane_pasa', x);
      P.emit('hane_feather', x, FLOOR - 6, 5);
      P.emit('dust', x, FLOOR);
      if (b) snd(a ? 'voice_wow1' : 'voice_wow0', x), snd(a ? 'voice_yay0' : 'voice_yay1', MID, { vol: 0.7 });
      pop(v, 'ぽとっ', clamp(x, 60, 900), FLOOR - 40, { size: 20, color: PAL.paperL, life: 0.7 });
      break;
    case 'hane_pick':
      snd('drum_don', MID, { vol: 0.8 });
      break;
    case 'hane_brush':
      snd('hane_nuri', MID, { rate: b ? 0.72 : 1 });
      break;
    case 'hane_jita':
      snd('hane_kyu', x);
      snd(a ? 'voice_sorry1' : 'voice_sorry0', x, { vol: b === 1 ? 0.6 : 0 });
      break;
    case 'hane_done':
      snd('hane_pettan', MID);
      P.emit('hane_sumi', x, y, b >= 10 ? 2 : 1);
      if (DOODLES[b]) snd('voice_yay' + (1 - a), a ? 260 : 700, { vol: 0.6 });
      break;
    case 'hane_over':
      snd('fanfare');
      P.emit('confetti', a ? 640 : 320, 130);
      break;
    case 'hane_turn':
      snd('bell');
      break;
    case 'hane_end':
      snd('fanfare');
      break;
    case 'hane_photo':
      snd('hane_photo');
      snd('voice_yay0', 300);
      snd('voice_yay1', 660);
      break;
    default:
      snd(name, x);
  }
}
