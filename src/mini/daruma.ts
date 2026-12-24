// 縁日「だるまさんがころんだ」にらみ鬼。盤面は daruma/sim.ts、絵は daruma/art.ts
import { PAL, fade } from '../art/ink.ts';
import { drawFace } from '../art/hero.ts';
import { text } from '../art/ui.ts';
import { registerSfx } from '../audio/index.ts';
import { clamp } from '../core/dmath.ts';
import { BTN } from '../core/types.ts';
import type { ModeResult, View } from '../core/types.ts';
import { keyOf } from '../game/labels.ts';
import { banner, cue, drawPops, fair, hudScore, hudTime, pop, snd } from './kit.ts';
import { registerMini } from './reg.ts';
import { LANE, ONI_X, X, beam, cutin, feather, hanko, iconD, laneOf, oni, runnerArt, stage, torii, verdict, words } from './daruma/art.ts';
import { D, WORD, initD, oniOf, resultD, runs, scoreD, stepD } from './daruma/sim.ts';
import type { SD } from './daruma/sim.ts';
import { box, people } from './sankyaku/art.ts';

const look = { cheer: -9, bout: 0 };

function draw(v: View, s: SD, prev: SD): void {
  const c = v.c;
  look.bout = s.bout;
  fair(v, 1500 + s.bout * 700, 0.1);
  const o = s.o;
  const glare = s.ph === 'run' && o.ph === 'glare';
  people(v, 900 + s.bout * 260, 384, v.time - look.cheer < 1 || s.ph === 'end', glare ? 0 : Math.abs(Math.sin(v.time * 3)) * 3);
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, 352);
  for (let x = 0; x < 960; x += 160) c.quadraticCurveTo(x + 80, 366, x + 160, 352);
  c.stroke();
  stage(v, s);
  torii(c, false);
  if (glare) beam(v, s);
  v.parts.draw(c, 'back');
  const bout3 = s.bout === 2;
  if (s.ph === 'verdict') {
    verdict(v, s);
    hud(v, s);
    hanko(v, s);
    drawPops(v);
    return;
  }
  const list = bout3 ? ([1, 0] as const) : ([oniOf(s) === 0 ? 1 : 0] as (0 | 1)[]);
  if (bout3) runnerArt(v, s, prev, 1);
  oni(v, s);
  torii(c, true);
  for (const i of list) if (!bout3 || i === 0) runnerArt(v, s, prev, i);
  if (o.fly >= 0 && s.ph === 'run') {
    const i = list[list.length - 1];
    const u = clamp((o.fly + v.a) / D.feather, 0, 1);
    const x0 = ONI_X - 70;
    const x1 = X(s.r[i].x) + 14;
    feather(c, x0 + (x1 - x0) * u, laneOf(s, i) - 96 - Math.sin(u * Math.PI) * 70 + Math.sin(u * 14) * 16, Math.sin(u * 14) * 0.5);
  }
  v.parts.draw(c, 'front');
  // 振り向く寸前。画面のふちが赤く締まってくる
  if (s.ph === 'run' && (o.ph === 'turn' || (glare && o.k < 8))) {
    const a = glare ? 0.75 * (1 - o.k / 8) : ((o.k + v.a) / o.len) * 0.6;
    const g = c.createRadialGradient(480, 300, 260, 480, 300, 640);
    g.addColorStop(0, fade(PAL.red, glare ? a * 0.55 : 0));
    g.addColorStop(1, fade(PAL.redD, a));
    c.fillStyle = g;
    c.fillRect(0, 0, 960, 540);
  }
  words(v, s);
  if (s.ph === 'run') cutin(v, s);
  hud(v, s);
  drawPops(v);
}
function hud(v: View, s: SD): void {
  const c = v.c;
  const o = s.o;
  if (s.bout === 2 && s.ph !== 'verdict') hudScore(v, scoreD(s), D.marks, { unit: '点' });
  else if (s.ph !== 'verdict') {
    c.fillStyle = fade(PAL.ink, 0.78);
    c.fill(box(16, 14, 214, 58, 14));
    for (const i of [0, 1] as const) {
      const x = 44 + i * 102;
      drawFace(c, i, x, 43, 15);
      const t = s.time[i];
      const live = s.ph === 'run' && runs(s, i);
      text(c, t >= 0 ? (t / 60).toFixed(1) : live ? (s.t / 60).toFixed(1) : s.dist[i] > 0 ? `${s.dist[i].toFixed(0)}m` : '−', x + 23, 43, { size: 21, font: 'head', base: 'middle', color: live ? PAL.goldL : PAL.paperL, max: 58 });
    }
  }
  if (s.ph === 'run') {
    hudTime(v, D.limit[s.bout] - s.t);
    cues(v, s);
  }
  if (s.ph === 'intro') {
    const w = oniOf(s);
    if (w < 0) {
      banner(v, '最後は 2人 対 ムスビさま', s.k, 126, { sub: '見つかると ふりだしに戻る。2人とも着けば 金', color: PAL.gold, y: 236 });
    } else banner(v, '交代!', s.k, 96, { sub: `走るのは ${v.names[w ? 0 : 1]}  鬼は ${v.names[w as 0 | 1]}`, color: w ? PAL.michi : PAL.zure, y: 236 });
  }
  if (s.ph === 'out') {
    const i = oniOf(s) === 0 ? 1 : 0;
    const ok = s.time[i] >= 0;
    if (s.k > 26) banner(v, ok ? `${(s.time[i] / 60).toFixed(1)}秒で到着!` : `時間切れ  ${s.dist[i].toFixed(1)}m`, s.k - 26, 92, { color: i ? PAL.zure : PAL.michi, y: 176 });
  }
  if (s.ph === 'verdict' && s.k > 40) banner(v, s.winner < 0 ? '引き分け!' : `${v.names[s.winner as 0 | 1]}の勝ち!`, s.k - 40, 128, { color: s.winner ? PAL.zure : PAL.michi, y: 74 });
  if (s.ph === 'end' && s.k > 40) {
    const n = (s.r[0].at >= 0 ? 1 : 0) + (s.r[1].at >= 0 ? 1 : 0);
    banner(v, n === 2 ? '2人とも到着!' : n ? `${v.names[s.r[0].at >= 0 ? 0 : 1]}だけ到着` : 'だれも着かず', s.k - 40, 128, {
      sub: n === 2 ? 'ムスビさま、ぐうの音も出ない' : n ? 'おいてけぼり' : 'ムスビさま、大笑い', color: n === 2 ? PAL.gold : PAL.red, y: 146,
    });
  }
}
/** 自分が今やること。走る人は左、鬼は右 */
function cues(v: View, s: SD): void {
  const o = s.o;
  const w = oniOf(s);
  const y = 519;
  for (const i of [0, 1] as const) {
    const solo = v.me === i && w < 0;
    if (w < 0 && v.me >= 0 && !solo) continue;
    const mine = v.me < 0 || v.me === i;
    if (i === w) {
      const x = mine ? 640 : 800;
      if (o.ph === 'chant') cue(v, i, o.n ? (o.sur && mine ? `唱えろ  ${keyOf('C', i)}で不意打ち` : '唱えろ') : 'だるまさんが…と連打', x, y, 'A');
      else if (o.ph === 'turn') cue(v, i, 'くるっ…', x, y);
      else if (o.ph === 'bite') cue(v, i, '舌をかんだ!', x, y);
      else if (o.ph === 'glare') cue(v, i, o.fea && mine ? `にらめ  ${keyOf('C', i)}で羽根` : 'にらめ', x, y, 'B');
      continue;
    }
    const r = s.r[i];
    const x = w < 0 ? (v.me < 0 ? (i ? 690 : 250) : 440) : mine ? 250 : 170;
    if (r.ph === 'goal') {
      cue(v, i, '着いた!  相方を待て', x, y);
      continue;
    }
    if (r.ph === 'caught') continue;
    if (o.fly >= 0 && s.f - r.brave > D.feather) cue(v, i, 'くすぐり! 我慢しろ', x, y, 'B');
    else if (r.wob) cue(v, i, '立て直せ!', x, y, r.wob < 0 ? '←' : '→');
    else if (o.ph === 'glare') {
      const other = s.r[1 - i];
      if (w < 0 && mine && other.ph === 'ok' && Math.abs(other.x - r.x) <= D.reach) cue(v, i, '相方を…どんっ?', x, y, 'B');
      else cue(v, i, '動くな!!', x, y, '', false);
    } else if (o.ph === 'turn') cue(v, i, '止まれ!!', x, y, '', false);
    else cue(v, i, o.n > 6 ? `そろそろ…  ${keyOf('B', i)}で忍び足` : '走れ!', x, y, '→');
  }
}

function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const px = X(x);
  const g = look.bout === 2 ? (y ? 412 : 458) : LANE;
  const edge = (i: number): string => (i ? PAL.zureX : PAL.michiX);
  switch (name) {
    case 'da_word':
      // 1文字ごとの声。文字の母音で、声色は唱える人で変わる
      snd(`da_v${a < 0 ? 2 : a}_${[...WORD][y - 1]}`, ONI_X);
      if (y === 10) snd('drum_don', ONI_X);
      break;
    case 'da_trick':
      snd('s3_nobi', ONI_X);
      snd('drum_roll', ONI_X, { vol: 0.8 });
      if (!y) pop(v, 'と見せて…', ONI_X - 60, 236, { size: 30, color: PAL.goldL, life: 0.8 });
      else pop(v, '不意打ち!', ONI_X - 90, 236, { size: 34, color: PAL.goldL, edge: PAL.redD, life: 0.8 });
      break;
    case 'da_glare':
      snd('da_giro', 480);
      snd('enemy_alert', ONI_X);
      v.shake(9);
      break;
    case 'da_back':
      snd('letgo', ONI_X);
      break;
    case 'da_bite':
      snd('da_kami', ONI_X);
      pop(v, 'ひたかんら!', ONI_X - 100, 262, { size: 36, color: PAL.pink, edge: PAL.umeD, life: 1.1 });
      v.shake(5);
      break;
    case 'da_seen':
      snd('bonk', px);
      snd(y ? 'voice_wow1' : 'voice_wow0', px);
      if (a !== 4) pop(v, ['動いた!', 'ずこっ!', 'ぶはははっ!', '手を振るな!'][a] ?? '', clamp(px, 110, 800), g - 214, { size: 40, color: PAL.goldL, edge: PAL.redD, life: 1 });
      if (a === 4) {
        pop(v, '裏切り者!!', 480, 262, { size: 58, color: PAL.paperL, edge: y ? PAL.michiX : PAL.zureX, life: 1.3, tilt: -0.08 });
        snd('michizure', px);
      }
      if (a === 1) snd('s3_zukko', px);
      if (a === 2) snd(y ? 'voice_yay1' : 'voice_yay0', px);
      v.shake(8);
      break;
    case 'da_blow':
      snd('boom', px);
      snd('throw', px);
      v.parts.emit('spark', px + 30, g - 60);
      v.parts.emit('boom', px + 30, g - 40, 20);
      v.parts.emit('smoke', px, g - 8);
      v.shake(13);
      break;
    case 'da_stick':
      snd('press_down', px);
      snd('squash', px);
      v.parts.emit('land', px, g);
      v.parts.emit('land', px - 20, g);
      v.parts.emit('break', px, g - 10, 2);
      pop(v, 'ずぼっ', px + 74, g - 120, { size: 34 });
      v.shake(8);
      look.cheer = v.time;
      break;
    case 'da_pull':
      snd('spring', px);
      v.parts.emit('dust', px, g);
      break;
    case 'da_pose':
      snd('da_pita', px, { rate: 0.9 + a * 0.05 });
      v.parts.emit('dust', px + 20, g);
      break;
    case 'da_wob':
      snd('rope_creak', px);
      break;
    case 'da_safe':
      snd('ui_ok', px);
      pop(v, 'ふぅ…', px, g - 178, { size: 27, color: PAL.waterL });
      break;
    case 'da_feather':
      snd('wind', ONI_X);
      pop(v, 'こちょこちょ〜', ONI_X - 110, 262, { size: 31, color: PAL.pink, edge: PAL.umeD });
      break;
    case 'da_brave':
      snd('brace', px);
      pop(v, 'んぐぐ…', px, g - 178, { size: 28, edge: edge(y) });
      break;
    case 'da_wave':
      snd(y ? 'voice_hey1' : 'voice_hey0', px);
      break;
    case 'da_push':
      snd('push', px);
      snd('drum_ka', px);
      pop(v, 'どんっ', px, 300, { size: 38, color: PAL.goldL, edge: edge(y) });
      v.parts.emit('spark', px, 380);
      v.shake(5);
      break;
    case 'da_goal':
    case 'da_touch':
      if (name === 'da_goal' && look.bout < 2) break;
      snd('push', px);
      snd('goal', px);
      snd(y ? 'voice_yay1' : 'voice_yay0', px);
      pop(v, name === 'da_goal' ? (a ? '一番乗り!' : '到着!') : 'タッチ!', px - 90, 262, { size: 46, color: PAL.goldL, edge: edge(y) });
      v.parts.emit('confetti', px, 220);
      v.shake(8);
      look.cheer = v.time;
      break;
    case 'da_over':
      snd('whistle', 480);
      break;
    case 'da_intro':
      snd(y === 2 ? 'boss_roar' : 'swap', 480);
      break;
    case 'da_start':
      snd('whistle', 480);
      break;
    case 'da_both':
      snd('michizure', ONI_X);
      snd('fanfare', 480, { vol: 0.8 });
      for (const q of [240, 480, 720]) v.parts.emit('confetti', q, 180);
      v.shake(8);
      break;
    case 'da_win':
      snd('medal', 480);
      snd(y ? 'voice_yay1' : 'voice_yay0', 480);
      break;
    case 'da_stamp':
      snd('press_down', y ? 690 : 270);
      snd('drum_don', 480);
      pop(v, 'ぺったん', y ? 800 : 160, 250, { size: 40, color: PAL.redL, edge: PAL.ink, tilt: y ? 0.12 : -0.12 });
      v.shake(13);
  }
}
// 声。だ・る・ま・さ・ん・が・こ・ろ・ん・だ を、母音と高さで
const VOW: Record<string, [string, number]> = { だ: ['a', 1], る: ['u', 1.12], ま: ['a', 1.12], さ: ['a', 1.26], ん: ['u', 1.12], が: ['a', 1.12], こ: ['o', 1.34], ろ: ['o', 1.26] };
[290, 205, 128].forEach((hz, who) => {
  for (const [ch, [say, up]] of Object.entries(VOW))
    registerSfx(`da_v${who}_${ch}`, (k) => {
      k.voice({ say, dur: 0.13, pitch: [[0, hz * up * 1.04], [1, hz * up]], vol: 0.85, ...(who === 2 ? { growl: 0.5, size: 1.3 } : {}) });
      k.taiko({ kind: who === 2 ? 'oo_soft' : 'ka', vol: 0.45, rate: 1 });
    }, { gap: 0.03, max: 3 });
});
registerSfx('da_giro', (k) => {
  k.wood({ kind: 'hyoshi', vol: 1.1 });
  k.wood({ kind: 'hyoshi', at: 0.09, vol: 0.8 });
  k.taiko({ kind: 'oo', vol: 1.1 });
  k.flute({ kind: 'noh', f: 880, dur: 0.5, to: 1240, vol: 0.7 });
  k.bell({ kind: 'gong', vol: 0.35 });
}, { dip: [0.25, 0.8], pri: 3 });
registerSfx('da_pita', (k, o) => k.boing({ f: 300 * (o.rate ?? 1), to: 380 * (o.rate ?? 1), dur: 0.16, vol: 0.5 }));
registerSfx('da_kami', (k) => {
  k.wood({ kind: 'knock', rate: 1.5 });
  k.voice({ say: 'iaai', dur: 0.6, pitch: [[0, 500], [0.3, 640], [1, 300]], vib: [11, 0.12], vol: 0.9, at: 0.04 });
});

/** 見本。鬼が唱える間だけ走り、最後の2文字は忍び足、振り向いたら止まる */
function demo(s: SD, who: 0 | 1, f: number): number {
  const o = s.o;
  if (s.ph !== 'run') return 0;
  if (oniOf(s) === who) return o.ph === 'chant' ? (f % 13 < 4 ? BTN.A : 0) : o.ph === 'glare' && o.k < 95 ? BTN.B : 0;
  const r = s.r[who];
  if (r.wob) return r.wobK > 14 ? (r.wob < 0 ? BTN.LEFT : BTN.RIGHT) : 0;
  return o.ph !== 'chant' || r.lock ? 0 : o.n < 8 ? BTN.RIGHT : o.n < 10 ? BTN.RIGHT | BTN.B : 0;
}
type Awards = { who: 0 | 1; name: string; why: string }[];
function awards(r: ModeResult): Awards {
  const out: Awards = [];
  const more = (k: string, min: number, name: string, why: (n: number) => string): void => {
    const [a, b] = r.stats[k] ?? [0, 0];
    const w: 0 | 1 = b > a ? 1 : 0;
    const n = Math.max(a, b);
    if (a !== b && n >= min && out.filter((q) => q.who === w).length < 2) out.push({ who: w, name, why: why(n) });
  };
  more('betray', 1, '裏切り者', (n) => `相方を押して捕まえさせること${n}回`);
  more('first', 1, '抜けがけ', () => '相方より先にムスビさまへ着いた');
  more('bite', 1, '舌かみ名人', (n) => `早口で舌をかむこと${n}回`);
  more('laugh', 1, '笑いの沸点が低い', (n) => `くすぐりに負けること${n}回`);
  more('wave', 3, '目立ちたがり', (n) => `手を振ること${n}回`);
  more('caught', 4, '落ち着きがない', (n) => `吹き飛ばされること${n}回`);
  more('slip', 2, '足腰が弱い', (n) => `ぐらついて転ぶこと${n}回`);
  more('catch', 3, '地獄の目つき', (n) => `鬼で捕まえること${n}回`);
  for (const w of [0, 1] as const) if (!(r.stats.caught?.[w] ?? 0) && r.stats.got?.[w] && out.filter((q) => q.who === w).length < 2) out.push({ who: w, name: '石像', why: '一度も捕まらなかった' });
  return out;
}

registerMini({
  id: 'daruma',
  name: 'だるまさんがころんだ',
  title: 'にらみ鬼',
  kind: 'vs',
  how: ['鬼が唱える間だけ走れ。振り向いたとき動いていたら、吹き飛ぶ', '交代で勝負したあと、最後は2人でムスビさまに挑む'],
  keys: [],
  roles: [
    { name: '走る人', keys: [['→', '走る'], ['B→', '忍び足(すぐ止まれる)'], ['C', '挑発']] },
    { name: '鬼', keys: [['A', '1文字ずつ唱える'], ['B', 'にらみ続ける'], ['C', '不意打ち・羽根くすぐり']] },
  ],
  unit: '点',
  demo: { sec: 11, play: demo },
  icon(c, r, t) {
    iconD(c, r, t);
  },
  awards,
  mode: { init: (a, seed) => initD(a.first, seed), step: stepD, result: resultD, draw, onFx, music: (s: SD) => (s.ph === 'verdict' ? null : 'mini_fast') },
});
