// The running garden: loads it, steps it every frame and saves it. With hundreds of puffs moving, the garden
// itself is a plain object the field draws from; panels read it through `view`, refreshed a few times a second.
import { SIDE, beAway, grow, isOpen, learn, letGo, sow, newGarden, newWeather, plantAgain, pullUp, sendQueen, sprout, step, type Garden, type News, type Plant } from './garden'
import { ROLES, cellsOf, levelOf, type Role } from './skills'
import { FAMILIES, SPECIES, familyOf, speciesIn, type FamilyId, type SpeciesId } from './species'
import { SKILLS, ranksFromShop, withRoots, type Ranks } from './skills'
import { chime } from './sound.svelte'
import { showcase } from './showcase'

/** The garden has a save of its own: gardens from before it stay untouched under their old key. ?garden=<name> in the address plays another garden, with a save of its own; a family's name starts its showcase. */
const NAMED = new URLSearchParams(location.search).get('garden')
const SAVE_KEY = NAMED ? `humblebee-garden-v1-${NAMED}` : 'humblebee-garden-v1'
const BROKEN_KEY = `${SAVE_KEY}-unread`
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
  const { version, pollen, made, codex, unseen, nextWild, nextGust, shimmer, income, time, lastId, savedAt } = old
  void version
  const ranks: Record<string, number> = {}
  for (const [id, n] of Object.entries(old.ranks)) ranks[RENAMED[id] ?? id.replace(/^meadow-/, 'cross-')] = n
  const plots: Garden['plots'] = Array(SIDE * SIDE).fill(null)
  const first = new Map<string, Plant>()
  old.plots.forEach((p, at) => {
    if (!p) return
    if (!first.has(p.species)) first.set(p.species, (plots[at] = { species: p.species, grown: p.grown, fill: 0, waited: 0, since: p.since }))
  })
  const s: Garden = { ...newGarden(), pollen, made, codex, unseen, nextWild, nextGust, shimmer, income, time, lastId, savedAt, plots, ranks: ranks as Ranks }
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
  bell: ['harebell', 'snakes-head', 'canterbury-bells'],
  iris: ['black-iris', 'dutch-iris', 'gladwyn-iris', 'hungarian-iris', 'blue-flag', 'netted-iris', 'bearded-iris', 'copper-iris', 'siberian-iris', 'florentine-iris', 'mourning-iris'],
}
/**
 * Put the first flower of its family not found yet in the codex in the place of each that is gone (or let it go, if
 * all are found), and in every patch where one grew, the family's finest.
 */
function withFewerFlowers(s: Garden) {
  for (const f of FAMILIES) {
    for (const old of GONE[f.id]) {
      for (const p of s.plots) if ((p?.species as string) === old) p!.species = speciesIn(f.id).at(-1)!.id
      const was = (s.codex as string[]).indexOf(old)
      if (was < 0) continue
      const next = speciesIn(f.id).find((x) => !s.codex.includes(x.id))
      if (next) s.codex[was] = next.id
      else s.codex.splice(was, 1)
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
  s.drifts ??= []
  s.wishes ??= {}
  s.scouts ??= []
  s.powers ??= {}
  s.chimes = []
  // What was caught before the codex kept pollen: the meadow's, and each family in bloom.
  s.pollens ??= ['wild', ...new Set(s.plots.flatMap((p) => (p ? [familyOf(p.species)] : [])))]
  delete (s as { chains?: unknown }).chains
  s.lost ??= 0
  s.weather ??= newWeather()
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
  withoutCells(s)
  // The comb may have been laid out anew since: what was learned keeps its way back to the hive.
  // The grand garden was once an upgrade of its own; now it is the garden's third.
  const old = s.ranks as Record<string, number | undefined>
  if (old['grand-garden']) s.ranks.land = 3
  // Forest soil came in as the third soil: a garden from before it keeps the soil it had.
  s.fixes ??= []
  if (!s.fixes.includes('forest-soil')) {
    if ((s.ranks.soil ?? 0) >= 3) s.ranks.soil! += 1
    s.fixes.push('forest-soil')
  }
  // From when every kind of a family grew side by side: the family grows the finest kind of it found, everywhere.
  if (!Object.keys(old).some((k) => k.startsWith('kind-'))) {
    for (const f of FAMILIES) {
      const best = Math.max(-1, ...speciesIn(f.id).map((x, k) => (s.codex.includes(x.id) ? k : -1)))
      if (best > 0) old[`kind-${f.id}`] = best
    }
  }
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
 * A garden from when the queen raised every bee in cells of the hive: as many bees of each kind as it had cells for
 * them are bought, and the queen, who comes much later now, leaves with her comb.
 */
function withoutCells(s: Garden) {
  const ranks = s.ranks as Record<string, number>
  const old = s.queen as unknown as { cells?: (Role | null)[]; nuptialRest?: number } | undefined
  if (old?.cells) {
    for (const role of ROLES) {
      const want = old.cells.filter((r) => r === role).length
      const all = cellsOf(role)
      let n = 0
      while (n < all && levelOf(role, n) < want) n++
      if (n) ranks[role] = n
      else delete ranks[role]
    }
    for (const gone of ['queen', 'comb', 'long-life', 'busy-queen', 'nuptial', 'royal-flight']) delete ranks[gone]
    delete s.queen
  } else if (s.queen && old?.nuptialRest === undefined) s.queen = { nuptialRest: 0, royalRest: 0 }
  for (const bees of [s.bees, s.pollinators, s.scouts] as object[][]) for (const b of bees) {
    delete (b as { life?: number }).life
    delete (b as { cell?: number }).cell
  }
}

function loadOrNew(): Garden {
  const text = localStorage.getItem(SAVE_KEY)
  try {
    return load(text) ?? (NAMED ? showcase(NAMED) : null) ?? newGarden()
  } catch {
    // Keep what could not be read, so it is not lost.
    localStorage.setItem(BROKEN_KEY, text!)
    return newGarden()
  }
}

export const game: Garden = loadOrNew()

/** What the player points at and has picked, and how often the panels have been refreshed. */
export const ui = $state({ beat: 0, hover: -1, selected: -1, /** The patch whose flower is in the hand, and the one whose flower is pulled up if asked again. */ moving: -1, pulling: -1, /** A new flower is still on its way to its patch: its card waits. */ leaping: false, away: null as { pollen: number; seconds: number } | null, /** Everything stands still: no time passes in the garden. */ paused: false, /** The drifting seed in the hand, and the flower it may take the place of. */ carrying: 0, replacing: null as { seed: number; at: number } | null, /** The free patch whose flower is being chosen. */ wishing: -1 })

/** Read the garden in a component: runs again at every refresh. */
export function view<T>(read: (s: Garden) => T): T {
  void ui.beat
  return read(game)
}
export const refresh = () => ui.beat++
/** The seed in the hand goes back to drifting, and plants itself soon. */
export function releaseSeed() {
  if (ui.carrying) letGo(game, ui.carrying)
  ui.carrying = 0
  ui.replacing = null
  refresh()
}
/** The answer to whether the seed in the hand takes the place of the flower it was dropped on. */
export function replaceWithSeed(yes: boolean) {
  const ask = ui.replacing
  if (!ask) return
  if (!yes) return releaseSeed()
  pullUp(game, ask.at)
  sow(game, ask.seed, ask.at, news)
  ui.carrying = 0
  ui.replacing = null
  chime('plant')
  refresh()
}
/** Stop the garden, or let it run again. */
export function togglePause() {
  ui.paused = !ui.paused
  stopPulling()
  chime(ui.paused ? 'pause' : 'play')
  refresh()
}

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
  chime('pull')
  refresh()
}

/** Send the queen on one of her flights. */
export function flyQueen(kind: 'nuptial' | 'royal') {
  if (sendQueen(game, kind, news)) refresh()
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
  // Everything of the old garden goes, the queen and other things a new one has none of included.
  for (const key of Object.keys(game)) delete (game as unknown as Record<string, unknown>)[key]
  Object.assign(game, newGarden())
  ui.selected = ui.moving = ui.wishing = -1
  ui.carrying = 0
  ui.replacing = null
  ui.leaping = false
  news.length = 0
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
    if (ui.paused) {
      // Time stood still: a pause is never time away.
    } else if (dt > AWAY_AFTER) comeBack(dt)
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
