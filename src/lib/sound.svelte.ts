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
  plant: { notes: [392, 523.3], apart: 0.07, loud: 0.05 },
  buy: { notes: [523.3, 784], apart: 0.07, loud: 0.04 },
  found: { notes: [523.3, 659.3, 784, 1046.5], apart: 0.1, loud: 0.07 },
}
/** Catching pollen plays a note of a five-note scale, so quick catching sounds like a tune. */
const SCALE = [523.3, 587.3, 659.3, 784, 880, 1046.5]

/** The bells' notes, row by row from the top: a major scale from D5 down to C4, so a column of bells is a chord. */
export const BELL_NOTES = [587.3, 523.3, 493.9, 440, 392, 349.2, 329.6, 293.7, 261.6]

/** A bell rings: its note, and the faint, high overtone that makes a bell sound like one, dying away slowly. */
export function ring(row: number) {
  if (!sound.on || document.hidden) return
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  const at = context.currentTime
  for (const [times, loud] of [[1, 0.06], [2, 0.02], [2.76, 0.012]]) {
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.type = 'sine'
    tone.frequency.value = BELL_NOTES[row] * times
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(loud, at + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.6 / times)
    tone.connect(gain).connect(context.destination)
    tone.start(at)
    tone.stop(at + 1.7)
  }
}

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
