// 速い線で毎フレーム送る1包み。欠けても次の包みで取り返せるよう、受領が確認できていない入力を毎回全部入れる。
// 中身はビット単位で詰める(ふつう 20〜30 バイト)。

export interface Packet {
  /** 世代の印(16bit)。違う世代の包みは読まずに捨てる */
  tag: number;
  /** 送った時刻(ミリ秒の下16bit) */
  time: number;
  /** 相手から最後に届いた time に、手元で待たせた時間を足したもの。まだ無ければ -1 */
  echo: number;
  /** 自分が相手より何フレーム進んで見えるか(1/8刻み) */
  adv: number;
  /** 今の盤面番号 */
  frame: number;
  /** 次に欲しい、相手の入力番号(= その手前までは受け取った) */
  ack: number;
  /** 照合値をとった盤面番号。まだ無ければ -1 */
  hashFrame: number;
  hash: number;
  /** words[0] の入力番号 */
  first: number;
  words: number[];
}

/** 1包みに入れられる入力の数 */
export const MAX_WORDS = 63;

const buf = new Uint8Array(640);
let pos = 0; // ビット単位の位置
let src: Uint8Array = buf;

function put(v: number, n: number): void {
  for (let left = n; left > 0; ) {
    const off = pos & 7;
    const take = Math.min(8 - off, left);
    if (off === 0) buf[pos >> 3] = 0;
    // v の下位から take ビットずつ
    buf[pos >> 3] |= ((v >>> (n - left)) & ((1 << take) - 1)) << off;
    pos += take;
    left -= take;
  }
}
function get(n: number): number {
  let v = 0;
  for (let left = n; left > 0; ) {
    const off = pos & 7;
    const take = Math.min(8 - off, left);
    v |= (((src[pos >> 3] ?? 0) >>> off) & ((1 << take) - 1)) << (n - left);
    pos += take;
    left -= take;
  }
  return v >>> 0;
}
/** 小さい数ほど短い、0以上の整数 */
function putVar(v: number): void {
  while (v > 127) {
    put((v & 127) | 128, 8);
    v = Math.floor(v / 128);
  }
  put(v, 8);
}
function getVar(): number {
  let v = 0;
  let m = 1;
  for (let i = 0; i < 6; i++) {
    const b = get(8);
    v += (b & 127) * m;
    if (b < 128) return v;
    m *= 128;
  }
  return v;
}
/** 0に近いほど短い、負もある整数 */
const putSigned = (v: number): void => putVar(v < 0 ? -v * 2 - 1 : v * 2);
function getSigned(): number {
  const v = getVar();
  return v & 1 ? -(v + 1) / 2 : v / 2;
}

/** 入力の中身のまとまり: ボタンとエモート / 狙いの角度 / 残り */
const PARTS: readonly (readonly [number, number])[] = [
  [0, 12],
  [12, 10],
  [22, 10],
];
function putWord(w: number, prev: number): void {
  if (w === prev) {
    put(0, 1);
    return;
  }
  put(1, 1);
  for (const [at, n] of PARTS) {
    const a = (w >>> at) & ((1 << n) - 1);
    if (a === ((prev >>> at) & ((1 << n) - 1))) put(0, 1);
    else {
      put(1, 1);
      put(a, n);
    }
  }
}
function getWord(prev: number): number {
  if (!get(1)) return prev;
  let w = 0;
  for (const [at, n] of PARTS) w |= (get(1) ? get(n) : (prev >>> at) & ((1 << n) - 1)) << at;
  return w | 0;
}

export function encodePacket(p: Packet): Uint8Array {
  pos = 0;
  const n = Math.min(p.words.length, MAX_WORDS);
  put(p.tag, 16);
  put(p.time, 16);
  put(p.echo >= 0 ? 1 : 0, 1);
  put(p.hashFrame >= 0 ? 1 : 0, 1);
  put(n, 6);
  if (p.echo >= 0) put(p.echo, 16);
  putSigned(Math.round(p.adv * 8));
  putVar(p.frame);
  putSigned(p.ack - p.frame);
  putSigned(p.first - p.frame);
  if (p.hashFrame >= 0) {
    putVar(p.frame - p.hashFrame);
    put(p.hash, 32);
  }
  let prev = 0;
  for (let i = 0; i < n; i++) {
    putWord(p.words[i], prev);
    prev = p.words[i];
  }
  return buf.slice(0, (pos + 7) >> 3);
}

/** 壊れていたら null */
export function decodePacket(d: Uint8Array): Packet | null {
  src = d;
  pos = 0;
  const tag = get(16);
  const time = get(16);
  const hasEcho = get(1);
  const hasHash = get(1);
  const n = get(6);
  const echo = hasEcho ? get(16) : -1;
  const adv = getSigned() / 8;
  const frame = getVar();
  const ack = frame + getSigned();
  const first = frame + getSigned();
  const hashFrame = hasHash ? frame - getVar() : -1;
  const hash = hasHash ? get(32) : 0;
  const words: number[] = [];
  let prev = 0;
  for (let i = 0; i < n; i++) words.push((prev = getWord(prev)));
  return pos > d.length * 8 ? null : { tag, time, echo, adv, frame, ack, hashFrame, hash, first, words };
}
