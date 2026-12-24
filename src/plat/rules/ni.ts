// 7章 荷の縁: 爆弾パス(7-1・7-2)と、2人で担ぐ神輿(7-3〜7-5)。
//
// ■ ステージの rules での書き方(区画ごとに変えてよい。灯籠で切り替わる)
//   rules: { ni: { mode: 'bomb' } }               爆弾パス
//   rules: { ni: { mode: 'mikoshi' } }            神輿(像)
//   rules: { ni: { mode: 'mikoshi', tama: 1 } }   神輿(尺玉。導火線720f、かけ声でだけ満タンに戻る)
//   区画の opt: { teach: 1 }   いま押してほしいキーを頭の上に出す(最初の区画だけ)
//              { dir: -1 }    左へ進む区画(やり直しの並びが左右反対になる)
//              { front: 0|1 } 最初に前(進む側)に立つ人。省くとヅレ。やり直しでは、そのときの並びを保つ
//              { view: [x,y,w,h] }  だるま岩が開くまで、この範囲(区画のタイル)を映し続ける
//              { call: 1 }    火が減ってきたら、かけ声の C を出す(絵だけ)
//              { free: 1 }    神輿の区画だが、手ぶらで始まる
//
// ■ 遊ぶ人から見た力
//   爆弾  B(持つ)=横投げ ↑+B=高投げ ↓+B=ころがし / B長押し(手ぶら)=受け構え(床の爆弾もこれで拾う。最長120f、切れると30f休み)
//   神輿  B長押し=自分の端を差し上げる(最長120f、使い切ると60fしびれる) ↓=しゃがみ歩き
//   共通  ↓+横=しゃがみ歩き(爆弾を持っている人だけできない)  C=かけ声。「わっ」から45f以内に相方もCで「しょい!」。返事がないと30f固まる
//
// ■ ほかのファイルから使える物
//   niOf(s)            縁の状態(Ni)。無ければ null。 .call .m(神輿) .fly(爆風で飛んでいる) .raw(この瞬間の入力)
//   shoiNow(s)         この瞬間、かけ声が決まったか(部品の step の中で見る)
//   flyTo(k, x1, y1, x2, y2, n, top)  2人を、足元の中央が (x1,y1)(x2,y2) の所まで n フレームかけて弧で飛ばす(操作なし・無敵)
//   爆弾の数値と関数は rules/ni-bomb.ts、神輿は rules/ni-miko.ts
//
// ■ 注意
//   ・爆弾の動き・受け・拾い・だるまへの吸い込みは post の1か所(stepBombs)で行う。部品 ni_bomb 自身は何もしない
//   ・爆弾を失う(爆発・穴・水・とげ)と必ず2人ともやられる。原因は最後に触った人
//   ・神輿の間、具は像だけが取れる。爆弾が通り抜けた具は、次に受けた人の物
//   ・神輿の人は横の距離 112〜144px。鳥居の前には必ず ni_oki(置き台)を置いて下ろさせる
import { BTN } from '../../core/types.ts';
import type { Pad } from '../../core/types.ts';
import { clamp } from '../../core/dmath.ts';
import { isDuck } from '../hero.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Hero, PlatState } from '../state.ts';
import { bombControl, bombMul, bombPad, heldBomb, refuel, stepBombs } from './ni-bomb.ts';
import { centerMiko, forceMiko, mikoControl, mikoJump, mikoMul, newMiko, stepMiko, takeUp } from './ni-miko.ts';
import type { Miko } from './ni-miko.ts';

export const CALL = { WAIT: 45, CD: 360, FREEZE: 30, REST: 60, OK: 40 };
export interface Raw { x: number; y: number; b: 0 | 1; a: 0 | 1; pb: 0 | 1; pa: 0 | 1 }
export interface Fly { t: number; n: number; top: number; a: [number, number, number, number]; b: [number, number, number, number]; /** 1=途中で花火を散らさない(絵で別に上げる) */ q?: 1 }
export interface Ni {
  mode: 'bomb' | 'mikoshi' | '';
  sec: number;
  raw: [Raw, Raw];
  /** 受け構えの長さと、休みの残り */
  st: [number, number];
  stC: [number, number];
  /** 転んでいる残り / 受けた直後の、投げの誤射よけ */
  tum: [number, number];
  gd: [number, number];
  /** かけ声。who=先に言った人 t=返事を待つ残り cd=再使用まで rest=返事がなかった後の待ち ok=決まった演出の残り frz=固まっている残り */
  call: { who: -1 | 0 | 1; t: number; cd: number; rest: number; ok: number; frz: [number, number] };
  m: Miko | null;
  fly: Fly | null;
  /** 谷風に浮いている人の縦の速さ(部品 ni_kaze が毎フレーム入れる。99=なし) */
  wv: [number, number];
  /** 途中の提灯(部品 ni_tsugi)。やり直しは、ここに並んで始まる。x=真ん中 y=足元(px) */
  mid?: { sec: number; x: number; y: number; dir: 1 | -1 } | null;
}
export const niOf = (s: PlatState): Ni | null => (s.rules.ni ? (s.x.ni as Ni) ?? null : null);
export const shoiNow = (s: PlatState): boolean => niOf(s)?.call.ok === CALL.OK;
const raw0 = (): Raw => ({ x: 0, y: 0, b: 0, a: 0, pb: 0, pa: 0 });

function modeOf(s: PlatState): Ni['mode'] {
  const r = s.rules.ni;
  return r && typeof r === 'object' ? r.mode ?? 'bomb' : 'bomb';
}
function init(k: Ctx, again: boolean): void {
  const { s } = k;
  const old = s.x.ni as Ni | undefined;
  for (const q of ['gan', 'kuchi', 'bakuha', 'ude'] as const) s.st[q] ??= [0, 0];
  const mode = modeOf(s);
  const n: Ni = {
    mode, sec: s.sec, raw: [raw0(), raw0()], st: [0, 0], stC: [0, 0], tum: [0, 0], gd: [0, 0],
    call: { who: -1, t: 0, cd: 0, rest: 0, ok: 0, frz: [0, 0] }, m: null, fly: null, wv: [99, 99],
    mid: old?.mid && old.mid.sec === s.sec ? old.mid : null,
  };
  s.x.ni = n;
  if (mode === 'mikoshi') {
    n.m = newMiko(k, old?.m ?? null);
    const opt = k.lv.secs[s.sec]?.opt ?? {};
    const oki = s.e.find((e) => e.t === 'ni_oki' && e.sec === s.sec && e.has0);
    if (oki && s.fails > 0) oki.has = 0; // やり直しは、担いだ所から
    if (oki ? !oki.has : !opt.free) takeUp(k, n.m, again);
  }
}

/** 2人を弧で飛ばす。x y は足元の中央 */
export function flyTo(k: Ctx, x1: number, y1: number, x2: number, y2: number, n = 90, top = 12 * 32): void {
  const ni = niOf(k.s);
  if (!ni || k.s.dead) return;
  const [a, b] = k.s.h;
  const f = (h: Hero, x: number, y: number): [number, number, number, number] => [h.x, h.y + h.h, x - h.w / 2, y];
  ni.fly = { t: 0, n, top, a: f(a, x1, y1), b: f(b, x2, y2) };
  ni.call.who = -1;
}

function control(i: 0 | 1, h: Hero, p: Pad, k: Ctx): boolean {
  const { s } = k;
  const n = niOf(s);
  if (!n) return false;
  if (n.fly) {
    h.buf = 0;
    h.coy = 0;
    return true;
  }
  // かけ声
  const c = n.call;
  const x = h.x + h.w / 2;
  if (p.pressed & BTN.C) {
    if (c.who >= 0 && c.who !== i) {
      c.who = -1;
      c.t = 0;
      c.cd = CALL.CD;
      c.ok = CALL.OK;
      s.st.power[i]++;
      refuel(s);
      if (n.m) centerMiko(n.m);
      const o = s.h[1 - i];
      k.fx('ni_shoi', x, h.y, i);
      k.fx('ni_wasshoi', (h.x + o.x) / 2 + 13, Math.min(h.y, o.y) - 20, i);
      k.stop(5);
    } else if (c.who < 0) {
      if (c.cd > 0 || c.rest > 0) k.fx('ni_mada', x, h.y, i);
      else {
        c.who = i;
        c.t = CALL.WAIT;
        s.st.power[i]++;
        k.fx('ni_wa', x, h.y, i);
      }
    }
  }
  if (n.mode === 'bomb') bombControl(i, h, p, k, n);
  else if (n.m?.on) mikoControl(i, h, p, k, n.m);
  else return n.mode === 'mikoshi';
  return true;
}

registerRule('ni', {
  start: (k) => init(k, true),
  pre(k) {
    const { s } = k;
    const want = modeOf(s);
    let n = niOf(s);
    if (!n || n.mode !== want) {
      init(k, false);
      n = niOf(s)!;
    }
    n.sec = s.sec;
    if (n.m) n.m.tama = s.rules.ni.tama ? 1 : 0;
    for (const i of [0, 1] as const) {
      const p = k.pads[i];
      const off = s.h[i].lock > 0;
      n.raw[i] = off ? raw0() : { x: p.x, y: p.y, b: p.held & BTN.B ? 1 : 0, a: p.held & BTN.A ? 1 : 0, pb: p.pressed & BTN.B ? 1 : 0, pa: p.pressed & BTN.A ? 1 : 0 };
    }
    const c = n.call;
    if (c.cd > 0 && --c.cd === 0) k.fx('ni_yoi', s.h[0].x + 13, s.h[0].y);
    if (c.rest > 0) c.rest--;
    if (c.ok > 0) c.ok--;
    for (const i of [0, 1] as const) {
      if (c.frz[i] > 0) c.frz[i]--;
      if (n.tum[i] > 0) n.tum[i]--;
      if (n.gd[i] > 0) n.gd[i]--;
    }
    if (c.who >= 0 && --c.t <= 0) {
      // 返事がなかった。言った人だけが固まる
      const w = c.who as 0 | 1;
      const h = s.h[w];
      h.lock = Math.max(h.lock, CALL.FREEZE);
      h.vx = 0;
      c.frz[w] = CALL.FREEZE;
      c.rest = CALL.FREEZE + CALL.REST;
      s.st.kuchi[w]++;
      k.fx('ni_shiin', h.x + h.w / 2, h.y, w);
      c.who = -1;
    }
  },
  pad(i, pad, k) {
    const n = niOf(k.s);
    // 大太鼓の上では、A は「強い跳ね」の合図。その場では跳ばない(部品 ni_taiko が先に読んでいる)
    const h = k.s.h[i];
    if (h.on === 2 && pad.pressed & BTN.A && k.s.e.some((e) => e.id === h.onId && e.t === 'ni_taiko')) pad = { ...pad, held: pad.held & ~BTN.A, pressed: pad.pressed & ~BTN.A };
    return n?.mode === 'bomb' ? bombPad(i, pad, k) : pad;
  },
  control,
  mul(i, h, k) {
    const n = niOf(k.s);
    if (!n) return {};
    return n.mode === 'bomb' ? bombMul(i, k, n) : n.m?.on ? mikoMul(i, h, n.m) : {};
  },
  onJump(i, h, k) {
    const n = niOf(k.s);
    if (n?.m?.on) mikoJump(i, h, n);
  },
  force(k) {
    const n = niOf(k.s);
    if (!n) return;
    for (const h of k.s.h)
      if (n.wv[h.who] !== 99) {
        h.vy = n.wv[h.who];
        h.vx = clamp(h.vx, -1.6, 1.6);
        n.wv[h.who] = 99;
      }
    if (n.m?.on && !n.fly) forceMiko(k, n);
    else
      // 手ぶらの人は、しゃがんだまま歩ける(爆弾を持つと歩けないので、横穴は爆弾だけを転がすことになる)
      for (const h of k.s.h) if (isDuck(h) && h.on && !heldBomb(k.s, h.who as 0 | 1)) h.vx = n.raw[h.who].x * 1.2;
  },
  move(i, h, k) {
    const f = niOf(k.s)?.fly;
    if (!f) return false;
    const [x0, y0, x1, y1] = i ? f.b : f.a;
    const u = Math.min(1, (f.t + 1) / f.n);
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u - f.top * 4 * u * (1 - u);
    h.vx = x - h.x;
    h.vy = y - h.h - h.y;
    h.x = x;
    h.y = y - h.h;
    h.on = 0;
    h.onId = -1;
    h.grab = 0;
    h.face = x1 >= x0 ? 1 : -1;
    return true;
  },
  post(k) {
    const n = niOf(k.s);
    if (!n) return;
    if (n.fly && !n.fly.q && n.fly.t % 15 === 8) k.fx('ni_hana', k.s.h[0].x + 150 + ((n.fly.t * 37) % 160), k.s.h[0].y - 150 + ((n.fly.t * 53) % 190), n.fly.t);
    if (n.fly && ++n.fly.t >= n.fly.n) {
      n.fly = null;
      for (const h of k.s.h) {
        h.vx = 0;
        h.vy = 1;
        k.fx('land_hard', h.x + h.w / 2, h.y + h.h, h.who);
      }
    }
    if (n.mode === 'bomb') stepBombs(k, n);
    else if (n.m?.on && !n.fly) stepMiko(k, n);
  },
  save: (_i, _why, k) => !!niOf(k.s)?.fly,
});
export { heldBomb };
