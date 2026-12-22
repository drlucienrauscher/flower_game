// The wind over the whole screen: a white gale that comes in from the left and bends whatever it reaches, in the garden and out
// on the meadow alike.

/** Seconds a gust takes from its first breath to its last. */
const LASTS = 5.4
/** The gust that blows now: the seconds since it began. */
export const gale = { t: Infinity }
export const blows = () => gale.t < LASTS

/** How far left of the hive a gust sets out, in art pixels, how fast it crosses the meadow, and the seconds it holds on to what it has bent. */
const OUT = 230
const SPEED = 330
const HOLDS = 2.9

/** How far the wind bends over the top of what stands at a spot, in art pixels, counted from the hive. */
export function leanAt(x: number, y: number): number {
  if (!blows()) return 0
  const since = gale.t - (x + OUT + 0.25 * y) / SPEED
  if (since <= 0) return 0
  const bend = 4.6 + 1.5 * Math.sin(since * 13 + x * 0.11 + y * 0.07)
  if (since < HOLDS) return Math.min(1, since / 0.3) * bend
  // The wind lets go: it straightens up, swings back a little, and stands.
  const after = since - HOLDS
  return bend * Math.exp(-2.8 * after) * Math.cos(5 * after)
}

const dice = (k: number, n: number) => ((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1

/** Draw the gust over the screen, `wide` by `high` art pixels. */
export function drawGale(pen: CanvasRenderingContext2D, wide: number, high: number) {
  if (!blows()) return
  const t = gale.t
  const put = (x: number, y: number, w: number, h: number) => pen.fillRect(Math.round(x), Math.round(y), w, h)
  pen.fillStyle = '#cfe6ff'
  pen.globalAlpha = 0.26 * Math.max(0, Math.min(1, t / 0.6, (LASTS - t) / 1.1))
  pen.fillRect(0, 0, wide, high)
  // Long lines of air, flowing side by side in slow bows, thick in the middle and thinning out at both ends.
  for (let k = 0; k < 310; k++) {
    const near = k % 3 === 0
    const [speed, long] = [near ? 420 + 90 * dice(k, 1) : 290 + 90 * dice(k, 1), (near ? 110 : 60) + 80 * dice(k, 2)]
    const head = (t - dice(k, 3) * 3.7) * speed
    if (head < 0 || head - long > wide) continue
    const [y0, high0, turn] = [dice(k, 4) * (high + 40) - 20, (near ? 7 : 4) + 5 * dice(k, 5), dice(k, 6) * 6]
    pen.fillStyle = near ? '#ffffff' : '#d6ecff'
    pen.globalAlpha = near ? 0.85 : 0.5
    for (let x = Math.max(0, Math.floor(head - long)); x < Math.min(wide, head); x++) {
      const along = (head - x) / long
      const shows = Math.min(1, along * 7, (1 - along) * 2)
      if (((x * 5) % 8) / 8 >= shows) continue
      const y = y0 + high0 * Math.sin(x * 0.02 + turn) + x * 0.03
      const body = near && along > 0.08 && along < 0.6 ? (k % 2 ? 2 : 3) : near && along < 0.8 ? 2 : 1
      put(x, y, 1, body)
    }
  }
  // Blades and petals torn loose, racing along.
  for (let k = 0; k < 150; k++) {
    const x = (t - dice(k, 11) * 3.6) * (260 + 160 * dice(k, 12))
    if (x < 0 || x > wide) continue
    const y = dice(k, 13) * high + 9 * Math.sin(x * 0.035 + k) + x * 0.04
    pen.globalAlpha = 0.95
    pen.fillStyle = ['#a8e060', '#5cb040', '#ffd0e0', '#fff2a0', '#ffffff'][k % 5]
    const flat = Math.floor(x / 14 + k) % 2
    put(x, y, flat ? 3 : 2, flat ? 1 : 2)
  }
  pen.globalAlpha = 1
}
