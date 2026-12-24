// 終章 10-4 第2段階「はさみ打ち」。神様は床と天井の間に浮いている。
// 天地を返すと2人は入れ替わりに真ん中を通るので、2人とも神様の近くにいるときに返すと、上下からはさめる。
//   片方だけが当たると、しばらく張りついて相方を待ち(40フレーム)、来なければはじかれて目を回す。
//   技: 鮭の切り身(床と天井を1切れずつ滑る) / 色つきおこげ(床か天井が、朱か青緑に焼ける。その色の人だけが熱い)
import { clamp } from '../../core/dmath.ts';
import { rnd } from '../../core/state.ts';
import { T } from '../consts.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { flyTo, keepHits, noteHit } from '../rules/fin.ts';
import { feet, skyOf } from '../rules/sky.ts';

export const K2 = {
  hw: 66, // 当たりの半分の幅
  hh: 58,
  spd: [1.6, 2.1, 2.7],
  hold: 40, // 1人だけ当たったとき、相方を待つ
  hurt: 100, // はさまれて、つぶれている
  sake: 168, // 技の始まり(1周の中)
  sakeT: 45,
  koge: 270,
  kogeT: 95,
  kogeOn: 120,
  rest: 486,
  len: 580,
};

function release(e: Ent, k: Ctx, i: 0 | 1, bad: boolean): void {
  const h = k.s.h[i];
  skyOf(k.s).stuck[i] = 0;
  e.grip[i] = 0;
  e.pass[i] = k.s.f + 70;
  if (!bad) return;
  h.lock = 44;
  h.noAir = 44;
  h.vx = (h.x + h.w / 2 >= e.cx ? 1 : -1) * 5;
  h.act = 'dizzy';
  h.actT = 50;
  k.fx('fin_hajiku', h.x + h.w / 2, h.y + h.h / 2, i);
}

registerEnt('sake', {
  // 鮭の切り身。side 1=床 -1=天井。予告のあと、滑ってくる
  make: () => ({ w: 34, h: 24, solid: 0, vx: 3, side: 1, wait: 0 }),
  step(e, k) {
    const q = k.lv.secs[e.sec];
    if (e.wait > 0) {
      e.wait--;
      if (e.wait === 0) k.fx('fin_sake', e.x + 17, e.y + 12);
      return;
    }
    e.x += e.vx;
    if (e.x < q.x - 60 || e.x > q.x + q.w + 30 || e.sec !== k.s.sec) e.gone = 1;
  },
  touch(e, h, i, k) {
    if (e.wait > 0 || h.x + h.w < e.x + 5 || h.x > e.x + e.w - 5) return;
    k.kill(i, 'sake');
  },
});

registerEnt('kami2', {
  // 文字の位置が、浮いている高さの中心
  make: (d) => ({ w: 0, h: 0, solid: 0, hud: 1, cx: d.x + T / 2, cy: d.y + T / 2, dir: 1, k: 0, n: 0, act: 'fight', at: 0, tm: 0, say: 0, sayF: 0, grip: [0, 0], gx: [0, 0], pass: [0, 0], koge: null, bob: 0, fr: d.fr ?? 4.5, cr: d.cr ?? 4.5 }),
  step(e, k) {
    const { s, lv } = k;
    if (s.sec !== e.sec) return;
    const q = lv.secs[e.sec];
    if (e.tm++ === 0) {
      keepHits(e, s);
      e.say = 10;
      e.sayF = s.f;
    }
    e.at++;
    const sky = skyOf(s);
    const floor = e.cy + e.fr * T;
    const ceil = e.cy - e.cr * T;
    if (e.act === 'fight') {
      e.k++;
      if (e.k >= K2.len) e.k = 0;
      const t = e.k;
      const tired = t >= K2.rest;
      e.moan = tired ? 1 : 0;
      const v = tired ? 0 : K2.spd[Math.min(2, e.n)];
      e.cx += e.dir * v;
      if (e.cx > q.x + q.w - T * 4.5) e.dir = -1;
      if (e.cx < q.x + T * 4.5) e.dir = 1;
      if (t === K2.sake) {
        const d = rnd(s) < 0.5 ? 1 : -1;
        const same = rnd(s) < 0.4;
        for (const side of [1, -1]) {
          const go = side === 1 || same ? d : -d;
          k.spawn('sake', { x: go > 0 ? q.x + 4 : q.x + q.w - 38, y: side === 1 ? floor - 25 : ceil + 1, w: 34, h: 24, vx: go * (3 + e.n * 0.25), side, wait: K2.sakeT, sec: e.sec });
        }
        k.fx('fin_sake_ready', e.cx, e.cy);
      }
      if (t === K2.koge) {
        // だいたい3回に2回は、いま立っている所が熱くなる(返さないと焼ける)。残りは、返すと焼ける
        const who = rnd(s) < 0.5 ? 0 : 1;
        const g = who === 0 ? sky.d : -sky.d;
        e.koge = { t: 0, who, side: rnd(s) < 0.68 ? g : -g };
        k.fx('fin_koge_ready', e.cx, e.koge.side === 1 ? floor : ceil, who, e.koge.side);
      }
    } else if (e.act === 'hurt') {
      if (e.at >= K2.hurt) {
        if (e.n >= 3) {
          e.act = 'end';
          e.at = 0;
          e.say = 14;
          e.sayF = s.f;
        } else {
          e.act = 'fight';
          e.k = 40;
        }
      }
    } else {
      // せんべいになって、くずれながら月へ昇る
      if (e.at > 60) e.cy -= Math.min(16, (e.at - 60) * 0.5);
      if (e.at === 60) k.fx('fin_nigeru', e.cx, e.cy);
      if (e.at === 84) flyTo(k, s.sec + 1);
      e.koge = null;
      return;
    }
    // おこげ
    const c = e.koge;
    if (c) {
      c.t++;
      if (c.t === K2.kogeT) k.fx('fin_koge', e.cx, c.side === 1 ? floor : ceil, c.who, c.side);
      if (c.t > K2.kogeT + K2.kogeOn) e.koge = null;
      else if (c.t > K2.kogeT) {
        const h = s.h[c.who];
        if (!h.gone && h.on && h.g === c.side && Math.abs(feet(h) - (c.side === 1 ? floor : ceil)) < 6) {
          k.fx('fin_achi', h.x + h.w / 2, feet(h), c.who);
          k.kill(c.who, 'koge');
        }
      }
    }
    if (e.act === 'hurt') return;
    // 天地返しで飛んでくる人を受ける
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone) continue;
      if (e.grip[i]) {
        sky.stuck[i] = s.f + 2;
        h.x = e.cx + e.gx[i] - h.w / 2;
        h.y = h.g === 1 ? e.cy - K2.hh * 0.86 - h.h : e.cy + K2.hh * 0.86;
        h.vx = h.vy = 0;
        h.on = 0;
        if (s.f - e.grip[i] > K2.hold) {
          s.st.kata[sky.by < 2 && sky.by >= 0 ? sky.by : i]++;
          release(e, k, i, true);
        }
        continue;
      }
      if (e.pass[i] > s.f || h.on || h.vy * h.g < 1.5 || s.f - sky.at > 60) continue;
      const dx = h.x + h.w / 2 - e.cx;
      const f = h.g === 1 ? h.y + h.h : h.y; // 先に当たるのは、落ちていく足の側
      const near = h.g === 1 ? f - (e.cy - K2.hh * 0.86) : e.cy + K2.hh * 0.86 - f;
      if (Math.abs(dx) > K2.hw + 6 || near < 0 || near > 40) continue;
      e.grip[i] = s.f;
      e.gx[i] = clamp(dx, -K2.hw + 14, K2.hw - 14);
      k.fx('fin_pita', h.x + h.w / 2, f, i);
    }
    if (e.grip[0] && e.grip[1]) {
      e.n++;
      noteHit(e, s);
      e.act = 'hurt';
      e.at = 0;
      e.say = 10 + e.n;
      e.sayF = s.f;
      e.koge = null;
      release(e, k, 0, false);
      release(e, k, 1, false);
      k.fx('fin_hasami', e.cx, e.cy, e.n);
      k.stop(9);
    }
  },
});
