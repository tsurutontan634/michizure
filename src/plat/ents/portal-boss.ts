// 8-5 のボス「化け猫ビリ」の骨組み。技の長さ(TM)と、部屋ごとの置き方だけを直せば仕上げられるようにしてある。
//
// po_biri  区画に1つ、文字はどこに置いてもよい(部屋の中の位置は、区画の左上からのタイルで全部指定する)。その区画の灯籠がともると動き出す
//   mode    'hand'   片手。狙った人の足元に前足を突き下ろす(8-5②)
//           'both'   しっぽの薙ぎ払い → 両手。金色の肉球の手だけが顔に効く(8-5③)
//           'head'   頭から飛びこむ。はまった頭が、鐘 po_kane のわきの穴から出ると、鐘が鳴る(8-5④)
//           'liquid' 囮の穴に飛びこんで、液体の猫 po_nyan になって落ち続ける(8-5⑤の前半)
//   floor   床の上の面の行   top  天井の下の面の行   wins  顔が出る窓の中心の列の一覧   x0 x1  猫が動ける列の範囲
//   hp(3)   ch  倒したら出す信号
//   同じ部屋で3回やられると、体力が1つ減った所から始まる
//   見える決まり: 影 = これから落ちてくる所。影が濃くなって止まったら、もう動かない。顔が出ている窓の真上の天井の穴だけが顔に効く
//   例 B: { t:'po_biri', mode:'hand', floor:15, top:0, wins:[6,15.5,24.5], x0:3, x1:27, ch:'win' }
// po_kane  鐘。w2 h2。side 'L' 'R' 'U'(その鐘を鳴らす口がある向き)。猫の頭が半径3タイル以内の穴から出ると鳴って割れる
// po_oni   追いかけてくる顔。文字の列が最初の位置。spd(2.6) delay(90) far(16。これより離れると catchup(1.8)倍) to(止まる列。右へ何タイル)
// po_nyan  mode:'liquid' が作る体。床と天井の穴を落ち続ける。gate(雨戸の door の信号)は door 側で作る。
//          ふすま(po_fusuma)を猫の形に破って、x が exit 列を越えると、司令塔が倒れる
// po_mado  猫がのぞく窓(背景。当たりなし)。w5 h4
// po_hara  丸くなって寝ている猫。信号 ch が出ると現れ、腹に乗れる(ぽふっと弾む)。w h
// 司令塔の値(絵と自動操作が読む): st(段階) t(その中のフレーム) tgt(狙い) paw[](x=影の中心 y=足先 gold in out) hp win(顔の窓) hurt
import { approach, clamp } from '../../core/dmath.ts';
import { rndInt } from '../../core/state.ts';
import { GRAV_DN, T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import { overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { PO, closeHoles, passBody, portalOf } from '../rules/portal.ts';
import type { Hole } from '../rules/portal.ts';
import { yaburu } from './portal.ts';

/** 技の長さ(フレーム)と速さ */
export const TM = {
  ear: 100, // 耳がのぞく
  chase: 90, // 影が追う
  lock: 45, // 影が止まって濃くなる(ここから落ちてくるまでが、囮の逃げる時間)
  hit: 12, // 突き下ろす
  stuck: 64, // 刺さったまま
  pull: 36,
  rest: 60,
  shadow: 3, // 影の速さ
  second: 45, // 両手の2本目の遅れ
  tail: 45, // しっぽの予告
  tailV: 6,
  headLock: 60,
  headStuck: 120,
  wave: 5, // 着地の揺れの速さ
  loops: 3, // 目を回すまでの周
};
export interface Paw {
  who: 0 | 1;
  x: number;
  /** 0=まだ 1=影が追う 2=止まった 3=落ちてくる 4=刺さった 5=引く 6=済んだ */
  st: number;
  t: number;
  gold: 0 | 1;
  /** 穴に入ったときの出口(絵のため)。null なら床に刺さった */
  out: { x: number; y: number; k: string } | null;
  ok: 0 | 1; // 自分の顔をはたいた
}
const secOf = (e: Ent, k: Ctx) => k.lv.secs[e.sec];
const px = (e: Ent, k: Ctx, col: number): number => secOf(e, k).x + col * T;
const py = (e: Ent, k: Ctx, row: number): number => secOf(e, k).y + row * T;
/** 床の x に開いている穴の、出口 */
function exitAt(k: Ctx, x: number, y: number, r: number): Hole | null {
  const o = portalOf(k.s);
  if (!o || !o.h[0] || !o.h[1]) return null;
  for (const i of [0, 1] as const) {
    const a = o.h[i]!;
    if (a.k === 'f' && Math.abs(a.p - y) < 6 && Math.abs(a.c - x) < r) return o.h[1 - i];
  }
  return null;
}
function hurt(e: Ent, k: Ctx, x: number, y: number): void {
  e.hp--;
  e.hurt = 50;
  k.fx('po_nyaa', x, y, e.hp);
  k.stop(e.hp > 0 ? 8 : 14);
  if (e.hp <= 0) {
    e.st = 'end';
    e.tm = 0;
    e.paw = [];
    k.fx('po_nyan_end', x, y);
  }
}
/** 猫が手や頭を引っこめると、穴もふさがる(前の回の穴に、うっかり落ちないように) */
const fusagu = (k: Ctx): void => closeHoles(k, (h) => h.t > 40);
const newPaw = (who: 0 | 1, x: number, gold: 0 | 1): Paw => ({ who, x, st: 0, t: 0, gold, out: null, ok: 0 });

/** 前足1本を進める。済んだら true */
function stepPaw(e: Ent, p: Paw, k: Ctx): boolean {
  const d = k.def(e);
  const { s } = k;
  const fy = py(e, k, d.floor);
  p.t++;
  const go = (n: number): void => {
    p.st = n;
    p.t = 0;
  };
  switch (p.st) {
    case 0:
      go(1);
      p.x = s.h[p.who].x + s.h[p.who].w / 2;
      k.fx('po_kage', p.x, fy, p.who);
      break;
    case 1: {
      const h = s.h[p.who];
      p.x = clamp(approach(p.x, h.x + h.w / 2, TM.shadow), px(e, k, d.x0 ?? 1) + T, px(e, k, d.x1 ?? 29) - T);
      if (p.t >= TM.chase) {
        go(2);
        k.fx('po_kimeta', p.x, fy, p.who);
      }
      break;
    }
    case 2:
      if (p.t >= Math.round(TM.lock * (s.fails >= 6 ? 1.3 : 1))) go(3);
      break;
    case 3:
    case 4: {
      if (p.st === 3 && p.t === TM.hit) {
        const z = exitAt(k, p.x, fy, T * 1.2);
        go(4);
        if (z) {
          p.out = { x: z.k === 'l' || z.k === 'r' ? z.p : z.c, y: z.k === 'l' || z.k === 'r' ? z.c : z.p, k: z.k };
          k.fx('po_go', p.x, fy, 2, 18);
          const wx = px(e, k, d.wins[e.win]);
          if (z.k === 'c' && Math.abs(z.c - wx) < T * 1.7) {
            p.ok = 1;
            if (p.gold) hurt(e, k, wx, py(e, k, d.top) + T * 3);
            else k.fx('po_suka', wx, py(e, k, d.top) + T * 3);
          } else k.fx('po_suka', p.out.x, p.out.y);
        } else k.fx('po_doshin', p.x, fy);
      }
      // 当たり: 落ちてくる間と、刺さった直後
      if (p.st === 3 || p.t < 6) {
        const u = p.st === 3 ? p.t / TM.hit : 1;
        const top = py(e, k, d.top);
        const r = { x: p.x - T * 0.875, y: top, w: T * 1.75, h: (fy - top) * u };
        for (const i of [0, 1] as const) if (!s.h[i].gone && overlap(s.h[i], r, 4)) k.kill(i, 'crush', 2);
        if (p.out && !p.ok) {
          const o = p.out;
          const q = o.k === 'c' ? { x: o.x - T * 0.87, y: o.y, w: T * 1.75, h: T * 3 } : o.k === 'f' ? { x: o.x - T * 0.87, y: o.y - T * 3, w: T * 1.75, h: T * 3 } : { x: o.k === 'l' ? o.x - T * 3 : o.x, y: o.y - T * 0.87, w: T * 3, h: T * 1.75 };
          for (const i of [0, 1] as const) if (!s.h[i].gone && overlap(s.h[i], q, 4)) k.kill(i, 'crush', 2);
        }
      }
      if (p.st === 4 && p.t >= TM.stuck) go(5);
      break;
    }
    case 5:
      if (p.t >= TM.pull) go(6);
      break;
    default:
      return true;
  }
  return false;
}

registerEnt('po_biri', {
  make: (d) => ({ w: T, h: T, solid: 0, wide: 1, hud: 1, hp: d.hp ?? 3, max: d.hp ?? 3, st: 'wait', tm: 0, n: 0, win: 0, tgt: 0, paw: [], tail: null, wave: [], hurt: 0, hx: 0, out: null, done: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    if (e.hurt > 0) e.hurt--;
    e.tm++;
    const go = (st: string): void => {
      e.st = st;
      e.tm = 0;
    };
    const fy = py(e, k, d.floor);
    // 着地の揺れ(床を走る高さ1の波)。当たると転ぶ
    for (const w of e.wave) {
      w.x += w.v;
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (h.on && Math.abs(h.x + h.w / 2 - w.x) < 20 && h.y + h.h > fy - 8 && h.lock === 0) {
          h.lock = 40;
          h.vy = -5;
          h.vx = w.v * 0.6;
          h.on = 0;
          k.fx('po_koke', h.x + h.w / 2, h.y, i);
        }
      }
    }
    e.wave = e.wave.filter((w: any) => w.x > px(e, k, d.x0 ?? 1) && w.x < px(e, k, d.x1 ?? 29));
    if (e.tail) {
      const q = e.tail;
      if (++q.t > TM.tail) {
        q.x += TM.tailV * q.dir;
        const r = { x: q.x - T, y: fy - T * 0.9, w: T * 2, h: T * 0.9 };
        for (const i of [0, 1] as const) if (!s.h[i].gone && overlap(s.h[i], r, 5)) k.kill(i, 'crush', 2);
        if (q.dir > 0 ? q.x > px(e, k, d.x1 ?? 29) + T * 2 : q.x < px(e, k, d.x0 ?? 1) - T * 2) e.tail = null;
      }
    }
    if (e.st === 'end') {
      if (e.tm === 60) e.done = 1;
      return;
    }
    // 自分の区画にいる間だけ動く
    if (s.sec !== e.sec) {
      e.tm = 0;
      return;
    }
    const mode: string = d.mode ?? 'hand';
    // 3回やられたら、1つ分だけ弱った猫から始める(やり直しを長くしない)
    if (s.fails >= 3 && e.n === 0 && e.hp === e.max && e.max > 2 && e.tm === 1) e.hp--;
    if (mode === 'hand' || mode === 'both') {
      switch (e.st) {
        case 'wait': {
          if (e.tm < (mode === 'both' && e.n > 0 ? 60 : 30)) break;
          const m = d.wins.length;
          e.win = m > 1 ? (e.win + 1 + rndInt(s, m - 1)) % m : 0;
          e.tgt = (e.n & 1) as 0 | 1;
          if (mode === 'both') {
            const dir = s.h[0].x + s.h[1].x < px(e, k, (d.x0 ?? 1) + (d.x1 ?? 29)) + secOf(e, k).x ? -1 : 1; // 2人から遠い方から来る
            e.tail = { x: px(e, k, dir > 0 ? d.x0 ?? 1 : d.x1 ?? 29) - dir * T, dir, t: 0 };
            k.fx('po_shippo', e.tail.x, fy, dir);
          }
          go('ear');
          k.fx('po_mimi', px(e, k, d.wins[e.win]), py(e, k, d.top) + T * 4);
          break;
        }
        case 'ear':
          // しっぽが通りすぎてから、両手が来る
          if (e.tm >= TM.ear && !e.tail) {
            const gold = mode === 'both' ? rndInt(s, 2) : e.tgt;
            e.paw = mode === 'both' ? [newPaw(0, 0, gold === 0 ? 1 : 0), newPaw(1, 0, gold === 1 ? 1 : 0)] : [newPaw(e.tgt, 0, 1)];
            go('paw');
            k.fx('po_kao', px(e, k, d.wins[e.win]), py(e, k, d.top) + T * 5);
          }
          break;
        case 'paw': {
          let left = 0;
          (e.paw as Paw[]).forEach((p, j) => {
            if (e.tm > j * TM.second && !stepPaw(e, p, k)) left++;
            else if (e.tm <= j * TM.second) left++;
          });
          if (e.st === 'paw' && !left) {
            e.paw = [];
            e.n++;
            fusagu(k);
            go('rest');
          }
          break;
        }
        default:
          if (e.tm >= (mode === 'both' ? 20 : TM.rest)) go('wait');
      }
      return;
    }
    // head と liquid: 大きな影が追い、止まり、頭から落ちてくる
    switch (e.st) {
      case 'wait':
        // 最初の1回だけ、部屋を見回す間を置く
        if (e.tm >= (e.n ? 40 : 110)) {
          e.tgt = e.n & 1;
          // 液体: 天井に穴を開けた人は狙わない(もう1人が囮)
          if (mode === 'liquid') {
            const up = portalOf(s).h.findIndex((h) => h && h.k === 'c');
            if (up >= 0) e.tgt = 1 - up;
          }
          e.hx = s.h[e.tgt].x;
          go('chase');
          k.fx('po_kage', e.hx, fy, e.tgt);
        }
        break;
      case 'chase': {
        const h = s.h[e.tgt];
        e.hx = clamp(approach(e.hx, h.x + h.w / 2, TM.shadow), px(e, k, d.x0 ?? 1) + T, px(e, k, d.x1 ?? 29) - T);
        if (e.tm >= TM.chase) {
          go('lock');
          k.fx('po_kimeta', e.hx, fy, e.tgt);
        }
        break;
      }
      case 'lock':
        if (e.tm >= Math.round(TM.headLock * (s.fails >= 6 ? 1.3 : 1))) go('dive');
        break;
      case 'dive': {
        const r = { x: e.hx - T * 1.4, y: py(e, k, d.top), w: T * 2.8, h: (fy - py(e, k, d.top)) * Math.min(1, e.tm / 14) };
        for (const i of [0, 1] as const) if (!s.h[i].gone && overlap(s.h[i], r, 6)) k.kill(i, 'crush', 2);
        if (e.tm < 14) break;
        const z = exitAt(k, e.hx, fy, T * 1.6);
        e.n++;
        if (!z) {
          e.wave = [{ x: e.hx - T, v: -TM.wave }, { x: e.hx + T, v: TM.wave }];
          k.fx('po_doshin', e.hx, fy, 1);
          e.out = null;
          go('back');
          break;
        }
        k.fx('po_go', e.hx, fy, 2, 18);
        if (mode === 'liquid') {
          const a = portalOf(s).h.find((h) => h && h !== z)!;
          k.spawn('po_nyan', { cx: a.c, x: a.c - 26, y: a.p - 60, w: 52, h: 60, vx: 0, vy: 14, loops: e.loops ?? 0, own: e.id, np: 0, st: 0, tm: 0, sec: e.sec, exit: d.exit ?? 38 });
          k.fx('po_toro', e.hx, fy);
          go('melt');
          break;
        }
        const ox = z.k === 'l' || z.k === 'r' ? z.p : z.c;
        const oy = z.k === 'l' || z.k === 'r' ? z.c : z.p;
        e.out = { x: ox, y: oy, k: z.k };
        const b = s.e.find((q) => q.t === 'po_kane' && q.sec === e.sec && !q.st && Math.abs(q.x + q.w / 2 - ox) + Math.abs(q.y + q.h / 2 - oy) < T * 4);
        if (b) {
          b.st = 1;
          k.fx('po_goon', b.x + b.w / 2, b.y + b.h / 2);
          hurt(e, k, b.x + b.w / 2, b.y + b.h / 2);
          if (e.hp > 0) go('stuck');
        } else {
          k.fx('po_suka', ox, oy);
          go('stuck');
        }
        break;
      }
      case 'stuck': {
        // 抜けなくて、後ろ足が暴れる
        const r = { x: e.hx - T * 1.6, y: fy - T * 2.4, w: T * 3.2, h: T * 2.4 };
        if (e.tm > 20) for (const i of [0, 1] as const) if (!s.h[i].gone && overlap(s.h[i], r, 8)) k.kill(i, 'crush', 2);
        if (e.tm >= TM.headStuck) {
          e.out = null;
          fusagu(k);
          go('back');
        }
        break;
      }
      case 'melt': {
        const n = s.e.find((q) => q.t === 'po_nyan' && q.own === e.id);
        if (n) {
          e.loops = Math.min(TM.loops, n.loops);
          e.tm = 0;
        } else if (e.tm > 40) {
          fusagu(k);
          go('wait');
        }
        break;
      }
      default:
        if (e.tm >= 70) go('wait');
    }
  },
  on: (e) => e.done === 1,
});
registerEnt('po_kane', { make: (d) => ({ w: T * (d.w ?? 2), h: T * (d.h ?? 2), solid: 0, st: 0 }) });
registerEnt('po_nyan', {
  // st: 0=落ち続ける 1=目を回している 2=弾丸 3=転がって戻る
  step(e, k) {
    const { s, lv } = k;
    e.tm++;
    if (e.np > 0) e.np--;
    const biri = s.e.find((q) => q.id === e.own);
    e.vy = Math.min(PO.CAP, e.vy + (e.st === 2 ? 0.05 : GRAV_DN));
    const x = e.x + e.w / 2;
    const y = e.y + e.h / 2;
    const r = e.np ? null : passBody(k, e as any, 0, 26, 1);
    if (r) {
      e.np = 6;
      e.loops++;
      k.fx('po_go', x, y, 2, r.v);
      k.fx('po_guru', e.x + e.w / 2, e.y + e.h / 2, e.loops);
      if (e.st < 2 && e.loops >= TM.loops) e.st = 1;
      if (r.to.k === 'l' || r.to.k === 'r') {
        e.vy = 0;
        if (e.loops > TM.loops) {
          e.st = 2;
          e.tm = 0;
          e.vx = PO.CAP * (r.to.k === 'r' ? 1 : -1);
        }
      }
      return;
    }
    if (e.st === 2) {
      // ふすまを猫の形に破る。雨戸など、ほかの固い物に当たれば跳ね返る
      const box = { x: e.x + Math.min(0, e.vx), y: e.y + 6, w: e.w + Math.abs(e.vx), h: e.h - 12 };
      for (const q of s.e) {
        if (q === e || q.gone || q.solid !== 1 || q.thin || !overlap(box, q)) continue;
        if (q.t === 'po_fusuma') yaburu(q, 2, e.y + e.h / 2 - q.y, e.vx > 0 ? 1 : -1, k);
        else {
          e.st = 3;
          e.tm = 0;
          e.vx = -e.vx * 0.3;
          e.vy = -5;
          k.fx('po_doshin', e.x + e.w, e.y + e.h / 2, 1);
          break;
        }
      }
      if (biri && e.x > lv.secs[e.sec].x + e.exit * T) {
        e.gone = 1;
        biri.hp = 1;
        hurt(biri, k, e.x, e.y);
        return;
      }
    }
    // 落ちている間は、床の穴へ吸い寄せられる(天井の穴と真上にそろっていなくてよい)
    if (e.st < 2) {
      const a = portalOf(s).h.find((h) => h && h.k === 'f');
      if (a) e.x += clamp(a.c - e.x - e.w / 2, -7, 7);
    }
    e.x += e.vx;
    e.y += e.vy;
    for (const i of [0, 1] as const) if (e.st !== 3 && !s.h[i].gone && overlap(s.h[i], e, 12)) k.kill(i, 'crush', 2);
    // 穴が無い床に着いたら、固まって元の猫に戻る
    const fy = Math.floor((e.y + e.h) / T);
    if (e.vy > 0 && isSolidCode(tileAt(lv, Math.floor((e.x + e.w / 2) / T), fy)) && e.st !== 2 && !portalOf(s).h.some((h) => h && h.k === 'f' && Math.abs(h.c - e.x - e.w / 2) < 30 && portalOf(s).h.every(Boolean))) {
      e.gone = 1;
      if (biri) biri.loops = Math.min(TM.loops - 1, e.loops);
      k.fx('po_doshin', e.x + e.w / 2, e.y + e.h, 0);
    }
    if (e.y > lv.H * T + 200 || e.tm > 2400) e.gone = 1;
  },
});
registerEnt('po_oni', {
  make: (d) => ({ x: d.x, y: d.y, w: 1, h: 1, solid: 0, tall: 1, bx: d.x, go: 0, tm: 0, v: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    if (s.sec !== e.sec) return;
    if (!e.go) {
      e.go = 1;
      k.fx('po_oni', e.x, e.y);
    }
    if (++e.tm < (d.delay ?? 90)) return;
    const back = Math.min(s.h[0].x, s.h[1].x);
    const far = back - e.x > (d.far ?? 16) * T;
    const v = (d.spd ?? 2.6) * (far ? d.catchup ?? 1.8 : 1) * (s.fails >= 6 ? 0.85 : 1);
    e.v = approach(e.v, e.x >= e.bx + (d.to ?? 60) * T ? 0 : v, 0.1);
    e.x += e.v;
    if (e.tm % 40 === 0 && e.v > 0.5) k.fx('po_oni_step', e.x, e.y);
    for (const i of [0, 1] as const) if (!s.h[i].gone && s.h[i].x < e.x - 4) k.kill(i, 'chase');
  },
});
registerEnt('po_mado', { make: (d) => ({ w: T * (d.w ?? 5), h: T * (d.h ?? 4), solid: 0 }) });
registerEnt('po_hara', {
  make: (d) => ({ w: T * (d.w ?? 8), h: T * (d.h ?? 2), solid: 0, st: 0, tm: 0, pof: 0, v: [0, 0] }),
  step(e, k) {
    if (e.pof > 0) e.pof--;
    if (!e.st) {
      if (k.sig(k.def(e).ch) > 0 && ++e.tm > 40 && !k.s.h.some((h) => overlap(h, e))) {
        e.st = 1;
        e.solid = 1;
        k.fx('po_doshin', e.x + e.w / 2, e.y + e.h);
      }
      return;
    }
    e.tm++;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.on === 2 && h.onId === e.id && e.v[i] > 5) {
        h.vy = -Math.min(9, e.v[i] * 0.5);
        h.vx *= 0.4;
        h.on = 0;
        e.pof = 24;
        k.fx('po_pofu', h.x + h.w / 2, e.y, i);
      }
      e.v[i] = h.on ? 0 : h.vy;
    }
  },
});
