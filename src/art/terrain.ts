// 地形の絵(仮)。本番の絵は docs/dev/ART2.md の仕様で置き換える。
import { T } from '../plat/consts.ts';
import { TL } from '../plat/level.ts';
import type { Level } from '../plat/level.ts';
import type { Theme } from './theme.ts';

export interface TerrainState { flip: 0 | 1; flipT: number; me: -1 | 0 | 1; see: boolean; time: number }
export interface Terrain {
  draw(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, st: TerrainState): void;
  drawFront(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, st: TerrainState): void;
  dispose(): void;
}
export function createTerrain(lv: Level, th: Theme, _px: number): Terrain {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= lv.W || y >= lv.H ? 0 : lv.t[y * lv.W + x]);
  return {
    draw(c, x0, y0, x1, y1, st) {
      for (let y = Math.max(0, Math.floor(y0 / T)); y <= Math.min(lv.H - 1, Math.floor(y1 / T)); y++)
        for (let x = Math.max(0, Math.floor(x0 / T)); x <= Math.min(lv.W - 1, Math.floor(x1 / T)); x++) {
          const k = at(x, y);
          if (!k) continue;
          const sv = lv.see[y * lv.W + x];
          if (sv && st.see && st.me >= 0 && sv - 1 !== st.me) continue;
          const X = x * T;
          const Y = y * T;
          const fill = (col: string) => {
            c.fillStyle = col;
            c.fillRect(X, Y, T + 0.5, T + 0.5);
          };
          switch (k) {
            case TL.SOLID:
              fill(th.ground.face);
              if (!at(x, y - 1) || at(x, y - 1) > 6) {
                c.fillStyle = th.ground.top;
                c.fillRect(X, Y, T + 0.5, 8);
              }
              break;
            case TL.ONEWAY:
              c.fillStyle = '#c79a5b';
              c.fillRect(X, Y, T + 0.5, 9);
              break;
            case TL.ICE: fill('#bfe3f2'); break;
            case TL.CONV_L:
            case TL.CONV_R: fill('#6b6f8a'); break;
            case TL.SLICK: fill(th.slick.face); break;
            case TL.IRON: fill('#7a8794'); break;
            case TL.MAG_N: fill('#e4572e'); break;
            case TL.MAG_S: fill('#1f9e94'); break;
            case TL.PORTAL: fill('#f4efe2'); break;
            case TL.PEG:
              c.fillStyle = '#8a5a34';
              c.beginPath();
              c.arc(X + 16, Y + 16, 8, 0, 7);
              c.fill();
              break;
            case TL.FLIP_R:
            case TL.FLIP_B: {
              const on = (k === TL.FLIP_R) === (st.flip === 0);
              c.globalAlpha = on ? 1 : 0.25;
              fill(k === TL.FLIP_R ? '#e4572e' : '#1f9e94');
              c.globalAlpha = 1;
              break;
            }
            case TL.LIQUID: break;
            default: {
              c.fillStyle = '#5a3350';
              c.beginPath();
              const p: Record<number, number[]> = { [TL.SPIKE_U]: [0, 32, 16, 6, 32, 32], [TL.SPIKE_D]: [0, 0, 16, 26, 32, 0], [TL.SPIKE_L]: [32, 0, 6, 16, 32, 32], [TL.SPIKE_R]: [0, 0, 26, 16, 0, 32] };
              const q = p[k];
              if (!q) break;
              c.moveTo(X + q[0], Y + q[1]);
              c.lineTo(X + q[2], Y + q[3]);
              c.lineTo(X + q[4], Y + q[5]);
              c.fill();
            }
          }
        }
    },
    drawFront(c, x0, y0, x1, y1, st) {
      for (let y = Math.max(0, Math.floor(y0 / T)); y <= Math.min(lv.H - 1, Math.floor(y1 / T)); y++)
        for (let x = Math.max(0, Math.floor(x0 / T)); x <= Math.min(lv.W - 1, Math.floor(x1 / T)); x++)
          if (at(x, y) === TL.LIQUID) {
            c.fillStyle = th.liquid.body;
            const top = at(x, y - 1) === TL.LIQUID ? 0 : 8 + Math.sin(st.time * 2 + x) * 2;
            c.globalAlpha = 0.9;
            c.fillRect(x * T, y * T + top, T + 0.5, T - top + 0.5);
            c.globalAlpha = 1;
          }
    },
    dispose() {},
  };
}
