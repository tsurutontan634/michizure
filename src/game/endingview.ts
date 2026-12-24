// エンディングの絵。盤面(ending.ts)を読むだけで、書き換えない。
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { drawBackground } from '../art/bg.ts';
import { drawFace, drawHero } from '../art/hero.ts';
import type { HeroPose } from '../art/hero.ts';
import { PAL, fade, hash, mix } from '../art/ink.ts';
import { drawMusubi } from '../art/musubi.ts';
import type { MusubiMood } from '../art/musubi.ts';
import { TAU, circle, clamp, cos, cut, face, flat, glowAt, lerp, lump, outBack, plank, poly, put, putAt, rope, rr, sagPts, shide, sin, slab, smooth, spr, twinkle } from '../art/props/kit.ts';
import type { C2D, Pts } from '../art/props/kit.ts';
import { getTheme } from '../art/theme.ts';
import { bubble, hint, keycap, logo, panel, paragraph, text } from '../art/ui.ts';
import type { PlatView } from '../plat/view.ts';
import { CALL_GO } from './director.ts';
import { CARDS, CARD_EVERY, CHOICE, DROP, HOLD, KNOTS, KNOT_OK, LINES, PH, PULL, SAY, SHELL, SKY_END, SPARKS, lineLen } from './ending.ts';
import { labels } from './labels.ts';
import { NO_TAP } from './world.ts';
import type { EndingScene, World } from './world.ts';

const STRAW = { base: '#d9b063', dark: '#a87b3a', light: '#f8dd9c', twist: 11 };
const who2 = [0, 1] as const;

export class EndView {
  private ph = -1;

  draw(v: View, w: World, s: EndingScene, p: EndingScene, plat: PlatView): void {
    if (s.ph !== this.ph) {
      this.ph = s.ph;
      v.parts.clear();
    }
    const c = v.c;
    const k = s.k + v.a;
    switch (s.ph) {
      case PH.asa:
      case PH.musubu: shrine(v, w, s, k); break;
      case PH.kaeri:
        if (s.s) plat.draw(v, s.s, p.s ?? s.s);
        if (s.i < LINES[2].length) serif(v, LINES[2][s.i], s.k, v.a);
        break;
      case PH.erabu: choice(v, s, k); break;
      case PH.sora: sky(v, w, s, p, k); break;
      default: river(v, s, p, k);
    }
    // 場面の変わり目は、いちど暗くなる(背景を焼く一瞬のひっかかりも隠れる)
    const first = s.i === 0 || s.ph > PH.musubu;
    const dark = Math.max(
      first && s.ph !== PH.erabu && s.ph !== PH.owari && s.ph !== PH.musubu ? 1 - (k - 4) / 34 : 0,
      s.ph === PH.musubu && s.knot.length >= KNOTS ? (k - 108) / 20 : 0,
      s.ph === PH.erabu && s.how ? (k - PULL - DROP + 26) / 24 : 0,
      s.ph === PH.sora ? (k - SKY_END + 40) / 36 : 0,
    );
    if (dark > 0) {
      c.fillStyle = fade('#0d0a1c', clamp(dark, 0, 1));
      c.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }
}

/** 台詞の札 */
function serif(v: View, line: string, k: number, a: number): void {
  const c = v.c;
  const chars = [...line];
  const n = Math.min(chars.length, Math.floor((k + a) / 2));
  panel(c, 110, 412, 740, 104, { kind: 'paper', r: 18 });
  panel(c, 136, 396, 150, 32, { kind: 'dark', r: 10 });
  text(c, 'ムスビさま', 211, 412, { size: 17, align: 'center', base: 'middle', color: PAL.paperL });
  paragraph(c, chars.slice(0, n).join(''), 150, 440, 660, { size: 23, color: PAL.ink, lead: 1.4 });
  if (k > lineLen(line)) keycap(c, labels.A, 824, 492, { align: 'right', size: 22, press: sin(v.time * 6) > 0 ? 1 : 0 });
}

function bg(v: View, theme: string, x: number, y: number, H: number): void {
  drawBackground(v.c, getTheme(theme), { x, y, w: VIEW_W, h: VIEW_H, W: 6000, H }, v.time, v.px);
}

const hero = (v: View, i: 0 | 1, o: Partial<HeroPose> & Pick<HeroPose, 'x' | 'y' | 'act'>): void =>
  drawHero(v.c, { who: i, face: i ? -1 : 1, scale: 2.6, t: v.time + i * 0.37, vx: 0, vy: 0, mood: 'normal', outfit: v.looks[i], ...o });

/** 2人をつなぐ赤い糸 */
function thread(c: C2D, x0: number, y0: number, x1: number, y1: number, sag: number, w = 3.4): void {
  c.lineCap = 'round';
  for (const [lw, col] of [[w + 3, PAL.paperL], [w, PAL.red]] as const) {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
    c.stroke();
  }
}

// ======== 1・2 朝の境内と、結び直し ========

const floor = () => spr('end-floor', -4, -14, 964, 176, () => {
  slab(-20, 14, 1000, 170, 0, '#6d5a63', '#4b3c49', '', 0, 0);
  for (let r = 0; r < 4; r++)
    for (let j = -1; j < 11; j++) {
      const w = 96;
      const x = j * w + (r & 1 ? 44 : 0) + hash(j, r) * 6;
      slab(x, 18 + r * 40, w - 5, 35, 5, r ? '#7b6771' : '#8b7680', '#57454f', '#a18d92', 2, 1);
    }
  slab(-20, -4, 1000, 20, 4, PAL.stone, PAL.stoneD, PAL.stoneL, 3, 1.4);
  for (let j = 0; j < 40; j++) flat(circle(hash(j, 3) * 960, -3 + hash(j, 5) * 4, 6 + hash(j, 7) * 9, 3.4), j % 3 ? '#7f9b52' : '#98b065');
}, { edge: 0 });

/** ムスビさまの座る台。縄はこの前に張られる */
const dais = () => spr('end-dais', -190, -14, 190, 60, () => {
  slab(-158, 8, 316, 46, 4, '#8d4a33', '#5b2a24', '#b5694a', 4, 1.8);
  for (let i = 0; i < 7; i++) slab(-140 + i * 42, 16, 26, 30, 3, '#6d3529', '#4a211e', '#8d4a33', 2, 1);
  slab(-180, -6, 360, 17, 5, '#b5694a', '#7a3b2b', '#d99468', 3.4, 1.6);
  for (const x of [-170, 158]) slab(x, -6, 12, 17, 2, PAL.gold, PAL.goldD, PAL.goldL, 2, 1);
}, { edge: 0 });

const bowSpr = () => spr('end-bow', -40, -34, 40, 52, () => {
  face(circle(-16, 0, 17, 13), PAL.red, PAL.redD, PAL.redL, 3.4, 1.6);
  face(circle(16, 0, 17, 13), PAL.red, PAL.redD, PAL.redL, 3.4, 1.6);
  face(poly(-7, 5, 3, 5, -12, 46, -22, 40), PAL.red, PAL.redD, PAL.redL, 2.4, 1.2);
  face(poly(7, 5, -3, 5, 12, 46, 22, 40), PAL.red, PAL.redD, PAL.redL, 2.4, 1.2);
  face(circle(0, 1, 11), PAL.gold, PAL.goldD, PAL.goldL, 3, 1.4);
}, { edge: 3, shadow: 0.2 });
/** ズレて団子になった結び目。境内にも、この形のまま残る */
export const dangoSpr = () => spr('end-dango', -36, -34, 36, 38, (c) => {
  for (const [x, y, r] of [[-13, 5, 16], [14, 7, 15], [1, -9, 18]] as const) lump(circle(x, y, r), '#d9b063', '#a87b3a', '#f8dd9c', 4, 2);
  c.strokeStyle = '#8f6630';
  c.lineWidth = 1.7;
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72 + 0.2;
    c.beginPath();
    c.arc(1 + cos(a) * 9, sin(a) * 8, 8 + (i % 3) * 3, a, a + 1.7);
    c.stroke();
  }
  c.strokeStyle = '#f8dd9c';
  for (let i = 0; i < 11; i++) {
    const a = i * 0.61;
    c.beginPath();
    c.moveTo(cos(a) * 20, sin(a) * 19);
    c.lineTo(cos(a + 0.12) * (28 + (i % 3) * 3), sin(a + 0.12) * (26 + (i % 2) * 5));
    c.stroke();
  }
}, { edge: 3, shadow: 0.2 });
const shideSpr = () => spr('end-shide', -18, -4, 18, 58, (c) => {
  c.scale(1.6, 1.6);
  shide();
}, { edge: 0, shadow: 0.2 });

function shrine(v: View, w: World, s: EndingScene, k: number): void {
  const c = v.c;
  bg(v, 'keidai', 900 + v.time * 3, 60, 600);
  c.fillStyle = fade('#ffdca8', 0.13); // 朝の光
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  const talking = s.i < LINES[s.ph].length;
  const n = s.knot.length;
  const last = n ? s.knot[n - 1] : 0;
  const fresh = n > 0 && k < 54;
  const mood: MusubiMood = talking ? (s.ph === PH.asa && s.i === 0 ? 'sad' : 'normal') : fresh ? (last > KNOT_OK ? 'laugh' : 'shock') : n >= KNOTS ? 'smug' : 'normal';
  const line = talking ? LINES[s.ph][s.i] : '';
  put(c, dais(), VIEW_W / 2, 326);
  drawMusubi(c, { x: VIEW_W / 2, y: 324, size: 204, t: v.time, mood, talk: talking && s.k < lineLen(line) ? 0.5 + 0.5 * sin(s.k * 0.9) : 0, look: [sin(v.time * 0.7) * 0.4, 0.5], bitten: 0.18 });
  put(c, floor(), 0, 366);

  // 引く手ごたえ。合図に合わせて身構え、自分が押した瞬間にのけぞる
  const call = !talking && w.call ? w.call : null;
  const t = call ? call.t + v.a : -1;
  const ready = t < 0 ? 0 : smooth(t / CALL_GO);
  const beat = t >= 0 && t < CALL_GO ? Math.max(0, 1 - (t % 34) / 12) : 0;
  const yank = who2.map((i) => {
    if (!call || call.a[i] === NO_TAP) return 0;
    const q = t - CALL_GO - call.a[i];
    return q < 0 ? 0 : q < 5 ? q / 5 : Math.max(0, 1 - (q - 5) / 46);
  });
  const pull = (yank[0] + yank[1]) / 2;
  const by = 372;
  const X = who2.map((i) => (i ? 1 : -1) * (218 + ready * 12 + yank[i] * 26 + beat * 4) + VIEW_W / 2);
  const hand = who2.map((i) => [X[i] + (i ? -31 : 31), by - 50 - yank[i] * 4] as [number, number]);
  // 縄。結び目は、まだならゆるい輪、できたら水引か団子
  const sag = lerp(24, 7, Math.max(ready * 0.6, pull)) * (n >= KNOTS ? 0.5 : 1);
  const at = (u: number): [number, number] => [lerp(hand[0][0], hand[1][0], u), lerp(hand[0][1], hand[1][1], u) + sag * 4 * u * (1 - u)];
  const U = [0.27, 0.5, 0.73];
  const jit = pull * sin(v.time * 90) * 1.6;
  cut(c, () => {
    for (const i of who2) {
      const g = i ? 1 : -1;
      rope(sagPts(hand[i][0], hand[i][1], hand[i][0] + g * 44, by - 8, 14), 10, STRAW);
    }
    rope(sagPts(hand[0][0], hand[0][1] + jit, hand[1][0], hand[1][1] + jit, sag), 12, STRAW);
    for (let j = n; j < KNOTS; j++) {
      const [x, y] = at(U[j]);
      const tight = j === n ? pull : 0;
      const r = lerp(18, 10, tight);
      const pts: Pts = [];
      for (let q = 0; q <= 22; q++) {
        const a = -Math.PI / 2 + (q / 22) * TAU * 0.96 + 0.1;
        pts.push([x + cos(a) * r, y + 4 + sin(a) * r * 0.9 + r * 0.75 + jit]);
      }
      rope(pts, 9, STRAW);
    }
  });
  for (const u of [0.385, 0.615]) {
    const [x, y] = at(u);
    putAt(c, shideSpr(), x, y + 8 + jit, sin(v.time * 1.8 + u * 9) * 0.1 + (fresh ? sin(k * 0.8) * 0.2 * (1 - k / 54) : 0), 1);
  }
  for (let j = 0; j < n; j++) {
    const [x, y] = at(U[j]);
    const q = j === n - 1 && fresh ? outBack(k / 14, 2.6) : 1;
    const ok = s.knot[j] <= KNOT_OK;
    if (j === n - 1 && fresh && ok) glowAt(c, PAL.goldL, x, y, 90, 0.7 * (1 - k / 54));
    putAt(c, ok ? bowSpr() : dangoSpr(), x, y + 2 + jit, ok ? 0 : sin(j * 3 + 1) * 0.3, 0.3 + q * 0.9);
  }
  for (const i of who2) {
    const g = i ? 1 : -1;
    const lean = (ready * 0.1 + yank[i] * 0.3) * g;
    const win = n >= KNOTS && !talking;
    hero(v, i, { x: X[i], y: by, act: win ? 'cheer' : ready || yank[i] ? 'brace' : 'idle', angle: win ? 0 : lean, squash: -beat * 0.16 + yank[i] * 0.12, mood: win ? 'happy' : fresh && last > KNOT_OK ? 'dizzy' : yank[i] ? 'angry' : 'normal' });
  }
  v.parts.draw(c, 'back');
  v.parts.draw(c, 'front');
  if (talking) serif(v, line, s.k, v.a);
  else if (n < KNOTS) {
    panel(c, 300, 446, 360, 56, { kind: 'paper', r: 16 });
    hint(c, [[labels.A, '「ハイ!」で、いっしょに引く']], VIEW_W / 2, 474, { size: 22, align: 'center', color: PAL.ink });
    if (fresh) verdict(v, last, k);
  } else {
    const bad = s.knot.filter((q) => q > KNOT_OK).length;
    text(c, bad === 0 ? 'きれいに結べた' : bad === KNOTS ? '全部、団子になった' : `団子が${bad}つ。まあ、つながった`, VIEW_W / 2, 470, { size: 34, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 6, alpha: clamp(k / 14, 0, 1) });
  }
}
function verdict(v: View, gap: number, k: number): void {
  const ok = gap <= KNOT_OK;
  const q = 1 + Math.max(0, 1 - k / 9) * 0.9;
  const c = v.c;
  c.save();
  c.translate(VIEW_W / 2, 84);
  c.scale(q, q);
  c.rotate(ok ? -0.03 : 0.05);
  text(c, ok ? 'むすべた!' : 'だんごになった……', 0, 0, { size: 46, font: 'head', align: 'center', base: 'middle', color: ok ? PAL.gold : PAL.paperL, stroke: PAL.ink, strokeW: 7, alpha: clamp((54 - k) / 12, 0, 1) });
  c.restore();
}

// ======== 4 最後の選択 ========

const deck = (side: 0 | 1) => spr('end-deck' + side, -30, -30, 560, 90, () => {
  // 橋の残り。side 0 は左から、1 は右から延びる(鏡写しで使う)
  for (let i = 0; i < 9; i++) {
    const x = i * 48 - 24;
    const e = i === 8 ? 1 : 0;
    slab(x, -4 + e * 5, 44, 18, 3, i % 2 ? '#9a6a3f' : '#a97748', '#5c3a26', '#c99a63', 3, 1.4);
    if (i < 8) plank(x + 2, 12, 40, 6, { base: '#7c5233', dark: '#4e3121', light: '#94673f', seed: i });
  }
  for (const y of [-2, 20]) rope(sagPts(-30, y, 400, y + 3, 4), 6, STRAW);
  slab(120, 14, 12, 74, 2, '#7c5233', '#4e3121', '#94673f', 2.4, 1.2);
  slab(300, 14, 12, 74, 2, '#7c5233', '#4e3121', '#94673f', 2.4, 1.2);
}, { edge: 3 });
const chip = (n: number) => spr('end-chip' + n, -30, -12, 30, 12, () => slab(-22 + n * 4, -6, 40 - n * 6, 11, 2, '#a97748', '#5c3a26', '#c99a63', 2.4, 1), { edge: 2 });

function choice(v: View, s: EndingScene, k: number): void {
  const c = v.c;
  const up = (1 - s.hang) as 0 | 1;
  const done = s.how > 0;
  const fall = done ? Math.max(0, k - PULL) : 0;
  bg(v, 'nawa_yu', 1500, 80 + fall * fall * 0.05, 900);
  const by = 318 - fall * fall * 0.16;
  // 橋。真ん中の板が抜けている
  const sway = sin(v.time * 1.3) * 3;
  put(c, deck(0), 0, by + sway);
  c.save();
  c.translate(VIEW_W, by - 14 - sway);
  c.scale(-1, 1);
  put(c, deck(1), -190, 0);
  c.restore();
  if (!done && k < 70) for (let i = 0; i < 6; i++) putAt(c, chip(i % 3), 520 + i * 34 + sin(i * 5) * 12, by + 10 + (k + i * 4) * (k + i * 4) * 0.12, k * 0.09 * (i % 2 ? 1 : -1), 1);
  // 夕日の逆光
  const q = done ? clamp(k / PULL, 0, 1) : 0;
  const ax = 396; // 板の端
  const pat = !done ? sin(v.time * 5) : 0;
  let hx = ax + 34 + pat * 2;
  let hy = by + 142 + sway;
  let ux = 330;
  let uy = by - 2 + sway;
  let hAct: HeroPose['act'] = 'hang';
  let uAct: HeroPose['act'] = 'idle';
  let ha = sin(v.time * 2.4) * 0.12;
  let ua = 0;
  if (s.how === 1) {
    // ぐいっと引き上げて、そのまま2人とも後ろへ……ではなく、前へ飛び出す
    const e = q * q * (3 - 2 * q);
    hx = lerp(hx, ax + 150, e);
    hy = lerp(hy, by - 70, sin(e * Math.PI * 0.62) / 0.93);
    ux = lerp(ux, ax + 60, Math.max(0, e * 1.5 - 0.5));
    uy = by - 2 - sin(Math.max(0, e * 1.5 - 0.5) * Math.PI) * 50;
    uAct = q < 0.6 ? 'brace' : 'panic';
    hAct = q < 0.4 ? 'hang' : 'cheer';
    ha = -e * 0.5;
    ua = q < 0.6 ? -0.3 : 0.4;
  } else if (s.how === 2) {
    ux = lerp(ux, ax + 26, smooth(q * 1.3));
    uAct = q < 0.25 ? 'idle' : 'panic';
    ua = smooth(q * 1.4 - 0.4) * 0.9;
    hy += q * 16;
  } else if (s.sayT[up] > 0) uAct = 'idle';
  if (fall) {
    hAct = uAct = 'panic';
    hy = lerp(hy, 300, smooth(fall / 40)) + sin(k * 0.13) * 14;
    uy = lerp(uy, 250, smooth(fall / 40)) + sin(k * 0.11 + 1) * 14;
    hx = lerp(hx, 600, smooth(fall / 60));
    ux = lerp(ux, 370, smooth(fall / 60));
    ha += fall * 0.05;
    ua -= fall * 0.04;
    const a = clamp((fall - 6) / 16, 0, 1);
    c.globalAlpha = a;
    thread(c, ux, uy - 50, hx, hy - 50, 40 + sin(k * 0.2) * 20, 5);
    c.globalAlpha = 1;
  }
  hero(v, s.hang, { x: hx, y: hy, act: hAct, face: -1, scale: 3.1, angle: ha, mood: s.how === 1 && !fall ? 'happy' : 'scared', look: [-0.8, -0.8], vy: fall ? 6 : 0 });
  hero(v, up, { x: ux, y: uy, act: uAct, face: 1, scale: 3.1, angle: ua, mood: fall || (s.how === 2 && q > 0.2) ? 'scared' : s.how === 1 ? 'angry' : s.sayT[up] ? 'smug' : 'normal', look: [0.8, 0.8], vy: fall ? 6 : 0 });
  // 落ちる風
  if (fall > 4) {
    c.strokeStyle = fade(PAL.paperL, 0.5);
    c.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const x = hash(i, 11) * VIEW_W;
      const y = VIEW_H - ((hash(i, 12) * 700 + k * (15 + (i % 5) * 3)) % 700);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + 60 + (i % 4) * 22);
      c.stroke();
    }
  }
  if (!done) {
    for (const i of who2)
      if (s.sayT[i] > 0) {
        const a = (110 - s.sayT[i] + v.a) / 60;
        const ls = SAY[i === s.hang ? 0 : 1];
        bubble(c, i === s.hang ? hx + 30 : ux - 10, (i === s.hang ? hy : uy) - 122, ls[(s.say[i] - 1 + ls.length) % ls.length], { who: i, tail: 'down', k: clamp(a * 7, 0, 1), alpha: clamp(s.sayT[i] / 14, 0, 1) });
      }
    const left = Math.max(0, Math.ceil((CHOICE + 70 - k) / 60));
    if (k > 70 && left <= 10) {
      const z = 1 + Math.max(0, ((CHOICE + 70 - k) % 60) - 48) * 0.03;
      c.save();
      c.translate(VIEW_W - 110, 96);
      c.scale(z, z);
      text(c, String(left), 0, 0, { size: 92, font: 'head', align: 'center', base: 'middle', color: left <= 3 ? PAL.michiL : PAL.paperL, stroke: PAL.ink, strokeW: 9 });
      c.restore();
    }
    if (k > 40) {
      const a = clamp((k - 40) / 20, 0, 1);
      c.globalAlpha = a;
      const mine = v.me < 0 ? -1 : v.me === s.hang ? 0 : 1;
      if (mine !== 0) {
        panel(c, 40, 446, mine < 0 ? 430 : 520, 58, { kind: 'paper', r: 16 });
        hint(c, [[labels.B, '引き上げる'], [labels.A, 'とぼける']], 64, 475, { size: 23, color: PAL.ink });
        if (mine > 0) text(c, '見送ってもいい', 540, 475, { size: 15, align: 'right', base: 'middle', color: fade(PAL.ink, 0.6) });
      }
      if (mine !== 1) {
        panel(c, mine < 0 ? 700 : 360, 446, 220, 58, { kind: 'paper', r: 16 });
        hint(c, [[labels.A, '命ごい']], mine < 0 ? 810 : 470, 475, { size: 23, align: 'center', color: PAL.ink });
      }
      c.globalAlpha = 1;
    }
  } else if (fall > 34) {
    const t = fall - 34;
    const z = 1 + Math.max(0, 1 - t / 9) * 1.4;
    c.save();
    c.translate(VIEW_W / 2, 118);
    c.rotate(-0.05);
    c.scale(z, z);
    text(c, 'やっぱり、道連れ!', 0, 0, { size: 82, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.redD, strokeW: 11, edge: PAL.ink, edgeW: 5, alpha: clamp(t / 5, 0, 1) });
    c.restore();
  } else {
    text(c, s.how === 1 ? '引き上げた! ……勢いあまって' : '何もしなかった。……足をつかまれた', VIEW_W / 2, 96, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 6, alpha: clamp(k / 8, 0, 1) });
  }
}

// ======== 5 夜空 ========

const FIRE: readonly (readonly [string, string, string])[] = [
  ['#ff6b4a', '#ffb27a', '#fff0d0'],
  ['#35c9b4', '#8df0df', '#eefffb'],
  ['#ffc23e', '#ffe08a', '#fff8dc'],
];
/** おむすびの形(角の丸い三角)。角度ごとの半径 */
const tri = (a: number): number => {
  const q = TAU / 3;
  const m = (((a + Math.PI / 2) % q) + q) % q;
  return lerp(1, cos(Math.PI / 3) / cos(m - Math.PI / 3), 0.62) * 1.12;
};
function shell(c: C2D, f: EndingScene['fw'][number], a: number, y0: number): void {
  const t = f.t + a;
  const [c0, c1, c2] = FIRE[f.c];
  if (t < SHELL) {
    // ひゅるる、と昇る
    const q = 1 - (1 - t / SHELL) ** 2;
    const y = lerp(y0, f.y, q);
    c.strokeStyle = fade(c1, 0.5 * (1 - q * 0.6));
    c.lineWidth = 2.4;
    c.beginPath();
    for (let i = 0; i < 8; i++) c.lineTo(f.x + sin((y + i * 9) * 0.09 + f.n) * 3, y + i * 9 * (1 - q * 0.6));
    c.stroke();
    glowAt(c, c1, f.x, y, 14, 0.9);
    return;
  }
  const s = t - SHELL;
  const L = 124;
  if (s > L) return;
  const R = (f.big ? 178 : 88) * (1 - Math.exp(-s * 0.075));
  const al = clamp((1 - s / L) * 1.7, 0, 1);
  const drop = s * s * (f.c === 2 && !f.big ? 0.0135 : 0.0045);
  if (s < 9) glowAt(c, '#ffffff', f.x, f.y, (f.big ? 230 : 120) * (0.5 + s / 9), 0.75 * (1 - s / 9));
  glowAt(c, c0, f.x, f.y, R * 1.5, 0.3 * al);
  c.save();
  c.globalAlpha *= al;
  c.lineCap = 'round';
  if (f.big) {
    // 大玉は、おむすびの形に開く
    for (let ring = 0; ring < 3; ring++) {
      const n = [48, 36, 24][ring];
      const r = R * [1, 0.76, 0.5][ring];
      c.fillStyle = [c0, c2, c1][ring];
      for (let i = 0; i < n; i++) {
        const q = (i / n) * TAU;
        const d = r * tri(q);
        c.beginPath();
        c.arc(f.x + cos(q) * d, f.y + sin(q) * d + drop, ring ? 3.4 : 4.6, 0, TAU);
        c.fill();
      }
    }
    // のり
    c.fillStyle = '#1f8f6a';
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) c.fillRect(f.x + i * R * 0.13 - 4, f.y + R * (0.24 + j * 0.13) + drop - 4, 8, 8);
    // 目と口
    c.fillStyle = c2;
    for (const g of [-1, 1]) {
      c.beginPath();
      c.arc(f.x + g * R * 0.2, f.y - R * 0.08 + drop, 6, 0, TAU);
      c.fill();
    }
  } else if (f.c === 1) {
    for (let ring = 0; ring < 3; ring++) {
      const n = 26 - ring * 7;
      const r = R * (1 - ring * 0.3);
      c.fillStyle = [c0, c1, c2][ring];
      for (let i = 0; i < n; i++) {
        const q = (i / n) * TAU + ring * 0.2 + f.n;
        c.beginPath();
        c.arc(f.x + cos(q) * r, f.y + sin(q) * r + drop, 3.6 - ring * 0.5, 0, TAU);
        c.fill();
      }
    }
  } else {
    const n = f.c === 2 ? 22 : 30;
    for (let i = 0; i < n; i++) {
      const q = (i / n) * TAU + f.n;
      const r = R * (0.86 + 0.14 * hash(i, f.n & 63));
      const x = f.x + cos(q) * r;
      const y = f.y + sin(q) * r + drop;
      const b = f.c === 2 ? 0.25 : 0.62 + (s / L) * 0.3;
      c.strokeStyle = i % 2 ? c0 : c1;
      c.lineWidth = f.c === 2 ? 2.2 : 2.8;
      c.beginPath();
      c.moveTo(f.x + cos(q) * r * b, f.y + sin(q) * r * b + drop * b * b);
      c.quadraticCurveTo(f.x + cos(q) * r * 0.86, f.y + sin(q) * r * 0.86 + drop * 0.6, x, y);
      c.stroke();
      c.fillStyle = c2;
      c.beginPath();
      c.arc(x, y, 2.3, 0, TAU);
      c.fill();
    }
  }
  if (s > 40) for (let i = 0; i < 9; i++) if ((i * 7 + (s | 0)) % 9 < 3) twinkle(c, f.x + (hash(i, f.n & 63) - 0.5) * R * 1.8, f.y + (hash(i + 9, f.n & 63) - 0.5) * R * 1.8 + drop, 6, c2);
  c.restore();
}

const lanternSpr = () => spr('end-lantern', -176, -112, 176, 140, (c) => {
  const p = rr(-160, -88, 320, 176, 66);
  face(p, '#ffe3ae', '#e8ae66', '#fff8e4', 10, 5);
  c.save();
  c.clip(p);
  for (const [r, a] of [[128, 0.35], [92, 0.4], [58, 0.45]]) {
    c.fillStyle = fade('#fffaf0', a);
    c.beginPath();
    c.ellipse(0, 4, r, r * 0.62, 0, 0, TAU);
    c.fill();
  }
  c.strokeStyle = fade('#c98a4a', 0.35);
  c.lineWidth = 1.6;
  for (let i = -4; i <= 4; i++) {
    c.beginPath();
    c.moveTo(-170, i * 21);
    c.quadraticCurveTo(0, i * 21 + 9, 170, i * 21);
    c.stroke();
  }
  c.restore();
  for (const y of [-101, 84]) slab(-72, y, 144, 17, 5, PAL.ink, PAL.nightX, PAL.inkL, 3, 1.4);
  slab(-3, 101, 6, 24, 2, PAL.red, PAL.redD, PAL.redL, 1, 0.6);
}, { edge: 4 });

/** 切り紙の雲。落ちていく2人の横を、上へ抜けていく */
const cloudSpr = (n: number) => spr('end-cloud' + n, -190, -60, 190, 50, () => {
  const col = ['#2c2a58', '#3a3166', '#4d3b73'][n];
  for (let i = 0; i < 7; i++) flat(circle(-130 + i * 43 + hash(i, n) * 16, 10 - sin((i / 6) * Math.PI) * 20 - hash(i, n + 5) * 8, 30 + hash(i, n + 9) * 18, 22 + hash(i, n + 3) * 14), col);
  flat(rr(-176, 14, 352, 24, 12), col);
});
const moonSpr = () => spr('end-moon', -80, -80, 80, 80, () => {
  face(circle(0, 0, 66), '#ffe9b0', '#e8c47c', '#fff9e2', 9, 4);
  for (const [x, y, r] of [[-20, -16, 12], [18, 8, 16], [-8, 26, 9], [28, -26, 7]]) flat(circle(x, y, r), '#efcf8c');
});

function sky(v: View, w: World, s: EndingScene, p: EndingScene, k: number): void {
  const c = v.c;
  const q = clamp(k / SKY_END, 0, 1);
  const g = c.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#0c0d26');
  g.addColorStop(0.55, mix('#17173a', '#1f1d47', q));
  g.addColorStop(1, mix('#1f1c46', '#5d3f66', q));
  c.fillStyle = g;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  // 星と月。遠いほどゆっくり、上へ流れる
  for (let i = 0; i < 110; i++) {
    const y = (((hash(i, 71) * 620 - k * (0.1 + (i % 3) * 0.07)) % 620) + 620) % 620;
    c.fillStyle = fade('#fff4dc', 0.25 + 0.55 * hash(i, 72) * (0.75 + 0.25 * sin(v.time * 2 + i)));
    const r = 1 + hash(i, 73) * 1.7;
    c.fillRect(hash(i, 74) * VIEW_W, y - 10, r, r);
  }
  const my = lerp(430, -40, q);
  glowAt(c, '#ffe7a8', 770, my, 180, 0.4);
  put(c, moonSpr(), 770, my);
  for (let i = 0; i < 7; i++) {
    const far = i % 3;
    const y = VIEW_H + 90 - ((hash(i, 81) * 760 + k * (0.55 + far * 0.6)) % 760);
    putAt(c, cloudSpr(far), ((hash(i, 82) * 1200 + k * 0.12 * (far + 1)) % 1300) - 170, y, 0, 0.8 + far * 0.35);
  }
  // 終わりごろ、向こう岸の灯りと川が下から近づいてくる
  const near = smooth(clamp((k - SKY_END + 430) / 430, 0, 1));
  if (near > 0) {
    c.save();
    c.beginPath();
    c.rect(0, VIEW_H - near * 300, VIEW_W, 300);
    c.clip();
    c.drawImage(riverSpr().cv, 0, (240 / VIEW_H) * riverSpr().cv.height, riverSpr().cv.width, (300 / VIEW_H) * riverSpr().cv.height, 0, VIEW_H - near * 300, VIEW_W, 300);
    c.restore();
  }
  const X = who2.map((i) => lerp(p.x[i], s.x[i], v.a));
  const Y = who2.map((i) => 352 + sin(k * 0.021 + i * 2.1) * 16);
  for (const f of s.fw) shell(c, f, v.a, Y[f.i] - 40);
  // 提灯。左右交互に、下から上へゆっくり浮かんでいく
  for (let i = 0; i < CARDS; i++) {
    const t = k - 40 - i * CARD_EVERY;
    if (t < 0 || t > 480) continue;
    const last = i === CARDS - 1;
    card(v, w, i, (last ? VIEW_W / 2 : i % 2 ? 758 : 202) + sin(t * 0.018 + i) * 12, last ? Math.max(170, 660 - t * 1.9) : 660 - t * 1.72, t);
  }
  thread(c, X[0], Y[0] - 40, X[1], Y[1] - 40, 46 + sin(k * 0.04) * 18, 4);
  for (const i of who2)
    hero(v, i, { x: X[i], y: Y[i], act: 'fall', scale: 2.4, face: s.v[i] < -0.3 ? -1 : s.v[i] > 0.3 ? 1 : X[i] < X[1 - i] ? 1 : -1, angle: clamp(s.v[i] * 0.09, -0.5, 0.5) + sin(k * 0.03 + i * 2) * 0.1, vx: s.v[i], vy: 3, mood: 'happy', look: [i ? -0.6 : 0.6, -0.3] });
  v.parts.draw(c, 'back');
  v.parts.draw(c, 'front');
  if (k > 60) {
    c.globalAlpha = clamp((k - 60) / 30, 0, 1) * clamp((SKY_END - 60 - k) / 30, 0, 1);
    panel(c, 226, 482, 508, 44, { kind: 'dark', r: 15, alpha: 0.8 });
    hint(c, [[[labels.A, labels.B, labels.C], '花火'], [['←', '→'], '動く']], 250, 504, { size: 20, color: PAL.paperL });
    text(c, '同じ花火をそろえると…', 716, 504, { size: 14, align: 'right', base: 'middle', color: PAL.gold });
    c.globalAlpha = 1;
  }
}

function card(v: View, w: World, i: number, x: number, y: number, t: number): void {
  const c = v.c;
  glowAt(c, '#ffc978', x, y, 215, 0.42);
  putAt(c, lanternSpr(), x, y, sin(t * 0.02) * 0.03, 1);
  const t2 = w.prog.tot;
  const rows: [string, string, string][] = [
    ['相方を道連れにした', 'blame', '回'],
    ['相方を突き落とした', 'shove', '回'],
    ['相方の頭を踏んだ', 'heads', '回'],
    ['跳んだ', 'jumps', '回'],
    ['食べた具', 'gu', '個'],
  ];
  if (i === 0) {
    text(c, 'ミチヅレになった2人', x, y - 50, { size: 19, align: 'center', base: 'middle', color: PAL.ink });
    for (const j of who2) {
      drawFace(c, j, x - 98, y - 6 + j * 44, 16, 'happy');
      text(c, v.names[j], x - 70, y - 5 + j * 44, { size: 26, font: 'head', base: 'middle', color: j ? PAL.zureD : PAL.michiD, max: 190 });
    }
    return;
  }
  if (i === CARDS - 1) {
    text(c, 'それでも縁は', x, y - 26, { size: 34, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    text(c, '切れなかった', x, y + 24, { size: 40, font: 'head', align: 'center', base: 'middle', color: PAL.redD });
    return;
  }
  const [name, key, unit] = rows[i - 1];
  const n = t2[key] ?? [0, 0];
  text(c, name, x, y - 52, { size: 21, align: 'center', base: 'middle', color: PAL.ink });
  const g = smooth(clamp((t - 90) / 60, 0, 1));
  for (const j of who2) {
    const X = x + (j ? 74 : -74);
    text(c, String(Math.round(n[j] * g)), X, y + 4, { size: 46, font: 'head', align: 'center', base: 'middle', color: j ? PAL.zureD : PAL.michiD, max: 140 });
    drawFace(c, j, X, y + 52, 14, n[j] > n[1 - j] ? (key === 'gu' ? 'happy' : 'dizzy') : 'normal');
  }
  text(c, unit, x, y + 10, { size: 16, align: 'center', base: 'middle', color: fade(PAL.ink, 0.6) });
}

// ======== 6 川原の線香花火と、おしまい ========

const riverSpr = () => spr('end-river', 0, 0, 960, 540, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 340);
  ['#0c0d26', '#1b1a42', '#3a2c5a', '#6a4466'].forEach((q, i) => g.addColorStop(i / 3, q));
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 340);
  for (let i = 0; i < 90; i++) {
    c.fillStyle = fade('#fff4dc', 0.25 + hash(i, 31) * 0.6);
    const r = 0.7 + hash(i, 32) * 1.3;
    c.beginPath();
    c.arc(hash(i, 33) * 960, hash(i, 34) * 240, r, 0, TAU);
    c.fill();
  }
  // 向こう岸の山と、縁日の灯り
  const hill = (y: number, a: number, col: string, s: number) => {
    const p = new Path2D();
    p.moveTo(-10, 360);
    for (let x = -10; x <= 970; x += 20) p.lineTo(x, y - sin(x * 0.006 + s) * a - sin(x * 0.017 + s * 2) * a * 0.36);
    p.lineTo(970, 360);
    p.closePath();
    flat(p, col);
  };
  hill(262, 34, '#33294f', 1.2);
  hill(302, 20, '#241d3d', 3.4);
  for (let i = 0; i < 34; i++) {
    const x = 40 + i * 27 + hash(i, 41) * 14;
    c.fillStyle = i % 4 ? '#ffb45e' : '#ff7a4d';
    c.beginPath();
    c.arc(x, 326 - hash(i, 42) * 9, 2.4 + hash(i, 43) * 1.4, 0, TAU);
    c.fill();
  }
  // 川
  const w = c.createLinearGradient(0, 334, 0, 440);
  w.addColorStop(0, '#4a3860');
  w.addColorStop(0.4, '#242350');
  w.addColorStop(1, '#141534');
  c.fillStyle = w;
  c.fillRect(0, 334, 960, 120);
  for (let i = 0; i < 34; i++) {
    const x = 40 + i * 27 + hash(i, 41) * 14;
    c.fillStyle = fade(i % 4 ? '#ffb45e' : '#ff7a4d', 0.34);
    for (let j = 0; j < 4; j++) c.fillRect(x - 3 + sin(j * 2 + i) * 3, 342 + j * 11 + hash(i, j) * 5, 7 - j, 2.4);
  }
  // 手前の岸
  const b = new Path2D();
  b.moveTo(-10, 550);
  b.lineTo(-10, 440);
  for (let x = -10; x <= 970; x += 24) b.lineTo(x, 436 + sin(x * 0.013) * 5 + hash(x, 5) * 5);
  b.lineTo(970, 550);
  b.closePath();
  flat(b, '#0b0a1e');
  c.strokeStyle = '#151433';
  c.lineWidth = 2.6;
  for (let i = 0; i < 120; i++) {
    const x = hash(i, 51) * 960;
    const y = 440 + hash(i, 52) * 14;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 2, y - 12, x + (hash(i, 53) - 0.5) * 22, y - 18 - hash(i, 54) * 20);
    c.stroke();
  }
});

/** 線香花火の火。size 0〜1、松葉のような火花 */
function hibana(c: C2D, x: number, y: number, size: number, time: number, big: number): void {
  if (size <= 0.02) return;
  const r = 2.6 + size * 5 + big * 6;
  c.lineCap = 'round';
  const n = Math.round(size * 13 + big * 20);
  const f = Math.floor(time * 17);
  for (let i = 0; i < n; i++) {
    if (hash(i, f) < 0.28) continue;
    const a = hash(i * 3 + 1, f) * TAU;
    const l = (12 + hash(i * 5 + 2, f) * 34) * (0.5 + size * 0.7) * (1 + big * 0.75);
    const ex = x + cos(a) * l;
    const ey = y + sin(a) * l + l * 0.12;
    c.strokeStyle = i % 3 ? '#ffcf77' : '#fff0c8';
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(x + cos(a) * r, y + sin(a) * r);
    c.lineTo(ex, ey);
    for (const g of [-0.7, 0, 0.7]) {
      c.moveTo(ex, ey);
      c.lineTo(ex + cos(a + g) * l * 0.3, ey + sin(a + g) * l * 0.3);
    }
    c.stroke();
  }
  c.fillStyle = '#ff9a4a';
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.fillStyle = '#fff1c9';
  c.beginPath();
  c.arc(x - r * 0.2, y - r * 0.2, r * 0.55, 0, TAU);
  c.fill();
}

const glowBall = (c: C2D, x: number, y: number, size: number, big: number): void => {
  glowAt(c, '#ff8a3c', x, y, 60 + size * 70 + big * 90, 0.55 * size + big * 0.3);
  glowAt(c, '#ffd08a', x, y, 20 + size * 20 + big * 20, 0.8 * size);
};

function river(v: View, s: EndingScene, p: EndingScene, k: number): void {
  const c = v.c;
  put(c, riverSpr(), 0, 0);
  // 川面のきらめき
  c.fillStyle = fade('#cfc6f0', 0.3);
  for (let i = 0; i < 16; i++) {
    const x = (hash(i, 61) * 960 + v.time * (5 + (i % 3) * 3)) % 960;
    c.fillRect(x, 350 + hash(i, 62) * 74, 16 + sin(v.time * 2 + i) * 9, 1.8);
  }
  const end = s.ph === PH.owari;
  const X = who2.map((i) => (end ? s.x[i] : lerp(p.x[i], s.x[i], v.a)));
  const mid = (X[0] + X[1]) / 2;
  const by = 330;
  const one = end ? 0 : s.one;
  const lit = who2.map((i) => (end ? 0 : one ? 0 : s.ball[i]));
  const big = one ? smooth(clamp(one / 30, 0, 1)) * (one > HOLD - 90 ? 0.4 + 0.6 * ((HOLD - one) / 90) : 1) : 0;
  // 水に映る灯り
  for (const i of who2) glowAt(c, '#ff9a4a', X[i], 392, 60 + lit[i] * 30, lit[i] * 0.35);
  if (one) {
    glowAt(c, '#ff9a4a', mid, 394, 170, 0.45 * big);
    glowBall(c, mid, by, big, big);
  } else for (const i of who2) glowBall(c, X[i], by, lit[i], 0);
  for (const i of who2) {
    const g = i ? 1 : -1;
    const hx = X[i] + g * 66;
    const warm = Math.max(lit[i], big);
    hero(v, i, { x: hx, y: 462, act: 'sit', scale: 2.5, face: i ? -1 : 1, mood: end || one ? 'happy' : s.left[i] === 0 ? 'sleepy' : 'normal', look: [-g * 0.8, 0.5] });
    if (warm > 0.05) glowAt(c, '#ffb060', hx - g * 26, 408, 70, warm * 0.3);
    const j = s.sway[i] > 30 ? sin(v.time * 40) * (s.sway[i] - 30) * 0.1 : sin(v.time * 1.4 + i) * 1.4;
    const bx = one ? mid : X[i] + j;
    if (!end && (s.left[i] > 0 || one)) {
      c.strokeStyle = '#d9c7a0';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(hx - g * 32, 418);
      c.quadraticCurveTo(hx - g * 48, 330 - 60, bx, by - 4);
      c.stroke();
    }
    if (!one) hibana(c, bx, by, lit[i], v.time + i * 0.4, 0);
  }
  if (one) hibana(c, mid, by, big, v.time, big);
  v.parts.draw(c, 'back');
  v.parts.draw(c, 'front');
  if (!end) {
    const a = clamp((k - 40) / 30, 0, 1);
    text(c, '線香花火', VIEW_W / 2, 66, { size: 38, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, alpha: a * (one ? clamp(1 - one / 40, 0, 1) : 1) });
    if (!one) {
      c.globalAlpha = a;
      for (const i of who2) {
        const x = i ? 884 : 76;
        drawFace(c, i, x, 62, 15, s.left[i] ? 'normal' : 'sleepy');
        for (let j = 0; j < SPARKS; j++) {
          c.fillStyle = j < s.left[i] ? '#ffb45e' : fade(PAL.paperL, 0.22);
          c.beginPath();
          c.arc(x + (i ? -1 : 1) * (30 + j * 16), 62, 5, 0, TAU);
          c.fill();
        }
      }
      panel(c, 262, 482, 436, 44, { kind: 'dark', r: 15, alpha: 0.72 });
      hint(c, [[['←', '→'], 'そっと近づける']], 288, 504, { size: 20, color: PAL.paperL });
      text(c, '急ぐと落ちる', 680, 504, { size: 15, align: 'right', base: 'middle', color: PAL.gold });
      c.globalAlpha = 1;
    }
    return;
  }
  // おしまい
  const a = smooth(clamp((k - 30) / 50, 0, 1));
  c.save();
  c.globalAlpha = a;
  logo(c, VIEW_W / 2, 150 - (1 - a) * 16, 520, { t: v.time });
  c.globalAlpha = smooth(clamp((k - 110) / 40, 0, 1));
  text(c, 'おしまい', VIEW_W / 2, 300, { size: 40, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: '#0b0a1e', strokeW: 6, track: 0.2 });
  c.restore();
  if (k > 200) keycap(c, labels.A, VIEW_W / 2, 506, { align: 'center', size: 24, press: sin(v.time * 6) > 0 ? 1 : 0 });
}

