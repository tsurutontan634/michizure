// おぼえ太鼓の描画と音
import { registerSfx } from '../../audio/index.ts';
import { PAL, fade } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { bubble, keycap, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { LAG_C } from '../beat.ts';
import { banner, cue, drawPops, hero, hudScore, pop, shade, snd } from '../kit.ts';
import { crowd, cut, glow, warm } from '../matsuri.ts';
import { back, ear, mark, stick } from '../taiko.ts';
import { CELL, FAIL, FOLD, FOLD_N, FU, GAP, MAXN, MEDAL, READY, REV, SONG_IN, YO_AT, nameOf } from './rule.ts';
import type { S } from './rule.ts';
import { COL, CX, CY, DARK, FLOOR, bento, blank, drum, lamps, maki, num, plum, scene, slotX, slotY, yagura } from './scene.ts';
import type { Face, Maki } from './scene.ts';

const HX = [230, 730];
const HS = 4.1;
const NC = ['', PAL.red, PAL.indigoL, PAL.gold];

/** 巻物の棚 */
function shelf(v: View, s: S, T: number): void {
  const c = v.c;
  const t = T - s.t0;
  const n = s.song.length;
  const u = T - s.go; // 打つ番の始まりから
  const front: (() => void)[] = [];
  const bloom: (() => void)[] = []; // 花は、となりの巻物に隠れないよう最後に
  const songU = s.ph === 7 ? u / FU : -1;
  const loop = s.ph === 7 ? clamp(Math.floor((u + 7) / (n * FU)), 0, s.loops - 1) : 0;
  const folded = s.ph === 5 ? smooth(clamp((t - 34) / 22, 0, 1)) : s.ph === 6 ? 1 - smooth(clamp((t - 8) / 14, 0, 1)) : s.fold && s.ph < 6 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    let x = slotX(i);
    const y = slotY(i);
    const o: Maki = { open: 0, by: s.by[i], no: num(i + 1), notes: s.song[i] };
    if (s.fold && i < FOLD_N) {
      if (folded >= 1) continue;
      x = lerp(x, CX + (i - 1.5) * 44, folded);
    }
    let hot = false;
    if (s.ph <= 1) {
      const a = u - (i - s.from) * FU; // この節が始まってから
      const was = s.open.includes(i);
      if (was) {
        o.open = 1;
        const age = i >= s.from ? a - FU : 99;
        o.flower = back(clamp(age / 12, 0, 1));
        o.hits = i >= s.from ? s.hit[i] : undefined;
        if (age < 14 && age >= 0) o.z = 1 + 0.16 * (1 - age / 14);
      } else if (s.ph === 1 && i >= s.from && a > -10 && a < FU) {
        // いま打っている節。打てた音だけが浮かぶ
        hot = true;
        o.open = smooth(clamp((a + 10) / 9, 0, 1));
        o.z = 1 + 0.2 * o.open;
        o.notes = s.song[i].map((k, j) => (s.hit[i][j] === 1 || s.hit[i][j] === 2 ? k : 0));
        o.hits = s.hit[i];
        o.cur = (a - LAG_C) / CELL;
        o.curCol = COL[s.who];
      } else if (s.ph === 0 && t < 14 && i >= s.fold && !s.relay && !(s.fold && n === s.fold * 2)) o.open = 1 - smooth(clamp(t / 13, 0, 1));
      else if (s.relay && i === s.bad && s.ph === 0) o.open = 1 - smooth(clamp((t - 8) / 12, 0, 1));
    } else if (s.ph <= 3) {
      o.open = 1;
      if (i === n - 1) {
        hot = true;
        o.gold = true;
        o.z = 1.2 + (s.ph === 2 ? 0.16 * Math.max(0, 1 - t / 12) : 0);
        if (s.ph === 3) { o.ring = true; o.cur = t / CELL; }
      } else { o.flower = 1; if (!s.open.includes(i)) o.open = 0; }
    } else if (s.ph === 4) {
      if (i === s.bad) {
        hot = true;
        o.open = 1;
        o.z = 1.2 + 0.1 * smooth(clamp((t - 14) / 10, 0, 1));
        // 溜めのあいだは打ったまま。そのあと正しい中身を見せる
        if (t < 12) o.notes = s.song[i].map((k, j) => (s.hit[i][j] === 1 || s.hit[i][j] === 2 ? k : 0));
        // 打ちもらした所にも×をつけて、なぜ止まったかを見せる
        o.hits = t < 12 ? s.hit[i] : t < REV ? s.hit[i].map((h, j) => (s.song[i][j] && !h ? 3 : h)) : undefined;
        if (t >= REV) { o.ring = true; o.cur = (t - REV) / CELL; }
        o.tilt = Math.sin(t * 0.8) * 0.05 * Math.max(0, 1 - t / 24);
      } else if (s.open.includes(i)) { o.open = 1; o.flower = 1; }
    } else if (s.ph === 5) o.open = i === n - 1 ? 1 - smooth(clamp(t / 14, 0, 1)) : i >= FOLD_N ? 1 - smooth(clamp(t / 14, 0, 1)) : (1 - smooth(clamp(t / 14, 0, 1)));
    else if (s.ph === 6) o.open = smooth(clamp((t - 20 - i * 5) / 12, 0, 1));
    else if (s.ph === 7) {
      o.open = 1;
      const a = songU - loop * n - i;
      const b = (loop * n + i) * 4;
      o.sh = [s.sh[0].slice(b, b + 4), s.sh[1].slice(b, b + 4)];
      if (a > -0.16 && a < 1) { hot = true; o.cur = a * 4 - LAG_C / CELL; o.curCol = PAL.purple; o.z = 1.12; o.gold = true; } else o.cur = a * 4;
      const full = s.song[i].every((k, j) => !k || (o.sh![0][j] && o.sh![1][j]));
      if (full) o.flower = 1;
    } else {
      o.open = s.medal ? 1 : 1 - smooth(clamp((t - 34) / 14, 0, 1));
      if (s.medal) o.flower = 1 + 0.75 * back(clamp((t - 44 - i * 4) / 12, 0, 1));
      else o.tilt = smooth(clamp((t - 40 - i * 5) / 20, 0, 1)) * (i & 1 ? -0.35 : 0.4);
    }
    if (o.flower && o.open > 0.5) bloom.push(() => plum(c, x + 78, y - 20, 14 * o.flower!, PAL.pink, 0.3));
    if (hot) front.push(() => maki(v, x, y, o));
    else maki(v, x, y, o);
  }
  if (folded > 0) bento(v, slotY(0), folded);
  // 足す節
  if (s.ph <= 1 && n < MAXN) {
    const a = u - (n - s.from) * FU;
    if (a < -8) blank(v, slotX(n), slotY(n), a > -FU ? 1 : 0.25);
    else maki(v, slotX(n), slotY(n), { open: smooth(clamp((a + 8) / 9, 0, 1)), by: s.who, no: num(n + 1), notes: s.add, cur: (a - LAG_C) / CELL, curCol: COL[s.who], z: 1.22, gold: true });
  }
  for (const f of [...front, ...bloom]) f();
}

/** 節の名前の札。声に出してもらうための物 */
function plaque(c: CanvasRenderingContext2D, s: string, y: number, z: number, col: string, note = ''): void {
  c.save();
  c.translate(CX, y);
  c.scale(z, z);
  const w = Math.max(150, s.length * 33 + 44);
  cut(c, (k) => k.roundRect(-w / 2, -24, w, 48, 10), PAL.paperL, { edge: 0, dark: PAL.paperD, k: 5, drop: 4 });
  c.lineWidth = 4;
  c.strokeStyle = col;
  c.stroke();
  text(c, s, 0, 1, { size: 32, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: w - 24 });
  if (note) text(c, note, 0, -36, { size: 17, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 5 });
  c.restore();
}

export function draw(v: View, s: S): void {
  const c = v.c;
  const A = scene(v.px);
  const T = s.f + v.a - 1;
  const t = Math.max(0, T - s.t0);
  const ph = s.ph;
  const n = s.song.length;
  const w = s.who;
  const o = (1 - w) as 0 | 1;
  const beat = Math.sin((((T - s.t0) % 30) / 30) * Math.PI);
  const u = T - s.go;
  const idx = s.from + Math.floor(u / FU);
  const adding = ph === 1 && idx >= n;
  const win = ph === 8 && t > 40 && s.medal > 0;
  const lose = ph === 8 && t > 40 && !s.medal;
  const heat = ph === 7 ? 0.55 + Math.min(0.45, s.chain * 0.02) : clamp(n / 14 + s.open.length * 0.05, 0, 0.7);

  c.drawImage(A.back, 0, 0, 960, 440);
  if (ph === 7 || win) glow(c, CX, 306, 380, PAL.goldL, 0.25 + 0.2 * beat);
  if (!lose) crowd(v, 338, ph === 4 ? 0 : beat, win ? 1 : heat, ph === 4 && t > 12 ? 1 : 0);
  yagura(v, beat, ph === 7 ? 1 : 0.6);
  c.drawImage(A.stage, 0, 360, 960, 180);
  lamps(v, s.lamps, ph === 4 && !s.lucky && t >= 12 ? t - 12 : 999);

  // 太鼓
  const q = [T - s.pt[0], T - s.pt[1]];
  let last = 99;
  for (const i of [0, 1]) if (s.pk[i] === 1 || s.pk[i] === 2) last = Math.min(last, q[i]);
  const echo = ph === 3 ? { m: s.song[n - 1], at: t } : ph === 4 ? { m: s.song[s.bad], at: t - REV } : null;
  if (echo && echo.at >= 0) {
    const i = Math.floor(echo.at / CELL);
    if (echo.m[i]) last = Math.min(last, echo.at - i * CELL);
  }
  const sq = last < 10 ? (1 - last / 10) * Math.cos(last * 0.9) : 0;
  shade(c, CX, FLOOR + 6, 140);
  const face: Face = win ? 'happy' : lose ? 'think' : echo && echo.at >= 0 && echo.at < FU ? 'sing' : ph === 4 && t < REV ? 'shock' : last < 6 ? 'shut' : ph === 2 ? 'happy' : ph === 1 && !adding ? 'think' : 'normal';
  drum(v, ph >= 5 ? 0 : ph === 4 || ph === 3 ? (o ? 1 : -1) : w ? 1 : -1, sq, face);
  for (const i of [0, 1]) {
    if (s.pk[i] > 2 || q[i] > 12) continue;
    const z = q[i] / 12;
    const d = i ? -1 : 1;
    c.strokeStyle = fade(NC[s.pk[i]], 1 - z);
    c.lineWidth = 8 * (1 - z) + 1;
    c.beginPath();
    c.arc(CX - d * (s.pk[i] === 2 ? 96 : 44), CY + (s.pk[i] === 2 ? -50 : 12), 16 + z * 60, 0, 7);
    c.stroke();
  }

  // 2人
  const swap = ph === 4 ? smooth(clamp((t - 20) / 14, 0, 1)) : 0;
  for (const i of [0, 1] as const) {
    const d = i ? -1 : 1;
    const mine = ph === 7 || (ph === 1 && i === w) || (ph === 0 && i === w);
    const recent = q[i] < 12;
    const yo = s.pk[i] === 3 && q[i] < 22;
    let x = HX[i];
    let y = FLOOR;
    let mood: 'normal' | 'happy' | 'angry' | 'scared' | 'smug' | 'dizzy' = 'normal';
    let does: 'idle' | 'cheer' | 'brace' | 'sad' | 'panic' = 'idle';
    let ang = 0;
    let squash = 0;
    let cheer = 0;
    if (ph <= 1) mood = i === w ? (adding || !n ? 'happy' : n - s.fold > 4 ? 'scared' : 'normal') : ph === 1 && !adding ? 'normal' : 'smug';
    if (ph === 2 || ph === 3) mood = i === w ? 'smug' : 'normal';
    if (ph === 4) {
      if (i === w) { mood = 'dizzy'; does = t > 12 ? 'sad' : 'idle'; x -= d * 22 * swap; }
      else { mood = t > 12 ? 'angry' : 'normal'; x += d * 20 * swap; ang = d * 0.08 * swap; }
    }
    if (ph === 7) mood = s.chain > 5 ? 'happy' : 'normal';
    if (win) { mood = 'happy'; cheer = smooth(clamp((t - 40) / 6, 0, 1)); y -= Math.abs(Math.sin(t * 0.22 + i)) * 26; }
    if (lose) does = 'sad';
    if (mine && recent) { squash = -0.3 * (1 - q[i] / 12); ang += d * 0.1 * (1 - q[i] / 12); }
    if (yo) { cheer = Math.sin(clamp(q[i] / 22, 0, 1) * Math.PI); y -= cheer * 54; squash = 0.3; mood = 'happy'; }
    if (ph === 7 && !recent) y -= beat * 6;
    shade(c, x, FLOOR + 3, 62);
    hero(v, i, x, y, { scale: HS, act: does, angle: ang, mood, squash, t: v.time % 3, look: [0.9, ph === 1 && i === w && !adding && !recent ? -0.8 : 0.1] });
    const listen = i !== w && !yo && (ph === 2 || ph === 3 || (ph === 4 && t > REV - 6));
    if (listen) ear(v, i, x, y, 0.92 + 0.08 * Math.sin(v.time * 5) + (ph !== 2 ? 0.3 * Math.max(0, 1 - last / 10) : 0));
    // 考えている汗と「?」
    if (ph === 1 && i === w && !adding && n - s.fold > 2 && q[i] > 24 && u > 24) text(c, '?', x - d * 58, y - 128 + beat * 4, { size: 34, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: DARK[i], strokeW: 6 });
    // ばちを構えているのは、打つ番の人だけ
    if (!listen && !(ph === 4 && i === w) && !lose && !(ph <= 1 && i !== w && !recent && !yo)) for (const g of [1, 0]) {
      const on = recent && s.pk[i] <= 2 && (Math.floor(s.pt[i] / CELL) & 1) === g ? 1 - smooth(clamp((q[i] - 3) / 8, 0, 1)) : 0;
      stick(v, i, x, y, g, on, s.pk[i], cheer);
    }
  }

  shelf(v, s, T);
  for (const i of [0, 1] as const) if (s.pk[i] === 3 && q[i] < 24) bubble(c, HX[i] - (i ? -1 : 1) * 92, 306 - Math.sin(clamp(q[i] / 22, 0, 1) * Math.PI) * 30, 'ヨッ!', { who: i });
  if (ph === 4 && t > 40 && s.lamps) bubble(c, HX[o] - (o ? -1 : 1) * 60, 322, s.st.miss[w] > 1 ? 'またかよ、代われ!' : 'おまえ、代われ!', { who: o, size: 20, k: smooth(clamp((t - 40) / 8, 0, 1)) });

  // 言葉
  const say = (i: 0 | 1, m: string, hot = true) => cue(v, i, m, HX[i], 508, '', hot);
  if (ph === 0) {
    say(w, !n ? 'すきに打て!' : s.relay ? 'ここから打て!' : 'はじめから打て!');
    say(o, !n ? 'よく聞け' : s.relay ? '…たのんだ' : 'わすれたら教えろ', false);
  }
  if (ph === 1) {
    say(w, adding ? (n ? '新しく1つ足せ!' : 'すきに打て!') : idx === n - 1 && u % FU > 30 && n < MAXN ? 'つぎ、1つ足せ!' : `${num(idx + 1)}つめ!`);
    say(o, adding ? 'よく聞け' : '声で教えろ!', !adding);
  }
  if (ph === 2 || ph === 3) say(o, ph === 3 && t > 32 && n < MAXN ? 'つぎ、打て!' : 'これも覚えろ!');
  if (ph === 4 && t > 12) { say(w, '忘れた……', false); say(o, s.lamps ? 'つぎ、打て!' : 'あーあ……', !!s.lamps); }
  if (ph === 7) { say(0, 'そろえろ!'); say(1, 'そろえろ!'); }
  // 真ん中の下。打っている間はキー、そのほかは節の名前
  if (ph <= 1 && (n < 3 || (n >= YO_AT && n < YO_AT + 2))) {
    const m = n >= YO_AT ? 3 : 2;
    for (let k = 1; k <= m; k++) {
      const x = CX - (m - 1) * 48 + (k - 1) * 96;
      keycap(c, keyOf('ABC'[k - 1], w), x - 2, 506, { size: 25, align: 'right' });
      mark(c, x + 18, 505, 16 * (k === 3 ? 1 + 0.08 * Math.sin(v.time * 12) : 1), k);
    }
    if (m === 3) text(c, 'ヨッ!も使えます', CX, 474, { size: 17, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 5 });
  }
  if (ph === 2 || ph === 3)
    plaque(c, nameOf(s.song[n - 1]), 500, ph === 2 ? 1 + 0.5 * Math.max(0, 1 - t / 9) : 1, COL[s.by[n - 1]], s.why === 1 ? 'だまっていたので、囃子方が作りました' : s.why === 2 ? 'さみしいので、囃子方が1つおまけ' : s.why === 3 ? '同じ節があるので、囃子方がひとひねり' : '');
  if (ph === 4 && t >= 12) plaque(c, nameOf(s.song[s.bad]), 500, 1, COL[s.by[s.bad]], s.lucky ? 'いまのは練習。提灯はそのまま' : s.by[s.bad] === w ? '自分で作った節なのに!' : `${num(s.bad + 1)}つめは、これ`);
  if (ph === 5) banner(v, '幕の内!', T - s.t0 - 20, FOLD - 24, { sub: '頭の4つは包んだ。もう打たなくていい', color: PAL.leaf, y: 300 });
  if (ph === 6) banner(v, '通し!', T - s.t0, SONG_IN, { sub: '2人の曲。いっしょに、頭から打つ!', color: PAL.gold, y: 310 });
  if (ph === 7) {
    const i = Math.floor((u + 6) / FU);
    if (i < n * s.loops) plaque(c, nameOf(s.song[i % n]), 502, 1 + 0.08 * Math.max(0, 1 - ((u + 6) % FU) / 8), PAL.purple, `${Math.floor(i / n) + 1}周目 / ${s.loops}`);
  }
  if (ph === 7 && s.chain > 2) text(c, `${s.chain}連そろい`, 836, 40, { size: 25, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.michiX, strokeW: 6 });
  if (ph === 8) finale(v, s, t);
  hudScore(v, s.score, MEDAL, { unit: '点' });
  warm(c, '幕内包頭通曲周目忘連棒花満開閉店囃子方新十一二');
  c.save();
  c.scale(2, 2);
  v.parts.draw(c, 'back');
  v.parts.draw(c, 'front');
  c.restore();
  drawPops(v);
}

/** おしまい。つないだ節に花が咲く / しおれる */
function finale(v: View, s: S, t: number): void {
  const c = v.c;
  const k = t - 40;
  if (k < 0) return;
  const z = Math.max(0.02, back(clamp(k / 12, 0, 1)));
  c.save();
  c.translate(CX, 502);
  c.scale(z, z);
  const m = s.medal;
  if (m) for (const q of [-1, 1]) for (let i = 0; i < m; i++) plum(c, q * (196 + i * 30), 4 - i * 7, 19, [PAL.pink, PAL.paperL, PAL.goldL][i], v.time * q);
  text(c, m ? `${num(s.song.length)}節、${['', 'つぼみがほころぶ', '花ざかり', '満開!!'][m]}` : 'もう、なんにも覚えてない', 0, 0, { size: m === 3 ? 42 : 36, font: 'head', align: 'center', base: 'middle', color: m ? PAL.goldL : PAL.paperL, stroke: m ? PAL.michiX : PAL.ink, strokeW: 10, max: 380 });
  c.restore();
}

/** 一覧の札: 頭の中で巻物が開いて、花が咲いている娘太鼓 */
export function icon(c: CanvasRenderingContext2D, r: number, t: number): void {
  c.save();
  c.scale(r / 50, r / 50);
  const hit = Math.max(0, 1 - ((t * 2) % 1) * 3);
  c.save();
  c.translate(0, 13);
  c.scale(1 + hit * 0.06, 1 - hit * 0.05);
  cut(c, (p) => p.arc(0, 0, 28, 0, 7), PAL.indigo, { edge: 3, dark: PAL.indigoD, light: PAL.indigoL, k: 5, kl: 2 });
  cut(c, (p) => p.arc(0, 0, 21, 0, 7), PAL.paperL, { edge: 0, dark: PAL.paper, k: 4 });
  c.strokeStyle = c.fillStyle = PAL.ink;
  c.lineCap = 'round';
  c.beginPath();
  c.ellipse(-8, -4, 2.8, 4, 0, 0, 7);
  c.ellipse(8, -4, 2.8, 4, 0, 0, 7);
  c.fill();
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-4, 6); c.quadraticCurveTo(0, 3, 4, 6);
  c.stroke();
  plum(c, -14, 4, 4, PAL.pink);
  plum(c, 14, 4, 4, PAL.pink);
  c.restore();
  // 頭の上の巻物と「?」
  c.fillStyle = PAL.paperL;
  c.fillRect(-29, -36, 58, 19);
  c.fillStyle = PAL.gold;
  c.fillRect(-29, -36, 58, 2.5);
  c.fillRect(-29, -19.5, 58, 2.5);
  const on = Math.floor(t * 2) % 4;
  for (let i = 0; i < 3; i++) {
    c.fillStyle = [PAL.red, PAL.red, PAL.indigoL][i];
    c.beginPath();
    if (i < 2) c.arc(-19 + i * 13, -26.5, i === on ? 6 : 5, 0, 7);
    else c.roundRect(2.5, -31, 9.5, 9.5, 2);
    c.fill();
  }
  text(c, '?', 20, -26, { size: 17, font: 'head', align: 'center', base: 'middle', color: PAL.umeD });
  for (const q of [-1, 1]) cut(c, (p) => p.roundRect(q * 31 - 3, -40, 6, 27, 2.5), PAL.purple, { edge: 1.8, dark: PAL.purpleD, k: 2 });
  c.restore();
}

// ───────── 音 ─────────
/** 通しの笛。1拍1音。4拍で1区切り */
const TUNE = [4, 2, 1, 2, 4, 5, 4, 2, 5, 7, 5, 4, 2, 4, 2, 1, 4, 5, 7, 9, 7, 5, 4, 5];
registerSfx('ob_haku', (k) => { k.wood({ kind: 'moku', vol: 0.5 }); k.taiko({ kind: 'shime_soft', vol: 0.32 }); }, { vary: 0 });
registerSfx('ob_haku1', (k) => { k.taiko({ kind: 'oo_soft', vol: 0.5 }); k.wood({ kind: 'moku', vol: 0.55, rate: 0.75 }); }, { vary: 0 });
registerSfx('ob_te', (k) => { k.wood({ kind: 'clap', vol: 0.7 }); k.bell({ kind: 'chan', vol: 0.3 }); }, { vary: 0 });
/** 節が開いて、花が咲く。節が進むほど高くなる */
for (let i = 0; i < 12; i++)
  registerSfx('ob_hana' + i, (k) => {
    k.noise({ kind: 'bp', f: [[0, 1400], [0.09, 3600]], q: 1.2, dur: 0.1, vol: 0.45 });
    k.mallet({ kind: 'tekkin', f: k.deg(i + 3), vol: 0.75 });
    k.mallet({ kind: 'tekkin', f: k.deg(i + 5), vol: 0.6, at: 0.06 });
    k.bell({ kind: 'suzu', vol: 0.22, at: 0.05 });
  }, { vary: 0, pri: 2 });
/** 巻物が巻かれる */
registerSfx('ob_maku', (k) => {
  for (let i = 0; i < 5; i++) k.noise({ kind: 'bp', f: 2600 - i * 260, q: 1.6, dur: 0.045, vol: 0.42, at: i * 0.036 });
  k.wood({ kind: 'knock', vol: 0.5, at: 0.2, rate: 1.4 });
});
/** 提灯が消える。火がしぼんで、笛が下がる */
registerSfx('ob_kie', (k) => {
  k.noise({ kind: 'hp', f: [[0, 5200], [0.4, 1500]], dur: 0.42, vol: 0.9 });
  k.flute({ f: k.deg(2), dur: 0.7, to: k.deg(-3), vol: 0.7, vib: 1.2, at: 0.05 });
  k.taiko({ kind: 'oo_soft', vol: 0.9, rate: 0.8 });
}, { pri: 3, vary: 0 });
/** 名前がつく。拍子木 */
registerSfx('ob_na', (k) => { k.wood({ kind: 'hyoshi', vol: 0.8 }); k.pluck({ kind: 'syami', f: k.deg(4), vol: 0.6 }); k.pluck({ kind: 'syami', f: k.deg(7), vol: 0.6, at: 0.07 }); }, { vary: 0, pri: 2 });
registerSfx('ob_tsutsumu', (k) => { k.noise({ kind: 'lp', f: [[0, 500], [0.12, 1500], [0.3, 400]], dur: 0.32, vol: 1 }); k.taiko({ kind: 'pon', vol: 0.8, at: 0.3 }); k.bell({ kind: 'rin', vol: 0.5, at: 0.36 }); }, { pri: 2 });
for (let i = 0; i < TUNE.length; i++) {
  registerSfx('ob_fue' + i, (k) => k.flute({ f: k.deg(TUNE[i]), dur: i % 4 === 3 ? 0.55 : 0.42, vol: 0.7, vib: 0.6, grace: k.deg(TUNE[i] + 1) }), { vary: 0, pri: 2 });
  registerSfx('ob_syami' + i, (k) => { k.pluck({ kind: 'syami', f: k.deg(TUNE[i] - 5), vol: 0.6 }); k.pluck({ kind: 'syami', f: k.deg(TUNE[i] - 3), vol: 0.45, at: 0.25 }); }, { vary: 0, pri: 1 });
}

/** 花びら。打っている巻物を隠さないよう、少しだけ・小さく・外へ */
registerPart('ob_petal', (k, x, y, a = 4) => {
  for (let i = 0; i < a; i++) {
    const p = k.draw((c, q) => {
      const z = q.a * Math.min(1, (q.life - q.t) * 5);
      c.rotate(q.b + q.t * 3);
      c.fillStyle = PAL.pink;
      c.beginPath(); c.ellipse(0, 0, z, z * 0.6, 0, 0, 7); c.fill();
    }, x, y, k.r(0.6, 1));
    k.shoot(p, k.r(-2.7, -0.45), k.r(30, 70));
    p.g = 110;
    p.a = k.r(1.9, 2.8);
    p.b = k.r(0, 6);
  }
});

export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const em = (n: string, px: number, py: number, p?: number, q?: number) => v.parts.emit(n, px / 2, py / 2, p, q);
  const from = (i: number) => (i ? 640 : 320);
  const sound = (kind: number, i: number, vol = 1) => {
    if (kind === 1) snd('drum_don', from(i), { vol, rate: i ? 0.94 : 1.03 });
    else if (kind === 2) snd('drum_ka', from(i), { vol, rate: i ? 0.94 : 1.05 });
    else snd('ta_yo' + i, from(i), { vol: vol * 0.9 });
  };
  switch (name) {
    case 'ob_beat':
      snd(a === 0 ? 'ob_haku1' : 'ob_haku', CX, { vol: b === 3 || b === 4 ? 0.5 : 0.85 });
      if (b >= 12 && a) snd('ob_te', CX, { vol: 0.7 });
      break;
    case 'ob_turn': snd(b ? 'ui_move' : 'ob_maku', CX, { vol: 0.8 }); break;
    case 'ob_hit': sound(a, b); break;
    case 'ob_put': if (a === 1) v.shake(1.5); break;
    case 'ob_mark':
      if (a > 2) { snd('squash', from(b), { vol: 0.6 }); pop(v, 'あれ?', HX[b] - (b ? -1 : 1) * 70, 316, { size: 25, edge: DARK[b], life: 0.6 }); }
      break;
    case 'ob_echo': sound(a, 0, 1); break;
    case 'ob_ok': snd('ob_hana' + clamp(a, 0, 11), slotX(x)); em('ob_petal', slotX(x) + 84, slotY(x) - 22, 4); break;
    case 'ob_new': snd('ui_move', from(a), { vol: 0.7 }); break;
    case 'ob_name': snd('ob_na', CX); if (b) snd('voice_wow0', CX, { vol: 0.35 }); break;
    case 'ob_miss': snd('ui_error', from(b), { vol: 0.7 }); break;
    case 'ob_out': snd('ob_kie', CX); snd('voice_sorry' + b, from(b), { vol: 0.8 }); snd('voice_hey' + (1 - b), from(1 - b), { vol: 0.6 }); v.shake(4); break;
    case 'ob_free': snd('voice_sorry' + a, from(a), { vol: 0.6 }); snd('voice_hey' + (1 - a), from(1 - a), { vol: 0.5 }); break;
    case 'ob_fold': snd('ob_tsutsumu', CX); snd('mo_hai', CX, { vol: 0.7 }); break;
    case 'ob_song': snd('drum_roll', CX, { vol: 0.8 }); snd('mo_hai', CX); break;
    case 'ob_fue':
      if (b >= 1) snd('ob_fue' + (a % TUNE.length), CX, { vol: 0.75 });
      else snd('ob_syami' + (a % TUNE.length), CX, { vol: 0.8 });
      if (b >= 2) snd('ob_syami' + (a % TUNE.length), CX, { vol: 0.6 });
      break;
    case 'ob_sync': 
      // 花びらは太鼓の両わきから。10連ごとに多めに
      em('ob_petal', CX - 118, CY - 40, a % 10 ? 1 : 7);
      em('ob_petal', CX + 118, CY - 40, a % 10 ? 1 : 7);
      if (a % 10 === 0) snd('mo_hai', CX, { vol: 0.8 });
      break;
    case 'ob_yo': snd('ta_yo' + a, from(a), { vol: 0.8 }); if (b) pop(v, `ヨッ!は、五つめから`, HX[a], 262, { size: 22, life: 0.9 }); break;
    case 'ob_idle': snd('step', from(a), { vol: 0.8 }); break;
    case 'ob_over': snd('drum_roll', CX, { vol: 0.8 }); break;
    case 'ob_end':
      if (a) { snd('fanfare', CX, { vol: 0.6 }); snd('mo_hai', CX); snd('voice_yay0', from(0)); snd('voice_yay1', from(1)); em('confetti', 220, 180); em('confetti', 740, 180); v.shake(4); }
      else { snd('voice_sorry0', from(0)); snd('voice_sorry1', from(1)); snd('wind', CX, { vol: 0.6 }); em('leaf', 320, 260); em('leaf', 640, 240); }
      break;
  }
}
