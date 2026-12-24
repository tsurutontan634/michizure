// 7章 荷の縁の絵: 軌道の点線と落下点、受け構えの輪、かけ声、神輿(棒と像)、教えるキー、主役の動き。
// 部品の絵は ni-ents.ts(爆弾まわり)と ni-miko.ts(神輿まわり)、音と粒は ni-fx.ts
import { PAL, fade } from '../../art/ink.ts';
import { TAU, abs, clamp, cos, glowAt, outBack, putAt, sin, spr, face, inner, poly, circle } from '../../art/props/kit.ts';
import { keycap, text } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { T } from '../consts.ts';
import { registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { BOMB, aim, bombs, heldBomb, throwOf } from '../rules/ni-bomb.ts';
import { MIKO } from '../rules/ni-miko.ts';
import { CALL, niOf } from '../rules/ni.ts';
import type { Ni } from '../rules/ni.ts';
import { drawMiko } from './ni-miko.ts';
import './ni-ents.ts';
import './ni-fx.ts';

export type C2D = CanvasRenderingContext2D;
export const COL = [PAL.michi, PAL.zure] as const;
export const COL_L = [PAL.michiL, PAL.zureL] as const;
export const COL_D = [PAL.michiD, PAL.zureD] as const;

/** 残りを見せる弧 */
export function arc(c: C2D, x: number, y: number, r: number, u: number, col: string, w = 4, back = fade(PAL.ink, 0.55)): void {
  c.lineCap = 'butt';
  c.lineWidth = w + 2.4;
  c.strokeStyle = back;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
  c.lineWidth = w;
  c.strokeStyle = col;
  c.beginPath();
  c.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * clamp(u, 0, 1));
  c.stroke();
}
/** 頭の上のキー。label を添える */
export function cap(c: C2D, k: LookCtx, i: 0 | 1, keys: string[], label: string, down = false): void {
  const h = k.s.h[i];
  const x = k.at[i].x + h.w / 2;
  const y = k.at[i].y - (heldBomb(k.s, i) ? 62 : 26);
  const beat = sin(k.time * 7) > 0 ? 0.6 : 0;
  const n = keys.length;
  let q = x - (n - 1) * 13;
  for (const s of keys) {
    keycap(c, keyOf(s, i), q, y, { size: 21, align: 'center', hot: true, press: down ? 1 : beat });
    q += 26;
  }
  text(c, label, x, y - 21, { size: 13, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 3, weight: 800 });
}

function trajectory(c: C2D, k: LookCtx, n: Ni): void {
  const { s } = k;
  for (const i of [0, 1] as const) {
    if (!heldBomb(s, i) || s.dead) continue;
    const h = s.h[i];
    const how = throwOf(n.raw[i].y);
    const p = aim(s, k.lv, h, how);
    const ox = k.at[i].x - h.x;
    const oy = k.at[i].y - h.y;
    const o = 1 - i;
    const flow = (k.time * 26) % 5;
    for (let j = 4 + Math.floor(flow); j < p.pts.length; j += 5) {
      const [x, y] = p.pts[j];
      const u = 1 - j / p.pts.length;
      const r = 1.8 + 2.4 * u;
      c.fillStyle = fade(PAL.ink, 0.6);
      c.beginPath();
      c.arc(x + ox * u, y + oy * u, r + 1.4, 0, TAU);
      c.fill();
      c.fillStyle = j % 2 ? PAL.paperL : COL_L[o];
      c.beginPath();
      c.arc(x + ox * u, y + oy * u, r, 0, TAU);
      c.fill();
    }
    // 落下点。次に触れる人(相方)の色の的。届かない所はばつ印
    const [x, y] = p.end;
    const b = 1 + 0.12 * sin(k.time * 8);
    if (p.ok) {
      const ready = n.st[o] > 0;
      c.save();
      c.translate(x, y + 10);
      c.scale(b, b * 0.34);
      for (const [r, col, w] of [[24, fade(PAL.ink, 0.6), 9], [24, ready ? PAL.gold : COL[o], 6], [11, PAL.paperL, 5]] as const) {
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.lineWidth = w;
        c.strokeStyle = col;
        c.stroke();
      }
      c.restore();
    } else {
      const yy = Math.min(y, k.lv.H * T - 40);
      c.lineCap = 'round';
      for (const [w, col] of [[10, PAL.paperL], [6, PAL.ume]] as const) {
        c.lineWidth = w;
        c.strokeStyle = col;
        c.beginPath();
        c.moveTo(x - 9, yy - 9);
        c.lineTo(x + 9, yy + 9);
        c.moveTo(x + 9, yy - 9);
        c.lineTo(x - 9, yy + 9);
        c.stroke();
      }
    }
  }
}
function stance(c: C2D, k: LookCtx, n: Ni): void {
  const { s } = k;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const x = k.at[i].x + h.w / 2;
    const y = k.at[i].y + h.h - BOMB.CHEST;
    if (n.st[i] > 0) {
      // 受けられる範囲。残り時間がふちに出る
      const u = 1 - n.st[i] / BOMB.STANCE;
      const r = BOMB.CATCH * outBack(Math.min(1, n.st[i] / 9));
      c.fillStyle = fade(COL_L[i], 0.16);
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      c.save();
      c.setLineDash([7, 6]);
      c.lineDashOffset = -k.time * 22;
      c.lineWidth = 5;
      c.strokeStyle = fade(PAL.ink, 0.45);
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = u < 0.25 && sin(k.time * 30) > 0 ? PAL.paperL : COL_L[i];
      c.stroke();
      c.restore();
      if (u < 0.6) arc(c, x + 26, k.at[i].y - 10, 7, u / 0.6, u < 0.25 ? PAL.red : COL_L[i], 4);
    } else if (n.stC[i] > 0) text(c, 'ふう', x + 22, k.at[i].y - 6, { size: 13, align: 'center', color: PAL.paperL, stroke: PAL.ink, strokeW: 2.5 });
  }
}

/** うちわ。u=使えるまでの溜まり具合 */
const uchiwaSpr = (on: number) => spr(`ni_uchiwa${on}`, -26, -28, 26, 32, () => {
  face(poly(-2.4, 8, 2.4, 8, 2.8, 28, -2.8, 28), PAL.wood, PAL.woodD, PAL.woodL, 1.2, 0.8);
  face(circle(0, -4, 20, 18), on ? PAL.paperL : '#8d86a0', on ? PAL.paperD : '#6b6580', '', 2, 1);
  inner(circle(0, -4, 11), on ? PAL.red : '#6b6580');
}, { edge: 3, shadow: 0.25 });
function calls(c: C2D, k: LookCtx, n: Ni): void {
  const { s } = k;
  const q = n.call;
  if (s.dead) return;
  if (q.who >= 0) {
    const w = q.who as 0 | 1;
    const h = s.h[w];
    const x = k.at[w].x + h.w / 2;
    const y = k.at[w].y - (heldBomb(s, w) ? 66 : 40);
    const age = CALL.WAIT - q.t;
    const z = outBack(Math.min(1, age / 8), 2.6);
    c.save();
    c.translate(x, y);
    c.rotate(-0.1 + sin(k.time * 40) * 0.03);
    text(c, 'わっ', 0, 0, { size: 34 * z, align: 'center', base: 'middle', color: PAL.paperL, stroke: COL_D[w], strokeW: 6, font: 'head' });
    c.restore();
    // 相方の頭に、いま C を押せの合図と残り時間
    const o = (1 - w) as 0 | 1;
    const g = s.h[o];
    const gx = k.at[o].x + g.w / 2;
    const gy = k.at[o].y - (heldBomb(s, o) ? 64 : 34);
    glowAt(c, PAL.gold, gx, gy, 46, 0.7);
    arc(c, gx, gy, 23, q.t / CALL.WAIT, PAL.gold, 5);
    keycap(c, keyOf('C', o), gx, gy, { size: 24, align: 'center', hot: true, press: sin(k.time * 18) > 0 ? 1 : 0 });
  }
  for (const i of [0, 1] as const)
    if (q.frz[i] > 0) {
      const u = 1 - q.frz[i] / CALL.FREEZE;
      text(c, '………', k.at[i].x + 13, k.at[i].y - 22, { size: 22, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 4, font: 'head', alpha: Math.min(1, u * 5) });
    }
  if (q.ok > 0) {
    const age = CALL.OK - q.ok;
    const x = (k.at[0].x + k.at[1].x) / 2 + 13;
    const y = Math.min(k.at[0].y, k.at[1].y) - 66;
    const z = outBack(Math.min(1, age / 10), 2.4);
    const a = Math.min(1, q.ok / 10);
    c.save();
    c.globalAlpha = a;
    c.translate(x, y);
    c.rotate(-0.06);
    c.save();
    c.rotate(k.time * 0.8);
    c.fillStyle = fade(PAL.gold, 0.9);
    c.beginPath();
    for (let j = 0; j < 32; j++) {
      const r = (j % 2 ? 62 : 104) * z;
      c.lineTo(cos((j / 32) * TAU) * r * 1.25, sin((j / 32) * TAU) * r * 0.62);
    }
    c.fill();
    c.restore();
    text(c, 'わっしょい!', 0, 0, { size: 40 * z, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.red, strokeW: 7, edge: PAL.paperL, edgeW: 3, font: 'head' });
    c.restore();
  }
}

/** 教えるキー。いま押してほしい人の頭の上にだけ出す */
function teach(c: C2D, k: LookCtx, n: Ni): void {
  const { s } = k;
  if (s.dead || n.call.who >= 0) return;
  const lv = k.lv.secs[s.sec]?.opt?.teach;
  // かけ声の部屋(opt.call): 火が減ってきたら、いまが叫びどころだと C を出す
  if (k.lv.secs[s.sec]?.opt?.call && n.call.cd === 0 && n.call.rest === 0) {
    const m = n.m?.on && n.m.tama ? n.m : null;
    const b = n.mode === 'bomb' ? bombs(s).find((q) => q.lit && q.held) : null;
    const u = m ? m.fuse / MIKO.TAMA : b ? b.fuse / BOMB.FUSE : 1;
    if (u < 0.62) {
      const x = m ? (k.at[0].x + k.at[1].x) / 2 + 13 : k.at[b!.held - 1].x + 13;
      const y = m ? Math.min(k.at[0].y, k.at[1].y) - 84 : k.at[b!.held - 1].y - 76;
      keycap(c, keyOf('C'), x, y - abs(sin(k.time * 5)) * 4, { size: 24, align: 'center', hot: true, press: sin(k.time * 9) > 0.6 ? 1 : 0 });
      text(c, 'わっ!', x + 30, y - 2, { size: 19, base: 'middle', color: PAL.goldL, stroke: PAL.redD, strokeW: 4.5, font: 'head' });
    }
  }
  if (n.mode !== 'bomb') return; // 神輿の合図は drawMiko が出す
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const o = (1 - i) as 0 | 1;
    const mine = heldBomb(s, i);
    const his = heldBomb(s, o);
    const x = h.x + 13;
    if (mine) {
      if (lv && s.h[o].x > h.x + T * 4) cap(c, k, i, ['B'], '投げる');
      continue;
    }
    const b = bombs(s).find((q) => !q.held && (q.next < 0 || q.next === i));
    if (b && n.st[i] === 0 && h.on && abs(b.x + 12 - x) < 56 && abs(b.y - h.y) < 60 && (b.st === 0 || b.on)) {
      cap(c, k, i, ['B'], b.st === 0 ? '取る' : '拾う');
      continue;
    }
    if (lv && his && n.st[i] === 0) {
      // 溝の手前なら跳んで先へ、向こう岸なら構える
      if (x > s.h[o].x + T * 4.2) cap(c, k, i, ['B'], '長押しで受ける');
      else if (h.on && abs(x - s.h[o].x) < T * 4) cap(c, k, i, ['→', 'A'], '先に渡れ');
    }
  }
}

registerRuleLook('ni', {
  cam(t, k) {
    // 区画の opt.view:[x,y,w,h](タイル)= その区画のだるま岩が開くまで、この範囲を映す。爆風で飛んでいる間は2人を追う
    const n = niOf(k.s);
    if (!n || k.s.dead) return;
    const sec = k.lv.secs[k.s.sec];
    const r = sec?.opt?.view;
    if (n.fly) {
      t.x = (k.at[0].x + k.at[1].x) / 2 + 13 + k.s.h[0].vx * 26;
      t.y = (k.at[0].y + k.at[1].y) / 2 + 60;
      t.z = 0.72;
      t.free = true;
    } else if (r && !k.s.e.some((e) => e.t === 'ni_daruma' && e.sec === sec.i && e.ph === 3)) {
      t.x = sec.x + (r[0] + r[2] / 2) * T;
      t.y = sec.y + (r[1] + r[3] / 2) * T;
      t.z = Math.min(960 / (r[2] * T), 540 / (r[3] * T));
      t.free = true;
    }
  },
  back(c, k) {
    const n = niOf(k.s);
    if (n?.mode === 'bomb') stance(c, k, n);
  },
  front(c, k) {
    const n = niOf(k.s);
    if (!n || (k.s.dead && k.s.dead.t > 50)) return;
    c.save();
    if (n.mode === 'bomb') trajectory(c, k, n);
    else if (n.m?.on || (k.s.dead && k.s.dead.why === 'zo')) drawMiko(c, k, n);
    calls(c, k, n);
    teach(c, k, n);
    // 転んで星が回る
    for (const i of [0, 1] as const)
      if (n.tum[i] > 0)
        for (let j = 0; j < 3; j++) {
          const a = k.time * 9 + (j * TAU) / 3;
          text(c, '★', k.at[i].x + 13 + cos(a) * 20, k.at[i].y - 6 + sin(a) * 6, { size: 13, align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 2 });
        }
    c.restore();
  },
  screen(c, k) {
    // 残り1.5秒で、画面のふちが赤く脈打つ
    const n = niOf(k.s);
    if (!n || k.s.dead) return;
    let f = 999;
    for (const b of bombs(k.s)) if (b.lit) f = Math.min(f, b.fuse);
    if (n.m?.on && n.m.tama) f = Math.min(f, n.m.fuse);
    if (f > BOMB.WARN) return;
    const a = (0.35 + 0.65 * (1 - f / BOMB.WARN)) * (0.55 + 0.45 * sin((f / (f > 45 ? 15 : 8)) * TAU));
    c.save();
    c.strokeStyle = fade(PAL.red, clamp(a, 0, 1) * 0.75);
    c.lineWidth = 34;
    c.strokeRect(0, 0, 960, 540);
    c.strokeStyle = fade(PAL.redL, clamp(a, 0, 1) * 0.8);
    c.lineWidth = 12;
    c.strokeRect(0, 0, 960, 540);
    c.restore();
  },
  hud(c, k) {
    const n = niOf(k.s);
    if (!n || k.s.over) return;
    // かけ声の、うちわ
    const q = n.call;
    const cd = Math.max(q.cd / CALL.CD, q.rest / (CALL.FREEZE + CALL.REST));
    const on = cd <= 0;
    const x = 900;
    const y = 500;
    const sw = on ? sin(k.time * 5) * 0.12 : 0;
    if (!on) arc(c, x, y - 4, 27, 1 - cd, PAL.gold, 4, fade(PAL.ink, 0.5));
    putAt(c, uchiwaSpr(on ? 1 : 0), x, y, sw, 0.86);
    keycap(c, keyOf('C'), x + 30, y + 14, { size: 18, align: 'center', alpha: on ? 1 : 0.45 });
  },
  pose(p, i, k) {
    const n = niOf(k.s);
    if (!n || k.s.dead) return;
    const h = k.s.h[i];
    if (n.fly) {
      const u = n.fly.t / n.fly.n;
      p.act = 'panic';
      p.angle = u * TAU * 3 * (i ? -1 : 1);
      p.mood = u > 0.5 ? 'happy' : 'scared';
      return;
    }
    if (n.call.frz[i] > 0) {
      p.act = 'cheer';
      p.mood = 'dizzy';
      p.t = 0;
      return;
    }
    if (n.tum[i] > 0) {
      p.act = 'dead';
      p.angle = (h.vx > 0 ? -1 : 1) * 1.1 * Math.min(1, n.tum[i] / 8);
      p.mood = 'dizzy';
      return;
    }
    if (n.call.ok > 0 || n.call.who === i) {
      p.act = 'cheer';
      p.mood = 'happy';
      return;
    }
    if (h.act === 'ni_nage') p.act = 'throw';
    else if (h.act === 'ni_fuki') {
      p.act = 'panic';
      p.angle = (34 - h.actT) * 0.2 * (h.vx < 0 ? -1 : 1);
    } else if (n.mode === 'bomb') {
      const b = heldBomb(k.s, i);
      if (b) {
        p.act = 'carry';
        p.mood = b.fuse <= BOMB.WARN ? 'scared' : p.mood;
      } else if (n.st[i] > 0) {
        p.act = h.on ? 'cheer' : p.act;
        p.t = 0.1;
        p.mood = 'normal';
        const q = bombs(k.s)[0];
        if (q) p.look = [clamp((q.x - h.x) / 120, -1, 1), clamp((q.y - h.y) / 90, -1, 1)];
      }
    } else if (n.m?.on) {
      const m = n.m;
      if (p.act === 'idle' || p.act === 'run' || p.act === 'jump' || p.act === 'fall') p.act = 'carry';
      if (m.tug[i]) p.act = 'panic';
      if (m.lk[i] > 0 || m.st[i] < 40) p.mood = 'scared';
      else if (m.up[i] > 0) p.mood = 'angry';
      if (m.lk[i] > 0) p.x += sin(k.time * 60) * 1.2;
    }
  },
});
