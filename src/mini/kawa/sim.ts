// 川下り「かじなし舟」の盤面。ミチは左、ヅレは右。自分がこぐと、自分の側へ寄る。2人でこぐと、まっすぐ速い
import { clamp, len, PI } from '../../core/dmath.ts';
import { rnd } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';
import { COURSES, GATES, GOAL, HEADS, ISLES, at, course, inside, logX, secOf, span } from './course.ts';
import type { Course } from './course.ts';

export const D = PI / 180;
/** 手ざわりと難しさの数値は、ここに集める */
export const K = {
  flow: 2.3, // 流れ(タイル/秒)。こがなくても必ず進む
  side: 3.7, // 横へ寄る速さ(タイル/秒)
  up: 0.13, // こいだときの効き始め(毎フレーム、残りのこの割合だけ近づく)
  down: 0.17, // 放したときの止まり方
  tap: 16, // トンと1回押したときに、こいでいる長さ
  cycle: 22, // 櫂の動きひと回し
  both: 0.8, // 2人でこいだときに増す速さ
  kick: 0.42, // こぎ始めがそろったときの、ひと押し
  sync: 15, // そろったとみなす差
  cap: 0.85, // ふだんの、増す速さの上限
  capEnd: 3.4, // 滝の手前の上限
  dash: 268, // ここから先は、滝への助走
  fade: 0.985, // 増した速さの減り方
  fadeEnd: 0.994, // 助走の間は、減りにくい
  gateV: 0.5, // 柵を突き破れる勢い
  hold: 10, // ぶつかってから痛がるまでの溜め。相方の操作が遅れて届いても、結果がちらつかない
  bump: 28, // はじかれて横へずれる長さ
  inv: 75,
  drop: 5, // ぶつかると落とす桃
  shore: 0.92, // 岸と舟の間
  afloat: 3, // そのうち、川に浮いて拾い直せる数。残りは鯉のおなかへ
  planks: 4,
  bail: 100, // かき出す水の量
  scoop: 4.5, // 1回でかき出す量
  grab: 72, // 河童が顔を出してから、つかむまで
  pull: 1, // 河童が引っぱる速さ
  kappa: 60 * 6, // 河童があきるまで
  water: 26, // 次の水かけまで
  fly: 9, // 水が届くまで
  leap: [0.7, 1.8], // 滝を飛ぶ勢いの目安 [なんとか着水, 大ジャンプ]。着水は both より低く。長押しを続けるだけで届くように
  fin: 262, // 滝の場面の長さ
};
export const MARKS = [420, 580, 720] as const;
/** 舟の当たり。[前後のずれ, 半径] */
const BODY = [[0, 0.6], [0.95, 0.46], [-0.9, 0.46]] as const;

export interface Kappa {
  /** 0=もぐっている 1=近づく 2=つかんでいる 3=飛ばされた 4=飽きて帰る 5=おしまい */
  st: number;
  t: number;
  /** 残りのがんばり。水で5、つかまれた人がばたばたすると1減る */
  hp: number;
}
export interface Kawa {
  f: number;
  rng: number;
  /** コースの番号 */
  id: number;
  x: number;
  y: number;
  /** 横の速さ */
  vx: number;
  /** 流れより余分に進む速さ */
  v: number;
  /** 舟の傾き(度)。見た目だけ */
  th: number;
  /** こいでいる残り。押している間は減らない */
  on: [number, number];
  /** 櫂の動きの進み具合。0=休み */
  ph: [number, number];
  last: [number, number];
  /** 最後にこぎ始めたフレーム */
  hit0: [number, number];
  combo: number;
  comboT: number;
  planks: number;
  inv: number;
  /** ぶつかった瞬間の溜め。n=岩の番号 100+流木 200+島 */
  grip: { t: number; n: number; to: number; side: 0 | 1 };
  bump: number;
  hitT: number;
  hitSide: 0 | 1;
  hitRock: number;
  hits: number;
  /** 舟にたまった水。0より大きい間は、2人でかき出す */
  bail: number;
  bailT: number;
  bails: number;
  scoop: [number, number];
  /** 島の鼻に刺さっている残り */
  stuck: number;
  nosed: number;
  sec: number;
  secT: number;
  /** 岸をこすっている長さ */
  rub: number;
  got: number[];
  /** 落とした桃 [x, y, たったフレーム, 落とした所のx, y] */
  loose: number[][];
  peach: number;
  run: number;
  runT: number;
  /** 柵。0=まだ 1=突き破った 2=押し開けた */
  gate: number[];
  jam: number;
  kappa: Kappa[];
  waterT: [number, number];
  shot: [number, number];
  wet: [number, number];
  /** 相方の側のキーを押した合図の残り */
  oops: [number, number];
  fall: { t: number; kind: number; x: number; pts: number };
  over: number;
  st: { guide: [number, number]; splashP: [number, number]; oar: [number, number]; kappa: [number, number]; scoop: [number, number]; oops: [number, number]; peach: [number, number] };
}
export function init(seed: number): Kawa {
  const s = { rng: seed >>> 0 } as Kawa;
  const id = Math.floor(rnd(s) * COURSES);
  const o = course(id);
  return {
    f: 0, rng: s.rng, id, x: 0, y: 0, vx: 0, v: 0, th: 0, on: [0, 0], ph: [0, 0], last: [-999, -999], hit0: [-99, -99], combo: 0, comboT: 0,
    planks: K.planks, inv: 0, grip: { t: 0, n: -1, to: 0, side: 0 }, bump: 0, hitT: 0, hitSide: 0, hitRock: -1, hits: 0,
    bail: 0, bailT: 0, bails: 0, scoop: [0, 0], stuck: 0, nosed: -1, sec: 0, secT: 0, rub: 0,
    got: o.peach.map(() => 0), loose: [], peach: 0, run: 0, runT: 0, gate: GATES.map(() => 0), jam: 0,
    kappa: o.kappa.map(() => ({ st: 0, t: 0, hp: 10 })), waterT: [0, 0], shot: [0, 0], wet: [0, 0], oops: [0, 0],
    fall: { t: 0, kind: 0, x: 0, pts: 0 }, over: 0,
    st: { guide: [0, 0], splashP: [0, 0], oar: [0, 0], kappa: [0, 0], scoop: [0, 0], oops: [0, 0], peach: [0, 0] },
  };
}
/** i の櫂をつかんでいる河童の番号。いなければ -1 */
export const heldBy = (s: Kawa, i: number): number => s.kappa.findIndex((k, n) => k.st === 2 && course(s.id).kappa[n][1] === i);
export const score = (s: Kawa): number => s.peach * 10 + s.fall.pts;
/** 自分の櫂。A のほか、自分の側の向きのキーでもこげる */
const rowKey = (i: number): number => BTN.A | (i ? BTN.RIGHT : BTN.LEFT);

/** いま舟を動かしていた人。2人とも、またはだれもこいでいなければ -1 */
function driver(s: Kawa, ago: number): number {
  const a = s.f - s.last[0] < ago;
  const b = s.f - s.last[1] < ago;
  return a === b ? -1 : a ? 0 : 1;
}
function hurt(s: Kawa, o: Course, side: 0 | 1, n: number, fx: Fx): void {
  s.inv = K.inv;
  s.hitT = 40;
  s.hitSide = side;
  s.hitRock = n;
  s.hits++;
  s.planks--;
  s.combo = s.run = 0;
  s.v *= 0.3;
  const w = driver(s, 50);
  if (w >= 0) s.st.guide[w]++;
  const lose = Math.min(K.drop, s.peach);
  s.peach -= lose;
  for (let j = 0; j < Math.min(lose, K.afloat); j++) {
    const y = s.y + 5 + j * 1.5;
    s.loose.push([inside(o, s.x + (rnd(s) - 0.5) * 5, y, 1), y, 0, s.x, s.y]);
  }
  fx('rock', s.x, s.y, side, lose);
}
function touch(s: Kawa, n: number, to: number, side: 0 | 1, fx: Fx): void {
  s.grip = { t: K.hold, n, to, side };
  s.vx = 0;
  fx('touch', s.x, s.y, side);
}

export function step(s: Kawa, pads: Pads, fx: Fx): void {
  if (s.over) return;
  s.f++;
  if (s.fall.t > 0) {
    finale(s, fx);
    return;
  }
  const o = course(s.id);
  for (const i of [0, 1] as const) {
    if (s.wet[i] > 0) s.wet[i]--;
    if (s.oops[i] > 0) s.oops[i]--;
    if (s.scoop[i] > 0) s.scoop[i]--;
    if (pads[i].pressed & (i ? BTN.LEFT : BTN.RIGHT) && s.oops[i] === 0) {
      s.oops[i] = 70;
      s.st.oops[i]++;
      fx('oops', s.x, s.y, i);
    }
  }
  if (s.hitT > 0) s.hitT--;
  if (s.runT > 0) s.runT--;
  if (s.comboT > 0) s.comboT--;
  for (const l of s.loose) l[2]++;
  s.secT++;
  if (s.grip.t > 0) {
    if (--s.grip.t === 0) {
      hurt(s, o, s.grip.side, s.grip.n, fx);
      if (s.grip.n >= 200) {
        s.stuck = 84;
        fx('nose', s.x, s.y);
      } else s.bump = K.bump;
    }
    return;
  }
  if (s.stuck > 0) {
    if (--s.stuck === 0) {
      s.bump = K.bump;
      fx('pull', s.x, s.y);
    }
    return;
  }
  if (s.bail > 0 && s.bump === 0) {
    scoop(s, pads, fx);
    return;
  }
  for (const i of [0, 1] as const) water(s, o, i, (pads[i].pressed & (BTN.C | BTN.B)) !== 0, fx);
  for (const i of [0, 1] as const) row(s, i, (pads[i].held & rowKey(i)) !== 0, (pads[i].pressed & rowKey(i)) !== 0, fx);
  if (s.inv > 0) s.inv--;
  move(s, o, fx);
  things(s, o, fx);
  if (s.y >= GOAL) {
    const kind = s.v >= K.leap[1] ? 2 : s.v >= K.leap[0] ? 1 : 0;
    s.fall = { t: 1, kind, x: s.x, pts: 0 };
    fx('lip', s.x, s.y, kind);
  }
}
function row(s: Kawa, i: 0 | 1, held: boolean, press: boolean, fx: Fx): void {
  const k = heldBy(s, i);
  if (k >= 0) {
    s.on[i] = s.ph[i] = 0;
    if (press) {
      s.kappa[k].hp--;
      fx('held', s.x, s.y, i, s.kappa[k].hp);
      if (s.kappa[k].hp <= 0) free(s, k, i, i, fx);
    }
    return;
  }
  if (press) {
    s.on[i] = K.tap;
    if (s.ph[i] === 0 || s.ph[i] > 11) {
      s.ph[i] = 1;
      s.st.oar[i]++;
      fx('oar', s.x, s.y, i);
    }
    const gap = s.f - s.hit0[1 - i];
    if (gap <= K.sync && heldBy(s, 1 - i) < 0) {
      s.hit0[1 - i] = -99; // 1回のこぎ始めは、1度だけ数える
      const cap = s.y > K.dash ? K.capEnd : K.cap;
      if (s.v < cap) s.v = Math.min(cap, s.v + K.kick);
      s.combo = s.comboT > 0 ? s.combo + 1 : 1;
      s.comboT = 70;
      fx('sync', s.x, s.y, s.combo);
    } else s.hit0[i] = s.f;
  } else {
    if (s.on[i] > 0) s.on[i]--;
    if (held && s.on[i] === 0) s.on[i] = 1;
  }
  if (s.on[i] > 0) s.last[i] = s.f;
  if (s.ph[i] > 0 && ++s.ph[i] > K.cycle) {
    s.ph[i] = 0;
    if (held) {
      s.ph[i] = 1;
      fx('oar', s.x, s.y, i);
    }
  }
}
function move(s: Kawa, o: Course, fx: Fx): void {
  const a = s.on[0] > 0;
  const b = s.on[1] > 0;
  const end = s.y > K.dash;
  if (a && b && s.v < K.both) s.v += (K.both - s.v) * 0.035;
  else s.v *= end ? K.fadeEnd : a && b ? 0.99 : K.fade;
  if (s.bump > 0) {
    // はじかれて、すいている側へずれる
    s.bump--;
    s.vx = 0;
    s.x += (s.grip.to - s.x) * 0.16;
    if (s.bump > 14) s.y -= 0.6 / 60;
    if (s.bump === 0) {
      if (s.planks <= 0) {
        s.bail = K.bail;
        s.bailT = 0;
        s.bails++;
        fx('bail', s.x, s.y);
      }
    }
  } else {
    let to = (b ? K.side : 0) - (a ? K.side : 0);
    let flow = K.flow;
    let own = a !== b;
    for (const i of [0, 1])
      if (heldBy(s, i) >= 0) {
        to += i ? K.pull : -K.pull;
        flow = 2;
        own = true;
      }
    s.vx += (to - s.vx) * (own ? K.up : K.down);
    s.x += s.vx / 60;
    flow = gates(s, flow, fx);
    s.y += (flow + s.v) / 60;
  }
  s.th += (clamp(s.vx * 7.5, -30, 30) - s.th) * 0.16;
  // 岸はやわらかい。こすっても、減る物はない
  const [lo, hi] = span(o, s.x, s.y, K.shore);
  if (s.x < lo || s.x > hi) {
    const d = s.x < lo ? 0 : 1;
    s.x = d ? hi : lo;
    s.vx = 0;
    if (s.rub === 0 && s.on[d] > 0) fx('rub', s.x, s.y, d);
    s.rub = 30;
  } else if (s.rub > 0) s.rub--;
  if (s.inv === 0 && s.bump === 0) hazards(s, o, fx);
}
function gates(s: Kawa, flow: number, fx: Fx): number {
  const n = GATES.findIndex((g, i) => !s.gate[i] && s.y > g - 1.75);
  if (n < 0) return flow;
  if (s.v >= K.gateV) {
    s.gate[n] = 1;
    s.jam = 0;
    s.peach += 3;
    fx('smash', s.x, GATES[n]);
    return flow;
  }
  if (s.jam++ === 0) fx('jam', s.x, GATES[n]);
  if (s.jam > 200) {
    s.gate[n] = 2;
    s.jam = 0;
    fx('push', s.x, GATES[n]);
  }
  return -s.v; // つかえて止まる。2人でこぐと勢いだけがたまる
}
function hazards(s: Kawa, o: Course, fx: Fx): void {
  /** 舟を横へずらす先。いる側を優先し、せまければ反対側へ */
  const clear = (x: number, y: number, w: number): number => {
    const l = x - w - 0.95;
    const r = x + w + 0.95;
    const [lo, hi] = span(o, s.x, y, K.shore);
    if (l < lo) return Math.min(r, hi);
    if (r > hi) return Math.max(l, lo);
    return s.x < x ? l : r;
  };
  for (let n = 0; n < o.rocks.length; n++) {
    const [ry, rx, r] = o.rocks[n];
    if (ry < s.y - 3 || ry > s.y + 3) continue;
    for (const [d, q] of BODY)
      if (len(s.x - rx, s.y + d - ry) < r + q) return touch(s, n, clear(rx, ry, r), s.x < rx ? 1 : 0, fx);
  }
  for (let n = 0; n < o.logs.length; n++) {
    const l = o.logs[n];
    if (l[0] < s.y - 3 || l[0] > s.y + 3) continue;
    const x = logX(l, s.f);
    const e = Math.max(0, Math.abs(s.x - x) - l[2]);
    for (const [d, q] of BODY)
      if (len(e, s.y + d - l[0]) < 0.36 + q) return touch(s, 100 + n, clear(logX(l, s.f + 30), l[0], l[2] + 0.3), s.x < x ? 1 : 0, fx);
  }
  ISLES.forEach((i, n) => {
    if (s.nosed === n || s.y < i.y0 - 1.55 || s.y > i.y0 + 0.4 || Math.abs(s.x) > 0.85) return;
    s.nosed = n;
    touch(s, 200 + n, s.x >= 0 ? 1.9 : -1.9, s.x < 0 ? 1 : 0, fx);
  });
}
/** 水びたし。2人の連打でかき出す。だれも押さなくても、そのうち抜ける */
function scoop(s: Kawa, pads: Pads, fx: Fx): void {
  s.bailT++;
  s.v = s.vx = 0;
  s.th *= 0.9;
  s.on = [0, 0];
  s.ph = [0, 0];
  s.bail -= 0.25;
  for (const i of [0, 1] as const)
    if (s.bailT > 16 && pads[i].pressed & rowKey(i)) {
      s.bail -= K.scoop;
      s.scoop[i] = 12;
      s.st.scoop[i]++;
      fx('scoop', s.x, s.y, i);
    }
  if (s.bail > 0) return;
  s.bail = 0;
  s.planks = K.planks;
  s.inv = K.inv;
  fx('dry', s.x, s.y);
}
function free(s: Kawa, n: number, side: 0 | 1, by: 0 | 1, fx: Fx): void {
  const k = s.kappa[n];
  k.st = 3;
  k.t = 0;
  if (by !== side) s.st.kappa[by]++;
  fx('kfly', s.x, s.y, side);
}
/** i が、相方の側へ水をかける */
function water(s: Kawa, o: Course, i: 0 | 1, press: boolean, fx: Fx): void {
  const e = (1 - i) as 0 | 1;
  if (s.waterT[i] > 0) s.waterT[i]--;
  if (press && s.waterT[i] === 0) {
    s.waterT[i] = K.water;
    s.shot[i] = K.fly;
    fx('shot', s.x, s.y, i);
  }
  if (s.shot[i] === 0 || --s.shot[i] > 0) return;
  const n = s.kappa.findIndex((k, m) => o.kappa[m][1] === e && (k.st === 2 || (k.st === 1 && k.t > K.grab * 0.5)));
  if (n < 0) {
    s.wet[e] = 60;
    s.st.splashP[i]++;
    fx('wet', s.x, s.y, e);
    return;
  }
  s.kappa[n].hp -= 5;
  if (s.kappa[n].hp > 0) fx('khit', s.x, s.y, e);
  else free(s, n, e, i, fx);
}
function things(s: Kawa, o: Course, fx: Fx): void {
  const near = (x: number, y: number): boolean => Math.abs(y - s.y) < 1.75 && Math.abs(x - s.x) < 1.2;
  const take = (x: number, y: number): void => {
    s.peach++;
    s.run = s.runT > 0 ? s.run + 1 : 1;
    s.runT = 150;
    const w = driver(s, 60);
    if (w >= 0) s.st.peach[w]++;
    fx('peach', x, y, s.run);
  };
  o.peach.forEach(([y, x], n) => {
    if (s.got[n] || !near(x, y)) return;
    s.got[n] = 1;
    take(x, y);
  });
  s.loose = s.loose.filter((l) => {
    if (l[2] > 30 && near(l[0], l[1])) {
      take(l[0], l[1]);
      return false;
    }
    return l[1] > s.y - 4;
  });
  const sec = secOf(s.y);
  if (sec > s.sec) {
    s.sec = sec;
    s.secT = 0;
    fx('lamp', at(o, s.y)[0], HEADS[sec].y, sec);
  }
  s.kappa.forEach((k, n) => {
    const [ky, side] = o.kappa[n];
    if (k.st === 0) {
      if (s.y > ky - 5) {
        k.st = 1;
        k.t = 0;
        fx('kup', s.x, s.y, side);
      }
      return;
    }
    if (k.st === 5) return;
    k.t++;
    if (k.st === 1 && k.t >= K.grab) {
      // 前の河童がまだいたら、次は順番を待つ
      if (heldBy(s, side) >= 0) {
        k.t = K.grab - 1;
        return;
      }
      k.st = 2;
      k.t = 0;
      s.on[side] = s.ph[side] = 0;
      fx('kgrab', s.x, s.y, side);
    } else if (k.st === 2 && k.t > K.kappa) {
      k.st = 4;
      k.t = 0;
      fx('kbye', s.x, s.y, side);
    } else if ((k.st === 3 || k.st === 4) && k.t > 60) k.st = 5;
  });
}
/** 滝の場面。1〜 落ち口、26〜 空を飛ぶ、128〜 着水、158〜 数える */
export const FIN = { cut: 26, land: 128, tally: 158 };
function finale(s: Kawa, fx: Fx): void {
  const t = ++s.fall.t;
  if (t === FIN.cut) fx('leap', s.x, s.y, s.fall.kind);
  if (t === FIN.land) {
    s.fall.pts = [0, 100, 200][s.fall.kind];
    fx('dive', s.x, s.y, s.fall.kind);
  }
  if (t === FIN.tally) fx('count1', 0, 0);
  if (t === FIN.tally + 18) fx('count2', 0, 0);
  if (t === FIN.tally + 36) fx('count3', 0, 0);
  if (t >= K.fin) s.over = 1;
}
export function result(s: Kawa): ModeResult | null {
  if (!s.over) return null;
  const n = score(s);
  return {
    ok: true, score: n, winner: -1, medal: n < MARKS[0] ? 0 : n < MARKS[1] ? 1 : n < MARKS[2] ? 2 : 3,
    stats: { ...s.st, hits: [s.hits, s.hits], fall: [s.fall.pts, s.fall.pts] },
  };
}

