import type { SecSolve } from '../../plat/bot.ts';

export const SOLVE: Record<string, SecSolve[]> = {
  '0-1': [
    {
      *m(b) {
        yield* b.run(14.2);
        yield* b.jumpTo(18.5);
        yield* b.run(23.2);
        yield* b.jumpTo(27.5);
        yield* b.run(31.2);
        yield* b.jumpTo(36);
        yield* b.go(47.5);
      },
      *z(b) {
        yield* b.wait(30);
        yield* b.run(14.2);
        yield* b.jumpTo(18.5);
        yield* b.run(23.2);
        yield* b.jumpTo(27.5);
        yield* b.run(31.2);
        yield* b.jumpTo(36);
        yield* b.go(48.5);
      },
    },
    {
      *m(b) {
        yield* b.go(13.5);
        yield* b.until(() => b.mateCol > 24.5, '', 600);
        yield* b.until(() => b.sig(1) > 0 && b.mateCol > 23.6 && b.mateCol < 25, '', 600);
        yield* b.go(31);
      },
      *z(b) {
        yield* b.waitMate((q) => q.mateCol > 13 && q.mateCol < 14);
        yield* b.go(24.5);
        yield* b.until(() => b.mateCol > 26, '', 600);
        yield* b.go(32);
      },
    },
  ],
};
