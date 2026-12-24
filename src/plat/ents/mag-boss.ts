// 5章 鉄くずの山と、くず鉄番長(5-5)。骨組み: 部位と当たり、技の順番、段の切り替え、体力の表示まで。
// ── 地図での書き方。長さはタイル、時間はフレーム。( )は既定値。どれも文字は「左下の、床のすぐ上のマス」 ──
// magscrap  天井までふさぐ鉄くずの山。へそと「同じ色」の人が撃たれて当たると割れる。違う色だと取り込まれる
//             pol(1) w(2) h(9) navel(1 へその下端の高さ。へそは2×2) ch(割れたら出しっぱなし)
//             { t: 'magscrap', pol: 1, navel: 1, ch: 1 }
// bancho    くず鉄番長。区画ごとに1つ置く。その区画に入ると動き出し、体力が画面の下に出る。倒すと ch が出しっぱなし
//             form 1 ちび番  6×5。へそ y1–2。集合! → 床すれすれの拳 → へそが出る
//                  2 中番    7×9。胸 y5–6(途中で色が変わる)。集合! → 薙ぎ払い か くず鉄の雨 → 胸が出る
//                  3 大番長  体はない(壁の板は地図の N)。lanes([[10, 12], [16, 18]] 高さ)を手がなでる。w(5 すき間の幅)
//                  4 とどめ  文字の位置が左の角。len(9)離れた2本の角(magtsuno)に1人ずつ張りつき、ほぼ同時に C。wait(30 最初の頭突きまで)
//             hp(2) len(拳や腕の届く左の端まで。20) open(240) swap(120 胸の色が変わるまで) seed で順番が決まる
//             { t: 'bancho', form: 1, ch: 1, len: 21 }   とどめは角も要る:
//             a: { t: 'bancho', form: 4, ch: 4 }, b: { t: 'magtsuno', side: 0 }, c: { t: 'magtsuno', side: 1 }
// magtsuno  リーゼントの角の先。side 0=左(S) 1=右(N)。場所は番長が決める(文字はどこでもよい)
//                  belly 3形態で、左の壁に腹と顔を描く幅(絵だけ)
//             雨にまじる具は、同じ区画に g: { t: 'gu', ban: 1 } を置く(場所はどこでもよい)
// maghonne  番長の中身。信号 ch が出ると、空から小さな磁石が落ちてきて、2人の間へ歩いて行く。鍋や釜も降る(絵だけ)
// 状態: e.mode 'wait' 'pull0' 'pull' 'fist0' 'fist' 'arm0' 'arm' 'rain0' 'rain' 'open' 'rest' 'hand0' 'hand' 'head0' 'stuck' 'up' 'end'
// 取り込まれた人は held(0/1)、残り heldT(300→0 で2人ともやられ)、引っこ抜き res(60で助かる)。
//   助け方: 相方が、取り込まれた人と違う色になって、6タイル以内で B
import { approach, sign as sgn } from '../../core/dmath.ts';
import { rnd, rndInt } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import { overlap } from '../phys.ts';
import { takeGu } from './base.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { MAG, magCatch, magFree, magOf, magPull, shot } from '../rules/mag.ts';

type D = EntDef & { x: number; y: number };
interface Box { x: number; y: number; w: number; h: number }
/** 技の長さ */
export const BAN = {
  W: [6, 7], H: [5, 9], NAVEL: [1, 5], HELD: 300, SAVE: 60,
  PULL0: 60, PULL: 120, DRAG: 1.2, PRE: 60, FIST0: 45, FIST: 8, ARM: 30, OPEN: 240, REST: 15, SWAP: 120, BLINK: 45,
  RAIN: 60, FLY: 4, HAND0: 60, HAND: 30, HANDR: 90, HEAD0: 60, STUCK: 240, UP: 45, SYNC: 30,
} as const;

/** へその当たり。1=同じ色で命中 -1=違う色で取り込まれる 0=なし */
function navelHit(k: Ctx, box: Box, pol: number): { i: 0 | 1; ok: boolean } | null {
  const b = { x: box.x - 5, y: box.y, w: box.w + 10, h: box.h };
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    if (!h.gone && shot(k.s, i) && overlap(h, b)) return { i, ok: h.pol === pol };
  }
  return null;
}
function eat(e: Ent, k: Ctx, i: 0 | 1, x: number, y: number): void {
  const h = k.s.h[i];
  magCatch(k, i);
  h.gone = 1;
  h.x = x - h.w / 2;
  h.y = y - h.h / 2;
  e.held = i;
  e.heldT = BAN.HELD;
  e.res = 0;
  k.stop(6);
  k.fx('mag_baku', x, y, i);
}
/** 取り込まれた人の世話。まだ中にいるなら true。out は放り出す向き */
function holding(e: Ent, k: Ctx, x: number, y: number, out: number): boolean {
  if (e.held < 0) return false;
  const i = e.held as 0 | 1;
  const h = k.s.h[i];
  const o = k.s.h[1 - i];
  h.x = x - h.w / 2;
  h.y = y - h.h / 2;
  h.vx = h.vy = 0;
  const dx = o.x + o.w / 2 - x;
  const dy = o.y + o.h / 2 - y;
  const near = !o.gone && o.pol !== h.pol && dx * dx + dy * dy <= MAG.KEEP * MAG.KEEP;
  if (near && o.on && k.pads[1 - i].held & BTN.B) {
    e.res++;
    if (e.res % 10 === 0) k.fx('mag_nuku', x, y, e.res / BAN.SAVE);
  } else if (e.res > 0) e.res--;
  if (e.res >= BAN.SAVE) {
    h.gone = 0;
    h.x = x + out * (T * 1.4 + h.w / 2) - h.w / 2;
    magFree(k, i, out * 4, -5);
    e.held = -1;
    k.fx('mag_nuketa', x, y, i);
    return false;
  }
  if (--e.heldT <= 0) {
    h.gone = 0;
    e.held = -1;
    k.kill(0, 'scrap');
    k.kill(1, 'scrap');
    return false;
  }
  return true;
}
const zero = { held: -1, heldT: 0, res: 0, hurt: 0 };
const cxOf = (h: Hero): number => h.x + h.w / 2;

registerEnt('magscrap', {
  make: (d) => {
    const h = T * (d.h ?? 9);
    return { x: d.x, y: d.y + T - h, w: T * (d.w ?? 2), h, solid: 1, pol: d.pol ?? 1, done: 0, brk: 0, ...zero };
  },
  step(e, k) {
    if (e.done) return void (e.brk < 60 && e.brk++);
    const d = k.def(e);
    const n = { x: e.x, y: e.y + e.h - T * ((d.navel ?? 1) + 2), w: e.w, h: T * 2 };
    const x = e.x + e.w / 2;
    const y = n.y + T;
    if (e.hurt > 0) e.hurt--;
    if (holding(e, k, x, y, -1)) return;
    const q = navelHit(k, n, e.pol);
    if (!q) return;
    if (!q.ok) return eat(e, k, q.i, x, y);
    e.done = 1;
    e.solid = 0;
    k.stop(8);
    k.fx('mag_wareta', x, y, e.pol, e.h);
    const h = k.s.h[q.i];
    magFree(k, q.i, h.vx >= 0 && cxOf(h) < x ? 2.5 : -2.5, -5);
  },
  on: (e) => !!e.done,
});

registerEnt('magtsuno', {
  make: (d: D) => ({ x: d.x, y: d.y, w: T * 1.5, h: T, solid: 1, off: 1, side: d.side ?? 0, mpol: d.side ? 1 : -1, mf: 't', dx: 0, dy: 0 }),
  step() {}, // 番長が動かす
});

const set = (e: Ent, m: string): void => {
  e.mode = m;
  e.t0 = 0;
};
/** その段で弱点が見えているか */
const open = (e: Ent): boolean => e.mode === 'open';
export const heso = (e: Ent): Box => ({ x: e.x, y: e.y + e.h - T * (BAN.NAVEL[e.form - 1] + 2), w: T * 2, h: T * 2 });

registerEnt('bancho', {
  make: (d) => {
    const f = d.form ?? 1;
    const w = T * (f < 3 ? BAN.W[f - 1] : f === 3 ? d.w ?? 5 : 0);
    const h = T * (f < 3 ? BAN.H[f - 1] : f === 3 ? 25 : 0);
    return {
      x: d.x, y: d.y + T - h, w, h, solid: 0, bx: d.x, by: d.y + T, form: f, mode: 'wait', t0: 0, hp: f < 3 ? d.hp ?? 2 : 0, max: d.hp ?? 2, hud: 0, done: 0, pol: 1,
      ax: 0, ay: 0, back: 0, last: 0, lane: 0, rocks: [] as number[], sake: -1, rainN: 0, up: 0, offT: [0, 0], ...zero,
    };
  },
  step(e, k) {
    const d = k.def(e);
    if (e.done) return void (e.t0 < 600 && e.t0++);
    if (k.s.sec < e.sec) return;
    if (k.s.sec > e.sec) return void (e.hud = 0);
    e.hud = 1;
    e.t0++;
    if (e.hurt > 0) e.hurt--;
    if (e.form === 3) return hands(e, k, d);
    if (e.form === 4) return head(e, k, d);
    body(e, k, d);
  },
  on: (e) => !!e.done,
});

/** ふんばっている。くっついていれば、どちらか1人のふんばりで2人とも耐える */
function fumbaru(k: Ctx, i: 0 | 1): boolean {
  const m = magOf(k.s);
  return k.s.h[i].grab === 2 || (!!m?.bond && !!(m.in[0].b || m.in[1].b));
}
/** くず鉄の雨にまじる具。地図の gu に ban: 1 と書く */
const gohan = (e: Ent, k: Ctx): Ent | undefined => k.s.e.find((g) => g.t === 'gu' && g.sec === e.sec && k.def(g).ban);
function sake(e: Ent, k: Ctx): void {
  const g = gohan(e, k);
  if (!g || g.gone) return;
  g.off = 1;
  if (e.mode === 'pull') e.sake = -1;
  if (e.sake < 0 || e.mode === 'rain0') return;
  const [x, y] = [e.rocks[e.sake], e.rocks[e.sake + 1]];
  g.x = x + 4;
  g.y = y + 4;
  if (y < e.by - T) return;
  for (const i of [0, 1] as const) {
    // 撃たれた人が当たると、割れて中身が出る
    if (!shot(k.s, i) || !overlap(k.s.h[i], { x: x - 6, y: y - 8, w: T + 12, h: T + 8 })) continue;
    g.off = 0;
    k.fx('mag_dosa', x + T / 2, e.by);
    takeGu(g, i, k);
    e.rocks[e.sake] = e.x + T;
    e.sake = -1;
    return;
  }
}
/** 1・2形態 */
function body(e: Ent, k: Ctx, d: EntDef): void {
  const { s } = k;
  const L = e.bx - T * (d.len ?? 20); // 技の届く左の端
  const n = heso(e);
  const nx = n.x + T;
  const ny = n.y + T;
  const inside = holding(e, k, nx, ny, -1);
  // 体は大きな壁。押し返すだけで、けがはしない
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (h.gone || h.x + h.w <= e.x || h.y + h.h <= e.y) continue;
    if (shot(s, i)) {
      const q = open(e) && e.held < 0 ? navelHit(k, n, e.pol) : null;
      if (q && q.i === i) {
        if (!q.ok) return eat(e, k, i, nx, ny);
        e.hp--;
        e.hurt = 40;
        k.stop(9);
        k.fx('mag_itai', nx, ny, e.hp, e.pol);
        h.x = e.x - h.w;
        magFree(k, i, -4.5, -6);
        if (e.hp <= 0) {
          e.done = 1;
          e.hud = 0;
          set(e, 'end');
          k.fx('mag_taosu', e.x + e.w / 2, e.y + e.h / 2, e.form);
          return;
        }
        set(e, 'rest');
        continue;
      }
    }
    h.x = e.x - h.w;
    if (h.vx > 0) h.vx = 0;
  }
  sake(e, k);
  // 落ちたくず鉄
  if (e.mode === 'pull') {
    for (let r = 0; r < e.rocks.length; r += 2) {
      e.rocks[r] += BAN.FLY;
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (!h.gone && !fumbaru(k, i) && overlap(h, { x: e.rocks[r] + 5, y: e.by - T + 6, w: T - 10, h: T - 6 })) k.kill(i, 'scrap');
      }
    }
    for (let r = e.rocks.length - 2; r >= 0; r -= 2) if (e.rocks[r] > e.x) e.rocks.splice(r, 2);
  }
  const t = e.t0;
  switch (e.mode) {
    case 'wait':
      if (t > 40) next(e, k, 'pull0');
      break;
    case 'pull0':
      if (t >= BAN.PULL0) next(e, k, 'pull');
      break;
    case 'pull': {
      const m = magOf(s);
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (h.gone) continue;
        if (m?.bond && i === 1) break; // 塊は1回だけ動かす。引く力は、2人の色で打ち消し合わず、番長が勝つ
        magPull(k, i, m?.bond || h.pol !== e.pol ? BAN.DRAG : -BAN.DRAG);
        if (h.x + h.w >= e.x - 2 && h.on) k.kill(i, 'scrap');
      }
      if (t % 8 === 0) k.fx('mag_atsumare', e.x, e.y + 20, e.pol);
      if (t >= BAN.PULL) {
        if (e.form === 1) next(e, k, 'fist0');
        else {
          // 同じ技は続けて出ない
          e.last = e.last ? 3 - e.last : 1 + rndInt(s, 2);
          next(e, k, e.last === 1 ? 'arm0' : 'rain0');
          if (e.last === 2) {
            const o = 1 + rndInt(s, 3);
            e.rocks = [];
            for (let j = 0; j < 5; j++) if (L + (o + j * 5) * T < e.x - T * 2) e.rocks.push(L + (o + j * 5) * T, e.by - T * 12);
            // 具の入った、光る塊が1回おきにまじる
            const g = gohan(e, k);
            e.sake = g && !g.gone && e.rainN % 2 === 0 ? 4 : -1;
            e.rainN++;
          }
        }
      }
      break;
    }
    case 'fist0':
      e.ax = e.x - T;
      e.ay = e.by - T * 2;
      e.back = 0;
      if (t >= BAN.FIST0) next(e, k, 'fist');
      break;
    case 'fist': {
      e.ax += e.back ? BAN.FIST * 1.6 : -BAN.FIST;
      if (e.ax <= L) e.back = 1;
      reach(k, { x: e.ax + 4, y: e.ay + 3, w: T * 1.8, h: T * 1.7 - 3 });
      if (e.back && e.ax >= e.x - T) next(e, k, 'open');
      break;
    }
    case 'arm0':
      if (t >= BAN.PRE) next(e, k, 'arm');
      break;
    case 'arm':
      // 腕は y1.4–3.0。横並びなら頭の上を通る
      e.ax = e.x - ((e.x - L) * Math.min(t, BAN.ARM)) / BAN.ARM;
      e.ay = e.by - T * 3;
      reach(k, { x: e.ax, y: e.ay, w: T * 4, h: T * 1.6 });
      if (t >= BAN.ARM) next(e, k, 'open');
      break;
    case 'rain0':
      if (t >= BAN.PRE) next(e, k, 'rain');
      break;
    case 'rain': {
      let down = 0;
      for (let r = 0; r < e.rocks.length; r += 2) {
        const y = e.rocks[r + 1];
        const to = e.by - T;
        if (y < to) {
          e.rocks[r + 1] = Math.min(to, y + 10);
          if (e.rocks[r + 1] === to) k.fx('mag_dosa', e.rocks[r] + T / 2, e.by);
          reach(k, { x: e.rocks[r] + 4, y: y + 4, w: T - 8, h: T - 4 });
        } else down++;
      }
      if (down === e.rocks.length / 2 && t > 30) next(e, k, 'open');
      break;
    }
    case 'open':
      if (inside) {
        e.t0--; // 中に人がいる間は、次へ進まない
        break;
      }
      if (e.form === 2 && t === (d.swap ?? BAN.SWAP)) {
        e.pol = -e.pol;
        k.fx('mag_kawaru', nx, ny, e.pol);
      }
      if (t >= (d.open ?? BAN.OPEN)) next(e, k, 'rest');
      break;
    case 'rest':
      if (t >= BAN.REST) next(e, k, 'pull0');
      break;
  }
}
function next(e: Ent, k: Ctx, m: string): void {
  set(e, m);
  if (m === 'pull0' || (m === 'open' && e.form === 2)) e.pol = rnd(k.s) < 0.5 ? 1 : -1;
  k.fx('mag_waza', e.form === 4 ? e.bx + T * 5 : e.x + e.w / 2, e.form === 4 ? e.by : e.y + 30, ['pull0', 'pull', 'fist0', 'fist', 'arm0', 'arm', 'rain0', 'rain', 'open', 'rest', 'hand0', 'hand', 'head0', 'stuck', 'up'].indexOf(m), e.form);
}
function reach(k: Ctx, b: Box): void {
  for (const i of [0, 1] as const) if (!k.s.h[i].gone && overlap(k.s.h[i], b)) k.kill(i, 'fist');
}

/** 3形態。板と板の間を、大きな手がなでる */
function hands(e: Ent, k: Ctx, d: EntDef): void {
  const lanes = (d.lanes ?? [[10, 12], [16, 18]]) as [number, number][];
  if (e.mode === 'wait' && e.t0 > 60) next(e, k, 'hand0');
  else if (e.mode === 'hand0' && e.t0 >= BAN.HAND0) next(e, k, 'hand');
  else if (e.mode === 'hand') {
    const [a, b] = lanes[e.lane];
    e.ax = e.x + e.w * (1 - e.t0 / BAN.HAND);
    e.ay = e.by - b * T;
    reach(k, { x: e.x + 2, y: e.ay + 3, w: e.w - 4, h: (b - a) * T - 6 });
    if (e.t0 >= BAN.HAND) next(e, k, 'rest');
  } else if (e.mode === 'rest' && e.t0 >= BAN.HANDR) {
    // 上にいる人に近い方の高さをねらう
    const y = Math.min(k.s.h[0].y, k.s.h[1].y);
    let best = 0;
    lanes.forEach((l, i) => {
      if (Math.abs(e.by - l[1] * T - y) < Math.abs(e.by - lanes[best][1] * T - y)) best = i;
    });
    e.lane = best;
    next(e, k, 'hand0');
  }
}

/** 4形態。2本の角に1人ずつ張りつき、ほぼ同時に C */
function head(e: Ent, k: Ctx, d: EntDef): void {
  const { s } = k;
  const m = magOf(s);
  const horn = s.e.filter((q) => q.t === 'magtsuno');
  if (horn.length < 2 || !m) return;
  if (e.mode === 'wait' && e.t0 > (d.wait ?? 30)) next(e, k, 'head0');
  else if (e.mode === 'head0' && e.t0 >= BAN.HEAD0) {
    next(e, k, 'stuck');
    e.offT = [0, 0];
    reach(k, { x: e.bx - T * 0.4, y: e.by - T * 2, w: T * (d.len ?? 9) + T * 1.8, h: T * 2 });
  } else if (e.mode === 'stuck') {
    const on = ([0, 1] as const).map((i) => horn.findIndex((q) => q.id === m.st[i]?.id));
    if (on[0] >= 0 && on[1] >= 0 && on[0] !== on[1]) next(e, k, 'up');
    else if (e.t0 >= BAN.STUCK) next(e, k, 'head0');
  } else if (e.mode === 'up') {
    e.up = approach(e.up, T * 9, (T * 9) / BAN.UP);
    for (const i of [0, 1] as const) if (!e.offT[i] && !horn.some((q) => q.id === m.st[i]?.id)) e.offT[i] = e.t0;
    const [a, b] = e.offT;
    if (a && b && e.up >= T * 9 && Math.abs(a - b) <= BAN.SYNC) {
      e.done = 1;
      e.hud = 0;
      set(e, 'end');
      k.stop(12);
      const x = e.bx + (T * (d.len ?? 9)) / 2;
      k.fx('mag_oreta', x, e.by - e.up - T, 1);
      for (const i of [0, 1] as const) magFree(k, i, cxOf(s.h[i]) < x ? -8 : 8, -7);
    } else if ((a && e.t0 - a > BAN.SYNC) || (b && e.t0 - b > BAN.SYNC)) next(e, k, 'head0');
  }
  if (e.mode === 'head0' || e.mode === 'end') e.up = e.mode === 'end' ? e.up : approach(e.up, 0, 14);
  const show = e.mode === 'stuck' || e.mode === 'up';
  for (const q of horn) {
    const x = e.bx + (q.side ? T * (d.len ?? 9) : 0) - q.w / 2 + T / 2;
    const y = e.by - T - e.up;
    q.off = show ? 0 : 1;
    q.dx = 0;
    q.dy = show && !q.off ? y - q.y : 0;
    q.x = x;
    q.y = y;
  }
}

registerEnt('maghonne', {
  make: (d) => ({ x: d.x + 4, w: T - 8, h: T - 8, y: d.y + 8, by: d.y + T, solid: 0, bx0: d.x + T / 2, tm: 0, fall: 0, vy: 0, walk: 0 }),
  step(e, k) {
    if (!k.sig(k.def(e).ch)) return;
    if (!e.tm) {
      e.fall = T * 11;
      k.fx('mag_furu', e.x, e.by, 0);
    }
    e.tm++;
    if (e.tm < 50) return;
    if (e.fall > 0 || e.vy < 0) {
      e.vy = Math.min(e.vy + 0.4, 9);
      e.fall -= e.vy;
      if (e.fall <= 0) {
        e.fall = 0;
        const hard = e.vy > 3;
        e.vy = hard ? -e.vy * 0.45 : 0;
        if (hard) e.fall = 0.1;
        k.fx('mag_potori', e.x + e.w / 2, e.by, hard ? 1 : 0);
      }
      return;
    }
    // 2人の真ん中へ、とことこ
    const [a, b] = k.s.h;
    const to = (a.x + b.x) / 2 + 13 - e.w / 2;
    const d = to - e.x;
    e.walk = Math.abs(d) > 6 ? sgn(d) : 0;
    e.x = approach(e.x, to, e.walk ? 1.7 : 0);
  },
});
