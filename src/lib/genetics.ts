// Flower genetics: each gene is a pair of alleles, one inherited from each parent.
// Everything here is pure (randomness is injected) so it is easy to test.

export type Rng = () => number

export const GENES = {
  // R/Y/B blend with each other, w is recessive white, V is a rare mutation.
  color: { common: ['R', 'Y', 'B', 'w'], rare: ['V'] },
  // F = five petals (dominant), e = eight petals, d = double bloom (rare, recessive).
  petals: { common: ['F', 'e'], rare: ['d'] },
  // Incomplete dominance: LL large, Ls medium, ss small.
  size: { common: ['L', 's'], rare: [] },
  // P = plain (dominant), x = spotted, z = striped (rare, recessive).
  pattern: { common: ['P', 'x'], rare: ['z'] },
} as const

export type GeneName = keyof typeof GENES
export type AllelePair = [string, string]
export type Genome = Record<GeneName, AllelePair>

export const GENE_NAMES = Object.keys(GENES) as GeneName[]

export type Color =
  | 'white' | 'red' | 'yellow' | 'blue'
  | 'orange' | 'purple' | 'teal'
  | 'violet' | 'midnight'
export type Petals = 'five' | 'eight' | 'double'
export type Size = 'small' | 'medium' | 'large'
export type Pattern = 'plain' | 'spotted' | 'striped'

export interface Phenotype {
  color: Color
  petals: Petals
  size: Size
  pattern: Pattern
}

export const COLORS: Color[] = ['white', 'red', 'yellow', 'blue', 'orange', 'purple', 'teal', 'violet', 'midnight']
export const PETALS: Petals[] = ['five', 'eight', 'double']
export const SIZES: Size[] = ['small', 'medium', 'large']
export const PATTERNS: Pattern[] = ['plain', 'spotted', 'striped']
export const TOTAL_PHENOTYPES = COLORS.length * PETALS.length * SIZES.length * PATTERNS.length

const BLENDS: Record<string, Color> = { RY: 'orange', BR: 'purple', BY: 'teal' }
const PRIMARY: Record<string, Color> = { R: 'red', Y: 'yellow', B: 'blue' }

function colorOf([a, b]: AllelePair): Color {
  if (a === 'V' && b === 'V') return 'midnight'
  if (a === 'V' || b === 'V') return 'violet'
  if (a === 'w' && b === 'w') return 'white'
  if (a === 'w') return PRIMARY[b]
  if (b === 'w') return PRIMARY[a]
  if (a === b) return PRIMARY[a]
  return BLENDS[[a, b].sort().join('')]
}

function petalsOf(pair: AllelePair): Petals {
  if (pair.includes('F')) return 'five'
  if (pair.includes('e')) return 'eight'
  return 'double'
}

function sizeOf(pair: AllelePair): Size {
  const large = pair.filter((a) => a === 'L').length
  return large === 2 ? 'large' : large === 1 ? 'medium' : 'small'
}

function patternOf(pair: AllelePair): Pattern {
  if (pair.includes('P')) return 'plain'
  if (pair.includes('x')) return 'spotted'
  return 'striped'
}

export function express(genome: Genome): Phenotype {
  return {
    color: colorOf(genome.color),
    petals: petalsOf(genome.petals),
    size: sizeOf(genome.size),
    pattern: patternOf(genome.pattern),
  }
}

export function phenotypeKey(p: Phenotype): string {
  return `${p.color}|${p.petals}|${p.size}|${p.pattern}`
}

export function parsePhenotypeKey(key: string): Phenotype {
  const [color, petals, size, pattern] = key.split('|')
  return { color, petals, size, pattern } as Phenotype
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function phenotypeName(p: Phenotype): string {
  const parts: string[] = []
  if (p.size !== 'medium') parts.push(cap(p.size))
  if (p.pattern !== 'plain') parts.push(cap(p.pattern))
  parts.push(cap(p.color))
  if (p.petals === 'eight') parts.push('Star')
  if (p.petals === 'double') parts.push('Double')
  parts.push('Bloom')
  return parts.join(' ')
}

const CANONICAL: { [G in GeneName]: Record<string, AllelePair> } = {
  color: {
    white: ['w', 'w'], red: ['R', 'R'], yellow: ['Y', 'Y'], blue: ['B', 'B'],
    orange: ['R', 'Y'], purple: ['R', 'B'], teal: ['Y', 'B'],
    violet: ['V', 'w'], midnight: ['V', 'V'],
  },
  petals: { five: ['F', 'F'], eight: ['e', 'e'], double: ['d', 'd'] },
  size: { small: ['s', 's'], medium: ['L', 's'], large: ['L', 'L'] },
  pattern: { plain: ['P', 'P'], spotted: ['x', 'x'], striped: ['z', 'z'] },
}

/** A standard genome that expresses the given phenotype (used for codex seeds). */
export function canonicalGenome(p: Phenotype): Genome {
  return {
    color: [...CANONICAL.color[p.color]],
    petals: [...CANONICAL.petals[p.petals]],
    size: [...CANONICAL.size[p.size]],
    pattern: [...CANONICAL.pattern[p.pattern]],
  }
}

/** Plain deep copy (also safe on Svelte state proxies, unlike structuredClone). */
export function copyGenome(g: Genome): Genome {
  return {
    color: [g.color[0], g.color[1]],
    petals: [g.petals[0], g.petals[1]],
    size: [g.size[0], g.size[1]],
    pattern: [g.pattern[0], g.pattern[1]],
  }
}

const pick = <T>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]

function allAlleles(gene: GeneName): string[] {
  return [...GENES[gene].common, ...GENES[gene].rare]
}

/** Inherit one random allele from each parent; each allele may mutate into any allele of that gene. */
export function breed(a: Genome, b: Genome, mutationRate: number, rng: Rng = Math.random): Genome {
  const child = {} as Genome
  for (const gene of GENE_NAMES) {
    const inherit = (parent: Genome) => {
      const allele = pick(parent[gene], rng)
      return rng() < mutationRate ? pick(allAlleles(gene), rng) : allele
    }
    child[gene] = [inherit(a), inherit(b)]
  }
  return child
}

/** A wild seed: random common alleles only, so rare traits must be bred for. */
export function randomWildGenome(rng: Rng = Math.random): Genome {
  const g = {} as Genome
  for (const gene of GENE_NAMES) {
    const common = GENES[gene].common
    g[gene] = [pick(common, rng), pick(common, rng)]
  }
  return g
}
