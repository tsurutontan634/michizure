// 7章の部品(爆弾パス)。神輿の部品は ni-miko.ts。項目は [ ] が既定値。単位はタイル、速さは px/フレーム。
//
// ■ 爆弾まわり(このファイル)
//   ni_dai    爆弾の台。{ } 文字の位置に台が立ち、上の爆弾を B で取る。 ch: 信号が need[1] 以上で、爆弾が真下へ落ちる(ベルトに流す)
//   ni_bomb   爆弾。地図には置かない(台が作る)。値の意味は rules/ni-bomb.ts
//   ni_daruma だるま岩。文字の位置が、いちばん左下のタイル。 w[4] h[12](上へ何タイル。天井まで届かせる) mouth:[dx,dy][0,2](左下のタイルから、口の中心までの右・上のタイル数)
//             爆弾が口から2.5タイル以内に入ると吸い込み、74f後に爆発して消える。3タイル以内の人は吹き飛ぶ(死なない)
//             launch:[x1,y1,x2,y2]  爆発で2人を、その足元の中央(区画の列と行。行は床の行)へ90fで飛ばす  top[12] 弧の高さ  ch: 爆発後ずっと信号を出す
//             例 ents: { D: { t: 'ni_daruma', w: 4, h: 13 } }
//   ni_noren  火気厳禁のれん。爆弾と持ち手だけ止める。文字の位置が、いちばん上。 h[4]
//   ni_belt   乗った人と爆弾を運ぶ床。文字の位置(床の1つ上のマス)から右へ w[4]。 spd[1.2](爆弾はこの速さで進む) walk[spd](人を運ぶ速さ)。絵は床の上に出る。人だけなら bomb: false
//   ni_kago   具の籠。同じマスにある '*'(具)を閉じ込める。 ch の信号が hold[40]f 続くと開き、具が落ちる。具は、籠と同じマスには置けないので gu:[dx,dy] でずれを書く [0,1]
//   ni_fune   乗ると沈む舟。 w[3] sink[0.12](1人につき) 空になると同じ速さで戻る。下に '~' を敷く
//   ni_sen    ボタンと扉をつなぐ火縄(絵だけ)。文字の位置(床の中)から右へ w タイル。両端がボタン、まん中が扉。 ch
//   ni_oi     後ろから追ってくる物。文字の位置が、最初の足元の列と行。 kind: 'daruma'(だるま行列) 'taiko'(転がる大太鼓) spd[1.8] delay[60] to[200](何タイル先で止まるか) fix:1(速さを変えない)
//             ふつうは、追いつきそうな時に少しゆるみ(7タイル以内0.8倍、4タイル以内0.55倍)、15タイル以上離れると1.6倍で詰める
//             触れるとやられる。その区画の灯籠がともると動く。同じ区画のだるま岩が爆発すると、いっしょに吹き飛ぶ
//
// ■ 神輿まわり(ni-miko.ts)
//   ni_oki ni_karasu ni_kaze ni_taiko ni_tsutsu ni_rail ni_hinoko ni_ami ni_lift
//
// ■ 注意
//   ・持ち手は4幅の穴と3段の壁を越えられない。素手は4幅まで楽、5幅は限界。横投げは6タイル先、高投げは4.8タイル先
//   ・のれんの手前には、投げる場所を3タイル以上とる。のれんの中では受けられない(来た側へ押し戻される)
//   ・ボタン(btn)は爆弾では押せない(人だけ)
//   ・だるま岩のある所の床は、地図で '#' を敷いておく(岩は床の上に立つ)
import { approach } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { heroX, moveSolid, overlap, sweepY } from '../phys.ts';
import { ENTS, registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { bombs, makeBomb } from '../rules/ni-bomb.ts';
import { flyTo, niOf } from '../rules/ni.ts';
import { ridersOf } from './base.ts';
import './ni-miko.ts';

export const DARUMA = { EAT: 14, SWELL: 60 };

// 具: 神輿の間は、体では取れない。籠や網に入っている(lock)ときも取れない
const guTouch = ENTS.gu.touch!;
ENTS.gu.touch = (e, h, i, k) => {
  if (e.lock || (k.s.rules.ni && niOf(k.s)?.m?.on)) return;
  if (k.s.rules.ni && bombs(k.s).some((b) => b.gu === e.id)) return; // 爆弾にくっついて飛んでいる
  guTouch(e, h, i, k);
};
/** 閉じ込められていた具が落ちる。床か、像に触れるまで */
export function dropGu(e: Ent, k: Ctx): void {
  e.lock = 0;
  k.spawn('ni_ochi', { gu: e.id, x: e.x, y: e.y, w: 1, h: 1, vy: -2.5 });
}
registerEnt('ni_ochi', {
  step(e, k) {
    const g = k.s.e.find((q) => q.id === e.gu);
    e.tm = (e.tm ?? 0) + 1;
    if (!g || g.gone || e.tm > 400) {
      e.gone = 1;
      return;
    }
    e.vy = Math.min(e.vy + 0.25, e.slow ?? 6);
    const b = { x: g.x, y: g.y, w: g.w, h: g.h, vx: 0, vy: e.vy, g: 1 as const, on: 0 as const, onId: -1 };
    g.y += fall(k, b, e.vy);
  },
});
const fall = (k: Ctx, b: any, d: number): number => sweepY(k.s, k.lv, b, d, false);

registerEnt('ni_bomb', {});
registerEnt('ni_sen', { make: (d) => ({ w: T * (d.w ?? 6), h: T, solid: 0 }) });
registerEnt('ni_dai', {
  make: (d) => ({ x: d.x, y: d.y, w: T, h: T, solid: 0, b: -1, dn: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.b < 0) e.b = makeBomb(k, e.x + 16, d.ch === undefined ? e.y + 8 : e.y + 16, 0).id;
    if (d.ch !== undefined && !e.dn) {
      const b = k.s.e.find((q) => q.id === e.b);
      if (k.sig(d.ch) >= (d.need ?? 1) && b) {
        e.dn = 1;
        b.st = 3;
        b.lit = 1;
        b.bn = 1;
        k.fx('ni_hi', e.x + 16, e.y + 16, 2);
      } else if (b) b.lit = 0;
    }
  },
});
registerEnt('ni_daruma', {
  make: (d) => {
    const w = T * (d.w ?? 4);
    const h = T * (d.h ?? 12);
    const m = d.mouth ?? [0, 2];
    return { x: d.x, y: d.y + T - h, w, h, solid: 1, ph: 0, tm: 0, mx: d.x + m[0] * T, my: d.y + T - m[1] * T, by: 2, fx: 0, fy: 0 };
  },
  step(e, k) {
    if (e.ph === 0 || e.ph === 3) {
      if (e.ph === 3) e.tm++;
      return;
    }
    e.tm++;
    if (e.ph === 1 && e.tm >= DARUMA.EAT) {
      e.ph = 2;
      e.tm = 0;
      k.fx('ni_gokun', e.mx, e.my);
    } else if (e.ph === 2 && e.tm >= DARUMA.SWELL) {
      const d = k.def(e);
      const { s } = k;
      e.ph = 3;
      e.tm = 0;
      e.solid = 0;
      const big = e.w > T * 6;
      k.fx('ni_daruma_boom', e.mx + (big ? T * 4 : T), e.my, e.w, e.y + e.h);
      k.stop(big ? 8 : 6);
      for (const q of s.e) {
        if (q.t === 'ni_oi' && q.sec === e.sec) q.ph = 2;
        if (q !== e && q.solid && ENTS[q.t].smash && overlap(q, { x: e.x - 48, y: e.y, w: e.w + 96, h: e.h })) ENTS[q.t].smash!(q, k, 3, e.by);
      }
      if (d.launch) {
        const o = k.lv.secs[e.sec];
        const [x1, y1, x2, y2] = d.launch as number[];
        flyTo(k, o.x + x1 * T, o.y + y1 * T, o.x + x2 * T, o.y + y2 * T, d.fly ?? 90, (d.top ?? 12) * T);
      } else
        for (const h of s.h) {
          const cx = h.x + h.w / 2;
          const dx = cx < e.x ? e.x - cx : cx > e.x + e.w ? cx - e.x - e.w : 0;
          if (dx > T * 3 || h.y + h.h < e.y || h.gone) continue;
          h.vx = (cx < e.x + e.w / 2 ? -1 : 1) * 6;
          h.vy = -5.5;
          h.on = 0;
          h.noAir = 24;
          h.act = 'ni_fuki';
          h.actT = 34;
        }
    }
  },
  on: (e) => e.ph === 3,
});
registerEnt('ni_noren', {
  make: (d) => ({ w: T, h: T * (d.h ?? 4), solid: 1, only: -1, sw: 0 }),
  step(e, k) {
    e.only = -1;
    for (const b of bombs(k.s)) if (b.held) e.only = b.held - 1;
    const h = e.only >= 0 ? k.s.h[e.only] : null;
    if (h && h.y < e.y + e.h && h.y + h.h > e.y && h.x + h.w > e.x - 3 && h.x < e.x + e.w + 3) {
      if (!e.sw) k.fx('ni_kaki', h.x + h.w / 2, h.y, e.only);
      e.sw = 30;
    } else if (e.sw > 0) e.sw--;
  },
});
registerEnt('ni_belt', {
  make: (d) => ({ w: T * (d.w ?? 4), h: T, solid: 0 }),
  step(e, k) {
    const d = k.def(e);
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (!h.gone && h.on === 1 && overlap({ x: h.x + h.w / 2 - 1, y: h.y + h.h - 4, w: 2, h: 4 }, e)) heroX(k.s, k.lv, i, d.walk ?? d.spd ?? 1.2);
    }
  },
});
registerEnt('ni_kago', {
  make: (d) => ({ w: T, h: T, solid: 0, tm: 0, open: 0, gid: -1, gx: d.x + (d.gu?.[0] ?? 0) * T, gy: d.y + (d.gu?.[1] ?? 1) * T }),
  step(e, k) {
    const d = k.def(e);
    if (e.open) {
      e.open++;
      return;
    }
    let g = k.s.e.find((q) => q.id === e.gid);
    if (!g) {
      g = k.s.e.find((q) => q.t === 'gu' && !q.gone && Math.abs(q.x - e.gx) < 20 && Math.abs(q.y - e.gy) < 20);
      if (!g) return;
      e.gid = g.id;
    }
    g.lock = 1;
    if (k.sig(d.ch) >= (d.need ?? 1)) {
      if (++e.tm % 8 === 0) k.fx('ni_giri', e.x + 16, e.y + 32);
      if (e.tm >= (d.hold ?? 40)) {
        e.open = 1;
        dropGu(g, k);
        k.fx('ni_paka', e.x + 16, e.y + 40);
      }
    } else e.tm = 0;
  },
});
registerEnt('ni_fune', {
  make: (d) => ({ w: T * (d.w ?? 3), h: 14, solid: 2, by: d.y, n: 0, dy: 0 }),
  step(e, k) {
    const d = k.def(e);
    const n = ridersOf(e, k);
    if (n > e.n) k.fx('ni_chapu', e.x + e.w / 2, e.y + 8);
    e.n = n;
    const v = d.sink ?? 0.12;
    const y = n ? e.y + v * n : approach(e.y, e.by, v);
    e.dy = y - e.y;
    if (e.dy) moveSolid(k.s, k.lv, e, 0, e.dy);
    if (n && k.s.f % 24 === 0) k.fx('ni_buku', e.x + 8 + ((k.s.f * 7) % (e.w - 16)), e.y + 14);
  },
});
registerEnt('ni_oi', {
  make: (d) => ({ x: d.x, y: d.y + T, w: 1, h: 1, solid: 0, bx: d.x, ph: 0, tm: 0, big: 1 }),
  step(e, k) {
    const d = k.def(e);
    if (e.ph === 0) {
      if (k.s.sec !== e.sec) return;
      e.ph = 1;
      k.fx('ni_oi_kita', e.x, e.y, d.kind === 'taiko' ? 1 : 0);
    }
    e.tm++;
    if (e.ph === 2 || e.tm < (d.delay ?? 60)) return;
    // 追いつかれそうな時は少しゆるめ、遠い時は急ぐ(いつも背中に迫って見えて、理不尽には捕まらない)
    const gap = Math.min(k.s.h[0].x, k.s.h[1].x) - e.x;
    const v = (d.spd ?? 1.8) * (d.fix ? 1 : gap < T * 4 ? 0.55 : gap < T * 7 ? 0.8 : gap > T * 15 ? 1.6 : 1);
    e.x = Math.min(e.x + v, e.bx + (d.to ?? 200) * T);
    if (e.tm % 34 === 0) k.fx('ni_dodo', e.x - 30, e.y, d.kind === 'taiko' ? 1 : 0);
    for (const i of [0, 1] as const) if (k.s.h[i].x < e.x) k.kill(i, 'ni_oi', i);
    for (const b of bombs(k.s)) if (b.x < e.x - 40 && !b.held) b.fuse = Math.min(b.fuse, 1);
  },
});
