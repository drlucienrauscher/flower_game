// Flower genetics: each gene is a pair of alleles, one inherited from each parent.
// Everything here is pure (randomness is injected) so it is easy to test.

export type Rng = () => number

export type Color =
  | 'red' | 'yellow' | 'blue'
  | 'orange' | 'purple' | 'green'
  | 'coral' | 'gold' | 'lime' | 'teal' | 'indigo' | 'magenta'
  | 'white' | 'silver' | 'black'
  | 'rainbow'

/** Every color in codex order: by tier, then around the color wheel. */
export const COLORS: Color[] = [
  'red', 'yellow', 'blue',
  'orange', 'purple', 'green',
  'coral', 'gold', 'lime', 'teal', 'indigo', 'magenta',
  'white', 'silver', 'black',
  'rainbow',
]

export type Tier = 1 | 2 | 3 | 4 | 5

export const COLOR_TIER: Record<Color, Tier> = {
  red: 1, yellow: 1, blue: 1,
  orange: 2, purple: 2, green: 2,
  coral: 3, gold: 3, lime: 3, teal: 3, indigo: 3, magenta: 3,
  white: 4, silver: 4, black: 4,
  rainbow: 5,
}

/** Chance that a recipe pair fuses into its result, by the result's tier. */
export const RECIPE_CHANCE: Record<Tier, number> = { 1: 1, 2: 0.5, 3: 0.25, 4: 0.1, 5: 0.03 }

export interface Recipe {
  a: Color
  b: Color
  result: Color
}

/** Two inherited color alleles that may fuse into a new color. Order of a/b does not matter. */
export const RECIPES: Recipe[] = [
  // Tier 2: primaries mix into secondaries.
  { a: 'red', b: 'yellow', result: 'orange' },
  { a: 'red', b: 'blue', result: 'purple' },
  { a: 'yellow', b: 'blue', result: 'green' },
  // Tier 3: a primary with a neighbouring secondary.
  { a: 'red', b: 'orange', result: 'coral' },
  { a: 'yellow', b: 'orange', result: 'gold' },
  { a: 'yellow', b: 'green', result: 'lime' },
  { a: 'blue', b: 'green', result: 'teal' },
  { a: 'blue', b: 'purple', result: 'indigo' },
  { a: 'red', b: 'purple', result: 'magenta' },
  // Tier 4: opposite tertiaries cancel into neutrals.
  { a: 'coral', b: 'teal', result: 'white' },
  { a: 'lime', b: 'magenta', result: 'silver' },
  { a: 'gold', b: 'indigo', result: 'black' },
  // Tier 5: light and dark together.
  { a: 'white', b: 'black', result: 'rainbow' },
]

export function findRecipe(x: string, y: string): Recipe | undefined {
  return RECIPES.find((r) => (r.a === x && r.b === y) || (r.a === y && r.b === x))
}

export const GENES = {
  // Color alleles are color names. Only primaries occur naturally (wild seeds, mutation);
  // every other color comes from fusing a recipe pair while breeding.
  color: { common: ['red', 'yellow', 'blue'], rare: [] },
  // F = five petals (dominant), e = eight petals, d = double bloom (rare, recessive).
  petals: { common: ['F', 'e'], rare: ['d'] },
  // Size alleles are size names. Only small occurs naturally; a pure pair can grow one size
  // up while breeding (see SIZE_GROWTH).
  size: { common: ['small'], rare: [] },
  // P = plain (dominant), x = spotted, z = striped (rare, recessive).
  pattern: { common: ['P', 'x'], rare: ['z'] },
} as const

export type GeneName = keyof typeof GENES
export type AllelePair = [string, string]
export type Genome = Record<GeneName, AllelePair>

export const GENE_NAMES = Object.keys(GENES) as GeneName[]

export type Petals = 'five' | 'eight' | 'double'
export type Size = 'small' | 'medium' | 'large'
export type Pattern = 'plain' | 'spotted' | 'striped'

export interface Phenotype {
  color: Color
  petals: Petals
  size: Size
  pattern: Pattern
}

export const PETALS: Petals[] = ['five', 'eight', 'double']
/** Sizes from smallest to largest. */
export const SIZES: Size[] = ['small', 'medium', 'large']

/**
 * Size growth: a child that inherits two copies of the same size may grow into a pure pair
 * of the next size up, with these odds. Bigger steps are rarer. Mixed pairs never grow.
 */
export const SIZE_GROWTH: { from: Size; to: Size; chance: number }[] = [
  { from: 'small', to: 'medium', chance: 0.4 },
  { from: 'medium', to: 'large', chance: 0.12 },
]
export const PATTERNS: Pattern[] = ['plain', 'spotted', 'striped']
export const TOTAL_PHENOTYPES = COLORS.length * PETALS.length * SIZES.length * PATTERNS.length

/** The higher-tier allele shows; within a tier, the one listed first in COLORS. */
function colorOf([a, b]: AllelePair): Color {
  const ca = a as Color
  const cb = b as Color
  if (COLOR_TIER[ca] !== COLOR_TIER[cb]) return COLOR_TIER[ca] > COLOR_TIER[cb] ? ca : cb
  return COLORS.indexOf(ca) <= COLORS.indexOf(cb) ? ca : cb
}

function petalsOf(pair: AllelePair): Petals {
  if (pair.includes('F')) return 'five'
  if (pair.includes('e')) return 'eight'
  return 'double'
}

/** The larger size allele shows, so a medium flower can still carry (and pass on) small. */
function sizeOf([a, b]: AllelePair): Size {
  return SIZES.indexOf(a as Size) >= SIZES.indexOf(b as Size) ? (a as Size) : (b as Size)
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

const CANONICAL: { [G in Exclude<GeneName, 'color' | 'size'>]: Record<string, AllelePair> } = {
  petals: { five: ['F', 'F'], eight: ['e', 'e'], double: ['d', 'd'] },
  pattern: { plain: ['P', 'P'], spotted: ['x', 'x'], striped: ['z', 'z'] },
}

/** A standard genome that expresses the given phenotype (used for codex seeds). Colors and sizes are pure pairs. */
export function canonicalGenome(p: Phenotype): Genome {
  return {
    color: [p.color, p.color],
    petals: [...CANONICAL.petals[p.petals]],
    size: [p.size, p.size],
    pattern: [...CANONICAL.pattern[p.pattern]],
  }
}

/**
 * How genetically alike two flowers are, from 0 (nothing shared) to 1 (identical genes).
 * For each gene, count the alleles the two pairs share (0-2, order ignored), then
 * average over every gene, so new genes are included automatically.
 */
export function similarity(a: Genome, b: Genome): number {
  let shared = 0
  for (const gene of GENE_NAMES) {
    const rest = [...b[gene]]
    for (const allele of a[gene]) {
      const i = rest.indexOf(allele)
      if (i >= 0) {
        shared++
        rest.splice(i, 1)
      }
    }
  }
  return shared / (2 * GENE_NAMES.length)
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

export function findSizeGrowth(x: string, y: string) {
  return x === y ? SIZE_GROWTH.find((g) => g.from === x) : undefined
}

const pick = <T>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]

function allAlleles(gene: GeneName): string[] {
  return [...GENES[gene].common, ...GENES[gene].rare]
}

/**
 * Inherit one random allele per gene from each parent; each allele may mutate into any
 * natural allele of that gene. Then, if the two color alleles form a recipe, they fuse into
 * a pure pair of the result color with the recipe's chance; and if the two size alleles
 * match, they may grow into a pure pair of the next size up.
 */
export function breed(a: Genome, b: Genome, mutationRate: number, rng: Rng = Math.random): Genome {
  const child = {} as Genome
  for (const gene of GENE_NAMES) {
    const inherit = (parent: Genome) => {
      const allele = pick(parent[gene], rng)
      return rng() < mutationRate ? pick(allAlleles(gene), rng) : allele
    }
    child[gene] = [inherit(a), inherit(b)]
  }
  const recipe = findRecipe(child.color[0], child.color[1])
  if (recipe && rng() < RECIPE_CHANCE[COLOR_TIER[recipe.result]]) {
    child.color = [recipe.result, recipe.result]
  }
  const growth = findSizeGrowth(child.size[0], child.size[1])
  if (growth && rng() < growth.chance) {
    child.size = [growth.to, growth.to]
  }
  return child
}

/** A wild seed: random natural alleles only, so rare traits must be bred for. */
export function randomWildGenome(rng: Rng = Math.random): Genome {
  const g = {} as Genome
  for (const gene of GENE_NAMES) {
    const common = GENES[gene].common
    g[gene] = [pick(common, rng), pick(common, rng)]
  }
  return g
}
