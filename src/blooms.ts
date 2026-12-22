// A page for looking at the flowers of the special pollen as they bloom, one step beside the next: blooms.html, on the dev
// server only. It opens no garden, so it touches no save.
import '@fontsource/tiny5/400.css'
import { BLOOMS, BLOOM_H, BLOOM_TIME, BLOOM_W, bloomPicture, stepAt, stepsOf } from './lib/blooms'
import { CLOCK_SHOWS, clock as dandelion } from './lib/flutter'
import { drawFlower, growthStage } from './lib/flowerSprite'

/** As large as lets a row fit across the window. */
const SCALE = Math.max(4, Math.floor((innerWidth - 40) / 9 / (BLOOM_W + 1)))
let speed = 1

document.head.insertAdjacentHTML('beforeend', `<style>
  body { margin: 0; padding: 16px; background: #4f9a3c; color: #fff; font: 18px 'Tiny5', monospace; }
  h1 { font-size: 24px; margin: 0; font-weight: 400; } h2 { font-size: 20px; margin: 16px 0 4px; font-weight: 400; }
  .row { display: flex; flex-wrap: wrap; gap: 4px; } figure { margin: 0; text-align: center; }
  canvas { display: block; background: #58a544; image-rendering: pixelated; } .live canvas { background: #3f8231; }
  .top { display: flex; gap: 8px; align-items: center; } button { font: inherit; padding: 2px 10px; border: 2px solid #2b1d14; background: #f3e4c3; cursor: pointer; }
  button.on { background: #ffd84a; }
</style>`)

const add = <K extends keyof HTMLElementTagNameMap>(to: Element, tag: K, text = '', name = '') => {
  const el = to.appendChild(document.createElement(tag))
  el.textContent = text
  el.className = name
  return el
}
const frame = (to: Element, label: string, name = '', [wide, high] = [BLOOM_W, BLOOM_H], scale = SCALE) => {
  const box = add(to, 'figure', '', name)
  const canvas = add(box, 'canvas')
  ;[canvas.width, canvas.height] = [wide, high]
  canvas.style.width = `${canvas.width * scale}px`
  add(box, 'figcaption', label)
  return canvas.getContext('2d')!
}

const top = add(document.body, 'div', '', 'top')
add(top, 'h1', 'Special pollen, frame by frame')
const speeds = ([['Full speed', 1], ['Half', 0.5], ['Slow', 0.2]] as const).map(([label, x]) => {
  const b = add(top, 'button', label, x === speed ? 'on' : '')
  b.onclick = () => { speed = x; for (const o of speeds) o.className = o === b ? 'on' : '' }
  return b
})

const live = BLOOMS.map((kind) => {
  add(document.body, 'h2', kind[0].toUpperCase() + kind.slice(1))
  const row = add(document.body, 'div', '', 'row')
  const pen = frame(row, 'Playing', 'live')
  stepsOf(kind).forEach((at, k) => frame(row, `${k + 1} · ${at.toFixed(2)}s`).drawImage(bloomPicture(kind, k), 0, 0))
  return { kind, pen }
})

// The dandelion bursts out of its frame: here it is with its seeds, drawn as the garden draws them.
const AIR = 65
const SEEDS = Array.from({ length: 30 }, (_, k) => ({ x: Math.cos(k * 2.4) * 26 * Math.sqrt((k + 0.5) / 30), y: Math.sin(k * 2.4) * 26 * Math.sqrt((k + 0.5) / 30), at: 0.8 + ((k * 0.618) % 1) * 0.6 }))
add(document.body, 'h2', 'Dandelion, bursting open')
const burstRow = add(document.body, 'div', '', 'row')
function burst(pen: CanvasRenderingContext2D, t: number) {
  pen.clearRect(0, 0, AIR, AIR)
  dandelion(pen, AIR >> 1, AIR >> 1, t, SEEDS, (x, y, w, h) => pen.fillRect(x, y, w, h))
  pen.globalAlpha = 1
}
const burstPen = frame(burstRow, 'Playing', 'live', [AIR, AIR], 3)
for (const after of [-0.15, -0.04, 0, 0.04, 0.08, 0.12, 0.18, 0.28, 0.45, 0.8])
  burst(frame(burstRow, `${(BLOOM_TIME.dandelion + after).toFixed(2)}s`, '', [AIR, AIR], 3), BLOOM_TIME.dandelion + after)

// One of the garden's own flowers, for its size.
add(document.body, 'h2', 'For its size')
const tulip = frame(add(document.body, 'div', '', 'row'), 'Garden tulip')
drawFlower('red-tulip', growthStage(1)).forEach((line, y) => line.forEach((color, x) => {
  if (!color) return
  tulip.fillStyle = color
  tulip.fillRect(x - 1, y, 1, 1)
}))

let [clock, last] = [0, performance.now()]
function play(now: number) {
  clock += ((now - last) / 1000) * speed
  last = now
  for (const { kind, pen } of live) {
    // Each blooms, stands a while, and leaves the grass bare for a moment.
    const t = clock % 2.3
    pen.clearRect(0, 0, 99, 99)
    if (t > 0.2) pen.drawImage(bloomPicture(kind, stepAt(kind, t - 0.2)), 0, 0)
  }
  burst(burstPen, clock % (CLOCK_SHOWS + 0.4))
  requestAnimationFrame(play)
}
requestAnimationFrame(play)
