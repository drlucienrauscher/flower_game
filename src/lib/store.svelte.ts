// The running garden: loads it, steps it every frame and saves it. With hundreds of puffs moving, the garden
// itself is a plain object the field draws from; panels read it through `view`, refreshed a few times a second.
import { SIDE, beAway, learn, newGarden, step, type Garden, type News } from './garden'
import { SPECIES } from './species'
import { ranksFromShop } from './skills'
import { chime } from './sound.svelte'

/** The garden has a save of its own: gardens from before it stay untouched under their old key. */
const SAVE_KEY = 'humblebee-garden-v1'
const BROKEN_KEY = 'humblebee-garden-v1-unread'
const SAVE_EVERY = 10
/** Seconds between two refreshes of the panels. */
const BEAT = 0.12
/** A gap longer than this is time away; a shorter one is played out. */
const AWAY_AFTER = 60

/** A garden from before the honeycomb: 7 patches wide at most, its upgrades bought in a shop. */
function fromFirst(old: Garden & { ranks: Record<string, number> }): Garden {
  const plots: Garden['plots'] = Array(SIDE * SIDE).fill(null)
  old.plots.forEach((p, i) => (plots[(Math.floor(i / 7) + 1) * SIDE + (i % 7) + 1] = p))
  const seeds = old.seeds.map((x) => ({ ...x, x: x.x + 1, y: x.y + 1 }))
  return { ...newGarden(), ...old, version: 2, plots, seeds, puffs: [], bees: [], ranks: ranksFromShop(old.ranks) }
}

export function load(text: string | null): Garden | null {
  if (!text) return null
  const saved = JSON.parse(text)
  const s: Garden = saved.version === 1 ? fromFirst(saved) : saved
  if (s.version !== 2 || s.plots.length !== SIDE * SIDE) throw new Error('not a garden this game knows')
  const known = new Set<string>(SPECIES.map((x) => x.id))
  s.plots = s.plots.map((p) => (p && known.has(p.species) ? p : null))
  s.seeds = s.seeds.filter((x) => known.has(x.species))
  s.codex = s.codex.filter((id) => known.has(id))
  s.unseen = s.unseen.filter((id) => known.has(id))
  if (s.hand && !known.has(s.hand)) s.hand = null
  return s
}

function loadOrNew(): Garden {
  const text = localStorage.getItem(SAVE_KEY)
  try {
    return load(text) ?? newGarden()
  } catch {
    // Keep what could not be read, so it is not lost.
    localStorage.setItem(BROKEN_KEY, text!)
    return newGarden()
  }
}

export const game: Garden = loadOrNew()

/** What the player points at and has picked, and how often the panels have been refreshed. */
export const ui = $state({ beat: 0, hover: -1, selected: -1, away: null as { pollen: number; seconds: number } | null })

/** Read the garden in a component: runs again at every refresh. */
export function view<T>(read: (s: Garden) => T): T {
  void ui.beat
  return read(game)
}
export const refresh = () => ui.beat++

/** What has happened since the field last looked. */
export const news: News[] = []

/** Learn a cell of the honeycomb. */
export function learnCell(id: string) {
  if (learn(game, id)) chime('buy')
  refresh()
}

export function dismissDiscovery() {
  game.unseen.shift()
  refresh()
}

export function save() {
  game.savedAt = Date.now()
  localStorage.setItem(SAVE_KEY, JSON.stringify(game))
}

export function resetGame() {
  Object.assign(game, newGarden())
  ui.selected = -1
  ui.away = null
  save()
  refresh()
}

function comeBack(seconds: number) {
  const pollen = beAway(game, seconds)
  if (pollen >= 1) ui.away = { pollen, seconds }
}

/** Start the garden; returns how to stop it. */
export function startLoop(): () => void {
  if (game.savedAt) {
    const seconds = (Date.now() - game.savedAt) / 1000
    if (seconds > AWAY_AFTER) comeBack(seconds)
  }
  let last = performance.now()
  let [sinceBeat, sinceSave] = [0, 0]
  let frame = requestAnimationFrame(function loop(now) {
    frame = requestAnimationFrame(loop)
    const dt = Math.max(0, (now - last) / 1000)
    last = now
    if (dt > AWAY_AFTER) comeBack(dt)
    else for (let left = dt; left > 0; left -= 0.1) step(game, Math.min(0.1, left), Math.random, news)
    if ((sinceBeat += dt) >= BEAT) {
      sinceBeat = 0
      refresh()
    }
    if ((sinceSave += dt) >= SAVE_EVERY) {
      sinceSave = 0
      save()
    }
  })
  const leaving = () => document.hidden && save()
  document.addEventListener('visibilitychange', leaving)
  window.addEventListener('pagehide', save)
  return () => {
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange', leaving)
    window.removeEventListener('pagehide', save)
  }
}
