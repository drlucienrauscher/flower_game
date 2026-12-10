// How each species is found, in plain words, for the codex once it has been discovered.
// Built from the game data (sports, hybrids, birds, the shop), so it never drifts from the rules.
import { BIRDS } from './birds'
import { SHOP_SEEDS } from './economy'
import { HYBRIDS, SPECIES, family, species, type Condition, type SpeciesId } from './species'

const percent = (chance: number) => `${Math.round(chance * 100)}%`

/** "A", "A or B", "A, B or C". */
function either(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
}

function when(c: Condition): string {
  switch (c.kind) {
    case 'crowd':
      return `with at least ${c.min} ${family(c.family).name.toLowerCase()} right beside it`
    case 'alone':
      return 'with no flower right beside it'
    case 'watered':
      return 'after being watered while it grew'
    case 'beside': {
      const what = [...(c.families ?? []).map((f) => family(f).one.toLowerCase()), ...(c.species ?? []).map((s) => species(s).name)]
      return `beside a grown ${either(what)}`
    }
    case 'luck':
      return 'by pure luck'
  }
}

/** Plain sentences saying how a species is found (chances before skills). */
export function howFound(id: SpeciesId): string[] {
  const lines: string[] = []
  // Sports: group the species that turn into this one under the same condition and chance.
  const sports = new Map<string, { from: string[]; text: string; chance: number }>()
  for (const s of SPECIES) {
    for (const sport of s.sports ?? []) {
      if (sport.to !== id) continue
      const key = `${JSON.stringify(sport.when)}|${sport.chance}`
      const entry = sports.get(key) ?? { from: [], text: when(sport.when), chance: sport.chance }
      entry.from.push(s.name)
      sports.set(key, entry)
    }
  }
  for (const { from, text, chance } of sports.values()) {
    lines.push(`A ${either(from)} that blooms ${text} (${percent(chance)}).`)
  }
  for (const h of HYBRIDS.filter((x) => x.result === id)) {
    const pair = h.a === h.b ? `two ${species(h.a).name}s` : `${species(h.a).name} with ${species(h.b).name}`
    lines.push(`Cross ${pair}, with rich pollen from a bed (${percent(h.chance)}).`)
  }
  for (const b of BIRDS.filter((x) => x.leaves.includes(id))) {
    const mix = b.mix ? Object.entries(b.mix).map(([f, n]) => `${n} ${f}`).join(' and ') + ' seeds' : 'a mix no other bird wants'
    lines.push(`Left by the ${b.name} when the feeder holds ${mix}.`)
  }
  const offer = SHOP_SEEDS.find((o) => o.species === id)
  if (offer) lines.push(offer.cost ? `Sold in the shop.` : 'Its seeds are free in the shop.')
  return lines
}
