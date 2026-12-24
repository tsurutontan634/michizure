// 題名画面: 部屋をつくる・合言葉で入る・1台で2人・設定。盤面の外なので、2台で同じにする必要はない。
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { clamp, smooth } from '../core/dmath.ts';
import { audio } from '../audio/index.ts';
import { drawBackground, drawAir } from '../art/bg.ts';
import { drawHero } from '../art/hero.ts';
import { PAL, fade } from '../art/ink.ts';
import { FILLINGS, drawOnigiri } from '../art/musubi.ts';
import { THEMES } from '../art/theme.ts';
import { hint, keycap, logo, panel, text } from '../art/ui.ts';
import { randomCode } from '../net/room.ts';
import type { Room } from '../net/room.ts';
import type { Client } from './client.ts';
import { keyBar } from './coach.ts';
import { CLICK, labels, pairNames } from './labels.ts';
import type { KeyId } from './labels.ts';
import { Page, ask, copyText } from './front.ts';
import { ACTIONS, KEYS_ONE, keyName, keysFor } from './input.ts';
import type { Action } from './input.ts';

type C2D = CanvasRenderingContext2D;

/** 題名まわりの共通の背景。境内の景色と、縁でつながった2人 */
export function stage(v: View, o: { left?: number; right?: number; ghost?: boolean; rope?: boolean; cheer?: boolean; dim?: number } = {}): void {
  const c = v.c;
  const th = THEMES.keidai;
  const cam = { x: 400 + v.time * 6, y: 260, w: VIEW_W, h: VIEW_H, W: 12000, H: 800 };
  drawBackground(c, th, cam, v.time, v.px);
  drawAir(c, th, cam, v.time, v.px);
  if (o.dim) {
    c.fillStyle = fade(PAL.ink, o.dim);
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const lx = o.left ?? 168;
  const rx = o.right ?? 792;
  const gy = 470;
  // 足場(切り絵の丘)
  for (const [x, w] of [[lx, 210], [rx, 210]] as const) {
    c.fillStyle = 'rgba(28,12,40,0.28)';
    hill(c, x + 5, gy + 7, w);
    c.fillStyle = PAL.paperL;
    hill(c, x, gy - 3, w + 8);
    c.fillStyle = '#5f9b52';
    hill(c, x, gy, w);
    c.fillStyle = '#4b8144';
    hill(c, x + 12, gy + 26, w - 26);
  }
  if (o.rope !== false) {
    // 赤い縁。中央はたるみ、ときどきミチが引く
    const pull = Math.max(0, Math.sin(v.time * 0.9)) ** 6;
    const sag = 78 - pull * 58;
    for (const [col, lw] of [[PAL.ink, 11], [PAL.paperL, 7.5], [PAL.red, 4.5]] as const) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(lx + 34, gy - 56);
      c.bezierCurveTo(lx + 190, gy - 56 + sag, rx - 190, gy - 56 + sag, rx - 34, gy - 56);
      c.stroke();
    }
  }
  const pull = Math.max(0, Math.sin(v.time * 0.9)) ** 6;
  drawHero(c, { who: 0, x: lx, y: gy, face: 1, scale: 4.2, act: o.cheer ? 'cheer' : pull > 0.3 ? 'brace' : 'idle', t: v.time, vx: 0, vy: 0, mood: o.cheer ? 'happy' : 'normal', outfit: v.looks[0] });
  drawHero(c, { who: 1, x: rx - pull * 14, y: gy, face: -1, scale: 4.2, act: o.cheer ? 'cheer' : pull > 0.3 ? 'panic' : 'idle', t: v.time + 0.35, vx: 0, vy: 0, mood: o.cheer ? 'happy' : pull > 0.3 ? 'scared' : 'normal', outfit: v.looks[1], alpha: o.ghost ? 0.28 : 1 });
}
function hill(c: C2D, x: number, y: number, w: number): void {
  c.beginPath();
  c.moveTo(x - w / 2, VIEW_H + 20);
  c.bezierCurveTo(x - w / 2, y + 16, x - w / 2 + 26, y, x - w / 4, y);
  c.lineTo(x + w / 4, y);
  c.bezierCurveTo(x + w / 2 - 26, y, x + w / 2, y + 16, x + w / 2, VIEW_H + 20);
  c.closePath();
  c.fill();
}

/** 合言葉のおむすび4つ */
function pass(v: View, code: readonly number[], x: number, y: number, r: number, gap: number, next = -1): void {
  const c = v.c;
  for (let i = 0; i < 4; i++) {
    const X = x + (i - 1.5) * gap;
    const f = code[i];
    const hop = Math.max(0, Math.sin(v.time * 2.4 - i * 0.5)) ** 4 * -5;
    if (f === undefined) {
      drawOnigiri(c, X, y, r, 0, { ghost: true, t: v.time });
      if (i === next) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(X, y, r * 1.12, 0, Math.PI * 2);
        c.stroke();
      }
      continue;
    }
    drawOnigiri(c, X, y + hop, r, f, { t: v.time });
    text(c, FILLINGS[f].name, X, y + r + 20, { size: Math.min(20, r * 0.5), align: 'center', base: 'middle', color: PAL.ink, max: gap - 6 });
  }
}

/** 題名の絵(部屋をつくるなどの札は別) */
export function cover(v: View): void {
  stage(v);
  logo(v.c, VIEW_W / 2, 118, 560, { t: v.time, tag: '2人専用 道連れアクション' });
}

/** 題名で何もしないでいると、ひとりでに見本が始まるまでの秒 */
const IDLE = 45;

export class TitlePage extends Page {
  private cl: Client;
  /** 何もしていない秒 */
  private idle = 0;
  /** 招待リンクで開いたときの合言葉 */
  invite: number[] | null;
  constructor(cl: Client, invite: number[] | null) {
    super();
    this.cl = cl;
    this.invite = invite;
  }
  back(): void {}
  step(w: number): void {
    if (w) this.idle = 0;
    super.step(w);
  }
  pointer(kind: 'move' | 'down' | 'up', x: number, y: number): boolean {
    this.idle = 0;
    return super.pointer(kind, x, y);
  }
  swallow(w?: number): void {
    this.idle = 0;
    super.swallow(w);
  }
  paint(v: View): void {
    const cl = this.cl;
    cover(v);
    this.idle += v.dt;
    if (document.querySelector('.shade')) this.idle = 0; // 名前を入れている間
    if (this.idle > IDLE) {
      this.idle = 0;
      cl.reel(this, true);
    }
    type Row = [string, string, () => void][];
    const make: Row = [['make', '部屋をつくる', () => void cl.enter(randomCode())]];
    const code: Row = [['code', '合言葉で入る', () => cl.open(new CodePage(cl))]];
    // 招待リンクで開いた人には、入るボタンをいちばん上に大きく
    const rows: Row[] = this.invite ? [[['join', '相方の部屋に入る', () => void cl.enter(this.invite!)]], [...make, ...code]] : [make, code];
    rows.push(
      [['local', '1台で2人', () => cl.open(new LocalPage(cl))], ['solo', '1人でためす', () => cl.open(new SoloPage(cl))]],
      [['reel', '見本を見る', () => cl.reel(this)], ['set', '設定', () => cl.open(new SettingsPage(cl, this))]],
    );
    rows.forEach((row, j) => {
      const w = (300 - (row.length - 1) * 10) / row.length;
      row.forEach(([id, label, go], i) => this.button(v, id, label, VIEW_W / 2 - 150 + i * (w + 10), 304 + j * 51, w, 42, go, { size: row.length > 1 ? 18 : undefined }));
    });
    const nm = cl.saved.me.name;
    this.button(v, 'name', nm ? `名前: ${nm}` : '名前を決める', 24, VIEW_H - 46, 190, 32, () => void cl.askName(), { size: 15 });
  }
}

/** 合言葉を選ぶ */
export class CodePage extends Page {
  private cl: Client;
  private code: number[] = [];
  constructor(cl: Client) {
    super();
    this.cl = cl;
    this.sel = 'f0';
  }
  back(): void {
    if (this.code.length) this.code.pop();
    else this.cl.home();
  }
  paint(v: View): void {
    const c = v.c;
    stage(v, { dim: 0.25, rope: false, left: -300, right: 1300 });
    panel(c, 70, 28, 820, 484, { kind: 'paper', r: 22 });
    text(c, '相方から聞いた合言葉を選ぶ', VIEW_W / 2, 62, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    pass(v, this.code, VIEW_W / 2, 122, 34, 104, this.code.length);
    for (let i = 0; i < 16; i++) {
      const x = 104 + (i % 8) * 95;
      const y = 196 + Math.floor(i / 8) * 124;
      const id = 'f' + i;
      const on = this.on(id);
      panel(c, x, y, 87, 114, { kind: on > 0.5 ? 'wood' : 'paper', r: 10 });
      drawOnigiri(c, x + 43.5, y + 46 - on * 4, 31 + on * 3, i, { t: v.time });
      text(c, FILLINGS[i].name, x + 43.5, y + 97, { size: 14, align: 'center', base: 'middle', color: on > 0.5 ? PAL.paperL : PAL.ink, max: 80 });
      this.item({
        id, x, y, w: 87, h: 114,
        go: () => {
          this.code.push(i);
          if (this.code.length === 4) void this.cl.enter(this.code);
        },
      });
    }
    hint(c, [[labels.A, '選ぶ'], [labels.B, this.code.length ? '1つ消す' : '戻る']], 104, 478, { size: 20, color: PAL.ink });
    this.button(v, 'back', this.code.length ? '1つ消す' : '戻る', 730, 458, 128, 38, () => this.back(), { size: 17 });
  }
}

/** 部屋で相方を待つ */
export class RoomPage extends Page {
  private cl: Client;
  private room: Room;
  private copied = -9;
  private joined = -1;
  constructor(cl: Client, room: Room) {
    super();
    this.cl = cl;
    this.room = room;
    this.sel = 'copy';
  }
  back(): void {
    this.cl.home();
  }
  /** 相方が来たときの一拍。終わったら true */
  get met(): boolean {
    return this.joined >= 0 && this.t - this.joined > 1.1;
  }
  paint(v: View): void {
    const c = v.c;
    const r = this.room;
    const on = r.state === 'connected';
    if (on && this.joined < 0) {
      this.joined = this.t;
      audio.sfx('ui_join');
    }
    if (!on && this.joined >= 0 && this.t - this.joined > 0.2) this.joined = -1;
    const me = r.me;
    const nm: [string, string] = me === 0 ? [this.cl.saved.me.name || 'ミチ', r.partner?.name || 'ヅレ'] : [r.partner?.name || 'ミチ', this.cl.saved.me.name || 'ヅレ'];
    // 相方が来るまでは、自分がどちらの役かは決まっていないので、相方の側を影で出す
    stage(v, { ghost: !on, rope: on, cheer: on });
    panel(c, 210, 24, 540, 300, { kind: 'paper', r: 22 });
    text(c, '合言葉', VIEW_W / 2, 56, { size: 25, font: 'head', align: 'center', base: 'middle', color: PAL.michiD });
    pass(v, r.code ?? [], VIEW_W / 2, 134, 46, 122);
    const dots = '・'.repeat(1 + (Math.floor(this.t * 2) % 3));
    const bad = r.state === 'failed' || r.state === 'full';
    const msg = on ? '縁がつながりました' : r.message || (r.state === 'connecting' ? `相方を見つけた。つないでいます${dots}` : r.state === 'joining' ? `部屋を開けています${dots}` : `相方を待っています${dots}`);
    text(c, msg, VIEW_W / 2, 236, { size: 20, align: 'center', base: 'middle', color: bad ? PAL.michiD : PAL.ink, max: 500 });
    if (!on) {
      text(c, bad ? '' : 'リンクを送れば、相方は開くだけで入れます', VIEW_W / 2, 264, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.65) });
      const done = this.t - this.copied < 1.6;
      if (r.state === 'failed') this.button(v, 'copy', r.reason === 'build' ? '読み込み直す' : 'もう一度', VIEW_W / 2 - 150, 336, 300, 46, () => (r.reason === 'build' ? location.reload() : r.join(r.code!)));
      else
        this.button(v, 'copy', done ? 'コピーした!' : '招待リンクをコピー', VIEW_W / 2 - 150, 336, 300, 46, () => {
          void copyText(this.cl.inviteUrl(r.code!)).then((ok) => {
            if (ok) this.copied = this.t;
            else void ask({ title: 'このリンクを相方に送ってください', value: this.cl.inviteUrl(r.code!), max: 400, readonly: true, ok: '閉じる' });
          });
        });
      let y = 394;
      if (r.reason === 'signal' || r.reason === 'ice' || this.t > 25) {
        this.button(v, 'manual', 'つながらないとき', VIEW_W / 2 - 110, y, 220, 38, () => void manual(this.cl, r), { size: 17 });
        y += 48;
      }
      this.button(v, 'quit', 'やめる', VIEW_W / 2 - 110, y, 220, 38, () => this.back(), { size: 17 });
      keyBar(v, null, VIEW_H - 24, 1, true); // 待っている間に、操作を見ておける
    } else {
      const k = clamp((this.t - this.joined) / 0.18, 0, 1);
      c.save();
      c.translate(VIEW_W / 2, 392);
      c.scale(1 + (1 - k) * 0.9, 1 + (1 - k) * 0.9);
      text(c, 'つながった!', 0, 0, { size: 58, font: 'head', align: 'center', base: 'middle', color: PAL.gold, stroke: PAL.ink, strokeW: 8, alpha: k });
      c.restore();
      for (const i of [0, 1] as const) text(c, nm[i], i ? 792 : 168, 508, { size: 26, align: 'center', base: 'middle', color: PAL.paperL, stroke: i ? PAL.zureX : PAL.michiX, strokeW: 5 });
    }
  }
}

/** 待ち合わせの場が使えないときの奥の手: 文字のやりとりでつなぐ */
async function manual(cl: Client, r: Room): Promise<void> {
  const v = await ask({
    title: 'つながらないとき',
    hint: '電話やチャットで長い文字を送り合えば、直接つなげます。\n部屋をつくった人: 空のまま「進む」を押すと、相方に送る文字が出ます。\n相方: 届いた文字を貼りつけて「進む」。',
    value: '', max: 20000, multi: true, ok: '進む',
  });
  if (v === null) return;
  try {
    if (!v.trim()) {
      const code = await r.invite();
      await copyText(code);
      const back = await ask({ title: '1. この文字を相方に送る(コピー済み)  2. 相方の返事を下に貼る', hint: code, value: '', max: 20000, multi: true, ok: 'つなぐ' });
      if (back?.trim()) await r.finish(back);
    } else {
      const code = await r.reply(v);
      await copyText(code);
      await ask({ title: 'この文字を相方に返して、少し待ってください(コピー済み)', value: code, max: 20000, multi: true, readonly: true, ok: '閉じる' });
    }
  } catch (e) {
    cl.toast(e instanceof Error ? e.message : 'うまくいきませんでした');
  }
}

/** 1台で2人のキー説明 */
export class LocalPage extends Page {
  private cl: Client;
  constructor(cl: Client) {
    super();
    this.cl = cl;
    this.sel = 'go';
  }
  back(): void {
    this.cl.home();
  }
  paint(v: View): void {
    const c = v.c;
    stage(v, { dim: 0.2, rope: false, left: -300, right: 1300 });
    panel(c, 100, 50, 760, 440, { kind: 'paper', r: 22 });
    text(c, '1台で2人', VIEW_W / 2, 92, { size: 32, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    const rows: [string, KeyId[]][] = [['動く', ['UP', 'LEFT', 'DOWN', 'RIGHT']], ['ジャンプ', ['A']], ['つかむ・ふんばる', ['B']], ['縁の力', ['C']], ['せーの!', ['CALL']], ['ひとこと', ['E1', 'E2', 'E3', 'E4']]];
    const name = pairNames();
    for (const i of [0, 1] as const) {
      const x = i ? 660 : 300;
      drawHero(c, { who: i, x: i ? 806 : 156, y: 200, face: i ? -1 : 1, scale: 2.2, act: 'idle', t: v.time, vx: 0, vy: 0, outfit: v.looks[i] });
      rows.forEach(([, ks], k) => {
        const caps = ks.map((q) => name[i][q]);
        if (i === 0 && ks[0] === 'B') caps.push(CLICK.R); // マウスは、ミチの人の物
        if (i === 0 && ks[0] === 'C') caps.push(CLICK.L);
        caps.forEach((q, n) => keycap(c, q, x + (n - (caps.length - 1) / 2) * 36, 154 + k * 41, { align: 'center', size: 29 }));
      });
    }
    rows.forEach(([n], k) => text(c, n, VIEW_W / 2, 154 + k * 41, { size: 18, align: 'center', base: 'middle', color: PAL.ink }));
    text(c, 'マウスはミチが使えます。ゲームパッドは、1つ目がヅレ、2つならそれぞれ', VIEW_W / 2, 400, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.65) });
    this.button(v, 'go', 'はじめる', VIEW_W / 2 - 200, 422, 190, 44, () => this.cl.startLocal());
    this.button(v, 'back', '戻る', VIEW_W / 2 + 10, 422, 190, 44, () => this.back());
  }
}

/** 1人でためす: 何ができて、何ができないかを先に言う */
export class SoloPage extends Page {
  private cl: Client;
  constructor(cl: Client) {
    super();
    this.cl = cl;
    this.sel = 'go';
  }
  back(): void {
    this.cl.home();
  }
  paint(v: View): void {
    const c = v.c;
    stage(v, { dim: 0.2, rope: false, left: -300, right: 1300 });
    panel(c, 170, 74, 620, 392, { kind: 'paper', r: 22 });
    text(c, '1人でためす', VIEW_W / 2, 118, { size: 32, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    drawHero(c, { who: 0, x: 260, y: 262, face: 1, scale: 2.6, act: 'idle', t: v.time, vx: 0, vy: 0, outfit: v.looks[0] });
    drawHero(c, { who: 1, x: 700, y: 262, face: -1, scale: 2.6, act: 'idle', t: v.time + 0.4, vx: 0, vy: 0, outfit: v.looks[1] });
    text(c, 'あなた', 260, 288, { size: 16, align: 'center', base: 'middle', color: PAL.michiD });
    text(c, '機械の相方', 700, 288, { size: 16, align: 'center', base: 'middle', color: PAL.zureD });
    ['縁日の屋台を、機械の相方と', '1人で遊べます。'].forEach((s, i) => text(c, s, VIEW_W / 2, 186 + i * 32, { size: 21, align: 'center', base: 'middle', color: PAL.ink, max: 330 }));
    ['冒険のステージは、2人そろわないと進めません。', '本番は、だれかと通話をつないでどうぞ。ためしの記録は残りません。'].forEach((s, i) =>
      text(c, s, VIEW_W / 2, 326 + i * 25, { size: 16, align: 'center', base: 'middle', color: fade(PAL.ink, 0.8), max: 580 }));
    this.button(v, 'go', '屋台へ', VIEW_W / 2 - 200, 396, 190, 44, () => this.cl.startSolo());
    this.button(v, 'back', '戻る', VIEW_W / 2 + 10, 396, 190, 44, () => this.back());
  }
}

export class SettingsPage extends Page {
  private cl: Client;
  private from: Page | null;
  /** from が null なら、ゲームの上に重ねて開いた設定 */
  constructor(cl: Client, from: Page | null) {
    super();
    this.cl = cl;
    this.from = from;
  }
  back(): void {
    this.cl.persist();
    if (this.from) this.cl.open(this.from);
    else this.cl.closeOver();
  }
  paint(v: View): void {
    const c = v.c;
    const s = this.cl.saved;
    if (this.from) stage(v, { dim: 0.25, rope: false, left: -300, right: 1300 });
    else {
      c.fillStyle = fade(PAL.ink, 0.6);
      c.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    panel(c, 190, 36, 580, 468, { kind: 'paper', r: 22 });
    text(c, '設定', VIEW_W / 2, 74, { size: 32, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    const bar = (id: 'music' | 'sfx' | 'shake', label: string, y: number) => {
      const on = this.on(id);
      const val = s.set[id];
      const x = 400;
      const w = 280;
      text(c, label, 370, y, { size: 19, align: 'right', base: 'middle', color: on > 0.5 ? PAL.michiD : PAL.ink });
      c.fillStyle = fade(PAL.ink, 0.2);
      c.fillRect(x, y - 5, w, 10);
      c.fillStyle = on > 0.5 ? PAL.red : PAL.wood;
      c.fillRect(x, y - 5, w * val, 10);
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(x + w * val, y, 12 + on * 2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = on > 0.5 ? PAL.gold : PAL.paperL;
      c.beginPath();
      c.arc(x + w * val, y, 8.5 + on * 2, 0, Math.PI * 2);
      c.fill();
      text(c, String(Math.round(val * 100)), 728, y, { size: 16, align: 'center', base: 'middle', color: PAL.ink });
      const set = (n: number) => {
        s.set[id] = Math.round(clamp(n, 0, 1) * 20) / 20;
        this.cl.applySettings();
        if (id === 'sfx') audio.sfx('jump0');
      };
      this.item({ id, x, y: y - 16, w, h: 32, go: () => set(val > 0 ? 0 : 0.7), turn: (d) => set(val + d * 0.1), slide: (k) => set(k) });
    };
    bar('music', '曲', 122);
    bar('sfx', '効果音', 164);
    bar('shake', '画面の揺れ', 206);
    const rows: [string, string, () => void][] = [
      ['full', document.fullscreenElement ? '全画面をやめる' : '全画面にする', () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})],
      ['keys', 'キーの割り当て', () => this.cl.openOver(new KeysPage(this.cl, this))],
    ];
    if (this.from) {
      rows.push(['name', `名前: ${s.me.name || 'まだない'}`, () => void this.cl.askName()]);
      rows.push(['all', s.prog.open ? '全部の章をあける: 入' : '全部の章をあける: 切', () => {
        s.prog.open = s.prog.open ? 0 : 1;
        this.cl.persist();
      }]);
    }
    rows.push(['back', '戻る', () => this.back()]);
    const y0 = this.from ? 238 : 262;
    rows.forEach(([id, label, go], i) => this.button(v, id, label, VIEW_W / 2 - 150, y0 + i * 50, 300, 40, go, { size: 18 }));
  }
}

class KeysPage extends Page {
  private cl: Client;
  private from: Page;
  private wait: Action | '' = '';
  constructor(cl: Client, from: Page) {
    super();
    this.cl = cl;
    this.from = from;
  }
  back(): void {
    if (this.wait) return;
    this.cl.persist();
    this.cl.openOver(this.from);
  }
  paint(v: View): void {
    const c = v.c;
    c.fillStyle = PAL.nightX;
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(c, 80, 24, 800, 492, { kind: 'paper', r: 22 });
    text(c, 'キーの割り当て', VIEW_W / 2, 58, { size: 28, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    const cus = this.cl.saved.set.keys;
    ACTIONS.forEach((a, i) => {
      const col = i < 9 ? 0 : 1;
      const row = i < 9 ? i : i - 9;
      const x = col ? 520 : 110;
      const y = 88 + row * 39;
      const w = 360 - (col ? 30 : 0);
      const id = 'k' + a.id;
      const on = this.on(id);
      if (on > 0.4) panel(c, x, y, w, 35, { kind: 'wood', r: 8 });
      text(c, a.name, x + 14, y + 18, { size: 16, base: 'middle', color: on > 0.4 ? PAL.paperL : PAL.ink });
      if (this.wait === a.id) text(c, 'キーを押す', x + w - 14, y + 18, { size: 16, align: 'right', base: 'middle', color: PAL.gold, alpha: 0.6 + 0.4 * Math.sin(v.time * 8) });
      else {
        const ks = keysFor(KEYS_ONE, cus, a.id).slice(0, 3);
        let X = x + w - 12;
        const click = a.id === 'b' ? CLICK.R : a.id === 'c' ? CLICK.L : '';
        if (click) X -= keycap(c, click, X, y + 18, { align: 'right', size: 24 }) + 6;
        for (const k of [...ks].reverse()) X -= keycap(c, keyName(k), X, y + 18, { align: 'right', size: 24 }) + 6;
      }
      this.item({
        id, x, y, w, h: 35,
        go: () => {
          this.wait = a.id;
          this.cl.input.capture = (code) => {
            this.wait = '';
            this.swallow();
            if (code !== 'Escape' || a.id === 'start') {
              // 同じキーがほかの働きに使われていたら、そちらから外す
              for (const b of ACTIONS) {
                const cur = cus[b.id] ?? KEYS_ONE[b.id];
                if (b.id !== a.id && cur.includes(code)) cus[b.id] = cur.filter((q) => q !== code);
              }
              cus[a.id] = [code];
            }
            this.cl.persist();
          };
        },
      });
    });
    text(c, 'マウス: 左クリックで縁の力(狙った所へ)、右クリックでつかむ', 520, 258, { size: 13, base: 'middle', color: fade(PAL.ink, 0.75), max: 330 });
    text(c, 'パッド: Ⓐジャンプ Ⓧつかむ Ⓨ縁の力 LBせーの!', 520, 280, { size: 13, base: 'middle', color: fade(PAL.ink, 0.75), max: 330 });
    this.button(v, 'reset', 'はじめの割り当てに戻す', 520, 300, 330, 38, () => {
      for (const k of Object.keys(cus)) delete cus[k];
      this.cl.persist();
    }, { size: 16 });
    this.button(v, 'back', '戻る', 520, 400, 330, 42, () => this.back(), { size: 18 });
  }
}

/** ゲーム中に相方の応答がなくなったとき、上に重ねる札 */
export class AwayPage extends Page {
  private cl: Client;
  private room: Room;
  constructor(cl: Client, room: Room) {
    super();
    this.cl = cl;
    this.room = room;
  }
  back(): void {}
  paint(v: View): void {
    const c = v.c;
    const k = smooth(clamp(this.t / 0.25, 0, 1));
    c.fillStyle = fade(PAL.ink, 0.55 * k);
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(c, 240, 150, 480, 220, { kind: 'paper', r: 20 });
    text(c, '相方を待っています' + '・'.repeat(1 + (Math.floor(this.t * 2) % 3)), VIEW_W / 2, 196, { size: 25, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    text(c, this.room.message || '相方のタブが裏に回っているか、回線が遅れています', VIEW_W / 2, 238, { size: 16, align: 'center', base: 'middle', color: fade(PAL.ink, 0.8), max: 440 });
    text(c, 'つながり次第、続きから始まります', VIEW_W / 2, 264, { size: 15, align: 'center', base: 'middle', color: fade(PAL.ink, 0.6) });
    this.button(v, 'copy', '招待リンクをコピー', 262, 306, 220, 40, () => {
      void copyText(this.cl.inviteUrl(this.room.code!)).then((ok) => this.cl.toast(ok ? 'コピーした' : 'コピーできませんでした'));
    }, { size: 16 });
    this.button(v, 'quit', '題名へもどる', 498, 306, 200, 40, () => this.cl.home(), { size: 16 });
  }
}
