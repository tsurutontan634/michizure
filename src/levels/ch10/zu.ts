// 終章の地図を、高さで書くための道具。h は床0からの高さ(上が正)、列は左から0
export class Zu {
  g: string[][];
  r0: number;
  constructor(w: number, up = 20, down = 8) {
    this.r0 = up;
    this.g = Array.from({ length: up + down }, () => Array.from({ length: w }, () => '.'));
  }
  /** 列 a〜b、高さ h0 以上 h1 未満 */
  box(a: number, b: number, h0: number, h1: number, ch = '#'): this {
    for (let h = h0; h < h1; h++) for (let x = a; x <= b; x++) if (this.g[this.r0 - 1 - h]) this.g[this.r0 - 1 - h][x] = ch;
    return this;
  }
  /** 上面が高さ h の床(下まで続く) */
  ji(a: number, b: number, h: number, ch = '#'): this { return this.box(a, b, this.r0 - this.g.length, h, ch); }
  /** 下面が高さ h の天井(上まで続く) */
  ten(a: number, b: number, h: number, ch = '#'): this { return this.box(a, b, h, this.r0, ch); }
  /** 高さ h の床の上のマスから、右へ文字を置く */
  put(x: number, h: number, s: string): this {
    [...s].forEach((c, k) => { if (c !== ' ') this.g[this.r0 - 1 - h][x + k] = c; });
    return this;
  }
  get map(): string { return this.g.map((r) => r.join('')).join('\n'); }
}
