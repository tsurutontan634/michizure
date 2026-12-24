// 無限塔。10階ぶんを1本のステージにまとめ、「種と何本目か」から毎回同じ物を作る。
// 部屋の型・選び方・湯の速さは docs/design/11-shusho-keidai-tou.md の5章。
//
// ■ 部屋の決まり: 幅30、x0 と x29 が壁。床の x12-17 はすり抜け床(下の階からの入口)。いちばん上の足場は x11-18。
//   C(灯籠)は x9 に置き、x8-10 の床には何も置かない。左右反転は文字と部品の両方を裏返す。
import { rnd, rndInt } from '../core/state.ts';
import type { HasRng } from '../core/state.ts';
import { registerMaker } from '../plat/level.ts';
import type { EntDef, Rules, SectionDef, StageDef } from '../plat/level.ts';

export const TOWER_FLOORS = 10;
/** 2人で共有する命(堪忍袋の緒)の本数 */
export const TOWER_LIFE = 3;
const W = 30;
type Ents = Record<string, EntDef>;
export interface Room {
  key: string;
  name: string;
  hint: string;
  map: string[];
  ents: Ents;
  /** 上の階ほどきつくする。q は 0〜1 */
  hard?: (e: Ents, q: number, map: string[]) => void;
  rules?: Rules;
}
const lift = (w: number, up: number, ch: number): EntDef => ({ t: 'mover', w, dy: 1, path: [[0, 0], [0, -up]], spd: 2, wait: 60, mode: 'pingpong', ch });
const door = (ch: number): EntDef => ({ t: 'door', ch, w: 3, h: 1, dir: 'right' });
const mix = (a: number, b: number, q: number): number => Math.round(a + (b - a) * q);
/** 地図の y 行目の x0〜x1 を書きかえる */
const paint = (m: string[], y: number, x0: number, x1: number, c: string): void => {
  m[y] = m[y].slice(0, x0) + c.repeat(x1 - x0 + 1) + m[y].slice(x1 + 1);
};

export const ROOMS: Room[] = [
  {
    key: 'kata', name: '肩車の棚', hint: '高い棚。1人では届かない',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#........==..................#',
      '#....b.......................#',
      '#.#####......................#',
      '#............................#',
      '#............................#',
      '#......l.C...................#',
      '##############################',
    ],
    ents: { b: { t: 'btn', ch: 1, mode: 'once' }, l: lift(2, 4, 1) },
    hard: (e, q) => { e.l.wait = mix(60, 30, q); },
  },
  {
    key: 'omoi', name: '重い踏み板', hint: '2人で踏む。足場はすぐ消える',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#.................p..........#',
      '#............................#',
      '#............................#',
      '#......................p.....#',
      '#............................#',
      '#............................#',
      '#................p...........#',
      '#............................#',
      '#n.b.....C...................#',
      '##############################',
    ],
    ents: {
      b: { t: 'btn', w: 2, ch: 1, mode: 'timed', time: 420, heavy: true },
      n: { t: 'logic', op: 'not', in: [1], ch: 2 },
      p: { t: 'door', ch: 2, w: 4, h: 1, dir: 'right', spd: 8 },
    },
    hard: (e, q) => { e.b.time = mix(420, 330, q); },
  },
  {
    key: 'yukado', name: '互い違いの床戸', hint: '乗っている間だけ、相方の戸が開く',
    map: [
      '#............................#',
      '#.....................E......#',
      '#########g..######f..#########',
      '#.............##.............#',
      '#.............##.............#',
      '#........===..##..===........#',
      '#.....D.......##.....B.......#',
      '###e..##################d..###',
      '#............................#',
      '#............................#',
      '#..===..................===..#',
      '#......A.C...................#',
      '##############################',
    ],
    ents: { d: door(1), e: door(2), f: door(3), g: door(4), A: { t: 'btn', ch: 1 }, B: { t: 'btn', ch: 2 }, D: { t: 'btn', ch: 3 }, E: { t: 'btn', ch: 4 } },
  },
  {
    key: 'bane', name: 'せーのバネ', hint: '左右のバネで跳び、天井のボタンを同時に',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#..###..................###..#',
      '#...a....................b...#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#g..y....C...l...........y...#',
      '##############################',
    ],
    ents: {
      y: { t: 'spring', pow: 14.5 },
      a: { t: 'btn', side: 'U', mode: 'timed', time: 40, ch: 1 },
      b: { t: 'btn', side: 'U', mode: 'timed', time: 40, ch: 2 },
      g: { t: 'logic', op: 'latch', in: [1, 2], ch: 3 },
      l: lift(4, 8, 3),
    },
    hard: (e, q) => { e.a.time = e.b.time = mix(40, 24, q); },
  },
  {
    key: 'taiho', name: '人間大砲', hint: '1人が弾、1人が点火',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#............................#',
      '#...........b................#',
      '#.......######.....#####.....#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#.....k..C..............l....#',
      '##############################',
    ],
    ents: { k: { t: 'cannon', ang: -80, pow: 15, fuse: 'partner' }, b: { t: 'btn', ch: 1, mode: 'once' }, l: lift(3, 6, 1) },
    hard: (_e, q, m) => { if (q >= 1) paint(m, 5, 8, 8, '.'); },
  },
  {
    key: 'uchiage', name: '打ち上げ', hint: '棚からシーソーへ落ちて、相方を打ち上げる',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#............................#',
      '#.......................b....#',
      '#...................######...#',
      '#............................#',
      '#.....####...................#',
      '#............................#',
      '#............................#',
      '#.###........................#',
      '#........C..s.............l..#',
      '##############################',
    ],
    ents: { s: { t: 'seesaw', w: 6 }, b: { t: 'btn', ch: 1, mode: 'once' }, l: lift(3, 7, 1) },
    hard: (_e, q, m) => { if (q >= 1) paint(m, 5, 25, 25, '.'); },
  },
  {
    key: 'kaze', name: '風の番人', hint: '踏んでいる間だけ、風が吹く',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#............................#',
      '#...................c........#',
      '#..................####......#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#...b....C..............f....#',
      '##############################',
    ],
    ents: { b: { t: 'btn', ch: 1 }, c: { t: 'btn', ch: 1 }, f: { t: 'fan', w: 4, h: 9, dy: -8, fy: -1, max: 6, ch: 1 } },
    hard: (_e, q, m) => { if (q >= 1) paint(m, 5, 19, 19, '.'); },
  },
  {
    key: 'futari', name: '二人乗り', hint: '2人乗ると上がる。跳ぶと、止まる',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#........................b...#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#...a........................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#........C...l...............#',
      '##############################',
    ],
    ents: {
      l: { t: 'mover', w: 3, path: [[0, 0], [0, -11]], spd: 1.3, mode: 'ride', need: 2, wait: 30, back: 1 },
      a: { t: 'saw', r: 0.7, path: [[0, 0], [21, 0]], spd: 2.2, wait: 0 },
      b: { t: 'saw', r: 0.7, path: [[0, 0], [-21, 0]], spd: 2.6, wait: 0 },
    },
    hard: (e, q) => { e.a.spd = 2.2 + 0.8 * q; e.b.spd = 2.6 + 0.8 * q; },
  },
  {
    key: 'kuzure', name: '崩れ階段', hint: '上で2人そろうと、戸が開く',
    map: [
      '#...........d................#',
      '#..........z.................#',
      '#..........=========.........#',
      '#..................c.........#',
      '#............................#',
      '#............................#',
      '#......................c.....#',
      '#............................#',
      '#............................#',
      '#...................c........#',
      '#............................#',
      '#........C...................#',
      '##############################',
    ],
    ents: {
      c: { t: 'crumble', w: 3, delay: 36 },
      d: { t: 'door', w: 6, h: 1, dir: 'left', ch: 1 },
      z: { t: 'zone', w: 8, h: 2, dy: -1, need: 2, latch: true, ch: 1 },
    },
    hard: (e, q) => { e.c.delay = mix(36, 28, q); },
  },
  {
    key: 'hashigo', name: 'そろい梯子', hint: 'そろって跳ぶ。ずれると、足場が消える',
    map: [
      '#............................#',
      '#............................#',
      '#..........========..........#',
      '#......rrrr........rrrr......#',
      '#............................#',
      '#............................#',
      '#.rrrr..................rrrr.#',
      '#............................#',
      '#............................#',
      '#......rrrr........rrrr......#',
      '#............................#',
      '#........C...................#',
      '##############################',
    ],
    ents: {},
    rules: { flip: { clap: false } },
  },
];
export const roomOf = (key: string): Room => ROOMS.find((r) => r.key === key)!;

const WIDE: Record<string, number> = { mover: 3, fan: 3, seesaw: 6 };
/** 部品の定義を左右反転する。文字の位置は呼ぶ側で裏返す */
function mirrorEnt(d: EntDef): EntDef {
  const o: EntDef = { ...d };
  if (d.t !== 'saw' && d.t !== 'cannon') o.dx = -((d.dx ?? 0) + (d.w ?? WIDE[d.t] ?? 1) - 1);
  if (d.path) o.path = d.path.map(([x, y]: [number, number]) => [-x, y]);
  if (d.ang !== undefined) o.ang = -180 - d.ang;
  if (d.dir === 'left') o.dir = 'right';
  else if (d.dir === 'right') o.dir = 'left';
  return o;
}
const mirrorRow = (r: string): string => [...r].reverse().join('');

export interface Floor {
  /** 階(1から) */
  n: number;
  key: string;
  mir: 0 | 1;
  /** 重ねる縁 */
  over: '' | 'rope' | 'see';
  q: number;
  /** 湯の速さ。0 は無し */
  rise: number;
}
/** 階ごとの決まり */
export function bandOf(n: number): { pool: string[]; over: Floor['over']; rise: number; q: number } {
  const keys = (a: number, b: number) => ROOMS.slice(a, b).map((r) => r.key);
  const rope = ['kata', 'omoi', 'futari']; // 縄をつけても通れると確かめた部屋
  const q = n <= 10 ? 0 : n <= 20 ? 0.5 : 1;
  if (n <= 5) return { pool: keys(0, 4), over: '', rise: 0, q };
  if (n <= 10) return { pool: keys(0, 7), over: '', rise: 0.16, q };
  if (n <= 15) return { pool: rope, over: 'rope', rise: 0.18, q };
  if (n <= 20) return { pool: keys(0, 9), over: 'see', rise: 0.2, q };
  if (n <= 25) return { pool: keys(0, 10), over: '', rise: 0.22, q };
  const b = Math.floor((n - 26) / 5);
  const over = (['rope', 'see', ''] as const)[b % 3];
  return { pool: over === 'rope' ? rope : keys(0, over ? 9 : 10), over, rise: Math.min(0.36, 0.24 + b * 0.02), q };
}
/** part 本目(0から)の10階ぶんの部屋を選ぶ。直前の2階(候補が少ないときは1階)に出た部屋は選ばない */
export function floorsOf(seed: number, part: number): Floor[] {
  const g: HasRng = { rng: (seed * 2654435 + 97) >>> 0 };
  const all: Floor[] = [];
  for (let n = 1; n <= (part + 1) * TOWER_FLOORS; n++) {
    const { pool, over, rise, q } = bandOf(n);
    const last = all.slice(pool.length > 3 ? -2 : -1).map((f) => f.key);
    const can = pool.filter((k) => !last.includes(k));
    all.push({ n, key: can[rndInt(g, can.length)], mir: rnd(g) < 0.5 ? 1 : 0, over, q, rise });
  }
  return all.slice(-TOWER_FLOORS);
}

/** 目の階: 足場とボタンの半分を、片方の画面だけに見せる。床・壁・入口・いちばん上の足場は2人とも見える */
function hide(map: string[], ents: Ents, g: HasRng): { map: string[]; ents: Ents; tiles: NonNullable<SectionDef['tiles']> } {
  const tiles: NonNullable<SectionDef['tiles']> = {};
  const rows = map.map((r) => [...r]);
  let who = rndInt(g, 2) as 0 | 1;
  let code = 0x3041; // 部屋の文字と重ならない所から使う
  // 宙に浮いた足場を、つながりごとに拾う
  for (let y = 3; y < rows.length - 1; y++)
    for (let x = 2; x < W - 2; x++) {
      const c = rows[y][x];
      if ((c !== '#' && c !== '=') || rows[y][x - 1] === c) continue;
      let e = x;
      while (e < W - 1 && rows[y][e] === c) e++;
      if (e - x > 6 || rows[y - 1].slice(x, e).includes('#') || rows[y + 1].slice(x, e).includes('#')) continue;
      if (rnd(g) < 0.75) {
        const ch = String.fromCharCode(code++);
        tiles[ch] = { as: c, see: who };
        for (let i = x; i < e; i++) rows[y][i] = ch;
        who = who ? 0 : 1;
      }
      x = e;
    }
  const o: Ents = {};
  for (const k in ents) {
    const d = ents[k];
    const show = d.t === 'logic' || d.t === 'zone' || d.t === 'seesaw' || d.t === 'cannon';
    if (show || rnd(g) < 0.35) o[k] = d;
    else {
      o[k] = { ...d, see: who };
      who = who ? 0 : 1;
    }
  }
  return { map: rows.map((r) => r.join('')), ents: o, tiles };
}

/** 信号の番号は塔の中で共通なので、階ごとに10ずつずらす */
export const chOf = (si: number, ch: number): number => (si + 1) * 10 + ch;
/** 1階ぶんの区画を組み立てる。si=塔の中で下から何番目の区画か */
function floorSection(f: Floor, si: number, g: HasRng): SectionDef {
  const room = roomOf(f.key);
  let map = [...room.map];
  let ents: Ents = {};
  for (const k in room.ents) {
    const d = (ents[k] = { ...room.ents[k] });
    if (d.ch !== undefined) d.ch = chOf(si, d.ch);
    if (d.in) d.in = d.in.map((c: number) => chOf(si, c));
  }
  room.hard?.(ents, f.q, map);
  if (f.mir) {
    map = map.map(mirrorRow);
    for (const k in ents) ents[k] = mirrorEnt(ents[k]);
  }
  if (si > 0) paint(map, map.length - 1, 12, 17, '=');
  let tiles: SectionDef['tiles'];
  if (f.over === 'see') ({ map, ents, tiles } = hide(map, ents, g));
  const rules: Rules = { rope: f.over === 'rope', see: f.over === 'see', flip: room.rules?.flip ?? false };
  return { map: map.join('\n'), ents, ...(tiles ? { tiles } : {}), rules, hint: room.hint };
}
const LANDING = [
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#........C.............G.....#',
  '############======############',
];

export function buildTower(id: string, floors: Floor[], seed: number): StageDef {
  const g: HasRng = { rng: (seed ^ 0x5bd1e995) >>> 0 };
  const sections = floors.map((f, i) => floorSection(f, i, g));
  // 湯は、最初に湧く階に1つだけ置く。灯籠がともるたび、その10タイル下から始まる
  const at = floors.findIndex((f) => f.rise > 0);
  if (at >= 0) {
    const s = sections[at];
    const rows = s.map.split('\n');
    rows[0] = '#' + '湯' + rows[0].slice(2);
    s.map = rows.join('\n');
    s.ents = { ...s.ents, 湯: { t: 'rise', dy: 400, keep: 10, catchup: 1, to: 9999, kind: 'lava', spds: [...floors.map((f) => f.rise), floors[floors.length - 1].rise] } };
  }
  sections.push({ map: LANDING.join('\n'), rules: { rope: false, see: false, flip: false }, hint: '踊り場。堪忍袋の緒が、1本もどる' });
  return { id, ch: 11, name: '無限塔', dir: 'v', up: 104, theme: 'tower', music: 'tower', sections };
}

export const towerId = (seed: number, part: number): string => `tw-${seed}-${part}`;
registerMaker('tw-', (id) => {
  const [, seed, part] = id.split('-').map(Number);
  return buildTower(id, floorsOf(seed, part), seed * 31 + part);
});
