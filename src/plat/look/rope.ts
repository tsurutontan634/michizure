// 縄の絵。朱と青緑をよった注連縄。たるみ・張り・ふるえを見せる。
import { PAL } from '../../art/ink.ts';
import { clamp } from '../../core/dmath.ts';
import { registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { tie } from '../rules/rope.ts';

type C2D = CanvasRenderingContext2D;
/** 結び目と巻きついた角を通る線に、たるみを足して、細かい点の列にする */
function points(k: LookCtx): { pts: [number, number][]; len: number; tight: number } {
  const { s } = k;
  const r = s.rope!;
  const end = (i: 0 | 1): [number, number] => {
    const t = tie(s.h[i]);
    return [t[0] + k.at[i].x - s.h[i].x, t[1] + k.at[i].y - s.h[i].y];
  };
  const base: [number, number][] = [end(0), ...r.wr.map((w) => [w.x, w.y] as [number, number]), end(1)];
  let len = 0;
  for (let i = 1; i < base.length; i++) len += Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]);
  const slack = Math.max(0, r.L - len);
  const pts: [number, number][] = [base[0]];
  for (let i = 1; i < base.length; i++) {
    const [ax, ay] = base[i - 1];
    const [bx, by] = base[i];
    const l = Math.hypot(bx - ax, by - ay);
    const share = len > 0 ? l / len : 1;
    // 余った長さから、垂れ下がりの深さを見積もる
    const sag = Math.min(46, Math.sqrt(Math.max(0, slack * share) * (l + slack * share)) * 0.42) * (Math.abs(bx - ax) / (l + 1)) + Math.min(10, slack * 0.05);
    const n = Math.max(2, Math.ceil(l / 9));
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const w = r.pull[0] + r.pull[1] > 0 ? Math.sin(t * Math.PI) * Math.sin(k.time * 90 + t * 9) * 2.2 : 0;
      pts.push([ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(t * Math.PI) * sag + w]);
    }
  }
  return { pts, len, tight: r.tight };
}

function stroke(c: C2D, pts: [number, number][], w: number, col: string): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

registerRuleLook('rope', {
  front(c, k) {
    const { s } = k;
    if (!s.rope || (s.dead && s.dead.t > 4)) return;
    const { pts, tight } = points(k);
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    stroke(c, pts, 8, PAL.paperL);
    stroke(c, pts, 5.4, '#a87b3a');
    stroke(c, pts, 4.2, '#d9b063');
    // よりの筋。半分から先は相手の色が混ざる
    let run = 0;
    c.lineWidth = 1.7;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / l;
      const uy = (by - ay) / l;
      for (let q = (7 - (run % 7)) % 7; q < l; q += 7) {
        const x = ax + ux * q;
        const y = ay + uy * q;
        c.strokeStyle = i / pts.length < 0.5 ? PAL.michi : PAL.zure;
        c.beginPath();
        c.moveTo(x - uy * 2.2 - ux * 1.6, y + ux * 2.2 - uy * 1.6);
        c.lineTo(x + uy * 2.2 + ux * 1.6, y - ux * 2.2 + uy * 1.6);
        c.stroke();
      }
      run += l;
    }
    // 紙垂(しで)を中ほどに2枚
    for (const f of [0.36, 0.64]) {
      const j = clamp(Math.round(pts.length * f), 0, pts.length - 1);
      const [x, y] = pts[j];
      const sw = Math.sin(k.time * 3 + f * 9) * 0.18 + clamp((s.h[0].vx + s.h[1].vx) * -0.04, -0.6, 0.6);
      c.save();
      c.translate(x, y + 2);
      c.rotate(sw);
      c.fillStyle = PAL.paperL;
      c.beginPath();
      c.moveTo(-2, 0);
      c.lineTo(3, 0);
      c.lineTo(1, 6);
      c.lineTo(5, 6);
      c.lineTo(2, 13);
      c.lineTo(6, 13);
      c.lineTo(-1, 21);
      c.lineTo(0, 14);
      c.lineTo(-4, 14);
      c.lineTo(-1, 7);
      c.lineTo(-4, 7);
      c.closePath();
      c.fill();
      c.restore();
    }
    // 張りつめたら、結び目のまわりに短い線
    if (tight > 0.985) {
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 1.6;
      for (const p of [pts[0], pts[pts.length - 1]])
        for (let a = 0; a < 3; a++) {
          const an = k.time * 3 + a * 2.1;
          c.beginPath();
          c.moveTo(p[0] + Math.cos(an) * 13, p[1] + Math.sin(an) * 13);
          c.lineTo(p[0] + Math.cos(an) * 17, p[1] + Math.sin(an) * 17);
          c.stroke();
        }
    }
    c.restore();
  },
});
