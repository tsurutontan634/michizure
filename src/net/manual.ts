// サーバーを一切使わない待ち合わせ。招待コードと返事コードを、通話アプリのチャットで1往復だけ貼り合う。
//
// WebRTC の説明(SDP)は長いが、相手ごとに違うのは「ICE の名前と合言葉・証明書の指紋・経路の候補」だけ。
// そこだけを詰めて、130文字前後の英数字にする。記号を使わないのは、チャットの装飾で消えないようにするためと、
// ダブルクリックで全体を選べるようにするため。
export interface ManualCode {
  kind: 'invite' | 'reply';
  /** 返事のとき: どの招待への返事か(markOf の値) */
  re: number;
  sdp: string;
  /** sdp に入っている候補だけを取り出したもの */
  candidates: RTCIceCandidateInit[];
}

const TROUBLE = {
  broken: 'コードを読めません。全部コピーできているか確かめてください',
  version: 'コードの形式が違います。両方ともページを再読み込みしてください',
  invite: 'これは招待コードです。相方から返ってきた「返事のコード」を貼ってください',
  reply: 'これは返事のコードです。招待した側の画面に貼ってください',
  other: '前の招待コードへの返事のようです。いま出ている招待コードを送り直してください',
  late: 'この招待は終わっています。もう一度、招待コードを作り直してください',
};
/** message はそのまま画面に出せる */
export class CodeError extends Error {
  readonly why: keyof typeof TROUBLE;
  constructor(why: keyof typeof TROUBLE) {
    super(TROUBLE[why]);
    this.why = why;
  }
}

const VERSION = 1;
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** ICE の名前と合言葉に使ってよい文字(ちょうど64種) */
const ICE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const TYPES = ['host', 'srflx', 'relay'] as const;
/** 種類ごとに載せる候補の上限。仮想の回線がたくさんあるPCでも、文字列が長くなりすぎないように */
const LIMIT = { host: 3, srflx: 3, relay: 2 };

interface Address {
  /** 0=IPv4, 1=IPv6, 2=隠された名前(xxxxxxxx-….local) */
  kind: number;
  bytes: number[];
}

function parseAddress(s: string): Address | null {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) return { kind: 0, bytes: s.split('.').map(Number) };
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.local$/i.test(s)) return { kind: 2, bytes: hexBytes(s.slice(0, 36).replace(/-/g, '')) };
  if (!/^[0-9a-f:]+$/i.test(s)) return null;
  // IPv6。:: は「足りない分は0」
  const [head, tail] = s.split('::').map((h) => (h ? h.split(':') : []));
  const all = tail ? [...head, ...new Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return all.length === 8 ? { kind: 1, bytes: hexBytes(all.map((h) => h.padStart(4, '0')).join('')) } : null;
}
function showAddress(kind: number, b: number[]): string {
  if (kind === 0) return b.join('.');
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('');
  if (kind === 1) return h.replace(/(.{4})(?!$)/g, '$1:');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
}
const hexBytes = (h: string): number[] => (h.match(/../g) ?? []).map((x) => parseInt(x, 16));

/** 写し間違いや途中で切れたのを見つける印 */
function checksum(b: readonly number[]): number[] {
  let h = 0x811c9dc5;
  for (const x of b) h = Math.imul(h ^ x, 0x01000193);
  return [(h >>> 8) & 255, (h >>> 20) & 255];
}

function pick(sdp: string, re: RegExp): string {
  const m = re.exec(sdp);
  if (!m) throw new CodeError('broken');
  return m[1];
}
const ufragOf = (sdp: string): string => pick(sdp, /^a=ice-ufrag:(\S+)/m);
const pwdOf = (sdp: string): string => pick(sdp, /^a=ice-pwd:(\S+)/m);
/** 招待を見分ける印(16bit) */
export function markOf(sdp: string): number {
  const [a, b] = checksum(Array.from(ufragOf(sdp) + pwdOf(sdp), (c) => c.charCodeAt(0)));
  return a * 256 + b;
}

/** re は、返事のときだけ。元の招待の markOf */
export function packCode(kind: ManualCode['kind'], sdp: string, re = 0): string {
  const ufrag = ufragOf(sdp);
  const pwd = pwdOf(sdp);
  const out = [(VERSION << 4) | (kind === 'reply' ? 1 : 0), re >> 8, re & 255, ufrag.length, pwd.length];
  let bits = 0;
  let n = 0;
  for (const c of ufrag + pwd) {
    bits = (bits << 6) | ICE_CHARS.indexOf(c);
    n += 6;
    if (n >= 8) out.push((bits >> (n -= 8)) & 255);
  }
  if (n > 0) out.push((bits << (8 - n)) & 255);
  out.push(...hexBytes(pick(sdp, /^a=fingerprint:sha-256 (\S+)/im).replace(/:/g, '')));

  const count = { host: 0, srflx: 0, relay: 0 };
  const list: number[][] = [];
  for (const m of sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx|relay)/gim)) {
    const type = m[3].toLowerCase() as (typeof TYPES)[number];
    const a = parseAddress(m[1]);
    if (!a || count[type]++ >= LIMIT[type]) continue;
    list.push([(TYPES.indexOf(type) << 2) | a.kind, Number(m[2]) >> 8, Number(m[2]) & 255, ...a.bytes]);
  }
  out.push(list.length, ...list.flat());
  out.push(...checksum(out));

  let v = 0n;
  for (const b of out) v = (v << 8n) | BigInt(b);
  let s = '';
  for (; v > 0n; v /= 62n) s = DIGITS[Number(v % 62n)] + s;
  return (kind === 'invite' ? 'mzi' : 'mzr') + s;
}

/** 貼られた文字列からコードを読む。前後に余計な文章や改行が混じっていてもよい。だめなら CodeError を投げる */
export function readCode(pasted: string, want: ManualCode['kind']): ManualCode {
  let error: unknown = new CodeError('broken');
  // まずそのまま、だめなら途中の改行や空白で切れているとみて詰めてから読む
  for (const text of [pasted, pasted.replace(/\s+/g, '')]) {
    for (const m of text.matchAll(/mz[ir]([0-9A-Za-z]{60,})/g)) {
      try {
        const c = decode(m[1]);
        if (c.kind === want) return c;
        error = new CodeError(c.kind);
      } catch (e) {
        error = e;
      }
    }
  }
  throw error;
}

function decode(s: string): ManualCode {
  let v = 0n;
  for (const c of s) v = v * 62n + BigInt(DIGITS.indexOf(c));
  const b: number[] = [];
  for (; v > 0n; v >>= 8n) b.push(Number(v & 255n));
  b.reverse();
  const sum = checksum(b.slice(0, -2));
  if (b.length < 50 || sum[0] !== b[b.length - 2] || sum[1] !== b[b.length - 1]) throw new CodeError('broken');
  if (b[0] >> 4 !== VERSION) throw new CodeError('version');
  const kind = b[0] & 1 ? 'reply' : 'invite';

  let at = 5;
  let bits = 0;
  let n = 0;
  let ice = '';
  while (ice.length < b[3] + b[4]) {
    if (n < 6) {
      bits = (bits << 8) | b[at++];
      n += 8;
    }
    ice += ICE_CHARS[(bits >> (n -= 6)) & 63];
  }
  const finger = b.slice(at, (at += 32)).map((x) => x.toString(16).padStart(2, '0').toUpperCase());

  const lines: string[] = [];
  for (let i = b[at++]; i > 0; i--) {
    const type = b[at] >> 2;
    const kind = b[at] & 3;
    const port = (b[at + 1] << 8) | b[at + 2];
    const ip = showAddress(kind, b.slice(at + 3, (at += kind === 0 ? 7 : 19)));
    // 優先度は規格の式。同じ種類の中では先に書いた方を上にする
    const pri = [126, 100, 0][type] * 2 ** 24 + (65535 - lines.length) * 256 + 255;
    const from = type === 0 ? '' : ' raddr 0.0.0.0 rport 0';
    lines.push(`candidate:${lines.length + 1} 1 udp ${pri} ${ip} ${port} typ ${TYPES[type]}${from}`);
  }
  const sdp = [
    'v=0',
    'o=- 1 1 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    ...lines.map((l) => 'a=' + l),
    `a=ice-ufrag:${ice.slice(0, b[3])}`,
    `a=ice-pwd:${ice.slice(b[3])}`,
    'a=ice-options:trickle',
    `a=fingerprint:sha-256 ${finger.join(':')}`,
    `a=setup:${kind === 'invite' ? 'actpass' : 'active'}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
    '',
  ].join('\r\n');
  return { kind, re: b[1] * 256 + b[2], sdp, candidates: lines.map((candidate) => ({ candidate, sdpMid: '0', sdpMLineIndex: 0 })) };
}
