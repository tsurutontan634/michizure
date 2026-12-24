// 1章「跳ねの縁」の部品。お手本 demo・太鼓 taiko・社 yashiro などは ents/jo.ts にある(1章でもそのまま使える)。
//
// ■ 一覧(位置は地図の文字のマス。時間はフレーム、長さはタイル。括弧の中が既定値)
//   mochi   くっつき餅。触れた人にくっつく。持つ間は跳べない・打てない・自分では放せない。相方が B で受け取るか、stand に触れると離れる。
//           前の区画で運んだ人にはくっつかない(who=0/1 で決めてしまうこともできる)。例: m: { t:'mochi' }
//   stand   餅の台。餅を持った人が触れると置ける。置いたら信号 ch(ずっと)。例: s: { t:'stand', ch:1 } + 扉 { t:'door', ch:1, latch:true }
//   frog    カエル。every(180)F ごとに跳ねて入れ替えを起こす(60F前から喉がふくらむ)。B で抱くと黙るが、limit(360)F で暴れて逃げる。
//           60F 下ろせば機嫌が戻る。抱いた人は跳躍0.8倍・柏手不可。川に落ちたら60F後に元の場所へ。phase(0)。その区画の灯籠がともっている間だけ鳴く
//   pot     カエルの壺。カエルを抱いた人が触れると入る。入ったら信号 ch(ずっと)。need1=信号(出ている間だけふたが開く。省くといつも開いている)
//   metro   檻の拍子ガエル。信号 ch(省くと最初から)で始まり、seq([90,90,90,75,75,75,75,75])の間隔で順に鳴く。鳴き終わると寝る。文字は檻のマス
//   duo     そろい板(大羽子板)。w(6)。2人の着地の差が join(30)F 以内なら、6F後に真上へ pow(21=約15タイル。20.4=約14)。
//           ずれると2人とも2タイル浮くだけで、浮いた後の着地は数えない(自分で跳び直す)。相方の頭の上も着地に数える。信号 ch(打ち上げたらずっと)
//   omochi  大餅。w(6)。踏むと来た側へはね返る(pow 9.4、横 back 3.3)。2人が交互に need(6)回つくと、ふくらんで固い台になり、
//           2人とも乗ると up(14)タイル上がる(2px/F)。45F以内に続けて踏むか240F休むと1回ぶんしぼむ。信号 ch(上がりきったらずっと)
//           文字は餅の左上のマス(高さ1タイル。その下に床を置く)
//   gama    大ガマ。8x4の固い体。文字は体の左上のマス。背中に2人が join(30)F 以内でそろって着地すると sx(15.5)タイル先へ(高さ up(8)、dur(90)F)。
//           legs(3)=跳ぶ回数。跳躍1回が入れ替え1回。着いた先の足場が消えているか、途中の足場で sinkT(240)F 休むと沈んで全員やられる。信号 ch(渡り終えたら)
//   daruma  大だるま。r(2.5) spd(2.6) 沈むたび acc(0.2) 速くなる。start=2人がこの列を越えると動く。sink=この行より下へ落ちたら沈んだ数え。
//           back(90)F 後、朱の床が実体なら pts[何回目-1](列,足元の行)に起き上がる。wake=[列…] があれば、2人ともその列を越えるまで起き上がらない。rest(3)回沈めたら終わり。壊れるブロック x は壊して進む。列と行はすべて区画の中の数え方
//   dsig    だるまが n 回沈んだら信号 ch(ずっと)。例: k: { t:'dsig', ch:'d1', n:1 } + 門 { t:'door', ch:'d1', h:4 }
//   gauge   ためゲージ。in:[信号…] が全部出ている間だけ増え、time(600)F たまると信号 ch(ずっと)。減らない。hud に出るので、離れた2人にも見える。label(20字まで)
//   himo    つりひも。1x2。空中で触れると自動でつかまる(片方だけなら 240F で手がすべる)。同じ区画の himo 全部(2本)に30F以上ぶら下がると、
//           up(9)タイル巻き上がり、その間 rise(墨)が下がっていく。着いたら手を離して信号 ch(ずっと)。着く先に = の床を置き、その下端より少し上まで巻く
//   kaze    向かい風。fan と同じ項目(w h fx max onT offT)に pre(45)=吹く前に葉が舞い始めるフレーム。その区画の灯籠がともってから時計が動く
//   kaki    巨大な書き初め(絵だけ)。w(8) h(12)=巻き軸から床まで。himo と同じ区画に置くと、巻き上がりに合わせて墨の中から大きな「合」が出てくる
//   usagi   見物のうさぎ(絵だけ)。n(3)=匹数 w(3)=広がり。近くの2人を目で追い、「合」が出ると拍手、だれかが落ちると目をおおう。ch=出たら大喜び
//
// ■ 残りのステージの仕掛けを、どの部品で作るか(base = ents/base.ts)
//   1-2③ 下の人が入ってから撃つ矢   zone(who で上下を分けず、下の部屋に置く。latch) → dart(ch)(base)。信号が出るまで時計も止まっている
//   1-3③ 乗る間だけ開く扉           btn(hold) → door(ch)。合いの手で登る人の昇降台は mover(mode:'sig')(base)
//   1-3④ ふた                       btn か zone(need:2、latch) → door(dir:'left') と metro(ch) に同じ信号
//   1-4② 向かい風                   fan(fx:-0.5 前後, offT:186, onT:54)(base)。ふんばる人(B)は動かず、後ろの人にも当たって止まる
//   1-4③ 波  1-5 墨                 chase(ch, spd, back, catchup:1) / rise(ch, kind:'ink', delay:90, spd, catchup:1)(base)
//   1-4④ 板2枚を合計600F            btn 2つ(ch 別) → gauge(in:[両方], ch) → door
//   1-4⑤ だるまと門                 daruma + dsig(n:1〜3) → door(ch)。柵は x(brk)
//   1-5④ 出だしの石が沈む           zone(1枚目、latch) → logic(op:'delay', time:210) → door(inv なし。信号で開く=消える)
//   1-5⑤ 紐                         himo 2本 + rise。同じ区画に置く
//
// ■ 地図の例(1-1⑤)  ents: { d: { t:'duo', w:6, pow:21, join:30 } }  文字は板の左端の、床の1段目の行
import { TAU } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import { bodyY, hit, moveSolid, overlap, riding, touchTile } from '../phys.ts';
import { ENTS, registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { flipEvent } from '../rules/flip.ts';
import { stepBody } from './base.ts';

const mid = (e: { x: number; w: number }): number => e.x + e.w / 2;
const active = (e: Ent, k: Ctx): boolean => k.s.sec === e.sec;
const inLiquid = (e: Ent, k: Ctx): boolean => e.y > k.lv.H * T + 20 || touchTile(k.lv, e, (c) => c === TL.LIQUID);
const heldBy = (h: Hero, t: string, k: Ctx): Ent | undefined => (h.hold < 0 ? undefined : k.s.e.find((a) => a.id === h.hold && a.t === t));
/** e に乗っているか(頭の上に乗っている相方も数える) */
const onIt = (e: Ent, i: 0 | 1, k: Ctx): boolean => {
  const h = k.s.h[i];
  const o = k.s.h[1 - i];
  if (h.gone) return false;
  return (h.on === 2 && h.onId === e.id) || (h.on === 3 && riding(k.s, i) && o.on === 2 && o.onId === e.id);
};

// ── 餅 ──
registerEnt('mochi', {
  make: (d) => ({ x: d.x + 3, y: d.y + 6, w: 26, h: 26, solid: 0, body: 1, carry: 0, sticky: 1, held: 0, mass: 0.5, vx: 0, vy: 0, g: 1, on: 0, onId: -1, jumpMul: 0.8, reach: 26, set: 0, bx: d.x + 3, by: d.y + 6 }),
  step(e, k) {
    e.carry = e.held ? 1 : 0; // 相方の手からだけ受け取れる
    if (e.set) return;
    stepBody(e, k);
    if (!e.held && inLiquid(e, k)) {
      e.x = e.bx;
      e.y = e.by;
      e.vx = e.vy = 0;
      k.fx('smoke', mid(e), e.y);
    }
  },
  touch(e, h, i, k) {
    if (e.held || e.set || h.hold >= 0 || !h.on) return;
    const who = k.def(e).who;
    const mo = k.s.x.flip?.mo ?? -1;
    if (who !== undefined ? who !== i : mo === i) {
      if (e.no !== i && k.s.f - (e.noF ?? -99) > 60) {
        e.noF = k.s.f;
        k.fx('mochi_no', mid(e), e.y, i);
      }
      return;
    }
    e.held = i + 1;
    h.hold = e.id;
    h.act = 'take';
    h.actT = 8;
    k.fx('mochi_pita', mid(e), e.y, i);
  },
});
registerEnt('stand', {
  make: () => ({ w: T, h: T, solid: 0, st: 0 }),
  touch(e, h, i, k) {
    const q = e.st ? undefined : heldBy(h, 'mochi', k);
    if (!q) return;
    h.hold = -1;
    q.held = 0;
    q.carry = 0;
    q.set = 1;
    q.x = e.x + 3;
    q.y = e.y - 16;
    e.st = 1;
    if (k.s.x.flip) k.s.x.flip.mo = i;
    k.fx('stand_on', mid(e), e.y, i);
  },
  on: (e) => !!e.st,
});

// ── カエル ──
const FROG_W = 28;
registerEnt('frog', {
  make: (d) => ({ x: d.x + 2, y: d.y + 8, w: FROG_W, h: 24, solid: 0, body: 1, carry: 1, held: 0, mass: 0.3, vx: 0, vy: 0, g: 1, on: 0, onId: -1, jumpMul: 0.8, tm: d.phase ?? 0, hd: 0, put: 999, caged: 0, wet: 0, bx: d.x + 2, by: d.y + 8 }),
  step(e, k) {
    const d = k.def(e);
    if (e.caged) return;
    const x = mid(e);
    if (e.wet > 0) {
      if (--e.wet === 0) {
        e.x = e.bx;
        e.y = e.by;
        e.vx = e.vy = 0;
        e.carry = 1;
        e.tm = 0;
        e.hd = 0;
        k.fx('smoke', mid(e), e.y);
      }
      return;
    }
    if (e.held) {
      e.tm = 0;
      e.put = 0;
      const lim = d.limit ?? 360;
      e.hd++;
      if (e.hd === lim - 90) k.fx('frog_iya', x, e.y);
      if (e.hd >= lim) {
        const h = k.s.h[(e.held - 1) as 0 | 1];
        h.hold = -1;
        e.held = 0;
        e.vy = -7;
        e.vx = -h.face * 2;
        e.hd = 0;
        k.fx('frog_abare', x, e.y);
        flipEvent(k, 2, 2, x, e.y + e.h);
      }
      return;
    }
    if (++e.put >= 60) e.hd = 0;
    stepBody(e, k);
    if (inLiquid(e, k)) {
      e.wet = 60;
      e.carry = 0;
      k.fx('splash', x, e.y);
      return;
    }
    if (!active(e, k)) {
      e.tm = 0;
      return;
    }
    const every = d.every ?? 180;
    if (++e.tm === every - 60) k.fx('frog_fuku', x, e.y);
    if (e.tm >= every) {
      e.tm = 0;
      e.vy = -7;
      e.on = 0;
      k.fx('frog_kero', x, e.y);
      flipEvent(k, 2, 2, x, e.y + e.h);
    }
  },
});
registerEnt('pot', {
  make: () => ({ w: T, h: T, solid: 0, st: 0, open: 1 }),
  step(e, k) {
    const d = k.def(e);
    const o = d.need1 === undefined || k.sig(d.need1) > 0 || e.st ? 1 : 0;
    if (o !== e.open) k.fx(o ? 'door_open' : 'door_close', mid(e), e.y);
    e.open = o;
  },
  touch(e, h, i, k) {
    if (e.st || !e.open) return;
    const q = heldBy(h, 'frog', k);
    if (!q) return;
    h.hold = -1;
    q.held = 0;
    q.carry = 0;
    q.caged = 1;
    q.x = e.x + 2;
    q.y = e.y - 4;
    e.st = 1;
    k.fx('pot_in', mid(e), e.y, i);
  },
  on: (e) => !!e.st,
});
const SEQ = [90, 90, 90, 75, 75, 75, 75, 75];
registerEnt('metro', {
  make: () => ({ w: T, h: T, solid: 0, tm: 0, go: 0, n: 0 }),
  step(e, k) {
    const d = k.def(e);
    const seq: number[] = d.seq ?? SEQ;
    if (!e.go) {
      if (d.ch !== undefined ? !k.sig(d.ch) : !active(e, k)) return;
      e.go = 1;
    }
    if (e.n >= seq.length) return;
    e.tm++;
    if (e.tm === seq[e.n] - 45) k.fx('frog_fuku', mid(e), e.y);
    if (e.tm >= seq[e.n]) {
      e.tm = 0;
      e.n++;
      k.fx('frog_kero', mid(e), e.y);
      flipEvent(k, 2, 2, mid(e), e.y + e.h);
    }
  },
});

// ── そろい板 ──
/** 着地の時刻をつける。跳ね上げられただけの着地は数えない */
function landings(e: Ent, k: Ctx): void {
  for (const i of [0, 1] as const) {
    const on = onIt(e, i, k) ? 1 : 0;
    if (on && !e.o[i]) {
      e.l[i] = e.hop[i] ? -999 : k.s.f;
      e.hop[i] = 0;
      if (e.l[i] > 0) k.fx('duo_land', mid(k.s.h[i]), e.y, i, e.o[1 - i]);
    }
    e.o[i] = on;
  }
}
const together = (e: Ent, join: number, after: number, k: Ctx): 0 | 1 | -1 => {
  if (!e.o[0] || !e.o[1] || k.s.f - Math.max(e.l[0], e.l[1]) !== after) return -1;
  return e.l[0] > 0 && e.l[1] > 0 && Math.abs(e.l[0] - e.l[1]) <= join ? 1 : 0;
};
registerEnt('duo', {
  make: (d) => ({ w: T * (d.w ?? 6), h: 14, solid: 2, l: [-999, -999], o: [0, 0], hop: [0, 0], st: 0, tm: 0 }),
  step(e, k) {
    const d = k.def(e);
    landings(e, k);
    if (e.tm > 0) e.tm--;
    const r = together(e, d.join ?? 30, 6, k);
    if (r < 0) return;
    e.tm = 40;
    e.good = r;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      h.vy = r ? -(d.pow ?? 21) : -7.7;
      h.vx *= r ? 0.3 : 1;
      h.on = 0;
      h.coy = 0;
      h.jumped = 0;
      h.grab = 0;
      h.air = 8;
      if (r) {
        h.act = 'hane';
        h.actT = 74;
      }
      e.hop[i] = 1;
    }
    if (r) {
      e.st = 1;
      k.stop(8);
      k.fx('duo_kan', mid(e), e.y);
    } else k.fx('duo_suka', mid(e), e.y);
  },
  on: (e) => !!e.st,
});

// ── 大餅 ──
registerEnt('omochi', {
  make: (d) => ({ w: T * (d.w ?? 6), h: T, solid: 0, n: 0, last: -1, lf: -999, st: 0, u: 0, sq: 0, side: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.sq > 0) e.sq--;
    if (e.st === 0) {
      if (e.n > 0 && e.lf > 0 && k.s.f - e.lf > 240) {
        e.n--;
        e.lf = k.s.f;
        k.fx('mochi_shibo', mid(e), e.y);
      }
      return;
    }
    if (e.st === 1 && k.s.h.every((_, i) => onIt(e, i as 0 | 1, k)) && ++e.u > 20) {
      e.st = 2;
      e.u = 0;
      k.fx('omochi_up', mid(e), e.y);
    }
    if (e.st === 2) {
      const to = T * (d.up ?? 14);
      const v = Math.min(2, to - e.u);
      e.u += v;
      moveSolid(k.s, k.lv, e, 0, -v);
      if (e.u >= to) {
        e.st = 3;
        k.fx('stand_on', mid(e), e.y);
      }
    }
  },
  touch(e, h, i, k) {
    if (e.st || h.vy <= 0 || h.y + h.h > e.y + 22) return;
    const d = k.def(e);
    e.side = mid(h) < mid(e) ? -1 : 1;
    h.y = e.y - h.h;
    h.vy = -(d.pow ?? 9.4);
    h.on = 0;
    h.coy = 0;
    h.jumped = 0;
    h.vx = e.side * (d.back ?? 3.3);
    h.noAir = 30;
    e.sq = 14;
    if (e.last !== i) {
      if (k.s.f - e.lf >= 45) {
        e.n++;
        k.fx('peta', mid(h), e.y, i, e.n);
      } else {
        e.n = Math.max(0, e.n - 1);
        k.fx('mochi_shibo', mid(e), e.y, i, e.n);
      }
    } else k.fx('mochi_nobi', mid(h), e.y, i);
    e.last = i;
    e.lf = k.s.f;
    if (e.n >= (d.need ?? 6)) {
      e.st = 1;
      e.u = 0;
      e.solid = 2;
      k.stop(6);
      k.fx('omochi_fuku', mid(e), e.y);
    }
  },
  on: (e) => e.st === 3,
});

// ── 大ガマ ──
registerEnt('gama', {
  make: () => ({ w: T * 8, h: T * 4, solid: 1, l: [-999, -999], o: [0, 0], hop: [0, 0], st: 0, tm: 0, leg: 0, x0: 0, y0: 0, dx: 0, dy: 0, sink: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s, lv } = k;
    const legs = d.legs ?? 3;
    const fall = () => {
      const by = s.x.flip?.last ?? 2;
      k.fx('gama_down', mid(e), e.y + e.h);
      k.kill(0, 'gama', by === 0 || by === 1 ? by : 2);
    };
    if (e.st === 0) {
      landings(e, k);
      e.dx = e.dy = 0;
      if (e.leg > 0 && e.leg < legs) {
        e.sink++;
        if (e.sink % 60 === 0) k.fx('gama_zubu', mid(e), e.y + e.h);
        if (e.sink > (d.sinkT ?? 240)) return fall();
      }
      const y = Math.floor((e.y + e.h + 1) / T);
      let sup = false;
      for (let c = Math.floor(e.x / T); c <= Math.floor((e.x + e.w - 1) / T); c++) {
        const t = tileAt(lv, c, y);
        if (isSolidCode(t) || (t === TL.FLIP_R && s.flip === 0) || (t === TL.FLIP_B && s.flip === 1)) sup = true;
      }
      if (!sup) return fall();
      if (e.leg >= legs) return;
      const r = together(e, d.join ?? 30, 8, k);
      if (r === 1) {
        e.st = 1;
        e.tm = 0;
        e.x0 = e.x;
        e.y0 = e.y;
        k.fx('gama_jump', mid(e), e.y + e.h);
        flipEvent(k, 2, 2, mid(e), e.y + e.h);
      } else if (r === 0) k.fx('gama_mu', mid(e), e.y);
      return;
    }
    e.tm++;
    const dur = d.dur ?? 90;
    const u = e.tm / dur;
    e.dx = e.x0 + (d.sx ?? 15.5) * T * u - e.x;
    e.dy = e.y0 - 4 * (d.up ?? 8) * T * u * (1 - u) - e.y;
    moveSolid(s, lv, e, e.dx, 0);
    moveSolid(s, lv, e, 0, e.dy);
    if (e.tm >= dur) {
      e.st = 0;
      e.leg++;
      e.sink = 0;
      e.l = [-999, -999];
      e.o = [1, 1];
      k.fx('gama_land', mid(e), e.y + e.h, e.leg);
    }
  },
  on: (e, k) => e.leg >= (k.def(e).legs ?? 3) && e.st === 0,
});

// ── 大だるま ──
registerEnt('daruma', {
  make: (d) => {
    const r = (d.r ?? 2.5) * T;
    return { x: d.x + T / 2 - r, y: d.y + T - r * 2, w: r * 2, h: r * 2, solid: 0, r, st: 0, tm: 0, vx: 0, vy: 0, g: 1, on: 0, onId: -1, n: 0, ang: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    const { s, lv } = k;
    const q0 = lv.secs[e.sec];
    if (e.st === 0) {
      if (Math.min(s.h[0].x, s.h[1].x) > q0.x + (d.start ?? 8) * T) {
        e.st = 1;
        k.fx('daruma_go', e.x + e.r, e.y + e.r);
      }
      return;
    }
    if (e.st === 2) {
      if (e.tm > 0) e.tm--;
      if (e.n >= (d.rest ?? 3)) {
        if (e.tm <= 0) e.gone = 1;
        return;
      }
      const w = d.wake?.[e.n - 1]; // 2人とも次の橋へ踏み出すまでは、起き上がらない
      if (e.tm <= 0 && s.flip === 0 && (w === undefined || Math.min(s.h[0].x, s.h[1].x) > q0.x + w * T)) {
        const p = d.pts[e.n - 1];
        e.x = q0.x + p[0] * T - e.r;
        e.y = q0.y + p[1] * T - e.h;
        e.vx = e.vy = 0;
        e.st = 1;
        k.fx('daruma_back', e.x + e.r, e.y + e.r);
      }
      return;
    }
    e.vx = Math.min(e.vx + 0.12, (d.spd ?? 2.6) + e.n * (d.acc ?? 0.2));
    e.vy = Math.min(e.vy + 0.5, 10);
    for (const q of s.e) if (q.solid && !q.gone && q.t === 'brk' && overlap(q, { x: e.x + 4, y: e.y, w: e.w, h: e.h })) ENTS.brk.smash!(q, k, 9, -1);
    bodyY(s, lv, e as any, e.vy);
    if (hit.kind) {
      if (e.vy > 3) k.fx('land_hard', e.x + e.r, e.y + e.h, 2);
      e.vy = 0;
      if (s.f % 18 === 0) k.fx('korori', e.x + e.r, e.y + e.h, e.vx);
    } else {
      if (e.vy > 1 && e.vy <= 1.6) k.fx('daruma_suton', e.x + e.r, e.y + e.r);
      e.vx *= 0.9;
      // 落ちる間は、真顔をこちらへ向けたまま
      const up = Math.round(e.ang / TAU) * TAU;
      e.ang += (up - e.ang) * 0.3 - e.vx / e.r;
    }
    e.x += e.vx;
    e.ang += e.vx / e.r;
    if (e.y > q0.y + (d.sink ?? 16) * T) {
      e.st = 2;
      e.tm = d.back ?? 90;
      e.n++;
      k.stop(6);
      k.fx('daruma_sink', e.x + e.r, e.y, e.n);
      return;
    }
    const cx = e.x + e.r;
    const cy = e.y + e.r;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const x = Math.max(h.x, Math.min(cx, h.x + h.w)) - cx;
      const y = Math.max(h.y, Math.min(cy, h.y + h.h)) - cy;
      if (!h.gone && x * x + y * y < (e.r - 6) * (e.r - 6)) k.kill(i, 'daruma');
    }
  },
});
registerEnt('dsig', {
  make: () => ({ w: T, h: T, solid: 0, st: 0 }),
  step(e, k) {
    const n = k.def(e).n ?? 1;
    if (!e.st && k.s.e.some((q) => q.t === 'daruma' && q.n >= n)) e.st = 1;
  },
  on: (e) => !!e.st,
});

// ── ためゲージ ──
registerEnt('gauge', {
  make: () => ({ w: T, h: T, solid: 0, n: 0, act: 0, hud: 1 }),
  step(e, k) {
    const d = k.def(e);
    const max = d.time ?? 600;
    const on = (d.in as (string | number)[]).every((c) => k.sig(c) > 0) ? 1 : 0;
    if (on && e.n < max) {
      e.n++;
      if (e.n % 60 === 0) k.fx('gauge_tick', mid(e), e.y, e.n / max);
      if (e.n === max) k.fx('gauge_full', mid(e), e.y);
    }
    e.act = on;
  },
  on: (e, k) => e.n >= (k.def(e).time ?? 600),
});

// ── つりひも ──
registerEnt('himo', {
  make: (d) => ({ w: T, h: T * 2, solid: 0, who: -1, tm: 0, st: 0, u: 0, cool: 0, by: d.y }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    if (e.cool > 0) e.cool--;
    if (e.st === 2 || e.who < 0) return;
    const h = s.h[e.who as 0 | 1];
    if (e.st === 0) {
      e.tm++;
      const all = s.e.filter((q) => q.t === 'himo' && q.sec === e.sec);
      if (all.length > 1 && all.every((q) => q.who >= 0 && (q.tm >= 30 || q.st === 1))) {
        e.st = 1;
        if (all[0] === e) {
          k.stop(6);
          k.fx('himo_maki', (mid(all[0]) + mid(all[all.length - 1])) / 2, e.y);
        }
      } else if (e.tm > 240) {
        // 片方だけでは、そのうち手がすべる
        h.grab = 0;
        h.lock = 0;
        e.who = -1;
        e.tm = 0;
        e.cool = 40;
        k.fx('letgo', mid(e), e.y, h.who);
        return;
      }
    } else {
      const to = T * (d.up ?? 9);
      const v = Math.min(2.6, to - e.u);
      e.u += v;
      e.y -= v;
      for (const q of s.e)
        if (q.t === 'rise') {
          q.tm = 0;
          q.y += 3;
        }
      if (e.u >= to) {
        e.st = 2;
        h.grab = 0;
        h.lock = 0;
        h.vy = -6;
        e.who = -1;
        k.fx('himo_top', mid(e), e.y, h.who);
        return;
      }
    }
    h.grab = 3;
    h.grabId = e.id;
    h.lock = 2;
    h.vx = h.vy = 0;
    h.on = 0;
    h.air = 0;
    h.x = mid(e) - h.w / 2;
    h.y = e.y + e.h - 14;
  },
  touch(e, h, i, k) {
    if (e.who >= 0 || e.st || e.cool || h.on || h.grab || h.hold >= 0) return;
    if (k.s.e.some((q) => q.t === 'himo' && q.who === i)) return;
    e.who = i;
    e.tm = 0;
    k.fx('himo_tsuka', mid(e), e.y + e.h, i);
  },
  on: (e) => e.st === 2,
});

registerEnt('usagi', { make: (d) => ({ w: T * (d.w ?? 3), h: T, solid: 0, glad: 0 }), step(e, k) {
  const d = k.def(e);
  if (d.ch !== undefined && k.sig(d.ch)) e.glad = 60;
  else if (e.glad > 0) e.glad--;
} });

// ── 向かい風(1-4②)。base の fan に、吹く前の知らせ(葉)を付けたもの ──
registerEnt('kaze', {
  make: (d, lv) => ENTS.fan.make!(d, lv),
  step(e, k) {
    const d = k.def(e);
    if (k.s.sec !== e.sec) e.tm = 0; // 自分の番が来るまで、時計を止めておく
    ENTS.fan.step!(e, k);
    const u = e.tm % (d.onT + d.offT);
    if (u === d.offT - (d.pre ?? 45)) k.fx('kaze_mae', e.x + e.w / 2, e.y + e.h * 0.6);
    if (u === d.offT) k.fx('kaze_fuku', e.x + e.w / 2, e.y + e.h * 0.6);
  },
});

// ── 巨大な書き初め(1-5⑤の背景。絵だけ) ── 同じ区画の himo が巻き上がると、紙が墨から引き上げられて、大きな「合」が出てくる
registerEnt('kaki', {
  make: (d) => ({ w: T * (d.w ?? 8), h: T * (d.h ?? 12), solid: 0, u: 0 }),
  step(e, k) {
    const q = k.s.e.find((a) => a.t === 'himo' && a.sec === e.sec);
    if (!q || q.st === 0) return;
    const max = T * (k.def(q).up ?? 9);
    if (e.u === 0) k.fx('kaki_go', mid(e), e.y + e.h);
    const u0 = e.u;
    e.u = Math.min(1, q.st === 2 ? 1 : Math.max(e.u, q.u / max, 0.001));
    if (e.u === 1 && u0 < 1) k.fx('kaki_deki', mid(e), e.y + 60);
  },
});
