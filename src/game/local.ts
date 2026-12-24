// 1台で2人で遊ぶとき(と検証)の進行。通信と同じ形で使える。
import { clone } from '../core/state.ts';
import type { Fx, Sim } from '../core/types.ts';

export interface SessionLike<W> {
  readonly world: W;
  readonly prev: W;
  readonly frame: number;
  tick(...words: number[]): void;
  destroy(): void;
}
export class LocalSession<W> implements SessionLike<W> {
  world: W;
  prev: W;
  frame = 0;
  private sim: Sim<W>;
  private fx: Fx;
  constructor(sim: Sim<W>, world: W, fx: Fx) {
    this.sim = sim;
    this.world = world;
    this.prev = clone(world);
    this.fx = fx;
  }
  tick(a = 0, b = 0): void {
    this.prev = clone(this.world);
    this.sim.step(this.world, a, b, this.fx);
    this.frame++;
  }
  destroy(): void {}
}
