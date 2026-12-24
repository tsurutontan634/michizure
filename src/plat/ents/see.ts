// 3章 目だけで使う部品(3-1、3-2 で使う物。3-3〜3-5 の物は see2.ts)
//
// どれも see:0/1(役)を付けると、その役の人の画面にだけ映る。当たりは2人とも同じ。隠れている側の絵は look/see.ts。
// 役と人の対応、区画の opt(eyes ton mir clones trade fog)、指さしは rules/see.ts の先頭を読む。
//
// ■ 足場と危ない物
//   ita     見えない板。w=2 see fake:1(絵だけの幻。当たりなし) mix:1(本物も幻も同じ絵にする。3-3①) stay(乗ってから崩れるまで。省くと崩れない) back:120
//           例 { m: { t:'ita', see:0 } }  型で動かす { t:'ita', see:0, pos:[[0,0],[1,-2],…] }
//   toge    とげ(文字のタイルの中に上向き)。w=2 see room。見えない人が踏むと、見えていた人のせい(見殺し)になる
//   yuka    板張りの床。w h(タイル。文字が左上=床の上面) holes:[[[x0,x1],…],…](型の番号ごとの穴。左端からのタイル、両端を含む)
//           see=穴が見える役(もう片方にはふつうの床) room。穴に落ちると2.2タイル下でやられる(墨を敷かなくてよい)。下に別の階があるときは shallow:1(穴の中だけでやられる)
//   hari    頭がつかえる梁。文字のタイルの下端=足場の上面。w=1 h=3(上へのばす) kill:1(当たるとやられる看板)。
//           しゃがむと5px空く。kill なしは固いだけで、動く床の上では後ろへ押される
//   kui     足もとの杭(固い)。w=1 hh=24(px)。跳んで越える
//   fune    見えない渡し舟。項目は基本の mover と同じ(w path spd wait mode phase)。see(遅れて見える床は see2.ts の zure)
//   futon   2人布団。w。踏み込み(A か、高い所からの着地)が30f以内にそろうと pow:21.5 で跳ね上がる。1人だと30fためて hop:7。
//           fake:役 …その役の人には、だれかが乗るまで、とげの谷に見える
// ■ 役の入れ替え
//   shoji   とりかえ障子。h=5(文字のタイルが下端) time:60(破ってから替わるまで) mir:-1|0|1(受け持ちでなく、鏡の役をこれにする) kara:1(突き破るだけの飾り)
//   seki    居場所で決まる目。w h eye=役。中にいる人がその役になる(2人とも中なら変えない)
// ■ 3-2 提灯と闇(opt.ton の区画)
//   ton     提灯。ルールが作る。灯り6タイル、しゃがむと1.5。持つとジャンプ0.72倍。B で前へ、上+B で上へ(4タイル)投げる。下+B で一歩前へ置く(穴なら下へ落ちる)。手ぶらの人は触れるだけで受け取る
//           手を離れて90fで消える。奈落・墨に落ちると90f後に最後の持ち主へ戻る。e.lit(ともっているか) e.r(灯りの半径px) e.out(消灯の残り)
//   noren   水のれん。w=2 h=3(文字のタイルが下端)。提灯がくぐると time:240 消える
//   kago    駕籠。w=3 path spd。from(この信号で出発) ch(人を乗せて着いている間に出す信号)
//   medama  めだまっこ。len=往復するタイル数 spd=1.3。とげの上も歩く。踏むと stun:120 気絶。see:1 で手ぶらの人にだけ、闇の中でも目が光って見える
//   ga      蛾の巣。every=240 max=2。灯りへ 1.3px/f。提灯に触れると150f消灯。手ぶらの人が触れるとはたける。see:1
//   oi      追ってくる闇。項目は基本の chase と同じ(ch to spd delay)。chase は動き出す前から左側を全部塗るので、前の区画がある所ではこちらを使う
//   oto     大灯籠(幅2高さ3。文字のタイルが左下)。提灯が触れると点灯し、180f の見せ場のあとステージクリア
//   具を灯りで変えるときは、地図に * を置き、区画の opt.gu:{0:'in',2:'out'} と書く(rules/see.ts)
import { approach, clamp, len } from '../../core/dmath.ts';
import { MAX_FALL, T } from '../consts.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import type { EntDef } from '../level.ts';
import { moveSolid, overlap, touchTile } from '../phys.ts';
import { ENTS, registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { LIGHT_DUCK, LIGHT_R, TON_AIR, giveTon, killUnseen, seeOf, setMirror, swapEyes, tonOf } from '../rules/see.ts';
import { ridersOf, stepBody } from './base.ts';
import { isDuck } from '../hero.ts';
import './see2.ts';

type Who = 0 | 1;
const WHO: Who[] = [0, 1];
export const onEnt = (h: Hero, e: Ent): boolean => !h.gone && h.on === 2 && h.onId === e.id;

// ── 足場 ──
/** 乗った瞬間に波紋を出す。e.rd=前のフレームに乗っていた人 */
export function ripple(e: Ent, k: Ctx): number {
  let m = 0;
  for (const i of WHO) if (onEnt(k.s.h[i], e)) m |= 1 << i;
  for (const i of WHO) if (m & (1 << i) && !((e.rd ?? 0) & (1 << i))) k.fx('see_ita', k.s.h[i].x + k.s.h[i].w / 2, k.s.h[i].y + k.s.h[i].h, i);
  e.rd = m;
  return m;
}
registerEnt('ita', {
  make: (d) => ({ w: T * (d.w ?? 2), h: 14, solid: d.fake ? 0 : 2, rd: 0, st: 0, tm: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (d.fake) return;
    const m = ripple(e, k);
    if (!d.stay) return;
    if (e.st === 0 && m) {
      e.st = 1;
      e.tm = d.stay;
    } else if (e.st === 1) {
      if (--e.tm === 50) k.fx('crumble', e.x + e.w / 2, e.y);
      if (e.tm <= 0) {
        e.st = 2;
        e.tm = d.back ?? 120;
        e.solid = 0;
        k.fx('break', e.x + e.w / 2, e.y + 8, 0, e.w);
      }
    } else if (e.st === 2 && --e.tm <= 0) {
      const box = { x: e.x, y: e.y, w: e.w, h: e.h };
      if (overlap(k.s.h[0], box) || overlap(k.s.h[1], box)) e.tm = 1;
      else {
        e.st = 0;
        e.solid = 2;
      }
    }
  },
});
registerEnt('toge', {
  // 幅1は、提灯を持った低いジャンプでも14f以上の幅で越えられるように小さくする
  make: (d) => (d.w === 1 ? { x: d.x + 8, y: d.y + 18, w: 16, h: 14, solid: 0 } : { x: d.x + 5, y: d.y + 14, w: T * (d.w ?? 2) - 10, h: 18, solid: 0 }),
  touch(e, _h, i, k) {
    killUnseen(k, e, i, 'spike');
  },
});
/** 今の型の穴(左端からのタイル) */
export const holesOf = (d: EntDef, pat: number): [number, number][] => (d.holes ? d.holes[pat % d.holes.length] : []);
registerEnt('yuka', {
  // 固い所は、穴で切り分けた子(yukaL)が受け持つ。型が変わったら作り直す
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 1), solid: 0, pn: -1, ids: [] as number[] }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const n = s.pat[e.sec] ?? 0;
    const holes = holesOf(d, n);
    if (e.pn !== n) {
      e.pn = n;
      for (const q of s.e) if (e.ids.includes(q.id)) q.gone = 1;
      e.ids = [];
      let a = 0;
      for (const [p, q] of [...holes, [d.w ?? 1, 0]]) {
        if (p > a) e.ids.push(k.spawn('yukaL', { x: e.x + a * T, y: e.y, w: (p - a) * T, h: e.h, solid: 1, sec: e.sec }).id);
        a = q + 1;
      }
    }
    // ten: 天井の板。上へ落ちた人は、画面の上へ抜けてやられる
    if (d.ten) return;
    for (const i of WHO) {
      const h = s.h[i];
      if (h.gone) continue;
      // shallow: 下に別の階がある床。穴の底(とげ)に足が着いたらやられる
      if (d.shallow ? h.y + h.h < e.y + T * 1.4 || h.y > e.y + e.h - 4 : h.y < e.y + T * 1.1 || h.y > e.y + e.h + T * 3) continue;
      const c = (h.x + h.w / 2 - e.x) / T;
      if (holes.some(([p, q]) => c > p - 0.5 && c < q + 1.5)) killUnseen(k, e, i, 'fall');
    }
  },
});
registerEnt('yukaL', {});
registerEnt('hari', {
  make: (d) => {
    const h = T * (d.h ?? 3);
    return { w: T * (d.w ?? 1), h, y: d.y + T - 26 - h, solid: d.kill ? 0 : 1, wob: 0 };
  },
  step(e, k) {
    if (e.wob > 0) e.wob--;
    if (!e.solid) return;
    // 押し当たっている人がいたら、鈍い音で両方に知らせる
    for (const i of WHO) {
      const h = k.s.h[i];
      if (h.gone || !h.on || isDuck(h)) continue;
      if (h.y < e.y + e.h && h.y + h.h > e.y && (Math.abs(h.x + h.w - e.x) < 2 || Math.abs(h.x - e.x - e.w) < 2) && e.wob === 0) {
        e.wob = 30;
        k.fx('see_bonk', h.x + h.w / 2 < e.x + e.w / 2 ? e.x : e.x + e.w, h.y + 8, i);
      }
    }
  },
  touch(e, _h, i, k) {
    if (e.solid) return;
    e.wob = 20;
    k.fx('see_bonk', e.x + e.w / 2, e.y + e.h, i);
    killUnseen(k, e, i, 'sign');
  },
});
registerEnt('kui', {
  make: (d) => ({ w: T * (d.w ?? 1) - 8, h: d.hh ?? 24, x: d.x + 4, y: d.y + T - (d.hh ?? 24), solid: 1, wob: 0 }),
  step(e, k) {
    if (e.wob > 0) e.wob--;
    for (const i of WHO) {
      const h = k.s.h[i];
      if (h.gone || !h.on || onEnt(h, e)) continue;
      if (h.y < e.y + e.h && h.y + h.h > e.y + 2 && (Math.abs(h.x + h.w - e.x) < 2 || Math.abs(h.x - e.x - e.w) < 2) && e.wob === 0) {
        e.wob = 30;
        k.fx('see_bonk', h.x + h.w / 2 < e.x + e.w / 2 ? e.x : e.x + e.w, e.y + 6, i);
      }
    }
  },
});
const mover = ENTS.mover;
registerEnt('fune', {
  make: (d, lv) => ({ ...mover.make!({ wait: 60, spd: 1.4, w: 4, ...d }, lv), pt: 1, rd: 0 }),
  step(e, k) {
    mover.step!(e, k);
    ripple(e, k);
  },
});

const STEP = 30; // 2人の踏み込みのズレの幅
registerEnt('futon', {
  make: (d) => ({ w: T * (d.w ?? 6), h: T * (d.h ?? 1), solid: 1, tm: [0, 0], fall: [0, 0], rev: 0, dip: 0, up: 0, noJump: 1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    if (e.rev > 0 && e.rev < 60) e.rev++;
    if (e.dip > 0) e.dip--;
    if (e.up > 0) e.up--;
    // 頭の上の相方も、いっしょに乗っていると数える
    const stand = WHO.map((i) => onEnt(s.h[i], e) || (s.h[i].on === 3 && onEnt(s.h[1 - i], e)));
    for (const i of WHO) {
      const h = s.h[i];
      const on = stand[i];
      if (on) {
        if (!e.rev) {
          e.rev = 1;
          k.fx('futon_reveal', h.x + h.w / 2, e.y, i);
        }
        const land = e.fall[i] > 7;
        // A の踏み込み。ふつうのジャンプの代わりに、布団がためる
        const a = !!(k.pads[i].pressed & 16) || h.buf > 0;
        if ((land || a) && e.tm[i] === 0) {
          e.tm[i] = STEP;
          e.dip = 12;
          k.fx('futon_in', h.x + h.w / 2, e.y, i, land ? 1 : 0);
        }
        h.buf = 0;
        h.coy = 0;
      }
      e.fall[i] = on ? 0 : h.vy;
      if (!on) e.tm[i] = 0;
    }
    if (e.tm[0] > 0 && e.tm[1] > 0) {
      for (const i of WHO) {
        const h = s.h[i];
        h.vy = -(d.pow ?? 21.5);
        h.on = 0;
        h.coy = h.buf = h.jumped = 0;
        h.act = 'fly';
        h.actT = 0;
      }
      e.tm = [0, 0];
      e.up = 40;
      k.fx('futon_go', (s.h[0].x + s.h[1].x) / 2 + 13, e.y);
      return;
    }
    for (const i of WHO)
      if (e.tm[i] > 0 && --e.tm[i] === 0) {
        const h = s.h[i];
        h.vy = -(d.hop ?? 7);
        h.on = 0;
        h.coy = h.buf = h.jumped = 0;
        k.fx('futon_hop', h.x + h.w / 2, e.y, i);
      }
  },
});

// ── 役の入れ替え ──
registerEnt('shoji', {
  make: (d) => ({ x: d.x + T / 2 - 4, y: d.y + T - T * (d.h ?? 5), w: 8, h: T * (d.h ?? 5), solid: 0, st: 0, tm: 0, dir: 1 }),
  step(e, k) {
    const d = k.def(e);
    if (e.st === 1) {
      if (e.tm % 20 === 0 && e.tm > 0) k.fx('tick', e.x + 4, e.y + e.h - 40);
      if (--e.tm <= 0) {
        e.st = 2;
        if (d.mir !== undefined) setMirror(k, d.mir < 0 ? -1 : ((d.mir ^ seeOf(k.s).base) as Who));
        else if (!d.kara) swapEyes(k);
      }
    }
  },
  touch(e, h, i, k) {
    if (e.st) return;
    e.st = 1;
    e.tm = k.def(e).time ?? 60;
    e.dir = h.vx >= 0 ? 1 : -1;
    k.fx('see_shoji', e.x + 4, h.y + h.h / 2, i, e.dir);
  },
});
registerEnt('seki', {
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 1), solid: 0 }),
  step(e, k) {
    const { s } = k;
    const a = overlap(s.h[0], e);
    const b = overlap(s.h[1], e);
    if (a === b || k.s.x.see?.fresh) return;
    const want = ((a ? 0 : 1) ^ k.def(e).eye) as Who;
    if (want !== s.swap) swapEyes(k, want);
  },
});

// ── 3-2 提灯と闇 ──
/** 提灯の灯りの中か */
export function inLight(k: Ctx, x: number, y: number): boolean {
  const e = tonOf(k.s);
  return !!e && !!e.lit && !e.lost && len(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < e.r;
}
registerEnt('ton', {
  step(e, k) {
    const { s, lv } = k;
    if (s.x.see?.fresh) return;
    const h = e.held ? s.h[e.held - 1] : null;
    if (e.held !== e.was) {
      if (!e.held) {
        e.tf = s.f;
        const o = s.h[e.last];
        if (!e.flying && !o.gone) {
          // ↓+B は、足もとの一歩前に置く。端に立っていれば、穴の下へ落ちる
          const b = { x: o.x + o.w / 2 + o.face * 25 - 10, y: o.y + o.h - 28, w: 20, h: 26 };
          if (!touchTile(lv, b, isSolidCode)) {
            e.x = b.x;
            e.y = b.y;
            e.vx = o.face * 0.6;
          }
        }
      }
      else e.last = e.held - 1;
      e.was = e.held;
    }
    if (h) s.swap = e.last;
    if (e.out > 0 && --e.out === 0 && h) k.fx('ton_on', e.x + 10, e.y + 13, e.last);
    // 灯りの大きさ。しゃがむと袖で隠れる
    const was = e.lit;
    e.lit = !e.out && !e.lost && (h || s.f - e.tf < TON_AIR) ? 1 : 0;
    if (was && !e.lit) k.fx('ton_off', e.x + 10, e.y + 13);
    e.r = approach(e.r, h && isDuck(h) ? LIGHT_DUCK : LIGHT_R, 24);
    if (h) return;
    if (e.lost > 0) {
      if (--e.lost === 0) {
        const o = s.h[e.last];
        if (o.hold >= 0) e.lost = 10;
        else {
          giveTon(k, e, e.last);
          k.fx('ton_fly', o.x + o.w / 2, o.y, e.last);
        }
      }
      return;
    }
    // 投げた物は、横の空気の抵抗がない分だけ基本の落ち方
    e.vy = clamp(e.vy, -16, MAX_FALL);
    stepBody(e, k, 0.5, 0.2);
    const c = tileAt(lv, Math.floor((e.x + e.w / 2) / T), Math.floor((e.y + e.h / 2) / T));
    if (c === TL.LIQUID || (c >= TL.SPIKE_U && c <= TL.SPIKE_R) || e.y > lv.H * T + 40) {
      e.lost = TON_AIR;
      e.flying = 0;
      k.fx('ton_lost', e.x + 10, e.y + 13, e.last);
    }
  },
  touch(e, h, i, k) {
    if (e.held || e.was || e.lost || h.hold >= 0 || (e.last === i && k.s.f - e.tf < 20)) return;
    if (e.last === i && !e.flying && k.s.f - e.tf < 40) return; // 足もとに置いたばかり
    const fly = e.flying;
    giveTon(k, e, i);
    k.fx(fly ? 'ton_catch' : 'ton_take', h.x + h.w / 2, h.y, i);
  },
});
registerEnt('noren', {
  make: (d) => ({ y: d.y + T - T * (d.h ?? 3), w: T * (d.w ?? 2), h: T * (d.h ?? 3), solid: 0, wet: 0 }),
  step(e, k) {
    if (e.wet > 0) e.wet--;
    const t = tonOf(k.s);
    if (!t || t.lost || !overlap(t, { x: e.x + 14, y: e.y, w: e.w - 28, h: e.h })) return;
    if (!t.out || t.out < (k.def(e).time ?? 240) - 40) {
      k.fx('ton_wet', t.x + 10, t.y + 13);
      e.wet = 60;
    }
    t.out = k.def(e).time ?? 240;
  },
});
registerEnt('kago', {
  make: (d, lv) => ({ ...mover.make!({ ...d, w: d.w ?? 3, mode: 'once' }, lv), pt: 1, go: 0 }),
  step(e, k) {
    const d = k.def(e);
    e.dx = e.dy = 0;
    const p = d.path[d.path.length - 1];
    const total = Math.abs(p[0]) * T;
    if (!e.go) {
      if (k.sig(d.from) > 0) {
        e.go = 1;
        k.fx('platform', e.x + e.w / 2, e.y);
      }
      return;
    }
    if (e.u >= total) return;
    e.u = approach(e.u, total, d.spd ?? 1.6);
    e.dx = e.bx + (Math.sign(p[0]) * e.u) - e.x;
    moveSolid(k.s, k.lv, e, e.dx, 0);
    if (e.u >= total) k.fx('see_bell', e.x + e.w / 2, e.y);
  },
  on: (e, k) => {
    const p = k.def(e).path;
    return e.u >= Math.abs(p[p.length - 1][0]) * T && ridersOf(e, k) > 0;
  },
});
registerEnt('medama', {
  make: (d) => ({ x: d.x + 4, y: d.y + T - 22, w: 24, h: 22, solid: 0, bx: d.x + 4, dir: d.dir ?? 1, stun: 0, pt: 1, vx: 0 }),
  step(e, k) {
    const d = k.def(e);
    e.vx = 0;
    if (e.stun > 0) {
      e.stun--;
      return;
    }
    const span = (d.len ?? 5) * T;
    e.vx = e.dir * (d.spd ?? 1.3);
    const nx = e.x + e.vx;
    // 閉まっている扉でも折り返す
    const box = { x: nx, y: e.y + 2, w: e.w, h: e.h - 6 };
    if (nx > e.bx + span || nx < e.bx || k.s.e.some((q) => q.solid === 1 && overlap(q, box))) e.dir = -e.dir;
    else e.x = nx;
  },
  touch(e, h, i, k) {
    if (e.stun > 0) return;
    if (h.vy * h.g > 0.5 && h.y + h.h < e.y + 16) {
      e.stun = k.def(e).stun ?? 120;
      h.vy = -(k.pads[i].held & 16 ? 9.5 : 6.5);
      h.on = 0;
      k.fx('medama_hit', e.x + e.w / 2, e.y, i);
    } else killUnseen(k, e, i, 'enemy');
  },
});
registerEnt('ga', {
  // 巣。蛾の本体(gaB)を放つ
  make: () => ({ w: T, h: T, solid: 0, tm: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (k.s.sec !== e.sec) return;
    const near = Math.abs(k.s.h[0].x - e.x) < T * 15 || Math.abs(k.s.h[1].x - e.x) < T * 15;
    if (!near) return;
    if (--e.tm > 0) return;
    e.tm = d.every ?? 240;
    if (k.s.e.filter((q) => q.t === 'gaB' && q.own === e.id && !q.gone).length >= (d.max ?? 2)) return;
    k.spawn('gaB', { x: e.x + 10, y: e.y + 20, w: 12, h: 10, own: e.id, hx: e.x + 10, hy: e.y + 20, see: d.see, spd: d.spd ?? 1.3, sec: e.sec, pt: 1, tm: 0, vx: 0, vy: 0, bye: 0 });
  },
});
registerEnt('gaB', {
  step(e, k) {
    e.tm++;
    if (e.bye > 0) {
      e.x += e.vx;
      e.y += e.vy;
      e.vy += 0.3;
      if (--e.bye === 0) e.gone = 1;
      return;
    }
    const t = tonOf(k.s);
    const go = !!t && !!t.lit && t.r > LIGHT_DUCK + 30 && len(t.x - e.x, t.y - e.y) < 16 * T;
    const tx = go ? t!.x + 4 : e.hx;
    const ty = go ? t!.y + 8 : e.hy;
    const l = len(tx - e.x, ty - e.y);
    if (l > 1) {
      // ふらふらしながら寄る(三角の揺れ。決定論)
      const q = e.tm % 48;
      const w = (q < 24 ? q - 12 : 36 - q) / 12;
      const sp = Math.min(e.spd, l);
      e.x += ((tx - e.x) / l) * sp;
      e.y += ((ty - e.y) / l) * sp + w * 0.6;
    } else if (!go && e.tm > 60) e.gone = 1;
    if (go && l < 14) {
      t!.out = 150;
      e.bye = 40;
      e.vx = 1.5;
      e.vy = -3;
      k.fx('ga_eat', t!.x + 10, t!.y + 13);
    }
  },
  touch(e, h, i, k) {
    if (e.bye || i === tonHolder(k)) return;
    e.bye = 40;
    e.vx = h.face * 4;
    e.vy = -4;
    k.fx('ga_hit', e.x + 6, e.y + 5, i);
  },
});
const tonHolder = (k: Ctx): number => (tonOf(k.s)?.held ?? 0) - 1;
registerEnt('oi', { make: (d, lv) => ENTS.chase.make!(d, lv), step: (e, k) => ENTS.chase.step!(e, k) });
registerEnt('oto', {
  make: (d) => ({ y: d.y - T * 2, w: T * 2, h: T * 3, solid: 0, tm: 0 }),
  step(e, k) {
    const { s } = k;
    if (!e.tm) {
      const t = tonOf(s);
      if (!t || t.lost || !overlap(t, e)) return;
      e.tm = 1;
      t.gone = 1;
      for (const h of s.h) if (h.hold === t.id) h.hold = -1;
      k.stop(8);
      k.fx('oto_on', e.x + e.w / 2, e.y + e.h / 2);
      return;
    }
    e.tm++;
    for (const h of s.h) {
      h.lock = 2;
      h.act = '';
    }
    // 見せ場の間は、もうやられない
    s.clearT = 1;
    if (e.tm >= 200) {
      s.over = 1;
      k.fx('goal', s.h[0].x, s.h[0].y);
    }
  },
});
