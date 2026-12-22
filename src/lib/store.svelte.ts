// The running garden: loads it, steps it every frame and saves it. With hundreds of puffs moving, the garden
// itself is a plain object the field draws from; panels read it through `view`, refreshed a few times a second.
import { SIDE, beAway, isOpen, learn, newGarden, newWeather, sprout, step, type Garden, type News, type Plant } from './garden'
import { ALL_GREATS, cellsOf, levelOf } from './skills'
import { FAMILIES, SPECIES, familyOf, speciesIn, type FamilyId, type SpeciesId } from './species'
import { familiesInOrder, keptRanks, ranksFromShop, withRoots, type Ranks } from './skills'
import { POLLEN_KINDS, type PollenId } from './pollen'
import { chime } from './sound.svelte'
import { showcase } from './showcase'
import { intro } from './film.svelte'

/** The garden has a save of its own: gardens from before it stay untouched under their old key. ?garden=<name> in the address plays another garden, with a save of its own; a family's name starts its showcase. */
const ADDRESS = new URLSearchParams(location.search)
const NAMED = ADDRESS.get('garden')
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
  orchid: ['monkey-orchid', 'black-orchid'],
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
  // The garden lays itself out now: no patch is kept for a family, and no seed is carried.
  for (const gone of ['drifts', 'wishes']) delete (s as unknown as Record<string, unknown>)[gone]
  // Spring and butterflies on their way are not kept either.
  ;[s.waves, s.sunflowers, s.clocks, s.sprouts, s.leaps] = [[], [], [], [], []]
  s.scouts ??= []
  s.orchids ??= []
  s.masons ??= []
  s.emeralds ??= []
  // Calls and the night's game are not kept.
  for (const gone of ['call', 'night']) delete (s as unknown as Record<string, unknown>)[gone]
  // Carpenter bees once flew off into the meadow and came back; now they stay about the garden.
  for (const b of s.scouts) {
    b.doing = 'fly'
    for (const gone of ['t', 'tx', 'ty']) delete (b as unknown as Record<string, unknown>)[gone]
  }
  for (const b of [...s.orchids, ...s.masons, ...(s.nightBee ? [s.nightBee] : [])]) b.doing = 'seek'
  for (const b of s.emeralds) b.doing = 'glide'
  for (const b of s.pollinators) delete b.doing
  s.powers ??= {}
  s.chimes = []
  // The codex once kept pollen by the family it came from; now all of that is plain yellow.
  s.pollens = [...new Set((s.pollens ?? ['wild' as PollenId]).map((id) => (POLLEN_KINDS.some((k) => k.id === id) ? id : 'yellow')))]
  delete (s as { chains?: unknown }).chains
  s.lost ??= 0
  s.weather ??= newWeather()
  delete s.weather.eddies
  // The mason bee's trail made way for the circles.
  for (const gone of ['trail', 'circles', 'bouquet', 'song', 'drag']) delete (s as unknown as Record<string, unknown>)[gone]
  // What sunflower pollen gathered before it gilded flowers.
  delete (s as unknown as Record<string, unknown>).swirls
  const known = new Set<string>(SPECIES.map((x) => x.id))
  withFewerFlowers(s)
  s.plots = s.plots.map((p) => (p && known.has(p.species) ? p : null))
  s.codex = s.codex.filter((id) => known.has(id))
  s.unseen = s.unseen.filter((id) => known.has(id))
  for (const p of s.plots) if (p) {
    delete (p as { gilded?: number }).gilded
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
  // Lightning once came with the second and third cells of the rain: who had it keeps it. The rainbow is gone.
  if (!s.fixes.includes('lightning')) {
    if ((s.ranks.rain ?? 0) >= 2) s.ranks.lightning = s.ranks.rain
    s.fixes.push('lightning')
  }
  if (s.weather) delete (s.weather as unknown as Record<string, unknown>).rainbow
  // Powers once came round five times as often: their flowers' waits are spread out afresh, or they would all go off
  // together.
  if (!s.fixes.includes('calm-powers')) {
    for (const p of s.plots) delete p?.clock
    s.fixes.push('calm-powers')
  }
  // From when every kind of a family grew side by side: the family grows the finest kind of it found, everywhere.
  if (!Object.keys(old).some((k) => k.startsWith('kind-'))) {
    for (const f of FAMILIES) {
      const best = Math.max(-1, ...speciesIn(f.id).map((x, k) => (s.codex.includes(x.id) ? k : -1)))
      if (best > 0) old[`kind-${f.id}`] = best
    }
  }
  // The queen was once a cell like any other, and an Eternal queen the last; now she comes home last of all, to a garden with everything.
  if (!s.fixes.includes('bee-tree')) {
    if (!old.eternal) {
      delete old.queen
      delete s.queen
    } else for (const id of [...ALL_GREATS, 'queen' as const]) old[id] ||= 1
    s.fixes.push('bee-tree')
  }
  // Pollen dust and shared bloom made way for the bumblebee's buzz, in the same cells.
  if (!s.fixes.includes('buzz')) {
    const was: Record<string, string> = { 'dust-1': 'buzz-1', 'shared-bloom-1': 'deep-buzz-1', 'shared-bloom-2': 'deep-buzz-2' }
    if (old.dust) old.buzz = old.dust
    if (old['shared-bloom']) old['deep-buzz'] = old['shared-bloom']
    delete old.dust
    delete old['shared-bloom']
    for (const [from, to] of Object.entries(was)) if (s.paid?.[from] !== undefined) [s.paid[to], s.paid[from]] = [s.paid[from], undefined as unknown as number]
    if (s.paid) for (const id of Object.keys(was)) delete s.paid[id]
    for (const p of s.plots) delete p?.clock
    s.fixes.push('buzz')
  }
  // Flower pollen no longer turns golden: golden pollen and the sun on buds are gone, and pure gold grows from the sunbeam.
  // What was paid for them comes back.
  if (!s.fixes.includes('colour-ladder')) {
    const gone = ['golden-scent-1', 'golden-scent-2', 'self-open-1', 'self-open-2', 'self-open-3']
    if ((old.sunbeam ?? 0) < 2) gone.push('pure-gold-1', 'pure-gold-2')
    for (const id of gone) {
      s.pollen += s.paid?.[id] ?? 0
      delete s.paid?.[id]
    }
    delete old['golden-scent']
    delete old['self-open']
    if ((old.sunbeam ?? 0) < 2) delete old['pure-gold']
    s.fixes.push('colour-ladder')
  }
  // The seasons: earthquakes and shimmering pollen are gone, and there is one bee of each kind, each with its own game.
  // What was paid for what is gone comes back.
  if (!s.fixes.includes('seasons')) {
    const gone = Object.keys(s.paid ?? {}).filter((id) => {
      const [, skill, n] = id.match(/^(.*)-(\d+)$/) ?? []
      return ['quake', 'shimmer', 'long-shimmer', 'bright-shimmer'].includes(skill)
        || (['pollinators', 'scouts', 'orchid-bees', 'emerald-bees', 'mason-bees'].includes(skill) && Number(n) > 1)
    })
    for (const id of gone) {
      s.pollen += s.paid![id] ?? 0
      delete s.paid![id]
    }
    for (const id of ['quake', 'shimmer', 'long-shimmer', 'bright-shimmer']) delete old[id]
    for (const id of ['pollinators', 'scouts', 'orchid-bees', 'emerald-bees', 'mason-bees']) if ((old[id] ?? 0) > 1) old[id] = 1
    s.puffs = s.puffs.filter((p) => p.kind !== 'shimmer')
    for (const gone of ['comets', 'nextShimmer']) delete (s as unknown as Record<string, unknown>)[gone]
    if (s.weather) delete (s.weather as unknown as Record<string, unknown>).nextQuake
    s.fixes.push('seasons')
  }
  // Each kind of bee once had a time of its own, and cells to shorten it; now one clock counts for all of them. The best of
  // those cells turns it, and what was paid for the rest comes back.
  if (!s.fixes.includes('bee-clock')) {
    const quick = ['scout-trips', 'orchid-quick', 'mason-quick']
    const best = quick.reduce((a, b) => ((old[b] ?? 0) > (old[a] ?? 0) ? b : a))
    if (old[best]) old['bee-clock'] = old[best]
    for (const id of quick) {
      for (const n of [1, 2]) {
        const paid = s.paid?.[`${id}-${n}`]
        if (paid === undefined) continue
        if (id === best) s.paid![`bee-clock-${n}`] = paid
        else s.pollen += paid
        delete s.paid![`${id}-${n}`]
      }
      delete old[id]
    }
    s.fixes.push('bee-clock')
  }
  // Every bee's game is the hand's now: the cells that let a bee do without it are gone, and what was paid for them comes back.
  if (!s.fixes.includes('hand-games')) {
    for (const id of ['scout-self', 'orchid-self', 'mason-self']) {
      s.pollen += s.paid?.[`${id}-1`] ?? 0
      delete s.paid?.[`${id}-1`]
      delete old[id]
    }
    s.fixes.push('hand-games')
  }
  // An emerald bee works on the flowers she is brought to, and no longer on all she passes: how far she reaches is nothing now.
  if (!s.fixes.includes('emerald-reach')) {
    for (const n of [1, 2]) {
      s.pollen += s.paid?.[`emerald-wide-${n}`] ?? 0
      delete s.paid?.[`emerald-wide-${n}`]
    }
    delete old['emerald-wide']
    s.fixes.push('emerald-reach')
  }
  s.ranks = withRoots(keptRanks(s.ranks))
  // Opening a garden once forgot the order its great upgrades were bought in, and with it their small cells' prices.
  if (!s.fixes.includes('bought-order')) {
    s.ranks = familiesInOrder(s.ranks, [...new Set(s.codex.map(familyOf))])
    s.fixes.push('bought-order')
  }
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
  const old = s.queen as unknown as { cells?: (string | null)[]; flight?: { over?: number } } | undefined
  if (old?.cells) {
    for (const role of ['gatherers', 'pollinators', 'scouts'] as const) {
      const want = old.cells.filter((r) => r === role).length
      const all = cellsOf(role)
      let n = 0
      while (n < all && levelOf(role, n) < want) n++
      if (n) ranks[role] = n
      else delete ranks[role]
    }
    for (const gone of ['queen', 'comb', 'long-life', 'busy-queen', 'nuptial', 'royal-flight']) delete ranks[gone]
    delete s.queen
  } else if (s.queen && old?.flight?.over === undefined) s.queen = {}
  for (const bees of [s.bees, s.pollinators, s.scouts] as object[][]) for (const b of bees) {
    delete (b as { life?: number }).life
    delete (b as { cell?: number }).cell
  }
}

function loadOrNew(): Garden {
  const text = localStorage.getItem(SAVE_KEY)
  // A garden from before the bee tree is kept as it was beside the new one.
  if (text && !text.includes('"bee-tree"') && !localStorage.getItem(`${SAVE_KEY}-before-bee-tree`)) localStorage.setItem(`${SAVE_KEY}-before-bee-tree`, text)
  try {
    return load(text) ?? (NAMED ? showcase(NAMED) : null) ?? newGarden()
  } catch {
    // Keep what could not be read, so it is not lost.
    localStorage.setItem(BROKEN_KEY, text!)
    return newGarden()
  }
}

export const game: Garden = loadOrNew()

// The page opens with the starting screen. A garden named in the address is for trying things out and goes straight in, unless
// the address says &start.
if (!NAMED || ADDRESS.has('start')) Object.assign(intro, { scene: 'title', still: true, bare: true, room: true })

/** What the player points at and has picked, and how often the panels have been refreshed. */
export const ui = $state({ beat: 0, hover: -1, selected: -1, /** A new flower is still on its way to its patch: its card waits. */ leaping: false, away: null as { pollen: number; seconds: number } | null, /** Everything stands still: no time passes in the garden. */ paused: false })
/** Read the garden in a component: runs again at every refresh. */
export function view<T>(read: (s: Garden) => T): T {
  void ui.beat
  return read(game)
}
export const refresh = () => ui.beat++
/** Stop the garden, or let it run again. */
export function togglePause() {
  ui.paused = !ui.paused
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

export function dismissDiscovery() {
  game.unseen.shift()
  refresh()
}

export function save() {
  // Nothing happens in the garden before the player starts it: its save stays as it was.
  if (intro.still) return
  game.savedAt = Date.now()
  localStorage.setItem(SAVE_KEY, JSON.stringify(game))
}

export function resetGame() {
  // Everything of the old garden goes, the queen and other things a new one has none of included.
  for (const key of Object.keys(game)) delete (game as unknown as Record<string, unknown>)[key]
  Object.assign(game, newGarden())
  ui.selected = -1
  ui.leaping = false
  news.length = 0
  ui.away = null
  save()
  refresh()
}

function comeBack(seconds: number) {
  const pollen = beAway(game, seconds)
  if (pollen >= 1) ui.away = { pollen: pollen + (ui.away?.pollen ?? 0), seconds: seconds + (ui.away?.seconds ?? 0) }
}

/** Start the garden; returns how to stop it. */
export function startLoop(): () => void {
  if (game.savedAt) {
    const seconds = (Date.now() - game.savedAt) / 1000
    if (seconds > AWAY_AFTER) comeBack(seconds)
  }
  let last = performance.now()
  let [sinceBeat, sinceSave, waiting] = [0, 0, 0]
  let frame = requestAnimationFrame(function loop(now) {
    frame = requestAnimationFrame(loop)
    const dt = Math.max(0, (now - last) / 1000)
    last = now
    if (intro.still) waiting += dt
    else if (waiting) {
      // Long on the starting screen is time away.
      if (waiting > AWAY_AFTER) comeBack(waiting)
      waiting = 0
    }
    if (ui.paused || intro.still) {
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
