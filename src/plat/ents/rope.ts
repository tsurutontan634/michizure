// 2章 縄だけで使う部品の一覧(引き継ぎ)。縄の力そのものは rules/rope.ts の先頭を読むこと
//
// 分け方: この rope.ts=輪・札・ひび床・鐘・お手本 / rope-ride.ts=狛犬・藁束・かご・大注連縄 / rope-foe.ts=猪・カラス・屋台
//         rope-gear.ts=大根・石灯籠・提灯・火鉢・大縄・俵・縄玉・しずく / rope-boss.ts=弁慶。絵は look/ の同じ名前、音と粒は look/rope-fx.ts
// 書き方: 地図に文字を1つ置き、その区画の ents に { 文字: { t:'部品名', 項目… } }。長さはタイル、時間はフレーム、( )の中が既定値
//         ch=出す信号(どの部品も同じ)。★の部品だけ go=始める合図が使える(need(1) 個そろうと始まる。省くと区画に入ったとき)
//
// ■ つかむ・乗る
//  ring   つり輪。輪の中心=文字のマスの上の辺の中央。輪を(12.5, 高4)に置くなら、列12・高3 のマスに書く
//         R: { t: 'ring' }
//  fuda   つかみ札。縦穴の側のマスに置き、side('L')=壁のある側。h(1)=縦の長さ。となりの壁は必ず `#`。つかむと信号
//         f: { t: 'fuda', ch: 1, side: 'L', h: 2 }   扉の側は { t: 'door', ch: 1, h: 3 }
//  nkago  滑車のかご(3章の kago とは別物)。文字=滑車。取っ手は左右1.5・下1.6。len(32) spd(1.2)。2人とも取っ手でBを押すと出発、↓の側が下がる(±1.35、35f)
//         体が地形に当たるとやられる(ふさぐ板は、ふつうの `#` `X` で書く)。着くと信号
//  onawa  大注連縄。文字=つり元。r(6) win(20) boost(1.3) cap(15) lift(4)。先の房でBを押してつかまり、2人で左右。win f以内にそろって離すと飛び、信号
//  koma   狛犬の散歩。len(50) stop(len)=止まる所 end:'wall'(止まらないとやられる)|'fling'(前へ投げ出される) spd(4.5) spd2(0)=最後の加速 over(0) v(0)=1なら吽
//         K: { t: 'koma', ch: 2, len: 60, stop: 60, end: 'wall' }   段・丸太は高さ1〜3、穴は幅4まで。2人が後ろの地面に来ると動く
//  wara   藁束の壁。w(2) h(5) time(80)。刺さって、time f 後にほどける
//
// ■ 縄を当てる・掛ける
//  tyochin 縄が触れると time(90)f ともり、その間だけ信号。h(1.5)
//  hibachi 火鉢。w(1.5) h(1)。縄が合計 limit(45)f 触れると焼き切れる(焦げは全部の火鉢で共通。離すと半分の速さで冷める)。体が触れてもやられる
//  daikon 大根。文字=縄を掛けるこぶ。n(3)段 win(24) rise(0.15) fly(8)=飛ぶ先 fall(1)=落ちる深さ。落ちると信号(門の door を開ける)。すり抜け台はこぶの上2まで
//  kobu   こぶ付き石灯籠。文字=立つマス。kh(1.5)=こぶの高さ win(24)。U字に掛けて2人で引くと倒れて信号。支える人は2.0〜2.5離れる
//  ohnawa 大縄。文字=左の支柱の足元。w(10)=支柱の間 n(5) per([84,84,72,72,60])=1回転のf。2人が中にいる間だけ数え、n回で信号。引っかかると0から
//  tsukami つかみ木(絵だけ)。つかませたい `#` のとなりの空きマスに置く。side('R')=壁のある側
//  hibi   ひび床。w(3) v(5.5)=割れる速さ。割れると信号。文字=左端のマス(上の面が床の高さ)
//  kane   大鐘。文字=左上のマス。w(2) h(5) min(5)=効く速さ hp(20)=速さの合計 big(0)。割れると信号
//  tawara 俵。B長押しで抱える(宙づりでも)。ノコ・火鉢・奈落で壊れ、50f後に元の所へ。 ukeguchi 受け口。w(2) h(2) n(1)。入ると信号
//  shizuku しずく。every(120) phase(0) len(14) numb(20)。壁・輪の人の手が離れる
//
// ■ 敵(★ delay(30)f 後に予告。片づくと信号)
//  inoshishi kind('boar'|'uri'|'big') dir(-1) spd(5|3.6|2.8) tell(90|40|60) len(40) again(1)=逃しても戻る hp(3)=大猪の転ぶ回数 stay(40)=屋台で止まるf down(70)=転んでいるf(大猪に again:1 で、追い越しても後ろから来直す)
//         幅2までの穴はまたぐ(大猪は3)。床の高さに「2人とも固定して」張った縄で転ぶ。6〜10タイル先で張り続けると気づいて跳び越す(ゆるめれば忘れる)
//         片方しか踏んばっていないと、その人が持っていかれる。穴は幅2・深さ1、角どうし4 (rows の床に '..####..')。うり坊は転ばせず通すと ok
//  karasu dir(-1) spd(4) tell(90) len(40) again(1)。張った縄(向きは問わない)に当たると落ちる
//  domino 屋台。w(3) h(3) row(0)=1なら、大猪の最後の1回で並び全体を引いて映す。猪か、となりの屋台で倒れる。倒れると信号。★go で倒す(dir の向き)こともできる。すきま2.5までなら連鎖
//  nawadama 縄玉。r(2) spd(3) delay(60) path([[dx, dy, 待ち], …])。最初の位置からのタイル数。地形はすり抜け、「待ち」の点で体当たりしてから破る。最後の点に着くと信号。★
//
//  bk_hashira 橋の端の柱(rope-boss.ts)。h(7)。弁慶が近くの壁へ突っこむと折れて、上の具が落ちてくる。bk_hara(倒れた腹)は⑤で自動で出る
//  sorakaze 空の風。項目は基本の fan と同じ(吹き出し口が無く、雲の帯として見える。凧の通り道に使う)
//  tsuki  月(絵と音だけ。rope-yu.ts)。飛んでいる人がかすめると鳴る
//  kushami 井戸のくしゃみ(rope-kushami.ts)。文字=縦穴の左下の空きマス。水が追ってきて、踊り場(ledge)に2人そろうと、口(up)の上まで打ち上げる
//
// ■ ボス
//  benkei dan(2〜5) hp(7)=この区画の始めの体力 n(2、⑤は1)=減らす数 half(14.5)=橋の半分の長さ。区画ごとに1体。文字=立つマス。終わると信号
//         足や頭の場所は partsOf(e)。脛・肩・まげのこぶは bk_kobu(動く杭)、膝と肩の足場は bk_dai(上からだけ乗れる)を自分で作る
//
// ■ 注意
//  ・猪を全部片づけたら開く扉: 猪それぞれに ch: 3、扉に { t: 'door', ch: 3, need: 猪の数, h: 3 }
//  ・縄を2人で引く部品は、片方だけだと傾くだけ。受け付けの幅は 24f より縮めない
//  ・お手本の絵 tehon は act: wait pull edge ring toss frog kite swing reel。文字=足元のマス。幅4・高さ4の空きが要る
//  ・井戸の水=基本の rise、風=fan、ノコ=saw、格子=すり抜け床 `=` と door で足りる
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import { registerEnt } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { heroX, overlap } from '../phys.ts';
import { ropeOf } from '../rules/rope.ts';
import './rope-ride.ts';
import './rope-foe.ts';
import './rope-gear.ts';
import './rope-boss.ts';
import './rope-yu.ts';
import './rope-kushami.ts';

// ── つり輪 ──
export const RING = { REACH: 32, HANG: 22, AGAIN: 12, AGAIN_JUMP: 20, TORN: 45 } as const;
export const holdsRing = (h: Hero, e: Ent): boolean => h.grab === 3 && h.grabId === e.id;
registerEnt('ring', {
  make: (d) => ({ x: d.x + 10, y: d.y - 6, w: 12, h: 12, solid: 0, who: -1, cool: [0, 0], t0: 0 }),
  step(e, k) {
    const { s, pads, fx } = k;
    const cx = e.x + 6;
    const cy = e.y + 6;
    if (e.t0 > 0) e.t0--;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (e.cool[i] > 0) e.cool[i]--;
      const held = (pads[i].held & BTN.B) !== 0 && h.lock === 0;
      if (holdsRing(h, e)) {
        const jump = (pads[i].pressed & BTN.A) !== 0;
        if (!held || jump) {
          h.grab = 0;
          h.grabId = -1;
          e.who = -1;
          // ほかの輪も、すぐにはつかまない(離すつもりなのに吸いつかないように)
          for (const q of s.e) if (q.t === 'ring') q.cool[i] = Math.max(q.cool[i], jump ? RING.AGAIN_JUMP : RING.AGAIN);
          fx('ring_off', cx, cy, i);
          continue;
        }
        hang(h, cx, cy);
        continue;
      }
      if (e.who === i) {
        // 相方に引きはがされた
        e.who = -1;
        e.cool[i] = RING.TORN;
        fx('ring_off', cx, cy, i);
      }
      if (e.cool[i] > 0 || !held || h.on || h.grab || h.gone || e.who >= 0 || (ropeOf(s)?.numb[i] ?? 0) > 0 || (ropeOf(s)?.ride[i] ?? -1) >= 0) continue;
      const dx = h.x + h.w / 2 - cx;
      const dy = h.y + 4 - cy;
      if (dx * dx + dy * dy > RING.REACH * RING.REACH) continue;
      h.grab = 3;
      h.grabId = e.id;
      e.who = i;
      e.t0 = 12;
      hang(h, cx, cy);
      fx('ring_on', cx, cy, i);
    }
  },
});
function hang(h: Hero, cx: number, cy: number): void {
  h.x = cx - h.w / 2;
  h.y = cy + RING.HANG - h.h / 2;
  h.vx = 0;
  h.vy = 0;
  h.on = 0;
}

// ── つかみ札 ──
registerEnt('fuda', {
  make: (d) => ({ x: d.side === 'R' ? d.x + T - 8 : d.x, y: d.y, w: 8, h: T * (d.h ?? 1), solid: 0, lit: 0, tm: 0 }),
  step(e) {
    if (e.lit) e.tm++;
  },
  touch(e, h, i, k) {
    if (e.lit || h.grab !== 1 || h.grabId >= 0 || h.wall !== (k.def(e).side === 'R' ? 1 : -1)) return;
    e.lit = 1;
    k.fx('fuda_on', e.x + 4, e.y + T / 2, i);
  },
  on: (e) => !!e.lit,
});

// ── ひび床 ──
export const CRACK_V = 5.5;
registerEnt('hibi', {
  make: (d) => ({ w: T * (d.w ?? 3), h: 14, solid: 2, n: 0, shake: 0, dead: 0 }),
  step(e, k) {
    if (e.shake > 0) e.shake--;
    if (e.dead) {
      if (++e.dead > 40) e.gone = 1;
      return;
    }
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone || h.x >= e.x + e.w || h.x + h.w <= e.x) continue;
      const foot = h.y + h.h;
      if (foot > e.y + 4 || foot + h.vy + 1 < e.y || h.on) continue;
      if (h.vy >= (k.def(e).v ?? CRACK_V)) {
        e.dead = 1;
        e.solid = 0;
        k.stop(5);
        k.fx('hibi_break', h.x + h.w / 2, e.y, i, e.w);
      } else if (h.vy > 1.5 && !e.shake) {
        // 軽すぎた。たわんで、ひびが少し光る
        e.shake = 24;
        e.n = Math.min(3, e.n + 1);
        k.fx('hibi_creak', h.x + h.w / 2, e.y, i);
      }
    }
  },
  on: (e) => !!e.dead,
});

// ── 大鐘 ──
registerEnt('kane', {
  make: (d) => ({ w: T * (d.w ?? 2), h: T * (d.h ?? 5), solid: 0, hp: d.hp ?? 20, max: d.hp ?? 20, cool: 0, sway: 0, sv: 0, dead: 0, vy: 0, last: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.cool > 0) e.cool--;
    // 揺れ(絵のため)
    e.sv += -e.sway * 0.02 - e.sv * 0.03;
    e.sway += e.sv;
    if (e.dead) {
      if (++e.dead > 26) {
        e.vy = Math.min(9, e.vy + 0.45);
        e.y += e.vy;
      }
      if (e.dead > 200) e.gone = 1;
      return;
    }
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone || !overlap(h, e)) continue;
      const v = Math.sqrt(h.vx * h.vx + h.vy * h.vy);
      const side = h.x + h.w / 2 < e.x + e.w / 2 ? -1 : 1;
      const x = h.x + h.w / 2;
      const y = h.y + h.h / 2;
      if (e.cool === 0) {
        e.cool = 20;
        const min = d.min ?? 5;
        const good = v >= min;
        e.sv -= side * (0.2 + v * 0.09);
        if (good) {
          e.hp -= v;
          e.last = v;
          k.fx('kane_hit', x - side * 13, y, i, v);
          k.stop(5);
          if (e.hp <= 0) {
            e.dead = 1;
            k.fx('kane_break', e.x + e.w / 2, e.y + e.h / 2, i, e.w);
            k.stop(10);
            return;
          }
        } else k.fx('kane_weak', x - side * 13, y, i, v / min);
      }
      if (h.grab === 0) {
        heroX(k.s, k.lv, i, side < 0 ? e.x - (h.x + h.w) - 0.01 : e.x + e.w - h.x + 0.01, 1 | 2);
        if (h.vx * side < 0) h.vx *= -0.6;
      }
    }
  },
  on: (e) => !!e.dead,
});

// ── お手本の絵看板 ── (当たりは無い。絵は look 側)
registerEnt('tsukami', { make: () => ({ w: T, h: T, solid: 0 }) }); // つかみ木の絵。となり(side 既定 'R')の `#` に重ねる
registerEnt('tehon', { make: () => ({ w: T, h: T, solid: 0 }) });
