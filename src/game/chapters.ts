// 章の並びと、開く条件
import { allStages } from '../plat/level.ts';
import type { StageDef } from '../plat/level.ts';
import type { Progress } from './world.ts';

export interface Chapter {
  ch: number;
  kan: string; // 章の一文字
  name: string; // 縁の名前
  sub: string; // 何が起きる章か(短く)
  ability: [string, string][]; // この章で使うキーと働き
}
export const CHAPTERS: Chapter[] = [
  { ch: 0, kan: '境', name: '序の縁', sub: 'まずは2人で歩く', ability: [['A', 'ジャンプ'], ['B', 'つかむ・投げる']] },
  { ch: 1, kan: '跳', name: '跳ねの縁', sub: '跳ぶたびに、足場が入れ替わる', ability: [['A', '跳ぶと入れ替わる'], ['B', 'ふんばる'], ['C', '柏手']] },
  { ch: 2, kan: '縄', name: '縄の縁', sub: '2人は1本の縄でつながっている', ability: [['B', 'ふんばる・壁につかまる'], ['C', '縄を引く']] },
  { ch: 3, kan: '目', name: '目の縁', sub: '見えているものが、2人で違う', ability: [['C', '指さす']] },
  { ch: 4, kan: '重', name: '重さの縁', sub: '大きさを2人で分け合う', ability: [['C', '相方から大きさをもらう']] },
  { ch: 5, kan: '磁', name: '磁の縁', sub: '引き合い、はじき合う', ability: [['C', '極を入れ替える']] },
  { ch: 6, kan: '天', name: '天地の縁', sub: '片方は天井を歩く', ability: [['C', '天地を入れ替える']] },
  { ch: 7, kan: '荷', name: '荷の縁', sub: '離せない荷物を、2人で運ぶ', ability: [['B', '持つ・投げる']] },
  { ch: 8, kan: '穴', name: '穴の縁', sub: '1人が1つずつ、穴を持つ', ability: [['C', '穴を撃つ']] },
  { ch: 9, kan: '体', name: '体の縁', sub: '1つの体を、2人で動かす', ability: [] },
  { ch: 10, kan: '結', name: '結びの縁', sub: '全部の縁が、いちどに来る', ability: [] },
];
export const chapterOf = (ch: number): Chapter => CHAPTERS.find((c) => c.ch === ch) ?? CHAPTERS[0];

let cache: Map<number, StageDef[]> | null = null;
/** 章のステージ(登録順) */
export function stagesOf(ch: number): StageDef[] {
  if (!cache) {
    cache = new Map();
    for (const d of allStages()) {
      if (d.hub || d.ch < 0) continue;
      const a = cache.get(d.ch);
      if (a) a.push(d);
      else cache.set(d.ch, [d]);
    }
    // 読み込まれた順ではなく、番号の順
    const no = (d: StageDef): number => Number(d.id.split('-')[1]);
    for (const l of cache.values()) l.sort((p, q) => no(p) - no(q));
  }
  return cache.get(ch) ?? [];
}
export const cleared = (p: Progress, id: string): boolean => (p.stages[id]?.n ?? 0) > 0;
export function chapterDone(p: Progress, ch: number): boolean {
  const s = stagesOf(ch);
  return s.length > 0 && s.every((d) => cleared(p, d.id));
}
/** 章を越えたか。3つ目のステージまで終えていれば、先へ進める(全部でなくてよい) */
export function chapterPassed(p: Progress, ch: number): boolean {
  const s = stagesOf(ch);
  return s.length > 0 && cleared(p, s[Math.min(2, s.length - 1)].id);
}
/** 越えた章の番号(境内のみやげと注連縄に使う) */
export const pastChapters = (p: Progress): number[] => CHAPTERS.filter((c) => c.ch >= 1 && c.ch <= 9 && chapterPassed(p, c.ch)).map((c) => c.ch);
/** 封じられた鳥居の前で出す、開け方 */
export function sealedWhy(p: Progress, ch: number): string {
  if (!stagesOf(ch).length) return 'まだ、つくっている途中';
  if (!chapterDone(p, 0)) return '序章を終えると開く';
  if (ch > 9) return `あと${finalLeft(p)}ステージで開く`;
  return `あと${ch - 3 - pastChapters(p).length}つの章を越えると開く`;
}
/** 終章が開くのに要る、1〜9章のクリア済みステージの数(全体の約6割) */
export const FINAL_NEED = 28;
const mids = (): StageDef[] => CHAPTERS.filter((c) => c.ch >= 1 && c.ch <= 9).flatMap((c) => stagesOf(c.ch));
/** 終章まで、あといくつステージを終えればよいか */
export function finalLeft(p: Progress): number {
  const all = mids();
  return Math.max(0, Math.min(FINAL_NEED, Math.ceil(all.length * 0.62)) - all.filter((d) => cleared(p, d.id)).length);
}
/** 章が開いているか。序章の後は3つ、そこからは越えた章の数だけ先が開く */
export function chapterOpen(p: Progress, ch: number): boolean {
  if (!stagesOf(ch).length) return false;
  if (p.open || ch === 0) return true;
  if (!chapterDone(p, 0)) return false;
  if (ch > 9) return finalLeft(p) === 0;
  let past = 0;
  for (let c = 1; c <= 9; c++) if (chapterPassed(p, c)) past++;
  return ch <= 3 + past;
}
/** 無限塔が開くか。塔の部屋は1〜3章の縁を使うので、その3つを越えたら入れる */
const TOWER_NEED = [1, 2, 3];
export const towerOpen = (p: Progress): boolean => p.open === 1 || TOWER_NEED.every((c) => chapterPassed(p, c));
export const towerWhy = (p: Progress): string => `${TOWER_NEED.filter((c) => !chapterPassed(p, c)).map((c) => `${c}章`).join('と')}を越えると開く`;
/** 塔のメダル。銅=5階 銀=15階 金=25階 */
export const towerMedal = (top: number): 0 | 1 | 2 | 3 => (top >= 25 ? 3 : top >= 15 ? 2 : top >= 5 ? 1 : 0);
/** 開いている章の番号(境内の鳥居の見た目に使う) */
export const openChapters = (p: Progress): number[] => CHAPTERS.filter((c) => chapterOpen(p, c.ch)).map((c) => c.ch);
/** ステージが開いているか。前のステージを終えていれば次へ進める */
export function stageOpen(p: Progress, d: StageDef): boolean {
  if (p.open) return true;
  if (!chapterOpen(p, d.ch)) return false;
  const s = stagesOf(d.ch);
  const i = s.indexOf(d);
  return i <= 0 || cleared(p, s[i - 1].id) || cleared(p, d.id);
}
/** 次のステージ。章の終わりなら null */
export function nextStage(id: string): StageDef | null {
  for (const d of allStages())
    if (d.id === id) {
      const s = stagesOf(d.ch);
      return s[s.indexOf(d) + 1] ?? null;
    }
  return null;
}
const bits = (n: number): number => {
  let c = 0;
  for (let v = n; v; v &= v - 1) c++;
  return c;
};
/** 集めた具。ステージで拾った数と、縁日と塔のメダル(銅1 銀2 金3) */
export const guTotal = (p: Progress): number => Object.values(p.stages).reduce((a, s) => a + bits(s.gu), 0) + Object.values(p.minis).reduce((a, m) => a + m.medal, 0) + towerMedal(p.tower);
