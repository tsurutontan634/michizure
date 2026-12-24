// 3章 目の絵と音、その2(3-3〜3-5 の部品)。see.ts から先に読まれるので、see.ts の物は関数の中でだけ使うこと
import { registerSfx } from '../../audio/index.ts';
import { PAL, fade, hash, pen } from '../../art/ink.ts';
import { ON, circle, clamp, cos, evilEye, face, flat, glowAt, inner, lampion, lerp, lookAt, outBack, poly, put, putAt, rr, sin, slab, smooth, spr, stud } from '../../art/props/kit.ts';
import { panel, text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import { registerEntLook, registerFxLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { seeOf } from '../rules/see.ts';
import { GASA, omoshiHit, omoshiRound, shelfY, zureAt, zureLag } from '../ents/see2.ts';
import { PC, blink, colL, colOf, eyeMark, outline, posOf, seer } from './see.ts';

type C2D = CanvasRenderingContext2D;
const NO = { t: '' } as EntDef;
type L = (c: C2D, e: Ent, d: EntDef, k: LookCtx) => void;
// registerEntLook は1種類に1つだけなので、同じ部品に何枚重ねても消えないよう、ここで束ねる
const LAYERS: Record<string, [string, L][]> = {};
const at = (layer: string, t: string, f: L): void => {
  const a = (LAYERS[t] ??= []);
  a.push([layer, f]);
  if (a.length === 1) registerEntLook(t, (c, e, d, k, l) => { for (const [q, g] of a) if (q === l) g(c, e, d, k); });
};
/** 役 r が見える人の画面か(全員見える画面なら true) */
const roleSees = (k: LookCtx, r: number): boolean => k.eye < 0 || (r ^ k.s.swap) === k.eye;
/** 今の画面の役。全員見える画面なら 0 */
const role = (k: LookCtx): 0 | 1 => (k.eye < 0 ? 0 : k.eye ^ k.s.swap) as 0 | 1;
const line = (c: C2D, x0: number, y0: number, x1: number, y1: number, col: string, w: number): void => {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
};
/** 盤面の中の文字。鏡写しの画面でも、文字は裏返さない */
const say = (c: C2D, k: LookCtx, s: string, x: number, y: number, o: Parameters<typeof text>[4]): void => {
  c.save();
  c.translate(x, y);
  if (k.mir) c.scale(-1, 1);
  text(c, s, 0, 0, o);
  c.restore();
};
/** 残り時間の輪 */
const clock = (c: C2D, x: number, y: number, r: number, q: number): void => {
  c.lineWidth = 5;
  c.strokeStyle = fade(PAL.ink, 0.7);
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.stroke();
  c.strokeStyle = q < 0.33 ? PAL.red : PAL.gold;
  c.lineWidth = 3.4;
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(q, 0, 1));
  c.stroke();
};

// ======== 色畳 ========
// 色だけに頼らない。赤=丸、青=波、黄=三角の柄も付く(食い違うときは柄ごと入れ替わる)
const MAT = [
  { b: '#d8493f', d: '#8c2636', l: '#f58f74', n: '赤' },
  { b: '#3d86c6', d: '#23508c', l: '#8cc6ee', n: '青' },
  { b: '#e8b23c', d: '#a06a22', l: '#ffe08a', n: '黄' },
];
const crest = (col: number, x: number, y: number, r: number, ink: string): void => {
  if (col === 0) {
    inner(circle(x, y, r), ink);
  } else if (col === 1) {
    for (const j of [-1, 0, 1]) inner(new Path2D(`M${x - r},${y + j * r * 0.7} q${r * 0.5},${-r * 0.6} ${r},0 t${r},0 v${r * 0.32} q${-r * 0.5},${r * 0.6} ${-r},0 t${-r},0Z`), ink);
  } else inner(poly(x - r, y + r * 0.85, x, y - r, x + r, y + r * 0.85), ink);
};
/** 画面の役 v には、色 c がどう見えるか */
const seenCol = (e: Ent, v: number, c: number): number => {
  if (v !== e.sv) return c;
  const [a, b] = [[0, 1], [1, 2], [0, 2]][e.sw];
  return c === a ? b : c === b ? a : c;
};
at('mid', 'tatamiP', (c, e, _d, k) => {
  const o = k.s.e.find((q) => q.id === e.own);
  if (!o) return;
  const v = role(k);
  const col = seenCol(o, v, o.cp[e.i]);
  const drop = e.solid ? 0 : clamp((((o.d >= 0 ? k.lv.ents[o.d] : NO).drop ?? 60) - o.tm) / 60, 0, 1);
  if (drop > 0.95) return;
  const m = MAT[col];
  const shake = o.st === 1 && o.tm < 60 ? sin(k.time * 55 + e.i) * 1.1 : 0;
  c.save();
  c.globalAlpha *= 1 - drop;
  c.translate(e.x + shake, e.y + drop * drop * 260);
  c.rotate(drop * (e.i % 2 ? 0.5 : -0.4));
  put(c, spr(`tatami${col}`, -4, -5, e.w + 4, 32, () => {
    slab(1, 0, e.w - 2, 24, 3, '#6b4b3c', '#3f2a2a', '#8b6650', 2, 1.2);
    slab(1, 0, e.w - 2, 13, 2, m.b, m.d, m.l, 2, 1.2);
    if (pen.edge) return;
    inner(rr(1, 0, 6, 13, 1), fade(ON.x, 0.35));
    inner(rr(e.w - 7, 0, 6, 13, 1), fade(ON.x, 0.35));
    for (const q of [0.3, 0.7]) crest(col, e.w * q, 6.5, 4.4, fade('#fff7e4', 0.85));
  }, { shadow: 0.25 }), 0, 0);
  // 番号札。役0には1つずれて見える
  const n = ((e.i + (v === 0 && k.eye >= 0 ? 1 : 0)) % 6) + 1;
  put(c, spr('matfuda', -11, -2, 11, 24, () => slab(-9, 0, 18, 20, 3, '#f6eeda', '#cdbf9f', '#fffdf4', 1.6, 1), { edge: 1.8 }), e.w / 2, 15);
  say(c, k, '一二三四五六'[n - 1], e.w / 2, 26, { size: 14, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
  c.restore();
});
at('mid', 'kakoi', (c, e) => {
  put(c, spr(`kakoi${e.h}`, -4, -4, e.w + 4, e.h + 4, () => {
    slab(0, 0, e.w, e.h, 3, '#5b4a5a', '#352a3c', '#837086', 2.2, 1.2);
    if (!pen.edge) for (let y = 14; y < e.h; y += 30) inner(rr(4, y, e.w - 8, 5, 1), '#d9b063');
  }), e.x, e.y);
});
at('front', 'tatami', (c, e, d, k) => {
  if (e.st === 3) return;
  // 天井の大太鼓。お題は、見える人の画面にだけ出る
  const x = e.x + e.w / 2;
  const y = e.y - 7.7 * T + sin(k.time * 1.6) * 2;
  for (const s of [-1, 1]) line(c, x + s * 60, y - 46, x + s * 60, y - 260, PAL.red, 4);
  put(c, spr('odaiko', -92, -62, 92, 62, () => {
    slab(-88, -46, 176, 92, 20, '#8a3a34', '#5a2028', '#c4605a', 3, 1.6);
    face(circle(0, 0, 56), '#f3e6c8', '#cdb48c', '#fffaf0', 3, 1.6);
    if (pen.edge) return;
    for (let i = 0; i < 18; i++) inner(circle(cos((i / 18) * 6.283) * 51, sin((i / 18) * 6.283) * 51, 2.4), '#5a2028');
    for (const s of [-1, 1]) stud(s * 74, 0, 7);
  }, { shadow: 0.35 }), x, y);
  if (e.st === 0) {
    say(c, k, '2人で', x, y - 11, { size: 19, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
    say(c, k, '畳に乗れ', x, y + 12, { size: 19, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
  }
  if (e.st !== 1) return;
  const times = d.times ?? [270, 240, 270, 240, 270, 240];
  clock(c, x, y, 62, e.tm / times[e.r]);
  const v = role(k);
  const see = k.eye < 0 || (e.kd === 0 ? v === 0 : e.kd === 1 ? v === 1 : true);
  const pop = outBack(clamp((times[e.r] - e.tm) / 14, 0, 1));
  c.save();
  c.translate(x, y);
  c.scale(pop, pop);
  if (!see) {
    eyeMark(c, 0, -4, 20, 1 - (v ^ k.s.swap), 0.12);
    say(c, k, '相方に聞け', 0, 26, { size: 13, align: 'center', base: 'middle', color: PAL.ink });
  } else if (e.kd === 1) say(c, k, '一二三四五六'[e.tp[0]], 0, 2, { size: 58, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
  else {
    const col = seenCol(e, v, e.kd === 2 && k.eye >= 0 ? e.tp[1 - v] : e.tp[0]);
    const m = MAT[col];
    c.fillStyle = m.d;
    c.fill(rr(-35, -30, 70, 56, 8));
    c.fillStyle = m.b;
    c.fill(rr(-33, -32, 66, 54, 7));
    put(c, spr(`mcrest${col}`, -20, -20, 20, 20, () => crest(col, 0, 0, 16, '#fff7e4'), { edge: 0 }), 0, -5);
    if (e.kd === 2) say(c, k, '相方の分', 0, 38, { size: 13, align: 'center', base: 'middle', color: PAL.ink });
  }
  c.restore();
});

// ======== 残像の床 ========
at('mid', 'zure', (c, e, d, k) => {
  const who = seer(k, e, d);
  const late = k.eye >= 0 && ((d.lagTo !== undefined && (d.lagTo ^ k.s.swap) === k.eye) || (!!d.lagMe && seeOf(k.s).me[k.eye as 0 | 1] === 'zure'));
  let [x, y] = posOf(e, k);
  let on = e.on2;
  let next = 99;
  if (late || d.blink) {
    const t = e.t0 - (late ? zureLag(d, k.s.pat[e.sec] ?? 0) : 0) - (1 - k.v.a);
    const [u, v] = zureAt(d, t);
    if (!d.blink) x = e.bx + u;
    on = v;
    if (d.blink && v) for (next = 0; next < 30 && zureAt(d, t + next)[1]; next++);
  }
  if (!on) {
    // 消えている間は、置き場所の点線だけ
    c.save();
    c.strokeStyle = fade(INK_W, 0.35);
    c.setLineDash([5, 6]);
    c.lineWidth = 1.6;
    c.stroke(rr(x, y, e.w, 14, 4));
    c.restore();
    return;
  }
  const sh = next < 30 ? sin(k.time * 60) * 1.5 : 0;
  // 遅れて見えている人には、残像を引いた、うすい姿(当てにならない印)
  const old = late && d.lagTo !== undefined;
  if (old) {
    c.save();
    c.strokeStyle = '#bff0e8';
    c.lineWidth = 1.6;
    for (const j of [3, 2, 1]) {
      const [u] = zureAt(d, e.t0 - zureLag(d, k.s.pat[e.sec] ?? 0) - j * 7);
      c.globalAlpha = 0.42 - j * 0.09;
      c.stroke(rr((d.blink ? x + sin(k.time * 3 + j) * j * 3 : e.bx + u) + j, y - j * 3, e.w, 14, 4));
    }
    c.restore();
    c.save();
    c.globalAlpha *= 0.62 + 0.12 * sin(k.time * 7);
  }
  put(c, spr(`zure${e.w}`, -8, -8, e.w + 8, 26, () => {
    slab(0, 0, e.w, 15, 5, '#7fc4c0', '#3c7f8c', '#d6f4ea', 2.4, 1.3);
    if (pen.edge) return;
    for (let q = 14; q < e.w - 6; q += 20) inner(new Path2D(`M${q - 8},10 q8,-9 16,0Z`), fade('#eafff6', 0.5));
    inner(rr(3, 1, e.w - 6, 2.4, 1), '#f2fff8');
  }, { shadow: 0.25 }), x + sh, y);
  if (old) c.restore();
  if (who >= 0) outline(c, rr(x - 2, y - 2, e.w + 4, 19, 6), who, k.time, 2);
  // 本当の姿が見えている人には、ほかの「自分だけに見える物」と同じ、自分の色の縁と目の印をつける
  else if (d.lagTo !== undefined && k.eye >= 0 && !late) {
    outline(c, rr(x - 2, y - 2, e.w + 4, 19, 6), k.eye, k.time, 2);
    eyeMark(c, x + e.w / 2, y - 20, 10, k.eye, blink(k.time, e.id));
  }
});
const INK_W = '#f7f3e8';

// ======== 見張り目玉 ========
at('back', 'miharu', (c, e, d, k) => {
  const w = ((d.who ?? 0) ^ k.s.swap) as 0 | 1;
  // 見張られている本人には、ずっと閉じて見える
  const open = k.eye === w ? 0 : e.st === 0 ? 0.03 : e.st === 1 ? lerp(0.1, 0.5, smooth(1 - e.tm / 90)) : 1;
  const h = k.at[w];
  // 空に浮かんで、2人について来る(どこにいても、相方の目を見張れるように)
  if (k.s.sec !== e.sec) return;
  const x = k.cam.x + (w ? 205 : -205);
  const y = k.cam.y - 158 + sin(k.time * 0.9 + w) * 5;
  const hx = h.x + 13;
  const hy = h.y + 17;
  if (e.st === 2 && k.eye !== w && k.s.sec === e.sec) {
    // 見つめている先
    c.save();
    const g = c.createLinearGradient(x, y, hx, hy);
    g.addColorStop(0, fade(PAL.red, 0.5));
    g.addColorStop(1, fade(PAL.red, 0.08));
    c.fillStyle = g;
    c.fill(poly(x - 14, y, x + 14, y, hx + 34, hy + 20, hx - 34, hy + 20));
    c.restore();
  }
  if (e.st > 0 && k.eye !== w) glowAt(c, e.st === 2 ? PAL.red : PAL.gold, x, y, 110, 0.35);
  putAt(c, spr(`miharu${w}`, -62, -46, 62, 46, () => {
    face(new Path2D('M-56,0 Q-30,-40 0,-40 Q30,-40 56,0 Q30,38 0,38 Q-30,38 -56,0Z'), '#4b3a5e', '#2c2140', '#7d6596', 3, 1.6);
    if (!pen.edge) {
      inner(circle(0, 0, 31), '#2c2140');
      for (const s of [-1, 1]) inner(poly(s * 44, -26, s * 62, -44, s * 34, -36), colOf(w));
    }
  }, { edge: 3, edgeCol: colL(w), shadow: 0.2 }), x, y, 0);
  evilEye(c, x, y, 28, [clamp((hx - x) / 300, -1, 1), clamp((hy - y) / 260, -1, 1)], open, e.st === 2 ? 1 : 0.2);
  // だれを見張る目かの札
  put(c, spr(`mihafu${w}`, -14, -4, 14, 26, () => {
    slab(-10, 0, 20, 20, 3, colOf(w), w ? '#1f5a66' : '#8a2f2a', colL(w), 1.8, 1);
  }, { edge: 2 }), x, y + 36);
  say(c, k, w ? 'ヅ' : 'ミ', x, y + 46, { size: 13, align: 'center', base: 'middle', color: PAL.paperL, font: 'head' });
});

// ======== ダメ出し三択 ========
at('mid', 'dameF', (c, e) => {
  put(c, spr(`dameF${e.w}`, -3, -4, e.w + 3, e.h + 5, () => {
    slab(0, 0, e.w, e.h, 3, '#87604a', '#4b322c', '#c49a72', 2.4, 1.3);
    if (pen.edge) return;
    inner(rr(0, 12, e.w, 3, 0), fade('#4b322c', 0.8));
    for (let x = 24; x < e.w; x += 48) inner(rr(x, 0, 1.6, e.h, 0), fade('#33231f', 0.6));
  }), e.x, e.y);
});
at('front', 'dame', (c, e, d, k) => {
  const n = d.n ?? 5;
  const gap = (d.gap ?? 7) * T;
  const cw = e.w / 3;
  const v = role(k);
  for (let r = Math.max(0, e.r - 1); r < Math.min(n, e.r + 2); r++) {
    const y = e.y + r * gap;
    for (let q = 0; q < 3; q++) {
      const now = r === e.r && e.st > 0;
      const slam = now && e.st === 2 && q !== e.ok ? 1 : r < e.r && q !== e.ok ? 0 : 0;
      const top = y - gap + T;
      const hy = slam ? y - 26 : top + 22 + (now && e.st === 1 && e.tm < 60 ? sin(k.time * 60 + q) * 2 : 0);
      const x = e.x + q * cw;
      // 柱は、上の段の床の裏から下ろす
      c.fillStyle = PAL.ink;
      const y1 = r ? top : top - 200;
      c.fillRect(x + cw / 2 - 11, y1, 22, hy - y1 + 4);
      c.fillStyle = '#4a3a4a';
      c.fillRect(x + cw / 2 - 9, y1, 18, hy - y1 + 4);
      c.fillStyle = '#6a566a';
      c.fillRect(x + cw / 2 - 9, y1, 4, hy - y1 + 4);
      put(c, spr(`dameP${cw}`, 4, -4, cw - 4, 28, () => {
        slab(8, 0, cw - 16, 24, 4, ON.b, ON.x, ON.l, 2.6, 1.4);
        if (!pen.edge) for (let i = 14; i < cw - 20; i += 18) inner(poly(i, 24, i + 8, 24, i + 14, 17, i + 6, 17), ON.r);
      }), x, hy);
      if (!now || e.st !== 1) continue;
      const bad = k.eye < 0 ? q !== e.ok : e.one >= 0 ? e.one === v && q !== e.ok : e.bad[v] === q;
      if (!bad) continue;
      // だめの印
      const w = (k.eye < 0 ? (e.bad[0] === q ? 0 : 1) ^ k.s.swap : k.eye) as 0 | 1;
      const X = x + cw / 2;
      const Y = y - 78 + sin(k.time * 6) * 2;
      c.save();
      c.globalAlpha = 0.16 + 0.06 * sin(k.time * 6);
      c.fillStyle = PAL.red;
      c.fillRect(x + 6, hy + 26, cw - 12, y - hy - 26);
      c.restore();
      put(c, spr('dameX', -30, -30, 30, 30, () => {
        flat(poly(-22, -14, -14, -22, 0, -8, 14, -22, 22, -14, 8, 0, 22, 14, 14, 22, 0, 8, -14, 22, -22, 14, -8, 0), PAL.red);
      }, { edge: 4, shadow: 0.3 }), X, Y);
      eyeMark(c, X, Y - 38, 11, w, blink(k.time, q));
    }
  }
  if (e.st === 0 && e.r === 0) {
    // 始まる前: 3つに分かれた床の、どこが当たりか分からないことだけ見せておく
    for (let q = 0; q < 3; q++) {
      const X = e.x + (q + 0.5) * cw;
      const Y = e.y - 78 + sin(k.time * 2.4 + q * 1.3) * 4;
      put(c, spr('dameQ', -24, -24, 24, 24, () => slab(-20, -20, 40, 40, 6, '#f6eeda', '#cdbf9f', '#fffdf4', 2, 1.2), { edge: 3, shadow: 0.3 }), X, Y);
      say(c, k, '?', X, Y + 1, { size: 27, align: 'center', base: 'middle', color: PAL.red, font: 'head' });
    }
  }
  if (e.st === 1) {
    const y = e.y + e.r * gap - gap + T + 74;
    clock(c, e.x + e.w / 2, y, 20, e.tm / (d.times ?? [300, 270, 240, 220, 210])[e.r]);
  }
});

// ======== 二人箱 ========
at('mid', 'niko', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  const sh = e.tug > 0 ? sin(k.time * 50) * 1.4 : 0;
  put(c, spr(`niko${e.w}`, -5, -5, e.w + 5, e.h + 5, () => {
    slab(0, 0, e.w, e.h, 5, '#a8744c', '#6a412f', '#dcae7c', 3, 1.8);
    slab(7, 7, e.w - 14, e.h - 14, 3, '#8c5c3e', '#5b372a', '#b98a60', 2, 1);
    if (pen.edge) return;
    for (const [a, b] of [[7, 7], [e.w - 7, 7], [7, e.h - 7], [e.w - 7, e.h - 7]]) stud(a, b, 3);
  }), x + sh, y);
  // 2人で押す印: 2つの手の色
  for (const i of [0, 1]) put(c, spr(`nikoh${i}`, -9, -9, 9, 9, () => {
    face(circle(0, 0, 7.5), colOf(i), i ? '#1f5a66' : '#8a2f2a', colL(i), 1.6, 1);
  }, { edge: 1.8 }), x + sh + e.w / 2 + (i ? 11 : -11), y + e.h / 2);
  say(c, k, '2', x + sh + e.w / 2, y + e.h / 2 - 17, { size: 12, align: 'center', base: 'middle', color: PAL.paperL, font: 'head' });
});
at('back', 'omoshi', (c, e, d, k) => {
  const on = e.st || e.down;
  const eye = Math.min(omoshiRound(k.s, e), 1);
  const see = omoshiHit(k.s, e, d) && roleSees(k, eye);
  put(c, spr(`omoshi${e.w}`, -6, -4, e.w + 6, 14, () => {
    slab(0, 0, e.w, 14, 3, '#b8893c', '#73501f', '#f0d080', 2, 1.2);
    if (!pen.edge) for (const x of [e.w * 0.25, e.w * 0.75]) inner(rr(x - 6, 4, 12, 3, 1), '#73501f');
  }), e.x, e.y + (on ? 5 : 0));
  if (e.down && !e.st && !e.no) clock(c, e.x + e.w / 2, e.y - 84, 12, e.tm / (d.time ?? 60));
  if (e.st) glowAt(c, PAL.gold, e.x + e.w / 2, e.y, 60, 0.5);
  if (!see || e.st) return;
  const w = ((eye ^ k.s.swap) & 1) as 0 | 1;
  const y = e.y - 22 + sin(k.time * 4) * 3;
  put(c, spr(`omohit${w}`, -20, -18, 20, 20, () => {
    face(circle(0, 0, 14), '#fff6dc', '#d9c59a', '#ffffff', 2, 1.2);
    if (!pen.edge) {
      inner(circle(0, 0, 9.5), PAL.red);
      inner(circle(0, 0, 5.5), '#fff6dc');
    }
  }, { edge: 3, edgeCol: colL(w) }), e.x + e.w / 2, y);
  outline(c, rr(e.x - 4, e.y - 4, e.w + 8, 16, 5), w, k.time, 2);
  eyeMark(c, e.x + e.w / 2, y - 24, 10, w, blink(k.time, e.id));
});

// ======== 矢の廊下 ========
at('mid', 'yabuD', (c, e, _d, k) => {
  const o = k.s.e.find((q) => q.id === e.own);
  // 前ぶれ: 障子の向こうが光る。見えるのは、撃たれない方だけ
  const q = o?.q.find((v: { r: number; d: number }) => v.r === e.r && v.d === e.dr);
  const inRow = k.s.h.findIndex((h) => Math.abs(h.y + h.h - e.y - e.h) < T * 1.5);
  const lit = q && (k.eye < 0 || inRow !== k.eye);
  put(c, spr(`yabuD${e.h},${lit ? 1 : 0}`, -4, -4, e.w + 4, e.h + 4, () => {
    slab(0, 0, e.w, e.h, 2, '#54382f', '#33231f', '#87604a', 2, 1);
    if (pen.edge) return;
    inner(rr(4, 4, e.w - 8, e.h - 8, 1), lit ? '#ffcf6a' : '#e9ddc4');
    for (let y = 16; y < e.h - 6; y += 13) inner(rr(4, y, e.w - 8, 2, 0), '#54382f');
    inner(rr(e.w / 2 - 1, 4, 2, e.h - 8, 0), '#54382f');
  }), e.x, e.y);
  if (!lit) return;
  const w = (k.eye < 0 ? 1 - Math.max(0, inRow) : k.eye) as 0 | 1;
  glowAt(c, PAL.red, e.x + e.w / 2, e.y + e.h / 2, 90, 0.45 + 0.25 * sin(k.time * 20));
  outline(c, rr(e.x - 3, e.y - 3, e.w + 6, e.h + 6, 4), w, k.time, 2.4);
  const s = e.dr;
  const x = e.x + e.w / 2 + s * (34 + sin(k.time * 12) * 4);
  c.fillStyle = PAL.red;
  c.fill(poly(x - s * 9, e.y + 20, x + s * 9, e.y + e.h / 2, x - s * 9, e.y + e.h - 20));
});
at('front', 'ya', (c, e, d, k) => {
  const w = seer(k, e, d);
  const [x, y] = posOf(e, k);
  const s = Math.sign(e.vx);
  for (const q of [0.28, 0.76]) putAt(c, spr('ya', -20, -7, 20, 7, () => {
    slab(-17, -1.4, 28, 2.8, 1, '#c49a72', '#6d4f3e', '#f0d4a8', 0.8, 0.5);
    face(poly(18, 0, 8, -5, 10, 0, 8, 5), ON.l, ON.b, '#ffffff', 1, 0.8);
    if (!pen.edge) for (const v of [-1, 1]) inner(poly(-18, v * 5, -10, v * 5, -7, 0, -15, 0), PAL.red);
  }, { edge: 2 }), x + e.w / 2, y + e.h * q, 0, s, 1);
  if (w >= 0) outline(c, rr(x - 6, y, e.w + 12, e.h, 8), w, k.time, 1.8);
});

// ======== 立つ所の印 ========
at('front', 'koko', (c, e, _d, k) => {
  if (e.done) return;
  const x = e.x + T / 2;
  const y = e.y + T - 17 + (e.who ? 0 : sin(k.time * 3) * 2);
  const w = e.who === 1 ? 0 : e.who === 2 ? 1 : -1;
  c.save();
  c.globalAlpha *= e.who ? 0.55 : 0.9;
  // 人の形の点線
  const p = new Path2D(`M${x - 16},${y + 17} v-24 a16,17 0 0 1 32,0 v24Z`);
  c.fillStyle = fade(w < 0 ? PAL.gold : colOf(w), 0.3 + (w < 0 ? 0.12 * sin(k.time * 3) : 0));
  c.fill(p);
  c.setLineDash([5, 4]);
  c.lineDashOffset = -k.time * 9;
  c.lineWidth = 3;
  c.strokeStyle = w < 0 ? PAL.gold : colL(w);
  c.stroke(p);
  c.restore();
  if (e.who) return;
  put(c, spr('kokoF', -44, -15, 44, 15, () => {
    slab(-40, -12, 80, 24, 5, '#f6eeda', '#cdbf9f', '#fffdf4', 1.8, 1);
  }, { edge: 2 }), x, y - 42);
  say(c, k, 'ここに1人', x, y - 41, { size: 14, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
});

// ======== 鉄下駄・まきびし・スイカ ========
const getaSpr = () => spr('geta', -15, -10, 15, 10, () => {
  slab(-13, -6, 26, 6, 2, '#8d94a6', '#4c5266', '#d8deec', 1.8, 1.2);
  for (const x of [-9, 4]) slab(x, -1, 5, 8, 1, '#6a7186', '#3b4054', '#a9b1c6', 1, 0.7);
  if (!pen.edge) inner(new Path2D('M-1,-6 L8,-9 L9,-6Z M-1,-6 L8,-3 L9,-6Z'), PAL.red);
}, { edge: 2 });
at('mid', 'geta', (c, e, _d, k) => {
  put(c, spr('getadai', -4, -2, 36, 18, () => slab(0, 2, 32, 14, 3, '#87604a', '#54382f', '#c49a72', 2, 1.2)), e.x, e.y + 18);
  if (e.st) return;
  glowAt(c, PAL.gold, e.x + 16, e.y + 8, 34, 0.4);
  putAt(c, getaSpr(), e.x + 16, e.y + 10 + sin(k.time * 3) * 2, 0);
});
at('mid', 'getaoff', (c, e) => {
  // やすりの石畳
  put(c, spr(`yasuri${e.w}`, -2, -3, e.w + 2, 9, () => {
    slab(0, 0, e.w, 6, 1, '#7d8498', '#4c5266', '#c0c8da', 1.2, 0.8);
    if (!pen.edge) for (let x = 3; x < e.w - 3; x += 6) inner(poly(x, 5, x + 3, 0.5, x + 5, 5), '#4c5266');
  }, { edge: 1.6 }), e.x, e.y + e.h - 5);
});
at('mid', 'maki', (c, e, _d, k) => {
  // 目隠しの人には、足もとが見えないだけ(絵は同じ)
  const n = Math.round((e.w + 6) / 16);
  for (let i = 0; i < n; i++) putAt(c, spr('maki', -10, -15, 10, 4, () => {
    face(poly(0, -14, 2.4, -4, 9, 2, 0, -0.5, -9, 2, -2.4, -4), ON.b, ON.x, ON.l, 1, 0.7);
    if (!pen.edge) inner(poly(-1.6, -9, 0, -14, 1.6, -9), ON.r);
  }, { edge: 2 }), e.x + 5 + i * 16, e.y + e.h - 2 - hash(i, e.id) * 2, ((i * 7 + e.id) % 5 - 2) * 0.12);
  void k;
});
at('mid', 'suika', (c, e, _d, k) => {
  const w = e.wob > 0 ? sin(k.time * 40) * e.wob * 0.006 : 0;
  line(c, e.x + 15, e.y - 2, e.x + 15, e.y - 46, '#3a6b4c', 3);
  putAt(c, spr('suika', -19, -19, 19, 19, () => {
    face(circle(0, 0, 16), '#4c9a56', '#24553a', '#a5da7e', 2.6, 1.6);
    if (pen.edge) return;
    for (const q of [-9, 0, 9]) inner(new Path2D(`M${q},-14 l4,6 l-5,6 l5,6 l-4,8 l-3,-8 l4,-6 l-4,-6Z`), '#1f4632');
    inner(circle(-5, -7, 3.4, 2.2), fade('#ffffff', 0.55));
  }), e.x + 15, e.y + 15, w);
});

// ======== 鏡の床 ========
at('mid', 'kyu', (c, e, d, k) => {
  const who = seer(k, e, d);
  const n = seeOf(k.s).sym;
  if (e.st) {
    c.save();
    c.setLineDash([4, 7]);
    c.strokeStyle = fade('#bfe6f4', 0.5);
    c.lineWidth = 1.6;
    c.stroke(rr(e.x, e.y, e.w, 13, 3));
    c.restore();
    return;
  }
  put(c, spr(`kyu${e.w}`, -5, -5, e.w + 5, 22, () => {
    slab(0, 0, e.w, 14, 3, '#a9d6ea', '#5a83ae', '#f2fcff', 2.2, 1.4);
    if (pen.edge) return;
    inner(poly(10, 3, 22, 3, 14, 11, 2, 11), fade('#ffffff', 0.75));
    inner(poly(30, 3, 35, 3, 27, 11, 22, 11), fade('#ffffff', 0.6));
    inner(poly(e.w - 18, 3, e.w - 6, 3, e.w - 14, 11, e.w - 26, 11), fade('#ffffff', 0.5));
  }, { shadow: 0.2 }), e.x + (n > 4 ? sin(k.time * 60) * 1.4 : 0), e.y);
  if (n > 4) {
    // ズレている間は、ひびが広がる
    c.save();
    c.globalAlpha = clamp(n / 24, 0, 1);
    for (let i = 0; i < 4; i++) {
      const x = e.x + 8 + i * ((e.w - 16) / 3);
      line(c, x, e.y + 1, x + 5, e.y + 7, PAL.ink, 1.4);
      line(c, x + 5, e.y + 7, x - 1, e.y + 13, PAL.ink, 1.4);
    }
    c.restore();
  }
  if (who >= 0) outline(c, rr(e.x - 2, e.y - 2, e.w + 4, 18, 5), who, k.time, 2);
});
at('mid', 'hangu', (c, e, _d, k) => {
  const y = e.y + 16 + sin(k.time * 2.6) * 3;
  glowAt(c, e.tm ? PAL.gold : '#ffffff', e.x + 16, y, 34, e.tm ? 0.7 : 0.3);
  const s = e.x + 16 > k.lv.secs[e.sec].x + (k.lv.secs[e.sec].w ?? 0) / 2 ? 1 : -1;
  putAt(c, spr('hangu', -3, -15, 17, 15, () => {
    face(new Path2D('M0,-12 Q6,-12 13,8 Q14,12 9,12 L0,12Z'), '#fffaf0', '#d8cbb4', '#ffffff', 2, 1.2);
    if (!pen.edge) inner(rr(0, 3, 7, 9, 1), '#1f2a26');
  }, { edge: 2.4 }), e.x + 16, y, 0, s, 1);
});

// ======== 相合い傘 ========
const kasa = (open: boolean) => spr(`gasa${open ? 1 : 0}`, -76, -64, 76, 70, () => {
  if (!open) {
    slab(-2.5, -50, 5, 112, 2, '#87604a', '#54382f', '#c49a72', 1, 0.7);
    face(new Path2D('M0,-58 L13,30 Q0,40 -13,30Z'), '#d8493f', '#8c2636', '#f58f74', 2.4, 1.4);
    return;
  }
  slab(-2.5, -20, 5, 84, 2, '#87604a', '#54382f', '#c49a72', 1, 0.7);
  face(new Path2D('M-70,-2 Q-50,-52 0,-56 Q50,-52 70,-2 Q58,-12 46,-1 Q34,-12 23,-1 Q12,-12 0,-1 Q-12,-12 -23,-1 Q-34,-12 -46,-1 Q-58,-12 -70,-2Z'), '#d8493f', '#8c2636', '#f58f74', 3, 1.8);
  if (pen.edge) return;
  for (const s of [-1, 1]) for (const q of [23, 46]) inner(new Path2D(`M0,-55 Q${s * q * 0.8},-40 ${s * q},-2 L${s * (q - 1.6)},-2 Q${s * q * 0.7},-38 0,-53Z`), '#fff0cf');
});
const kasaFace = (c: C2D, k: LookCtx, x: number, y: number, sad = false): void => {
  // からかさの一つ目と、べろ
  evilEye(c, x, y - 28, 13, lookAt(PC(k), x, y - 28), blink(k.time, 3) * (sad ? 0.55 : 1), 0);
  putAt(c, spr('bero', -7, -2, 7, 22, () => {
    face(new Path2D('M-5,0 L5,0 L5,12 Q0,22 -5,12Z'), '#f07a8c', '#b23a58', '#ffc0c8', 1.4, 0.9);
  }, { edge: 1.6 }), x, y - 12, sin(k.time * 5) * 0.12);
};
// ======== 目じるし(だるまと招き猫) ========
const statue = (kind: string) => spr(`meji${kind}`, -40, -78, 40, 6, () => {
  if (kind === 'neko') {
    face(poly(-24, -58, -20, -76, -6, -66), '#fbf3e4', '#cdb8a0', '#ffffff', 2, 1.2);
    face(poly(24, -58, 20, -76, 6, -66), '#fbf3e4', '#cdb8a0', '#ffffff', 2, 1.2);
    face(new Path2D('M20,-40 Q38,-46 34,-68 Q31,-76 24,-72 Q20,-66 22,-56 Q20,-48 12,-44Z'), '#fbf3e4', '#cdb8a0', '#ffffff', 2, 1.2);
    face(new Path2D('M-26,0 Q-32,-22 -20,-36 L20,-36 Q32,-22 26,0Z'), '#fbf3e4', '#cdb8a0', '#ffffff', 2.4, 1.4);
    face(new Path2D('M-27,-50 Q-27,-69 0,-69 Q27,-69 27,-50 Q27,-32 0,-32 Q-27,-32 -27,-50Z'), '#fbf3e4', '#cdb8a0', '#ffffff', 2.4, 1.4);
    if (pen.edge) return;
    inner(poly(-19, -62, -18, -71, -11, -66), PAL.red);
    inner(poly(19, -62, 18, -71, 11, -66), PAL.red);
    for (const x of [-11, 11]) inner(new Path2D(`M${x - 5},-50 Q${x},-56 ${x + 5},-50 Q${x},-52.5 ${x - 5},-50Z`), PAL.ink);
    inner(circle(0, -45, 2.4), PAL.red);
    slab(-20, -34, 40, 6, 3, PAL.red, '#8a2f2a', '#ff9a80', 1, 0.6);
    stud(0, -27, 5);
    face(rr(-9, -21, 18, 19, 6), PAL.gold, '#a06a22', '#fff0b0', 1.4, 0.8);
  } else {
    face(new Path2D('M0,-72 Q34,-72 34,-34 Q34,0 0,0 Q-34,0 -34,-34 Q-34,-72 0,-72Z'), '#e0483a', '#8a2030', '#ff9a80', 3, 1.8);
    if (pen.edge) return;
    inner(new Path2D('M0,-58 Q24,-60 24,-42 Q24,-24 0,-24 Q-24,-24 -24,-42 Q-24,-60 0,-58Z'), '#ffe6c8');
    for (const x of [-10, 10]) {
      inner(circle(x, -42, 6.5), '#ffffff');
      inner(circle(x, -42, x < 0 ? 3.4 : 0.1), PAL.ink);
      inner(new Path2D(`M${x - 9},-52 Q${x},-58 ${x + 9},-51 L${x + 8},-48 Q${x},-53 ${x - 8},-49Z`), PAL.ink);
    }
    inner(new Path2D('M-9,-31 Q0,-35 9,-31 L8,-29 Q0,-32 -8,-29Z'), PAL.ink);
    for (const q of [-1, 0, 1]) inner(rr(q * 13 - 2, -18, 4, 13, 2), PAL.gold);
  }
}, { edge: 3, shadow: 0.3 });
at('back', 'meji', (c, e, d) => {
  const z = d.z ?? 1.5;
  glowAt(c, d.kind === 'neko' ? PAL.gold : PAL.red, e.x + T / 2, e.y + T - 40 * z, 90 * z, 0.22);
  putAt(c, statue(d.kind), e.x + T / 2, e.y + T, 0, z);
});

at('mid', 'futa', (c, e, _d, k) => {
  if (e.st === 2) return;
  const n = Math.round(e.w / T);
  for (let i = 0; i < n; i++) put(c, spr('futa', -1, -3, T + 1, 28, () => {
    slab(0.5, 0, T - 1, 22, 2, '#87604a', '#4b322c', '#c49a72', 2, 1.2);
    if (!pen.edge) for (const x of [6, T - 6]) inner(circle(x, 6, 1.6), '#33231f');
  }), e.x + i * T, e.y + (e.st ? sin(k.time * 50 + i * 2) * 2.2 : 0));
});

// ======== 合わせ鏡 ========
const kagamiBack: L = (c, e, d, k) => {
  const h = (d.len ?? 14) * T;
  const x = e.x + e.w / 2;
  const w = 30;
  // 床から立つ、細長い大鏡
  put(c, spr(`kagami${h}`, -w - 10, -14, w + 10, h + 8, () => {
    slab(-w - 6, -8, w * 2 + 12, h + 8, 8, '#8a5a34', '#4b322c', '#d9a55c', 3, 1.6);
    if (pen.edge) return;
    inner(rr(-w + 2, 2, w * 2 - 4, h - 12, 5), '#9fd0e4');
    inner(rr(-w + 6, 6, w * 2 - 12, h - 20, 4), '#cfeef6');
    for (let i = 0; i < h / 90; i++) inner(poly(-w + 10, 60 + i * 90, w - 26, 20 + i * 90, w - 12, 20 + i * 90, -w + 10, 80 + i * 90), '#ffffff');
  }, { shadow: 0.3 }), x, e.y + e.h);
  if (!e.st) return;
  // ひび
  const q = 1 - e.tm / 50;
  for (let i = 0; i < 9; i++) {
    const a = hash(i, 2);
    const y = e.y + e.h + a * h * q;
    line(c, x + (hash(i, 4) - 0.5) * 20, y, x + (hash(i, 6) - 0.5) * 56, y + 40 + hash(i, 7) * 40, '#ffffff', 2.4);
  }
};
registerEntLook('kagami', (c, e, d, k, layer) => {
  if (e.st === 2 || layer === 'front') return;
  if (layer === 'back') return kagamiBack(c, e, d, k);
  const sh = e.st ? sin(k.time * 70) * 2 : 0;
  put(c, spr(`kagamiY${e.w}`, -4, -4, e.w + 4, e.h + 4, () => {
    slab(0, 0, e.w, e.h, 4, '#d9a55c', '#8a5a34', '#ffe0a0', 2.4, 1.4);
    if (!pen.edge) inner(rr(6, 5, e.w - 12, 9, 3), '#cfeef6');
  }), e.x + sh, e.y);
});
registerFxLook('kagami_hibi', (f, x, y) => { f.play('kyu_break', 0.7, 1.2); f.emit('ring', x, y, 80); f.shake(4); });
registerFxLook('kagami_break', (f, x, y) => {
  f.play('kyu_break', 1.4, 0.7);
  f.play('break');
  for (let i = 0; i < 7; i++) f.emit('break', x, y + i * 62);
  f.shake(12);
});

registerEntLook('gasa', (c, e, d, k, layer) => {
  const n = d.n ?? 9;
  if (layer === 'front') {
    // 両脇の壁の目じるし。左がだるま、右が招き猫
    for (let i = 0; i < n; i++) {
      const y = shelfY(e, d, i) - 5 * T;
      if (Math.abs(y - k.cam.y) > 420 / k.cam.z) continue;
      putAt(c, statue('daruma'), e.bx - 2.4 * T, y, 0, 1.5);
      putAt(c, statue('neko'), e.bx + ((d.w ?? 20) + 2.4) * T, y, 0, 1.5);
    }
  }
  if (layer === 'mid') {
    // とげの棚。口が見えるのは片方だけ。もう片方には、全部ふさがって見える
    const W = (d.w ?? 20) * T;
    const y0 = k.cam.y - 300 / k.cam.z;
    const y1 = k.cam.y + 300 / k.cam.z;
    for (let i = 0; i < n; i++) {
      const y = shelfY(e, d, i);
      if (y < y0 || y > y1) continue;
      const see = roleSees(k, i % 2) || i < e.k;
      const a = (d.open ?? [2, 6, 11])[e.g[i] ?? 1];
      const w = d.ow ?? 7;
      for (let q = 0; q < (d.w ?? 20); q++) {
        if (see && q >= a && q < a + w) continue;
        put(c, spr('tana', -3, -20, T + 3, T + 14, () => {
          slab(0, 0, T, 16, 1, '#5b4a5a', '#352a3c', '#837086', 2, 1);
          for (const x of [8, 24]) {
            face(poly(x - 8, 1, x, -16, x + 8, 1), ON.b, ON.x, ON.l, 1.6, 1);
            face(poly(x - 7, 15, x, 28, x + 7, 15), ON.b, ON.x, ON.l, 1.4, 0.8);
            if (!pen.edge) inner(poly(x - 2, -11, x, -16, x + 2, -11), ON.r);
          }
        }), e.bx + q * T, y);
      }
      if (!see) continue;
      const who = k.eye < 0 ? (i % 2) ^ k.s.swap : k.eye;
      const x = e.bx + (a + w / 2) * T;
      outline(c, rr(e.bx + a * T, y - 18, w * T, 50, 8), who, k.time, 2.4);
      for (let j = 0; j < 3; j++) {
        const t = (k.time * 1.6 + j / 3) % 1;
        c.fillStyle = fade(colOf(who), 1 - t);
        const Y = y - 40 + t * 66;
        c.fill(poly(x - 14, Y, x + 14, Y, x, Y + 13));
      }
      eyeMark(c, x, y - 60, 12, who, blink(k.time, i));
    }
    void W;
    return;
  }
  if (layer !== 'front' || e.st === 2) return;
  const [x, y] = posOf(e, k);
  const X = x + GASA.w / 2;
  const tilt = clamp(e.vx * 0.045, -0.2, 0.2);
  putAt(c, kasa(e.st === 1), X, y + 50 + (e.st ? 0 : sin(k.time * 2) * 3), tilt);
  if (e.st === 1) {
    c.save();
    c.translate(X, y + 50);
    c.rotate(tilt);
    c.translate(-X, -y - 50);
    kasaFace(c, k, X, y + 50);
    c.restore();
  } else {
    evilEye(c, X, y + 42, 8, lookAt(PC(k), X, y + 42), blink(k.time, 3), 0);
    say(c, k, 'ふたりで', X, y - 16, { size: 13, align: 'center', base: 'middle', color: PAL.paperL });
  }
});

// ======== 大目玉 ========
const ball = (r: number) => spr(`oome${r}`, -r - 5, -r - 5, r + 5, r + 5, () => {
  face(circle(0, 0, r), '#f6efe2', '#cdb9ae', '#ffffff', 6, 3);
  if (pen.edge) return;
  // 充血
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.283 + hash(i, 3) * 0.4;
    const q = 0.62 + hash(i, 5) * 0.14;
    const b = a + (hash(i, 8) - 0.5) * 0.3;
    inner(new Path2D(`M${cos(a - 0.03) * r * 0.95},${sin(a - 0.03) * r * 0.95} Q${cos(b) * r * 0.84},${sin(b) * r * 0.84} ${cos(a) * r * q},${sin(a) * r * q} Q${cos(b + 0.04) * r * 0.86},${sin(b + 0.04) * r * 0.86} ${cos(a + 0.03) * r * 0.95},${sin(a + 0.03) * r * 0.95}Z`), fade(PAL.red, 0.7));
  }
}, { edge: 5, shadow: 0.3 });
const iris = (c: C2D, x: number, y: number, r: number, hot: number, lx: number, ly: number): void => {
  const X = x + lx * r * 0.3;
  const Y = y + ly * r * 0.3;
  putAt(c, spr(`oomeI${hot ? 1 : 0}`, -56, -56, 56, 56, () => {
    face(circle(0, 0, 50), hot ? '#e0483a' : '#c8324a', '#5e1430', hot ? '#ffb86a' : '#f58a7a', 5, 3);
    if (pen.edge) return;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283;
      inner(poly(cos(a) * 46, sin(a) * 46, cos(a + 0.05) * 26, sin(a + 0.05) * 26, cos(a + 0.12) * 46, sin(a + 0.12) * 46), fade('#ffd98a', 0.45));
    }
    inner(circle(0, 0, 24), ON.x);
    inner(circle(-15, -17, 9), '#ffffff');
    inner(circle(13, 13, 4), fade('#ffffff', 0.7));
  }, { edge: 0 }), X, Y, 0, r / 100);
};
at('mid', 'nemuri', (c, e, _d, k) => {
  const r = e.w / 2;
  const x = e.x + r;
  const br = e.st ? 0 : sin(k.time * 1.4) * 0.012;
  const y = e.y + r;
  c.save();
  c.translate(x, e.y + e.h);
  c.scale(1 - br, 1 + br);
  c.translate(-x, -e.y - e.h);
  put(c, ball(r), x, y);
  const h = k.at[0];
  if (e.st) iris(c, x, y, r, 1, clamp((h.x - x) / 200, -1, 1), clamp((h.y - y) / 200, -1, 1));
  // まぶた。鳴子が鳴るたびに、少しずつ開く
  const open = e.st ? 0.95 : [0.02, 0.14, 0.3, 1][Math.min(3, e.n)];
  if (!e.st && e.n) {
    c.save();
    c.beginPath();
    c.ellipse(x, y, r * 0.9, r * open, 0, 0, 7);
    c.clip();
    iris(c, x, y, r, 0, 0, 0.6);
    c.restore();
  }
  if (!e.st) {
    c.strokeStyle = '#7d5a66';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.ellipse(x, y, r * 0.86, r * Math.max(0.16, open), 0, 0.12, Math.PI - 0.12);
    c.stroke();
    for (let i = -2; i <= 2; i++) line(c, x + i * r * 0.3, y + r * (0.17 - Math.abs(i) * 0.03 + open * 0.8), x + i * r * 0.36, y + r * (0.3 - Math.abs(i) * 0.03 + open * 0.8), '#7d5a66', 5);
  }
  c.restore();
  if (!e.st) for (let i = 0; i < 3; i++) {
    const t = (k.time * 0.35 + i / 3) % 1;
    c.globalAlpha = sin(t * 3.14);
    say(c, k, 'ぐう', x + r * 0.7 + t * 40, e.y - 6 - t * 60, { size: 13 + t * 10, align: 'center', color: PAL.paperL, font: 'head' });
    c.globalAlpha = 1;
  }
  // あと何回で起きるか
  if (!e.st) for (let i = 0; i < 3; i++) {
    c.fillStyle = i < e.n ? PAL.red : fade(PAL.paperL, 0.5);
    c.beginPath();
    c.arc(x - 22 + i * 22, e.y - 26, 6, 0, 7);
    c.fill();
  }
});
at('mid', 'naruko', (c, e, d, k) => {
  const who = seer(k, e, d);
  const w = sin(k.time * 40) * (e.wob / 50) * 0.5;
  line(c, e.x + 11, e.y + 20, e.x + 11, e.y - 8, '#87604a', 3);
  putAt(c, spr(`naruko${who}`, -15, -4, 15, 22, () => {
    slab(-12, 0, 24, 16, 2, '#d9a55c', '#8a5a34', '#ffe0a0', 1.8, 1.1);
    if (!pen.edge) for (const x of [-7, 0, 7]) slab(x - 2, 5, 4, 14, 1.5, '#8fbf6a', '#4a7a46', '#d3ee9c', 1, 0.6);
  }, { edge: 2.4, edgeCol: who < 0 ? PAL.paperL : colL(who) }), e.x + 11, e.y - 8, w);
  if (who >= 0 && !e.st) {
    outline(c, rr(e.x - 6, e.y - 14, 34, 34, 6), who, k.time, 1.8);
    eyeMark(c, e.x + 11, e.y - 24 + sin(k.time * 2.4 + e.x) * 2, 9, who, blink(k.time, e.id));
  }
});
at('front', 'oome', (c, e, _d, k) => {
  if (!e.go && k.s.sec !== e.sec) return;
  const [x, y] = posOf(e, k);
  const r = e.w / 2;
  const R = r * 1.06;
  const X = x + r;
  const Y = y + r - (R - r) + sin(k.time * 18) * (e.go ? 2 : 0);
  glowAt(c, PAL.red, X, Y, R * 1.7, e.hot ? 0.5 : 0.25);
  putAt(c, ball(Math.round(R)), X, Y, e.rot);
  const h = k.s.h[0].x < k.s.h[1].x ? k.at[0] : k.at[1];
  if (e.wet) {
    // 目薬の池で、すっきり
    putAt(c, spr('oomeS', -60, -60, 60, 60, () => {
      face(circle(0, 0, 54), '#7fd0d8', '#2f7f92', '#e2fbff', 5, 3);
      if (pen.edge) return;
      inner(circle(0, 0, 27), PAL.ink);
      for (const [q, w, r2] of [[-17, -18, 12], [15, 14, 6], [17, -12, 4]]) inner(circle(q, w, r2), '#ffffff');
    }), X, Y - 8, 0, R / 108);
    line(c, X - R * 0.5, Y - R * 0.72 + sin(k.time * 2) * 3, X + R * 0.5, Y - R * 0.72 + sin(k.time * 2) * 3, '#8a5268', 7);
    return;
  }
  iris(c, X, Y, R, e.hot, clamp((h.x - X) / 220, -1, 1), clamp((h.y - Y) / 220, -1, 1));
  // 怒った眉
  putAt(c, spr('oomeM', -70, -20, 70, 22, () => face(poly(-64, -14, 60, 8, 56, 20, -66, 2), '#4b2a3a', '#2a1524', '#8a5268', 3, 1.5), { edge: 3 }), X + 26, Y - R * 0.6, e.hot ? 0.24 : 0.12, R / 110);
});

// ======== 部屋の目 ========
const ROOM: Record<string, string> = { yami: 'まっくら', kagami: 'うらがえし', bunshin: 'だれ?!', zure: 'ズレてる', '': '……ふつう' };
at('mid', 'mado', (c, e, d, k) => {
  const torn = e.rip[0] || e.rip[1];
  put(c, spr(`mado${e.h},${torn ? 1 : 0}`, -9, -8, 17, e.h + 4, () => {
    slab(-7, -6, 22, 10, 2, '#87604a', '#54382f', '#c49a72', 1.6, 1);
    if (torn) {
      if (!pen.edge) for (let y = 8; y < e.h; y += 26) inner(poly(-3, y, 5, y + 4, -1, y + 12), '#efe6d2');
      return;
    }
    slab(-3, 4, 14, e.h - 4, 1, '#efe6d2', '#c4b595', '#ffffff', 1.4, 0.8);
    if (!pen.edge) for (let y = 20; y < e.h - 4; y += 18) inner(rr(-3, y, 14, 2, 0), '#87604a');
  }), e.x, e.y);
  const t = ROOM[d.me ?? ''];
  // 走りながら読めるように、大きく
  panel(c, e.x + 16, e.y - 8, 32, 16 + t.length * 19, { kind: 'paper', r: 5, alpha: 0.96 });
  [...t].forEach((q, i) => say(c, k, q, e.x + 32, e.y + 10 + i * 19, { size: 18, align: 'center', base: 'middle', color: PAL.ink, font: 'head' }));
});

// ======== 夜明け ========
registerEntLook('me_asa', (c, e, _d, k, layer) => {
  if (layer !== 'back' || !e.tm) return;
  const hw = 500 / k.cam.z;
  const hh = 300 / k.cam.z;
  const [x, y] = [k.cam.x, k.cam.y];
  const t = smooth(Math.min(1, 0.25 + e.tm / 300));
  c.save();
  c.globalAlpha = t * 0.94;
  const g = c.createLinearGradient(0, y - hh, 0, y + hh);
  g.addColorStop(0, '#5a78b4');
  g.addColorStop(0.35, '#e8a07a');
  g.addColorStop(0.65, '#ffb84d');
  g.addColorStop(1, '#efe6d2');
  c.fillStyle = g;
  c.fillRect(x - hw, y - hh, hw * 2, hh * 2);
  // 朝日。ゆっくり昇る
  const sx = x + 150;
  const sy = y + 150 - t * 170;
  c.translate(sx, sy);
  c.rotate(k.time * 0.05);
  c.fillStyle = fade('#fff3cf', 0.32);
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    c.fill(poly(-14, 0, 14, 0, 90, -760, -90, -760));
  }
  c.restore();
  c.save();
  c.globalAlpha = t;
  glowAt(c, '#fff3cf', sx, sy, 230, 0.8);
  c.fillStyle = '#fff6dc';
  c.fill(circle(sx, sy, 74));
  // 瓦屋根の影
  c.fillStyle = fade('#8a5268', 0.55);
  for (let i = -1; i < 5; i++) {
    const q = x - hw + i * 260 - ((x * 0.3) % 260);
    c.fill(new Path2D(`M${q},${y + hh} L${q},${y + 150} Q${q + 70},${y + 130} ${q + 130},${y + 80} Q${q + 190},${y + 130} ${q + 260},${y + 150} L${q + 260},${y + hh}Z`));
  }
  c.restore();
});
registerFxLook('oome_splash', (f, x, y) => { f.play('splash'); for (let i = -2; i < 3; i++) f.emit('splash', x + i * 36, y); f.shake(6); });

// ======== お迎えの傘 ========
at('front', 'omukae', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  const X = x + T;
  const Y = y + (e.st ? 0 : sin(k.time * 2) * 5);
  if (e.st === 0) glowAt(c, PAL.gold, X, Y + 32, 90, 0.35);
  const op = e.st === 2 ? outBack(clamp(e.tm / 16, 0, 1)) : 0;
  putAt(c, kasa(e.st === 2), X, Y - 6, e.st === 1 ? sin(k.time * 34) * 0.05 * (1 - e.tm / 45 + 0.3) : 0, e.st === 2 ? 0.7 + op * 0.6 : 1);
  if (e.st === 2) kasaFace(c, k, X, Y - 10);
  else evilEye(c, X, Y - 14, 8, lookAt(PC(k), X, Y), blink(k.time, 3), 0);
  // 取っ手
  put(c, spr('totte', -18, -4, 18, 20, () => face(new Path2D('M-14,0 L-8,0 L-8,6 Q-8,11 0,11 Q8,11 8,6 L8,0 L14,0 L14,7 Q13,17 0,17 Q-13,17 -14,7Z'), '#87604a', '#54382f', '#c49a72', 1.6, 1), { edge: 2 }), X, Y + 44);
  if (e.st === 1) clock(c, X, Y - 66, 13, e.tm / 45);
});

// くしゃみの言いわけ
at('front', 'nemuri', (c, e, _d, k) => {
  if (e.st !== 2 || e.tm > 200) return;
  const q = clamp(Math.min(e.tm / 10, (200 - e.tm) / 12), 0, 1);
  const t = e.tm < 70 ? 'はっ……くしょん!' : '……わしは悪くない';
  c.save();
  c.globalAlpha = q;
  const x = clamp(e.x + e.w + 90, k.cam.x - 300, k.cam.x + 300);
  panel(c, x - 100, e.y - 50, 200, 42, { kind: 'paper', r: 8 });
  say(c, k, t, x, e.y - 29, { size: 18, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
  c.restore();
});

// ======== 2人の持ち物(戸板・鉄下駄・棒・目隠しの手) ========
export function gear(c: C2D, k: LookCtx): void {
  const o = k.lv.secs[k.s.sec].opt;
  const x = seeOf(k.s);
  if (k.s.dead) return;
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    if (h.gone) continue;
    const q = k.at[i];
    const X = q.x + h.w / 2;
    if (x.geta === i) for (const d of [-7, 8]) putAt(c, getaSpr(), X + d, q.y + h.h - 1 - (h.on ? Math.max(0, sin(q.x * 0.12 + (d > 0 ? 3.1 : 0))) * 4 * Math.min(1, Math.abs(h.vx)) : 0), 0, 0.62);
    if (o.tate) {
      const set = h.grab === 2 || h.lock > 0;
      putAt(c, spr(`toita${i}`, -7, -24, 7, 24, () => {
        slab(-4, -20, 9, 40, 2, '#a8744c', '#6a412f', '#dcae7c', 1.8, 1.1);
        if (pen.edge) return;
        for (const y of [-14, 10]) inner(rr(-4, y, 9, 4, 1), colOf(i));
      }, { edge: 2.4 }), X + h.face * (h.w / 2 + (set ? 8 : 5)), q.y + h.h - 20, h.face * (set ? 0.02 : 0.08), h.face, 1);
    }
    if (o.oni && h.on === 3) {
      // 下の人の目をふさぐ手と、棒
      const u = k.at[1 - i];
      for (const d of [-5, 6]) {
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(u.x + 13 + d + k.s.h[1 - i].face * 2, u.y + 12, 6.4, 6, 0, 0, 7);
        c.fill();
        c.fillStyle = colL(i);
        c.beginPath();
        c.ellipse(u.x + 13 + d + k.s.h[1 - i].face * 2, u.y + 12, 4.8, 4.4, 0, 0, 7);
        c.fill();
      }
      const t = x.bc[i] > 0 ? (30 - x.bc[i]) / 30 : 1;
      const a = t < 0.3 ? lerp(-1.5, 0.5, t / 0.3) : lerp(0.5, -1.1, smooth((t - 0.3) / 0.7));
      putAt(c, spr('mebo', -4, -4, 46, 4, () => slab(-2, -2.4, 46, 4.8, 2, '#8fbf6a', '#4a7a46', '#d3ee9c', 1.2, 0.8), { edge: 2 }), X + h.face * 8, q.y + 18, h.face * a + (h.face < 0 ? Math.PI : 0) * 0, h.face, 1);
    }
  }
}

// ======== 目の札の絵(区画の opt.eyes に書く名前) ========
// zure 残像の床 / fumi 踏み板 / naruko 鳴子 / kyu 鏡の床 / kuchi とげの棚の口 / ya 矢 / taiko お題太鼓 / dame だめな列 / atari 当たりのボタン / miharu 見張り目玉
export function icons2(add: (n: string, f: (c: C2D, k: LookCtx, who: number) => void) => void): void {
  add('zure', (c, k) => {
    for (const j of [2, 1, 0]) putAt(c, spr(`iczure${j}`, -18, -6, 18, 8, () => slab(-15, -3, 30, 9, 3, '#7fc4c0', '#3c7f8c', '#d6f4ea', 1.6, 1), { edge: 1.8, shadow: 0 }), -j * 5 + sin(k.time * 2) * 2, j * 5 - 4, 0, 1 - j * 0.12);
  });
  add('fumi', (c) => {
    putAt(c, spr('icfumi', -20, -12, 20, 14, () => {
      slab(-18, 4, 36, 7, 2, '#5b4a5a', '#352a3c', '#837086', 1.4, 0.9);
      slab(-13, -3, 26, 8, 3, PAL.gold, '#a06a22', '#fff0b0', 1.6, 1);
    }, { edge: 2 }), 0, 2, 0);
  });
  add('naruko', (c, k) => putAt(c, spr('icnaruko', -15, -10, 15, 14, () => {
    slab(-12, -7, 24, 14, 2, '#d9a55c', '#8a5a34', '#ffe0a0', 1.6, 1);
    if (!pen.edge) for (const x of [-7, 0, 7]) slab(x - 2, -2, 4, 13, 1.5, '#8fbf6a', '#4a7a46', '#d3ee9c', 1, 0.6);
  }, { edge: 2 }), 0, 0, sin(k.time * 8) * 0.12));
  add('kyu', (c) => putAt(c, spr('ickyu', -20, -8, 20, 8, () => {
    slab(-18, -5, 36, 10, 3, '#a9d6ea', '#5a83ae', '#f2fcff', 1.8, 1);
    if (!pen.edge) inner(poly(-8, -3, 0, -3, -6, 3, -14, 3), '#ffffff');
  }, { edge: 2 }), 0, 0, 0));
  add('kuchi', (c) => {
    for (const s of [-1, 1]) putAt(c, spr('ickuchi', -12, -9, 12, 9, () => {
      slab(-10, -3, 20, 7, 1, '#5b4a5a', '#352a3c', '#837086', 1.2, 0.8);
      for (const x of [-5, 5]) face(poly(x - 4, -2, x, -9, x + 4, -2), ON.b, ON.x, ON.l, 1, 0.7);
    }, { edge: 1.6 }), s * 15, 0, 0, 0.8);
    c.fillStyle = PAL.gold;
    c.fill(poly(-5, -6, 5, -6, 0, 5));
  });
  add('ya', (c) => putAt(c, spr('icya', -20, -7, 20, 7, () => {
    slab(-17, -1.4, 28, 2.8, 1, '#c49a72', '#6d4f3e', '#f0d4a8', 0.8, 0.5);
    face(poly(18, 0, 8, -5, 10, 0, 8, 5), ON.l, ON.b, '#ffffff', 1, 0.8);
    if (!pen.edge) for (const v of [-1, 1]) inner(poly(-18, v * 5, -10, v * 5, -7, 0, -15, 0), PAL.red);
  }, { edge: 2 }), 0, 0, 0));
  add('taiko', (c) => putAt(c, spr('ictaiko', -16, -14, 16, 14, () => {
    face(circle(0, 0, 12), '#8a3a34', '#5a2028', '#c4605a', 1.6, 1);
    if (!pen.edge) inner(circle(0, 0, 8), '#f3e6c8');
  }, { edge: 2 }), 0, 0, 0));
  add('dame', (c) => putAt(c, spr('icdame', -14, -14, 14, 14, () => flat(poly(-11, -7, -7, -11, 0, -4, 7, -11, 11, -7, 4, 0, 11, 7, 7, 11, 0, 4, -7, 11, -11, 7, -4, 0), PAL.red), { edge: 2.4 }), 0, 0, 0));
  add('atari', (c) => putAt(c, spr('icatari', -15, -15, 15, 15, () => {
    face(circle(0, 0, 12), '#fff6dc', '#d9c59a', '#ffffff', 1.6, 1);
    if (!pen.edge) {
      inner(circle(0, 0, 8), PAL.red);
      inner(circle(0, 0, 4.6), '#fff6dc');
    }
  }, { edge: 2 }), 0, 0, 0));
  add('miharu', (c) => evilEye(c, 0, 0, 12, [0.2, 0.4], 1, 0.6));
}

// ======== 粒・音 ========
registerSfx('see_taiko', (k) => { k.taiko({ kind: 'oo_soft', rate: 0.8, vol: 1.3 }); k.taiko({ kind: 'oo_soft', rate: 1.1, at: 0.16, vol: 1 }); }, {});
registerSfx('mat_ok', (k) => { k.mallet({ kind: 'tekkin', f: k.deg(4), vol: 0.8 }); k.mallet({ kind: 'tekkin', f: k.deg(7), at: 0.09, vol: 0.9 }); k.noise({ kind: 'lp', f: [[0, 900], [0.3, 120]], dur: 0.35, vol: 0.9 }); }, {});
registerSfx('mat_bad', (k) => { k.tone({ f: [[0, 220], [0.4, 90]], dur: 0.4, vol: 0.8 }); k.noise({ kind: 'lp', f: [[0, 900], [0.3, 120]], dur: 0.4, vol: 1.2 }); }, {});
registerSfx('eye_half', (k) => { k.creak({ vol: 0.8, dur: 0.5 } as any); k.tone({ f: [[0, 180], [0.5, 320]], dur: 0.5, vol: 0.35 }); }, {});
registerSfx('eye_open', (k) => { k.taiko({ kind: 'oo_soft', rate: 1.3, vol: 1.2 }); k.tone({ f: [[0, 500], [0.08, 900], [0.3, 860]], dur: 0.32, vol: 0.5 }); }, {});
registerSfx('eye_beam', (k) => { k.noise({ kind: 'bp', f: [[0, 4200], [0.4, 300]], q: 1.4, dur: 0.45, vol: 1.4 }); k.tone({ f: [[0, 1400], [0.35, 120]], dur: 0.4, vol: 0.7 }); }, {});
registerSfx('dame_press', (k) => { k.taiko({ kind: 'oo_soft', rate: 0.6, vol: 1.6 }); k.wood({ kind: 'knock', rate: 0.6, vol: 1.2 }); k.noise({ kind: 'lp', f: [[0, 1600], [0.2, 90]], dur: 0.3, vol: 1.3 }); }, {});
registerSfx('niko_go', (k) => k.noise({ kind: 'bp', f: [[0, 420], [0.1, 300]], q: 1.2, dur: 0.14, vol: 0.6 }), { gap: 0.1 });
registerSfx('niko_tug', (k) => k.voice({ say: 'nn', dur: 0.4, pitch: [[0, 260], [1, 330]], vol: 0.7 }), { gap: 0.3 });
registerSfx('omoshi_no', (k) => { k.tone({ f: [[0, 190], [0.18, 180]], dur: 0.18, vol: 0.7 }); k.tone({ f: [[0, 150], [0.25, 140]], dur: 0.3, at: 0.2, vol: 0.8 }); }, {});
registerSfx('ya_shot', (k) => { k.noise({ kind: 'hp', f: [[0, 1800], [0.15, 5200]], dur: 0.18, vol: 0.7 }); k.pluck({ f: k.deg(2), vol: 0.8 } as any); }, { gap: 0.05 });
registerSfx('ya_block', (k) => { k.wood({ kind: 'clap', rate: 0.7, vol: 1.2 }); k.wood({ kind: 'knock', rate: 1.2, vol: 0.9 }); }, { gap: 0.05 });
registerSfx('geta', (k) => k.mallet({ kind: 'tekkin', f: 1900, vol: 0.45 }), { gap: 0.08, vary: 0.1 });
registerSfx('suika_pop', (k) => { k.wood({ kind: 'moku', rate: 0.7, vol: 1.2 }); k.noise({ kind: 'lp', f: [[0, 2600], [0.2, 200]], dur: 0.3, vol: 1.3 }); }, {});
registerSfx('kyu_break', (k) => { for (let i = 0; i < 5; i++) k.mallet({ kind: 'tekkin', f: 2400 - i * 230, at: i * 0.035, vol: 0.6 }); k.noise({ kind: 'hp', f: 4200, dur: 0.25, vol: 0.6 }); }, { gap: 0.1 });
registerSfx('kyu_back', (k) => { k.mallet({ kind: 'tekkin', f: k.deg(7), vol: 0.6 }); k.mallet({ kind: 'tekkin', f: k.deg(11), at: 0.05, vol: 0.6 }); }, { gap: 0.1 });
registerSfx('gasa_open', (k) => { k.noise({ kind: 'lp', f: [[0, 300], [0.12, 1800], [0.3, 300]], dur: 0.32, vol: 1.4 }); k.boing({ f: 200, to: 420, dur: 0.25, vol: 0.6 }); }, {});
registerSfx('naruko', (k) => { for (let i = 0; i < 6; i++) k.wood({ kind: 'clap', rate: 1.2 + (i % 2) * 0.25, at: i * 0.055, vol: 0.8 }); }, {});
registerSfx('oome_wake', (k) => { k.voice({ say: 'oa', dur: 0.9, pitch: [[0, 110], [0.3, 190], [1, 90]], size: 1.7, vol: 1.3 }); k.taiko({ kind: 'oo_soft', rate: 0.6, vol: 1.6 }); }, {});
registerSfx('oome_roll', (k) => k.taiko({ kind: 'oo_soft', rate: 0.55, vol: 0.8 }), { gap: 0.15 });
registerSfx('sneeze', (k) => { k.voice({ say: 'aa', dur: 0.5, pitch: [[0, 300], [1, 620]], vol: 0.9 }); k.noise({ kind: 'bp', f: [[0, 1500], [0.3, 500]], q: 0.7, dur: 0.4, at: 0.5, vol: 1.8 }); }, {});

registerFxLook('see_taiko', (f, x, y) => { f.play('see_taiko'); f.emit('ring', x, y, 90); f.shake(3); });
registerFxLook('mat_ok', (f, x, y) => { f.play('mat_ok'); f.emit('dust', x, y); f.shake(3); });
registerFxLook('mat_bad', (f, x, y) => { f.play('mat_bad'); f.emit('smoke', x, y); f.shake(6); });
registerFxLook('zure_on', (f, x, y) => { f.play('kyu_back', 0.5); f.emit('see_poof', x, y); });
registerFxLook('zure_off', (f, x, y) => { f.play('tick', 0.5, 0.8); f.emit('see_poof', x, y); });
registerFxLook('eye_half', (f) => f.play('eye_half', 0.8));
registerFxLook('eye_open', (f) => { f.play('eye_open'); f.shake(2); });
registerFxLook('eye_beam', (f, _x, _y, a) => { f.play('eye_beam'); f.squash(a, -16); f.shake(9); });
registerFxLook('dame_go', (f, x, y) => { f.play('see_taiko', 0.8, 1.2); f.emit('ring', x, y, 70); });
registerFxLook('dame_press', (f, x, y, _a, b) => { f.play('dame_press'); f.emit('dust', x - b, y); f.emit('dust', x + b, y); f.shake(9); });
registerFxLook('dame_fall', (f, x, y) => { f.play('break'); f.emit('break', x, y); f.shake(4); });
registerFxLook('niko_go', (f, x, y) => { f.play('niko_go'); f.emit('dust', x, y); });
registerFxLook('niko_tug', (f, x, y) => { f.play('niko_tug'); f.emit('sweat', x - 20, y); f.emit('sweat', x + 20, y); });
registerFxLook('niko_alone', (f, x, y) => f.emit('sweat', x, y));
registerFxLook('omoshi_no', (f, x, y) => { f.play('omoshi_no'); f.emit('smoke', x, y); });
registerFxLook('ya_pre', (f) => f.play('tick', 0.8, 0.7));
registerFxLook('ya_shot', (f, x, y, _a, b) => { f.play('ya_shot'); f.emit('see_paper', x, y, b); });
registerFxLook('ya_block', (f, x, y, a) => { f.play('ya_block'); f.emit('star', x, y); f.squash(a, -7); f.shake(3); });
registerFxLook('ya_stick', (f, x, y) => { f.play('ya_block', 0.4, 1.3); f.emit('dust', x, y); });
registerFxLook('geta_on', (f, x, y, a) => { f.play('geta'); f.play('grab'); f.emit('spark', x, y); f.squash(a, 9); });
registerFxLook('geta_off', (f, x, y, a) => { f.play('break', 0.7); f.emit('spark', x, y); f.squash(a, -7); });
registerFxLook('geta_step', (f, x, y) => { f.play('geta', 0.6); f.emit('spark', x, y); });
registerFxLook('suika_pop', (f, x, y, _a, b) => { f.play('suika_pop'); f.emit('splash', x, y, b); f.emit('star', x, y); f.shake(4); });
registerFxLook('see_bo', (f, x, y, a) => { f.play('throw'); f.emit('see_poof', x, y); f.squash(a, 6); });
registerFxLook('kyu_break', (f, x, y) => { f.play('kyu_break'); f.emit('break', x, y); });
registerFxLook('kyu_back', (f, x, y) => { f.play('kyu_back'); f.emit('sparkle', x, y); });
registerFxLook('hangu', (f, x, y) => { f.play('kyu_back'); f.emit('ring', x, y, 40); });
registerFxLook('gasa_open', (f, x, y) => { f.play('gasa_open'); f.emit('ring', x, y, 110); f.squash(0, 14); f.squash(1, 14); });
registerFxLook('gasa_pass', (f, x, y, a) => { f.play('see_bell', 0.6, 1 + a * 0.04); f.emit('wind', x, y); });
registerFxLook('gasa_rip', (f, x, y) => { f.play('see_shoji'); f.emit('see_paper', x, y, 1); f.emit('see_paper', x, y, -1); f.shake(6); });
registerFxLook('gasa_end', (f, x, y) => { f.play('splash'); f.emit('splash', x, y); f.shake(4); });
registerFxLook('naruko', (f, x, y, a, b) => { f.play('naruko', 1, 1 + b * 0.08); f.emit('ring', x, y, 40 + b * 25); f.squash(a, -10); });
registerFxLook('oome_wake', (f, x, y) => { f.play('oome_wake'); f.emit('ring', x, y, 200); f.shake(9); });
registerFxLook('oome_sneeze', (f, x, y) => { f.play('sneeze'); f.play('oome_wake', 0.8); f.emit('smoke', x, y); f.shake(8); });
registerFxLook('oome_go', (f, x, y) => { f.play('oome_wake'); f.emit('dust', x, y); f.shake(10); });
registerFxLook('oome_roll', (f, x, y) => { f.play('oome_roll'); f.emit('dust', x, y); f.shake(3); });
registerFxLook('see_room', (f, x, y, a) => { f.play('see_swap', 0.7, 1.15); f.emit('ring', x, y, 50); f.squash(a, 7); });
registerFxLook('omukae_grab', (f, x, y, a) => { f.play('grab'); f.emit('ring', x, y, 40); f.squash(a, 10); });
registerFxLook('omukae_slip', (f, x, y) => { f.play('see_jam'); f.emit('sweat', x, y); });
registerFxLook('omukae_open', (f, x, y) => { f.play('gasa_open'); f.play('goal'); f.emit('confetti', x, y); f.emit('ring', x, y, 140); f.shake(4); });
