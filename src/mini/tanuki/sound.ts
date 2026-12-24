// 縁日「化けだぬき」の音と粒と、一瞬の言葉
import { registerSfx } from '../../audio/index.ts';
import { PAL } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import type { View } from '../../core/types.ts';
import { pop, snd } from '../kit.ts';

// どろん。ふっと吸って、煙がぼわっと広がる
registerSfx('tan_doron', (k) => {
  k.taiko({ kind: 'oo', rate: 0.85, vol: 1.1 });
  k.noise({ kind: 'lp', f: [[0, 400], [0.06, 2600], [0.5, 240]], dur: 0.55, a: 0.02, vol: 1 });
  k.flute({ kind: 'fue', f: k.deg(12), to: k.deg(2), dur: 0.42, at: 0.02, vol: 0.55 });
  k.taiko({ kind: 'pon', rate: 1.3, vol: 0.8, at: 0.1 });
}, { pri: 2, vary: 0 });
// もぐ、もぐ
registerSfx('tan_mog', (k) => {
  for (const [i, hz] of [[0, 300], [1, 235]]) {
    k.voice({ say: i ? 'uo' : 'ou', dur: 0.13, pitch: [[0, hz], [1, hz * 0.8]], size: 0.85, vol: 0.9, at: i * 0.17 });
    k.taiko({ kind: 'pon', rate: 0.8 + i * 0.15, vol: 0.45, at: i * 0.17 + 0.02 });
  }
}, { pri: 2, gap: 0.15 });
registerSfx('tan_nibble', (k) => k.voice({ say: 'uo', dur: 0.09, pitch: [[0, 330], [1, 250]], size: 0.8, vol: 0.5 }), { lv: -6 });
registerSfx('tan_ate', (k) => (k.pluck({ kind: 'koto', f: k.deg(7), vol: 0.7 }), k.pluck({ kind: 'koto', f: k.deg(11), at: 0.08, vol: 0.7 })), { vary: 0 });
// お札を投げる / 貼りつく
registerSfx('tan_fuda', (k) => (k.noise({ kind: 'hp', f: [[0, 1800], [0.12, 5200]], dur: 0.16, a: 0.02, vol: 1.2 }), k.pluck({ kind: 'syami', f: k.deg(9), vol: 0.9 })));
registerSfx('tan_peta', (k) => (k.wood({ kind: 'clap', vol: 1.4 }), k.noise({ kind: 'bp', f: 1700, dur: 0.07, vol: 1.5 }), k.taiko({ kind: 'shime_soft', vol: 1.2, at: 0.01 })), { pri: 2 });
// 笛。すうっ、ピーッ
registerSfx('tan_suu', (k) => k.noise({ kind: 'bp', f: [[0, 700], [0.18, 2400]], dur: 0.2, a: 0.1, vol: 1.4 }), { pri: 2 });
registerSfx('tan_pii', (k) => {
  // 玉がころころ回る、お祭りの笛
  const roll: [number, number][] = [[0, 1900]];
  for (let i = 1; i < 24; i++) roll.push([i * 0.03, i & 1 ? 2180 : 1980]);
  k.tone({ f: roll, dur: 0.72, a: 0.015, vol: 1.05 });
  k.tone({ f: roll.map(([a, b]) => [a, b * 1.02] as [number, number]), dur: 0.72, a: 0.015, vol: 0.5 });
  k.noise({ kind: 'bp', f: 2600, dur: 0.6, a: 0.02, vol: 0.25 });
}, { pri: 3, vary: 0, dip: [0.45, 1.2] });
// 間違えられた客のお怒り
registerSfx('tan_angry', (k) => {
  k.voice({ say: 'aoa', dur: 0.55, pitch: [[0, 180], [0.25, 270], [0.7, 210], [1, 140]], size: 1.2, vol: 1.1, breath: 0.25 });
  k.taiko({ kind: 'oo', rate: 1.1, vol: 0.8 });
  k.boing({ f: 170, to: 90, dur: 0.3, at: 0.05, vol: 0.5 });
}, { pri: 2 });
registerSfx('tan_ooh', (k) => {
  for (const [i, hz] of [[0, 240], [1, 310], [2, 190]]) k.voice({ say: 'ou', dur: 0.42, pitch: [[0, hz], [0.4, hz * 1.35], [1, hz]], size: 1 + i * 0.1, vol: 0.45, at: i * 0.03, breath: 0.3 });
});
registerSfx('tan_ponpoko', (k) => {
  for (const [at, r] of [[0, 1], [0.16, 1], [0.32, 1.35], [0.56, 0.9]]) k.taiko({ kind: 'pon', rate: r, vol: 1.1, at });
}, { pri: 2, vary: 0 });
registerSfx('tan_tail', (k) => (k.bell({ kind: 'suzu', vol: 0.9 }), k.boing({ f: 420, to: 620, dur: 0.2, vol: 0.9 })), { vary: 0, pri: 2 });
registerSfx('tan_laugh', (k) => {
  for (let i = 0; i < 5; i++) k.voice({ say: 'a', dur: 0.12, pitch: [[0, 165 - i * 7], [1, 130 - i * 6]], size: 1.5, vol: 0.9, at: i * 0.15, breath: 0.25 });
}, { pri: 2 });

/** どろんの煙。a=大きさ */
registerPart('tan_smoke', (k, x, y, a = 1) => {
  k.emit('smoke', x, y, 1.5 * a);
  k.emit('smoke', x - 16 * a, y + 14 * a, a);
  k.emit('smoke', x + 16 * a, y + 14 * a, a);
  k.ring(x, y, 62 * a, PAL.paperL, 0.35, 5);
});

export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const P = v.parts;
  switch (name) {
    // 化けた人にだけ聞こえる音。見破る役の画面では鳴らさない
    case 'tan_nibble':
      if (v.me === a) snd('tan_nibble', x, { rate: 1 + b * 0.006 });
      break;
    case 'tan_ate':
      if (v.me === a) {
        snd('tan_ate', x, { rate: 1 + b * 0.04 });
        pop(v, `もぐ! ${b}つめ`, x, y - 98, { size: 20, color: PAL.goldL });
      }
      break;
    case 'tan_mog':
      if (v.me === a) break;
      snd('tan_mog', x);
      pop(v, 'もぐ', x, y - 96, { size: 21, color: PAL.goldL, life: 1.1 });
      break;
    case 'tan_sold':
      if (v.me === a) snd('ui_error', x, { vol: 0.5 }), pop(v, '売り切れ', x, y - 92, { size: 18 });
      break;
    case 'tan_noeat':
      if (v.me === a) snd('ui_error', x, { vol: 0.35 });
      break;
    case 'tan_trick':
      if (v.me === a) snd('spring', x, { vol: 0.5 }), P.emit('leaf', x, y - 60), pop(v, '踊れ!', x, y - 92, { size: 20, color: PAL.leafL });
      break;
    case 'tan_go':
      snd('whistle');
      break;
    case 'tan_none':
      if (v.me < 0 || v.me === a) snd('ui_error', x, { vol: 0.4 }), pop(v, '客がいない', x, y - 34, { size: 17 });
      break;
    case 'tan_throw':
      snd('tan_fuda', x);
      break;
    case 'tan_breath':
      snd('tan_suu', x);
      break;
    case 'tan_whistle':
      snd('tan_pii', x);
      break;
    case 'tan_wrong':
      snd('tan_peta', x);
      snd('tan_angry', x, { rate: 0.9 + (b % 5) * 0.06 });
      snd(a ? 'voice_sorry1' : 'voice_sorry0', x, { vol: 0.7 });
      P.emit('smoke', x - 24, y - 96, 0.5);
      P.emit('smoke', x + 24, y - 96, 0.5);
      v.shake(4);
      break;
    case 'tan_feast':
      snd('bell');
      break;
    case 'tan_out':
      snd('tan_doron', x);
      if (!a) snd('tan_peta', x);
      P.emit('tan_smoke', x, y - 36, 1.4);
      P.emit('leaf', x, y - 70);
      snd('tan_ooh', x, { vol: 0.8 });
      snd(b ? 'voice_wow1' : 'voice_wow0', x, { vol: 0.7 });
      v.shake(a ? 3 : 6);
      break;
    case 'tan_laugh':
      if (b === 1) snd('tan_ponpoko', x);
      snd(a ? 'voice_yay1' : 'voice_yay0', x);
      break;
    case 'tan_cry':
      snd(a ? 'voice_sorry1' : 'voice_sorry0', x);
      P.emit('sweat', x, y - 60);
      break;
    case 'tan_verdict':
      snd('fanfare');
      if (a >= 0) P.emit('confetti', a ? 760 : 200, 180);
      break;
    case 'tan_next':
      snd('tan_laugh');
      snd('drum_roll', 480, { vol: 0.6 });
      break;
    case 'tan_tail':
      if (v.me < 0 || v.me === a) snd('tan_tail', x);
      break;
    case 'tan_stick':
      snd('tan_peta', x, { rate: b ? 1.2 : 1 });
      P.emit('sparkle', x, y - 40);
      if (!b) pop(v, 'ぺたっ!', x, y - 118, { size: 22, color: a ? PAL.zureL : PAL.michiL });
      break;
    case 'tan_peel':
      snd('letgo', x);
      pop(v, 'はがれた', x, y - 96, { size: 20 });
      break;
    case 'tan_swap':
      snd('tan_doron', x);
      snd('tan_laugh', x, { rate: 1.1 });
      P.emit('tan_smoke', x, y - 36, 1.3);
      P.emit('leaf', x, y - 60);
      pop(v, 'かわり身!', x < 140 ? 140 : x > 820 ? 820 : x, y - 104, { size: 25, color: PAL.goldL, life: 1.1 });
      break;
    case 'tan_puff':
      P.emit('smoke', x, y - 34, 1.5);
      break;
    case 'tan_boss':
      snd('tan_peta', x);
      snd('tan_doron', x);
      snd('boss_down', x, { vol: 0.8 });
      P.emit('tan_smoke', x, y - 40, 2.4);
      v.shake(9);
      break;
    case 'tan_flee':
      snd('tan_doron', x);
      P.emit('tan_smoke', x, y - 40, 2.2);
      break;
    case 'tan_pon':
      snd('tan_ponpoko');
      snd('fanfare', 480, { vol: 0.8 });
      snd('voice_yay0', 220);
      snd('voice_yay1', 740);
      P.emit('confetti', 220, 170);
      P.emit('confetti', 740, 170);
      break;
    case 'tan_haha':
      snd('tan_laugh');
      snd('tan_ponpoko', 480, { vol: 0.8 });
      break;
    default:
      snd(name, x);
  }
}
