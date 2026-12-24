// 6章「天地の縁」の部品。縁の力の説明と地図の決まりは rules/sky.ts の先頭にある。
//
// ■ 書き方の共通の決まり
//   side: 'D'=床に付く(標準) 'U'=天井に付く。文字は、床なら「床のすぐ上の行」、天井なら「天井のすぐ下の行」に置く。
//   when: この信号が need 個(標準1)以上出たら動き出す。書かなければ、その区画の灯籠がともった時から動く。
//   ch:   この部品が出す信号。長さはすべてタイル、時間はフレーム、速さは px/フレーム。
//
// ■ 一覧(名前  項目=既定値)
//   akabtn    赤いボタン。踏むと予告なしに反転。side  label='押すな'  both=0(1なら、2人が1回ずつ踏むと ch が出っぱなし)  ura=1なら、その面を歩いている人の画面には出ない(向かいの相方に見える)
//   sky_taiko 反転太鼓。着地した瞬間に反転。文字が左端。w=3 side  who=0/1(その人が叩くと灯がともり ch が出っぱなし。省くと誰でも)
//   irogate   色の門。who の人だけが通れる(もう一人には固い)。文字が左上。w=1 h=3
//   za        目印の座布団。人が乗っている間 ch。文字の列が中央。side w=2
//   gyoretsu  大名行列。触れると「無礼者!」。幕から出てきて、反対の幕へ消える。文字が出てくる幕の列。len=6 spd=2.2 side dir=-1(1で右へ) when need
//             delay=40(動き出すまで) go=41(幕から幕までの距離)  ch=通り過ぎたら出っぱなし(ok=先頭がここまで進んだら通り過ぎた扱い)  gu=[先頭からの距離, 列からの離れ] で、区画の具 * をぶら下げて運ぶ
//   yoroi     よろい蟹(3x2)。同じ面にいる人を追う。fall=3.6 タイル以上落ちて踏むと割れる(内寸7以上の部屋で)。それより低いと弾かれる。横から触れるとやられる
//             出てくる場所の近くに人がいる間は出てこない。文字が左端。side spd=1.2 dir=-1 l=20 r=20(文字から左右に動ける範囲) when need  ch=割れたら出っぱなし
//   kaeshi    回る畳(4x1)。文字が左端で、その行が板の行。every=180 warn=60 rot=16 phase=0。回り始めに表と裏にいる人は、回り終わって
//             14フレーム後まで吸いつく。その間に反転すれば裏と表が入れ替わり、しなければ外へ落ちる。C が効くのは回り始めの -10〜+22
//   uraita    裏表シーソー。両面に乗れる板。文字が左端で、その行が板の行。w=10 deg=8(横のずれ1タイルごとの傾き) spd=0.5 slip=20
//   hanabi    花火。kind='tama'(玉。文字の中心から半径 r=6) 'hashira'(柱。文字が左上。w=2 h=12)
//             warn=75 on=20 every=160 phase=0(柱は 60 45 240)。輪郭 → 爆発 → 休み をくり返す
//   oikake    うしろから追ってくる物。kind='hanabi'(連発花火) 'tatami'(畳返しの波。by=板の行) 'kumo'(夕焼け雲)。文字の列が最初の先頭。
//             spd=2 delay=60 to=100(進む距離) back=14 catchup=1.6(これより離れると速くなる) when。その区画にいる間だけ描く
//   yozora    夜空(絵だけ。区画のいちばん上の行の左端に置く)。w=幅 in=左の何タイルで夜になるか(0で最初から夜) out=右の何タイルで明けるか
//   tsunagi   上下がつながった穴の、出入り口の光(絵だけ。いちばん上の行の、穴の左端に置く)。w=穴の幅
//   asahi     夜明け(絵だけ。いちばん上の行の左端に置く)。w=幅 ch=この信号が出たら、暗い空が割れて朝日が差す
//   machi     迫る町。固い塊が縦に動く。文字が左上。w h  side='D'なら上へ、'U'なら下へ  spd=0.1 to=12(進む距離) delay=60 when。挟まれるとやられる
//   tsukkae   つっかえ棒の部屋。文字が部屋の左上(天井のすぐ下、左端の空き)。w=24 h=10 marks=[6,18,12](部屋の左からの列) times=[240,200,170]
//             2人が光った列で B(この列なら早くつかまっても疲れない)→ 天地が止まる → 30フレーム以内に2人とも A で押し戻す。3回で ch が出っぱなし。床と天井の塊は自分で作るので、
//             地図では部屋の上と下を空けておく(上下に6行以上)
//   sky_kane  鐘(1x2)。触れると鳴って ch が出っぱなし。off=1 なら、くっついた2人の足が離れる。pair=1 なら、くっついた2人でないと鳴らない。文字が上の行
//   sky_noko  板の表と裏を回るノコ。項目は saw と同じ。自分が歩いている面を走っている間は、自分の画面に出ない(相方に見える)。板の両端では2人に見える
//   tame      ため込み。in:[信号…] が全部出ている間だけ time=120 までたまる。いっぱいになると ch が出っぱなし。文字の所に目盛りを描く
//   (名前に sky_ が付くのは、序章の taiko・2章の kane と同じ名前にしないため。部品の名前は全章で共通の1つの表に入る)
//   skymihon  見本の額(絵だけ)。2人の小さな劇をくり返す。act=fumu yokeru tsukamu tataku ashi mawaru(look/sky_mihon.ts)。文字が額の中心、stand=1 なら床に立つ。幅5.5・高さ3.5
//   ひとこと(絵だけ)は基本の sign。天井側に逆さに書くなら skysign(text side)。
// ■ 基本の部品をそのまま使う物
//   天井のボタン btn(side:'U')、天井から下りる扉 door(dir:'up' は上へ、'down' は下へ開く)、天井の鳥居 { t:'goal', sky:1, dy:2 }(天井のすぐ下の行)、
//   両面から乗れる崩れる床 crumble(full:true, w, delay, back:0)、周回ノコ saw(r:0.5, mode:'cycle', path)、迫る波や雲 chase、同時ボタン btn(mode:'timed')×2 と door(need:2, latch)。
//   ベルト ( ) は、天井では床と逆に進む(タイルを張る向きに注意)。
// ■ 6-3〜6-5 での使い方(地図は src/levels/ch06、飛び方の自動操作は src/levels/solve/ch06/air.ts)
//   6-3  島と扉、崩れる島(crumble full)、花火 hanabi、連発花火 oikake、夜空 yozora
//   6-4  周回ノコ+tame、裏表シーソー uraita、回る畳 kaeshi+色の門、畳返しの波 oikake  ※ C がほぼ即死なので、区画の一言で知らせる
//   6-5  色の門+雲 oikake、つながった穴(rules の wrap)+2人用の鐘 sky_kane(pair)、迫る町 machi、つっかえ棒 tsukkae+夜明け asahi
//   作っていない物(設計の優先度C): 大樽、縮む回廊、頭ばさみの玉、導火線の爆弾
//   カメラ: 区画の zoom のほか、opt.view(収めたい高さ。タイル)と opt.viewDy(画面の中心を下へずらす量。HUD と天井が重なるときは負)が使える。
//   画面を撮る shot.mjs は MZ_CH=00,06 で動かす(境内が序章の太鼓を使うため)。ほかの道具は MZ_CH=06 でよい。
//   試験の書き方の見本は tests/plat-sky.test.ts の「部品」の所にある(絵だけの skysign 以外は、1つずつ動かしている)。
import { approach, clamp, dcos, dsin, TAU } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import { moveSolid, overlap } from '../phys.ts';
import { ENTS, registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { fallOf, feet, flipNow, skyOf, unlink } from '../rules/sky.ts';

/** 動き出してよいか */
const started = (e: Ent, d: EntDef, k: Ctx): boolean => (d.when !== undefined ? k.sig(d.when) >= (d.need ?? 1) : k.s.sec >= e.sec);
const midX = (h: Hero): number => h.x + h.w / 2;
/** 主役 i が、このフレームで新しく触れたか(触れ続けている間は false) */
function newly(e: Ent, i: 0 | 1, k: Ctx): boolean {
  const last = e['t' + i] ?? -9;
  e['t' + i] = k.s.f;
  return k.s.f - last > 1;
}

// ── 反転させるもの ──
registerEnt('akabtn', {
  make: (d) => ({ x: d.x + 3, y: d.side === 'U' ? d.y : d.y + T - 10, w: T - 6, h: 10, solid: 0, m: 0, dn: 0 }),
  step(e) {
    if (e.dn > 0) e.dn--;
  },
  touch(e, _h, i, k) {
    e.dn = 6;
    if (!newly(e, i, k)) return;
    const d = k.def(e);
    if (flipNow(k, i)) k.fx('sky_aka', e.x + e.w / 2, e.y + 5, i);
    if (d.both && !(e.m & (1 << i))) {
      e.m |= 1 << i;
      k.fx(e.m === 3 ? 'lantern2' : 'switch_on', e.x + e.w / 2, e.y);
    }
  },
  on: (e, k) => (k.def(e).both ? e.m === 3 : e.dn > 0),
});
registerEnt('sky_taiko', {
  make: (d) => ({ x: d.x, y: d.side === 'U' ? d.y : d.y + T - 8, w: T * (d.w ?? 3), h: 8, solid: 0, lit: 0, hit: 0 }),
  step(e) {
    if (e.hit > 0) e.hit--;
  },
  touch(e, h, i, k) {
    const d = k.def(e);
    if (!h.on || h.g !== (d.side === 'U' ? -1 : 1) || !newly(e, i, k)) return;
    e.hit = 14;
    const right = d.who === undefined || d.who === i;
    const first = right && !e.lit;
    if (right) e.lit = 1;
    flipNow(k, 2);
    k.fx('sky_don', midX(h), feet(h), i, first ? 2 : right ? 1 : 0);
  },
  on: (e) => !!e.lit,
});

// ── 通す・知らせる ──
registerEnt('irogate', {
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 3), solid: 1, only: 1 - (d.who ?? 0), who: d.who ?? 0 }),
});
registerEnt('za', {
  make: (d) => {
    const w = T * (d.w ?? 2);
    return { x: d.x + T / 2 - w / 2, y: d.side === 'U' ? d.y : d.y + T - 8, w, h: 8, solid: 0, n: 0 };
  },
  step(e, k) {
    const was = e.n;
    e.n = 0;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (!h.gone && h.on && midX(h) >= e.x && midX(h) <= e.x + e.w && overlap(h, { x: e.x, y: e.y - 2, w: e.w, h: e.h + 4 })) e.n |= 1 << i;
    }
    if (e.n && !was) k.fx('switch_on', e.x + e.w / 2, e.y);
  },
  on: (e) => e.n > 0,
});
registerEnt('skysign', { make: () => ({ w: T, h: T, solid: 0 }) });
registerEnt('skymihon', { make: () => ({ w: T, h: T, solid: 0, wide: 1 }) });
registerEnt('sky_kane', {
  make: () => ({ w: T, h: T * 2, solid: 0, lit: 0, hit: 0 }),
  step(e) {
    if (e.hit > 0) e.hit--;
  },
  touch(e, _h, i, k) {
    if (e.lit) return;
    if (k.def(e).pair && !skyOf(k.s).link) {
      // 1人の重さでは鳴らない
      if (newly(e, i, k)) {
        e.hit = 10;
        k.fx('sky_kan', e.x + e.w / 2, e.y + e.h / 2, i, 1);
      }
      return;
    }
    e.lit = 1;
    e.hit = 60;
    k.fx('sky_kane', e.x + e.w / 2, e.y + e.h / 2, i);
    if (k.def(e).off) unlink(k);
  },
  on: (e) => !!e.lit,
});
registerEnt('tame', {
  make: () => ({ w: T, h: T, solid: 0, n: 0, act: 0 }),
  step(e, k) {
    const d = k.def(e);
    const max = d.time ?? 120;
    if (e.n >= max) return;
    e.act = (d.in as (string | number)[]).every((c) => k.sig(c) > 0) ? 1 : 0;
    if (!e.act) return;
    e.n++;
    if (e.n % 20 === 0) k.fx('tick', e.x + T / 2, e.y);
    if (e.n >= max) k.fx('lantern2', e.x + T / 2, e.y);
  },
  on: (e, k) => e.n >= (k.def(e).time ?? 120),
});

// 板のまわりを回るノコ。動きと当たりは saw と同じで、絵だけが違う(その面を歩いている人には見えず、裏側の人にだけ見える)
registerEnt('sky_noko', { make: (d, lv) => ENTS.saw.make!(d, lv), step: (e, k) => ENTS.saw.step!(e, k) });

// ── 大名行列 ──
registerEnt('gyoretsu', {
  // hd=先頭(行く先の端)の x。x,w は、幕から出ているぶんだけの当たりの箱
  make: (d) => {
    const bx = d.dir === 1 ? d.x : d.x + T;
    return { x: bx, y: d.side === 'U' ? d.y : d.y - T, w: 0, h: T * 2, solid: 0, wide: 1, bx, hd: bx, st: 0, tm: 0, dir: d.dir ?? -1, gs: d.side === 'U' ? -1 : 1 };
  },
  step(e, k) {
    const d = k.def(e);
    const len = T * (d.len ?? 6);
    const go = T * (d.go ?? 41);
    if (e.st === 0) {
      if (started(e, d, k)) e.tm++;
      if (e.tm > (d.delay ?? 40)) {
        e.st = 1;
        k.fx('sky_shita', e.bx, e.y + T, e.dir, e.gs);
      }
    } else if (e.st === 1) {
      e.hd += e.dir * (d.spd ?? 2.2);
      if (++e.tm % 26 === 0) k.fx('sky_ashi', e.hd - (e.dir * len) / 2, e.y + T);
      if (Math.abs(e.hd - e.bx) > go + len) {
        e.st = 2;
        k.fx('sky_sugita', e.bx + e.dir * go, e.y + T);
      }
    }
    // 幕から幕までの間に見えているぶん
    const lo = Math.min(e.bx, e.bx + e.dir * go);
    const hi = Math.max(e.bx, e.bx + e.dir * go);
    const x0 = clamp(Math.min(e.hd, e.hd - e.dir * len), lo, hi);
    e.w = e.st === 1 ? clamp(Math.max(e.hd, e.hd - e.dir * len), lo, hi) - x0 : 0;
    e.x = x0;
    if (!d.gu) return;
    for (const q of k.s.e)
      if (q.t === 'gu' && q.sec === e.sec && !q.gone) {
        // 駕籠にぶら下がった具。出発前と通り過ぎた後は、取れない
        q.x = e.hd - e.dir * d.gu[0] * T - 12;
        q.y = e.gs === 1 ? e.y - d.gu[1] * T - 24 : e.y + e.h + d.gu[1] * T;
        q.off = q.x > lo && q.x + q.w < hi && e.st === 1 ? 0 : 1;
      }
  },
  touch(e, h, i, k) {
    if (e.st !== 1 || !overlap(h, { x: e.x + 5, y: e.y + 5, w: e.w - 10, h: e.h - 10 })) return;
    k.fx('sky_burei', midX(h), h.y, i);
    k.kill(i, 'burei');
  },
  // ok を書くと、先頭がそこまで進んだ時点で「通り過ぎた」とみなす(幕に入り切るのを待たせない)
  on: (e, k) => e.st === 2 || (e.st === 1 && Math.abs(e.hd - e.bx) > (k.def(e).ok ?? 999) * T),
});
// ── よろい蟹 ──
registerEnt('yoroi', {
  make: (d) => ({ x: d.x, y: d.side === 'U' ? d.y : d.y - T, w: T * 3, h: T * 2, solid: 0, bx: d.x, dir: d.dir ?? -1, st: 0, tm: 0, kan: 0, wk: 0, gs: d.side === 'U' ? -1 : 1 }),
  step(e, k) {
    const d = k.def(e);
    if (e.kan > 0) e.kan--;
    if (e.st === 0) {
      if (!started(e, d, k)) return;
      if (k.s.h.some((h) => Math.abs(midX(h) - e.x - e.w / 2) < T * 4)) return;
      e.st = 1;
      e.tm = 40; // 地面からもぞもぞ出てくる間
      k.fx('sky_kani', e.x + e.w / 2, e.y + T, e.gs);
    }
    if (e.st === 1 && --e.tm <= 0) e.st = 2;
    if (e.st === 3 && --e.tm <= 0) e.st = 4;
    if (e.st !== 2) return;
    // 同じ面に着いている人を追う。いなければ、行ったり来たり
    let best: Hero | null = null;
    for (const h of k.s.h) {
      if (h.gone || h.g !== e.gs || !h.on) continue;
      if (!best || Math.abs(midX(h) - e.x - e.w / 2) < Math.abs(midX(best) - e.x - e.w / 2)) best = h;
    }
    if (e.tm < 0) e.tm++;
    if (best && e.tm >= 0) {
      const dx = midX(best) - e.x - e.w / 2;
      const nd = dx > 0 ? 1 : -1;
      if (Math.abs(dx) > 12 && nd !== e.dir) {
        e.dir = nd;
        e.tm = -24; // 向きを変えるのは遅い
      }
    }
    if (e.kan > 20) return;
    const x = clamp(e.x + e.dir * (d.spd ?? 1.2), e.bx - (d.l ?? 20) * T, e.bx + (d.r ?? 20) * T);
    if (x === e.x) e.dir = -e.dir;
    e.x = x;
    e.wk++;
  },
  touch(e, h, i, k) {
    if (e.st !== 2) return;
    const d = k.def(e);
    const shell = e.gs === 1 ? e.y : e.y + e.h; // 甲羅のてっぺん
    const deep = (feet(h) - shell) * e.gs;
    if (h.g === e.gs && h.vy * h.g > 0.5 && deep < 22) {
      const high = fallOf(k.s, i) >= T * (d.fall ?? 3.6);
      h.on = 0;
      h.jumped = 0;
      skyOf(k.s).top[i] = feet(h);
      if (high) {
        e.st = 3;
        e.tm = 40;
        h.vy = -h.g * 7;
        k.stop(6);
        k.fx('sky_wari', e.x + e.w / 2, e.y + e.h / 2, i, e.gs);
      } else {
        h.vy = -h.g * 7.5;
        e.kan = 34;
        k.fx('sky_kan', midX(h), feet(h), i, e.gs);
      }
      return;
    }
    if (overlap(h, { x: e.x + 7, y: e.y + 7, w: e.w - 14, h: e.h - 14 })) k.kill(i, 'enemy');
  },
  on: (e) => e.st >= 3,
});

// ── 回る畳 ──
registerEnt('kaeshi', {
  make: (d) => ({ w: T * 4, h: T, solid: 1, tm: (d.every ?? 180) - (d.phase ?? 0), n: 0, s0: 0, s1: 0 }),
  step(e, k) {
    const d = k.def(e);
    const every = d.every ?? 180;
    const rot = d.rot ?? 16;
    const st = skyOf(k.s);
    // tm: 正=回り始めるまで 0以下=回り始めてからの長さ
    e.tm--;
    if (e.tm === (d.warn ?? 60)) k.fx('sky_warn', e.x + e.w / 2, e.y + T / 2);
    if (e.tm === 0) {
      e.solid = 0;
      e.n++;
      k.fx('sky_kaeshi', e.x + e.w / 2, e.y + T / 2);
      for (const i of [0, 1] as const) {
        const h = k.s.h[i];
        e['s' + i] = 0;
        if (h.gone || midX(h) < e.x || midX(h) > e.x + e.w) continue;
        if (Math.abs(h.y + h.h - e.y) < 14) e['s' + i] = 1;
        else if (Math.abs(h.y - e.y - e.h) < 14) e['s' + i] = -1;
      }
    }
    if (e.tm > 0) return;
    const p = -e.tm;
    if (p === rot) e.solid = 1;
    for (const i of [0, 1] as const) {
      const sd = e['s' + i];
      if (!sd) continue;
      const h = k.s.h[i];
      const c = dcos((clamp(p / rot, 0, 1) * TAU) / 2);
      h.y = e.y + e.h / 2 - sd * c * (e.h / 2 + h.h / 2) - h.h / 2;
      h.vx = h.vy = 0;
      h.grab = 0;
      h.on = 2;
      h.onId = e.id;
      if (p < rot + 14) st.stuck[i] = k.s.f + 1;
      else e['s' + i] = 0;
    }
    if (p >= rot + 14) e.tm = every - rot - 14;
  },
});

// ── 裏表シーソー ──
registerEnt('uraita', {
  // 本体は絵と計算だけ。人ごとに、その人の足もとだけの薄い床(ita)を1枚ずつ動かす
  make: (d) => ({ w: T * (d.w ?? 10), h: T, solid: 0, by: d.y, tilt: 0, vt: 0, p0: -1, p1: -1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    if (e.p0 < 0) {
      for (const i of [0, 1]) e['p' + i] = k.spawn('sky_ita', { x: e.x, y: e.y, w: 40, h: T, solid: 1, only: i, sec: e.sec }).id;
      return;
    }
    const mid = e.x + e.w / 2;
    const slip = d.slip ?? 20;
    let want = 0;
    const on = [0, 1].map((i) => s.h[i].on === 2 && s.h[i].onId === e['p' + i]);
    for (const i of [0, 1]) if (on[i]) want += (((midX(s.h[i]) - mid) / T) * (d.deg ?? 8)) * s.h[i].g;
    const t0 = e.tilt;
    e.tilt = approach(e.tilt, clamp(want, -32, 32), d.spd ?? 0.5);
    if (Math.abs(t0) < slip && Math.abs(e.tilt) >= slip) k.fx('crumble', mid, e.y);
    const a = (e.tilt / 360) * TAU;
    const tan = dsin(a) / dcos(a);
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const p = s.e.find((q) => q.id === e['p' + i])!;
      p.x = clamp(midX(h) - 20, e.x, e.x + e.w - 40);
      const cx = clamp(midX(h), e.x, e.x + e.w);
      moveSolid(s, k.lv, p, 0, e.by + tan * (cx - mid) - p.y);
      // 傾きすぎると滑る。上の人は低いほうへ、下の人は高いほうへ
      if (on[i] && Math.abs(e.tilt) >= slip) {
        h.vx = clamp(h.vx + Math.sign(e.tilt) * h.g * 0.95, -4.5, 4.5);
        h.slip = 1;
        if (h.grab === 2) h.grab = 0;
      }
    }
  },
});
registerEnt('sky_ita', {});

// ── 花火 ──
registerEnt('hanabi', {
  make: (d) => {
    const pil = d.kind === 'hashira';
    const r = (d.r ?? 6) * T;
    const box = pil ? { w: T * (d.w ?? 2), h: T * (d.h ?? 12) } : { x: d.x + T / 2 - r, y: d.y + T / 2 - r, w: r * 2, h: r * 2 };
    return { ...box, solid: 0, r, pil: pil ? 1 : 0, tm: -1, st: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    if (e.tm < 0) {
      if (!started(e, d, k)) return;
      e.tm = d.phase ?? 0;
    } else e.tm++;
    const warn = d.warn ?? (e.pil ? 60 : 75);
    const on = d.on ?? (e.pil ? 45 : 20);
    const p = e.tm % (d.every ?? (e.pil ? 240 : 160));
    const was = e.st;
    e.st = p < warn ? 1 : p < warn + on ? 2 : 0;
    e.p = e.st === 1 ? p / warn : e.st === 2 ? (p - warn) / on : 0;
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    if (e.st === 1 && was !== 1) k.fx('sky_hyu', cx, cy);
    if (e.st === 2 && was !== 2) k.fx('sky_hana', cx, cy, e.pil ? 0 : e.r, e.id);
    if (e.st !== 2) return;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone) continue;
      let hit = false;
      if (e.pil) hit = overlap(h, { x: e.x + 5, y: e.y, w: e.w - 10, h: e.h });
      else {
        const dx = clamp(cx, h.x, h.x + h.w) - cx;
        const dy = clamp(cy, h.y, h.y + h.h) - cy;
        hit = dx * dx + dy * dy < (e.r - 8) * (e.r - 8);
      }
      if (hit) k.kill(i, 'hanabi');
    }
  },
});

// ── うしろから追ってくる物 ──
registerEnt('oikake', {
  // e.x=先頭(ここより左は、やられる)。st: 0=待ち 1=予告 2=進む 3=止まった
  make: (d) => ({ x: d.x, y: 0, w: 1, h: 1, solid: 0, bx: d.x, tall: 1, tm: 0, st: 0, n: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.st === 0) {
      if (!started(e, d, k)) return;
      e.st = 1;
      k.fx('sky_oi', e.x, k.s.h[0].y, d.kind === 'hanabi' ? 0 : d.kind === 'tatami' ? 1 : 2);
    }
    e.tm++;
    if (e.st === 1 && e.tm >= (d.delay ?? 60)) e.st = 2;
    if (e.st !== 2) return;
    const back = Math.min(k.s.h[0].x, k.s.h[1].x);
    const far = back - e.x > (d.back ?? 14) * T;
    const lim = e.bx + (d.to ?? 100) * T;
    e.x = Math.min(lim, e.x + (d.spd ?? 2) * (far ? d.catchup ?? 1.6 : 1));
    const every = d.kind === 'hanabi' ? 9 : 12;
    if (e.tm % every === 0) {
      e.n++;
      k.fx('sky_oi2', e.x, k.lv.secs[e.sec].y + ((e.n * 7) % 11 + 3) * T * 1.4, d.kind === 'hanabi' ? 0 : d.kind === 'tatami' ? 1 : 2, e.n);
    }
    for (const i of [0, 1] as const) if (!k.s.h[i].gone && k.s.h[i].x < e.x - 6) k.kill(i, 'chase');
    if (e.x >= lim) e.st = 3;
  },
});

registerEnt('asahi', {
  make: (d) => ({ w: T * (d.w ?? 40), h: T, solid: 0, wide: 1, tm: 0 }),
  step(e, k) {
    if (e.tm || k.sig(k.def(e).ch) > 0) e.tm++;
    if (e.tm === 1) k.fx('sky_asa', e.x + e.w / 2, k.lv.secs[e.sec].y + k.lv.secs[e.sec].h / 2);
  },
});
registerEnt('tsunagi', { make: (d) => ({ w: T * (d.w ?? 10), h: T, solid: 0, wide: 1 }) });
registerEnt('yozora', { make: (d) => ({ w: T * (d.w ?? 40), h: T, solid: 0, wide: 1 }) });

// ── 迫る天地 ──
registerEnt('machi', {
  make: (d) => ({ w: T * (d.w ?? 2), h: T * (d.h ?? 2), solid: 1, by: d.y, u: 0, tm: 0, dx: 0, dy: 0, gs: d.side === 'U' ? 1 : -1 }),
  step(e, k) {
    const d = k.def(e);
    e.dy = 0;
    if (!e.tm && !started(e, d, k)) return;
    if (++e.tm < (d.delay ?? 60)) return;
    const u = approach(e.u, (d.to ?? 12) * T, d.spd ?? 0.1);
    e.dy = (u - e.u) * e.gs;
    e.u = u;
    if (!e.dy) return;
    const c = moveSolid(k.s, k.lv, e, 0, e.dy);
    if (c & 1) k.kill(0, 'crush');
    if (c & 2) k.kill(1, 'crush');
  },
});

// ── つっかえ棒 ──
registerEnt('tsukkae', {
  // st: 0=待ち 1=閉じる 2=つっかえた 3=押し戻す 4=終わり
  make: (d) => ({ w: T * (d.w ?? 24), h: T * (d.h ?? 10), solid: 0, st: 0, n: 0, tm: 0, gap: T * (d.h ?? 10), up: -1, dn: -1, a0: 0, a1: 0, ok: 0, slack: 0 }),
  step(e, k) {
    const { s, lv } = k;
    const d = k.def(e);
    const H = T * (d.h ?? 10);
    const mid = e.y + H / 2;
    if (e.up < 0) {
      e.up = k.spawn('tenchi', { x: e.x, y: e.y - T * 6, w: e.w, h: T * 6, solid: 1, gs: 1, sec: e.sec }).id;
      e.dn = k.spawn('tenchi', { x: e.x, y: e.y + H, w: e.w, h: T * 6, solid: 1, gs: -1, sec: e.sec }).id;
      return;
    }
    const marks: number[] = d.marks ?? [6, 18, 12];
    const times: number[] = d.times ?? [240, 200, 170];
    const st = skyOf(s);
    const [a, b] = s.h;
    if (e.st === 0) {
      if (started(e, d, k) && [a, b].every((h) => midX(h) > e.x + T && midX(h) < e.x + e.w - T)) {
        e.st = 1;
        k.fx('sky_goro', e.x + marks[0] * T, mid);
      }
      return;
    }
    if (e.st === 4) return;
    const mx = e.x + marks[e.n % marks.length] * T;
    const STOP = 72; // 2人の背丈ぶん
    e.ok = 0;
    for (const i of [0, 1] as const) if (s.h[i].grab === 2 && Math.abs(midX(s.h[i]) - mx) <= T && Math.abs(midX(a) - midX(b)) <= T) e.ok |= 1 << i;
    // 光った列で正しくしがみついている人は、早めにつかまっても疲れない
    for (const i of [0, 1] as const) if (e.st === 1 && s.h[i].grab === 2 && Math.abs(midX(s.h[i]) - mx) <= T) st.cl[i] = Math.min(st.cl[i], 60);
    let gap = e.gap;
    if (e.st === 1) {
      gap = Math.max(e.ok === 3 ? STOP : 34, gap - (H - STOP) / (times[e.n % times.length] ?? 170));
      if (e.gap > STOP + 40 && Math.floor(e.gap / 48) !== Math.floor(gap / 48)) k.fx('sky_goro', mx, mid, 1);
      if (gap <= STOP && e.ok === 3) {
        e.st = 2;
        e.a0 = e.a1 = 0;
        e.slack = 0;
        k.stop(5);
        k.fx('sky_tsukkae', mx, mid);
      }
    } else if (e.st === 2) {
      // 手は離れない。30フレーム以内に2人とも A
      for (const i of [0, 1] as const) {
        st.cl[i] = Math.min(st.cl[i], 60);
        const q = 'a' + i;
        if (e[q] > 0) e[q]--;
        if (k.pads[i].pressed & BTN.A) {
          e[q] = 30;
          k.fx('sky_uryaa', midX(s.h[i]), s.h[i].y, i);
        }
      }
      e.slack = e.ok === 3 ? 0 : e.slack + 1;
      if (e.a0 && e.a1) {
        e.st = 3;
        e.n++;
        k.stop(6);
        k.fx('sky_oshi', mx, mid, e.n);
      } else if (e.slack > 40) e.st = 1;
    } else {
      gap = Math.min(H, gap + 9);
      if (gap >= H) {
        e.st = e.n >= marks.length ? 4 : 1;
        k.fx(e.st === 4 ? 'lantern2' : 'sky_goro', mx, mid);
      }
    }
    const dv = (e.gap - gap) / 2;
    e.gap = gap;
    if (!dv) return;
    const U = s.e.find((q) => q.id === e.up)!;
    const D = s.e.find((q) => q.id === e.dn)!;
    const c = moveSolid(s, lv, U, 0, dv) | moveSolid(s, lv, D, 0, -dv);
    if (dv > 0 && (c || gap <= 36)) k.kill(c === 2 ? 1 : 0, 'crush', 2);
  },
  on: (e) => e.st === 4,
});
registerEnt('tenchi', {});
