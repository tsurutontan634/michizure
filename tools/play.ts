// 自動で「遊ぶ人」2人。境内・一覧・会話・ステージ・縁日・塔・結果画面を、本物と同じ入力だけで進める。
//   node tools/play.ts                  まっさらな記録から、序章と、今ある章を順に終わりまで(章ごとの時間も出す)
//   node tools/play.ts --ch 2           2章だけ
//   node tools/play.ts --human 8        反応の遅れ(最大8フレーム)を混ぜる。やられたら灯籠からやり直す
// 通信の通し試験(tests/e2e-game.mjs)は、ここで作った入力を2つのブラウザに流す。
import './only.mjs';
import { pathToFileURL } from 'node:url';

const { word } = await import('../src/core/pad.ts');
const { clone } = await import('../src/core/state.ts');
const { Bot } = await import('../src/plat/bot.ts');
const { getLevel } = await import('../src/plat/level.ts');
const { SOLVES } = await import('../src/levels/solve/all.ts');
const { towerSolve } = await import('../src/levels/solve/ch11.ts');
const { BOTS } = await import('../src/mini/bots/all.ts');
const { MINIS } = await import('../src/mini/index.ts');
const { CHAPTERS, chapterOpen, stagesOf } = await import('../src/game/chapters.ts');
const { CALL_GO, WIPE_MID, director, freshWorld, resultItems } = await import('../src/game/director.ts');
const { fairCols } = await import('../src/game/hub.ts');
const { PH } = await import('../src/game/ending.ts');
const { BTN } = await import('../src/core/types.ts');
const { newProgress } = await import('../src/game/world.ts');
const KAERI_PITS = [17, 30, 44, 55];
type World = import('../src/game/world.ts').World;
type Prog = import('../src/game/world.ts').Progress;
type PlatState = import('../src/plat/state.ts').PlatState;
type BotGen = import('../src/plat/bot.ts').BotGen;
type SecSolve = import('../src/plat/bot.ts').SecSolve;

const nofx = () => {};

export class Player {
  w: World;
  log: [number, number][] = [];
  jit: number;
  seed: number;
  constructor(w: World, o: { jit?: number; seed?: number } = {}) {
    this.w = w;
    this.jit = o.jit ?? 0;
    this.seed = o.seed ?? 1;
  }
  step(a = 0, b = 0): void {
    this.log.push([a, b]);
    director.step(this.w, a, b, nofx);
  }
  idle(n: number): void {
    for (let k = 0; k < n; k++) this.step();
  }
  tap(a: string, b = a, gap = 6): void {
    this.step(word(...a), word(...b));
    this.step(word(...a), word(...b));
    this.idle(gap);
  }
  /** のれんが開いて、動けるようになるまで */
  settle(): void {
    for (let k = 0; this.w.wipe && k < 200; k++) this.step();
  }
  /** 場面が t になるまで待つ */
  toScene(t: string): void {
    for (let k = 0; k < 300 && (this.w.scene.t !== t || this.w.wipe); k++) this.step();
    if (this.w.scene.t !== t) throw new Error(`場面が ${t} にならない(今 ${this.w.scene.t})`);
  }

  talk(): void {
    for (let k = 0; this.w.scene.t === 'talk'; k++) {
      if (k > 60) throw new Error('会話が終わらない');
      if (this.w.wipe) this.step();
      else {
        this.idle(20);
        this.tap('A', '');
      }
    }
  }

  /** 境内で、鳥居の前まで2人で歩いて ↑ */
  gate(key: string): void {
    this.toScene('hub');
    const s = this.w.scene.t === 'hub' ? this.w.scene.s : null!;
    const g = s.e.find((e) => e.t === 'gate' && e.key === key);
    if (!g) throw new Error(`鳥居 ${key} がない`);
    const still = [0, 0];
    for (let k = 0; k < 3600; k++) {
      const w = [0, 1].map((i) => {
        const h = s.h[i];
        const dx = g.x + g.w / 2 + (i ? 16 : -16) - (h.x + h.w / 2);
        if (Math.abs(dx) < 10) return 0;
        still[i] = Math.abs(h.vx) < 0.5 ? still[i] + 1 : 0;
        const jump = still[i] % 40 > 8 && still[i] % 40 < 30;
        return word(dx > 0 ? 'R' : 'L', ...(jump ? 'A' : ''));
      });
      if (!w[0] && !w[1] && s.h.every((h) => h.on && Math.abs(h.vx) < 0.3)) break;
      this.step(w[0], w[1]);
    }
    this.tap('U', '');
    if (this.w.scene.t !== 'hub' || !this.w.scene.menu) throw new Error(`${key} の一覧が開かない`);
    this.idle(20);
  }
  /** 開いている一覧で n 番目を選んで決定 */
  choose(n: number): void {
    const menu = () => (this.w.scene.t === 'hub' ? this.w.scene.menu : null);
    const cols = menu()?.kind === 'fair' ? fairCols() : 1;
    for (let k = 0; k < 40 && menu() && menu()!.at[0] !== n; k++) {
      const d = n - menu()!.at[0];
      // 縁日めぐりの札は、いちばん下
      if (cols === 1 || n >= MINIS.length) this.tap(d > 0 ? 'D' : 'U', '');
      else if (Math.floor(n / cols) !== Math.floor(menu()!.at[0] / cols)) this.tap(d > 0 ? 'D' : 'U', '');
      else this.tap(d > 0 ? 'R' : 'L', '');
    }
    this.tap('A', '');
    this.tap('', 'A');
  }

  /** ステージや塔を、自動操作で最後まで */
  private run(s: PlatState, solve: SecSolve[], over: () => boolean, max: number): void {
    let sec = -1;
    let g: (BotGen | null)[] = [null, null];
    let dead = false;
    let tries = 0;
    for (let f = 0; !over(); f++) {
      if (f > max) throw new Error(`${s.id} が終わらない(区画${s.sec + 1})`);
      const wipe = this.w.wipe;
      if (wipe && wipe.k < WIPE_MID + 13) {
        this.step();
        continue;
      }
      if (s.dead || s.clearT) {
        dead = dead || !!s.dead;
        this.step();
        continue;
      }
      if (s.sec !== sec || dead) {
        tries = s.sec === sec ? tries + 1 : 0;
        if (tries > 30) throw new Error(`${s.id} 区画${s.sec + 1} を越えられない`);
        sec = s.sec;
        dead = false;
        const sv = solve[sec];
        if (!sv) throw new Error(`${s.id} 区画${sec + 1} の自動操作がない`);
        g = [sv.m, sv.z].map((fn, i) => fn(new Bot(s, i as 0 | 1, sec, this.jit, this.seed * 31 + tries)));
      }
      const w = [0, 0];
      for (let i = 0; i < 2; i++) {
        try {
          const r = g[i]?.next();
          if (!r || r.done) g[i] = null;
          else w[i] = r.value as number;
        } catch {
          g[i] = null; // 手順が崩れた。動かなくなるので、下で灯籠からやり直す
        }
      }
      this.step(w[0], w[1]);
      if (!g[0] && !g[1]) {
        for (let n = 0; n < 100 && s.sec === sec && !s.dead && !s.clearT && !over(); n++) this.step();
        if (s.sec === sec && !s.dead && !s.clearT && !over()) {
          // 一時停止から「灯籠からやり直す」
          this.tap('S', '');
          this.tap('D', '');
          this.tap('A', '');
          dead = true;
        }
      }
    }
  }
  stage(): { time: number; deaths: number; medal: number } {
    this.settle();
    this.talk();
    this.toScene('stage');
    const sc = this.w.scene;
    if (sc.t !== 'stage') throw new Error('ステージではない');
    const sv = SOLVES[sc.id];
    if (!sv) throw new Error(`${sc.id} の自動操作がない`);
    this.run(sc.s, sv, () => this.w.scene.t !== 'stage', 60 * 60 * 20);
    const r = this.w.scene;
    if (r.t !== 'result') throw new Error('結果画面にならない');
    return { time: r.time, deaths: r.deaths, medal: r.medal };
  }
  tower(floors: number): number {
    this.toScene('tower');
    const sc = () => (this.w.scene.t === 'tower' ? this.w.scene : null);
    while (sc() && sc()!.s.sec < floors && !sc()!.end) {
      const s = sc()!.s;
      const n = Math.min(floors, getLevel(s.id).secs.length);
      this.run(s, towerSolve(s.id, undefined, this.seed), () => !sc() || sc()!.s !== s || s.sec >= n || !!sc()!.end, 60 * 60 * 10);
      if (n === floors) break;
      this.settle();
    }
    return sc()?.s.sec ?? -1;
  }
  mini(level = 0): { score: number; medal: number } {
    this.toScene('mini');
    const id = this.w.scene.t === 'mini' ? this.w.scene.id : '';
    const pair = Object.values(BOTS[id])[level];
    this.idle(30);
    this.tap('A', '');
    this.tap('', 'A');
    const mem = [{}, {}];
    let r = (this.seed * 7919 + 17) >>> 0;
    const rnd = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296);
    const seen: any[] = [];
    let f = 0;
    for (let k = 0; this.w.scene.t === 'mini'; k++) {
      if (k > 60 * 60 * 6) throw new Error(`${id} が終わらない`);
      const s = this.w.scene;
      if (s.phase !== 'play') {
        this.step();
        continue;
      }
      seen.push(clone(s.m));
      if (seen.length > 13) seen.shift();
      this.step(pair[0](seen[0], 0, f, mem[0], rnd), pair[1](seen[0], 1, f, mem[1], rnd));
      f++;
    }
    const e = this.w.scene;
    if (e.t !== 'result') throw new Error('結果画面にならない');
    return { score: e.score, medal: e.medal };
  }
  /** エンディング。gap=縄を引くズレ help=落ちかけた相方を引き上げるか rush=線香花火を急いで動かすか。通った場面の番号を返す */
  ending(o: { gap?: number[]; help?: boolean; rush?: boolean } = {}): number[] {
    this.toScene('ending');
    const seen: number[] = [];
    let slip = 0; // ヅレは1つめの穴に、わざと落ちる
    for (let f = 0; this.w.scene.t !== 'hub'; f++) {
      if (f > 60 * 60 * 6) throw new Error('エンディングが終わらない');
      const s = this.w.scene;
      const tap = f % 20 === 0 ? BTN.A : 0;
      const press = f % 20 === 0;
      let a = 0;
      let b = 0;
      if (s.t === 'talk') a = tap;
      else if (s.t === 'ending') {
        if (seen.at(-1) !== s.ph) seen.push(s.ph);
        if (s.ph === PH.asa || s.ph === PH.owari) a = tap;
        else if (s.ph === PH.musubu) {
          const c = this.w.call;
          if (!c) a = s.i === 0 && press ? BTN.A : 0;
          else {
            if (c.t === CALL_GO - 1) a = BTN.A;
            if (c.t === CALL_GO - 1 + (o.gap?.[s.knot.length] ?? 0)) b = BTN.A;
          }
        } else if (s.ph === PH.kaeri && s.i === 0) a = tap;
        else if (s.ph === PH.kaeri) {
          const go = (i: 0 | 1): number => {
            const h = s.s!.h[i];
            const x = h.x / 32;
            if (i && h.gone) slip = 1;
            const jump = KAERI_PITS.some((q) => x > q - 1.6 && x < q - 0.7) && !(i && !slip && x < KAERI_PITS[0] + 3);
            return BTN.RIGHT | (jump || (!h.on && h.vy < 0) ? BTN.A : 0);
          };
          a = go(0);
          b = go(1);
        } else if (s.ph === PH.erabu) {
          if (o.help && s.k === 300) s.hang ? (a = BTN.B) : (b = BTN.B);
          else if (s.k % 90 === 0) a = b = BTN.A;
        } else if (s.ph === PH.sora) {
          const key = [BTN.A, BTN.B, BTN.C][Math.floor(s.k / 50) % 3];
          if (s.k % 50 === 0) a = key;
          if (s.k % 50 === 8) b = key;
        } else if (s.ph === PH.senko && s.k > 260 && !s.one && (o.rush || s.k % 100 < 50)) {
          a = BTN.RIGHT;
          b = BTN.LEFT;
        }
      }
      this.step(a, b);
    }
    return seen;
  }
  /** 結果画面で項目を選ぶ */
  result(name: string): void {
    const s = this.w.scene;
    if (s.t !== 'result') throw new Error('結果画面ではない');
    const n = resultItems(this.w, s).indexOf(name);
    this.idle(100 + s.awards.length * 46 + 30);
    for (let k = 0; k < 6 && s.at[0] !== n; k++) this.tap('R', '');
    this.tap('A', '');
    this.tap('', 'A');
    for (let k = 0; k < 60 && this.w.scene === s; k++) this.step();
    this.settle();
  }
  /** 章を最初から最後まで。境内の鳥居から入り、「つぎへ」で進む */
  chapter(ch: number, each?: (id: string, r: { time: number; deaths: number; medal: number }) => void): void {
    const st = stagesOf(ch);
    if (this.w.scene.t === 'hub') {
      this.gate(`ch${ch}`);
      this.choose(0);
    }
    st.forEach((d, i) => {
      const r = this.stage();
      each?.(d.id, r);
      if (i < st.length - 1) this.result('つぎへ');
    });
    this.result('つぎへ');
    this.talk();
    this.settle();
  }
}

export function freshPlay(prog: Prog = newProgress(), o: { jit?: number; seed?: number; req?: import('../src/game/world.ts').Req } = {}): Player {
  const p = (name: string) => ({ name, look: { hat: 0, color: 0 } });
  return new Player(freshWorld([p('ミチ'), p('ヅレ')], prog, o.seed ?? 1, o.req), o);
}
export { CHAPTERS, MINIS, chapterOpen, stagesOf };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = process.argv.slice(2);
  const val = (n: string, d: number) => (arg.includes(n) ? Number(arg[arg.indexOf(n) + 1]) : d);
  const only = val('--ch', -1);
  const jit = val('--human', 0);
  const show = (id: string, r: { time: number; deaths: number; medal: number }) => console.log(`  ${id} ${getLevel(id).def.name}  ${(r.time / 60).toFixed(0)}秒  道連れ${r.deaths}  メダル${r.medal}`);
  let bad = 0;
  if (only >= 0) {
    const p = freshPlay({ ...newProgress(), open: 1 }, { jit });
    p.idle(60);
    p.chapter(only, show);
  } else {
    const p = freshPlay(undefined, { jit });
    p.idle(60);
    for (const c of CHAPTERS) {
      if (c.ch > 10 || !stagesOf(c.ch).length) continue;
      if (!chapterOpen(p.w.prog, c.ch)) {
        console.log(`${c.ch}章 ${c.name} はまだ開かない`);
        continue;
      }
      const f0 = p.w.f;
      try {
        p.chapter(c.ch, show);
        console.log(`${c.ch}章 ${c.name}: ${((p.w.f - f0) / 3600).toFixed(1)}分`);
      } catch (e: any) {
        bad++;
        console.log(`✗ ${c.ch}章 ${c.name}: ${e.message}`);
        break;
      }
    }
    console.log(`合計 ${(p.w.f / 3600).toFixed(1)}分(自動操作で)`);
  }
  process.exit(bad ? 1 : 0);
}
