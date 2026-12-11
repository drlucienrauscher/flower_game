// How each species is found, in plain words, for the codex once it has been discovered.
// Built from the game data (sports, hybrids, birds, the shop), so it never drifts from the rules.
import { BIRDS } from './birds'
import { SHOP_SEEDS } from './economy'
import { HYBRIDS, SPECIES, family, species, type Condition, type SpeciesId } from './species'

/** "A", "A or B", "A, B or C". */
function either(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
}

function when(c: Condition): string {
  switch (c.kind) {
    case 'crowd': {
      const what = c.family ? family(c.family).name.toLowerCase() : either(c.species!.map((s) => `${species(s).name}s`))
      return `with at least ${c.min} ${what} right beside it`
    }
    case 'alone':
      return 'with no flower right beside it'
    case 'watered':
      return 'after being watered while it grew'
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
  for (const b of BIRDS.filter((x) => x.leaves.includes(id))) {
    const mix = b.mix ? Object.entries(b.mix).map(([f, n]) => `${n} ${f}`).join(' and ') + ' seeds' : 'a mix no other bird wants'
    lines.push(
      b.otherwise
        ? `Sometimes left by the ${b.name} when the feeder holds ${mix}: the rarer the seeds, the likelier.`
        : `Left by the ${b.name} when the feeder holds ${mix}.`,
    )
  }
  const offer = SHOP_SEEDS.find((o) => o.species === id)
  if (offer) lines.push(offer.cost ? `Sold in the shop.` : 'Its seeds are free in the shop.')
  return lines
}
