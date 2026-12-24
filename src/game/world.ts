// ゲーム全体の盤面。2台で同じものを計算し続ける。素のデータだけ(SPEC 1章)。
import type { Look, ModeResult } from '../core/types.ts';
import type { PlatState } from '../plat/state.ts';

export interface StageRec {
  time: number; // 最短フレーム
  deaths: number; // 最少の道連れ
  medal: number; // 0〜3
  gu: number; // 集めた具(ビット)
  n: number; // クリアした回数
}
export interface MiniRec {
  /** 最高記録。-1 はまだ無し */
  best: number;
  /** 1 なら、小さいほど良い記録 */
  low: 0 | 1;
  medal: number;
  n: number;
  wins: [number, number];
}
/** 端末に保存し、つながったときに2人分を合わせる記録 */
export interface Progress {
  v: 1;
  stages: Record<string, StageRec>;
  minis: Record<string, MiniRec>;
  seen: Record<string, number>; // 見た会話
  tot: Record<string, [number, number]>; // 通算 [ミチ, ヅレ]
  tower: number; // 無限塔の最高階
  open: 0 | 1; // 1=全部の章をあける
}
export interface Person {
  name: string;
  look: Look;
}
export interface Award {
  who: 0 | 1;
  name: string;
  why: string;
}
/** 次に移る場面の指定 */
export type Req =
  | { t: 'hub'; at?: string; menu?: { kind: 'fair'; at: number } }
  | { t: 'stage'; id: string }
  | { t: 'mini'; id: string }
  | { t: 'fes' }
  | { t: 'tower'; next?: 1 }
  | { t: 'talk'; lines: string[]; then: Req; seen?: string }
  | { t: 'ending' };

export interface TalkScene {
  t: 'talk';
  lines: string[];
  i: number;
  k: number;
  then: Req;
}
export interface Menu {
  kind: 'chapter' | 'fair' | 'tower' | 'closet' | 'board';
  ch: number;
  /** それぞれのカーソル(pick.ts) */
  at: [number, number];
  k: number;
  ready: [number, number];
}
export interface HubScene {
  t: 'hub';
  s: PlatState;
  menu: Menu | null;
}
export interface StageScene {
  t: 'stage';
  id: string;
  s: PlatState;
  k: number;
  end: number;
}
export interface MiniScene {
  t: 'mini';
  id: string;
  phase: 'how' | 'count' | 'play' | 'end';
  /** 先の役をやる人。遊ぶたびに交代する */
  first: 0 | 1;
  k: number;
  ready: [number, number];
  m: any;
  res: ModeResult | null;
}
export interface TowerScene {
  t: 'tower';
  k: number;
  seed: number;
  /** 何本目の10階か(0から) */
  part: number;
  s: PlatState;
  /** 残っている堪忍袋の緒 */
  life: number;
  /** だれが何本切ったか */
  cut: [number, number];
  /** 最後に切れたときの k と、切った人(-1=2人とも・やり直し) */
  cutK: number;
  by: -1 | 0 | 1;
  /** 登り切った最高の階と、始める前の最高記録 */
  top: number;
  best: number;
  /** 0=登っている。緒が全部切れてからのフレーム */
  end: number;
}
export interface ResultScene {
  t: 'result';
  kind: 'stage' | 'mini' | 'tower' | 'fes';
  id: string;
  k: number;
  medal: number;
  best: 0 | 1;
  time: number;
  deaths: number;
  score: number;
  winner: -1 | 0 | 1;
  gu: number;
  guMax: number;
  /** 塔: それまでの最高の階 */
  old?: number;
  /** 縁日めぐりの締めくくり: 回った屋台と成績の控え */
  fes?: Fes;
  blame: [number, number];
  awards: Award[];
  /** それぞれのカーソル(pick.ts) */
  at: [number, number];
  ready: [number, number];
}
/** 縁日めぐり: おまかせの屋台を続けて回る。中身は meguri.ts */
export interface Fes {
  /** 回る屋台 */
  list: string[];
  /** 終わった屋台の成績 */
  got: { medal: number; winner: -1 | 0 | 1 }[];
}
/** エンディング。中身は ending.ts */
export interface EndingScene {
  t: 'ending';
  /** 場面の番号と、そこに入ってからのフレーム */
  ph: number;
  k: number;
  /** 台詞の行 */
  i: number;
  /** 結び目ごとの、2人のズレ(フレーム) */
  knot: number[];
  /** 帰り道の盤面 */
  s: PlatState | null;
  /** 橋からぶら下がった人。how: 0=迷い中 1=引き上げた 2=何もしなかった */
  hang: 0 | 1;
  how: 0 | 1 | 2;
  /** 今のせりふの番号と、残りフレーム */
  say: [number, number];
  sayT: [number, number];
  /** 夜空の2人・線香花火の横の位置と速さ */
  x: [number, number];
  v: [number, number];
  /** 打ち上げた花火。c=ボタン big=2人で合わせた大玉 n=通し番号 */
  fw: { x: number; y: number; t: number; c: number; big: 0 | 1; n: number; i: 0 | 1 }[];
  tap: { i: 0 | 1; c: number; t: number; n: number }[];
  /** 線香花火の火玉の大きさ、残りの本数、揺れ、くっついてからのフレーム */
  ball: [number, number];
  left: [number, number];
  sway: [number, number];
  one: number;
}
export type Scene = TalkScene | HubScene | StageScene | MiniScene | TowerScene | ResultScene | EndingScene;

/** 一時停止。左に項目、右にしおり(siori/) */
export interface Pause {
  by: 0 | 1;
  /** 選んでいる項目 */
  sel: number;
  /** 止めてからのフレーム */
  t: number;
  /** 0=項目を選んでいる(しおりは勝手に進む) 1=しおりの中 */
  on: 0 | 1;
  /** しおりのページと、その中の動き(どちらも、いま見られる物の何番目か) */
  pg: number;
  mv: number;
  /** その見本が始まってからのフレーム */
  mt: number;
}
export interface World {
  f: number;
  rng: number;
  /** 前のフレームの入力 [ミチ, ヅレ] */
  p: [number, number];
  /** 1 なら、席0の人がヅレを動かす */
  swap: 0 | 1;
  /** 席(つないだ側・呼ばれた側)ごとの名前と衣装 */
  who: [Person, Person];
  prog: Progress;
  /** 記録が変わるたびに増える。端末への保存の合図 */
  progN: number;
  scene: Scene;
  /** 場面の通し番号。画面側の記憶を作り直す合図 */
  n: number;
  wipe: { k: number; to: Req } | null;
  /** せーの! t=経過、by=言った人、a=2人のAが「ハイ!」から何フレームずれたか(まだなら NO_TAP) */
  call: { t: number; by: 0 | 1; a: [number, number] } | null;
  pause: Pause | null;
  /** 直前の結果発表で出た賞の名前 */
  aw: string[];
  /** 席ごとの、おでこの札(Look.fuda)。結果発表で貼り替える */
  fuda: [number, number];
  /** 縁日めぐりの途中なら、その進み具合 */
  fes: Fes | null;
  /** 1 なら、機械の相方と屋台だけを試している。記録は残らない */
  solo?: 1;
}
export const NO_TAP = 999;

export const newProgress = (): Progress => ({ v: 1, stages: {}, minis: {}, seen: {}, tot: {}, tower: 0, open: 0 });

/** 新しい記録 n の方が良いか */
export const betterScore = (r: { best: number; low: 0 | 1 }, n: number): boolean => n >= 0 && (r.best < 0 || (r.low ? n < r.best : n > r.best));

/** 2人の記録を合わせる。どちらかができたことは、できたことにする */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const o = newProgress();
  const keys = <V>(x: Record<string, V>, y: Record<string, V>) => [...new Set([...Object.keys(x), ...Object.keys(y)])].sort();
  for (const k of keys(a.stages, b.stages)) {
    const p = a.stages[k];
    const q = b.stages[k];
    if (!p || !q) o.stages[k] = { ...(p ?? q) };
    else o.stages[k] = { time: p.time && q.time ? Math.min(p.time, q.time) : p.time || q.time, deaths: Math.min(p.deaths, q.deaths), medal: Math.max(p.medal, q.medal), gu: p.gu | q.gu, n: Math.max(p.n, q.n) };
  }
  for (const k of keys(a.minis, b.minis)) {
    const p = a.minis[k];
    const q = b.minis[k];
    if (!p || !q) {
      const r = p ?? q;
      o.minis[k] = { ...r, wins: [r.wins[0], r.wins[1]] };
    } else o.minis[k] = { best: betterScore(p, q.best) ? q.best : p.best, low: p.low, medal: Math.max(p.medal, q.medal), n: Math.max(p.n, q.n), wins: [Math.max(p.wins[0], q.wins[0]), Math.max(p.wins[1], q.wins[1])] };
  }
  for (const k of keys(a.seen, b.seen)) o.seen[k] = 1;
  for (const k of keys(a.tot, b.tot)) {
    const p = a.tot[k] ?? [0, 0];
    const q = b.tot[k] ?? [0, 0];
    o.tot[k] = [Math.max(p[0], q[0]), Math.max(p[1], q[1])];
  }
  o.tower = Math.max(a.tower, b.tower);
  o.open = (a.open | b.open) as 0 | 1;
  return o;
}
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const pair = (v: unknown): [number, number] => (Array.isArray(v) ? [num(v[0]), num(v[1])] : [0, 0]);
/** 外から来た記録(端末の保存・相方の送信)を、壊れていても安全な形に直す */
export function cleanProgress(x: unknown): Progress {
  const o = newProgress();
  if (!x || typeof x !== 'object') return o;
  const p = x as any;
  const each = (v: unknown, f: (k: string, e: any) => void) => {
    if (v && typeof v === 'object') for (const k of Object.keys(v).slice(0, 400)) if (/^[\w-]{1,24}$/.test(k)) f(k, (v as any)[k] ?? {});
  };
  each(p.stages, (k, e) => {
    o.stages[k] = { time: num(e.time, 999999), deaths: num(e.deaths), medal: Math.min(3, Math.max(0, num(e.medal))), gu: num(e.gu) | 0, n: num(e.n, 1) };
  });
  each(p.minis, (k, e) => {
    o.minis[k] = { best: num(e.best, -1), low: e.low ? 1 : 0, medal: Math.min(3, Math.max(0, num(e.medal))), n: num(e.n, 1), wins: pair(e.wins) };
  });
  each(p.seen, (k) => {
    o.seen[k] = 1;
  });
  each(p.tot, (k, e) => {
    o.tot[k] = pair(e);
  });
  o.tower = num(p.tower);
  o.open = p.open ? 1 : 0;
  return o;
}
/** 名前は10文字まで。改行などの制御文字は落とす */
export function cleanName(s: unknown, d: string): string {
  const t = typeof s === 'string' ? [...s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f]/g, '').trim()].slice(0, 10).join('') : '';
  return t || d;
}
export function cleanPerson(x: any, d: string): Person {
  const hat = num(x?.look?.hat);
  return { name: cleanName(x?.name, d), look: { hat: hat >= 0 && hat < 64 ? hat | 0 : 0, color: 0 } };
}

export function newWorld(seed: number, who: [Person, Person], prog: Progress, swap: 0 | 1, first: Scene): World {
  return { f: 0, rng: seed >>> 0, p: [0, 0], swap, who, prog, progN: 0, scene: first, n: 1, wipe: null, call: null, pause: null, aw: [], fuda: [0, 0], fes: null };
}
/** ミチ・ヅレの順の名前 */
export const heroName = (w: World, i: 0 | 1): string => w.who[(i ^ w.swap) as 0 | 1].name;
export const heroLook = (w: World, i: 0 | 1): Look => w.who[(i ^ w.swap) as 0 | 1].look;
