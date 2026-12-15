// The garden's only sound: bells ringing as bees fly over them. Browsers allow sound only after a
// click or a key, so it starts with the first one.
import { NOTES } from './bells'
import type { SpeciesId } from './species'

const KEY = 'flower-game-sound'
/** How loud a bell is: soft, as a garden full of them rings all day. */
const LOUD = 0.07
/** What a bell's ring is made of: each overtone's pitch over the note's, its share, and seconds it lasts. */
const OVERTONES = [[1, 1, 1.6], [2.76, 0.3, 0.8], [5.4, 0.12, 0.35]]

export const sound = $state({ on: localStorage.getItem(KEY) !== 'off' })
let context: AudioContext | undefined

export function toggleSound() {
  sound.on = !sound.on
  localStorage.setItem(KEY, sound.on ? 'on' : 'off')
}

function wake() {
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
}
for (const kind of ['pointerdown', 'keydown']) window.addEventListener(kind, wake)

/** Ring a bell of this kind, if sound is on. */
export function ringBell(id: SpeciesId) {
  const note = NOTES[id]
  if (!note || !sound.on || document.hidden || context?.state !== 'running') return
  const now = context.currentTime
  for (const [over, share, lasts] of OVERTONES) {
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.frequency.value = note.pitch * over
    gain.gain.setValueAtTime(LOUD * share, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + lasts)
    tone.connect(gain).connect(context.destination)
    tone.start(now)
    tone.stop(now + lasts)
  }
}
