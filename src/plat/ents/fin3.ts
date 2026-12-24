// 終章 10-4 第3段階「にぎり直し」。くずれた神様が逃げ回る。2人の大きな手で、反対側から同時ににぎる。
//   片方だけだと、つるんと相方の側へ滑っていく。ここではやられない(塩に触れると、手がしびれる)。
//   3回にぎると三角に戻る。最後は「せーの」で2人同時に、海苔をぺたっ。
import { angDiff, clamp, datan2, dcos, dsin, len } from '../../core/dmath.ts';
import { rnd } from '../../core/state.ts';
import { T } from '../consts.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { finOf } from '../rules/fin.ts';

export const K3 = {
  reach: T * 3.5, // 手の中心から神様の中心まで、これより近ければ届く
  win: 26, // 2人の「にぎる」のズレの許し
  ang: 1.75, // 反対側とみなす角度(約100度)
  spd: [1.5, 2, 2.5],
  shio: 250,
  shioT: 50,
  shioOn: 62,
  shioW: T * 3,
  hurt: 100,
  tired: 1100, // これだけにぎれないと、くたびれて遅くなる
};

function flee(e: Ent, k: Ctx): void {
  const q = k.lv.secs[e.sec];
  const st = finOf(k.s);
  let ax = 0;
  let ay = 0;
  for (const h of st.te) {
    const dx = e.cx - h.x;
    const dy = e.cy - h.y;
    const d = Math.max(30, len(dx, dy));
    const w = 1 / (d * d);
    ax += dx * w;
    ay += dy * w;
  }
  const n = len(ax, ay);
  // 気まぐれに向きを揺らす
  if (e.at % 50 === 0) e.wob = (rnd(k.s) - 0.5) * 2.4;
  const a0 = n > 0 ? datan2(ay, ax) : 0;
  const a = a0 + e.wob;
  const sp = K3.spd[Math.min(2, e.n)] * (e.since > K3.tired ? 0.45 : 1);
  e.vx += clamp(dcos(a) * sp - e.vx, -0.12, 0.12);
  e.vy += clamp(dsin(a) * sp - e.vy, -0.12, 0.12);
  if (e.slip > 0) {
    e.slip--;
    e.vx = dcos(e.sa) * (3 + e.slip * 0.24);
    e.vy = dsin(e.sa) * (3 + e.slip * 0.24);
  }
  e.cx = clamp(e.cx + e.vx, q.x + T * 6, q.x + q.w - T * 6);
  e.cy = clamp(e.cy + e.vy, q.y + T * 7, q.y + q.h - T * 5.4);
}

registerEnt('kami3', {
  make: (d) => ({ w: 0, h: 0, solid: 0, hud: 1, cx: d.x + T / 2, cy: d.y + T / 2, vx: 0, vy: 0, n: 0, act: 'fight', at: 0, tm: 0, since: 0, say: 0, sayF: 0, wob: 0, slip: 0, sa: 0, shio: [], first: -1, bad: 0 }),
  step(e, k) {
    const { s, lv } = k;
    if (s.sec !== e.sec || finOf(s).mode !== 'te') return;
    const st = finOf(s);
    const q = lv.secs[e.sec];
    if (e.tm++ === 0) {
      e.say = 20;
      e.sayF = s.f;
    }
    e.at++;
    const [a, b] = st.te;
    const near = (i: 0 | 1): boolean => len(st.te[i].x - e.cx, st.te[i].y - e.cy) < K3.reach;
    if (e.act === 'fight') {
      if (e.tm < 70) return;
      e.since++;
      flee(e, k);
      // 塩の帯
      const t = e.at % K3.shio;
      if (t === 60) {
        const at = st.te[e.at % 2 as 0 | 1].x;
        e.shio = [clamp(at, q.x + T * 4, q.x + q.w - T * 4)];
        if (e.n >= 1) e.shio.push(clamp(q.x * 2 + q.w - at + (rnd(s) - 0.5) * 120, q.x + T * 4, q.x + q.w - T * 4));
        e.shioF = s.f;
        for (const x of e.shio) k.fx('fin_shio_ready', x, q.y + 60);
      }
      const u = s.f - (e.shioF ?? -999);
      if (e.shio.length && u === K3.shioT) for (const x of e.shio) k.fx('fin_shio', x, q.y + 200);
      if (e.shio.length && u > K3.shioT) {
        if (u > K3.shioT + K3.shioOn) e.shio = [];
        else
          for (const i of [0, 1] as const)
            for (const x of e.shio)
              if (!st.te[i].numb && Math.abs(st.te[i].x - x) < K3.shioW / 2 + 14) {
                st.te[i].numb = 46;
                k.fx('fin_shimi', st.te[i].x, st.te[i].y, i);
              }
      }
      // にぎる
      if (e.first < 0) {
        for (const i of [0, 1] as const) if (s.f - st.te[i].at === 1 && near(i)) e.first = i; // 手は部品の後で動くので、1つ前のフレームに押した分
        if (e.first < 0) return;
      }
      const i = e.first as 0 | 1;
      const o = (1 - i) as 0 | 1;
      const A = st.te[i];
      const B = st.te[o];
      if (s.f - B.at <= K3.win && near(o) && near(i)) {
        const d = Math.abs(angDiff(datan2(A.y - e.cy, A.x - e.cx), datan2(B.y - e.cy, B.x - e.cx)));
        if (d > K3.ang) {
          e.first = -1;
          e.n++;
          e.since = 0;
          s.st.kami = [s.sec + 1, e.n];
          e.act = e.n >= 3 ? 'katachi' : 'hurt';
          e.at = 0;
          e.shio = [];
          e.say = 20 + e.n;
          e.sayF = s.f;
          k.fx('fin_giu', e.cx, e.cy, e.n);
          k.stop(9);
          return;
        }
      }
      if (s.f - A.at < K3.win) return;
      // つるん
      e.first = -1;
      s.st.tsurun[i]++;
      e.slip = 26;
      e.sa = datan2(e.cy - A.y, e.cx - A.x);
      k.fx('fin_tsurun', e.cx, e.cy, i);
      return;
    }
    if (e.act === 'hurt') {
      if (e.at >= K3.hurt) {
        e.act = 'fight';
        e.at = 0;
      }
      return;
    }
    const mx = q.x + q.w / 2;
    const my = q.y + q.h / 2 + 10;
    e.cx += (mx - e.cx) * 0.08;
    e.cy += (my - e.cy) * 0.08;
    st.hold = { x: mx, y: my, d: T * 5.4 };
    if (e.act === 'katachi') {
      // 三角に戻り、額に札が出る
      if (e.at === 150) {
        e.act = 'todome';
        e.at = 0;
        k.fx('fin_fuda', e.cx, e.cy);
      }
      return;
    }
    if (e.act === 'todome') {
      const fa = a.at > s.f - e.at ? a.at : -1;
      const fb = b.at > s.f - e.at ? b.at : -1;
      if (e.bad > 0) {
        if (--e.bad === 0) e.at = 0;
        return;
      }
      if (fa < 0 && fb < 0) return;
      if (fa >= 0 && fb >= 0 && Math.abs(fa - fb) <= K3.win) {
        e.act = 'fin';
        e.at = 0;
        e.say = 25;
        e.sayF = s.f;
        k.fx('fin_peta', e.cx, e.cy);
        k.stop(12);
        return;
      }
      const f0 = fa < 0 ? fb : fb < 0 ? fa : Math.min(fa, fb);
      if (s.f - f0 > K3.win) {
        e.bad = 50;
        s.st.tsurun[fa === f0 ? 0 : 1]++;
        k.fx('fin_zure', e.cx, e.cy);
      }
      return;
    }
    // おしまい
    if (e.at === 60 || e.at === 100 || e.at === 140 || e.at === 180) k.fx('fin_hanabi', q.x + q.w * (0.2 + 0.6 * rnd(s)), q.y + q.h * (0.2 + 0.3 * rnd(s)), pickN(e.at));
    if (e.at === 250) {
      s.over = 1;
      k.fx('goal', e.cx, e.cy);
    }
  },
});
const pickN = (n: number): number => (n / 40) | 0;
