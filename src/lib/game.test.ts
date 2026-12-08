import { describe, expect, it } from 'vitest'
import {
  breed, canonicalGenome, express, findRecipe, phenotypeKey, randomWildGenome, COLORS, COLOR_TIER, PATTERNS, PETALS,
  RECIPES, SIZES, type Color, type Genome,
} from './genetics'
import { breedFlowers, buyCodexSeed, isMature, newGame, plant, sellFlower, takeCutting, tick } from './game'
import { BREED_POLLEN_COST, CUTTING_POLLEN_COST, MUTATION_RATE, formatDuration, growSeconds, pollenPerSecond } from './economy'

const genome = (c1: Color, c2: Color, petals = 'FF', size = 'Ls', pattern = 'PP'): Genome => ({
  color: [c1, c2],
  petals: [petals[0], petals[1]],
  size: [size[0], size[1]],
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
    expect(plant(s, 1, 0).ok).toBe(true)
    expect(plant(s, 2, 1).ok).toBe(true)
    expect(sellFlower(s, 0).ok).toBe(false) // not grown yet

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
    expect(breedFlowers(s, 0, 1).ok).toBe(true)
    expect(s.pollen).toBe(pollen - BREED_POLLEN_COST)
    expect(s.seeds.length).toBe(2)

    expect(sellFlower(s, 0).ok).toBe(true)
    expect(s.plots[0]).toBeNull()
  })

  it('cuttings clone the exact genome, hidden genes included', () => {
    const s = newGame()
    plant(s, 1, 0)
    tick(s, 1000)
    const pollen = s.pollen
    expect(takeCutting(s, 0).ok).toBe(true)
    expect(s.pollen).toBe(pollen - CUTTING_POLLEN_COST)
    const cutting = s.seeds.at(-1)!
    expect(cutting.genome).toEqual(s.plots[0]!.genome)
    expect(cutting.genome).not.toBe(s.plots[0]!.genome) // a copy, not shared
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
    plant(s, 1, 0)
    tick(s, 9) // medium flower: matures at exactly 9s, no pollen yet
    expect(s.pollen).toBe(0)
  })
})

describe('grow time', () => {
  const p = (color: Color, size: 'small' | 'medium' | 'large') => ({ color, petals: 'five', size, pattern: 'plain' }) as const

  it('keeps tier 1 at 6 / 9 / 13 seconds by size', () => {
    expect(growSeconds(p('red', 'small'))).toBeCloseTo(6)
    expect(growSeconds(p('red', 'medium'))).toBeCloseTo(9)
    expect(growSeconds(p('red', 'large'))).toBeCloseTo(13)
  })

  it('takes longer at every tier, and a large rainbow takes exactly one year', () => {
    const tiers: Color[] = ['red', 'orange', 'coral', 'white', 'rainbow']
    const times = tiers.map((c) => growSeconds(p(c, 'medium')))
    times.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(times.at(i)!))
    expect(growSeconds(p('rainbow', 'large'))).toBeCloseTo(365 * 24 * 60 * 60)
  })

  it('offline catch-up grows for the full time but caps pollen', () => {
    const s = newGame()
    plant(s, 1, 0) // medium red: 9 s
    tick(s, 10_000, 100)
    expect(isMature(s.plots[0])).toBe(true)
    expect(s.pollen).toBeCloseTo(pollenPerSecond(express(s.plots[0]!.genome)) * 100)
  })

  it('formats long countdowns', () => {
    expect(formatDuration(9)).toBe('9s')
    expect(formatDuration(270)).toBe('4m 30s')
    expect(formatDuration(8 * 3600 + 60)).toBe('8h 1m')
    expect(formatDuration(365 * 86400)).toBe('365d 0h')
  })
})
