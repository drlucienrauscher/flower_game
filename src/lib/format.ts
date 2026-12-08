// Small display helpers for growth numbers.
import { formatNumber } from './economy'

/** Rates like "1.00", "1.28", "12.5". */
export function formatRate(n: number): string {
  return n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : formatNumber(n)
}

/** Growth points: one decimal while small so the number visibly ticks up. */
export function formatGrowth(n: number): string {
  return n < 1000 ? n.toFixed(1) : formatNumber(n)
}
