// 9章の敵の絵
import { PAL, pen } from '../../art/ink.ts';
import { ON, ON_EDGE, circle, evilEye, face, inner, poly, putAt, rr, sin, slab, spr, stud, twinkle, wire } from '../../art/props/kit.ts';
import type { Spr } from '../../art/props/kit.ts';
import { registerEntLook } from '../look.ts';
import { bubble } from '../../art/ui.ts';
import { ONI } from '../ents/robo-foe.ts';
import { cxOf, robo } from '../rules/robo-core.ts';
import { COL, FE } from './robo-body.ts';
import { lerpEnt, monoSpr, zako } from './robo-ents.ts';

registerEntLook('rashi', (c, e, _d, k, layer) => {
  if (layer !== (e.st === 1 ? 'front' : 'mid')) return;
  const [x, y] = e.st === 1 ? [e.x, e.y] : lerpEnt(k, e);
  const r = robo(k.s);
  const dir = e.st === 1 ? (e.slot === 2 ? -1 : 1) : e.st === 9 ? 1 : e.dir;
  const rx = e.st === 1 && r ? cxOf(r) : 0;
  void rx;
  const hop = e.st === 0 && Math.abs(e.vx) > 0.2 ? Math.abs(sin(k.time * 12 + e.id)) * 5 : 0;
  const rot = e.st === 9 ? e.tm * 0.4 : e.st === 1 ? sin(k.time * 26 + e.slot * 2) * 0.16 : sin(k.time * 12 + e.id) * 0.06;
  putAt(c, zako(0), x + 15, y + 40 - hop, rot, dir, 1);
  if (e.st !== 9) evilEye(c, x + 15 + dir * 3, y + 19 - hop, 5.4, [dir * 0.6, -0.3], e.st === 2 ? 0.3 : 1, e.st === 1 ? 1 : 0);
  if (e.st === 1 && e.slot === 0 && e.tm < 50) bubble(c, x + 10, y - 2, '離さん!', { size: 15 });
});
registerEntLook('ryumi', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const [x, y] = lerpEnt(k, e);
  const hot = e.st === 0 && e.tm >= (d.every ?? e.every ?? 120) - 34;
  putAt(c, zako(1), x + 15, y + 40, e.st === 9 ? e.tm * 0.4 : hot ? -0.12 * e.dir : 0, e.dir, 1);
  if (e.st !== 9) evilEye(c, x + 15 + e.dir * 3, y + 19, 5.4, [e.dir * 0.8, 0], e.st === 2 ? 0.3 : 1, hot ? 1 : 0);
  if (hot) twinkle(c, x + 15 + e.dir * 22, y + 8, 12 + sin(k.time * 50) * 4, PAL.white);
});
const oni = (w: number, up: number): Spr => spr(`九鬼${w}${up}`, -62, -118, 62, 6, () => {
  const q = COL[w];
  for (const s of [-1, 1]) {
    slab(s * 16 - 11, -20, 22, 20, 6, q.d, q.x, q.m, 2.4, 1.2);
    face(poly(s * 12 - 5, -72, s * 16, -96, s * 12 + 6, -72), PAL.gold, PAL.goldD, PAL.goldL, 2, 1);
  }
  face(rr(-32, -78, 64, 64, 20), q.m, q.d, q.l, 5, 2.4);
  // 虎の腰巻
  slab(-32, -32, 64, 18, 5, PAL.gold, PAL.goldD, PAL.goldL, 2, 1);
  if (!pen.edge) {
    for (const x of [-24, -8, 8, 22]) inner(poly(x, -32, x + 6, -32, x + 1, -20), PAL.ink);
    inner(rr(-13, -46, 30, 9, 4), '#4a1020');
    inner(poly(-10, -38, -6, -46, -3, -38), PAL.paperL);
    inner(poly(8, -38, 11, -46, 14, -38), PAL.paperL);
  }
  // 金棒
  const a = up ? -1 : 0;
  const x = 40;
  const y = up ? -84 : -44;
  void a;
  slab(x - 8, y - 30, 17, 62, 7, FE.m, FE.d, FE.l, 3, 1.4);
  for (const t of [-22, -10, 2]) for (const s of [-4, 5]) stud(x + s, y + t, 2.4, FE.l, FE.d, '#dde3ee');
  face(circle(x - 2, y + 26, 10), q.m, q.d, q.l, 2, 1);
}, { edge: 4, edgeCol: ON_EDGE, shadow: 0.28 });
registerEntLook('roni', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const [x, y] = lerpEnt(k, e);
  const up = e.st === 1;
  const p = up ? e.tm / ONI.WARN : 0;
  const hit = e.st === 3 && e.tm < 12;
  putAt(c, oni(e.c, up ? 1 : 0), x + 32 + (e.shk ? sin(k.time * 80) * 4 : 0) + (hit ? e.dir * 20 : 0), y + 80, e.st === 9 ? e.tm * 0.3 : up ? -0.22 * p * e.dir : hit ? 0.5 * e.dir : sin(k.time * 5) * 0.04, e.dir, 1);
  if (e.st !== 9) for (const s of [-10, 10]) evilEye(c, x + 32 + e.dir * 3 + s, y + 23, 7, [e.dir * 0.6, 0], e.st === 2 ? 0.3 : 1, up ? 1 : 0, s > 0 ? -0.4 : 0.4);
  for (let i = 0; i < ONI.HP; i++) {
    c.fillStyle = i < e.hp ? COL[e.c].m : 'rgba(255,252,243,0.5)';
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x + 14 + i * 18, y - 26, 6, 0, 7);
    c.fill();
    c.stroke();
  }
});
const tako = (): Spr => spr('九凧', -56, -30, 56, 30, () => {
  face(poly(-48, -8, -30, -18, 30, -18, 48, -8, 40, 16, -40, 16), ON.b, ON.d, ON.l, 4, 2);
  if (!pen.edge) {
    inner(circle(0, 0, 13), ON.r);
    wire([-44, -8, 44, -8], PAL.woodL, 2);
    wire([0, -18, 0, 16], PAL.woodL, 2);
  }
  face(poly(-46, 14, -56, 30, -36, 16), ON.r, ON.m, ON.p, 1.6, 0.8);
  face(poly(46, 14, 56, 30, 36, 16), ON.r, ON.m, ON.p, 1.6, 0.8);
}, { edge: 3.4, edgeCol: ON_EDGE });
registerEntLook('rtako', (c, e, d, k, layer) => {
  if (layer !== 'front') return;
  const [x, y] = lerpEnt(k, e);
  const hot = e.tm > (d.every ?? e.every ?? 190) - 50;
  putAt(c, tako(), x + 48, y + 14 + sin(k.time * 3) * 4, e.st === 9 ? e.tm * 0.3 : sin(k.time * 2) * 0.08 + (e.shk ? sin(k.time * 70) * 0.2 : 0));
  for (const s of [-14, 14]) evilEye(c, x + 48 + s, y + 10 + sin(k.time * 3) * 4, 7, [0, 0.8], 1, hot ? 1 : 0);
  if (hot && e.st === 0) putAt(c, monoSpr('hanabi', 48), x + 48, y + 46, sin(k.time * 20) * 0.1, 0.7);
});
const tawara = (): Spr => spr('九俵', -30, -30, 30, 30, () => {
  face(circle(0, 0, 24), PAL.straw, PAL.strawD, PAL.strawL, 4, 2);
  if (!pen.edge) {
    inner(circle(0, 0, 15), PAL.strawL);
    inner(circle(0, 0, 11), PAL.strawD);
    for (const a of [0, 1.57]) wire([Math.cos(a) * -15, Math.sin(a) * -15, Math.cos(a) * 15, Math.sin(a) * 15], ON.m, 3);
  }
}, { edge: 3.4, edgeCol: ON_EDGE });
registerEntLook('rtawara', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const [x, y] = lerpEnt(k, e);
  c.save();
  c.translate(x + 20, y + 20);
  c.scale(0.86, 0.86);
  putAt(c, tawara(), 0, 0, e.rot);
  c.restore();
});
