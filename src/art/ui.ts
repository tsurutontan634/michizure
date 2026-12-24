// 文字と枠。紙・木・のれんの部品で、題名・一時停止・結果などの画面を組み立てる。
// 影は左上からの光で、右下へずらした平らな面だけで付ける(ぼかしは使わない。重いうえに切り絵に見えなくなる)。
import { PAL, addRoundRect, bake, fade, hash, mix, pattern, roundRect } from './ink.ts';
import type { Who } from '../core/types.ts';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => ((t = clamp01(t)), t * t * (3 - 2 * t));
const easeOut = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
/** 行きすぎてから戻る。s が大きいほど大きく行きすぎる */
const outBack = (t: number, s = 1.7): number => ((t = clamp01(t) - 1), 1 + t * t * ((s + 1) * t + s));

// ======== 書体 ========

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=M+PLUS+Rounded+1c:wght@700;800&display=swap';
// 書体が読めないときは、その機械にある太い字で代わりをする
const HEAD_FAMILY = '"Dela Gothic One","Hiragino Sans","HGSoeiKakugothicUB","BIZ UDPGothic","Yu Gothic UI","Meiryo","Noto Sans JP","Noto Sans CJK JP",sans-serif';
const BODY_FAMILY = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","BIZ UDPGothic","Meiryo","Noto Sans JP","Noto Sans CJK JP",sans-serif';
// 書体は文字の範囲ごとに小分けで届く。よく使う字は先に頼んでおき、残りは最初に描いたときに自動で届く
const FIRST_CHARS =
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん' +
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンヅ' +
  '0123456789ABCXYZ!?、。「」・一時停止結果発表設定灯籠道連縁結次章回分秒賞金銀銅大将終了開始相方待合言葉入部屋戻決選音量曲効果操作境内日祭神様';

let headReady = false; // 見出しの書体が届いているか。届いていない間は、代わりの字を太く見せる
let loading: Promise<void> | null = null;

/** 書体を読み込む。読めなくても必ず先へ進む(代わりの字で成立させる) */
export function loadFonts(): Promise<void> {
  if (loading) return loading;
  if (typeof document === 'undefined') return (loading = Promise.resolve());
  loading = new Promise<void>((done) => {
    // 回線が遅いときに題名画面を待たせない。あとから届いたら、その時点で字が入れ替わる
    setTimeout(done, 4000);
    const fs = document.fonts;
    // 書体が変わると字の幅も行の分け方も変わるので、覚えたものを捨てる
    const forget = (): void => {
      widths.clear();
      wrapped.clear();
      baked.clear();
    };
    fs?.addEventListener?.('loadingdone', forget);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_CSS;
    link.onerror = () => done();
    link.onload = () => {
      const head = fs.load('20px "Dela Gothic One"', FIRST_CHARS).then((f) => {
        headReady = f.length > 0;
        forget();
      });
      Promise.allSettled([head, fs.load('700 20px "M PLUS Rounded 1c"', FIRST_CHARS), fs.load('800 20px "M PLUS Rounded 1c"', FIRST_CHARS)]).then(() => done());
    };
    document.head.append(link);
  });
  return loading;
}

const fonts = new Map<number, string>();
function fontOf(head: boolean, weight: number, size: number): string {
  const key = (Math.round(size * 8) * 16 + weight / 100) * 2 + (head ? 1 : 0);
  let f = fonts.get(key);
  if (!f) {
    if (fonts.size > 600) fonts.clear();
    fonts.set(key, (f = `${weight} ${Math.round(size * 8) / 8}px ${head ? HEAD_FAMILY : BODY_FAMILY}`));
  }
  return f;
}
/** 見出しの書体は太さが1つしかない。900 を頼むと機械が勝手に太らせて字が潰れる */
const weightOf = (head: boolean, w?: number): number => (head ? (headReady ? 400 : 900) : (w ?? 800));

// 字の幅は大きさに比例するので、大きさ1あたりの幅を1回だけ測って覚えておく
const widths = new Map<string, number>();
function unitWidth(c: Ctx, s: string, head: boolean, weight: number): number {
  const key = (head ? 'H' : weight === 700 ? 'b' : 'B') + s;
  let w = widths.get(key);
  if (w === undefined) {
    if (widths.size > 3000) widths.clear();
    const old = c.font;
    c.font = fontOf(head, weight, 64);
    w = c.measureText(s).width / 64;
    c.font = old;
    widths.set(key, w);
  }
  return w;
}

export interface TextOpt {
  size?: number; // 字の大きさ。省略 20
  color?: string;
  align?: 'left' | 'center' | 'right';
  /** y がどこを指すか。middle は字の見た目の中央(書体が変わってもずれない) */
  base?: 'top' | 'middle' | 'bottom' | 'alphabetic';
  /** 縁取り。strokeW は字の外側に見える太さ(省略すると大きさの 1/9) */
  stroke?: string;
  strokeW?: number;
  /** 縁取りのさらに外側の縁 */
  edge?: string;
  edgeW?: number;
  /** 右下へずらした段差の影。shadowD はずらす量 */
  shadow?: string;
  shadowD?: number;
  /** 字の下半分だけ別の色にする(折り紙を重ねたような二色) */
  cut?: string;
  font?: 'head' | 'body';
  weight?: 700 | 800;
  /** これより長いときは縮めて収める */
  max?: number;
  alpha?: number;
  /** 字間(字の大きさに対する割合)。見出しをゆったり見せたいときに */
  track?: number;
}
const NO_TEXT: TextOpt = {};
const BASE_SHIFT = { top: 0.86, middle: 0.37, bottom: -0.13, alphabetic: 0 } as const;

/** 文字の幅を測る(描かない) */
export function textWidth(c: Ctx, s: string, o: TextOpt = NO_TEXT): number {
  const head = o.font === 'head';
  const size = o.size ?? 20;
  return unitWidth(c, s, head, weightOf(head, o.weight)) * size + (o.track ? o.track * size * Math.max(0, [...s].length - 1) : 0);
}

/** 1行の文字を描き、幅を返す */
export function text(c: Ctx, s: string, x: number, y: number, o: TextOpt = NO_TEXT): number {
  if (!s) return 0;
  const head = o.font === 'head';
  let size = o.size ?? 20;
  let w = textWidth(c, s, o);
  if (o.max && w > o.max) {
    size *= o.max / w;
    w = o.max;
  }
  const bx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  const by = y + size * BASE_SHIFT[o.base ?? 'alphabetic'];
  const sw = o.stroke ? (o.strokeW ?? Math.max(1.5, size / 9)) : 0;
  const ew = o.edge ? (o.edgeW ?? Math.max(1, size / 16)) : 0;
  c.save();
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  c.font = fontOf(head, weightOf(head, o.weight), size);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  // 見出しの書体が届かないときは、同じ色の縁を足して少しだけ太く見せる(「金」「縄」が潰れない程度)
  const fat = head && !headReady ? size * 0.018 : 0;
  const put = (dx: number, dy: number, color: string, line: number): void => {
    if (line > 0) {
      c.strokeStyle = color;
      c.lineWidth = line * 2;
    }
    c.fillStyle = color;
    if (!o.track) {
      if (line > 0) c.strokeText(s, bx + dx, by + dy);
      c.fillText(s, bx + dx, by + dy);
      return;
    }
    let cx = bx + dx;
    for (const ch of s) {
      if (line > 0) c.strokeText(ch, cx, by + dy);
      c.fillText(ch, cx, by + dy);
      cx += (unitWidth(c, ch, head, weightOf(head, o.weight)) + o.track) * size;
    }
  };
  if (o.shadow) {
    const d = o.shadowD ?? Math.max(1.5, size / 14);
    put(d, d, o.shadow, sw + ew + fat);
  }
  if (ew) put(0, 0, o.edge!, sw + ew + fat);
  if (sw) put(0, 0, o.stroke!, sw + fat);
  put(0, 0, o.color ?? PAL.ink, fat);
  if (o.cut) {
    // 右下がりの切り口で下側だけ塗り替える
    c.beginPath();
    c.moveTo(bx - size, by - size * 0.3);
    c.lineTo(bx + w + size, by - size * 0.44);
    c.lineTo(bx + w + size, by + size);
    c.lineTo(bx - size, by + size);
    c.clip();
    put(0, 0, o.cut, fat);
  }
  c.restore();
  return w;
}

/** 縦書き。x は行の中央、y は上端。高さを返す。「ー」や括弧は回し、2桁までの数字は横に並べて1字分に収める */
export function vtext(c: Ctx, s: string, x: number, y: number, o: TextOpt = NO_TEXT): number {
  const size = o.size ?? 20;
  const step = size * (1 + (o.track ?? 0));
  const cells = s.match(/[0-9]{1,2}|[\s\S]/gu) ?? [];
  const total = cells.length * step;
  const y0 = o.base === 'middle' ? y - total / 2 : o.base === 'bottom' ? y - total : y;
  // 縁や影が隣の字に重ならないよう、下の層から順に全部の字を描く
  const { shadow, stroke, edge } = o;
  const layers: TextOpt[] = [];
  const sw = stroke ? (o.strokeW ?? Math.max(1.5, size / 9)) : 0;
  const ew = edge ? (o.edgeW ?? Math.max(1, size / 16)) : 0;
  const plain: TextOpt = { size, font: o.font, weight: o.weight, align: 'center', base: 'middle', color: o.color, alpha: o.alpha, cut: o.cut };
  if (shadow) layers.push({ ...plain, cut: undefined, color: shadow, stroke: shadow, strokeW: Math.max(0.1, sw + ew) });
  if (edge) layers.push({ ...plain, cut: undefined, color: edge, stroke: edge, strokeW: sw + ew });
  if (stroke) layers.push({ ...plain, cut: undefined, color: stroke, stroke, strokeW: sw });
  layers.push(plain);
  const d = o.shadowD ?? Math.max(1.5, size / 14);
  for (const l of layers) {
    const off = shadow && l === layers[0] ? d : 0;
    let cy = y0 + step / 2;
    for (const ch of cells) {
      if (/[ー―〜~\-…‥=()()「」『』【】〈〉《》:]/.test(ch)) {
        c.save();
        c.translate(x + off, cy + off);
        c.rotate(Math.PI / 2);
        text(c, ch, 0, 0, l);
        c.restore();
      } else if (/[、。,.]/.test(ch)) text(c, ch, x + off + size * 0.62, cy + off - size * 0.58, l);
      else if (/[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/.test(ch)) text(c, ch, x + off + size * 0.09, cy + off - size * 0.09, l);
      else if (ch.length > 1) text(c, ch, x + off, cy + off, { ...l, max: size * 1.05 });
      else if (ch.trim()) text(c, ch, x + off, cy + off, l);
      cy += step;
    }
  }
  return total;
}

// ======== 行分け ========

// 行の頭に置かない字(句読点・閉じ括弧・小さい仮名・のばす音・くり返し記号)
const NO_HEAD = '、。,.,.・:;:;?!?!゛゜ヽヾゝゞ々ー―)]})]}〕〉》」』】〙〗〟’”ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ–〜~…‥%%℃♪☆★♡♥';
// 行の終わりに置かない字(開き括弧など)
const NO_TAIL = '([{([{〔〈《「『【〘〖〝‘“¥¥$$##';
const isLatin = (ch: string): boolean => /[0-9A-Za-z'._\-+]/.test(ch);
// 1=ひらがな 2=カタカナ 3=漢字 4=数字 5=その他
const kindOf = (ch: string): number => (/[ぁ-ん]/.test(ch) ? 1 : /[ァ-ヶー]/.test(ch) ? 2 : /[一-龠々]/.test(ch) ? 3 : /[0-9]/.test(ch) ? 4 : 5);
/** s の i 文字目の前で行を変えることの「読みにくさ」。0 なら気持ちよく切れる。wordEnd はそこが語の切れ目か */
function breakCost(s: string, i: number, wordEnd: boolean): number {
  const a = s[i - 1];
  const b = s[i];
  if (/[、。!?!?…」』)) ]/.test(a) || b === ' ' || b === ' ') return 0;
  const p = kindOf(a);
  const q = kindOf(b);
  if (p === 4) return 3; // 「12回」「2人」を割らない
  if (q === 1) {
    if (p !== 1) return wordEnd ? 1.8 : 3.4; // 行の頭が「の」「を」になる。「跳|べる」はもっと悪い
    // 機械の語分けはひらがなの連なりに弱いので、助詞の後だけ信じる
    return wordEnd && PARTICLE.test(s.slice(Math.max(0, i - 2), i)) ? 0.5 : 3.4;
  }
  // 「〜を|頭」は文節の切れ目。「やり|直し」「踏み|台」のように「い」の段で終わるものは、続けて1語のことが多い
  if (p === 1) return !wordEnd ? 1.6 : 'いきぎしちびみり'.includes(a) ? 1.1 : 0.05;
  if (p === q) return p === 3 && wordEnd ? 0.9 : 3.4;
  return 0.4;
}
const PARTICLE = /(?:[はがをにでともへのやて]|から|まで|より|けど|なら|たら|だけ|ほど|など|しか|こそ)$/;

let segmenter: Intl.Segmenter | null | undefined;
/** 語の切れ目(次の字の位置)を集める。機能が無い環境では null(どこでも切れ目とみなす) */
function wordEnds(s: string): Set<number> | null {
  if (segmenter === undefined) segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  if (!segmenter) return null;
  const ends = new Set<number>();
  for (const w of segmenter.segment(s)) ends.add(w.index + w.segment.length);
  return ends;
}

const wrapped = new Map<string, string[]>();
/**
 * 日本語の行分け。行頭・行末の禁則を守り、語の途中や「最後の行に1文字だけ」をなるべく避けて、行の長さをそろえる。
 * size は字の大きさ。o で書体を変えられる。同じ引数なら前の結果をそのまま返すので、書き換えないこと。
 */
export function wrapText(c: Ctx, s: string, maxW: number, size: number, o: { font?: 'head' | 'body'; weight?: 700 | 800 } = NO_TEXT): string[] {
  const head = o.font === 'head';
  const weight = weightOf(head, o.weight);
  const key = `${head ? 'H' : weight}|${maxW}|${size}|${s}`;
  let out = wrapped.get(key);
  if (out) return out;
  out = [];
  for (const para of s.split('\n')) wrapPara(para, out, maxW, (t) => unitWidth(c, t, head, weight) * size);
  if (wrapped.size > 300) wrapped.clear();
  wrapped.set(key, out);
  return out;
}
function wrapPara(s: string, out: string[], maxW: number, width: (t: string) => number): void {
  if (!s) {
    out.push('');
    return;
  }
  // 1) 途中で切ってはいけない固まりに分ける
  const atoms: string[] = [];
  let open = false; // 直前が「行の終わりに置かない字」
  for (const ch of s) {
    const last = atoms.length - 1;
    const prev = last >= 0 ? atoms[last] : '';
    const pc = prev ? prev[prev.length - 1] : '';
    const glue = last >= 0 && (open || NO_HEAD.includes(ch) || (isLatin(ch) && isLatin(pc)));
    if (glue) atoms[last] += ch;
    else atoms.push(ch);
    open = NO_TAIL.includes(ch);
  }
  // 固まり1つで幅を超えるときだけ、仕方なく字ごとに割る
  for (let i = 0; i < atoms.length; i++)
    if (atoms[i].length > 1 && width(atoms[i]) > maxW) {
      const cs = [...atoms[i]];
      let n = cs.length - 1;
      while (n > 1 && width(cs.slice(0, n).join('')) > maxW) n--;
      atoms.splice(i, 1, cs.slice(0, n).join(''), cs.slice(n).join(''));
    }
  // 2) 切れ目ごとの「切りにくさ」。句読点の後は切りやすく、語の途中は切りにくい
  const ends = wordEnds(s);
  const cost: number[] = [];
  let pos = 0;
  for (let i = 0; i < atoms.length; i++) {
    pos += atoms[i].length;
    cost.push(pos < s.length ? breakCost(s, pos, !ends || ends.has(pos)) : 0);
  }
  // 3) 行の余りと切りにくさの合計がいちばん小さい分け方を選ぶ。行は少ないほどよいが、語を割るくらいなら1行増やす
  const n = atoms.length;
  const best = new Array<number>(n + 1).fill(Infinity);
  const from = new Array<number>(n + 1).fill(0);
  best[0] = 0;
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue;
    let line = '';
    for (let j = i; j < n; j++) {
      line += atoms[j];
      const w = width(line.trimEnd());
      if (w > maxW && j > i) break;
      const slack = Math.max(0, 1 - w / maxW);
      const last = j === n - 1;
      let v = best[i] + 1.1 + (last ? 0 : slack * slack * 2 + cost[j]);
      if (last && i > 0 && fewLetters(line)) v += 1.5; // 最後の行に「う!!」のように1〜2文字だけ残さない
      if (v < best[j + 1]) {
        best[j + 1] = v;
        from[j + 1] = i;
      }
    }
  }
  const lines: string[] = [];
  for (let j = n; j > 0; j = from[j]) lines.push(atoms.slice(from[j], j).join('').trim());
  for (let i = lines.length - 1; i >= 0; i--) out.push(lines[i]);
}

/** 約物を除いて2文字以下か */
function fewLetters(line: string): boolean {
  let n = 0;
  for (const ch of line) if (!NO_HEAD.includes(ch)) n++;
  return n <= 2;
}

/**
 * 行分けした文をまとめて描き、(全文が出たときの)高さを返す。y は1行目の上端。
 * show は頭から何文字まで見せるか。1文字ずつ出す会話では、文を切って渡さずにこれを使う
 * (切って渡すと、打っている途中で行が組み変わり、もう読んだ字が飛ぶ)。
 */
export function paragraph(c: Ctx, s: string, x: number, y: number, maxW: number, o: TextOpt & { lead?: number; show?: number } = NO_TEXT): number {
  const size = o.size ?? 16;
  const lead = size * (o.lead ?? 1.5);
  const lines = wrapText(c, s, maxW, size, o);
  let left = o.show ?? Infinity;
  for (let i = 0; i < lines.length && left > 0; i++) {
    const cy = y + lead * i + lead / 2;
    const chars = left < lines[i].length ? [...lines[i]] : null;
    if (chars && left < chars.length) {
      // 出しかけの行。中央寄せでも、書き出しの位置は全部出たときと同じにする
      const w = o.align === 'center' ? 0.5 : o.align === 'right' ? 1 : 0;
      text(c, chars.slice(0, left).join(''), x - (w ? textWidth(c, lines[i], { ...o, size }) * w : 0), cy, { ...o, size, align: 'left', base: 'middle' });
      break;
    }
    text(c, lines[i], x, cy, { ...o, size, base: 'middle' });
    left -= chars ? chars.length : lines[i].length;
  }
  return lead * lines.length;
}

// ======== 焼き置き ========
// 同じ大きさで続けて頼まれた枠だけを canvas に焼き、次からは貼るだけにする。
// 開くときのように大きさが毎フレーム変わる枠は、焼かずにその場で描く(焼き直しで引っかからない)。

interface Baked {
  cv: HTMLCanvasElement | null;
  n: number;
  use: number;
}
const baked = new Map<string, Baked>();
let useNo = 0;
const PAD = 16; // 影や飾りがはみ出す余白

function cached(c: Ctx, key: string, x: number, y: number, w: number, h: number, draw: (k: Ctx) => void): void {
  const m = c.getTransform();
  const px = Math.sqrt(m.a * m.a + m.b * m.b);
  const id = `${key}|${w}|${h}|${Math.round(px * 100)}`;
  let b = baked.get(id);
  if (!b) {
    if (baked.size > 200) {
      const old = [...baked].sort((p, q) => p[1].use - q[1].use);
      for (let i = 0; i < 120; i++) baked.delete(old[i][0]);
    }
    baked.set(id, (b = { cv: null, n: 0, use: 0 }));
  }
  b.use = ++useNo;
  if (!b.cv && ++b.n < 3) {
    c.save();
    c.translate(x, y);
    draw(c);
    c.restore();
    return;
  }
  const W = w + PAD * 2;
  const H = h + PAD * 2;
  if (!b.cv)
    b.cv = bake(W, H, px, (k) => {
      k.translate(PAD, PAD);
      draw(k);
    });
  if (m.b === 0 && m.c === 0 && m.a > 0) {
    // 端数の位置に貼るとにじむので、実際の画素にそろえる
    c.setTransform(1, 0, 0, 1, Math.round(m.e + (x - PAD) * m.a), Math.round(m.f + (y - PAD) * m.d));
    c.drawImage(b.cv, 0, 0);
    c.setTransform(m);
  } else c.drawImage(b.cv, x - PAD, y - PAD, W, H);
}

// ======== 紙・木・布の肌 ========

let washiP: CanvasPattern | null = null;
/** 和紙の繊維。地は透明 */
function washi(c: Ctx): CanvasPattern {
  if (washiP) return washiP;
  const S = 192;
  const cv = bake(S, S, 2, (k) => {
    k.lineCap = 'round';
    for (let i = 0; i < 80; i++) {
      const x = hash(i, 1) * S;
      const y = hash(i, 2) * S;
      const a = hash(i, 3) * TAU;
      const l = 7 + hash(i, 4) * 24;
      const b = (hash(i, 5) - 0.5) * 16;
      k.strokeStyle = i % 5 < 2 ? fade(PAL.white, 0.42) : fade(PAL.paperX, 0.09 + hash(i, 7) * 0.09);
      k.lineWidth = 0.4 + hash(i, 6) * 0.7;
      const dx = Math.cos(a) * l;
      const dy = Math.sin(a) * l;
      // 端からはみ出した分を反対側にも描き、継ぎ目を消す
      for (const ox of [-S, 0, S])
        for (const oy of [-S, 0, S]) {
          k.beginPath();
          k.moveTo(x + ox - dx, y + oy - dy);
          k.quadraticCurveTo(x + ox - dy * 0.03 * b, y + oy + dx * 0.03 * b, x + ox + dx, y + oy + dy);
          k.stroke();
        }
    }
  });
  washiP = c.createPattern(cv, 'repeat')!;
  washiP.setTransform(new DOMMatrix([S / cv.width, 0, 0, S / cv.height, 0, 0]));
  return washiP;
}

/** 入隅(角を内側へ丸く切り欠いた、和風の札の形) */
function notch(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const q = Math.max(0, Math.min(r, w / 3, h / 3));
  const P = Math.PI;
  c.beginPath();
  c.moveTo(x + q, y);
  c.lineTo(x + w - q, y);
  if (q) c.arc(x + w, y, q, P, P / 2, true);
  c.lineTo(x + w, y + h - q);
  if (q) c.arc(x + w, y + h, q, -P / 2, -P, true);
  c.lineTo(x + q, y + h);
  if (q) c.arc(x, y + h, q, 0, -P / 2, true);
  c.lineTo(x, y + q);
  if (q) c.arc(x, y, q, P / 2, 0, true);
  c.closePath();
}

/** 木目。節のまわりを流れる、太さの変わる細い面を並べる(線ではなく切り紙の細切りに見せる) */
function grain(c: Ctx, x: number, y: number, w: number, h: number, dark: string, light: string, seed: number): void {
  const kn = w > 150 ? 2 : 1;
  const nl = Math.max(3, Math.round(h / 8.5));
  const STEP = 18;
  const flow = (px: number, y0: number): number => {
    let py = y0 + Math.sin(px * 0.016 + y0 * 0.11 + seed) * 1.3;
    for (let i = 0; i < kn; i++) {
      const cx = x + w * (i ? 0.79 : 0.2 + hash(seed, 3) * 0.12);
      const cy = y + h * (i ? 0.66 : 0.36);
      const d = y0 - cy;
      const f = Math.exp(-(((px - cx) / 34) ** 2)) * Math.exp(-Math.abs(d) / 15);
      py += (d < 0 ? -1 : 1) * f * 7;
    }
    return py;
  };
  for (let i = 0; i < nl; i++) {
    const y0 = y + (h * (i + 0.5)) / nl + (hash(i, seed) - 0.5) * 3;
    const t = 0.5 + hash(i, seed + 9) * 1.5;
    c.fillStyle = i % 4 === 1 ? light : dark;
    c.beginPath();
    for (let j = 0; j <= STEP; j++) {
      const px = x + (w * j) / STEP;
      const py = flow(px, y0);
      if (j) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    for (let j = STEP; j >= 0; j--) {
      const px = x + (w * j) / STEP;
      c.lineTo(px, flow(px, y0) + t * (0.35 + 0.65 * Math.abs(Math.sin(j * 0.55 + i * 1.7))));
    }
    c.fill();
  }
  for (let i = 0; i < kn; i++) {
    const cx = x + w * (i ? 0.79 : 0.2 + hash(seed, 3) * 0.12);
    const cy = y + h * (i ? 0.66 : 0.36);
    c.fillStyle = dark;
    c.beginPath();
    c.ellipse(cx, cy, 9, 4.2, 0, 0, TAU);
    c.ellipse(cx, cy, 6.6, 2.7, 0, 0, TAU, true);
    c.fill();
    c.beginPath();
    c.ellipse(cx, cy, 3.6, 1.5, 0, 0, TAU);
    c.fill();
  }
}

// ======== 枠 ========

export interface PanelOpt {
  kind?: 'paper' | 'wood' | 'dark' | 'noren';
  /** 角の大きさ */
  r?: number;
  alpha?: number;
  /** 地の色(紙・のれん・木の色を変える) */
  color?: string;
  /** のれんの揺れ(秒)。省略すると止まっている */
  t?: number;
}
const NO_PANEL: PanelOpt = {};

/** 枠。x,y,w,h は面の大きさで、影はその外に少し出る */
export function panel(c: Ctx, x: number, y: number, w: number, h: number, o: PanelOpt = NO_PANEL): void {
  if (w < 2 || h < 2) return;
  const kind = o.kind ?? 'paper';
  const a = c.globalAlpha;
  if (o.alpha !== undefined) c.globalAlpha = a * o.alpha;
  if (kind === 'noren') norenPanel(c, x, y, w, h, o.color ?? PAL.indigo, o.t);
  else
    cached(c, kind + (o.r ?? '') + (o.color ?? ''), x, y, w, h, (k) => {
      if (kind === 'wood') woodPanel(k, w, h, o.r ?? 5, o.color ?? PAL.wood);
      else if (kind === 'dark') darkPanel(k, w, h, o.r ?? 12, o.color ?? PAL.nightX);
      else paperPanel(k, w, h, o.r ?? 13, o.color ?? PAL.paper);
    });
  c.globalAlpha = a;
}

function paperPanel(c: Ctx, w: number, h: number, r: number, color: string): void {
  const big = w > 90 && h > 60;
  notch(c, 4, 6, w, h, r);
  c.fillStyle = PAL.shadow;
  c.fill();
  // 下に重ねたもう1枚の紙
  notch(c, 1.5, 3, w, h, r);
  c.fillStyle = mix(color, PAL.paperX, 0.72);
  c.fill();
  notch(c, 0, 0, w, h, r);
  c.fillStyle = color;
  c.fill();
  c.fillStyle = washi(c);
  c.fill();
  if (!big) return;
  // 内側の飾り罫。角の切り欠きに合わせて二重に
  const line = mix(color, PAL.woodD, 0.42);
  c.strokeStyle = line;
  c.lineWidth = 1.5;
  notch(c, 6, 6, w - 12, h - 12, r);
  c.stroke();
  c.lineWidth = 0.7;
  notch(c, 9.2, 9.2, w - 18.4, h - 18.4, r);
  c.stroke();
  if (w > 200 && h > 110) {
    // 切り欠きの内側に鋲
    for (const [px, py] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      const sx = px > 0 ? r * 0.86 + 2.4 : w - r * 0.86 - 2.4;
      const sy = py > 0 ? r * 0.86 + 2.4 : h - r * 0.86 - 2.4;
      c.fillStyle = PAL.goldD;
      c.beginPath();
      c.arc(sx + 0.4, sy + 0.6, 2.5, 0, TAU);
      c.fill();
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.arc(sx, sy, 2.2, 0, TAU);
      c.fill();
    }
  }
}

function woodPanel(c: Ctx, w: number, h: number, r: number, color: string): void {
  const dark = mix(color, PAL.woodX, 0.55);
  const f = Math.min(9, Math.min(w, h) * 0.12); // 外枠の太さ
  const framed = w > 110 && h > 56;
  roundRect(c, 4, 8, w, h, r);
  c.fillStyle = PAL.shadow;
  c.fill();
  // 板の厚み
  roundRect(c, 0, 0, w, h + 4, r);
  c.fillStyle = mix(color, PAL.woodX, 0.86);
  c.fill();
  c.save();
  roundRect(c, 0, 0, w, h, r);
  c.fillStyle = framed ? dark : color;
  c.fill();
  c.clip();
  if (framed) {
    // 枠の上と左は光、下と右は影。角は斜めに合わせる
    c.fillStyle = mix(dark, PAL.woodL, 0.34);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.lineTo(w - f, f);
    c.lineTo(f, f);
    c.lineTo(f, h - f);
    c.lineTo(0, h);
    c.fill();
    c.beginPath();
    c.rect(f, f, w - f * 2, h - f * 2);
    c.clip();
    c.fillStyle = color;
    c.fillRect(f, f, w - f * 2, h - f * 2);
    grain(c, f, f, w - f * 2, h - f * 2, fade(PAL.woodD, 0.5), fade(PAL.woodL, 0.45), Math.round(w + h));
    // 枠が落とす影
    c.fillStyle = fade(PAL.woodX, 0.34);
    c.beginPath();
    c.moveTo(f, f);
    c.lineTo(w - f, f);
    c.lineTo(w - f, f + 4);
    c.lineTo(f + 4, f + 4);
    c.lineTo(f + 4, h - f);
    c.lineTo(f, h - f);
    c.fill();
  } else {
    grain(c, 0, 0, w, h, fade(PAL.woodD, 0.45), fade(PAL.woodL, 0.45), Math.round(w * 3 + h));
    c.fillStyle = fade(PAL.woodL, 0.7);
    c.fillRect(0, 0, w, Math.min(2.5, h * 0.1));
    c.fillStyle = fade(PAL.woodX, 0.28);
    c.fillRect(0, h - Math.min(4, h * 0.12), w, 5);
  }
  c.restore();
  // 釘
  if (framed)
    for (const [px, py] of [[f / 2, f / 2], [w - f / 2, f / 2], [w - f / 2, h - f / 2], [f / 2, h - f / 2]] as const) {
      c.fillStyle = PAL.woodX;
      c.beginPath();
      c.arc(px + 0.6, py + 0.9, f * 0.34, 0, TAU);
      c.fill();
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.arc(px, py, f * 0.27, 0, TAU);
      c.fill();
      c.fillStyle = PAL.goldL;
      c.beginPath();
      c.arc(px - f * 0.07, py - f * 0.08, f * 0.11, 0, TAU);
      c.fill();
    }
}

function darkPanel(c: Ctx, w: number, h: number, r: number, color: string): void {
  notch(c, 0, 0, w, h, r);
  c.fillStyle = fade(color, 0.86);
  c.fill();
  c.fillStyle = pattern(c, 'asanoha', fade(PAL.paper, 0.055), 1.6);
  c.fill();
  c.strokeStyle = fade(PAL.gold, 0.75);
  c.lineWidth = 1.4;
  if (w > 60 && h > 40) {
    notch(c, 5, 5, w - 10, h - 10, r);
    c.stroke();
  }
}

/** のれん。上に竿、下に切れ目。字は上から2/3までに置くと切れ目にかからない */
function norenPanel(c: Ctx, x: number, y: number, w: number, h: number, color: string, t?: number): void {
  const n = Math.max(2, Math.round(w / 105));
  const pw = w / n;
  const dark = mix(color, PAL.ink, 0.34);
  const top = y + 6;
  const bot = y + h;
  const slit = top + h * 0.56;
  c.save();
  const hem = (i: number): number => (t === undefined ? Math.sin(i * 2.1) * 2.2 : Math.sin(t * 1.7 + i * 0.9) * 3.2 + Math.sin(t * 2.9 + i * 2.1) * 1.1);
  const cloth = (dx: number, dy: number, fill: string): void => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(x + dx, top + dy);
    c.lineTo(x + w + dx, top + dy);
    for (let i = n - 1; i >= 0; i--) {
      const l = x + pw * i + dx;
      const s = hem(i);
      const gap = 2.6;
      c.lineTo(l + pw + (i === n - 1 ? s : s - gap), bot + dy - Math.abs(s) * 0.4);
      c.quadraticCurveTo(l + pw / 2 + s, bot + dy + 5 - s * 0.6, l + (i === 0 ? s : s + gap), bot + dy + (i % 2 ? 1 : -1));
      if (i > 0) c.lineTo(l, slit + dy);
    }
    c.closePath();
    c.fill();
  };
  cloth(5, 8, PAL.shadow);
  cloth(0, 0, color);
  c.save();
  c.beginPath();
  c.moveTo(x, top);
  c.lineTo(x + w, top);
  for (let i = n - 1; i >= 0; i--) {
    const l = x + pw * i;
    const s = hem(i);
    c.lineTo(l + pw + (i === n - 1 ? s : s - 2.6), bot - Math.abs(s) * 0.4);
    c.quadraticCurveTo(l + pw / 2 + s, bot + 5 - s * 0.6, l + (i === 0 ? s : s + 2.6), bot + (i % 2 ? 1 : -1));
    if (i > 0) c.lineTo(l, slit);
  }
  c.closePath();
  c.clip();
  // 染め抜きの二本線
  c.fillStyle = fade(PAL.paperL, 0.92);
  c.fillRect(x - 5, bot - 15, w + 10, 3.4);
  c.fillRect(x - 5, bot - 9.4, w + 10, 1.4);
  // ひだ。切れ目の両わきに影、面の左に光
  for (let i = 0; i < n; i++) {
    const l = x + pw * i;
    const s = hem(i);
    c.fillStyle = fade(PAL.ink, 0.2);
    c.beginPath();
    c.moveTo(l + pw, top);
    c.lineTo(l + pw - pw * 0.05, top);
    c.quadraticCurveTo(l + pw * 0.86, slit, l + pw * 0.8 + s, bot + 8);
    c.lineTo(l + pw + s, bot + 8);
    c.fill();
    c.fillStyle = fade(PAL.white, 0.1);
    c.beginPath();
    c.moveTo(l + pw * 0.1, top);
    c.quadraticCurveTo(l + pw * 0.2, slit, l + pw * 0.16 + s, bot + 8);
    c.lineTo(l + pw * 0.34 + s, bot + 8);
    c.quadraticCurveTo(l + pw * 0.3, slit, l + pw * 0.17, top);
    c.fill();
  }
  c.restore();
  // 竿と、竿に通す布の輪
  c.fillStyle = PAL.shadow;
  addPole(c, x - 8 + 3, y + 5, w + 16);
  c.fillStyle = PAL.woodD;
  addPole(c, x - 8, y, w + 16);
  c.fillStyle = PAL.woodL;
  roundRect(c, x - 6, y + 1.2, w + 12, 2, 1);
  c.fill();
  const loops = Math.max(2, Math.round(w / 52));
  for (let i = 0; i < loops; i++) {
    const lx = x + (w * (i + 0.5)) / loops;
    c.fillStyle = dark;
    c.fillRect(lx - 5, y - 1.6, 12, 11);
    c.fillStyle = color;
    c.fillRect(lx - 6, y - 1.6, 11, 11);
  }
  c.restore();
}
function addPole(c: Ctx, x: number, y: number, w: number): void {
  roundRect(c, x, y, w, 7, 3.5);
  c.fill();
}

// ======== キーの絵 ========

export interface KeyOpt {
  size?: number; // 高さ。省略 26
  /** 押し込み 0〜1 */
  press?: number;
  align?: 'left' | 'center' | 'right';
  alpha?: number;
  /** 光らせる(今押してほしいキー) */
  hot?: boolean;
  /** キーの側面を、その人の色にする */
  who?: Who;
}
const NO_KEY: KeyOpt = {};
const PADS: Record<string, string> = { 'Ⓐ': PAL.leaf, 'Ⓑ': PAL.michi, 'Ⓧ': PAL.water, 'Ⓨ': PAL.gold };
const PAD_CHAR: Record<string, string> = { 'Ⓐ': 'A', 'Ⓑ': 'B', 'Ⓧ': 'X', 'Ⓨ': 'Y' };

/**
 * キーの絵。← → ↑ ↓ は矢印、Ⓐ Ⓑ Ⓧ Ⓨ はゲームパッドの丸いボタン、ほかはそのまま字を書く。y は中央。幅を返す。
 * 「G|/」のように | で区切ると、1台で2人のときの2人分のキーとして、それぞれの色で並べる
 */
export function keycap(c: Ctx, label: string, x: number, y: number, o: KeyOpt = NO_KEY): number {
  const h = o.size ?? 26;
  if (label.length > 1 && label.includes('|')) {
    const total = keyWidth(c, label, h);
    let at = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
    label.split('|').forEach((q, i) => (at += keycap(c, q, at, y, { ...o, align: 'left', who: i as Who }) + h * PAIR_GAP));
    return total;
  }
  const pad = PADS[label];
  const arrow = '←→↑↓'.includes(label);
  const fs = h * (label.length > 1 ? 0.44 : 0.54);
  const w = pad || arrow || label.length === 1 ? h : Math.max(h, unitWidth(c, label, false, 800) * fs + h * 0.62);
  const left = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  c.save();
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  const side = h * 0.15; // キーの厚み
  const down = side * 0.8 * (o.press ?? 0);
  const top = y - h / 2 - side * 0.4;
  const fh = h - side * 0.3;
  const face = pad ?? (o.hot ? PAL.gold : PAL.paperL);
  const edge = o.who !== undefined ? (o.who ? PAL.zure : PAL.michi) : pad ? mix(pad, PAL.ink, 0.45) : o.hot ? PAL.goldD : PAL.paperX;
  const r = pad ? h / 2 : h * 0.24;
  const line = Math.max(1.2, h * 0.055);
  // 影 → 側面 → 上面
  roundRect(c, left + 1.5, top + side + 2, w, fh, r);
  c.fillStyle = PAL.shadow;
  c.fill();
  roundRect(c, left, top + side, w, fh, r);
  c.fillStyle = edge;
  c.fill();
  c.strokeStyle = PAL.ink;
  c.lineWidth = line;
  c.beginPath();
  addRoundRect(c, left, top + down, w, fh + side - down, r);
  c.stroke();
  roundRect(c, left, top + down, w, fh, r);
  c.fillStyle = face;
  c.fill();
  c.stroke();
  // 上面の光
  c.fillStyle = fade(PAL.white, pad ? 0.35 : 0.9);
  roundRect(c, left + h * 0.13, top + down + h * 0.09, w - h * 0.26, h * 0.11, h * 0.055);
  c.fill();
  const cx = left + w / 2;
  const cy = top + down + fh / 2 + h * 0.03;
  if (arrow) {
    c.translate(cx, cy);
    c.rotate({ '→': 0, '↓': 1, '←': 2, '↑': 3 }[label]! * (Math.PI / 2));
    c.fillStyle = c.strokeStyle = PAL.ink;
    c.lineJoin = 'round';
    c.lineWidth = h * 0.09;
    c.beginPath();
    c.moveTo(h * 0.21, 0);
    c.lineTo(-h * 0.02, -h * 0.2);
    c.lineTo(-h * 0.02, -h * 0.065);
    c.lineTo(-h * 0.2, -h * 0.065);
    c.lineTo(-h * 0.2, h * 0.065);
    c.lineTo(-h * 0.02, h * 0.065);
    c.lineTo(-h * 0.02, h * 0.2);
    c.closePath();
    c.fill();
    c.stroke();
  } else text(c, pad ? PAD_CHAR[label] : label, cx, cy, { size: fs, align: 'center', base: 'middle', weight: 800, color: pad ? PAL.white : PAL.ink });
  c.restore();
  return w;
}

export type HintItem = readonly [keys: string | readonly string[], label: string];
/** 操作の案内を1列に並べる。例: hint(c, [[['←','→'],'えらぶ'], ['Space','きめる']], x, y)。y は中央。幅を返す */
export function hint(c: Ctx, items: readonly HintItem[], x: number, y: number, o: { size?: number; align?: 'left' | 'center' | 'right'; color?: string; stroke?: string; alpha?: number } = {}): number {
  const h = o.size ?? 24;
  const fs = h * 0.62;
  const put = (left: number, draw: boolean): number => {
    let cx = left;
    for (let i = 0; i < items.length; i++) {
      const [keys, label] = items[i];
      if (i) cx += h * 0.85;
      const list = typeof keys === 'string' ? [keys] : keys;
      for (const k of list) {
        cx += (draw ? keycap(c, k, cx, y, { size: h, alpha: o.alpha }) : keyWidth(c, k, h)) + h * 0.14;
      }
      cx += h * 0.12;
      const t: TextOpt = { size: fs, base: 'middle', weight: 800, color: o.color ?? PAL.ink, stroke: o.stroke, strokeW: fs * 0.16, alpha: o.alpha };
      cx += draw ? text(c, label, cx, y, t) : textWidth(c, label, t);
    }
    return cx - left;
  };
  const w = put(0, false);
  put(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x, true);
  return w;
}
const PAIR_GAP = 0.1; // 2人分のキーの間(高さに対する割合)
export function keyWidth(c: Ctx, label: string, h: number): number {
  if (label.length === 1) return h;
  if (label.includes('|')) return label.split('|').reduce((a, q) => a + keyWidth(c, q, h) + h * PAIR_GAP, -h * PAIR_GAP);
  return Math.max(h, unitWidth(c, label, false, 800) * h * 0.44 + h * 0.62);
}
/** 文の途中にキーの絵を混ぜた1行。parts の配列になっている所がキー。size は字の大きさ。y は中央。幅を返す。draw が false なら測るだけ */
export function keyLine(c: Ctx, parts: readonly (string | readonly [string])[], x: number, y: number, o: { size?: number; align?: 'left' | 'center'; color?: string; draw?: boolean } = {}): number {
  const size = o.size ?? 18;
  const h = size * 1.36;
  const run = (left: number, draw: boolean): number => {
    let cx = left;
    parts.forEach((q, i) => {
      if (typeof q === 'string') {
        const s = i ? q.trimStart() : q; // キーの隣の空きは、下の余白だけでそろえる
        const t = i < parts.length - 1 ? s.trimEnd() : s;
        const to: TextOpt = { size, base: 'middle', color: o.color };
        cx += draw ? text(c, t, cx, y, to) : textWidth(c, t, to);
      } else {
        cx += i ? size * 0.3 : 0;
        cx += (draw ? keycap(c, q[0], cx, y, { size: h }) : keyWidth(c, q[0], h)) + size * 0.3;
      }
    });
    return cx - left;
  };
  const w = run(0, false);
  if (o.draw !== false) run(o.align === 'center' ? x - w / 2 : x, true);
  return w;
}

// ======== ふきだし ========

export interface BubbleOpt {
  who?: Who;
  tail?: 'down' | 'up';
  size?: number; // 字の大きさ。省略 15
  max?: number; // 1行の最大幅。省略 210
  /** 現れ具合 0〜1。しっぽの先から膨らむ */
  k?: number;
  alpha?: number;
}
const NO_BUBBLE: BubbleOpt = {};
/** ふきだし。x,y はしっぽの先(話し手の頭の上)。tail:'up' なら下に出る */
export function bubble(c: Ctx, x: number, y: number, s: string, o: BubbleOpt = NO_BUBBLE): void {
  const k = o.k ?? 1;
  if (k <= 0) return;
  const size = o.size ?? 15;
  const lines = wrapText(c, s, o.max ?? 210, size);
  const lead = size * 1.42;
  let tw = 0;
  for (const l of lines) tw = Math.max(tw, unitWidth(c, l, false, 800) * size);
  const w = Math.max(tw + size * 1.7, size * 3.4);
  const h = lead * lines.length + size * 0.95;
  const dir = o.tail === 'up' ? 1 : -1;
  const tail = size * 0.95;
  const line = o.who === 0 ? PAL.michi : o.who === 1 ? PAL.zure : PAL.ink;
  const lineD = o.who === 0 ? PAL.michiD : o.who === 1 ? PAL.zureD : PAL.ink;
  // しっぽが中央だと硬く見えるので、少し左へ寄せる
  const ox = -Math.min(w * 0.16, 18);
  c.save();
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  c.translate(x, y);
  if (k < 1) {
    const g = outBack(k, 2.2);
    c.scale(g, g);
  }
  const x0 = -w / 2 - ox;
  const y0 = dir < 0 ? -tail - h : tail;
  const r = Math.min(h / 2, size * 0.95);
  const near = dir < 0 ? y0 + h : y0; // しっぽ側の辺
  // 本体としっぽを1つのパスにすると向きの違いで重なりが抜けるので、別々に塗る
  const shape = (dx: number, dy: number, paint: () => void): void => {
    roundRect(c, x0 + dx, y0 + dy, w, h, r);
    paint();
    c.beginPath();
    c.moveTo(-size * 0.6 + dx - ox * 0.25, near + dy + dir * 2);
    c.quadraticCurveTo(-size * 0.3 + dx, near + dy - dir * tail * 0.55, dx, dy);
    c.quadraticCurveTo(size * 0.35 + dx, near + dy - dir * tail * 0.35, size * 0.62 + dx - ox * 0.25, near + dy + dir * 2);
    c.closePath();
    paint();
  };
  c.lineJoin = 'round';
  const thick = Math.max(4, size * 0.34);
  c.lineWidth = thick;
  c.fillStyle = PAL.shadow;
  roundRect(c, x0 + 1.5 - thick / 2, y0 + 4 - thick / 2, w + thick, h + thick, r + thick / 2);
  c.fill();
  c.strokeStyle = lineD;
  shape(0, 1.3, () => c.stroke());
  c.strokeStyle = line;
  shape(0, 0, () => c.stroke());
  c.fillStyle = PAL.paperL;
  shape(0, 0, () => c.fill());
  for (let i = 0; i < lines.length; i++) text(c, lines[i], x0 + w / 2, y0 + size * 0.475 + lead * (i + 0.5), { size, align: 'center', base: 'middle', weight: 800 });
  c.restore();
}

// ======== メダル ========

const METALS = [
  { base: PAL.paperX, dark: PAL.paperX, light: PAL.paperD, deep: PAL.woodD, sash: PAL.paperX, sashD: PAL.paperX, name: '' },
  { base: '#d08550', dark: '#955030', light: '#f6bf94', deep: '#6a3120', sash: PAL.indigo, sashD: PAL.indigoD, name: '銅' },
  { base: '#c6cbdb', dark: '#878ea8', light: '#f7f9ff', deep: '#4d5370', sash: PAL.zure, sashD: PAL.zureD, name: '銀' },
  { base: PAL.gold, dark: PAL.goldD, light: PAL.goldL, deep: '#80430f', sash: PAL.red, sashD: PAL.redD, name: '金' },
] as const;

/** おむすび形(角の丸い三角)のパス。r は中心から頂点までのおよその長さ */
function musubiPath(c: Ctx, x: number, y: number, r: number): void {
  const q = r * 0.46;
  const ax = r * 0.98;
  const top = -r * 1.02;
  const bot = r * 0.74;
  c.beginPath();
  c.moveTo(x, y + bot);
  c.arcTo(x + ax, y + bot, x, y + top, q);
  c.arcTo(x, y + top, x - ax, y + bot, q * 0.92);
  c.arcTo(x - ax, y + bot, x, y + bot, q);
  c.closePath();
}

/**
 * メダル。0=まだ無い 1=銅 2=銀 3=金。折り紙の飾りの上に、おむすび形の金属の札。
 * x,y は飾りの中心。上と左右へ r、リボンは下へ 1.65r まで伸びるので、下に字を置くときは空けておく
 */
export function medal(c: Ctx, x: number, y: number, r: number, kind: 0 | 1 | 2 | 3): void {
  const m = METALS[kind];
  c.save();
  c.translate(x, y);
  if (kind === 0) {
    musubiPath(c, 0, 0, r * 0.82);
    c.fillStyle = fade(PAL.woodX, 0.16);
    c.fill();
    c.setLineDash([r * 0.2, r * 0.16]);
    c.strokeStyle = fade(PAL.woodD, 0.55);
    c.lineWidth = Math.max(1, r * 0.07);
    c.lineCap = 'round';
    c.stroke();
    c.restore();
    return;
  }
  // 垂れ
  for (const s of [-1, 1]) {
    c.save();
    c.rotate(s * -0.26);
    c.fillStyle = s < 0 ? m.sash : m.sashD;
    c.beginPath();
    c.moveTo(-r * 0.27, r * 0.3);
    c.lineTo(r * 0.27, r * 0.3);
    c.lineTo(r * 0.27, r * 1.62);
    c.lineTo(0, r * 1.36);
    c.lineTo(-r * 0.27, r * 1.62);
    c.fill();
    c.fillStyle = fade(PAL.white, 0.8);
    c.fillRect(-r * 0.15, r * 0.3, r * 0.07, r * 1.2);
    c.restore();
  }
  // ひだを折った紙の輪
  const N = 18;
  c.fillStyle = PAL.shadow;
  c.beginPath();
  c.arc(r * 0.07, r * 0.11, r, 0, TAU);
  c.fill();
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU;
    const a1 = ((i + 1) / N) * TAU;
    const lit = Math.cos((a0 + a1) / 2 + TAU * 0.375); // 左上を明るく
    for (let s = 0; s < 2; s++) {
      const p = s ? (a0 + a1) / 2 : a0;
      const q = s ? a1 : (a0 + a1) / 2;
      c.fillStyle = s ? mix(m.sashD, m.sash, 0.35 + lit * 0.35) : mix(m.sash, PAL.white, 0.12 + Math.max(0, lit) * 0.22);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(p) * r * (s ? 1.03 : 0.95), Math.sin(p) * r * (s ? 1.03 : 0.95));
      c.lineTo(Math.cos(q) * r * (s ? 0.95 : 1.03), Math.sin(q) * r * (s ? 0.95 : 1.03));
      c.fill();
    }
  }
  c.strokeStyle = fade(PAL.paperL, 0.9);
  c.lineWidth = Math.max(0.8, r * 0.045);
  c.beginPath();
  c.arc(0, 0, r * 0.9, 0, TAU);
  c.stroke();
  // 金属の札
  const mr = r * 0.86;
  musubiPath(c, r * 0.05, r * 0.09, mr);
  c.fillStyle = fade(PAL.ink, 0.35);
  c.fill();
  musubiPath(c, 0, 0, mr);
  c.fillStyle = m.dark;
  c.fill();
  c.save();
  c.clip();
  musubiPath(c, -r * 0.035, -r * 0.045, mr);
  c.fillStyle = m.light;
  c.fill();
  musubiPath(c, 0, r * 0.005, mr * 0.9);
  c.fillStyle = m.base;
  c.fill();
  // 斜めに走る照り
  c.fillStyle = fade(m.light, 0.75);
  c.beginPath();
  c.moveTo(-r * 0.62, r * 0.5);
  c.lineTo(-r * 0.05, -r * 0.8);
  c.lineTo(r * 0.16, -r * 0.8);
  c.lineTo(-r * 0.34, r * 0.6);
  c.fill();
  c.restore();
  if (r >= 11) {
    // 海苔のかわりの帯に、等級の字
    text(c, m.name, 0, r * 0.12, { size: r * 0.82, font: 'head', align: 'center', base: 'middle', color: m.deep, shadow: fade(m.light, 0.9), shadowD: r * 0.035 });
  }
  if (kind === 3) glint(c, -r * 0.42, -r * 0.52, r * 0.3, PAL.white);
  c.restore();
}

/** 四つ角の光 */
function glint(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const q = i % 2 ? r * 0.2 : r;
    if (i) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    else c.moveTo(x + q, y);
  }
  c.fill();
}

// ======== 目盛り ========

/** 進み具合の棒。k は 0〜1 */
export function progress(c: Ctx, x: number, y: number, w: number, h: number, k: number, color: string): void {
  k = clamp01(k);
  const r = h / 2;
  const b = Math.max(1.5, h * 0.14); // 外枠
  c.save();
  roundRect(c, x + 1.5, y + 2.5, w, h, r);
  c.fillStyle = PAL.shadow;
  c.fill();
  roundRect(c, x, y, w, h, r);
  c.fillStyle = PAL.paperL;
  c.fill();
  const ix = x + b;
  const iy = y + b;
  const iw = w - b * 2;
  const ih = h - b * 2;
  roundRect(c, ix, iy, iw, ih, ih / 2);
  c.fillStyle = PAL.inkL;
  c.fill();
  c.clip();
  c.fillStyle = PAL.ink;
  c.fillRect(ix, iy, iw, ih * 0.3);
  const fw = iw * k;
  if (fw > 0.5) {
    c.beginPath();
    addRoundRect(c, ix - ih, iy, fw + ih, ih, Math.min(ih / 2, 5));
    c.fillStyle = color;
    c.fill();
    c.clip();
    // 斜めの縞と、上の光・下の影
    c.fillStyle = fade(PAL.white, 0.16);
    for (let s = ix - ih; s < ix + fw; s += ih * 1.5) {
      c.beginPath();
      c.moveTo(s, iy + ih);
      c.lineTo(s + ih, iy);
      c.lineTo(s + ih * 1.7, iy);
      c.lineTo(s + ih * 0.7, iy + ih);
      c.fill();
    }
    c.fillStyle = fade(PAL.white, 0.42);
    c.fillRect(ix, iy + ih * 0.12, fw, ih * 0.18);
    c.fillStyle = fade(PAL.ink, 0.2);
    c.fillRect(ix, iy + ih * 0.72, fw, ih * 0.3);
  }
  c.restore();
}

/**
 * 2人の割合を見せる綱引きの棒。k はミチの取り分 0〜1(0.5 で五分)、a と b は両端に書く数。
 * 境目の赤い結び目が、多い側に押されて動く。t を渡すと矢羽根が境目へ押しよせる。例: どちらのせい? 5 対 2
 */
export function tug(c: Ctx, x: number, y: number, w: number, h: number, k: number, o: { a?: string | number; b?: string | number; t?: number } = {}): void {
  const b = Math.max(1.5, h * 0.12); // 外枠
  const ix = x + b;
  const iy = y + b;
  const iw = w - b * 2;
  const ih = h - b * 2;
  const mid = ix + iw * clamp01(k);
  c.save();
  roundRect(c, x + 2, y + 3, w, h, h / 2);
  c.fillStyle = PAL.shadow;
  c.fill();
  roundRect(c, x, y, w, h, h / 2);
  c.fillStyle = PAL.ink;
  c.fill();
  c.save();
  roundRect(c, ix, iy, iw, ih, ih / 2);
  c.clip();
  for (const side of [0, 1]) {
    const x0 = side ? mid : ix;
    const len = side ? ix + iw - mid : mid - ix;
    if (len < 0.5) continue;
    c.save();
    c.beginPath();
    c.rect(x0, iy, len, ih);
    c.clip();
    c.fillStyle = side ? PAL.zure : PAL.michi;
    c.fillRect(x0, iy, len, ih);
    // 境目へ押しよせる矢羽根
    const dir = side ? -1 : 1;
    const step = ih * 1.35;
    const run = ((o.t ?? 0) * ih * 0.7) % step;
    c.beginPath();
    for (let d = -run; d < len + step; d += step) {
      const tip = mid - dir * (d - ih * 0.2);
      c.moveTo(tip, iy + ih / 2);
      c.lineTo(tip - dir * ih * 0.5, iy);
      c.lineTo(tip - dir * ih * 1.05, iy);
      c.lineTo(tip - dir * ih * 0.55, iy + ih / 2);
      c.lineTo(tip - dir * ih * 1.05, iy + ih);
      c.lineTo(tip - dir * ih * 0.5, iy + ih);
      c.closePath();
    }
    c.fillStyle = side ? PAL.zureD : PAL.michiD;
    c.globalAlpha *= 0.45;
    c.fill();
    c.restore();
  }
  c.fillStyle = fade(PAL.white, 0.3);
  c.fillRect(ix, iy + ih * 0.1, iw, ih * 0.13);
  if (mid - ix > h * 0.4 && ix + iw - mid > h * 0.4) {
    c.fillStyle = PAL.paperL;
    c.fillRect(mid - b * 0.6, iy, b * 1.2, ih);
  }
  c.restore();
  // 数は、自分の色の上に書けるときだけ出す(5対0 の 0 を相手の色に重ねない)
  for (const side of [0, 1]) {
    const v = side ? o.b : o.a;
    if (v === undefined) continue;
    const size = h * 0.66;
    const to: TextOpt = { font: 'head', size, base: 'middle', align: side ? 'right' : 'left', color: PAL.paperL, stroke: side ? PAL.zureX : PAL.michiX, strokeW: h * 0.07 };
    if ((side ? ix + iw - mid : mid - ix) > textWidth(c, String(v), to) + h * 1.1) text(c, String(v), side ? x + w - h * 0.5 : x + h * 0.5, y + h * 0.5, to);
  }
  bow(c, Math.min(x + w - h * 0.6, Math.max(x + h * 0.6, mid)), y + h * 0.36, h * 1.55, { edge: PAL.paperL });
  c.restore();
}

// ======== 題字の形 ========
// 書体が届く前でも、のれん・合図・題字は必ず同じ形で出したいので、使う字だけ輪郭を持っておく。
// Dela Gothic One(The Dela Gothic Project Authors, SIL Open Font License 1.1)の輪郭。1字=1000、下が+
const GLYPHS: Record<string, readonly [width: number, path: string]> = {
  'ミ': [1000, 'M117 154Q577 154 920 210V412Q722 383 528 373Q333 363 117 363ZM117 395Q325 395 516 407Q707 419 920 446V626Q724 594 532 584Q340 573 117 573ZM63 602Q297 601 514 616Q732 630 978 667Q964 710 955 756Q946 802 934 874Q715 841 514 830Q312 818 63 818Z'],
  'チ': [1000, 'M977 386V582H744Q723 686 668 746Q610 810 488 845Q365 880 183 893Q165 823 144 766Q123 710 90 658Q126 661 171 661Q265 661 346 646Q428 631 461 600Q470 591 476 582H23V386H503L500 343Q405 343 310 342Q214 342 119 341Q119 275 118 231Q116 187 109 143Q170 144 289 144Q621 144 927 127Q920 171 918 218Q917 265 917 340L757 342Q758 357 758 386Z'],
  'ヅ': [1000, 'M755 134Q773 68 773 -5L857 7Q858 78 840 146ZM866 149Q883 83 884 10L968 22Q969 93 951 161ZM379 480Q338 306 324 146L563 137Q563 216 567 274Q571 331 572 341Q576 376 579 437ZM109 541Q82 459 66 370Q50 281 42 172L281 163Q280 268 286 334Q293 400 309 495ZM69 650Q252 642 358 617Q463 592 533 542Q606 490 652 397Q698 304 723 169L989 197Q933 555 724 714Q633 783 510 824Q387 864 228 883Q197 820 160 764Q123 708 69 650Z'],
  'レ': [1000, 'M994 404Q888 575 706 706Q523 838 250 887L64 756V146H333V611Q468 580 586 484Q705 388 791 231Q836 286 884 327Q933 368 994 404Z'],
  '3': [881, 'M669 505Q730 505 768 526Q807 546 824 578Q841 609 841 643Q841 722 789 778Q737 833 648 862Q559 890 450 890Q134 890 41 670L97 656Q159 641 202 628Q246 614 279 597Q299 647 336 668Q374 690 440 690Q510 690 554 674Q598 658 598 626Q598 609 581 600Q564 591 527 588Q490 584 423 584H347V409H393Q469 409 517 402Q565 396 565 374Q565 349 540 334Q514 318 460 318Q390 318 346 347Q303 376 279 431Q172 388 51 370Q99 262 198 203Q298 144 455 144Q557 144 638 170Q720 197 766 244Q813 291 813 349Q813 383 797 410Q781 436 734 462Q687 487 598 512Q634 505 669 505Z'],
  '2': [835, 'M795 665Q778 717 769 775Q760 833 760 880H45L44 859Q44 761 102 689Q159 617 262 556Q292 538 356 510Q439 474 484 446Q529 419 529 392Q529 358 501 338Q473 318 414 318Q349 318 316 351Q282 384 282 435Q282 451 285 468Q159 452 40 446Q40 361 84 292Q129 224 218 184Q308 144 438 144Q557 144 636 176Q716 209 754 258Q791 308 791 360Q791 420 764 463Q738 506 688 540Q639 573 556 612Q544 618 517 626Q490 633 483 635Q412 656 370 670Q328 684 291 705Q616 687 795 665Z'],
  '1': [588, 'M442 695Q532 693 575 691V880H46V691Q154 695 209 695V350Q173 429 62 452Q59 334 40 237Q120 226 152 210Q183 193 200 173Q218 153 224 146V144H442Z'],
  'ハ': [1000, 'M764 152 794 225Q865 395 908 504Q950 614 1001 766L738 876Q715 799 712 790Q653 591 609 460Q565 330 494 163ZM456 165Q446 386 388 553Q331 720 213 880Q146 828 91 794Q36 760 -41 729Q77 623 131 490Q185 357 187 176Z'],
  'イ': [1000, 'M996 223Q928 313 862 372Q795 430 703 477V876H426V564Q287 589 71 604Q63 526 52 469Q42 412 16 350Q174 351 295 340Q416 329 494 300Q655 239 744 116Z'],
  '!': [309, 'M279 100Q279 167 274 357Q272 387 272 401Q252 542 247 647H62Q57 542 37 401L36 357Q30 203 30 100ZM270 900H38V722H270Z'],
  'せ': [1000, 'M977 381Q933 381 847 383L852 467Q858 555 794 599Q731 643 624 643Q546 643 483 633Q471 575 456 530Q440 486 410 438Q529 456 575 456Q610 456 622 446Q635 436 633 412L632 393Q525 399 374 415Q371 469 371 602Q371 636 382 650Q394 665 423 669Q452 673 519 673Q622 673 704 668Q787 664 918 648Q897 687 886 748Q876 810 875 872Q759 878 665 880Q571 882 382 882Q267 882 203 828Q139 774 139 673Q139 531 143 443L13 461V242L162 227Q166 188 174 139H413L400 209Q522 201 617 198L612 126H831L835 192Q882 191 977 191Z'],
  'ー': [1000, 'M939 629H72V395H939Z'],
  'の': [1000, 'M966 502Q966 602 920 684Q874 767 792 821Q709 875 602 892Q556 811 481 758Q444 806 395 828Q346 850 281 850Q157 850 86 778Q16 705 16 578Q16 451 80 346Q144 242 255 182Q366 121 501 121Q633 121 739 170Q845 220 906 307Q966 394 966 502ZM712 493Q712 375 602 334Q588 458 568 546Q547 635 518 696Q624 675 668 626Q712 577 712 493ZM380 338Q318 364 283 417Q248 470 248 540Q248 611 294 611Q315 611 328 592Q340 572 352 516Q364 459 380 338Z'],
};
const glyphPaths = new Map<string, Path2D>();
function glyph(ch: string): Path2D {
  let p = glyphPaths.get(ch);
  if (!p) glyphPaths.set(ch, (p = new Path2D(GLYPHS[ch][1])));
  return p;
}
/** 題字を1字、中心 (x,y)・大きさ size で描く。面・二色・縁・段差の影を重ねる */
interface GlyphOpt {
  color: string;
  cut?: string;
  stroke?: string;
  strokeW?: number;
  edge?: string;
  edgeW?: number;
  shadow?: string;
  shadowD?: number;
  rot?: number;
  sx?: number;
  sy?: number;
}
type GlyphLayer = 'shadow' | 'edge' | 'stroke' | 'fill';
function drawGlyph(c: Ctx, ch: string, x: number, y: number, size: number, o: GlyphOpt, only?: GlyphLayer): void {
  const p = glyph(ch);
  const w = GLYPHS[ch][0];
  const k = size / 1000;
  c.save();
  if (only === 'shadow' || (!only && o.shadow)) {
    const d = o.shadowD ?? size * 0.05;
    c.save();
    c.translate(d, d * 1.15);
    place();
    c.fillStyle = c.strokeStyle = o.shadow!;
    c.lineWidth = (((o.strokeW ?? 0) + (o.edgeW ?? 0)) * 2) / k + 1;
    c.stroke(p);
    c.fill(p);
    c.restore();
  }
  place();
  if (o.edge && (!only || only === 'edge')) {
    c.strokeStyle = o.edge;
    c.lineWidth = (((o.strokeW ?? 0) + (o.edgeW ?? 0)) * 2) / k;
    c.stroke(p);
  }
  if (o.stroke && (!only || only === 'stroke')) {
    c.strokeStyle = o.stroke;
    c.lineWidth = ((o.strokeW ?? 0) * 2) / k;
    c.stroke(p);
  }
  if (!only || only === 'fill') {
    c.fillStyle = o.color;
    c.fill(p);
    if (o.cut) {
      c.clip(p);
      c.fillStyle = o.cut;
      c.beginPath();
      c.moveTo(-200, 640);
      c.lineTo(w + 200, 430);
      c.lineTo(w + 200, 1200);
      c.lineTo(-200, 1200);
      c.fill();
    }
  }
  c.restore();
  function place(): void {
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    c.scale(k * (o.sx ?? 1), k * (o.sy ?? 1));
    c.translate(-w / 2, -515); // 字の見た目の中心
    c.lineJoin = 'round';
  }
}

/** 縁結びの蝶結び。x,y は結び目の中心。w は左右の輪の端から端。edge は外側の縁取り(にぎやかな地の上で浮かせる) */
export function bow(c: Ctx, x: number, y: number, w: number, o: { color?: string; dark?: string; angle?: number; tail?: number; edge?: string } = {}): void {
  const s = w / 100;
  const color = o.color ?? PAL.red;
  const dark = o.dark ?? PAL.redD;
  const light = mix(color, PAL.white, 0.45);
  const tl = o.tail ?? 1;
  c.save();
  c.translate(x, y);
  if (o.angle) c.rotate(o.angle);
  c.scale(s, s);
  c.lineCap = c.lineJoin = 'round';
  const loops = (): void => {
    c.beginPath();
    for (const d of [-1, 1]) {
      c.moveTo(0, 0);
      c.bezierCurveTo(d * 14, -30, d * 50, -34, d * 47, -8);
      c.bezierCurveTo(d * 45, 12, d * 16, 12, 0, 0);
    }
  };
  const tails = (): void => {
    c.beginPath();
    for (const d of [-1, 1]) {
      c.moveTo(0, 2);
      c.bezierCurveTo(d * 8, 16 * tl, d * 30, 20 * tl, d * 27, 44 * tl);
    }
  };
  const fat = o.edge ? 7 : 0;
  for (const [col, lw, dx, dy] of [[PAL.shadow, 11 + fat, 2.5, 4], [o.edge, 11 + fat, 0, 0], [dark, 11, 0, 0], [color, 7.4, -0.6, -0.8], [light, 1.7, -1.8, -2.2]] as const) {
    if (!col) continue;
    c.save();
    c.translate(dx, dy);
    c.strokeStyle = col;
    c.lineWidth = lw;
    tails();
    c.stroke();
    loops();
    c.stroke();
    c.restore();
  }
  // 結び目
  c.fillStyle = dark;
  roundRect(c, -8.5, -8, 17, 17.5, 6);
  c.fill();
  c.fillStyle = color;
  roundRect(c, -7.3, -7.4, 13.6, 13.6, 5);
  c.fill();
  c.fillStyle = light;
  roundRect(c, -5, -5.6, 3, 8, 1.5);
  c.fill();
  c.restore();
}

// ======== 画面の切り替え ========

/**
 * のれんの画面切り替え。k 0→1 で左右から閉まり、1→2 で開く。k=1 で画面は完全に隠れる。
 * 左の布が「ミチ」、右の布が「ヅレ」。閉まると題名になる。color を渡すと両方その色になる。
 */
export function wipe(c: Ctx, k: number, o: { color?: string } = {}): void {
  if (!(k > 0 && k < 2)) return;
  const W = 960;
  const H = 540;
  const HIT = 0.74; // 左右の布がぶつかる時
  let e: number; // 布がどこまで来たか(1=真ん中)
  let lag: number; // 裾が竿の側より何px遅れているか
  let rod: number; // 竿の出具合
  if (k <= 1) {
    const q = Math.min(1, k / HIT);
    e = q * q * (3 - 2 * q) * 0.35 + (1 - (1 - q) ** 2.4) * 0.65;
    const s = Math.max(0, k - HIT);
    // ぶつかった後の裾は、行き過ぎて重なる側にだけ揺らす(開き戻ると、すき間から前の場面がのぞく)
    lag = Math.sin(Math.PI * Math.min(1, q ** 0.8)) * 120 - Math.exp(-s * 13) * Math.abs(Math.sin(s * 24)) * 70 * clamp01((1 - k) / 0.06);
    rod = easeOut(k / 0.2);
  } else {
    const q = k - 1;
    const u = clamp01((q - 0.04) / 0.9);
    e = 1 - u * u * (1.9 - 0.9 * u);
    lag = -Math.sin(Math.PI * clamp01(u * 1.02)) * 150; // 開くときは裾が中央に残る
    rod = 1 - easeOut((q - 0.86) / 0.14);
  }
  const top = lerp(-34, 27, rod); // 布の上端
  c.save();
  // u: 0=画面の端 1=布の先。y の高さでの布の先までの長さ
  const reach = (y: number): number => Math.max(0, (W / 2) * e - lag * clamp01(y / H) ** 1.6);
  const slope = (y: number): number => (-lag * 1.6 * (y / H) ** 0.6) / H;
  for (const side of [1, -1] as const) {
    // side 1=右の布 -1=左の布。右を先に描き、左を手前に重ねる
    const X = (u: number, y: number): number => (side < 0 ? u * reach(y) : W - u * reach(y));
    const base = o.color ?? (side < 0 ? PAL.michi : PAL.zure);
    const dark = o.color ? mix(o.color, PAL.ink, 0.4) : side < 0 ? PAL.michiD : PAL.zureD;
    const light = o.color ? mix(o.color, PAL.white, 0.3) : side < 0 ? PAL.michiL : PAL.zureL;
    // 上下に走る帯。u0〜u1 が下端での幅、t0〜t1 が上端での幅、wave は布のうねり。
    // 何を塗るときも布の形の多角形で塗り、clip は使わない(全画面の clip は塗りが何倍も重い)
    const band = (t0: number, t1: number, u0: number, u1: number, grow = 0, wave = 0, y0 = top, y1 = H + 4): void => {
      const n = y1 - y0 < 150 ? 3 : 9;
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const v = i / n;
        const y = lerp(y0, y1, v);
        c.lineTo(X(lerp(t0, u0, v) + Math.sin(v * 5 + u0 * 40) * wave, y), y);
      }
      for (let i = n; i >= 0; i--) {
        const v = i / n;
        const y = lerp(y0, y1, v);
        c.lineTo(X(lerp(t1, u1, v) + Math.sin(v * 5 + u0 * 40 + 0.7) * wave, y) + grow, y);
      }
      c.closePath();
    };
    // 舞台に落ちる影(布の先のまわりだけ)
    if (e < 0.985) {
      band(0.8, 1, 0.8, 1, side < 0 ? 16 : -16);
      c.fillStyle = PAL.shadow;
      c.fill();
    }
    band(0, 1, 0, 1, side < 0 && e > 0.98 ? 1 : 0);
    c.fillStyle = base;
    c.fill();
    // 裾の波模様と、染め抜きの線
    const put = (u: number, y: number): void => {
      const sx = reach(y) / (W / 2);
      c.transform(sx, 0, (side < 0 ? 1 : -1) * u * slope(y), 1, X(u, y), y);
    };
    band(0, 1, 0, 1, 0, 0, 422);
    c.save();
    put(0.5, 470);
    c.fillStyle = pattern(c, 'seigaiha', fade(dark, 0.55), 3);
    c.fill();
    c.restore();
    c.fillStyle = PAL.paperL;
    band(0, 1, 0, 1, 0, 0, 410, 417);
    c.fill();
    band(0, 1, 0, 1, 0, 0, 422, 424.5);
    c.fill();
    // ひだ。太さも曲がり方もまちまちにして、布が寄っているほど深くする
    const depth = 0.1 + 0.24 * (1 - e);
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.35 + hash(i, side + 5) * 0.4) / 7;
      const w = 0.012 + hash(i, side + 9) * 0.022;
      band(u - w * 0.3, u + w * 0.4, u - w * 0.6, u + w * 1.5, 0, 0.006);
      c.fillStyle = fade(PAL.ink, depth);
      c.fill();
      band(u - w * 1.1, u - w * 0.3, u - w * 2.4, u - w * 0.6, 0, 0.006);
      c.fillStyle = fade(light, depth + 0.14);
      c.fill();
    }
    // 染め抜きの字
    for (let i = 0; i < 2; i++) {
      const u = side < 0 ? (i ? 0.745 : 0.265) : i ? 0.265 : 0.745;
      c.save();
      put(u, 240);
      drawGlyph(c, 'ミチヅレ'[side < 0 ? i : i + 2], 0, 0, 226, { color: PAL.paperL, sy: 1.22, shadow: fade(dark, 0.9), shadowD: 5 });
      c.restore();
    }
    // 字の上にも、ひだの影をうっすら通す
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.35 + hash(i, side + 5) * 0.4) / 7;
      const w = 0.012 + hash(i, side + 9) * 0.022;
      band(u - w * 0.3, u + w * 0.4, u - w * 0.6, u + w * 1.5, 0, 0.006);
      c.fillStyle = fade(PAL.ink, 0.07 + 0.12 * (1 - e));
      c.fill();
    }
    // 2枚の布の切れ目
    c.beginPath();
    const open = 3 + Math.abs(lag) * 0.1;
    c.moveTo(X(0.5, 130), 130);
    c.lineTo(X(0.5, H + 6) - open, H + 6);
    c.lineTo(X(0.5, H + 6) + open, H + 6);
    c.fillStyle = dark;
    c.fill();
    // 布の先の折り返し
    band(0.985, 1, 0.985, 1);
    c.fillStyle = dark;
    c.fill();
  }
  // 鴨居と竿。布の輪は竿にかぶさる
  c.fillStyle = PAL.woodX;
  c.fillRect(0, top - 60, W, 47);
  c.fillStyle = PAL.woodD;
  c.fillRect(0, top - 60, W, 43);
  c.fillStyle = mix(PAL.woodX, PAL.ink, 0.6);
  c.fillRect(0, top - 13, W, 13);
  c.fillStyle = PAL.wood;
  c.fillRect(0, top - 9, W, 8);
  c.fillStyle = PAL.woodL;
  c.fillRect(0, top - 9, W, 2.2);
  for (const side of [1, -1] as const) {
    const base = o.color ?? (side < 0 ? PAL.michi : PAL.zure);
    const dark = o.color ? mix(o.color, PAL.ink, 0.4) : side < 0 ? PAL.michiD : PAL.zureD;
    for (let i = 0; i < 6; i++) {
      const u = ((i + 0.5) / 6) * reach(top);
      const x = side < 0 ? u : W - u;
      const lw = 13 + 13 * e;
      c.fillStyle = dark;
      c.fillRect(x - lw / 2 + 3, top - 12, lw, 14);
      c.fillStyle = base;
      c.fillRect(x - lw / 2, top - 12, lw, 13);
    }
  }
  // 真ん中の結び目。閉まった勢いで結ばれ、開くときにほどける
  const tie = k <= 1 ? outBack((k - HIT) / (1 - HIT), 2.6) : 1 - smooth((k - 1) / 0.12);
  if (tie > 0.01) bow(c, W / 2, 404, 124 * tie, { color: PAL.paperL, dark: PAL.paperX, angle: k <= 1 ? (1 - tie) * 0.5 : 0 });
  c.restore();
}

// ======== せーの! ========

const CALL = [
  { base: PAL.gold, dark: PAL.orange, deep: PAL.redD, burst: PAL.red, burstD: PAL.redD },
  { base: PAL.gold, dark: PAL.orange, deep: PAL.woodX, burst: PAL.purple, burstD: PAL.purpleD },
  { base: PAL.zureL, dark: PAL.zure, deep: PAL.zureX, burst: PAL.zureD, burstD: PAL.zureX },
  { base: PAL.michiL, dark: PAL.michi, deep: PAL.michiX, burst: PAL.michiD, burstD: PAL.michiX },
] as const;

/** ぎざぎざの爆発形 */
function burst(c: Ctx, n: number, r0: number, r1: number, rot: number, seed: number): void {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU;
    const r = i % 2 ? r0 * (0.94 + hash(i, seed) * 0.12) : r1 * (0.82 + hash(i, seed) * 0.3);
    c.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.92);
  }
  c.closePath();
}

/**
 * せーの! の合図。n は 3 2 1、0 で「ハイ!」。k はその数字の中での進み 0〜1。
 * 真ん中にどんと出たあと、すぐ上へ退いて小さくなる(数えている間も、自分たちの足元が見えるように)
 */
export function callout(c: Ctx, n: number, k: number): void {
  if (!(k >= 0 && k < 1)) return;
  const go = n <= 0;
  const q = CALL[Math.max(0, Math.min(3, Math.round(n)))];
  const cx = 480;
  const inn = clamp01(k / (go ? 0.15 : 0.13));
  const lift = go ? smooth((k - 0.42) / 0.2) : smooth((k - 0.26) / 0.18);
  const gone = go ? smooth((k - 0.8) / 0.18) : smooth((k - 0.88) / 0.12);
  const cy = lerp(go ? 238 : 226, 98, lift);
  c.save();
  // 画面の縁から飛び出す紙の三角(集中線)
  const spikes = outBack(k / 0.16, 2.4) * (1 - smooth((k - 0.34) / 0.36));
  if (spikes > 0.01) {
    const N = go ? 30 : 24;
    for (let i = 0; i < N; i++) {
      const a = ((i + hash(i, n) * 0.6) / N) * TAU;
      const len = (go ? 330 : 215 + (3 - n) * 30) * (0.62 + hash(i, n + 7) * 0.6) * spikes;
      const wd = (go ? 0.085 : 0.062) * (0.6 + hash(i, n + 3) * 0.8);
      // 横長の画面に合わせた楕円の外側から、中心へ向けて
      c.beginPath();
      c.moveTo(cx + Math.cos(a - wd) * 647, 270 + Math.sin(a - wd) * 475);
      c.lineTo(cx + Math.cos(a) * (660 - len) * 0.98, 270 + Math.sin(a) * (660 - len) * 0.72);
      c.lineTo(cx + Math.cos(a + wd) * 647, 270 + Math.sin(a + wd) * 475);
      c.closePath();
      c.fillStyle = i % 3 === 0 ? q.dark : i % 3 === 1 ? q.base : PAL.paperL;
      c.fill();
    }
  }
  if (go) {
    // 紙吹雪の輪。中心から外へ飛び散って落ちる
    const fly = easeOut(k / 0.7);
    const small = 1 - smooth((k - 0.62) / 0.34);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU + hash(i, 5);
      const r = 90 + (190 + hash(i, 1) * 290) * fly;
      const s = (8 + hash(i, 2) * 11) * small;
      const t = a + k * (6 + hash(i, 3) * 9);
      c.save();
      c.translate(cx + Math.cos(a) * r * 1.15, 250 + Math.sin(a) * r * 0.8 + k * k * 150);
      c.rotate(t);
      c.scale(1, Math.cos(t * 2.3) * 0.8 + 0.2);
      c.fillStyle = i % 5 === 0 ? PAL.michi : i % 5 === 1 ? PAL.zure : i % 5 === 2 ? PAL.gold : i % 5 === 3 ? PAL.paperL : PAL.pink;
      if (i % 3) c.fillRect(-s, -s * 0.55, s * 2, s * 1.1);
      else {
        c.beginPath();
        c.arc(0, 0, s * 0.8, 0, TAU);
        c.fill();
      }
      c.restore();
    }
  }
  const s = lerp(go ? 2.1 : 2.5, 1, outBack(inn, 1.4)) * lerp(1, 0.52, lift) * (1 - gone);
  if (s <= 0.01) {
    c.restore();
    return;
  }
  const thump = 1 + Math.sin(clamp01((k - 0.13) / 0.16) * Math.PI) * 0.06;
  c.translate(cx, cy);
  c.rotate((go ? 0 : (n % 2 ? -1 : 1) * 0.09) * (1 - inn) * 4);
  c.scale(s * thump, s * (2 - thump));
  // 数字の後ろの爆発形。数字より一瞬遅れて開く
  const bs = outBack((k - 0.03) / 0.12, 2) / Math.max(0.6, lerp(go ? 2.1 : 2.5, 1, outBack(inn, 1.4)));
  const R = go ? 238 : 168;
  if (bs > 0.02) {
    c.save();
    c.scale(bs, bs);
    c.translate(8, 11);
    burst(c, 15, R * 0.74, R * 1.05, n, n + 1);
    c.fillStyle = PAL.shadow;
    c.fill();
    c.translate(-8, -11);
    burst(c, 15, R * 0.74, R * 1.05, n, n + 1);
    c.fillStyle = PAL.paperL;
    c.fill();
    // 「ハイ!」は左が朱、右が青緑。2人の色が合わさる
    for (let half = 0; half < (go ? 2 : 1); half++) {
      c.save();
      if (half) {
        c.beginPath();
        c.moveTo(46, -300);
        c.lineTo(400, -300);
        c.lineTo(400, 300);
        c.lineTo(-46, 300);
        c.clip();
      }
      burst(c, 15, R * 0.66, R * 0.93, n, n + 1);
      c.fillStyle = half ? PAL.zure : q.burst;
      c.fill();
      burst(c, 15, R * 0.5, R * 0.7, n + 0.2, n + 5);
      c.fillStyle = half ? PAL.zureD : q.burstD;
      c.fill();
      c.restore();
    }
    c.restore();
  }
  // 打ち付ける瞬間だけ、白い影絵で見せる(半透明で出すと、重ねた縁が透けて濁る)
  const slam = inn < 0.42;
  const face: GlyphOpt = slam
    ? { color: PAL.paperL, stroke: PAL.paperL, strokeW: 9, edge: q.burst, edgeW: 5 }
    : { color: q.base, cut: q.dark, stroke: PAL.paperL, strokeW: 9, edge: PAL.ink, edgeW: 8, shadow: fade(PAL.ink, 0.55), shadowD: 9 };
  if (!go) {
    drawGlyph(c, String(n), 0, -6, 262, { ...face, rot: -0.05 });
    // 何の合図かを示す札
    c.rotate(-0.04);
    c.translate(0, 134);
    c.scale(clamp01(bs), clamp01(bs));
    notch(c, -96 + 4, -26 + 6, 192, 52, 10);
    c.fillStyle = PAL.shadow;
    c.fill();
    notch(c, -96, -26, 192, 52, 10);
    c.fillStyle = PAL.paper;
    c.fill();
    c.strokeStyle = q.burst;
    c.lineWidth = 2.4;
    notch(c, -90, -20, 180, 40, 9);
    c.stroke();
    drawGlyph(c, 'せ', -57, 1, 40, { color: PAL.ink });
    drawGlyph(c, 'ー', -16, 1, 40, { color: PAL.ink });
    drawGlyph(c, 'の', 25, 1, 40, { color: PAL.ink });
    drawGlyph(c, '!', 57, 1, 40, { color: PAL.ink });
  } else {
    const put = (i: number, layer: GlyphLayer): void => {
      const wait = i * 0.045;
      const pop = outBack((k - wait) / 0.17, 3);
      if (pop <= 0.02) return;
      const hop = Math.abs(Math.sin(clamp01((k - 0.18 - wait) / 0.26) * Math.PI)) * 24;
      drawGlyph(c, 'ハイ!'[i], i === 0 ? -138 : i === 1 ? 72 : 212, (i === 0 ? 6 : i === 1 ? -6 : 0) - hop, 232 * pop, { ...face, rot: (i === 0 ? -0.1 : i === 1 ? 0.05 : 0.12) + (1 - pop) * 0.5 }, layer);
    };
    if (!slam) for (let i = 0; i < 3; i++) put(i, 'shadow');
    for (let i = 0; i < 3; i++) put(i, 'edge');
    for (let i = 0; i < 3; i++) {
      put(i, 'stroke');
      put(i, 'fill');
    }
  }
  c.restore();
}

// ======== 題名 ========

/**
 * 題名「ミチヅレ」。x,y は中心、w は横幅(高さは約 0.42 倍)。t を渡すと字がゆっくり弾む。
 * tag は下の札に書く一言。朱の「ミチ」と青緑の「ヅレ」を、赤い糸の結び目がつなぐ。
 */
export function logo(c: Ctx, x: number, y: number, w: number, o: { t?: number; tag?: string } = {}): void {
  const k = w / 700;
  const t = o.t;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  const L = [
    { ch: 'ミ', x: -262, y: 10, s: 186, r: -0.09, f: MICHI_FACE },
    { ch: 'チ', x: -88, y: -6, s: 196, r: 0.045, f: MICHI_FACE },
    { ch: 'ヅ', x: 98, y: 4, s: 204, r: -0.035, f: ZURE_FACE },
    { ch: 'レ', x: 276, y: 10, s: 190, r: 0.085, f: ZURE_FACE },
  ];
  // ヅレの2字は、いつも半拍遅れて弾む
  const hop = (i: number): number => (t === undefined ? 0 : Math.max(0, Math.sin(t * 2.6 - i * 0.32 - (i > 1 ? 0.5 : 0))) ** 3 * -7);
  // 赤い糸。字の後ろを左右に走り、端はくるりと遊ぶ
  const wave = (px: number): number => 92 + Math.sin(px * 0.0155 + 0.6) * 14 + (t === undefined ? 0 : Math.sin(px * 0.013 + t * 1.8) * 3);
  const thread = (): void => {
    c.beginPath();
    c.moveTo(-398, wave(-330) - 6);
    c.bezierCurveTo(-424, wave(-330) - 40, -384, wave(-330) - 52, -376, wave(-330) - 20);
    c.quadraticCurveTo(-370, wave(-330) + 6, -330, wave(-330));
    for (let px = -312; px <= 330; px += 16) c.lineTo(px, wave(px));
    c.bezierCurveTo(366, wave(330) + 8, 392, wave(330) + 2, 390, wave(330) - 20);
    c.bezierCurveTo(388, wave(330) - 40, 360, wave(330) - 34, 372, wave(330) - 14);
    c.quadraticCurveTo(382, wave(330) + 6, 410, wave(330) - 8);
  };
  c.lineCap = c.lineJoin = 'round';
  c.save();
  c.translate(5, 8);
  thread();
  c.strokeStyle = PAL.shadow;
  c.lineWidth = 17;
  c.stroke();
  c.restore();
  for (const [col, lw] of [[PAL.ink, 18], [PAL.paperL, 11.5], [PAL.red, 6.5]] as const) {
    thread();
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.stroke();
  }
  const put = (i: number, layer: GlyphLayer): void => drawGlyph(c, L[i].ch, L[i].x, L[i].y + hop(i), L[i].s, { ...L[i].f, rot: L[i].r, sy: 1.2 }, layer);
  // 影と墨の縁は4字まとめて1枚に。紙の縁と色は1字ずつ重ね、切り紙を並べたように見せる
  for (let i = 0; i < 4; i++) put(i, 'shadow');
  for (let i = 0; i < 4; i++) put(i, 'edge');
  for (const i of [1, 0, 3, 2]) {
    put(i, 'stroke');
    put(i, 'fill');
  }
  // 中央の結び目
  const by = wave(4) - 2;
  const nod = t === undefined ? 0 : Math.sin(t * 1.8) * 0.05;
  bow(c, 4, by, 150, { color: PAL.ink, dark: PAL.ink, angle: nod });
  bow(c, 4, by, 142, { color: PAL.red, dark: PAL.paperL, angle: nod });
  if (o.tag) {
    const tw = Math.max(260, textWidth(c, o.tag, { size: 25, font: 'body', weight: 800 }) + 56);
    c.translate(4, 178);
    c.rotate(-0.012);
    notch(c, -tw / 2 + 4, -21 + 6, tw, 42, 9);
    c.fillStyle = PAL.shadow;
    c.fill();
    notch(c, -tw / 2, -21, tw, 42, 9);
    c.fillStyle = PAL.ink;
    c.fill();
    c.strokeStyle = PAL.gold;
    c.lineWidth = 1.6;
    notch(c, -tw / 2 + 4.5, -16.5, tw - 9, 33, 8);
    c.stroke();
    text(c, o.tag, 0, 0, { size: 25, align: 'center', base: 'middle', weight: 800, color: PAL.goldL });
  }
  c.restore();
}
const MICHI_FACE: GlyphOpt = { color: PAL.michi, cut: PAL.michiD, stroke: PAL.paperL, strokeW: 8, edge: PAL.ink, edgeW: 7, shadow: 'rgba(28,12,40,0.5)', shadowD: 8 };
const ZURE_FACE: GlyphOpt = { ...MICHI_FACE, color: PAL.zure, cut: PAL.zureD };

// ======== 選ぶ札・はんこ ========

/**
 * 選べる木札。sel は選ばれ具合 0〜1(途中の値で動きがつながる)。x,y は左上。
 * off は「まだ選べない」。くすんだ板に錠前が付く。開け方を note に書くと、そこだけは明るく読める
 */
export function plate(c: Ctx, s: string, x: number, y: number, w: number, h: number, o: { sel?: number; t?: number; off?: boolean; size?: number; note?: string } = {}): void {
  const on = clamp01(o.sel ?? 0);
  const k = o.off ? 0 : on;
  const size = o.size ?? h * 0.46;
  const bob = k > 0 && o.t !== undefined ? Math.sin(o.t * 5) * 0.8 * k : 0;
  const cut = Math.min(9, h * 0.22);
  const shape = (dx: number, dy: number, g: number): void => {
    c.beginPath();
    c.moveTo(-w / 2 + cut + dx, -h / 2 - g + dy);
    c.lineTo(w / 2 - cut + dx, -h / 2 - g + dy);
    c.lineTo(w / 2 + g + dx, -h / 2 + cut + dy);
    c.lineTo(w / 2 + g + dx, h / 2 - cut + dy);
    c.lineTo(w / 2 - cut + dx, h / 2 + g + dy);
    c.lineTo(-w / 2 + cut + dx, h / 2 + g + dy);
    c.lineTo(-w / 2 - g + dx, h / 2 - cut + dy);
    c.lineTo(-w / 2 - g + dx, -h / 2 + cut + dy);
    c.closePath();
  };
  c.save();
  c.translate(x + w / 2, y + h / 2 + bob);
  c.scale(1 + 0.05 * k, 1 + 0.05 * k);
  const base = o.off ? mix(PAL.woodD, PAL.inkL, 0.6) : mix(PAL.woodL, PAL.red, k);
  const deep = o.off ? mix(PAL.woodX, PAL.ink, 0.6) : mix(PAL.woodD, PAL.michiX, k);
  shape(3 + k * 2, 6 + k * 3, 0);
  c.fillStyle = PAL.shadow;
  c.fill();
  if (on > 0) {
    shape(0, 1.5, 3.2 * on);
    c.fillStyle = PAL.goldL;
    c.fill();
  }
  shape(0, 3.4, 0);
  c.fillStyle = deep;
  c.fill();
  shape(0, 0, 0);
  c.fillStyle = base;
  c.fill();
  c.save();
  c.clip();
  if (k < 1) {
    c.globalAlpha *= 1 - k;
    grain(c, -w / 2, -h / 2, w, h, fade(o.off ? PAL.ink : PAL.wood, o.off ? 0.22 : 0.5), fade(PAL.strawL, o.off ? 0.08 : 0.4), Math.round(w + y));
    c.globalAlpha /= 1 - k || 1;
  }
  c.fillStyle = fade(PAL.white, o.off ? 0.12 : 0.3);
  c.fillRect(-w / 2, -h / 2, w, 2.4);
  if (k > 0) {
    // 漆の照り
    c.fillStyle = fade(PAL.redL, 0.5 * k);
    c.beginPath();
    c.moveTo(-w / 2, -h / 2);
    c.lineTo(w * 0.3, -h / 2);
    c.lineTo(w * 0.12, h * 0.02);
    c.lineTo(-w / 2, h * 0.1);
    c.fill();
  }
  c.restore();
  // 紐を通す穴。選べない札は、左の穴に錠前がぶら下がる
  for (const sx of [-1, 1]) {
    c.fillStyle = deep;
    c.beginPath();
    c.arc(sx * (w / 2 - h * 0.27), 0, h * 0.075, 0, TAU);
    c.fill();
  }
  if (o.off) {
    c.save();
    c.translate(-w / 2 + h * 0.42, 0);
    c.scale(h / 40, h / 40);
    c.strokeStyle = PAL.paperX;
    c.lineWidth = 2.8;
    c.beginPath();
    c.arc(0, -4, 5, Math.PI, 0);
    c.moveTo(-5, -4);
    c.lineTo(-5, 1);
    c.moveTo(5, -4);
    c.lineTo(5, 1);
    c.stroke();
    roundRect(c, -8, 0, 16, 12.5, 2.6);
    c.fillStyle = PAL.goldD;
    c.fill();
    roundRect(c, -8, 0, 16, 10.4, 2.6);
    c.fillStyle = PAL.gold;
    c.fill();
    c.fillStyle = PAL.woodX;
    c.beginPath();
    c.arc(0, 4.2, 1.9, 0, TAU);
    c.fill();
    c.fillRect(-0.9, 4.6, 1.8, 3.8);
    c.restore();
  }
  text(c, s, 0, o.note ? -h * 0.13 : 0, {
    size: o.note ? size * 0.88 : size, font: 'head', align: 'center', base: 'middle', max: w - h * 0.95,
    color: o.off ? mix(PAL.paperX, PAL.inkL, 0.28) : k > 0.5 ? PAL.paperL : PAL.woodX,
    shadow: o.off ? fade(PAL.ink, 0.5) : k > 0.5 ? PAL.michiX : fade(PAL.strawL, 0.75), shadowD: k > 0.5 || o.off ? size * 0.07 : size * 0.045,
  });
  if (o.note) text(c, o.note, 0, h * 0.27, { size: size * 0.5, align: 'center', base: 'middle', weight: 800, max: w - h * (o.off ? 1.5 : 1), color: k > 0.5 || o.off ? PAL.goldL : PAL.woodD });
  c.restore();
}

/** 朱肉のはんこ。k は押す動きの進み 0〜1(上から降ってきて、どんと押される)。3字以上は縦2列に組む */
export function stamp(c: Ctx, s: string, x: number, y: number, size: number, o: { color?: string; angle?: number; k?: number } = {}): void {
  const k = o.k ?? 1;
  if (k <= 0) return;
  const color = o.color ?? PAL.red;
  const land = 0.45;
  const up = k < land ? 1 - k / land : 0;
  const press = k >= land ? Math.exp(-(k - land) * 14) * Math.cos((k - land) * 38) * 0.12 : 0;
  c.save();
  c.translate(x, y);
  c.rotate((o.angle ?? -0.2) - up * 0.4);
  c.scale(1 + up * up * 1.8 + press, 1 + up * up * 1.8 - press);
  c.globalAlpha *= (1 - up) ** 2 * 0.92;
  c.strokeStyle = c.fillStyle = color;
  const cs = [...s];
  const r = size / 2;
  c.lineWidth = size * 0.075;
  roundRect(c, -r, -r, size, size, size * 0.2);
  c.stroke();
  c.lineWidth = size * 0.022;
  roundRect(c, -r + size * 0.085, -r + size * 0.085, size * 0.83, size * 0.83, size * 0.13);
  c.stroke();
  const put = (ch: string, px: number, py: number, fs: number): number => text(c, ch, px, py, { size: fs, font: 'head', color, align: 'center', base: 'middle' });
  if (cs.length === 1) put(cs[0], 0, 0, size * 0.62);
  else if (cs.length === 2) {
    put(cs[0], 0, -size * 0.185, size * 0.4);
    put(cs[1], 0, size * 0.185, size * 0.4);
  } else {
    // 右の列から左の列へ
    const col = Math.ceil(cs.length / 2);
    const fs = Math.min(size * 0.37, (size * 0.76) / col);
    cs.forEach((ch, i) => {
      const n = i < col ? col : cs.length - col;
      put(ch, i < col ? size * 0.19 : -size * 0.19, ((i % col) - (n - 1) / 2) * fs * 1.02, fs);
    });
  }
  c.restore();
}

/** 吊り下げの縄。(x,y0) から (x,y1) まで。看板の上に2本描くと、木の枠が吊り看板になる */
export function cord(c: Ctx, x: number, y0: number, y1: number, w = 6): void {
  c.save();
  c.fillStyle = PAL.strawD;
  c.fillRect(x - w / 2, y0, w, y1 - y0);
  c.fillStyle = PAL.straw;
  c.beginPath();
  // 撚り目。斜めの帯を並べる
  for (let y = y0; y < y1; y += w * 0.95) {
    const e = Math.min(y1, y + w * 0.66);
    c.moveTo(x - w / 2, Math.min(y1, y + w * 0.5));
    c.lineTo(x + w / 2, y);
    c.lineTo(x + w / 2, e);
    c.lineTo(x - w / 2, Math.min(y1, y + w * 1.16));
  }
  c.fill();
  c.fillStyle = fade(PAL.white, 0.25);
  c.fillRect(x - w / 2, y0, w * 0.25, y1 - y0);
  c.restore();
}
