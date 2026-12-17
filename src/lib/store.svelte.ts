// The running garden: loads it, steps it every frame and saves it. With hundreds of puffs moving, the garden
// itself is a plain object the field draws from; panels read it through `view`, refreshed a few times a second.
import { SIDE, beAway, fillHive, isOpen, learn, lifeOf, newGarden, plantAgain, pullUp, sendQueen, sprout, setCell, step, type Garden, type News, type Plant } from './garden'
import type { Role } from './skills'
import { FAMILIES, SPECIES, familyOf, speciesIn, type FamilyId, type SpeciesId } from './species'
import { SKILLS, SLOTS, ranksFromShop, withRoots, type Ranks } from './skills'
import { chime } from './sound.svelte'

/** The garden has a save of its own: gardens from before it stay untouched under their old key. */
const SAVE_KEY = 'humblebee-garden-v1'
const BROKEN_KEY = 'humblebee-garden-v1-unread'
const SAVE_EVERY = 10
/** Seconds between two refreshes of the panels. */
const BEAT = 0.12
/** A gap longer than this is time away; a shorter one is played out. */
const AWAY_AFTER = 60

/** A garden from when the wind brought each new flower by itself: the families it has found grow in its meadow now. */
function withMeadow(old: Garden): Garden {
  const { 'keen-wind': keen = 0, ...had } = old.ranks as Record<string, number>
  if (keen) had['step-daisy'] = Math.min(5, keen)
  for (const f of new Set(old.codex.map(familyOf))) if (f !== 'daisy') had[`meadow-${f}`] = 1
  return { ...old, version: 3 as 5, ranks: had as Ranks }
}

/** Skills that were about seeds, and what they are for buds. */
const RENAMED: Record<string, string> = { 'seed-wind': 'eager-buds', 'seed-burst': 'bud-burst', 'last-bloom': 'self-open' }
/** A garden from when new flowers came from seeds: one flower of each kind stays. */
function withBuds(old: Garden): Garden {
  const { version, pollen, made, codex, unseen, nextWild, nextGust, nextRumble, shimmer, income, time, lastId, savedAt } = old
  void version
  const ranks: Record<string, number> = {}
  for (const [id, n] of Object.entries(old.ranks)) ranks[RENAMED[id] ?? id.replace(/^meadow-/, 'cross-')] = n
  const plots: Garden['plots'] = Array(SIDE * SIDE).fill(null)
  const first = new Map<string, Plant>()
  old.plots.forEach((p, at) => {
    if (!p) return
    if (!first.has(p.species)) first.set(p.species, (plots[at] = { species: p.species, grown: p.grown, fill: 0, waited: 0, since: p.since }))
  })
  const s: Garden = { ...newGarden(), pollen, made, codex, unseen, nextWild, nextGust, nextRumble, shimmer, income, time, lastId, savedAt, plots, ranks: ranks as Ranks }
  // Kinds found but no longer planted come back, as far as there is room: new ones grow from them.
  for (const id of codex) {
    const at = plots.findIndex((p, i) => !p && isOpen(s, i))
    if (!first.has(id) && at >= 0) plots[at] = sprout(id)
  }
  return s
}

/** A garden from before the honeycomb: 7 patches wide at most, its upgrades bought in a shop. */
function fromFirst(old: Garden & { ranks: Record<string, number> }): Garden {
  const plots: Garden['plots'] = Array(SIDE * SIDE).fill(null)
  old.plots.forEach((p, i) => (plots[(Math.floor(i / 7) + 1) * SIDE + (i % 7) + 1] = p))
  return { ...newGarden(), ...old, version: 2 as 5, plots, puffs: [], bees: [], ranks: ranksFromShop(old.ranks) }
}

/** Flowers the game no longer has: they looked too much like others. */
const GONE: Record<FamilyId, string[]> = {
  daisy: ['oxeye-daisy', 'golden-marguerite', 'painted-daisy', 'seaside-daisy', 'shasta-daisy'],
  tulip: ['rembrandt-tulip', 'zomerschoon'],
  rose: ['white-rose', 'tudor-rose'],
  lily: ['easter-lily', 'golden-rayed-lily'],
  bell: ['harebell', 'snakes-head'],
  iris: ['dutch-iris', 'gladwyn-iris', 'hungarian-iris', 'blue-flag', 'netted-iris', 'bearded-iris', 'copper-iris', 'siberian-iris', 'florentine-iris', 'mourning-iris'],
  orchid: ['ladys-slipper', 'vanilla-orchid', 'tiger-orchid', 'dove-orchid', 'blue-vanda', 'gold-of-kinabalu', 'darwins-orchid'],
}
/** Put the first flower of its family not found yet in the place of each that is gone. */
function withFewerFlowers(s: Garden) {
  for (const f of FAMILIES) {
    for (const old of GONE[f.id]) {
      const was = (s.codex as string[]).indexOf(old)
      if (was < 0) continue
      const next = speciesIn(f.id).find((x) => !s.codex.includes(x.id))
      if (next) s.codex[was] = next.id
      const p = s.plots.find((x) => (x?.species as string) === old)
      if (p && next) p.species = next.id
    }
  }
}

export function load(text: string | null): Garden | null {
  if (!text) return null
  const saved = JSON.parse(text)
  let s: Garden = saved.version === 1 ? fromFirst(saved) : saved
  if ((s.version as number) === 2) s = withMeadow(s)
  if ((s.version as number) === 3) s = withBuds(s)
  const before = saved.version < 5
  if ((s.version as number) === 4) s.version = 5
  if (s.version !== 5 || s.plots.length !== SIDE * SIDE) throw new Error('not a garden this game knows')
  s.pollinators ??= []
  s.scouts ??= []
  s.chains ??= {}
  s.lost ??= 0
  const known = new Set<string>(SPECIES.map((x) => x.id))
  withFewerFlowers(s)
  s.plots = s.plots.map((p) => (p && known.has(p.species) ? p : null))
  s.codex = s.codex.filter((id) => known.has(id))
  s.unseen = s.unseen.filter((id) => known.has(id))
  for (const p of s.plots) if (p) {
    if (p.bud && !known.has(p.bud)) delete p.bud
    // From when flowers had stars.
    delete (p as { stars?: number }).stars
  }
  withQueen(s)
  // The comb may have been laid out anew since: what was learned keeps its way back to the hive.
  // The grand garden was once an upgrade of its own; now it is the garden's third.
  const old = s.ranks as Record<string, number | undefined>
  if (old['grand-garden']) s.ranks.land = 3
  s.ranks = withRoots(Object.fromEntries(SKILLS.flatMap((x) => (s.ranks[x.id] ? [[x.id, Math.min(s.ranks[x.id]!, x.names.length)]] : []))))
  // Flowers once released pollen and had buds with nothing learned.
  if (before) Object.assign(s.ranks, { pollen: 1, buds: 1 })
  // The garden was once larger: what stood further out moves in.
  s.plots.forEach((p, at) => {
    if (!p || isOpen(s, at)) return
    const free = s.plots.findIndex((x, i) => !x && isOpen(s, i))
    if (free >= 0) s.plots[free] = p
    s.plots[at] = null
  })
  return s
}

/**
 * A garden from before the hive had cells: a queen comes with a hive big enough for the bees it had, each bee
 * given a cell of its own and a life, spread out so they do not all die at once.
 */
function withQueen(s: Garden) {
  const old = s.queen as unknown as { cells?: unknown; wants?: Record<Role, number>; hatched?: Record<string, number> } | undefined
  if (old?.cells) return
  const ranks = s.ranks as Record<string, number>
  const hatched = old?.hatched ?? {}
  // The comb's bees, and the queen's, may not all have flown out yet.
  const had = old?.wants ?? {
    gatherers: Math.max(s.bees.length, (ranks.gatherers ?? 0) + (hatched.gatherers ?? 0)),
    pollinators: Math.max(s.pollinators.length, (ranks.pollinators ?? 0) + (hatched.pollinators ?? 0)),
    scouts: Math.max(s.scouts.length, (ranks.scouts ?? 0) + (hatched.scouts ?? 0)),
  }
  delete s.queen
  delete ranks.gatherers
  for (const gone of ['brood', 'royal-scent', 'royal-jelly']) delete ranks[gone]
  const all = had.gatherers + had.pollinators + had.scouts
  if (!all && !ranks.queen) return
  ranks.queen = 1
  if (!old?.wants) {
    const comb = SLOTS.findIndex((n) => n >= all)
    ranks.comb = comb < 0 ? SLOTS.length - 1 : comb
    if (had.pollinators) ranks.pollinators = 1
    if (had.scouts) ranks.scouts = 1
  }
  const room = SLOTS[ranks.comb ?? 0]
  const cells: (Role | null)[] = [...Array(had.scouts).fill('scouts'), ...Array(had.pollinators).fill('pollinators'), ...Array(had.gatherers).fill('gatherers')].slice(0, room).reverse()
  while (cells.length < room) cells.push('gatherers')
  s.queen = { cells, raising: 0, nuptialRest: 0, royalRest: 0 }
  // The bees there are keep flying: each moves into a cell of its kind.
  for (const [role, bees] of [['gatherers', s.bees], ['pollinators', s.pollinators], ['scouts', s.scouts]] as const) {
    const mine = cells.flatMap((r, k) => (r === role ? [k] : []))
    bees.splice(mine.length)
    bees.forEach((b, k) => (b.cell = mine[k]))
  }
  fillHive(s)
  const bees = [...s.bees, ...s.pollinators, ...s.scouts]
  bees.forEach((b, k) => (b.life = lifeOf(s) * (0.3 + (0.7 * (k + 1)) / bees.length)))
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
export const ui = $state({ beat: 0, hover: -1, selected: -1, /** The patch whose flower is in the hand, and the one whose flower is pulled up if asked again. */ moving: -1, pulling: -1, /** A new flower is still on its way to its patch: its card waits. */ leaping: false, away: null as { pollen: number; seconds: number } | null })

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

/** The patch of the flower the keys mean: the one pointed at, or else the one picked. */
export const meant = () => [ui.moving, ui.hover, ui.selected].find((at) => game.plots[at]) ?? -1

/** Take a flower in the hand, to be put down with the next click; or put it back. */
export function pickUp(at: number) {
  stopPulling()
  ui.moving = ui.moving >= 0 || !game.plots[at] ? -1 : at
  if (ui.moving >= 0) ui.selected = at
}

let patience: ReturnType<typeof setTimeout> | undefined
export function stopPulling() {
  clearTimeout(patience)
  ui.pulling = -1
}
/** Pull up a flower: the first time only asks, the second time soon after does it. */
export function pull(at: number) {
  if (!game.plots[at]) return
  ui.moving = -1
  if (ui.pulling !== at) {
    stopPulling()
    ui.selected = ui.pulling = at
    patience = setTimeout(stopPulling, 3000)
    return
  }
  stopPulling()
  pullUp(game, at)
  ui.selected = -1
  chime('pop')
  refresh()
}

/** Send the queen on one of her flights. */
export function flyQueen(kind: 'nuptial' | 'royal') {
  if (sendQueen(game, kind, news)) refresh()
}

/** Give a cell of the hive to another kind of bee, or none. */
export function giveCell(cell: number, role: Role | null) {
  if (!setCell(game, cell, role)) return
  chime('plant')
  refresh()
}

/** Plant a flower again that was pulled up. */
export function replant(id: SpeciesId): boolean {
  const at = plantAgain(game, id)
  if (at < 0) return false
  ui.selected = at
  chime('plant')
  refresh()
  return true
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
  ui.selected = ui.moving = -1
  stopPulling()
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
