// 無限塔の画面: 緒と階数の表示、入口の案内、結果の札
import { clamp, smooth } from '../core/dmath.ts';
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { drawFace } from '../art/hero.ts';
import { PAL, fade } from '../art/ink.ts';
import { drawMusubi } from '../art/musubi.ts';
import { cord, hint, medal, panel, text } from '../art/ui.ts';
import { TOWER_FLOORS, TOWER_LIFE } from '../levels/ch11.ts';
import { labels } from './labels.ts';
import { TOWER_END, floorNow } from './tower.ts';
import type { ResultScene, TowerScene, World } from './world.ts';

type C2D = CanvasRenderingContext2D;

/** 結び目つきの緒を1本。cut は切れてからの秒(-1 なら無事) */
function oneCord(c: C2D, x: number, y: number, len: number, cut: number, t: number): void {
  const knot = (kx: number, ky: number) => {
    c.fillStyle = PAL.redD;
    c.beginPath();
    c.ellipse(kx, ky, 6.4, 5, 0, 0, 7);
    c.fill();
    c.fillStyle = PAL.red;
    c.beginPath();
    c.ellipse(kx, ky - 1, 5, 3.6, 0, 0, 7);
    c.fill();
  };
  if (cut < 0) {
    cord(c, x, y, y + len, 5);
    knot(x, y + len * 0.5);
    return;
  }
  // 切れ端: 上はほつれて残り、下は落ちていく
  const up = len * 0.34;
  cord(c, x, y, y + up, 5);
  c.strokeStyle = PAL.straw;
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  c.beginPath();
  for (const d of [-1, -0.3, 0.45, 1]) {
    c.moveTo(x + d * 1.4, y + up - 1);
    c.lineTo(x + d * 4.4, y + up + 5 + Math.sin(t * 2 + d * 3) * 0.8);
  }
  c.stroke();
  if (cut > 1.1) return;
  c.save();
  c.globalAlpha = 1 - smooth(clamp((cut - 0.7) / 0.4, 0, 1));
  c.translate(x + cut * 16, y + up + 6 + cut * cut * 90);
  c.rotate(cut * 3.4);
  cord(c, 0, 0, len - up, 5);
  knot(0, len * 0.18);
  c.restore();
}

export function towerHud(v: View, sc: TowerScene): void {
  const c = v.c;
  const n = floorNow(sc);
  const rest = sc.s.sec >= TOWER_FLOORS;
  const since = (sc.k - sc.cutK + v.a) / 60;
  // 堪忍袋の緒
  panel(c, 14, 10, 142, 66, { kind: 'dark', r: 14, alpha: 0.74 });
  text(c, '堪忍袋の緒', 85, 23, { size: 12, align: 'center', base: 'middle', color: fade(PAL.paperL, 0.8) });
  for (let i = 0; i < TOWER_LIFE; i++) oneCord(c, 47 + i * 38, 33, 36, i < sc.life ? -1 : i === sc.life ? since : 9, v.time);
  // 階
  panel(c, VIEW_W / 2 - 92, 8, 184, 58, { kind: 'dark', r: 16, alpha: 0.74 });
  text(c, rest ? `${n}階の踊り場` : `${n}階`, VIEW_W / 2, 27, { size: rest ? 21 : 27, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
  const left = sc.best + 1 - sc.top;
  const sub = left <= 0 && sc.best > 0 ? `新記録! いま${sc.top}階まで` : sc.best > 0 ? `あと${left}階で新記録` : sc.top ? `${sc.top}階まで登った` : 'どこまで登れるか';
  text(c, sub, VIEW_W / 2, 52, { size: 12.5, align: 'center', base: 'middle', color: left <= 0 && sc.best > 0 ? PAL.gold : fade(PAL.paperL, 0.78), max: 170 });
  // だれが切ったか
  if (since < 2.4 && sc.k > 2 && !sc.end) {
    const k = smooth(clamp(since / 0.16, 0, 1)) * smooth(clamp((2.4 - since) / 0.3, 0, 1));
    const who = sc.by === -1 ? '緒が1本切れた' : `${v.names[sc.by]} が緒を切った`;
    c.save();
    c.globalAlpha = k;
    c.translate(VIEW_W / 2, 104 - (1 - k) * 14);
    panel(c, -176, -21, 352, 42, { kind: 'paper', r: 12 });
    if (sc.by >= 0) drawFace(c, sc.by as 0 | 1, -150, 0, 13, 'dizzy');
    text(c, sc.life ? `${who}。のこり${sc.life}本` : `${who}!`, sc.by >= 0 ? 12 : 0, 1, { size: 18, align: 'center', base: 'middle', color: sc.by === 1 ? PAL.zureD : sc.by === 0 ? PAL.michiD : PAL.ink, max: sc.by >= 0 ? 290 : 330 });
    c.restore();
  }
  if (sc.end) snapped(v, sc);
}

/** 最後の緒が切れた。ムスビさまが下からぬっと出て怒る */
function snapped(v: View, sc: TowerScene): void {
  const c = v.c;
  const k = sc.end + v.a;
  c.fillStyle = fade(PAL.ink, 0.6 * smooth(clamp(k / 30, 0, 1)));
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  const up = smooth(clamp((k - 16) / 26, 0, 1));
  const shake = k > 42 && k < 78 ? Math.sin(k * 2.4) * 5 * (1 - (k - 42) / 36) : 0;
  drawMusubi(c, { x: VIEW_W / 2 + shake, y: VIEW_H + 250 - up * 250, size: 330, t: v.time, mood: 'angry', talk: k > 42 && k < TOWER_END - 40 ? 0.5 + 0.5 * Math.sin(k * 0.8) : 0, look: [0, -0.2] });
  const q = clamp((k - 34) / 12, 0, 1);
  if (q > 0) {
    c.save();
    c.translate(VIEW_W / 2, 118);
    c.scale(1.7 - 0.7 * smooth(q), 1.7 - 0.7 * smooth(q));
    c.globalAlpha = q;
    text(c, '緒が切れた!', 0, 0, { size: 74, font: 'head', align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 9 });
    c.restore();
  }
}

/** 入口の案内 */
export function towerMenu(v: View, w: World): void {
  const c = v.c;
  panel(c, 230, 66, 500, 372, { kind: 'paper', r: 22 });
  text(c, '無限塔', VIEW_W / 2, 108, { size: 42, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  text(c, w.prog.tower ? `最高記録 ${w.prog.tower}階` : 'まだ、だれも登っていない', VIEW_W / 2, 146, { size: 18, align: 'center', base: 'middle', color: w.prog.tower ? PAL.goldD : fade(PAL.ink, 0.65) });
  const rows = ['1つ登るたびに、部屋が変わる', '命は2人で3本。どちらが落ちても、1本切れる', '6階からは、下から湯がせまってくる', '10階ごとに踊り場。緒が1本もどる'];
  rows.forEach((r, i) => {
    const y = 192 + i * 38;
    if (i === 1) for (let j = 0; j < 3; j++) oneCord(c, 268 + j * 9, y - 12, 24, -1, v.time);
    else {
      c.fillStyle = [PAL.michi, '', PAL.orange, PAL.zure][i];
      c.beginPath();
      c.arc(277, y, 6, 0, 7);
      c.fill();
    }
    text(c, r, 304, y, { size: 18, base: 'middle', color: PAL.ink, max: 400 });
  });
  hint(c, [[labels.A, '登る'], [labels.B, 'やめる']], VIEW_W / 2, 358, { size: 23, align: 'center', color: PAL.ink });
}

/** 結果の札のまん中。階数と、だれが何本切ったか */
export function towerResult(v: View, s: ResultScene): void {
  const c = v.c;
  const k = s.k + v.a;
  text(c, `${s.score}階`, VIEW_W / 2, 116, { size: 58, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 330 });
  const old = s.old ?? 0;
  if (k > 90) text(c, s.best ? '新記録!' : `あと${old + 1 - s.score}階で新記録`, VIEW_W / 2, 158, { size: s.best ? 24 : 17, font: 'head', align: 'center', base: 'middle', color: s.best ? PAL.michi : fade(PAL.ink, 0.7) });
  if (k > 70 && s.medal) medal(c, VIEW_W / 2 - (s.gu ? 44 : 0), 196, 26 * (1 + Math.max(0, 0.7 - (k - 70) / 12)), clamp(s.medal, 0, 3) as 0 | 1 | 2 | 3);
  else if (k > 70) text(c, '5階から、メダルが出る', VIEW_W / 2, 200, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.6) });
  if (s.gu && k > 90) {
    text(c, '具', VIEW_W / 2 + 26, 192, { size: 17, base: 'middle', color: fade(PAL.ink, 0.7) });
    text(c, `+${s.gu}`, VIEW_W / 2 + 48, 196, { size: 30, font: 'head', base: 'middle', color: PAL.goldD });
  }
  text(c, s.blame[0] + s.blame[1] ? '緒を切ったのは' : '2人そろって切った', VIEW_W / 2, 258, { size: 14, align: 'center', base: 'middle', color: fade(PAL.ink, 0.7) });
  for (const i of [0, 1] as const) {
    const x = VIEW_W / 2 + (i ? 72 : -72);
    drawFace(c, i, x - 26, 293, 16, s.blame[i] > s.blame[1 - i] ? 'dizzy' : 'happy');
    text(c, `${s.blame[i]}本`, x + 2, 294, { size: 26, font: 'head', base: 'middle', color: i ? PAL.zureD : PAL.michiD });
  }
}
