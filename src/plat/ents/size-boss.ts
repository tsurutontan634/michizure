// 4章のボス「大関やきもち」。土俵の一番・二番(sz_ozeki)と、胃の中(sz_ibuk)
//
// sz_ozeki 焼き餅の力士。文字の位置が足元の中央(土俵のまん中に置く)
//   ban   1=一番(4×4タイル) 2=二番(6×6。のしかかりと、跳ね歩きが増える)
//   ch    破裂したら出しっぱなしになる信号(次へ進む戸や zone に)
//   w     土俵の幅(タイル。省略 26)。跳ね歩きの範囲
//   mage  1=この区画の具(*)を、まげに刺しておく
//   体に触れてもやられず、跳ね返るだけ。やられるのは、四股の波(sz_nami)・張り手(sz_tegata)・のしかかり・消化(300f)
//   技の順: 四股 → 張り手 → 四股 → 吸い込み(二番は、四股 → のしかかり → 張り手 → 吸い込み)
//   ちび が飲まれる(なみ は喉につかえて吐き飛ばされる)。腹の中の人は h.gone=1 で、C だけ効く。
//   腹の中で でか を 60f(二番は120f)保つと破裂して信号。300f で消化されると2人ともやられる。
//   一番で飲まれた人は s.x.szAte に残り、二番では同じ人を「もう飽きた」と吐き出す(必ず相方の番になる)
// sz_ibuk 胃の中。文字の位置は左下のすみ
//   2人とも中に入ると動き出す。w h   部屋の大きさ(省略 16×9)   spd 壁の速さ(0.3。1回決まるごとに +0.12)   need 決める回数(3)   ch 破裂の信号
//   壁ぎわのツボを、なみ・なみ で 30f 以内に、左右同時に B。決まると3タイル戻り、体格が崩れて まん中へ放り出される
// sz_kuchi 三番の入口(大口)。2人とも吸い込んで、胃の中へ落とす。to=[列,行のずれ]
import { approach, clamp } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import { heroX, overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, PlatState } from '../state.ts';
import { dropCarry, flyStart, guarding, isBig, isTiny, setSizes, sizeOf_, windOn } from '../rules/size.ts';

export const OZ = {
  WAIT: 50, SHIKO: 45, HARI: 40, SUI: 60, SUI_T: 240, // 予告と、吸う長さ
  NAMI: 5, TE: 5, // 波と手形の速さ
  PULL: [3.5, 1.2], // 吸い込みの強さ [ちび, なみ]
  KOSU: 7.6, // 吸い込みで、でか の頭を越える速さ
  HAKU: 6, // なみ を吐き飛ばす距離(タイル)
  HOLD: [60, 120], DIG: 300, // 破裂までの長さ・消化まで
  NOS1: 40, NOS2: 45, // のしかかり: 影が追う・止まる
  HOP: 120, AIR: 90, HOPH: 5.5, HOPV: 1.5, SHITA: 2.6, // 跳ね歩き。SHITA=着地で下敷きになる幅(中央から、タイル)
};
const CYCLE = [['shiko', 'hari', 'shiko', 'sui'], ['shiko', 'nosi', 'hari', 'sui']];
const mid = (h: { x: number; w: number }) => h.x + h.w / 2;
const ate = (s: PlatState): number => s.x.szAte ?? -1;
/** 次に飲まれる人(前に飲んだ味は吐き出す)か */
const tasty = (s: PlatState, ban: number, i: number): boolean => ban < 2 || ate(s) !== i;

registerEnt('sz_ozeki', {
  make: (d) => {
    const R = (d.ban ?? 1) > 1 ? 6 : 4;
    const cx = d.x + T / 2;
    return { x: cx - (R * T) / 2, y: d.y + T - R * T, w: R * T, h: R * T, solid: 0, hud: 1, cx, hx: cx, fy: d.y + T, R, act: 'wait', tm: 90, n: 0, up: 0, belly: -1, big: 0, dig: 0, sx: 0, dir: 1, st: 0, hurt: 0, kos: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    const z = sizeOf_(s);
    if (e.st || s.sec !== e.sec || !z || s.dead) return;
    const ban = d.ban ?? 1;
    const next = (act: string, tm: number) => {
      e.act = act;
      e.tm = tm;
    };
    if (e.tm > 0) e.tm--;
    if (e.hurt > 0) e.hurt--;
    const near = [0, 1].filter((i) => !s.h[i].gone).sort((a, b) => Math.abs(mid(s.h[a]) - e.cx) - Math.abs(mid(s.h[b]) - e.cx));
    switch (e.act) {
      case 'wait':
        e.up = approach(e.up, 0, 14);
        if (ban > 1) {
          // 端に落ちた後は、のしのし戻る(ふちに人が挟まれたままにしない)
          const lim = ((d.w ?? 26) / 2 - 6) * T;
          e.cx = approach(e.cx, clamp(e.cx, e.hx - lim, e.hx + lim), 3);
        }
        if (e.tm === 0) {
          const c = CYCLE[ban > 1 ? 1 : 0];
          const a = c[e.n++ % c.length];
          if (near.length) e.dir = mid(s.h[near[0]]) < e.cx ? -1 : 1;
          next(a, a === 'shiko' ? OZ.SHIKO : a === 'hari' ? OZ.HARI : a === 'sui' ? OZ.SUI + OZ.SUI_T : OZ.NOS1 + OZ.NOS2);
          k.fx('sz_oz_up', e.cx, e.fy - e.h, a === 'shiko' ? 0 : a === 'hari' ? 1 : a === 'sui' ? 2 : 3);
        }
        break;
      case 'shiko':
        if (e.tm === 0) {
          k.fx('sz_oz_step', e.cx, e.fy);
          for (const q of [-1, 1]) k.spawn('sz_nami', { x: e.cx + q * (e.w / 2 - 20) - 16, y: e.fy - 26, w: 32, h: 26, dir: q, l: 420 });
          next('wait', OZ.WAIT);
        }
        break;
      case 'hari':
        if (e.tm === 0) {
          k.fx('sz_oz_hari', e.cx + e.dir * (e.w / 2), e.fy - 40, e.dir);
          k.spawn('sz_tegata', { x: e.cx + e.dir * (e.w / 2 - 20) - 32, y: e.fy - 66, w: 64, h: 64, dir: e.dir, l: 160 });
          next('wait', OZ.WAIT);
        }
        break;
      case 'sui': {
        if (e.tm >= OZ.SUI_T) break;
        if (e.tm === OZ.SUI_T - 1) k.fx('sz_oz_sui', e.cx, e.fy - e.h / 2);
        for (const i of [0, 1] as const) {
          const h = s.h[i];
          if (h.gone || isBig(h)) continue;
          const to = mid(h) < e.cx ? 1 : -1;
          windOn(s, i, to * OZ.PULL[isTiny(h) ? 0 : 1], 0.4);
          // でか の陰でつかえた ちび は、頭の上を吸い越される(1周待たされないように)
          const o = s.h[1 - i];
          const gap = to > 0 ? o.x - h.x - h.w : h.x - o.x - o.w;
          if (isTiny(h) && tasty(s, ban, i) && h.on && !o.gone && isBig(o) && gap > -6 && gap < 12 && Math.abs(h.y + h.h - o.y - o.h) < 10 && ++e.kos > 24) {
            e.kos = 0;
            h.vy = -OZ.KOSU;
            h.on = 0;
            k.fx('sz_oz_kosu', mid(h), h.y + h.h, i);
          }
          if (Math.abs(mid(h) - e.cx) > e.w / 2 - 6 || h.y + h.h < e.fy - e.h) continue;
          if (isTiny(h) && tasty(s, ban, i)) {
            // ごくん
            if (z.car >= 0) dropCarry(k, 0, 0);
            h.gone = 1;
            h.on = 0;
            h.vx = h.vy = 0;
            e.belly = i;
            e.big = 0;
            e.dig = 0;
            k.fx('sz_oz_nomu', e.cx, e.fy - e.h * 0.6, i);
            k.stop(6);
            next('mogu', ban > 1 ? OZ.HOP : 0);
            return;
          }
          // のどにつかえた(二番では、前に食べた味も)
          spit(k, e, i, -to as 1 | -1);
        }
        if (e.tm === 0) next('wait', OZ.WAIT + 20);
        break;
      }
      case 'nosi': {
        // 影が、重いほうを追う → 止まる → 落ちてくる
        const t = OZ.NOS1 + OZ.NOS2 - e.tm;
        e.up = Math.min(T * 11, e.up + 14);
        if (t <= OZ.NOS1) {
          const h = s.h[s.h[1].size > s.h[0].size || s.h[0].gone ? 1 : 0];
          e.sx = clamp(mid(h), e.hx - ((d.w ?? 26) * T) / 2 + 60, e.hx + ((d.w ?? 26) * T) / 2 - 60);
          e.cx = approach(e.cx, e.sx, 14);
        }
        if (e.tm === 0) {
          e.up = 0;
          k.fx('sz_oz_step', e.cx, e.fy);
          for (const i of [0, 1] as const) {
            const h = s.h[i];
            if (!h.gone && Math.abs(mid(h) - e.cx) < T * 3 + h.w / 2 - 6 && h.y + h.h > e.fy - T * 5) k.kill(i, 'ozeki');
          }
          next('wait', OZ.WAIT + 10);
        }
        break;
      }
      case 'mogu': {
        const i = e.belly as 0 | 1;
        const h = s.h[i];
        e.dig++;
        e.big = isBig(h) ? e.big + 1 : 0;
        if (ban < 2) {
          // 食べながらも、四股を1つ踏む。外の ちび は、縮んだ体で跳ぶ
          const q = e.dig % 150;
          if (q === 30) k.fx('sz_oz_up', e.cx, e.fy - e.h, 0);
          if (q === 30 + OZ.SHIKO) {
            k.fx('sz_oz_step', e.cx, e.fy);
            for (const v of [-1, 1]) k.spawn('sz_nami', { x: e.cx + v * (e.w / 2 - 20) - 16, y: e.fy - 26, w: 32, h: 26, dir: v, l: 420 });
          }
        }
        if (e.big > 0 && e.big % 15 === 0) k.fx('sz_oz_mogu', e.cx, e.fy - e.h / 2, i);
        if (ban > 1) {
          // 跳ね歩き。外の人へ寄ってくる
          const t = OZ.HOP - e.tm;
          const o = s.h[1 - i];
          if (t === 1) e.dir = mid(o) < e.cx ? -1 : 1;
          if (t <= OZ.AIR) {
            const u = t / OZ.AIR;
            e.up = 4 * u * (1 - u) * OZ.HOPH * T;
            const lim = ((d.w ?? 26) * T) / 2 - e.w / 2 + 40;
            e.cx = clamp(e.cx + e.dir * OZ.HOPV, e.hx - lim, e.hx + lim);
            if (t === OZ.AIR) {
              k.fx('sz_dosun', e.cx, e.fy, 2, 4);
              // 下敷き。真下を走り抜ければ平気
              if (!o.gone && Math.abs(mid(o) - e.cx) < OZ.SHITA * T && o.y + o.h > e.fy - T) k.kill((1 - i) as 0 | 1, 'ozeki');
            }
          }
          if (e.tm === 0) e.tm = OZ.HOP;
        }
        if (e.big >= OZ.HOLD[ban > 1 ? 1 : 0]) {
          // 破裂
          e.st = 1;
          s.x.szAte = i;
          s.st.power[i]++;
          leave(e, k, i, 0, -7);
          k.fx('sz_oz_pan', e.cx, e.fy - e.up - e.h / 2, i);
          k.stop(8);
          for (const q of s.e) if (q.t === 'sz_nami' || q.t === 'sz_tegata') q.gone = 1;
          break;
        }
        if (e.dig >= OZ.DIG) {
          leave(e, k, i, 0, -3);
          k.kill(i, 'ozeki');
        }
        break;
      }
    }
    e.x = e.cx - e.w / 2;
    e.y = e.fy - e.up - e.h;
    // 区画に具があれば、まげに刺さっている
    if (d.mage) for (const g of s.e) if (g.t === 'gu' && g.sec === e.sec) [g.x, g.y] = [e.cx - 12, e.y - 34];
    if (e.belly >= 0) {
      // 腹の中の人は、ボスと一緒に動く
      const h = s.h[e.belly];
      h.x = e.cx - h.w / 2;
      h.y = e.y + e.h * 0.62 - h.h / 2;
      h.vx = h.vy = 0;
    }
  },
  touch(e, h, i, k) {
    // 焼き餅は、ぷにっと跳ね返す
    if (e.st || e.act === 'nosi' || (e.act === 'sui' && e.tm < OZ.SUI_T)) return;
    const box = { x: e.x + 14, y: e.y + 14, w: e.w - 28, h: e.h - 14 };
    if (!overlap(h, box)) return;
    if (e.act === 'mogu' && e.up > 8 && h.y + h.h > e.y + e.h - 4) return;
    const to = mid(h) < e.cx ? -1 : 1;
    if (e.hurt === 0) k.fx('sz_mugyu', h.x + h.w / 2, h.y, i);
    e.hurt = 12;
    h.vx = to * 5;
    if (h.on) h.vy = -2.5;
  },
  on: (e) => !!e.st,
});
function leave(e: Ent, k: Ctx, i: 0 | 1, vx: number, vy: number): void {
  const h = k.s.h[i];
  h.gone = 0;
  h.vx = vx;
  h.vy = vy;
  h.on = 0;
  e.belly = -1;
}
function spit(k: Ctx, e: Ent, i: 0 | 1, dir: 1 | -1): void {
  const h = k.s.h[i];
  heroX(k.s, k.lv, i, dir * 10, 1);
  flyStart(k, i, dir * 6.2, -5.5);
  h.on = 0;
  k.fx('sz_oz_haku', mid(h), h.y + h.h / 2, i);
  e.hurt = 20;
}
registerEnt('sz_nami', {
  // 四股の衝撃波。床の上を走る。でか は平気
  step(e) {
    e.x += e.dir * OZ.NAMI;
    if (--e.l <= 0) e.gone = 1;
  },
  touch(e, h, i, k) {
    if (!isBig(h) && overlap(h, e, 5)) k.kill(i, 'shiko');
  },
});
registerEnt('sz_tegata', {
  // 張り手の手形。でか が B でふんばると受け止める。後ろは安全
  step(e, k) {
    e.x += e.dir * OZ.TE;
    if (--e.l <= 0) e.gone = 1;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone || !guarding(k.s, i) || !overlap(h, { x: e.x - 8, y: e.y, w: e.w + 16, h: e.h })) continue;
      e.gone = 1;
      k.fx('sz_oz_uke', e.dir > 0 ? h.x : h.x + h.w, h.y + h.h / 2, i);
      k.stop(3);
    }
  },
  touch(e, h, i, k) {
    if (!e.gone && overlap(h, e, 8)) k.kill(i, 'harite');
  },
});

registerEnt('sz_ibuk', {
  make: (d) => {
    const w = T * (d.w ?? 16);
    const h = T * (d.h ?? 9);
    return { x: d.x, y: d.y + T - h, w, h, solid: 0, hud: 1, in: 0, n: 0, p: [0, 0], who: -1, hot: 0, L: -1, R: -1, st: 0, sh: 0, go: 0, tb: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    if (e.L < 0) {
      e.L = k.spawn('sz_ikabe', { x: e.x - 200, y: e.y, w: 200, h: e.h, solid: 1, side: 0 }).id;
      e.R = k.spawn('sz_ikabe', { x: e.x + e.w, y: e.y, w: 200, h: e.h, solid: 1, side: 1 }).id;
      return;
    }
    if (e.sh > 0) e.sh--;
    if (e.st) {
      if (e.tb < 300) e.tb++;
      return;
    }
    if (s.sec !== e.sec || s.dead) return;
    // 2人とも胃に落ちてから、壁が動き出す
    if (!e.go) {
      if (!s.h.every((h) => !h.gone && overlap(h, e))) return;
      e.go = 1;
      k.fx('sz_oz_goro', e.x + e.w / 2, e.y + e.h / 2);
    }
    // 回を追うごとに少し速く。やり直すたびに少しゆっくり
    e.in = e.sh > 0 ? Math.max(0, e.in - 4) : e.in + ((d.spd ?? 0.3) + e.n * 0.06) * Math.max(0.6, 1 - s.fails * 0.08);
    const L = s.e.find((q) => q.id === e.L)!;
    const R = s.e.find((q) => q.id === e.R)!;
    L.x = e.x - 200 + e.in;
    R.x = e.x + e.w - e.in;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone) continue;
      if (h.x < L.x + 200) heroX(s, k.lv, i, L.x + 200 - h.x, 1);
      if (h.x + h.w > R.x) heroX(s, k.lv, i, R.x - h.x - h.w, 1);
    }
    if (R.x - L.x - 200 < 66) {
      // つぶされるときは2人いっしょ。どちらのせいでもない
      k.kill(0, 'ibukuro', 2);
      k.kill(1, 'ibukuro', 2);
      return;
    }
    // ツボ: 壁から1.6タイルの中で B。30f 覚えている
    for (const i of [0, 1] as const) if (e.p[i] > 0) e.p[i]--;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || !(k.pads[i].pressed & BTN.B)) continue;
      const side = mid(h) < e.x + e.w / 2 ? 0 : 1;
      const gap = side ? R.x - h.x - h.w : h.x - L.x - 200;
      if (gap > T * 1.6) continue;
      e.p[side] = 30;
      k.fx('sz_tsubo', side ? R.x : L.x + 200, h.y + h.h / 2, i);
      const o = s.h[1 - i];
      if (e.p[1 - side] <= 0) continue;
      e.p = [0, 0];
      if (h.size !== 0 || o.size !== 0) {
        // 重さがそろっていない。2人ともまん中へはじき返される
        for (const q of [0, 1] as const) flyStart(k, q, mid(s.h[q]) < e.x + e.w / 2 ? 4 : -4, -4);
        k.fx('sz_gachin', e.x + e.w / 2, e.y + e.h - 60, 2);
        return;
      }
      e.n++;
      e.sh = 24;
      k.stop(6);
      k.fx('sz_tsubo_ok', e.x + e.w / 2, e.y + e.h - 60, e.n);
      if (e.n >= (d.need ?? 3)) {
        e.st = 1;
        k.fx('sz_oz_pan', e.x + e.w / 2, e.y + e.h / 2, 2);
        for (const q of [L, R]) q.solid = 0;
      } else {
        // 胃がのたうって、体格が崩れ、2人とも まん中へ放り出される。ちび は遠くまで飛ぶので、左右が入れ替わることもある
        setSizes(k, e.n % 2 ? 1 : -1, e.n % 2 ? -1 : 1);
        for (const q of [0, 1] as const) flyStart(k, q, mid(s.h[q]) < e.x + e.w / 2 ? 5 : -5, -6);
      }
      return;
    }
  },
  on: (e) => !!e.st,
});
registerEnt('sz_ikabe', {});

registerEnt('sz_kuchi', {
  // 三番の入口。ふくれきった大関の大口。区画の灯籠がともると、体格に関係なく2人とも吸い込む(よけられない)
  // 文字は口の中央の足元のマス。to=[列,行のずれ](文字から、胃の床までのタイル)  w=吸い込む風の届く長さ(左へ)
  make: (d) => ({ x: d.x - T, y: d.y - T * 2, w: T * 3, h: T * 3, solid: 0, got: 0, tm: 0, st: 0, go: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    if (e.st || s.sec !== e.sec || s.dead) return;
    const near = s.h.map((h) => !h.gone && h.y + h.h < e.y + e.h + T && h.x < e.x + e.w);
    if (!e.got && !near[0] && !near[1]) return;
    if (e.go < 60) {
      if (++e.go === 1) k.fx('sz_oz_up', e.x, e.y, 2);
      if (e.go === 60) k.fx('sz_oz_sui', e.x, e.y);
      return;
    }
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (!near[i]) continue;
      if (h.grab === 2) h.grab = 0;
      windOn(s, i, 4.6, 0.12);
      if (mid(h) < e.x + 10) continue;
      if (sizeOf_(s)!.car >= 0) dropCarry(k, 0, 0);
      h.gone = 1;
      h.on = 0;
      h.vx = h.vy = 0;
      e.got |= 1 << i;
      k.fx('sz_oz_nomu', e.x + T, e.y + T, i);
      k.stop(6);
    }
    if (e.got !== 3 || ++e.tm < 40) return;
    e.st = 1;
    const to = d.to as [number, number];
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      h.size = 0;
      h.w = 26;
      h.h = 34;
      h.x = e.x + T * 1.5 + (to[0] + (i ? 1.5 : -1.5)) * T - 13;
      h.y = e.y + e.h + to[1] * T - T * 5;
      h.gone = 0;
      h.vx = 0;
      h.vy = 2;
    }
    k.fx('sz_oz_haku', s.h[0].x, s.h[0].y, 0);
  },
});
