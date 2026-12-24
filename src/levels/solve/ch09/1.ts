// 9-1 の自動操作
import type { SecSolve } from '../../../plat/bot.ts';
import { T } from '../../../plat/consts.ts';
import { cxOf, duo, footOf, holeAhead, punchAhead, shieldArrows, walk } from './pilot.ts';

export const SOLVE: SecSolve[] = [
  // 1 壁は腕、道は足。ひび床の上で四股
  duo(
    (b, r) => {
      const on = b.s.e.find((e) => e.t === 'rhibi' && !e.gone);
      if (on && cxOf(r) > (b.ox + 36.5) * T) return r.sk || r.skCd ? '' : 'B';
      return walk(b, r);
    },
    (b, r) => punchAhead(b, r, ['rwall']),
  ),
  // 2 矢は盾、穴は跳ぶ
  duo(
    (b, r) => {
      // 穴の手前では、矢が通り過ぎるのを待ってから跳ぶ
      const h = holeAhead(b, r);
      const near = b.s.e.some((e) => e.t === 'rarrow' && !e.gone && e.st !== 1 && e.x > r.x && e.x < r.x + T * 13);
      if (r.on && h !== null && r.x + r.w > h - 10 && near) return '';
      return walk(b, r);
    },
    (b, r) => shieldArrows(b, r) || punchAhead(b, r, ['rya']),
  ),
  // 3 鐘を殴ると交代
  duo(
    (b, r) => {
      const up = b.s.e.find((e) => e.t === 'rkane' && !e.on && footOf(r) - e.y > T * 4.5 && Math.abs(e.x + 16 - cxOf(r)) < 14);
      if (up) return '';
      return walk(b, r);
    },
    (b, r) => {
      const s = shieldArrows(b, r);
      if (s) return s;
      if (r.arms[0].ph) return '';
      const up = b.s.e.find((e) => e.t === 'rkane' && !e.on && footOf(r) - e.y > T * 4.5 && Math.abs(e.x + 16 - cxOf(r)) < 40);
      if (up) return 'UB';
      return punchAhead(b, r, ['rkane', 'rashi', 'rya']);
    },
  ),
  // 4 影の下に立ち、つかんで、やぐらへ投げ返す
  duo(
    (b, r) => {
      const yg = b.s.e.find((e) => e.t === 'ryagura');
      if (!yg) return walk(b, r);
      const m = b.s.e.find((e) => e.t === 'rmono' && e.st === 1);
      const want = m ? m.tx : r.held >= 0 ? (b.ox + 31) * T : (b.ox + 27) * T;
      const d = want - cxOf(r);
      const stop = (r.vx * r.vx) / 0.32;
      return Math.abs(d) < 14 + stop ? '' : d > 0 ? 'R' : 'L';
    },
    (b, r) => {
      if (r.held >= 0) return cxOf(r) > (b.ox + 28) * T && r.heldT > 12 ? 'RB' : '';
      const m = b.s.e.find((e) => e.t === 'rmono' && e.st === 1);
      return m && m.dur - m.tm < 24 && Math.abs(m.tx - cxOf(r)) < T * 1.6 && b.s.f % 6 < 3 ? 'UB' : '';
    },
  ),
  // 5 止まらずにぶち抜く
  duo(
    (b, r) => walk(b, r, r.rush > 0 ? 0.6 : 1.4),
    (b, r) => punchAhead(b, r, ['rwall', 'rkane'], 2.8),
  ),
];
