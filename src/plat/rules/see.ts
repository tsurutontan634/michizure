// 3章 目: 盤面も当たりも2人で同じ。ただし、足場・とげ・敵の一部は片方の画面にしか映らない。
//
// ■ 受け持ち(だれの目に見えるか)
//   地図の see:0 / see:1 は「役0 / 役1 に見える」。役と人の対応は s.swap が決める(見える人 = see ^ swap)。
//   - 区画に入るたび(灯籠・やり直し)に基本の受け持ちへ戻る。区画の途中では、部品 shoji(とりかえ障子)と seki(居場所)が入れ替える。
//   - ステージの opt.shuffle: true で、始めるたびに2人の受け持ちが乱数で逆になる(遊び直すと役が変わる)。自動操作は eyeOf(b.s, 役) で人を引く。
//   - 提灯のある区画(opt.ton)では、いつも 役0=提灯を持っている人(最後に持った人)、役1=手ぶらの人。投げ渡すと受け持ちも替わる。
//
// ■ 区画の opt(SectionDef.opt。どれも省ける)
//   eyes: [['ita'],['toge']]   役0 / 役1 だけに見える物。左上の「目の札」に絵で出る。使える絵は look/see.ts の ICON と look/see2.ts の icons2。両方とも空なら札は出ない
//   ton: 0|1                   この区画の最初に提灯を持つ役(shuffle の基本の受け持ちで人に直す)。暗闇になる。
//                              前の区画から歩いて来たときは、2人とも区画に入ってから持ち主の手へ飛ぶ
//   mir: 0|1                   画面と左右の操作が反対になる役。途中で替えるのは部品 shoji の mir
//   clones: 1                  相方が3人に見える(絵だけ)
//   trade: 1                   目玉交換: 自分の画面は相方が中心で、相方の周り7タイルだけ明るい
//   gu: { 0:'in', 2:'out' }    具(通し番号)を、提灯の灯りの中 / 外でだけ触れるようにする。'sig:3g' なら、信号 3g が出ている間だけ
//   fog: false                 離れすぎ止めを切る(標準は横22タイル。地面にいて、離れる向きへ進むときだけ止まる)
//   peek: [x,y,w,h,行]         2人とも足がこの行より上にいる間、区画のこの範囲を引いて見せる(飛び降りる前に谷底を見せる)
//   lane: [左,幅,下げ,引き] 縦穴用のカメラ。横は区画のこの範囲(タイル)に固定し、縦は下げ(タイル)の分だけ先を見せる。引き(1)で広く映す
//   sym: 15                    左右対称の軸(列)。2人の位置が左右対称(横2.5・縦2.0タイルまで)でない間を数え、部品 kyu(鏡の床)が使う
//   oni: 1                     肩車で目隠し。乗られた人は足もと1タイルしか見えず、走り0.8倍・ジャンプ0.86倍。乗った人の B は棒(前1.2タイル、30fに1回)
//   tate: 1                    2人に戸板を背負わせる絵(部品 yabu と組で)
//   opt.shuffle はステージの opt(StageDef.opt)に書く
//
// ■ C = 指さし(声を補うだけの力)
//   短押し(8f以下): 足もとに「しるし」。長押し: 腕が 10px/f で伸び、離した所にしるし(最大10タイル)。
//   方向キーで自由に、スティックは狙いへまっすぐ。伸ばしている間、地上では足が止まる。
//   マウスなら、押した所(画面の幅くらいまで)へそのまま、しるしが付く。押している間は指がついてきて、足も止まらない。
//   しるしは両方の画面に150f。自分に見えている動く物(e.pt=1 の部品)の24px以内なら、その物に貼りつく。
//   指は3本、480fに1本戻る。0本で押すと「つき指」(60f 回復しない)。
//
// ■ 救済と集計
//   同じ灯籠で5回続けてやられると、300fごとに30fだけ、隠れた物が両方の画面に透ける(うす目)。
//   s.st.misu 見殺し(相方にしか見えない物でやられた数を、見えていた方に) / uso うそつき指(しるしの近くで相方がやられた) /
//   okizari 置き去り(提灯の灯りの外で相方が落ちた) / gyaku 逆走(鏡の間、2人が反対へ押したフレーム数) / yubi 指さしの数
import { clamp, dcos, dsin, len } from '../../core/dmath.ts';
import { rndInt } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Pad } from '../../core/types.ts';
import { T } from '../consts.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero, PlatState } from '../state.ts';

export const FINGERS = 3;
export const FINGER_BACK = 480;
export const FINGER_JAM = 60;
export const FINGER_SPD = 10;
export const FINGER_MAX = 10 * T;
export const MOUSE_MAX = 26 * T;
export const TAP = 8;
export const MARK_LIFE = 150;
const MARK_KEEP = -30; // うそつき指を数えるため、消えた後も少し覚えておく
export const MIR_KEEP = 30;
const FOG = 22 * T;
export const LIGHT_R = 6 * T;
export const LIGHT_DUCK = 1.5 * T;
export const TON_AIR = 90; // 手を離れてから、ともっているフレーム

export interface Finger {
  n: number; // 残り本数
  rc: number; // 回復の進み
  jam: number; // つき指の残り
  t: number; // 押しているフレーム(-1=押していない)
  dx: number; // 体の中心から指先まで
  dy: number;
  ms: 0 | 1; // マウスで指している
}
export interface Mark {
  x: number;
  y: number;
  tm: number;
  i: 0 | 1;
  id: number; // 貼りついた部品(-1=なし)
}
export interface SeeState {
  base: 0 | 1; // 基本の受け持ち(shuffle のとき乱数)
  sec: number;
  fresh: 0 | 1;
  pend: 0 | 1; // 提灯が、この区画の持ち主へ飛ぶのを待っている
  f: [Finger, Finger];
  m: Mark[];
  mir: -1 | 0 | 1; // 鏡の人
  keep: [{ raw: number; out: number; t: number }, { raw: number; out: number; t: number }];
  swT: number; // 受け持ちが替わってからのフレーム(絵のため)
  /** その人の目の状態。'' ふつう / yami まっくら / kagami 鏡 / bunshin 相方が3人 / zure 動く床が遅れる */
  me: [string, string];
  /** その人が今いる部屋(部品 mado がつける)。0=なし */
  rm: [number, number];
  /** 鏡を通した後の、盤面での左右の入力(二人箱と傘が読む) */
  dir: [number, number];
  /** 盲導の棒を振ったフレーム(肩車の上の人の B)。bc=次に振れるまで */
  bp: [number, number];
  bc: [number, number];
  /** 鉄下駄を履いている人 */
  geta: -1 | 0 | 1;
  /** 最後に鉄下駄を履いた人 */
  getaWas: -1 | 0 | 1;
  /** 乗り物・取っ手につかまっている部品の番号(部品の側が位置を決める) */
  ride: [number, number];
  /** 2人の位置が左右対称でない、の続いたフレーム(opt.sym) */
  sym: number;
}
const finger = (): Finger => ({ n: FINGERS, rc: 0, jam: 0, t: -1, dx: 0, dy: 0, ms: 0 });
const extra = () => ({ dir: [0, 0] as [number, number], bp: [0, 0] as [number, number], bc: [0, 0] as [number, number], geta: -1 as const, getaWas: -1 as const, ride: [-1, -1] as [number, number], sym: 0 });
const NONE = (): SeeState['keep'] => [{ raw: 0, out: 0, t: 0 }, { raw: 0, out: 0, t: 0 }];

export const seeOf = (s: PlatState): SeeState => s.x.see;
/** 役 r の人 */
export const eyeOf = (s: PlatState, r: 0 | 1): 0 | 1 => (r ^ s.swap) as 0 | 1;
/** 部品 e(see 付き、または部屋 room 付き)が、主役 i の画面に見えていないか */
export function hiddenFrom(k: Ctx, e: Ent, i: 0 | 1): boolean {
  const d = k.def(e);
  const see = d.see ?? e.see;
  if (see !== undefined && (see ^ k.s.swap) !== i) return true;
  return d.room !== undefined && k.s.x.see?.rm[i] === d.room;
}
/** 見えない物でやられた。見えていた方のせいにして数える */
export function killUnseen(k: Ctx, e: Ent, i: 0 | 1, why: string): void {
  if (!hiddenFrom(k, e, i) || hiddenFrom(k, e, (1 - i) as 0 | 1)) {
    k.kill(i, why);
    return;
  }
  if (!k.s.dead && !k.s.clearT) k.s.st.misu[1 - i]++;
  k.kill(i, why, (1 - i) as 0 | 1);
}
/** 提灯(あれば) */
export const tonOf = (s: PlatState): Ent | undefined => {
  for (const e of s.e) if (e.t === 'ton' && !e.gone) return e;
  return undefined;
};

/** 受け持ちを入れ替える */
export function swapEyes(k: Ctx, to?: 0 | 1): void {
  const n = to ?? ((k.s.swap ^ 1) as 0 | 1);
  if (n === k.s.swap) return;
  k.s.swap = n;
  seeOf(k.s).swT = 0;
  k.fx('see_swap', (k.s.h[0].x + k.s.h[1].x) / 2, Math.min(k.s.h[0].y, k.s.h[1].y));
}
/** 鏡の人を替える。押していた向きは、離すか30fたつまで元のまま */
export function setMirror(k: Ctx, who: -1 | 0 | 1): void {
  const x = seeOf(k.s);
  if (x.mir === who) return;
  for (let i = 0; i < 2; i++) {
    const was = x.mir === i;
    if (was === (who === i)) continue;
    const raw = k.pads[i]?.x ?? 0;
    x.keep[i] = { raw, out: was ? -raw : raw, t: raw ? MIR_KEEP : 0 };
  }
  x.mir = who;
  k.fx('see_mirror', k.s.h[0].x, k.s.h[0].y, who);
}

/** その人が鏡の中か(区画の鏡の役、または「うらがえし」の部屋) */
export const isMirror = (x: SeeState, i: number): boolean => x.mir === i || x.me[i as 0 | 1] === 'kagami';
/** 目の状態と部屋を替える(部品 mado が毎フレーム呼ぶ。変わったときだけ働く) */
export function setEye(k: Ctx, i: 0 | 1, me: string, room: number): void {
  const x = seeOf(k.s);
  if (x.me[i] === me && x.rm[i] === room) return;
  const was = isMirror(x, i);
  x.me[i] = me;
  x.rm[i] = room;
  if (was !== isMirror(x, i)) {
    const raw = k.pads[i].x;
    x.keep[i] = { raw, out: was ? -raw : raw, t: raw ? MIR_KEEP : 0 };
  }
  k.fx('see_room', k.s.h[i].x + 13, k.s.h[i].y, i);
}

function enter(k: Ctx): void {
  const { s, lv } = k;
  const x = seeOf(s);
  const o = lv.secs[s.sec].opt;
  const moved = x.sec !== s.sec && x.sec >= 0;
  x.sec = s.sec;
  x.fresh = 0;
  x.pend = 0;
  x.me = ['', ''];
  x.rm = [0, 0];
  Object.assign(x, extra());
  x.swT = 999;
  s.swap = x.base;
  const mir = o.mir === undefined ? -1 : ((o.mir ^ x.base) as 0 | 1);
  if (moved) setMirror(k, mir);
  else {
    x.mir = mir;
    x.keep = NONE();
  }
  // 提灯: 区画の頭で、決まった人の手に入る
  let e = tonOf(s);
  if (o.ton === undefined) {
    if (e) e.gone = 1;
    for (const h of s.h) if (e && h.hold === e.id) h.hold = -1;
    return;
  }
  const who = (o.ton ^ x.base) as 0 | 1;
  e ??= k.spawn('ton', { w: 20, h: 26, solid: 0, body: 1, carry: 1, duck: 1, held: 0, mass: 0.3, vx: 0, vy: 0, g: 1, on: 0, onId: -1, jumpMul: 0.72, throwPow: 1.1, pt: 1, sec: 0, last: who, was: 0, tf: 0, out: 0, lost: 0, lit: 1, r: LIGHT_R });
  e.out = 0;
  // 先に着いた人が灯籠をともしただけのうちは渡さない(後ろの人が、提灯の重みで登れなくなる)
  if (moved && e.last !== who) {
    s.swap = e.last;
    x.pend = 1;
  } else giveTon(k, e, who);
}
/** 2人とも区画に入ったら、提灯がこの区画の持ち主へ飛んでいく */
function passOn(k: Ctx, x: SeeState): void {
  const { s, lv } = k;
  const q = lv.secs[s.sec];
  const e = tonOf(s);
  const who = (q.opt.ton ^ x.base) as 0 | 1;
  if (!e || e.last === who) x.pend = 0;
  if (!e || !x.pend || !s.h.every((h) => h.x > q.x + 8 && h.on !== 0) || s.h[who].hold >= 0) return;
  x.pend = 0;
  giveTon(k, e, who);
  k.fx('ton_fly', s.h[who].x + s.h[who].w / 2, s.h[who].y, who);
}
/** 提灯を主役 i の手に持たせる */
export function giveTon(k: Ctx, e: Ent, i: 0 | 1): void {
  const { s } = k;
  for (const h of s.h) if (h.hold === e.id) h.hold = -1;
  const h = s.h[i];
  h.hold = e.id;
  e.held = i + 1;
  e.was = i + 1;
  e.last = i;
  e.lost = 0;
  e.vx = e.vy = 0;
  e.flying = 0;
  e.on = 0;
  e.x = h.x + h.w / 2 - e.w / 2;
  e.y = h.y - e.h + 2;
  k.s.swap = i;
}

/** 指さし。戻り値は、体の操作に使う入力 */
function point(i: 0 | 1, p: Pad, k: Ctx): Pad {
  const { s } = k;
  const h = s.h[i];
  const q = seeOf(s).f[i];
  if (q.jam > 0) q.jam--;
  else if (q.n < FINGERS && ++q.rc >= FINGER_BACK) {
    q.rc = 0;
    q.n++;
    k.fx('see_ready', h.x + h.w / 2, h.y, i);
  }
  if (h.gone || h.lock > 0) {
    q.t = -1;
    return p;
  }
  const cx = h.x + h.w / 2;
  const cy = h.y + h.h * 0.55;
  /** マウスの指す所へ、指先を置く */
  const follow = (): boolean => {
    if (p.aim === null || p.far === null) return false;
    // 狙いの元は、肩の高さ(client.ts の aim と同じ所)
    q.dx = dcos(p.aim) * p.far;
    q.dy = h.h * -0.15 + dsin(p.aim) * p.far;
    const l = len(q.dx, q.dy);
    if (l > MOUSE_MAX) {
      q.dx *= MOUSE_MAX / l;
      q.dy *= MOUSE_MAX / l;
    }
    if (Math.abs(q.dx) > 8) h.face = q.dx > 0 ? 1 : -1;
    return true;
  };
  if (p.pressed & BTN.C) {
    if (q.n <= 0) {
      q.jam = FINGER_JAM;
      q.t = -1;
      h.act = 'stomped';
      h.actT = 12;
      k.fx('see_jam', cx + h.face * 16, cy, i);
    } else {
      q.t = 0;
      q.dx = h.face * 22;
      q.dy = 0;
      q.ms = follow() ? 1 : 0;
    }
  } else if (q.t >= 0) {
    if (p.held & BTN.C) {
      q.t++;
      if (q.ms) follow();
      else if (q.t > TAP) {
        if (q.t === TAP + 1) k.fx('see_reach', cx, cy, i);
        if (p.aim !== null) {
          const l = Math.min(FINGER_MAX, 22 + (q.t - TAP) * FINGER_SPD);
          q.dx = dcos(p.aim) * l;
          q.dy = dsin(p.aim) * l;
        } else if (p.x || p.y) {
          const m = p.x && p.y ? 0.7071 : 1;
          q.dx += p.x * FINGER_SPD * m;
          q.dy += p.y * FINGER_SPD * m;
          const l = len(q.dx, q.dy);
          if (l > FINGER_MAX) {
            q.dx *= FINGER_MAX / l;
            q.dy *= FINGER_MAX / l;
          }
        }
      }
    } else {
      if (q.ms) follow();
      const far = q.t > TAP || q.ms > 0;
      const m: Mark = { x: far ? cx + q.dx : cx, y: far ? cy + q.dy : h.g === 1 ? h.y + h.h : h.y, tm: MARK_LIFE, i, id: -1 };
      if (far) stick(k, m);
      seeOf(s).m.push(m);
      if (seeOf(s).m.length > 12) seeOf(s).m.shift();
      q.t = -1;
      q.n--;
      s.st.yubi[i]++;
      s.st.power[i]++;
      k.fx('see_mark', m.x, m.y, i, far ? 1 : 0);
    }
  }
  if (q.t > TAP && h.on && !q.ms) return { ...p, x: 0, y: 0, held: p.held & ~(BTN.LEFT | BTN.RIGHT | BTN.UP | BTN.DOWN), pressed: p.pressed & ~(BTN.LEFT | BTN.RIGHT | BTN.UP | BTN.DOWN) };
  return p;
}
/** 自分に見えている動く物のそばなら、しるしを貼りつける */
function stick(k: Ctx, m: Mark): void {
  let bd = 24;
  for (const e of k.s.e) {
    if (!e.pt || e.off || e.gone || hiddenFrom(k, e, m.i)) continue;
    const dx = m.x - clamp(m.x, e.x, e.x + e.w);
    const dy = m.y - clamp(m.y, e.y, e.y + e.h);
    const d = len(dx, dy);
    if (d >= bd) continue;
    bd = d;
    m.id = e.id;
  }
  if (m.id < 0) return;
  const e = k.s.e.find((q) => q.id === m.id)!;
  m.x = clamp(m.x, e.x + 6, e.x + e.w - 6);
  m.y = clamp(m.y, e.y, e.y + e.h);
}

registerRule('see', {
  start(k) {
    const { s } = k;
    for (const n of ['misu', 'uso', 'okizari', 'gyaku', 'yubi']) s.st[n] ??= [0, 0];
    if (!s.x.see) {
      const base = k.lv.def.opt?.shuffle ? (rndInt(s, 2) as 0 | 1) : 0;
      s.x.see = { base, sec: -1, fresh: 1, pend: 0, f: [finger(), finger()], m: [], mir: -1, keep: NONE(), swT: 999, me: ['', ''], rm: [0, 0], ...extra() } satisfies SeeState;
    }
    const x = seeOf(s);
    x.fresh = 1;
    x.sec = -1;
    x.f = [finger(), finger()];
    x.m = [];
    s.swap = x.base;
    x.mir = k.lv.secs[s.sec].opt.mir === undefined ? -1 : ((k.lv.secs[s.sec].opt.mir ^ x.base) as 0 | 1);
  },
  pre(k) {
    const { s } = k;
    const x = seeOf(s);
    if (x.fresh || x.sec !== s.sec) enter(k);
    if (x.pend) passOn(k, x);
    if (x.swT < 999) x.swT++;
    for (const m of x.m) {
      m.tm--;
      if (m.id < 0) continue;
      const e = s.e.find((q) => q.id === m.id);
      if (!e || e.gone || e.off) m.id = -1;
      else {
        m.x += e.x - (e.px ?? e.x);
        m.y += e.y - (e.py ?? e.y);
      }
    }
    if (x.m.length && x.m[0].tm < MARK_KEEP) x.m.shift();
    for (const e of s.e)
      if (e.pt) {
        e.px = e.x;
        e.py = e.y;
      }
    const sym = k.lv.secs[s.sec].opt.sym;
    if (sym !== undefined) {
      const c = k.lv.secs[s.sec].x + sym * T;
      const [a, b] = s.h;
      const ok = Math.abs(a.x + b.x + a.w - 2 * c) <= 2.5 * T && Math.abs(a.y + a.h - b.y - b.h) <= 2 * T;
      x.sym = ok ? 0 : Math.min(x.sym + 1, 999);
    }
    // 灯りで変わる具(opt.gu)。条件に合わない間は、触れない影だけになる
    const cond = k.lv.secs[s.sec].opt.gu;
    if (cond) {
      const t = tonOf(s);
      for (const e of s.e) {
        if (e.t !== 'gu' || cond[e.n] === undefined) continue;
        if (cond[e.n].startsWith('sig:')) {
          e.off = k.sig(cond[e.n].slice(4)) > 0 ? 0 : 1;
          continue;
        }
        const lit = !!t && !!t.lit && len(t.x + 10 - e.x - 12, t.y + 13 - e.y - 12) < t.r;
        e.off = lit === (cond[e.n] === 'in') ? 0 : 1;
      }
    }
  },
  pad(i, pad0, k) {
    let pad = pad0;
    const x = seeOf(k.s);
    let p = pad;
    // 布団の上の A は、ジャンプではなく踏み込み(部品の側で読む)
    const h = k.s.h[i];
    if (h.on === 2 && k.s.e.some((e) => e.id === h.onId && e.noJump)) p = pad = { ...pad, held: pad.held & ~BTN.A, pressed: pad.pressed & ~BTN.A };
    const mr = isMirror(x, i);
    if (mr || x.keep[i].t > 0) {
      const q = x.keep[i];
      let dir = mr ? -pad.x : pad.x;
      if (q.t > 0) {
        if (pad.x === q.raw) {
          dir = q.out;
          q.t--;
        } else q.t = 0;
      }
      if (dir !== pad.x || (mr && pad.aim !== null)) {
        const LR = BTN.LEFT | BTN.RIGHT;
        const f = (v: number) => (dir === pad.x ? v : (v & ~LR) | (v & BTN.LEFT ? BTN.RIGHT : 0) | (v & BTN.RIGHT ? BTN.LEFT : 0));
        // マウスの狙い(far がある)は、画面の鏡写しを戻した後の向きで届くので、そのまま使う
        const turn = mr && pad.aim !== null && pad.far === null;
        p = { ...pad, x: dir as Pad['x'], held: f(pad.held), pressed: f(pad.pressed), released: f(pad.released), aim: turn ? 3.141592653589793 - pad.aim! : pad.aim };
      }
    }
    if (i === 1 && x.mir >= 0) {
      const a = x.mir === 0 ? -k.pads[0].x : k.pads[0].x;
      if (a && p.x && a !== p.x) k.s.st.gyaku[x.mir as 0 | 1]++;
    }
    x.dir[i] = p.x;
    // 肩車の上の人の棒(opt.oni)
    if (x.bc[i] > 0) x.bc[i]--;
    x.bp[i] = 0;
    if (k.lv.secs[k.s.sec].opt.oni && h.on === 3) {
      // 上の人は、下の人の行く方を向く(振り返ると自分から落ちてしまうため)
      const o = k.s.h[1 - i];
      if (!p.x && Math.abs(o.vx) > 0.5) h.face = o.vx > 0 ? 1 : -1;
      if (p.pressed & BTN.B && x.bc[i] === 0) {
        x.bp[i] = 1;
        x.bc[i] = 30;
        k.fx('see_bo', h.x + h.w / 2 + h.face * 24, h.y + h.h / 2, i, h.face);
      }
      p = { ...p, held: p.held & ~BTN.B, pressed: p.pressed & ~BTN.B };
    }
    if (x.ride[i] >= 0) p = { ...p, x: 0, y: 0, held: p.held & BTN.C, pressed: p.pressed & BTN.C, released: p.released & BTN.C };
    return point(i, p, k);
  },
  move: (i, _h, k) => seeOf(k.s).ride[i] >= 0,
  mul(i, _h, k) {
    // 肩車の下の人は、目隠しでそろそろ歩く
    return k.lv.secs[k.s.sec].opt.oni && k.s.h[1 - i].on === 3 ? { run: 0.8, jump: 0.86 } : {};
  },
  force(k) {
    const { s, lv } = k;
    if (lv.secs[s.sec].opt.fog === false) return;
    for (let i = 0; i < 2; i++) {
      const h: Hero = s.h[i];
      const o = s.h[1 - i];
      if (h.gone || o.gone || !h.on || !h.vx) continue;
      const d = h.x - o.x;
      if (Math.abs(d) < FOG || d * h.vx < 0) continue;
      h.vx = 0;
      if (s.f % 24 === 0) k.fx('see_fog', h.x + h.w / 2 + (d > 0 ? 20 : -20), h.y + h.h / 2, i, d > 0 ? 1 : -1);
    }
  },
  save(i, why, k) {
    // やられる直前。止めはしない。うそつき指と置き去りを数えるだけ
    const { s } = k;
    const h = s.h[i];
    const x = seeOf(s);
    if (x.m.some((m) => m.i !== i && len(m.x - h.x - h.w / 2, m.y - h.y - h.h / 2) < 2 * T)) s.st.uso[1 - i]++;
    const e = tonOf(s);
    if (e && e.held === 2 - i && (why === 'fall' || why === 'lava') && len(e.x - h.x, e.y - h.y) > e.r) s.st.okizari[1 - i]++;
  },
});
