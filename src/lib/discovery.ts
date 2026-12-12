// How each species is found, in plain words, for the codex once it has been discovered.
// Built from the game data (sports, hybrids, foraging), so it never drifts from the rules.
import { HIVE_SKILLS } from './hives'
import { HYBRIDS, SPECIES, family, familyOf, species, type Condition, type SpeciesId } from './species'

/** "A", "A or B", "A, B or C". */
function either(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
}

function when(c: Condition): string {
  switch (c.kind) {
    case 'crowd': {
      if (c.min === 1) {
        const one = c.family ? family(c.family).one.toLowerCase() : either(c.species!.map((s) => species(s).name))
        return `with a ${one} right beside it`
      }
      const what = c.family ? family(c.family).name.toLowerCase() : either(c.species!.map((s) => `${species(s).name}s`))
      return `with at least ${c.min} ${what} right beside it`
    }
    case 'alone':
      return 'with no flower right beside it'
    case 'tended':
      return 'after bees tended it while it grew'
    case 'beside': {
      const what = [...(c.families ?? []).map((f) => family(f).one.toLowerCase()), ...(c.species ?? []).map((s) => species(s).name)]
      return `beside a grown ${either(what)}`
    }
  }
}

/** Plain sentences saying how a species is found. */
export function howFound(id: SpeciesId): string[] {
  const lines: string[] = []
  // Sports: group the species that turn into this one under the same condition.
  const sports = new Map<string, { from: string[]; text: string }>()
  for (const s of SPECIES) {
    for (const sport of s.sports ?? []) {
      if (sport.to !== id) continue
      const key = JSON.stringify([sport.when, sport.bred])
      const bred = sport.bred ? `, grown from a seed bred from ${either(sport.bred.map((p) => species(p).name)).replace(' or ', ' and ')},` : ''
      const entry = sports.get(key) ?? { from: [], text: `${bred} that blooms ${when(sport.when)}` }
      entry.from.push(s.name)
      sports.set(key, entry)
    }
  }
  // Every sport and hybrid always happens once its condition holds.
  for (const { from, text } of sports.values()) lines.push(`Every ${either(from)}${text}.`)
  for (const h of HYBRIDS.filter((x) => x.result === id)) {
    const pair = h.a === h.b ? `two ${species(h.a).name}s` : `${species(h.a).name} with ${species(h.b).name}`
    lines.push(`Cross ${pair}, with rich pollen from a bed.`)
  }
  // Wild seeds: every family's Common species, foraged by the bees onto the empty patches of their paths.
  if (species(id).tier === 1) {
    const node = HIVE_SKILLS.find((s) => s.family === familyOf(id))
    lines.push(node
      ? `Brought home wild by your bees once the hive has learned ${node.name} and forages ${family(familyOf(id)).name.toLowerCase()}.`
      : 'Brought home wild by your bees from the start: they sow it on an empty patch of their path.')
  }
  return lines
}
