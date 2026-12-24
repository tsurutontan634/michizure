// 9章の部品(引き継ぎ書)。ロボの動かし方・区画の書き方・ボタン・統計は rules/robo.ts の先頭を読む。
//
// ■ 地図の約束
//   20行、床は14行目(0から数えて)、穴は 18〜19 行目に ~(溶岩ではなく堀)を敷く。カメラは勝手に zoom .75 で追う。
//   穴は4幅まで、段は2まで、跳ぶ所の天井は6以上。灯籠 C は区画の左から2〜3列目、床のすぐ上の行。
//   「文字」は、断りがなければ 床のすぐ上の行・左端。大きい部品は、そこから右と上に伸びる。
//   区画の rules は次の区画にも続く。step の次を足と腕に戻すときは rules: { robo: true } を書く。
//   opt.leg は続かない(省くと ミチ=足)。灯籠で受け持ちが変わるときは、その場で「こうたい!」が出る。
//   具 gu は高さ 6〜7 行(床から 7〜8)なら 跳んで上パンチ、床の近くなら体で取れる。eat:1 を付けた具は、寿司屋台を食べた時だけ。
//
// ■ 壁と音の出る物(このファイル)
//   rwall  壊れる壁。k: shoji 障子(体力1 800円) / tawara 俵(2 3000円) / nagaya 長屋(1 120万円) / ie 家(3 980万円)
//          fuin 封印(2 5万円。c:0 朱=ミチが腕の時だけ、c:1 緑=ヅレ) / tenshu 天守(1 3億円)
//          mon 鉄の門(樽の爆発だけ) / tobira 福笑いの扉(4。蹴り返した鞠だけ)
//          w=1 h=6 hp yen で差し替え。say:'入ってます!' gag:0..2 で、割れた時に人が飛び出す
//          例: 'n': { t: 'rwall', k: 'nagaya', say: 'ごはん中!', gag: 0 }
//   rhibi  ひび床。1×1 を並べる。足の四股でだけ割れる
//   rkane  交代の鐘。文字が上端。拳で鳴らすと強制交代。ch の信号を入れっぱなしにする(扉は基本の door)。
//          前パンチは床から 1.2〜3.2 タイル、上パンチは 3.6〜5.6 に鐘があると当たる
//   rya    矢の発射台。dir:'R'/'L'(既定 L) every=150 phase n=3 gap=14 spd=4。post:1 で足つき(殴ると壊れる)。once:1 で1度だけ
//   roi    追っ手。k: ooya 大家 / neko まねき猫。文字の列が右の端。dx:-8 で左へずらす(タイル)。
//          spd delay=50 back=何タイルより離されないか catchup=追いつく速さ to=止まる列 fall=落ちる列
//
//   rhako  色の箱(c:0朱 1緑、2×1)。具 * を中に置くと、その色の人の拳でしか取れない
//
// ■ 物(robo-throw.ts)
//   rmono  つかめる物。k: iwa oke ie taru yatai tou kane hanabi neko ishi。地図に置くと床で待つ。
//          taru 火薬樽: 持つと導火線1500f。ゆれ100で爆発。Bで前に置き、180f後に半径4タイルが爆発して mon が開く
//   ryagura 投石やぐら。w=4 h=8 hp=3 every=200 fly=90。投げ返した岩で壊れる
//   lob(k, 種類, x, y, 落ちるx, 床y, 落ちるまで, 山の高さ)  部品から物を降らせる。影・つかめる合図は絵がやる
//
// ■ 一歩モード・トロッコ・天守(robo-step.ts)
//   fumi   石。k: r 朱 / b 青緑 / plate 踏切板(to=進むタイル) は床の行に置く。mud ぬかるみは床の上の行
//   rmariba 鞠の出口。every=90 spd=2.4。rwall tobira と一緒に使う
//   rotoshi 前の足が at の列に着くと、同じ区画の具が床へ落ちてくる
//   cwall  トロッコの壁(rules: { robo: { mode: 'cart' } })。at: up 上の腕 / low 下の腕 / both / gate 大門
//          鐘は文字を床の4行上(床が14行目なら10行目)、矢 rya は12行目に置くと上の腕の高さ
//   roke   天守の桶。at=この段に手が来たら side=0左 1右 2乱数 3左→右。文字はどこでもよい
//          天守は opt: { climb: { x: 12, L: [0,2,4,…], R: [1,3,6,…] } }。白壁と手がかりの絵は勝手に出る(幅8.4タイル)。
//          足は 0段で床、n段で 床−n。鳥居や次の灯籠は、いちばん上の段から2段下くらいの行に置く
//
//   rteppen 天守の頂上の場面(robo-teppen.ts)。climb の区画に1つ。文字も鳥居 G も、どこに置いてもよい
//          2人の手がいちばん上に着くと屋根へ跳び乗り、屋根が割れてカミダノミが立ち上がり、鳥居が開く
//
// ■ 敵(robo-foe.ts)
//   rashi 足軽(取りつく。四股か拳) / ryumi 弓足軽(dir every=120 phase) / roni 鬼(c:0朱 1緑 hp=3)
//   rtako 大凧(文字が高さ。hp=2 every=190) / rkoro 俵の出口(dir every=150 spd phase)
//   rwave 波。ch=全部倒すと入る信号 near=何列目で始まるか list=波ごとの敵 koro=波ごとの俵の向き
//          例: 'w': { t: 'rwave', ch: 1, near: 8, koro: ['R', '', 'LR'], list: [
//                [{ t: 'ryumi', x: 36 }, { t: 'ryumi', x: 39 }],
//                [{ t: 'roni', x: 6, c: 0 }, { t: 'roni', x: 38, c: 1 }], [{ t: 'rtako', x: 24, y: 6 }]] }
//
// ■ ボス(robo-boss.ts) kami。round 1〜5 を1区画ずつ。幅40、床は平ら。使い方はそのファイルの先頭。
//   rbutai 戦う場所の飾り(n:1〜5) / rfutago 最後に落ちてくる双子(鳥居を隠し、話が終わると出す)
//   具に hat:1 を付けると1戦目のかぶとに載り、eat:1 を付けると4戦目の屋台に載る
//   通しで確かめた置き方(灯籠は2列目): round 1・2 は22列目、3 は18列目(mode:'step')、4 は34列目、5 は27列目(線は20列目)
//
// ■ 自動操作(src/levels/solve/ch09/)
//   pilot.ts  duo(足の人, 腕の人) walk punchAhead shieldArrows   walk2.ts steps(目標の列) 一歩モードの手順さがし
//   pilot2.ts cartBot climbBot kamiBot(1・2戦目) sumoBot catchBot('kami') rocketBot(線の列) swapIf(交代の約束)
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { EntDef } from '../level.ts';
import { T } from '../consts.ts';
import type { Body, Ent } from '../state.ts';
import { sweepX } from '../phys.ts';
import { takeGu } from './base.ts';
import { PUNCH, RB, STOMP, THROWN, breakRobo, cxOf, footOf, near, robo, strike, swapRoles, turnOwner, warn, yen } from '../rules/robo-core.ts';
import type { Robo, Side } from '../rules/robo-core.ts';
import './robo-throw.ts';
import './robo-foe.ts';
import './robo-step.ts';
import './robo-boss.ts';
import './robo-teppen.ts';

type D = EntDef & { x: number; y: number };

// ── 壊れる壁 ──
/** 種類ごとの [体力, 弁償額] */
export const WALLS: Record<string, [number, number]> = {
  shoji: [1, 800], tawara: [2, 3000], nagaya: [1, 1200000], ie: [3, 9800000], fuin: [2, 50000], tobira: [4, 20000], mon: [1, 300000], tenshu: [1, 300000000],
};
registerEnt('rwall', {
  make: (d: D) => {
    const h = T * (d.h ?? 6);
    const k = d.k ?? 'shoji';
    return { x: d.x, y: d.y + T - h, w: T * (d.w ?? 1), h, solid: 1, k, hp: d.hp ?? WALLS[k][0], gochin: 1, shk: 0, bd: 0 };
  },
  step(e) {
    if (e.shk > 0) e.shk--;
  },
});
/** 壁を n 減らす。壊れたら true */
export function hitWall(e: Ent, k: Ctx, n: number, by: 0 | 1): boolean {
  const d = k.def(e);
  const r = robo(k.s);
  e.hp -= n;
  e.shk = 12;
  if (e.hp > 0) {
    k.fx('robo_hibi', e.x + e.w / 2, e.y + e.h - 66, e.hp);
    return false;
  }
  e.gone = 1;
  e.solid = 0;
  const cx = e.x + e.w / 2;
  k.fx('robo_kowasu', cx, e.y + e.h / 2, ['shoji', 'tawara', 'nagaya', 'ie', 'fuin', 'tobira', 'mon', 'tenshu'].indexOf(e.k), e.h);
  yen(k, by, d.yen ?? WALLS[e.k][1], cx, e.y + e.h * 0.35);
  if (d.say) k.spawn('rgag', { x: cx - 16, y: e.y + e.h - T, w: T, h: T, s: d.say, m: d.gag ?? 0, tm: 0, dir: r && cxOf(r) > cx ? -1 : 1 });
  if (r && r.mode === 'walk') {
    r.rush = 60;
    r.chain++;
  }
  return true;
}
PUNCH.rwall = (e, k, p) => {
  const c = k.def(e).c;
  if ((c !== undefined && c !== p.by) || e.k === 'mon' || e.k === 'tobira') {
    e.shk = 12;
    return 2;
  }
  hitWall(e, k, p.pow, p.by);
  return 1;
};
THROWN.rwall = (e, k, m) => {
  if (e.k !== 'mon') hitWall(e, k, 2, m.by);
  return true;
};
// ── 色の箱 ──
registerEnt('rhako', {
  make: (d: D) => ({ x: d.x, y: d.y, w: T * 2, h: T, solid: 0, c: d.c ?? 1, shk: 0 }),
  step(e) {
    if (e.shk > 0) e.shk--;
  },
});
PUNCH.rhako = (e, k, p) => {
  if (e.c !== p.by) {
    e.shk = 12;
    return 2;
  }
  e.gone = 1;
  k.fx('robo_kudake', e.x + T, e.y + 16, 3, 40);
  for (const g of k.s.e) if (g.t === 'gu' && !g.gone && near(e as any, g as any)) takeGu(g, p.by, k);
  return 1;
};
// 壊れた家から飛び出す人。当たりはない
registerEnt('rgag', {
  step(e) {
    if (++e.tm > 130) e.gone = 1;
  },
});

// ── ひび床(四股でだけ割れる) ──
registerEnt('rhibi', {
  make: () => ({ w: T, h: T, solid: 1, br: 0 }),
  step(e, k) {
    if (e.br > 0 && --e.br === 0) {
      e.gone = 1;
      e.solid = 0;
      k.fx('robo_yuka', e.x + 16, e.y + 10);
      for (const q of k.s.e) if (q.t === 'rhibi' && !q.gone && !q.br && Math.abs(q.x - e.x) < T + 2 && Math.abs(q.y - e.y) < T + 2) q.br = 3;
    }
  },
});
STOMP.rhibi = (e, _k, dist, r) => {
  if (!e.br && e.y >= footOf(r) - 4) e.br = 1 + Math.floor(dist / 12);
};

// ── 交代の鐘 ──
registerEnt('rkane', {
  // 文字の位置が鐘の上端。w=1 h=1.5
  make: () => ({ w: T, h: T * 1.5, solid: 0, on: 0, sw: 0, cd: 0 }),
  step(e) {
    if (e.sw > 0) e.sw--;
    if (e.cd > 0) e.cd--;
  },
  on: (e) => e.on === 1,
});
export function ringKane(e: Ent, k: Ctx): boolean {
  if (e.cd > 0) return false;
  e.on = 1;
  e.sw = 90;
  e.cd = 90;
  k.fx('robo_kane', e.x + 16, e.y + 30);
  swapRoles(k, 1);
  return true;
}
PUNCH.rkane = (e, k) => (ringKane(e, k) ? 1 : 0);
THROWN.rkane = (e, k) => ringKane(e, k);

// ── 矢の発射台 ──
registerEnt('rya', {
  make: (d: D) => ({ w: T, h: T, solid: 0, tm: d.phase ?? 0, dir: d.dir === 'R' ? 1 : -1, n: 0 }),
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (!r) return;
    const every = d.every ?? 150;
    const gap = d.gap ?? 14;
    const ahead = (cxOf(r) - e.x) * e.dir;
    // 近くに来るまで、また交代の直後は撃たない
    if (e.n === 0 && e.tm < every - 34 && (r.quiet > 0 || ahead < T * 5 || ahead > T * (d.range ?? 24))) {
      if (r.quiet === 0 && ahead > 0) e.tm = Math.min(e.tm + 1, every - 60);
      return;
    }
    e.tm++;
    if (e.tm === every - 34) {
      k.fx('robo_kiri', e.x + 16, e.y + 16);
      if (ahead < T * 22) warn(k, -e.dir as Side, 34);
    }
    if (e.tm >= every && (e.tm - every) % gap === 0) {
      shoot(k, e.x + 16 + e.dir * 18, e.y + 16, e.dir * (d.spd ?? 4));
      if (++e.n >= (d.n ?? 3)) {
        e.n = 0;
        e.tm = d.once ? -1e6 : gap * ((d.n ?? 3) - 1);
      }
    }
  },
});
// 台に載った発射台(post)は、近づけば殴って壊せる
PUNCH.rya = (e, k, p) => {
  if (!k.def(e).post) return 0;
  e.gone = 1;
  k.fx('robo_kowasu', e.x + 16, e.y + 30, 1, 64);
  yen(k, p.by, 6000, e.x + 16, e.y);
  return 1;
};
export function shoot(k: Ctx, x: number, y: number, vx: number): void {
  k.spawn('rarrow', { x: x - 15, y: y - 4, w: 30, h: 8, vx, vy: 0, g: 1, on: 0, onId: -1, st: 0, tm: 0 });
  k.fx('robo_ya', x, y);
}
registerEnt('rarrow', {
  step(e, k) {
    e.tm++;
    if (e.st === 1) {
      if (e.tm > 40) e.gone = 1;
      return;
    }
    const m = sweepX(k.s, k.lv, e as any as Body, e.vx);
    e.x += m;
    const res = strike(k, e as any, { from: e.vx > 0 ? -1 : 1, by: 'arm', why: 'arrow' });
    if (res) {
      e.gone = 1;
      return;
    }
    if (Math.abs(m) < Math.abs(e.vx) - 0.01) {
      e.st = 1;
      e.tm = 0;
      k.fx('robo_yasasaru', e.x + (e.vx > 0 ? e.w : 0), e.y + 4);
    } else if (e.tm > 420) e.gone = 1;
  },
});

// ── 追っ手(大家からくり・まねき猫) ──
registerEnt('roi', {
  // 文字の列が、出てくる位置(右の端)。文字は床のすぐ上の行に置く
  make: (d: D) => ({ x: d.x, y: d.y + T, w: 1, h: 1, solid: 0, tall: 1, k: d.k ?? 'ooya', st: 0, tm: 0, bx: d.x, vy: 0, v: 0 }),
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (!r) return;
    e.tm++;
    if (e.st === 0) {
      if (k.s.sec < e.sec) {
        e.tm = 0;
        return;
      }
      if (e.tm < (d.delay ?? 50)) return;
      e.st = 1;
      e.tm = 0;
      k.fx('robo_oi', e.x, e.y - 90, e.k === 'neko' ? 1 : 0);
    } else if (e.st === 1) {
      // 離れすぎたら足を速めて、いつも画面の端に見えるように
      const far = cxOf(r) - e.x > (d.back ?? 14) * T;
      // やられるたびに、少しずつ遅くなる(5回まで)
      const v = (d.spd ?? 1.6) * (far ? d.catchup ?? 2 : 1) * (1 - 0.07 * Math.min(5, k.s.fails));
      e.v += (v - e.v) * 0.06;
      e.x += e.v;
      if (Math.floor(e.tm / 26) !== Math.floor((e.tm - 1) / 26)) k.fx('robo_oiashi', e.x - 60, e.y, e.k === 'neko' ? 1 : 0);
      if (d.fall !== undefined && e.x > e.bx + d.fall * T) {
        e.st = 2;
        e.tm = 0;
        k.fx('robo_ochiru', e.x - 60, e.y);
        return;
      }
      if (d.to !== undefined && e.x >= e.bx + d.to * T) {
        e.x = e.bx + d.to * T;
        e.st = 3;
        e.tm = 0;
        return;
      }
      if (cxOf(r) - 22 < e.x && !k.s.dead) breakRobo(k, r.mode === 'step' ? turnOwner(r) : r.leg, 'chase');
    } else if (e.st === 2) {
      e.vy += 0.3;
      e.y += e.vy;
      e.x += 1.2;
      if (e.tm > 120) e.gone = 1;
    }
  },
});
