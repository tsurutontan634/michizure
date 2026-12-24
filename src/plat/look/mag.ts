// 5章 縁の絵。体の札(N/S)と光、引き合いの砂鉄の線、発射前の火花、くっつき・張りつきの姿勢。どれも両方の画面に出る。
// 部品の絵は mag-ents.ts、番長と鉄くずの山は mag-boss.ts、音と粒は mag-fx.ts
import { PAL, fade, mix } from '../../art/ink.ts';
import { TAU, clamp, circle, face, flat, inner, pen, poly, put, putAt, rr, sin, spr, viewOf, wire } from './mag-kit.ts';
import { keycap, text } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { T } from '../consts.ts';
import { TL, tileAt } from '../level.ts';
import { registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { MAG, OUT, banned } from '../rules/mag.ts';
import type { MagState } from '../rules/mag.ts';
import { POLC, badge } from './mag-kit.ts';
import './mag-ents.ts';
import './mag-demo.ts';
import './mag-boss.ts';
import './mag-fx.ts';

type C2D = CanvasRenderingContext2D;
const PI = Math.PI;



/** 体の中心 */
const mid = (k: LookCtx, i: 0 | 1): [number, number] => [k.at[i].x + k.s.h[i].w / 2, k.at[i].y + k.s.h[i].h / 2];

/** 2人の間の線。7.5タイル以内で点線、6以内(引き合い中)で砂鉄の流れ。同じ色で近いと、押し返す波 */
function force(c: C2D, k: LookCtx, m: MagState): void {
  const { s } = k;
  if (m.bond || s.h[0].gone || s.h[1].gone) return;
  const [ax, ay] = mid(k, 0);
  const [bx, by] = mid(k, 1);
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  if (d > MAG.KEEP) return;
  const ux = dx / d;
  const uy = dy / d;
  const t = k.time;
  c.save();
  c.lineCap = 'round';
  if (s.h[0].pol === s.h[1].pol) {
    if (d < 150) {
      // 押し返す波。近いほど濃い
      const a = clamp((150 - d) / 70, 0, 1);
      c.strokeStyle = fade(POLC[s.h[0].pol].l, a * 0.95);
      c.lineWidth = 3;
      for (const [x, y, q] of [[ax, ay, Math.atan2(uy, ux)], [bx, by, Math.atan2(-uy, -ux)]] as const)
        for (let n = 0; n < 2; n++) {
          const r = 24 + n * 7 + ((t * 22) % 7);
          c.beginPath();
          c.arc(x, y, r, q - 0.55, q + 0.55);
          c.stroke();
        }
    }
    c.restore();
    return;
  }
  const near = m.link === 1;
  const r0 = 20;
  const L = d - r0 * 2;
  if (L > 4) {
    if (!near) {
      // まだ届かない。薄い点線
      const n = Math.floor(L / 13);
      for (let i = 0; i <= n; i++) {
        const q = r0 + (L * (i + 0.5)) / (n + 1);
        c.fillStyle = fade(PAL.paperL, 0.75);
        c.beginPath();
        c.arc(ax + ux * q, ay + uy * q, 2.2, 0, TAU);
        c.fill();
      }
    } else {
      // 砂鉄。3本の弧に並んだ短い線が、まん中へ流れる
      for (const o of [-1, 0, 1]) {
        const bow = o * Math.min(26, 8 + d * 0.09);
        const pt = (q: number): [number, number] => {
          const w = 4 * q * (1 - q) * bow + (o ? 0 : sin(q * 9 - t * 14) * 1.6);
          return [ax + ux * (r0 + L * q) - uy * w, ay + uy * (r0 + L * q) + ux * w];
        };
        c.strokeStyle = fade('#1b2130', 0.55);
        c.lineWidth = o ? 5 : 8;
        c.beginPath();
        for (let j = 0; j <= 14; j++) c.lineTo(...pt(j / 14));
        c.stroke();
        const n = Math.max(3, Math.round(L / 17));
        for (let j = 0; j < n; j++)
          for (const sd of [0, 1]) {
            const u = ((j / n + t * 1.5) % 1) * 0.5;
            const q = sd ? 1 - u : u;
            const q2 = sd ? q - 0.03 - 3 / L : q + 0.03 + 3 / L;
            const p = s.h[sd].pol;
            c.strokeStyle = o ? POLC[p].m : POLC[p].l;
            c.lineWidth = o ? 2.4 : 4;
            c.beginPath();
            c.moveTo(...pt(q));
            c.lineTo(...pt(clamp(q2, 0, 1)));
            c.stroke();
          }
      }
    }
  }
  c.restore();
}

/** 発射前の火花。つなぎ目がばちばち光り、縮む輪で残りを見せる。押した人の札には導火線の印 */
function fuse(c: C2D, k: LookCtx, m: MagState): void {
  const b = m.bond;
  if (!b || b.fuse < 0) return;
  const [ax, ay] = mid(k, 0);
  const [bx, by] = mid(k, 1);
  const x = (ax + bx) / 2;
  const y = (ay + by) / 2;
  const u = 1 - b.fuse / MAG.FUSE;
  const both = b.req[0] && b.req[1];
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  const R = 52 - u * 26;
  c.lineWidth = 5;
  c.strokeStyle = fade(PAL.ink, 0.7);
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = both ? PAL.paperL : PAL.gold;
  c.beginPath();
  c.arc(0, 0, R, -PI / 2, -PI / 2 + TAU * (1 - u));
  c.stroke();
  const n = both ? 5 : 6 + Math.floor(u * 7);
  const f = Math.floor(k.time * 30);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + f * 1.7;
    let px = Math.cos(a) * 4;
    let py = Math.sin(a) * 4;
    c.beginPath();
    c.moveTo(px, py);
    for (let j = 1; j < 4; j++) {
      const q = 5 + j * (5 + u * 6);
      const w = ((f * 7 + i * 13 + j * 29) % 11) / 11 - 0.5;
      px = Math.cos(a + w) * q;
      py = Math.sin(a + w) * q;
      c.lineTo(px, py);
    }
    c.strokeStyle = i % 2 ? '#fff6cf' : both ? POLC[i % 4 ? 1 : -1].l : PAL.gold;
    c.lineWidth = 2.6;
    c.stroke();
  }
  c.restore();
}

/** いまの色の札。頭の外側に、いつも出る */
function tags(c: C2D, k: LookCtx, m: MagState): void {
  const { s } = k;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (h.gone) continue;
    const [x, y] = mid(k, i);
    const st = m.st[i];
    const b = m.bond;
    // 札を出す向き: 頭の上。上に相方がいれば外側の横
    let ox = 0;
    let oy = -31;
    if (st?.f === 'b') oy = 31;
    if (b?.v) {
      ox = 27;
      oy = b.up === i ? -8 : 6;
      if (st?.f === 'l') ox = -27;
    } else if (st?.f === 'l') ox = -30, oy = -8;
    else if (st?.f === 'r') ox = 30, oy = -8;
    const press = b && b.fuse >= 0 && b.req[i];
    const wait = m.jp[i] > 0;
    const flip = m.q[i] > 0 ? 1 - m.q[i] / 6 : 0;
    const sh = press || wait ? sin(k.time * 70 + i) * 2 : 0;
    putAt(c, badge(h.pol), x + ox + sh, y + oy, 0, flip ? Math.max(0.15, Math.abs(Math.cos(flip * PI))) : 1, 1);
    if (press || wait) {
      // 押した印
      c.save();
      c.strokeStyle = '#fff6cf';
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(x + ox + sh, y + oy, 13.5 + sin(k.time * 40) * 1.4, 0, TAU);
      c.stroke();
      c.restore();
    }
    if (banned(k, i)) put(c, FUDA(), x + ox + 11, y + oy + 5);
  }
}
/** C が効かない人の、小さな封じ札 */
const FUDA = () => spr('磁小札', -6, -8, 7, 9, () => {
  face(rr(-4.5, -6.5, 9, 13, 1), PAL.paperL, '#d8c6a6', '', 1.4, 0.6);
  if (!pen.edge) {
    wire([-3, -4, 3, 4], PAL.red, 1.8);
    wire([3, -4, -3, 4], PAL.red, 1.8);
  }
}, { edge: 2.4, edgeCol: PAL.ink });

type CueKey = 'A' | 'B' | 'C' | '↑' | '→' | '←';
/** 頭の上に出す合図ひとつ。down=押し続ける */
export interface MagCue { i: 0 | 1; n: CueKey; dx: number; down: boolean }

/** 覚えるための合図を描く(teach の区画だけ) */
function teach(c: C2D, k: LookCtx, m: MagState): void {
  const b = m.bond;
  for (const { i, n, dx, down } of magCues(k, m)) {
    const [x, y] = mid(k, i);
    const up = b?.v && b.up !== i ? -4 : -56;
    const sx = b?.v && b.up !== i ? -34 : 0;
    keycap(c, n === 'A' || n === 'B' || n === 'C' ? keyOf(n, i) : n, x + dx + sx, y + up, { size: 20, align: 'center', hot: true, press: down ? 1 : sin(k.time * 7) > 0 ? 0.6 : 0 });
  }
}
/** いまの形を見て、だれに、どのキーを押してほしいかを決める。従うと進めなくなる合図を出さないことを、tests/plat-magcue.test.ts で確かめている */
export function magCues(k: Pick<LookCtx, 's' | 'lv' | 'at'>, m: MagState): MagCue[] {
  const out: MagCue[] = [];
  const { s } = k;
  const sec = k.lv.secs[s.sec];
  if (!sec?.opt?.teach || s.dead || s.t < 40) return out;
  const cap = (i: 0 | 1, n: CueKey, dx: number, down = false): void => void out.push({ i, n, dx, down });
  const col = (i: 0 | 1) => (k.at[i].x + 13 - sec.x) / T;
  const row = (i: 0 | 1) => (k.at[i].y + 34 - sec.y) / T;
  const b = m.bond;
  if (b && b.fuse >= 0) return out;
  const kind = sec.opt.teach;
  if (typeof kind === 'string') {
    lead(kind, k, m, cap, col, row);
    return out;
  }
  if (s.sec === 0) {
    const x = Math.max(col(0), col(1));
    if (b && x > 9.4 && Math.min(col(0), col(1)) < 12.5 && b.gr) cap(0, 'A', 0), cap(1, 'A', 0);
    else if (b && x > 15.4 && b.gr && s.t % 240 < 200) cap(0, 'C', 0);
  } else if (s.sec === 1) {
    const hi = [row(0) < 8, row(1) < 8];
    if (hi[0] !== hi[1]) {
      const u = (hi[0] ? 0 : 1) as 0 | 1;
      if (!b && s.h[u].on) s.h[0].pol === s.h[1].pol ? cap(u, 'C', 0) : cap(u, 'B', 0, true), s.h[0].pol !== s.h[1].pol && s.h[1 - u].on && cap((1 - u) as 0 | 1, 'A', 0);
    } else if (b && !hi[0]) {
      const x = Math.max(col(0), col(1));
      if (!b.v) cap(0, '↑', 0);
      else if (x > 8.4) cap((1 - b.up) as 0 | 1, 'C', 0);
    }
  } else if (s.sec === 2) {
    const over = [col(0) > 14.6, col(1) > 14.6];
    if (over[0] !== over[1]) {
      const u = (over[0] ? 0 : 1) as 0 | 1;
      if (!b && s.h[u].on) s.h[0].pol === s.h[1].pol ? cap(u, 'C', 0) : cap(u, 'B', 0, true);
    } else if (b && !over[0] && !b.v && Math.max(col(0), col(1)) > 5.6) {
      const back = (col(0) < col(1) ? 0 : 1) as 0 | 1;
      if (m.in[back].b) cap(back, 'B', -13, true), cap(back, 'C', 13);
      else cap(back, 'B', 0);
    }
  }
  return out;
}

/** 5-2 から先の合図。1回目から出すのは、その動きを初めて使う部屋だけ(! が付くと、2回やられてから出す) */
function lead(kind: string, k: Pick<LookCtx, 's' | 'lv'>, m: MagState, cap: (i: 0 | 1, n: CueKey, dx: number, down?: boolean) => void, col: (i: 0 | 1) => number, row: (i: 0 | 1) => number): void {
  const { s } = k;
  if (kind.endsWith('!')) {
    if (s.fails < 2) return;
    kind = kind.slice(0, -1);
  }
  const b = m.bond;
  const same = s.h[0].pol === s.h[1].pol;
  const N = (s.h[0].pol > 0 ? 0 : 1) as 0 | 1;
  const S = (1 - N) as 0 | 1;
  /**
   * 先に着いた u が、朱い面に残った相方を吸い上げる。
   * u は青緑でふんばる。相方は朱になると面から離れて、吸われてくる(青緑のままだと、面に張りついて動かない)
   */
  const suu = (u: 0 | 1): void => {
    const o = (1 - u) as 0 | 1;
    if (!s.h[u].on) return;
    if (s.h[u].pol > 0) return cap(u, 'C', 0);
    cap(u, 'B', 0, true);
    if (s.h[u].grab === 2 && s.h[o].pol < 0) cap(o, 'C', 0);
  };
  if (kind === 'tani') {
    const hi = [0, 1].filter((i) => row(i as 0 | 1) < 9.4 && col(i as 0 | 1) > 17.6);
    if (hi.length === 1) suu(hi[0] as 0 | 1);
    else if (b && !hi.length && m.st[S]) {
      if (!b.v) cap(N, '↑', 0);
      else if (b.up === N && Math.max(col(0), col(1)) > 14.6) cap(N, 'C', 0);
    }
  } else if (kind === 'tenjo') {
    for (const i of [0, 1] as const) if (same && !m.st[i] && s.h[i].on && col(i) > 2.4 && col(i) < 5.4) cap(i, 'A', 0);
  } else if (kind === 'kotai') {
    // 板はどれも朱。片方が張りついて支え、もう片方が C(吸われる) ↑(肩へ) C(次の板へ)。飛んでいる人には、何も出さない
    const on = [!!m.st[0], !!m.st[1]];
    // 大番長の腹(5-5④)では、手がなでている間は撃たない。通りすぎるのを待つ
    const boss = s.e.find((e) => e.t === 'bancho' && e.sec === s.sec);
    if (boss && (boss.mode === 'hand0' || boss.mode === 'hand')) return;
    const out = [0, 1].filter((i) => row(i as 0 | 1) < 14 && !on[i] && s.h[i].on);
    if (out.length && !(b && (on[0] || on[1]))) {
      if (!b && out.length < 2) suu(out[0] as 0 | 1);
    } else if (!b) {
      const low = (row(0) > row(1) ? 0 : 1) as 0 | 1;
      if (on[0] && on[1]) {
        // 2人とも板にいる。下の人の番。遠すぎるなら、先に板を登る
        if (same) cap(low, Math.abs(row(0) - row(1)) > 6.6 ? '↑' : 'C', 0);
      } else if (on[0] !== on[1]) {
        // 床に残った人の番。色を変えても届かなければ、跳べば吸われる
        const g = (on[0] ? 1 : 0) as 0 | 1;
        if (s.h[g].on) cap(g, same ? 'C' : 'A', 0);
      }
    } else if (!b.v || (on[b.up] && !on[1 - b.up])) {
      const f = on[0] ? 1 : on[1] ? 0 : S;
      cap(f, '↑', 0);
    } else cap(N, 'C', 0);
  } else if (kind === 'ura') {
    for (const i of [0, 1] as const) {
      const o = (1 - i) as 0 | 1;
      if (row(i) < 7 || b || row(o) > 6.6) continue;
      const x = col(i);
      if (s.h[i].on && ((x > 3 && x < 6.6) || (x > 25.9 && x < 28.5))) same ? cap(i, 'C', 0) : cap(i, 'A', 0);
      else if (!s.h[i].on && [12, 17, 33, 38].some((q) => q - x > -0.4 && q - x < 2.4)) cap(i, 'C', 0);
    }
  } else if (kind === 'nidan') {
    const hi = [row(0) < 19.2 && col(0) > 9.6, row(1) < 19.2 && col(1) > 9.6];
    if (hi[0] !== hi[1]) {
      const u = (hi[0] ? 0 : 1) as 0 | 1;
      const o = (1 - u) as 0 | 1;
      if (!b) suu(u);
      // 下で弾んでいる人は、出口の側へ寄らないと届かない
      if (!b && s.h[u].grab === 2 && s.h[o].pol > 0 && col(o) < 9) cap(o, '→', 0, true);
    } else if (b && !hi[0]) {
      // 青緑の人が朱い床に張りついていると、肩に乗れない。鉄の床まで戻ってから
      if (!b.v && m.st[S]) cap(0, '←', 0, true), cap(1, '←', 0, true);
      else if (!b.v) cap(S, '↑', 0);
      else if (b.vy < -3) cap(b.up, 'C', 0);
    }
  } else if (kind === 'yama') {
    if (b?.v && Math.abs(b.off) <= MAG.DIAG && s.e.some((e) => e.t === 'magscrap' && !e.done && k.lv.ents[e.d]?.navel > 2 && e.x - s.h[b.up].x < 330)) cap(b.up, '→', 0);
  } else if (kind === 'mune') {
    const e = s.e.find((q) => q.t === 'bancho' && q.sec === s.sec);
    if (!b || !e || e.mode !== 'open') return;
    if (!b.v) cap(1, '↑', 0);
    else if (Math.abs(b.off) <= MAG.DIAG) cap(b.up, '→', 0);
    else cap((s.h[0].pol === e.pol ? 1 : 0) as 0 | 1, 'C', 0);
  }
}

/** 地形の磁石に、N・S の札を4タイルおきに置く。色だけで見分けさせない */
function letters(c: C2D, k: LookCtx): void {
  const v = viewOf(c);
  const { lv } = k;
  const X = Math.floor(v.x1 / T) + 1;
  const Y = Math.floor(v.y1 / T) + 1;
  for (let y = Math.max(0, Math.floor(v.y0 / T)); y < Y; y++)
    for (let x = Math.max(0, Math.floor(v.x0 / T)); x < X; x++) {
      if ((x + y) % 4) continue;
      const t = tileAt(lv, x, y);
      if (t !== TL.MAG_N && t !== TL.MAG_S) continue;
      if (k.s.e.some((e) => e.t === 'magswap' && x * T >= e.x && x * T < e.x + e.w && y * T >= e.y && y * T < e.y + e.h)) continue;
      putAt(c, badge(t === TL.MAG_N ? 1 : -1), x * T + 16, y * T + 16, 0, 0.92);
    }
}

registerRuleLook('mag', {
  back(c, k) {
    letters(c, k);
    const m = k.s.x.mag as MagState | undefined;
    if (!m || (k.s.dead && k.s.dead.t > 4)) return;
    force(c, k, m);
  },
  front(c, k) {
    const m = k.s.x.mag as MagState | undefined;
    if (!m || k.s.dead) return;
    fuse(c, k, m);
    tags(c, k, m);
    teach(c, k, m);
  },
  cam(t, k) {
    // 区画の opt.camHook: 運転する金具と2人が、いつも一緒に入るように引く(クレーン・ブランコ)
    const { s } = k;
    if (!k.lv.secs[s.sec]?.opt?.camHook || s.dead) return;
    const box = [1e9, 1e9, -1e9, -1e9];
    const add = (x: number, y: number): void => {
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    };
    for (const i of [0, 1] as const) if (!s.h[i].gone) add(...mid(k, i));
    // 上にある運転席(籠・左右の札)。近くにいて、まだだれも乗っていない間は、それも入れる
    for (const e of s.e)
      if ((e.t === 'magcart' || (e.t === 'magfuda' && k.lv.ents[e.d]?.kind === 'arrow')) && e.sec === s.sec && [0, 1].every((i) => Math.abs(s.h[i as 0 | 1].x - e.x) < 12 * T && s.h[i as 0 | 1].y > e.y + 3 * T)) add(e.x + e.w / 2, e.y - 6);
    for (const e of s.e) if (e.t === 'maghook' && e.sec === s.sec && ['drive', 'cross'].includes(k.lv.ents[e.d]?.mode)) add(e.x + 16, e.y + 16);
    t.x = (box[0] + box[2]) / 2;
    t.y = (box[1] + box[3]) / 2;
    t.z = clamp(Math.min(960 / (box[2] - box[0] + 420), 540 / (box[3] - box[1] + 260)), 0.55, 1);
  },
  pose(p, i, k) {
    const m = k.s.x.mag as MagState | undefined;
    const { s } = k;
    if (!m || s.dead) return;
    const h = s.h[i];
    const o = s.h[1 - i];
    const [x, y] = mid(k, i);
    const [ox, oy] = mid(k, (1 - i) as 0 | 1);
    const b = m.bond;
    p.aura = m.q[i] > 0 || (b && b.fuse >= 0 && b.req[i] && Math.floor(k.time * 24) % 2) ? '#ffffff' : POLC[h.pol].g;
    if (s.clearT > 0 || s.over) return;
    const st = m.st[i];
    const q = m.in[i];
    if (b) {
      const lit = b.fuse >= 0;
      const hang = b.v && b.up !== i && !!m.st[b.up];
      p.face = (ox > x + 4 ? 1 : ox < x - 4 ? -1 : h.face) as 1 | -1;
      p.look = [clamp((ox - x) / 26, -1, 1), clamp((oy - y) / 34, -1, 1)];
      if (b.v && b.up === i && !st) p.act = 'sit';
      else if (hang) p.act = 'hang';
      else p.act = Math.abs(b.vx) > 0.4 && h.on ? 'run' : h.on ? 'idle' : b.vy < 0 ? 'jump' : 'fall';
      if (b.v && b.up !== i && !hang) p.squash = -0.22;
      else if (!b.v) {
        // むぎゅっと顔を押しつけ合う
        p.squash = Math.min(p.squash ?? 0, 0) - 0.1;
        p.x -= Math.sign(ox - x) * 0.5;
      }
      p.mood = lit ? 'scared' : p.mood === 'normal' ? (m.t % 400 < 60 ? 'angry' : 'normal') : p.mood;
      if (lit) p.x += sin(k.time * 80 + i * 2) * (1 + (1 - b.fuse / MAG.FUSE) * 2.4);
    } else if (!st) {
      if (m.air[i]) {
        // 相方に吸われている。頭から飛んでいく
        p.act = m.roof[i] ? 'run' : 'panic';
        p.mood = 'scared';
        if (m.roof[i]) p.flipY = true, p.y = k.at[i].y;
        else p.angle = clamp(Math.atan2(ox - x, y - oy), -1.2, 1.2) * 0.7;
        p.squash = 0.25;
      } else if (m.drag[i]) {
        p.act = 'push';
        p.face = (ox > x ? -1 : 1) as 1 | -1; // 踏んばるが、ずるずる
        p.mood = 'scared';
      } else if (m.ft[i] > 0) {
        p.act = h.vy < 0 && Math.abs(h.vx) < 4 ? 'jump' : 'panic';
        p.mood = 'happy';
        p.squash = 0.35;
        p.angle = clamp(h.vx * 0.07, -0.6, 0.6);
      } else if (m.fired[i]) {
        p.act = 'panic';
        p.mood = 'dizzy';
      } else if (o.pol === h.pol && !o.gone && Math.hypot(ox - x, oy - y) < 74 && p.act === 'idle') p.mood = 'scared';
    }
    if (st) {
      const walk = Math.abs(q.x) + Math.abs(q.y) > 0;
      const e = st.id >= 0 ? s.e.find((v) => v.id === st.id) : null;
      if (e?.hook) p.act = 'hang';
      else if (st.f === 'b') {
        p.flipY = true;
        p.y = k.at[i].y;
        p.act = q.x ? 'run' : 'idle';
        p.vx = q.x * 2.4;
      } else if (st.f === 'l' || st.f === 'r') {
        const n = OUT[st.f][0];
        p.angle = (n < 0 ? -1 : 1) * (PI / 2);
        p.x += n * 4;
        p.act = q.y ? 'run' : 'idle';
        p.vx = q.y * 2;
        p.face = (q.y ? (n < 0 ? -q.y : q.y) : n < 0 ? 1 : -1) as 1 | -1;
      } else {
        p.act = walk && q.x ? 'run' : 'idle';
        p.squash = -0.12;
      }
      if (p.mood === 'normal' && st.f === 'b') p.mood = 'smug';
    }
    // 位置替え: 相方のまわりをくるっと
    if (m.turn[i] > 0) {
      const u = (m.turn[i] - k.v.a) / MAG.TURN;
      if (u > 0) {
        const w = sin(u * PI) * 12;
        p.x += m.tdx[i] * u + Math.sign(x - ox || 1) * w;
        p.y += m.tdy[i] * u - w * 0.4;
        p.angle = u * (m.tdx[i] >= 0 ? -1 : 1) * PI;
      }
    }
  },
});

