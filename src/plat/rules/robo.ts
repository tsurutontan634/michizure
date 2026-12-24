// 9章「体の縁」: 1体のからくりロボ「ニコイチ号」を2人で動かす。
//
// ステージでの書き方(1つの区画の例)
//   rules: { robo: { mode: 'walk' } }   walk=足と腕 / step=左右の足 / cart=トロッコの両腕 / climb=よじ登り。省くと walk
//   opt: { leg: 1 }                     その区画を始めるときの足役(0=ミチ 1=ヅレ)。step は左足、cart は下の腕、climb は左手の人
//   opt: { climb: { L:[0,2,…], R:[1,3,…], x: 6 } }  climb の手がかり(段)と、真ん中の列。0段=灯籠の床に足がつく高さ
//   opt: { cart: 3.2 }                  トロッコの速さ
//   rules は次の区画にも続く(戻すときは { robo: true })。opt は区画ごと。部品の一覧は ents/robo.ts の先頭
// 出発の位置は灯籠 C。ロボの中心が灯籠の列に合う(step は C の列と、その右の列に足がつく)。C は区画の左から3列目以降に。
//
// ボタン  walk: 足=←→ A跳ぶ B四股 ↓しゃがむ / 腕=向き+B殴る・つかむ・投げる、A盾、↑で上 / C=交代(相方が45f以内にCで成立)
//         step: 後ろの足の人だけが →小股 A大股 B蹴り(↑+Bすくい蹴り)、前の足の人だけが ←引き足 / C=左右を入れ替え
//         cart: 上の腕・下の腕とも B殴る、A盾 / climb: B次の手がかり ↓離す
//
// 部品から使う道具は robo-core.ts:
//   strike(k, box, {from, by, guard})  敵の攻撃。盾の判定まで行う   hurt / breakRobo  ねじ−1 / 即アウト
//   PUNCH STOMP GRAB THROW に部品の名前で関数を足すと、拳・四股・つかむ・投げるに反応する
//   yen(k, だれ, 円, x, y)  弁償額   warn(k, 向き)  「来る!」の吹き出し   robo(k.s)  今のロボ
// 盤面の外の人(h.gone)なので、ふつうの部品の touch は呼ばれない。具・溶岩・とげ・プレスはここで見ている。
// 統計: s.st.bensho(弁償額・円) matasaki(股裂き) musi(交代を無視) tate(盾のフレーム) gochin
import { NO_PAD } from '../../core/pad.ts';
import { approach, sign } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import type { Pad } from '../../core/types.ts';
import { GRAV_DN, GRAV_UP, MAX_FALL, T } from '../consts.ts';
import { TL } from '../level.ts';
import { takeGu } from '../ents/base.ts';
import { hit, sweepX, sweepY, touchTile } from '../phys.ts';
import { ENTS, registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Body, Ent, PlatState } from '../state.ts';
import { GRAB, PUNCH, RB, STOMP, THROW, armOf, breakRobo, cxOf, footOf, footOwner, near, newArm, robo, say, shieldBox, strike, swapRoles, warn } from './robo-core.ts';
import type { Arm, Box, Robo, RoboMode, Side } from './robo-core.ts';
import { startStep, stepStep } from './robo-step.ts';
import { cartStep, climbStep, startCart, startClimb } from './robo-ride.ts';

export * from './robo-core.ts';

const modeOf = (s: PlatState): RoboMode => (s.rules.robo as any)?.mode ?? 'walk';
const optOf = (k: Ctx): Record<string, any> => k.lv.secs[k.s.sec].opt;

/** 地形と部品にぶつかりながら動かす。横にぶつかった相手は hit に残る */
export function moveRobo(k: Ctx, r: Robo, dx: number, dy: number): boolean {
  let bump = false;
  if (dx) {
    const m = sweepX(k.s, k.lv, r as Body, dx);
    r.x += m;
    bump = Math.abs(m) < Math.abs(dx) - 0.001;
  }
  if (dy) {
    const m = sweepY(k.s, k.lv, r as Body, dy, false);
    r.y += m;
    if (Math.abs(m) < Math.abs(dy) - 0.001) return true;
  }
  return bump;
}

function build(k: Ctx): Robo {
  const { s } = k;
  const sp = k.lv.secs[s.sec].spawn;
  const cx = (sp[0].x + sp[1].x) / 2;
  const fy = sp[0].y;
  const mode = modeOf(s);
  const r: Robo = {
    x: cx - RB.W / 2, y: fy - RB.H, w: RB.W, h: RB.H, vx: 0, vy: 0, g: 1, on: 1, onId: -1, px: 0, py: 0,
    mode, sec: s.sec, leg: optOf(k).leg === 1 ? 1 : 0, face: 1, hp: RB.HP, inv: 0, stun: 0, stunK: '', astun: 0,
    duck: 0, jp: 0, jb: 0, coy: 0, sk: 0, skCd: 0, rush: 0, chain: 0, walk: 0, air: 0, cling: 0, top: 0, kb: 0,
    arms: [newArm(), newArm()], sh: 0, shD: 1, shT: 0, held: -1, heldT: 0, knee: 0, land: 99,
    call: { who: -1, t: 0, n: 0 }, swT: 0, swCd: 0, quiet: 60, say: [{ k: '', t: 0 }, { k: '', t: 0 }], warn: { d: 1, t: 0 }, fin: 0, chg: 0, fb: [0, 0],
    st: { f: [0, 1], row: 0, mv: -1, kd: 0, fr: 0, to: 0, t: 0, dur: 0, slow: [0, 0], q: -1, qk: 0, pen: 0, fall: 0, pl: [0, 0], br: [0, 0], n: 0 },
    cl: { n: [0, 1], off: [0, 0], t: [0, 0], fr: [0, 1], sway: 0, slip: 0, y0: 0, x0: 0 },
    ca: { v: 0, hold: 0 },
  };
  s.x.robo = r;
  enter(k, r, cx, fy);
  return r;
}
/** 今のモードの体勢を作る */
function enter(k: Ctx, r: Robo, cx: number, fy: number): void {
  if (r.mode === 'step') startStep(r, cx, fy);
  else if (r.mode === 'cart') startCart(r, optOf(k).cart ?? 3.2);
  else if (r.mode === 'climb') startClimb(k, r, optOf(k).climb ?? {}, cx, fy);
}
/** 次の灯籠に着いた。ねじを満タンにし、受け持ちと体勢をその区画の物にする */
function arrive(k: Ctx, r: Robo): void {
  r.sec = k.s.sec;
  r.top = 0;
  r.hp = RB.HP;
  r.quiet = Math.max(r.quiet, 60);
  const mode = modeOf(k.s);
  if (mode !== r.mode) {
    const h = r.h;
    r.mode = mode;
    r.duck = 0;
    r.h = RB.H;
    r.y += h - RB.H;
    r.vx = r.vy = r.stun = r.sh = r.jp = r.sk = 0;
    r.top = 0;
    enter(k, r, cxOf(r), footOf(r));
    k.fx('robo_henkei', cxOf(r), r.y + 50);
  }
  if ((optOf(k).leg === 1 ? 1 : 0) !== r.leg) swapRoles(k, 2);
}

/** 主役2人の位置をロボに合わせる(灯籠・鳥居・自動操作が見る) */
function sync(s: PlatState, r: Robo): void {
  for (const h of s.h) {
    h.gone = 1;
    h.x = cxOf(r) - h.w / 2;
    h.y = footOf(r) - h.h;
    h.vx = r.vx;
    h.vy = r.vy;
    h.on = r.on ? 1 : 0;
    h.face = r.face;
    h.hold = -1;
  }
}

function tick(r: Robo): void {
  for (const q of ['inv', 'skCd', 'rush', 'swCd', 'quiet', 'knee', 'astun', 'jb'] as const) if (r[q] > 0) r[q]--;
  if (r.warn.t > 0) r.warn.t--;
  for (const q of r.say) if (q.t > 0) q.t--;
  if (r.rush === 0) r.chain = 0;
}

/** 交代の呼びかけ */
function callSwap(k: Ctx, r: Robo): void {
  const { s } = k;
  if (r.call.t > 0 && --r.call.t === 0) {
    s.st.musi[1 - r.call.who]++;
    k.fx('robo_musi', cxOf(r), r.y, r.call.who);
    r.call = { who: -1, t: 0, n: 0 };
  }
  for (const i of [0, 1] as const) {
    if (!(k.pads[i].pressed & BTN.C)) continue;
    if (r.mode === 'climb' || r.st.fall || (r.mode === 'step' && r.st.mv >= 0)) continue;
    if (r.swCd > 0) {
      k.fx('robo_mada', cxOf(r), r.y, i);
      say(r, i, 'mada', 30);
      continue;
    }
    if (r.call.t > 0 && r.call.who !== i) {
      s.st.power[0]++;
      s.st.power[1]++;
      swapRoles(k, 0);
      return;
    }
    r.call = { who: i, t: RB.ASK, n: Math.min(6, r.call.n + 1) };
    k.fx('robo_yobu', cxOf(r), r.y, i, r.call.n);
  }
}

registerRule('robo', {
  start(k) {
    k.s.x.roboSumo = k.s.x.roboFin = 0;
    const { st } = k.s;
    for (const n of ['bensho', 'matasaki', 'musi', 'tate', 'gochin']) if (!st[n]) st[n] = [0, 0];
    sync(k.s, build(k));
  },
  force(k) {
    const { s } = k;
    const r = robo(s);
    if (!r) return;
    if (r.sec !== s.sec) arrive(k, r);
    s.st.first[0] = s.st.first[1] = 0; // 灯籠にはいつも2人で着く
    emotes(k);
    tick(r);
    r.cling = 0;
    for (const e of s.e) if (e.t === 'rashi' && e.st === 1 && !e.gone) r.cling++;
    callSwap(k, r);
    if (r.swT > 0) {
      r.swT--;
      if (r.mode === 'walk' && !r.on) fly(k, r);
    } else if (r.mode === 'walk') walkStep(k, r);
    else if (r.mode === 'step') stepStep(k, r);
    else if (r.mode === 'cart') cartStep(k, r);
    else climbStep(k, r);
    if (!s.dead) touches(k, r);
    if (!s.dead) sync(s, r);
  },
});

function emotes(k: Ctx): void {
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    const p = k.pads[i];
    if (!p.held) k.s.st.idle[i]++;
    if (p.emote && (h.emo !== p.emote || h.emoT < 70)) {
      h.emo = p.emote;
      h.emoT = 90;
      k.s.st.emo[i]++;
      if (p.emote === 2) k.s.st.sorry[i]++;
      k.fx('emote', h.x + h.w / 2, h.y, i, p.emote);
    } else if (h.emoT > 0 && --h.emoT === 0) h.emo = 0;
  }
}

// ── 足と腕 ──
function walkStep(k: Ctx, r: Robo): void {
  const L = r.leg;
  const A = armOf(r);
  const lp = r.stun > 0 ? NO_PAD : k.pads[L];
  if (r.stun > 0 && --r.stun === 0) r.stunK = '';
  armsStep(k, r, k.pads[A], A);
  legsStep(k, r, lp, L);
}

function legsStep(k: Ctx, r: Robo, p: Pad, L: 0 | 1): void {
  const { s } = k;
  // 乗っている床が動いた分だけ運ばれる
  if (r.on === 2) {
    const e = s.e.find((q) => q.id === r.onId);
    if (e) {
      const save = e.solid;
      e.solid = 0;
      moveRobo(k, r, e.x - r.px, e.y - r.py);
      e.solid = save;
    }
  }
  const shield = r.sh > 0;
  if (p.pressed & BTN.A) r.jb = 8;
  if (r.on) r.coy = 7;
  else if (r.coy > 0) r.coy--;

  // しゃがむ
  const want = p.y > 0 && r.on !== 0 && !r.jp && !r.sk && r.held < 0;
  if (want !== !!r.duck) {
    const dh = RB.H - RB.HD;
    if (want) {
      r.duck = 1;
      r.h = RB.HD;
      r.y += dh;
      k.fx('robo_kusshin', cxOf(r), footOf(r));
    } else if (sweepY(s, k.lv, r as Body, -dh, false) <= -dh + 0.01) {
      r.duck = 0;
      r.h = RB.H;
      r.y -= dh;
    }
  }

  // 四股
  if (r.sk > 0) {
    if (++r.sk >= RB.SHIKO) {
      r.sk = 0;
      r.skCd = RB.SHIKO_CD;
      shiko(k, r);
    }
  } else if (r.fin) {
    if (p.pressed & BTN.B) r.fb[L] = 45;
  } else if (p.pressed & BTN.B && r.on && r.skCd === 0 && !r.jp && !r.duck) {
    r.sk = 1;
    s.st.power[L]++;
    k.fx('robo_shiko0', cxOf(r), footOf(r));
  }

  // 跳ぶ
  if (r.jb > 0 && !r.sk && r.coy > 0 && !r.jp) {
    r.jb = 0;
    if (shield) {
      // 盾を構えている間は跳べない。ガクッと沈むだけ
      r.stunK = 'gaku';
      r.stun = 12;
      say(r, L, 'tatejama', 55);
      k.fx('robo_gaku', cxOf(r), footOf(r), L);
    } else if (!r.duck || sweepY(s, k.lv, r as Body, -(RB.H - RB.HD), false) < -(RB.H - RB.HD) + 0.02) {
      if (r.duck) {
        r.duck = 0;
        r.y -= RB.H - RB.HD;
        r.h = RB.H;
      }
      r.jp = RB.PRE;
    }
  }
  if (r.jp > 0 && --r.jp === 0) {
    r.vy = -(r.held >= 0 ? RB.JUMPC : RB.JUMP);
    r.on = 0;
    r.coy = 0;
    s.st.jumps[L]++;
    k.fx('robo_jump', cxOf(r), footOf(r), L);
  }

  // 歩く
  let top: number = r.top || (r.rush > 0 ? RB.RUSH : RB.WALK);
  if (r.held >= 0) top = Math.min(top, RB.CARRY);
  if (r.duck || shield) top = RB.SLOW;
  top = Math.max(0.6, top - 0.5 * r.cling);
  const free = r.on || !shield; // 盾を構えたまま宙にいると、足が効かない
  const x = r.sk || !free ? 0 : p.x;
  if (x) r.face = x;
  if (!r.on && !free) {
    /* そのまま流れる */
  } else if (x) {
    const over = sign(r.vx) === x && Math.abs(r.vx) > top;
    r.vx = approach(r.vx, x * top, over ? 0.05 : sign(r.vx) === -x ? RB.DEC : r.rush > 0 ? RB.ACC * 1.6 : RB.ACC);
  } else r.vx = approach(r.vx, 0, r.on ? RB.DEC : 0.05);

  fly(k, r);

  if (r.on) {
    s.st.dist[L] += Math.abs(r.vx);
    const w0 = Math.floor(r.walk / 44);
    r.walk += Math.abs(r.vx);
    if (Math.floor(r.walk / 44) !== w0 && Math.abs(r.vx) > 0.5) k.fx('robo_ashi', cxOf(r) + r.face * 18, footOf(r), Math.floor(r.walk / 44) & 1, Math.abs(r.vx));
  } else s.st.air[L]++;
}

const floorBelow = (k: Ctx, r: Robo, x: number): boolean => sweepY(k.s, k.lv, { ...(r as Body), x: x - 6, w: 12, y: footOf(r) - 8, h: 8 }, 24, false) < 24;
/** 速さのぶん動かし、重力と着地を扱う */
function fly(k: Ctx, r: Robo): void {
  if (r.kb && r.on && !floorBelow(k, r, cxOf(r) + r.kb * 3 + sign(r.kb) * 12)) r.kb = 0; // 押し戻されて穴に落ちることはない
  const v = r.vx + r.kb;
  r.kb = approach(r.kb, 0, 0.22);
  if (Math.abs(v) > 0.001) {
    moveRobo(k, r, v, 0);
    if (hit.kind) {
      const e = hit.ent;
      // 壊れていない壁に、走ってぶつかると「ごちん」
      if (e && e.gochin && Math.abs(r.vx) >= 1.5 && r.on && sign(r.vx) === sign(v)) {
        k.s.st.gochin[r.leg]++;
        r.stun = 30;
        r.stunK = 'gochin';
        r.rush = 0;
        e.shk = 14;
        k.fx('robo_gochin', r.vx > 0 ? r.x + r.w : r.x, r.y + 34, sign(r.vx));
        r.vx = -sign(r.vx) * 1.7;
      } else {
        r.vx = 0;
        r.kb = 0;
      }
    }
  }
  if (r.on) r.vy = 0;
  r.vy = Math.min(MAX_FALL, r.vy + (r.vy < 0 ? GRAV_UP : GRAV_DN));
  const was = r.on;
  const v0 = r.vy;
  const m = sweepY(k.s, k.lv, r as Body, r.vy, false);
  const kind = hit.kind;
  const e = hit.ent;
  r.y += m;
  if (kind && r.vy > 0) {
    r.on = kind === 2 ? 2 : 1;
    r.onId = kind === 2 && e ? e.id : -1;
    if (kind === 2 && e) {
      r.px = e.x;
      r.py = e.y;
    }
    r.vy = 0;
    if (!was) {
      r.land = 0;
      k.fx('robo_land', cxOf(r), footOf(r), v0);
    }
    r.air = 0;
  } else {
    if (kind && r.vy < 0) {
      r.vy = 0;
      k.fx('robo_goto', cxOf(r), r.y);
    }
    r.on = 0;
    r.air++;
  }
  if (r.land < 99) r.land++;
}

function shiko(k: Ctx, r: Robo): void {
  k.fx('robo_shiko', cxOf(r), footOf(r), RB.SHIKO_R);
  k.stop(5);
  for (const e of k.s.e) {
    if (e.gone || e.off || !STOMP[e.t]) continue;
    const dx = Math.max(0, Math.abs(e.x + e.w / 2 - cxOf(r)) - e.w / 2);
    if (dx <= RB.SHIKO_R && e.y + e.h > footOf(r) - T * 3 && e.y < footOf(r) + T * 1.5) STOMP[e.t](e, k, dx, r);
  }
}

// ── 腕 ──
/** 狙っている向き。押さなければロボの向き */
export const aimOf = (r: Robo, p: Pad): Side => (p.y < 0 ? 2 : p.x ? p.x : r.face);

/** 拳の届く範囲。t フレーム目 */
export function punchBox(r: Robo, a: Arm, low = false): Box {
  const n = Math.min(1, (a.t + 1) / 3);
  const f = footOf(r);
  if (a.d === 2) {
    const L = T * (a.big ? 2.6 : 2) * n;
    return { x: cxOf(r) - 30, y: r.y - L, w: 60, h: L + 20 };
  }
  const L = T * (a.big ? 4 : 3) * n;
  const y = r.mode === 'cart' ? (low ? [13, 64] : [70, 122]) : r.duck ? [16, 64] : [24, 96];
  return { x: a.d > 0 ? r.x + r.w - 10 : r.x - L + 10, y: f - y[1], w: L, h: y[1] - y[0] };
}

/** 1本の腕を進める。kind=0 上(ふつう) 1 下 */
export function armStep(k: Ctx, r: Robo, a: Arm, go: boolean, aim: Side, by: 0 | 1, kind: 0 | 1): void {
  if (a.nT > 0 && a.ph === 0) a.nT--;
  if (go) a.buf = 12;
  else if (a.buf > 0) a.buf--;
  if (a.ph === 0) {
    if (a.buf > 0 && r.astun === 0) {
      a.buf = 0;
      a.n = a.nT > 0 ? a.n + 1 : 1;
      a.big = a.n >= 3 ? 1 : 0;
      a.d = aim;
      a.ph = 1;
      a.t = 0;
      a.hits = [];
      a.got = 0;
      k.fx('robo_furi', cxOf(r), r.y + 50, a.big, by);
    }
    return;
  }
  a.t++;
  if (a.ph === 1 && a.t >= (a.big ? 10 : 6)) {
    a.ph = 2;
    a.t = 0;
  }
  if (a.ph === 2) {
    const box = punchBox(r, a, kind === 1);
    for (const e of k.s.e) {
      if (e.gone || e.off || a.hits.includes(e.id) || !near(box, e as any)) continue;
      if (e.t === 'gu') {
        if (boxed(k, e)) continue;
        takeGu(e, by, k);
        continue;
      }
      const f = PUNCH[e.t];
      const pw = { d: a.d, pow: a.big ? 2 : 1, by, big: a.big, arm: kind };
      let res: 0 | 1 | 2 = 0;
      if (f) res = f(e, k, pw, r);
      else if (ENTS[e.t].smash && e.t === 'brk') {
        ENTS[e.t].smash!(e, k, pw.pow, by);
        res = 1;
      }
      if (!res) continue;
      a.hits.push(e.id);
      const hx = a.d === 2 ? cxOf(r) : a.d > 0 ? Math.min(box.x + box.w, e.x + 10) : Math.max(box.x, e.x + e.w - 10);
      const hy = a.d === 2 ? Math.max(box.y, e.y + e.h - 6) : box.y + box.h * 0.5;
      if (res === 2) {
        r.astun = 20;
        a.ph = 3;
        a.t = 0;
        k.fx('robo_kaan', hx, hy, a.d);
        k.stop(4);
        return;
      }
      if (!a.got) {
        a.got = 1;
        k.fx('robo_hit', hx, hy, a.big, a.d);
        k.stop(6);
      }
    }
    if (a.t >= (a.big ? 10 : 8)) {
      a.ph = 3;
      a.t = 0;
      if (!a.got) k.fx('robo_suka', a.d === 2 ? cxOf(r) : box.x + (a.d > 0 ? box.w : 0), box.y + box.h / 2, a.d);
    }
  } else if (a.ph === 3 && a.t >= (a.big ? 20 : 12)) {
    a.ph = 0;
    a.t = 0;
    a.nT = a.big ? 0 : 20;
    if (a.big) a.n = 0;
  }
}

function armsStep(k: Ctx, r: Robo, p: Pad, A: 0 | 1): void {
  const a = r.arms[0];
  const aim = aimOf(r, p);
  if (r.held >= 0) {
    r.heldT++;
    const e = k.s.e.find((q) => q.id === r.held);
    if (!e || e.gone) r.held = -1;
    else if (p.pressed & BTN.B && r.heldT > 8) {
      r.held = -1;
      r.heldT = 0;
      const dir = p.x ? p.x : r.face;
      THROW[e.t]?.(e, k, r, dir, p.y < 0 ? 1 : p.y > 0 ? 2 : 0);
      a.d = p.y < 0 ? 2 : dir;
      a.ph = 3;
      a.t = 0;
      a.big = 0;
      a.nT = a.n = a.buf = 0;
    }
    if (p.pressed & BTN.DOWN) {
      r.knee = 20;
      k.fx('robo_hiza', cxOf(r), footOf(r), A);
    }
    r.sh = r.shT = 0;
    return;
  }
  // 盾
  const up = !!(p.held & BTN.A) && a.ph === 0 && r.astun === 0;
  if (up) {
    if (r.sh > 0 && r.shD !== aim) r.sh = Math.min(r.sh, 3);
    if (r.sh === 0) k.fx('robo_tate0', cxOf(r), r.y + 50, A);
    r.shD = aim;
    if (r.sh < RB.SHIELD) r.sh++;
    else r.shT++;
    k.s.st.tate[A]++;
    if (r.sh === RB.SHIELD && r.shT === 1) say(r, A, 'tate', 36);
    a.buf = 0;
    return;
  }
  if (r.sh > 0) {
    if (r.shT > 24) say(r, A, 'oroshita', 44);
    if (r.shT > 0) k.fx('robo_tate1', cxOf(r), r.y + 50, A);
    r.sh = r.shT = 0;
  }
  if (r.fin) {
    // 二人パンチの溜め: Bを押している間たまる。離しても、離して押し直しても打つ
    const hold = p.held & BTN.B && p.y >= 0 ? 1 : 0;
    if (r.chg >= 20 && ((p.pressed & BTN.B && p.y >= 0) || (r.bh && !hold))) r.fb[A] = 45;
    r.bh = hold;
    if (p.held & BTN.B && p.y >= 0) r.chg = Math.min(90, r.chg + 1);
    else if (r.chg > 0) r.chg = Math.max(0, r.chg - 2);
    armStep(k, r, a, !!(p.pressed & BTN.B) && p.y < 0, aim, A, 0);
    return;
  }
  // つかめる物があればつかむ
  if (p.pressed & BTN.B && a.ph === 0 && r.astun === 0)
    for (const e of k.s.e)
      if (GRAB[e.t] && !e.gone && !e.off && GRAB[e.t](e, k, r, aim)) {
        r.held = e.id;
        r.heldT = 0;
        r.rush = 0;
        k.fx('robo_tsukamu', cxOf(r), r.y - 10, A);
        k.stop(5);
        return;
      }
  armStep(k, r, a, !!(p.pressed & BTN.B), aim, A, 0);
}

// ── 触れた物 ──
/** まだ取れない具か。色の箱 rhako の中(その色の人の拳でだけ開く)と、屋台の具(食べたときだけ) */
const boxed = (k: Ctx, g: Ent): boolean => !!k.def(g).eat || k.s.e.some((e) => e.t === 'rhako' && !e.gone && near(e as any, g as any));
function touches(k: Ctx, r: Robo): void {
  const { s, lv } = k;
  for (const e of s.e) {
    if (e.gone || e.off) continue;
    if (e.t === 'gu') {
      // 一歩モードの低い具は、その列に足を着けたときだけ取れる
      if (r.mode === 'step' && e.y > (r.st.row - 2) * T) {
        const c = Math.floor((e.x + 12) / T);
        for (const i of [0, 1] as const) if (r.st.f[i] === c && r.st.mv !== i && !e.gone) takeGu(e, footOwner(r, i), k);
        continue;
      }
      const held = r.held >= 0 ? s.e.find((q) => q.id === r.held) : null;
      if (near(e as any, r) || (held && near(e as any, held as any))) takeGu(e, r.leg, k);
    } else if (e.t === 'arrow') {
      const from: Side = e.vx > 0 ? -1 : e.vx < 0 ? 1 : 2;
      const res = strike(k, e as any, { from, why: 'arrow' });
      if (res) e.gone = 1;
    } else if (e.t === 'spring' && r.mode === 'walk' && r.vy >= 0 && !r.duck && near(e as any, r)) {
      r.vy = -11;
      r.on = 0;
      e.t0 = 14;
      k.fx('spring', e.x, e.y);
    }
    if (s.dead) return;
  }
  if (footOf(r) > lv.H * T + 60) return breakRobo(k, r.leg, 'fall');
  let why = '';
  touchTile(lv, { x: r.x + 6, y: r.y + 6, w: r.w - 12, h: r.h - 2 }, (c, _x, ty) => {
    if (c === TL.LIQUID && footOf(r) > ty * T + 12) why = 'lava';
    else if (c >= TL.SPIKE_U && c <= TL.SPIKE_R && !why) why = 'spike';
    return why === 'lava';
  });
  if (why === 'lava') breakRobo(k, r.mode === 'step' ? 2 : r.leg, why);
  else if (why) strike(k, r, { from: 1, by: 'leg', guard: false, why });
}
export { shieldBox, warn };
