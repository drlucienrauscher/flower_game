import { describe, expect, it } from 'vitest'
import {
  breed, canonicalGenome, express, phenotypeKey, randomWildGenome, COLORS, GENES, PATTERNS, PETALS, SIZES, type Genome,
} from './genetics'
import { breedFlowers, buyCodexSeed, newGame, plant, sellFlower, takeCutting, tick } from './game'
import { BREED_POLLEN_COST, CUTTING_POLLEN_COST } from './economy'

const genome = (color: string, petals: string, size: string, pattern: string): Genome => ({
  color: [color[0], color[1]],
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
  it('handles dominance, blending and rare alleles', () => {
    expect(express(genome('ww', 'FF', 'LL', 'PP'))).toEqual({ color: 'white', petals: 'five', size: 'large', pattern: 'plain' })
    expect(express(genome('Rw', 'ee', 'Ls', 'xx')).color).toBe('red')
    expect(express(genome('RB', 'ed', 'ss', 'xz'))).toEqual({ color: 'purple', petals: 'eight', size: 'small', pattern: 'spotted' })
    expect(express(genome('YB', 'dd', 'Ls', 'zz'))).toEqual({ color: 'teal', petals: 'double', size: 'medium', pattern: 'striped' })
    expect(express(genome('VR', 'FF', 'LL', 'PP')).color).toBe('violet')
    expect(express(genome('VV', 'FF', 'LL', 'PP')).color).toBe('midnight')
  })
})

describe('breed', () => {
  it('takes one allele from each parent when there is no mutation', () => {
    const a = genome('RR', 'FF', 'LL', 'PP')
    const b = genome('ww', 'ee', 'ss', 'xx')
    const child = breed(a, b, 0, seq(0.1, 0.9))
    expect(child.color).toEqual(['R', 'w'])
    expect(child.petals).toEqual(['F', 'e'])
  })

  it('two carriers can produce recessive offspring', () => {
    const carrier = genome('Rw', 'Fe', 'Ls', 'Px')
    const child = breed(carrier, carrier, 0, seq(0.9))
    expect(express(child)).toEqual({ color: 'white', petals: 'eight', size: 'small', pattern: 'spotted' })
  })

  it('wild genomes contain no rare alleles', () => {
    for (let i = 0; i < 200; i++) {
      const g = randomWildGenome()
      expect(g.color.every((a) => (GENES.color.common as readonly string[]).includes(a))).toBe(true)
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
