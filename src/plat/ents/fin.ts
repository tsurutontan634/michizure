// 終章の部品。10-4 のムスビさまは、段階ごとに別の部品(文字の位置が、足もとの中央)。
//   kami1  海苔を巻け。1人が頭の上を越え、もう1人が跳ねた下をくぐると1周。回る向きは人ごとに決まっていて、
//          ミチ=時計回り、ヅレ=反時計回り。だから巻くたびに、上と下の役が入れ替わる
//   kami2  はさみ打ち(ents/fin2.ts)   kami3  にぎり直し(ents/fin3.ts)
//   kami_atama 頭の足場(kami1 が自分で作る)   ume 転がる梅干し
// 赤い糸は1段階3本。切った本数は e.n。同じ段階で2回やられたら、切った糸は残る。
import { clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { heroX, heroY, moveSolid } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, PlatState } from '../state.ts';
import { finOf, flyTo, keepHits, noteHit } from '../rules/fin.ts';
import './fin2.ts';
import './fin3.ts';

export const K1 = {
  H: T * 6, // 体の高さ
  base: 94, // 底の幅の半分
  top: 40, // 頭の平らな所の幅の半分
  walk: 1,
  lo: T * 12.6,
  hi: T * 17.4,
  tele: 45, // 跳ぶ予告
  air: 108,
  up: T * 4,
  ume: 36,
  muchi: 45,
  sweep: 30,
  ride: 150, // 頭に乗っていられる長さ
  shake: 45, // 振り落とす予告
  wrap: 120, // 1周巻かれて目を回している間
};
/** 1周の中の、技の始まり。3本目は続けて跳ぶ */
export const plan1 = (n: number): { jump: number[]; ume: number; muchi: number; rest: number; len: number } =>
  n < 2 ? { jump: [0], ume: 180, muchi: 326, rest: 418, len: 526 } : { jump: [0, 165], ume: 336, muchi: 472, rest: 564, len: 682 };
export const bodyTop = (e: Ent): number => e.fy - e.z - K1.H * e.sq;

function say(e: Ent, n: number, s: PlatState): void {
  e.say = n;
  e.sayF = s.f;
}

/** 体の横から押し出す・跳ねた体の下でつぶされる */
function bump1(e: Ent, k: Ctx): void {
  const { s, lv } = k;
  const bot = e.fy - e.z;
  const top = bodyTop(e);
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (h.gone) continue;
    const feet = h.y + h.h;
    if (feet <= top + 9 || h.y >= bot - 1) continue;
    const hx = h.x + h.w / 2;
    const off = Math.abs(hx - e.cx);
    if (feet > bot + 4 && off < K1.base + h.w / 2 - 24) {
      const need = bot - h.y;
      const mv = heroY(s, lv, i, need);
      if (mv < need - 3) {
        k.fx('fin_fumu', hx, e.fy, i);
        k.kill(i, 'crush');
      } else if (h.vy < 1) h.vy = 1;
      continue;
    }
    const v = clamp((bot - Math.min(feet, bot)) / (K1.H * e.sq), 0, 1);
    const need = K1.base + (K1.top - K1.base) * v + h.w / 2 - off;
    if (need <= 0) continue;
    const dir = hx >= e.cx ? 1 : -1;
    heroX(s, lv, i, dir * Math.min(need, 9), 1);
    if (h.vx * dir < 0) h.vx = 0;
  }
}

/** 神様の軸を越えた人を数える */
function wind(e: Ent, k: Ctx): void {
  const { s } = k;
  const st = finOf(s);
  const mid = e.fy - e.z - (K1.H * e.sq) / 2;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (h.gone) continue;
    const dx = h.x + h.w / 2 - e.cx;
    const side = dx >= 0 ? 1 : -1;
    if (side === st.side[i] || Math.abs(dx) < 4) continue;
    st.side[i] = side;
    const over = h.y + h.h / 2 < mid;
    const cw = side === 1 === over;
    const ok = cw === (i === 0);
    const was = st.p[i];
    st.p[i] = clamp(was + (ok ? 1 : -1), -1, 1);
    if (st.p[i] === was) continue;
    st.pf[i] = s.f;
    if (!ok && was === 1) s.st.hodoke[i]++;
    k.fx('fin_han', h.x + h.w / 2, h.y + h.h / 2, i, st.p[i] === 1 ? 1 : ok ? 0 : -1);
  }
}

registerEnt('kami_atama', {});
registerEnt('ume', {
  // 口から飛び出して、床を転がる梅干し。壁に当たると割れる
  make: () => ({ w: 28, h: 28, solid: 0, vx: 2.1, vy: 0, fy: 0, rot: 0 }),
  step(e, k) {
    const q = k.lv.secs[e.sec];
    e.x += e.vx;
    if (e.y + e.h < e.fy) {
      e.vy += 0.3;
      e.y += e.vy;
      if (e.y + e.h >= e.fy) {
        e.y = e.fy - e.h;
        k.fx('fin_ume_ton', e.x + 14, e.fy);
      }
    }
    e.rot += e.vx;
    if (e.x < q.x + 6 || e.x + e.w > q.x + q.w - 6 || e.sec !== k.s.sec) {
      e.gone = 1;
      k.fx('fin_ume_pop', e.x + 14, e.y + 14);
    }
  },
  touch: (_e, _h, i, k) => k.kill(i, 'ume'),
});

registerEnt('kami1', {
  make: (d) => ({ w: 0, h: 0, solid: 0, hud: 1, cx: d.x + T / 2, fy: d.y + T, z: 0, sq: 1, dir: 1, k: 60, n: 0, act: 'fight', at: 0, top: -1, ride: [0, 0], tm: 0, say: 0, sayF: 0, hit: [0, 0] }),
  step(e, k) {
    const { s, lv } = k;
    const q = lv.secs[e.sec];
    if (s.sec !== e.sec) return;
    if (e.top < 0) e.top = k.spawn('kami_atama', { x: e.cx - 40, y: bodyTop(e), w: 80, h: 12, solid: 2, sec: e.sec }).id;
    if (e.tm++ === 0) {
      keepHits(e, s);
      say(e, 0, s);
    }
    const st = finOf(s);
    e.at++;
    const speed = 1 + e.n * 0.16;
    const P = plan1(e.n);
    let dx = 0;
    const y0 = bodyTop(e);
    if (e.act === 'fight') {
      e.k++;
      if (e.k >= P.len) e.k = 0;
      const t = e.k;
      e.z = 0;
      let sq = 1;
      let still = false;
      for (const j of P.jump) {
        const u = t - j;
        if (u < 0 || u > K1.tele + K1.air + 14) continue;
        still = true;
        if (u === 1) k.fx('fin_kamae', e.cx, e.fy);
        if (u <= K1.tele) sq = 1 - 0.14 * clamp(u / 24, 0, 1);
        else if (u < K1.tele + K1.air) {
          const v = (u - K1.tele) / K1.air;
          e.z = K1.up * 4 * v * (1 - v);
          sq = 1.04;
          if (u === K1.tele + 1) k.fx('fin_tobu', e.cx, e.fy);
        } else {
          sq = 0.88 + (0.12 * (u - K1.tele - K1.air)) / 14;
          if (u === K1.tele + K1.air) {
            k.fx('fin_dosun', e.cx, e.fy);
            k.stop(3);
          }
        }
      }
      e.sq = sq;
      // 梅干し
      const mu = t - P.ume;
      if (mu >= 0 && mu < K1.ume + 70) {
        still = still || mu < K1.ume;
        if (mu === 1) k.fx('fin_ume_ready', e.cx, y0 + 60);
        const shot = (n: number) => mu === K1.ume + n * 64;
        if (shot(0) || (e.n >= 1 && shot(1)))
          for (const d of [-1, 1]) k.spawn('ume', { x: e.cx + d * 40 - 14, y: e.fy - 124, w: 28, h: 28, vx: d * 2.1 * speed, vy: -2, fy: e.fy, rot: 0, sec: e.sec });
        if (shot(0)) k.fx('fin_pu', e.cx, y0 + 80);
      }
      // 昆布のムチ。頭の上と、高い板の上をなぐ
      const mm = t - P.muchi;
      if (mm >= 0 && mm < K1.muchi + K1.sweep) {
        still = true;
        if (mm === 1) k.fx('fin_muchi_ready', e.cx, y0 + 40);
        if (mm === K1.muchi) k.fx('fin_muchi', e.cx, e.fy - T * 5.6);
        if (mm >= K1.muchi)
          for (const i of [0, 1] as const) {
            const h = s.h[i];
            const f = e.fy - (h.y + h.h);
            if (h.gone || e.hit[i] > s.f || f < T * 4.5 || f > T * 9) continue;
            // はたき落とす。やられはしない
            e.hit[i] = s.f + 60;
            h.vx = (h.x + h.w / 2 >= e.cx ? 1 : -1) * 6.5;
            h.vy = -4;
            h.on = 0;
            h.lock = 22;
            h.noAir = 40;
            h.drop = 26;
            h.grab = 0;
            k.fx('fin_pechi', h.x + h.w / 2, h.y + h.h / 2, i);
          }
      }
      e.moan = t >= P.rest ? 1 : 0;
      if (!still && !e.moan) {
        dx = e.dir * K1.walk * speed;
        if (e.cx + dx > q.x + K1.hi) e.dir = -1;
        if (e.cx + dx < q.x + K1.lo) e.dir = 1;
      }
    } else if (e.act === 'maki') {
      // 1周巻かれた。目を回す
      e.z = Math.max(0, e.z - 4);
      e.sq = 1;
      e.moan = 0;
      if (e.at >= K1.wrap) {
        if (e.n >= 3) {
          e.act = 'end';
          e.at = 0;
          say(e, 4, s);
        } else {
          e.act = 'fight';
          e.k = 0;
          st.p = [0, 0];
        }
      }
    } else if (e.act === 'end') {
      // 海苔巻きになって跳び上がり、2人も引っぱり上げられる
      if (e.at < 70) e.sq = 1 - 0.18 * clamp(e.at / 40, 0, 1);
      else {
        e.sq = 1.1;
        e.z += Math.min(26, (e.at - 69) * 0.9);
      }
      if (e.at === 70) k.fx('fin_nigeru', e.cx, e.fy);
      if (e.at === 84) flyTo(k, s.sec + 1);
    }
    e.cx += dx;
    // 頭の足場を、体と一緒に動かす
    const top = s.e.find((o) => o.id === e.top);
    if (top) {
      const ny = bodyTop(e);
      if (e.act === 'end' && e.at > 70) top.solid = 0;
      moveSolid(s, lv, top, dx, 0);
      moveSolid(s, lv, top, 0, ny - top.y);
      // 長く乗っていると、振り落とされる
      let rider = 0;
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        const on = h.on === 2 && h.onId === top.id;
        e.ride[i] = on ? e.ride[i] + 1 : 0;
        if (e.ride[i] > rider) rider = e.ride[i];
        if (e.ride[i] < K1.ride || e.act !== 'fight') continue;
        e.ride[i] = 0;
        const d = h.x + h.w / 2 >= e.cx ? 1 : -1;
        h.vx = d * 5;
        h.vy = -7;
        h.on = 0;
        h.lock = 16;
        h.noAir = 24;
        h.grab = 0;
        k.fx('fin_furi', h.x + h.w / 2, h.y + h.h, i);
      }
      e.furi = rider > K1.ride - K1.shake ? rider - (K1.ride - K1.shake) : 0;
      if (e.furi === 1) k.fx('fin_yure', e.cx, ny);
    }
    if (e.act === 'end') return;
    bump1(e, k);
    if (e.act !== 'fight') return;
    wind(e, k);
    if (st.p[0] === 1 && st.p[1] === 1) {
      e.n++;
      noteHit(e, s);
      e.act = 'maki';
      e.at = 0;
      say(e, e.n, s);
      k.fx('fin_maki', e.cx, e.fy - e.z - K1.H / 2, e.n);
      k.stop(9);
      for (const o of s.e)
        if (o.t === 'ume' && !o.gone) {
          o.gone = 1;
          k.fx('fin_ume_pop', o.x + 14, o.y + 14);
        }
    }
  },
});
