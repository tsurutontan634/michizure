// 2章のボス 弁慶(骨組み)。区画ごとに1体置き、dan(段)で技を選ぶ。体力は7(背中の七つ道具)で、画面の上に出る
//   { t:'benkei', dan:2, hp:7, n:2 }   文字=弁慶の立つ所(橋の上のマス)。hp=この段の始めの体力 n=この段で減らす数
//   dan 2 踏みつけ: 足が降って300f止まる。脛のこぶにU字で縄を掛け、2人でぐいっ → 転ぶ
//   dan 3 突進: 左右から走る。床の高さに張った縄で転ぶ。2回目からは先に薙刀を投げる
//   dan 4 立ち往生: 膝(高4)と肩(高8)が足場になる。肩のこぶに縄を掛けて2人でぐいっ(左右1回ずつ)
//   dan 5 千本目: まげ(高9.5)に縄を掛け、2人とも同じ側へ飛び降りて↓
// 体力が減る所: ②③は、転んで下がった頭を踏む。④はこぶを引く。⑤は引き倒す
import { approach, clamp, dcos, dsin } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { heroX, overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { clearPull, looped, pulledTogether, ropeHit, ropeOf, turned, unhook } from '../rules/rope.ts';
import { takeGu } from './base.ts';
import { SYNC } from './rope-gear.ts';

export const BK = {
  SHADOW: 60, // 影が追う
  LOCK: 30, // 影が止まる
  FALL: 10,
  STAY: 300, // 足が止まっている
  REST: 60,
  FOOT_W: 2.5,
  FOOT_H: 1.2,
  KOBU: 1.5, // 脛のこぶの高さ
  WAVE: 5, // 地ひびきの速さ
  WAVE_LEN: 8,
  TELL: 90, // 突進の予告
  DASH: 5,
  NAGI: 45,
  DOWN: 180, // 転んでいる
  SHAKE: 30,
  KNEE: 4,
  SHO: 8,
  MAGE: 9.5,
} as const;

/** 部位の場所(px)。絵と当たりは、必ずここを使う */
export interface Parts { foot: { x: number; y: number; w: number; h: number }; head: { x: number; y: number; w: number; h: number }; body: { x: number; y: number; w: number; h: number } }
export function partsOf(e: Ent): Parts {
  const g = e.gy;
  const foot = { x: e.fx - (BK.FOOT_W * T) / 2, y: g - e.fh - BK.FOOT_H * T, w: BK.FOOT_W * T, h: BK.FOOT_H * T };
  const head = { x: e.hx - 2 * T, y: g - 2 * T, w: 4 * T, h: 2 * T };
  const body = { x: e.fx - 1.5 * T, y: g - 6 * T, w: 3 * T, h: 6 * T - 7 };
  return { foot, head, body };
}
/** act: '' 休み / shadow lock fall stay(②) / nagi tell dash(③) / down 転んで頭が下がっている / stand(④⑤) / tame 身ぶるいの予告 shake / end この段が終わった */
registerEnt('benkei', {
  make: (d) => {
    const cx = d.x + T / 2;
    return {
      x: d.x, y: d.y, w: T, h: T, solid: 0, hud: 1, wide: 1,
      dan: d.dan ?? 2, hp: d.hp ?? 7, lost: 0, gy: d.y + T, cx, L: cx - (d.half ?? 14.5) * T, R: cx + (d.half ?? 14.5) * T,
      act: '', tm: 0, fx: cx, fh: 9 * T, hx: cx, dir: 1, foot: 0, tgt: 0, peg0: -1, peg1: -1, done: [0, 0], since: [0, 0], round: 0, flash: 0, ang: 0, know: 0, jump: 0, wall: 0, born: 0,
    };
  },
  step(e, k) {
    const d = k.def(e);
    const { s, fx } = k;
    if (!e.born) {
      e.born = 1;
      spawnParts(e, k);
    }
    if (e.flash > 0) e.flash--;
    if (e.act === 'end') {
      e.tm++;
      if (e.dan === 5) topple(e, k);
      return;
    }
    if (s.sec !== e.sec) return;
    e.tm++;
    if (e.dan === 2) stomp(e, k);
    else if (e.dan === 3) charge(e, k);
    else stand(e, k);
    placeParts(e, k);
    if (e.lost >= (d.n ?? (e.dan === 5 ? 1 : 2)) && e.act !== 'end') {
      e.act = 'end';
      e.tm = 0;
      if (e.dan !== 5) for (const id of [e.peg0, e.peg1]) dropPeg(k, id);
      for (const q of s.e) if (q.t === 'bk_dai' && q.boss === e.id) q.gone = 1;
      k.stop(10);
      fx('bk_end', e.fx, e.gy - 4 * T, e.dan);
    }
  },
  touch() {},
  on: (e) => e.act === 'end',
});

/** 千本目: 引かれた側へ倒れて、橋が跳ねる。腹の上は、よく弾む */
const LIE = 52;
function topple(e: Ent, k: Ctx): void {
  const { s, fx } = k;
  const u = clamp(e.tm / LIE, 0, 1);
  e.ang = e.dir * (TIP + (1.5708 - TIP) * u * u);
  // 縄はまげに掛かったまま。2人は、倒れるまげに振り回されて落ちる
  const m = find(k, e.peg0);
  if (m && e.tm < LIE - 14) {
    m.x = e.cx + dsin(e.ang) * BK.MAGE * T - 7;
    m.y = e.gy - dcos(e.ang) * BK.MAGE * T - 7;
  } else dropPeg(k, e.peg0);
  if (e.tm !== LIE) return;
  k.stop(12);
  const x = e.cx + e.dir * 5.4 * T;
  fx('bk_crash', x, e.gy, e.dir);
  k.spawn('bk_hara', { x: x - 2.5 * T, y: e.gy - 3.4 * T, w: 5 * T, h: 3.4 * T, sec: e.sec, boss: e.id, pop: 0, solid: 0 });
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (h.gone) continue;
    h.vy = -9;
    h.on = 0;
    h.act = 'fly';
    h.actT = 30;
  }
}
const find = (k: Ctx, id: number): Ent | undefined => k.s.e.find((q) => q.id === id && !q.gone);
function dropPeg(k: Ctx, id: number): void {
  const q = find(k, id);
  if (!q) return;
  q.peg = 0;
  unhook(k.s, id);
}
/** こぶ(動く杭)と、④⑤の足場を作る */
function spawnParts(e: Ent, k: Ctx): void {
  const peg = () => k.spawn('bk_kobu', { x: e.fx - 7, y: e.gy - 200, w: 14, h: 14, peg: 0, sec: e.sec, boss: e.id, glow: 0 }).id;
  e.peg0 = peg();
  if (e.dan >= 4) {
    if (e.dan === 4) e.peg1 = peg();
    const deck = (dx: number, w: number, h: number) => k.spawn('bk_dai', { x: e.cx + (dx - w / 2) * T, y: e.gy - h * T, w: w * T, h: 12, solid: 2, sec: e.sec, boss: e.id });
    deck(0, 7, BK.KNEE);
    deck(0, e.dan === 5 ? 4 : 5, BK.SHO); // ⑤は、まげに掛けた縄で2人とも縁の外へ出られる幅
  }
}
function placeParts(e: Ent, k: Ctx): void {
  const put = (id: number, x: number, h: number, on: number): void => {
    const q = find(k, id);
    if (!q) return;
    q.x = x - 7;
    q.y = e.gy - h * T - 7;
    if (q.peg && !on) unhook(k.s, id);
    q.peg = on ? 1 : 0;
    q.glow = on;
  };
  if (e.dan === 2) put(e.peg0, e.fx, BK.KOBU, e.act === 'stay' ? 1 : 0);
  else if (e.dan === 4) {
    put(e.peg0, e.cx - 2.2 * T, BK.SHO + 1.5, e.done[0] ? 0 : 1);
    put(e.peg1, e.cx + 2.2 * T, BK.SHO + 1.5, e.done[1] ? 0 : 1);
  } else if (e.dan === 5) put(e.peg0, e.cx + dsin(e.ang) * BK.MAGE * T, dcos(e.ang) * BK.MAGE, 1);
}
const go = (e: Ent, act: string): void => {
  e.act = act;
  e.tm = 0;
};
/** 転んで、頭が下がる。踏まれたら道具が1つ落ちる */
function fallDown(e: Ent, k: Ctx, hx: number): void {
  go(e, 'down');
  e.hx = clamp(hx, e.L + 3 * T, e.R - 3 * T);
  k.stop(10);
  k.fx('bk_fall', e.hx, e.gy, 2, 120);
}
function downed(e: Ent, k: Ctx): boolean {
  if (e.act !== 'down') return false;
  const { s, fx } = k;
  const hd = partsOf(e).head;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (h.gone || h.vy <= 0.5 || !overlap(h, hd) || h.y + h.h > hd.y + 26) continue;
    h.vy = -10;
    h.on = 0;
    hurt(e, k, h.x + 13, hd.y);
    go(e, 'rest');
    return true;
  }
  if (e.tm > BK.DOWN) {
    fx('bk_up', e.hx, e.gy - 40);
    go(e, 'rest');
  }
  return true;
}
/** 体力を1つ減らす */
function hurt(e: Ent, k: Ctx, x: number, y: number): void {
  e.hp--;
  e.lost++;
  e.round++;
  e.flash = 30;
  k.stop(8);
  k.fx('bk_hurt', x, y, e.hp);
}

// ── 二 踏みつけ ──
function stomp(e: Ent, k: Ctx): void {
  const { s, fx } = k;
  if (downed(e, k)) return;
  if (e.act === '' || e.act === 'rest') {
    e.fh = 9 * T;
    if (e.tm < BK.REST) return;
    e.foot = e.round % 2;
    e.tgt = 1 - e.tgt;
    e.fx = s.h[e.tgt].x + 13;
    go(e, 'shadow');
    fx('bk_shadow', e.fx, e.gy);
    return;
  }
  if (e.act === 'shadow') {
    const to = clamp(s.h[e.tgt].x + 13, e.L + 3 * T, e.R - 3 * T);
    e.fx += clamp(to - e.fx, -4, 4);
    if (e.tm > BK.SHADOW) go(e, 'lock');
    return;
  }
  if (e.act === 'lock') {
    if (e.tm > BK.LOCK) go(e, 'fall');
    return;
  }
  if (e.act === 'fall') {
    e.fh = 9 * T * (1 - clamp(e.tm / BK.FALL, 0, 1));
    const f = partsOf(e).foot;
    for (const i of [0, 1] as const) if (!s.h[i].gone && overlap(s.h[i], f, 3)) k.kill(i, 'crush');
    if (e.tm < BK.FALL) return;
    e.fh = 0;
    go(e, 'stay');
    k.stop(6);
    fx('bk_stomp', e.fx, e.gy, 2, 90);
    for (const dir of [-1, 1]) k.spawn('bk_wave', { x: e.fx - 13 + dir * 30, y: e.gy - 0.8 * T, w: 26, h: 0.8 * T, dir, tm: 0, sec: e.sec, got: [0, 0] });
    return;
  }
  // stay: こぶに縄を回して、2人でぐいっ
  if (turned(s, e.peg0) && pulledTogether(s, SYNC)) {
    clearPull(s);
    dropPeg(k, e.peg0);
    fx('bk_pull', e.fx, e.gy - BK.KOBU * T, 0);
    fallDown(e, k, e.fx + (s.h[0].x + s.h[1].x + 26 < e.fx * 2 ? 1 : -1) * 4 * T);
    return;
  }
  if (e.tm > BK.STAY) {
    fx('bk_up', e.fx, e.gy - 40);
    go(e, 'rest');
  }
}

// ── 三 突進 ──
function charge(e: Ent, k: Ctx): void {
  const { s, fx } = k;
  e.fh = 0;
  if (downed(e, k)) return;
  if (e.act === '' || e.act === 'rest') {
    // はじめは、来た人たちの反対側から
    e.dir = e.act === '' || e.fx > e.cx ? -1 : 1;
    // 端へ下がる
    const home = e.dir > 0 ? e.L + 1.5 * T : e.R - 1.5 * T;
    e.fx += clamp(home - e.fx, -6, 6);
    if (e.tm < BK.REST || Math.abs(home - e.fx) > 1) return;
    e.know = 0;
    go(e, e.round > 0 ? 'nagi' : 'tell');
    fx(e.round > 0 ? 'bk_nagi_tell' : 'bk_tell', e.fx, e.gy - 2 * T, e.dir);
    return;
  }
  if (e.act === 'nagi') {
    if (e.tm < BK.NAGI) return;
    k.spawn('bk_nagi', { x: e.fx - 48 + e.dir * 40, y: e.gy - 1.4 * T, w: 96, h: 0.6 * T, dir: e.dir, tm: 0, sec: e.sec });
    fx('bk_nagi', e.fx, e.gy - T, e.dir);
    go(e, 'tell');
    fx('bk_tell', e.fx, e.gy - 2 * T, e.dir);
    return;
  }
  if (e.act === 'tell') {
    if (e.tm % 18 === 9) fx('ino_scratch', e.fx - e.dir * 20, e.gy, e.dir);
    if (e.tm < BK.TELL) return;
    go(e, 'dash');
    fx('bk_dash', e.fx, e.gy, e.dir);
    return;
  }
  // dash
  e.fx += e.dir * BK.DASH;
  if (e.tm % 9 === 0) fx('ino_step', e.fx, e.gy, 1);
  const front = e.fx + e.dir * 1.5 * T;
  const ahead = (a: number, b: number) => ropeHit(s, { x: e.dir > 0 ? front + a * T : front - b * T, y: e.gy - 20, w: (b - a) * T, h: 30 });
  if (!e.know && e.act === 'dash') {
    const near = ahead(0, 6);
    const far = near ? null : ahead(6, 15);
    if (far && far.taut && far.both) {
      e.know = 1;
      fx('ino_know', e.fx, e.gy - 6 * T);
    }
  }
  if (e.know === 1 && ahead(0, 1.4)) {
    e.know = 2;
    e.jump = 34;
    fx('ino_jump', e.fx, e.gy);
  }
  if (e.jump > 0) {
    e.jump--;
    e.fh = 1.6 * T * dsin((e.jump / 34) * 3.1416);
  } else {
    const r = ropeHit(s, { x: e.fx - 1.2 * T, y: e.gy - 18, w: 2.4 * T, h: 26 });
    if (r && r.taut && r.both) {
      fx('ino_trip', r.x, r.y, 2, e.dir);
      fallDown(e, k, e.fx + e.dir * 5 * T);
      e.fx = e.hx - e.dir * 4 * T;
      return;
    }
    if (r && r.taut && r.by !== 2) {
      const h = s.h[r.by];
      h.vx = e.dir * 6;
      h.vy = Math.min(h.vy, -4);
      h.on = 0;
      h.noAir = 14;
    }
    const b = partsOf(e).body;
    for (const i of [0, 1] as const) if (!s.h[i].gone && overlap(s.h[i], b, 5)) k.kill(i, 'crush');
  }
  if (e.dir > 0 ? e.fx > e.R - 1.5 * T : e.fx < e.L + 1.5 * T) {
    fx('bk_wall', front, e.gy - 3 * T, 2, 70);
    k.stop(4);
    e.know = 0;
    e.wall = (e.wall ?? 0) + 1;
    go(e, 'rest');
  }
}

// ── 四・五 立ち往生と千本目 ──
function stand(e: Ent, k: Ctx): void {
  const { s, fx } = k;
  e.fh = 0;
  const r = ropeOf(s);
  if (e.act === '' || e.act === 'rest') go(e, 'stand');
  if (e.act === 'stand' && e.tm > (e.dan === 5 ? 180 : 240)) {
    go(e, 'tame');
    fx('bk_tame', e.cx, e.gy - 6 * T);
  } else if (e.act === 'tame' && e.tm > 40) {
    go(e, 'shake');
    fx('bk_shake', e.cx, e.gy - 6 * T);
  } else if (e.act === 'shake') {
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || h.grab || h.on !== 2) continue;
      if (s.e.some((q) => q.t === 'bk_dai' && q.id === h.onId)) heroX(s, k.lv, i, h.x + 13 < e.cx ? -2.5 : 2.5, 1);
    }
    if (e.tm > BK.SHAKE) go(e, 'stand');
  }
  if (e.dan === 4) {
    for (const j of [0, 1] as const) {
      const id = j ? e.peg1 : e.peg0;
      if (e.done[j] || !looped(s, id) || !pulledTogether(s, SYNC)) continue;
      clearPull(s);
      e.done[j] = 1;
      dropPeg(k, id);
      fx('bk_pull', e.cx + (j ? 2.2 : -2.2) * T, e.gy - (BK.SHO + 1.5) * T, 1);
      hurt(e, k, e.cx + (j ? 2.2 : -2.2) * T, e.gy - (BK.SHO + 1.5) * T);
    }
    return;
  }
  // 千本目: まげに掛けて、2人とも同じ側で重くなると、傾いていく。1人なら少しだけ、左右に分かれるとつり合う
  let n = 0;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const dx = h.x + 13 - e.cx;
    const pulls = !h.on && !h.gone && !!r && r.heavy[i] === 1 && looped(s, e.peg0) && h.y + 34 > e.gy - (BK.SHO + 0.7) * T && Math.abs(dx) > 1.3 * T;
    if (pulls) {
      if (!e.done[i]) e.since[i] = s.f;
      e.done[i] = (dx < 0 ? -1 : 1) * GRIP;
    }
    else e.done[i] -= Math.sign(e.done[i]);
    n += Math.sign(e.done[i]);
  }
  const was = Math.abs(e.ang);
  if (Math.abs(n) === 2) e.ang += (n / 2) * 0.011;
  else if (Math.abs(n) === 1) e.ang = approach(e.ang, n * 0.09, 0.004);
  else {
    e.ang = approach(e.ang, 0, 0.006);
    if (e.done[0] && s.f % 30 === 0) fx('bk_even', e.cx, e.gy - BK.MAGE * T);
  }
  const now = Math.abs(e.ang);
  if (Math.abs(n) === 2 && Math.floor(was / 0.09) < Math.floor(now / 0.09)) fx('bk_lean', e.cx + dsin(e.ang) * BK.MAGE * T, e.gy - 8 * T, now / TIP);
  for (const q of s.e) if (q.t === 'bk_dai' && q.boss === e.id) q.solid = now > 0.14 ? 0 : 2;
  if (now < TIP) return;
  e.dir = Math.sign(e.ang);
  fx('bk_pull', e.cx, e.gy - BK.MAGE * T, 2);
  hurt(e, k, e.cx, e.gy - BK.MAGE * T);
  // ほぼ同時に重くなれたら、褒美の具が落ちてくる
  const g = s.e.find((q) => q.t === 'gu' && q.sec === e.sec && !q.gone);
  if (g && Math.abs(e.since[0] - e.since[1]) <= 20) {
    const i = e.since[0] > e.since[1] ? 0 : 1;
    g.x = s.h[i].x;
    g.y = s.h[i].y - 30;
    takeGu(g, i, k);
  }
}
/** ⑤で引く力が残るフレームと、もう戻れない傾き */
const GRIP = 45;
const TIP = 0.36;

/** 橋の端の柱。弁慶が突進でぶつかると折れて、上に載っている具が落ちてくる。h(7) */
registerEnt('bk_hashira', {
  make: (d) => ({ y: d.y - T * ((d.h ?? 7) - 1), w: T, h: T * (d.h ?? 7), solid: 0, dead: 0 }),
  step(e, k) {
    const g = k.s.e.find((q) => q.t === 'gu' && q.sec === e.sec && !q.gone);
    if (!e.dead) {
      const b = k.s.e.find((q) => q.t === 'benkei' && q.sec === e.sec);
      if (!b || !b.wall || Math.abs(b.fx - e.x) > 5 * T) return;
      e.dead = 1;
      k.fx('break', e.x + e.w / 2, e.y + e.h / 2, 2, e.w);
      return;
    }
    e.dead++;
    if (g && g.y < e.y + e.h - 26) g.y = Math.min(e.y + e.h - 26, g.y + Math.min(8, e.dead * 0.4));
  },
});
/** 倒れた弁慶の腹。上から乗ると弾む */
registerEnt('bk_hara', {
  step(e) {
    if (e.pop > 0) e.pop--;
  },
  touch(e, h, i, k) {
    if (h.vy < 1 || h.y + h.h > e.y + 30) return;
    h.vy = -10.5;
    h.on = 0;
    h.jumped = 0;
    e.pop = 14;
    k.fx('bk_boyon', h.x + 13, e.y, i);
  },
});
registerEnt('bk_kobu', {});
registerEnt('bk_dai', {});
registerEnt('bk_wave', {
  step(e, k) {
    e.tm++;
    e.x += e.dir * BK.WAVE;
    if (e.tm * BK.WAVE > BK.WAVE_LEN * T) e.gone = 1;
    if (e.tm % 5 === 0) k.fx('bk_wave', e.x + 13, e.y + e.h, e.dir);
  },
  touch(e, h, i, k) {
    if (e.got[i] || h.grab === 2 || !overlap(h, e, 3)) return;
    e.got[i] = 1;
    h.lock = 30;
    h.vy = -4.5;
    h.vx = e.dir * 3;
    h.on = 0;
    h.act = 'fly';
    h.actT = 30;
    k.fx('bonk', h.x + 13, h.y + 30, i);
  },
});
registerEnt('bk_nagi', {
  step(e, k) {
    e.tm++;
    e.x += e.dir * 7;
    if (e.tm > 200) e.gone = 1;
    if (e.tm % 6 === 0) k.fx('wind', e.x + 48, e.y + 9, e.dir, 0);
  },
  touch(e, h, i, k) {
    if (overlap(h, e, 4)) k.kill(i, 'saw');
  },
});
