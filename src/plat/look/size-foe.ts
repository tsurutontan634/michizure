// 4章 敵と危ない物の絵: とげ兜の俵ねずみ・大岩・丸太・杵・俵ねずみの山
import { PAL, hash } from '../../art/ink.ts';
import { ON, TAU, abs, circle, clamp, cos, evilEye, face, flat, grain, lookAt, plank, poly, put, putAt, rope, sagPts, sin, slab, spr, stud, wire } from '../../art/props/kit.ts';
import { registerEntLook } from '../look.ts';
import { pinAt } from '../ents/size-foe.ts';
import { T } from '../consts.ts';
import { RIM, STONE, STONED, STONEL, WARA, WARAD, WARAL, mon, only, posOf } from './size-ents.ts';

const HOT = { edge: 3, edgeCol: '#ff5c94', shadow: 0.22 };
/** 俵ねずみ。helm=とげ兜 */
const nezu = (helm: boolean, f: number) => spr(`sznezu${helm ? 1 : 0}${f}`, -24, -36, 24, 5, () => {
  wire([-13, -8, -20, -10, -22, -17 + f * 2], helm ? ON.l : '#8a6a5c', 3);
  for (const x of [-8, 7]) slab(x - 4 + (f ? 2 : -2), -4, 8, 5, 2, helm ? ON.l : '#8a6a5c', helm ? ON.b : '#5a4038', '', 1, 0);
  slab(-16, -22, 31, 20, 9, WARA, WARAD, WARAL, 3, 1.4);
  grain(-13, -19, 25, 14, WARAD, WARAL, 2, 4);
  for (const x of [-8, 1]) flat(poly(x, -22, x + 3, -22, x + 3, -2, x, -2), '#7a4d22');
  // 顔
  face(poly(8, -19, 19, -11, 19, -8, 8, -4), '#c9a896', '#8a6a5c', '#ecd3c5', 1.6, 0.8);
  flat(circle(19, -9.6, 2), helm ? ON.r : PAL.ink);
  if (helm) {
    face(poly(-17, -19, -14, -26, -12, -36, -6, -27, 0, -38, 6, -27, 12, -34, 14, -24, 18, -17), ON.b, ON.d, ON.l, 2.4, 1);
    for (const x of [-12, 0, 11]) wire([x, -34 + abs(x) * 0.15, x, -27], ON.p, 1.4);
    slab(-18, -20, 37, 4.4, 2, ON.m, ON.d, ON.r, 1, 0.6);
  } else {
    flat(circle(5, -23, 5), '#c9a896');
    flat(circle(5, -23, 2.6), PAL.pink);
  }
}, helm ? HOT : RIM);
registerEntLook('sz_kabu', only('mid', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  const cx = x + 13;
  const by = y + 26;
  if (e.hurt > 0) {
    putAt(c, nezu(true, 0), cx, by, 0, 1.3 * e.dir, 0.22);
    return;
  }
  const f = Math.floor(k.time * 8 + e.id) % 2;
  putAt(c, nezu(true, f), cx, by - f * 1.4, 0, e.dir, 1);
  c.save();
  c.translate(cx, by);
  c.scale(e.dir, 1);
  evilEye(c, 11, -14, 3.6, [1, 0], 1, 0.3, 0.3);
  c.restore();
}));
registerEntLook('sz_oiwa', only('mid', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  const R = e.r;
  const cx = x + R;
  const cy = y + R;
  const j = e.held >= 0 ? sin(k.time * 50) * 2 : e.wt > 0 && !e.on ? sin(k.time * 44) * 3 : 0;
  putAt(c, spr(`szoiwa${R}`, -R - 5, -R - 5, R + 5, R + 5, () => {
    const p: number[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const r = R * (0.95 + hash(i, 8) * 0.07);
      p.push(cos(a) * r, sin(a) * r);
    }
    face(poly(...p), '#5d4f6b', '#362b45', '#9284a3', 7, 3);
    for (let i = 0; i < 9; i++) flat(circle((hash(i, 1) - 0.5) * R * 1.4, (hash(i, 2) - 0.5) * R * 1.4, 2 + hash(i, 3) * 4), '#43364f');
    wire([-R * 0.6, -R * 0.2, -R * 0.2, 0, -R * 0.3, R * 0.5], '#362b45', 3);
    rope(sagPts(-R * 0.93, R * 0.3, R * 0.93, R * 0.3, 8, 16), 9, { base: '#d3a958' });
  }, HOT), cx + j, cy, e.ang);
  // 顔は回らない。止めている人をにらむ
  const eye = lookAt(k as never, cx, cy);
  for (const d of [-1, 1]) evilEye(c, cx + j + d * R * 0.32, cy - R * 0.16, R * 0.18, eye, e.held >= 0 ? 0.6 : 1, e.held >= 0 ? 1 : 0.4, d * 0.4);
}));
registerEntLook('sz_maruta', only('back', (c, e, d, k) => {
  const every = d.every ?? 150;
  const t = e.tm % every;
  if (t < every - 30) return;
  // 落ちてくる前の、砂の帯
  c.fillStyle = `rgba(226,37,111,${0.12 + 0.1 * sin(k.time * 30)})`;
  c.fillRect(e.x, e.y, e.w, (d.to ?? 40) * T);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = WARAL;
    c.fillRect(e.x + hash(i, 4) * e.w, e.y + ((k.time * 300 + i * 37) % 200), 2.4, 9);
  }
}));
registerEntLook('sz_log', only('mid', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  put(c, spr(`szlog${e.w}`, -5, -5, e.w + 5, e.h + 5, () => {
    slab(0, 0, e.w, e.h, 9, ON.b, ON.d, ON.l, 4, 1.6);
    grain(6, 5, e.w - 12, e.h - 10, ON.d, ON.l, 5, 5);
    for (const q of [7, e.w - 7]) { flat(circle(q, e.h / 2, 7), ON.m); flat(circle(q, e.h / 2, 3.4), ON.d); }
  }, HOT), x, y);
}));
registerEntLook('sz_kine', only('mid', (c, e, _d, k) => {
  const L = e.w / 2;
  for (const d of [-1, 1]) {
    const x = d < 0 ? e.x - L - 30 + e.u * (L + 30) : e.x + e.w + 30 - e.u * (L + 30);
    const jig = e.warn ? sin(k.time * 60) * 2 : 0;
    putAt(c, spr(`szkine${e.w}_${e.h}`, -5, -e.h / 2 - 4, L + 34, e.h / 2 + 4, () => {
      plank(L * 0.7, -9, 40, 18, { base: '#7b4b2c', dark: '#4a2a1c', light: '#b47a4a', seed: 3 });
      slab(0, -e.h / 2, L, e.h, 7, ON.m, ON.d, ON.r, 4, 1.8);
      for (const y of [-e.h / 2 + 12, e.h / 2 - 12]) stud(L / 2, y, 3);
    }, HOT), d < 0 ? x + L + jig : x - L + jig, e.y + e.h / 2, 0, -d, 1);
  }
}));
registerEntLook('sz_yama', only('mid', (c, e, _d, k) => {
  for (let j = e.pin.length - 1; j >= 0; j--) {
    const [x, y] = pinAt(e, j);
    if (e.pin[j]) putAt(c, nezu(false, 0), x + 8, y + 14, 1.7, 1);
    else putAt(c, nezu(false, Math.floor(k.time * 3 + j) % 2), x, y + 14 - abs(sin(k.time * 3 + j)) * 2, 0, -1, 1);
  }
}));
void [clamp, STONE, STONED, STONEL, mon];
