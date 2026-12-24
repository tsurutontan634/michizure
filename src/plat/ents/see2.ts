// 3章 目の部品、その2(3-3〜3-5 で使う物)。役(see eye who)の決まりは rules/see.ts、板・とげ・舟は see.ts。
// 信号(ch)の名前はステージ全体で共通。区画ごとに違う名前('2a' など)にすること。ボタンの押しっぱなしは mode:'once'。
//
// ■ 3-3「え、無いけど?」
//   tatami  色畳とお題太鼓。文字=左端の畳の上面のタイル。w=3(1枚の幅) times=[270,240,270,240,270,240] drop=60 ch(6回耐えたら出し続ける)
//           kinds=[0,0,1,1,2,2](回ごとのお題の種類。長さが回数。0=役0に色 1=役1に番号 2=相方の分だけ見える)。省くと下の6回
//           2人とも畳に乗ると両脇(e.x の左隣と、右端の隣)に戸が立って始まり、終わると消える。畳の下は奈落(~)にしておく。
//           1・2回目 役0に太鼓が色で / 3・4回目 役1に番号で(役0には番号札が1つずれて見える)/ 5・6回目 相方のお題だけが見える。
//           盤面の値: e.st(0待ち 1お題 2落下 3終わり) e.r(回) e.tm(残り) e.cp(6枚の色) e.tp([役0の答え, 役1の答え]。番号の回は畳の番号) e.sv(色が食い違う役)
//           自動操作は safeMats(e, 役) で、その役が乗ってよい畳の番号の列を引ける
//   zure    残像の床。w=3 go=5(動くタイル数。負なら左へ) spd=1.6 wait=12 phase(0〜1) lag(周期に対する遅れ。数か、型ごとの配列) lagTo=遅れて見える役 lagMe:1(部屋の目が 'zure' の人に遅れて見える)
//           blink:[90,90] を付けると、動かずに 出る/消える(遅れも同じく効く)
//   miharu  見張り目玉。文字=目の中心。who=見張る役。from,to=見張る列の範囲(区画の列)。本人の画面ではずっと閉じて見える。
//           閉じる(90〜210)→ 半開き half:90 → 全開 open:60。全開の間に 0.5px/f より速く動いたのが合計 8f を超えるとやられる
//   dame    ダメ出し三択。文字=いちばん上の段の床の左端。w=18(3列に割る) n=5(段) gap=7(段の間) times=[300,270,240,220,210]。床は部品が作るので、地図では空けておく
//           段に2人そろうと時計が動く。だめな列は役0と役1に1つずつ(最後の段は片方に2つとも)。盤面の値 e.r(段) e.ok(正解の列0〜2) e.tm
//   分身は区画の opt.clones:1(5で「相方が3人」)。幻の板は ita の fake:1
// ■ 3-4「右ってどっち」(鏡は opt.mir。途中で替えるのは shoji の mir)
//   niko    二人箱 2x2。文字=左下のタイル。spd=1.3 to:[左の列, 右の列](左端が動ける範囲。区画の列)。2人が盤面で同じ向きに押す(相方の背中越しでもよい)と動く
//   omoshi  箱だけが押せる重いボタン。w=2 n=番号 hits=[[1回目の当たりの番号(型ごと)],[2回目…]] time=60 ch(当たりで出し続ける)。1回目の当たりは役0に、2回目は役1に見える
//   meji    目じるしの置物。kind:'daruma'|'neko'(絵だけ)。左右の代わりに呼び合う
//   kagami  合わせ鏡の頂上の床。w=4。2人とも乗ると鏡にひびが入り、割れて抜ける(ch を出し続ける)。鏡の絵は len(タイル)だけ下へのびる
//   yabu    矢の廊下。文字=上の廊下の左の戸のタイル(床のすぐ上)。w=13(左の戸から右の戸まで) row=6(下の廊下まで何行下か) h=2 volleys=10 ch(しのぎ切ったら) mir=役 at=6(6回目の予告から、鏡をこの役に替える)
//           上下に1人ずつ60f入ると、両端の戸が閉まる。矢と前ぶれは相方にだけ見える。向いている側の矢を戸板で受ける(Bでふんばらないと40px押され20f固まる)
//           solo=5(交互に1本ずつの回数。そのあとは上下同時) gaps=[200,170](それぞれの間)
//   koko    立つ所の印(絵だけ)。「ここに1人」。人がいると、その人の色で埋まる。r=6(左右に何タイルまでを、いると数えるか) ch(省くと位置で見る。信号) off(この信号が出たら消える。同じ区画の yabu が始まっても消える)
//   geta    鉄下駄の台(触れると履く)  getaoff 歯がすり減る所 w h(中に入ると脱げる)  maki まきびし w=1(下駄の人だけ平気)
//   suika   スイカ(固い)。肩車の上の人の B の棒で割れる。dy で高さを合わせる。目隠しと棒は区画の opt.oni:1
//   kyu     鏡の床(すり抜け板) w=2。opt.sym の軸で2人が左右対称の間だけ乗れる。ズレが24f続くと割れ、そろうと戻る。see も可
//   futa    渡し板。w=20 ch:[信号,信号]。全部そろうと、軋んでから落ちる
//   hangu   半分の具。2つ置く(n=具の通し番号 0〜2。ほかの具は * でなく { t:'gu', n:… } と番号を書く)。45f以内に両方に触れると、具1個ぶん
//   gasa    相合い傘。文字=縦穴の内側の左上。w=20(内幅) n=9(とげの棚) gap=16 first=16(最初の棚まで) open=[2,6,11](口の左端の候補) ow=7(口の幅)
//           spds=[3,3.2,3.4](3段ごと) mir={3:役,6:役}(その段を抜けたら鏡を替える) len=(着地する行)。2人が触れると開いて落ち始める。
//           棚と口は部品が描いて判定する。口が見えるのは、段ごとに役0→役1→…と交代。盤面の値 e.k(抜けた段) e.g(口の番号の列) e.vx。着くと ch を出す
// ■ 3-5「大目玉をくらう」
//   nemuri  寝ている大目玉(固い。文字=左下) w=7 h=7 past(2人ともこの列を越えたら起きて ch を出す)。乗ると鳴子1回ぶん、3回で起きて2人ともやられる
//   naruko  鳴子 see。触れると1回鳴る(1つにつき1回だけ)
//   oome    追ってくる大目玉。文字=床のすぐ上のタイル(ここから出発)。spd gap(遅い方の人との差、タイル) fast(差が開いたとき) to(ここまで。タイル) pond:[列,行](屋根の端で池へ落ちる) delay=40 ch(省くと区画に入ったら) r=3.2。円に触れるか、中心より後ろに取り残されるとやられる(上の階の人も)
//   mado    部屋の目。文字=部屋の左端の障子(下端のタイル) len=部屋の長さ(タイル) h=5 me='yami'|'kagami'|'bunshin'|'zure'|'' room=番号(1〜)。
//           中にいる人の目がその状態になる。toge と yuka に room:番号 を付けると、その部屋の中にいる人にだけ見えなくなる
//   omukae  お迎えの傘(取っ手 2x2。文字=左下)。先の人は45fで手が滑る。その間にもう1人がつかむと、開いてステージクリア
//   目玉交換は区画の opt.trade:1。踏み板を相方にだけ見せるのは、基本の btn に see を付ける
// ■ 設計の区画と、使う部品(確認済み。足りない物は無いはず)
//   3-3① ita(see) と ita fake:1、本物は stay:180 back:120、pos で144型  ② tatami  ③ zure(床1・3は lagTo:1、床2は blink で lagTo:0、床4は go:-4 lagTo:0) pats:3 と lag:[.4,.5,.6]
//      ④ miharu を2つ(who:0 と who:1)+ 基本のベルトと氷  ⑤ dame と opt.clones
//   3-4① niko omoshi×4(hit は番号の配列、eye は1回目0・2回目1)+ 基本の logic と door  ② yabu(mir:0 at:6) opt.mir:1 opt.tate:1  ③ geta maki getaoff suika hari opt.oni
//      ④ kyu opt.sym opt.mir、頂上は基本の zone → door で床を抜く、具は hangu  ⑤ gasa(mir:{3:0,6:1}) opt.mir:1
//   3-5① ita naruko nemuri  ② oome yuka(holes see) toge ita  ③ oome btn(see) door kui(see hh:64) yuka(see)  ④ oome mado×5 yuka(room) toge(room) zure(go:6 spd:2 wait:10 lag:.5 lagMe:1)
//      ⑤ oome opt.trade yuka toge  ⑥ oome omukae
//   目の札(opt.eyes)の名前は、look/see.ts の ICON と look/see2.ts の icons2
//   注意 dx dy pos は、どの部品でも「置く場所のずらし」。動く幅は go / path / len と書く
import { approach, clamp, len } from '../../core/dmath.ts';
import { rndInt } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import { moveSolid, overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { EntDef } from '../level.ts';
import type { Ent, Hero, PlatState } from '../state.ts';
import { eyeOf, killUnseen, seeOf, setEye, setMirror } from '../rules/see.ts';
import { reachLantern } from '../flow.ts';
import { takeGu } from './base.ts';

type Who = 0 | 1;
const WHO: Who[] = [0, 1];
const mid = (h: Hero): number => h.x + h.w / 2;
const feet = (h: Hero): number => h.y + h.h;
const stands = (h: Hero, e: Ent): boolean => !h.gone && h.on === 2 && h.onId === e.id;
/** i がやられた。見えていたのは相方だけ */
const blameMate = (k: Ctx, i: Who, why: string): void => {
  if (!k.s.dead && !k.s.clearT) k.s.st.misu[1 - i]++;
  k.kill(i, why, (1 - i) as Who);
};
const shuffle3 = (k: Ctx): number[] => {
  const a = [0, 1, 2];
  for (let i = 2; i > 0; i--) {
    const j = rndInt(k.s, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ── 3-3② 色畳 ──
export const MAT_TIMES = [270, 240, 270, 240, 270, 240];
/** その役が乗ってよい畳(0〜5) */
export function safeMats(e: Ent, role: Who): number[] {
  if (e.kd === 1) return [e.tp[0]];
  return [0, 1, 2, 3, 4, 5].filter((i) => e.cp[i] === e.tp[role]);
}
const KINDS = [0, 0, 1, 1, 2, 2];
function newRound(e: Ent, k: Ctx): void {
  e.cp = [...shuffle3(k), ...shuffle3(k)];
  e.kd = (k.def(e).kinds ?? KINDS)[e.r];
  const a = e.kd === 1 ? rndInt(k.s, 6) : rndInt(k.s, 3);
  e.tp = [a, e.kd === 2 ? (a + 1 + rndInt(k.s, 2)) % 3 : a];
  e.st = 1;
  e.tm = (k.def(e).times ?? MAT_TIMES)[e.r];
  k.fx('see_taiko', e.x + e.w / 2, e.y - 6 * T, 0, e.kd);
}
registerEnt('tatami', {
  make: (d) => ({ w: T * (d.w ?? 3) * 6, h: T * 0.75, solid: 0, st: 0, r: 0, tm: 0, kd: 0, cp: [0, 1, 2, 1, 2, 0], tp: [0, 0], sv: 0, sw: 0, ids: [] as number[], ga: [] as number[], wide: 1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    if (!e.ids.length) {
      for (let i = 0; i < 6; i++) e.ids.push(k.spawn('tatamiP', { x: e.x + (i * e.w) / 6, y: e.y, w: e.w / 6, h: e.h, solid: 1, i, own: e.id, sec: e.sec }).id);
      e.sv = rndInt(s, 2);
      e.sw = rndInt(s, 3);
    }
    if (e.st === 3) return;
    if (e.st === 0) {
      if (!s.h.every((h) => !h.gone && h.x > e.x + 3 && h.x + h.w < e.x + e.w - 3 && h.y < e.y + T && h.y > e.y - 5 * T)) return;
      for (const x of [e.x - T, e.x + e.w]) e.ga.push(k.spawn('kakoi', { x, y: e.y - 6 * T, w: T, h: 6 * T, solid: 1, sec: e.sec, own: e.id }).id);
      k.fx('door_close', e.x + e.w / 2, e.y - T);
      e.tm = 50;
      e.st = 4;
      return;
    }
    if (--e.tm > 0) {
      if (e.st === 1 && e.tm <= 90 && e.tm % 30 === 0) k.fx('tick', e.x + e.w / 2, e.y - 6 * T);
      return;
    }
    if (e.st === 4) newRound(e, k);
    else if (e.st === 1) {
      const on = (i: number): Who[] => WHO.filter((w) => stands(s.h[w], mat(s, e, i)!) || (s.h[w].on === 3 && stands(s.h[1 - w], mat(s, e, i)!)));
      const ok = [safeMats(e, 0), safeMats(e, 1)];
      let bad = 0;
      for (let i = 0; i < 6; i++) {
        const here = on(i);
        // だれかの答えで、しかも、乗っている全員がそこに乗ってよい
        if ((ok[0].includes(i) || ok[1].includes(i)) && here.every((w) => ok[w ^ s.swap].includes(i))) continue;
        mat(s, e, i)!.solid = 0;
        if (here.length) bad = 1;
      }
      e.st = 2;
      e.tm = d.drop ?? 60;
      k.fx(bad ? 'mat_bad' : 'mat_ok', e.x + e.w / 2, e.y);
    } else {
      for (let i = 0; i < 6; i++) mat(s, e, i)!.solid = 1;
      if (++e.r < (d.kinds ?? KINDS).length) newRound(e, k);
      else {
        e.st = 3;
        for (const q of s.e) if (e.ga.includes(q.id)) q.gone = 1;
        k.fx('see_bell', e.x + e.w / 2, e.y - 3 * T);
      }
    }
  },
  on: (e) => e.st === 3,
});
const mat = (s: PlatState, e: Ent, i: number): Ent | undefined => s.e.find((q) => q.id === e.ids[i]);
registerEnt('tatamiP', {});
registerEnt('kakoi', {});

// ── 3-3③ 残像の床 ──
/** 時刻 t の位置(px のずれ)と、出ているか */
export function zureAt(d: EntDef, t: number): [number, number] {
  if (d.blink) {
    const [a, b] = d.blink as [number, number];
    const q = (((t % (a + b)) + a + b) % (a + b));
    return [0, q < a ? 1 : 0];
  }
  const D = Math.abs(d.go ?? 5) * T;
  const go = D / (d.spd ?? 1.6);
  const w = d.wait ?? 12;
  const c = 2 * (go + w);
  const q = ((t % c) + c) % c;
  const u = q < w ? 0 : q < w + go ? (q - w) * (d.spd ?? 1.6) : q < 2 * w + go ? D : D - (q - 2 * w - go) * (d.spd ?? 1.6);
  return [u * Math.sign(d.go ?? 5), 1];
}
export const zureCycle = (d: EntDef): number => (d.blink ? d.blink[0] + d.blink[1] : 2 * ((Math.abs(d.go ?? 5) * T) / (d.spd ?? 1.6) + (d.wait ?? 12)));
/** 遅れ(フレーム) */
export const zureLag = (d: EntDef, pat: number): number => Math.round(zureCycle(d) * (Array.isArray(d.lag) ? d.lag[pat % d.lag.length] : d.lag ?? 0));
registerEnt('zure', {
  make: (d) => ({ x: d.x + zureAt(d, (d.phase ?? 0) * zureCycle(d))[0], w: T * (d.w ?? 3), h: d.full ? T : 14, solid: d.full ? 1 : 2, bx: d.x, t0: Math.round((d.phase ?? 0) * zureCycle(d)), pt: 1, on2: 1, wide: 1 }),
  step(e, k) {
    const d = k.def(e);
    e.t0 = (e.t0 + 1) % 1000000;
    const [x, v] = zureAt(d, e.t0);
    e.dx = e.dy = 0;
    if (d.blink) {
      if (v !== e.on2) k.fx(v ? 'zure_on' : 'zure_off', e.x + e.w / 2, e.y, 0, e.w);
      e.on2 = v;
      e.solid = v ? (d.full ? 1 : 2) : 0;
      return;
    }
    e.dx = e.bx + x - e.x;
    if (e.dx) moveSolid(k.s, k.lv, e, e.dx, 0);
  },
});

// ── 3-3④ 見張り目玉 ──
registerEnt('miharu', {
  make: () => ({ w: T, h: T, solid: 0, st: 0, tm: 120, mv: 0, lx: 0, ly: 0, hot: 0, wide: 1, tall: 1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const i = eyeOf(s, d.who ?? 0);
    const h = s.h[i];
    const x0 = k.lv.secs[e.sec].x;
    const inside = s.sec === e.sec && !h.gone && mid(h) > x0 + (d.from ?? 0) * T && mid(h) < x0 + (d.to ?? 999) * T;
    const v = Math.max(Math.abs(h.x - e.lx), Math.abs(h.y - e.ly));
    e.lx = h.x;
    e.ly = h.y;
    if (s.sec !== e.sec) return;
    if (--e.tm <= 0) {
      e.st = (e.st + 1) % 3;
      e.mv = 0;
      e.tm = e.st === 0 ? 90 + rndInt(s, 5) * 30 : e.st === 1 ? d.half ?? 90 : d.open ?? 60;
      if (e.st === 1) k.fx('eye_half', e.x, e.y, i);
      if (e.st === 2) k.fx('eye_open', e.x, e.y, i);
    }
    if (e.st !== 2 || !inside) return;
    // 全開。体が動いたら数える
    if (v > 0.5 && ++e.mv > 8) {
      k.fx('eye_beam', e.x + T / 2, e.y + T / 2, i);
      e.hot = 1;
      blameMate(k, i, 'beam');
    }
  },
});

// ── 3-3⑤ ダメ出し三択 ──
export const DAME_TIMES = [300, 270, 240, 220, 210];
registerEnt('dame', {
  // st 0=そろうのを待つ 1=時計 2=つぶれた 3=落ちる 4=終わり  bad=[役0に見えるだめな列, 役1に…]  one=最後の段で2つとも見える役
  make: (d) => ({ w: T * (d.w ?? 18), h: T, solid: 0, st: 0, r: 0, tm: 0, ok: 0, bad: [0, 1], one: -1, ids: [] as number[], tall: 1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const n = d.n ?? 5;
    const cw = e.w / 3;
    if (!e.ids.length)
      for (let r = 0; r < n; r++) for (let c = 0; c < 3; c++) e.ids.push(k.spawn('dameF', { x: e.x + c * cw, y: e.y + r * (d.gap ?? 7) * T, w: cw, h: T, solid: 1, c, r, own: e.id, sec: e.sec }).id);
    if (e.st === 4 || s.sec !== e.sec) return;
    const y = e.y + e.r * (d.gap ?? 7) * T;
    if (e.st === 0) {
      if (!s.h.every((h) => h.on !== 0 && feet(h) <= y + 2 && feet(h) > y - 3 * T)) return;
      const q = shuffle3(k);
      e.ok = q[2];
      e.bad = [q[0], q[1]];
      e.one = e.r === n - 1 ? rndInt(s, 2) : -1;
      e.tm = (d.times ?? DAME_TIMES)[e.r];
      e.st = 1;
      k.fx('dame_go', e.x + e.w / 2, y - 4 * T, e.r);
      return;
    }
    if (--e.tm > 0) {
      if (e.st === 1 && e.tm <= 90 && e.tm % 30 === 0) k.fx('tick', e.x + e.w / 2, y - 4 * T);
      return;
    }
    if (e.st === 1) {
      e.st = 2;
      e.tm = 20;
      k.stop(4);
      k.fx('dame_press', e.x + e.w / 2, y, e.ok, cw);
      for (const i of WHO) {
        const h = s.h[i];
        const role = (i ^ s.swap) as Who;
        const c = e.bad.findIndex((q: number) => h.x + h.w > e.x + q * cw + 6 && h.x < e.x + (q + 1) * cw - 6 && feet(h) > y - 5 * T && feet(h) < y + 8);
        if (c < 0) continue;
        const seen = e.one >= 0 ? e.one === role : c === role;
        if (seen) k.kill(i, 'crush');
        else blameMate(k, i, 'crush');
      }
    } else if (e.st === 2) {
      const f = s.e.find((q) => q.id === e.ids[e.r * 3 + e.ok]);
      if (f) f.gone = 1;
      k.fx('dame_fall', e.x + (e.ok + 0.5) * cw, y, 0, cw);
      e.st = 0;
      if (++e.r >= n) e.st = 4;
    }
  },
  on: (e) => e.st === 4,
});
registerEnt('dameF', {});

// ── 3-4① 二人箱 ──
registerEnt('niko', {
  make: (d, lv) => ({ x: d.x, y: d.y - T * ((d.h ?? 2) - 1), w: T * (d.w ?? 2), h: T * (d.h ?? 2), solid: 1, bx: d.x, sec0: lv ? 0 : 0, tug: 0, dir: 0 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const x = seeOf(s);
    const x0 = k.lv.secs[e.sec].x;
    // 押している向き。箱に触れているか、箱に触れて押している相方の背中を押している
    const near = (h: Hero, dir: number): boolean => h.on !== 0 && feet(h) > e.y + 4 && feet(h) < e.y + e.h + 6 && (dir > 0 ? Math.abs(h.x + h.w - e.x) < 3 : Math.abs(h.x - e.x - e.w) < 3);
    const push = WHO.map((i) => (x.dir[i] && near(s.h[i], x.dir[i]) ? x.dir[i] : 0));
    for (const i of WHO) {
      const h = s.h[i];
      const o = s.h[1 - i];
      if (push[i] || !x.dir[i] || !push[1 - i] || !h.on || Math.abs(h.y - o.y) > 6) continue;
      if (x.dir[i] === push[1 - i] && (x.dir[i] > 0 ? Math.abs(h.x + h.w - o.x) < 3 : Math.abs(h.x - o.x - o.w) < 3)) push[i] = x.dir[i];
    }
    const sum = push[0] + push[1];
    e.tug = push[0] && push[1] && !sum ? e.tug + 1 : 0;
    if (e.tug % 40 === 20) k.fx('niko_tug', e.x + e.w / 2, e.y);
    e.dir = 0;
    if (Math.abs(sum) === 2) {
      const lo = d.to ? x0 + d.to[0] * T : -1e9;
      const hi = d.to ? x0 + d.to[1] * T : 1e9;
      const nx = clamp(e.x + Math.sign(sum) * (d.spd ?? 1.3), lo, hi);
      const dx = nx - e.x;
      if (dx) {
        e.dir = Math.sign(dx);
        moveSolid(s, k.lv, e, dx, 0);
        if (s.f % 14 === 0) k.fx('niko_go', e.x + e.w / 2 - (e.dir * e.w) / 2, e.y + e.h);
      }
    } else if (sum && s.f % 40 === 0) k.fx('niko_alone', e.x + e.w / 2, e.y);
  },
});
/** 今、何回目か(0〜) */
export const omoshiRound = (s: PlatState, e: Ent): number => s.e.filter((q) => q.t === 'omoshi' && q.sec === e.sec && q.st).length;
/** 今の回の当たりのボタンか */
export function omoshiHit(s: PlatState, e: Ent, d: EntDef): boolean {
  const q = (d.hits as number[][])[omoshiRound(s, e)];
  return !!q && !e.st && q[(s.pat[e.sec] ?? 0) % q.length] === d.n;
}
registerEnt('omoshi', {
  make: (d) => ({ x: d.x + 3, y: d.y + T - 9, w: T * (d.w ?? 2) - 6, h: 9, solid: 0, tm: 0, st: 0, down: 0, no: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.no > 0) e.no--;
    const b = k.s.e.find((q) => q.t === 'niko' && !q.gone && Math.abs(q.x + q.w / 2 - e.x - e.w / 2) < 11 && Math.abs(q.y + q.h - e.y - e.h) < 4);
    if (!b) {
      e.down = e.tm = 0;
      return;
    }
    if (!e.down) k.fx('switch_on', e.x + e.w / 2, e.y);
    e.down = 1;
    if (e.st || ++e.tm !== (d.time ?? 60)) return;
    const hit = omoshiHit(k.s, e, d);
    if (hit) e.st = 1;
    else e.no = 40;
    k.fx(hit ? 'see_bell' : 'omoshi_no', e.x + e.w / 2, e.y - 2 * T);
  },
  on: (e) => !!e.st,
});

// ── 3-4② 矢の廊下 ──
const VOL = (n: number, d: EntDef): { pre: number; v: number; gap: number } => (n < (d.solo ?? 5) ? { pre: 60, v: 2.67, gap: d.gaps?.[0] ?? 200 } : { pre: 50, v: 3.2, gap: d.gaps?.[1] ?? 170 });
registerEnt('yabu', {
  // st 0=入るのを待つ 1=撃ち合い 2=終わり  q=前ぶれの列 [{r:廊下, d:向き, t:残り}]
  make: (d) => ({ w: T * (d.w ?? 13), h: T, solid: 0, st: 0, n: 0, tm: 0, q: [] as { r: number; d: number; t: number }[], ga: [] as number[], wide: 1, tall: 1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    if (e.st === 2 || s.sec !== e.sec) return;
    const H = T * (d.h ?? 2);
    const fy = [e.y + T, e.y + T + (d.row ?? 6) * T];
    const row = (h: Hero): number => (h.x > e.x + T + 2 && h.x + h.w < e.x + e.w - T - 2 ? fy.findIndex((y) => feet(h) < y + 4 && feet(h) > y - H - 4) : -1);
    const r0 = row(s.h[0]);
    const r1 = row(s.h[1]);
    if (e.st === 0) {
      e.tm = r0 >= 0 && r1 >= 0 && r0 !== r1 ? e.tm + 1 : 0;
      if (e.tm < 60) return;
      for (const y of fy) for (const x of [e.x, e.x + e.w - T]) e.ga.push(k.spawn('yabuD', { x, y: y - H, w: T, h: H, solid: 1, sec: e.sec, own: e.id, r: y === fy[0] ? 0 : 1, dr: x === e.x ? 1 : -1 }).id);
      k.fx('door_close', e.x + e.w / 2, e.y);
      e.st = 1;
      e.tm = 70;
      return;
    }
    for (const q of e.q) {
      if (--q.t !== 0) continue;
      const i = (r0 === q.r ? 0 : 1) as Who;
      const v = VOL(e.n - 1, d).v;
      k.spawn('ya', { x: q.d > 0 ? e.x + T - 6 : e.x + e.w - T - 24, y: fy[q.r] - H + 4, w: 30, h: H - 8, vx: q.d * v, i, see: (1 - i) ^ s.swap, sec: e.sec, pt: 1, end: q.d > 0 ? e.x + e.w - T : e.x + T });
      k.fx('ya_shot', q.d > 0 ? e.x + T : e.x + e.w - T, fy[q.r] - T, i, q.d);
    }
    e.q = e.q.filter((q: { t: number }) => q.t > 0);
    if (--e.tm > 0) return;
    const N = d.volleys ?? 10;
    if (e.n >= N) {
      if (s.e.some((q) => q.t === 'ya' && !q.gone)) return;
      e.st = 2;
      for (const q of s.e) if (e.ga.includes(q.id)) q.gone = 1;
      k.fx('see_bell', e.x + e.w / 2, e.y);
      return;
    }
    const v = VOL(e.n, d);
    for (const r of e.n < (d.solo ?? 5) ? [e.n % 2] : [0, 1]) e.q.push({ r, d: rndInt(s, 2) ? 1 : -1, t: v.pre });
    e.n++;
    if (d.mir !== undefined && e.n === (d.at ?? 6)) setMirror(k, eyeOf(s, d.mir));
    e.tm = v.gap;
    k.fx('ya_pre', e.x + e.w / 2, e.y);
  },
  on: (e) => e.st === 2,
});
registerEnt('yabuD', {});
registerEnt('ya', {
  step(e, k) {
    e.x += e.vx;
    if (e.vx > 0 ? e.x + e.w >= e.end : e.x <= e.end) {
      e.gone = 1;
      k.fx('ya_stick', e.vx > 0 ? e.end : e.end, e.y + e.h / 2, 0, Math.sign(e.vx));
    }
  },
  touch(e, h, i, k) {
    if (e.gone) return;
    const dir = Math.sign(e.vx);
    if (h.face === -dir) {
      e.gone = 1;
      const brace = !!(k.pads[i].held & BTN.B) || h.grab === 2;
      k.fx('ya_block', h.x + (dir > 0 ? -4 : h.w + 4), h.y + h.h / 2, i, dir);
      if (!brace) {
        h.vx = dir * 6.4;
        h.lock = 20;
      } else k.fx('brace', mid(h), feet(h), i);
    } else killUnseen(k, e, i, 'arrow');
  },
});

// ── 3-4③ 鉄下駄 ──
registerEnt('geta', {
  make: () => ({ w: T, h: T, solid: 0, st: 0 }),
  touch(e, _h, i, k) {
    const x = seeOf(k.s);
    // alt: もう履いた人は、足が痛いので履けない(次は相方の番)
    if (e.st || x.geta >= 0 || (k.def(e).alt && x.getaWas === i)) return;
    e.st = 1;
    x.geta = x.getaWas = i;
    k.fx('geta_on', e.x + T / 2, e.y + T, i);
  },
});
registerEnt('getaoff', {
  // この列まで来ると、歯がすり減って脱げる(跳び越えても同じ)。1回だけなので、次に履いた人は脱がされない
  make: (d) => ({ w: T * (d.w ?? 1), h: T, solid: 0, st: 0 }),
  step(e, k) {
    const i = seeOf(k.s).geta;
    if (e.st || i < 0) return;
    const h = k.s.h[i as Who];
    if (!h.on || h.on === 3 || h.x < e.x) return;
    seeOf(k.s).geta = -1;
    e.st = 1;
    k.fx('geta_off', mid(h), feet(h), i);
  },
});
registerEnt('maki', {
  make: (d) => ({ x: d.x + 3, y: d.y + T / 2, w: T * (d.w ?? 1) - 6, h: T / 2, solid: 0 }),
  touch(e, h, i, k) {
    if (seeOf(k.s).geta !== i) k.kill(i, 'spike');
    else if (h.on && Math.abs(h.vx) > 1 && k.s.f % 10 === 0) k.fx('geta_step', mid(h), feet(h), i);
    void e;
  },
});
registerEnt('suika', {
  make: (d) => ({ x: d.x + 1, y: d.y + 1, w: 30, h: 30, solid: 1, wob: 0 }),
  step(e, k) {
    if (e.wob > 0) e.wob--;
    const x = seeOf(k.s);
    for (const i of WHO) {
      const h = k.s.h[i];
      if (h.on === 3 && Math.abs(h.x + (h.face > 0 ? h.w : 0) - (h.face > 0 ? e.x : e.x + e.w)) < 2 && e.wob === 0) {
        e.wob = 30;
        k.fx('see_bonk', e.x + e.w / 2, e.y + e.h / 2, i);
      }
      if (!x.bp[i]) continue;
      const reach = h.face > 0 ? e.x - h.x - h.w : h.x - e.x - e.w;
      if (reach > -12 && reach < 1.2 * T && Math.abs(e.y + e.h / 2 - h.y - h.h / 2) < 1.2 * T) {
        e.gone = 1;
        k.stop(4);
        k.fx('suika_pop', e.x + e.w / 2, e.y + e.h / 2, i, h.face);
      }
    }
  },
});

// ── 3-4④ 鏡の床 ──
registerEnt('kyu', {
  make: (d) => ({ w: T * (d.w ?? 2), h: 14, solid: 2, st: 0 }),
  step(e, k) {
    const bad = seeOf(k.s).sym >= 24 && k.s.sec === e.sec ? 1 : 0;
    if (bad !== e.st) k.fx(bad ? 'kyu_break' : 'kyu_back', e.x + e.w / 2, e.y, 0, e.w);
    e.st = bad;
    e.solid = bad ? 0 : 2;
  },
});
registerEnt('hangu', {
  make: () => ({ w: T, h: T, solid: 0, tm: 0, by: 0 }),
  step(e, k) {
    if (e.tm > 0) e.tm--;
    if (!e.tm) return;
    const o = k.s.e.find((q) => q.t === 'hangu' && q.id !== e.id && !q.gone && q.tm > 0);
    if (!o) return;
    takeGu({ ...e, n: k.def(e).n ?? 0, gone: 0 } as Ent, e.by, k);
    e.gone = o.gone = 1;
  },
  touch(e, _h, i, k) {
    if (e.gone) return;
    if (!e.tm) k.fx('hangu', e.x + T / 2, e.y + T / 2, i);
    e.tm = 45;
    e.by = i;
  },
});

// 合わせ鏡の頂上。2人そろうと、鏡が割れて床が抜ける
registerEnt('kagami', {
  make: (d) => ({ w: T * (d.w ?? 4), h: T * 0.75, solid: 1, st: 0, tm: 0, tall: 1 }),
  step(e, k) {
    if (e.st === 0) {
      if (!k.s.h.every((h) => stands(h, e))) return;
      e.st = 1;
      e.tm = 50;
      k.fx('kagami_hibi', e.x + e.w / 2, e.y);
    } else if (e.st === 1) {
      if (e.tm === 25) k.fx('kagami_hibi', e.x + e.w / 2, e.y);
      if (--e.tm > 0) return;
      e.st = 2;
      e.solid = 0;
      k.stop(6);
      k.fx('kagami_break', e.x + e.w / 2, e.y);
    } else e.tm++;
  },
  on: (e) => e.st === 2,
});
registerEnt('meji', {});
// 立つ所の印。「上と下に1人ずつ」を、字でなく場所で見せる
registerEnt('koko', {
  make: () => ({ solid: 0, who: 0, done: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    e.done = s.sec !== e.sec || (d.off !== undefined && k.sig(d.off) > 0) || s.e.some((q) => q.t === 'yabu' && q.sec === e.sec && q.st > 0) ? 1 : 0;
    e.who = 0;
    for (const i of WHO) if (!s.h[i].gone && Math.abs(mid(s.h[i]) - e.x - T / 2) < (d.r ?? 6) * T && Math.abs(feet(s.h[i]) - e.y - T) < T * 1.6) e.who |= 1 << i;
    if (d.ch !== undefined && !(k.sig(d.ch) > 0)) e.who = 0;
  },
});
// 夜明け。区画に入ってから、だんだん明るくなる(絵だけ)
registerEnt('me_asa', {
  make: () => ({ solid: 0, wide: 1, tall: 1, tm: 0 }),
  step(e, k) {
    if (k.s.sec === e.sec) e.tm++;
  },
});
// 渡し板。左右に1人ずつ立つと、軋んでから落ちる
registerEnt('futa', {
  make: (d) => ({ w: T * (d.w ?? 1), h: T * 0.75, solid: 1, st: 0, tm: 0, wide: 1 }),
  step(e, k) {
    if (e.st === 0 && (k.def(e).ch as string[]).every((c) => k.sig(c) > 0)) {
      e.st = 1;
      e.tm = 40;
      k.fx('crumble', e.x + e.w / 2, e.y);
    } else if (e.st === 1 && --e.tm <= 0) {
      e.st = 2;
      e.solid = 0;
      for (let i = 0; i < 5; i++) k.fx('break', e.x + (e.w * (i + 0.5)) / 5, e.y + 8, 0, e.w / 5);
    }
  },
});

// ── 3-4⑤ 相合い傘 ──
export const GASA = { w: 4 * T, h: 3 * T, hit: 3.6 * T };
registerEnt('gasa', {
  make: (d) => ({ x: d.x + ((d.w ?? 20) * T) / 2 - GASA.w / 2, y: d.y, w: GASA.w, h: GASA.h, solid: 0, st: 0, bx: d.x, by: d.y, vx: 0, k: 0, g: [] as number[], pt: 1, tm: 0, tall: 1, wide: 1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const x = seeOf(s);
    const W = (d.w ?? 20) * T;
    const n = d.n ?? 9;
    // 灯籠がともってから並びを決める(やり直すたびに変わる)。2人とも傘の下に落ちてきたら、灯籠もともる
    if (s.sec === e.sec - 1 && s.h.every((h) => !h.gone && h.on !== 0 && overlap(h, e))) reachLantern(k, e.sec);
    if (s.sec !== e.sec) return;
    if (!e.g.length) {
      // 口の並び。同じ口は2段まで。真ん中より後ろの段は中に寄せる(5段目は左か右、6段目は中)
      for (let q = 0; q < n; q++) {
        let v = q === 4 ? rndInt(s, 2) * 2 : q === 5 ? 1 : rndInt(s, 3);
        if (q > 1 && q !== 4 && q !== 5 && e.g[q - 1] === v && e.g[q - 2] === v) v = (v + 1 + rndInt(s, 2)) % 3;
        e.g.push(v);
      }
      // 具は、5段目の口の外側の壁ぎわ
      for (const q of s.e) if (q.t === 'gu' && q.sec === e.sec) q.x = e.g[4] === 0 ? e.bx + 20 : e.bx + W - 44;
      e.tm = 40;
    }
    if (e.st === 0 && e.tm > 0) {
      e.tm--;
      return;
    }
    if (e.st === 0) {
      if (!s.h.every((h) => !h.gone && overlap(h, { x: e.x - 6, y: e.y - 6, w: e.w + 12, h: e.h + 12 }))) return;
      e.st = 1;
      e.tm = 0;
      const l = s.h[0].x < s.h[1].x ? 0 : 1;
      e.l = l;
      x.ride = [e.id, e.id];
      for (const h of s.h) h.vx = h.vy = 0;
      k.fx('gasa_open', e.x + e.w / 2, e.y);
    }
    if (e.st !== 1) return;
    const sum = x.dir[0] + x.dir[1];
    e.vx = approach(e.vx, Math.abs(sum) === 2 ? Math.sign(sum) * 3.6 : sum * 1.2, 0.25);
    const nx = clamp(e.x + e.vx, e.bx, e.bx + W - e.w);
    if (nx !== e.x + e.vx) e.vx = 0;
    e.x = nx;
    const spd = (d.spds ?? [3, 3.2, 3.4])[Math.min(2, Math.floor(e.k / 3))];
    e.tm = Math.min(e.tm + 1, 40);
    e.y += (spd * e.tm) / 40;
    for (const i of WHO) {
      const h = s.h[i];
      h.x = e.x + e.w / 2 + (i === e.l ? -34 : 8);
      h.y = e.y + e.h - h.h - 4;
      h.vx = e.vx;
      h.vy = 0;
      h.on = 1;
      if (x.dir[i]) h.face = x.dir[i] > 0 ? 1 : -1;
    }
    const y = shelfY(e, d, e.k);
    if (e.k < n) {
      if (e.y + e.h > y + 8 && e.y < y + T) {
        const a = e.bx + (d.open ?? [2, 6, 11])[e.g[e.k]] * T;
        const l = e.x + (e.w - GASA.hit) / 2;
        if (l < a || l + GASA.hit > a + (d.ow ?? 7) * T) {
          const blind = eyeOf(s, (1 - (e.k % 2)) as Who);
          k.fx('gasa_rip', e.x + e.w / 2, e.y);
          blameMate(k, blind, 'spike');
          return;
        }
      } else if (e.y >= y + T) {
        e.k++;
        k.fx('gasa_pass', e.x + e.w / 2, e.y, e.k);
        const m = d.mir?.[e.k];
        if (m !== undefined) setMirror(k, (m ^ s.swap) as Who);
      }
    }
    if (e.y + e.h >= e.by + (d.len ?? (d.first ?? 16) + n * (d.gap ?? 16) + 6) * T) {
      e.st = 2;
      x.ride = [-1, -1];
      k.fx('gasa_end', e.x + e.w / 2, e.y + e.h);
    }
  },
  on: (e) => e.st === 2,
});
/** k 段目のとげの棚の上端(px) */
export const shelfY = (e: Ent, d: EntDef, n: number): number => e.by + ((d.first ?? 16) + n * (d.gap ?? 16)) * T;

// ── 3-5① 寝ている大目玉 ──
function ring(k: Ctx, x: number, y: number, i: Who): void {
  const e = k.s.e.find((q) => q.t === 'nemuri' && !q.gone);
  if (!e || e.st) return;
  e.n++;
  k.fx('naruko', x, y, i, e.n);
  if (e.n >= 3) {
    e.st = 1;
    e.tm = 45;
    k.fx('oome_wake', e.x + e.w / 2, e.y + e.h / 2);
  }
}
registerEnt('nemuri', {
  // st 0=寝ている 1=起きてにらむ(やられる) 2=くしゃみで起きた(追跡へ)
  make: (d) => ({ x: d.x + T / 2, y: d.y - T * ((d.h ?? 7) - 1), w: T * (d.w ?? 7), h: T * (d.h ?? 7), solid: 1, st: 0, n: 0, tm: 0, on2: 0, wide: 1 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    for (const i of WHO) {
      const up = stands(s.h[i], e);
      if (up && !(e.on2 & (1 << i))) ring(k, mid(s.h[i]), e.y, i);
      e.on2 = up ? e.on2 | (1 << i) : e.on2 & ~(1 << i);
    }
    if (e.st === 1 && --e.tm === 0) k.kill(0, 'stare', 2);
    if (e.st === 0 && s.sec > e.sec) e.gone = 1; // 追いかけっこの途中からやり直した
    if (e.st === 0 && s.sec === e.sec && d.past !== undefined && s.h.every((h) => h.x > k.lv.secs[e.sec].x + d.past * T)) {
      e.st = 2;
      e.tm = 0;
      k.fx('oome_sneeze', e.x + e.w / 2, e.y);
    }
    if (e.st === 2) {
      e.tm++;
      // 追いかけっこ(次の区画の oome)が始まったら、いなくなる
      if (s.sec !== e.sec && e.tm > 60) {
        e.gone = 1;
        k.fx('see_fog', e.x + e.w / 2, e.y + e.h / 2, 0, 1);
      }
    }
  },
  on: (e) => e.st === 2,
});
registerEnt('naruko', {
  make: (d) => ({ x: d.x + 5, y: d.y + 12, w: 22, h: 20, solid: 0, st: 0, wob: 0 }),
  step(e) {
    if (e.wob > 0) e.wob--;
  },
  touch(e, _h, i, k) {
    if (e.st) return;
    e.st = 1;
    e.wob = 50;
    ring(k, e.x + e.w / 2, e.y, i);
  },
});
registerEnt('oome', {
  make: (d) => {
    const r = (d.r ?? 3.2) * T;
    return { x: d.x - r, y: d.y + T - 2 * r, w: 2 * r, h: 2 * r, solid: 0, bx: d.x - r, go: 0, tm: 0, rot: 0, hot: 0, wide: 1, tall: 1 };
  },
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    if (!e.go) {
      if (d.ch !== undefined ? k.sig(d.ch) > 0 : s.sec === e.sec) {
        e.go = 1;
        // 前の区画の大目玉が、そのまま追いかけてくる
        for (const q of s.e) if (q.t === 'oome' && q.id !== e.id && q.go && !q.gone) {
          e.x = Math.min(e.x, q.x);
          q.gone = 1;
        }
        k.fx('oome_go', e.x + e.w, e.y + e.h / 2);
      }
      return;
    }
    if (++e.tm < (d.delay ?? 40)) return;
    if (d.pond) {
      // 勢い余って屋根から落ち、目薬の池へ。充血がとれて、すっきりした顔で浮いてくる
      const px = k.lv.secs[e.sec].x + d.pond[0] * T;
      const py = k.lv.secs[e.sec].y + d.pond[1] * T;
      if (e.x + e.w / 2 > px) {
        e.fall = (e.fall ?? 0) + 1;
        if (!e.wet) {
          e.vy = Math.min((e.vy ?? 0) + 0.4, 9);
          e.x += 1.6;
          e.y += e.vy;
          e.rot += 0.03;
          if (e.y + e.h / 2 > py) {
            e.wet = 1;
            k.fx('oome_splash', e.x + e.w / 2, py);
          }
        } else {
          e.wet++;
          e.y = approach(e.y, py - e.h * 0.98, 3);
          e.rot = approach(e.rot, Math.round(e.rot / 6.283185307) * 6.283185307, 0.08);
        }
        return;
      }
    }
    const back = Math.min(s.h[0].x, s.h[1].x);
    const far = back - e.x - e.w / 2 > (d.gap ?? 12) * T;
    e.hot = far ? 1 : 0;
    // 2人が傘で飛んだら、悔しくて全速力
    const mad = d.pond && s.e.some((q) => q.t === 'omukae' && q.st === 2);
    const nx = approach(e.x, e.bx + (d.to ?? 60) * T, mad ? 6 : far ? d.fast ?? 3 : d.spd ?? 2.3);
    e.rot += (nx - e.x) / (e.w / 2);
    e.x = nx;
    if (s.f % 22 === 0 && nx < e.bx + (d.to ?? 60) * T) k.fx('oome_roll', e.x + e.w / 2, e.y + e.h);
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    for (const i of WHO) {
      const h = s.h[i];
      // 追い越された人も、のがさない(二階の人は、床ごと突き破られる)
      if (!h.gone && h.x + h.w < cx) k.kill(i, 'chase');
      else if (!h.gone && len(clamp(cx, h.x, h.x + h.w) - cx, clamp(cy, h.y, h.y + h.h) - cy) < e.w / 2) k.kill(i, 'chase');
    }
  },
});

// ── 3-5④ 部屋の目 ──
registerEnt('mado', {
  make: (d) => ({ y: d.y + T - T * (d.h ?? 5), w: 8, x: d.x + T / 2 - 4, h: T * (d.h ?? 5), solid: 0, rip: [0, 0] }),
  step(e, k) {
    const { s } = k;
    if (s.sec !== e.sec) return;
    const d = k.def(e);
    for (const i of WHO) {
      const c = mid(s.h[i]) - e.x - 4;
      if (c <= 0 || c > (d.len ?? 10) * T) {
        if (d.room && seeOf(s).rm[i] === d.room) setEye(k, i, '', 0);
        continue;
      }
      if (!e.rip[i]) {
        e.rip[i] = 1;
        k.fx('see_shoji', e.x + 4, s.h[i].y + s.h[i].h / 2, i, 1);
      }
      setEye(k, i, d.me ?? '', d.room ?? 0);
    }
  },
});

// ── 3-5⑥ お迎えの傘 ──
registerEnt('omukae', {
  make: (d) => ({ y: d.y - T, w: T * 2, h: T * 2, solid: 0, st: 0, tm: 0, i: -1, no: 0, wide: 1, tall: 1 }),
  step(e, k) {
    const { s } = k;
    const x = seeOf(s);
    if (e.no > 0) e.no--;
    if (e.st === 1) {
      if (--e.tm <= 0) {
        x.ride[e.i as Who] = -1;
        k.fx('omukae_slip', e.x + T, e.y + T, e.i);
        e.st = 0;
        e.no = 30;
        e.i = -1;
      }
    } else if (e.st === 2) {
      e.tm++;
      // ふわりと浮いて、下で大目玉が池に落ちるのを見とどけてから、飛んでいく
      if (e.tm > 24) {
        e.vy = e.tm < 170 ? approach(e.vy ?? 0, e.tm < 110 ? 0.3 : 0.1, 0.05) : Math.min((e.vy ?? 0) + 0.08, 3);
        e.y -= e.vy;
        e.x += e.tm < 170 ? 0.35 : 1.1;
      }
      s.clearT = 1;
      if (e.tm >= 235) {
        s.over = 1;
        k.fx('goal', mid(s.h[0]), s.h[0].y);
      }
    }
    for (const i of WHO)
      if (x.ride[i] === e.id) {
        const h = s.h[i];
        h.x = e.x + T - h.w / 2 + (e.st === 2 ? (i === e.i ? -17 : 17) : 0);
        h.y = e.y + T * 0.9;
        h.vx = h.vy = 0;
        h.on = 0;
      }
  },
  touch(e, h, i, k) {
    const x = seeOf(k.s);
    if (x.ride[i] >= 0 || e.st === 2 || (e.no > 0 && e.st === 0)) return;
    x.ride[i] = e.id;
    h.vx = h.vy = 0;
    if (e.st === 0) {
      e.st = 1;
      e.i = i;
      e.tm = k.def(e).time ?? 45;
      k.fx('omukae_grab', e.x + T, e.y + T, i);
    } else {
      e.st = 2;
      e.tm = 0;
      k.stop(6);
      k.fx('omukae_open', e.x + T, e.y);
    }
  },
});
