// 縄の絵。藁に朱と青緑をより合わせた注連縄。たるみ・張り・ふるえ・焦げ・ぐいっの届く間を見せる。
// 縄の部品の絵は rope-ents.ts、敵と道具は rope-foe.ts、弁慶は rope-boss.ts、音と粒は rope-fx.ts
import { PAL, fade, mix } from '../../art/ink.ts';
import { keycap, text } from '../../art/ui.ts';
import { clamp } from '../../core/dmath.ts';
import { keyOf } from '../../game/labels.ts';
import { T } from '../consts.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import { registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Hero } from '../state.ts';
import { FEEL, ropeLen, ropeOf, tie } from '../rules/rope.ts';
import { BURN } from '../ents/rope-gear.ts';
import './rope-ents.ts';
import './rope-foe.ts';
import './rope-boss.ts';
import './rope-fx.ts';
import './rope-yu.ts';
import './rope-kushami.ts';

type C2D = CanvasRenderingContext2D;
const PI = Math.PI;
/** 結び目と巻きついた角を通る線に、たるみを足して、細かい点の列にする */
function points(k: LookCtx): [number, number][] {
  const { s } = k;
  const r = ropeOf(s)!;
  const end = (i: 0 | 1): [number, number] => {
    const t = tie(s.h[i]);
    return [t[0] + k.at[i].x - s.h[i].x, t[1] + k.at[i].y - s.h[i].y];
  };
  const base: [number, number][] = [end(0), ...r.wr.map((w) => [w.x, w.y] as [number, number]), end(1)];
  let len = 0;
  for (let i = 1; i < base.length; i++) len += Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]);
  const wind = Math.max(r.wind[0], r.wind[1]) / 7;
  const slack = Math.max(0, r.L - len) * (1 - wind * 0.8); // 引く前に、たるみがすっと無くなる
  const pull = Math.max(r.pull[0], r.pull[1]) / 14;
  const miss = Math.max(r.miss[0], r.miss[1]) / 22;
  const pts: [number, number][] = [base[0]];
  let run = 0;
  for (let i = 1; i < base.length; i++) {
    const [ax, ay] = base[i - 1];
    const [bx, by] = base[i];
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const share = len > 0 ? l / len : 1;
    const sag = Math.min(46, Math.sqrt(Math.max(0, slack * share) * (l + slack * share)) * 0.42) * (Math.abs(bx - ax) / (l + 1)) + Math.min(10, slack * 0.05);
    const nx = -(by - ay) / l;
    const ny = (bx - ax) / l;
    const n = Math.max(2, Math.ceil(l / 9));
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const u = (run + l * t) / Math.max(1, len);
      const hump = Math.sin(t * PI);
      // びりびり(決まった) と、だらんと大きな波(すかっ)
      const w = hump * (Math.sin(k.time * 90 + t * 9) * 3.4 * pull + Math.sin(u * 15 - k.time * 26) * 15 * miss * Math.sin(u * PI));
      const px = ax + (bx - ax) * t + nx * w;
      const y0 = ay + (by - ay) * t;
      let py = y0 + hump * sag * (1 - miss * 0.6) + ny * w;
      // たるんだ縄は、床の上に寝る(地面の中へ垂れない)
      const col = Math.floor(px / T);
      for (let r0 = Math.floor(y0 / T); r0 <= Math.floor(py / T); r0++) {
        const code = tileAt(k.lv, col, r0);
        if ((isSolidCode(code) || code === TL.ONEWAY) && y0 < r0 * T) {
          py = Math.min(py, r0 * T - 3);
          break;
        }
      }
      pts.push([px, py]);
    }
    run += l;
  }
  return pts;
}

function stroke(c: C2D, pts: [number, number][], w: number, col: string): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}
/** 我慢の残り。手元に出る小さな輪(どちらの画面にも出る) */
function gauge(c: C2D, x: number, y: number, u: number, who: number, t: number): void {
  const hot = u < 0.3;
  const sh = hot ? Math.sin(t * 50) * 1.6 : 0;
  c.save();
  c.lineCap = 'butt';
  c.translate(x + sh, y);
  c.fillStyle = fade(PAL.ink, 0.85);
  c.beginPath();
  c.arc(0, 0, 10, 0, PI * 2);
  c.fill();
  c.beginPath();
  c.arc(0, 0, 6.6, -PI / 2, -PI / 2 + PI * 2 * clamp(u, 0, 1));
  c.lineWidth = 4.4;
  c.strokeStyle = hot ? (Math.sin(t * 22) > 0 ? '#ffffff' : PAL.red) : who ? PAL.zureL : PAL.michiL;
  c.stroke();
  c.restore();
}

/** つるべの部屋の合図ひとつ。B は go になったら「はなせ!」、それまでは押し続ける */
export interface TsurubeCue { i: 0 | 1; n: '→' | '↓' | 'B'; go: boolean }
/**
 * つるべの部屋(2-3①)の合図。上の人は向こうへ飛び降り、ぶら下がったら↓で重くなる。
 * 下の人は、相方が落ちたら手を離す(C で引くと、振り出しへ戻る)。tests/plat-tsurube.test.ts で、このとおりに動けば越えられることを確かめている
 */
export function tsurubeCues(s: LookCtx['s']): TsurubeCue[] {
  const r = ropeOf(s);
  if (!r) return [];
  const out: TsurubeCue[] = [];
  /** a が柱の左でつかまって支え、b が柱の右の空中にいる */
  const hang = (a: Hero, b: Hero): boolean => a.grab === 1 && !b.on && !b.grab && b.x - a.x > 48;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const q = s.h[1 - i];
    if (h.on && !h.grab && q.y > h.y + 52) out.push({ i, n: '→', go: true });
    else if (hang(q, h)) out.push({ i, n: '↓', go: true });
    else if (hang(h, q)) out.push({ i, n: 'B', go: !!r.heavy[1 - i] || h.on > 0 }); // 木にぶら下がっているときは、相方が重くなるのを待ってから離す
  }
  return out;
}

/** 教えるキー。いまの形を見て、押してほしいキーだけを頭の上に出す(最初の区画だけ) */
function teach(c: C2D, k: LookCtx): void {
  const { s } = k;
  const sec = k.lv.secs[s.sec];
  if (!sec?.opt?.teach || s.dead) return;
  const r = ropeOf(s);
  if (!r) return;
  if (sec.opt.teach === 2) {
    for (const { i, n, go } of tsurubeCues(s)) {
      const x = k.at[i].x + s.h[i].w / 2;
      const y = k.at[i].y - 24;
      const beat = Math.sin(k.time * 7) > 0 ? 0.6 : 0;
      const off = n === 'B' && go;
      keycap(c, n === 'B' ? keyOf('B', i) : n, x - (off ? 26 : 0), y, { size: 21, align: 'center', hot: true, press: n === 'B' ? (go ? 0 : 1) : n === '↓' && r.heavy[i] ? 1 : beat });
      if (off) text(c, 'はなせ!', x + 14, y + 1, { size: 16, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 4 });
    }
    return;
  }
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const q = s.h[1 - i];
    const x = k.at[i].x + h.w / 2;
    const y = k.at[i].y - 24;
    const below = q.y > h.y + 52;
    const cap = (n: 'A' | 'B' | 'C', dx: number, down: boolean): void => {
      const beat = Math.sin(k.time * 7) > 0 ? 1 : 0;
      keycap(c, keyOf(n, i), x + dx, y, { size: 21, align: 'center', hot: true, press: down ? 1 : beat * 0.6 });
    };
    const ring = s.e.find((e) => e.t === 'ring' && Math.abs(e.x + 6 - x) < 110 && Math.abs(e.y - h.y) < 130);
    if (h.grab && (below || !q.on) && h.grab !== 3) {
      // 支えている。あとは引くだけ
      cap('B', -14, true);
      if (r.ready[i] && h.cd === 0) cap('C', 16, false);
    } else if (h.on && below && !h.grab) cap('B', 0, false);
    else if (ring && !h.grab && !h.on && ring.who < 0) cap('B', 0, false);
  }
}

let rowF = -999; // 将棋倒しを最後に見ていたフレーム(画面側だけの記憶)
registerRuleLook('rope', {
  cam(t, k) {
    // 大猪が最後に転んだら、並んだ屋台(row)が全部倒れるまで、引いて見せる
    const row = k.s.e.filter((e) => e.t === 'domino' && e.sec === k.s.sec && e.row);
    if (!row.length || k.s.dead) return;
    const big = k.s.e.find((e) => e.t === 'inoshishi' && e.sec === k.s.sec && e.w > 100);
    const down = row.every((e) => e.ph === 2);
    if (big && big.hits >= 3 && !down) rowF = k.s.f;
    if (k.s.f - rowF > 50 || k.s.f < rowF) return;
    const x0 = Math.min(...row.map((e) => e.x)) - T * 6;
    const x1 = Math.max(...row.map((e) => e.x + e.w)) + T * 2;
    t.x = (x0 + x1) / 2;
    t.y = row[0].y - 40;
    t.z = 960 / (x1 - x0);
    t.show = true;
  },
  front(c, k) {
    const { s } = k;
    const r = ropeOf(s);
    if (!r || (s.dead && s.dead.t > 4)) return;
    const pts = points(k);
    const n = pts.length;
    const hot = clamp(r.burn / BURN, 0, 1);
    const tight = r.tight;
    const fat = tight > 0.985 ? 0.86 : 1; // 張ると細くなる
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    stroke(c, pts, 9.4 * fat, PAL.paperL);
    stroke(c, pts, 6.6 * fat, hot > 0.05 ? mix('#8d5f2b', '#5a1c1c', hot) : '#8d5f2b');
    stroke(c, pts, 5 * fat, hot > 0.05 ? mix('#d3a958', '#ff6a2e', hot * (0.7 + 0.3 * Math.sin(k.time * 30))) : '#d3a958');
    // よりの筋。自分の側の色から、相方の色へ
    let run = 0;
    c.lineWidth = 2;
    for (let i = 1; i < n; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / l;
      const uy = (by - ay) / l;
      c.strokeStyle = i / n < 0.5 ? PAL.michi : PAL.zure;
      c.beginPath();
      for (let q = (7 - (run % 7)) % 7; q < l; q += 7) {
        const x = ax + ux * q;
        const y = ay + uy * q;
        c.moveTo(x - uy * 2.4 - ux * 1.7, y + ux * 2.4 - uy * 1.7);
        c.lineTo(x + uy * 2.4 + ux * 1.7, y - ux * 2.4 + uy * 1.7);
      }
      c.stroke();
      run += l;
    }
    // ぐいっが届く間は、まん中が金に光る。引ける人(次の準備ができた人)がいるときだけ脈を打つ
    if (r.ready[0] || r.ready[1]) {
      const can = s.h[0].cd === 0 || s.h[1].cd === 0;
      const a = can ? 0.6 + 0.4 * Math.sin(k.time * 9) : 0.18;
      const mid = pts.slice(Math.floor(n * 0.32), Math.max(Math.ceil(n * 0.68), Math.floor(n * 0.32) + 2));
      stroke(c, mid, 13, fade(PAL.gold, a * 0.35));
      stroke(c, mid, 3, fade('#fff6cf', 0.35 + a * 0.65));
    }
    // 紙垂を中ほどに2枚
    for (const f of [0.36, 0.64]) {
      const [x, y] = pts[clamp(Math.round(n * f), 0, n - 1)];
      const sw = Math.sin(k.time * 3 + f * 9) * 0.18 + clamp((s.h[0].vx + s.h[1].vx) * -0.04, -0.6, 0.6);
      c.save();
      c.translate(x, y + 2);
      c.rotate(sw);
      c.fillStyle = PAL.paperL;
      c.strokeStyle = fade(PAL.ink, 0.35);
      c.lineWidth = 1;
      c.beginPath();
      for (const [px, py] of [[-2, 0], [3, 0], [1, 6], [5, 6], [2, 13], [6, 13], [-1, 21], [0, 14], [-4, 14], [-1, 7], [-4, 7]]) c.lineTo(px, py);
      c.closePath();
      c.stroke();
      c.fill();
      c.restore();
    }
    // 張りつめたら、まん中から短い線がはじける
    if (tight > 0.985) {
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 2;
      const [x, y] = pts[n >> 1];
      c.beginPath();
      for (let a = 0; a < 6; a++) {
        const an = a * (PI / 3) + 0.3;
        const q = 10 + ((k.time * 40 + a * 5) % 8);
        c.moveTo(x + Math.cos(an) * q, y + Math.sin(an) * q);
        c.lineTo(x + Math.cos(an) * (q + 5), y + Math.sin(an) * (q + 5));
      }
      c.stroke();
    }
    // ↓で重くなっている: 腰の下に、重りの矢印
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const x = k.at[i].x + h.w / 2;
      const y = k.at[i].y;
      if (r.heavy[i]) {
        c.fillStyle = i ? PAL.zureD : PAL.michiD;
        c.strokeStyle = PAL.paperL;
        c.lineWidth = 3;
        const q = (k.time * 60) % 12;
        for (const o of [0, 12]) {
          const yy = y + h.h + 6 + o + q * 0.5;
          c.globalAlpha = o ? 0.6 : 1;
          c.beginPath();
          c.moveTo(x - 9, yy);
          c.lineTo(x + 9, yy);
          c.lineTo(x, yy + 9);
          c.closePath();
          c.stroke();
          c.fill();
        }
        c.globalAlpha = 1;
      }
      if (r.tire[i] < FEEL.TIRE - 40 && !h.gone) gauge(c, x + (h.grab === 1 ? -h.wall * 24 : 24), y - 4, r.tire[i] / FEEL.TIRE, i, k.time);
    }
    teach(c, k);
    c.restore();
  },
  pose(p, i, k) {
    const { s } = k;
    const h = s.h[i];
    const r = ropeOf(s);
    if (!r) return;
    const t = tie(s.h[1 - i]);
    const to = t[0] < h.x + h.w / 2 ? -1 : 1;
    if (h.act === 'stuck') {
      // 藁束に頭から刺さって、足をばたばた
      p.act = 'panic';
      p.angle = PI / 2 + Math.sin(k.time * 26 + i * 2) * 0.12;
      p.face = 1;
      return;
    }
    if (h.act === 'hang') p.act = 'hang';
    else if (h.act === 'panic') p.act = 'panic';
    const e = r.ride[i] >= 0 ? s.e.find((q) => q.id === r.ride[i]) : null;
    if (e?.t === 'koma') {
      const tum = e.tum[i];
      p.act = tum > 0 ? 'panic' : h.on ? 'run' : 'panic';
      p.vx = 4.4;
      p.angle = tum > 0 ? (1 - tum / 34) * PI * 2 : -0.28;
      p.mood = 'scared';
      return;
    }
    if (r.wind[i] > 0 && !s.dead) {
      // 引く前: 腰を落として、相方へ手をのばす
      p.act = 'duck';
      p.face = to as 1 | -1;
      p.squash = -0.35;
    } else if (r.pull[i] > 6) {
      p.act = 'throw';
      p.face = -to as 1 | -1;
      p.angle = -to * 0.32;
      p.mood = 'angry';
    } else if (r.miss[i] > 0) {
      // すかっ。勢いあまって、のけぞる
      p.act = 'panic';
      p.angle = -to * 0.55 * Math.sin((r.miss[i] / 22) * PI);
      p.mood = 'dizzy';
    } else if (r.lift[i] > 40 && !h.on) {
      p.act = 'panic';
      p.angle = clamp(h.vx * 0.05, -0.6, 0.6);
    } else if (!h.on && !h.grab && r.tight > 0.98 && h.air > 10) {
      // 宙づり: 縄の向きにぶら下がる
      const w = r.wr;
      const top = i === 0 ? (w.length ? [w[0].x, w[0].y] : t) : w.length ? [w[w.length - 1].x, w[w.length - 1].y] : t;
      const a = Math.atan2(h.x + 13 - top[0], Math.max(12, h.y + 18 - top[1]));
      if (h.y > top[1] + 10) p.angle = clamp(-a, -0.9, 0.9);
      p.act = r.heavy[i] ? 'duck' : 'panic';
      if (r.heavy[i]) p.mood = 'angry';
    }
  },
});
void ropeLen;
