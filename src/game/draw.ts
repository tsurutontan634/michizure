// 場面ごとの描画と、上に重なるもの(せーの!・一時停止・のれん)
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { Look, View } from '../core/types.ts';
import { clamp, lerp, smooth } from '../core/dmath.ts';
import { drawFace, drawHero } from '../art/hero.ts';
import { HATS } from '../art/hats.ts';
import { drawMusubi } from '../art/musubi.ts';
import { PAL, fade, lostNo, pattern } from '../art/ink.ts';
import { callout, hint, keyWidth, keycap, medal, panel, paragraph, plate, text, textWidth, vtext, wipe } from '../art/ui.ts';
import type { HintItem } from '../art/ui.ts';
import { trimSprites } from '../art/props/kit.ts';
import { PlatView } from '../plat/view.ts';
import { getLevel } from '../plat/level.ts';
import { MINIS, fmtScore, miniOf } from '../mini/index.ts';
import type { MiniDef } from '../mini/index.ts';
import { CALL_BEAT, CALL_END, CALL_GO, FUDA_AT, PICK_MOVE, PICK_PAGE, WIPE_END, WIPE_MID, pauseItems, resultItems } from './director.ts';
import { Coach } from './coach.ts';
import { CHAPTERS, chapterDone, chapterOf, chapterOpen, guTotal, sealedWhy, stageOpen, stagesOf, towerOpen, towerWhy } from './chapters.ts';
import { EndView } from './endingview.ts';
import { gateAt, hatNeed, hatOpen, fairCols } from './hub.ts';
import { Demo, roleCard } from './howto.ts';
import { keyOf, keyText, labels } from './labels.ts';
import { COUNT_BEAT } from './minirun.ts';
import { FES_ID, FES_N } from './meguri.ts';
import { split } from './pick.ts';
import type { Pick2 } from './pick.ts';
import { leaves } from './siori/all.ts';
import { SioriView } from './siori/view.ts';
import { towerHud, towerMenu, towerResult } from './towerview.ts';
import { NO_TAP, heroName } from './world.ts';
import type { EndingScene, Fes, HubScene, Menu, MiniScene, ResultScene, StageScene, TalkScene, TowerScene, World } from './world.ts';

type C2D = CanvasRenderingContext2D;
export const fmtTime = (f: number): string => {
  const s = f / 60;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
};

/** マウスで押せる所(画面座標)と、その番号。毎コマ、描きながら登録する */
const hot: { x: number; y: number; w: number; h: number; n: number }[] = [];
const press = (x: number, y: number, w: number, h: number, n: number): void => void hot.push({ x, y, w, h, n });
export const hitAny = (): boolean => hot.length > 0;
/** (x,y) にある物の番号。無ければ -1 */
export const hitAt = (x: number, y: number): number => hot.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h)?.n ?? -1;

export class GameView {
  plat = new PlatView();
  private demo = new Demo();
  private siori = new SioriView();
  /** 一時停止の間の、後ろの景色 */
  private still: { cv: HTMLCanvasElement; px: number; lost: number; n: number } | null = null;
  private end = new EndView();
  private n = -1;
  coach: Coach;
  constructor(coach: Coach = new Coach()) {
    this.coach = coach;
  }

  draw(v: View, w: World, prev: World): void {
    hot.length = 0;
    if (w.n !== this.n) {
      this.n = w.n;
      this.plat = new PlatView();
      this.coach.reset();
      v.parts.clear();
      trimSprites();
    }
    v.names = [heroName(w, 0), heroName(w, 1)];
    v.looks = ([w.swap, 1 - w.swap] as (0 | 1)[]).map((i) => ({ ...w.who[i].look, fuda: w.fuda[i] })) as [Look, Look];
    const p = prev.n === w.n ? prev : w;
    const s = w.scene;
    const c = v.c;
    if (!w.pause) this.still = null;
    if (!w.pause || !this.keepStill(v, w)) switch (s.t) {
      case 'hub': this.hub(v, w, s, p.scene as HubScene); break;
      case 'stage': this.stage(v, w, s, p.scene as StageScene); break;
      case 'tower': {
        this.plat.draw(v, s.s, (p.scene as TowerScene).s);
        towerHud(v, s);
        this.coach.draw(v, w, this.plat.ctx!, s.s.id, 11, false, this.plat.hinting(v.time));
        break;
      }
      case 'talk': talk(v, s); break;
      case 'mini': mini(v, w, s, p.scene as MiniScene, this.demo); break;
      case 'result': result(v, w, s); break;
      case 'ending': this.end.draw(v, w, s, p.scene as EndingScene, this.plat); break;
      default: break;
    }
    if (w.pause) {
      this.takeStill(v, w);
      hot.length = 0;
      pause(v, w, this.siori, this.demo);
    }
    if (w.call) {
      const t = w.call.t;
      const b = Math.min(3, Math.floor(t / CALL_BEAT));
      const k = b < 3 ? (t % CALL_BEAT) / CALL_BEAT : (t - CALL_GO) / 40;
      // 数は、2人の頭の上に小さく出す。目を主役から離さずに合わせられるように
      const x = s.t === 'stage' || s.t === 'tower' || (s.t === 'hub' && !s.menu) ? this.plat.ctx : null;
      const on = x ? ([0, 1] as const).filter((i) => !x.s.h[i].gone) : [];
      const pts = on.map((i): [number, number] => {
        const h = x!.s.h[i];
        return [x!.sx(x!.at[i].x + h.w / 2), h.g === 1 ? x!.sy(x!.at[i].y) - 30 : x!.sy(x!.at[i].y + h.h) + 30];
      });
      // 並んで立っているときは、まん中に1つだけ
      if (pts.length > 1 && Math.abs(pts[0][0] - pts[1][0]) < 72 && Math.abs(pts[0][1] - pts[1][1]) < 40) pts.splice(0, 2, [(pts[0][0] + pts[1][0]) / 2, Math.min(pts[0][1], pts[1][1])]);
      for (const [X, Y] of pts) if (X > -20 && X < VIEW_W + 20) callout(c, 3 - b, k, clamp(X, 34, VIEW_W - 34), clamp(Y, 66, VIEW_H - 24));
      if (!pts.length) callout(c, 3 - b, k);
      if (s.t !== 'mini' && s.t !== 'ending') tapGap(v, w);
    }
    if (w.wipe) {
      const k = w.wipe.k + v.a;
      wipe(c, k <= WIPE_MID ? k / WIPE_MID : 1 + (k - WIPE_MID) / (WIPE_END - WIPE_MID));
    }
  }

  /** 止めている間は、止めた瞬間の絵を敷いたままにする(しおりの見本と、絵の仕組みを取り合わないように) */
  private keepStill(v: View, w: World): boolean {
    const q = this.still;
    if (q && q.px === v.px && q.lost === lostNo && q.n === w.n) {
      v.c.drawImage(q.cv, 0, 0, VIEW_W, VIEW_H);
      return true;
    }
    return false;
  }
  /** いま描き上がった景色を写し取る */
  private takeStill(v: View, w: World): void {
    if (this.still && this.still.px === v.px && this.still.lost === lostNo && this.still.n === w.n) return;
    const src = v.c.canvas;
    const cv = document.createElement('canvas');
    cv.width = src.width;
    cv.height = src.height;
    cv.getContext('2d')!.drawImage(src, 0, 0);
    this.still = { cv, px: v.px, lost: lostNo, n: w.n };
  }

  private hub(v: View, w: World, s: HubScene, p: HubScene): void {
    this.plat.draw(v, s.s, p.s);
    this.coach.draw(v, w, this.plat.ctx!, 'hub', 0, !!s.menu, !!gateAt(s) || this.plat.hinting(v.time));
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
      } else {
        name = { fair: '縁日', tower: '無限塔', closet: '着替え', board: '記録' }[d.to as string] ?? '';
        if (d.to === 'tower') open = towerOpen(w.prog);
      }
      text(c, name, x, y, { size: 17, align: 'center', base: 'bottom', color: open ? PAL.paperL : fade(PAL.paperL, 0.6), stroke: PAL.ink, strokeW: 3 });
      if (sub) text(c, sub, x + 44, y - 14, { size: 13, align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 3 });
    }
    if (!s.menu) {
      const g = gateAt(s);
      if (g && !w.wipe) {
        const wait = g.in === 1 ? v.names[1] : v.names[0];
        panel(c, VIEW_W / 2 - 170, VIEW_H - 74, 340, 46, { kind: 'paper', r: 14 });
        const shut = g.to === 'chapter' ? !chapterOpen(w.prog, g.ch) : g.to === 'tower' && !towerOpen(w.prog);
        if (shut) {
          text(c, g.to === 'tower' ? towerWhy(w.prog) : sealedWhy(w.prog, g.ch), VIEW_W / 2, VIEW_H - 51, { size: 18, align: 'center', base: 'middle', color: PAL.ink, max: 310 });
        } else if (g.both) {
          const kw = keyWidth(c, labels.UP, 28);
          const x = VIEW_W / 2 - (kw + 48) / 2;
          keycap(c, labels.UP, x, VIEW_H - 51, { size: 28, hot: true });
          text(c, '入る', x + kw + 10, VIEW_H - 51, { size: 19, base: 'middle', color: PAL.ink });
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
      towerMenu(v, w);
      press(150, 60, 660, 420, 0);
      ready(v, s.menu, VIEW_W / 2 + 20, 406);
    }
  }

  private stage(v: View, w: World, s: StageScene, p: StageScene): void {
    this.plat.draw(v, s.s, p.s);
    const c = v.c;
    const d = getLevel(s.id).def;
    this.coach.draw(v, w, this.plat.ctx!, s.id, d.ch, !!s.end, this.plat.hinting(v.time));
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

/** せーの! の答え合わせ。2人のジャンプがどれだけずれたかを、その場で見せる */
function tapGap(v: View, w: World): void {
  const { t, a } = w.call!;
  if (a[0] === NO_TAP || a[1] === NO_TAP) return;
  const k = t - CALL_GO - Math.max(a[0], a[1], 32) + v.a; // 「ハイ!」の文字が引いてから
  if (k < 4) return;
  const gap = Math.abs(a[0] - a[1]);
  const late = a[0] > a[1] ? 0 : 1;
  const c = v.c;
  const q = smooth(clamp((k - 4) / 7, 0, 1));
  c.save();
  c.translate(VIEW_W / 2, 116);
  c.globalAlpha = q * clamp((CALL_END - t - v.a) / 14, 0, 1);
  const hit = gap <= 4;
  const s = hit ? 'ぴったり!' : `${v.names[late]} が ${(gap / 60).toFixed(2)}秒おそい`;
  const W = Math.min(260, textWidth(c, s, { size: 15 }) + 30);
  panel(c, -W / 2, -14, W, 28, { kind: hit ? 'wood' : 'paper', r: 9 });
  text(c, s, 0, 1, { size: 15, align: 'center', base: 'middle', color: hit ? PAL.gold : gap > 15 ? (late ? PAL.zureD : PAL.michiD) : PAL.ink, max: W - 16 });
  c.restore();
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
  const line = keyText(s.lines[s.i] ?? '');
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

/** 自分のカーソルが i にあるか(1台で2人なら、どちらかの) */
const onIt = (v: View, q: Pick2, i: number): boolean => (v.me < 0 ? q.at[0] === i || q.at[1] === i : q.at[v.me as 0 | 1] === i);
/** だれのカーソルが i にあるか。(x,y) から左へ顔を並べ、決めた人には印を付ける */
function marks(v: View, q: Pick2, i: number, x: number, y: number): void {
  const c = v.c;
  let n = 0;
  for (const w of [1, 0] as const) {
    if (q.at[w] !== i) continue;
    const X = x - n++ * 29;
    c.fillStyle = q.ready[w] ? (w ? PAL.zure : PAL.michi) : PAL.paperL;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(X, y, 13.5, 0, 7);
    c.fill();
    c.stroke();
    drawFace(c, w, X, y, 10, q.ready[w] ? 'happy' : 'normal');
  }
}
/** 2人が別々の物で決めたとき */
function splitNote(v: View, q: Pick2, x: number, y: number): void {
  if (split(q)) hint(v.c, [[labels.A, '意見が割れた! 押すと相方に合わせる']], x, y, { size: 19, align: 'center', color: PAL.michiD });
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
    const on = onIt(v, m, i);
    press(292, y - rowH / 2, 550, rowH, i);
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
    marks(v, m, i, 290, y);
  });
  splitNote(v, m, 560, 440);
  ready(v, m, VIEW_W / 2 + 60, 468);
  hint(c, [[labels.A, '決める'], [labels.B, '戻る']], 126, 420, { size: 20, color: PAL.ink });
  c.restore();
}

function fairMenu(v: View, w: World, m: Menu): void {
  const c = v.c;
  const k = smooth(clamp((m.k + v.a) / 10, 0, 1));
  c.save();
  c.translate(0, (1 - k) * 40);
  c.globalAlpha = k;
  panel(c, 60, 34, 840, 472, { kind: 'paper', r: 22 });
  text(c, '縁日', VIEW_W / 2, 68, { size: 34, font: 'head', align: 'center', base: 'middle', color: PAL.michiD });
  if (w.solo) text(c, 'ためし中。相方は機械で、記録は残りません', 870, 70, { size: 14, align: 'right', base: 'middle', color: fade(PAL.ink, 0.7), max: 300 });
  // 屋台が増えて3段になったら札を低く、13軒からは5列にする
  const low = MINIS.length > 8;
  const cols = fairCols();
  const step = 792 / cols;
  const W = step - 12;
  const H = low ? 95 : 146;
  /** 絵の丸と、右側の字の中心 */
  const ix = low ? (cols > 4 ? 35 : 42) : 52;
  const tx = low ? (W + ix + 26) / 2 : 136;
  // ほかの屋台で遊んだのに、まだ入っていない屋台には「新」
  const been = MINIS.filter((d) => w.prog.minis[d.id]).length;
  MINIS.forEach((d, i) => {
    const x = 90 + (i % cols) * step;
    const y = (low ? 94 : 98) + Math.floor(i / cols) * (low ? 101 : 153);
    const on = onIt(v, m, i);
    press(x, y, W, H, i);
    const r = w.prog.minis[d.id];
    c.save();
    if (on) {
      c.translate(x + W / 2, y + H / 2);
      c.scale(1.05, 1.05);
      c.translate(-x - W / 2, -y - H / 2);
    }
    panel(c, x, y, W, H, { kind: on ? 'wood' : 'paper', r: 12 });
    const col = on ? PAL.paperL : PAL.ink;
    text(c, d.name, x + W / 2, y + (low ? 18 : 24), { size: low ? 18 : 21, font: 'head', align: 'center', base: 'middle', color: col, max: W - 18 });
    // 絵の丸
    stall(v, d.id, x + ix, y + (low ? 60 : 84), low ? (cols > 4 ? 26 : 29) : 38, on ? v.time : 0);
    const kind = d.kind === 'coop' ? (on ? PAL.zureL : PAL.zureD) : on ? PAL.michiL : PAL.michiD;
    text(c, d.kind === 'coop' ? '協力' : '対決', x + tx - (low ? 14 : 0), y + (low ? 44 : 58), { size: low ? 13 : 14, align: 'center', base: 'middle', color: kind });
    if (r || !low) medal(c, x + tx + (low ? 18 : 0), y + (low ? 43 : 84), low ? 10 : 14, clamp(r?.medal ?? 0, 0, 3) as 0 | 1 | 2 | 3);
    else if (been > 2) {
      c.fillStyle = PAL.michi;
      c.beginPath();
      c.arc(x + tx + 18, y + 43, 10, 0, 7);
      c.fill();
      text(c, '新', x + tx + 18, y + 44, { size: 14, align: 'center', base: 'middle', color: PAL.paperL });
    }
    const best = !r ? '' : d.kind === 'vs' ? `${r.wins[0]} - ${r.wins[1]}` : r.best < 0 ? '-' : fmtScore(d, r.best);
    text(c, best, x + tx, y + (low ? 72 : 116), { size: low ? 14 : 15, align: 'center', base: 'middle', color: col, max: low ? W - ix - 38 : 84 });
    marks(v, m, i, x + W - 10, y + 6);
    c.restore();
  });
  if (!MINIS.length) text(c, '準備中', VIEW_W / 2, 280, { size: 28, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  // 縁日めぐり
  const on = onIt(v, m, MINIS.length);
  const f = w.prog.minis[FES_ID];
  plate(c, `縁日めぐり  屋台を${FES_N}つ続けて遊ぶ(おまかせ。最後は対決)`, 90, 404, 780, 40, { sel: on ? 1 : 0, t: v.time, size: 19 });
  press(90, 404, 780, 40, MINIS.length);
  if (f) medal(c, 838, 424, 12, clamp(f.medal, 0, 3) as 0 | 1 | 2 | 3);
  marks(v, m, MINIS.length, 866, 402);
  hint(c, [[labels.A, '遊ぶ'], [labels.B, '戻る']], 100, 474, { size: 20, color: PAL.ink });
  // 割れている間は、理由を言う案内だけを出す(顔の列と重ねない)
  if (split(m)) splitNote(v, m, 610, 474);
  else ready(v, m, VIEW_W / 2 + 190, 474);
  c.restore();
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
      if (i === (v.me < 0 ? w.swap : v.me)) for (const k of [0, 1]) press(x + (k ? 100 : -100) - 20, 308, 40, 44, k);
    }
  }
  const next = HATS.find((h) => !hatOpen(w, h.id));
  text(c, next ? `おむすびの具 ${guTotal(w.prog)}個。あと${hatNeed(next.id) - guTotal(w.prog)}個で新しい衣装` : `おむすびの具 ${guTotal(w.prog)}個。衣装は全部そろった`, VIEW_W / 2, 378, { size: 16, align: 'center', base: 'middle', color: fade(PAL.ink, 0.75) });
  const keys: [string, string][] = [[labels.A, 'これにする'], [labels.C, '役を入れ替える']];
  const w0 = hint(c, keys, VIEW_W / 2, 412, { size: 22, align: 'center', color: PAL.ink });
  const w1 = hint(c, keys.slice(0, 1), -999, 0, { size: 22 });
  press(VIEW_W / 2 - w0 / 2 - 6, 396, w1 + 12, 32, 2);
  press(VIEW_W / 2 - w0 / 2 + w1 + 8, 396, w0 - w1, 32, 3);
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
  text(c, 'この記録は、2人それぞれのブラウザに残ります。次につなぐと、良い方に合わせます', VIEW_W / 2, 445, { size: 13, align: 'center', base: 'middle', color: fade(PAL.ink, 0.65) });
  hint(c, [[labels.B, '戻る']], VIEW_W / 2, 472, { size: 22, align: 'center', color: PAL.ink });
  c.restore();
}

function mini(v: View, w: World, s: MiniScene, p: MiniScene, demo: Demo): void {
  const c = v.c;
  const d = miniOf(s.id);
  if (!d) return;
  if (s.phase === 'how') {
    backdrop(c, v.time);
    panel(c, 46, 22, 868, 496, { kind: 'paper', r: 22 });
    // 題名
    const coop = d.kind === 'coop';
    plate(c, coop ? '協力' : '対決', 72, 40, 74, 34, { size: 17 });
    text(c, d.name, 164, 58, { size: 36, font: 'head', base: 'middle', color: PAL.ink, max: 380 });
    if (d.title) text(c, d.title, 890, 60, { size: 20, font: 'head', align: 'right', base: 'middle', color: coop ? PAL.zureD : PAL.michiD, max: 340 });
    d.how.forEach((h, i) => text(c, h, 78, 100 + i * 28, { size: 19, base: 'middle', color: PAL.ink, max: 800 }));
    const y0 = 100 + d.how.length * 28;
    // 動く見本
    const dw = 496;
    const dy = y0 + (446 - y0 - 279) / 2;
    demo.draw(v, d, s.first, 78, dy, dw);
    // 操作。役が分かれるゲームでは、自分の役を大きく
    const x = 598;
    const rw = 292;
    if (d.roles) {
      const mine: 0 | 1 = v.me === 1 ? 1 : 0;
      const both = v.me < 0;
      const a = d.roles[mine === s.first ? 0 : 1];
      const b = d.roles[mine === s.first ? 1 : 0];
      const h = roleCard(v, mine, a, x, dy - 7, rw, !both, demo.held[mine]);
      roleCard(v, (1 - mine) as 0 | 1, b, both ? x : x + 28, dy + h + 5, both ? rw : rw - 28, false, demo.held[1 - mine]);
    } else roleCard(v, -1, { name: '2人とも同じ操作', keys: d.keys }, x, dy - 7, rw, true, demo.held[v.me === 1 ? 1 : 0]);
    const r = w.prog.minis[s.id];
    if (r) {
      medal(c, 92, 482, 14, clamp(r.medal, 0, 3) as 0 | 1 | 2 | 3);
      text(c, d.kind === 'vs' ? `${v.names[0]} ${r.wins[0]}勝  ${v.names[1]} ${r.wins[1]}勝` : r.best < 0 ? '記録なし' : `最高 ${fmtScore(d, r.best)}`, 116, 482, { size: 17, base: 'middle', color: fade(PAL.ink, 0.75), max: 300 });
    }
    hint(c, [[labels.A, '始める']], 470, 482, { size: 24, color: PAL.ink });
    ready(v, s, 760, 482);
    if (w.fes) {
      plate(c, `縁日めぐり  ${w.fes.list.length}軒のうち ${w.fes.got.length + 1}軒目`, 350, 6, 260, 30, { size: 16 });
    }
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
}

/** 屋台の丸い絵 */
function stall(v: View, id: string, x: number, y: number, r: number, t: number): void {
  const c = v.c;
  const d = miniOf(id);
  if (!d) return;
  c.save();
  c.translate(x, y);
  c.fillStyle = d.kind === 'coop' ? PAL.zureD : PAL.michiD;
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fill();
  c.save();
  c.clip();
  d.icon?.(c, r, t);
  c.restore();
  c.restore();
}
/** 縁日めぐりの進み具合。終わった屋台にはメダル、次の屋台は大きく */
function fesBar(v: View, f: Fes, y: number): void {
  const c = v.c;
  text(c, '縁日めぐり', VIEW_W / 2, y - 48, { size: 17, font: 'head', align: 'center', base: 'middle', color: PAL.michiD });
  f.list.forEach((id, i) => {
    const x = VIEW_W / 2 + (i - (f.list.length - 1) / 2) * 74;
    const g = f.got[i];
    const now = i === f.got.length;
    if (i) {
      c.fillStyle = PAL.ink;
      c.fillRect(x - 74 + 27, y - 1.5, 74 - 54, 3);
    }
    c.save();
    c.globalAlpha = g || now ? 1 : 0.45;
    stall(v, id, x, y, now ? 29 + Math.sin(v.time * 5) * 1.5 : 25, now ? v.time : 0);
    c.restore();
    if (g) medal(c, x + 18, y + 19, 11, clamp(g.medal, 0, 3) as 0 | 1 | 2 | 3);
  });
}
/** 縁日めぐりの締めくくり: 屋台ごとの成績と、合わせた出来 */
function fesSheet(v: View, w: World, s: ResultScene, k: number): void {
  const c = v.c;
  const f = s.fes;
  if (!f) return;
  f.list.forEach((id, i) => {
    if (k < 16 + i * 14) return;
    const y = 100 + i * 43;
    const g = f.got[i];
    stall(v, id, 342, y, 18, 0);
    text(c, miniOf(id)?.name ?? '', 370, y, { size: 18, base: 'middle', color: PAL.ink, max: 122 });
    if (g && g.winner >= 0) text(c, `${v.names[g.winner as 0 | 1]}の勝ち`, 600, y, { size: 15, align: 'right', base: 'middle', color: g.winner ? PAL.zureD : PAL.michiD, max: 104 });
    if (g) medal(c, 622, y, 13, clamp(g.medal, 0, 3) as 0 | 1 | 2 | 3);
  });
  if (k < 76) return;
  const z = 1 + Math.max(0, 0.6 - (k - 76) / 14);
  c.save();
  c.translate(VIEW_W / 2, 296);
  c.scale(z, z);
  text(c, ['また来年!', 'まずまず!', '上出来!', '大繁盛!'][clamp(s.medal, 0, 3)], 0, 0, { size: 40, font: 'head', align: 'center', base: 'middle', color: PAL.michi, stroke: PAL.paperL, strokeW: 7 });
  c.restore();
  text(c, `メダルの点 ${s.score} / ${s.guMax}(金3・銀2・銅1)${s.gu ? `  具 +${s.gu}` : ''}`, VIEW_W / 2, 330, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.75), max: 300 });
  if (s.best && k > 96) text(c, '新記録!', 606, 290, { size: 16, font: 'head', align: 'center', base: 'middle', color: PAL.michi });
}

/** 結果発表。左右に2人、まん中に記録。賞は本人の上に1枚ずつ貼られていく */
function result(v: View, w: World, s: ResultScene): void {
  const c = v.c;
  backdrop(c, v.time);
  const k = s.k + v.a;
  const d = s.kind === 'stage' ? getLevel(s.id).def : null;
  const title = d ? d.name : s.kind === 'mini' ? miniOf(s.id)?.name ?? '' : s.kind === 'fes' ? '縁日めぐり' : '無限塔';
  const lose = (s.kind === 'mini' || s.kind === 'fes') && s.winner >= 0 ? 1 - s.winner : -1;
  // 2人
  for (const i of [0, 1] as const) {
    const x = i ? 806 : 154;
    const tag = !!v.looks[i].fuda && k >= FUDA_AT;
    const slap = tag && k < FUDA_AT + 9; // 札を貼られた瞬間
    drawHero(c, { who: i, x, y: 426, face: i ? -1 : 1, scale: 3.3, act: lose === i || tag ? 'sad' : 'cheer', t: v.time + i * 0.3, vx: 0, vy: 0, mood: lose === i || slap ? 'dizzy' : tag ? 'scared' : 'happy', outfit: k < FUDA_AT ? { ...v.looks[i], fuda: 0 } : v.looks[i], squash: slap ? -0.5 : 0 });
    text(c, v.names[i], x, 446, { size: 19, align: 'center', base: 'middle', color: i ? PAL.zureD : PAL.michiD });
  }
  // まん中の札
  panel(c, 300, 22, 360, s.kind === 'mini' ? 250 : s.kind === 'tower' ? 300 : 330, { kind: 'paper', r: 20 });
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
  } else if (s.kind === 'tower') towerResult(v, s);
  else if (s.kind === 'fes') fesSheet(v, w, s, k);
  else {
    const md = s.kind === 'mini' ? miniOf(s.id) : undefined;
    const vs = s.winner >= 0;
    if (vs) {
      // 対決は、だれが勝ったかを先に。最後の協力でもらったメダルは下に
      const n = s.winner as 0 | 1;
      text(c, `${v.names[n]} の勝ち!`, VIEW_W / 2, 122, { size: 33, font: 'head', align: 'center', base: 'middle', color: n ? PAL.zureD : PAL.michiD, max: 330 });
      const r = w.prog.minis[s.id];
      if (r) text(c, `通算 ${r.wins[0]} 対 ${r.wins[1]}`, VIEW_W / 2, 160, { size: 17, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
    } else text(c, md ? fmtScore(md, s.score) : `${s.score}階`, VIEW_W / 2, 122, { size: 50, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 330 });
    if (k > 70) medal(c, VIEW_W / 2 - (s.gu ? 44 : 0), 208, 36 * (1 + Math.max(0, 0.7 - (k - 70) / 12)), clamp(s.medal, 0, 3) as 0 | 1 | 2 | 3);
    if (s.gu && k > 90) {
      text(c, '具', VIEW_W / 2 + 26, 200, { size: 17, base: 'middle', color: fade(PAL.ink, 0.7) });
      text(c, `+${s.gu}`, VIEW_W / 2 + 48, 204, { size: 32, font: 'head', base: 'middle', color: PAL.goldD });
    }
    if (s.best && k > 90) text(c, '新記録!', VIEW_W / 2 + 122, 88, { size: 19, font: 'head', align: 'center', base: 'middle', color: PAL.michi });
  }
  if (s.kind === 'mini' && w.fes) fesBar(v, w.fes, 344);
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
    const items = resultItems(w, s);
    const n = items.length;
    for (let i = 0; i < n; i++) {
      const x = VIEW_W / 2 + (i - (n - 1) / 2) * 184 - 84;
      plate(c, items[i], x, 444, 168, 42, { sel: onIt(v, s, i) ? 1 : 0, t: v.time });
      marks(v, s, i, x + 160, 442);
      press(x, 444, 168, 42, i);
    }
    splitNote(v, s, VIEW_W / 2, 412);
    ready(v, s, VIEW_W / 2 + 20, 514, '決めた');
  }
}

/** ミニゲームを止めている間は、しおりの代わりに遊び方を見せる */
function howCard(v: View, s: MiniScene, d: MiniDef, demo: Demo): void {
  const c = v.c;
  const x = 306;
  panel(c, x, 54, 628, 418, { kind: 'paper', r: 18 });
  text(c, d.name, x + 28, 92, { size: 27, font: 'head', base: 'middle', color: PAL.ink, max: 560 });
  demo.draw(v, d, s.first, x + 28, 126, 336);
  d.how.slice(0, 3).forEach((q, i) => paragraph(c, q, x + 26, 348 + i * 40, 344, { size: 15, color: PAL.ink, lead: 1.25 }));
  const mine: 0 | 1 = v.me === 1 ? 1 : 0;
  if (!d.roles) roleCard(v, -1, { name: '2人とも同じ操作', keys: d.keys }, x + 386, 119, 222, true, demo.held[mine]);
  else {
    const a = d.roles[mine === s.first ? 0 : 1];
    const b = d.roles[mine === s.first ? 1 : 0];
    const h = roleCard(v, mine, a, x + 386, 119, 222, v.me >= 0, demo.held[mine]);
    roleCard(v, (1 - mine) as 0 | 1, b, x + 386, 119 + h + 8, 222, false, demo.held[1 - mine]);
  }
}

function pause(v: View, w: World, siori: SioriView, demo: Demo): void {
  const c = v.c;
  const p = w.pause!;
  c.fillStyle = fade(PAL.ink, 0.6 * smooth(clamp((p.t + v.a) / 8, 0, 1)));
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  const items = pauseItems(w);
  const book = leaves(w);
  const s = w.scene;
  const how = s.t === 'mini' ? miniOf(s.id) : undefined;
  const h = 118 + items.length * 48;
  const y0 = (VIEW_H - h) / 2 - 10;
  // しおりか遊び方があれば、項目は左へ寄せる
  const side = book.length > 0 || !!how;
  const wide = side ? 256 : 340;
  const x0 = side ? 26 : 310;
  panel(c, x0, y0, wide, h, { kind: 'paper', r: 20 });
  text(c, 'ひとやすみ', x0 + wide / 2, y0 + 42, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  text(c, `${v.names[p.by]} が止めた`, x0 + wide / 2, y0 + 74, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.6), max: wide - 30 });
  items.forEach((q, i) => {
    const m = side ? 18 : 30;
    plate(c, q.name, x0 + m, y0 + 94 + i * 48, wide - m * 2, 40, { sel: i === p.sel ? (p.on ? 0.4 : 1) : 0, t: v.time, size: 19 });
    press(x0 + m, y0 + 94 + i * 48, wide - m * 2, 40, i);
  });
  if (how && s.t === 'mini') howCard(v, s, how, demo);
  if (!book.length) return;
  siori.draw(v, p, book, PICK_MOVE, PICK_PAGE, press);
  const n = labels;
  const keys: HintItem[] = p.on
    ? [[[n.UP, n.DOWN], '動きを選ぶ'], ...(book.length > 1 ? [[[n.LEFT, n.RIGHT], 'ページ'] as HintItem] : []), [n.B, '戻る'], [n.START, 'つづける']]
    : [[[n.UP, n.DOWN], 'えらぶ'], [n.A, '決める'], [n.RIGHT, 'しおりを見る'], [n.START, 'つづける']];
  const bw = hint(c, keys, -9999, 0, { size: 22 });
  panel(c, VIEW_W / 2 - bw / 2 - 18, VIEW_H - 47, bw + 36, 34, { kind: 'dark', r: 13 });
  hint(c, keys, VIEW_W / 2, VIEW_H - 30, { size: 22, align: 'center', color: PAL.paperL });
}
