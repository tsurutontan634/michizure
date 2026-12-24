// 5章「磁の縁」の部品。番長(ボス)と鉄くずの山は mag-boss.ts。縁の力の決まりは rules/mag.ts の先頭。
//
// ── 部品の一覧(地図での書き方)。長さはタイル、時間はフレーム。( )は既定値 ─────────────────
// maggong  大鐘。文字の位置が左上。撃ち上げられた人が下から当たると鳴り、次の場所へ動く。2人とも床につくと数え直し
//            w(3) h(2) need(3) stops([0,3,-3] 何回目にどこへ動くか。最初の位置から) ch(need 回で出しっぱなし)
//            { t: 'maggong', ch: 'g', stops: [0, 3, -3] }
// magita   引き出しの板(上からだけ乗れる)。信号 ch が出ている間、time(30) かけて伸びる。w(4) from('L' | 'R' 根もと)
//            need(1) on(1=信号で引っこむ) back(30 引っこむ時間)。だれも運ばないので、引っこむと落ちる
// maglamp  触れると time のあいだ信号を出す提灯。time(300) ch low(0。当たりを下へ何タイルのばすか)  { t: 'maglamp', ch: 1, dy: 0.2 }
// magjet   下から噴く蒸気・火柱。文字の位置が噴き口(その下の端から上へ)。触れるとやられ
//            h(6) w(1) on(50) off(90) phase(0) warn(30 噴く前のふるえ) kind('steam' | 'fire') ch(その信号の間だけ動く)
// maghook  吊り金具。下の面だけが磁石で、1人だけぶら下がれる。文字の位置が金具(1×1)。mpol = pol
//            pol(1=N -1=S 0=灰) mr(96=吸う距離px) wire([上, 下]。ぶら下がった人の ↑↓ で上下できる範囲。省くと動かない)
//            zones([[x, pol], …] 文字から x タイル進んだ所から先の色。流れる金具の色替え)
//            mode: 省略  その場で動かない
//              'belt'  流れる列。spd(2) len(流れる長さ) loop(次に出てくるまでの一周の長さ) at(一周の中の最初の位置)
//                      間隔7の列なら、同じ所に at: 0, 7, 14, 21 の4つを loop: 28 以上で置く
//              'go'    だれかがぶら下がると wait(40) 後に spd(2) で len だけ右へ(負なら左)。空になると back(4) で戻る
//              'drive' 運転。左右の信号 L R(床のボタンなど)で動く。acc(0.08) max(2.4) range([左, 右])
//              'swing' 振り子。文字の位置が支点。len(8) amp(50度) per(200) phase(0。0で左の端から)
//              'cross' 相方の ←→ で動く。chain('名前' と hook の name が同じ物どうしで、横のずれは8まで) take(0/1 着いたらその人をつかむ)
//              'cart'  籠(magcart)つきの金具。籠に人が乗り、金具に人がぶら下がると spd で右へ len。景品を置き忘れたまま
//                      端に着いたら、空のまま左へ戻ってやり直し。ch=籠に人がいる信号 stay=戻らなくなる信号
//            grip: 1  ぶら下がった人は A で手を離せない(運転手に離してもらう)
//            flip: 信号の名前。立ち上がるたびに色が反転(運転席の maglever や、seatC)
//            seatC: [信号, who](その間、その人自身の色は変わらない)  その信号が出ている間、who の C で色が反転(運転席の btn や zone とつなぐ)
// magcart  名前 hook の金具(name)の上を一緒に走る、運転席の籠。w(4) dy で高さ。だれかが乗ると ch の信号
// magswap  範囲 w h の N と S の面の色をまとめて変える。地図の文字の位置が左上。絵も自動で変わる
//            mode 'siren'(周期 per(300) のうち warn(60) 予告、neu(40) 灰色、のあと反転)  start(1=最初から逆)
//            mode 'ch'  信号 ch が出ている間は逆(レバーが2つなら、引くたびに入れ替わる)。変わるのは delay(10) 後
//            mode 'ch' と time  信号が立ち上がると逆になり、time で勝手に戻る(ゼンマイの床。レバーは mode:'pulse')
// maglever B で引くレバー。引くたびに信号 ch が入り切り(mode:'pulse' なら 6 フレームだけ)。who(その人だけ) cd(20)
// magvalve 乗って B を need(90) 押し続ける弁。離すと戻る。回し切ると ch が出しっぱなし。くぎ虫がたかると回せない
// magmushi くぎ虫の群れ。いつも N の人を追う。w(2.4) lv を上げる信号の一覧 chs(出ている数だけ速い) spds([2.6,2.9,3.1])
// maghanabi 信号 ch が出たら、まわりに花火が上がる(1回だけ)。n(9 発)
// magfuda  貼り紙(絵だけ)。kind 'arrow'(to: 'L' | 'R') | 'ban'(who の C が効かない) | 'pair'(連名) w(2) h(2)。決まりそのものは区画の opt に書く
// 基本の部品で足りる物: すだれ=door 引き出し床と橋=mover(mode:'sig') 溶鉄=rise と ~ 波=chase ノコ=saw 崩れる足場=crumble
//   天井の押し板=btn(side:'U')。2人同時は logic の and と delay
// ──────────────────────────────────────────────────────────────
import { approach, clamp, dcos, dsin, TAU } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { EPS, T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import type { EntDef } from '../level.ts';
import { moveSolid, overlap, sweepY } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ent } from '../state.ts';
import { bondOf, magOf } from '../rules/mag.ts';
import './mag-boss.ts';

type D = EntDef & { x: number; y: number };
const mid = (e: Ent): [number, number] => [e.x + e.w / 2, e.y + e.h / 2];

registerEnt('maggong', {
  make: (d) => ({ w: T * (d.w ?? 3), h: T * (d.h ?? 2), solid: 0, bx: d.x, n: 0, cd: 0, swing: 0, who: -1, done: 0 }),
  step(e, k) {
    const d = k.def(e);
    const stops = d.stops ?? [0, 3, -3];
    if (e.cd > 0) e.cd--;
    if (e.swing > 0) e.swing--;
    if (e.cd < 12) e.x = approach(e.x, e.bx + stops[Math.min(e.n, stops.length - 1)] * T, 4);
    const [a, b] = k.s.h;
    // 2人とも床につくか、くっついたら数え直し
    if (e.n > 0 && !e.done && ((a.on && b.on) || bondOf(k.s))) {
      e.n = 0;
      e.who = -1;
      k.fx('mag_kane0', ...mid(e));
    }
  },
  touch(e, h, i, k) {
    if (h.vy >= 0 || e.cd > 0 || h.y < e.y) return;
    h.y = e.y + e.h;
    h.vy = 1;
    e.cd = 20;
    e.swing = 60;
    e.who = i;
    const m = magOf(k.s);
    if (m) m.ln[i] = Math.min(m.ln[i], 6); // すぐ次の打ち上げを受けられる
    if (e.done) return void k.fx('mag_kane', h.x + h.w / 2, h.y, 9, i);
    e.n++;
    k.stop(e.n >= (k.def(e).need ?? 3) ? 10 : 6);
    k.fx('mag_kane', h.x + h.w / 2, h.y, e.n, i);
    k.s.st.kane ??= [0, 0];
    k.s.st.kane[i]++;
    if (e.n >= (k.def(e).need ?? 3)) e.done = 1;
  },
  on: (e) => !!e.done,
});

registerEnt('magita', {
  make: (d) => ({ w: d.on ? T * (d.w ?? 4) : 0, h: 14, solid: 0, bx: d.x, o: d.on ? 1 : 0, op: 0 }),
  step(e, k) {
    const d = k.def(e);
    const on = k.sig(d.ch) >= (d.need ?? 1) !== !!d.on;
    if (on !== !!e.op) {
      e.op = on ? 1 : 0;
      k.fx('mag_ita', e.bx + (d.w ?? 4) * 16, e.y, e.op);
    }
    e.o = approach(e.o, on ? 1 : 0, 1 / (on ? d.time ?? 30 : d.back ?? 30));
    const W = T * (d.w ?? 4);
    e.w = W * e.o;
    e.x = d.from === 'R' ? e.bx + W - e.w : e.bx;
    e.solid = e.w > 12 ? 2 : 0;
  },
});

registerEnt('maglamp', {
  make: (d) => ({ x: d.x + 2, w: T - 4, h: 26, solid: 0, tm: 0 }),
  step(e, k) {
    if (e.tm > 0) e.tm--;
    const low = k.def(e).low ?? 0;
    if (!low) return;
    for (const i of [0, 1] as const) if (!k.s.h[i].gone && overlap(k.s.h[i], { x: e.x - 6, y: e.y, w: e.w + 12, h: T * low })) this.touch!(e, k.s.h[i], i, k);
  },
  touch(e, _h, i, k) {
    const time = k.def(e).time ?? 300;
    if (e.tm < time - 40) k.fx('mag_tomoru', ...mid(e), i);
    e.tm = time;
  },
  on: (e) => e.tm > 0,
});

registerEnt('magjet', {
  make: (d) => {
    const h = T * (d.h ?? 6);
    return { x: d.x + 4, y: d.y + T - h, w: T * (d.w ?? 1) - 8, h, solid: 0, tm: d.phase ?? 0, lit: 0, pre: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    if (d.ch !== undefined && !k.sig(d.ch)) {
      e.lit = e.pre = 0;
      return;
    }
    e.tm++;
    const on = d.on ?? 50;
    const u = e.tm % (on + (d.off ?? 90));
    const lit = u < on ? 1 : 0;
    if (lit && !e.lit) k.fx('mag_fuku', e.x + e.w / 2, e.y + e.h, d.kind === 'fire' ? 1 : 0, e.h);
    e.lit = lit;
    const left = on + (d.off ?? 90) - u;
    e.pre = !lit && left <= (d.warn ?? 45) ? 1 : 0;
  },
  touch(e, _h, i, k) {
    if (e.lit) k.kill(i, k.def(e).kind === 'fire' ? 'lava' : 'steam');
  },
});

// ── 吊り金具 ──
const hookPol = (d: EntDef, u: number): number => {
  let p = d.pol ?? 1;
  for (const [x, q] of d.zones ?? []) if (u >= x * T) p = q;
  return p;
};
registerEnt('maghook', {
  make: (d: D) => ({
    x: d.x, y: d.y, w: T, h: T, solid: 0, bx: d.x, by: d.y, mpol: hookPol(d, 0), mf: 'b', mr: d.mr ?? 96, hook: 1, who: -1,
    u: (d.at ?? 0) * T, v: 0, wy: 0, dx: 0, dy: 0, tm: d.phase ?? 0, inv: 0, fs: 0, run: 0, seat: -1, grip: d.grip ? 1 : 0, ...(d.mode === 'swing' ? swingAt(d, d.phase ?? 0) : null),
  }),
  step(e, k) {
    const d = k.def(e);
    const m = magOf(k.s);
    if (!m) return;
    const ox = e.x;
    const oy = e.y;
    const who = e.who as -1 | 0 | 1;
    let nx = e.bx;
    let ny = e.by;
    switch (d.mode) {
      case 'belt': {
        const loop = (d.loop ?? 28) * T;
        if (k.s.sec === e.sec) e.u = (e.u + (d.spd ?? 2)) % loop;
        const on = e.u <= (d.len ?? 20) * T;
        nx += Math.min(e.u, (d.len ?? 20) * T);
        if (on !== !!e.mf) {
          e.mf = on ? 'b' : ''; // 端で消え、頭からまた出てくる
          if (!on) e.wy = 0;
        }
        break;
      }
      case 'go': {
        const L = Math.abs(d.len ?? 20) * T;
        if (who >= 0) e.tm++;
        else e.tm = 0;
        if (who >= 0 && e.tm > (d.wait ?? 40)) e.u = approach(e.u, L, d.spd ?? 2);
        else if (who < 0) e.u = approach(e.u, 0, d.back ?? 4);
        nx += e.u * ((d.len ?? 20) < 0 ? -1 : 1);
        break;
      }
      case 'cart': {
        const L = (d.len ?? 20) * T;
        if (!e.run) {
          const go = e.u <= 0 ? who >= 0 && k.sig(d.ch) > 0 : who < 0 && !k.sig(d.stay);
          e.tm = go ? e.tm + 1 : 0;
          if (e.tm > (e.u <= 0 ? d.wait ?? 40 : 70)) {
            e.run = e.u <= 0 ? 1 : -1;
            e.tm = 0;
            k.fx('mag_jara', e.x + 16, e.y, 1);
          }
        } else {
          e.u = clamp(e.u + e.run * (e.run > 0 ? d.spd ?? 2.6 : 5), 0, L);
          if (e.u <= 0 || e.u >= L) e.run = 0;
        }
        e.mf = e.run < 0 ? '' : 'b'; // 戻る間は、つかめない
        nx += e.u;
        break;
      }
      case 'swing': {
        e.tm++;
        const q = swingAt(d, e.tm);
        nx = q.x;
        ny = q.y;
        break;
      }
      case 'drive':
      case 'cross': {
        let w = 0;
        if (d.mode === 'drive') w = (k.sig(d.R) ? 1 : 0) - (k.sig(d.L) ? 1 : 0);
        else if (who >= 0) w = k.pads[1 - who].x;
        const a = d.acc ?? 0.08;
        e.v = w ? clamp(e.v + w * a, -(d.max ?? 2.4), d.max ?? 2.4) : approach(e.v, 0, a);
        const [lo, hi] = d.range ?? [0, 20];
        let u = clamp(e.u + e.v, lo * T, hi * T);
        if (d.chain !== undefined)
          for (const q of k.s.e) if (q !== e && q.t === 'maghook' && k.def(q).chain === d.chain) u = clamp(u, q.bx + q.u - e.bx - 8 * T, q.bx + q.u - e.bx + 8 * T);
        if (Math.abs(u - e.u) < Math.abs(e.v) - EPS) e.v = 0;
        e.u = u;
        nx += e.u;
        if (e.took && who < 0 && e.u > (hi - 6) * T) e.mf = ''; // 終点で手を離したら、もうつかまない
        // 着いたら、決まった人をつかむ
        if (d.take !== undefined && k.s.sec === e.sec && m.sec === e.sec && !bondOf(k.s) && who < 0 && !e.took) {
          const h = k.s.h[d.take as 0 | 1];
          h.x = e.x + e.w / 2 - h.w / 2;
          h.y = e.y + e.h + 2;
          h.vx = h.vy = 0;
          h.pol = (e.mpol > 0 ? -1 : 1) as 1 | -1;
          m.ns[d.take as 0 | 1] = 0;
          m.ln[d.take as 0 | 1] = 0;
          e.took = 1;
        }
        break;
      }
    }
    // ワイヤー。ぶら下がった人の ↑↓。下に床があれば止まる
    if (d.wire) {
      let w = who >= 0 ? k.pads[who as 0 | 1].y * 2 : 0;
      for (const i of [0, 1] as const) {
        if (!w || (i !== who && !(bondOf(k.s) && w > 0))) continue;
        const f = sweepY(k.s, k.lv, k.s.h[i], w, w < 0);
        if (Math.abs(f) < Math.abs(w)) w = f;
      }
      e.wy = clamp(e.wy + w, d.wire[0] * T, d.wire[1] * T);
      if (w && e.tm % 8 === 0) k.fx('mag_jara', e.x + 16, e.y, 0);
      if (d.mode !== 'swing' && d.mode !== 'go') e.tm++;
      ny += e.wy;
    }
    // 色
    e.seat = d.seatC && k.sig(d.seatC[0]) > 0 ? d.seatC[1] : -1;
    const flip = (d.flip !== undefined && k.sig(d.flip) > 0) || (d.seatC && k.sig(d.seatC[0]) > 0 && (k.pads[d.seatC[1]].pressed & BTN.C) > 0) ? 1 : 0;
    if (flip && !e.fs) {
      e.inv ^= 1;
      k.fx('mag_kawaru', e.x + 16, e.y + 16, 1);
    }
    e.fs = flip;
    const p = hookPol(d, e.u) * (e.inv ? -1 : 1);
    if (p !== e.mpol) {
      e.mpol = p;
      k.fx('mag_kawaru', e.x + 16, e.y + 16, p);
    }
    e.x = nx;
    e.y = ny;
    e.dx = nx - ox;
    e.dy = ny - oy;
    if (Math.abs(e.dx) > 60) e.dx = e.dy = 0;
  },
});
registerEnt('magcart', {
  make: (d) => ({ w: T * (d.w ?? 4), h: 14, solid: 2, bx: d.x, dx: 0, dy: 0, sit: 0 }),
  step(e, k) {
    const d = k.def(e);
    const q = k.s.e.find((o) => o.t === 'maghook' && k.def(o).name === d.hook);
    if (!q) return;
    const nx = e.bx + q.u;
    e.dx = nx - e.x;
    if (e.dx) moveSolid(k.s, k.lv, e, e.dx, 0);
    e.sit = k.s.h.some((h) => !h.gone && h.on > 0 && h.y + h.h < e.y + 8 && h.y + h.h > e.y - 60 && h.x + h.w > e.x && h.x < e.x + e.w) ? 1 : 0;
  },
  on: (e) => !!e.sit,
});
function swingAt(d: any, t: number): { x: number; y: number } {
  const a = -((d.amp ?? 50) * TAU / 360) * dcos((TAU * (t % (d.per ?? 200))) / (d.per ?? 200));
  const L = (d.len ?? 8) * T;
  return { x: d.x + L * dsin(a), y: d.y + L * dcos(a) - T };
}

// ── 色の変わる面 ──
registerEnt('magswap', {
  make: (d) => ({ w: T * (d.w ?? 4), h: T * (d.h ?? 4), solid: 0, minv: d.start ? 1 : 0, neu: 0, warn: 0, tm: 0, sg: 0, left: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (d.mode === 'ch' && d.time) {
      // 信号が立ち上がるたびに逆になり、time で勝手に戻る。戻る前にもう一度引くと、すぐ戻る
      const sg = k.sig(d.ch) > 0 ? 1 : 0;
      if (sg && !e.sg && !e.tm) {
        e.tm = d.delay ?? 10;
        e.warn = 1;
        k.fx('mag_yokoku', e.x + e.w / 2, e.y + e.h / 2, 0);
      }
      e.sg = sg;
      if (e.left > 0 && --e.left === 20 && !e.tm) {
        e.tm = 20;
        e.warn = 1;
        k.fx('mag_yokoku', e.x + e.w / 2, e.y + e.h / 2, 1);
      }
      if (e.tm > 0 && --e.tm === 0) {
        e.minv ^= 1;
        e.warn = 0;
        e.left = e.minv ? d.time : 0;
        k.fx('mag_kawaru', e.x + e.w / 2, e.y + e.h / 2, 2);
      }
      return;
    }
    if (d.mode === 'ch') {
      const want = (k.sig(d.ch) % 2 === 1) !== !!d.start ? 1 : 0;
      if (want === e.minv) {
        e.tm = 0;
        e.warn = 0;
        return;
      }
      if (!e.tm) k.fx('mag_yokoku', e.x + e.w / 2, e.y + e.h / 2, 0);
      e.warn = 1;
      if (++e.tm >= (d.delay ?? 10)) {
        e.minv = want;
        e.tm = e.warn = 0;
        k.fx('mag_kawaru', e.x + e.w / 2, e.y + e.h / 2, 2);
      }
      return;
    }
    if (k.s.sec !== e.sec) return;
    const per = d.per ?? 300;
    const neu = d.neu ?? 40;
    const warn = d.warn ?? 60;
    e.tm++;
    if (e.tm === per - neu - warn) k.fx('mag_siren', e.x + e.w / 2, e.y + e.h / 2, 0);
    e.warn = e.tm >= per - neu - warn && e.tm < per - neu ? 1 : 0;
    if (e.warn && (e.tm - (per - neu - warn)) % 15 === 0) k.fx('mag_yokoku', e.x + e.w / 2, e.y + e.h / 2, 1);
    if (e.tm === per - neu) {
      e.neu = 1;
      k.fx('mag_kawaru', e.x + e.w / 2, e.y + e.h / 2, 0);
    }
    if (e.tm >= per) {
      e.tm = 0;
      e.neu = 0;
      e.minv ^= 1;
      k.fx('mag_kawaru', e.x + e.w / 2, e.y + e.h / 2, 2);
    }
  },
});

registerEnt('maglever', {
  make: (d) => ({ x: d.x - 8, y: d.y - 8, w: T + 16, h: T + 8, solid: 0, st: d.start ? 1 : 0, tm: 0, cd: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.cd > 0) e.cd--;
    if (e.tm > 0) e.tm--;
    if (e.cd) return;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone || (d.who !== undefined && d.who !== i) || !(k.pads[i].pressed & BTN.B) || !overlap(h, e)) continue;
      e.cd = d.cd ?? 20;
      e.tm = 6;
      e.st ^= 1;
      k.fx('mag_gacha', e.x + e.w / 2, e.y + e.h / 2, i);
      return;
    }
  },
  on: (e, k) => (k.def(e).mode === 'pulse' ? e.tm > 0 : !!e.st),
});

registerEnt('magvalve', {
  make: (d) => ({ x: d.x - 6, y: d.y - 4, w: T + 12, h: T + 4, solid: 0, k: 0, done: 0, by: -1, jam: 0 }),
  step(e, k) {
    const need = k.def(e).need ?? 90;
    e.by = -1;
    if (e.done) return;
    e.jam = k.s.e.some((q) => q.t === 'magmushi' && !q.off && overlap(q, { x: e.x - 20, y: e.y, w: e.w + 40, h: e.h + 40 })) ? 1 : 0;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (!h.gone && h.on && k.pads[i].held & BTN.B && overlap(h, e)) e.by = i;
    }
    if (e.by >= 0 && !e.jam) {
      e.k++;
      if (e.k % 10 === 0) k.fx('mag_kiri', e.x + e.w / 2, e.y + e.h / 2, e.k / need);
      if (e.k >= need) {
        e.done = 1;
        k.fx('mag_mawatta', e.x + e.w / 2, e.y + e.h / 2, e.by);
      }
    } else if (e.k > 0) e.k--;
  },
  on: (e) => !!e.done,
});

registerEnt('magmushi', {
  make: (d) => {
    const w = T * (d.w ?? 2.4);
    return { x: d.x, y: d.y + T - 29, w, h: 29, solid: 0, fy: d.y + T, vx: 0, under: 0, lv: 0, go: 0, tgt: -1 };
  },
  step(e, k) {
    const d = k.def(e);
    if (k.s.sec !== e.sec) return;
    if (++e.go < (d.delay ?? 60)) return;
    let lv = 0;
    for (const c of d.chs ?? []) if (k.sig(c)) lv++;
    if (lv !== e.lv) {
      e.lv = lv;
      if (lv >= d.chs.length) {
        e.gone = 1; // 弁が全部回ったら、ちりぢりに逃げる
        k.fx('mag_chiru', e.x + e.w / 2, e.y + e.h / 2, 0);
        return;
      }
      k.fx('mag_mushi', e.x + e.w / 2, e.y, lv);
    }
    const X = e.x + e.w / 2;
    // いちばん近い N の人。いなければ、まだの弁にたかる
    let tx = NaN;
    let up = 0;
    e.tgt = -1;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone || h.pol !== 1) continue;
      const c = h.x + h.w / 2;
      if (e.tgt < 0 || Math.abs(c - X) < Math.abs(tx - X)) {
        tx = c;
        e.tgt = i;
        up = e.fy - (h.y + h.h);
      }
    }
    if (e.tgt < 0) for (const q of k.s.e) if (q.t === 'magvalve' && !q.done && (Number.isNaN(tx) || Math.abs(q.x + q.w / 2 - X) < Math.abs(tx - X))) tx = q.x + q.w / 2;
    const vmax = (d.spds ?? [2.6, 2.9, 3.1])[Math.min(e.lv, 2)];
    const dx = Number.isNaN(tx) ? 0 : tx - X;
    e.vx = clamp(e.vx + (Math.abs(dx) > 6 ? Math.sign(dx) * 0.08 : -Math.sign(e.vx) * Math.min(0.08, Math.abs(e.vx))), -vmax, vmax);
    // 壁で止まる
    const nx = e.x + e.vx;
    const edge = e.vx > 0 ? nx + e.w : nx;
    if (isSolidCode(tileAt(k.lv, Math.floor(edge / T), Math.floor((e.fy - 10) / T)))) e.vx = 0;
    else e.x = nx;
    // 真下に来られたら、積み上がる
    e.under = Math.abs(dx) < e.w / 2 + 6 && up > 20 && e.tgt >= 0 ? e.under + 1 : 0;
    const tall = clamp(e.under > 24 ? e.h + 1.6 : e.h - 3, 29, 6 * T);
    e.h = tall;
    e.y = e.fy - tall;
    if (e.go % 9 === 0 && Math.abs(e.vx) > 0.5) k.fx('mag_kasa', X, e.fy, e.vx);
  },
  touch(e, h, i, k) {
    if (h.y + h.h > e.y + 6 && h.x + h.w > e.x + 6 && h.x < e.x + e.w - 6) k.kill(i, 'mushi');
  },
});
registerEnt('magfuda', { make: (d) => ({ w: T * (d.w ?? 2), h: T * (d.h ?? 2), solid: 0 }) });
// お手本の額(絵だけ)。scene は look/mag-demo.ts の SCENES。w h は額の中の大きさ(タイル)
registerEnt('magdemo', {
  make: (d) => ({ w: T * (d.w ?? 6), h: T * (d.h ?? 4), solid: 0, tm: 0 }),
  step(e) { e.tm++; },
});
registerEnt('maghanabi', {
  make: () => ({ w: T, h: T, solid: 0, n: 0, tm: 0 }),
  step(e, k) {
    const n = k.def(e).n ?? 9;
    if (e.n >= n || (!e.tm && !k.sig(k.def(e).ch))) return;
    if (e.tm++ % 13) return;
    const i = e.n++;
    k.fx('mag_hanabi', e.x + ((i * 5) % 9) * 44 - 150, e.y - 130 - ((i * 7) % 5) * 34, i);
  },
});
