// Small soft sounds for all that happens in the garden, and a gentle tune under it, all made as they play: no files.
// Browsers allow sound only after a click or a key; the first one wakes it.
const KEY = 'humblebee-sound'

/** The kinds of music, to choose by ear, and none. */
export const STYLES = ['meadow', 'lofi', 'daydream'] as const
export type Style = (typeof STYLES)[number]
export const STYLE_NAMES: Record<Style, string> = { meadow: 'Meadow', lofi: 'Lo-fi', daydream: 'Daydream' }
/** How loud the sounds are and how loud the music, from 0 to 1, and which music plays. */
export const sound = $state(settings())
function settings(): { volume: number; music: number; style: Style } {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (STYLES.includes(s.style)) return { volume: +s.volume || 0, music: +s.music || 0, style: s.style }
  } catch {}
  // The old switches: sound on or off, music on or off.
  return { volume: localStorage.getItem('flower-game-sound') === 'off' ? 0 : 0.7, music: localStorage.getItem('humblebee-music') === 'off' ? 0 : 0.6, style: 'meadow' }
}
/** Keep the settings, and let the sounds and the music follow them at once. */
export function setSound(change: Partial<typeof sound>) {
  const restart = change.style && change.style !== sound.style
  Object.assign(sound, change)
  localStorage.setItem(KEY, JSON.stringify(sound))
  if (context && !hushed) sfx!.gain.setTargetAtTime(sound.volume, context.currentTime, 0.05)
  if (restart) [step, round] = [0, -1]
  playMusic(true)
}

let context: AudioContext | undefined
/** Where the sounds go, and where the music goes, each with its own loudness. */
let sfx: GainNode | undefined
let tune: GainNode | undefined
/** The music's warmth: a filter taking the edge off its highs. */
let warm: BiquadFilterNode | undefined
/** An echo for the music: a little room round it, more for some kinds of music than others. */
let echo: GainNode | undefined

function audio(): AudioContext {
  if (!context) {
    context = new AudioContext()
    sfx = context.createGain()
    sfx.gain.value = sound.volume
    sfx.connect(context.destination)
    tune = context.createGain()
    tune.gain.value = 0
    warm = context.createBiquadFilter()
    warm.type = 'lowpass'
    warm.frequency.value = 6000
    warm.connect(tune).connect(context.destination)
    // The echo: what is sent to it comes back a little later, softer and duller, again and again.
    echo = context.createGain()
    const delay = context.createDelay(1)
    delay.delayTime.value = 0.36
    const back = context.createGain()
    back.gain.value = 0.38
    const dull = context.createBiquadFilter()
    dull.type = 'lowpass'
    dull.frequency.value = 2000
    echo.connect(delay).connect(dull).connect(back).connect(delay)
    dull.connect(warm)
  }
  if (context.state === 'suspended') void context.resume()
  return context
}

/** Set once a newer copy of this code has taken over: this one stays silent for good. */
let hushed = false
const quiet = () => hushed || !sound.volume || document.hidden

/** A note: its pitch (Hz), when it starts, how long it rings and how loud; it may slide to another pitch. */
function note(pitch: number, at: number, long: number, loud: number, wave: OscillatorType = 'triangle', to?: number, out: AudioNode = sfx!) {
  const c = context!
  const tone = c.createOscillator()
  const gain = c.createGain()
  tone.type = wave
  tone.frequency.setValueAtTime(pitch, at)
  if (to) tone.frequency.exponentialRampToValueAtTime(to, at + long)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(loud, at + Math.min(0.02, long / 4))
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long)
  tone.connect(gain).connect(out)
  tone.start(at)
  tone.stop(at + long + 0.05)
}

let hiss: AudioBuffer | undefined
/** A breath of noise through a filter whose pitch moves: wind, rain, rumbling earth, rustling petals. */
function noise(at: number, long: number, loud: number, kind: BiquadFilterType, from: number, to = from, swell = 0.3, out: AudioNode = sfx!) {
  const c = context!
  if (!hiss) {
    hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = c.createBufferSource()
  src.buffer = hiss
  src.loop = true
  const filter = c.createBiquadFilter()
  filter.type = kind
  filter.Q.value = kind === 'bandpass' ? 1.2 : 0.7
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + long)
  const gain = c.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(loud, at + long * swell)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long)
  src.connect(filter).connect(gain).connect(out)
  src.start(at, Math.random())
  src.stop(at + long + 0.05)
}

/** Catching pollen plays a note of a five-note scale, so quick catching sounds like a tune. */
const SCALE = [523.3, 587.3, 659.3, 784, 880, 1046.5]
/** A run of notes, one after another. */
const run = (notes: number[], apart: number, loud: number, long = 0.35, wave: OscillatorType = 'triangle') => {
  const at = context!.currentTime
  notes.forEach((pitch, k) => note(pitch, at + k * apart, long, loud, wave))
}

/** Every sound of the garden. */
const SOUNDS = {
  catch: () => run([SCALE[Math.floor(Math.random() * SCALE.length)]], 0, 0.025),
  gold: () => run([1046.5, 1318.5], 0.06, 0.05),
  pop: () => run([392, 587.3, 784], 0.04, 0.04),
  plant: () => run([392, 523.3], 0.07, 0.05),
  buy: () => run([523.3, 784], 0.07, 0.04),
  found: () => run([523.3, 659.3, 784, 1046.5], 0.1, 0.07),
  /** A new flower springs up from a bud: a little rising slide. */
  sprout: () => note(440, context!.currentTime, 0.25, 0.035, 'sine', 880),
  /** Pulled up: two notes going down. */
  pull: () => run([523.3, 349.2], 0.08, 0.045),
  /** A seed blows in from the meadow: high and airy. */
  seed: () => run([1568, 2093, 1760], 0.09, 0.02, 0.5, 'sine'),
  /** A bee calls: two soft notes, like a question. */
  call: () => run([659.3, 880], 0.11, 0.035, 0.35, 'sine'),
  /** The queen comes home: a fanfare over a long warm chord. */
  crowned: () => {
    for (const pitch of [261.6, 392, 523.3, 659.3]) note(pitch, context!.currentTime, 4, 0.02, 'sine')
    run([523.3, 659.3, 784, 1046.5, 784, 1046.5, 1318.5, 1568], 0.14, 0.05, 0.7)
  },
  /** A night bee gets away: a small sigh. */
  dawn: () => run([784, 587.3, 440], 0.12, 0.03, 0.5, 'sine'),
  /** A bee's present is taken: a sparkling run. */
  gift: () => run([784, 1046.5, 1318.5, 1568, 2093], 0.05, 0.04, 0.3, 'sine'),
  /** The garden shimmers: a glittering slide up. */
  shimmer: () => run([659.3, 784, 987.8, 1174.7, 1318.5, 1568, 1975.5], 0.04, 0.03, 0.5, 'sine'),
  /** A blossom opens: a soft bright chord, unfolding. */
  bloom: () => run([523.3, 659.3, 784, 987.8, 1174.7], 0.035, 0.03, 0.6, 'sine'),
  /** Spring sweeps over the garden: a warm breath of wind, and little bells climbing up through it. */
  wave: () => {
    noise(context!.currentTime, 2, 0.04, 'lowpass', 400, 1600, 0.5)
    run([392, 493.9, 587.3, 659.3, 784, 987.8, 1174.7, 1318.5, 1568], 0.13, 0.022, 0.7, 'sine')
  },
  /** A butterfly flies up: a light, skipping tune, and the flutter of its wings. */
  comet: () => {
    run([1046.5, 1318.5, 1174.7, 1568, 1318.5, 1760], 0.085, 0.022, 0.3, 'sine')
    for (let k = 0; k < 6; k++) noise(context!.currentTime + k * 0.1, 0.06, 0.012, 'bandpass', 1400, 900, 0.02)
  },
  /** A shimmering puff drifts in: two high glassy notes. */
  glimmer: () => run([1975.5, 2637], 0.14, 0.022, 0.7, 'sine'),
  /** The shimmer ends and its colours run home: the slide, back down. */
  homeward: () => run([1975.5, 1568, 1318.5, 987.8, 784, 659.3], 0.05, 0.03, 0.5, 'sine'),
  /** The bees bring their baskets home: a soft low hum. */
  home: () => note(196, context!.currentTime, 0.18, 0.012, 'sawtooth', 210),
  /** The queen's flight, and her royal one with a fanfare. */
  flight: () => run([392, 523.3, 659.3, 784], 0.12, 0.05, 0.5),
  royal: () => run([523.3, 659.3, 784, 1046.5, 784, 1046.5], 0.11, 0.055, 0.5),
  /** A gust of wind sweeps across. */
  gust: () => noise(context!.currentTime, 2.2, 0.05, 'bandpass', 300, 1400, 0.4),
  /** The earth shakes: a deep rumble, and the ground's low note. */
  quake: () => {
    const at = context!.currentTime
    noise(at, 1.6, 0.18, 'lowpass', 140, 60, 0.1)
    note(48, at, 1.4, 0.12, 'sine', 38)
  },
  /** Lightning: a sharp crack, and thunder rolling after it. */
  thunder: () => {
    const at = context!.currentTime
    noise(at, 0.25, 0.12, 'highpass', 1800, 600, 0.01)
    noise(at + 0.08, 2.6, 0.16, 'lowpass', 400, 70, 0.15)
  },
  /** Rain begins: a soft hiss of drops. */
  rain: () => noise(context!.currentTime, 12, 0.035, 'highpass', 2500, 4000, 0.15),
  /** The sunbeam comes: a warm chord swelling. */
  sun: () => {
    const at = context!.currentTime
    for (const pitch of [261.6, 329.6, 392, 523.3]) note(pitch, at, 2.4, 0.018, 'sine')
  },
  /** The powers: the daisies' ring of sun, light running from tulip to tulip or iris to iris, petals on the wind, a stream setting off. */
  daisy: () => run([659.3, 784, 987.8], 0.03, 0.03, 0.6, 'sine'),
  tulip: () => note(1318.5, context!.currentTime, 0.5, 0.025, 'sine', 2637),
  iris: () => note(987.8, context!.currentTime, 0.6, 0.025, 'sine', 1975.5),
  rose: () => {
    noise(context!.currentTime, 0.6, 0.025, 'bandpass', 1800, 3200, 0.3)
    note(880, context!.currentTime, 0.3, 0.015, 'sine')
  },
  lily: () => note(1200, context!.currentTime, 0.35, 0.05, 'sine', 500),
  /** An orchid's spark sets off: a light flutter upwards. */
  orchid: () => run([1046.5, 1318.5, 1568], 0.05, 0.018, 0.2, 'sine'),
  /** Panels open and close: a soft wooden tap. */
  open: () => note(660, context!.currentTime, 0.08, 0.03, 'square', 520),
  close: () => note(520, context!.currentTime, 0.08, 0.03, 'square', 400),
  /** Pause and play. */
  pause: () => run([659.3, 440], 0.09, 0.04),
  play: () => run([440, 659.3], 0.09, 0.04),
}
export type SoundId = keyof typeof SOUNDS

/** The least time between two of a sound, so a crowd of them is not a din. */
const GAP: Partial<Record<SoundId, number>> = { catch: 0.03, home: 0.6, daisy: 0.15, tulip: 0.15, iris: 0.15, rose: 0.15, lily: 0.15, sprout: 0.1, pop: 0.05 }
const last: Partial<Record<SoundId, number>> = {}

export function chime(kind: SoundId) {
  if (quiet()) return
  const c = audio()
  if (c.currentTime - (last[kind] ?? -9) < (GAP[kind] ?? 0)) return
  last[kind] = c.currentTime
  SOUNDS[kind]()
}

/**
 * The chord a column of bells plays, by the row of its lowest bell, as a step of the music's key (F major): F, Dm,
 * B flat, C, Gm, Am, F, Dm, C. Every chord is of the one key, so any garden of bells plays a song that sounds well.
 */
export const BELL_CHORDS = [0, 5, 3, 4, 1, 2, 0, 5, 4]

/**
 * A column of bells rings: one chord, its root low and its notes strummed gently upwards, each with soft overtones
 * dying away slowly. More bells make it fuller: a seventh with four, a ninth with five.
 */
let lastRoot = 0
export function chord(rows: number[]) {
  if (quiet() || !rows.length) return
  const c = audio()
  const root = BELL_CHORDS[Math.max(...rows)] ?? 0
  lastRoot = root
  const steps = [root - 7, ...[0, 2, 4, 6, 8].slice(0, Math.min(5, rows.length + 2)).map((k) => root + k)]
  steps.forEach((step, k) => {
    for (const [times, loud] of [[1, 0.028], [2, 0.005], [3, 0.002]]) note(hz(step) * times, c.currentTime + k * 0.035, 1.8 / times, loud, 'sine')
  })
}

/** A spark's lightning leaps to its k-th puff: a crackle and a bright note, each a step above the last, up the scale of the bells' last chord. */
export function leapNote(k: number) {
  if (quiet()) return
  const c = audio()
  noise(c.currentTime, 0.05, 0.05, 'highpass', 3000, 6000, 0.005)
  for (const [times, loud] of [[1, 0.03], [2, 0.008]]) note(hz(lastRoot + 5 + k) * times, c.currentTime, 0.35 / times, loud, 'triangle')
}

/** The k-th night bee of a shimmer is caught: the five-note scale, climbing on with every one. */
export function nightNote(k: number) {
  if (quiet()) return
  const c = audio()
  const steps = [0, 2, 4, 7, 9]
  const pitch = 392 * 2 ** ((steps[k % 5] + 12 * Math.min(3, Math.floor(k / 5))) / 12)
  for (const [times, loud] of [[1, 0.05], [2, 0.014], [3, 0.006]]) note(pitch * times, c.currentTime, 0.9 / times, loud, 'sine')
}

// --- The music ---

/** A voice of the music: a soft-edged note, placed left or right, with a little of it sent to the echo. */
function voice(pitch: number, at: number, long: number, loud: number, o: { wave?: OscillatorType; attack?: number; echoed?: number; detune?: number; pan?: number } = {}) {
  const c = context!
  const gain = c.createGain()
  const attack = o.attack ?? 0.01
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.linearRampToValueAtTime(loud, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(long, attack + 0.05))
  let out: AudioNode = gain
  if (o.pan) {
    const side = c.createStereoPanner()
    side.pan.value = o.pan
    out = gain.connect(side)
  }
  out.connect(warm!)
  if (o.echoed) {
    const send = c.createGain()
    send.gain.value = o.echoed
    out.connect(send).connect(echo!)
  }
  for (const cents of o.detune ? [-o.detune, o.detune] : [0]) {
    const tone = c.createOscillator()
    tone.type = o.wave ?? 'sine'
    tone.frequency.value = pitch
    tone.detune.value = cents
    tone.connect(gain)
    tone.start(at)
    tone.stop(at + long + attack + 0.1)
  }
}
/** A drum or a tick of noise, for the music. */
const hit = (at: number, long: number, loud: number, kind: BiquadFilterType, freq: number) => noise(at, long, loud, kind, freq, freq, 0.05, warm!)
/** A soft kick: a low note falling fast. */
function kick(at: number, loud: number) {
  const c = context!
  const tone = c.createOscillator()
  const gain = c.createGain()
  tone.frequency.setValueAtTime(120, at)
  tone.frequency.exponentialRampToValueAtTime(42, at + 0.14)
  gain.gain.setValueAtTime(loud, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
  tone.connect(gain).connect(warm!)
  tone.start(at)
  tone.stop(at + 0.35)
}
const chance = (p: number) => Math.random() < p
const pick = <T>(all: T[]) => all[Math.floor(Math.random() * all.length)]

/** All the music is in F major. A note is a step of its scale: 0 is F4, 1 is G4, 7 is F5, -7 is F3. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const hz = (step: number) => 349.23 * 2 ** ((12 * Math.floor(step / 7) + MAJOR[((step % 7) + 7) % 7]) / 12)
/** The notes of the chord built on a step: its root, third, fifth, seventh and ninth. */
const chordOf = (root: number, size = 3) => [0, 2, 4, 6, 8].slice(0, size).map((k) => root + k)
/** The chord note nearest a step, so a tune lands well on the beat. */
const nearest = (step: number, root: number) => {
  for (let d = 0; d < 4; d++) for (const s of [step - d, step + d]) if ([0, 2, 4].includes((((s - root) % 7) + 7) % 7)) return s
  return step
}

/** A tune of two bars: in each place a note (a step of the scale and how many places it lasts), or a rest. */
type Tune = ({ step: number; long: number } | null)[]
/**
 * A new tune: a walk up and down the scale between two steps, with notes most often on the beats. Each part of a
 * song keeps its tune for the whole time it plays, so it is heard again and known.
 */
function compose(places: number, perBeat: number, lo: number, hi: number, busy: number, leap = 0.2): Tune {
  const tune: Tune = Array(places).fill(null)
  let at = lo + Math.floor(Math.random() * (hi - lo))
  let last = -1
  for (let k = 0; k < places; k++) {
    const onBeat = k % perBeat === 0
    if (!chance(onBeat ? busy : busy * 0.45)) continue
    at += chance(leap) ? pick([-4, -3, 3, 4]) : pick([-2, -1, -1, 1, 1, 2])
    at = Math.max(lo, Math.min(hi, at))
    tune[k] = { step: at, long: 1 }
    if (last >= 0) tune[last]!.long = k - last
    last = k
  }
  if (last >= 0) tune[last]!.long = places - last
  return tune
}

/** A part of a song: its name, its chords (one a bar, round and round) and how many bars it lasts. */
interface Part {
  name: string
  bars: number
  chords: number[]
}
/** Where the music is now, for a song to play what belongs there. */
interface Moment {
  at: number
  beat: number
  /** The place in the bar, and the bar in the part. */
  step: number
  bar: number
  part: Part
  /** The root step of this bar's chord. */
  root: number
  /** The part's own tunes, made when it first plays. */
  tune: (name: string, make: () => Tune) => Tune
}
interface Song {
  bpm: number
  /** Places a beat is cut into. */
  steps: number
  warmth: number
  form: Part[]
  play: (m: Moment) => void
}
/**
 * A tune played over a bar: the bars come in twos, and every other pair answers the first by coming down a little,
 * as a question and its answer do.
 */
function tuneAt(m: Moment, tune: Tune, perBar: number) {
  const pair = Math.floor(m.bar / 2)
  const k = (m.bar % 2) * perBar + m.step
  const n = tune[k]
  if (!n) return null
  let step = n.step - (pair % 2 && m.bar % 2 ? 1 : 0)
  // On the beat the tune lands on a note of the chord.
  if (m.step % (perBar / 4) === 0) step = nearest(step, m.root)
  return { step, long: n.long }
}

/** The meadow: bees at work in the sun. A marimba rolling, a bouncing bass, a shaker, and a flute singing over it. */
const MEADOW: Song = {
  bpm: 112, steps: 2, warmth: 7000,
  form: [
    { name: 'intro', bars: 4, chords: [0, 4, 5, 3] },
    { name: 'a', bars: 8, chords: [0, 4, 5, 3, 0, 4, 3, 4] },
    { name: 'b', bars: 8, chords: [5, 3, 0, 4, 1, 3, 4, 4] },
    { name: 'a', bars: 8, chords: [0, 4, 5, 3, 0, 4, 3, 4] },
    { name: 'rest', bars: 4, chords: [3, 4, 2, 5] },
    { name: 'b', bars: 8, chords: [5, 3, 0, 4, 1, 3, 4, 4] },
    { name: 'a2', bars: 8, chords: [0, 4, 5, 3, 0, 4, 3, 0] },
  ],
  play(m) {
    const { at, beat, step: k, part, root } = m
    const name = part.name
    const chord = chordOf(root, 4)
    // The marimba: in the verses it rolls up and down the chord; in the middle part it skips on the off-beats.
    if (name === 'b') {
      if (k % 2) for (const s of chordOf(root).map((s) => s + 7)) voice(hz(s), at, 0.25, 0.012, { pan: -0.3 })
    } else if (name === 'rest') {
      if (k % 4 === 0) voice(hz(chord[k / 4 + 1] + 7), at, beat * 1.8, 0.022, { pan: -0.3, echoed: 0.4 })
    } else {
      const roll = (name === 'a2' && m.bar % 2 ? [3, 2, 1, 0, 1, 2, 3, 2] : [0, 1, 2, 3, 2, 1, 2, 3])[k]
      voice(hz(chord[roll] + 7), at, 0.32, 0.026, { pan: -0.3 })
      voice(hz(chord[roll] + 21), at, 0.05, 0.004, { pan: -0.3 })
    }
    if (name === 'intro') return
    // The bass: on the beat, and in the middle part bouncing up an octave between.
    if (name !== 'rest' && (k === 0 || k === 4)) voice(hz(root - 14), at, beat * 0.9, 0.06, { wave: 'triangle' })
    if (name === 'b' && (k === 3 || k === 7)) voice(hz(root - 7), at, beat * 0.4, 0.035, { wave: 'triangle' })
    if (name === 'rest' && k === 0) voice(hz(root - 14), at, beat * 4, 0.05)
    // A soft pad under the quiet part.
    if (name === 'rest' && k === 0) for (const s of chordOf(root)) voice(hz(s), at, beat * 4.2, 0.008, { attack: beat, detune: 6 })
    // The shaker, and a soft knock on the beat.
    if (k % 2) hit(at, 0.05, 0.012, 'highpass', 7000)
    if (name !== 'rest' && k % 4 === 2) hit(at, 0.08, 0.01, 'bandpass', 1200)
    // The flute: its own tune in each part, a third below it in the last verse.
    const tune = m.tune(name, () => (name === 'rest' ? compose(16, 2, 9, 14, 0.5) : compose(16, 2, name === 'b' ? 9 : 7, name === 'b' ? 16 : 13, 0.75)))
    const n = tuneAt(m, tune, 8)
    if (n) {
      const long = Math.min(n.long, 4) * (beat / 2)
      voice(hz(n.step), at, long + 0.15, 0.017, { attack: 0.05, echoed: 0.4, pan: 0.25 })
      voice(hz(n.step + 7), at, long, 0.002, { attack: 0.05, pan: 0.25 })
      if (name === 'a2') voice(hz(n.step - 2), at, long + 0.1, 0.01, { attack: 0.05, pan: -0.1 })
    }
  },
}

/** A plucked guitar string: bright at first, softening fast, as nylon strings do. */
function pluck(step: number, at: number, loud: number, pan: number) {
  voice(hz(step), at, 0.9, loud, { wave: 'triangle', attack: 0.004, pan })
  voice(hz(step) * 2, at, 0.18, loud * 0.35, { attack: 0.002, pan })
}
/** A bird far off in the grass: two or three quick chirps sliding up. */
function bird(at: number) {
  const c = context!
  const high = 2600 + Math.random() * 1400
  const pan = Math.random() * 1.4 - 0.7
  for (let k = 0, n = 2 + Math.floor(Math.random() * 2); k < n; k++) {
    const t = at + k * 0.11
    const tone = c.createOscillator()
    const gain = c.createGain()
    const side = c.createStereoPanner()
    side.pan.value = pan
    tone.frequency.setValueAtTime(high * 0.8, t)
    tone.frequency.exponentialRampToValueAtTime(high * 1.15, t + 0.06)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.006, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
    tone.connect(gain).connect(side).connect(echo!)
    side.connect(warm!)
    tone.start(t)
    tone.stop(t + 0.1)
  }
}

/** Where the chords are struck in each bar of four, so the hand never plays the same bar twice running. */
const STRUMS = [[0, 3], [1, 5], [0, 3, 6], [2, 5]]
/** The guitar's pattern over a bar: which note of the chord, low to high, in each place; -1 is a rest. */
const PICKING = [
  [0, 2, 4, 2, 3, 2, 4, -1],
  [0, 3, 2, 4, 1, 3, 2, 4],
]

/** Lo-fi in the meadow: laid back and swung. A guitar picking, soft jazzy keys, a dusty beat, birds and wind in the grass. */
const LOFI: Song = {
  bpm: 76, steps: 2, warmth: 2000,
  form: [
    { name: 'intro', bars: 2, chords: [0, 5] },
    { name: 'a', bars: 8, chords: [0, 5, 1, 4, 0, 5, 3, 4] },
    { name: 'b', bars: 8, chords: [3, 2, 1, 4, 3, 2, 5, 4] },
    { name: 'a2', bars: 8, chords: [0, 5, 1, 4, 0, 5, 3, 4] },
    { name: 'rest', bars: 4, chords: [3, 2, 1, 4] },
    { name: 'c', bars: 8, chords: [5, 3, 0, 4, 5, 3, 1, 4] },
    { name: 'a2', bars: 8, chords: [0, 5, 1, 4, 0, 5, 3, 0] },
  ],
  play(m) {
    const { beat, step: k, part, root, bar } = m
    const name = part.name
    // Every off-beat comes a little late: the swing.
    const at = m.at + (k % 2 ? beat * 0.14 : 0)
    const chord = chordOf(root, 5)
    // The guitar picks through the chord all the way, in two patterns, bar by bar.
    const p = PICKING[Math.floor(bar / 2) % 2][k]
    if (p >= 0 && !(name === 'rest' && k % 2)) pluck(p === 0 ? root - 7 : chord[p], at, 0.016, -0.35)
    // The keys: soft jazzy chords from the third to the ninth, struck where the bar's pattern says.
    if (name !== 'intro' && STRUMS[bar % 4].includes(k))
      chord.slice(1).forEach((s, j) => voice(hz(s + 7), at + j * 0.012, beat * 1.6, 0.007, { attack: 0.02, pan: 0.2 }))
    // The grass: birds now and then, and the wind rising through it at the start of a part.
    if (k === 0 && chance(name === 'rest' || name === 'intro' ? 0.6 : 0.25)) bird(at + Math.random() * beat * 2)
    if (k === 0 && bar === 0) noise(at, beat * 6, 0.012, 'bandpass', 500, 1100, 0.5, warm!)
    if (name === 'intro') return
    // The bass: the root, and a step towards the next chord at the end of the bar.
    const nextRoot = part.chords[(bar + 1) % part.chords.length]
    if (k === 0) voice(hz(root - 14), at, beat * 2.5, 0.055)
    if (k === 7 && name !== 'rest') voice(hz(nextRoot - 14 + (nextRoot > root ? -1 : 1)), at, beat * 0.5, 0.04)
    // The beat: soft and dusty, gone in the quiet part, with ghost notes and a little roll at the end of each part.
    if (name !== 'rest') {
      if (k === 0 || k === 5) kick(at, 0.08)
      if (k === 2 || k === 6) hit(at, 0.16, 0.018, 'bandpass', 1900)
      if (k === 7 && chance(0.4)) hit(at, 0.06, 0.006, 'bandpass', 2200)
      if (bar === part.bars - 1 && k >= 6) hit(at + beat * 0.25, 0.08, 0.009, 'bandpass', 2000)
      hit(at, 0.03, 0.004, 'highpass', 8000)
    }
    // The lead, a soft flute-like whistle: its own tune in every part, slow and high in the quiet one.
    const tune = m.tune(name, () => compose(16, 2, name === 'rest' ? 9 : 5, name === 'rest' ? 13 : name === 'c' ? 13 : 11, name === 'rest' ? 0.35 : name === 'a' ? 0.5 : 0.65))
    const n = tuneAt(m, tune, 8)
    if (n) voice(hz(n.step), at, Math.min(n.long, 3) * beat * 0.5 + 0.25, 0.015, { attack: 0.04, echoed: 0.35, pan: 0.3 })
    // A vibraphone answers now and then in the middle parts, high and far.
    if ((name === 'b' || name === 'c') && k === 4 && bar % 2) voice(hz(pick(chordOf(root)) + 14), at, beat * 2, 0.007, { echoed: 0.6, pan: -0.5 })
  },
}

/** The daydream: the first light, or the last. A breathing pad, a harp rippling through a long echo, bells singing slowly. */
const DAYDREAM: Song = {
  bpm: 70, steps: 4, warmth: 3800,
  form: [
    { name: 'dawn', bars: 4, chords: [0, 2, 3, 0] },
    { name: 'a', bars: 8, chords: [0, 2, 3, 4, 0, 2, 3, 4] },
    { name: 'b', bars: 8, chords: [5, 3, 1, 4, 5, 3, 0, 4] },
    { name: 'glow', bars: 8, chords: [3, 0, 1, 5, 3, 0, 4, 4] },
    { name: 'a', bars: 8, chords: [0, 2, 3, 4, 0, 2, 3, 4] },
    { name: 'dusk', bars: 4, chords: [3, 2, 1, 0] },
  ],
  play(m) {
    const { at, beat, step: k, part, root, bar } = m
    const name = part.name
    const quiet = name === 'dawn' || name === 'dusk'
    // The pad swells in slowly at each chord, wider in the glow; the low note under it.
    if (k === 0) {
      for (const s of chordOf(root, 4)) voice(hz(s), at, beat * 4.6, quiet ? 0.011 : 0.009, { attack: beat * 1.2, detune: name === 'glow' ? 12 : 7 })
      voice(hz(root - 14), at, beat * 4, 0.04, { attack: beat * 0.5 })
    }
    // The harp: slow at dawn and dusk, rippling up and down in the verses, leaping in the middle, high in the glow.
    const run = [...chordOf(root, 4), ...chordOf(root, 4).map((s) => s + 7)]
    let s: number | undefined
    if (quiet) {
      if (k % 4 === 0 && chance(0.8)) s = run[name === 'dusk' ? 7 - ((bar * 4 + k / 4) % 8) : (bar * 4 + k / 4) % 8] + 7
    } else if (name === 'b') {
      s = [0, 2, 4, 7, 5, 2, 4, 1, 0, 2, 4, 7, 6, 4, 3, 1].map((j) => run[j])[k] + 7
    } else {
      const up = Math.floor(k / 8) % 2 === 0
      s = (up ? run[k % 8] : run[7 - (k % 8)]) + (name === 'glow' ? 14 : 7)
    }
    if (s !== undefined) voice(hz(s), at, beat * 1.4, quiet ? 0.013 : 0.01, { echoed: 0.6, attack: 0.005, pan: Math.sin(k * 0.8) * 0.5 })
    // The bells: a slow tune of their own in the middle part and the glow, with soft overtones.
    if (name === 'b' || name === 'glow') {
      const tune = m.tune(name, () => compose(32, 4, 7, 14, 0.5, 0.1))
      const n = tuneAt(m, tune, 16)
      if (n) {
        const long = Math.min(n.long, 8) * (beat / 4) + 0.8
        voice(hz(n.step), at, long, 0.016, { echoed: 0.5, attack: 0.02, pan: 0.2 })
        voice(hz(n.step) * 2, at, long / 2, 0.003, { pan: 0.2 })
      }
    }
    // Now and then a high sparkle, as light on dew.
    if (name === 'glow' && k === 10 && chance(0.4)) voice(hz(pick(chordOf(root)) + 21), at, 1.2, 0.004, { echoed: 0.8, pan: -0.6 })
  },
}
const MUSIC: Record<Style, Song> = { meadow: MEADOW, lofi: LOFI, daydream: DAYDREAM }

let timer: ReturnType<typeof setInterval> | undefined
/** When the next place falls, and how many places have passed since the song began. */
let next = 0
let step = 0
/** The tunes made for this time through the song; a new time through, new tunes. */
let tunes = new Map<string, Tune>()
let round = -1

function schedule() {
  const c = context!
  const song = MUSIC[sound.style]
  const beat = 60 / song.bpm
  const perBar = song.steps * 4
  const long = song.form.reduce((a, p) => a + p.bars, 0)
  warm!.frequency.setTargetAtTime(song.warmth, c.currentTime, 0.3)
  while (next < c.currentTime + 0.4) {
    const bars = Math.floor(step / perBar)
    if (Math.floor(bars / long) !== round) [round, tunes] = [Math.floor(bars / long), new Map()]
    let bar = bars % long
    const part = song.form.find((p) => (bar < p.bars ? true : ((bar -= p.bars), false)))!
    const tune = (name: string, make: () => Tune) => tunes.get(name) ?? tunes.set(name, make()).get(name)!
    song.play({ at: next, beat, step: step % perBar, bar, part, root: part.chords[bar % part.chords.length], tune })
    next += beat / song.steps
    step++
  }
}

/** Start the music, or let it fade away. It plays only while it is turned up and the page is seen. */
export function playMusic(on: boolean) {
  const want = on && sound.music > 0 && !document.hidden
  if (hushed || (!context && !want)) return
  const c = audio()
  tune!.gain.cancelScheduledValues(c.currentTime)
  tune!.gain.setTargetAtTime(want ? sound.music : 0, c.currentTime, 0.3)
  if (want && !timer) {
    next = Math.max(next, c.currentTime + 0.1)
    timer = setInterval(schedule, 100)
  } else if (!want && timer) {
    clearInterval(timer)
    timer = undefined
  }
}

// While the game is being worked on, a changed file can bring in a fresh copy of this code while the old one still
// plays. Only one may sound: each copy silences the one before it.
const page = globalThis as { humblebeeHush?: () => void }
page.humblebeeHush?.()
page.humblebeeHush = () => {
  hushed = true
  clearInterval(timer)
  void context?.close()
}
