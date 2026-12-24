// 画面に出すキーの名前(キーボードとパッドで変わる)
export const labels = { A: 'Space', B: 'X', C: 'C', UP: '↑', START: 'Esc', CALL: 'Q' };
export function useLabels(kind: 'key' | 'pad'): void {
  const p = kind === 'pad';
  labels.A = p ? 'Ⓐ' : 'Space';
  labels.B = p ? 'Ⓧ' : 'X';
  labels.C = p ? 'Ⓨ' : 'C';
  labels.START = p ? 'START' : 'Esc';
  labels.CALL = p ? 'LB' : 'Q';
}
/** 定義に書いた A B C を、いまの操作機器での名前にする。矢印はそのまま */
export const keyOf = (s: string): string => (s === 'A' || s === 'B' || s === 'C' ? labels[s] : s);
