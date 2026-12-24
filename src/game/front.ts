// 盤面の外の画面の土台: 選べる札(キーボード・パッド・マウスのどれでも選べる)と、文字を打つ小窓。
import { BTN, VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { audio } from '../audio/index.ts';
import { plate } from '../art/ui.ts';

export interface Item {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  go(): void;
  /** 左右で値を変えるもの(音量など)。d は -1 か 1 */
  turn?(d: number): void;
  /** マウスで直接値を決めるもの。k は 0〜1 */
  slide?(k: number): void;
  off?: boolean;
}

/** 1枚の画面。draw の中で item() を呼んだものが選べるようになる */
export abstract class Page {
  items: Item[] = [];
  sel = '';
  /** 開いてからの秒 */
  t = 0;
  /** この画面で流す曲 */
  music: string | null = 'title';
  private glow: Record<string, number> = {};
  private old = 0;
  private mouse: [number, number] = [-1, -1];
  private drag = '';

  abstract paint(v: View): void;
  /** B・Esc */
  abstract back(): void;

  draw(v: View): void {
    this.t += v.dt;
    this.items = [];
    this.paint(v);
    if (this.items.length && !this.items.some((i) => i.id === this.sel && !i.off)) this.sel = this.items.find((i) => !i.off)?.id ?? '';
    for (const i of this.items) {
      const on = i.id === this.sel ? 1 : 0;
      const g = this.glow[i.id] ?? 0;
      this.glow[i.id] = g + (on - g) * Math.min(1, v.dt * 16);
    }
  }
  /** 選ばれ具合 0〜1 */
  on(id: string): number {
    return this.glow[id] ?? 0;
  }
  item(i: Item): void {
    this.items.push(i);
  }
  /** 木札のボタン */
  button(v: View, id: string, label: string, x: number, y: number, w: number, h: number, go: () => void, o: { off?: boolean; note?: string; size?: number } = {}): void {
    plate(v.c, label, x, y, w, h, { sel: this.on(id), t: v.time, off: o.off, note: o.note, size: o.size });
    this.item({ id, x, y, w, h, go, off: o.off });
  }

  /** 60Hz。w は入力の整数(押しっぱなしを含む) */
  step(w: number): void {
    const p = w & ~this.old;
    this.old = w;
    const cur = this.items.find((i) => i.id === this.sel);
    const dx = (p & BTN.RIGHT ? 1 : 0) - (p & BTN.LEFT ? 1 : 0);
    const dy = (p & BTN.DOWN ? 1 : 0) - (p & BTN.UP ? 1 : 0);
    if (dx && cur?.turn) {
      cur.turn(dx);
      audio.sfx('ui_move');
    } else if (dx || dy) this.move(dx, dy);
    if (p & BTN.A && cur && !cur.off) {
      audio.sfx('ui_ok');
      cur.go();
    } else if (p & (BTN.B | BTN.START)) {
      audio.sfx('ui_back');
      this.back();
    }
  }
  /** 前の画面で押していたボタンが、開いた瞬間に効かないようにする */
  swallow(w = 0x1ff): void {
    this.old = w;
  }

  private move(dx: number, dy: number): void {
    const cur = this.items.find((i) => i.id === this.sel);
    if (!cur) return;
    const cx = cur.x + cur.w / 2;
    const cy = cur.y + cur.h / 2;
    let best: Item | null = null;
    let bd = 1e9;
    for (const i of this.items) {
      if (i === cur || i.off) continue;
      const x = i.x + i.w / 2 - cx;
      const y = i.y + i.h / 2 - cy;
      const f = dx ? x * dx : y * dy;
      if (f < 4) continue;
      const s = Math.abs(dx ? y : x);
      const d = f + s * 2.4;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    // 端まで来たら反対側へ回る
    if (!best) {
      for (const i of this.items) {
        if (i === cur || i.off) continue;
        const x = i.x + i.w / 2 - cx;
        const y = i.y + i.h / 2 - cy;
        const f = dx ? x * -dx : y * -dy;
        const s = Math.abs(dx ? y : x);
        if (f < 4 || s > (dx ? 20 : 200)) continue;
        const d = -f + s * 2.4;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    }
    if (best) {
      this.sel = best.id;
      audio.sfx('ui_move');
    }
  }

  private at(x: number, y: number): Item | undefined {
    for (let k = this.items.length - 1; k >= 0; k--) {
      const i = this.items[k];
      if (!i.off && x >= i.x - 3 && x <= i.x + i.w + 3 && y >= i.y - 3 && y <= i.y + i.h + 3) return i;
    }
    return undefined;
  }
  /** マウス。戻り値は「指の形にするか」 */
  pointer(kind: 'move' | 'down' | 'up', x: number, y: number): boolean {
    if (kind === 'up') {
      this.drag = '';
      return !!this.at(x, y);
    }
    if (this.drag) {
      const i = this.items.find((q) => q.id === this.drag);
      i?.slide?.(Math.max(0, Math.min(1, (x - i.x) / i.w)));
      return true;
    }
    const i = this.at(x, y);
    if (kind === 'move') {
      // 動かしていないのに、下で動いた札へ選択が移らないように
      if (i && (Math.abs(x - this.mouse[0]) > 0.5 || Math.abs(y - this.mouse[1]) > 0.5) && this.sel !== i.id) {
        this.sel = i.id;
        audio.sfx('ui_move', { vol: 0.5 });
      }
      this.mouse = [x, y];
      return !!i;
    }
    if (i) {
      this.sel = i.id;
      if (i.slide) {
        this.drag = i.id;
        i.slide(Math.max(0, Math.min(1, (x - i.x) / i.w)));
      } else {
        audio.sfx('ui_ok');
        i.go();
      }
    }
    return !!i;
  }
}

/** 文字を打つ小窓(名前など)。日本語の変換中の Enter では閉じない */
export function ask(o: { title: string; value: string; max: number; hint?: string; multi?: boolean; ok?: string; readonly?: boolean; onCopy?: boolean }): Promise<string | null> {
  const ui = document.getElementById('ui')!;
  return new Promise((done) => {
    const box = document.createElement('div');
    box.className = 'ask';
    const h = document.createElement('div');
    h.className = 'ask-title';
    h.textContent = o.title;
    const f = document.createElement(o.multi ? 'textarea' : 'input') as HTMLInputElement | HTMLTextAreaElement;
    f.value = o.value;
    f.maxLength = o.max;
    if (o.readonly) f.readOnly = true;
    f.setAttribute('aria-label', o.title);
    f.autocomplete = 'off';
    f.spellcheck = false;
    const n = document.createElement('div');
    n.className = 'ask-hint';
    n.textContent = o.hint ?? '';
    const row = document.createElement('div');
    row.className = 'ask-row';
    const no = document.createElement('button');
    no.textContent = 'やめる';
    const yes = document.createElement('button');
    yes.className = 'yes';
    yes.textContent = o.ok ?? '決める';
    row.append(no, yes);
    box.append(h, f, ...(o.hint ? [n] : []), row);
    const shade = document.createElement('div');
    shade.className = 'shade';
    shade.append(box);
    ui.append(shade);
    const end = (v: string | null) => {
      shade.remove();
      document.getElementById('c')?.focus();
      done(v);
    };
    yes.onclick = () => end(f.value);
    no.onclick = () => end(null);
    shade.addEventListener('keydown', (e) => {
      const k = e as KeyboardEvent;
      e.stopPropagation();
      if (k.isComposing || k.keyCode === 229) return;
      if (k.key === 'Escape') end(null);
      else if (k.key === 'Enter' && !o.multi) end(f.value);
    });
    f.focus();
    f.select();
  });
}

export async function copyText(s: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(s);
    return true;
  } catch {
    // 許可がない・http で開いているとき
  }
  try {
    const t = document.createElement('textarea');
    t.value = s;
    t.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0';
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  } catch {
    return false;
  }
}

export const MID: [number, number] = [VIEW_W / 2, VIEW_H / 2];
