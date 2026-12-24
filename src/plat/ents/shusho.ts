// 終章だけの部品。
//   tani   谷の名前の立て札。text=名前 who=先に渡る人(0/1。書かなければ出さない)。当たりは無い
import { T } from '../consts.ts';
import { registerEnt } from '../reg.ts';

registerEnt('tani', { make: (d) => ({ x: d.x, y: d.y, w: T * (d.w ?? 4), h: T, solid: 0 }) });

//   hasami 縁切りばさみ。後ろから来る巨大な鋏。spd=速さ delay=動き出すまで to=進む長さ(タイル)。追いつかれたら切られる。
//          区画に入ると始まり、次の灯籠がともると、つぎの区画の鋏に代わる
registerEnt('hasami', {
  make: (d) => ({ x: d.x, y: 0, w: 1, h: 1, solid: 0, bx: d.x, go: 0, tall: 1, tm: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (!e.go) {
      if (k.s.sec !== e.sec) return;
      e.go = 1;
      k.fx('hasami_kuru', k.s.h[0].x, k.s.h[0].y);
      return;
    }
    // 前の区画の鋏は、下がって消える
    if (k.s.sec !== e.sec) {
      e.gone = 1;
      return;
    }
    e.tm++;
    if (e.tm > d.delay && e.tm % SNIP === 0) k.fx('hasami_choki', e.x, k.s.h[0].y);
    if (e.tm < d.delay) return;
    // 同じ区画で何度もやられた2人には、少しずつ遅くする
    e.x = Math.min(e.bx + d.to * T, e.x + d.spd * (1 - Math.min(0.45, k.s.fails * 0.09)));
    for (const i of [0, 1] as const) if (k.s.h[i].x < e.x - 6 && !k.s.h[i].gone) k.kill(i, 'hasami');
  },
});
/** 刃が閉じる周期 */
export const SNIP = 54;

//   kakushi 地面に寄せた雲。w=幅 who=0/1 その人の画面では中が見えない(もう一人には、うっすら)。当たりは無い
registerEnt('kakushi', { make: (d) => ({ x: d.x, y: d.y, w: T * (d.w ?? 4), h: T * 2, solid: 0 }) });
