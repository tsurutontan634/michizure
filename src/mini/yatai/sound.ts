// 「てんてこ屋台」の音・粒・ひとこと
import { registerSfx } from '../../audio/index.ts';
import { PAL } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import type { View } from '../../core/types.ts';
import { pop, snd } from '../kit.ts';

registerPart('yt_ice', (k, x, y, a = 1) => {
  for (let i = 0; i < 7 * a; i++) {
    const p = k.add('blob', i % 2 ? PAL.white : PAL.waterL, x + k.r(-10, 10), y, k.r(0.3, 0.55));
    k.shoot(p, -Math.PI / 2 + k.r(-1.2, 1.2), k.r(90, 230));
    p.g = 700;
    p.size = k.r(0.25, 0.55);
  }
});
registerPart('yt_koge', (k, x, y, a = 1) => {
  for (let i = 0; i < 6 * a; i++) {
    const p = k.add('blob', i % 2 ? '#3b3036' : '#5a4a52', x + k.r(-14, 14), y, k.r(0.4, 0.8));
    k.shoot(p, -Math.PI / 2 + k.r(-0.7, 0.7), k.r(50, 150));
    p.size = k.r(0.5, 1);
    p.fade = true;
    p.alpha = 0.7;
  }
});

// 焼く「じゅーっ」
registerSfx('yt_ju', (k) => {
  k.noise({ kind: 'hp', f: [[0, 5200], [0.7, 3000]], dur: 0.75, a: 0.01, vol: 0.75, am: [46, 0.5] });
  k.noise({ kind: 'bp', f: [[0, 1800], [0.2, 900]], dur: 0.22, vol: 0.5 });
}, { lv: 3 });
registerSfx('yt_tapun', (k) => (k.tone({ f: [[0, 300], [0.07, 130], [0.2, 240]], dur: 0.22, vol: 0.9 }), k.tone({ f: [[0, 420], [0.05, 700]], dur: 0.06, at: 0.17, vol: 0.5 }), k.tone({ f: [[0, 500], [0.05, 820]], dur: 0.06, at: 0.26, vol: 0.4 })), { lv: 8 });
registerSfx('yt_koto', (k) => (k.wood({ kind: 'moku', vol: 0.7 }), k.taiko({ kind: 'shime_soft', rate: 0.9, vol: 0.4 })), { lv: 5 });
registerSfx('yt_toru', (k) => k.tone({ f: [[0, 380], [0.05, 760]], dur: 0.07, vol: 0.8 }), { vary: 0.08, lv: 11 });
// できた「ちん、とん」
registerSfx('yt_done', (k) => (k.bell({ kind: 'rin', rate: 1.2, vol: 0.9 }), k.pluck({ kind: 'koto', f: k.deg(7), vol: 0.7 }), k.pluck({ kind: 'koto', f: k.deg(9), at: 0.09, vol: 0.7 })), { vary: 0, pri: 2 });
// 焦げそう「ちりちりっ、ちりちりっ」
registerSfx('yt_kogeru', (k) => {
  for (let i = 0; i < 4; i++) k.bell({ kind: 'chiki', at: i * 0.075, rate: 1 + (i % 2) * 0.12, vol: 0.85 });
  k.noise({ kind: 'hp', f: 4200, dur: 0.3, vol: 0.35, am: [60, 0.8] });
}, { vary: 0, pri: 2 });
registerSfx('yt_koge', (k) => (k.pluck({ kind: 'syami', f: k.deg(2), to: k.deg(-4), vol: 1 }), k.noise({ kind: 'lp', f: [[0, 1600], [0.4, 300]], dur: 0.42, vol: 0.45 })), { pri: 2, lv: 4 });
registerSfx('yt_fire', (k) => {
  k.noise({ kind: 'lp', f: [[0, 260], [0.09, 1700], [0.55, 320]], dur: 0.6, a: 0.05, vol: 1.1 });
  k.tone({ f: [[0, 80], [0.1, 170], [0.3, 70]], dur: 0.32, vol: 0.8 });
  for (let i = 0; i < 3; i++) k.bell({ kind: 'kane', at: 0.16 + i * 0.15, rate: 1.25, vol: 0.75 });
}, { pri: 3 });
registerSfx('yt_water', (k) => (k.noise({ kind: 'lp', f: [[0, 700], [0.06, 3400], [0.4, 700]], dur: 0.42, vol: 1 }), k.noise({ kind: 'hp', f: [[0, 6200], [0.9, 2600]], dur: 0.95, at: 0.1, vol: 0.75 })), { pri: 2 });
registerSfx('yt_basha', (k) => k.noise({ kind: 'lp', f: [[0, 600], [0.05, 2600], [0.3, 500]], dur: 0.32, vol: 0.9 }), { lv: 2 });
registerSfx('yt_mitsu', (k) => (k.tone({ f: [[0, 260], [0.16, 520], [0.3, 420]], dur: 0.32, env: 'swell', vol: 0.7 }), k.bell({ kind: 'furin', at: 0.12, vol: 0.55 })), { lv: 2 });
registerSfx('yt_gari', (k) => (k.noise({ kind: 'bp', f: [[0, 2300], [0.09, 3900]], q: 2, dur: 0.1, vol: 0.9, am: [120, 0.9] }), k.wood({ kind: 'knock', rate: 1.5, vol: 0.25 })), { gap: 0.04, vary: 0.1, lv: 7 });
registerSfx('yt_nage', (k) => k.noise({ kind: 'bp', f: [[0, 500], [0.1, 1900], [0.2, 900]], q: 2, dur: 0.21, vol: 0.8 }), { lv: 7 });
registerSfx('yt_catch', (k) => (k.taiko({ kind: 'pon', rate: 1.2, vol: 0.9 }), k.tone({ f: [[0, 520], [0.06, 1040]], dur: 0.08, at: 0.03, vol: 0.7 })));
registerSfx('yt_kotsu', (k) => (k.wood({ kind: 'moku', rate: 1.35, vol: 1.1 }), k.boing({ f: 420, to: 210, dur: 0.3, at: 0.04, vol: 0.6 })), { lv: 3 });
registerSfx('yt_mu', (k) => k.wood({ kind: 'knock', rate: 0.7, vol: 0.35 }), { gap: 0.12 });
registerSfx('yt_pota', (k) => (k.taiko({ kind: 'shime_soft', rate: 0.7, vol: 0.7 }), k.noise({ kind: 'lp', f: 900, dur: 0.06, vol: 0.5 })), { lv: 4 });
registerSfx('yt_don', (k) => (k.taiko({ kind: 'oo', rate: 1.2, vol: 1 }), k.boing({ f: 260, to: 120, dur: 0.3, vol: 0.7, at: 0.02 })), { pri: 2 });
// 客が来た「ちりん」 出した「へいっ」 怒った「ぶー」
registerSfx('yt_come', (k) => (k.bell({ kind: 'suzu', vol: 0.7 }), k.taiko({ kind: 'pon', at: 0.05, vol: 0.4 })), { pri: 2 });
registerSfx('yt_ok', (k) => {
  k.voice({ say: 'ei', dur: 0.2, pitch: [[0, 210], [0.5, 290], [1, 250]], size: 0.95, vol: 0.55 });
  for (let i = 0; i < 3; i++) k.pluck({ kind: 'koto', f: k.deg(i * 2 + 5), at: 0.05 + i * 0.06, vol: 0.75 });
  k.bell({ kind: 'chan', at: 0.18, vol: 0.55 });
}, { vary: 0, pri: 3 });
registerSfx('yt_ng', (k) => (k.voice({ say: 'uuo', dur: 0.45, pitch: [[0, 170], [0.4, 150], [1, 95]], size: 1.4, growl: 0.4, vol: 0.8 }), k.pluck({ kind: 'syami', f: k.deg(1), to: k.deg(-3), at: 0.05, vol: 0.8 })), { vary: 0, pri: 3 });
registerSfx('yt_hurry', (k) => (k.wood({ kind: 'knock', vol: 0.8 }), k.wood({ kind: 'knock', at: 0.11, vol: 0.8 }), k.wood({ kind: 'knock', at: 0.22, rate: 1.1, vol: 0.9 })), { vary: 0 });
registerSfx('yt_open', (k) => {
  for (let i = 0; i < 4; i++) k.pluck({ kind: 'koto', f: k.deg(5 + i * 2), at: i * 0.07, vol: 0.75 });
  k.wood({ kind: 'hyoshi', at: 0.3, vol: 0.9 });
}, { vary: 0, pri: 2 });
registerSfx('yt_warn', (k) => {
  for (let i = 0; i < 6; i++) k.wood({ kind: 'hyoshi', at: 0.42 * (1 - (1 - i / 6) ** 0.6) * 3, vol: 0.55 + i * 0.07 });
}, { vary: 0, pri: 2 });
registerSfx('yt_flip', (k) => {
  for (let i = 0; i < 9; i++) k.taiko({ kind: i % 2 ? 'ka' : 'shime', at: i * 0.1, vol: 0.5 + i * 0.05 });
  k.flute({ kind: 'fue', f: k.deg(5), to: k.deg(12), dur: 0.9, vol: 0.6 });
}, { vary: 0, pri: 3 });
registerSfx('yt_flipend', (k) => (k.taiko({ kind: 'oo', vol: 1.1 }), k.wood({ kind: 'hyoshi', at: 0.02, vol: 1 })), { vary: 0, pri: 3 });

export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const P = v.parts;
  switch (name) {
    case 'yt_ok':
      snd('yt_ok', x, { rate: 1 + Math.min(5, b) * 0.05 });
      P.emit('coin', x, y);
      P.emit('sparkle', x, y - 30);
      pop(v, `+${a}`, x - 4, y - 8, { size: 27, color: PAL.goldL, edge: PAL.woodX, life: 1 });
      if (b === 3) pop(v, '繁盛!', 60, 176, { size: 21, color: PAL.goldL, edge: PAL.redD, life: 1.2 });
      break;
    case 'yt_ng':
      snd('yt_ng', x);
      pop(v, ['もう帰る!', 'ちがう!', '焦げてる!'][a], x, y + 52, { size: 21, color: PAL.paperL, edge: PAL.redD, life: 1.1 });
      break;
    case 'yt_come':
    case 'yt_hurry':
    case 'yt_warn':
    case 'yt_flip':
    case 'yt_ju':
    case 'yt_tapun':
    case 'yt_kogeru':
    case 'yt_mu':
      snd(name, x);
      break;
    case 'yt_open':
      snd('yt_open');
      P.emit('sparkle', 351 + (a - 1) * 195, 40);
      break;
    case 'yt_flipend':
      snd('yt_flipend');
      v.shake(3);
      for (const q of [172, 366, 594, 788]) P.emit('dust', q, 470);
      break;
    case 'yt_done':
      snd('yt_done', x);
      P.emit('sparkle', x, y);
      break;
    case 'yt_koge':
      snd('yt_koge', x);
      P.emit('yt_koge', x, y);
      pop(v, '焦げた…', x, y - 48, { size: 20, color: PAL.paperL, edge: PAL.ink, life: 1 });
      break;
    case 'yt_fire':
      snd('yt_fire', x);
      P.emit('yt_koge', x, y, 2);
      pop(v, '火事だ!', x, y - 74, { size: 24, color: PAL.goldL, edge: PAL.redD, life: 1.3 });
      v.shake(3);
      break;
    case 'yt_water':
      snd('yt_water', x);
      P.emit('splash', x, y);
      P.emit('smoke', x, y - 10);
      pop(v, '消えた', x, y - 50, { size: 20, color: PAL.waterL, edge: PAL.waterD });
      break;
    case 'yt_basha':
      snd('yt_basha', x);
      P.emit('splash', x, y);
      break;
    case 'yt_mitsu':
      snd('yt_mitsu', x);
      P.emit('sparkle', x, y);
      break;
    case 'yt_gari':
      snd('yt_gari', x, { rate: 0.9 + a * 0.35 });
      P.emit('yt_ice', x, y + 30);
      break;
    case 'yt_koto':
    case 'yt_toru':
    case 'yt_kogetoru':
      snd(name === 'yt_kogetoru' ? 'yt_toru' : name, x);
      if (name === 'yt_kogetoru') P.emit('yt_koge', x, y);
      break;
    case 'yt_kona':
      P.emit('yt_koge', x, y);
      snd('yt_pota', x, { vol: 0.6 });
      break;
    case 'yt_pota':
      P.emit('dust', x, y);
      snd('yt_pota', x);
      break;
    case 'yt_nage':
      snd('yt_nage', x);
      break;
    case 'yt_catch':
      snd('yt_catch', x);
      P.emit('ring', x, y - 20, 34);
      pop(v, 'ナイス!', x, y - 62, { size: 19, color: PAL.paperL, edge: a ? PAL.zureX : PAL.michiX, life: 0.6 });
      break;
    case 'yt_kotsu':
      snd('yt_kotsu', x);
      P.emit('star', x, y);
      pop(v, 'いてっ', x, y - 40, { size: 20, color: PAL.paperL, edge: a ? PAL.zureX : PAL.michiX, life: 0.7 });
      break;
    case 'yt_dash':
      snd('yt_nage', x, { vol: 0.6, rate: 0.8 });
      P.emit('dust', x, y);
      break;
    case 'yt_don':
      snd('yt_don', x);
      P.emit('spark', x, y);
      v.shake(2);
      break;
    case 'yt_ta':
      P.emit('sweat', x, y - 20);
      break;
    case 'yt_end':
      snd('yt_flipend');
      P.emit('confetti', 480, 120);
      break;
  }
}
