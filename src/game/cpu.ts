// 機械の相方。縁日の屋台を1人で試すときの、2人目(ヅレ)。
// この端末の中だけの物で、相方の端末と同じ結果になる必要がないので、乱数はそのまま使ってよい。
import { pickBits } from '../core/pad.ts';
import { BTN } from '../core/types.ts';
import { BOTS } from '../mini/bots/all.ts';
import { miniOf } from '../mini/index.ts';
import type { S3 } from '../mini/sankyaku/sim.ts';
import type { World } from './world.ts';

/** 人の反応の遅れのまね(フレーム) */
const LAG = 12;
/** 「決めた」に返事をするまでの間 */
const NOD = 26;

export class Cpu {
  /** 場面の通し番号と、その中の段階。変わったら覚えていることを捨てる */
  private key = '';
  private seen: World[] = [];
  private mem: unknown = {};
  private f = 0;
  private nod = 0;

  /** いまの盤面を見て、押すボタンを返す */
  word(w: World): number {
    const s = w.scene;
    const key = `${w.n}${s.t === 'mini' ? s.phase : ''}`;
    if (key !== this.key) {
      this.key = key;
      this.seen = [];
      this.mem = {};
      this.f = this.nod = 0;
    }
    if (w.wipe || w.pause) return 0;
    if (s.t === 'mini') {
      if (s.phase === 'how') return this.after(!!s.ready[0] && !s.ready[1], BTN.A);
      return s.phase === 'play' ? this.play(w, s.id) : 0;
    }
    // 一覧と結果は、相手が選んだ物に合わせる
    const q = s.t === 'result' ? s : s.t === 'hub' ? s.menu : null;
    if (q) return this.after(!!q.ready[0] && (!q.ready[1] || q.at[0] !== q.at[1]), pickBits(q.at[0]));
    return 0;
  }
  /** yes になってから、ひと呼吸おいて1回だけ押す */
  private after(yes: boolean, w: number): number {
    this.nod = yes ? this.nod + 1 : 0;
    return this.nod > 0 && this.nod % NOD === 0 ? w : 0;
  }
  private play(w: World, id: string): number {
    if (id === 'sankyaku' && w.scene.t === 'mini') return beside(w.scene.m, this.mem as { q?: number[] });
    this.seen.push(w);
    if (this.seen.length > LAG + 1) this.seen.shift();
    const old = this.seen[0].scene;
    if (old.t !== 'mini' || !old.m) return 0;
    // 協力は頼りになる相方、対決はちょうどいい相手
    const all = BOTS[id] ?? {};
    const duo = all[miniOf(id)?.kind === 'vs' ? '普通' : '上手'] ?? Object.values(all)[0];
    return duo ? duo[1](old.m, 1, this.f++, this.mem, Math.random) : 0;
  }
}

/** こちらの足が上がってから、機械の足が動くまで(フレーム) */
const NEXT = 3;
/**
 * 二人三脚の相方。拍を声で合わせられないので、自分の時計では走らず、いつもこちらの足に付いてくる。
 * 足を出す・下ろす・跳ぶ・起きる、どれもこちらが先
 */
function beside(m: S3, mem: { q?: number[] }): number {
  const [you, me] = m.p;
  const q = (mem.q ??= []);
  q.push(m.st === 'go' && you.foot >= 0 ? 1 : 0);
  const up = q.length > NEXT ? q.shift() : 0;
  if (m.st === 'down') return you.aF >= 0 && me.aF < 0 && m.f - you.aF >= NEXT ? BTN.A : 0;
  if (m.st !== 'go') return 0;
  if (you.cF >= 0 && me.cF < 0) return BTN.C;
  return up ? (me.n & 1 ? BTN.B : BTN.A) : 0;
}
