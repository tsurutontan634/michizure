// 画面側の本体。入力を集めて盤面を進め、描いて、鳴らす。題名・通信・ゲームの切り替えもここ。
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View, Who } from '../core/types.ts';
import { clone } from '../core/state.ts';
import { audio } from '../audio/index.ts';
import { PAL, bakedAlive, calmBake, forgetBaked, resetPen } from '../art/ink.ts';
import { createParts } from '../art/parts.ts';
import { loadFonts, panel, text, textWidth, wipe } from '../art/ui.ts';
import { RollbackSession, LocalSession } from '../net/rollback.ts';
import type { Session } from '../net/rollback.ts';
import { Room, codeToHash } from '../net/room.ts';
import { miniOf } from '../mini/index.ts';
import { Cpu } from './cpu.ts';
import { director, freshWorld } from './director.ts';
import { Coach } from './coach.ts';
import { GameView, hitAny, hitAt } from './draw.ts';
import { offerMouse, useLabels } from './labels.ts';
import { ask } from './front.ts';
import type { Page } from './front.ts';
import { handleFx, musicOf } from './fx.ts';
import { Input, readLayout } from './input.ts';
import { Quality } from './quality.ts';
import { ReelPage } from './reel.ts';
import { load, save } from './store.ts';
import type { Saved } from './store.ts';
import { AwayPage, RoomPage, SettingsPage, TitlePage } from './title.ts';
import { cleanName, cleanPerson, cleanProgress, mergeProgress, newProgress } from './world.ts';
import type { Person, Req, World } from './world.ts';

/** 版。組み立てのときに中身から作った番号に置き換わる(tools/build.mjs) */
export const BUILD = '__MZ_BUILD__';
const STEP = 1000 / 60;
/** 焼き置きの絵を失ったことのある端末か(lostPictures) */
const CALM = 'michizure.calm';
const remembered = (): boolean => {
  try {
    return localStorage.getItem(CALM) === '1';
  } catch {
    return false;
  }
};
const remember = (): void => {
  try {
    localStorage.setItem(CALM, '1');
  } catch {
    // 保存できない設定のブラウザでは、毎回ふつうの焼き方から始まる
  }
};
/** 相方の応答がこれだけ(フレーム)途切れたら、待ちの札を出す */
const AWAY_WAIT = 50;

export class Client {
  canvas: HTMLCanvasElement;
  view: View;
  input: Input;
  saved: Saved = load();
  gv = new GameView();
  session: Session<World> | null = null;
  room: Room | null = null;
  /** 通信の席。1台で2人なら -1 */
  seat: -1 | Who = -1;
  /** 1人でためす間の、機械の相方 */
  private cpu: Cpu | null = null;
  /** 盤面の代わりに出す画面(題名・待ち合わせ) */
  front: Page | null = null;
  /** 盤面の上に重ねる画面(設定・相方待ち) */
  over: Page | null = null;
  /** 描くのが追いつかない端末では、画素数を落とす */
  readonly quality = new Quality();
  private away = 0;
  private trips = 0;
  private drawn = 0;
  private sceneN = -1;
  /** 焼き置きを念入りに確かめるコマ */
  private deepAt = 30;
  private last = 0;
  private acc = 0;
  private shakeTo = 0;
  private progN = -1;
  /** 題名とゲームの間ののれん。0→1 閉まる、1→2 開く */
  private curtain = -1;
  private atClose: (() => void) | null = null;
  private note = '';
  private noteT = 0;
  /** 検証用。true なら時計では進めない */
  manual = false;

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
    readLayout();
    this.input.onAny = () => audio.unlock();
    this.applySettings();
    window.addEventListener('resize', () => this.fit());
    calmBake(remembered());
    canvas.addEventListener('contextrestored', () => this.lostPictures());
    // 全画面のときも、Esc を「一時停止・しおり」に使えるようにする(できるブラウザだけ。長押しなら全画面をやめられる)
    document.addEventListener('fullscreenchange', () => {
      const k = (navigator as { keyboard?: { lock?: (keys: string[]) => Promise<void>; unlock?: () => void } }).keyboard;
      if (document.fullscreenElement) k?.lock?.(['Escape']).catch(() => {});
      else k?.unlock?.();
    });
    document.addEventListener('visibilitychange', () => (this.deepAt = this.drawn + 2)); // 別の窓から戻ってきたとき
    window.addEventListener('hashchange', () => this.onHash());
    // 遊んでいる途中で、うっかりタブを閉じないように
    window.addEventListener('beforeunload', (e) => {
      if (this.room && this.session?.ready) e.preventDefault();
    });
    this.pointer();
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
  toast(s: string): void {
    this.note = s;
    this.noteT = 2.6;
  }

  private fit(): void {
    const k = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    // 4K でも重くならないように、描く画素数に上限を置く
    const best = Math.max(0.5, Math.min(k * dpr, 2.7));
    const px = Math.max(Math.min(best, 0.9), best * this.quality.k);
    this.canvas.style.width = `${Math.round(VIEW_W * k)}px`;
    this.canvas.style.height = `${Math.round(VIEW_H * k)}px`;
    this.canvas.width = Math.round(VIEW_W * px);
    this.canvas.height = Math.round(VIEW_H * px);
    this.view.px = this.canvas.width / VIEW_W;
    document.documentElement.style.setProperty('--k', String(k));
  }
  private pointer(): void {
    const at = (e: PointerEvent): [number, number] => {
      const r = this.canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * VIEW_W, ((e.clientY - r.top) / r.height) * VIEW_H];
    };
    const inp = this.input;
    inp.aimer = () => this.aim();
    // 画面の外側の帯の上でも、つかむ・狙うができるように、窓全体で受ける(名前を入れる札の上は除く)
    const ours = (e: Event): boolean => !(e.target as Element | null)?.closest?.('.shade');
    window.addEventListener('contextmenu', (e) => ours(e) && e.preventDefault());
    // 片方を押したままもう片方を押すと、down ではなく move で届く。いつも「いま押しているボタン」の方を見る
    for (const ev of ['pointerup', 'pointercancel'] as const) window.addEventListener(ev, (e) => inp.pointer(...at(e), ev === 'pointerup' ? e.buttons : 0));
    const send = (kind: 'move' | 'down' | 'up') => (e: PointerEvent) => {
      if (!ours(e)) return;
      const p = this.page;
      if (kind !== 'up') inp.pointer(...at(e), e.buttons);
      if (kind === 'down') {
        try {
          this.canvas.setPointerCapture(e.pointerId); // 窓の外で放しても、放したことが届くように
        } catch {
          // もう離れている
        }
        const n = !p && inp.mouseAs === 'menu' && e.button === 0 ? hitAt(...at(e)) : -1;
        if (n >= 0) inp.pick(n);
      }
      if (!p || this.curtain >= 0) return;
      this.canvas.style.cursor = p.pointer(kind, ...at(e)) ? 'pointer' : '';
    };
    window.addEventListener('pointermove', send('move'));
    window.addEventListener('pointerdown', send('down'));
    window.addEventListener('pointerup', send('up'));
  }

  /** マウスで動かしている主役 */
  private get mouseHero(): Who {
    const swap = this.session!.world.swap;
    return (this.seat < 0 ? swap : this.seat ^ swap) as Who;
  }
  /** 主役から見た、マウスの向きと距離(世界の px) */
  private aim(): [number, number] | null {
    const k = this.gv.plat.ctx;
    if (!k || !this.session?.ready) return null;
    const h = k.s.h[this.mouseHero];
    const dx = k.wx(this.input.mouse.x) - (h.x + h.w / 2);
    const dy = k.wy(this.input.mouse.y) - (h.y + h.h * 0.4);
    return [Math.atan2(dy, dx), Math.sqrt(dx * dx + dy * dy)];
  }
  /** 場面ごとの、マウスの読み方 */
  private mouseMode(): Input['mouseAs'] {
    const w = this.session?.ready ? this.session.world : null;
    // のれんで隠れている間は受け取らない。開きかけて見えてきたら、もう押せる
    if (!w || this.page || (this.curtain >= 0 && this.curtain < 1.4)) return 'off';
    if (w.pause) return 'menu';
    const s = w.scene;
    if (s.t === 'stage' || s.t === 'tower') return 'act';
    if (s.t === 'hub') return !s.menu ? 'act' : s.menu.kind === 'board' ? 'tap' : 'menu';
    return s.t === 'result' && hitAny() ? 'menu' : 'tap'; // 結果は、選べるようになるまでは押すと先へ飛ばす
  }
  /** 狙いを付ける縁(指さし・穴)のステージにいるか */
  private get aiming(): boolean {
    const s = this.session?.ready ? this.session.world.scene : null;
    const r = s?.t === 'stage' || s?.t === 'tower' ? s.s.rules : null;
    return !!r && ((!!r.see && (r.main ?? 'see') === 'see') || (!!r.portal && (r.main ?? 'portal') === 'portal'));
  }

  // ---- 画面の切り替え ----

  /** いま入力を受け取っている画面。無ければ盤面 */
  get page(): Page | null {
    return this.over ?? this.front;
  }
  open(p: Page): void {
    p.swallow();
    this.over = null;
    this.front = p;
  }
  openOver(p: Page): void {
    p.swallow();
    if (this.front) this.front = p;
    else this.over = p;
  }
  closeOver(): void {
    this.hush = [0x1ff, 0x1ff];
    this.over = null;
  }
  /** のれんを閉め、閉まりきったところで f を行い、開ける */
  private noren(f: () => void): void {
    if (this.curtain >= 0) return;
    this.curtain = 0;
    this.atClose = f;
  }
  /** 題名へ戻る */
  home(): void {
    const go = () => {
      this.session?.destroy();
      this.session = null;
      this.room?.leave();
      this.room = null;
      this.seat = -1;
      history.replaceState(null, '', location.pathname + location.search);
      this.open(new TitlePage(this, null));
    };
    if (this.session?.ready) this.noren(go);
    else go();
  }
  /** 題名の「見本」。quiet なら効果音を出さない(ひとりでに始まったとき) */
  reel(from: TitlePage, quiet = false): void {
    this.noren(() => this.open(new ReelPage(this, from, quiet)));
  }
  boot(): void {
    this.open(new TitlePage(this, codeOf(location.hash)));
  }
  private onHash(): void {
    const c = codeOf(location.hash);
    const t = this.front instanceof ReelPage ? this.front.from : this.front;
    if (c && t instanceof TitlePage) t.invite = c;
  }
  async askName(): Promise<void> {
    const s = await ask({ title: 'あなたの名前', value: this.saved.me.name, max: 10, hint: '相方の画面に出ます。10文字まで' });
    if (s === null) return;
    this.saved.me.name = cleanName(s, '');
    this.persist();
    this.room?.setProfile({ name: this.saved.me.name });
  }
  inviteUrl(code: readonly number[]): string {
    return location.origin + location.pathname + codeToHash(code);
  }

  // ---- 遊び始める ----

  /** 1台で2人 */
  startLocal(req?: Req, seed = (Math.random() * 2 ** 31) | 0): void {
    const w = freshWorld([{ name: 'ミチ', look: { ...this.saved.me.look } }, { name: 'ヅレ', look: { hat: 0, color: 0 } }], clone(this.saved.prog), seed, req);
    const go = () => {
      this.session?.destroy();
      this.session = new LocalSession({ sim: director, world: w, fx: this.fx });
      this.enterGame(-1);
    };
    if (this.manual || req) go();
    else this.noren(go);
  }

  /** 1人でためす: 縁日の屋台だけ。相方は機械で、記録は残さない */
  startSolo(req: Req = { t: 'hub', at: 'fair', menu: { kind: 'fair', at: 0 } }): void {
    const w = freshWorld([{ name: this.saved.me.name || 'ミチ', look: { ...this.saved.me.look } }, { name: 'からくり', look: { hat: 0, color: 0 } }], { ...newProgress(), open: 1 }, (Math.random() * 2 ** 31) | 0, req);
    w.solo = 1;
    const go = () => {
      this.session?.destroy();
      this.session = new LocalSession({ sim: director, world: w, fx: this.fx });
      this.enterGame(0);
      this.cpu = new Cpu();
    };
    if (this.manual) go();
    else this.noren(go);
  }

  /** 合言葉の部屋に入る */
  async enter(code: number[]): Promise<void> {
    if (!this.saved.me.name) await this.askName();
    this.room?.leave();
    this.saved.pass = [...code];
    this.persist();
    const room = new Room({
      name: this.saved.me.name, look: this.saved.me.look, save: this.saved.prog, build: BUILD,
      live: () => (this.session?.ready ? this.session.frame : -1),
    });
    this.room = room;
    history.replaceState(null, '', codeToHash(code));
    room.subscribe(() => this.onRoom(room));
    room.join(code);
    this.open(new RoomPage(this, room));
  }

  private onRoom(room: Room): void {
    if (room !== this.room || room.state !== 'connected' || this.session) return;
    // 初めてつながった。盤面は、どちらか1台が作って渡す
    this.session = new RollbackSession<World>({
      sim: director, link: room.link, me: room.me, fx: this.fx, wait: (n) => SURE.has(n),
      init: () => {
        const mine: Person = { name: this.saved.me.name || (room.me ? 'ヅレ' : 'ミチ'), look: { ...this.saved.me.look } };
        const other = cleanPerson(room.partner, room.me ? 'ミチ' : 'ヅレ');
        const prog = mergeProgress(clone(this.saved.prog), cleanProgress(room.partner?.save));
        return freshWorld(room.me ? [other, mine] : [mine, other], prog, (Math.random() * 2 ** 31) | 0);
      },
      onError: (e) => {
        console.error(e);
        this.toast('盤面の計算でエラーが出ました');
      },
    });
    this.seat = room.me;
  }
  private enterGame(seat: -1 | Who): void {
    this.seat = seat;
    this.cpu = null;
    this.front = null;
    this.over = null;
    this.away = 0;
    // 自分の主役が1人なら、覚えた操作を端末に残す
    this.gv = new GameView(this.seat < 0 ? new Coach() : new Coach(this.saved.known, (id) => {
      this.saved.known.push(id);
      this.persist();
    }));
    this.acc = 0;
    this.progN = this.session!.world.progN;
  }

  fx = (name: string, x = 0, y = 0, a = 0, b = 0): void => {
    const s = this.session;
    if (!s?.ready || this.front) return;
    // 画面だけの用事。押した本人の画面でだけ行う
    if (name === 'my_settings' || name === 'my_leave') {
      const me = s.world.swap ^ this.seat;
      if (this.seat >= 0 && me !== a) return;
      if (name === 'my_leave') this.home();
      else this.openOver(new SettingsPage(this, null));
      return;
    }
    handleFx(this.view, this.gv, s.world.scene, name, x, y, a, b);
  };

  // ---- 進める ----

  /** 重ねた画面(設定など)を閉じたときに押していたボタン。いったん放すまで盤面へ送らない(閉じた勢いで、また開いたり再開したりしないように) */
  private hush: [number, number] = [0, 0];
  private calm(w: number, i: 0 | 1): number {
    const h = this.hush[i];
    this.hush[i] = h & w;
    return w & ~h;
  }
  tick(a?: number, b?: number): void {
    const s = this.session;
    const page = this.page;
    const closed = this.curtain >= 0 && this.curtain < 1;
    this.input.mouseAs = this.mouseMode();
    if (page && !closed) page.step(this.input.one());
    if (s) {
      const mute = !!page || closed;
      if (a !== undefined) s.tick(a, b ?? 0);
      else if (this.seat < 0) {
        const [p, q] = mute ? [0, 0] : this.input.two();
        s.tick(this.calm(p, 0), this.calm(q, 1));
      } else s.tick(mute ? 0 : this.calm(this.input.one(), 0), mute ? 0 : (this.cpu?.word(s.world) ?? 0));
      if (s.ready) this.afterTick(s);
    }
    this.input.endTick();
  }

  private afterTick(s: Session<World>): void {
    // 待ち合わせの画面から、ゲームへ
    if (this.front instanceof RoomPage) {
      if (this.front.met && this.curtain < 0) this.noren(() => this.enterGame(this.room!.me));
      return;
    }
    // 相方の応答が途切れたとき
    if (this.room) {
      this.away = s.status.away || this.room.state !== 'connected' ? this.away + 1 : 0;
      if (this.away > AWAY_WAIT && !this.over) this.openOver(new AwayPage(this, this.room));
      else if (!this.away && this.over instanceof AwayPage) this.closeOver();
    }
    const w = s.world;
    if (this.cpu) {
      // 屋台の一覧を閉じたら、おしまい
      if (w.scene.t === 'hub' && !w.scene.menu && !w.wipe) this.home();
      return;
    }
    // 記録が変わったら端末に残す
    if (w.progN !== this.progN && !this.front) {
      this.progN = w.progN;
      this.saved.prog = clone(w.prog);
      this.saved.me.look = { ...w.who[this.seat === 1 ? 1 : 0].look };
      this.persist();
      this.room?.setProfile({ save: this.saved.prog, look: this.saved.me.look });
    }
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    if (this.manual) return;
    let dt = this.last ? now - this.last : STEP;
    this.last = now;
    if (this.quality.frame(dt)) this.fit();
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
    try {
      this.draw(dt / 1000, Math.max(0, Math.min(1, this.acc / STEP)));
    } catch (e) {
      this.broken(e);
    }
  }

  /** 焼き置きの絵がブラウザに消された。全部捨てて描き直し、この端末では次から GPU に負担をかけない焼き方にする */
  private lostPictures(): void {
    calmBake(true);
    remember();
    forgetBaked();
  }

  /** 描いている途中でつまずいたら、筆の状態を最初に戻して、次のコマから描き直す(1回の失敗で画面が壊れたままにしない) */
  private broken(e: unknown): void {
    if (this.trips++ < 5) console.error(e);
    this.canvas.width = this.canvas.width; // 切り抜きや変形の積み残しも、まとめて消える
    resetPen();
  }

  draw(dt: number, a: number): void {
    const v = this.view;
    v.dt = Math.min(0.05, dt);
    v.time += v.dt;
    const inp = this.input;
    const two = this.seat < 0 && !!this.session && !this.front;
    // つかむ・縁の力のキーは、最後に使った方の絵を出す。狙いを付ける章では、はじめからマウス
    const mine = two ? inp.kinds[0] : inp.kind;
    const t = this.session?.ready ? this.session.world.scene.t : '';
    const act = t === 'stage' || t === 'tower' || t === 'hub';
    const kind = mine === 'key' && act && (inp.hand === 'mouse' || (!inp.hand && !two && this.aiming)) ? 'mouse' : mine;
    useLabels(two ? [kind, inp.kinds[1]] : [kind], inp.custom);
    offerMouse(!two && kind === 'key' && !inp.hand);
    v.mouse = inp.pointing && inp.mouseAs === 'act' ? { ...inp.mouse, who: this.mouseHero } : null;
    if (!this.page) {
      const on = inp.mouseAs === 'menu' && hitAt(inp.mouse.x, inp.mouse.y) >= 0;
      this.canvas.style.cursor = on ? 'pointer' : inp.mouseAs === 'act' && (!inp.pointing || this.aiming) ? 'none' : 'default';
    }
    const c = v.c;
    c.setTransform(v.px, 0, 0, v.px, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    // 何かが描けなかったときも、前のコマの残像が積もらないように、毎回まっさらにする
    c.fillStyle = '#1d1a2b';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    const s = this.session;
    // 焼き置きの絵が消えていないかを見張る。場面が変わった直後は、念入りに
    const scene = s?.ready ? s.world.n : -1;
    if (scene !== this.sceneN) {
      this.sceneN = scene;
      this.deepAt = this.drawn + 24;
    }
    const deep = ++this.drawn === this.deepAt;
    if ((deep || this.drawn % 12 === 0) && !bakedAlive(deep)) this.lostPictures();
    v.parts.update(v.dt);
    // 描画は「1つ前と今の間」を映す。a が 1 に近いほど今
    v.a = a < 0.02 ? 1 : a;
    if (this.front) {
      v.me = -1;
      v.looks = [this.saved.me.look, { hat: 0, color: 0 }];
      if (this.room && this.room.me === 1) v.looks = [this.room.partner?.look ?? { hat: 0, color: 0 }, this.saved.me.look];
      else if (this.room?.partner) v.looks = [this.saved.me.look, this.room.partner.look];
      this.front.draw(v);
      const m = this.front.music;
      audio.music(m, this.front instanceof ReelPage ? { fade: 0.4, at: audio.intro(m) } : undefined);
      audio.duck(false);
    } else if (s?.ready) {
      const q = s.world.scene;
      const tell = !!this.cpu && q.t === 'mini' && q.phase !== 'how' && !!miniOf(q.id)?.tell;
      v.cpu = this.cpu ? 1 : undefined;
      v.me = this.seat < 0 || tell ? -1 : ((this.seat ^ s.world.swap) as Who);
      if (this.shakeTo) {
        this.gv.plat.cam.shake = Math.max(this.gv.plat.cam.shake, this.shakeTo);
        this.shakeTo = 0;
      }
      v.unsure = s.ahead;
      this.gv.draw(v, s.world, a < 0.02 ? s.world : s.prev);
      audio.music(musicOf(s.world));
      audio.duck(!!s.world.pause || !!this.over);
      if (this.over) this.over.draw(v);
    }
    this.drawCurtain(v);
    this.drawNote(v);
  }

  private drawCurtain(v: View): void {
    if (this.curtain < 0) return;
    this.curtain += v.dt / (this.curtain < 1 ? 0.36 : 0.42);
    if (this.curtain >= 1 && this.atClose) {
      const f = this.atClose;
      this.atClose = null;
      this.curtain = 1;
      f();
    }
    if (this.curtain >= 2) this.curtain = -1;
    else wipe(v.c, this.curtain);
  }
  private drawNote(v: View): void {
    if (this.noteT <= 0) return;
    this.noteT -= v.dt;
    const c = v.c;
    const w = textWidth(c, this.note, { size: 17 }) + 44;
    c.globalAlpha = Math.min(1, this.noteT / 0.3);
    panel(c, VIEW_W / 2 - w / 2, 20, w, 38, { kind: 'dark', r: 10 });
    text(c, this.note, VIEW_W / 2, 39, { size: 17, align: 'center', base: 'middle', color: PAL.paperL });
    c.globalAlpha = 1;
  }
}

/** 先読みが外れると困る出来事。相方の入力が届いて、本当に起きたと決まってから、音と粒を出す */
const SURE = new Set(['die', 'pop', 'michizure', 'respawn', 'swap', 'see_swap', 'see_mirror', 'gu', 'goal', 'lantern1', 'lantern2']);

function codeOf(hash: string): number[] | null {
  const m = /(?:^#?|&)r=([0-9a-f]{4})(?:&|$)/i.exec(hash);
  return m ? [...m[1]].map((c) => parseInt(c, 16)) : null;
}
