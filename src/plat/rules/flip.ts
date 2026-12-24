// 1章 跳ねの縁: どちらかが跳ぶたびに、朱(r)と青緑(b)の床が入れ替わる。
//
// ■ 決まり
//   入れ替えを起こす物  ジャンプ(地面・箱・頭・ふんばり中)、柏手(C)、カエル、大ガマ。バネや大羽子板では起きない
//   予告 15F           起きてから15F後に入れ替わる。その間にもう1回起きると取り消し(「合」の判)。だから、せーので跳べば何も変わらない
//   柏手 C             立っているとき・手ぶらのときだけ。硬直28F。rules: { flip: { clap: false } } なら手が鳴るだけ(序章と1-1)
//   ふんばる B         足元が消えても90Fだけ残れる(実体のうちは減らない)。残り30Fで足が震える。跳んで抜けられる
//   どすん             相方を頭に乗せて跳び、乗せたまま着地すると、もう1回入れ替わる(おんぶで運ぶ抜け道をふさぐ)
//   だれのせい         消えた床の上や、消えた床へ跳んでいる途中でやられたら、入れ替えた人のせい。額に「犯」が180F
//
// ■ ステージでの書き方
//   rules: { flip: true }                    柏手あり
//   rules: { flip: { clap: false } }         柏手なし
//   区画に opt: { flip0: 1 }                 最初の色(0=朱が実体・標準 1=青緑)。やり直すと必ずこの色に戻る
//   色は、その区画の灯籠がともったあと、2人とも色床の上にいない瞬間にそろう
//
// ■ 盤面の値 s.x.flip
//   t 予告の残り(0=なし) / by 起こした人(0 1 2=カエルなど) / last 最後に入れ替えた人 / mark「犯」の残り / two「合」の残り
//   br[2] 消えた床でこらえているフレーム / mo 最後に餅を運んだ人(-1=まだ)
//   自動操作では b.s.flip(今の色)と b.s.x.flip.t を見る。せーの・合いの手・一人跳びの部品は src/levels/solve/ch01/kit.ts
//
// ■ 地図の注意
//   踏み切る所の真上5タイル以内に、同じ色の床を置かない(頭を打つ)。縦の区画で下から乗る床は、間を5タイル以上あけるか = にする
//   せーのは 隙間2・段差+2 まで。1人跳びは 隙間3・段差+2 まで。最上段は # でふさぐ
//
// ■ 数えている物(結果画面の賞に使える) s.st.<名前>[人]
//   power 入れ替えた回数 / pitari 2人で打ち消した回数 / aite 柏手で相方を助けた回数 / oops 相方の足元を消した回数 / benkei 消えた床でこらえたフレーム
import { BTN } from '../../core/types.ts';
import type { Pad } from '../../core/types.ts';
import { EPS, T } from '../consts.ts';
import { isDuck } from '../hero.ts';
import { TL, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { riding } from '../phys.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Hero, PlatState } from '../state.ts';

export const FLIP = { DELAY: 15, CLAP: 28, BRACE: 90, SHAKE: 30, MARK: 180, TWO: 50, BLAME: 75 };

export interface FlipState {
  sec: number;
  t: number;
  by: number;
  /** 起こし方 0=ジャンプ 1=柏手 2=カエルなど 3=どすん */
  how: number;
  last: number;
  mark: number;
  two: number;
  br: [number, number];
  pg: [number, number];
  po: [number, number];
  mo: number;
}

const stat = (s: PlatState, n: string): [number, number] => (s.st[n] ??= [0, 0]);

/** 入れ替えの合図。who=0/1 主役、2=カエルなど。how: 0=ジャンプ 1=柏手 2=物 3=どすん */
export function flipEvent(k: Ctx, who: 0 | 1 | 2, how: number, x: number, y: number): void {
  const { s } = k;
  const q: FlipState | undefined = s.x.flip;
  if (!q || !s.rules.flip) return;
  if (who < 2) s.st.power[who as 0 | 1]++;
  if (q.t > 0) {
    // 予告の間の2回目。取り消し
    q.t = 0;
    if (who !== q.by) {
      q.two = FLIP.TWO;
      if (who < 2 && q.by < 2) {
        stat(s, 'pitari')[0]++;
        stat(s, 'pitari')[1]++;
        k.stop(2);
      }
      if (how === 1) stat(s, 'aite')[who as 0 | 1]++;
    }
    k.fx('flip_cancel', x, y, who, q.by);
    return;
  }
  q.t = FLIP.DELAY;
  q.by = who;
  q.how = how;
  k.fx('flip_req', x, y, who, how);
}

/** 足元の跳ね床の色。0=朱 1=青緑 -1=跳ね床ではない(ふつうの床が少しでもあれば -1) */
export function footColor(s: PlatState, lv: Level, h: Hero): number {
  const y = Math.floor((h.y + h.h + 1) / T);
  let r = -1;
  for (let c = Math.floor((h.x + EPS) / T); c <= Math.floor((h.x + h.w - EPS) / T); c++) {
    const t = tileAt(lv, c, y);
    if (t === TL.FLIP_R || t === TL.FLIP_B) {
      const v = t === TL.FLIP_R ? 0 : 1;
      if (r < 0 || v === s.flip) r = v; // 境目に立っているときは、実体の方
    } else if (t !== TL.EMPTY) return -1;
  }
  return r;
}

const first = (k: Ctx): 0 | 1 => (k.lv.secs[k.s.sec].opt?.flip0 ? 1 : 0);

/** 手を打つ。flip が偽なら音と形だけ */
export function clapHands(i: 0 | 1, h: Hero, p: Pad, k: Ctx, real: boolean): void {
  if (!(p.pressed & BTN.C) || !h.on || h.hold >= 0 || h.lock || h.cd || h.grab || isDuck(h)) return;
  h.act = 'clap';
  h.actT = 20;
  const x = h.x + h.w / 2;
  if (!real) {
    h.cd = 14;
    k.fx('pechi', x, h.y + 14, i);
    return;
  }
  h.lock = FLIP.CLAP;
  h.cd = FLIP.CLAP;
  h.vx = 0;
  k.fx('kashiwade', x, h.y + 14, i);
  flipEvent(k, i, 1, x, h.y + h.h);
}

registerRule('flip', {
  start(k) {
    const { s } = k;
    s.flip = first(k);
    s.x.flip = { sec: s.sec, t: 0, by: 0, how: 0, last: -1, mark: 0, two: 0, br: [0, 0], pg: [0, 0], po: [0, 0], mo: s.x.flip?.mo ?? -1 } satisfies FlipState;
  },
  pre(k) {
    // 新しい区画に入ったら、だれの足元も変えずに済む瞬間に、最初の色へそろえる
    const { s, lv } = k;
    const q: FlipState = s.x.flip;
    if (q.sec === s.sec) return;
    if (s.flip === first(k) && !q.t) {
      q.sec = s.sec;
      return;
    }
    if (q.t || !s.h.every((h) => h.gone || (h.on && footColor(s, lv, h) < 0))) return;
    q.sec = s.sec;
    s.flip = first(k);
    k.fx('flip', s.h[0].x, s.h[0].y, 2, s.flip);
  },
  control(i, h, p, k) {
    // くっつく物(餅)を持っている間は、跳べない・打てない・自分では放せない
    const e = h.hold >= 0 ? k.s.e.find((a) => a.id === h.hold) : null;
    if (e?.sticky) {
      if (h.buf > 0 && p.pressed & BTN.A) k.fx('mochi_nobi', h.x + h.w / 2, h.y + h.h, i);
      h.buf = 0;
      return true;
    }
    clapHands(i, h, p, k, (k.s.rules.flip as { clap?: boolean }).clap !== false);
  },
  onJump(i, h, k) {
    flipEvent(k, i, 0, h.x + h.w / 2, h.y + h.h);
    k.s.x.flip.pg[i] = riding(k.s, (1 - i) as 0 | 1) ? 1 : 0;
  },
  force(k) {
    const { s, lv } = k;
    const q: FlipState = s.x.flip;
    if (q.mark > 0) q.mark--;
    if (q.two > 0) q.two--;
    // どすん
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.on && !q.po[i]) {
        if (q.pg[i] && riding(s, (1 - i) as 0 | 1)) {
          k.fx('dosun', h.x + h.w / 2, h.y + h.h, i);
          flipEvent(k, i, 3, h.x + h.w / 2, h.y + h.h);
        }
        q.pg[i] = 0;
      }
      q.po[i] = h.on ? 1 : 0;
    }
    if (q.t > 0 && --q.t === 0) {
      const col = s.h.map((h) => (h.gone || !h.on || h.on === 3 ? -2 : footColor(s, lv, h)));
      const old = s.flip;
      s.flip = (1 - old) as 0 | 1;
      q.last = q.by;
      q.mark = q.by < 2 ? FLIP.MARK : 0;
      const b = s.h[q.by < 2 ? (q.by as 0 | 1) : 0];
      k.fx('flip', b.x + b.w / 2, b.y + b.h, q.by, s.flip);
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (h.gone) continue;
        const lost = col[i] === old; // 足元が消えた
        if (lost && h.grab !== 2) k.fx('flip_ochi', h.x + h.w / 2, h.y, i, q.by);
        // 相方のせいで落ちる
        if (q.by === 1 - i && (lost || !h.on)) {
          h.pushT = Math.max(h.pushT, FLIP.BLAME);
          if (lost) stat(s, 'oops')[q.by]++;
        }
      }
    }
    // 消えた床の上で、こらえる
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const c = h.grab === 2 && h.on === 1 ? footColor(s, lv, h) : -1;
      if (c < 0 || c === s.flip) {
        if (q.br[i] && h.grab === 2) k.fx('benkei_ok', h.x + h.w / 2, h.y + h.h, i);
        q.br[i] = 0;
        continue;
      }
      if (q.br[i]++ === 0) k.fx('benkei', h.x + h.w / 2, h.y + h.h, i);
      stat(s, 'benkei')[i]++;
      if (q.br[i] === FLIP.BRACE - FLIP.SHAKE) k.fx('benkei_puru', h.x + h.w / 2, h.y + h.h, i);
      if (q.br[i] > FLIP.BRACE) {
        h.grab = 0;
        h.on = 0;
        h.coy = 0;
        q.br[i] = 0;
        k.fx('flip_ochi', h.x + h.w / 2, h.y, i, i);
      }
    }
  },
});
