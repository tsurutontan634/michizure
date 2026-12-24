// カメラ。画面ごとに別々に動く(盤面の計算には影響しない)
import { clamp } from '../core/dmath.ts';
import { VIEW_H, VIEW_W } from '../core/types.ts';
import { T } from './consts.ts';
import { isSolidCode, tileAt } from './level.ts';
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
  /** 足元が土だけのとき、上へずらしている量 */
  soil: number;
  /** 最初の1回は滑らせずに合わせる */
  fresh: boolean;
  /** 自分が画面の外へ出たので、決まった映し方をやめて自分を追っている */
  loose: boolean;
  /** 外に出ている(追っている間は、中へ戻っている)秒数 */
  outT: number;
}
export const newCam = (): Cam => ({ x: 0, y: 0, z: 1, lead: 0, shake: 0, ox: 0, oy: 0, soil: 0, fresh: true, loose: false, outT: 0 });

/** カメラの狙い。章の仕組みが書き換えてよい */
export interface CamAim {
  x: number;
  y: number;
  z: number;
  /** true なら、盤面の外が映ってもよい */
  free: boolean;
  /** true なら、わざと別の所を見せている(自分が画面の外へ出ても追わない) */
  show?: boolean;
}

/** 地面の下に見せる土の厚み */
const SOIL = 122;
const DEEP = new WeakMap<Level, Int16Array>();
/** 列ごとの、いちばん深い空きマスの行。下まで抜けた穴なら地図の底 */
function deepOf(lv: Level): Int16Array {
  let a = DEEP.get(lv);
  if (!a) {
    a = new Int16Array(lv.W);
    for (let c = 0; c < lv.W; c++) {
      let r = lv.H - 1;
      while (r >= 0 && isSolidCode(tileAt(lv, c, r))) r--;
      a[c] = r;
    }
    DEEP.set(lv, a);
  }
  return a;
}
/** 画面の横幅の中で、ここより下は土しかないという高さ */
function soilLine(lv: Level, x: number, hw: number): number {
  const a = deepOf(lv);
  let m = 0;
  for (let c = Math.max(0, Math.floor((x - hw) / T)); c <= Math.min(lv.W - 1, Math.floor((x + hw) / T)); c++) m = Math.max(m, a[c]);
  return (m + 1) * T;
}

export function updateCam(cam: Cam, s: PlatState, lv: Level, me: -1 | 0 | 1, pos: [[number, number], [number, number]], dt: number, time: number, tweak?: (t: CamAim) => void): void {
  const sec = lv.secs[s.sec];
  const mode = sec?.cam ?? 'me';
  let z = sec?.zoom ?? 1;
  let fx: number;
  let fy: number;
  let free = false;
  const [p, q] = pos;
  if (mode === 'fix' || Array.isArray(mode)) {
    // 決まった範囲を映したまま動かない
    const r = Array.isArray(mode) ? { x: sec.x + mode[0] * T, y: sec.y + mode[1] * T, w: mode[2] * T, h: mode[3] * T } : sec;
    z = clamp(Math.min(VIEW_W / r.w, VIEW_H / r.h), 0.45, Math.max(1.25, sec.zoom));
    fx = r.x + r.w / 2;
    fy = r.y + r.h / 2;
    free = true;
  } else if (me < 0 || mode === 'both') {
    // 2人とも映るまで引く
    const dx = Math.abs(p[0] - q[0]) + 280;
    const dy = Math.abs(p[1] - q[1]) + 220;
    z = clamp(Math.min(z, VIEW_W / dx, VIEW_H / dy), 0.5, me < 0 ? 1.1 : 1);
    const want = clamp((s.h[0].vx + s.h[1].vx) * 18, -110, 110);
    cam.lead += (want - cam.lead) * (1 - Math.exp(-dt * 1.8));
    fx = (p[0] + q[0]) / 2 + (me < 0 ? 0 : cam.lead);
    fy = (p[1] + q[1]) / 2 - (me < 0 ? 0 : 16);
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
  const up = lv.def.up ?? 0;
  if (up && !free) {
    // 上を広く見せる。下にいる人は、必ず画面に残す
    const low = me < 0 || mode === 'both' ? Math.max(p[1], q[1]) : pos[me === 1 ? 1 : 0][1];
    fy = Math.max(fy - up, Math.min(fy, low - VIEW_H / z / 2 + 70));
  }
  if (!free) {
    // 下が土だけなら、その分だけ空を広く見せる。穴や地下が画面に入るとゆっくり戻る
    const hh = VIEW_H / z / 2;
    const want = clamp(fy + hh - soilLine(lv, fx, VIEW_W / z / 2 - T) - SOIL, 0, 150);
    cam.soil = cam.fresh ? want : cam.soil + (want - cam.soil) * (1 - Math.exp(-dt * 1.6));
    fy -= cam.soil;
  }
  if (tweak) {
    const a: CamAim = { x: fx, y: fy, z, free };
    tweak(a);
    fx = a.x;
    fy = a.y;
    z = a.z;
    free = a.free;
    if (a.show) cam.outT = 0;
  }
  // 部屋の決まった範囲を映しているときに、前の部屋へ戻るなどして外へ出たら、その人を追う。
  // (どんな映し方の部屋でも、自分がどこにいるか分からなくなることを無くす)
  const who = (me < 0 ? [0, 1] : [me]).filter((i) => !s.h[i].gone);
  if (who.length && !s.dead && !s.clearT && !cam.fresh) {
    const hw = VIEW_W / 2 / z;
    const hh = VIEW_H / 2 / z;
    const cx = free ? fx : lv.W * T <= hw * 2 ? (lv.W * T) / 2 : clamp(fx, hw, lv.W * T - hw);
    const cy = free ? fy : lv.H * T <= hh * 2 ? lv.H * T - hh : clamp(fy, hh - T * 2, lv.H * T - hh);
    const over = who.map((i) => [Math.abs(pos[i][0] - cx) - hw, Math.abs(pos[i][1] - cy) - hh]);
    const side = over.some((o) => o[0] > -2);
    const out = side || over.some((o) => o[1] > 8);
    const home = over.every((o) => o[0] < -14 && o[1] < -2);
    cam.outT = (cam.loose ? home : out) ? cam.outT + dt : 0;
    if (cam.outT > (cam.loose ? 0.25 : side ? 0.1 : 0.5)) {
      cam.loose = !cam.loose;
      cam.outT = 0;
    }
  }
  if (cam.loose && who.length) {
    const xs = who.map((i) => pos[i][0]);
    const ys = who.map((i) => pos[i][1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    fx = (x0 + x1) / 2;
    fy = (y0 + y1) / 2 - 24;
    z = clamp(Math.min(VIEW_W / (x1 - x0 + 280), VIEW_H / (y1 - y0 + 220)), 0.4, 1);
    free = false;
  }
  const kz = 1 - Math.exp(-dt * 2.4);
  cam.z = cam.fresh ? z : cam.z + (z - cam.z) * kz;
  // 盤面の外を映しすぎない
  const hw = VIEW_W / 2 / cam.z;
  const hh = VIEW_H / 2 / cam.z;
  const W = lv.W * T;
  const H = lv.H * T;
  if (!free) {
    fx = W <= hw * 2 ? W / 2 : clamp(fx, hw, W - hw);
    fy = H <= hh * 2 ? H - hh : clamp(fy, hh - T * 2, H - hh);
  }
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
