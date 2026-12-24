// 描くのが追いつかない端末で、描く画素数を自動で落とす。盤面の計算には触らない(画面の細かさだけの話)。
// 落としても速くならない端末(30Hz の画面など)では、元に戻して、もう触らない。
/** 何回描くごとに見直すか */
const SPAN = 90;
/** 平均がこれ(ミリ秒)より長ければ、追いついていない。60Hz なら 16.7 */
const SLOW = 21;
/** 1回に落とす割合と、いちばん低い所 */
const DOWN = 0.8;
const LOWEST = 0.5;
/** 変えた直後は絵を焼き直すので、この回数は数えない */
const SETTLE = 45;

export class Quality {
  /** 画素数の倍率 */
  k = 1;
  private sum = 0;
  private n = 0;
  private slow = 0;
  private settle = SETTLE;
  /** 落とす前の平均。0 なら、効き目を確かめている途中ではない */
  private from = 0;
  private fixed = false;

  /** 1回描くごとに、前に描いてからの時間(ミリ秒)を渡す。倍率を変えたら true */
  frame(ms: number): boolean {
    if (this.fixed || ms > 250) return false; // 250 より長いのは、裏に回っていた間
    if (this.settle > 0) {
      this.settle--;
      return false;
    }
    this.sum += ms;
    if (++this.n < SPAN) return false;
    const mean = this.sum / this.n;
    this.sum = 0;
    this.n = 0;
    if (this.from && mean > this.from * 0.94) {
      this.fixed = true;
      this.k /= DOWN;
      return true;
    }
    this.from = 0;
    this.slow = mean > SLOW ? this.slow + 1 : 0;
    if (this.slow < 2 || this.k * DOWN < LOWEST) return false;
    this.slow = 1;
    this.from = mean;
    this.settle = SETTLE;
    this.k *= DOWN;
    return true;
  }
}
