// 2章: 夕焼けの縄工場(2-5)の飾りの部品
//  sorakaze 空の風(2-2 の凧の通り道)。項目は基本の fan と同じ。絵だけが違い、吹き出し口の代わりに雲の帯が出る
//  tsuki  大きな月。文字=中心。r(2.6)。飛んでいる人がかすめると、いちど鳴って欠ける(当たりは無い)
import { T } from '../consts.ts';
import { ENTS, registerEnt } from '../reg.ts';

registerEnt('sorakaze', { make: (d, lv) => (ENTS.fan.make as any)(d, lv), step: (e, k) => ENTS.fan.step!(e, k) });

registerEnt('tsuki', {
  make: (d) => ({ x: d.x + T / 2 - (d.r ?? 2.6) * T, y: d.y + T / 2 - (d.r ?? 2.6) * T, w: (d.r ?? 2.6) * T * 2, h: (d.r ?? 2.6) * T * 2, solid: 0, r: (d.r ?? 2.6) * T, got: 0, tm: 0, wide: 1 }),
  step(e, k) {
    if (e.got) e.tm++;
    const cx = e.x + e.r;
    const cy = e.y + e.r;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const dx = h.x + h.w / 2 - cx;
      const dy = h.y + h.h / 2 - cy;
      if (e.got & (1 << i) || h.on || h.gone || dx * dx + dy * dy > (e.r + 14) * (e.r + 14)) continue;
      e.got |= 1 << i;
      k.fx('tsuki_chin', h.x + h.w / 2, h.y + h.h / 2, i, e.got === 3 ? 1 : 0);
      if (e.got === 3) k.stop(5);
    }
  },
});
