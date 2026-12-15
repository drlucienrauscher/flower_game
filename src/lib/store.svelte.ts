// Reactive wrapper around the game rules: holds state, runs the loop, saves and loads.
import { MAX_OFFLINE_SECONDS, formatNumber } from './economy'
import { beeFlight, tuneSlots, startOver, forgetLostBeds, discoveryMessage, hiveOn, newGame, newHive, nextPathSteps, pathSteps, seeDiscovery, setBeePath, tick, type Discovery, type Facing, type GameState, type Hive, type Outcome } from './game'
import { family, familyOf } from './species'
import { toBreakChapter, toDrawnPaths, toQuietGarden, toSteppedFlowers, toTendingClusters, toChapterLadder, withMeadowSeeds, withoutGoneSkills, withoutRoseBattles,
  giveFeederSkills, placeHiveForOldSave, refundRemovedHiveSkills, toCalledBird, toFixedHive, toGrowingPaths, toHiveTree, toNoStorage, toPollen, toDriftingSeeds, toBeePaths, toSpokedTree, toSpeciesCells, toPollenPrices, toEvenRanks, toSeedPuffs, toSeedingCell, toTetrisBeds, toSpreadingBreaks,
  toHoneyJar, toSeedFeeder, toWiderField, type OldState,
} from './legacy'

const SAVE_KEY = 'flower-game-save-v1'
/** Saves the game did not load as-is (migrated, unreadable, or reset), newest first. */
const BACKUP_KEY = 'flower-game-save-backups'
const MAX_BACKUPS = 5
const AUTOSAVE_MS = 10_000

/** Set when a save could not be kept (too old or unreadable); announced once the loop starts. */
let replacedOldSave = false // declared before `game` so loadOrNew() can set it

/** Honey refunded on load for hive skills taken out of the game; announced once the loop starts. */
let refundedHoney = 0 // declared before `game` so it can be set while loading
/** Honey an old save's coins and hives put into the jar, or null; announced once the loop starts. */
let jarFrom: number | null = null
/** Set when a version 20 save got its one fixed hive: the honey paid back for any other hives. */
let fixedFrom: number | null = null
/** Set when a save from the 5x5 field got the bigger one. */
let widened = false
/** Set when a save from before bees tended flowers was brought up to date: the honey its can paid back, or 0. */
let pathsFrom: number | null = null
/** Set when a version 23 save got the seed-fed feeder: the honey paid back for Far travellers. */
let feederFrom: number | null = null
let calledFrom: number | null = null
/** Set when a version 25 save came to the hive-centred garden: seeds the feeder gave back. */
let treeFrom: number | null = null
/** Set when a version 26 save lost its storage: where the stored flowers went. */
let storageTo: { planted: number; seeds: number } | null = null
/** Set when a version 28 save lost its foraging: the honeycombs that came back out of the tree. */
let seedsFrom: number | null = null
/** Set when a version 29 save lost its path skills: the honeycombs that came back out of the tree. */
let pathsBack: number | null = null
/** Set when a version 30 save got the spoked tree: the honeycombs that came back out of it. */
let combsBack: number | null = null
/** Set when a version 32 save lost its honeycombs: the pollen unused ones turned back into. */
let pricesBack: number | null = null
/** Set when a version 33 save had ranks past the new tops of Baskets or Tending bees: the pollen they came back as. */
let evenBack: number | null = null
/** Set when a version 34 save had seed heads or regrowing flowers: the seeds that went into the bag. */
let podsBagged: number | null = null
/** Set when a version 35 save was loaded: how many hives got Seeding free. */
let seedingGiven: number | null = null
/** Set when a version 36 save was loaded: beds became tetris shapes. */
let bedsChanged = false
/** Set when a version 37 save with tulips was loaded: the break now flows. */
let breaksChanged = false
/** Set when a version 38 save with tulips was loaded: the tulip chapter was rebuilt round the break. */
let tulipsChanged = false
/** What the quieter garden (version 40) paid back and planted, to tell once loaded. */
let quietChanged: { refund: number; planted: number; lost: number } | null = null
let pathsDrawn = false

/**
 * The page's one copy of the running game. While code is edited on the dev server, a reload can race
 * an edit and load this module twice (two ?t= versions), leaving half the page on each copy: a reset
 * then cleared the header but not the field. Every copy of the module shares this object instead.
 */
const page = ((globalThis as { __bloomcraft?: PageState }).__bloomcraft ??= newPageState())

interface PageState {
  game: GameState
  pickedBee: { hive: number | null; k: number | null }
  /** The hive panel's open tab: the field shows the hive's path arrows only on Bees. */
  hiveView: { tab: 'hive' | 'bees' }
  /** A bee's path being drawn on the field, if any. */
  pathDraft?: PathDraft
  notices: Notice[]
  stopLoop: (() => void) | null
}

function newPageState(): PageState {
  const game = $state<GameState>(tidyLoaded(loadOrNew()))
  const pickedBee = $state<{ hive: number | null; k: number | null }>({ hive: null, k: null })
  const hiveView = newHiveView()
  const notices = $state<Notice[]>([])
  return { game, pickedBee, hiveView, notices, stopLoop: null }
}

export const game = page.game
// (A page kept open while the code changed under it.)
if ((game.version as number) === 41) toSteppedFlowers(game)
if ((game.version as number) === 42) toTendingClusters(game)
if ((game.version as number) === 43) toChapterLadder(game)

function tidyLoaded(loaded: GameState): GameState {
  const state = withMeadowSeeds(tidyOld(loaded))
  withoutGoneSkills(state)
  withoutRoseBattles(state)
  forgetLostBeds(state)
  return state
}

function tidyOld(loaded: GameState): GameState {
  if (loaded.version === 44) return loaded
  if ((loaded.version as number) === 43) {
    toChapterLadder(loaded)
    return loaded
  }
  const state = [41, 42].includes(loaded.version as number) ? loaded : toQuiet(loaded)
  if (![41, 42].includes(state.version as number)) {
    toDrawnPaths(state)
    if (state.hives.some((h) => h.bees.length)) pathsDrawn = true
  }
  if ((state.version as number) !== 42) toSteppedFlowers(state)
  toTendingClusters(state)
  toChapterLadder(state)
  return state
}

/** Version 40: no wasps, one seed in hand. */
function toQuiet(loaded: GameState): GameState {
  if ((loaded.version as number) === 40) return loaded
  return toQuietGarden_(toBreak(loaded))
}

/** Version 39: the tulip chapter. */
function toBreak(loaded: GameState): GameState {
  if ((loaded.version as number) === 39) return loaded
  const { state, had } = toBreakChapter(tidyOlder(loaded))
  if (had || state.codex.some((id) => familyOf(id) === 'tulip')) tulipsChanged = true
  return state
}

/** Version 40: no wasps, one seed in hand, Flower beds a cell. */
function toQuietGarden_(state: GameState): GameState {
  const out = toQuietGarden(state)
  if (out.refund || out.planted || out.lost) quietChanged = out
  return state
}

function tidyOlder(loaded: GameState): GameState {
  if ((loaded.version as number) === 38) return loaded
  if ((loaded.version as number) === 37) return toBreakSave(loaded)
  if ((loaded.version as number) === 36) return toBreakSave(toBedSave(loaded))
  if ((loaded.version as number) === 35) return toBreakSave(toBedSave(toSeedingSave(loaded)))
  if ((loaded.version as number) === 34) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(loaded))))
  if ((loaded.version as number) === 33) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(loaded)))))
  if ((loaded.version as number) === 32) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(loaded))))))
  if ((loaded.version as number) === 31) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(toSpeciesSave(loaded)))))))
  if ((loaded.version as number) === 30) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(toSpeciesSave(toCombSave(loaded))))))))
  if ((loaded.version as number) === 29) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(toSpeciesSave(toCombSave(toPathSave(loaded)))))))))
  if ((loaded.version as number) === 28) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(toSpeciesSave(toCombSave(toPathSave(toSeedSave(loaded))))))))))
  if ((loaded.version as number) === 27) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(toSpeciesSave(toCombSave(toPathSave(toSeedSave(toPollenSave(loaded)))))))))))
  if ((loaded.version as number) === 26) return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(toSpeciesSave(toCombSave(toPathSave(toSeedSave(toPollenSave(toStorageless(loaded))))))))))))
  // Version 19 had coins and honey in each hive: both go into the jar.
  let state = loaded as unknown as OldState
  if (state.version === 19) {
    state = toHoneyJar(state)
    jarFrom = state.honey
  }
  const version = state.version
  // Up to version 21 the field was 5x5; it is 7x7 now, with the old field in the middle.
  if (version < 22) {
    toWiderField(state)
    widened = true
  }
  // Version 20 could have up to four hives anywhere: one stays, fixed on the centre patch.
  if (version === 20) fixedFrom = toFixedHive(state)
  // Up to version 22 paths reached two patches: the hive keeps that as a free rank of Longer paths.
  if (version < 23) pathsFrom = toGrowingPaths(state)
  // Up to version 23 the feeder was bought, codex seeds cost honey, the bird's next family was a
  // chance and the gardener had a skill tree.
  if (version < 24) feederFrom = toSeedFeeder(state)
  // Version 24 filled the feeder with 3 seeds and birds came by themselves.
  if (version < 25) calledFrom = toCalledBird(state)
  refundedHoney = refundRemovedHiveSkills(state)
  giveFeederSkills(state)
  // Version 25 had patches to clear, the bird feeder and hive skills bought with honey.
  treeFrom = toHiveTree(state)
  return toBreakSave(toBedSave(toSeedingSave(toPuffSave(toEvenSave(toPriceSave(toSpeciesSave(toCombSave(toPathSave(toSeedSave(toPollenSave(toStorageless(state as unknown as GameState))))))))))))
}

/** Version 37 tulips broke beside roses or broken tulips as they bloomed: now the break flows. */
function toBreakSave(state: GameState): GameState {
  toSpreadingBreaks(state)
  if (state.codex.some((id) => id.endsWith('-tulip'))) breaksChanged = true
  return state
}

/** Version 36 beds were rows, squares and pairs: now each family's bed is a tetris shape. */
function toBedSave(state: GameState): GameState {
  toTetrisBeds(state)
  bedsChanged = true
  return state
}

/** Version 35 bees always pollinated: now it takes Seeding, given free to hives using the Blooms spoke. */
function toSeedingSave(state: GameState): GameState {
  seedingGiven = toSeedingCell(state)
  return state
}

/** Version 34 flowers went to seed: now they stay in bloom and let seeds drift off; seed heads become seeds. */
function toPuffSave(state: GameState): GameState {
  if (state.plots.some((f) => f && ('pod' in f || f.regrowing))) podsBagged = toSeedPuffs(state)
  else toSeedPuffs(state)
  return state
}

/** Version 33 had cells of 4 and 8 ranks: now every cell's ranks split its hexagon evenly. */
function toEvenSave(state: GameState): GameState {
  const back = toEvenRanks(state)
  if (back) evenBack = back
  return state
}

/** Version 32 made pollen into honeycombs for the tree: now skills cost pollen, and unused honeycombs turn back into it. */
function toPriceSave(state: GameState): GameState {
  const back = toPollenPrices(state)
  pricesBack ??= back
  return state
}

/** Version 31 bought bee species with pollen: now they are cells of the tree, given to hives that had them. */
function toSpeciesSave(state: GameState): GameState {
  toSpeciesCells(state)
  return state
}

/** Version 30 had a tree of rows: now it is a comb of six spokes, and every honeycomb but the Worker bee's comes back. */
function toCombSave(state: GameState): GameState {
  combsBack = toSpokedTree(state)
  return state
}

/** Version 29 bees flew the hive's paths: now each picks its own, and the path skills give their honeycombs back. */
function toPathSave(state: GameState): GameState {
  pathsBack = toBeePaths(state)
  return state
}

/** Version 27 hives started with a bee foraging daisies: they keep both as free skills. */
function toPollenSave(state: GameState): GameState {
  toPollen(state)
  return state
}

/** Version 28 hives foraged wild seeds: now seeds drift in, and the foraging skills give their honeycombs back. */
function toSeedSave(state: GameState): GameState {
  seedsFrom = toDriftingSeeds(state)
  return state
}

/** Version 26 had a storage for grown flowers: they go back on the field. */
function toStorageless(state: GameState): GameState {
  const to = toNoStorage(state)
  if (to.planted + to.seeds) storageTo = to
  return state
}

/** The bee the player clicked on the field: its hive's patch and its number in that hive. UI only, not saved. */
export const pickedBee = page.pickedBee
/** Which tab of the hive panel is open (shared with the field). UI only, not saved. */
export const hiveView = (page.hiveView ??= newHiveView())

/** A path being drawn for bee k of the hive on `hive` (null when none is): its patches so far. */
interface PathDraft { hive: number | null; k: number | null; cells: number[] }
/** The path being drawn on the field. UI only, not saved. */
export const pathDraft = (page.pathDraft ??= newPathDraft())
function newPathDraft(): PathDraft {
  const draft = $state<PathDraft>({ hive: null, k: null, cells: [] })
  return draft
}

/** Start drawing a new path for bee k of the hive on `hive`, from the hive. */
export function startPath(hive: number, k: number) {
  pathDraft.hive = hive
  pathDraft.k = k
  pathDraft.cells = []
}

/** Stop drawing, keeping the bee's old path. */
export function stopPath() {
  pathDraft.hive = null
  pathDraft.k = null
  pathDraft.cells = []
}

/**
 * A patch clicked while drawing: a next step is added; a patch already drawn takes it and the
 * ones after it away again.
 */
export function pathClick(i: number) {
  const hive = pathDraft.hive !== null ? hiveOn(game, pathDraft.hive) : undefined
  if (!hive) return
  const at = pathSteps(game, hive, pathDraft.cells).findIndex((x) => x.at === i || x.out === i)
  if (at >= 0) pathDraft.cells = pathDraft.cells.slice(0, at)
  else if (nextPathSteps(game, hive, pathDraft.cells).includes(i)) pathDraft.cells = [...pathDraft.cells, i]
}

/** Send the bee along the drawn path and stop drawing. */
export function finishPath() {
  const { hive: at, k, cells } = pathDraft
  const bee = at !== null && k !== null ? hiveOn(game, at)?.bees[k] : undefined
  if (!bee || !cells.length) return
  const same = bee.path.length === cells.length && bee.path.every((c, n) => c === cells[n])
  if (same || act((s) => setBeePath(s, at!, k!, cells))) stopPath()
}

function newHiveView() {
  const view = $state<{ tab: 'hive' | 'bees' }>({ tab: 'bees' })
  return view
}

export interface Notice {
  id: number
  text: string
  ok: boolean
}
export const notices = page.notices
let noticeId = 0

export function notify(text: string, ok = true) {
  notices.unshift({ id: noticeId++, text, ok })
  notices.length = Math.min(notices.length, 6)
}

function announce(found: Discovery[]) {
  for (const d of found) notify(discoveryMessage(d))
}

/** Advance the game and announce what happened: discoveries. */
function step(dt: number, maxProducing = Infinity) {
  const beds = game.beds?.length ?? 0
  announce(tick(game, dt, maxProducing))
  for (const f of game.beds?.slice(beds) ?? []) notify(`You found the ${family(f).one.toLowerCase()} bed shape: its flowers shine there. See it in the codex.`)
}

/** Click the new flower's pop-up away (saved at once, so it doesn't come back). */
export function dismissDiscovery() {
  seeDiscovery(game)
  save()
}

/** Run a game action against the reactive state and show its message. */
export function act(fn: (s: GameState) => Outcome): boolean {
  const out = fn(game)
  notify(out.message, out.ok)
  if (out.discoveries) announce(out.discoveries)
  return out.ok
}

/**
 * Keep a copy of a raw save before it gets migrated, replaced or reset, so a bug can never
 * lose progress for good. Read them from the browser console with:
 *   JSON.parse(localStorage.getItem('flower-game-save-backups'))
 */
function backupSave(raw: string, reason: string) {
  try {
    const list: { at: string; reason: string; save: string }[] = JSON.parse(localStorage.getItem(BACKUP_KEY) ?? '[]')
    if (list[0]?.save === raw) return
    list.unshift({ at: new Date().toISOString(), reason, save: raw })
    localStorage.setItem(BACKUP_KEY, JSON.stringify(list.slice(0, MAX_BACKUPS)))
  } catch (e) {
    console.warn('Could not back up the save.', e)
  }
}

/** A save from versions 10 to 15: one hive, maybe not on the field, and pollen up to version 14. */
type OldSave = Omit<OldState, 'version' | 'clears' | 'hives' | 'feeder'> & {
  version: number
  pollen?: number
  honey?: number
  /** Index of the hive upgrade owned: Straw skep, Wooden hive, Bee house, Apiary. */
  hive?: number
  hiveAt?: number
  hiveFacing?: Facing
  bee?: unknown
  bees?: unknown
}

/**
 * Bring a version 10 to 15 save up to date, keeping everything it can.
 * - Versions 10 to 13 had no hive on the field (10 had no hive at all; 12 was a test build with a
 *   visiting bee; 13 had roaming bees and seed pods on flowers that stayed): their pods go, and
 *   the hive is put on a free patch.
 * - Up to version 14 the counter was pollen; it becomes the same amount of honey.
 * - Up to version 15 the garden had one hive with upgrades bought in the shop: it becomes the
 *   first hive, its honey stays in it, and its upgrade becomes Bigger comb ranks that hold as much.
 */
function migrate(old: OldSave): GameState {
  const { pollen, honey, hive, hiveAt, hiveFacing, bee: _bee, bees: _bees, version, ...rest } = old
  if (version < 14) for (const f of rest.plots) if (f) delete (f as { pod?: unknown }).pod
  const spot = version >= 14 && hiveAt !== undefined && hiveFacing ? { at: hiveAt, facing: hiveFacing } : placeHiveForOldSave(rest.plots, rest.unlocked)
  const first = newHive(spot.at, spot.facing)
  ;(first as Hive & { honey?: number }).honey = honey ?? pollen ?? 0
  // The old upgrades held 40, 400, 1,500 and 5,000: the comb rank that holds at least as much.
  // (Kept inside the function: the save loads before module-level constants below `game` exist.)
  const comb = [0, 2, 3, 4][hive ?? 0] ?? 0
  if (comb) (first.skills as Record<string, number>).comb = comb
  return { ...rest, version: 19, clears: 0, hives: [first], feeder: null } as unknown as GameState
}

function loadOrNew(): GameState {
  const raw = localStorage.getItem(SAVE_KEY)
  if (!raw) return newGame()
  try {
    const saved = JSON.parse(raw) as GameState | { version: number }
    // A save from newer code (an older build served for a moment, say while git switches branches):
    // play a blank garden but never save over it, so the newer code finds it untouched.
    if (saved.version > newGame().version) return newGame()
    if (saved.version === 44) return saved as GameState
    if ((saved.version as number) === 43) return saved as unknown as GameState // tidyLoaded() keeps grown flowers grown on the new ladder
    if ((saved.version as number) === 42) return saved as unknown as GameState // tidyLoaded() sorts tending into its clusters
    if ((saved.version as number) === 41) return saved as unknown as GameState // tidyLoaded() keeps grown flowers grown
    if ((saved.version as number) === 40) return saved as unknown as GameState // tidyLoaded() draws the paths
    if ((saved.version as number) === 39) return saved as unknown as GameState // tidyLoaded() quiets the garden
    if ((saved.version as number) === 38) return saved as unknown as GameState
    if ((saved.version as number) === 37) return saved as unknown as GameState // tidyLoaded() tells of the flowing break
    if ((saved.version as number) === 36) return saved as unknown as GameState // tidyLoaded() tells of the new beds
    if ((saved.version as number) === 35) return saved as unknown as GameState // tidyLoaded() adds Seeding where needed
    if ((saved.version as number) === 34) return saved as unknown as GameState // tidyLoaded() turns seed heads into seeds
    if ((saved.version as number) === 33) return saved as unknown as GameState // tidyLoaded() trims the long cells
    if ((saved.version as number) === 32) return saved as unknown as GameState // skills kept; tidyLoaded() refunds unused honeycombs
    if ((saved.version as number) === 31) return saved as unknown as GameState // species become cells: nothing lost
    // Version 30 had a tree of rows; tidyLoaded() gives the honeycombs back for the new comb.
    if ((saved.version as number) === 30) {
      backupSave(raw, 'version 30, before the six-spoked comb')
      return saved as unknown as GameState
    }
    // Version 29 bees flew the hive's paths; tidyLoaded() lets each bee pick its own.
    if ((saved.version as number) === 29) {
      backupSave(raw, 'version 29, before bees picked their own paths')
      return saved as unknown as GameState
    }
    // Version 28 hives foraged wild seeds; tidyLoaded() takes foraging away.
    if ((saved.version as number) === 28) {
      backupSave(raw, 'version 28, before seeds drifted in')
      return saved as unknown as GameState
    }
    // Version 27 hives had a bee and foraged from the start; tidyLoaded() gives them both as skills.
    if ((saved.version as number) === 27) {
      backupSave(raw, 'version 27, before pollen drifted in')
      return saved as unknown as GameState
    }
    // Version 26 had a storage for grown flowers; tidyLoaded() puts them back on the field.
    if (saved.version === 26) {
      backupSave(raw, 'version 26, before the storage went')
      return saved as unknown as GameState
    }
    // Version 25 had the bird feeder and patches to clear; tidyLoaded() brings it up to date.
    if (saved.version === 25) {
      backupSave(raw, 'version 25, before everything went through the hive')
      return saved as unknown as GameState
    }
    // Version 24 had a 3-seed feeder and birds that came by themselves; tidyLoaded() brings it up to date.
    if (saved.version === 24) {
      backupSave(raw, 'version 24, before the bird was called')
      return saved as unknown as GameState
    }
    // Version 23 sold codex seeds for honey; tidyLoaded() brings it up to date.
    if (saved.version === 23) {
      backupSave(raw, 'version 23, before the bird brought every seed')
      return saved as unknown as GameState
    }
    // Version 22 had two-patch paths and watering cans; tidyLoaded() brings it up to date.
    if (saved.version === 22) {
      backupSave(raw, 'version 22, before bees tended flowers and the cans went')
      return saved as unknown as GameState
    }
    // Version 21 had a 5x5 field; tidyLoaded() widens it to 7x7.
    if (saved.version === 21) {
      backupSave(raw, 'version 21, before the bigger field')
      return saved as unknown as GameState
    }
    // Version 20 had hives that could be bought, moved and turned; tidyLoaded() keeps one in the centre.
    if (saved.version === 20) {
      backupSave(raw, 'version 20, before the one fixed hive')
      return saved as unknown as GameState
    }
    // Version 19 had coins; tidyLoaded() pours them and the hives' honey into the jar.
    if (saved.version === 19) {
      backupSave(raw, 'version 19, before the honey jar')
      return saved as unknown as GameState
    }
    // Version 18 bought patches with coins. The cleared ones stay; from now on discoveries earn them.
    if (saved.version === 18) {
      backupSave(raw, 'version 18, before discoveries cleared the field')
      return { ...(saved as object), version: 19, clears: 0 } as unknown as GameState
    }
    // Version 17 had a free feeder on the fence; now it is bought and placed. Its seeds go back to the bag.
    if (saved.version === 17) {
      backupSave(raw, 'version 17, before the feeder was bought')
      const old = saved as unknown as Omit<GameState, 'version' | 'feeder'> & { feeder: { seeds: GameState['seeds'] } }
      return { ...old, version: 19 as unknown as GameState['version'], clears: 0, seeds: [...old.seeds, ...old.feeder.seeds], feeder: null } as unknown as GameState
    }
    // Version 16 had no bird feeder.
    if (saved.version === 16) {
      backupSave(raw, 'version 16, before the bird feeder')
      return { ...(saved as unknown as Omit<GameState, 'version' | 'feeder'>), version: 19 as unknown as GameState['version'], clears: 0, feeder: null } as unknown as GameState
    }
    if (saved.version >= 10 && saved.version <= 15) {
      backupSave(raw, `version ${saved.version}, before hives of your own`)
      return migrate(saved as unknown as OldSave)
    }
    // Versions up to 9 grew colors instead of species; they can't be carried over.
    backupSave(raw, `version ${saved.version}, from before flower families`)
  } catch (e) {
    console.warn('Could not load save, starting fresh.', e)
    backupSave(raw, 'could not be read')
  }
  replacedOldSave = true
  return newGame()
}

export function save() {
  if (newerSaveStored()) return
  game.savedAt = Date.now()
  localStorage.setItem(SAVE_KEY, JSON.stringify(game))
}

/** Whether the stored save is from newer code than this: it must not be overwritten. */
function newerSaveStored(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return !!raw && (JSON.parse(raw) as { version: number }).version > game.version
  } catch {
    return false
  }
}

export function resetGame() {
  const raw = localStorage.getItem(SAVE_KEY)
  if (raw) backupSave(raw, 'reset by the player')
  localStorage.removeItem(SAVE_KEY)
  startOver(game)
  notices.length = 0
  notify('Started a new garden.')
}

/** Starts the game loop and autosave; returns a cleanup function. */
/** Stops the running loop, if any; only one loop may run and autosave at a time. */

export function startLoop(): () => void {
  page.stopLoop?.()
  if (replacedOldSave) {
    replacedOldSave = false
    notify('The game now grows flower families instead of colors, so a new garden was started. Your old save was backed up.', false)
  }
  if (refundedHoney) {
    notify(`The Gatherer hive skill is gone: seeds no longer drop into the bag by themselves. Your jar got back the ${formatNumber(refundedHoney)} honey it cost.`)
    refundedHoney = 0
  }
  if (jarFrom !== null) {
    notify(`Honey is now the only currency: your coins and the honey in your hives went into one honey jar (${formatNumber(jarFrom)} honey). Flowers are no longer sold; arrange your garden so your bees make more honey.`, false)
    jarFrom = null
  }
  if (widened && fixedFrom === null) {
    notify('Your field grew by a ring of patches on every side: there are now three patches between the hive and the fence. Clear them as you discover new flowers.')
  }
  widened = false
  if (fixedFrom !== null) {
    notify(`Your garden now has one hive, standing on the centre patch for good: it can't be moved or turned, and no other hive is added. Plan your beds around it; it grows by more bees and new paths.${fixedFrom ? ` The other hives are gone, and your jar got back the ${formatNumber(fixedFrom)} honey they and their skills cost.` : ''}`, false)
    fixedFrom = null
  }
  if (pathsFrom !== null) {
    notify(`Watering cans are gone: a new hive skill, Tending bees, lets every bee visit speed up a growing flower, and a daisy or Moth Orchid tended by bees may bloom as something new.${pathsFrom ? ` Your jar got back the ${formatNumber(pathsFrom)} honey your can cost.` : ''} Bee paths now start one patch long and grow with Longer paths; your hive got its first rank free, so its paths stay as they were.`, false)
    pathsFrom = null
  }
  if (feederFrom !== null) {
    notify(`Every garden now has its bird feeder from the start, and the shop and the gardener's skill tree are gone. Seeds come from the bird, or from crossing two of a flower. Each seed it eats gives the feeder seed points for its skills.${feederFrom ? ` Far travellers is gone too, and your jar got back the ${formatNumber(feederFrom)} honey it cost.` : ''}`, false)
    feederFrom = null
  }
  if (seedsFrom !== null) {
    notify(`Your bees no longer forage. Seeds now drift in from the meadow: click one to catch it. Seeds of a new flower family start to drift in once you have found every flower of the family before it.${seedsFrom ? ` ${seedsFrom} honeycomb${seedsFrom === 1 ? '' : 's'} came back out of the foraging skills, to put into the tree again.` : ''}`, false)
    seedsFrom = null
  }
  if (pathsBack !== null) {
    notify(`Each bee now picks its own path: select the hive, open Bees and pick a bee to point it any way, or (with Loops) send it round a loop.${pathsBack ? ` ${pathsBack} honeycomb${pathsBack === 1 ? '' : 's'} came back out of Back path, Side paths and Bent paths, to put into the tree again.` : ''}`, false)
    pathsBack = null
  }
  if (combsBack !== null) {
    notify(`The hive's tree is now a honeycomb: six spokes out from the hive, each cell needing only the one before it.${combsBack ? ` ${combsBack} honeycomb${combsBack === 1 ? '' : 's'} came back to place again.` : ''} Bees now carry one flower's pollen a trip until you learn Baskets, and evolve into new species out on the Wings spoke. Flowers grow 10 times slower per level, and Tending bees 10 times faster per rank.`, false)
    combsBack = null
  }
  if (pricesBack !== null) {
    notify(`Honeycombs are gone: every skill of the hive is now bought with pollen straight away. Your hive kept every skill it had.${pricesBack ? ` Honeycombs you had made but not put in turned back into ${formatNumber(pricesBack)} pollen.` : ''}`, false)
    pricesBack = null
  }
  if (evenBack !== null) {
    notify(`Every cell of the honeycomb now has 1, 2, 3 or 6 ranks, lighting up its sides as you learn them. Baskets now has 3 ranks (1, 2, 4, then 8 flowers) and Tending bees 6, with Master tending after them. Ranks past the new tops came back as ${formatNumber(evenBack)} pollen.`, false)
    evenBack = null
  }
  if (podsBagged !== null) {
    notify(`Pollinated flowers no longer go to seed: they stay in bloom and let a seed drift off, for you to catch, then rest a minute before they can seed again.${podsBagged ? ` ${podsBagged} seed head${podsBagged === 1 ? '' : 's'} went into your bag as seeds.` : ''} Quick ripening is now Quick seeding.`, false)
    podsBagged = null
  }
  if (seedingGiven !== null) {
    notify(`Flowers now only let seeds go once the hive has learned Seeding, first on the Blooms spoke of its honeycomb.${seedingGiven ? ' Your hive already uses that spoke, so it has Seeding for free.' : ' Learn it to breed again.'}`, false)
    seedingGiven = null
  }
  if (bedsChanged) {
    notify('Flower beds are now tetris shapes of four, never turned: daisies an L, tulips a T, roses an S, lilies a row of four, orchids a J. Each bed makes five times the pollen. See a family\'s shape in the codex.', false)
    bedsChanged = false
  }
  if (quietChanged) {
    const { refund, planted, lost } = quietChanged
    notify(`Wasps and guard bees are gone${refund ? `: ${formatNumber(refund)} pollen paid back for their cells` : ''}. You hold one seed at a time now${planted ? `; ${planted} seed${planted === 1 ? ' was' : 's were'} planted for you` : ''}${lost ? `, ${lost} lost for want of room` : ''}.`, false)
    quietChanged = null
  }
  if (pathsDrawn) {
    notify('You draw each bee\'s path now: pick a bee, then Draw path. Loops became Longer paths.', false)
    pathsDrawn = false
  }
  if (tulipsChanged) {
    notify('The tulip chapter was rebuilt round the break. The Red Tulip is the only wild tulip now; Yellow and Parrot Tulips became Red ones. Every other tulip comes from the break: where it starts, how far it travels and where its flames meet. It also flows twice as fast. See the tulips in the codex for the new riddles.', false)
    tulipsChanged = false
    breaksChanged = false
  }
  if (breaksChanged) {
    notify('Tulips have a chapter of their own now: the break flows. A grown tulip touching a broken one breaks 30 seconds later, and passes it on; anything but a tulip stops it. Broken tulips never set seed, and roses no longer break them. See the tulips in the codex for the new riddles.', false)
    breaksChanged = false
  }
  if (storageTo) {
    const { planted, seeds } = storageTo
    notify(`The storage is gone: with every patch open, the field is the place to keep a flower.${planted ? ` ${planted} stored flower${planted === 1 ? ' is' : 's are'} back on the field, on patches no bee flies over.` : ''}${seeds ? ` ${seeds} didn't fit and became seed${seeds === 1 ? '' : 's'} in your bag.` : ''}`, false)
    storageTo = null
  }
  if (treeFrom !== null) {
    notify(`Everything now goes through the hive. Every patch of the field is open, and the bird feeder is gone: your bees bring wild seeds home and sow them on the empty patches of their paths. Honey buys skill points for the hive's skill tree; your hive kept every skill it had.${treeFrom ? ` The seed in the feeder went back to your bag.` : ''} Open the hive's Bees tab to see each bee's path or put a bee to sleep.`, false)
    treeFrom = null
  }
  if (calledFrom !== null) {
    notify(`The feeder now holds one seed, and the bird comes when you call it: it eats the seed and leaves a seed of a flower you have found one tier rarer of the same family (or any worth up to that seed), or a Common Daisy seed if the feeder is empty. A seed that isn't Common brings a new family. Then the bird rests a little.${calledFrom ? ` ${calledFrom} seed${calledFrom === 1 ? '' : 's'} went from the feeder back to your bag.` : ''}`, false)
    calledFrom = null
  }
  // Catch up on time passed while the game was closed: flowers grow for the full time,
  // but bees only fly for up to MAX_OFFLINE_SECONDS.
  const away = Math.max(0, (Date.now() - game.savedAt) / 1000)
  if (away > 5 && !game.paused) {
    const honeyBefore = game.honey
    step(away, MAX_OFFLINE_SECONDS)
    const made = formatNumber(Math.max(0, game.honey - honeyBefore))
    notify(`While you were away your bees brought home ${made} pollen.`)
  }

  let last = performance.now()
  let frame = 0
  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1) // big gaps (hidden tab) are handled by the visibility catch-up
    last = now
    step(dt)
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)

  // Background tabs pause requestAnimationFrame; catch up when the tab returns.
  let hiddenAt = 0
  const onVisibility = () => {
    if (document.hidden) {
      hiddenAt = performance.now()
      save()
    } else if (hiddenAt) {
      const gap = (performance.now() - hiddenAt) / 1000
      step(gap, MAX_OFFLINE_SECONDS)
      last = performance.now()
    }
  }

  const interval = setInterval(save, AUTOSAVE_MS)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('beforeunload', save)
  const stop = () => {
    cancelAnimationFrame(frame)
    clearInterval(interval)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('beforeunload', save)
    if (page.stopLoop === stop) page.stopLoop = null
  }
  page.stopLoop = stop
  return stop
}

// The game loop and autosave live in this module. Hot-swapping it (or anything it imports, like
// the game rules) would leave the old copy running and autosaving next to the new one, which can
// overwrite progress. Instead the old copy stops its loop and saves once, then the page reloads.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    page.stopLoop?.()
    save()
  })
  import.meta.hot.accept(() => location.reload())
}

/** The stops each bee has reached on the path it flies now, by its key (only for show: what opens a flower is judged by the paths). */
export const beesCame = $state<Record<string, { way: string; stops: number[] }>>({})
/** The notes the bell growing on a patch waits for, and which of them the bees have brought (see tuneSlots). */
export function notesHeard(at: number) {
  const ways = new Map<string, string>(game.hives.flatMap((hive) => hive.bees.map((bee, k) => [`${hive.at}-${k}`, beeFlight(game, hive, bee).map((x) => x.at).join()] as const)))
  return tuneSlots(game, at, (bee, stop) => beesCame[bee]?.way === ways.get(bee) && beesCame[bee].stops.includes(stop))
}
