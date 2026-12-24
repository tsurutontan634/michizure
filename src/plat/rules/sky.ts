// 6章「天地の縁」。2人の重力はいつも逆向き。C で、2人とも天地が入れ替わる。
//
// ■ 区画の設定(rules か、灯籠で切り替わる区画の rules)
//   rules: { sky: { c: 0 } }            C がまだ使えない
//   rules: { sky: { c: 1 } }            C が使える。同じ列ですれ違うと「ゴツン」
//   rules: { sky: { c: 1, sock: 1 } }   吸いつき足袋。すれ違うと足の裏がくっつき、2人で飛ぶ
//     cap: 5            落ちる速さの上限(つながった縦穴の区画で)
//     wrap: [r0, r1]    区画の r0 行から r1 行の間が、上下につながる(px ではなく行。r1 は含まない)
//     free: 1           奈落で終わらない(区画の地図の上下に出ても、やられない)
//   灯籠で設定だけが変わっても start は呼ばれない。いつも k.s.rules.sky を見ること。
// ■ 地図の決まり
//   ・床の人の出発点は 1(か C)、天井の人は 2。2 は「天井のすぐ下の行」に置く。C は床に置く(天井の灯籠は絵が自動で付く)。
//   ・奈落は、その人が立っている列の区画の「地図の上端・下端」で終わる。床と天井の面から6行ずつ空けるのが標準。
//   ・区画の高さが違うときは shift で中央の高さをそろえる(カメラが縦に動かなくなる)。
//   ・天井も床も、つながって欲しくない所は地図の端まで # で埋める。
// ■ 状態 s.x.sky
//   d   ミチの重力の向き(1=床 -1=天井)。ヅレはいつも -d。反転は、この符号を変えるだけ
//   pre 予告の残り / by 押した人 / cd 2人共通の待ち / at 最後に反転したフレーム / n この区画で反転した回数
//   cl  しがみついている長さ / tired 手が離れた(B を離すまで、つかまれない) / top 落ち始めた高さ(px。蟹の判定に使う)
//   bump ゴツンの残り / bs 外へずれる向き / thru 正の間、2人はすり抜ける
//   link 足裏がくっついている / sep 離れてからの長さ(0=ぴったり) / fy 足裏の高さ / vx 2人の横の速さ
//   stuck その人は s.f がこの値になるまで、勝手にひっくり返さない(回る畳が使う)
// ■ 部品から使う関数
//   skyOf(s) 状態   flipNow(k, by) その場で反転(予告なし)   unlink(k) くっついた2人を離す   fallOf(s, i) 今どれだけ落ちてきたか(px)   feet(h) 足の裏の高さ
//   本来の向きと違う人は、しがみついている(h.grab===2)か stuck の間だけ、そのままでいられる。
import { BTN } from '../../core/types.ts';
import { approach, clamp } from '../../core/dmath.ts';
import { EPS, RUN, T } from '../consts.ts';
import { heroX, heroY, hit, overlap, riding, sweepX, sweepY } from '../phys.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Hero, PlatState } from '../state.ts';

export const SKY = { wind: 8, cd: 30, link: T, cling: 150, shake: 40, bump: 8, bumpV: 2, again: 5 };

export interface SkyState {
  d: 1 | -1;
  pre: number;
  by: number;
  cd: number;
  at: number;
  n: number;
  cl: [number, number];
  tired: [number, number];
  top: [number, number];
  bump: number;
  bs: 1 | -1;
  thru: number;
  link: 0 | 1;
  sep: number;
  fy: number;
  vx: number;
  stuck: [number, number];
  sv: number; // 落ちる相方のために押した人+1。相方が無事に着いたら「助けた」に数える
  no: [number, number]; // 空中で押して「スカッ」となった残り(絵のため)
}
const fresh = (): SkyState => ({ d: 1, pre: 0, by: -1, cd: 0, at: -99, n: 0, cl: [0, 0], tired: [0, 0], top: [0, 0], bump: 0, bs: 1, thru: 0, link: 0, sep: 0, fy: 0, vx: 0, stuck: [0, 0], sv: 0, no: [0, 0] });

export interface SkyConf { c: number; sock: number; cap: number; wrap: [number, number] | null; free: number }
/** 今の区画の設定。rules.sky が true だけのときは「C が使える」 */
export function skyConf(s: PlatState): SkyConf {
  const r = s.rules.sky as any;
  const o = r && typeof r === 'object' ? r : {};
  return { c: o.c ?? 1, sock: o.sock ?? 0, cap: o.cap ?? 0, wrap: o.wrap ?? null, free: o.free ?? 0 };
}
export const skyOf = (s: PlatState): SkyState => (s.x.sky ??= fresh());
/** i の本来の重力の向き */
export const wantG = (st: SkyState, i: number): 1 | -1 => (i === 0 ? st.d : (-st.d as 1 | -1));
/** 足の裏の高さ(px) */
export const feet = (h: Hero): number => (h.g === 1 ? h.y + h.h : h.y);
/** i が、いちばん高い所からどれだけ落ちてきたか(px) */
export const fallOf = (s: PlatState, i: 0 | 1): number => Math.max(0, (feet(s.h[i]) - skyOf(s).top[i]) * s.h[i].g);

/** その場で天地を入れ替える。by=押した人(2 ならだれのせいでもない)。続けざまの呼び出しは1回に数える */
export function flipNow(k: Ctx, by: 0 | 1 | 2): boolean {
  const { s } = k;
  const st = skyOf(s);
  if (s.f - st.at < SKY.again) return false;
  st.d = -st.d as 1 | -1;
  st.pre = 0;
  st.cd = SKY.cd;
  st.at = s.f;
  st.n++;
  st.by = by;
  st.link = 0;
  st.sep = 0;
  if (by < 2) {
    // このあと相方が落ちたら、押した人のせい
    s.h[by === 0 ? 1 : 0].pushT = 100;
    s.h[by as 0 | 1].pushT = 0;
    s.st.power[by as 0 | 1]++;
    // 相方の落ちる先に何もなければ、これは人助け
    const m = s.h[by === 0 ? 1 : 0];
    st.sv = 0;
    if (!m.on && !m.gone) {
      sweepY(s, k.lv, m, m.g * T * 30, false);
      if (!hit.kind) st.sv = by + 1;
    }
  }
  const [a, b] = s.h;
  k.fx('sky_flip', (a.x + b.x + a.w) / 2, (a.y + b.y + a.h) / 2, by, st.d);
  return true;
}

/** くっついた2人を離す(鐘が鳴ったときなど)。すれ違って、それぞれの重力のほうへ落ちていく */
export function unlink(k: Ctx): void {
  const st = skyOf(k.s);
  if (!st.link) return;
  st.link = 0;
  st.sep = 0;
  st.bump = SKY.bump;
  st.bs = k.s.h[0].x >= k.s.h[1].x ? 1 : -1;
  st.thru = 14;
  for (const h of k.s.h) {
    h.on = 0;
    h.coy = 0;
    h.vy = 0;
  }
}

/** 本来の向きに体を返す。体の中心は動かない */
function turn(k: Ctx, i: 0 | 1): void {
  const h = k.s.h[i];
  h.g = wantG(skyOf(k.s), i);
  h.vy = 0;
  h.on = 0;
  h.onId = -1;
  h.coy = 0;
  h.jumped = 0;
  h.air = 0;
  h.drop = 0;
  skyOf(k.s).top[i] = feet(h);
  k.fx('sky_turn', h.x + h.w / 2, h.y + h.h / 2, i, h.g);
}

/** 足もとに面が残っているか(しがみつきが、消えた床に残らないように) */
function footing(k: Ctx, i: 0 | 1): boolean {
  const h = k.s.h[i];
  if (h.on === 3) return riding(k.s, i);
  sweepY(k.s, k.lv, h, h.g * 3, false);
  return hit.kind !== 0;
}

const wrapOf = (k: Ctx): { y0: number; L: number } | null => {
  const w = skyConf(k.s).wrap;
  if (!w) return null;
  const q = k.lv.secs[k.s.sec];
  return { y0: q.y + w[0] * T, L: (w[1] - w[0]) * T };
};

/** 落ちる2人(D=下向き U=上向き)が、このフレームで足の裏どうし行き違うか。行き違うなら、U を何 px ずらして比べるか(つながった穴)も返す */
function crossing(k: Ctx): { D: 0 | 1; U: 0 | 1; off: number } | null {
  const { s, lv } = k;
  const [a, b] = s.h;
  if (a.g === b.g || a.on || b.on || a.grab || b.grab || a.gone || b.gone) return null;
  const D = a.g === 1 ? 0 : 1;
  const U = (1 - D) as 0 | 1;
  const dn = s.h[D];
  const up = s.h[U];
  if (dn.vy <= 0 && up.vy >= 0) return null;
  if (Math.abs(dn.x + dn.w / 2 - up.x - up.w / 2) > SKY.link) return null;
  const w = wrapOf(k);
  let gap = up.y - (dn.y + dn.h);
  let off = 0;
  if (w) {
    while (gap < -EPS) { gap += w.L; off += w.L; }
    while (gap >= w.L) { gap -= w.L; off -= w.L; }
  } else if (gap < -EPS) return null;
  const md = sweepY(s, lv, dn, dn.vy, false);
  const mu = sweepY(s, lv, up, up.vy, false);
  return gap - (md - mu) <= 0 ? { D, U, off } : null;
}

const xOf = (k: Ctx, i: 0 | 1): number => (k.s.h[i].lock > 0 ? 0 : k.pads[i].x);

/** くっついた2人を横に動かす。片方が壁に当たれば、2人とも止まる */
function moveBoth(k: Ctx, v: number): void {
  const { s, lv } = k;
  if (!v) return;
  const m = [sweepX(s, lv, s.h[0], v), sweepX(s, lv, s.h[1], v)];
  const d = Math.abs(m[0]) < Math.abs(m[1]) ? m[0] : m[1];
  heroX(s, lv, 0, d, 1 | 2);
  heroX(s, lv, 1, d, 1 | 2);
  if (Math.abs(d) < Math.abs(v) - 0.1) skyOf(s).vx = 0;
}

/** 足の裏を高さ fy にそろえる */
function alignFeet(k: Ctx, fy: number): void {
  const { s, lv } = k;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    heroY(s, lv, i, fy - feet(h), 1);
    h.vy = 0;
    h.on = 2;
    h.onId = -1;
    h.air = 0;
    h.jumped = 0;
    skyOf(s).top[i] = feet(h);
  }
  const [a, b] = s.h;
  skyOf(s).fy = (feet(a) + feet(b)) / 2;
}

/** くっついている間の2人の動き。move の代わりに、ここで2人とも動かす */
function linked(k: Ctx): void {
  const { s, lv } = k;
  const st = skyOf(s);
  const [a, b] = s.h;
  st.thru = 2;
  st.vx = approach(st.vx, (RUN * (xOf(k, 0) + xOf(k, 1))) / 2, 0.5);
  if (!st.sep) {
    // 町の屋根などに押されて動いたぶんは、もう一人も一緒に動く
    const push = feet(a) - st.fy + (feet(b) - st.fy);
    // 跳んだ人がいれば離れる(control の中で vy が付いている)
    const ja = a.jumped && a.vy * a.g < -1;
    const jb = b.jumped && b.vy * b.g < -1;
    if (!ja && !jb) {
      moveBoth(k, st.vx);
      a.vx = b.vx = st.vx;
      alignFeet(k, st.fy + push);
      if (Math.abs(feet(a) - feet(b)) > 14 || Math.abs(a.x - b.x) > T * 1.4) st.link = 0;
      return;
    }
    st.sep = 1;
    if (ja) k.fx('sky_kick', a.x + a.w / 2, feet(a), 0, a.g);
    if (jb) k.fx('sky_kick', b.x + b.w / 2, feet(b), 1, b.g);
    a.on = b.on = 0;
    a.coy = b.coy = 0;
  }
  // 離れている間も、横は2人で1つ
  st.sep++;
  a.coy = b.coy = 0;
  moveBoth(k, st.vx);
  a.vx = b.vx = st.vx;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const vy = h.vy;
    heroY(s, lv, i, vy, 1);
    if (hit.kind) {
      if (vy * h.g > 0) {
        h.on = hit.kind as 1 | 2;
        h.onId = hit.kind === 2 && hit.ent ? hit.ent.id : -1;
        st.link = 0;
        st.sep = 0;
        k.fx('land', h.x + h.w / 2, feet(h), i);
      }
      h.vy = 0;
    }
  }
  if (!st.link) return;
  const [D, U] = a.g === 1 ? [a, b] : [b, a];
  if (st.sep > 2 && feet(D) >= feet(U)) {
    st.sep = 0;
    alignFeet(k, (feet(D) + feet(U)) / 2);
    k.fx('sky_link', (a.x + b.x + a.w) / 2, st.fy, 1);
  }
}

registerRule('sky', {
  start(k) {
    k.s.x.sky = fresh();
    k.s.st.flips ??= [0, 0]; // 相方を奈落やトゲへ送りこんだ「押すなよ」賞のための数
    k.s.st.save ??= [0, 0]; // 落ちる相方を、反転で助けた
    k.s.st.bump ??= [0, 0]; // ゴツンの回数(2人とも同じだけ増える)
    k.s.st.cling ??= [0, 0]; // しがみついていたフレーム
  },
  pre(k) {
    const { s } = k;
    const st = skyOf(s);
    if (st.cd > 0) st.cd--;
    if (st.no[0] > 0) st.no[0]--;
    if (st.no[1] > 0) st.no[1]--;
    if (st.bump > 0) st.bump--;
    if (st.thru > 0 && --st.thru === 0 && !st.link && overlap(s.h[0], s.h[1])) st.thru = 1;
    if (st.pre > 0 && --st.pre === 0) flipNow(k, st.by as 0 | 1);
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || h.g === wantG(st, i) || h.grab === 2 || st.stuck[i] > s.f) continue;
      turn(k, i);
    }
  },
  pad(i, pad, k) {
    const st = skyOf(k.s);
    // 回る畳に吸いついている間は、C だけがきく
    if (st.stuck[i] > k.s.f) return { ...pad, x: 0, y: 0, held: pad.held & ~BTN.A, pressed: pad.pressed & BTN.C, released: 0 };
    // くっついている間は、しゃがめない(縦の入力を捨てる)
    return st.link && pad.y ? { ...pad, y: 0 } : pad;
  },
  control(i, h, p, k) {
    const { s } = k;
    const st = skyOf(s);
    const cf = skyConf(s);
    // 天地返し
    if (p.pressed & BTN.C && !s.dead) {
      const can = h.on !== 0 || h.grab === 2 || h.coy > 0;
      if (!cf.c) {
        st.no[i] = 24;
        k.fx('sky_no', h.x + h.w / 2, h.y + h.h / 2, i, 1);
      } else if (!can) {
        st.no[i] = 24;
        k.fx('sky_no', h.x + h.w / 2, h.y + h.h / 2, i, 0);
      } else if (st.pre === 0 && st.cd === 0) {
        st.pre = SKY.wind;
        st.by = i;
        h.act = 'sky';
        h.actT = SKY.wind;
        k.fx('sky_bell', h.x + h.w / 2, feet(h), i, h.g);
      }
    }
    // しがみつく。土台の「ふんばり」に、長さの限りを付ける
    let own = false;
    if (!(p.held & BTN.B)) st.tired[i] = 0;
    if (h.grab === 2) {
      h.buf = 0;
      st.cl[i]++;
      s.st.cling[i]++;
      if (st.cl[i] > SKY.cling || !footing(k, i)) {
        h.grab = 0;
        st.cl[i] = 0;
        if (p.held & BTN.B) st.tired[i] = 1;
        k.fx('letgo', h.x + h.w / 2, feet(h), i);
      }
    } else st.cl[i] = 0;
    if (st.tired[i] || st.link) own = true;
    return own && h.hold < 0;
  },
  mul(_i, _h, k) {
    const cap = skyConf(k.s).cap;
    return cap ? { cap } : {};
  },
  force(k) {
    const { s, lv } = k;
    const st = skyOf(s);
    const cf = skyConf(s);
    if (st.link) {
      linked(k);
      return;
    }
    const q = crossing(k);
    if (!q || st.bump) {
      if (st.bump > 0) {
        heroX(s, lv, 0, st.bs * SKY.bumpV, 1);
        heroX(s, lv, 1, -st.bs * SKY.bumpV, 1);
      }
      return;
    }
    const dn = s.h[q.D];
    const up = s.h[q.U];
    if (cf.sock) {
      // 足の裏がぴたり
      if (q.off) {
        up.y += q.off;
      }
      const mx = (dn.x + up.x) / 2;
      heroX(s, lv, q.D, mx - dn.x, 1);
      heroX(s, lv, q.U, mx - up.x, 1);
      // 残りの距離を、それぞれの速さで分ける
      const gap = up.y - (dn.y + dn.h);
      const tot = Math.max(0.01, dn.vy - up.vy);
      st.link = 1;
      st.sep = 0;
      st.thru = 2;
      st.vx = clamp((dn.vx + up.vx) / 2, -RUN, RUN);
      dn.vx = up.vx = st.vx;
      const rel = Math.min(18, tot);
      alignFeet(k, feet(dn) + gap * clamp(dn.vy / tot, 0, 1));
      k.fx('sky_link', mx + dn.w / 2, st.fy, 0, rel);
      return;
    }
    // ゴツン。外側へ半タイルずつずれて、すり抜ける
    const dx = s.h[0].x - s.h[1].x;
    st.bs = dx > 0 || (dx === 0 && s.h[0].face > 0) ? 1 : -1;
    st.bump = SKY.bump;
    st.thru = 12;
    s.st.bump[0]++;
    s.st.bump[1]++;
    k.fx('sky_bump', (dn.x + up.x + dn.w) / 2, (feet(dn) + feet(up)) / 2);
    heroX(s, lv, 0, st.bs * SKY.bumpV, 1);
    heroX(s, lv, 1, -st.bs * SKY.bumpV, 1);
  },
  move(i, h, k) {
    const st = skyOf(k.s);
    if (st.stuck[i] > k.s.f) {
      h.vx = h.vy = 0;
      return true;
    }
    // force の中で、2人とも動かし終えている
    return st.link === 1;
  },
  post(k) {
    const { s, lv } = k;
    const st = skyOf(s);
    const cf = skyConf(s);
    const w = wrapOf(k);
    if (w) {
      // つながった穴。くっついている間は2人まとめて動かす
      const mid = (h: Hero) => h.y + h.h / 2;
      if (st.link) {
        const v = st.fy < w.y0 ? w.L : st.fy >= w.y0 + w.L ? -w.L : 0;
        if (v) {
          s.h[0].y += v;
          s.h[1].y += v;
          st.fy += v;
        }
      } else
        for (const i of [0, 1] as const) {
          const h = s.h[i];
          if (h.x + h.w / 2 < lv.secs[s.sec].x) continue;
          const v = mid(h) < w.y0 ? w.L : mid(h) >= w.y0 + w.L ? -w.L : 0;
          h.y += v;
          st.top[i] += v;
        }
    }
    if (st.sv) {
      const m = s.h[2 - st.sv];
      if (m.on && s.f > st.at + 1) {
        s.st.save[st.sv - 1]++;
        k.fx('sky_save', m.x + m.w / 2, m.y + m.h / 2, 2 - st.sv, m.g);
        st.sv = 0;
      } else if (s.dead) st.sv = 0;
    }
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone) continue;
      // 落ち始めた高さを覚える
      if (h.on) st.top[i] = feet(h);
      else if (h.g === 1) st.top[i] = Math.min(st.top[i], feet(h));
      else st.top[i] = Math.max(st.top[i], feet(h));
      if (cf.free || w || s.dead) continue;
      // 奈落。その列の区画の、地図の上端と下端で終わる
      const cx = h.x + h.w / 2;
      const q = lv.secs.find((c) => cx < c.x + c.w) ?? lv.secs[lv.secs.length - 1];
      if (h.y > q.y + q.h + 30 || h.y + h.h < q.y - 30) {
        if (h.pushT > 0) s.st.flips[1 - i]++;
        k.kill(i, 'fall');
      }
    }
  },
});
