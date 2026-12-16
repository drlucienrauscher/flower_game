// The rules of the garden, with no drawing in them: flowers throw pollen into the air, gatherer bees and
// the player catch it, and seeds drift up for the player to plant. Plain data and plain functions; chance
// is passed in as `rng`. Places are in patches: the garden is SIDE wide, (0, 0) its top left corner.
import { FAMILIES, SPECIES, familyOf, species, speciesIn, type FamilyId, type SpeciesId } from './species'
import {
  BEES, LANDS, UPGRADES, basketOf, breezeTimes, goldChance, gustEvery, likeTimes, netReach, seedEvery, soilTimes, upgrade, wingSpeed,
  type UpgradeId,
} from './upgrades'

export type Rng = () => number

export const SIDE = 7
/** The hive's patch, in the middle; no flower grows on it. */
export const HIVE = 24
export const MOST_STARS = 5
/** How far past the garden's edge things may drift before they are gone. */
export const MARGIN = 0.9
/** Seconds between two puffs of a flower, and how long a puff stays in the air. */
export const PUFF_EVERY = 2.6
export const PUFF_LIFE = 17
/** Most puffs in the air at once, so it stays smooth. */
export const MOST_PUFFS = 320
/** What the player's hand gets for a puff, against what a bee would. */
export const HAND_TIMES = 2
export const GOLD_TIMES = 10
/** Longest time away that still counts. */
export const MOST_AWAY = 8 * 3600
const MOST_SEEDS = 4
const SEED_LIFE = 26
/** Pollen a second from the plainest flower. */
const BASE = 0.35

export interface Plant {
  species: SpeciesId
  /** 0 a fresh seed, 1 in bloom. */
  grown: number
  stars: number
  /** Seeds given towards the next star. */
  fed: number
  /** Seconds since its last puff. */
  since: number
}

export interface Puff {
  id: number
  kind: 'flower' | 'wild' | 'golden' | 'swift' | 'burst' | 'bit'
  x: number
  y: number
  vx: number
  vy: number
  age: number
  sway: number
  worth: number
  /** The family of the flower it came from; none when it blew in from the meadow. */
  from?: FamilyId
}

export interface Seed {
  id: number
  species: SpeciesId
  /** A flower not in the codex yet: it glows, and waits until it is caught. */
  fresh: boolean
  x: number
  y: number
  age: number
  sway: number
}

export interface Bee {
  x: number
  y: number
  /** Puffs in its basket, and what they are worth. */
  full: number
  load: number
  /** The puff it is after, or 0. */
  to: number
  /** Seconds left in the hive. */
  rest: number
  left: boolean
}

export interface Garden {
  version: 1
  pollen: number
  /** All the pollen ever made. */
  made: number
  plots: (Plant | null)[]
  codex: SpeciesId[]
  /** Found, but its pop-up not shown yet. */
  unseen: SpeciesId[]
  ranks: Partial<Record<UpgradeId, number>>
  puffs: Puff[]
  seeds: Seed[]
  bees: Bee[]
  /** The seed in the player's hand. */
  hand: SpeciesId | null
  /** How far the wind has got with the next new flower, up to `luckNeeded`. */
  luck: number
  nextSeed: number
  nextWild: number
  nextGust: number
  /** What the bees bring home a second, over the last minute or so. */
  income: number
  /** Seconds played, the last id given, and when it was saved (ms). */
  time: number
  lastId: number
  savedAt: number
}

/** What happened in a step or a click, for the field to show. */
export type News =
  | { kind: 'home'; pollen: number }
  | { kind: 'pop'; x: number; y: number }
  | { kind: 'star'; at: number }
  | { kind: 'fed'; at: number }
  | { kind: 'found'; species: SpeciesId }
  | { kind: 'gust' }

export const sprout = (id: SpeciesId, grown = 0): Plant => ({ species: id, grown, stars: 0, fed: 0, since: 0 })

export function newGarden(): Garden {
  const plots: (Plant | null)[] = Array(SIDE * SIDE).fill(null)
  plots[HIVE - 1] = sprout('common-daisy', 1)
  return {
    version: 1, pollen: 0, made: 0, plots, codex: ['common-daisy'], unseen: [], ranks: {}, puffs: [], seeds: [], bees: [], hand: null,
    luck: 0, nextSeed: 6, nextWild: 1, nextGust: 40, income: 0, time: 0, lastId: 0, savedAt: 0,
  }
}

// --- Places ---

export const rowCol = (at: number): [number, number] => [Math.floor(at / SIDE), at % SIDE]
const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < SIDE && c < SIDE
const look = (at: number, steps: number[][]) => {
  const [r, c] = rowCol(at)
  return steps.filter(([dr, dc]) => inside(r + dr, c + dc)).map(([dr, dc]) => (r + dr) * SIDE + c + dc)
}
/** The patches right beside one, and all those around it with the corners. */
export const beside = (at: number) => look(at, [[-1, 0], [0, 1], [1, 0], [0, -1]])
export const around = (at: number) => look(at, [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]])
/** The same patch across the garden, left for right. */
export const mirrorOf = (at: number) => {
  const [r, c] = rowCol(at)
  return r * SIDE + SIDE - 1 - c
}

export const rank = (s: Garden, id: UpgradeId) => s.ranks[id] ?? 0

/** Whether a patch is part of the garden yet. */
export function isOpen(s: Garden, at: number): boolean {
  const [r, c] = rowCol(at)
  const mid = (SIDE - 1) / 2
  return at !== HIVE && Math.max(Math.abs(r - mid), Math.abs(c - mid)) <= (LANDS[rank(s, 'land')] - 1) / 2
}

// --- What flowers give ---

export const valueOf = (id: SpeciesId) => 1.25 ** species(id).index
/** Each star makes a flower worth this much more. */
export const STAR_TIMES = 1.6
/** Seconds from seed to bloom. */
export const growSeconds = (id: SpeciesId) => 5 * 1.04 ** species(id).index

export interface Bonus {
  why: string
  times: number
}

/** The species in bloom on a patch, if any: sprouts don't count for anyone's bonus. */
const bloom = (s: Garden, at: number): SpeciesId | undefined => {
  const p = s.plots[at]
  return p && p.grown >= 1 ? p.species : undefined
}
export const kindsIn = (s: Garden) => new Set(s.plots.flatMap((_, i) => bloom(s, i) ?? [])).size

/** What a flower gets for where it stands. */
export function bonuses(s: Garden, at: number): Bonus[] {
  const me = s.plots[at]
  if (!me) return []
  const fam = familyOf(me.species)
  const [r, c] = rowCol(at)
  const famAt = (i: number) => {
    const id = bloom(s, i)
    return id && familyOf(id)
  }
  const out: Bonus[] = []
  const add = (why: string, extra: number, id: UpgradeId) => out.push({ why, times: 1 + extra * likeTimes(rank(s, id)) })

  const kinds = new Set(beside(at).map((i) => bloom(s, i)).filter((id) => id && id !== me.species)).size
  if (kinds) add(kinds === 1 ? 'Another kind beside it' : `${kinds} other kinds beside it`, 0.25 * kinds, 'mix')
  const bells = fam === 'bell' ? 0 : beside(at).filter((i) => famAt(i) === 'bell').length
  if (bells) add(bells === 1 ? 'A bell beside it' : `${bells} bells beside it`, 0.5 * bells, 'like-bell')

  if (fam === 'daisy') {
    const n = around(at).filter((i) => famAt(i) === 'daisy').length
    if (n) add(`${n} ${n === 1 ? 'daisy' : 'daisies'} around it`, 0.25 * n, 'like-daisy')
  } else if (fam === 'tulip') {
    let n = 0
    for (const d of [-1, 1]) for (let x = c + d; inside(r, x) && famAt(r * SIDE + x) === 'tulip'; x += d) n++
    if (n) add(`A row of ${n + 1} tulips`, 0.45 * n, 'like-tulip')
  } else if (fam === 'rose') {
    if (!around(at).some((i) => famAt(i) === 'rose')) add('A rose on its own', 2, 'like-rose')
  } else if (fam === 'lily') {
    if (mirrorOf(at) !== at && famAt(mirrorOf(at)) === 'lily') add('Its mirror lily', 2, 'like-lily')
  } else if (fam === 'iris') {
    const seen = new Set<FamilyId>()
    for (let x = 0; x < SIDE; x++) {
      for (const i of [r * SIDE + x, x * SIDE + c]) {
        const f = famAt(i)
        if (f && f !== 'iris') seen.add(f)
      }
    }
    if (seen.size) add(seen.size === 1 ? 'Another family in its lines' : `${seen.size} families in its lines`, 0.4 * seen.size, 'like-iris')
  } else if (fam === 'orchid') {
    const n = kindsIn(s)
    if (n > 1) add(`${n} kinds in the garden`, 0.12 * n, 'like-orchid')
  }
  return out
}

/** Pollen a second from one flower: what it is, its stars, the soil, and where it stands. */
export function rateOf(s: Garden, at: number): number {
  const p = s.plots[at]
  if (!p || p.grown < 1) return 0
  return bonuses(s, at).reduce((n, b) => n * b.times, BASE * valueOf(p.species) * STAR_TIMES ** p.stars * soilTimes(rank(s, 'soil')))
}
export const gardenRate = (s: Garden) => s.plots.reduce((n, _, i) => n + rateOf(s, i), 0)

/** What the garden would give with two patches' flowers swapped, against now. */
export function swapTimes(s: Garden, a: number, b: number): number {
  const now = gardenRate(s)
  const plots = [...s.plots]
  ;[plots[a], plots[b]] = [plots[b], plots[a]]
  return now ? gardenRate({ ...s, plots }) / now : 1
}

// --- Buying ---

export const priceOf = (s: Garden, id: UpgradeId) => upgrade(id).price * upgrade(id).step ** rank(s, id)
export const isFull = (s: Garden, id: UpgradeId) => rank(s, id) >= upgrade(id).ranks
/** The shop's upgrades: a family's own only once one of its flowers is found. */
export const inShop = (s: Garden) => UPGRADES.filter((u) => !u.family || s.codex.some((id) => familyOf(id) === u.family))
export const canBuy = (s: Garden, id: UpgradeId) => !isFull(s, id) && s.pollen >= priceOf(s, id) && inShop(s).some((u) => u.id === id)

export function buy(s: Garden, id: UpgradeId): boolean {
  if (!canBuy(s, id)) return false
  s.pollen -= priceOf(s, id)
  s.ranks[id] = rank(s, id) + 1
  return true
}

function earn(s: Garden, n: number) {
  s.pollen += n
  s.made += n
}

// --- New flowers ---

export const allFound = (s: Garden) => s.codex.length >= SPECIES.length
/** How much luck the next new flower takes: the first few come quickly, the last take some waiting. */
export const luckNeeded = (s: Garden) => {
  const n = s.codex.length - 1
  return 1.5 + 0.9 * n + 0.07 * n * n
}

const nextIn = (s: Garden, f: FamilyId): SpeciesId | undefined => speciesIn(f).find((x) => !s.codex.includes(x.id))?.id
const started = (s: Garden, f: FamilyId) => s.codex.some((id) => familyOf(id) === f)

/** The families a new flower can come from: those begun, and the next one once half of the last is found. */
export function openFamilies(s: Garden): FamilyId[] {
  const begun = FAMILIES.filter((f) => started(s, f.id)).map((f) => f.id)
  const last = begun[begun.length - 1]
  const next = FAMILIES[begun.length]
  const have = speciesIn(last).filter((x) => s.codex.includes(x.id)).length
  if (next && have >= speciesIn(last).length / 2) begun.push(next.id)
  return begun.filter((f) => nextIn(s, f))
}

/** The new flower the wind brings: the next of a parent's family, or now and then of a family not met yet. */
function freshSpecies(s: Garden, parents: SpeciesId[], rng: Rng): SpeciesId | undefined {
  const open = openFamilies(s)
  const unmet = open.find((f) => !started(s, f))
  if (unmet && rng() < 0.4) return nextIn(s, unmet)
  const own = parents.map(familyOf).filter((f) => open.includes(f))
  const f = own.length ? own[Math.floor(rng() * own.length)] : open[0]
  return f && nextIn(s, f)
}

/** A seed drifts up from a flower in bloom and one beside it: two different kinds bring new flowers twice as fast. */
function letSeedGo(s: Garden, rng: Rng) {
  const blooms = s.plots.flatMap((_, i) => (bloom(s, i) ? [i] : []))
  if (!blooms.length) return
  const at = blooms[Math.floor(rng() * blooms.length)]
  const mates = beside(at).filter((i) => bloom(s, i))
  const a = bloom(s, at)!
  const b = mates.length ? bloom(s, mates[Math.floor(rng() * mates.length)])! : a
  const [r, c] = rowCol(at)
  const sway = rng() * 6
  if (!allFound(s)) {
    s.luck = Math.min(luckNeeded(s), s.luck + (a === b ? 1 : 2))
    const waiting = s.seeds.some((x) => x.fresh) || (s.hand && !s.codex.includes(s.hand))
    const id = s.luck >= luckNeeded(s) && !waiting ? freshSpecies(s, [a, b], rng) : undefined
    if (id) {
      s.luck = 0
      s.seeds.push({ id: ++s.lastId, species: id, fresh: true, x: -0.6, y: 1 + rng() * (SIDE - 2), age: 0, sway })
      return
    }
  }
  if (s.seeds.length < MOST_SEEDS) s.seeds.push({ id: ++s.lastId, species: rng() < 0.5 ? a : b, fresh: false, x: c + 0.5, y: r + 0.4, age: 0, sway })
}

// --- The player's hand ---

/** Take a drifting seed in hand. One at a time. */
export function catchSeed(s: Garden, id: number): boolean {
  const i = s.seeds.findIndex((x) => x.id === id)
  if (s.hand || i < 0) return false
  s.hand = s.seeds.splice(i, 1)[0].species
  return true
}

/** Let go of the seed in hand. A new flower's seed is never lost: it drifts on. */
export function dropSeed(s: Garden) {
  if (s.hand && !s.codex.includes(s.hand)) s.seeds.push({ id: ++s.lastId, species: s.hand, fresh: true, x: 0.5, y: 1, age: 0, sway: 0 })
  s.hand = null
}

/** What the seed in hand would do on a patch. */
export function sowing(s: Garden, at: number): 'plant' | 'star' | 'replace' | null {
  if (!s.hand || !isOpen(s, at)) return null
  const p = s.plots[at]
  if (!p) return 'plant'
  if (p.species !== s.hand) return 'replace'
  return p.grown >= 1 && p.stars < MOST_STARS ? 'star' : null
}

/** Seeds of its own kind a flower takes for its next star. */
export const seedsForStar = (p: Plant) => p.stars + 1

export function sow(s: Garden, at: number, news: News[] = []): boolean {
  const what = sowing(s, at)
  if (!what) return false
  const id = s.hand!
  s.hand = null
  const p = s.plots[at]
  if (what === 'star' && p) {
    if (++p.fed >= seedsForStar(p)) {
      p.stars++
      p.fed = 0
      news.push({ kind: 'star', at })
    } else news.push({ kind: 'fed', at })
    return true
  }
  s.plots[at] = sprout(id)
  if (!s.codex.includes(id)) {
    s.codex.push(id)
    s.unseen.push(id)
    news.push({ kind: 'found', species: id })
  }
  return true
}

/** Swap what stands on two patches; the second may be empty. */
export function move(s: Garden, a: number, b: number): boolean {
  if (a === b || !isOpen(s, a) || !isOpen(s, b) || !s.plots[a]) return false
  ;[s.plots[a], s.plots[b]] = [s.plots[b], s.plots[a]]
  return true
}

/** Dig a flower up for good. The last one stays, so a garden never runs out of seeds. */
export function digUp(s: Garden, at: number): boolean {
  if (!s.plots[at] || s.plots.filter(Boolean).length < 2) return false
  s.plots[at] = null
  return true
}

/** Catch every puff near a point by hand. */
export function sweep(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): { pollen: number; caught: Puff[] } {
  const reach = netReach(rank(s, 'net'))
  const caught = s.puffs.filter((p) => Math.hypot(p.x - x, p.y - y) < reach)
  if (!caught.length) return { pollen: 0, caught }
  const ids = new Set(caught.map((p) => p.id))
  s.puffs = s.puffs.filter((p) => !ids.has(p.id))
  const pollen = caught.reduce((n, p) => n + p.worth, 0) * HAND_TIMES * hiveTimes(s)
  earn(s, pollen)
  for (const p of caught) if (p.kind === 'burst') pop(s, p, rng, news)
  return { pollen, caught }
}

// --- Time ---

/** A burst puff pops into bits that fly apart, each worth as much as the puff was. */
function pop(s: Garden, p: Puff, rng: Rng, news: News[]) {
  news.push({ kind: 'pop', x: p.x, y: p.y })
  for (let k = 0; k < 8; k++) {
    const a = ((k + rng() * 0.6) / 8) * Math.PI * 2
    s.puffs.push({ id: ++s.lastId, kind: 'bit', x: p.x, y: p.y, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.9, age: 0, sway: rng() * 6, worth: p.worth })
  }
}

/** What a puff from the meadow is worth: it climbs with the garden. */
export function wildWorth(s: Garden): number {
  const blooms = s.plots.filter((p) => p && p.grown >= 1).length
  return Math.max(1, (gardenRate(s) / Math.sqrt(blooms || 1)) * 1.3 * breezeTimes(rank(s, 'breeze')))
}

/** A puff blows in from the meadow: from the second breeze on some are swift, from the third some burst. */
function blowIn(s: Garden, rng: Rng, worth: number, gust: boolean) {
  const roll = rng()
  const breeze = rank(s, 'breeze')
  const gold = goldChance(rank(s, 'gold'))
  const kind: Puff['kind'] = roll < gold ? 'golden' : breeze >= 2 && roll < gold + 0.07 ? 'burst' : breeze >= 1 && roll < gold + 0.16 ? 'swift' : 'wild'
  const fast = kind === 'swift' ? 3.2 : gust ? 1.6 : 1
  s.puffs.push({
    id: ++s.lastId, kind, x: -MARGIN - (gust ? rng() * 1.6 : 0), y: 0.2 + rng() * (SIDE - 0.4), vx: (0.5 + rng() * 0.3) * fast, vy: (rng() - 0.5) * 0.12,
    age: 0, sway: rng() * 6, worth: worth * (kind === 'golden' ? GOLD_TIMES : kind === 'swift' ? 4 : 1),
  })
}

const INCOME_OVER = 45
/** What every puff is worth more with finer bees, in the hand as in their baskets. */
export const hiveTimes = (s: Garden) => 2 ** rank(s, 'species')
export const beeKind = (s: Garden) => BEES[rank(s, 'species')]

/** Let `dt` seconds go by (a tenth or so at a time). */
export function step(s: Garden, dt: number, rng: Rng = Math.random, news: News[] = []) {
  s.time += dt
  const gold = goldChance(rank(s, 'gold'))

  s.plots.forEach((p, at) => {
    if (!p) return
    if (p.grown < 1) {
      p.grown = Math.min(1, p.grown + dt / growSeconds(p.species))
      return
    }
    p.since += dt
    if (p.since < PUFF_EVERY) return
    p.since -= PUFF_EVERY
    // The more stars, the more puffs at once, so a fine garden fills the air.
    const [r, c] = rowCol(at)
    const many = 1 + Math.floor(p.stars / 2)
    const worth = (rateOf(s, at) * PUFF_EVERY) / many
    for (let k = 0; k < many && s.puffs.length < MOST_PUFFS; k++) {
      const golden = rng() < gold
      s.puffs.push({
        id: ++s.lastId, kind: golden ? 'golden' : 'flower', x: c + 0.3 + rng() * 0.4, y: r + 0.3, vx: 0.08 + rng() * 0.2, vy: -0.32 + rng() * 0.42,
        age: 0, sway: rng() * 6, worth: worth * (golden ? GOLD_TIMES : 1), from: familyOf(p.species),
      })
    }
  })

  if ((s.nextWild -= dt) <= 0) {
    s.nextWild = 2.6 / (1 + 0.1 * rank(s, 'breeze'))
    blowIn(s, rng, wildWorth(s), false)
  }
  if (rank(s, 'gusts') && (s.nextGust -= dt) <= 0) {
    s.nextGust = gustEvery(rank(s, 'gusts'))
    const worth = wildWorth(s)
    for (let k = 0; k < 14 + 2 * rank(s, 'gusts'); k++) blowIn(s, rng, worth, true)
    news.push({ kind: 'gust' })
  }
  if ((s.nextSeed -= dt) <= 0) {
    s.nextSeed = seedEvery(rank(s, 'seeds'))
    letSeedGo(s, rng)
  }

  for (const p of s.puffs) {
    p.age += dt
    if (p.kind === 'bit') {
      p.vx *= 1 - 2.2 * dt
      p.vy *= 1 - 2.2 * dt
    }
    p.x += p.vx * dt
    p.y += (p.vy + Math.sin(s.time * 1.6 + p.sway) * 0.12) * dt
  }
  s.puffs = s.puffs.filter((p) => p.age < PUFF_LIFE && p.x < SIDE + MARGIN && p.y > -MARGIN && p.y < SIDE + MARGIN)

  for (const x of s.seeds) {
    x.age += dt
    // A new flower's seed blows in and then hovers over the garden until it is caught.
    if (x.fresh) x.x += (x.x < 1.5 ? 0.45 : Math.sin(s.time * 0.3 + x.sway) * 0.15) * dt
    else x.x += 0.07 * dt
    x.y = Math.max(0.4, Math.min(SIDE - 0.4, x.y + Math.sin(s.time + x.sway) * 0.12 * dt))
  }
  s.seeds = s.seeds.filter((x) => x.fresh || x.age < SEED_LIFE)

  const home = flyBees(s, dt, rng, news)
  s.income += (home / dt - s.income) * Math.min(1, dt / INCOME_OVER)
}

/** The hive's door, where bees leave from and come home to. */
export const DOOR = { x: SIDE / 2, y: SIDE / 2 + 0.15 }

/** The gatherers: out to the nearest puff nobody else is after, the best kinds first, and home when the basket is full. */
function flyBees(s: Garden, dt: number, rng: Rng, news: News[]): number {
  while (s.bees.length < rank(s, 'bees')) s.bees.push({ ...DOOR, full: 0, load: 0, to: 0, rest: rng() * 1.5, left: false })
  const speed = 1.7 * wingSpeed(rank(s, 'wings'))
  const basket = basketOf(rank(s, 'baskets'))
  const times = hiveTimes(s)
  const byId = new Map(s.puffs.map((p) => [p.id, p]))
  const taken = new Set(s.bees.map((b) => b.to))
  const gone = new Set<number>()
  let home = 0
  const fly = (b: Bee, x: number, y: number) => {
    const far = Math.hypot(x - b.x, y - b.y)
    const go = speed * dt
    if (Math.abs(x - b.x) > 0.02) b.left = x < b.x
    const part = far <= go ? 1 : go / far
    b.x += (x - b.x) * part
    b.y += (y - b.y) * part
    return part === 1
  }
  for (const b of s.bees) {
    if (b.rest > 0) {
      b.rest -= dt
      continue
    }
    let goal = b.to && !gone.has(b.to) ? byId.get(b.to) : undefined
    if (!goal && b.full < basket) {
      let best = 0
      for (const p of s.puffs) {
        if (taken.has(p.id) || gone.has(p.id) || p.age < 0.6 || p.x < -0.3 || p.y < -0.3 || p.x > SIDE + 0.3 || p.y > SIDE + 0.3) continue
        const pull = (p.kind === 'golden' || p.kind === 'burst' ? 4 : 1) / (0.6 + Math.hypot(p.x - b.x, p.y - b.y))
        if (pull > best) {
          best = pull
          goal = p
        }
      }
      if (goal) taken.add(goal.id)
    }
    b.to = goal?.id ?? 0
    if (goal) {
      if (!fly(b, goal.x, goal.y)) continue
      b.full++
      b.load += goal.worth * times
      b.to = 0
      gone.add(goal.id)
      if (goal.kind === 'burst') pop(s, goal, rng, news)
    } else if (fly(b, DOOR.x, DOOR.y)) {
      if (b.load) {
        home += b.load
        earn(s, b.load)
        news.push({ kind: 'home', pollen: b.load })
      }
      b.full = 0
      b.load = 0
      b.rest = 0.5
    }
  }
  if (gone.size) s.puffs = s.puffs.filter((p) => !gone.has(p.id))
  return home
}

/** Time away: the bees went on bringing home what they did, and the wind went on looking for the next new flower. */
export function beAway(s: Garden, seconds: number): number {
  const t = Math.min(MOST_AWAY, Math.max(0, seconds))
  const got = s.income * t
  earn(s, got)
  for (const p of s.plots) if (p) p.grown = Math.min(1, p.grown + t / growSeconds(p.species))
  if (!allFound(s)) s.luck = Math.min(luckNeeded(s), s.luck + t / seedEvery(rank(s, 'seeds')))
  s.puffs = []
  return got
}
