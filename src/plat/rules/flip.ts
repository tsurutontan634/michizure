// 1章 跳ね: どちらかが跳ぶたびに、朱と青緑の足場が入れ替わる。
// 2人が同じフレームで跳ぶと2回入れ替わって元のまま(=「せーの」で跳べば何も起きない)。
import { registerRule } from '../reg.ts';

registerRule('flip', {
  onJump(i, h, k) {
    k.s.flip = k.s.flip ? 0 : 1;
    k.s.st.power[i]++;
    k.fx('flip', h.x + h.w / 2, h.y + h.h, i, k.s.flip);
  },
});
