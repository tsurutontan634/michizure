// 2章のボス 弁慶の絵。体は部位ごとの切り絵(骨組み)。当たりの箱は ents/rope-boss.ts の partsOf と同じ所に描く
import { PAL, fade, pen } from '../../art/ink.ts';
import { TAU, circle, clamp, face, glowAt, inner, poly, put, putAt, rr, sin, slab, spr, stud, wire } from '../../art/props/kit.ts';
import { text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook, type LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { BK, partsOf } from '../ents/rope-boss.ts';
import { ON_COL, RIMW, STRAW, only, posOf } from './rope-ents.ts';

const SKIN: [string, string, string] = ['#d98f6c', '#9c4f48', '#f7c39a'];
const ROBE: [string, string, string] = ['#3d4466', '#20233d', '#6b769c'];
const CLOTH: [string, string, string] = ['#f4e8cf', '#c5b293', '#ffffff'];
const EVIL = { edge: 3.4, edgeCol: PAL.paperL, shadow: 0.25 };

/** 高下駄の足。底が y=0、幅2.5タイル */
const foot = () => spr('bkfoot', -52, -230, 52, 8, () => {
  face(poly(-24, -230, 24, -230, 27, -46, -25, -46), ...SKIN, 4, 2);
  slab(-27, -96, 56, 52, 6, ...CLOTH, 3, 1.4);
  if (!pen.edge) for (const y of [-86, -74, -62]) wire([-26, y, 28, y - 4], '#c5b293', 2.4);
  face(new Path2D('M-34,-22 C-38,-46 -20,-50 0,-48 L22,-46 C40,-42 42,-22 40,-20Z'), ...SKIN, 3, 1.4);
  slab(-40, -22, 80, 10, 2, '#8f6147', '#573931', '#d3a673', 2, 1);
  slab(-30, -14, 14, 14, 1, '#6d4c3f', '#43302f', '#a8764e', 1.6, 0.8);
  slab(16, -14, 14, 14, 1, '#6d4c3f', '#43302f', '#a8764e', 1.6, 0.8);
  if (!pen.edge) wire([-6, -44, 4, -24, 16, -44], PAL.red, 5);
}, EVIL);
/** 頭。あごの下が y=0。mood 0 怒り 1 いたい */
const head = (mood: number) => spr(`bkhead${mood}`, -86, -118, 86, 14, () => {
  // 白い頭巾
  face(new Path2D('M-62,0 C-74,-44 -50,-92 0,-94 C50,-92 74,-44 62,0Z'), ...CLOTH, 5, 2.4);
  face(new Path2D('M-46,-4 C-52,-40 -36,-66 0,-66 C36,-66 52,-40 46,-4 C34,8 -34,8 -46,-4Z'), ...SKIN, 4, 2);
  if (pen.edge) return;
  // ひげ・眉・目・口
  inner(new Path2D('M-40,-14 C-30,14 30,14 40,-14 C26,-4 14,-10 0,-10 C-14,-10 -26,-4 -40,-14Z'), '#2f2233');
  if (mood) {
    for (const q of [-1, 1]) {
      wire([q * 28, -44, q * 14, -37, q * 28, -30], '#2f2233', 5);
      inner(circle(q * 34, -22, 5, 9), '#7fd0e8');
    }
    inner(circle(0, -8, 11, 9), '#7a2438');
  } else {
    for (const q of [-1, 1]) {
      face(poly(q * 38, -58, q * 8, -46, q * 8, -39, q * 38, -49), '#2f2233', '#140c18', '', 1);
      inner(circle(q * 22, -36, 9, 7), '#ffffff');
      inner(circle(q * 20, -35, 3.8), ON_COL);
    }
    inner(rr(-14, -12, 28, 6, 3), '#7a2438');
  }
  inner(circle(0, -26, 8, 6), SKIN[1]);
}, EVIL);
const torso = (w: number, h: number) => spr(`bkbody${w},${h}`, -w / 2 - 24, -h - 10, w / 2 + 24, 8, () => {
  face(new Path2D(`M${-w / 2},0 L${-w / 2 - 12},${-h * 0.72} Q${-w / 2},${-h} 0,${-h} Q${w / 2},${-h} ${w / 2 + 12},${-h * 0.72} L${w / 2},0Z`), ...ROBE, 5, 2.4);
  if (pen.edge) return;
  inner(poly(-w * 0.2, -h, 0, -h * 0.5, w * 0.2, -h), CLOTH[0]);
  inner(rr(-w / 2, -h * 0.38, w, 12, 2), PAL.red);
  for (const q of [-1, 0, 1]) inner(circle(q * w * 0.22, -h * 0.66, 10), CLOTH[1]);
}, EVIL);

registerEntLook('benkei', (c, e, _d, k, layer) => {
  if (layer === 'hud') {
    if (k.s.sec !== e.sec || e.act === 'end') return;
    // 体力 = 背中の七つ道具。落ちた分は影になる
    const x0 = 480 - 6 * 25;
    slabHud(c, x0 - 92, 46, 424, 46);
    text(c, '弁慶', x0 - 54, 69, { size: 19, align: 'center', color: PAL.paperL });
    for (let i = 0; i < 7; i++) {
      const on = i < e.hp;
      const x = x0 + i * 50;
      const hit = i === e.hp && e.flash > 0;
      c.save();
      c.translate(x, 69 + (hit ? -e.flash * 0.6 : 0));
      if (hit) c.rotate(e.flash * 0.1);
      c.globalAlpha = on || hit ? 1 : 0.28;
      put(c, tool(i), 0, 0);
      c.restore();
    }
    return;
  }
  if (e.act !== 'end') return body(c, e, k, layer);
  if (e.dan === 5) return lie(c, e, k, layer);
  // 段の終わり: 痛がってから、次の橋へ跳んで逃げる
  const u = Math.max(0, e.tm + k.v.a - 30);
  if (u > 80) return;
  c.save();
  c.translate(u * 7, -(u * 15 - u * u * 0.06));
  body(c, e, k, layer);
  c.restore();
});
/** ⑤ 倒れていき、橋の上に大の字 */
function lie(c: CanvasRenderingContext2D, e: Ent, k: LookCtx, layer: string): void {
  if (layer !== 'back') return;
  // 橋より下にめり込んだ半身は見せない
  c.save();
  c.beginPath();
  c.rect(e.cx - 20 * T, e.gy - 20 * T, 40 * T, 20 * T + 6);
  c.clip();
  body(c, e, k, layer);
  c.restore();
}
function body(c: CanvasRenderingContext2D, e: Ent, k: LookCtx, layer: string): void {
  const p = partsOf(e);
  const g = e.gy;
  const fxX = (() => { const q = k.prev.e.find((z) => z.id === e.id); return q && k.prev !== k.s && Math.abs(q.fx - e.fx) < 60 ? q.fx + (e.fx - q.fx) * k.v.a : e.fx; })();
  const hurt = e.flash > 0 ? sin(e.flash * 2) * 4 : 0;
  if (e.act === 'down') {
    // 転んで、頭が橋の上に落ちてくる。踏める所が光る
    if (layer === 'back') {
      const s = Math.min(1, e.tm / 10);
      putAt(c, torso(150, 90), e.hx + (e.hx < e.cx ? -110 : 110), g + 10, 0, 1, 0.9);
      glowAt(c, PAL.gold, e.hx, p.head.y, 90 + sin(k.time * 8) * 8, 0.6);
      putAt(c, head(1), e.hx, g + 24 - (1 - s) * 60, sin(k.time * 5) * 0.04, 0.86, 0.94);
    }
    if (layer === 'front') arrow(c, e.hx, p.head.y - 26 + sin(k.time * 8) * 5, PAL.gold);
    return;
  }
  if (e.dan === 2) {
    if (layer === 'back' && (e.act === 'shadow' || e.act === 'lock' || e.act === 'fall')) {
      const u = e.act === 'shadow' ? 0.6 + 0.2 * sin(k.time * 12) : 1;
      c.fillStyle = fade(e.act === 'shadow' ? PAL.ink : ON_COL, 0.35 + u * 0.3);
      c.beginPath();
      c.ellipse(fxX, g - 1, 50 * u, 9 * u, 0, 0, TAU);
      c.fill();
      if (e.act !== 'shadow') {
        c.strokeStyle = '#ff5c94';
        c.lineWidth = 3;
        c.setLineDash([9, 7]);
        c.strokeRect(p.foot.x, g - 70, p.foot.w, 70);
        c.setLineDash([]);
      }
    }
    if (layer === 'mid' && (e.act === 'fall' || e.act === 'stay')) putAt(c, foot(), fxX + hurt, g - e.fh, 0, e.foot ? -1 : 1, 1);
    if (layer === 'mid' && e.act === 'rest' && e.tm < 30) putAt(c, foot(), fxX, g - e.tm * 12, 0, e.foot ? -1 : 1, 1);
    return;
  }
  if (e.dan === 3) {
    if (layer !== 'mid') return;
    const run = e.act === 'dash';
    const bob = run ? Math.abs(sin(e.tm * 0.3)) * 8 : sin(k.time * 2) * 2;
    const y = g - e.fh - bob;
    for (const q of [-1, 1]) slab2(c, fxX + q * 22 + (run ? sin(e.tm * 0.3 + q) * 14 : 0), y);
    putAt(c, torso(100, 110), fxX + hurt, y - 30, run ? e.dir * 0.14 : 0);
    for (let i = 0; i < e.hp; i++) putAt(c, tool(i), fxX - e.dir * 46 + (i - 3) * 6, y - 128 - (i % 2) * 8, (i - 3) * 0.24 - e.dir * 0.3, 1.1);
    putAt(c, head(0), fxX + e.dir * 12, y - 112, 0, e.dir * 0.72, 0.72);
    if (e.act === 'tell' || e.act === 'nagi') for (let i = 0; i < 4; i++) arrowSide(c, fxX + e.dir * (70 + i * 28 + ((k.time * 60) % 28)), g - 40, e.dir, fade('#ff5c94', 0.75));
    return;
  }
  // ④⑤ 立ち往生。膝=高4、肩=高8、まげ=高9.5
  if (layer !== 'back') return;
  c.save();
  c.translate(e.cx, g);
  c.rotate(e.ang || 0);
  c.translate(-e.cx, -g);
  const sh = e.act === 'shake' ? sin(k.time * 60) * 6 : e.act === 'tame' ? sin(k.time * 40) * 2 : 0;
  const x = e.cx + sh + hurt;
  putAt(c, torso(BK.KNEE * T, (BK.SHO - BK.KNEE) * T + 10), x, g - BK.KNEE * T + 6, 0);
  put(c, spr('bkhiza', -7 * 16 - 10, -BK.KNEE * T - 6, 7 * 16 + 10, 8, () => {
    for (const q of [-1, 1]) {
      face(new Path2D(`M${q * 112},${-BK.KNEE * T} L${q * 8},${-BK.KNEE * T} L${q * 20},-70 L${q * 40},0 L${q * 92},0 L${q * 88},-60Z`), ...ROBE, 5, 2.4);
      slab(q * 66 - 28, -22, 56, 22, 4, ...CLOTH, 2.4, 1.2);
    }
  }, EVIL), x, g);
  // 倒れたら、頭は橋の上へ出す
  const hx = x - (e.act === 'end' ? Math.sign(e.ang || 0) * 1.7 * T * Math.min(1, e.tm / 52) : 0);
  if (e.dan === 5) put(c, spr('bkmage', -20, -56, 20, 6, () => { slab(-8, -44, 16, 46, 6, '#2f2233', '#140c18', '#5a4658', 2, 1); face(circle(0, -44, 13), STRAW, '#9b6f33', '#f4d894', 2, 1); }, RIMW), hx, g - BK.MAGE * T + 44);
  putAt(c, head(e.flash > 0 || e.act === 'end' || Math.abs(e.ang || 0) > 0.1 ? 1 : 0), hx, g - BK.SHO * T + 8, 0, e.dan === 5 ? 0.5 : 0.66);
  if (e.act === 'tame') { text(c, 'ぶる……', x, g - 9.6 * T, { size: 22, align: 'center', color: PAL.paperL }); }
  c.restore();
}
function slab2(c: CanvasRenderingContext2D, x: number, y: number): void {
  put(c, spr('bkleg', -22, -48, 22, 6, () => { slab(-13, -46, 26, 40, 4, ...CLOTH, 2.4, 1.2); slab(-18, -10, 36, 10, 2, '#8f6147', '#573931', '#d3a673', 1.6, 0.8); }, EVIL), x, y);
}
function slabHud(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.fillStyle = fade(PAL.ink, 0.72);
  c.beginPath();
  c.roundRect(x, y, w, h, 10);
  c.fill();
}
function arrow(c: CanvasRenderingContext2D, x: number, y: number, col: string): void {
  c.fillStyle = col;
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x - 15, y - 12);
  c.lineTo(x + 15, y - 12);
  c.lineTo(x, y + 9);
  c.closePath();
  c.stroke();
  c.fill();
}
function arrowSide(c: CanvasRenderingContext2D, x: number, y: number, dir: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - 14);
  c.lineTo(x + dir * 16, y);
  c.lineTo(x, y + 14);
  c.fill();
}
/** 七つ道具: 薙刀 まさかり 熊手 木づち のこぎり さすまた 刀 */
const tool = (i: number) => spr(`bktool${i}`, -20, -26, 20, 26, () => {
  slab(-2.4, -14, 4.8, 34, 1.4, '#a8764e', '#6d4c3f', '#d3a673', 1, 0.6);
  const S: [string, string, string] = ['#b9c6d2', '#6b7a8f', '#ffffff'];
  if (i === 0) face(new Path2D('M-3,-12 C-6,-20 2,-26 8,-26 C4,-20 5,-14 3,-12Z'), ...S, 1.2, 0.7);
  else if (i === 1) face(new Path2D('M2,-20 L15,-22 C18,-14 16,-6 13,-3 L2,-8Z'), ...S, 1.4, 0.8);
  else if (i === 2) for (const q of [-9, -3, 3, 9]) wire([0, -12, q, -16, q, -24], S[0], 2.8, true);
  else if (i === 3) slab(-13, -23, 26, 12, 2, '#8f6147', '#573931', '#d3a673', 1.6, 0.8);
  else if (i === 4) face(poly(-4, -10, 12, -14, 14, -22, -6, -24), ...S, 1.2, 0.7);
  else if (i === 5) { wire([0, -10, -10, -14, -10, -24], S[0], 3.4, true); wire([0, -10, 10, -14, 10, -24], S[0], 3.4, true); } else face(new Path2D('M-3,-4 L-3,-22 L2,-26 L3,-4Z'), ...S, 1, 0.6);
  stud(0, 17, 2.6);
}, RIMW);

registerEntLook('bk_kobu', only('front', (c, e, _d, k) => {
  if (!e.peg) return;
  const [x, y] = posOf(e, k);
  // 肩のこぶは、肩当ての角の先に付いている
  const b = k.s.e.find((q) => q.id === e.boss);
  if (b?.dan === 4) {
    const dy = b.gy - BK.SHO * T - (y + 7);
    if (dy > 12) put(c, spr(`bktsuno${Math.round(dy)}`, -12, -4, 12, dy + 4, () => slab(-5, 0, 10, dy, 3, '#8f6147', '#573931', '#d3a673', 1.8, 0.9), RIMW), x + 7, y + 7);
  }
  glowAt(c, PAL.gold, x + 7, y + 7, 40 + sin(k.time * 7) * 6, 0.8);
  put(c, spr('bkkobu', -18, -18, 18, 18, () => {
    face(circle(0, 0, 13), STRAW, '#9b6f33', '#f4d894', 2, 1);
    for (const q of [-5, 0, 5]) wire([-11, q, 11, q - 2], '#8d5f2b', 1.6);
  }, RIMW), x + 7, y + 7);
}));
registerEntLook('bk_dai', only('mid', (c, e, _d, k) => {
  const b = k.s.e.find((q) => q.id === e.boss);
  const sh = b?.act === 'shake' ? sin(k.time * 60) * 5 : 0;
  c.save();
  if (b?.ang) {
    c.translate(b.cx, b.gy);
    c.rotate(b.ang);
    c.translate(-b.cx, -b.gy);
  }
  put(c, spr(`bkdai${e.w}`, -4, -4, e.w + 4, 18, () => { slab(0, 0, e.w, 12, 5, ...CLOTH, 2.2, 1.2); if (!pen.edge) inner(rr(2, 7, e.w - 4, 2, 1), PAL.red); }, RIMW), e.x + sh, e.y);
  c.restore();
}));
registerEntLook('bk_wave', only('front', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  const u = 1 - clamp((e.tm * BK.WAVE) / (BK.WAVE_LEN * T), 0, 1) * 0.5;
  putAt(c, spr('bkwave', -24, -34, 24, 6, () => face(new Path2D('M-20,0 C-14,-10 -8,-30 12,-30 C4,-24 6,-16 14,-18 C12,-8 18,-4 20,0Z'), '#b9a38a', '#6f5a58', '#f2e2c4', 2.4, 1.2), { edge: 3, edgeCol: '#ff5c94' }), x + 13, y + e.h, 0, e.dir * u, u);
}));
registerEntLook('bk_nagi', only('front', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  putAt(c, spr('bknagi', -58, -16, 58, 16, () => {
    slab(-50, -3, 74, 6, 2, '#a8764e', '#6d4c3f', '#d3a673', 1.2, 0.7);
    face(new Path2D('M22,-6 C36,-16 50,-10 54,2 C44,0 32,6 22,6Z'), '#b9c6d2', '#6b7a8f', '#ffffff', 1.6, 0.9);
    stud(22, 0, 4, PAL.red, PAL.redD, PAL.redL);
  }, { edge: 3, edgeCol: '#ff5c94' }), x + 48, y + e.h / 2, 0, e.dir, 1);
}));
/** 橋の端の柱。弁慶がぶつかると折れる */
registerEntLook('bk_hashira', only('back', (c, e, _d, k) => {
  const h = e.h;
  const post = (y0: number, y1: number) => spr(`bkhashira${y0},${y1}`, -26, y0 - 26, 26, y1 + 6, () => {
    slab(-13, y0, 26, y1 - y0, 3, '#b0463f', '#7a2438', '#e0786a', 3, 1.4);
    if (y0 === 0) slab(-20, -12, 40, 14, 4, '#3d4466', '#20233d', '#6b769c', 2, 1);
    // ひび。ぶつければ折れそう
    if (y0 === 0 && y1 === h && !pen.edge) wire([-9, h - 60, -1, h - 52, -5, h - 44, 9, h - 36], PAL.ink, 2.6);
    if (y1 === h) slab(-18, y1 - 18, 36, 18, 3, '#6b769c', '#3d4466', '#b9c6d2', 2, 1);
  }, RIMW);
  const x = e.x + e.w / 2;
  if (!e.dead) {
    const b = k.s.e.find((q) => q.t === 'benkei' && q.sec === e.sec);
    const near = b && Math.abs(b.fx - e.x) < 5 * T && b.act === 'dash' ? sin(k.time * 60) * 2 : 0;
    put(c, post(0, h), x + near, e.y);
    return;
  }
  put(c, post(h - 50, h), x, e.y);
  if (e.dead < 50) putAt(c, post(0, h - 54), x + e.dead * 3, e.y + e.dead * e.dead * 0.16, e.dead * 0.05, 1, 1);
}));
/** 倒れた弁慶の腹 */
registerEntLook('bk_hara', only('mid', (c, e) => {
  const u = e.pop > 0 ? sin((e.pop / 14) * Math.PI * 3) * (e.pop / 14) * 0.22 : 0;
  putAt(c, spr('bkhara', -88, -62, 88, 14, () => {
    face(new Path2D('M-80,8 C-78,-34 -40,-54 0,-54 C40,-54 78,-34 80,8Z'), ...SKIN, 5, 2.4);
    if (pen.edge) return;
    wire([-7, -30, 0, -24, 7, -30], SKIN[1], 4);
    inner(new Path2D('M-79,2 C-40,-8 40,-8 79,2 L80,8 L-80,8Z'), PAL.red);
  }, EVIL), e.x + e.w / 2, e.y + 56, 0, 1 + u, 1 - u);
}));
