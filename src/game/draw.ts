// 場面ごとの描画と、上に重なるもの(せーの!・一時停止・のれん)
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { clamp, lerp, smooth } from '../core/dmath.ts';
import { drawFace, drawHero } from '../art/hero.ts';
import { HATS } from '../art/hats.ts';
import { drawMusubi } from '../art/musubi.ts';
import { PAL, fade, pattern } from '../art/ink.ts';
import { callout, hint, keycap, medal, panel, paragraph, plate, text, vtext, wipe } from '../art/ui.ts';
import { PlatView } from '../plat/view.ts';
import { getLevel } from '../plat/level.ts';
import { MINIS, miniOf } from '../mini/index.ts';
import { CALL_BEAT, RESULT_ITEMS, WIPE_END, WIPE_MID, pauseItems } from './director.ts';
import { CHAPTERS, chapterDone, chapterOf, chapterOpen, guTotal, stageOpen, stagesOf } from './chapters.ts';
import { gateAt, hatNeed, hatOpen } from './hub.ts';
import { COUNT_BEAT } from './minirun.ts';
import { heroName } from './world.ts';
import type { HubScene, Menu, MiniScene, ResultScene, StageScene, TalkScene, World } from './world.ts';

type C2D = CanvasRenderingContext2D;
/** 画面に出すキーの名前(キーボードとパッドで変わる) */
export const labels = { A: 'Space', B: 'X', C: 'C', UP: '↑', START: 'Esc', CALL: 'Q' };
export function useLabels(kind: 'key' | 'pad'): void {
  const p = kind === 'pad';
  labels.A = p ? 'Ⓐ' : 'Space';
  labels.B = p ? 'Ⓧ' : 'X';
  labels.C = p ? 'Ⓨ' : 'C';
  labels.START = p ? 'START' : 'Esc';
  labels.CALL = p ? 'LB' : 'Q';
}
const keyOf = (s: string): string => (s === 'A' || s === 'B' || s === 'C' ? labels[s] : s);

export const fmtTime = (f: number): string => {
  const s = f / 60;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
};

export class GameView {
  plat = new PlatView();
  private n = -1;

  draw(v: View, w: World, prev: World): void {
    if (w.n !== this.n) {
      this.n = w.n;
      this.plat = new PlatView();
      v.parts.clear();
    }
    v.names = [heroName(w, 0), heroName(w, 1)];
    v.looks = [w.who[w.swap].look, w.who[(1 - w.swap) as 0 | 1].look];
    const p = prev.n === w.n ? prev : w;
    const s = w.scene;
    const c = v.c;
    switch (s.t) {
      case 'hub': this.hub(v, w, s, p.scene as HubScene); break;
      case 'stage': this.stage(v, s, p.scene as StageScene); break;
      case 'talk': talk(v, s); break;
      case 'mini': mini(v, w, s, p.scene as MiniScene); break;
      case 'result': result(v, w, s); break;
      case 'ending': backdrop(c, v.time); text(c, 'おしまい', VIEW_W / 2, VIEW_H / 2, { size: 54, font: 'head', align: 'center', base: 'middle', color: PAL.ink }); break;
      default: break;
    }
    if (w.pause) pause(v, w);
    if (w.call) {
      const t = w.call.t;
      const b = Math.min(3, Math.floor(t / CALL_BEAT));
      callout(c, 3 - b, b < 3 ? (t % CALL_BEAT) / CALL_BEAT : (t - CALL_BEAT * 3) / 44);
    }
    if (w.wipe) {
      const k = w.wipe.k + v.a;
      wipe(c, k <= WIPE_MID ? k / WIPE_MID : 1 + (k - WIPE_MID) / (WIPE_END - WIPE_MID));
    }
  }

  private hub(v: View, w: World, s: HubScene, p: HubScene): void {
    this.plat.draw(v, s.s, p.s);
    const c = v.c;
    const lv = getLevel(s.s.id);
    const cam = this.plat.cam;
    // 入口の名前
    for (const e of s.s.e) {
      if (e.t !== 'gate') continue;
      const d = lv.ents[e.d];
      const x = (e.x + e.w / 2 - cam.x) * cam.z + VIEW_W / 2;
      const y = (e.y - cam.y) * cam.z + VIEW_H / 2 - 12;
      if (x < -100 || x > VIEW_W + 100) continue;
      let name = '';
      let sub = '';
      let open = true;
      if (d.to === 'chapter') {
        const ch = chapterOf(d.ch);
        open = chapterOpen(w.prog, d.ch);
        name = open ? ch.name : '???';
        sub = chapterDone(w.prog, d.ch) ? '済' : '';
      } else name = { fair: '縁日', tower: '無限塔', closet: '着替え', board: '記録' }[d.to as string] ?? '';
      text(c, name, x, y, { size: 17, align: 'center', base: 'bottom', color: open ? PAL.paperL : fade(PAL.paperL, 0.6), stroke: PAL.ink, strokeW: 3 });
      if (sub) text(c, sub, x + 44, y - 14, { size: 13, align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 3 });
    }
    if (!s.menu) {
      const g = gateAt(s);
      if (g && !w.wipe) {
        const wait = g.in === 1 ? v.names[1] : v.names[0];
        panel(c, VIEW_W / 2 - 170, VIEW_H - 74, 340, 46, { kind: 'paper', r: 14 });
        if (g.both) {
          keycap(c, '↑', VIEW_W / 2 - 60, VIEW_H - 51, { align: 'center', hot: true });
          text(c, '入る', VIEW_W / 2 - 34, VIEW_H - 51, { size: 19, base: 'middle', color: PAL.ink });
        } else text(c, `${wait}を待っている`, VIEW_W / 2, VIEW_H - 51, { size: 18, align: 'center', base: 'middle', color: PAL.ink, max: 310 });
      }
      return;
    }
    c.fillStyle = fade(PAL.ink, 0.45);
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    if (s.menu.kind === 'chapter') chapterMenu(v, w, s.menu);
    else if (s.menu.kind === 'fair') fairMenu(v, w, s.menu);
    else if (s.menu.kind === 'closet') closet(v, w, s.menu);
    else if (s.menu.kind === 'board') board(v, w, s.menu);
    else {
      panel(c, 280, 180, 400, 180, { kind: 'paper', r: 18 });
      text(c, '準備中', VIEW_W / 2, 270, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    }
  }

  private stage(v: View, s: StageScene, p: StageScene): void {
    this.plat.draw(v, s.s, p.s);
    const c = v.c;
    const d = getLevel(s.id).def;
    // 題の札
    if (s.k < 170) {
      const k = smooth(clamp((s.k + v.a - 26) / 18, 0, 1)) * (1 - smooth(clamp((s.k + v.a - 140) / 24, 0, 1)));
      if (k > 0) {
        const x = VIEW_W / 2;
        const y = 150 - (1 - k) * 30;
        c.globalAlpha = k;
        panel(c, x - 210, y - 46, 420, 92, { kind: 'wood', r: 14 });
        text(c, `${chapterOf(d.ch).name}  ${d.id}`, x, y - 20, { size: 15, align: 'center', base: 'middle', color: fade(PAL.paperL, 0.85) });
        text(c, d.name, x, y + 14, { size: 32, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, max: 380 });
        c.globalAlpha = 1;
      }
    }
    if (s.end) {
      const k = clamp((s.end + v.a) / 14, 0, 1);
      const q = 1 + (1 - k) * 0.8;
      c.save();
      c.translate(VIEW_W / 2, 200);
      c.scale(q, q);
      c.globalAlpha = k;
      text(c, 'そろった!', 0, 0, { size: 72, font: 'head', align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 8 });
      c.restore();
    }
  }
}

/** 会話や結果の後ろに敷く、和柄の紙 */
export function backdrop(c: C2D, time: number, col: string = PAL.paper, line: string = PAL.paperX): void {
  c.fillStyle = col;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.save();
  c.globalAlpha = 0.35;
  const m = (time * 6) % 120;
  c.translate(-m, 0);
  c.fillStyle = pattern(c, 'asanoha', line, 1.4);
  c.fillRect(0, 0, VIEW_W + 120, VIEW_H);
  c.restore();
}

function talk(v: View, s: TalkScene): void {
  const c = v.c;
  backdrop(c, v.time, '#2a2440', '#3b3358');
  const line = s.lines[s.i] ?? '';
  const chars = [...line];
  const n = Math.min(chars.length, Math.floor((s.k + v.a) / 2));
  const talking = n < chars.length;
  drawMusubi(c, { x: VIEW_W / 2, y: 330, size: 250, t: v.time, mood: /!/.test(line) ? 'angry' : 'normal', talk: talking ? 0.5 + 0.5 * Math.sin(s.k * 0.9) : 0, look: [0, 0.6] });
  drawHero(c, { who: 0, x: 170, y: 372, face: 1, scale: 2.4, act: 'sit', t: v.time, vx: 0, vy: 0, mood: 'scared', outfit: v.looks[0] });
  drawHero(c, { who: 1, x: 790, y: 372, face: -1, scale: 2.4, act: 'sit', t: v.time + 0.4, vx: 0, vy: 0, mood: 'sleepy', outfit: v.looks[1] });
  panel(c, 110, 392, 740, 118, { kind: 'paper', r: 18 });
  panel(c, 136, 376, 150, 32, { kind: 'dark', r: 10 });
  text(c, 'ムスビさま', 211, 392, { size: 17, align: 'center', base: 'middle', color: PAL.paperL });
  paragraph(c, chars.slice(0, n).join(''), 150, 424, 660, { size: 23, color: PAL.ink, lead: 1.45 });
  if (!talking) keycap(c, labels.A, 824, 486, { align: 'right', size: 22, press: Math.sin(v.time * 6) > 0 ? 1 : 0 });
}

function ready(v: View, m: { ready: [number, number] }, x: number, y: number, word = 'いいよ!'): void {
  const c = v.c;
  for (const i of [0, 1] as const) {
    const X = x + (i ? 90 : -90);
    drawFace(c, i, X - 40, y, 15, m.ready[i] ? 'happy' : 'normal');
    text(c, m.ready[i] ? word : 'まだ', X - 18, y, { size: 16, base: 'middle', color: m.ready[i] ? (i ? PAL.zureD : PAL.michiD) : fade(PAL.ink, 0.5) });
  }
}

function chapterMenu(v: View, w: World, m: Menu): void {
  const c = v.c;
  const ch = chapterOf(m.ch);
  const st = stagesOf(m.ch);
  const k = smooth(clamp((m.k + v.a) / 10, 0, 1));
  c.save();
  c.translate(0, (1 - k) * 40);
  c.globalAlpha = k;
  panel(c, 90, 46, 780, 448, { kind: 'paper', r: 22 });
  panel(c, 118, 74, 150, 300, { kind: 'noren', r: 8, t: v.time });
  text(c, ch.kan, 193, 160, { size: 96, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
  vtext(c, ch.name, 193, 222, { size: 24, align: 'center', color: PAL.paperL });
  text(c, ch.sub, 300, 92, { size: 21, base: 'middle', color: PAL.ink, max: 540 });
  hint(c, ch.ability.map(([a, b]) => [keyOf(a), b] as const), 300, 124, { size: 22, color: PAL.ink });
  const rowH = Math.min(46, 270 / Math.max(1, st.length));
  st.forEach((d, i) => {
    const y = 172 + i * rowH;
    const open = stageOpen(w.prog, d);
    const r = w.prog.stages[d.id];
    const on = i === m.sel;
    if (on) panel(c, 292, y - rowH / 2 + 2, 550, rowH - 4, { kind: 'wood', r: 9 });
    const col = on ? PAL.paperL : open ? PAL.ink : fade(PAL.ink, 0.35);
    text(c, d.boss ? '大' : d.id, 326, y, { size: 16, align: 'center', base: 'middle', color: col });
    text(c, open ? d.name : '???', 356, y, { size: 20, base: 'middle', color: col, max: 230 });
    if (r) {
      medal(c, 612, y, 12, clamp(r.medal, 0, 3) as 0 | 1 | 2 | 3);
      text(c, r.time ? fmtTime(r.time) : '-', 700, y, { size: 16, align: 'right', base: 'middle', color: col });
      text(c, `道連れ ${r.deaths}`, 780, y, { size: 14, align: 'right', base: 'middle', color: col });
      const g = getLevel(d.id).guCount;
      let got = 0;
      for (let b = 0; b < g; b++) if (r.gu & (1 << b)) got++;
      if (g) text(c, `具${got}/${g}`, 832, y, { size: 13, align: 'right', base: 'middle', color: got === g ? PAL.gold : col });
    }
  });
  ready(v, m, VIEW_W / 2 + 60, 468);
  hint(c, [[labels.A, '決める'], [labels.B, '戻る']], 126, 420, { size: 20, color: PAL.ink });
  c.restore();
}

function fairMenu(v: View, w: World, m: Menu): void {
  const c = v.c;
  panel(c, 60, 34, 840, 472, { kind: 'paper', r: 22 });
  text(c, '縁日', VIEW_W / 2, 74, { size: 38, font: 'head', align: 'center', base: 'middle', color: PAL.michiD });
  MINIS.forEach((d, i) => {
    const x = 90 + (i % 4) * 198;
    const y = 112 + Math.floor(i / 4) * 142;
    const on = i === m.sel;
    panel(c, x, y, 186, 128, { kind: on ? 'wood' : 'paper', r: 12 });
    const col = on ? PAL.paperL : PAL.ink;
    text(c, d.name, x + 93, y + 34, { size: 24, font: 'head', align: 'center', base: 'middle', color: col, max: 170 });
    text(c, d.kind === 'coop' ? '協力' : '対決', x + 93, y + 62, { size: 14, align: 'center', base: 'middle', color: d.kind === 'coop' ? (on ? PAL.zureL : PAL.zureD) : on ? PAL.michiL : PAL.michiD });
    const r = w.prog.minis[d.id];
    if (r) {
      medal(c, x + 34, y + 100, 13, clamp(r.medal, 0, 3) as 0 | 1 | 2 | 3);
      text(c, d.kind === 'vs' ? `${r.wins[0]} 勝 ${r.wins[1]} 勝` : `${r.best}${d.unit}`, x + 58, y + 100, { size: 16, base: 'middle', color: col, max: 116 });
    }
  });
  if (!MINIS.length) text(c, '準備中', VIEW_W / 2, 280, { size: 28, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  ready(v, m, VIEW_W / 2 + 40, 484);
}

function closet(v: View, w: World, m: Menu): void {
  const c = v.c;
  panel(c, 120, 60, 720, 420, { kind: 'paper', r: 22 });
  text(c, '着替え', VIEW_W / 2, 98, { size: 34, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  for (const i of [0, 1] as const) {
    const x = i ? 640 : 320;
    const look = v.looks[i];
    drawHero(c, { who: i, x, y: 304, face: i ? -1 : 1, scale: 3.2, act: m.ready[i] ? 'cheer' : 'idle', t: v.time, vx: 0, vy: 0, mood: m.ready[i] ? 'happy' : 'normal', outfit: look });
    text(c, v.names[i], x, 136, { size: 20, align: 'center', base: 'middle', color: i ? PAL.zureD : PAL.michiD });
    const h = HATS.find((q) => q.id === look.hat) ?? HATS[0];
    text(c, h.name, x, 330, { size: 20, align: 'center', base: 'middle', color: PAL.ink });
    if (!m.ready[i]) {
      keycap(c, '←', x - 100, 330, { align: 'center', size: 24 });
      keycap(c, '→', x + 100, 330, { align: 'center', size: 24 });
    }
  }
  const next = HATS.find((h) => !hatOpen(w, h.id));
  text(c, next ? `おむすびの具 ${guTotal(w.prog)}個。あと${hatNeed(next.id) - guTotal(w.prog)}個で新しい衣装` : `おむすびの具 ${guTotal(w.prog)}個。衣装は全部そろった`, VIEW_W / 2, 378, { size: 16, align: 'center', base: 'middle', color: fade(PAL.ink, 0.75) });
  hint(c, [[labels.A, 'これにする'], [labels.C, '役を入れ替える']], VIEW_W / 2, 412, { size: 22, align: 'center', color: PAL.ink });
  ready(v, m, VIEW_W / 2 + 20, 450);
}

/** 記録の掲示板。通算で、どちらが何をどれだけやらかしたか */
function board(v: View, w: World, m: Menu): void {
  const c = v.c;
  const k = smooth(clamp((m.k + v.a) / 10, 0, 1));
  c.save();
  c.translate(0, (1 - k) * 40);
  c.globalAlpha = k;
  panel(c, 90, 34, 780, 472, { kind: 'paper', r: 22 });
  text(c, '2人の記録', VIEW_W / 2, 74, { size: 36, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  for (const i of [0, 1] as const) {
    const x = i ? 780 : 180;
    drawHero(c, { who: i, x, y: 244, face: i ? -1 : 1, scale: 2.5, act: 'idle', t: v.time, vx: 0, vy: 0, mood: 'normal', outfit: v.looks[i] });
    text(c, v.names[i], x, 266, { size: 18, align: 'center', base: 'middle', color: i ? PAL.zureD : PAL.michiD, max: 150 });
  }
  const t = w.prog.tot;
  const rows: [string, [number, number], string][] = [
    ['相方を道連れにした', t.blame ?? [0, 0], '回'],
    ['相方を突き落とした', t.shove ?? [0, 0], '回'],
    ['相方の頭を踏んだ', t.heads ?? [0, 0], '回'],
    ['跳んだ', t.jumps ?? [0, 0], '回'],
    ['具を拾った', t.gu ?? [0, 0], '個'],
  ];
  rows.forEach(([name, n, unit], i) => {
    const y = 124 + i * 48;
    text(c, name, VIEW_W / 2, y, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.72) });
    const all = n[0] + n[1];
    const g = lerp(0.5, all ? n[0] / all : 0.5, smooth(clamp((m.k + v.a - 8 - i * 4) / 26, 0, 1)));
    c.fillStyle = PAL.ink;
    c.fillRect(286, y + 10, 388, 22);
    c.fillStyle = PAL.michi;
    c.fillRect(288, y + 12, 384 * g, 18);
    c.fillStyle = PAL.zure;
    c.fillRect(288 + 384 * g, y + 12, 384 * (1 - g), 18);
    text(c, `${n[0]}${unit}`, 296, y + 21.5, { size: 15, base: 'middle', color: PAL.paperL, stroke: PAL.michiX, strokeW: 3 });
    text(c, `${n[1]}${unit}`, 664, y + 21.5, { size: 15, align: 'right', base: 'middle', color: PAL.paperL, stroke: PAL.zureX, strokeW: 3 });
  });
  // 旅の進み具合
  const recs = Object.values(w.prog.stages);
  const total = CHAPTERS.reduce((a, q) => a + stagesOf(q.ch).length, 0);
  const x0 = 214;
  text(c, 'ステージ', x0, 392, { size: 14, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
  text(c, `${recs.filter((r) => r.n > 0).length} / ${total}`, x0, 418, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  ([3, 2, 1] as const).forEach((q, i) => {
    medal(c, 348 + i * 88, 402, 15, q);
    text(c, String(recs.filter((r) => r.medal === q).length), 372 + i * 88, 408, { size: 23, font: 'head', base: 'middle', color: PAL.ink });
  });
  text(c, '集めた具', 640, 392, { size: 14, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
  text(c, String(guTotal(w.prog)), 640, 418, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  text(c, '無限塔', 758, 392, { size: 14, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
  text(c, w.prog.tower ? `${w.prog.tower}階` : '-', 758, 418, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  hint(c, [[labels.B, '戻る']], VIEW_W / 2, 468, { size: 22, align: 'center', color: PAL.ink });
  c.restore();
}

function mini(v: View, w: World, s: MiniScene, p: MiniScene): void {
  const c = v.c;
  const d = miniOf(s.id);
  if (!d) return;
  if (s.phase === 'how') {
    backdrop(c, v.time);
    panel(c, 130, 50, 700, 440, { kind: 'paper', r: 22 });
    text(c, d.kind === 'coop' ? '協力' : '対決', VIEW_W / 2, 84, { size: 17, align: 'center', base: 'middle', color: d.kind === 'coop' ? PAL.zureD : PAL.michiD });
    text(c, d.name, VIEW_W / 2, 126, { size: 46, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 620 });
    d.how.forEach((h, i) => text(c, h, VIEW_W / 2, 194 + i * 38, { size: 21, align: 'center', base: 'middle', color: PAL.ink, max: 640 }));
    hint(c, d.keys.map(([a, b]) => [keyOf(a), b] as const), VIEW_W / 2, 366, { size: 26, align: 'center', color: PAL.ink });
    const r = w.prog.minis[s.id];
    if (r) text(c, d.kind === 'vs' ? `通算 ${v.names[0]} ${r.wins[0]}勝 / ${v.names[1]} ${r.wins[1]}勝` : `最高 ${r.best}${d.unit}`, VIEW_W / 2, 408, { size: 16, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
    ready(v, s, VIEW_W / 2 + 20, 456);
    return;
  }
  d.mode.draw(v, s.m, p.m && p.phase !== 'how' ? p.m : s.m);
  if (s.phase === 'count') {
    const n = 3 - Math.floor(s.k / COUNT_BEAT);
    const k = (s.k % COUNT_BEAT) / COUNT_BEAT;
    const z = 1 + Math.max(0, 0.35 - k) * 1.6;
    c.save();
    c.translate(VIEW_W / 2, VIEW_H / 2);
    c.scale(z, z);
    text(c, String(n), 0, 0, { size: 130, font: 'head', align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 10, alpha: clamp(1.4 - k, 0, 1) });
    c.restore();
  } else if (s.phase === 'play' && s.k < 40) text(c, 'はじめ!', VIEW_W / 2, VIEW_H / 2, { size: 84, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.michiD, strokeW: 9, alpha: clamp((40 - s.k) / 16, 0, 1) });
  else if (s.phase === 'end') text(c, 'そこまで!', VIEW_W / 2, VIEW_H / 2, { size: 84, font: 'head', align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 9, alpha: clamp(s.k / 8, 0, 1) });
}

/** 結果発表。左右に2人、まん中に記録。賞は本人の上に1枚ずつ貼られていく */
function result(v: View, w: World, s: ResultScene): void {
  const c = v.c;
  backdrop(c, v.time);
  const k = s.k + v.a;
  const d = s.kind === 'stage' ? getLevel(s.id).def : null;
  const title = d ? d.name : s.kind === 'mini' ? miniOf(s.id)?.name ?? '' : '無限塔';
  const lose = s.kind === 'mini' && s.winner >= 0 ? 1 - s.winner : -1;
  // 2人
  for (const i of [0, 1] as const) {
    const x = i ? 806 : 154;
    drawHero(c, { who: i, x, y: 426, face: i ? -1 : 1, scale: 3.3, act: lose === i ? 'sad' : 'cheer', t: v.time + i * 0.3, vx: 0, vy: 0, mood: lose === i ? 'dizzy' : 'happy', outfit: v.looks[i] });
    text(c, v.names[i], x, 446, { size: 19, align: 'center', base: 'middle', color: i ? PAL.zureD : PAL.michiD });
  }
  // まん中の札
  panel(c, 300, 22, 360, s.kind === 'stage' ? 330 : 250, { kind: 'paper', r: 20 });
  text(c, title, VIEW_W / 2, 58, { size: 29, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 330 });
  if (s.kind === 'stage') {
    if (k > 70) medal(c, VIEW_W / 2, 128, 40 * (1 + Math.max(0, 0.7 - (k - 70) / 12)), clamp(s.medal, 0, 3) as 0 | 1 | 2 | 3);
    const rows: [string, string][] = [['時間', fmtTime(s.time)], ['道連れ', `${s.deaths}回`]];
    if (s.guMax) {
      let g = 0;
      for (let b = 0; b < s.guMax; b++) if (s.gu & (1 << b)) g++;
      rows.push(['具', `${g} / ${s.guMax}`]);
    }
    rows.forEach(([a, b], i) => {
      const y = 196 + i * 30;
      text(c, a, 390, y, { size: 17, align: 'right', base: 'middle', color: fade(PAL.ink, 0.62) });
      text(c, b, 412, y, { size: 22, base: 'middle', color: PAL.ink });
      if (i === 0 && s.best && k > 90) text(c, '新記録!', 566, y, { size: 17, font: 'head', align: 'center', base: 'middle', color: PAL.michi });
    });
    // どちらのせいか
    const tot = s.blame[0] + s.blame[1];
    const f = tot ? s.blame[0] / tot : 0.5;
    const g = 0.5 + (f - 0.5) * smooth(clamp((k - 40) / 50, 0, 1));
    const y = 312;
    text(c, tot ? 'どちらのせい?' : '1回も落ちなかった', VIEW_W / 2, 289, { size: 14, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
    c.fillStyle = PAL.ink;
    c.fillRect(336, y - 13, 288, 28);
    c.fillStyle = PAL.michi;
    c.fillRect(339, y - 10, 282 * g, 22);
    c.fillStyle = PAL.zure;
    c.fillRect(339 + 282 * g, y - 10, 282 * (1 - g), 22);
    if (s.blame[0]) text(c, String(s.blame[0]), 348, y + 1, { size: 17, base: 'middle', color: PAL.paperL });
    if (s.blame[1]) text(c, String(s.blame[1]), 612, y + 1, { size: 17, align: 'right', base: 'middle', color: PAL.paperL });
  } else if (s.winner >= 0) {
    text(c, v.names[s.winner as 0 | 1], VIEW_W / 2, 134, { size: 38, font: 'head', align: 'center', base: 'middle', color: s.winner ? PAL.zureD : PAL.michiD, max: 330 });
    text(c, 'の勝ち!', VIEW_W / 2, 184, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    const r = w.prog.minis[s.id];
    if (r) text(c, `通算 ${r.wins[0]} 勝 ${r.wins[1]} 敗`, VIEW_W / 2, 234, { size: 17, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
  } else {
    const md = miniOf(s.id);
    text(c, `${s.score}${md?.unit ?? '階'}`, VIEW_W / 2, 126, { size: 52, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 330 });
    if (s.medal && k > 70) medal(c, VIEW_W / 2, 206, 38 * (1 + Math.max(0, 0.7 - (k - 70) / 12)), clamp(s.medal, 0, 3) as 0 | 1 | 2 | 3);
    if (s.best && k > 90) text(c, '新記録!', VIEW_W / 2 + 112, 90, { size: 20, font: 'head', align: 'center', base: 'middle', color: PAL.michi });
  }
  // 賞
  s.awards.forEach((a, i) => {
    const t = k - (100 + i * 46);
    if (t < 0) return;
    const q = smooth(clamp(t / 12, 0, 1));
    const nth = s.awards.slice(0, i).filter((b) => b.who === a.who).length;
    const x = a.who ? 806 : 154;
    const y = 60 + nth * 66;
    c.save();
    c.translate(x, y);
    c.rotate((nth % 2 ? 0.02 : -0.025) * (a.who ? -1 : 1));
    c.scale(1 + (1 - q) * 0.8, 1 + (1 - q) * 0.8);
    c.globalAlpha = q;
    panel(c, -132, -28, 264, 56, { kind: a.who ? 'dark' : 'wood', r: 10 });
    text(c, a.name, 0, -9, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.gold, max: 246 });
    text(c, a.why, 0, 14, { size: 13, align: 'center', base: 'middle', color: PAL.paperL, max: 246 });
    c.restore();
  });
  const open = k > 100 + s.awards.length * 46 + 10;
  if (open) {
    const items = RESULT_ITEMS[s.kind];
    const n = s.kind === 'tower' ? 2 : items.length;
    for (let i = 0; i < n; i++) plate(c, items[i], VIEW_W / 2 + (i - (n - 1) / 2) * 184 - 84, 444, 168, 42, { sel: i === s.sel ? 1 : 0, t: v.time });
    ready(v, s, VIEW_W / 2 + 20, 514, '決めた');
  }
}

function pause(v: View, w: World): void {
  const c = v.c;
  const p = w.pause!;
  c.fillStyle = fade(PAL.ink, 0.55);
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  const items = pauseItems(w);
  const h = 118 + items.length * 48;
  const y0 = (VIEW_H - h) / 2 - 10;
  panel(c, 310, y0, 340, h, { kind: 'paper', r: 20 });
  text(c, 'ひとやすみ', VIEW_W / 2, y0 + 42, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  text(c, `${v.names[p.by]} が止めた`, VIEW_W / 2, y0 + 74, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.6) });
  items.forEach((s, i) => plate(c, s.name, 340, y0 + 94 + i * 48, 280, 40, { sel: i === p.sel ? 1 : 0, t: v.time, size: 19 }));
}
