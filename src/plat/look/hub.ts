// 境内の遊び道具・みやげ・注連縄の絵と、鈴の音
import { PAL, fade, pen } from '../../art/ink.ts';
import { circle, clamp, cos, face, flat, inner, lerp, outBack, plank, poly, put, putAt, rr, sin, slab, smooth, spr, wire } from '../../art/props/kit.ts';
import { panel, text } from '../../art/ui.ts';
import { registerEntLook, registerFxLook } from '../look.ts';
import { KUJI } from '../ents/hub.ts';

const EDGE = { edge: 5, shadow: 0.22 };

// ── 賽銭箱と大鈴 ──
const box = () =>
  spr('hub/saisen', -36, -34, 36, 4, () => {
    slab(-32, -24, 64, 24, 3, '#a8643a', '#6d3a2a', '#d3925a', 3, 1.2);
    slab(-35, -30, 70, 9, 2.5, '#8c4d30', '#57291f', '#c07f4c', 2, 1);
    for (let i = 0; i < 7; i++) inner(rr(-27 + i * 8, -28.5, 5, 4.6, 1), '#3b1c1c');
    inner(rr(-24, -17, 48, 14, 2), '#5a2c22');
    text(pen.c, '奉納', 0, -9.6, { size: 13, font: 'head', align: 'center', base: 'middle', color: PAL.gold });
    for (const x of [-29, 29]) for (const y of [-18, -5]) inner(circle(x, y, 1.6), PAL.gold);
  }, { ...EDGE, text: true });
const suzu = () =>
  spr('hub/suzu', -22, -4, 22, 44, () => {
    face(rr(-5, -3, 10, 10, 3), PAL.goldD, '#7d4418', PAL.gold, 2, 1);
    face(circle(0, 22, 17, 17), PAL.gold, PAL.goldD, PAL.goldL, 4, 2.4);
    inner(rr(-17, 21, 34, 4, 1.5), '#a45f1c');
    inner(rr(-15, 30, 30, 2.6, 1.3), '#4a2413');
    inner(circle(0, 31, 4.4), '#4a2413');
  }, EDGE);
registerEntLook('saisen', (c, e, _d, k, layer) => {
  const x = e.x + e.w / 2;
  if (layer === 'back') {
    // 鈴を吊る梁と、紅白の太い綱
    const y = e.y - 126;
    put(c, spr('hub/hari', -58, -14, 58, 158, () => {
      for (const s of [-1, 1]) slab(s * 46 - 5, -4, 10, 158, 2, '#9b5836', '#5f3024', '#c98756', 2.4, 1);
      slab(-57, -10, 114, 13, 4, '#b06a3f', '#6d3a2a', '#dd9f68', 2.6, 1.2);
    }, EDGE), x, y);
    const q = e.bell > 0 ? sin((110 - e.bell) * 0.34) * (e.bell / 110) * 0.42 : sin(k.time * 1.1) * 0.02;
    c.save();
    c.translate(x, y + 4);
    c.rotate(q);
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      c.strokeStyle = i % 2 ? PAL.paperL : PAL.red;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(0, 40 + i * 6.4);
      c.lineTo(0, 45 + i * 6.4);
      c.stroke();
    }
    c.restore();
    putAt(c, suzu(), x, y + 4, q);
  } else if (layer === 'mid') put(c, box(), x, e.y + e.h);
  else if (layer === 'front' && e.kuji >= 0) {
    const [un, say] = KUJI[e.kuji];
    const t = (420 - e.tm) / 60;
    const p = outBack(clamp((t - 0.35) / 0.3, 0, 1)) * smooth(clamp(e.tm / 14, 0, 1));
    if (p <= 0.01) return;
    c.save();
    c.translate(x, e.y - 164);
    c.scale(p, p);
    c.rotate(-0.02);
    panel(c, -142, -36, 284, 72, { kind: 'paper', r: 10 });
    text(c, un, 0, -13, { size: 25, font: 'head', align: 'center', base: 'middle', color: un.includes('凶') ? PAL.redD : PAL.goldD });
    text(c, say, 0, 17, { size: 16, align: 'center', base: 'middle', color: PAL.ink, max: 262 });
    c.restore();
  }
});
registerFxLook('suzu', ({ play, emit }, x, y) => {
  play('bell', 1);
  play('bell', 0.7, 1.26);
  emit('sparkle', x, y + 26);
  emit('ring', x, y + 26, 40);
});

// ── 大玉 ──
registerEntLook('oodama', (c, e, _d, _k, layer) => {
  if (layer !== 'mid') return;
  const r = e.w / 2;
  const x = e.x + r;
  const y = e.y + r;
  putAt(c, spr('hub/tama', -r - 4, -r - 4, r + 4, r + 4, () => {
    flat(circle(0, 0, r), PAL.paperL);
    if (pen.edge > 0) return;
    const col = [PAL.michi, PAL.paperL, PAL.gold, PAL.paperL, PAL.zure, PAL.paperL, PAL.pink, PAL.paperL];
    col.forEach((q, i) => {
      const a = (i / 8) * Math.PI * 2;
      const b = ((i + 1) / 8) * Math.PI * 2;
      const p = new Path2D();
      p.moveTo(0, 0);
      p.arc(0, 0, r, a, b);
      p.closePath();
      inner(p, q);
    });
    inner(circle(0, 0, 8), PAL.redD);
    inner(circle(-1, -1, 5.4), PAL.red);
  }, { edge: 5 }), x, y, e.rot);
  put(c, spr('hub/tamaS', -r, -r, r, r, () => {
    const k = pen.c;
    k.save();
    k.clip(circle(0, 0, r));
    const p = new Path2D();
    p.rect(-r, -r, r * 2, r * 2);
    p.addPath(circle(-4, -6, r * 0.94));
    k.fillStyle = fade('#3a1840', 0.26);
    k.fill(p, 'evenodd');
    k.restore();
    inner(circle(-r * 0.4, -r * 0.48, 6, 4), fade('#ffffff', 0.75));
  }), x, y);
});

// ── 章のみやげ ──
const wood = (x: number, y: number, w: number, h: number) => slab(x, y, w, h, 2, '#a8643a', '#6d3a2a', '#d3925a', 2, 1);
const MIYAGE: Record<number, () => void> = {
  1: () => {
    // 独楽
    slab(-2, -40, 4, 40, 1.5, '#c98756', '#7d4a30', '#e9b983', 1, 0.6);
    face(poly(-20, -26, 20, -26, 3, -4, -3, -4), PAL.red, PAL.redD, PAL.redL, 3, 1.4);
    inner(poly(-16.4, -21, 16.4, -21, 13, -17, -13, -17), PAL.gold);
    face(circle(0, -26, 20, 6), PAL.zure, PAL.zureD, PAL.zureL, 2, 1);
    inner(circle(0, -26, 12, 3.4), PAL.paperL);
    inner(circle(0, -26, 5, 1.6), PAL.red);
  },
  2: () => {
    // 縄の杭
    wood(-6, -42, 12, 42);
    for (let i = 0; i < 4; i++) face(rr(-12, -12 - i * 7, 24, 8, 4), PAL.straw, PAL.strawD, PAL.strawL, 1.8, 0.9);
    wire([9, -14, 18, -6, 20, 0], PAL.straw, 4, true);
  },
  3: () => {
    // 提灯
    wood(-3, -8, 6, 8);
    wood(-14, -4, 28, 4);
    face(circle(0, -26, 15, 17), PAL.lantern, '#d9691e', PAL.glow, 4, 2.4);
    for (let i = -2; i <= 2; i++) wire([-14 + Math.abs(i) * 1.6, -26 + i * 6, 14 - Math.abs(i) * 1.6, -26 + i * 6], fade('#a5441a', 0.5), 1.1);
    slab(-8, -45, 16, 5, 1.5, PAL.ink, '#160d18', PAL.inkL, 1.4, 0.6);
    slab(-8, -12, 16, 5, 1.5, PAL.ink, '#160d18', PAL.inkL, 1.4, 0.6);
    text(pen.c, '目', 0, -25.4, { size: 14, font: 'head', align: 'center', base: 'middle', color: PAL.redD });
  },
  4: () => {
    // 体重計
    slab(-20, -9, 40, 9, 2.5, PAL.stone, PAL.stoneD, PAL.stoneL, 2.4, 1.1);
    slab(-3, -34, 6, 26, 1.5, PAL.stone, PAL.stoneD, PAL.stoneL, 1.6, 0.8);
    face(circle(0, -36, 13), PAL.paperL, PAL.paperD, '', 2, 0);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.85 + i * 0.216);
      wire([cos(a) * 11, -36 + sin(a) * 11, cos(a) * 8, -36 + sin(a) * 8], PAL.ink, 1);
    }
    wire([0, -36, 7.4, -41], PAL.red, 2);
    inner(circle(0, -36, 2), PAL.ink);
  },
  5: () => {
    // 磁石
    const p = new Path2D('M-17,-2 L-17,-22 A17,17 0 0 1 17,-22 L17,-2 L7,-2 L7,-22 A7,7 0 0 0 -7,-22 L-7,-2Z');
    face(p, PAL.red, PAL.redD, PAL.redL, 2.6, 1.3);
    inner(rr(-17, -11, 10, 9, 0), PAL.stoneL);
    inner(rr(7, -11, 10, 9, 0), PAL.stoneL);
    inner(poly(1, -39, 17, -22, 17, -11, 7, -11, 7, -22, 1, -29), fade(PAL.zure, 0.95));
  },
  6: () => {
    // 風鈴。台ごと逆さま
    wood(-15, -3, 30, 3);
    wire([-11, -3, -11, -43, 6, -43], PAL.woodD, 3.4, true);
    face(new Path2D('M-6,-34 A12,12 0 0 1 18,-34 L15,-24 L-3,-24Z'), PAL.waterL, PAL.water, '#e9fbff', 2.4, 1.6);
    inner(circle(2, -32, 2.6), PAL.michi);
    inner(circle(10, -30, 2.6), PAL.michi);
    wire([6, -24, 6, -15], PAL.ink, 1.1);
    face(rr(1, -16, 10, 13, 1), PAL.paperL, PAL.paperD, '', 1.4, 0);
    inner(rr(3, -13, 6, 1.6, 0.5), PAL.zureD);
    inner(rr(3, -9.6, 6, 1.6, 0.5), PAL.zureD);
  },
  7: () => {
    // 花火の筒
    for (const [x, h, a, b] of [[-15, 30, PAL.purple, PAL.purpleD], [-4, 40, PAL.red, PAL.redD], [8, 26, PAL.indigo, PAL.indigoD]] as const) {
      slab(x, -h, 11, h, 2, a, b, '', 2.4, 0);
      inner(rr(x, -h + 5, 11, 4, 0), PAL.gold);
      inner(circle(x + 5.5, -h + 1.4, 4, 1.4), PAL.ink);
    }
    wire([-19, -10, 20, -10], PAL.straw, 4, true);
  },
  8: () => {
    // 障子の化け猫、ビリ
    const p = new Path2D('M-16,0 C-20,-16 -17,-28 -14,-34 L-16,-46 L-7,-38 L7,-38 L16,-46 L14,-34 C17,-28 20,-16 16,0Z');
    face(p, PAL.paperL, PAL.paperD, '#ffffff', 3, 0.6);
    for (const y of [-26, -13]) wire([-17, y, 17, y], PAL.woodL, 1.8);
    wire([0, -38, 0, 0], PAL.woodL, 1.8);
    inner(circle(-6, -31, 3, 3.6), PAL.gold);
    inner(circle(6, -31, 3, 3.6), PAL.gold);
    inner(circle(-6, -31, 1.1, 3), PAL.ink);
    inner(circle(6, -31, 1.1, 3), PAL.ink);
    wire([-3, -25, 0, -23, 3, -25], PAL.ink, 1.3);
  },
  9: () => {
    // ニコイチ号の像
    slab(-18, -5, 36, 5, 2, PAL.stone, PAL.stoneD, PAL.stoneL, 1.6, 0.8);
    slab(-10, -14, 7, 10, 1.5, PAL.michi, PAL.michiD, PAL.michiL, 1.6, 0.8);
    slab(3, -14, 7, 10, 1.5, PAL.zure, PAL.zureD, PAL.zureL, 1.6, 0.8);
    face(rr(-14, -36, 28, 24, 6), '#b06a3f', '#6d3a2a', '#dd9f68', 2.8, 1.3);
    slab(-21, -33, 7, 16, 3, PAL.zure, PAL.zureD, PAL.zureL, 1.6, 0.8);
    slab(14, -33, 7, 16, 3, PAL.michi, PAL.michiD, PAL.michiL, 1.6, 0.8);
    inner(circle(0, -25, 7.6), PAL.nightL);
    inner(circle(-3, -25, 2.6), PAL.michiL);
    inner(circle(3.4, -25, 2.6), PAL.zureL);
    face(rr(-8, -46, 16, 11, 4), PAL.gold, PAL.goldD, PAL.goldL, 1.8, 1);
    inner(circle(-3.4, -40.6, 1.7), PAL.ink);
    inner(circle(3.4, -40.6, 1.7), PAL.ink);
  },
};
registerEntLook('miyage', (c, e, _d, k, layer) => {
  if (layer !== 'back' || !(k.s.x.past ?? []).includes(e.ch) || !MIYAGE[e.ch]) return;
  const sw = e.ch === 6 ? sin(k.time * 1.7) * 0.03 : 0;
  putAt(c, spr('hub/miyage' + e.ch, -28, -54, 28, 4, MIYAGE[e.ch], { ...EDGE, text: e.ch === 3 }), e.x + e.w / 2, e.y + e.h, sw);
});

// ── 注連縄 ──
/** 章の縄の色 */
const CORD = ['', '#e2622f', '#d8a74f', '#6f63c9', '#c0593c', '#c8313b', '#3a63b8', '#8b3fa0', '#3f7d6c', '#b87b2f'];
registerEntLook('nawa', (c, e, _d, k, layer) => {
  if (layer !== 'back') return;
  const past: number[] = k.s.x.past ?? [];
  const w = e.w;
  const y = e.y;
  for (const x of [e.x, e.x + w])
    put(c, spr('hub/hashira', -14, -20, 14, 132, () => {
      slab(-7, -10, 14, 138, 2, '#b1423a', '#6f2030', '#da6f57', 3, 1.2);
      slab(-11, -16, 22, 9, 2.5, PAL.ink, '#160d18', PAL.inkL, 2, 0.8);
      slab(-10, 116, 20, 12, 2, PAL.stone, PAL.stoneD, PAL.stoneL, 2, 1);
    }, EDGE), x, y);
  const cx = e.x + w / 2;
  const sw = sin(k.time * 0.9) * 2;
  const fin = !!k.s.x.fin;
  // 切れた太い縄の両端。結ばれた縄が増えるほど、真ん中へ寄る
  const gap = fin ? 0 : lerp(w * 0.2, w * 0.05, past.length / 9);
  const dip = fin ? 26 : 34;
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x0 = cx + (s * w) / 2;
    const x1 = cx + s * gap;
    const y1 = y + (fin ? dip : dip + 18 - past.length * 1.6);
    const n = 13;
    let px = x0;
    let py = y + 4;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const nx = lerp(x0, x1, t);
      const ny = lerp(y + 4, y1, t) + sin(t * Math.PI) * 9 + sw * t * 0.5;
      const r = lerp(7, 12.5, t);
      c.strokeStyle = PAL.paperL;
      c.lineWidth = r * 2 + 4;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(nx, ny);
      c.globalCompositeOperation = 'source-over';
      if (i === 1) c.stroke();
      c.strokeStyle = i % 2 ? PAL.straw : PAL.strawL;
      c.lineWidth = r * 2;
      c.stroke();
      c.strokeStyle = PAL.strawD;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(nx - r * 0.55, ny - r * 0.86);
      c.lineTo(nx + r * 0.35, ny + r * 0.86);
      c.stroke();
      px = nx;
      py = ny;
    }
    // ほつれた先
    if (!fin) {
      c.strokeStyle = PAL.strawL;
      c.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(px, py + i * 4);
        c.lineTo(px - s * (9 + ((i * 7) & 3)), py + i * 6.4 + 3);
        c.stroke();
      }
    }
    // 紙垂
    for (const t of [0.3, 0.68]) {
      const sx = lerp(x0, x1, t);
      const sy = lerp(y + 4, y1, t) + sin(t * Math.PI) * 9 + 9;
      putAt(c, spr('hub/shide', -9, -2, 11, 36, () => face(poly(-5, 0, 5, 0, 2, 11, 9, 11, 5, 22, 10, 22, 0, 35, 2, 24, -3, 24, 0, 13, -7, 13), PAL.paperL, PAL.paperD, '', 1.6, 0), { shadow: 0.2 }), sx, sy, sin(k.time * 1.6 + t * 9 + s) * 0.09);
    }
  }
  // 越えた章の縄。1本ずつ、少しずつ違うたるみで結ばれている
  if (!fin)
    past.forEach((ch, i) => {
      const a = (i - (past.length - 1) / 2) * 3.6;
      const y1 = y + dip + 18 - past.length * 1.6 + a * 0.55 + sw * 0.5;
      c.strokeStyle = PAL.paperL;
      for (const [lw, col] of [[6.4, PAL.paperL], [3.8, CORD[ch] ?? PAL.red]] as const) {
        c.lineWidth = lw;
        c.strokeStyle = col;
        c.beginPath();
        c.moveTo(cx - gap - 8, y1);
        c.quadraticCurveTo(cx, y1 + 7 + a, cx + gap + 8, y1);
        c.stroke();
      }
    });
  else {
    // 直った縄の結び目。結び直しでズレた所は、団子のまま残っている
    const dango: number[] = k.s.x.dango ?? [];
    const lump3 = spr('hub/dango', -22, -20, 22, 22, () => {
      for (const [x, y, r] of [[-7, 3, 9.5], [8, 4, 9], [0, -6, 10.5]]) face(circle(x, y, r), PAL.straw, PAL.strawD, PAL.strawL, 2.6, 1.3);
      wire([-12, 2, -4, -4, 4, 2, 11, -3], PAL.strawD, 1.3);
      wire([-6, 9, 0, 3, 7, 9], PAL.strawD, 1.3);
    }, EDGE);
    for (const j of [0, 2]) if (dango[j]) put(c, lump3, cx + (j - 1) * 42, y + dip - 2);
    if (dango[1]) put(c, lump3, cx, y + dip + 2);
    else put(c, spr('hub/musubime', -26, -20, 26, 40, () => {
      face(circle(-11, 0, 12, 10), PAL.red, PAL.redD, PAL.redL, 3, 1.4);
      face(circle(11, 0, 12, 10), PAL.red, PAL.redD, PAL.redL, 3, 1.4);
      face(poly(-5, 4, 2, 4, -9, 34, -16, 30), PAL.red, PAL.redD, PAL.redL, 2, 1);
      face(poly(5, 4, -2, 4, 9, 34, 16, 30), PAL.red, PAL.redD, PAL.redL, 2, 1);
      face(circle(0, 1, 8), PAL.gold, PAL.goldD, PAL.goldL, 2.4, 1.2);
    }, EDGE), cx, y + dip + 2);
  }
});
void plank;
