// 2章: 2人の位置を部品が決める乗り物(狛犬の散歩)と、藁束の壁
import { clamp, dcos, dsin } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { GRAV_DN, T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { heroX, heroY, hit, overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { board, registerRide, ropeOf, unboard } from '../rules/rope.ts';

// ── 狛犬の散歩 ──
// ph: 0=寝ている 1=縄をくわえた 2=走る 3=止まった(お座り) 4=止まれず柵に当たる
const BITE = 46; // くわえてから走り出すまで
export const KOMA = { COUNT: 24, WIN: 40 } as const; // 掛け声1つの長さと、2人のBのズレをどこまで許すか
registerEnt('koma', {
  make: (d) => ({ w: T * 2, h: T * 1.6, y: d.y - T * 0.6, solid: 0, ph: 0, tm: 0, v: 0, x0: d.x, b: [-999, -999], tum: [0, 0], cnt: -1, wide: 1, hud: 1, say: 0, air: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s, lv, fx } = k;
    const r = ropeOf(s);
    if (!r) return;
    e.tm++;
    if (e.say > 0) e.say--;
    for (let i = 0; i < 2; i++) if (e.tum[i] > 0) e.tum[i]--;
    if (e.ph === 0) {
      // 2人とも、しっぽの後ろの地面に来たら起きる
      if (s.sec !== e.sec) return;
      for (const h of s.h) if (!h.on || h.x > e.x + T * 2 || h.x < e.x - T * 5 || Math.abs(h.y + h.h - e.y - e.h) > 6) return;
      e.ph = 1;
      e.tm = 0;
      fx('koma_bite', e.x + e.w, e.y + 20);
      return;
    }
    if (e.ph === 1) {
      if (e.tm < BITE) return;
      e.ph = 2;
      e.tm = 0;
      board(k, 0, e);
      board(k, 1, e);
      fx('koma_go', e.x, e.y + 20);
      return;
    }
    if (e.ph !== 2) return;
    // 走る
    const len = (d.len ?? 50) * T;
    const far = e.x - e.x0;
    const top = (d.spd ?? 4.5) + (d.spd2 ?? 0) * clamp(far / len, 0, 1);
    e.v += (top - e.v) * 0.06;
    e.x += e.v;
    const foot = groundUnder(lv, e.x + e.w * 0.6, e.y + e.h, e.v);
    const goal = foot - e.h;
    if (goal < e.y - 1) e.air = 12;
    if (e.air > 0) e.air--;
    e.y += clamp(goal - e.y, -8, 5);
    if (e.tm % 14 === 0) fx('koma_step', e.x + 20, e.y + e.h);
    // かけ声: 止まる所の手前から 3 2 1 ハイ。count=0 が「ハイ」
    const stop = (d.stop ?? d.len ?? 50) * T;
    const left = (stop - far) / Math.max(1, e.v); // 止まる所まで何フレームか
    const n = left - 30; // 「ハイ」までの残り
    const was = e.cnt;
    e.cnt = n < KOMA.COUNT * 3 ? Math.max(-1, Math.ceil(n / KOMA.COUNT)) : 9;
    if (e.cnt !== was && e.cnt < 9 && e.cnt >= 0) fx('koma_count', e.x, e.y, e.cnt);
    if (e.cnt < 9)
      for (const i of [0, 1] as const) {
        if (!(k.pads[i].pressed & BTN.B)) continue;
        e.b[i] = s.f;
        fx('koma_brake', s.h[i].x + 13, s.h[i].y + 34, i);
        if (s.f - e.b[1 - i] <= KOMA.WIN) {
          halt(e, k, 1);
          return;
        }
      }
    if (far >= stop + (d.over ?? 0) * T) halt(e, k, 0);
  },
  on: (e) => e.ph === 3,
});
/** 止まる。good=1 なら2人そろって止めた */
function halt(e: Ent, k: Ctx, good: 0 | 1): void {
  const d = k.def(e);
  const { s, fx } = k;
  e.good = good;
  e.tm = 0;
  e.cnt = -1;
  if (d.end === 'wall' && !good) {
    // 止まれなかった。柵へ
    e.ph = 4;
    fx('boom', e.x + e.w, e.y + 20, 50);
    for (const i of [0, 1] as const) unboard(k, i);
    k.kill(1, 'crush', 2);
    return;
  }
  e.ph = 3;
  e.v = 0;
  for (const i of [0, 1] as const) {
    unboard(k, i);
    const h = s.h[i];
    h.on = 0;
    if (d.end === 'fling') {
      // 犬は急に止まれる。人は止まれない
      h.vx = i === 0 ? 10.4 : 9.6;
      h.vy = good ? -6.6 : -7.6;
      h.lock = 60;
      h.act = 'fly';
      h.actT = 60;
    } else {
      h.vx = 2.5;
      h.vy = -3;
      h.lock = 8;
    }
  }
  k.stop(6);
  fx('koma_stop', e.x + e.w / 2, e.y + e.h, good);
}
/** 犬の足元の高さ。穴の上では、向こう岸へ跳ぶ */
function groundUnder(lv: Level, x: number, foot: number, v: number): number {
  const top = (px: number): number => {
    const c = Math.floor(px / T);
    const r0 = Math.floor(foot / T);
    for (let r = r0 - 3; r <= r0 + 2; r++) if (isSolidCode(tileAt(lv, c, r)) && !isSolidCode(tileAt(lv, c, r - 1))) return r * T;
    return 1e9;
  };
  const here = top(x);
  const soon = top(x + v * 9);
  const back = top(x - v * 9);
  const low = Math.min(here, soon, back);
  if (here > 1e8 || soon !== here) return low > 1e8 ? foot : low - 26;
  return here;
}
registerRide('koma', {
  move(e, i, h, k) {
    const { s, lv, fx } = k;
    const back = (i === 0 ? 1.4 : 3.0) * T;
    const want = clamp(e.x - back - h.x, 0, 9);
    const mv = heroX(s, lv, i, want, 1 | 2);
    if (Math.abs(mv) < Math.abs(want) - 0.5 && hit.kind && h.on) {
      // 丸太や段につまずく。顔から行って、転がり上がる
      let up = 1;
      const c = Math.floor((h.x + h.w + 4) / T);
      const row = Math.floor((h.y + h.h - 4) / T);
      while (up < 4 && isSolidCode(tileAt(lv, c, row - up))) up++;
      h.vy = -Math.sqrt(2 * 0.46 * (up * T + 14));
      h.on = 0;
      h.lock = 12;
      e.tum[i] = 34;
      e.say = 40;
      s.st.koketa ??= [0, 0];
      s.st.koketa[i]++;
      fx('koma_trip', h.x + h.w, h.y + 20, i);
    }
    h.vx = e.v;
    const vy = h.vy;
    heroY(s, lv, i, vy, 1);
    if (hit.kind && vy > 0) {
      if (!h.on && h.air > 8) fx('land', h.x + h.w / 2, h.y + h.h, i);
      h.on = hit.kind === 2 ? 2 : 1;
      h.onId = hit.kind === 2 && hit.ent ? hit.ent.id : -1;
      h.vy = 0;
    } else {
      h.on = 0;
      if (hit.kind) h.vy = 0;
    }
    h.face = 1;
  },
});

// ── 藁束の壁 ──
registerEnt('wara', {
  make: (d) => ({ y: d.y - T * ((d.h ?? 5) - 1), w: T * (d.w ?? 2), h: T * (d.h ?? 5), solid: 0, in: [0, 0], ph: 0, tm: 0 }),
  step(e, k) {
    const { s, fx } = k;
    if (e.ph === 2) {
      if (++e.tm > 60) e.tm = 60;
      return;
    }
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (e.in[i]) {
        e.in[i]++;
        continue;
      }
      if (h.gone || h.x + h.w < e.x + 12 || !overlap(h, e)) continue;
      // 頭から刺さる
      e.in[i] = 1;
      e.y0 = [e.y0?.[0] ?? 0, e.y0?.[1] ?? 0];
      e.y0[i] = clamp(h.y, e.y + 8, e.y + e.h - h.h - 6);
      e.sp = [e.sp?.[0] ?? 0, e.sp?.[1] ?? 0];
      e.sp[i] = Math.abs(h.vx);
      k.stop(6);
      fx('wara_in', e.x + 6, h.y + 14, i, Math.abs(h.vx));
    }
    if (e.in[0] || e.in[1]) e.tm++;
    if (e.in[0] && e.in[1] ? Math.min(e.in[0], e.in[1]) > (k.def(e).time ?? 80) : e.tm > 260) {
      e.ph = 2;
      e.tm = 0;
      for (const i of [0, 1] as const) if (e.in[i]) {
        const h = s.h[i];
        h.gone = 0;
        h.lock = 0;
        h.vx = i ? 1 : 2.4;
        h.vy = -7;
        h.on = 0;
      }
      fx('wara_out', e.x + e.w / 2, e.y + e.h / 2, e.w, e.h);
    }
    for (const i of [0, 1] as const) {
      if (!e.in[i] || e.ph === 2) continue;
      const h = s.h[i];
      h.x = e.x - 17; // 足だけ外に出る
      h.y = e.y0[i];
      h.vx = 0;
      h.vy = -GRAV_DN;
      h.lock = 4;
      h.act = 'stuck';
      h.actT = 4;
    }
  },
  on: (e) => e.ph === 2,
});
export type { Hero };

// ── 滑車のかご ── 文字=滑車の中心(綱の上)。取っ手は左右に1.5タイル、下がり1.6タイル
// 2人が取っ手に触れてBを押すと出発。↓を押した側が下がる(2人とも押すと、つり合う)
export const KAGO = { ARM: 1.5, DROP: 1.6, AMP: 1.35, SPAN: 35 } as const;
export const kagoHand = (e: Ent, i: 0 | 1): [number, number] => {
  const side = e.side[i];
  return [e.x + e.w / 2 + side * KAGO.ARM * T, e.y + e.h / 2 + (KAGO.DROP + e.u * side * KAGO.AMP) * T];
};
registerEnt('nkago', {
  make: (d) => ({ x: d.x + 4, y: d.y + 4, w: 24, h: 24, solid: 0, ph: 0, tm: 0, u: 0, uv: 0, side: [-1, 1], ok: [0, 0], x0: d.x + 4, wide: 1 }),
  step(e, k) {
    const d = k.def(e);
    const { s, pads, fx } = k;
    e.tm++;
    if (e.ph === 2) return;
    if (e.ph === 0) {
      for (const i of [0, 1] as const) {
        if (e.ok[i] || !(pads[i].held & BTN.B)) continue;
        const h = s.h[i];
        for (const side of [-1, 1] as const) {
          if (e.ok[1 - i] && e.side[1 - i] === side) continue;
          const hx = e.x + e.w / 2 + side * KAGO.ARM * T;
          const hy = e.y + e.h / 2 + KAGO.DROP * T;
          if (Math.abs(h.x + 13 - hx) > 26 || Math.abs(h.y + 6 - hy) > 44) continue;
          e.side[i] = side;
          e.ok[i] = 1;
          board(k, i, e);
          fx('ring_on', hx, hy, i);
          break;
        }
      }
      if (!e.ok[0] || !e.ok[1]) return;
      e.ph = 1;
      e.tm = 0;
      fx('kago_go', e.x + 12, e.y + 12);
      return;
    }
    const down = (i: 0 | 1): number => (pads[i].y > 0 ? 1 : 0);
    const dif = down(0) * e.side[0] + down(1) * e.side[1];
    const both = down(0) && down(1);
    const step = 2 / KAGO.SPAN;
    if (both) {
      if (e.tm % 20 === 0) fx('kago_stuck', e.x + 12, e.y + 12);
    } else if (dif) {
      const was = e.u;
      e.u = clamp(e.u + dif * step, -1, 1);
      if (Math.abs(was) < 1 && Math.abs(e.u) === 1) fx('kago_clunk', e.x + 12, e.y + 12, dif);
    }
    if (e.tm > 20) e.x += d.spd ?? 1.2;
    if (e.tm % 12 === 0) fx('kago_roll', e.x + 12, e.y);
    if (e.x - e.x0 < (d.len ?? 32) * T) return;
    e.ph = 2;
    for (const i of [0, 1] as const) {
      unboard(k, i);
      s.h[i].vx = 3;
      s.h[i].vy = -3;
    }
    fx('kago_stop', e.x + 12, e.y + 12);
  },
  on: (e) => e.ph === 2,
});
registerRide('nkago', {
  move(e, i, h, k) {
    const [hx, hy] = kagoHand(e, i);
    h.vx = hx - h.w / 2 - h.x;
    h.vy = hy - 4 - h.y;
    h.x += h.vx;
    h.y += h.vy;
    h.on = 0;
    h.face = 1;
    h.act = 'hang';
    h.actT = 2;
    // ふさぐ板や壁にぶつかる
    const m = 5;
    for (let c = Math.floor((h.x + m) / T); c <= Math.floor((h.x + h.w - m) / T); c++)
      for (let r = Math.floor((h.y + m) / T); r <= Math.floor((h.y + h.h - m) / T); r++)
        if (isSolidCode(tileAt(k.lv, c, r))) {
          k.kill(i, 'bonk');
          return;
        }
  },
});

// ── 大注連縄 ── 文字=つり元。r=長さ(タイル)。房に触れてBでつかまり、2人で左右にこぐ。そろって離すと大ジャンプ
export const ONAWA = { PUMP: 0.034, LOSS: 0.0035, WIN: 20 } as const;
export const onawaTip = (e: Ent, R: number): [number, number] => [e.x + e.w / 2 + dsin(e.ang) * R, e.y + e.h / 2 + dcos(e.ang) * R];
registerEnt('onawa', {
  make: (d) => ({ x: d.x + 6, y: d.y + 6, w: 20, h: 20, solid: 0, R: (d.r ?? 6) * T, ang: d.ang ?? 0, av: 0, ok: [0, 0], rel: [-999, -999], ph: 0, fight: 0, wide: 1 }),
  step(e, k) {
    const d = k.def(e);
    const { s, pads, fx } = k;
    const R = e.R;
    if (e.ph === 1) {
      e.av += (-0.35 / R) * dsin(e.ang) - e.av * 0.01;
      e.ang += e.av;
      return;
    }
    const [tx, ty] = onawaTip(e, R);
    let push = 0;
    let n = 0;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const held = (pads[i].held & BTN.B) !== 0;
      if (!e.ok[i]) {
        if (!held || h.lock > 0 || Math.abs(h.x + 13 - tx) > 34 || Math.abs(h.y + 10 - ty) > 60) continue;
        e.ok[i] = 1;
        e.rel[i] = -999;
        board(k, i, e);
        e.av += (h.vx * dcos(e.ang)) / R / 3;
        fx('ring_on', tx, ty, i);
        continue;
      }
      if (e.rel[i] < 0) {
        if (!held || pads[i].pressed & BTN.A) {
          e.rel[i] = s.f;
          fx('onawa_let', h.x + 13, h.y + 10, i);
        }
      } else if (s.f - e.rel[i] > (d.win ?? ONAWA.WIN)) {
        // 相方が離さなかった。あわててつかみ直す
        e.rel[i] = -999;
        e.av *= 0.6;
        fx('onawa_miss', h.x + 13, h.y + 10, i);
      }
      push += pads[i].x;
      n++;
    }
    if (n === 2 && e.rel[0] >= 0 && e.rel[1] >= 0) {
      e.ph = 1;
      // 大きくこげていれば、離す瞬間が少し早くても遅くても飛ぶ(いちばん下での速さに直して使う)
      const out = e.ang * e.av >= 0 ? 0.84 * R * (1 - dcos(e.ang)) : 0;
      const v = clamp(Math.sqrt(e.av * e.av * R * R + out) * (d.boost ?? 1.3), 0, d.cap ?? 15) * (e.av < 0 ? -1 : 1);
      const la = clamp(e.ang, -0.8, 0.8);
      for (const i of [0, 1] as const) {
        unboard(k, i);
        const h = s.h[i];
        h.vx = v * dcos(la);
        h.vy = -Math.abs(v * dsin(la)) - (d.lift ?? 4);
        h.noAir = 40;
        h.act = 'fly';
        h.actT = 40;
      }
      k.stop(6);
      fx('onawa_fly', tx, ty, 2, Math.abs(v));
      return;
    }
    const opp = n === 2 && pads[0].x * pads[1].x < 0;
    e.fight = opp ? Math.min(30, e.fight + 1) : 0;
    if (e.fight === 12) fx('onawa_fight', tx, ty);
    const was = e.av;
    e.av += (-0.42 / R) * dsin(e.ang) + ((push / 2) * ONAWA.PUMP * 2 * dcos(e.ang)) / R;
    e.av *= 1 - ONAWA.LOSS - (opp ? 0.03 : 0);
    e.ang = clamp(e.ang + e.av, -1.65, 1.65);
    if (Math.abs(e.ang) >= 1.65) e.av = 0;
    if (n && was * e.av < 0 && Math.abs(e.ang) > 0.3) fx('onawa_creak', tx, ty, Math.abs(e.ang));
  },
  on: (e) => e.ph === 1,
});
registerRide('onawa', {
  move(e, i, h) {
    const [tx, ty] = onawaTip(e, e.R - 16 - i * 40);
    h.vx = tx + (i ? 9 : -9) - h.w / 2 - h.x;
    h.vy = ty - 4 - h.y;
    h.x += h.vx;
    h.y += h.vy;
    h.on = 0;
    h.act = e.rel[i] >= 0 ? 'panic' : 'hang';
    h.actT = 2;
  },
});
