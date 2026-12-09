// Flower genetics: each gene is a pair of alleles, one inherited from each parent.
// Everything here is pure (randomness is injected) so it is easy to test.

export type Rng = () => number

export type Color =
  | 'red' | 'yellow' | 'blue'
  | 'orange' | 'purple' | 'green'
  | 'coral' | 'gold' | 'lime' | 'teal' | 'indigo' | 'magenta'
  | 'white' | 'black'
  | 'pink' | 'butter' | 'sky' | 'apricot' | 'lilac' | 'sage'
  | 'maroon' | 'ochre' | 'midnight' | 'umber' | 'aubergine' | 'forest'
  | 'silver'
  | 'peach' | 'cream' | 'mint' | 'seafoam' | 'lavender' | 'orchid'
  | 'rust' | 'bronze' | 'olive' | 'spruce' | 'navy' | 'plum'
  | 'rainbow'

/** Every color in codex order: by tier, then around the color wheel. */
export const COLORS: Color[] = [
  'red', 'yellow', 'blue',
  'orange', 'purple', 'green',
  'coral', 'gold', 'lime', 'teal', 'indigo', 'magenta', 'white', 'black',
  'pink', 'butter', 'sky', 'apricot', 'lilac', 'sage',
  'maroon', 'ochre', 'midnight', 'umber', 'aubergine', 'forest',
  'silver',
  'peach', 'cream', 'mint', 'seafoam', 'lavender', 'orchid',
  'rust', 'bronze', 'olive', 'spruce', 'navy', 'plum',
  'rainbow',
]

export type Tier = 1 | 2 | 3 | 4 | 5

export const COLOR_TIER: Record<Color, Tier> = {
  red: 1, yellow: 1, blue: 1,
  orange: 2, purple: 2, green: 2,
  coral: 3, gold: 3, lime: 3, teal: 3, indigo: 3, magenta: 3, white: 3, black: 3,
  pink: 3, butter: 3, sky: 3, apricot: 3, lilac: 3, sage: 3,
  maroon: 3, ochre: 3, midnight: 3, umber: 3, aubergine: 3, forest: 3,
  silver: 4,
  peach: 4, cream: 4, mint: 4, seafoam: 4, lavender: 4, orchid: 4,
  rust: 4, bronze: 4, olive: 4, spruce: 4, navy: 4, plum: 4,
  rainbow: 5,
}

/** Colors that are bought in the shop rather than bred (tier 3, no recipe). */
export const SHOP_COLORS: Color[] = ['white', 'black']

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
  // Tier 3: a primary with a neighbouring secondary. (White and black come from the shop.)
  { a: 'red', b: 'orange', result: 'coral' },
  { a: 'yellow', b: 'orange', result: 'gold' },
  { a: 'yellow', b: 'green', result: 'lime' },
  { a: 'blue', b: 'green', result: 'teal' },
  { a: 'blue', b: 'purple', result: 'indigo' },
  { a: 'red', b: 'purple', result: 'magenta' },
  // Tier 3 tints and shades: white or black with a primary or secondary.
  { a: 'white', b: 'red', result: 'pink' },
  { a: 'white', b: 'yellow', result: 'butter' },
  { a: 'white', b: 'blue', result: 'sky' },
  { a: 'white', b: 'orange', result: 'apricot' },
  { a: 'white', b: 'purple', result: 'lilac' },
  { a: 'white', b: 'green', result: 'sage' },
  { a: 'black', b: 'red', result: 'maroon' },
  { a: 'black', b: 'yellow', result: 'ochre' },
  { a: 'black', b: 'blue', result: 'midnight' },
  { a: 'black', b: 'orange', result: 'umber' },
  { a: 'black', b: 'purple', result: 'aubergine' },
  { a: 'black', b: 'green', result: 'forest' },
  // Tier 4: white and black together, or with a bred tier-3 color for a light or dark shade.
  { a: 'white', b: 'black', result: 'silver' },
  { a: 'white', b: 'coral', result: 'peach' },
  { a: 'white', b: 'gold', result: 'cream' },
  { a: 'white', b: 'lime', result: 'mint' },
  { a: 'white', b: 'teal', result: 'seafoam' },
  { a: 'white', b: 'indigo', result: 'lavender' },
  { a: 'white', b: 'magenta', result: 'orchid' },
  { a: 'black', b: 'coral', result: 'rust' },
  { a: 'black', b: 'gold', result: 'bronze' },
  { a: 'black', b: 'lime', result: 'olive' },
  { a: 'black', b: 'teal', result: 'spruce' },
  { a: 'black', b: 'indigo', result: 'navy' },
  { a: 'black', b: 'magenta', result: 'plum' },
  // Tier 5 (rainbow) has no recipe yet.
]

export function findRecipe(x: string, y: string): Recipe | undefined {
  return RECIPES.find((r) => (r.a === x && r.b === y) || (r.a === y && r.b === x))
}

export const GENES = {
  // Color alleles are color names. Only primaries occur naturally (wild seeds, mutation);
  // every other color comes from fusing a recipe pair while breeding.
  color: { common: ['red', 'yellow', 'blue'], rare: [] },
  // Petals, size and pattern alleles are trait names. Only the first step of each ladder occurs
  // naturally; a pure pair can grow one step up while breeding (see TRAIT_LADDERS).
  petals: { common: ['five'], rare: [] },
  size: { common: ['small'], rare: [] },
  pattern: { common: ['plain'], rare: [] },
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

/** Each trait's steps from basic to rarest. */
export const PETALS: Petals[] = ['five', 'eight', 'double']
export const SIZES: Size[] = ['small', 'medium', 'large']
export const PATTERNS: Pattern[] = ['plain', 'spotted', 'striped']

export type LadderGene = 'petals' | 'size' | 'pattern'

/**
 * Trait ladders: a child that inherits two copies of the same step may grow into a pure pair of
 * the next step up. `chances[i]` is the chance to climb from steps[i] to steps[i + 1], so higher
 * steps are rarer. Mixed pairs never grow, and the higher step of a pair is the one that shows.
 */
export const TRAIT_LADDERS: Record<LadderGene, { steps: readonly string[]; chances: readonly number[] }> = {
  petals: { steps: PETALS, chances: [0.4, 0.12] },
  size: { steps: SIZES, chances: [0.4, 0.12] },
  pattern: { steps: PATTERNS, chances: [0.4, 0.12] },
}
export const LADDER_GENES = Object.keys(TRAIT_LADDERS) as LadderGene[]
export const TOTAL_PHENOTYPES = COLORS.length * PETALS.length * SIZES.length * PATTERNS.length

/** The higher-tier allele shows; within a tier, the one listed first in COLORS. */
function colorOf([a, b]: AllelePair): Color {
  const ca = a as Color
  const cb = b as Color
  if (COLOR_TIER[ca] !== COLOR_TIER[cb]) return COLOR_TIER[ca] > COLOR_TIER[cb] ? ca : cb
  return COLORS.indexOf(ca) <= COLORS.indexOf(cb) ? ca : cb
}

/** The higher step of a ladder pair shows, so a flower can carry (and pass on) a lower step. */
function topStep(gene: LadderGene, [a, b]: AllelePair): string {
  const steps = TRAIT_LADDERS[gene].steps
  return steps.indexOf(a) >= steps.indexOf(b) ? a : b
}

export function express(genome: Genome): Phenotype {
  return {
    color: colorOf(genome.color),
    petals: topStep('petals', genome.petals) as Petals,
    size: topStep('size', genome.size) as Size,
    pattern: topStep('pattern', genome.pattern) as Pattern,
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

/** A standard genome that expresses the given phenotype (used for codex seeds): every gene a pure pair. */
export function canonicalGenome(p: Phenotype): Genome {
  return {
    color: [p.color, p.color],
    petals: [p.petals, p.petals],
    size: [p.size, p.size],
    pattern: [p.pattern, p.pattern],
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

/** The step a pure ladder pair can grow into, and the chance, or undefined if it can't grow. */
export function findTraitGrowth(gene: LadderGene, x: string, y: string): { to: string; chance: number } | undefined {
  if (x !== y) return undefined
  const { steps, chances } = TRAIT_LADDERS[gene]
  const i = steps.indexOf(x)
  return i >= 0 && i < chances.length ? { to: steps[i + 1], chance: chances[i] } : undefined
}

const pick = <T>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]

function allAlleles(gene: GeneName): string[] {
  return [...GENES[gene].common, ...GENES[gene].rare]
}

/**
 * Inherit one random allele per gene from each parent; each allele may mutate into any
 * natural allele of that gene. Then, if the two color alleles form a recipe, they fuse into
 * a pure pair of the result color with the recipe's chance; and for petals, size and pattern,
 * two matching alleles may grow into a pure pair of the next step up.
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
  for (const gene of LADDER_GENES) {
    const growth = findTraitGrowth(gene, child[gene][0], child[gene][1])
    if (growth && rng() < growth.chance) child[gene] = [growth.to, growth.to]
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
