// ステージの定義(文字の地図)を読み込んで、当たり判定に使う形へ変換する。
import { T } from './consts.ts';

/** タイルの種類 */
export const TL = {
  EMPTY: 0,
  SOLID: 1, // # ふつうの地面・壁(つかめる)
  ONEWAY: 2, // = すり抜け床
  ICE: 3, // i
  CONV_L: 4, // (
  CONV_R: 5, // )
  SLICK: 6, // X つるつるの壁(つかめない)
  SPIKE_U: 7, // ^
  SPIKE_D: 8, // v
  SPIKE_L: 9, // { 左向き
  SPIKE_R: 10, // } 右向き
  LIQUID: 11, // ~ 落ちたらやられる(溶岩・川など)
  FLIP_R: 12, // r 朱の足場
  FLIP_B: 13, // b 青緑の足場
  MAG_N: 14, // N 朱の磁石面
  MAG_S: 15, // S 青緑の磁石面
  IRON: 16, // M 鉄
  PORTAL: 17, // P 穴を開けられる白い面
  PEG: 18, // p 縄だけが引っかかる杭
} as const;

const LEGEND: Record<string, number> = {
  '.': 0,
  ' ': 0,
  '#': TL.SOLID,
  '=': TL.ONEWAY,
  i: TL.ICE,
  '(': TL.CONV_L,
  ')': TL.CONV_R,
  X: TL.SLICK,
  '^': TL.SPIKE_U,
  v: TL.SPIKE_D,
  '{': TL.SPIKE_L,
  '}': TL.SPIKE_R,
  '~': TL.LIQUID,
  r: TL.FLIP_R,
  b: TL.FLIP_B,
  N: TL.MAG_N,
  S: TL.MAG_S,
  M: TL.IRON,
  P: TL.PORTAL,
  p: TL.PEG,
};
/** 種類ごとの性質 */
const IS_SOLID = new Uint8Array(32);
for (const k of [TL.SOLID, TL.ICE, TL.CONV_L, TL.CONV_R, TL.SLICK, TL.MAG_N, TL.MAG_S, TL.IRON, TL.PORTAL]) IS_SOLID[k] = 1;
export const isSolidCode = (c: number): boolean => IS_SOLID[c] === 1;

/** 縁の力の組み合わせ。灯籠(区画の頭)で切り替えられる */
export interface Rules {
  flip?: boolean | { clap?: boolean }; // 1章 跳ね: 跳ぶたびに朱と青緑が入れ替わる
  rope?: boolean | { len?: number }; // 2章 縄
  see?: boolean; // 3章 目
  size?: boolean | { pow?: number }; // 4章 重さ(pow: 力まわし)
  mag?: boolean; // 5章 磁
  sky?: boolean | { c?: number; sock?: number; cap?: number; wrap?: [number, number]; free?: number }; // 6章 天地(ヅレの重力が逆)
  bomb?: boolean; // 7章 荷
  portal?: boolean; // 8章 穴
  robo?: boolean | { mode?: string }; // 9章 体(walk step cart climb)
  moji?: string; // 終章: 縁が替わるときに大きく出す一文字
  [k: string]: any;
}

/**
 * 部品の定義。t が種類。ほかの項目は種類ごとに違う。どの部品にも使える項目:
 *   dx dy   文字の位置からのずれ(タイル)
 *   see     0/1 = その人の画面にだけ見える(当たりは2人とも同じ)
 *   only    0/1 = その人にだけ固い(もう片方は素通り)
 *   pats    [0,2] = 区画の型がその番号のときだけ存在する
 *   pos     [[dx,dy],…] = 型の番号ごとの位置のずれ(タイル)
 */
export interface EntDef {
  t: string;
  [k: string]: any;
}
/**
 * 区画でのカメラ。
 *   me=自分を追う(標準) both=2人の中点を2人とも同じ枠で見る fix=区画全体が入る所で動かない
 *   [x,y,w,h]=区画の中のその範囲(タイル)を映して動かない
 */
export type CamMode = 'me' | 'both' | 'fix' | [number, number, number, number];
/** 独自の文字に割り当てるタイル。see: 0/1 = その人の画面にだけ見える */
export interface TileDef {
  as: string;
  see?: 0 | 1;
}
export interface SectionDef {
  /** 文字の地図。1文字=1タイル。どの行も同じ長さ(短い行は右を空白で補う) */
  map: string;
  ents?: Record<string, EntDef>;
  tiles?: Record<string, TileDef>;
  /** この区画の灯籠がともったら適用する縁 */
  rules?: Rules;
  /** 灯籠がともったときに出る短い一言(任意) */
  hint?: string;
  /** 前の区画に対する縦(横並びのとき)・横(縦積みのとき)のずれ。タイル数 */
  shift?: number;
  /** 横並び(dir:'h')のステージで、この区画だけ前の区画の真下に置く(落ちて次へ進む所)。shift は横のずれになる */
  below?: boolean;
  /** この区画での画面の引き(1が標準、0.8で広く映る) */
  zoom?: number;
  cam?: CamMode;
  /** 型の数。灯籠からやり直すたびに、直前と違う型を選び直す(部品の pats と pos が変わる) */
  pats?: number;
  /** この区画だけの、章の仕組みへ渡す設定 */
  opt?: Record<string, any>;
}
export interface StageDef {
  id: string; // 例 '1-3'
  ch: number; // 章(0=序章, 10=終章, 11=無限塔)
  name: string;
  /** h=左から右へ並べる / v=下から上へ積む */
  dir?: 'h' | 'v';
  theme: string;
  music: string;
  rules?: Rules;
  sections: SectionDef[];
  /** ムスビさまの一言。1行1画面 */
  intro?: string[];
  outro?: string[];
  /** 金メダルの目安 */
  par?: { time: number; deaths: number };
  boss?: boolean;
  /** カメラをふだんより上へずらす量(px)。登るステージで、頭の上を広く見せたいとき */
  up?: number;
  /** 境内(ハブ)。ゴールもやり直しもない */
  hub?: boolean;
  /** 章の仕組みへ渡す自由な設定 */
  opt?: Record<string, any>;
}

export interface Section {
  i: number;
  x: number; // px
  y: number;
  w: number;
  h: number;
  spawn: [{ x: number; y: number }, { x: number; y: number }]; // 足元中央
  rules: Rules;
  hint: string;
  zoom: number;
  cam: CamMode;
  pats: number;
  opt: Record<string, any>;
}
export interface Corner {
  x: number;
  y: number;
  qx: number; // 中身(固い側)の向き
  qy: number;
}
export interface Level {
  def: StageDef;
  id: string;
  W: number; // タイル数
  H: number;
  t: Uint8Array;
  /** 0=両方に見える 1=ミチだけ 2=ヅレだけ */
  see: Uint8Array;
  ents: (EntDef & { x: number; y: number; sec: number; ch0: string })[];
  secs: Section[];
  corners: Map<number, Corner[]>; // 縄が引っかかる角。キーは格子点
  guCount: number;
  hasSee: boolean;
}

export class LevelError extends Error {}

export function compileStage(def: StageDef): Level {
  const dir = def.dir ?? 'h';
  const grids = def.sections.map((s, si) => {
    const rows = s.map.replace(/^\n+|\n\s*$/g, '').split('\n').map((r) => r.replace(/\s+$/, ''));
    const w = Math.max(...rows.map((r) => r.length));
    if (!rows.length || !w) throw new LevelError(`${def.id} 区画${si + 1}: 地図が空`);
    return { rows: rows.map((r) => r.padEnd(w, '.')), w, h: rows.length };
  });
  // 区画の置き場所を決める
  const at: { x: number; y: number }[] = [];
  if (dir === 'h') {
    let x = 0;
    let y = 0;
    grids.forEach((g, i) => {
      if (i > 0 && def.sections[i].below) {
        x = at[i - 1].x + (def.sections[i].shift ?? 0);
        y += grids[i - 1].h;
      } else y = i === 0 ? 0 : y + (def.sections[i].shift ?? 0);
      at.push({ x, y });
      x += g.w;
    });
  } else {
    let y = 0;
    let x = 0;
    grids.forEach((g, i) => {
      x = i === 0 ? 0 : x + (def.sections[i].shift ?? 0);
      y -= g.h;
      at.push({ x, y });
    });
  }
  const minX = Math.min(...at.map((a) => a.x));
  const minY = Math.min(...at.map((a) => a.y));
  at.forEach((a) => {
    a.x -= minX;
    a.y -= minY;
  });
  const W = Math.max(...at.map((a, i) => a.x + grids[i].w));
  const H = Math.max(...at.map((a, i) => a.y + grids[i].h));
  const t = new Uint8Array(W * H);
  const see = new Uint8Array(W * H);
  const ents: Level['ents'] = [];
  const secs: Section[] = [];
  let gu = 0;
  let rules: Rules = { ...(def.rules ?? {}) };
  let hasSee = false;

  def.sections.forEach((s, si) => {
    const g = grids[si];
    const o = at[si];
    if (s.rules) rules = { ...rules, ...s.rules };
    let p1: { x: number; y: number } | null = null;
    let p2: { x: number; y: number } | null = null;
    let lan: { x: number; y: number } | null = null;
    for (let r = 0; r < g.h; r++)
      for (let c = 0; c < g.w; c++) {
        const chr = g.rows[r][c];
        const X = o.x + c;
        const Y = o.y + r;
        const px = X * T;
        const py = Y * T;
        const add = (d: EntDef) => ents.push({ ...d, x: px + (d.dx ?? 0) * T, y: py + (d.dy ?? 0) * T, sec: si, ch0: chr });
        if (s.ents && chr in s.ents) {
          // 具を独自の文字で置いたとき(see などを付けたいとき)も、通し番号を振る
          add(s.ents[chr].t === 'gu' && s.ents[chr].n === undefined ? { ...s.ents[chr], n: gu++ } : s.ents[chr]);
          continue;
        }
        if (s.tiles && chr in s.tiles) {
          const td = s.tiles[chr];
          const code = LEGEND[td.as];
          if (code === undefined) throw new LevelError(`${def.id} 区画${si + 1}: tiles の '${chr}' の as:'${td.as}' は不明なタイル`);
          t[Y * W + X] = code;
          if (td.see !== undefined) {
            see[Y * W + X] = td.see + 1;
            hasSee = true;
          }
          continue;
        }
        if (chr in LEGEND) {
          t[Y * W + X] = LEGEND[chr];
          continue;
        }
        const foot = { x: px + T / 2, y: py + T };
        switch (chr) {
          case '1':
            p1 = foot;
            break;
          case '2':
            p2 = foot;
            break;
          case 'C':
            lan = foot;
            add({ t: 'lantern', si });
            break;
          case 'G':
            add({ t: 'goal' });
            break;
          case '*':
            add({ t: 'gu', n: gu++ });
            break;
          case 'Y':
            add({ t: 'spring' });
            break;
          case 'x':
            add({ t: 'brk' });
            break;
          case 'c':
            add({ t: 'crumble' });
            break;
          default:
            throw new LevelError(`${def.id} 区画${si + 1} (${c},${r}): 不明な文字 '${chr}'。ents か tiles に定義してください`);
        }
      }
    if (!p1 && lan) p1 = { x: (lan as any).x - 18, y: (lan as any).y };
    if (!p2 && lan) p2 = { x: (lan as any).x + 18, y: (lan as any).y };
    if (!p1 || !p2) throw new LevelError(`${def.id} 区画${si + 1}: 出発点がない(1 と 2、または C を置く)`);
    if (si > 0 && !lan) throw new LevelError(`${def.id} 区画${si + 1}: 灯籠 C がない`);
    secs.push({ i: si, x: o.x * T, y: o.y * T, w: g.w * T, h: g.h * T, spawn: [p1, p2], rules, hint: s.hint ?? '', zoom: s.zoom ?? 1, cam: s.cam ?? 'me', pats: s.pats ?? 0, opt: s.opt ?? {} });
  });

  const lv: Level = { def, id: def.id, W, H, t, see, ents, secs, corners: new Map(), guCount: ents.reduce((n, e) => ((e.t === 'gu' || e.t === 'hangu') && e.n >= n ? e.n + 1 : n), gu), hasSee };
  buildCorners(lv);
  return lv;
}

export function tileAt(lv: Level, tx: number, ty: number): number {
  // 左右の外は壁、上と下の外は空
  if (tx < 0 || tx >= lv.W) return TL.SLICK;
  if (ty < 0 || ty >= lv.H) return TL.EMPTY;
  return lv.t[ty * lv.W + tx];
}

/** 縄が引っかかる凸の角と杭を拾い出す */
function buildCorners(lv: Level): void {
  const { W, H } = lv;
  const sol = (x: number, y: number) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return false;
    return IS_SOLID[lv.t[y * W + x]] === 1;
  };
  const put = (gx: number, gy: number, c: Corner) => {
    const k = gy * (W + 1) + gx;
    const a = lv.corners.get(k);
    if (a) a.push(c);
    else lv.corners.set(k, [c]);
  };
  const OFF = 1.5;
  for (let gy = 0; gy <= H; gy++)
    for (let gx = 0; gx <= W; gx++) {
      const a = sol(gx - 1, gy - 1);
      const b = sol(gx, gy - 1);
      const c = sol(gx - 1, gy);
      const d = sol(gx, gy);
      const n = +a + +b + +c + +d;
      const add = (qx: number, qy: number) => put(gx, gy, { x: gx * T - qx * OFF, y: gy * T - qy * OFF, qx, qy });
      if (n === 1) {
        if (a) add(-1, -1);
        if (b) add(1, -1);
        if (c) add(-1, 1);
        if (d) add(1, 1);
      } else if (n === 2 && a === d && b === c) {
        if (a) {
          add(-1, -1);
          add(1, 1);
        } else {
          add(1, -1);
          add(-1, 1);
        }
      }
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (lv.t[y * W + x] === TL.PEG) {
        const cx = x * T + T / 2;
        const cy = y * T + T / 2;
        const r = 7;
        for (const [sx, sy] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          put(x, y, { x: cx + sx * r, y: cy + sy * r, qx: -sx, qy: -sy });
      }
}

/** 範囲(px)に入る角を集める */
export function cornersIn(lv: Level, x0: number, y0: number, x1: number, y1: number, out: Corner[]): Corner[] {
  out.length = 0;
  const gx0 = Math.max(0, Math.floor(x0 / T) - 1);
  const gx1 = Math.min(lv.W, Math.ceil(x1 / T) + 1);
  const gy0 = Math.max(0, Math.floor(y0 / T) - 1);
  const gy1 = Math.min(lv.H, Math.ceil(y1 / T) + 1);
  for (let gy = gy0; gy <= gy1; gy++)
    for (let gx = gx0; gx <= gx1; gx++) {
      const a = lv.corners.get(gy * (lv.W + 1) + gx);
      if (a) for (const c of a) if (c.x >= x0 - 2 && c.x <= x1 + 2 && c.y >= y0 - 2 && c.y <= y1 + 2) out.push(c);
    }
  return out;
}

// ── ステージの登録簿 ──
const DEFS = new Map<string, StageDef>();
const LEVELS = new Map<string, Level>();
export function registerStage(d: StageDef): StageDef {
  DEFS.set(d.id, d);
  LEVELS.delete(d.id);
  return d;
}
/** 番号から毎回同じ物を作るステージ(無限塔)。id の頭が prefix なら、初めて要るときに make で作る */
const MAKERS: [string, (id: string) => StageDef][] = [];
export function registerMaker(prefix: string, make: (id: string) => StageDef): void {
  MAKERS.push([prefix, make]);
}
export function getLevel(id: string): Level {
  let l = LEVELS.get(id);
  if (!l) {
    const d = DEFS.get(id) ?? MAKERS.find(([p]) => id.startsWith(p))?.[1](id);
    if (!d) throw new LevelError(`ステージ ${id} が見つからない`);
    l = compileStage(d);
    LEVELS.set(id, l);
  }
  return l;
}
export function allStages(): StageDef[] {
  return [...DEFS.values()];
}
export const hasStage = (id: string): boolean => DEFS.has(id);
