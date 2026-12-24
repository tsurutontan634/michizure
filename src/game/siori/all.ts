// しおり: ページの並びと、いまの場面で見られるページ
import { getLevel } from '../../plat/level.ts';
import type { Rules } from '../../plat/level.ts';
import { chapterOpen, cleared, stagesOf } from '../chapters.ts';
import type { World } from '../world.ts';
import { BASE } from './base.ts';
import { pagesAll } from './kit.ts';
import type { Move, Page } from './kit.ts';
import './flip.ts';
import './rope.ts';
import './see.ts';
import './size.ts';
import './mag.ts';
import './sky.ts';
import './ni.ts';
import './portal.ts';
import './robo.ts';

/** いま使える動きだけにしたページ */
export interface Leaf { p: Page; moves: { m: Move; i: number }[] }
const leaf = (p: Page, r: Rules | null, opt: Record<string, any> = {}): Leaf => ({ p, moves: p.moves.map((m, i) => ({ m, i })).filter(({ m }) => !r || !m.when || m.when(r, opt)) });

/**
 * いまの場面で開けるページ。
 * ステージと塔: 効いている縁のページ、その後ろに「いつでもできる動き」。境内: 入ったことのある章のページ全部
 */
export function leaves(w: World): Leaf[] {
  const s = w.scene;
  if (s.t === 'stage' || s.t === 'tower') {
    const r = s.s.rules;
    const { opt } = getLevel(s.s.id).secs[s.s.sec];
    const own = pagesAll().filter((p) => p.ch > 0 && p.match(r));
    // 縁が重なる終章では、C が届く縁を先に
    const main = r.main as string | undefined;
    own.sort((a, b) => Number(!!main && !a.rules[main]) - Number(!!main && !b.rules[main]));
    // 体の縁(2人で1つの体)と、神輿を担いでいる間は、ふつうの動きが使えない
    const free = !r.robo && r.ni?.mode !== 'mikoshi';
    return [...own.map((p) => leaf(p, r, opt)), ...(free ? [leaf(BASE, r, opt)] : [])].filter((l) => l.moves.length);
  }
  if (s.t !== 'hub') return [];
  const seen = (ch: number): boolean => chapterOpen(w.prog, ch) && (!!w.prog.open || stagesOf(ch).some((d) => cleared(w.prog, d.id)));
  // 天地の縁は、覚える順に(ステージの中では、足袋のページが先に開く)
  const late = (p: Page): number => (p.id === 'sock' ? 1 : 0);
  return pagesAll().filter((p) => p.ch === 0 || seen(p.ch)).sort((a, b) => a.ch - b.ch || late(a) - late(b)).map((p) => leaf(p, null));
}
export { showId } from './kit.ts';
export type { Move, Page } from './kit.ts';
