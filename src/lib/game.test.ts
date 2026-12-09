import { describe, expect, it } from 'vitest'
import {
  breed, canonicalGenome, express, findTraitGrowth, findRecipe, phenotypeKey, COLORS, COLOR_TIER, PATTERNS, PETALS,
  RECIPES, MUTANT_COLORS, SIZES, type Color, type Genome,
} from './genetics'
import {
  bagFull, breedFlowers, takeUnknownSeed, learnSkill, skillPoints, boostSeconds, canPower, canRefill, timeToBloom, saleValue, seedValue, sellSeed, buyCan, canClear, orthogonalNeighbors, moveFlower, isMature, migrateSave, newGame, water, plant, sellFlower, tick,
  unlockPlot, plotPollenRates, pollenMultipliers, totalPollenRate, sellStoredFlower, storageFull, storeFlower, unstoreFlower,
  type GameState, type SaveV2, type SaveV6, type SaveV7, type SaveV8,
} from './game'
import {
  BOOST_SECONDS, BREED_POLLEN_COST, CAN_REFILL_SECONDS, SEED_BAG_SIZE, SEED_SELL_VALUE, STORAGE_SIZE, MUTATION_RATE, flowerValue, WATERING_CANS, formatDuration, growthNeeded, plotCost,
  breedCost, pollenPerSecond,
} from './economy'
import { COLOR_SHAPE, SHAPE_BONUS, TETROMINOES } from './shapes'
import { RARITIES, rarityOf } from './rarity'

/** Trait letters, for compact genomes in tests. */
const PETAL_LETTER: Record<string, string> = { F: 'five', e: 'eight', d: 'double' }
const SIZE_LETTER: Record<string, string> = { s: 'small', m: 'medium', L: 'large' }
const PATTERN_LETTER: Record<string, string> = { P: 'plain', x: 'spotted', z: 'striped' }

const genome = (c1: Color, c2: Color, petals = 'FF', size = 'mm', pattern = 'PP'): Genome => ({
  color: [c1, c2],
  petals: [PETAL_LETTER[petals[0]], PETAL_LETTER[petals[1]]],
  size: [SIZE_LETTER[size[0]], SIZE_LETTER[size[1]]],
  pattern: [PATTERN_LETTER[pattern[0]], PATTERN_LETTER[pattern[1]]],
})

/** Deterministic RNG cycling through given values. */
const seq = (...values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('express', () => {
  it('shows the higher-tier color, and the earlier color within a tier', () => {
    expect(express(genome('red', 'orange')).color).toBe('orange')
    expect(express(genome('blue', 'red')).color).toBe('red')
    expect(express(genome('teal', 'coral')).color).toBe('coral')
    expect(express(genome('red', 'rainbow')).color).toBe('rainbow')
  })

  it('shows the higher step of petals, size and pattern', () => {
    expect(express(genome('red', 'red', 'Fe', 'ss', 'Px'))).toEqual({ color: 'red', petals: 'eight', size: 'small', pattern: 'spotted' })
    expect(express(genome('red', 'red', 'ed', 'ss', 'xz'))).toEqual({ color: 'red', petals: 'double', size: 'small', pattern: 'striped' })
    expect(express(genome('red', 'red', 'dd', 'LL', 'zz'))).toEqual({ color: 'red', petals: 'double', size: 'large', pattern: 'striped' })
    expect(express(genome('red', 'red', 'FF', 'sm')).size).toBe('medium') // the larger size shows
    expect(express(genome('red', 'red', 'FF', 'Ls')).size).toBe('large')
  })
})

describe('color recipes', () => {
  it('recipes climb one tier above their highest ingredient; tints of tiers 1-2 stay at tier 3', () => {
    for (const r of RECIPES) {
      const top = Math.max(COLOR_TIER[r.a], COLOR_TIER[r.b])
      const isTint = [r.a, r.b].some((c) => MUTANT_COLORS.includes(c)) && [r.a, r.b].some((c) => COLOR_TIER[c] < 3)
      expect(COLOR_TIER[r.result]).toBe(isTint ? 3 : top + 1)
    }
  })

  it('every bred color above tier 1 has exactly one recipe; shop colors and rainbow have none', () => {
    for (const c of COLORS.filter((c) => COLOR_TIER[c] > 1 && !MUTANT_COLORS.includes(c) && c !== 'rainbow')) {
      expect(RECIPES.filter((r) => r.result === c)).toHaveLength(1)
    }
  })

  it('a successful roll fuses the pair into a pure new color', () => {
    const child = breed(genome('red', 'red'), genome('blue', 'blue'), 0, () => 0.1)
    expect(child.color).toEqual(['purple', 'purple'])
  })

  it('a failed roll keeps both alleles, showing the higher-priority one', () => {
    const child = breed(genome('red', 'red'), genome('blue', 'blue'), 0, () => 0.9)
    expect(child.color).toEqual(['red', 'blue'])
    expect(express(child).color).toBe('red')
  })

  it('rarer tiers need luckier rolls', () => {
    expect(breed(genome('red', 'red'), genome('orange', 'orange'), 0, () => 0.3).color).toEqual(['red', 'orange']) // tier 3: 25%
    expect(breed(genome('red', 'red'), genome('orange', 'orange'), 0, () => 0.2).color).toEqual(['coral', 'coral'])
    expect(breed(genome('white', 'white'), genome('black', 'black'), 0, () => 0.15).color).toEqual(['white', 'black']) // tier 4: 10%
    expect(breed(genome('white', 'white'), genome('black', 'black'), 0, () => 0.05).color).toEqual(['silver', 'silver'])
  })

  it('pairs without a recipe never fuse', () => {
    expect(findRecipe('red', 'green')).toBeUndefined()
    expect(breed(genome('red', 'red'), genome('green', 'green'), 0, () => 0).color).toEqual(['red', 'green'])
  })

  it('red x yellow gives orange about half the time', () => {
    let orange = 0
    for (let i = 0; i < 10_000; i++) {
      if (express(breed(genome('red', 'red'), genome('yellow', 'yellow'), MUTATION_RATE)).color === 'orange') orange++
    }
    expect(orange / 10_000).toBeGreaterThan(0.42)
    expect(orange / 10_000).toBeLessThan(0.55)
  })
})

describe('trait ladders', () => {
  it('a pure pair may grow one size up, bigger steps being rarer', () => {
    expect(breed(genome('red', 'red', 'FF', 'ss'), genome('red', 'red', 'FF', 'ss'), 0, () => 0.3).size).toEqual(['medium', 'medium'])
    expect(breed(genome('red', 'red', 'FF', 'ss'), genome('red', 'red', 'FF', 'ss'), 0, () => 0.5).size).toEqual(['small', 'small'])
    expect(breed(genome('red', 'red', 'FF', 'mm'), genome('red', 'red', 'FF', 'mm'), 0, () => 0.3).size).toEqual(['medium', 'medium'])
    expect(breed(genome('red', 'red', 'FF', 'mm'), genome('red', 'red', 'FF', 'mm'), 0, () => 0.1).size).toEqual(['large', 'large'])
  })

  it('petals and pattern climb the same way', () => {
    expect(findTraitGrowth('petals', 'five', 'five')).toEqual({ to: 'eight', chance: 0.4 })
    expect(findTraitGrowth('petals', 'eight', 'eight')).toEqual({ to: 'double', chance: 0.12 })
    expect(findTraitGrowth('pattern', 'plain', 'plain')).toEqual({ to: 'spotted', chance: 0.4 })
    expect(findTraitGrowth('pattern', 'spotted', 'spotted')).toEqual({ to: 'striped', chance: 0.12 })
    const child = breed(genome('red', 'red', 'ee', 'ss', 'xx'), genome('red', 'red', 'ee', 'ss', 'xx'), 0, () => 0.1)
    expect(express(child)).toEqual({ color: 'red', petals: 'double', size: 'medium', pattern: 'striped' })
  })

  it('mixed pairs and top steps never grow', () => {
    expect(findTraitGrowth('size', 'small', 'medium')).toBeUndefined()
    expect(findTraitGrowth('size', 'large', 'large')).toBeUndefined()
    expect(findTraitGrowth('petals', 'double', 'double')).toBeUndefined()
    expect(findTraitGrowth('pattern', 'striped', 'striped')).toBeUndefined()
    expect(breed(genome('red', 'red', 'FF', 'ss'), genome('red', 'red', 'FF', 'mm'), 0, () => 0).size).toEqual(['small', 'medium'])
  })

  it('a medium that carries small can still have small children', () => {
    const child = breed(genome('red', 'red', 'FF', 'ms'), genome('red', 'red', 'FF', 'ss'), 0, seq(0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9))
    expect(express(child).size).toBe('small')
  })

  it('small x small gives medium about 40% of the time', () => {
    let medium = 0
    for (let i = 0; i < 10_000; i++) {
      if (express(breed(genome('red', 'red', 'FF', 'ss'), genome('red', 'red', 'FF', 'ss'), MUTATION_RATE)).size === 'medium') medium++
    }
    expect(medium / 10_000).toBeGreaterThan(0.36)
    expect(medium / 10_000).toBeLessThan(0.44)
  })

  it('every starter seed is basic apart from its color', () => {
    for (const seed of newGame().seeds) {
      expect(express(seed.genome)).toMatchObject({ petals: 'five', size: 'small', pattern: 'plain' })
    }
  })
})

describe('breed', () => {
  it('a child can show the lower step its parents only carried', () => {
    const carrier = genome('red', 'red', 'eF', 'Ls', 'xP') // shows eight, large, spotted
    const child = breed(carrier, carrier, 0, seq(0.9))
    expect(express(child)).toEqual({ color: 'red', petals: 'five', size: 'small', pattern: 'plain' })
  })

})

describe('game', () => {
  it('grows, discovers, produces pollen, breeds and sells', () => {
    const s = newGame()
    expect(plant(s, 1, 11).ok).toBe(true)
    expect(plant(s, 2, 12).ok).toBe(true)
    expect(sellFlower(s, 11).ok).toBe(false) // not grown yet

    const coinsBefore = s.coins
    const messages = tick(s, 1000)
    expect(messages.map((d) => d.pheno.color)).toEqual(['red', 'yellow'])
    expect(messages.every((d) => d.bonus > 0)).toBe(true)
    expect(s.codex.length).toBe(2)
    expect(s.coins).toBeGreaterThan(coinsBefore)
    expect(s.pollen).toBeGreaterThan(BREED_POLLEN_COST) // two tier-1 flowers cost the base price

    tick(s, 10)
    expect(s.codex.length).toBe(2) // no repeat discoveries

    const pollen = s.pollen
    expect(breedFlowers(s, 11, 12).ok).toBe(true)
    expect(s.pollen).toBe(pollen - BREED_POLLEN_COST)
    expect(s.seeds.length).toBe(2)

    expect(sellFlower(s, 11).ok).toBe(true)
    expect(s.plots[11]).toBeNull()
  })

  it('stores grown flowers off the field, where they make no pollen, and plants or sells them later', () => {
    const s = newGame()
    const carrier: Genome = { color: ['red', 'blue'], petals: ['eight', 'five'], size: ['small', 'small'], pattern: ['plain', 'plain'] }
    s.plots[11] = { id: 80, genome: carrier, growth: 0 }
    expect(storeFlower(s, 11).ok).toBe(false) // still growing
    expect(storeFlower(s, 12).ok).toBe(false) // empty patch
    tick(s, 1e9)
    expect(storeFlower(s, 11).ok).toBe(true)
    expect(s.plots[11]).toBeNull()
    expect(s.storage.map((f) => f.id)).toEqual([80])
    // Nothing on the field, so no pollen, however long it waits.
    const pollen = s.pollen
    tick(s, 1e6)
    expect(s.pollen).toBe(pollen)
    expect(totalPollenRate(s)).toBe(0)
    // Back on the field fully grown, hidden genes intact; only on a cleared, empty patch.
    expect(unstoreFlower(s, 80, 0).ok).toBe(false) // overgrown
    s.plots[13] = { id: 81, genome: carrier, growth: 0 }
    expect(unstoreFlower(s, 80, 13).ok).toBe(false) // occupied
    expect(unstoreFlower(s, 80, 12).ok).toBe(true)
    expect(isMature(s.plots[12])).toBe(true)
    expect(s.plots[12]!.genome).toEqual(carrier)
    expect(s.storage).toEqual([])
    // Selling from storage pays the field price.
    expect(storeFlower(s, 12).ok).toBe(true)
    const coins = s.coins
    expect(sellStoredFlower(s, 80).ok).toBe(true)
    expect(s.coins).toBe(coins + saleValue(s, express(carrier)))
    expect(s.storage).toEqual([])
    expect(sellStoredFlower(s, 80).ok).toBe(false)
  })

  it('the storage holds at most STORAGE_SIZE flowers', () => {
    const s = newGame()
    s.unlocked.fill(true)
    const red = canonicalGenome({ color: 'red', petals: 'five', size: 'small', pattern: 'plain' })
    for (let i = 0; i <= STORAGE_SIZE; i++) s.plots[i] = { id: 100 + i, genome: red, growth: 1e9 }
    for (let i = 0; i < STORAGE_SIZE; i++) expect(storeFlower(s, i).ok).toBe(true)
    expect(storageFull(s)).toBe(true)
    expect(storeFlower(s, STORAGE_SIZE).ok).toBe(false)
    expect(s.plots[STORAGE_SIZE]).not.toBeNull()
  })

  it('every phenotype has a canonical genome that expresses it', () => {
    for (const color of COLORS) for (const petals of PETALS) for (const size of SIZES) for (const pattern of PATTERNS) {
      const p = { color, petals, size, pattern }
      expect(express(canonicalGenome(p))).toEqual(p)
    }
  })

  it('a huge time step only produces pollen after maturity', () => {
    const s = newGame()
    plant(s, 1, 11)
    tick(s, 6) // small starter: matures at exactly 6 growth, no pollen yet
    expect(s.pollen).toBe(0)
  })
})

describe('grow time', () => {
  const p = (color: Color, size: 'small' | 'medium' | 'large') => ({ color, petals: 'five', size, pattern: 'plain' }) as const

  it('keeps tier 1 at 6 / 9 / 13 growth by size', () => {
    expect(growthNeeded(p('red', 'small'))).toBeCloseTo(6)
    expect(growthNeeded(p('red', 'medium'))).toBeCloseTo(9)
    expect(growthNeeded(p('red', 'large'))).toBeCloseTo(13)
  })

  it('takes longer at every tier, and a large rainbow takes exactly one year', () => {
    const tiers: Color[] = ['red', 'orange', 'coral', 'silver', 'rainbow']
    const times = tiers.map((c) => growthNeeded(p(c, 'medium')))
    times.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(times.at(i)!))
    expect(growthNeeded(p('rainbow', 'large'))).toBeCloseTo(365 * 24 * 60 * 60)
  })

  it('breeding costs x3 per tier of the higher parent, and pollen output rises x3 per tier too', () => {
    const p = (color: Color) => ({ color, petals: 'five', size: 'medium', pattern: 'plain' }) as const
    expect(breedCost(p('red'), p('blue'))).toBe(BREED_POLLEN_COST)
    expect(breedCost(p('red'), p('orange'))).toBe(BREED_POLLEN_COST * 3)
    expect(breedCost(p('coral'), p('red'))).toBe(BREED_POLLEN_COST * 9)
    expect(breedCost(p('silver'), p('silver'))).toBe(BREED_POLLEN_COST * 27)
    const tiers: Color[] = ['red', 'orange', 'coral', 'silver', 'rainbow']
    for (let t = 1; t < tiers.length; t++) {
      expect(pollenPerSecond(p(tiers[t]))).toBeCloseTo(pollenPerSecond(p(tiers[t - 1])) * 3)
    }
    // Same-tier pair: one flower earns its own breed in the same time at every tier.
    const secs = (c: Color) => breedCost(p(c), p(c)) / pollenPerSecond(p(c))
    for (const c of tiers) expect(secs(c)).toBeCloseTo(secs('red'))
  })

  it('breeding charges the tier price and refuses when short', () => {
    const s = newGame()
    s.plots[11] = { id: 90, genome: canonicalGenome({ color: 'coral', petals: 'five', size: 'small', pattern: 'plain' }), growth: 1e9 }
    s.plots[12] = { id: 91, genome: canonicalGenome({ color: 'red', petals: 'five', size: 'small', pattern: 'plain' }), growth: 1e9 }
    s.pollen = BREED_POLLEN_COST * 9 - 1
    expect(breedFlowers(s, 11, 12).ok).toBe(false)
    s.pollen += 1
    expect(breedFlowers(s, 11, 12).ok).toBe(true)
    expect(s.pollen).toBe(0)
  })

  it('offline catch-up grows for the full time but caps pollen', () => {
    const s = newGame()
    plant(s, 1, 11) // small red: 6 growth
    tick(s, 10_000, 100)
    expect(isMature(s.plots[11])).toBe(true)
    expect(s.pollen).toBeCloseTo(pollenPerSecond(express(s.plots[11]!.genome)) * 100)
  })

  it('formats long countdowns', () => {
    expect(formatDuration(9)).toBe('9s')
    expect(formatDuration(270)).toBe('4m 30s')
    expect(formatDuration(8 * 3600 + 60)).toBe('8h 1m')
    expect(formatDuration(365 * 86400)).toBe('365d')
    expect(formatDuration(30 * 60)).toBe('30m')
  })
})

describe('field', () => {
  /** A game with the given genomes planted (cell index -> genome), all cells cleared. */
  const field = (cells: Record<number, Genome>): GameState => {
    const s = newGame()
    s.unlocked.fill(true)
    for (const [i, g] of Object.entries(cells)) s.plots[+i] = { id: s.nextId++, genome: g, growth: 0 }
    return s
  }

  it('every flower grows at the base rate, whatever stands around it', () => {
    const g = genome('red', 'red', 'FF', 'LL', 'PP') // large red: needs 13 growth
    const s = field({ 11: g, 12: g, 13: g })
    tick(s, 2)
    for (const i of [11, 12, 13]) expect(s.plots[i]!.growth).toBeCloseTo(2)
    // One big step: matures after 13 s, then produces pollen for the rest.
    const t = field({ 12: g })
    tick(t, 100)
    expect(t.pollen).toBeCloseTo(pollenPerSecond(express(g)) * (100 - 13))
  })

  it('planting needs a cleared patch; clearing costs coins and gets pricier', () => {
    const s = newGame()
    expect(s.unlocked.filter(Boolean).length).toBe(3)
    expect(plant(s, 1, 0).ok).toBe(false)
    s.coins = 1000
    expect(unlockPlot(s, 6).ok).toBe(true) // directly above 11
    expect(s.coins).toBe(1000 - plotCost(3))
    expect(unlockPlot(s, 6).ok).toBe(false) // already cleared
    expect(unlockPlot(s, 1).ok).toBe(true) // directly above 6
    expect(s.coins).toBe(1000 - plotCost(3) - plotCost(4))
    expect(plant(s, 1, 1).ok).toBe(true)
  })

  it('only patches directly beside a cleared one can be cleared', () => {
    const s = newGame() // cleared: 11, 12, 13 (middle of the centre row)
    s.coins = 1_000_000
    expect(orthogonalNeighbors(12).sort((a, b) => a - b)).toEqual([7, 11, 13, 17])
    expect(orthogonalNeighbors(0).sort((a, b) => a - b)).toEqual([1, 5])
    expect(canClear(s, 7)).toBe(true) // above 12
    expect(canClear(s, 10)).toBe(true) // left of 11
    expect(canClear(s, 6)).toBe(true) // above 11
    expect(canClear(s, 0)).toBe(false) // a corner, far away
    expect(canClear(s, 12)).toBe(false) // already cleared
    expect(canClear(s, 5)).toBe(false) // only diagonal to 11
    const coins = s.coins
    expect(unlockPlot(s, 0).ok).toBe(false)
    expect(unlockPlot(s, 5).ok).toBe(false)
    expect(s.coins).toBe(coins) // refused clears cost nothing
    expect(unlockPlot(s, 10).ok).toBe(true)
    expect(canClear(s, 5)).toBe(true) // now directly above 10
  })

  it('migrates version 2 saves onto the field', () => {
    const { unlocked: _, ...base } = newGame()
    // Version 2 genomes used letter alleles; each becomes a pure pair of what it showed.
    const oldGenome: Genome = { color: ['red', 'red'], petals: ['F', 'e'], size: ['L', 's'], pattern: ['x', 'z'] }
    const flower = (id: number) => ({ id, genome: oldGenome, growth: 5 })
    const newGenome: Genome = { color: ['red', 'red'], petals: ['five', 'five'], size: ['medium', 'medium'], pattern: ['spotted', 'spotted'] }
    const migrated = (id: number) => ({ id, genome: newGenome, growth: 5 })
    const old: SaveV2 = {
      ...base, version: 2, nextId: 100,
      plots: [flower(1), null, flower(2), flower(3), null, null, null, null, null, null, flower(4)],
    }
    const s = migrateSave(old)
    expect(s.version).toBe(9)
    expect(s.plots.length).toBe(25)
    expect(s.unlocked.filter(Boolean).length).toBe(9) // the old 3x3, now in the centre
    expect(s.plots[11]).toEqual(migrated(1)) // middle row first, growth kept
    expect(s.plots[13]).toEqual(migrated(2))
    expect(s.plots[7]).toEqual(migrated(3))
    expect(s.seeds.at(-1)!.id).toBe(100) // the 11th plot did not fit, so it became a seed
    expect(s.nextId).toBe(101)

    const small = migrateSave({ ...old, plots: [flower(1), null, null] })
    expect(small.unlocked.filter(Boolean).length).toBe(3)
    expect(small.plots[11]).toEqual(migrated(1))
  })

  it('migrates version 4 petal and pattern letters without changing looks', () => {
    const s = newGame()
    const g: Genome = { color: ['blue', 'blue'], petals: ['e', 'd'], size: ['large', 'small'], pattern: ['z', 'z'] }
    const plots: GameState['plots'] = Array.from({ length: 9 }, () => null)
    plots[4] = { id: 50, genome: g, growth: 3 }
    const unlocked = plots.map((_, i) => i >= 3 && i <= 5)
    const before = express({ ...g, petals: ['eight', 'eight'], pattern: ['striped', 'striped'] })
    const out = migrateSave({ ...s, version: 4, plots, unlocked })
    expect(out.version).toBe(9)
    expect(out.plots[12]!.genome.size).toEqual(['large', 'small']) // already in the new format
    expect(express(out.plots[12]!.genome)).toEqual(before)
    expect(out.seeds.map((seed) => seed.genome.petals)).toEqual(newGame().seeds.map((seed) => seed.genome.petals))
  })

  it('moves a 3x3 field (version 5) into the centre of the 5x5 field', () => {
    const s = newGame()
    const g = genome('red', 'red')
    const plots: GameState['plots'] = Array.from({ length: 9 }, () => null)
    plots[0] = { id: 1, genome: g, growth: 2 }
    plots[8] = { id: 2, genome: g, growth: 9 }
    const unlocked = plots.map((_, i) => i !== 6)
    const out = migrateSave({ ...s, version: 5, plots, unlocked })
    expect(out.version).toBe(9)
    expect(out.plots[6]).toEqual(plots[0])
    expect(out.plots[18]).toEqual(plots[8])
    expect(out.unlocked.filter(Boolean).length).toBe(8)
    expect(out.unlocked[16]).toBe(false) // old cell 6 stayed overgrown
    expect(out.unlocked[0]).toBe(false) // the new outer ring starts overgrown
  })
})

describe('watering cans', () => {
  const teal = canonicalGenome({ color: 'teal', petals: 'five', size: 'medium', pattern: 'plain' }) // 600 growth

  it('are bought once each, for coins', () => {
    const s = newGame()
    expect(buyCan(s, 'tin').ok).toBe(false) // 10 coins is not enough
    s.coins = 1000
    expect(buyCan(s, 'tin').ok).toBe(true)
    expect(s.coins).toBe(1000 - WATERING_CANS[0].cost)
    expect(s.cans).toEqual({ tin: 0 })
    expect(buyCan(s, 'tin').ok).toBe(false) // already owned
    expect(s.coins).toBe(1000 - WATERING_CANS[0].cost)
  })

  it('speed a flower up for BOOST_SECONDS, then need CAN_REFILL_SECONDS to refill', () => {
    const s = newGame()
    s.cans = { tin: 0 }
    s.plots[12] = { id: 99, genome: teal, growth: 0 }
    expect(water(s, 12, 'copper').ok).toBe(false) // not owned
    expect(water(s, 12, 'tin').ok).toBe(true)
    expect(s.plots[12]!.growth).toBe(0) // nothing added at once
    expect(s.plots[12]!.boost).toEqual({ power: 2, left: BOOST_SECONDS })
    expect(s.cans.tin).toBe(CAN_REFILL_SECONDS)
    expect(water(s, 12, 'tin').ok).toBe(false) // still refilling
    tick(s, 30)
    expect(s.cans.tin).toBe(0)
    expect(s.plots[12]!.growth).toBeCloseTo(60) // 30 s at x2
    // A step past the end of the boost: 30 s at x2, then 60 s at x1.
    tick(s, 90)
    expect(s.plots[12]!.growth).toBeCloseTo(60 + 60 + 60)
    expect(s.plots[12]!.boost).toBeUndefined()
  })

  it('never finish a flower at once, but bring the bloom forward, exactly across a long step', () => {
    const s = newGame()
    s.cans = { gold: 0, tin: 0 }
    s.plots[12] = { id: 99, genome: teal, growth: 0 } // needs 600
    expect(water(s, 12, 'gold').ok).toBe(true) // x100: 600 points in 6 s
    expect(isMature(s.plots[12])).toBe(false)
    expect(timeToBloom(s.plots[12]!)).toBeCloseTo(6)
    const coins = s.coins
    const found = tick(s, 100)
    expect(found.map((d) => d.pheno.color)).toEqual(['teal'])
    expect(s.coins).toBeGreaterThan(coins)
    expect(isMature(s.plots[12])).toBe(true)
    expect(s.plots[12]!.boost).toBeUndefined()
    expect(water(s, 12, 'tin').ok).toBe(false) // already grown
    expect(water(s, 0, 'tin').ok).toBe(false) // empty patch
    expect(s.cans.tin).toBe(0) // a refused watering doesn't use the can
    // A boost shorter than the growth left: 60 s at x2 (120 points), then the rest at x1.
    const t = newGame()
    t.cans = { tin: 0 }
    t.plots[12] = { id: 98, genome: teal, growth: 0 }
    water(t, 12, 'tin')
    expect(timeToBloom(t.plots[12]!)).toBeCloseTo(60 + 480)
  })

  it('keep a stronger boost that is still running; an equal or stronger can restarts it', () => {
    const s = newGame()
    s.cans = { tin: 0, copper: 0, silver: 0 }
    s.plots[12] = { id: 99, genome: genome('silver', 'silver'), growth: 0 }
    expect(water(s, 12, 'copper').ok).toBe(true)
    tick(s, 40)
    expect(water(s, 12, 'tin').ok).toBe(false) // weaker
    expect(s.cans.tin).toBe(0)
    expect(s.plots[12]!.boost).toEqual({ power: 5, left: 20 })
    expect(water(s, 12, 'silver').ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 20, left: BOOST_SECONDS })
    tick(s, BOOST_SECONDS)
    expect(water(s, 12, 'tin').ok).toBe(true) // the silver boost wore off
  })

  it('each tier is more powerful for its price, and all cans share the boost time and refill', () => {
    for (let i = 1; i < WATERING_CANS.length; i++) {
      expect(WATERING_CANS[i].power).toBeGreaterThan(WATERING_CANS[i - 1].power)
      expect(WATERING_CANS[i].cost).toBeGreaterThan(WATERING_CANS[i - 1].cost)
    }
    expect(WATERING_CANS.map((c) => c.power)).toEqual([2, 5, 20, 100])
    expect(CAN_REFILL_SECONDS).toBe(30)
    expect(BOOST_SECONDS).toBe(60)
  })

  it('version 6 saves migrate with no cans', () => {
    const { cans: _, ...rest } = newGame()
    const old: SaveV6 = { ...rest, version: 6 }
    const out = migrateSave(old)
    expect(out.version).toBe(9)
    expect(out.cans).toEqual({})
  })
})

describe('moving flowers', () => {
  const g = genome('red', 'red')

  it('replants onto an empty cleared patch, keeping growth', () => {
    const s = newGame()
    s.plots[11] = { id: 1, genome: g, growth: 4 }
    expect(moveFlower(s, 11, 13).ok).toBe(true)
    expect(s.plots[11]).toBeNull()
    expect(s.plots[13]).toEqual({ id: 1, genome: g, growth: 4 })
  })

  it('swaps with a flower already there', () => {
    const s = newGame()
    const other = genome('blue', 'blue')
    s.plots[11] = { id: 1, genome: g, growth: 4 }
    s.plots[12] = { id: 2, genome: other, growth: 7 }
    expect(moveFlower(s, 11, 12).ok).toBe(true)
    expect(s.plots[11]!.id).toBe(2)
    expect(s.plots[12]!.id).toBe(1)
  })

  it('refuses locked patches, empty sources and the same patch', () => {
    const s = newGame()
    s.plots[11] = { id: 1, genome: g, growth: 4 }
    expect(moveFlower(s, 11, 0).ok).toBe(false) // overgrown
    expect(moveFlower(s, 12, 13).ok).toBe(false) // nothing there
    expect(moveFlower(s, 11, 11).ok).toBe(false)
    expect(s.plots[11]!.id).toBe(1)
  })
})

describe('mutation colors', () => {
  it('white and black are tier 3 and have no recipe: they only come from mutation', () => {
    for (const c of MUTANT_COLORS) {
      expect(COLOR_TIER[c]).toBe(3)
      expect(RECIPES.some((r) => r.result === c)).toBe(false)
    }
  })

  it('tier 4 is white and black with each other or with a bred tier-3 color', () => {
    const tier4 = RECIPES.filter((r) => COLOR_TIER[r.result] === 4)
    expect(tier4).toHaveLength(13)
    for (const r of tier4) expect([r.a, r.b].some((c) => MUTANT_COLORS.includes(c))).toBe(true)
    expect(findRecipe('black', 'white')!.result).toBe('silver')
    expect(findRecipe('teal', 'white')!.result).toBe('seafoam')
    expect(findRecipe('indigo', 'black')!.result).toBe('navy')
  })

  it('white and black with a primary or secondary make a tier-3 tint or shade', () => {
    const tints = RECIPES.filter((r) => COLOR_TIER[r.result] === 3 && [r.a, r.b].some((c) => MUTANT_COLORS.includes(c)))
    expect(tints).toHaveLength(12)
    for (const r of tints) {
      const other = MUTANT_COLORS.includes(r.a) ? r.b : r.a
      expect(COLOR_TIER[other]).toBeLessThanOrEqual(2)
    }
    expect(findRecipe('red', 'white')!.result).toBe('pink')
    expect(findRecipe('green', 'black')!.result).toBe('forest')
    expect(breed(genome('white', 'white'), genome('red', 'red'), 0, () => 0.2).color).toEqual(['pink', 'pink']) // 25%
    expect(breed(genome('white', 'white'), genome('red', 'red'), 0, () => 0.3).color).toEqual(['white', 'red'])
  })

  it('mutation only makes white or black once the matching skill is learned', () => {
    // Every roll 0.99: each allele mutates (0.99 < 1) into the last color of the pool, which is
    // blue without skills, white with Pale bloom and black with both mutation skills.
    const rolls = () => 0.99
    const red = genome('red', 'red')
    expect(breed(red, red, 1, rolls).color).toEqual(['blue', 'blue'])
    expect(breed(red, red, 1, rolls, ['white']).color).toEqual(['white', 'white'])
    expect(breed(red, red, 1, rolls, ['white', 'black']).color).toEqual(['black', 'black'])
    // Through the game: no skills, no white or black, even with every color allele mutating.
    const s = newGame()
    s.unlocked.fill(true)
    s.plots[11] = { id: 90, genome: red, growth: 1e9 }
    s.plots[12] = { id: 91, genome: red, growth: 1e9 }
    s.pollen = 1e9
    for (let k = 0; k < 15; k++) breedFlowers(s, 11, 12, seq(0.5, 0, 0.8, 0.5, 0, 0.8))
    expect(s.seeds.slice(3).flatMap((x) => x.genome.color).some((c) => MUTANT_COLORS.includes(c as Color))).toBe(false)
  })

  it('the seed bag holds at most SEED_BAG_SIZE seeds; nothing is charged when it is full', () => {
    const s = newGame()
    s.coins = 10_000
    while (s.seeds.length < SEED_BAG_SIZE) expect(takeUnknownSeed(s).ok).toBe(true)
    expect(bagFull(s)).toBe(true)
    expect(takeUnknownSeed(s).ok).toBe(false)
    expect(s.coins).toBe(10_000)
    // Grown flowers can't be bred into a full bag, and keep their pollen.
    const seedId = s.seeds[0].id
    expect(plant(s, seedId, 11).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 12).ok).toBe(true)
    tick(s, 1e9)
    expect(takeUnknownSeed(s).ok).toBe(true) // planting made room
    expect(takeUnknownSeed(s).ok).toBe(true)
    const pollen = s.pollen
    expect(breedFlowers(s, 11, 12).ok).toBe(false)
    expect(s.pollen).toBe(pollen)
    expect(s.seeds).toHaveLength(SEED_BAG_SIZE)
  })

  it('copies of the free unknown seed sell for nothing; other seeds still sell for a coin', () => {
    const s = newGame() // starters are pure basic primaries, like the free unknown seed
    s.coins = 0
    for (const seed of s.seeds) expect(seedValue(seed)).toBe(0)
    expect(takeUnknownSeed(s).ok).toBe(true)
    expect(sellSeed(s, s.seeds.at(-1)!.id).ok).toBe(true)
    expect(s.coins).toBe(0)
    // A red-looking carrier, a bred trait or a mutant color is still worth a coin.
    expect(seedValue({ id: 1, label: '', genome: { ...canonicalGenome({ color: 'red', petals: 'five', size: 'small', pattern: 'plain' }), color: ['yellow', 'red'] } })).toBe(SEED_SELL_VALUE)
    expect(seedValue({ id: 2, label: '', genome: canonicalGenome({ color: 'red', petals: 'eight', size: 'small', pattern: 'plain' }) })).toBe(SEED_SELL_VALUE)
    expect(seedValue({ id: 3, label: '', genome: canonicalGenome({ color: 'white', petals: 'five', size: 'small', pattern: 'plain' }) })).toBe(SEED_SELL_VALUE)
  })

  it('the free unknown seed is a pure, basic red, yellow or blue, hidden behind its label', () => {
    const s = newGame()
    s.coins = 0
    const got = [0.1, 0.5, 0.9].map((r) => {
      expect(takeUnknownSeed(s, () => r).ok).toBe(true)
      const seed = s.seeds.at(-1)!
      expect(seed.label).toBe('Unknown seed')
      expect(seed.genome.color[0]).toBe(seed.genome.color[1])
      expect(seedValue(seed)).toBe(0)
      const p = express(seed.genome)
      expect([p.petals, p.size, p.pattern]).toEqual(['five', 'small', 'plain'])
      return p.color
    })
    expect(got).toEqual(['red', 'yellow', 'blue'])
    expect(s.coins).toBe(0)
  })
})

describe('pollen shapes', () => {
  const grownField = (cells: Record<number, Color>): GameState => {
    const s = newGame()
    s.unlocked.fill(true)
    for (const [i, c] of Object.entries(cells)) {
      const g = genome(c, c)
      s.plots[+i] = { id: s.nextId++, genome: g, growth: growthNeeded(express(g)) }
    }
    return s
  }
  const at = (r: number, c: number) => r * 5 + c

  it('gives every color a fixed shape sized by tier that fits the field', () => {
    for (const c of COLORS) {
      const { cells } = COLOR_SHAPE[c]
      expect(cells.length).toBe(Math.min(COLOR_TIER[c] + 1, 4))
      expect(Math.min(...cells.map(([r]) => r))).toBe(0)
      expect(Math.min(...cells.map(([, k]) => k))).toBe(0)
      expect(Math.max(...cells.flat())).toBeLessThan(5)
    }
    expect(TETROMINOES.length).toBe(19)
    expect(new Set(TETROMINOES.map((t) => JSON.stringify(t.cells))).size).toBe(19)
    expect(SHAPE_BONUS).toEqual({ 2: 2, 3: 3, 4: 5 })
  })

  it('pays the bonus only for the exact orientation', () => {
    // Red is a pair across, yellow a pair down.
    expect(pollenMultipliers(grownField({ [at(2, 1)]: 'red', [at(2, 2)]: 'red' }))).toContain(2)
    expect(pollenMultipliers(grownField({ [at(1, 1)]: 'red', [at(2, 1)]: 'red' })).every((m) => m === 1)).toBe(true)
    const y = pollenMultipliers(grownField({ [at(1, 1)]: 'yellow', [at(2, 1)]: 'yellow' }))
    expect([y[at(1, 1)], y[at(2, 1)]]).toEqual([2, 2])
    // Orange is the ┌ corner; the ┘ corner doesn't count.
    const o = pollenMultipliers(grownField({ [at(0, 0)]: 'orange', [at(0, 1)]: 'orange', [at(1, 0)]: 'orange' }))
    expect([o[at(0, 0)], o[at(0, 1)], o[at(1, 0)]]).toEqual([3, 3, 3])
    const turned = grownField({ [at(0, 1)]: 'orange', [at(1, 0)]: 'orange', [at(1, 1)]: 'orange' })
    expect(pollenMultipliers(turned).every((m) => m === 1)).toBe(true)
  })

  it('needs the same color, all grown; extra flowers of that color do not break it', () => {
    expect(pollenMultipliers(grownField({ [at(2, 1)]: 'red', [at(2, 2)]: 'blue' })).every((m) => m === 1)).toBe(true)
    const growing = grownField({ [at(2, 1)]: 'red', [at(2, 2)]: 'red' })
    growing.plots[at(2, 2)]!.growth = 1
    expect(pollenMultipliers(growing).every((m) => m === 1)).toBe(true)
    // Three reds in a row: both pairs complete, every red gets x2 (no stacking).
    const row = pollenMultipliers(grownField({ [at(2, 1)]: 'red', [at(2, 2)]: 'red', [at(2, 3)]: 'red', [at(3, 1)]: 'red' }))
    expect([row[at(2, 1)], row[at(2, 2)], row[at(2, 3)], row[at(3, 1)]]).toEqual([2, 2, 2, 1])
  })

  it('tetris shapes give x5 and raise the pollen rate', () => {
    const c: Color = 'coral'
    const cells = Object.fromEntries(COLOR_SHAPE[c].cells.map(([r, k]) => [at(r + 1, k + 1), c])) as Record<number, Color>
    const s = grownField(cells)
    const base = pollenPerSecond(express(genome(c, c)))
    expect(totalPollenRate(s)).toBeCloseTo(base * 4 * 5)
    expect(plotPollenRates(s).filter((r) => r > 0)).toEqual([base * 5, base * 5, base * 5, base * 5].map((x) => expect.closeTo(x)))
  })

  it('a long tick switches the bonus on when the last flower of the shape blooms', () => {
    const s = grownField({ [at(2, 1)]: 'red', [at(2, 2)]: 'red' })
    const late = s.plots[at(2, 2)]!
    late.growth -= 10 // blooms 10 s into the step
    const r = pollenPerSecond(express(late.genome))
    tick(s, 100)
    // First red: 10 s alone, then 90 s at x2. Second red: 90 s at x2.
    expect(s.pollen).toBeCloseTo(r * 10 + r * 2 * 90 * 2)
    // The offline cap still limits each flower's earning seconds.
    const t = grownField({ [at(2, 1)]: 'red', [at(2, 2)]: 'red' })
    t.plots[at(2, 2)]!.growth -= 10
    tick(t, 100, 20)
    expect(t.pollen).toBeCloseTo(r * 10 + r * 2 * 10 + r * 2 * 20)
  })
})

describe('rarity', () => {
  it('names color tiers as rarities, with rainbow legendary and mythic kept free', () => {
    expect(RARITIES.map((r) => r.name)).toEqual(['Common', 'Rare', 'Super Rare', 'Epic', 'Mythic', 'Legendary'])
    expect([rarityOf('red'), rarityOf('orange'), rarityOf('white'), rarityOf('silver'), rarityOf('rainbow')].map((r) => r.id))
      .toEqual(['common', 'rare', 'super-rare', 'epic', 'legendary'])
    expect(COLORS.some((c) => rarityOf(c).id === 'mythic')).toBe(false)
  })
})

describe('skill tree', () => {
  it('earns one point per codex entry and spends them on ranks', () => {
    const s = newGame()
    expect(skillPoints(s)).toBe(0)
    expect(learnSkill(s, 'wild-genes').ok).toBe(false)
    s.codex.push('a', 'b', 'c', 'd', 'e', 'f')
    expect(skillPoints(s)).toBe(6)
    expect(learnSkill(s, 'wild-genes').ok).toBe(true) // rank 1: 1 point
    expect(learnSkill(s, 'wild-genes').ok).toBe(true) // rank 2: 2 points
    expect(skillPoints(s)).toBe(3)
    expect(learnSkill(s, 'wild-genes').ok).toBe(true) // rank 3: 3 points
    expect(learnSkill(s, 'wild-genes').ok).toBe(false) // maxed
    expect(skillPoints(s)).toBe(0)
    expect(s.skills['wild-genes']).toBe(3)
  })

  it('needs the parent skill first', () => {
    const s = newGame()
    s.codex.push(...Array.from({ length: 10 }, (_, i) => `k${i}`))
    expect(learnSkill(s, 'white-mutation').ok).toBe(false)
    expect(learnSkill(s, 'quick-refill').ok).toBe(false)
    expect(learnSkill(s, 'haggler').ok).toBe(false)
    expect(learnSkill(s, 'wild-genes').ok).toBe(true)
    expect(learnSkill(s, 'white-mutation').ok).toBe(true)
    expect(skillPoints(s)).toBe(10 - 1 - 3)
  })

  it('skills boost watering, refills, pollen and sale prices', () => {
    const s = newGame()
    s.codex.push(...Array.from({ length: 30 }, (_, i) => `k${i}`))
    const tin = WATERING_CANS[0]
    const g = genome('red', 'red')
    s.unlocked.fill(true)
    s.plots[12] = { id: 50, genome: g, growth: 1e9 }
    const pollen0 = totalPollenRate(s)
    for (const id of ['deep-soak', 'deep-soak', 'long-soak', 'long-soak', 'quick-refill', 'busy-bees', 'haggler'] as const) {
      expect(learnSkill(s, id).ok).toBe(true)
    }
    expect(canPower(s, tin)).toBeCloseTo(tin.power * 1.5)
    expect(boostSeconds(s)).toBe(BOOST_SECONDS + 60)
    expect(canRefill(s)).toBeCloseTo(CAN_REFILL_SECONDS * 0.85)
    expect(totalPollenRate(s)).toBeCloseTo(pollen0 * 1.2)
    expect(saleValue(s, express(g))).toBe(Math.round(flowerValue(express(g)) * 1.2))
    // Watering uses the boosted numbers.
    s.cans.tin = 0
    s.plots[13] = { id: 51, genome: genome('silver', 'silver'), growth: 0 }
    expect(water(s, 13, 'tin').ok).toBe(true)
    expect(s.plots[13]!.boost).toEqual({ power: tin.power * 1.5, left: BOOST_SECONDS + 60 })
    expect(s.cans.tin).toBeCloseTo(CAN_REFILL_SECONDS * 0.85)
  })

  it('migrates a version 7 save with no skills learned', () => {
    const { skills: _, ...rest } = newGame()
    const old: SaveV7 = { ...rest, version: 7 }
    const out = migrateSave(old)
    expect(out.version).toBe(9)
    expect(out.skills).toEqual({})
  })

  it('migrates a version 8 save with an empty storage', () => {
    const { storage: _, ...rest } = newGame()
    const old: SaveV8 = { ...rest, version: 8 }
    const out = migrateSave(old)
    expect(out.version).toBe(9)
    expect(out.storage).toEqual([])
    expect(out.plots).toEqual(old.plots)
  })
})
