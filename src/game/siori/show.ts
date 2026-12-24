// しおりの見本を映す。本物の盤面と絵を、小さな枠の中で動かす。
import { createParts } from '../../art/parts.ts';
import { callout } from '../../art/ui.ts';
import { VIEW_H, VIEW_W } from '../../core/types.ts';
import type { PartsApi, View } from '../../core/types.ts';
import { PlatView } from '../../plat/view.ts';
import { CALL_BEAT, CALL_GO } from '../director.ts';
import { handleFx } from '../fx.ts';
import { Play } from './kit.ts';
import type { Page } from './kit.ts';

export class ShowView {
  private key = '';
  private play: Play | null = null;
  private plat = new PlatView();
  private parts: PartsApi | null = null;
  private cv: HTMLCanvasElement | null = null;
  /** いま押しているキー [ミチ, ヅレ] */
  get held(): [number, number] {
    return this.play?.held ?? [0, 0];
  }

  /** 人 i がマウスで狙っているか */
  aims(i: number): boolean {
    return this.play?.mouse?.who === i;
  }

  /** page の i 番目の動きの、f フレーム目を (x,y) に幅 w で描く */
  draw(v: View, page: Page, i: number, f: number, x: number, y: number, w: number): void {
    const key = `${page.id}:${i}`;
    const parts = (this.parts ??= createParts());
    if (key !== this.key || !this.play || f < this.play.f) {
      if (key !== this.key) {
        this.plat = new PlatView();
        this.plat.hud = false;
      }
      this.key = key;
      this.play = new Play(page, i);
      parts.clear();
    }
    const p = this.play;
    const to = Math.min(f, p.len);
    // 本物と同じ大きさの別の画面に描いてから、縮めて貼る(焼き置きを本番と共用するため)
    const cv = (this.cv ??= document.createElement('canvas'));
    const W = Math.round(VIEW_W * v.px);
    const H = Math.round(VIEW_H * v.px);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const c = cv.getContext('2d')!;
    c.setTransform(v.px, 0, 0, v.px, 0, 0);
    const dv: View = { ...v, c, me: -1, parts, names: ['ミチ', 'ヅレ'], shake: () => {}, a: p.f > 0 && p.f <= p.len ? v.a : 1, mouse: null };
    while (p.f < to) p.step((name, X, Y, a, b) => handleFx(dv, { plat: this.plat }, { t: 'stage', s: p.s }, name, X, Y, a, b, true));
    parts.update(v.dt);
    const k = this.plat.ctx;
    if (p.mouse && k && k.s.id === p.s.id) dv.mouse = { x: k.sx(p.mouse.x), y: k.sy(p.mouse.y), who: p.mouse.who };
    this.plat.draw(dv, p.s, p.prev);
    if (p.call >= 0) {
      const t = p.f - p.call;
      const b = Math.min(3, Math.floor(t / CALL_BEAT));
      for (const h of p.s.h) callout(c, 3 - b, b < 3 ? (t % CALL_BEAT) / CALL_BEAT : (t - CALL_GO) / 40, this.plat.ctx!.sx(h.x + h.w / 2), this.plat.ctx!.sy(h.y) - 40);
    }
    v.c.imageSmoothingQuality = 'medium';
    v.c.drawImage(cv, x, y, w, (w * VIEW_H) / VIEW_W);
  }
}
