// 画面側の本体。入力を集めて盤面を進め、描いて、鳴らす。
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { clone } from '../core/state.ts';
import { audio } from '../audio/index.ts';
import { createParts } from '../art/parts.ts';
import { loadFonts } from '../art/ui.ts';
import { director } from './director.ts';
import { GameView, useLabels } from './draw.ts';
import { handleFx, musicOf } from './fx.ts';
import { Input } from './input.ts';
import { LocalSession } from './local.ts';
import type { SessionLike } from './local.ts';
import { load, save } from './store.ts';
import type { Saved } from './store.ts';
import { newWorld } from './world.ts';
import type { Req, World } from './world.ts';
import { makeScene } from './director.ts';

const STEP = 1000 / 60;

export class Client {
  canvas: HTMLCanvasElement;
  view: View;
  input: Input;
  saved: Saved = load();
  gv = new GameView();
  session: SessionLike<World> | null = null;
  /** 通信の席。1台で2人なら -1 */
  seat: -1 | 0 | 1 = -1;
  /** 盤面の代わりに描くもの(題名・待ち合わせ) */
  front: ((v: View) => void) | null = null;
  /** 盤面の上に重ねるもの(切断中の案内など) */
  over: ((v: View) => void) | null = null;
  private last = 0;
  private acc = 0;
  private shakeTo = 0;
  private progN = -1;
  private running = true;
  /** 検証用。true なら時計では進めない */
  manual = false;
  onTick: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const c = canvas.getContext('2d', { alpha: false })!;
    this.view = {
      c, w: VIEW_W, h: VIEW_H, px: 1, me: -1, time: 0, dt: 0, a: 1, parts: createParts(), names: ['ミチ', 'ヅレ'],
      looks: [{ hat: 0, color: 0 }, { hat: 0, color: 0 }],
      shake: (n) => {
        this.shakeTo = Math.max(this.shakeTo, n * this.saved.set.shake);
      },
    };
    this.input = new Input(window);
    this.input.custom = this.saved.set.keys;
    this.input.onAny = () => audio.unlock();
    this.applySettings();
    const fit = () => this.fit();
    window.addEventListener('resize', fit);
    this.fit();
    void loadFonts();
    requestAnimationFrame((t) => this.loop(t));
  }

  applySettings(): void {
    audio.setVolume('music', this.saved.set.music);
    audio.setVolume('sfx', this.saved.set.sfx);
  }
  persist(): void {
    save(this.saved);
  }

  private fit(): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const k = Math.min(W / VIEW_W, H / VIEW_H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    // 4K でも重くならないように、描く画素数に上限を置く
    const px = Math.min(k * dpr, 2.7);
    this.canvas.style.width = `${Math.round(VIEW_W * k)}px`;
    this.canvas.style.height = `${Math.round(VIEW_H * k)}px`;
    this.canvas.width = Math.round(VIEW_W * px);
    this.canvas.height = Math.round(VIEW_H * px);
    this.view.px = this.canvas.width / VIEW_W;
    document.documentElement.style.setProperty('--k', String(k));
  }

  fx = (name: string, x = 0, y = 0, a = 0, b = 0): void => {
    if (this.session) handleFx(this.view, this.gv, this.session.world, name, x, y, a, b);
  };

  /** 1台で2人で始める */
  startLocal(req: Req = { t: 'hub' }, seed = (Math.random() * 2 ** 31) | 0): void {
    const prog = clone(this.saved.prog);
    const w = newWorld(seed, [{ name: 'ミチ', look: { ...this.saved.me.look } }, { name: 'ヅレ', look: { hat: 0, color: 0 } }], prog, 0, { t: 'ending', k: 0 });
    w.scene = makeScene(w, req);
    this.begin(new LocalSession(director, w, this.fx), -1);
  }
  begin(s: SessionLike<World>, seat: -1 | 0 | 1): void {
    this.session?.destroy();
    this.session = s;
    this.seat = seat;
    this.front = null;
    this.gv = new GameView();
    this.acc = 0;
    this.progN = s.world.progN;
  }
  stop(): void {
    this.session?.destroy();
    this.session = null;
  }

  tick(a?: number, b?: number): void {
    const s = this.session;
    if (!s) return;
    if (a !== undefined) s.tick(a, b ?? 0);
    else if (this.seat < 0) s.tick(...this.input.two());
    else s.tick(this.input.one());
    this.input.endTick();
    this.onTick?.();
    // 記録が変わったら端末に残す
    const w = s.world;
    if (w.progN !== this.progN) {
      this.progN = w.progN;
      this.saved.prog = clone(w.prog);
      if (this.seat >= 0) this.saved.me.look = { ...w.who[this.seat as 0 | 1].look };
      this.persist();
    }
  }

  private loop(now: number): void {
    if (!this.running) return;
    requestAnimationFrame((t) => this.loop(t));
    if (this.manual) return;
    let dt = this.last ? now - this.last : STEP;
    this.last = now;
    if (dt > 250) dt = 250; // 裏に回っていた分は、通信側が追いつかせる
    // 60Hz の画面では、時計の細かな揺れを無視して1描画1フレームにそろえる
    if (Math.abs(dt - STEP) < 1.6) dt = STEP;
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP - 0.01 && n < 8) {
      this.acc -= STEP;
      this.tick();
      n++;
    }
    if (n === 8) this.acc = 0;
    this.draw(dt / 1000, Math.max(0, Math.min(1, this.acc / STEP)));
  }

  draw(dt: number, a: number): void {
    const v = this.view;
    v.dt = Math.min(0.05, dt);
    v.time += v.dt;
    v.a = a;
    useLabels(this.input.kind);
    const c = v.c;
    c.setTransform(v.px, 0, 0, v.px, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    v.parts.update(v.dt);
    if (this.front) this.front(v);
    else if (this.session) {
      const s = this.session;
      v.me = this.seat < 0 ? -1 : ((this.seat ^ s.world.swap) as 0 | 1);
      if (this.shakeTo) {
        this.gv.plat.cam.shake = Math.max(this.gv.plat.cam.shake, this.shakeTo);
        this.shakeTo = 0;
      }
      // 描画は「1つ前と今の間」を映す。a が 1 に近いほど今
      v.a = a < 0.02 ? 1 : a;
      this.gv.draw(v, s.world, a < 0.02 ? s.world : s.prev);
      audio.music(musicOf(s.world));
      audio.duck(!!s.world.pause);
    }
    this.over?.(v);
  }
}
