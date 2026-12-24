// 盤面を文字で描く。画像なしで状況を確かめるための道具。
import { T } from './consts.ts';
import { TL, getLevel } from './level.ts';
import { flipActive } from './phys.ts';
import type { PlatState } from './state.ts';

const CH: Record<number, string> = {
  0: '·', 1: '#', 2: '=', 3: 'i', 4: '(', 5: ')', 6: 'X', 7: '^', 8: 'v', 9: '{', 10: '}', 11: '~', 12: 'r', 13: 'b', 14: 'N', 15: 'S', 16: 'M', 17: 'P', 18: 'p',
};
const ECH: Record<string, string> = {
  lantern: 'C', goal: 'G', gu: '*', spring: 'Y', crumble: 'c', brk: 'x', mover: '-', fall: '-', pan: '-', plank: '/', btn: 'o', door: '|', saw: '@', dart: 'd', arrow: '>', laser: 'l', press: 'H', boulder: 'O', box: 'B', key: 'k', lock: '|', cannon: 'n', walker: 'w', flyer: 'f',
};
/** 2人のまわり(または指定範囲)を文字で返す。M=ミチ Z=ヅレ */
export function asciiView(s: PlatState, o: { w?: number; h?: number; full?: boolean } = {}): string {
  const lv = getLevel(s.id);
  const w = o.full ? lv.W : o.w ?? 48;
  const h = o.full ? lv.H : o.h ?? 18;
  const cx = (s.h[0].x + s.h[1].x) / 2 / T;
  const cy = (s.h[0].y + s.h[1].y) / 2 / T;
  const x0 = o.full ? 0 : Math.max(0, Math.min(lv.W - w, Math.round(cx - w / 2)));
  const y0 = o.full ? 0 : Math.max(0, Math.min(lv.H - h, Math.round(cy - h / 2)));
  const g: string[][] = [];
  for (let y = 0; y < h; y++) {
    g.push([]);
    for (let x = 0; x < w; x++) {
      const tx = x + x0;
      const ty = y + y0;
      const c = tx < lv.W && ty < lv.H ? lv.t[ty * lv.W + tx] : 0;
      let q = CH[c] ?? '?';
      if ((c === TL.FLIP_R || c === TL.FLIP_B) && flipActive(s, c)) q = q.toUpperCase() === 'R' ? 'R' : 'D';
      g[y].push(q);
    }
  }
  const put = (px: number, py: number, pw: number, ph: number, ch: string) => {
    for (let y = Math.floor(py / T); y <= Math.floor((py + ph - 1) / T); y++)
      for (let x = Math.floor(px / T); x <= Math.floor((px + pw - 1) / T); x++) if (g[y - y0]?.[x - x0] !== undefined) g[y - y0][x - x0] = ch;
  };
  for (const e of s.e) if (!e.off && e.t !== 'zone' && e.t !== 'logic' && e.t !== 'fan' && e.t !== 'rise' && e.t !== 'chase') put(e.x, e.y, Math.max(1, e.w), Math.max(1, e.h), ECH[e.t] ?? 'E');
  put(s.h[0].x + 8, s.h[0].y + 17, 8, 8, 'M');
  put(s.h[1].x + 8, s.h[1].y + 17, 8, 8, 'Z');
  const sec = lv.secs[s.sec];
  const cols = Array.from({ length: w }, (_, x) => ((x + x0 - sec.x / T) % 10 + 10) % 10).join('');
  const f = (n: number) => n.toFixed(2);
  const hd = (i: 0 | 1) => {
    const p = s.h[i];
    return `${i ? 'Z ヅレ' : 'M ミチ'} 列${f((p.x + p.w / 2 - sec.x) / T)} 行(足)${f(((p.g === 1 ? p.y + p.h : p.y) - sec.y) / T)} 速度(${f(p.vx)},${f(p.vy)}) 接地=${['空中', '地形', '部品', '相方'][p.on]} つかみ=${p.grab} 壁=${p.wall}`;
  };
  return `区画${s.sec + 1} フレーム${s.f} (列は区画の左端が0。上の数字は列の1の位)\n    ${cols}\n${g.map((r, y) => String(y + y0 - sec.y / T).padStart(3) + ' ' + r.join('')).join('\n')}\n${hd(0)}\n${hd(1)}`;
}
