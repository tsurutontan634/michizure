// 6章の見本の額。2人の小さな劇をくり返して、「何をすると、どうなるか」を見せる(部品 skymihon)。
// 劇は、秒から場面を作るだけの関数。箱の大きさは W×H、足もとの高さは床からの割合(0=床 1=天井)で書く。
import { drawHero } from '../../art/hero.ts';
import type { HeroAct } from '../../art/hero.ts';
import { PAL, fade } from '../../art/ink.ts';
import { ON, ON_EDGE, circle, evilEye, face, glowAt, inner, plank, put, rr, spr, twinkle } from '../../art/props/kit.ts';
import { keycap } from '../../art/ui.ts';
import { clamp, lerp } from '../../core/dmath.ts';
import { keyOf } from '../../game/labels.ts';
import { registerEntLook } from '../look.ts';

type C2D = CanvasRenderingContext2D;
const W = 156;
const H = 96;
const BODY = 26; // 小さな主役の背丈
const FLIP = 0.42; // 床と天井を行き来する秒数
const RIM = { edge: 2.6, edgeCol: PAL.paperL, shadow: 0.3 } as const;

/** a 秒から b 秒までで 0→1 */
const seg = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);
interface Me { x: number; /** 0=床 1=天井 */ p: number; g: 1 | -1; spin?: number; act?: HeroAct; v?: number; hold?: boolean; glow?: boolean }
interface Show {
  a: Me;
  b: Me;
  /** 押しているキー: [だれ(2=2人とも), キー, 押した瞬間からの秒(負なら、押しっぱなし)] */
  key?: [0 | 1 | 2, 'A' | 'B' | 'C', number][];
  floor?: [number, number][];
  roof?: [number, number][];
  under?: (c: C2D, time: number) => void;
  over?: (c: C2D, time: number) => void;
}
/** at 秒に反転して、床(0)か天井(1)へ移る人の高さと向き */
function hop(t: number, flips: number[], from: 0 | 1): { p: number; g: 1 | -1; spin: number; act?: HeroAct } {
  let side = from;
  let last = -9;
  for (const f of flips) if (t >= f) { side = (1 - side) as 0 | 1; last = f; }
  const u = clamp((t - last) / FLIP, 0, 1);
  const p = side ? u * u : 1 - u * u;
  return { p, g: side ? -1 : 1, spin: u < 1 ? Math.PI * (1 - u) * (1 - u) : 0, act: u < 1 ? 'fall' : undefined };
}
const walk = (t: number, pts: [number, number][]): { x: number; v: number } => {
  for (let i = 1; i < pts.length; i++)
    if (t < pts[i][0]) {
      const [t0, x0] = pts[i - 1];
      const [t1, x1] = pts[i];
      return { x: lerp(x0, x1, seg(t, t0, t1)), v: Math.abs(x1 - x0) < 0.5 || t < t0 ? 0 : x1 > x0 ? 3 : -3 };
    }
  return { x: pts[pts.length - 1][1], v: 0 };
};
const HB = H - 24; // 床から天井まで
const FL = H - 12;
const RF = 12;

/** 小さなよろい蟹 */
function kani(c: C2D, x: number, y: number, t: number, crack: number): void {
  c.save();
  c.translate(x, y);
  c.globalAlpha *= 1 - crack;
  c.strokeStyle = ON.l;
  c.lineWidth = 2.4;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(s * (6 + i * 4), -8);
    c.lineTo(s * (14 + i * 4) + Math.sin(t * 16 + i * 2) * 2, 0);
    c.stroke();
  }
  for (const s of crack > 0 ? [-1, 1] : [0]) {
    c.save();
    c.translate(s * crack * 24, -crack * 16);
    c.rotate(s * crack);
    put(c, spr('sky-mk' + s, -24, -26, 24, 2, () => face(new Path2D(s < 0 ? 'M-20,-4 Q-18,-22 0,-23 L3,-14 L-3,-8 L0,-3Z' : s > 0 ? 'M20,-4 Q18,-22 0,-23 L3,-14 L-3,-8 L0,-3Z' : 'M-20,-4 Q-18,-23 0,-23 Q18,-23 20,-4 Q0,0 -20,-4Z'), ON.m, ON.d, ON.l, 1.8, 1), { edge: 1.6, edgeCol: ON_EDGE }), 0, 0);
    c.restore();
  }
  if (!crack) evilEye(c, 0, -9, 4.5, [-0.6, 0], 1, 0.3, -0.1);
  c.restore();
}
/** 小さな行列。先頭の x */
function retsu(c: C2D, x: number, y: number, t: number): void {
  for (let i = 0; i < 4; i++) {
    const q = x + i * 13;
    const b = Math.abs(Math.sin(t * 9 + i)) * 1.8;
    put(c, spr('sky-mr' + (i === 2 ? 1 : 0), -9, -36, 9, 2, () => {
      if (i !== 2) face(rr(-0.9, -34, 1.8, 26, 0.6), ON.l, ON.d, '', 0.6, 0.4), inner(circle(0, -33, 3.4), ON_EDGE);
      face(new Path2D('M-6,0 L-4.4,-13 Q0,-17 4.4,-13 L6,0Z'), ON.m, ON.d, ON.l, 1.4, 0.8);
      face(circle(0, -17, 4), '#ead7ce', '#b59a9c', '#fff', 1, 0.6);
      face(new Path2D('M-7,-18 Q0,-26 7,-18Z'), ON.b, ON.d, ON.l, 1, 0.5);
    }, { edge: 1.4, edgeCol: ON_EDGE }), q, y - b);
  }
}

const SHOWS: Record<string, [number, (t: number) => Show]> = {
  // 同じ面の人がおとり。反対の面の人が C で落ちて、上から踏む
  fumu: [3.8, (t) => {
    const cx = 132 - seg(t, 0, 1.35) * 54;
    const hit = 1.35 + FLIP;
    return {
      a: { x: 34, ...hop(t, [1.35], 0) },
      b: { x: 74, ...hop(t, [1.35], 1), ...(t > hit && t < hit + 0.36 ? { p: 0.28 * Math.sin(((t - hit) / 0.36) * Math.PI), act: 'jump' as const } : t > hit ? { act: 'cheer' as const } : {}) },
      key: [[1, 'C', t - 1.2]],
      over: (c, k) => { if (t < hit + 0.6) kani(c, cx, FL, k, seg(t, hit, hit + 0.6)); if (t > hit && t < hit + 0.5) for (const q of [-1, 0, 1]) twinkle(c, 76 + q * 20, FL - 22 - Math.abs(q) * -8, 6, PAL.goldL); },
    };
  }],
  // 行列の来るほうの人が、先によける。通り過ぎたら、入れ替わって相方の番
  yokeru: [4.8, (t) => {
    const x = 160 - seg(t, 0.2, 4) * 230;
    return { a: { x: 38, ...hop(t, [0.75, 2.45], 1) }, b: { x: 118, ...hop(t, [0.75, 2.45], 0) }, key: [[1, 'C', t - 0.65], [1, 'C', t - 2.35]], over: (c, k) => retsu(c, x, FL, k) };
  }],
  // しがみつく。B を押している人は返らない。相方だけが降りてボタンを踏み、戻る。そのすきに戸をくぐる
  tsukamu: [5, (t) => {
    const cling = t > 0.35 && t < 2.35;
    const open = seg(t, 1.25, 1.45) * (1 - seg(t, 3.6, 3.8));
    const down = t > 1.22 && t < 1.95;
    return {
      a: { ...walk(t, [[0, 84], [2.5, 84], [3.4, 143]]), p: 0, g: 1, hold: cling, act: cling ? 'brace' : undefined },
      b: { x: 26, ...hop(t, [0.85, 1.95], 1) },
      roof: [[0, 52], [110, W]],
      key: [...(cling ? [[0, 'B', -1] as [0, 'B', number]] : []), [1, 'C', t - 0.75], [1, 'C', t - 1.85]],
      under: (c) => {
        c.fillStyle = down ? PAL.goldD : PAL.gold;
        c.fillRect(15, FL - (down ? 2 : 5), 22, down ? 2 : 5);
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        const h = (FL - RF) * (1 - open);
        if (h > 1) put(c, spr('sky-md', -6, -HB - 2, 6, 2, () => face(rr(-4, -HB, 8, HB, 1.5), PAL.wood, PAL.woodD, PAL.woodL, 1.4, 0.8), { edge: 1.2, edgeCol: PAL.gold }), 116, FL - (HB - h));
      },
    };
  }],
  // 自分の色の太鼓に落ちると、灯がともる
  tataku: [3.4, (t) => {
    const lit = [t > 0.42 && t < 3.2, t > 1.52 && t < 3.2];
    return {
      a: { ...walk(t, [[0, 44], [0.42, 44], [2.6, 128]]), ...hop(t, [0, 0.44, 1.54, 2.6], 1) },
      b: { ...walk(t, [[0, 62], [0.44, 62], [1.4, 94], [2.6, 112]]), ...hop(t, [0, 0.44 + 0.66, 1.54, 2.6], 0) },
      under: (c) => {
        for (const i of [0, 1] as const) {
          const x = i ? 94 : 44;
          if (lit[i]) glowAt(c, i ? PAL.zureL : PAL.michiL, x, FL, 34, 0.95);
          put(c, spr('sky-mt' + i, -20, -4, 20, 14, () => {
            face(rr(-17, 0, 34, 11, 3), i ? PAL.zure : PAL.michi, i ? PAL.zureD : PAL.michiD, i ? PAL.zureL : PAL.michiL, 1.6, 1);
            face(rr(-18, -2, 36, 4, 1.6), '#fff3da', '#d9b98e', '', 0.8, 0.4);
          }, { edge: 1.2, edgeCol: PAL.ink }), x, FL);
          if (lit[i]) for (const q of [-1, 1]) twinkle(c, x + q * 17, FL - 10, 5, PAL.goldL);
        }
      },
    };
  }],
  // 同じ列で C。まん中で足の裏が合い、2人で飛んで行く
  ashi: [4, (t) => {
    const at = 0.75;
    const meet = at + 0.24;
    const x = 34 + seg(t, meet + 0.25, 2.9) * 96;
    const end = t > 3;
    const on = t >= meet && !end;
    const m = (from: 0 | 1): Partial<Me> & { p: number; g: 1 | -1 } => {
      if (on) return { p: from ? 0.5 + BODY / 2 / (HB - BODY) : 0.5 - BODY / 2 / (HB - BODY), g: from ? 1 : -1, act: 'run', v: t > meet + 0.25 ? 3 : 0, glow: true };
      if (t < meet) { const q = hop(t, [at], from); return { ...q, spin: q.spin }; }
      const q = seg(t, 3, 3.25);
      return from ? { p: 0.72 * (1 - q * q), g: 1, act: q < 1 ? 'fall' : 'cheer' } : { p: 0.28 + 0.72 * q * q, g: -1, act: q < 1 ? 'fall' : 'cheer' };
    };
    return {
      a: { x, ...m(0) }, b: { x, ...m(1) }, floor: [[0, 56], [110, W]], roof: [[0, 56], [110, W]], key: [[2, 'C', t - at + 0.1]],
      under: (c) => { if (on) glowAt(c, PAL.goldL, x, H / 2, 30, 0.9); },
    };
  }],
  // 畳が光って回る瞬間に C。表と裏が入れ替わって、自分の色の門を通る
  mawaru: [4.4, (t) => {
    const at = 1.35;
    const u = seg(t, at, at + 0.35);
    const mid = H / 2;
    const go = walk(t, [[0, 48], [2.2, 48], [3.7, 146]]);
    const side = u < 0.5 ? 1 : -1;
    const hb = (HB - BODY);
    const pa = 0.5 + (Math.cos(u * Math.PI) * (5 + BODY / 2)) / hb;
    return {
      a: { ...go, p: pa, g: side as 1 | -1 }, b: { ...go, p: 1 - pa, g: -side as 1 | -1 },
      floor: [], roof: [], key: [[2, 'C', t - at + 0.05]],
      under: (c, k) => {
        c.fillStyle = PAL.nightL;
        c.fillRect(0, mid - 5, 24, 10);
        c.fillRect(72, mid - 5, W, 10);
        const warn = t < at && t > 0.5 && Math.sin(k * 22) > 0;
        if (warn || (u > 0 && u < 1)) glowAt(c, PAL.goldL, 48, mid, 40, 1);
        c.save();
        c.translate(48, mid);
        c.rotate(u * Math.PI);
        put(c, spr('sky-mta', -26, -8, 26, 8, () => face(rr(-23, -5, 46, 10, 1.5), '#a9c37a', '#71904f', '#d5e6a4', 1.4, 0.8), { edge: 1.4, edgeCol: PAL.paperL }), 0, 0);
        c.restore();
        for (const [y, col] of [[RF, PAL.zure], [mid + 5, PAL.michi]] as const) {
          c.fillStyle = fade(col, 0.8);
          c.fillRect(98, y, 11, mid - 5 - RF);
        }
      },
    };
  }],
};

function hero(c: C2D, who: 0 | 1, m: Me, time: number): void {
  const cy = FL - BODY / 2 - m.p * (HB - BODY);
  const y = cy + (m.g * BODY) / 2;
  if (m.glow) glowAt(c, PAL.goldL, m.x, y, 20, 0.6);
  drawHero(c, { who, x: m.x, y, face: (m.v ?? 0) < 0 ? -1 : 1, flipY: m.g === -1, scale: 0.72, angle: (m.spin ?? 0) * (who ? -1 : 1), act: m.act ?? (m.v ? 'run' : 'idle'), t: time + who, vx: m.v ?? 0, vy: 0, mood: m.act === 'cheer' ? 'happy' : 'normal' });
  if (m.hold) {
    c.strokeStyle = PAL.goldL;
    c.lineWidth = 2.6;
    for (const q of [-1, 1]) {
      c.beginPath();
      c.moveTo(m.x + q * 11, y - 7);
      c.lineTo(m.x + q * 15, y - 1);
      c.stroke();
    }
  }
}
const bands = (c: C2D, list: [number, number][], roof: boolean): void => {
  for (const [a, b] of list) {
    c.fillStyle = PAL.nightL;
    c.fillRect(a, roof ? 0 : FL, b - a, 12);
    c.fillStyle = roof ? '#8fc4ff' : '#ffb877';
    c.fillRect(a, roof ? RF - 2 : FL, b - a, 2);
  }
};

/** 吊り額。文字の位置が、額の中心。stand=1 なら、文字の行の床に立つ */
registerEntLook('skymihon', (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  const show = SHOWS[d.act];
  if (!show) return;
  const x = e.x + e.w / 2;
  const y = d.stand ? e.y + e.h - (28 + H / 2) * (d.z ?? 1.2) : e.y + e.h / 2;
  c.save();
  c.translate(x, y);
  c.scale(d.z ?? 1.2, d.z ?? 1.2);
  if (d.stand) put(c, spr('sky-mih-leg', -W / 2, H / 2 - 4, W / 2, H / 2 + 30, () => { for (const q of [-1, 1]) plank(q * 50 - 4, H / 2 - 2, 8, 30, { r: 2 }); }, RIM), 0, 0);
  else {
    c.strokeStyle = PAL.woodD;
    c.lineWidth = 2.4;
    c.beginPath();
    for (const q of [-1, 1]) {
      c.moveTo(q * 50, -H / 2 - 6);
      c.lineTo(q * 50, -H / 2 - (d.rope ?? 26));
    }
    c.stroke();
  }
  put(c, spr('sky-mih', -W / 2 - 14, -H / 2 - 14, W / 2 + 14, H / 2 + 14, () => {
    plank(-W / 2 - 8, -H / 2 - 8, W + 16, H + 16, { r: 6, top: 1 });
    inner(rr(-W / 2, -H / 2, W, H, 3), '#f6e9cf');
  }, RIM), 0, 0);
  c.beginPath();
  c.rect(-W / 2, -H / 2, W, H);
  c.clip();
  c.translate(-W / 2, -H / 2);
  const t = (k.time + (e.id % 7) * 0.13) % show[0];
  const q = show[1](t);
  bands(c, q.floor ?? [[0, W]], false);
  bands(c, q.roof ?? [[0, W]], true);
  q.under?.(c, k.time);
  hero(c, 0, q.a, k.time);
  hero(c, 1, q.b, k.time);
  q.over?.(c, k.time);
  // 押しているキー。押した人のそばに
  for (const [who, key, at] of q.key ?? []) {
    if (at >= 0.75 || (at < 0 && at > -0.9 && at !== -1)) continue;
    const held = at === -1;
    if (at < 0 && !held) continue;
    for (const i of who === 2 ? [0, 1] as const : [who] as const) {
      const m = i ? q.b : q.a;
      const cy = FL - BODY / 2 - m.p * (HB - BODY);
      keycap(c, keyOf(key, i), m.x > W - 34 ? m.x - 24 : m.x + 24, clamp(cy, 20, H - 20), { size: 18, align: 'center', hot: true, press: held || at < 0.3 ? 1 : 0, alpha: held ? 1 : clamp((0.75 - at) / 0.2, 0, 1) });
    }
  }
  c.restore();
});
