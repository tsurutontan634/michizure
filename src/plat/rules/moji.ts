// 終章 縁の替わり目。灯籠がともって縁が替わるたびに、その縁の一文字を大きく出す(絵は look/shusho.ts)。
// 書き方: 区画の rules に moji: '跳'。遊びには何も影響しない
import { registerRule } from '../reg.ts';

export interface MojiState {
  sec: number;
  t: number;
}

registerRule('moji', {
  start(k) {
    const m = k.s.x.moji as MojiState | undefined;
    // やり直しでは出さない
    if (!m || m.sec !== k.s.sec) k.s.x.moji = { sec: k.s.sec, t: 0 } satisfies MojiState;
    else m.t = 999;
  },
  post(k) {
    const m = k.s.x.moji as MojiState;
    if (m.sec !== k.s.sec) {
      m.sec = k.s.sec;
      m.t = 0;
      k.fx('moji', k.s.h[0].x, k.s.h[0].y);
    }
    if (m.t < 999) m.t++;
  },
});
