// 9章「体の縁」の画面: カメラ、受け持ちの札、ねじ(体力)、弁償額、吹き出し、一歩モードの足あと。
// ロボの体は robo-body.ts、部品は robo-ents.ts と robo-foe.ts、ボスは robo-boss.ts、音と粒は robo-fx.ts
import { PAL, fade } from '../../art/ink.ts';
import { ON, TAU, abs, clamp, cos, glowAt, putAt, rr, sin, twinkle } from '../../art/props/kit.ts';
import { bubble, hint, keyWidth, keycap, panel, text, textWidth } from '../../art/ui.ts';
import type { HintItem } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { T } from '../consts.ts';
import { registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { RB, armOf, cxOf, footOwner, fumiAt, robo, turnOwner } from '../rules/robo-core.ts';
import type { Robo } from '../rules/robo-core.ts';
import { KAMI, yoroi } from '../ents/robo-boss.ts';
import { plateOf } from '../rules/robo-step.ts';
import { CLIMB, climbDef, handY, holdX, holdY } from '../rules/robo-ride.ts';
import { isSolidCode, tileAt } from '../level.ts';
import { COL, drawRobo, roboFist, roboGeta, rootOf } from './robo-body.ts';
import './robo-ents.ts';
import './robo-foe.ts';
import './robo-boss.ts';
import './robo-teppen.ts';
import './robo-fx.ts';
import { yenText } from './robo-yen.ts';

type C2D = CanvasRenderingContext2D;
/** 自動の吹き出しの言葉 */
export const SAY: Record<string, string> = {
  tate: '盾!', oroshita: 'おろした!', tatejama: '盾おろして!', mada: 'まだ!', totta: '取った!',
  mata: '股が裂けた!', siri: 'いてっ!', achi: 'アチッ!', hanasu: '離した!', todokanai: 'とどかない!', fun: 'ふんっ!',
};
const mem = { yen: 0, bump: 0, leg: 0, flip: 0 };

registerRuleLook('robo', {
  cam(a, k) {
    const r = robo(k.s);
    if (!r || a.free) return;
    const [x, y] = rootOf(k, r);
    const sec = k.lv.secs[k.s.sec];
    a.z = sec.zoom === 1 ? 0.75 : sec.zoom;
    a.x = x + (r.mode === 'climb' ? 0 : r.mode === 'cart' ? 230 : 150 * (r.mode === 'step' ? 1 : clamp(r.vx / 2, -0.4, 1)) + 60);
    a.y = r.mode === 'climb' ? y - 160 : y - 130;
  },
  back(c, k) {
    const r = robo(k.s);
    if (!r) return;
    rails(c, k);
    if (r.mode === 'climb') holds(c, k, r);
    if (r.mode === 'step' && !k.s.dead) marks(c, k, r);
    // 足もとの影
    const [x, y] = rootOf(k, r);
    if (!k.s.dead && r.mode !== 'climb') {
      let fy = y;
      const col = Math.floor(x / T);
      for (let q = Math.floor(y / T); q < k.lv.H; q++)
        if (isSolidCode(tileAt(k.lv, col, q))) {
          fy = Math.max(y, q * T);
          break;
        }
      const h = clamp((fy - y) / 160, 0, 1);
      c.fillStyle = `rgba(30,12,36,${0.3 * (1 - h * 0.6)})`;
      c.beginPath();
      c.ellipse(x, fy - 1, 50 - h * 20, 7 - h * 3, 0, 0, TAU);
      c.fill();
    }
  },
  front(c, k) {
    const r = robo(k.s);
    if (r) drawRobo(c, k, r);
  },
  hud(c, k) {
    const r = robo(k.s);
    if (!r) return;
    bubbles(c, k, r);
    if (!k.s.dead && !r.cl.end) for (const i of [0, 1] as const) plate(c, k, r, i);
    nuts(c, k, r);
    bill(c, k);
    nami(c, k);
  },
});

/** トロッコの線路 */
function rails(c: C2D, k: LookCtx): void {
  for (const q of k.lv.secs) {
    if ((q.rules.robo as any)?.mode !== 'cart') continue;
    const y = Math.max(q.spawn[0].y, q.spawn[1].y);
    const x0 = q.x + T;
    const x1 = q.x + q.w - T;
    const a = Math.max(x0, k.at[0].x - 26 * T);
    const b = Math.min(x1, k.at[0].x + 36 * T);
    if (a >= b) continue;
    for (let x = x0 + Math.max(0, Math.floor((a - x0) / 28)) * 28; x < b; x += 28) {
      c.fillStyle = PAL.ink;
      c.fill(rr(x, y - 5, 17, 11, 3));
      c.fillStyle = PAL.woodD;
      c.fill(rr(x + 2, y - 3, 13, 7, 2));
    }
    c.fillStyle = PAL.ink;
    c.fillRect(a, y - 12, b - a, 9);
    c.fillStyle = '#8b93a3';
    c.fillRect(a, y - 10, b - a, 5);
    c.fillStyle = '#dfe4ec';
    c.fillRect(a, y - 10, b - a, 1.8);
  }
}
/** 一歩モード: 番の人の色で、着ける所を光らせる */
function marks(c: C2D, k: LookCtx, r: Robo): void {
  const q = r.st;
  if (q.fall || r.stun > 8 || q.kd === 6 && q.dur > 0) return;
  const who = q.mv >= 0 ? footOwner(r, (q.mv ? 0 : 1) as 0 | 1) : turnOwner(r);
  const f = q.mv >= 0 ? (() => { const g: [number, number] = [q.f[0], q.f[1]]; g[q.mv as 0 | 1] = q.to; return g; })() : q.f;
  const front = Math.max(f[0], f[1]);
  const y = q.row * T;
  const live = q.mv < 0 || q.dur - q.t <= 10;
  const pl = plateOf({ s: k.s } as any, r);
  if (pl) {
    for (const i of [0, 1] as const) {
      const x = cxOf(r) + (i ? 34 : -34);
      keycap(c, keyOf('A', i), x, y - 172 - (r.st.pl[i] ? 0 : abs(sin(k.time * 7)) * 8), { size: 30, align: 'center', hot: !r.st.pl[i], press: r.st.pl[i] ? 1 : 0 });
    }
    return;
  }
  const mine = k.me < 0 || k.me === who;
  for (const [n, key] of [[1, '→'], [2, keyOf('A', who)]] as const) {
    const col = front + n;
    if (n === 2 && k.s.x.roboSumo) continue;
    const x = col * T;
    const e = fumiAt(k.s, col, q.row);
    const hole = !e && !isSolidCode(tileAt(k.lv, col, q.row));
    const bad = hole || (e && ((e.k === 'r' && who !== 0) || (e.k === 'b' && who !== 1)));
    c.globalAlpha = live ? 1 : 0.35;
    if (bad) {
      c.strokeStyle = PAL.paperL;
      for (const w of [9, 5]) {
        c.lineWidth = w;
        c.strokeStyle = w === 9 ? PAL.paperL : ON.r;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x + 9, y - 14);
        c.lineTo(x + 23, y);
        c.moveTo(x + 23, y - 14);
        c.lineTo(x + 9, y);
        c.stroke();
      }
    } else {
      glowAt(c, COL[who].l, x + 16, y - 6, 26, live ? 0.7 + sin(k.time * 9) * 0.2 : 0.3);
      c.fillStyle = COL[who].m;
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 2.4;
      const b = rr(x + 3, y - 7, 26, 7, 3);
      c.fill(b);
      c.stroke(b);
    }
    if (mine) keycap(c, key, x + 16 + (k.me < 0 && n === 2 ? 24 : 0), y + 21, { size: 20, align: 'center', hot: live && !bad });
    c.globalAlpha = 1;
  }
}

/** 天守の壁。手がかりの後ろに、白壁と瓦の庇を積む */
function castle(c: C2D, r: Robo, top: number, eaves: number): void {
  const x = r.cl.x0;
  const y1 = holdY(r, 0) + CLIMB.HOLD_Y * T;
  const y0 = holdY(r, top) - 2.4 * T + eaves;
  const w = 4.2 * T;
  c.fillStyle = 'rgba(28,12,40,0.22)';
  c.fillRect(x - w + 7, y0 + 7, w * 2, y1 - y0 - 7);
  c.fillStyle = '#cdbb9c';
  c.fillRect(x - w, y0, w * 2, y1 - y0);
  c.fillStyle = '#f3ead7';
  c.fillRect(x - w + 5, y0, w * 2 - 10, y1 - y0);
  for (let y = y1; y > y0; y -= 6 * T) {
    // 石垣か板の腰、窓、庇
    c.fillStyle = '#6d4a3a';
    c.fillRect(x - w, y - 26, w * 2, 26);
    c.fillStyle = '#402a26';
    for (let q = x - w + 6; q < x + w; q += 12) c.fillRect(q, y - 26, 2, 26);
    if (y - 120 > y0) for (const s of [-1, 1]) {
      c.fillStyle = '#3a2a34';
      c.fillRect(x + s * 3.2 * T - 15, y - 116, 30, 44);
      c.fillStyle = PAL.lantern;
      for (let q = 0; q < 3; q++) c.fillRect(x + s * 3.2 * T - 11 + q * 9, y - 112, 4, 36);
    }
    const ry = y - 6 * T + 10;
    if (ry < y0) break;
    c.fillStyle = '#2c374c';
    c.beginPath();
    c.moveTo(x - w - 30, ry + 6);
    c.lineTo(x - w - 6, ry - 18);
    c.lineTo(x + w + 6, ry - 18);
    c.lineTo(x + w + 30, ry + 6);
    c.fill();
    c.fillStyle = '#4a5a73';
    for (let q = x - w - 18; q < x + w + 16; q += 13) c.fillRect(q, ry - 15, 9, 18);
  }
}
/** よじ登りの手がかり。次に届く物が光る */
function holds(c: C2D, k: LookCtx, r: Robo): void {
  const d = climbDef(k as any);
  castle(c, r, Math.max(...(d.L ?? [0]), ...(d.R ?? [0])), k.s.e.some((e) => e.t === 'rteppen' && e.sec === k.s.sec) ? 24 : 0);
  for (const i of [0, 1] as const) {
    const a = (i ? d.R : d.L) ?? [];
    const w = i ? armOf(r) : r.leg;
    const next = a.find((n) => n > r.cl.n[i]);
    const can = next !== undefined && next <= r.cl.n[1 - i] + 2;
    for (const n of a) {
      const x = holdX(r, i);
      const y = holdY(r, n);
      if (n === next && can) glowAt(c, COL[w].l, x, y, 34, 0.6 + sin(k.time * 8) * 0.25);
      c.fillStyle = PAL.paperL;
      c.fill(rr(x - 17, y - 8, 34, 16, 6));
      c.fillStyle = n <= r.cl.n[i] ? COL[w].d : n === next && can ? COL[w].l : COL[w].m;
      c.fill(rr(x - 14, y - 5, 28, 10, 4));
      if (n === next && can && (k.me < 0 || k.me === w)) keycap(c, keyOf('B', w), x + (i ? 40 : -40), y, { size: 22, align: 'center', hot: true });
    }
  }
}

/** いちばん近い色つきの相手が、いまの足の人の色か */
function needSwap(k: LookCtx, r: Robo): boolean {
  let best = 9 * T;
  let c = -1;
  for (const e of k.s.e) {
    const q = e.t === 'rwall' && e.k === 'fuin' ? k.lv.ents[e.d]?.c : e.t === 'roni' && e.st !== 9 ? e.c : e.t === 'kami' && e.rd === 2 && e.st !== 9 && e.st !== 0 ? yoroi(e) : -1;
    if (q === undefined || q < 0) continue;
    const d = e.x > r.x ? e.x - r.x - r.w : e.t === 'rwall' ? 1e6 : r.x - e.x - e.w;
    if (d < best) {
      best = d;
      c = q;
    }
  }
  return c >= 0 && c === r.leg;
}

// ── 吹き出し ──
function bubbles(c: C2D, k: LookCtx, r: Robo): void {
  const { s } = k;
  if (s.dead) return;
  const [x, y] = rootOf(k, r);
  const top = r.mode === 'climb' ? r.y - 30 : y - (r.duck ? 92 : r.st.dur && r.st.kd === 6 ? 170 : 132) - (r.held >= 0 ? 50 : 0);
  const X = (i: number): number => clamp(k.sx(x + (i ? 1 : -1) * (r.mode === 'climb' ? 150 : 40)), 80, 880);
  const Y = k.sy(top);
  const kami = s.e.find((e) => e.t === 'kami' && e.sec === s.sec && !e.off);
  // ボスの技の呼び名。はじめの3回だけ。答える人の色で出る
  if (kami && kami.st === 2 && kami.rd < 3 && kami.n <= (kami.rd === 1 ? 3 : 2)) {
    const who = kami.ak === 2 ? armOf(r) : r.leg;
    const q = clamp(kami.tm / 8, 0, 1);
    text(c, ['しゃがめ!', '跳べ!', '盾!'][kami.ak], k.sx(x) - 90, k.sy(y - 176), { size: 30 + (1 - q) * 16, align: 'center', base: 'middle', color: COL[who].l, stroke: PAL.ink, strokeW: 7, font: 'head' });
    keycap(c, [kami.ak === 0 ? '↓' : keyOf('A', who)][0], k.sx(x) - 90, k.sy(y - 176) + 34, { size: 26, align: 'center', hot: true });
  }
  // 戦いの名前
  if (kami && kami.st !== 9) {
    const tm = kami.st === 0 ? kami.tm : 999;
    if (tm < 999) {
      const q = clamp(tm / 10, 0, 1);
      text(c, ['一番 城の中庭', '二番 瓦の通り', '三番 土俵', '四番 商店街', '結びの一番 大橋'][kami.rd - 1], 480, 150, { size: 46 + (1 - q) * 30, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 9, alpha: q, font: 'head' } as any);
    }
  }
  // 来る!
  if (r.warn.t > 0 && !(kami && kami.rd < 4)) {
    const d = r.warn.d;
    const px = d === 2 ? k.sx(x) : k.sx(x + d * 118);
    const py = d === 2 ? Y - 26 : k.sy(y - 80);
    const b = abs(sin(k.time * 14)) * 5;
    c.save();
    c.translate(px + (d === 2 ? 0 : d * b), py - (d === 2 ? b : 0));
    c.rotate(d === 2 ? Math.PI / 2 : d > 0 ? Math.PI : 0);
    c.fillStyle = PAL.paperL;
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 7;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(16, 0);
    c.lineTo(-8, -15);
    c.lineTo(-8, 15);
    c.closePath();
    c.stroke();
    c.fillStyle = ON.r;
    c.fill();
    c.restore();
    text(c, '来る!', px, py - 28, { size: 22, align: 'center', base: 'middle', color: ON.r, stroke: PAL.paperL, strokeW: 4, font: 'head' });
  }
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (r.call.t > 0 && r.call.who === i) {
      // 無視されるほど、吹き出しが積み重なる
      for (let n = r.call.n - 1; n >= 0; n--) bubble(c, X(i) + (i ? 1 : -1) * n * 12, Y - n * 20, n === 0 ? '代わって!' : '代わってってば!', { who: i, size: 20, k: n === 0 ? clamp((RB.ASK - r.call.t) / 5, 0, 1) : 1 });
      const o = (1 - i) as 0 | 1;
      if (k.me < 0 || k.me === o) keycap(c, keyOf('C', o), X(o) + (o ? 1 : -1) * 64, Y - 18 - abs(sin(k.time * 9)) * 6, { size: 30, align: 'center', hot: true });
      continue;
    }
    if (h.emo) {
      bubble(c, X(i), Y, ['', 'やった!', 'ごめん!', 'はやく!', 'えっ!?'][h.emo] ?? '', { who: i, k: clamp((90 - h.emoT) / 9, 0, 1), alpha: clamp(h.emoT / 14, 0, 1) });
      continue;
    }
    const q = r.say[i];
    if (q.t > 0 && SAY[q.k]) bubble(c, X(i), Y, SAY[q.k], { who: i, size: 17, k: 1, alpha: clamp(q.t / 8, 0, 1) });
  }
  // 樽を持って落ちている間は、腕に「ふんわり!」
  if (r.held >= 0 && !r.on && r.vy > -2 && s.e.some((e) => e.id === r.held && e.k === 'taru')) {
    const a = armOf(r);
    const kx = k.sx(x) + (a ? 92 : -92);
    const ky = k.sy(y - 60) - abs(sin(k.time * 12)) * 6;
    keycap(c, '↓', kx, ky, { size: 32, align: 'center', hot: r.knee <= 0, press: r.knee > 0 ? 1 : 0 });
    text(c, r.knee > 0 ? 'よし!' : 'ふんわり!', kx, ky - 32, { size: 20, align: 'center', base: 'middle', color: COL[a].l, stroke: PAL.ink, strokeW: 5, font: 'head' });
  }
  // 鞠が寄ってきた。いま後ろにある足の人に、蹴るキーを出す
  const ball = r.mode === 'step' && !r.st.fall ? s.e.find((e) => e.t === 'rmari' && !e.gone && e.st === 0) : undefined;
  if (ball) {
    const d = ball.x + 8 - (Math.max(r.st.f[0], r.st.f[1]) + 0.5) * T;
    if (d < T * 7) {
      const w = turnOwner(r);
      const now = d < T * 2.6;
      const kx = k.sx(x) + (w ? 78 : -78);
      const ky = k.sy(y - 150) - abs(sin(k.time * (now ? 14 : 6))) * 6;
      keycap(c, keyOf('B', w), kx, ky, { size: now ? 38 : 28, align: 'center', hot: now });
      text(c, now ? '蹴れ!' : 'まだ……', kx, ky - (now ? 40 : 32), { size: now ? 26 : 18, align: 'center', base: 'middle', color: COL[w].l, stroke: PAL.ink, strokeW: 6, font: 'head' });
    }
  }
  // 天守の桶。落ちてくる側の人は離す、もう1人は持ちこたえる
  const oke = r.mode === 'climb' ? s.e.find((e) => e.t === 'roke' && (e.st === 1 || (e.st === 2 && e.y < r.y))) : undefined;
  if (oke) for (const i of [0, 1] as const) {
    const w = i ? armOf(r) : r.leg;
    const kx = k.sx(holdX(r, i)) + (i ? 96 : -96);
    const ky = k.sy(handY(r, i)) - 40;
    const hit = i === oke.i;
    if (hit) keycap(c, '↓', kx, ky - abs(sin(k.time * 13)) * 6, { size: 36, align: 'center', hot: !r.cl.off[i], press: r.cl.off[i] ? 1 : 0 });
    text(c, hit ? (r.cl.off[i] ? 'よし!' : '離せ!') : 'つかまってろ!', kx, ky - (hit ? 38 : 0), { size: hit ? 24 : 20, align: 'center', base: 'middle', color: COL[w].l, stroke: PAL.ink, strokeW: 6, font: 'head' });
  }
  // トロッコの大門。止まっている間に、2人でなぐりまくる
  if (r.mode === 'cart' && r.ca.hold > 0) for (const i of [0, 1] as const) {
    const kx = k.sx(x) + (i ? 62 : -62);
    const ky = k.sy(y - 190);
    const on = Math.floor(k.time * 9) % 2 === i;
    keycap(c, keyOf('B', i), kx, ky, { size: 36, align: 'center', hot: on, press: on ? 1 : 0 });
    if (!i) text(c, '2人でなぐりまくれ!', k.sx(x), ky - 42, { size: 26, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 7, font: 'head' });
  }
  // 土俵。相手の「せーの!」で、2人ともふんばる
  if (kami && kami.st === 7 && kami.tm % (KAMI.PUSH + KAMI.CALL + KAMI.BACK) >= KAMI.PUSH && r.stun === 0) for (const i of [0, 1] as const) {
    const ok = r.st.br[i] > 0;
    const kx = k.sx(x) + (i ? 0 : -110);
    const ky = k.sy(y - 196) - (ok ? 0 : abs(sin(k.time * 14)) * 7);
    keycap(c, keyOf('B', i), kx, ky, { size: 36, align: 'center', hot: !ok, press: ok ? 1 : 0 });
    text(c, ok ? 'ふんっ!' : 'ふんばれ!', kx, ky - 38, { size: 20, align: 'center', base: 'middle', color: COL[i].l, stroke: PAL.ink, strokeW: 6, font: 'head' });
  }
  // 二人パンチ。線が近づいたら、それぞれのキーを出す
  if (r.fin && kami) {
    const ln = k.lv.secs[kami.sec].x + (k.lv.ents[kami.d]?.line ?? 20) * T;
    if (cxOf(r) > ln - T * 5) {
      const on = cxOf(r) >= ln;
      for (const i of [0, 1] as const) {
        const arm = armOf(r) === i;
        const kx = k.sx(x) + (i ? 84 : -84);
        const ky = k.sy(y - 176) - (on ? abs(sin(k.time * 14)) * 8 : 0);
        const done = r.fb[i] > 0;
        keycap(c, keyOf('B', i), kx, ky, { size: on ? 38 : 30, align: 'center', hot: on && !done, press: done || (arm && !on) ? 1 : 0 });
        text(c, done ? 'よし!' : arm ? (r.chg >= 20 ? (on ? '離せ!' : 'まだ……') : 'ためろ!') : on ? '押せ!' : 'まだ……', kx, ky - 38, { size: 22, align: 'center', base: 'middle', color: COL[i].l, stroke: PAL.ink, strokeW: 6, font: 'head' });
      }
    }
  }
  // つかめる物が目の前にある。腕の人に、つかむキーを出す
  if (r.mode === 'walk' && r.held < 0 && r.swT === 0) {
    const A = armOf(r);
    const g = s.e.find((e) => e.t === 'rmono' && !e.gone && e.k !== 'hanabi' && ((e.st === 0 && e.mv !== 2 && abs(e.x + e.w / 2 - cxOf(r)) < T * 4.5) || (e.st === 1 && e.k !== 'taru' && e.dur - e.tm < 44 && abs(e.tx - cxOf(r)) < T * 1.8)));
    if (g) {
      const now = g.st === 0 ? abs(g.x + g.w / 2 - cxOf(r)) < T * 2.7 : g.dur - g.tm <= 30;
      const px = k.sx(g.st === 0 ? g.x + g.w / 2 : x + (A ? 74 : -74));
      const py = g.st === 0 ? k.sy(g.y) - 34 : k.sy(y - 150);
      const by = abs(sin(k.time * (now ? 12 : 5))) * 5;
      keycap(c, keyOf('B', A), px, py - by, { size: now ? 34 : 26, align: 'center', hot: now });
      text(c, 'つかめ!', px, py - by - (now ? 34 : 28), { size: now ? 22 : 17, align: 'center', base: 'middle', color: COL[A].l, stroke: PAL.ink, strokeW: 6, font: 'head' });
    }
  } else if (r.held >= 0 && r.heldT > 44 && r.on) {
    // 持っている物の、次の一手。樽は門の前まで来たら
    const e = s.e.find((q) => q.id === r.held);
    const mon = e && e.k === 'taru' ? s.e.find((q) => q.t === 'rwall' && q.k === 'mon' && !q.gone && abs(q.x - cxOf(r)) < T * 5) : null;
    if (e && (e.k !== 'taru' || mon)) {
      const aite = s.e.find((q) => (q.t === 'kami' || q.t === 'ryagura') && !q.gone && q.sec === s.sec);
      const far = !!aite && aite.x - cxOf(r) > T * 10; // まだ届かない。足の人が近づく番
      const who = far ? r.leg : armOf(r);
      const px = k.sx(x) + 100;
      const py = k.sy(y - 166) - abs(sin(k.time * 7)) * 5;
      keycap(c, far ? '→' : keyOf('B', who), px, py, { size: 30, align: 'center', hot: true });
      text(c, e.k === 'taru' ? '置いて、逃げろ!' : far ? 'もっと前へ!' : '投げろ!', px, py - 32, { size: 20, align: 'center', base: 'middle', color: COL[who].l, stroke: PAL.ink, strokeW: 6, font: 'head' });
    }
  }
  // 前の壁・敵・よろいの色が、いまの腕と違う。Cで代われることを、頭の上で教える
  if (r.mode === 'walk' && r.call.t === 0 && r.swT === 0 && r.swCd === 0 && r.held < 0 && needSwap(k, r)) {
    const kw = keyWidth(c, keyOf('C'), 24);
    const w = textWidth(c, 'で交代', { size: 18, font: 'head' }) + 20 + kw;
    const cx = Math.max(80, k.sx(x) - 84);
    const cy = k.sy(y - 150) - 40 - abs(sin(k.time * 5)) * 5;
    panel(c, cx - w / 2, cy - 17, w, 34, { kind: 'paper', r: 10, alpha: 0.94 });
    keycap(c, keyOf('C'), cx - w / 2 + 9, cy, { size: 24, hot: true });
    text(c, 'で交代', cx - w / 2 + 14 + kw, cy, { size: 18, base: 'middle', color: PAL.ink, font: 'head' });
  }
  if (r.swT > 0) text(c, 'こうたい!', k.sx(x), k.sy(y - 176), { size: 34, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 5, font: 'head' });
}

// ── 受け持ちの札 ──
function keysOf(k: LookCtx, r: Robo, i: 0 | 1): [string, HintItem[]] {
  const A = keyOf('A', i);
  const B = keyOf('B', i);
  const leg = r.leg === i;
  if (r.mode === 'step') {
    const kick = k.s.e.some((e) => e.t === 'rmariba' && e.sec === k.s.sec);
    if (k.s.x.roboSumo) return [leg ? '左足' : '右足', [['→', '押す'], [B, 'ふんばる']]];
    const last: HintItem = kick ? [B, '蹴る'] : ['←', '戻す'];
    return [leg ? '左足' : '右足', [['→', '小また'], [A, '大また'], last]];
  }
  if (r.mode === 'cart') return [leg ? '下の腕' : '上の腕', leg ? [[B, 'なぐる']] : [[B, 'なぐる'], [A, '盾']]];
  if (r.mode === 'climb') return [leg ? '左手' : '右手', [[B, 'のぼる'], ['↓', '離す']]];
  if (r.fin) return leg ? ['足', [['→', '走る'], [B, '線で!']]] : ['腕', [[B, r.chg >= 20 ? '線で離す!' : '押してためる']]];
  if (r.held >= 0 && !leg && k.s.e.some((e) => e.id === r.held && e.k === 'taru')) return ['腕', [[B, '置く'], ['↓', 'ふんわり着地']]];
  if (leg) return ['足', [[['←', '→'], '歩く'], [A, '跳ぶ'], [B, '四股']]];
  return ['腕', r.held >= 0 ? [[B, '投げる'], ['↑', '高く']] : [[B, 'なぐる'], [A, '盾'], ['↑', '上']]];
}
function plate(c: C2D, k: LookCtx, r: Robo, i: 0 | 1): void {
  if (mem.leg !== r.leg) {
    mem.leg = r.leg;
    mem.flip = k.time;
  }
  const mine = k.me < 0 || k.me === i;
  const [name, keys] = keysOf(k, r, i);
  const nw = textWidth(c, name, { size: 24, font: 'head' });
  let w = 58 + nw + 14;
  const sz = k.me < 0 ? 14 : 18; // 1台で2人のときは、キーが2つ並ぶので小さく
  if (mine) {
    const m = hint(c, keys, -9999, 0, { size: sz });
    w += Math.abs(m) + 8;
  }
  const h = 44;
  const x = i ? 960 - 12 - w : 12;
  const y = 540 - 12 - h;
  const p = clamp((k.time - mem.flip) / 0.35, 0, 1);
  const [bx, by] = rootOf(k, r);
  const hid = k.sy(by) > y - 4 && k.sx(bx) > x - 50 && k.sx(bx) < x + w + 50;
  c.save();
  if (hid) c.globalAlpha = 0.3;
  c.translate(x + w / 2, y + h / 2);
  c.scale(Math.max(0.04, abs(cos(p * Math.PI))), 1);
  c.translate(-w / 2, -h / 2);
  panel(c, 0, 0, w, h, { kind: 'dark', r: 12, alpha: 0.86 });
  const turn = r.mode === 'step' && r.st.mv < 0 && r.stun === 0 && turnOwner(r) === i && !r.st.fall;
  c.strokeStyle = COL[i].m;
  c.lineWidth = turn ? 5 + sin(k.time * 10) * 1.5 : 3;
  c.stroke(rr(1.5, 1.5, w - 3, h - 3, 11));
  const foot = r.mode === 'step' || (r.mode === 'walk' && r.leg === i);
  c.save();
  c.translate(28, foot ? 32 : 22);
  c.scale(0.86, 0.86);
  putAt(c, foot ? roboGeta(i) : roboFist(i), 0, 0, 0);
  c.restore();
  text(c, name, 54, h / 2, { size: 24, base: 'middle', color: COL[i].l, font: 'head' });
  if (mine) hint(c, keys, 54 + nw + 14, h / 2, { size: sz, color: PAL.paperL });
  c.restore();
}

/** ねじ(体力) */
function nuts(c: C2D, k: LookCtx, r: Robo): void {
  for (let i = 0; i < RB.HP; i++) {
    const x = 480 + (i - 1) * 30;
    const y = 58;
    const on = i < r.hp;
    c.save();
    c.translate(x, y);
    c.rotate(on ? sin(k.time * 1.4 + i) * 0.08 : 0.5);
    c.globalAlpha = on ? 1 : 0.4;
    for (const pass of [0, 1]) {
      c.beginPath();
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU;
        c.lineTo(cos(a) * (pass ? 10.5 : 13), sin(a) * (pass ? 10.5 : 13));
      }
      c.closePath();
      c.fillStyle = pass ? (on ? PAL.gold : '#5a4658') : PAL.ink;
      c.fill();
    }
    c.fillStyle = on ? PAL.goldD : PAL.ink;
    c.beginPath();
    c.arc(0, 0, 4.6, 0, TAU);
    c.fill();
    c.restore();
    if (r.hp === 1 && on) twinkle(c, x + 9, y - 8, 5 + sin(k.time * 12) * 3, ON.p);
  }
}
/** 波の数。あと何組で終わるか */
function nami(c: C2D, k: LookCtx): void {
  const e = k.s.e.find((q) => q.t === 'rwave' && q.sec === k.s.sec && q.n >= 0 && !q.fin);
  if (!e || k.s.dead) return;
  const n = k.lv.ents[e.d]?.list?.length ?? 1;
  text(c, `あと ${n - e.n} 組`, 480, 92, { size: 20, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 5, font: 'head' });
}
/** 弁償額 */
function bill(c: C2D, k: LookCtx): void {
  const b = k.s.st.bensho;
  if (!b) return;
  const n = b[0] + b[1];
  if (n !== mem.yen) {
    if (n > mem.yen) mem.bump = k.time;
    mem.yen = n;
  }
  if (!n) return;
  const q = clamp(1 - (k.time - mem.bump) / 0.35, 0, 1);
  const s = `弁償 ${yenText(n)}`;
  const size = 16 + q * 5;
  const w = textWidth(c, s, { size }) + 24;
  panel(c, 12, 44, w, 28, { kind: 'paper', r: 8, alpha: 0.92 });
  text(c, s, 24, 58, { size, base: 'middle', color: q > 0 ? PAL.red : PAL.ink });
}
