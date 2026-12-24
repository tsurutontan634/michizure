// 8章「穴の縁」の部品と、ステージを作る人への引き継ぎ書。
// 縁の力そのものは rules/portal.ts(先頭のコメントに、操作と白い面の決まりがある)。
//
// ═══ 地図の決まり ═══
//   P         だれでも穴を開けられる白い面(地形)。口は2タイル。2タイルちょうどの長さなら、必ず真ん中に開く(枠)
//   #         ふつうの壁と床(弾は止まり、穴は開かない)      =  板。人は乗れる。弾は通り抜ける
//   ~         墨の川(触れるとやられる)。theme:'ana' なら墨の絵になる
//   ・落下の上限は18。穴に入る高さと上がる高さ: 4→5  6→7.5  8→10  9以上→10.7 タイル
//   ・壁から18で飛び出したときの下がり方: 14先で1.2、18先で2.1、22先で3.7 タイル
//   ・跳んで滑空すると、落差4で7.5、8で10.3、12で約13タイル飛べる。穴を使わせたい谷は、これより2以上広く
//   ・頭に乗って跳ぶと約6タイル上がれる。2人とも上がれる段差を作らない
//   ・横の壁の穴に歩いて入れるのは、口の下端が床とそろっているとき(床の1つ上の行から2行ぶんの P)
//
// ═══ 部品の一覧(どれも dx dy pats pos see only が使える) ═══
// 白い面・床
//   po_shoji   白い障子。w h who(0/1 名札つき=その人の穴だけ) white(白い面。省略 'UDLR') near(この距離までは名札の色を隠す。絵だけ) ch need inv(信号がある間だけ白い)
//              例 a: { t:'po_shoji', w:1, h:6, who:0 }
//   po_koshi   格子。人は乗れる・通れない、弾は通る。w h ch need inv(信号が出たら引っこむ。inv は逆で、出たら現れる) latch
//   po_kami    薄い障子の床(厚さ半タイル)。乗っている合計が delay(30)フレームで破れ、back(240)で張り替わる(0で戻らない)。
//              穴が開いている間は破れない。w(2以上) white(省略 'U') sum:false で、降りると数え直し(続けて渡らせる床に。跳び直せば長居できる)
//              up:6 を付けると、下から 6 以上の速さで当たった人が突き破る(8-4⑤の屋根。白い面にしないなら white:'')
//   po_donden  どんでん返しの床。w h(1) on(120) off(60) at(ずらすフレーム)。木の面の間は穴が開かず、開いていた穴も消える
//   mover      基本の動く床に white:'U' を付けると、白い動く床(穴は床と一緒に動く)。例 { t:'mover', w:3, white:'U', path:[[10,0]], spd:2, wait:0 }
// 仕掛け
//   po_fusuma  ふすま。h。横に9以上の速さで当たると、人の形に破れる(1枚ごとに0.6遅くなり、弾丸が4フレームのびる)。遅いとただの壁。弾は止める
//   po_suzu    鈴。触れると信号 ch。time(鳴っているフレーム。0=鳴りっぱなし) who sway(左右の揺れ。タイル) per(120) at
//   po_zabu    座布団(立ち位置の目印。当たりなし)。who dir(撃つ向きの矢印 'U' 'UR' 'DL' など。省略で無し) after:1(相方が天井に穴を開けるまで、撃つキーを出さない)
//   po_tsuki   大きな満月(絵だけ。文字の位置が中心。r=半径タイル)。前にいる2人の影が映る
//   po_sumi    せり上がる墨。横いっぱい。to delay spd catchup back ch need keep spds(rise と同じ)。届いた白い面は黒くなり、穴が消える
//              同じ区画で6回やられると0.8倍の速さになる
// 墨玉(ents/portal-ink.ts)
//   po_tama    墨玉(大砲が作る)。x y は中心。穴に入ると同じ速さで出る。壁や床に当たると、半径1.5タイルを180フレーム黒くする
//   po_taiho   大砲。mode で動きが変わる。共通: spd(5) warn(60) go need(この信号が出てから動く) stop(この信号で止まる) ch(倒したら出す信号)
//      'fix'   ink(壁に当たった墨が残るフレーム) every(150) at dir('L' 'R' 'U' 'D')。口は文字の位置。同じ間隔で撃つだけ
//      'rows'  rows:[dy…](口の高さ。文字からのタイル) pairs:[[口の段, 的の段],…] need_n(4)。撃つ前に口と的が光る。当たると次の組へ
//      'rally' rows pairs(前の回と1つ重なる組と、両方変わる組を交互に) spds:[5,5.8,…]。返ってきた玉を打ち返す(大筒ドン)。最後まで返すと破裂
//      'track' w(レールの長さ。文字の位置から右へ)。2人を交互に狙って真上へついてくる。chase(120) hold(30) spd(6) need_n(4)
//              的は po_mato の row(段)。rows と track は、返した回数が need_n になると破裂して信号 ch。rally は最後の速さを返すと破裂して信号 ch
//   po_mato    的・銅鑼。row(段の番号) grp(大砲の grp と合わせる。省略 0) side('L'=左を向く 'R')。光っている間だけ有効。ch を付けると、光っていなくても当たれば信号(鳴りっぱなし)
//   po_daruma  だるま(直径1.75)。押せる(1人0.5、2人1.6)。穴も通る。墨玉を1回受けると割れ、60フレーム後に元の所へ
//              bye:'信号' を付けると、その信号が出て少しあとに、役目を終えて消える
//   po_kago    具の入ったかご。ch の信号で床まで落ちて開く。具の文字(gu)は同じ区画のどこかに1つ
//   po_tako    凧。w(3) h(2) amp(上下のタイル) per(180) at who(その人が当たると落ちる。省略=300フレーム以内に2人とも) ch(落ちたら信号) from(同じ ch の凧が、この枚数落ちてから揚がる)
// ボス(ents/portal-boss.ts。技の表と使い方はそのファイルの先頭)
//   po_biri    化け猫ビリの司令塔(体力の表示つき)。mode: 'hand' 'both' 'head' 'liquid'。前足・しっぽ・頭の影は全部この1つが持つ
//   po_kane    鐘(mode:'head' の的)     po_oni  障子を破って追いかけてくる猫の顔(8-5①)     po_nyan  液体になった猫(mode:'liquid' が作る)
//
// ═══ 組み合わせで作る物(新しい部品は要らない) ═══
//   弾だけ通る窓 = po_koshi   大きな踏み板に2人で180フレーム = 基本の button(2人分の重さ)+logic の op:'delay'   天井の穴だけの部屋 = 天井の行に P
//   かごの中の具(8-3の鮭) = gu を po_koshi { w:1, h:1, ch } で囲み、同じ段の po_mato に ch を付ける   ふすま十枚 = 1.5おき(半タイルは dx:0.5)
//   鉄の雨戸 = 基本の door(猫が跳ね返る)   1人が残されたとき用に、先の床にも P を1か所(2タイル以上)置くと、相方が呼び戻せる
//   戸の真下で ↓+C を撃たせない(しゃがんだ頭の上で戸が止まる。はって出られるが格好が悪い)
//   前の区画の穴は、次の区画へ行っても残る。区画の境の白い面どうしが見通せると、穴で戻れてしまうので注意
//
// ═══ 書き方の例 ═══
//   sections: [{ cam:'fix', map: `…`, ents: { a: { t:'po_shoji', w:1, h:7, who:0 }, k: { t:'po_koshi', w:2, h:9 } } }]
//   ・縦に長い部品は、いちばん上の左の文字に置く(ほかのます目は . のまま)
//   ・固い部品の下や横に出口の口が隠れないようにする(埋まっていると通れず、ふさがった穴と同じになる)
//   ・部屋は1画面に固定(cam:'fix')。落ちる人と拾う人が、いつも両方見えていること
//   ・賞の統計: pechi(空振り) yukanuki(立っている相方の足元を抜いた) kuguri(通った回数) onjin(落ちてくる相方を受け止めた)
import { approach, dsin, TAU } from '../../core/dmath.ts';
import { EPS, T } from '../consts.ts';
import { overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { portalOf } from '../rules/portal.ts';
import { ridersOf } from './base.ts';
import './portal-ink.ts';
import './portal-boss.ts';

/** 部品 e に穴が開いているか */
const holed = (e: Ent, k: Ctx): boolean => !!portalOf(k.s)?.h.some((h) => h && h.ent === e.id);
/** 主役のどちらかが重なっているか */
const inside = (e: { x: number; y: number; w: number; h: number }, k: Ctx): boolean => k.s.h.some((h) => !h.gone && overlap(h, e, EPS));
/** 信号で開くもの。true なら引っこんだ状態 */
const opened = (e: Ent, k: Ctx): boolean => {
  const d = k.def(e);
  if (d.ch === undefined) return false;
  const on = k.sig(d.ch) >= (d.need ?? 1) !== !!d.inv;
  if (on && d.latch) e.st = 1;
  return on || (!!d.latch && !!e.st);
};

registerEnt('po_shoji', {
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 1), solid: 1, white: d.ch === undefined || d.inv ? d.white ?? 'UDLR' : '' }),
  step(e, k) {
    const d = k.def(e);
    if (d.ch !== undefined) e.white = k.sig(d.ch) >= (d.need ?? 1) !== !!d.inv ? d.white ?? 'UDLR' : '';
  },
});
registerEnt('po_koshi', {
  // thin=1 は「弾が通る」の印(rules/portal.ts の cast が見る)
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 1), solid: 1, thin: 1, st: 0, o: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (d.ch === undefined) return;
    const go = opened(e, k);
    if (go && e.solid) {
      e.solid = 0;
      k.fx('door_open', e.x + e.w / 2, e.y + e.h / 2);
    } else if (!go && !e.solid && !inside(e, k)) {
      e.solid = 1;
      k.fx('door_close', e.x + e.w / 2, e.y + e.h / 2);
    }
    e.o = approach(e.o, e.solid ? 0 : 1, 0.1);
  },
});
registerEnt('po_kami', {
  // tm=乗っていたフレームの合計 bt=破れてから st=0:張ってある 1:破れている
  make: (d) => ({ w: T * (d.w ?? 2), h: T / 2, solid: 1, white: d.white ?? 'U', st: 0, tm: 0, bt: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.st === 0) {
      if (d.up && k.s.h.some((h) => !h.gone && h.vy <= -d.up && h.x + h.w > e.x && h.x < e.x + e.w && h.y >= e.y + e.h - 1 && h.y + h.vy * 1.5 <= e.y + e.h)) {
        e.st = 1;
        e.solid = 0;
        e.bt = 0;
        k.fx('po_yabure', e.x + e.w / 2, e.y + 6, e.w);
        k.fx('po_tsukiyo', e.x + e.w / 2, e.y);
        k.stop(8);
        return;
      }
      const n = ridersOf(e, k);
      if (n > 0 && !holed(e, k)) {
        if (e.tm % 12 === 0) k.fx('po_miri', e.x + e.w / 2, e.y, e.tm / (d.delay ?? 30));
        if (++e.tm >= (d.delay ?? 30)) {
          e.st = 1;
          e.solid = 0;
          e.bt = 0;
          k.fx('po_yabure', e.x + e.w / 2, e.y + 6, e.w);
        }
      } else if (n === 0 && d.sum === false) e.tm = 0;
      return;
    }
    e.bt++;
    if (d.back === 0 || e.bt < (d.back ?? 240)) return;
    if (inside(e, k)) return;
    e.st = 0;
    e.tm = 0;
    e.solid = 1;
    k.fx('po_haru', e.x + e.w / 2, e.y, e.w);
  },
});
registerEnt('po_donden', {
  // u=1周の中の位置。白(on) → 木(off)。裏返る前の20フレームは震える
  make: (d) => ({ w: T * (d.w ?? 5), h: T * (d.h ?? 1), solid: 1, u: (d.at ?? 0) % ((d.on ?? 120) + (d.off ?? 60)), white: 'U' }),
  step(e, k) {
    const d = k.def(e);
    const on = d.on ?? 120;
    e.u = (e.u + 1) % (on + (d.off ?? 60));
    const w = e.u < on ? 'U' : '';
    if (w !== e.white) {
      e.white = w;
      k.fx('po_kuru', e.x + e.w / 2, e.y, w ? 1 : 0);
    }
  },
});
registerEnt('po_fusuma', {
  // st=1 で破れている。by=破った人(0 1、猫は2) hy=穴の中心の高さ(上から) dir=抜けた向き at=破れてからのフレーム
  make: (d) => ({ x: d.x + T / 2 - 4, w: 8, h: T * (d.h ?? 3), solid: 1, st: 0, by: 0, hy: 0, dir: 1, at: 0 }),
  step(e, k) {
    if (e.st) {
      e.at++;
      return;
    }
    const o = portalOf(k.s);
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone || Math.abs(h.vx) < 9) continue;
      const r = { x: h.x + Math.min(0, h.vx) - 2, y: h.y, w: h.w + Math.abs(h.vx) + 4, h: h.h };
      if (!overlap(r, e)) continue;
      yaburu(e, i, h.y + h.h / 2 - e.y, h.vx > 0 ? 1 : -1, k);
      h.vx -= 0.6 * (h.vx > 0 ? 1 : -1);
      if (o && o.bul[i] > 0) o.bul[i] += 4;
    }
  },
});
/** ふすまを破る。by=0 1 人 / 2 猫 */
export function yaburu(e: Ent, by: number, hy: number, dir: 1 | -1, k: Ctx): void {
  const o = portalOf(k.s);
  e.st = 1;
  e.solid = 0;
  e.by = by;
  e.hy = hy;
  e.dir = dir;
  // 続けて抜くと、音がだんだん高くなる
  const n = o ? ((o as any).nuki = (k.s.t - ((o as any).nukiT ?? -99) < 30 ? (o as any).nuki ?? 0 : 0) + 1) : 1;
  if (o) (o as any).nukiT = k.s.t;
  k.fx('po_nuku', e.x + 4, e.y + hy, dir, n);
  if (n === 10) k.stop(8);
}
registerEnt('po_suzu', {
  // tm=鳴っている残り(time:0 なら 1 のまま) cd=続けて鳴らない残り ph=揺れの位相
  make: (d) => ({ x: d.x, y: d.y, w: T, h: T, solid: 0, bx: d.x, tm: 0, cd: 0, n: 0, ph: d.at ?? 0, hit: 99 }),
  step(e, k) {
    const d = k.def(e);
    e.ph++;
    if (d.sway) e.x = e.bx + dsin((e.ph / (d.per ?? 120)) * TAU) * d.sway * T;
    if (e.tm > 0 && d.time !== 0) e.tm--;
    if (e.cd > 0) e.cd--;
    if (e.hit < 99) e.hit++;
  },
  touch(e, h, i, k) {
    const d = k.def(e);
    if (e.cd > 0 || (d.who !== undefined && d.who !== i) || (d.time === 0 && e.tm)) return;
    e.tm = d.time === 0 ? 1 : d.time ?? 60;
    e.cd = 12;
    e.hit = 0;
    e.n++;
    k.fx('po_rin', e.x + T / 2, e.y + T / 2, i, e.n);
  },
  on: (e) => e.tm > 0,
});
registerEnt('po_tsuki', { make: () => ({ w: T, h: T, solid: 0, wide: 1, tall: 1 }) });
registerEnt('po_zabu', { make: () => ({ w: T, h: T, solid: 0 }) });
registerEnt('po_sumi', {
  make: (d) => ({ x: 0, y: d.y, w: 1, h: 1, solid: 0, by: d.y, go: 0, wide: 1, tm: 0, at: -1 }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    const o = portalOf(s);
    if (o && s.sec === e.sec) o.sea = e.y;
    if (!e.go) {
      if (d.ch !== undefined ? k.sig(d.ch) >= (d.need ?? 1) : s.sec >= e.sec) {
        e.go = 1;
        k.fx('po_agaru', s.h[0].x, e.y);
      }
      return;
    }
    e.tm++;
    if (d.keep && e.at !== s.sec) {
      const y = k.lv.secs[s.sec].spawn[0].y + d.keep * T;
      e.y = e.y < y ? Math.min(y, e.y + 9) : y;
      if (e.y === y) e.at = s.sec;
      return;
    }
    if (e.tm >= (d.delay ?? 40)) {
      const low = Math.max(s.h[0].y + s.h[0].h, s.h[1].y + s.h[1].h);
      const far = e.y - low > (d.back ?? 10) * T;
      const v = (d.spds ? d.spds[s.sec] ?? 0 : d.spd ?? 0.35) * (far ? d.catchup ?? 1 : 1) * (s.fails >= 6 ? 0.8 : 1);
      e.y = Math.max(e.by - (d.to ?? 60) * T, e.y - v);
    }
    for (const i of [0, 1] as const) if (!s.h[i].gone && s.h[i].y + s.h[i].h > e.y + 8) k.kill(i, 'lava');
  },
});
