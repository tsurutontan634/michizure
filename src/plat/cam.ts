// カメラ。画面ごとに別々に動く(盤面の計算には影響しない)
import { clamp } from '../core/dmath.ts';
import { VIEW_H, VIEW_W } from '../core/types.ts';
import { T } from './consts.ts';
import type { Level } from './level.ts';
import type { PlatState } from './state.ts';

export interface Cam {
  x: number; // 画面中央に映す世界座標
  y: number;
  z: number; // 拡大率
  lead: number;
  shake: number;
  ox: number; // 揺れ
  oy: number;
  /** 最初の1回は滑らせずに合わせる */
  fresh: boolean;
}
export const newCam = (): Cam => ({ x: 0, y: 0, z: 1, lead: 0, shake: 0, ox: 0, oy: 0, fresh: true });

export function updateCam(cam: Cam, s: PlatState, lv: Level, me: -1 | 0 | 1, pos: [[number, number], [number, number]], dt: number, time: number): void {
  const sec = lv.secs[s.sec];
  let z = sec?.zoom ?? 1;
  let fx: number;
  let fy: number;
  const [p, q] = pos;
  if (me < 0) {
    // 1台で2人: 両方が映るまで引く
    const dx = Math.abs(p[0] - q[0]) + 280;
    const dy = Math.abs(p[1] - q[1]) + 220;
    z = clamp(Math.min(z, VIEW_W / dx, VIEW_H / dy), 0.5, 1.1);
    fx = (p[0] + q[0]) / 2;
    fy = (p[1] + q[1]) / 2;
  } else {
    const i: 0 | 1 = me === 1 ? 1 : 0;
    const a = pos[i];
    const b = pos[1 - i];
    const h = s.h[i];
    const want = clamp(h.vx * 26, -90, 90);
    cam.lead += (want - cam.lead) * (1 - Math.exp(-dt * 2.2));
    fx = a[0] + cam.lead;
    fy = a[1] + clamp(h.vy * 6, -30, 60) - 24;
    // 相方が近ければ、2人とも入るように寄せる。自分は必ず画面の内側に残す
    const mx = VIEW_W / z / 2 - 120;
    const my = VIEW_H / z / 2 - 90;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const near = clamp(1.5 - Math.max(Math.abs(dx) / (mx * 2), Math.abs(dy) / (my * 2)), 0, 1);
    fx += clamp((dx / 2) * near, -mx, mx);
    fy += clamp((dy / 2) * near, -my, my);
    // 離れたら少しだけ引く
    const far = Math.max(Math.abs(dx) / (VIEW_W * 0.8), Math.abs(dy) / (VIEW_H * 0.8));
    z *= clamp(1.06 - Math.max(0, far - 0.6) * 0.28, 0.82, 1);
  }
  const kz = 1 - Math.exp(-dt * 2.4);
  cam.z = cam.fresh ? z : cam.z + (z - cam.z) * kz;
  // 盤面の外を映しすぎない
  const hw = VIEW_W / 2 / cam.z;
  const hh = VIEW_H / 2 / cam.z;
  const W = lv.W * T;
  const H = lv.H * T;
  fx = W <= hw * 2 ? W / 2 : clamp(fx, hw, W - hw);
  fy = H <= hh * 2 ? H - hh + Math.max(0, (hh * 2 - H) * 0) : clamp(fy, hh - T * 2, H - hh);
  if (cam.fresh || Math.abs(fx - cam.x) > VIEW_W * 2.2 || Math.abs(fy - cam.y) > VIEW_H * 2.6) {
    cam.x = fx;
    cam.y = fy;
    cam.fresh = false;
  } else {
    const k = 1 - Math.exp(-dt * 6.5);
    cam.x += (fx - cam.x) * k;
    cam.y += (fy - cam.y) * (1 - Math.exp(-dt * 5.5));
  }
  cam.shake *= Math.exp(-dt * 7);
  if (cam.shake < 0.15) cam.shake = 0;
  cam.ox = Math.sin(time * 71) * cam.shake;
  cam.oy = Math.cos(time * 83) * cam.shake;
}
