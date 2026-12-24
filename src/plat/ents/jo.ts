// 序章「境内」の部品と、1章と共用のお手本。
//
// ■ 縁 jo … rules: { jo: true }。C で手が「ぺちっ」と鳴るだけ。tug(綱引き)の房を B でつかむのもこの縁が受け持つ(tug には必ず要る)
//
// ■ 部品の一覧(標準の部品 ents/base.ts に足したもの)。位置は、地図の文字のマス
//   taiko   太鼓。上に着地した瞬間から time(30)F だけ信号 ch。w(2)=幅。高さは18pxで、歩いては乗れない(跳んで乗る。もう一度鳴らすには跳び直す)
//           off=信号(出たら消える)
//           例: a: { t:'taiko', ch:1 }, b: { t:'taiko', ch:1 } + 扉 { t:'door', ch:1, need:2, latch:true }(せーので30F以内)
//   ana     落とし穴の底。w(3)=幅、deep(5)=深さ。文字は「地面と同じ高さにある、穴の口の左端のマス」(地面の1段目の行)。
//           底に1人いる間だけ信号 ch。2人とも落ちると「定員オーバー」で over(90)F 後に底が上がる(だれもいなくなると、また下がる)。
//           done=信号。出たら底が上がって、もう下がらない。max=定員(1)
//           例: A: { t:'ana', w:3, deep:5, ch:'open', done:'fin' }
//   tug     引っ張り合う注連縄。文字は2つの房の真ん中の床の上のマス。w(6)=房と房の間。房のそばで B を押し続けるとつかむ。
//           2人が外向きに合わせて need(90)F 引くと切れる。相方がつかんでいる房も、B で奪える。切れて quiet(60)F 後から信号 ch(ずっと)
//   peek    社の屋根の向こうから顔を出す巨大なムスビさま(絵だけ)。ch=出る信号 size(150)=大きさ up(5)=せり上がるタイル back=1 で顔を出したまま引っ込まない
//   yashiro 社(絵だけ)。文字は足元の中央。size(1)=大きさ v=0 拝殿 1 山門
//   demo    お手本。紙芝居の枠の中で、2体の人形が手本を繰り返す(絵だけ。文字の説明の代わり)。文字は枠の左上。w(6) h(4)=枠の大きさ
//           scene=場面の名前(下の SCENES) kind='kokeshi'(標準) 'usagi'  world=1 で枠なし・実物大(その場所の地形の上で演じる)
//   jizo    押せる石のお地蔵さん(1x1)。sai 押せる賽銭箱(w=1 h=2 が標準)。どちらも box と同じ動き・同じ項目
//   korori  追ってくる大おむすび。go=信号(出たら転がり出す) r(2) dir(1) spd(2.6。上限2.8) life(4000)。deep(14)タイル落ちたら信号 ch(一瞬なので、受ける側は latch)
//           壊れるブロック x は壊して進む。固い壁に当たると割れて消える
//   sonae   お供え物。鍵のように持つ・投げる。トゲや川に落ちると60F後に元の棚へ戻る。 saidan 祭壇。sonae が触れたら信号 ch(ずっと)
//   matsuri にぎやかし(絵だけ)。ch=出たら紙吹雪と鈴。1回だけ
//
// ■ demo の場面 SCENES(look/jo.ts に動きがある)
//   heads 頭に乗って跳ぶ / drum せーので太鼓 / link 片方が落ちるともう片方も / double 二段跳び / throw 投げ渡し / run 崩れる床 /
//   flip1 自分が跳ぶと次の色が出る。相方が跳ぶと落ちる / seno せーので跳べば消えない / clap 跳ぶ人と打つ人 / brace 消えてもこらえる / duo そろって着地 /
//   aite 待つ人も跳ぶと消えない / ana 底に1人いる間だけ扉が開く / ya 下の人が矢を跳ぶと上の人が落ちる / kero カエルを抱いて、渡って、壺へ
import { clamp } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import { moveSolid, overlap, touchTile } from '../phys.ts';
import { ENTS, registerEnt, registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { clapHands } from '../rules/flip.ts';
import { TL } from '../level.ts';
import { stepBody } from './base.ts';

const no = { w: T, h: T, solid: 0 as const };

// ── 太鼓 ──
registerEnt('taiko', {
  make: (d) => ({ x: d.x, y: d.y + T - 18, w: T * (d.w ?? 2), h: 18, solid: 2, tm: 0, o: [0, 0], n: 0 }),
  step(e, k) {
    const { off } = k.def(e);
    if (off !== undefined && k.sig(off)) {
      e.gone = 1;
      k.fx('break', e.x + e.w / 2, e.y + 8, 1, e.w);
      return;
    }
    if (e.tm > 0) e.tm--;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const on = !h.gone && h.on === 2 && h.onId === e.id ? 1 : 0;
      if (on && !e.o[i]) {
        e.tm = k.def(e).time ?? 30;
        e.n++;
        k.fx('taiko_hit', e.x + e.w / 2, e.y, i, e.n);
      }
      e.o[i] = on;
    }
  },
  on: (e) => e.tm > 0,
});

// ── 落とし穴 ──
registerEnt('ana', {
  make: (d) => ({ y: d.y + T * (d.deep ?? 5), w: T * (d.w ?? 3), h: T, solid: 1, by: d.y, n: 0, tm: 0, up: 0, u: 0 }),
  step(e, k) {
    const d = k.def(e);
    const deep = T * (d.deep ?? 5);
    e.n = 0;
    for (const h of k.s.h) if (!h.gone && h.x + h.w > e.x + 2 && h.x < e.x + e.w - 2 && h.y + h.h > e.by + 20 && h.y < e.y + e.h) e.n++;
    if (d.done !== undefined && k.sig(d.done)) {
      if (e.up < 2) k.fx('platform', e.x + e.w / 2, e.y);
      e.up = 2;
    }
    if (e.up === 0) {
      if (e.n > (d.max ?? 1)) {
        if (e.tm++ === 0) k.fx('ana_over', e.x + e.w / 2, e.by - 40);
        if (e.tm >= (d.over ?? 90)) {
          e.up = 1;
          e.tm = 0;
          k.fx('platform', e.x + e.w / 2, e.y);
        }
      } else e.tm = 0;
    } else if (e.up === 1) {
      const busy = k.s.h.some((h) => h.x + h.w > e.x - 4 && h.x < e.x + e.w + 4 && h.y + h.h > e.by - T * 3);
      if (e.u >= deep && !busy && ++e.tm > 20) {
        e.up = 0;
        e.tm = 0;
      }
    }
    const want = e.up ? deep : 0;
    const v = clamp(want - e.u, -3, 2);
    if (v) {
      e.u += v;
      moveSolid(k.s, k.lv, e, 0, -v);
    }
  },
  on: (e) => e.n > 0 && e.up === 0,
});

// ── 綱引き ──
/** 房 j(0=左 1=右)の世界座標。縄が切れるまで */
const TUG_MAX = 74;
const grabTug = (k: Ctx, i: 0 | 1): Ent | undefined => k.s.e.find((e) => e.t === 'tug' && !e.cut && (e.own[0] === i || e.own[1] === i));
registerEnt('tug', {
  make: (d) => {
    const w = T * (d.w ?? 6);
    return { x: d.x + T / 2 - w / 2, y: d.y - T * 3, w, h: T * 4, solid: 0, own: [-1, -1], sx: [0, 0], n: 0, cut: 0, tm: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    if (e.cut) {
      e.tm++;
      if (e.tm === (d.quiet ?? 60)) k.fx('tug_quiet', e.x + e.w / 2, e.y);
      return;
    }
    // 手を離した房は、するすると戻る
    for (const j of [0, 1]) if (e.own[j] < 0) e.sx[j] = Math.max(0, e.sx[j] - 5);
    const both = e.own[0] >= 0 && e.own[1] >= 0;
    const pull = [0, 1].map((j) => both && k.pads[e.own[j]].x === (j ? 1 : -1) && e.sx[j] > 20);
    if (pull[0] && pull[1]) {
      e.n++;
      if (e.n % 22 === 1) k.fx('tug_giri', e.x + e.w / 2, e.y + T * 2, e.n);
      if (e.n >= (d.need ?? 90)) {
        e.cut = 1;
        e.tm = 0;
        for (const j of [0, 1] as const) {
          const h = k.s.h[e.own[j] as 0 | 1];
          h.vx = (j ? 1 : -1) * 9;
          h.vy = -7;
          h.on = 0;
          h.coy = 0;
          h.jumped = 0;
          h.noAir = 46;
          h.act = 'fly';
          h.actT = 46;
          h.lock = 30;
        }
        k.fx('tug_cut', e.x + e.w / 2, e.y + T);
        k.stop(10);
      }
    } else if (e.n > 0 && k.s.f % 3 === 0) e.n--;
  },
  on: (e, k) => !!e.cut && e.tm >= (k.def(e).quiet ?? 60),
});
/** 房 j の今の位置(手の高さ) */
export const tasselAt = (e: Ent, j: number): [number, number] => [e.x + (j ? e.w + e.sx[1] : -e.sx[0]), e.y + e.h - 20];

function tugControl(i: 0 | 1, h: Hero, held: number, pressed: number, k: Ctx): boolean {
  const cur = grabTug(k, i);
  const drop = (e: Ent) => {
    const j = e.own[0] === i ? 0 : 1;
    e.own[j] = -1;
    k.fx('letgo', h.x + h.w / 2, h.y + 14, i);
  };
  if (cur) {
    if (!(held & BTN.B) || !h.on || h.lock) {
      drop(cur);
      return !!(held & BTN.B) && h.on !== 0;
    }
    return true;
  }
  if (!h.on || h.hold >= 0 || !(held & BTN.B)) return false;
  for (const e of k.s.e) {
    if (e.t !== 'tug' || e.cut) continue;
    for (const j of [0, 1]) {
      const [tx, ty] = tasselAt(e, j);
      const cx = h.x + h.w / 2;
      if (Math.abs(cx - tx) > 34 || Math.abs(h.y + h.h / 2 - ty) > 40) continue;
      // 相方の房は、押した瞬間だけ奪える
      if (e.own[j] >= 0 && !(pressed & BTN.B)) continue;
      const steal = e.own[j] >= 0;
      e.own[j] = i;
      if (h.grab === 2) h.grab = 0;
      k.fx(steal ? 'tug_steal' : 'grab', tx, ty, i);
      return true;
    }
  }
  return false;
}
registerRule('jo', {
  control(i, h, p, k) {
    clapHands(i, h, p, k, false);
    return tugControl(i, h, p.held, p.pressed, k);
  },
  force(k) {
    // 房を持っている人は、縄の伸びる所までしか行けない
    for (const i of [0, 1] as const) {
      const e = grabTug(k, i);
      if (!e) continue;
      const h = k.s.h[i];
      const j = e.own[0] === i ? 0 : 1;
      const dir = j ? 1 : -1;
      const out = (h.x + h.w / 2 - (e.x + (j ? e.w : 0))) * dir;
      const v = h.vx * dir;
      if (v > 0) h.vx *= clamp((TUG_MAX - out) / 30, 0, 0.5);
      if (out < 0 && v < 0) h.vx *= 0.4;
      h.slip = 1;
      h.face = -dir as 1 | -1;
    }
  },
  post(k) {
    for (const i of [0, 1] as const) {
      const e = grabTug(k, i);
      if (!e) continue;
      const h = k.s.h[i];
      const j = e.own[0] === i ? 0 : 1;
      const dir = j ? 1 : -1;
      const out = (h.x + h.w / 2 - (e.x + (j ? e.w : 0))) * dir;
      e.sx[j] = Math.max(0, out);
      if (out < -40 || out > TUG_MAX + 40) e.own[j] = -1;
    }
  },
});

// ── 絵だけの物 ──
registerEnt('peek', {
  make: (d) => ({ ...no, wide: 1, x: d.x, y: d.y, tm: 0 }),
  step(e, k) {
    if (e.tm || k.sig(k.def(e).ch)) {
      e.tm++;
      if (e.tm === 1) k.fx('peek', e.x, e.y);
      if (e.tm === 70) k.fx('voice_musubi', e.x, e.y);
    }
  },
});
registerEnt('yashiro', { make: (d) => ({ ...no, wide: 1, x: d.x, y: d.y }) });
registerEnt('demo', {
  make: (d) => ({ w: T * (d.w ?? 6), h: T * (d.h ?? 4), solid: 0, tm: d.phase ?? 0 }),
  step(e) {
    e.tm++;
  },
});
registerEnt('matsuri', {
  make: (d) => ({ ...no, w: T * (d.w ?? 1), st: 0 }),
  step(e, k) {
    if (!e.st && k.sig(k.def(e).ch) >= (k.def(e).need ?? 1)) {
      e.st = 1;
      k.fx('matsuri', e.x + e.w / 2, e.y);
    }
  },
});

// ── 押せる物・転がる物(動きは基本の部品と同じ) ──
registerEnt('jizo', ENTS.box);
registerEnt('sai', { ...ENTS.box, make: (d, lv) => ENTS.box.make!({ w: 1, h: 2, ...d }, lv) });
registerEnt('korori', {
  make: (d, lv) => ({ ...ENTS.boulder.make!({ r: 2, life: 4000, ...d }, lv), go: 0, fell: 0, y1: d.y, deep: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (!e.go) {
      if (d.go !== undefined && !k.sig(d.go)) return;
      e.go = 1;
      k.fx('korori_go', e.x + e.r, e.y + e.r);
    }
    e.vx = Math.min(e.vx, d.spd ?? 2.6);
    ENTS.boulder.step!(e, { ...k, def: () => ({ ...d, spd: e.vy > 2 ? 0 : d.spd ?? 2.6 }) });
    if (e.vy > 2) e.vx *= 0.92; // 穴ではまっすぐ落ちる
    if (e.gone) return;
    if (e.vy > 5 && !e.fell) {
      e.fell = 1;
      e.y1 = e.y;
      k.fx('korori_fall', e.x + e.r, e.y + e.r);
    } else if (e.vy === 0) e.fell = 0;
    if (e.fell && e.y > e.y1 + (d.deep ?? 14) * T) e.deep = 1;
    if (k.s.f % 16 === 0 && e.vy < 2) k.fx('korori', e.x + e.r, e.y + e.r * 2, Math.abs(e.vx));
  },
  on: (e) => !!e.deep,
});

// ── お供え物 ──
registerEnt('sonae', {
  make: (d) => ({ x: d.x + 4, y: d.y + 6, w: 24, h: 24, solid: 0, body: 1, carry: 1, held: 0, mass: 0.2, vx: 0, vy: 0, g: 1, on: 0, onId: -1, bx: d.x + 4, by: d.y + 6, jumpMul: 1, bad: 0, set: 0 }),
  step(e, k) {
    if (e.set) return;
    if (!e.held) {
      stepBody(e, k, 0.3, 0.3);
      if (e.on) e.flying = 0;
      const wet = e.y > k.lv.H * T + 20 || touchTile(k.lv, e, (c) => c === TL.LIQUID || c === TL.SPIKE_U);
      if (wet && !e.bad) {
        e.bad = 60;
        e.carry = 0;
        k.fx('sonae_ochi', e.x + 12, e.y);
      }
      if (e.bad > 0 && --e.bad === 0) {
        e.x = e.bx;
        e.y = e.by;
        e.vx = e.vy = 0;
        e.carry = 1;
        k.fx('smoke', e.x + 12, e.y + 12);
      }
    }
  },
});
registerEnt('saidan', {
  make: (d) => ({ x: d.x, y: d.y, w: T, h: T, solid: 0, st: 0 }),
  step(e, k) {
    if (e.st) return;
    const q = k.s.e.find((a) => a.t === 'sonae' && !a.set && !a.bad && overlap(a, { x: e.x - 12, y: e.y - 20, w: e.w + 24, h: e.h + 20 }));
    if (!q) return;
    if (q.held) k.s.h[(q.held - 1) as 0 | 1].hold = -1;
    q.held = 0;
    q.carry = 0;
    q.set = 1;
    q.x = e.x + T / 2 - 12;
    q.y = e.y - 18;
    e.st = 1;
    k.fx('sonae_ok', e.x + T / 2, e.y);
  },
  on: (e) => !!e.st,
});
