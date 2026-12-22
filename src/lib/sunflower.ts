// Sunflower pollen caught: a sunflower shoots up there and opens, and gold runs out from it over the ground, shaking
// golden pollen out of the flowers it reaches. All of it lies on whole art pixels.
import { GOES, drawBloom } from './blooms'
import { SUN_OPENS, SUN_RUNS, type Sunflower } from './garden'

/** Seconds it stands, for gold that runs so many patches far; it sinks into the grass at the end. */
export const standsFor = (far: number) => SUN_OPENS + far / SUN_RUNS + 1.1

/** Draw it with the middle of its head where it was caught, `x` and `y` in art pixels; a patch is `patch` of them wide. */
export function sunflower(pen: CanvasRenderingContext2D, sun: Sunflower, x: number, y: number, patch: number, put: (x: number, y: number, w: number, h: number) => void) {
  // The gold on the ground: a ring of sparks, thinning as it runs out.
  const run = (sun.t - SUN_OPENS) * SUN_RUNS
  if (run > 0 && run < sun.far + 0.5) {
    const many = Math.round(18 + run * 26)
    for (let k = 0; k < many; k++) {
      const dice = Math.abs(Math.sin(k * 127.1 + sun.x * 31.7) * 43758.5453) % 1
      const out = (run - dice * 0.45) * patch
      if (out <= 0 || out > sun.far * patch) continue
      const a = (k / many) * Math.PI * 2 + dice * 0.2
      pen.fillStyle = dice < 0.3 ? '#fffbe0' : dice < 0.7 ? '#ffd84a' : '#f0a010'
      const size = dice < 0.4 ? 2 : 1
      put(x + Math.cos(a) * out, y + Math.sin(a) * out, size, size)
    }
  }
  drawBloom(pen, 'sunflower', sun.t, x, y, Math.max(0, 1 - (standsFor(sun.far) - sun.t) / GOES))
}
