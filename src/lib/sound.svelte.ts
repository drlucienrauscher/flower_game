// Small soft sounds for what the player does. Browsers allow sound only after a click or a key, and every
// sound here answers one.
const KEY = 'flower-game-sound'

export const sound = $state({ on: localStorage.getItem(KEY) !== 'off' })
let context: AudioContext | undefined

export function toggleSound() {
  sound.on = !sound.on
  localStorage.setItem(KEY, sound.on ? 'on' : 'off')
}

/** Notes of each sound (Hz), how long after one another they come, and how loud they are. */
const SOUNDS = {
  catch: { notes: [], apart: 0, loud: 0.025 },
  gold: { notes: [1046.5, 1318.5], apart: 0.06, loud: 0.05 },
  pop: { notes: [392, 587.3, 784], apart: 0.04, loud: 0.04 },
  seed: { notes: [659.3], apart: 0, loud: 0.05 },
  plant: { notes: [392, 523.3], apart: 0.07, loud: 0.05 },
  buy: { notes: [523.3, 784], apart: 0.07, loud: 0.04 },
  star: { notes: [784, 987.8, 1318.5], apart: 0.08, loud: 0.05 },
  found: { notes: [523.3, 659.3, 784, 1046.5], apart: 0.1, loud: 0.07 },
}
/** Catching pollen plays a note of a five-note scale, so quick catching sounds like a tune. */
const SCALE = [523.3, 587.3, 659.3, 784, 880, 1046.5]

export function chime(kind: keyof typeof SOUNDS) {
  if (!sound.on || document.hidden) return
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  const { notes, apart, loud } = SOUNDS[kind]
  const tune = notes.length ? notes : [SCALE[Math.floor(Math.random() * SCALE.length)]]
  tune.forEach((pitch, k) => {
    const at = context!.currentTime + k * apart
    const tone = context!.createOscillator()
    const gain = context!.createGain()
    tone.type = 'triangle'
    tone.frequency.value = pitch
    gain.gain.setValueAtTime(loud, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35)
    tone.connect(gain).connect(context!.destination)
    tone.start(at)
    tone.stop(at + 0.35)
  })
}
