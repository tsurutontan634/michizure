// 縁日「屋台戦車」的中号。1人が運転と弾ごめ、1人が大砲
import { BTN } from '../core/types.ts';
import { registerMini } from './reg.ts';
import { draw, icon, onFx } from './sensha/draw.ts';
import { K, KIND, driver, init, marks, result, step, turnTo } from './sensha/sim.ts';
import type { Sensha } from './sensha/sim.ts';

registerMini({
  id: 'sensha',
  name: '屋台戦車',
  title: '的中号',
  kind: 'coop',
  how: ['1人が運転と弾ごめ、1人が大砲。車体が回ると、大砲もいっしょに回る。', '的を撃て! ただし招き猫はだめ。堀に落ちるな!'],
  keys: [],
  roles: [
    { name: '運転', keys: [['←→↑↓', '回る・進む'], ['B', '弾をこめる(長押し)'], ['C', '急旋回']] },
    { name: '砲手', keys: [['←→', '大砲を回す'], ['A', '撃つ'], ['C', '空気砲で押す']] },
  ],
  unit: '点',
  demo: {
    sec: 12,
    from(s: Sensha) {
      s.t = 1500;
      s.x = 9.4;
      s.y = 5.5;
      s.th = 0;
      s.tur = -40;
      s.ts = [
        { id: 90, k: KIND.daruma, x: 13, y: 1.6, vx: 0, vy: 0, a: 0, t: 0 },
        { id: 91, k: KIND.fox, x: 13.5, y: 5.6, vx: 2, vy: 0, a: 0, t: 0 },
        { id: 92, k: KIND.cat, x: 9.6, y: 9.6, vx: 0, vy: 0, a: 0, t: 0 },
      ];
    },
    play(s: Sensha, who, f) {
      if (s.moat || s.stun) return 0;
      const list = marks(s).filter((m) => m.ok);
      if (driver(s) === who) {
        if (s.ammo === 0 || (s.load > 0 && s.ammo < K.ammo)) return BTN.B;
        // 前後に動きながら、ときどき車体を回す
        const q = f % 300;
        return s.x < 7.2 ? BTN.UP : s.x > 14.5 ? BTN.DOWN : q < 70 ? BTN.UP : q > 150 && q < 190 ? BTN.RIGHT : q > 210 && q < 250 ? BTN.LEFT : 0;
      }
      const g = s.th + s.tur;
      list.sort((a, b) => Math.abs(turnTo(g, a.a)) - Math.abs(turnTo(g, b.a)));
      if (!list[0]) return 0;
      const e = turnTo(g + (s.tw * Math.abs(s.tw)) / 1950, list[0].a);
      if (Math.abs(turnTo(g, list[0].a)) < 4 && Math.abs(s.tw) < 60) return f % 24 < 8 ? BTN.A : 0;
      return Math.abs(e) < 2 ? 0 : e > 0 ? BTN.RIGHT : BTN.LEFT;
    },
  },
  icon,
  awards(r) {
    const s = r.stats;
    const out: { who: 0 | 1; name: string; why: string }[] = [];
    const top = (k: string): 0 | 1 => (s[k][1] > s[k][0] ? 1 : 0);
    if (s.moat[0] + s.moat[1] > 0) out.push({ who: top('moat'), name: '堀の主', why: `戦車を堀に落とした ${s.moat[top('moat')]}回` });
    if (s.cat[0] + s.cat[1] > 0) out.push({ who: top('cat'), name: '猫の敵', why: `招き猫を撃った ${s.cat[top('cat')]}回` });
    const rate = [0, 1].map((i) => (s.shots[i] >= 6 ? s.hits[i] / s.shots[i] : 0));
    const best = (rate[1] > rate[0] ? 1 : 0) as 0 | 1;
    if (rate[best] >= 0.5) out.push({ who: best, name: '百発百中(仮)', why: `命中 ${Math.round(rate[best] * 100)}%` });
    const waste = [0, 1].map((i) => s.shots[i] - s.hits[i]);
    const w = (waste[1] > waste[0] ? 1 : 0) as 0 | 1;
    if (waste[w] >= 8) out.push({ who: w, name: 'コルクの無駄づかい', why: `はずれ ${waste[w]}発` });
    if (s.spun[0] + s.spun[1] >= 2) out.push({ who: top('spun'), name: '目が回る運転', why: `急旋回 ${s.spun[top('spun')]}回` });
    const l = top('loads');
    if (s.loads[l] >= 10) out.push({ who: l, name: '弾ごめ職人', why: `こめたコルク ${s.loads[l]}発` });
    const n = [0, 0];
    return out.filter((a) => n[a.who]++ < 2);
  },
  mode: { init: (a, seed) => init(a.first, seed), step, result, draw, onFx },
});
