// The flowers that shoot up where poppy and heather pollen are caught, before the petals leap and the heather spreads.
// All of it lies on whole art pixels; `x` and `y` are where the pollen was, the middle of the flower's head.
import { BLOOM_TIME, GOES, drawBloom } from './blooms'

type Put = (x: number, y: number, w: number, h: number) => void
export interface Sprout { what: 'poppy' | 'heather'; x: number; y: number; t: number }

/** Seconds each stands after it has bloomed, before it sinks back into the grass. */
const STANDS = { poppy: 0.5, heather: 0.9 }
/** Seconds a poppy's petals fall, those that do not leap. */
const FALLS = 0.6
export const sproutOver = (s: Sprout) => s.t > BLOOM_TIME[s.what] + STANDS[s.what] + GOES

export function sprout(pen: CanvasRenderingContext2D, s: Sprout, x: number, y: number, put: Put) {
  pen.globalAlpha = 1
  const age = s.t - BLOOM_TIME[s.what]
  drawBloom(pen, s.what, s.t, x, y, Math.max(0, (age - STANDS[s.what]) / GOES))
  if (s.what !== 'poppy' || age < 0 || age > FALLS) return
  for (let k = 0; k < 8; k++) {
    const way = (k / 8) * Math.PI * 2 + 0.3
    const out = 3 + 8 * (1 - (1 - age / FALLS) ** 2)
    pen.fillStyle = k % 3 ? '#f4402c' : '#c8201c'
    put(Math.round(x + Math.cos(way) * out), Math.round(y + Math.sin(way) * out * 0.7 + age * age * 26), age < 0.4 ? 2 : 1, age < 0.4 && k % 2 ? 2 : 1)
  }
}
