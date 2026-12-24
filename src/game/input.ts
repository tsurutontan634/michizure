// キーボードとマウスとゲームパッドを、1フレーム分の入力の整数に変える
import { AIM_ON, BTN, EMOTE_SHIFT, FAR_MAX } from '../core/types.ts';
import { aimBits, farBits, pickBits } from '../core/pad.ts';

export type Action = 'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 'c' | 'call' | 'start' | 'e1' | 'e2' | 'e3' | 'e4';
export const ACTIONS: { id: Action; name: string }[] = [
  { id: 'left', name: '左' }, { id: 'right', name: '右' }, { id: 'up', name: '上' }, { id: 'down', name: '下・しゃがむ' },
  { id: 'a', name: 'ジャンプ・決定' }, { id: 'b', name: 'つかむ・ふんばる・戻る' }, { id: 'c', name: '縁の力' }, { id: 'call', name: 'せーの!' }, { id: 'start', name: '一時停止' },
  { id: 'e1', name: 'やった!' }, { id: 'e2', name: 'ごめん!' }, { id: 'e3', name: 'はやく!' }, { id: 'e4', name: 'えっ!?' },
];
export type KeyMap = Record<Action, string[]>;
/** 1人のとき: 左手は WASD のまわり、右手はマウス。両手・矢印派も遊べるように、同じ働きを複数のキーに置く(画面に出すのは先頭のキー) */
export const KEYS_ONE: KeyMap = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
  a: ['Space', 'KeyZ', 'KeyJ', 'Enter'], b: ['KeyF', 'KeyX', 'KeyK', 'ShiftLeft', 'ShiftRight'], c: ['KeyE', 'KeyC', 'KeyL'],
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
/** 割り当てを変えた後の、その働きのキー。自分で割り当てたキーは、ほかの働きの「はじめのキー」からは外れる */
export function keysFor(map: KeyMap, custom: Record<string, string[]> | undefined, a: Action): string[] {
  if (!custom) return map[a];
  if (custom[a]) return custom[a];
  const used = Object.values(custom).flat();
  return used.length ? map[a].filter((k) => !used.includes(k)) : map[a];
}
const BIT: Partial<Record<Action, number>> = { left: BTN.LEFT, right: BTN.RIGHT, up: BTN.UP, down: BTN.DOWN, a: BTN.A, b: BTN.B, c: BTN.C, call: BTN.CALL, start: BTN.START };

export type MouseAs = 'act' | 'tap' | 'menu' | 'off';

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
  /** キーやマウスのボタンを押した回数。割り当ての無いキーも数える(「何か押すと戻る」に使う) */
  strokes = 0;
  /**
   * マウスの読み方。client が場面ごとに決める。
   * act=ステージ(左:縁の力 右:つかむ) tap=会話やミニゲーム(左:決定 右:戻る) menu=一覧(左:押した物を選ぶ 右:戻る) off=読まない
   */
  mouseAs: MouseAs = 'off';
  /** 画面(960x540)の中での位置 */
  mouse = { x: 0, y: 0 };
  /** つかむ・縁の力を、最後にどちらの手で使ったか(画面に出すボタンの絵を変える)。まだなら空 */
  hand: 'key' | 'mouse' | '' = '';
  /** 狙っている所の [角度, 距離]。主役の位置が分かる client が渡す */
  aimer: (() => [number, number] | null) | null = null;
  private movedAt = -1e9;
  private focusAt = -1e9;
  /** 押している [左, 右] が、どの場面で押し始めた物か(空=押していない)。場面が替わったら、その押しは無かったことにする */
  private held: [MouseAs | '', MouseAs | ''] = ['', ''];
  private hit: [boolean, boolean] = [false, false];
  /** 選んだ番号と、送り続ける残り */
  private picked: [number, number] = [-1, 0];
  /** 放した後も、しばらく狙いを添える */
  private tail = 0;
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
      this.strokes++;
      this.onAny?.();
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('focus', () => (this.focusAt = performance.now()));
    target.addEventListener('blur', () => {
      this.down.clear();
      this.held = ['', ''];
    });
    target.addEventListener('pointerdown', () => {
      this.strokes++;
      this.onAny?.();
    });
  }

  /** マウスが動いた・押された・放された。x y は画面(960x540)での位置。buttons は、いま押しているボタン(1=左 2=右) */
  pointer(x: number, y: number, buttons: number): void {
    if (Math.abs(x - this.mouse.x) + Math.abs(y - this.mouse.y) > 1.5) this.movedAt = performance.now();
    this.mouse.x = x;
    this.mouse.y = y;
    for (const i of [0, 1]) {
      const on = (buttons & (i + 1)) !== 0;
      if (!on) this.held[i] = '';
      else if (!this.held[i]) {
        this.onAny?.(); // 音を鳴らしてよい合図になる
        // 通話の窓などから戻ってくるための1回目のクリックは、ゲームの操作に数えない
        const back = performance.now() - this.focusAt < 200;
        this.held[i] = back ? 'off' : this.mouseAs;
        this.hit[i] = !back && this.mouseAs !== 'off';
        this.movedAt = performance.now();
      }
    }
  }
  /** マウスで狙っているか(しばらく触っていなければ、キーボードだけで遊んでいるとみなす) */
  get pointing(): boolean {
    return this.mouseAs === 'act' && (this.held[0] === 'act' || performance.now() - this.movedAt < 4000);
  }
  /** 一覧の n 番目を、マウスで選んだ */
  pick(n: number): void {
    this.picked = [n, 4];
  }
  private clicks(): number {
    const [l, r] = [0, 1].map((i) => this.held[i] === this.mouseAs || this.hit[i]);
    if (this.mouseAs === 'off' || (!l && !r)) return 0;
    this.kind = this.kinds[0] = 'key';
    if (this.mouseAs === 'act') {
      this.hand = 'mouse';
      if (l) this.tail = 6;
      return (l ? BTN.C : 0) | (r ? BTN.B : 0);
    }
    return (l && this.mouseAs === 'tap' ? BTN.A : 0) | (r ? BTN.B : 0);
  }
  /** 左クリックには、マウスの狙いを添える(キーの C は、これまでどおり方向キーで狙う) */
  private aimed(w: number): number {
    if (w & AIM_ON) return w;
    if (this.tail > 0) {
      this.tail--;
      const a = this.mouseAs === 'act' ? this.aimer?.() : null;
      if (a) return w | aimBits(a[0]) | farBits(a[1]);
    }
    if (this.picked[1] > 0) {
      this.picked[1]--;
      return w | pickBits(Math.min(FAR_MAX - 1, this.picked[0]));
    }
    return w;
  }

  private read(map: KeyMap, custom = false, mouse = true): number {
    let w = 0;
    const on = (a: Action) => (custom ? keysFor(map, this.custom, a) : map[a]).some((c) => this.down.has(c) || this.tapped.has(c));
    for (const a in BIT) if (on(a as Action)) w |= BIT[a as Action]!;
    if (mouse && w & (BTN.B | BTN.C)) this.hand = 'key'; // mouse: このキーの人が、マウスも使う人か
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

  /** ネットで遊ぶとき: キーボードとマウスとパッドのどれでも同じ1人を動かす */
  one(): number {
    if (this.blocked) return 0;
    return this.aimed(this.read(KEYS_ONE, true) | this.clicks() | this.pad(0));
  }
  /** 1台で2人: パッドが1つならヅレ、2つならそれぞれ */
  two(): [number, number] {
    if (this.blocked) return [0, 0];
    const p0 = this.pad(0);
    const p1 = this.pad(1);
    const k0 = this.aimed(this.read(KEYS_P0) | this.clicks()); // マウスは、左側のキーを使うミチの物
    const k1 = this.read(KEYS_P1, false, false);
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
    this.hit = [false, false];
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
