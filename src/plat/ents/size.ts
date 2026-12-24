// 4章 重さだけで使う部品。計算は、このファイルと size-kaze.ts size-foe.ts size-bane.ts size-boss.ts に分けてある。
// 押すキーの案内は、区画の opt.tip: ['f','u','sen','arm','pull','uke','tubo'](意味は look/size.ts の TIP)。投げる・受ける自動操作は levels/solve/ch04/grab.ts
// 絵は look/size-ents.ts size-foe.ts size-boss.ts、粒と音は look/size-fx.ts。体格と「つかむ」の決まりは rules/size.ts の先頭。
//
// ■ 引き継ぎ書: 部品の一覧( / のうしろは省略したときの値。長さはタイル、時間はフレーム、速さは px/f)
//   文字は、断りがなければ部品の左上のマスに置く。どれにも dx dy(タイル)でずらしが効く。
//   ch=つなぐ信号の名前。「出す」は信号を出す側、「受ける」は受けて動く側。
//
// 【床と仕掛け】
//   sz_ishi  重石の板。でか が乗っている間だけ信号を出す   w/2 ch once(1=出しっぱなし)     文字は、床のすぐ上のマス
//   sz_hibi  ひびの床。でか が乗ると割れる                 w/3 h/1 delay/18 keep(1=乗った分をためる)
//            delay が60より短いと、3タイル以上の高さから落ちた でか は、止まらずに突き抜ける
//            back=割れてから元に戻るまで(0=戻らない)。4-3 滝の棚は { t: 'sz_hibi', w: 6, delay: 420, keep: 1, back: 150 }
//   sz_tawara 俵の壁。でか だけが体で崩す  w/1 h/3      sz_iga いが栗。でか は平気  w/1
//   sz_suzu  鈴。通り抜けた人が鳴らす。h:0 丸い鈴(1マス) / h>0 天井から下がる緒   h/0 ch time/0(0=出しっぱなし) big
//   sz_hashi 信号で伸びる橋(上からだけ乗れる)   w/3 ch need/1 latch
//   sz_tsuke 漬物石 2×2。でか だけが押せる。落ちるとシーソーを打つ。落ちて back/150 で元の所へ戻る   sz_fuda 絵の札 kind/1(1でか 0なみ -1ちび 2どすん)
//   sz_bane  溜めバネ(幅2)。でか が30f乗ってから取られると、なみ のまま9.5飛ぶ。早いと5。big:1 なら12
//   sz_shiso 重さシーソー(幅6)。文字は左端、支点の高さの行。左が+1、右が−1。left:1 で逆。落ちてきた でか か石で ちび が12.5、なみ が落ちても4
//   sz_gon   天秤ゴンドラ。文字は後ろの皿の左端、つり合いの高さ。皿は幅3。1人ずつ乗ると出発   sep/10 to/58 spd/1.2 amp/4 ch(出発を出す)
//   sz_futa  鍋のふた。速さ8以上で下からぶつかると破れる   w/26 h/1 ch(出す)
//   sz_sen   投球線。この上に立つ でか が ちび を持って、下+B で玉にして転がす   w/3 dir/1   文字は床のすぐ上のマス
//   sz_gyoji 行司。文字は足元の中央。秤は自分で作る   lx/-5 rx/4(行司から秤の左端まで) cards: [[1,-1],[0,0]] times: [110,110] ch(出す)
//            秤の板は床の面に作られる。**秤の下の床は、必ず幅3の穴にしておく**(ふさがっていると、乗ったことにならない)
// 【風】(size-kaze.ts)
//   sz_kaze  w/6 h/6 mode/kyo dir/1 ch need/1 phase
//            kyo=強風(ちび だけ運ぶ。でか の後ろ4タイルは無風) toppu=突風(予告つき。なみ も下がる) fue=ふいごの風(ch を受けて吹く)
//            up=上昇気流(ちび が昇る。ch があれば、受けている間だけ) tako=凧の風(糸の長さは でか との距離で決まる)
//   sz_fuigo ふいご。でか が どすん すると time の間、信号を出す   w/3 time/45 ch
//   sz_fusha 風車。every のうち半分、通り道をふさぐ。当たると跳ね返す   h/6 every/90 phase
//   sz_kane  大鐘・銅鑼。ちび(玉でも)が当たると出しっぱなし。文字が中心   r/1.5 ch
// 【動く物・敵】(size-foe.ts。区画に着くまで動かない)
//   sz_kabu  とげ兜。でか は触れるだけで倒す   dir/-1 spd/0.6 turn/1(0=崖から落ちて進み続ける)
//   sz_tai   兜の隊の出口   n/5 gap/1.2 every/420 first/60 spd/1 dir/-1 life/2000
//   sz_oiwa  大岩。ふんばる でか で止まる。離すと wait だけ待って、また転がる   r/1.5 ch(受ける) dir/1 spd/3 wait/45   文字は足元の中央
//            ふんばれるのは300f。疲れて動けないのが60f。長く止めさせるなら wait:90(力尽きてもやり直せる)
//   sz_maruta 丸太の落ち口   w/2 every/150 spd/5 to(落ちる深さ) phase
//   sz_kine  横の杵。しまっている間だけ危ない   w/1 h/3 onT/80(開き) offT/70(しまり) phase
//   sz_yama  俵ねずみの山。玉で倒す   w/4 n/10 need/8 ch(出す)   文字は床のすぐ上のマス
// 【ボス】(size-boss.ts の先頭に、技と順番)
//   sz_ozeki ban/1(2=二番) w/26(土俵の幅) ch(破裂で出す) mage(1=具をまげに刺す)      文字は足元の中央
//   sz_ibuk  胃の中   w/16 h/9 spd/0.3 need/3 ch(大破裂で出す)      文字は部屋の左下のマス
//
// ■ 書き方の例(4-3 区画4 の1投目)
//   map: solid(`…
//   #.12s......k...~~~......y....d.G`, 3),
//   ents: { s: { t: 'sz_sen' }, k: { t: 'sz_kine', h: 3, dy: -2 }, y: { t: 'sz_yama', ch: 'pin4' }, d: { t: 'door', ch: 'pin4', h: 3, latch: true } }
//   levels/ch04/map.ts の solid(地図, n, up) は、下に n 行・上に up 行、土を足す(画面の端に空が見えないように)
//
// ■ 注意
//   ・**信号の名前はステージ全体で1つ。** 別の区画と同じ名前にすると、前の区画の仕掛けで戸が開いてしまう。
//     区画ごとの検査(--sec、--human、1人抜け)では見つからない。試験「4章の地図」が見張っている
//   ・のし棒(後ろから迫る)は基本の chase、おしるこ(下から上がる)は基本の rise、動く棚は platform、ノコは saw を使う
//   ・灯籠 C は1区画に1つだけ。次の区画の高さは shift で合わせる
//   ・風が吹くのは四角の中だけ。高く跳ぶと でか の陰(高さ4)から出て、飛ばされる
//   ・自動操作は levels/solve/ch04/lib.ts の Omo を使う。高さと列で書ける(be=体格をそろえる、go、hop、leap、climb、meet)。
//     列は中心で数えるので、穴に落ちたいときは縁から0.8以上内側を指す(縁に立ったまま動かなくなる)
//   ・でか がふんばり続けるときは、a.z.br[b.i] < 250 の間だけ B を押す(力尽きる前に離して、ふんばり直す)
//   ・ボス・玉・シーソーなど4-3から先の部品は、試験で動きを確かめただけ。間合いは、実際の地図で確かめること
import { approach } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { bodyX, bodyY, hit, overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { bigOn, isBig, isTiny, thudIn } from '../rules/size.ts';
import './size-kaze.ts';
import './size-foe.ts';
import './size-bane.ts';
import './size-boss.ts';

/** 床に埋まった板に、だれが乗っているか。big=でか の番号(-1 なら無し) low=でか でない人のビット */
export function standOn(e: Ent, k: Ctx): { big: -1 | 0 | 1; low: number } {
  let big: -1 | 0 | 1 = -1;
  let low = 0;
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    if (h.gone || !h.on || Math.abs(h.y + h.h - (e.y + e.h)) > 6 || h.x + h.w < e.x + 10 || h.x > e.x + e.w - 10) continue;
    if (h.size === 1) big = i;
    else low |= 1 << i;
  }
  return { big, low };
}

registerEnt('sz_ishi', {
  make: (d) => ({ x: d.x, y: d.y + T - 8, w: T * (d.w ?? 2), h: 8, solid: 0, down: 0, u: 0, low: 0, st: 0 }),
  step(e, k) {
    const { big, low } = standOn(e, k);
    if (big >= 0 && !e.down) {
      k.fx('sz_ishi_on', e.x + e.w / 2, e.y + e.h, big);
      e.st = 1;
    }
    if (big < 0 && e.down && !(k.def(e).once && e.st)) k.fx('sz_ishi_off', e.x + e.w / 2, e.y);
    e.down = big >= 0 ? 1 : 0;
    if (low && !e.low && big < 0) k.fx('sz_karui', e.x + e.w / 2, e.y - 20);
    e.low = low;
    e.u = approach(e.u, e.down || (k.def(e).once && e.st) ? 1 : low ? 0.2 : 0, 0.16);
  },
  on: (e, k) => !!(k.def(e).once ? e.st : e.down),
});

function crack(e: Ent, k: Ctx, fall: number): void {
  const back = k.def(e).back ?? 0;
  if (back) e.br = back;
  else e.gone = 1;
  e.solid = 0;
  k.fx('sz_ware', e.x + e.w / 2, e.y + 10, e.w, fall);
  if (fall) k.stop(3);
}
registerEnt('sz_hibi', {
  make: (d) => ({ w: T * (d.w ?? 3), h: T * (d.h ?? 1), solid: 1, tm: 0, u: 0, br: 0 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    if (e.br > 0) {
      // 割れたあと、しばらくすると掛け直される
      if (e.br > 1) e.br--;
      else if (!s.h.some((h) => overlap(h, e))) {
        e.br = e.tm = e.u = 0;
        e.solid = 1;
        k.fx('sz_put', e.x + e.w / 2, e.y, 0);
      }
      return;
    }
    const delay = d.delay ?? 18;
    if (delay < 60) for (const i of [0, 1] as const) {
      const h = s.h[i];
      // 3タイル以上落ちてきた でか は、止まらずに突き抜ける
      if (h.gone || h.size !== 1 || h.vy < 9.6 || h.x >= e.x + e.w - 2 || h.x + h.w <= e.x + 2) continue;
      const gap = e.y - (h.y + h.h);
      if (gap > -14 && gap < h.vy + 2) {
        crack(e, k, 1);
        return;
      }
    }
    const b = bigOn(s, e);
    if (b >= 0) {
      if (e.tm === 0) k.fx('sz_hibi', e.x + e.w / 2, e.y);
      e.tm++;
      if (e.tm >= delay) crack(e, k, 0);
    } else if (e.tm > 0 && !d.keep) e.tm--;
    e.u = e.tm / delay;
  },
});
registerEnt('sz_tawara', {
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 3), solid: 1, sh: 0 }),
  step(e, k) {
    if (e.sh > 0) e.sh--;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const side = h.x + h.w <= e.x + 1 ? 1 : h.x >= e.x + e.w - 1 ? -1 : 0;
      if (h.gone || !side || !overlap(h, { x: e.x - 3, y: e.y + 2, w: e.w + 6, h: e.h - 4 }) || k.pads[i].x !== side) continue;
      if (isBig(h)) {
        e.gone = 1;
        e.solid = 0;
        k.fx('sz_tawara_out', e.x + e.w / 2, e.y + e.h / 2, e.w, e.h);
        k.stop(3);
        return;
      }
      if (!e.sh) {
        e.sh = 30;
        k.fx('sz_karui', e.x + e.w / 2, e.y - 6);
      }
    }
  },
});
registerEnt('sz_iga', {
  make: (d) => ({ x: d.x + 3, y: d.y + T - 14, w: T * (d.w ?? 1) - 6, h: 14, solid: 0, cr: 0 }),
  touch(e, h, i, k) {
    if (!isBig(h)) k.kill(i, 'iga');
    else if (Math.abs(h.vx) > 0.4 && h.on && ++e.cr % 16 === 0) k.fx('sz_iga_pari', h.x + h.w / 2, h.y + h.h, i);
  },
});
registerEnt('sz_suzu', {
  make: (d) => {
    const L = d.h ?? 0;
    return L ? { x: d.x + T / 2 - 8, y: d.y, w: 16, h: T * L, solid: 0, tm: 0, st: 0, sw: 0 } : { x: d.x - 6, y: d.y - 6, w: T + 12, h: T + 12, solid: 0, tm: 0, st: 0, sw: 0 };
  },
  step(e) {
    if (e.tm > 0) e.tm--;
    if (e.sw > 0) e.sw--;
  },
  touch(e, h, i, k) {
    if (k.def(e).big ? !isBig(h) : !isTiny(h)) return;
    const t = k.def(e).time ?? 0;
    if (!e.sw) k.fx('sz_suzu', e.x + e.w / 2, e.y + (k.def(e).h ? h.y - e.y : e.h / 2), i, e.st && !t ? 1 : 0);
    e.sw = 40;
    e.st = 1;
    e.tm = t;
  },
  on: (e, k) => (k.def(e).time ? e.tm > 0 : !!e.st),
});
registerEnt('sz_hashi', {
  make: (d) => ({ x: d.x, y: d.y, w: T * (d.w ?? 3), h: 12, solid: 0, o: 0, off: 0, wn: 0, st: 0 }),
  step(e, k) {
    const d = k.def(e);
    let on = k.sig(d.ch) >= (d.need ?? 1);
    if (d.latch) {
      if (on) e.st = 1;
      on = !!e.st;
    }
    const L = T * (d.w ?? 3);
    if (on) {
      if (e.o === 0) k.fx('sz_hashi_on', e.x + L / 2, e.y);
      e.wn = 0;
      e.o = approach(e.o, 1, 1 / 18);
    } else if (e.o > 0) {
      // 消える前に40f点滅する
      if (++e.wn % 12 === 1) k.fx('tick', e.x + L / 2, e.y);
      if (e.wn >= 40) {
        e.o = 0;
        e.wn = 0;
        k.fx('sz_hashi_off', e.x + L / 2, e.y);
      }
    }
    e.solid = e.o >= 1 ? 2 : 0;
  },
});
registerEnt('sz_fuigo', {
  make: (d) => ({ x: d.x, y: d.y + T - 10, w: T * (d.w ?? 3), h: 10, solid: 0, tm: 0, low: 0, big: 0 }),
  step(e, k) {
    if (e.tm > 0) e.tm--;
    const q = standOn(e, k);
    if (q.low && !e.low) k.fx('sz_karui', e.x + e.w / 2, e.y - 20);
    e.low = q.low;
    e.big = q.big >= 0 ? 1 : 0;
    const i = thudIn(k.s, e);
    if (i >= 0) {
      e.tm = k.def(e).time ?? 45;
      k.fx('sz_fuigo', e.x + e.w / 2, e.y, i);
    }
  },
  on: (e) => e.tm > 0,
});
registerEnt('sz_fuda', { make: (d) => ({ w: T, h: T, solid: 0, kind: d.kind ?? 1 }) }); // 絵の札。kind=1 でか 0 なみ -1 ちび 2 どすん
registerEnt('sz_tsuke', {
  // 漬物石。でか だけが 0.8px/f で押せる
  make: (d) => ({ x: d.x + 1, y: d.y + 1, w: T * 2 - 2, h: T * 2 - 1, solid: 1, body: 1, push: 0, mass: 5 / 3, vx: 0, vy: 0, g: 1, on: 0, onId: -1, fy: 0, bx: d.x + 1, by: d.y + 1, hm: 0 }),
  step(e, k) {
    // 落としたあと、back フレームで元の所へ戻る(落とし損ねても、やり直せる)
    const home = { x: e.bx, y: e.by, w: e.w, h: e.h };
    if (e.y > e.by + T * 2) {
      if (++e.hm >= (k.def(e).back ?? 150) && !k.s.h.some((h) => !h.gone && overlap(h, home))) {
        k.fx('smoke', e.x + e.w / 2, e.y + e.h / 2);
        Object.assign(e, home, { vx: 0, vy: 0, on: 0, onId: -1, hm: 0, slam: 0 });
        k.fx('smoke', e.x + e.w / 2, e.y + e.h / 2);
      }
    } else e.hm = 0;
    // 押せるのは、横に でか が付いているときだけ
    let p = 0;
    for (const h of k.s.h) if (!h.gone && isBig(h) && overlap(h, { x: e.x - 4, y: e.y + 4, w: e.w + 8, h: e.h - 8 })) p = 0.4;
    e.push = p;
    const v0 = e.vy;
    const was = e.on;
    stepHeavy(e, k);
    if (e.on && !was && v0 > 3) {
      k.fx('sz_dosun', e.x + e.w / 2, e.y + e.h, 2, v0);
      e.slam = v0;
    } else e.slam = 0;
  },
});
function stepHeavy(e: Ent, k: Ctx): void {
  e.vy = Math.min(e.vy + 0.5, 12);
  if (e.vx) bodyX(k.s, k.lv, e as any, e.vx);
  bodyY(k.s, k.lv, e as any, e.vy);
  if (hit.kind) {
    e.on = hit.kind;
    e.onId = hit.kind === 2 && hit.ent ? hit.ent.id : -1;
    e.vy = 0;
  } else e.on = 0;
}
