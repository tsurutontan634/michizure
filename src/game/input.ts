// キーボードとゲームパッドを、1フレーム分の入力の整数に変える
import { AIM_ON, BTN, EMOTE_SHIFT } from '../core/types.ts';
import { aimBits } from '../core/pad.ts';

export type Action = 'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 'c' | 'call' | 'start' | 'e1' | 'e2' | 'e3' | 'e4';
export const ACTIONS: { id: Action; name: string }[] = [
  { id: 'left', name: '左' }, { id: 'right', name: '右' }, { id: 'up', name: '上' }, { id: 'down', name: '下・しゃがむ' },
  { id: 'a', name: 'ジャンプ・決定' }, { id: 'b', name: 'つかむ・ふんばる・戻る' }, { id: 'c', name: '縁の力' }, { id: 'call', name: 'せーの!' }, { id: 'start', name: '一時停止' },
  { id: 'e1', name: 'やった!' }, { id: 'e2', name: 'ごめん!' }, { id: 'e3', name: 'はやく!' }, { id: 'e4', name: 'えっ!?' },
];
export type KeyMap = Record<Action, string[]>;
/** 1人のとき: 左手だけ・両手・矢印派のどれでも遊べるように、同じ働きを複数のキーに置く */
export const KEYS_ONE: KeyMap = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  a: ['Space', 'KeyZ', 'KeyJ', 'Enter'], b: ['KeyX', 'KeyK', 'ShiftLeft', 'ShiftRight'], c: ['KeyC', 'KeyL', 'KeyE'],
  call: ['KeyQ', 'KeyT'], start: ['Escape', 'KeyP'], e1: ['Digit1'], e2: ['Digit2'], e3: ['Digit3'], e4: ['Digit4'],
};
/** 1台で2人のとき */
export const KEYS_P0: KeyMap = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], a: ['Space', 'KeyF'], b: ['KeyG', 'ShiftLeft'], c: ['KeyH'],
  call: ['KeyQ'], start: ['Escape'], e1: ['Digit1'], e2: ['Digit2'], e3: ['Digit3'], e4: ['Digit4'],
};
export const KEYS_P1: KeyMap = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], a: ['Enter', 'Period', 'Numpad0'], b: ['Slash', 'ShiftRight', 'NumpadDecimal'], c: ['Quote', 'IntlRo', 'NumpadEnter'],
  call: ['Backspace'], start: [], e1: ['Digit7'], e2: ['Digit8'], e3: ['Digit9'], e4: ['Digit0'],
};
const BIT: Partial<Record<Action, number>> = { left: BTN.LEFT, right: BTN.RIGHT, up: BTN.UP, down: BTN.DOWN, a: BTN.A, b: BTN.B, c: BTN.C, call: BTN.CALL, start: BTN.START };

export class Input {
  private down = new Set<string>();
  /** 1フレームに満たない短い押し方も拾う */
  private tapped = new Set<string>();
  custom: Record<string, string[]> = {};
  /** 文字入力の間など、ゲームへ入力を渡さない */
  blocked = false;
  /** 最後に使った入力の種類(画面に出すボタンの絵を変える) */
  kind: 'key' | 'pad' = 'key';
  /** 1台で2人のとき、2人それぞれが最後に使った種類 */
  kinds: ['key' | 'pad', 'key' | 'pad'] = ['key', 'key'];
  onAny: (() => void) | null = null;
  /** 次に押されたキーを受け取る(キー割り当ての変更) */
  capture: ((code: string) => void) | null = null;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (this.capture) {
        e.preventDefault();
        const f = this.capture;
        this.capture = null;
        f(e.code);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (/^(Arrow|Space|Tab|Backspace|Slash|Quote)/.test(e.code)) e.preventDefault();
      this.kind = 'key';
      this.down.add(e.code);
      this.tapped.add(e.code);
      this.onAny?.();
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
    target.addEventListener('pointerdown', () => this.onAny?.());
  }

  private read(map: KeyMap, custom = false): number {
    let w = 0;
    const on = (a: Action) => ((custom && this.custom[a]) || map[a]).some((c) => this.down.has(c) || this.tapped.has(c));
    for (const a in BIT) if (on(a as Action)) w |= BIT[a as Action]!;
    for (let i = 1; i <= 4; i++)
      if (on(('e' + i) as Action)) {
        w |= i << EMOTE_SHIFT;
        break;
      }
    return w;
  }

  private pad(index: number): number {
    const gs = navigator.getGamepads ? [...navigator.getGamepads()].filter((g): g is Gamepad => !!g && g.connected && g.buttons.length >= 4) : [];
    const g = gs[index];
    if (!g) return 0;
    let w = 0;
    const b = (i: number) => !!g.buttons[i]?.pressed;
    const [x = 0, y = 0, rx = 0, ry = 0] = g.axes;
    if (x < -0.4 || b(14)) w |= BTN.LEFT;
    if (x > 0.4 || b(15)) w |= BTN.RIGHT;
    if (y < -0.55 || b(12)) w |= BTN.UP;
    if (y > 0.55 || b(13)) w |= BTN.DOWN;
    if (b(0)) w |= BTN.A;
    if (b(2) || b(1) || b(7)) w |= BTN.B;
    if (b(3) || b(5)) w |= BTN.C;
    if (b(4) || b(6)) w |= BTN.CALL;
    if (b(9)) w |= BTN.START;
    // 右スティック: 押し込み中は狙い、軽く倒すとエモートにはしない(誤爆するため)
    if (Math.hypot(rx, ry) > 0.5) w |= aimBits(Math.atan2(ry, rx)) | AIM_ON;
    if (b(8)) w |= 1 << EMOTE_SHIFT;
    if (b(10)) w |= 2 << EMOTE_SHIFT;
    if (b(11)) w |= 3 << EMOTE_SHIFT;
    if (w) {
      this.kind = 'pad';
      this.onAny?.();
    }
    return w;
  }

  /** ネットで遊ぶとき: キーボードとパッドのどちらでも同じ1人を動かす */
  one(): number {
    if (this.blocked) return 0;
    return this.read(KEYS_ONE, true) | this.pad(0);
  }
  /** 1台で2人: パッドが1つならヅレ、2つならそれぞれ */
  two(): [number, number] {
    if (this.blocked) return [0, 0];
    const p0 = this.pad(0);
    const p1 = this.pad(1);
    const k0 = this.read(KEYS_P0);
    const k1 = this.read(KEYS_P1);
    const n = navigator.getGamepads ? [...navigator.getGamepads()].filter((g) => g && g.connected).length : 0;
    const q: [number, number] = n >= 2 ? [p0, p1] : [0, p0];
    [k0, k1].forEach((k, i) => {
      if (q[i]) this.kinds[i] = 'pad';
      else if (k) this.kinds[i] = 'key';
    });
    return [k0 | q[0], k1 | q[1]];
  }
  /** 1フレーム進めたら呼ぶ */
  endTick(): void {
    this.tapped.clear();
  }
}
const NAMES: Record<string, string> = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Escape: 'Esc', ShiftLeft: '左Shift', ShiftRight: '右Shift', Enter: 'Enter', Period: '.', Slash: '/', IntlRo: '_', Quote: ':', Backspace: 'BS',
};
/** 実際のキーボードに刷ってある字(分かるブラウザだけ)。日本語配列と英語配列で、記号の場所が違うため */
let printed: ReadonlyMap<string, string> | null = null;
export function readLayout(): void {
  const k = (navigator as { keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> } }).keyboard;
  k?.getLayoutMap?.().then((m) => void (printed = m), () => {});
}
/** キーの表示名 */
export function keyName(code: string): string {
  const real = /^(Key|Quote|Period|Slash|IntlRo)/.test(code) ? printed?.get(code) : undefined;
  return real?.toUpperCase() || NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'テンキー');
}
