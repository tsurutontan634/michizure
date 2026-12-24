// 小物の絵(仮)。本番の絵は docs/dev/ART2.md の仕様で置き換える。
import type { Ent, PlatState } from '../plat/state.ts';
import type { EntDef, Level } from '../plat/level.ts';
import type { Theme } from './theme.ts';
export interface PropCtx { s: PlatState; lv: Level; theme: Theme; time: number; me: -1 | 0 | 1; px: number }
import * as floor from './props/floor.ts';
import * as gadget from './props/gadget.ts';
import * as danger from './props/danger.ts';
import { useRes } from './props/kit.ts';
import { useLevel } from './props/signal.ts';
type C2D = CanvasRenderingContext2D;
const SIG = ['#f2b134', '#8e6bbf', '#3f8fd2', '#5fae57', '#e0719c', '#d97a35', '#4fb7b0', '#b0483a'];
export const sigColor = (ch: string | number): string => {
  let h = 0;
  const s = String(ch);
  for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i);
  return SIG[Math.abs(h) % SIG.length];
};
export function drawSignal(c: C2D, ch: string | number, x: number, y: number, on: boolean): void {
  c.fillStyle = sigColor(ch);
  c.globalAlpha = on ? 1 : 0.5;
  c.beginPath();
  c.arc(x, y, 5, 0, 7);
  c.fill();
  c.globalAlpha = 1;
}
const COL: Record<string, string> = { mover: '#d9a441', fall: '#c98b5a', pan: '#c9a24f', plank: '#b9834a', door: '#8b5e3c', brk: '#b08968', crumble: '#b99a72', spring: '#e85d75', box: '#c08a4e', press: '#6b4a6e', dart: '#6b4a6e', arrow: '#3b2a3f', saw: '#5a3350', boulder: '#6d5a6e', walker: '#7a3b69', flyer: '#7a3b69', key: '#f2c14e', lock: '#8b5e3c', cannon: '#4a4e69', btn: '#e4572e' };
export const PROPS: Record<string, (c: C2D, e: Ent, d: EntDef, k: PropCtx, layer: 'back' | 'mid' | 'front') => void> = {};
for (const t in COL)
  PROPS[t] = (c, e, d, _k, layer) => {
    if (layer !== 'mid') return;
    if (e.solid === 0 && (t === 'door' || t === 'crumble' || t === 'fall')) return;
    c.fillStyle = COL[t];
    if (t === 'saw' || t === 'boulder') {
      c.beginPath();
      c.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, 7);
      c.fill();
    } else c.fillRect(e.x, e.y + (t === 'btn' && e.down ? 5 : 0), e.w, e.h);
    if (d.ch !== undefined) drawSignal(c, d.ch, e.x + e.w / 2, e.y + e.h / 2, true);
  };
PROPS.lantern = (c, e, _d, _k, layer) => {
  if (layer !== 'back') return;
  c.fillStyle = '#8d8f98';
  c.fillRect(e.x + 6, e.y + 14, 12, 34);
  c.fillRect(e.x - 2, e.y, 28, 16);
  c.fillStyle = e.lit & 1 ? '#ff7a45' : '#4a4d57';
  c.fillRect(e.x + 1, e.y + 3, 9, 10);
  c.fillStyle = e.lit & 2 ? '#3fd0c0' : '#4a4d57';
  c.fillRect(e.x + 14, e.y + 3, 9, 10);
};
PROPS.goal = (c, e, _d, _k, layer) => {
  if (layer !== 'back') return;
  c.fillStyle = '#d6452b';
  c.fillRect(e.x + 6, e.y + 8, 9, e.h - 8);
  c.fillRect(e.x + e.w - 15, e.y + 8, 9, e.h - 8);
  c.fillRect(e.x - 8, e.y, e.w + 16, 11);
  c.fillRect(e.x + 2, e.y + 22, e.w - 4, 7);
};
PROPS.gu = (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  c.fillStyle = '#fff6df';
  c.beginPath();
  c.arc(e.x + 12, e.y + 12 + Math.sin(k.time * 3) * 3, 11, 0, 7);
  c.fill();
};
PROPS.laser = (c, e, d, _k, layer) => {
  if (layer !== 'mid') return;
  c.fillStyle = '#4b2f4f';
  c.fillRect(e.x, e.y, e.w, e.h);
  if (!e.lit) return;
  c.fillStyle = '#e0218a';
  const v = ({ U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] } as any)[d.dir ?? 'D'];
  const cx = e.x + 16;
  const cy = e.y + 16;
  if (v[0]) c.fillRect(v[0] > 0 ? cx + 16 : cx - 16 - e.L, cy - 3, e.L, 6);
  else c.fillRect(cx - 3, v[1] > 0 ? cy + 16 : cy - 16 - e.L, 6, e.L);
};
PROPS.rise = (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  c.fillStyle = '#e2562c';
  c.fillRect(-2000, e.y, k.lv.W * 32 + 4000, 3000);
};
PROPS.chase = (c, e, d, k, layer) => {
  if (layer !== 'front') return;
  c.fillStyle = '#3b1f3d';
  if ((d.dir ?? 1) > 0) c.fillRect(-4000, -2000, 4000 + e.x, k.lv.H * 32 + 4000);
  else c.fillRect(e.x, -2000, 8000, k.lv.H * 32 + 4000);
};

const DONE: Record<string, any> = { lantern: floor.lantern, goal: floor.goal, gu: floor.gu, spring: floor.spring, crumble: floor.crumble, brk: floor.brk, mover: floor.mover, fall: floor.fall, pan: floor.pan, seesaw: floor.seesaw, plank: floor.seePlank, ...gadget, ...danger };
for (const t in DONE)
  PROPS[t] = (c, e, d, k, layer) => {
    useRes(k.px);
    useLevel(k.lv);
    DONE[t](c, e, d, k, layer);
  };
