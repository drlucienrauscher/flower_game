import { describe, expect, it } from 'vitest'
import {
  breed, canonicalGenome, express, findTraitGrowth, similarity, findRecipe, phenotypeKey, COLORS, COLOR_TIER, PATTERNS, PETALS,
  RECIPES, SHOP_COLORS, SIZES, type Color, type Genome,
} from './genetics'
import {
  bagFull, breedFlowers, buyCodexSeed, buyShopSeed, seedValue, sellSeed, canClear, orthogonalNeighbors, finishCost, finishGrowth, growthRate, moveFlower, rateIfMoved, isMature, migrateSave, neighbors, newGame, plant, sellFlower, tick,
  unlockPlot, type GameState, type SaveV2,
} from './game'
import {
  BREED_POLLEN_COST, GROWTH_PER_POLLEN, SEED_BAG_SIZE, SEED_SELL_VALUE, SHOP_SEED_COST, MUTATION_RATE, finishGrowthCost, NEIGHBOR_BOOST, formatDuration, growthNeeded, neighborBonus, plotCost,
  breedCost, pollenPerSecond,
} from './economy'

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
      const isTint = [r.a, r.b].some((c) => SHOP_COLORS.includes(c)) && [r.a, r.b].some((c) => COLOR_TIER[c] < 3)
      expect(COLOR_TIER[r.result]).toBe(isTint ? 3 : top + 1)
    }
  })

  it('every bred color above tier 1 has exactly one recipe; shop colors and rainbow have none', () => {
    for (const c of COLORS.filter((c) => COLOR_TIER[c] > 1 && !SHOP_COLORS.includes(c) && c !== 'rainbow')) {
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

  it('codex seeds can be bought only for discovered types and express that type', () => {
    const s = newGame()
    s.coins = 10_000
    const key = 'purple|double|large|striped'
    expect(buyCodexSeed(s, key).ok).toBe(false)
    s.codex.push(key)
    expect(buyCodexSeed(s, key).ok).toBe(true)
    expect(phenotypeKey(express(s.seeds.at(-1)!.genome))).toBe(key)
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
    expect(formatDuration(365 * 86400)).toBe('365d 0h')
  })
})

describe('field and neighbours', () => {
  /** A game with the given genomes planted (cell index -> genome), all cells cleared. */
  const field = (cells: Record<number, Genome>): GameState => {
    const s = newGame()
    s.unlocked.fill(true)
    for (const [i, g] of Object.entries(cells)) s.plots[+i] = { id: s.nextId++, genome: g, growth: 0 }
    return s
  }

  it('similarity counts shared gene copies', () => {
    const a = genome('red', 'red')
    expect(similarity(a, a)).toBe(1)
    expect(similarity(a, genome('red', 'blue'))).toBeCloseTo(7 / 8)
    expect(similarity(genome('red', 'red', 'FF', 'LL', 'PP'), genome('blue', 'blue', 'dd', 'ss', 'zz'))).toBe(0)
    // Order of the two copies does not matter.
    expect(similarity(genome('red', 'blue'), genome('blue', 'red'))).toBe(1)
  })

  it('finds the 8 cells around the middle and 3 around a corner', () => {
    expect(neighbors(12).sort((a, b) => a - b)).toEqual([6, 7, 8, 11, 13, 16, 17, 18])
    expect(neighbors(0).sort((a, b) => a - b)).toEqual([1, 5, 6])
    expect(neighbors(2).sort((a, b) => a - b)).toEqual([1, 3, 6, 7, 8])
  })

  it('a lone flower grows at the base rate; identical neighbours add the full boost', () => {
    const g = genome('red', 'red')
    expect(growthRate(field({ 12: g }), 12).total).toBe(1)
    const full = field(Object.fromEntries(Array.from({ length: 25 }, (_, i) => i).map((i) => [i, g])))
    expect(growthRate(full, 12).total).toBeCloseTo(1 + 8 * NEIGHBOR_BOOST)
    expect(growthRate(full, 0).total).toBeCloseTo(1 + 3 * NEIGHBOR_BOOST)
  })

  it('less similar neighbours boost less, and unrelated ones not at all', () => {
    const s = field({ 12: genome('red', 'red', 'FF', 'LL'), 11: genome('red', 'blue', 'FF', 'LL'), 13: genome('blue', 'blue', 'dd', 'ss', 'zz') })
    const rate = growthRate(s, 12)
    expect(rate.boosts.map((b) => b.index)).toEqual([11])
    expect(rate.total).toBeCloseTo(1 + neighborBonus(7 / 8))
  })

  it('tick grows boosted flowers faster, exactly, even across maturity', () => {
    const g = genome('red', 'red', 'FF', 'LL', 'PP') // large red: needs 13 growth
    const s = field({ 11: g, 12: g })
    const rate = 1 + NEIGHBOR_BOOST
    tick(s, 2)
    expect(s.plots[11]!.growth).toBeCloseTo(2 * rate)
    // One big step: matures after 13 / rate seconds, then produces pollen for the rest.
    const t = field({ 11: g, 12: g })
    tick(t, 100)
    const each = pollenPerSecond(express(g)) * (100 - 13 / rate)
    expect(t.pollen).toBeCloseTo(2 * each)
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
    expect(s.version).toBe(6)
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
    expect(out.version).toBe(6)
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
    expect(out.version).toBe(6)
    expect(out.plots[6]).toEqual(plots[0])
    expect(out.plots[18]).toEqual(plots[8])
    expect(out.unlocked.filter(Boolean).length).toBe(8)
    expect(out.unlocked[16]).toBe(false) // old cell 6 stayed overgrown
    expect(out.unlocked[0]).toBe(false) // the new outer ring starts overgrown
  })
})

describe('finishing with pollen', () => {
  it('costs 1 pollen per 60 growth left, at least 1', () => {
    expect(finishGrowthCost(0.5)).toBe(1)
    expect(finishGrowthCost(GROWTH_PER_POLLEN)).toBe(1)
    expect(finishGrowthCost(GROWTH_PER_POLLEN + 1)).toBe(2)
    expect(finishGrowthCost(8 * 3600)).toBe(480)
  })

  it('makes a growing flower bloom now, records the discovery and charges pollen', () => {
    const s = newGame()
    s.plots[12] = { id: 99, genome: canonicalGenome({ color: 'teal', petals: 'five', size: 'medium', pattern: 'plain' }), growth: 0 }
    const cost = finishCost(s.plots[12]!)
    expect(cost).toBe(10) // 600 growth for a medium tier-3 flower
    expect(finishGrowth(s, 12).ok).toBe(false) // no pollen yet
    s.pollen = 25
    const coins = s.coins
    const out = finishGrowth(s, 12)
    expect(out.ok).toBe(true)
    expect(s.pollen).toBe(15)
    expect(isMature(s.plots[12])).toBe(true)
    expect(out.discoveries!.map((d) => d.pheno.color)).toEqual(['teal'])
    expect(s.codex).toContain('teal|five|medium|plain')
    expect(s.coins).toBeGreaterThan(coins)
    expect(finishGrowth(s, 12).ok).toBe(false) // already grown
    expect(finishGrowth(s, 0).ok).toBe(false) // empty patch
  })

  it('gets cheaper as the flower grows', () => {
    const s = newGame()
    const g = canonicalGenome({ color: 'teal', petals: 'five', size: 'medium', pattern: 'plain' })
    s.plots[12] = { id: 99, genome: g, growth: 300 }
    expect(finishCost(s.plots[12]!)).toBe(5)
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

  it('previews the growth rate at the destination without changing the field', () => {
    const s = newGame()
    s.unlocked.fill(true)
    s.plots[0] = { id: 1, genome: g, growth: 0 }
    s.plots[6] = { id: 2, genome: g, growth: 0 }
    s.plots[12] = { id: 3, genome: g, growth: 0 }
    expect(growthRate(s, 0).total).toBeCloseTo(1 + NEIGHBOR_BOOST) // corner: only cell 6 is close
    expect(rateIfMoved(s, 0, 7)).toBeCloseTo(1 + 2 * NEIGHBOR_BOOST) // next to both 6 and 12
    expect(s.plots[0]!.id).toBe(1)
    expect(s.plots[7]).toBeNull()
  })
})

describe('shop colors', () => {
  it('white and black are tier 3, have no recipe and are only bought', () => {
    for (const c of SHOP_COLORS) {
      expect(COLOR_TIER[c]).toBe(3)
      expect(RECIPES.some((r) => r.result === c)).toBe(false)
    }
  })

  it('tier 4 is white and black with each other or with a bred tier-3 color', () => {
    const tier4 = RECIPES.filter((r) => COLOR_TIER[r.result] === 4)
    expect(tier4).toHaveLength(13)
    for (const r of tier4) expect([r.a, r.b].some((c) => SHOP_COLORS.includes(c))).toBe(true)
    expect(findRecipe('black', 'white')!.result).toBe('silver')
    expect(findRecipe('teal', 'white')!.result).toBe('seafoam')
    expect(findRecipe('indigo', 'black')!.result).toBe('navy')
  })

  it('white and black with a primary or secondary make a tier-3 tint or shade', () => {
    const tints = RECIPES.filter((r) => COLOR_TIER[r.result] === 3 && [r.a, r.b].some((c) => SHOP_COLORS.includes(c)))
    expect(tints).toHaveLength(12)
    for (const r of tints) {
      const other = SHOP_COLORS.includes(r.a) ? r.b : r.a
      expect(COLOR_TIER[other]).toBeLessThanOrEqual(2)
    }
    expect(findRecipe('red', 'white')!.result).toBe('pink')
    expect(findRecipe('green', 'black')!.result).toBe('forest')
    expect(breed(genome('white', 'white'), genome('red', 'red'), 0, () => 0.2).color).toEqual(['pink', 'pink']) // 25%
    expect(breed(genome('white', 'white'), genome('red', 'red'), 0, () => 0.3).color).toEqual(['white', 'red'])
  })

  it('a shop seed costs coins and is a pure color with basic traits', () => {
    const s = newGame()
    expect(buyShopSeed(s, 'white').ok).toBe(false) // 10 coins is not enough
    s.coins = 1000
    expect(buyShopSeed(s, 'black').ok).toBe(true)
    expect(s.coins).toBe(1000 - SHOP_SEED_COST)
    const seed = s.seeds.at(-1)!
    expect(seed.label).toBe('Black seed')
    expect(express(seed.genome)).toEqual({ color: 'black', petals: 'five', size: 'small', pattern: 'plain' })
    expect(seed.genome.color).toEqual(['black', 'black'])
    expect(buyShopSeed(s, 'teal').ok).toBe(false) // not sold
  })

  it('the seed bag holds at most SEED_BAG_SIZE seeds; nothing is charged when it is full', () => {
    const s = newGame()
    s.coins = 10_000
    while (s.seeds.length < SEED_BAG_SIZE) expect(buyShopSeed(s, 'red').ok).toBe(true)
    expect(bagFull(s)).toBe(true)
    expect(buyShopSeed(s, 'red').ok).toBe(false)
    expect(buyShopSeed(s, 'white').ok).toBe(false)
    expect(s.coins).toBe(10_000)
    s.codex.push('red|five|small|plain')
    expect(buyCodexSeed(s, 'red|five|small|plain').ok).toBe(false)
    expect(s.coins).toBe(10_000)
    // Grown flowers can't be bred into a full bag, and keep their pollen.
    const seedId = s.seeds[0].id
    expect(plant(s, seedId, 11).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 12).ok).toBe(true)
    tick(s, 1e9)
    expect(buyShopSeed(s, 'red').ok).toBe(true) // planting made room
    expect(buyShopSeed(s, 'red').ok).toBe(true)
    const pollen = s.pollen
    expect(breedFlowers(s, 11, 12).ok).toBe(false)
    expect(s.pollen).toBe(pollen)
    expect(s.seeds).toHaveLength(SEED_BAG_SIZE)
  })

  it('copies of free shop seeds sell for nothing; other seeds still sell for a coin', () => {
    const s = newGame() // starters are pure basic primaries, the same as the free shop seeds
    s.coins = 0
    for (const seed of s.seeds) expect(seedValue(seed)).toBe(0)
    expect(buyShopSeed(s, 'red').ok).toBe(true)
    expect(sellSeed(s, s.seeds.at(-1)!.id).ok).toBe(true)
    expect(s.coins).toBe(0)
    // A red-looking carrier, a bred trait or a paid shop color is still worth a coin.
    expect(seedValue({ id: 1, label: '', genome: { ...canonicalGenome({ color: 'red', petals: 'five', size: 'small', pattern: 'plain' }), color: ['yellow', 'red'] } })).toBe(SEED_SELL_VALUE)
    expect(seedValue({ id: 2, label: '', genome: canonicalGenome({ color: 'red', petals: 'eight', size: 'small', pattern: 'plain' }) })).toBe(SEED_SELL_VALUE)
    s.coins = 1000
    expect(buyShopSeed(s, 'white').ok).toBe(true)
    expect(seedValue(s.seeds.at(-1)!)).toBe(SEED_SELL_VALUE)
  })

  it('the three primaries are free, pure and basic', () => {
    const s = newGame()
    s.coins = 0
    for (const c of ['red', 'yellow', 'blue'] as Color[]) {
      expect(buyShopSeed(s, c).ok).toBe(true)
      expect(s.seeds.at(-1)!.genome.color).toEqual([c, c])
      expect(express(s.seeds.at(-1)!.genome)).toEqual({ color: c, petals: 'five', size: 'small', pattern: 'plain' })
    }
    expect(s.coins).toBe(0)
  })
})
