import { describe, expect, it } from 'vitest'
import {
  breed, canonicalGenome, express, findSizeGrowth, similarity, findRecipe, phenotypeKey, randomWildGenome, COLORS, COLOR_TIER, PATTERNS, PETALS,
  RECIPES, SIZES, type Color, type Genome,
} from './genetics'
import {
  breedFlowers, buyCodexSeed, growthRate, isMature, migrateSave, neighbors, newGame, plant, sellFlower, takeCutting, tick,
  unlockPlot, type GameState, type SaveV2,
} from './game'
import {
  BREED_POLLEN_COST, CUTTING_POLLEN_COST, MUTATION_RATE, NEIGHBOR_BOOST, formatDuration, growthNeeded, neighborBonus, plotCost,
  pollenPerSecond,
} from './economy'

/** Size letters: s small, m medium, L large. */
const SIZE_LETTER: Record<string, string> = { s: 'small', m: 'medium', L: 'large' }

const genome = (c1: Color, c2: Color, petals = 'FF', size = 'mm', pattern = 'PP'): Genome => ({
  color: [c1, c2],
  petals: [petals[0], petals[1]],
  size: [SIZE_LETTER[size[0]], SIZE_LETTER[size[1]]],
  pattern: [pattern[0], pattern[1]],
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

  it('handles petal, size and pattern dominance', () => {
    expect(express(genome('red', 'red', 'ed', 'ss', 'xz'))).toEqual({ color: 'red', petals: 'eight', size: 'small', pattern: 'spotted' })
    expect(express(genome('red', 'red', 'dd', 'LL', 'zz'))).toEqual({ color: 'red', petals: 'double', size: 'large', pattern: 'striped' })
    expect(express(genome('red', 'red', 'FF', 'sm')).size).toBe('medium') // the larger size shows
    expect(express(genome('red', 'red', 'FF', 'Ls')).size).toBe('large')
  })
})

describe('color recipes', () => {
  it('every recipe climbs exactly one tier above its highest ingredient', () => {
    for (const r of RECIPES) {
      expect(COLOR_TIER[r.result]).toBe(Math.max(COLOR_TIER[r.a], COLOR_TIER[r.b]) + 1)
    }
  })

  it('every non-primary color has exactly one recipe', () => {
    for (const c of COLORS.filter((c) => COLOR_TIER[c] > 1)) {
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
    expect(breed(genome('white', 'white'), genome('black', 'black'), 0, () => 0.05).color).toEqual(['white', 'black'])
    expect(breed(genome('white', 'white'), genome('black', 'black'), 0, () => 0.02).color).toEqual(['rainbow', 'rainbow'])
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

describe('size growth', () => {
  it('a pure pair may grow one size up, bigger steps being rarer', () => {
    expect(breed(genome('red', 'red', 'FF', 'ss'), genome('red', 'red', 'FF', 'ss'), 0, () => 0.3).size).toEqual(['medium', 'medium'])
    expect(breed(genome('red', 'red', 'FF', 'ss'), genome('red', 'red', 'FF', 'ss'), 0, () => 0.5).size).toEqual(['small', 'small'])
    expect(breed(genome('red', 'red', 'FF', 'mm'), genome('red', 'red', 'FF', 'mm'), 0, () => 0.3).size).toEqual(['medium', 'medium'])
    expect(breed(genome('red', 'red', 'FF', 'mm'), genome('red', 'red', 'FF', 'mm'), 0, () => 0.1).size).toEqual(['large', 'large'])
  })

  it('mixed pairs and large pairs never grow', () => {
    expect(findSizeGrowth('small', 'medium')).toBeUndefined()
    expect(findSizeGrowth('large', 'large')).toBeUndefined()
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

  it('every starter seed is small', () => {
    expect(newGame().seeds.every((s) => express(s.genome).size === 'small')).toBe(true)
  })
})

describe('breed', () => {
  it('two carriers can produce recessive offspring', () => {
    const carrier = genome('red', 'red', 'Fe', 'Ls', 'Px')
    const child = breed(carrier, carrier, 0, seq(0.9))
    expect(express(child)).toEqual({ color: 'red', petals: 'eight', size: 'small', pattern: 'spotted' })
  })

  it('wild genomes contain only primaries and no rare alleles', () => {
    for (let i = 0; i < 200; i++) {
      const g = randomWildGenome()
      expect(g.color.every((a) => COLOR_TIER[a as Color] === 1)).toBe(true)
      expect(g.petals).not.toContain('d')
    }
  })
})

describe('game', () => {
  it('grows, discovers, produces pollen, breeds and sells', () => {
    const s = newGame()
    expect(plant(s, 1, 3).ok).toBe(true)
    expect(plant(s, 2, 4).ok).toBe(true)
    expect(sellFlower(s, 3).ok).toBe(false) // not grown yet

    const coinsBefore = s.coins
    const messages = tick(s, 1000)
    expect(messages.map((d) => d.pheno.color)).toEqual(['red', 'yellow'])
    expect(messages.every((d) => d.bonus > 0)).toBe(true)
    expect(s.codex.length).toBe(2)
    expect(s.coins).toBeGreaterThan(coinsBefore)
    expect(s.pollen).toBeGreaterThan(BREED_POLLEN_COST)

    tick(s, 10)
    expect(s.codex.length).toBe(2) // no repeat discoveries

    const pollen = s.pollen
    expect(breedFlowers(s, 3, 4).ok).toBe(true)
    expect(s.pollen).toBe(pollen - BREED_POLLEN_COST)
    expect(s.seeds.length).toBe(2)

    expect(sellFlower(s, 3).ok).toBe(true)
    expect(s.plots[3]).toBeNull()
  })

  it('cuttings clone the exact genome, hidden genes included', () => {
    const s = newGame()
    plant(s, 1, 3)
    tick(s, 1000)
    const pollen = s.pollen
    expect(takeCutting(s, 3).ok).toBe(true)
    expect(s.pollen).toBe(pollen - CUTTING_POLLEN_COST)
    const cutting = s.seeds.at(-1)!
    expect(cutting.genome).toEqual(s.plots[3]!.genome)
    expect(cutting.genome).not.toBe(s.plots[3]!.genome) // a copy, not shared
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
    plant(s, 1, 3)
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
    const tiers: Color[] = ['red', 'orange', 'coral', 'white', 'rainbow']
    const times = tiers.map((c) => growthNeeded(p(c, 'medium')))
    times.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(times.at(i)!))
    expect(growthNeeded(p('rainbow', 'large'))).toBeCloseTo(365 * 24 * 60 * 60)
  })

  it('offline catch-up grows for the full time but caps pollen', () => {
    const s = newGame()
    plant(s, 1, 3) // small red: 6 growth
    tick(s, 10_000, 100)
    expect(isMature(s.plots[3])).toBe(true)
    expect(s.pollen).toBeCloseTo(pollenPerSecond(express(s.plots[3]!.genome)) * 100)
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
    expect(neighbors(4).sort()).toEqual([0, 1, 2, 3, 5, 6, 7, 8])
    expect(neighbors(0).sort()).toEqual([1, 3, 4])
    expect(neighbors(5).sort()).toEqual([1, 2, 4, 7, 8])
  })

  it('a lone flower grows at the base rate; identical neighbours add the full boost', () => {
    const g = genome('red', 'red')
    expect(growthRate(field({ 4: g }), 4).total).toBe(1)
    const full = field(Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i, g])))
    expect(growthRate(full, 4).total).toBeCloseTo(1 + 8 * NEIGHBOR_BOOST)
    expect(growthRate(full, 0).total).toBeCloseTo(1 + 3 * NEIGHBOR_BOOST)
  })

  it('less similar neighbours boost less, and unrelated ones not at all', () => {
    const s = field({ 4: genome('red', 'red', 'FF', 'LL'), 3: genome('red', 'blue', 'FF', 'LL'), 5: genome('blue', 'blue', 'dd', 'ss', 'zz') })
    const rate = growthRate(s, 4)
    expect(rate.boosts.map((b) => b.index)).toEqual([3])
    expect(rate.total).toBeCloseTo(1 + neighborBonus(7 / 8))
  })

  it('tick grows boosted flowers faster, exactly, even across maturity', () => {
    const g = genome('red', 'red', 'FF', 'LL', 'PP') // large red: needs 13 growth
    const s = field({ 3: g, 4: g })
    const rate = 1 + NEIGHBOR_BOOST
    tick(s, 2)
    expect(s.plots[3]!.growth).toBeCloseTo(2 * rate)
    // One big step: matures after 13 / rate seconds, then produces pollen for the rest.
    const t = field({ 3: g, 4: g })
    tick(t, 100)
    const each = pollenPerSecond(express(g)) * (100 - 13 / rate)
    expect(t.pollen).toBeCloseTo(2 * each)
  })

  it('planting needs a cleared patch; clearing costs coins and gets pricier', () => {
    const s = newGame()
    expect(s.unlocked.filter(Boolean).length).toBe(3)
    expect(plant(s, 1, 0).ok).toBe(false)
    s.coins = 1000
    expect(unlockPlot(s, 0).ok).toBe(true)
    expect(s.coins).toBe(1000 - plotCost(3))
    expect(unlockPlot(s, 0).ok).toBe(false) // already cleared
    expect(unlockPlot(s, 1).ok).toBe(true)
    expect(s.coins).toBe(1000 - plotCost(3) - plotCost(4))
    expect(plant(s, 1, 0).ok).toBe(true)
  })

  it('migrates version 2 saves onto the field', () => {
    const { unlocked: _, ...base } = newGame()
    // Version 2 genomes used L / s size alleles; Ls (medium) becomes a pure medium pair.
    const oldGenome = { ...genome('red', 'red'), size: ['L', 's'] as [string, string] }
    const flower = (id: number) => ({ id, genome: oldGenome, growth: 5 })
    const migrated = (id: number) => ({ id, genome: { ...oldGenome, size: ['medium', 'medium'] }, growth: 5 })
    const old: SaveV2 = {
      ...base, version: 2, nextId: 100,
      plots: [flower(1), null, flower(2), flower(3), null, null, null, null, null, null, flower(4)],
    }
    const s = migrateSave(old)
    expect(s.version).toBe(4)
    expect(s.plots.length).toBe(9)
    expect(s.unlocked.every(Boolean)).toBe(true)
    expect(s.plots[3]).toEqual(migrated(1)) // middle row first, growth kept
    expect(s.plots[5]).toEqual(migrated(2))
    expect(s.plots[1]).toEqual(migrated(3))
    expect(s.seeds.at(-1)!.id).toBe(100) // the 11th plot did not fit, so it became a seed
    expect(s.nextId).toBe(101)

    const small = migrateSave({ ...old, plots: [flower(1), null, null] })
    expect(small.unlocked.filter(Boolean).length).toBe(3)
    expect(small.plots[3]).toEqual(migrated(1))
  })
})
