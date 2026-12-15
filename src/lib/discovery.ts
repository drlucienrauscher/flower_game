// How each species is found, in plain words, for the codex once it has been discovered.
// Built from the game data (sports, hybrids, wild seeds), so it never drifts from the rules.

import { FAMILIES, HYBRIDS, needsRich, SPECIES, family, familyOf, isBroken, species, type Condition, type SpeciesId } from './species'
import { BIZARRE_ROAD, BREAK_SECONDS, ROSE_HOLD } from './economy'

/** A species' name for many of it: "Common Daisies", "Red Tulips". */
const plural = (name: string) => (name.endsWith('s') ? name : name.endsWith('y') ? `${name.slice(0, -1)}ies` : `${name}s`)

/** "A", "A or B", "A, B or C". */
function either(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
}

/** The colours of a beam: "white", "blue", "red, yellow and blue". */
const hues = (colours: string[]) => (colours.length ? either(colours).replace(' or ', ' and ') : 'white')

function when(c: Condition): string {
  switch (c.kind) {
    case 'crowd': {
      if (c.min === 1) {
        const one = c.family ? family(c.family).one.toLowerCase() : either(c.species!.map((s) => species(s).name))
        return `with a ${one} right beside it`
      }
      const what = c.family ? family(c.family).name.toLowerCase() : either(c.species!.map((s) => plural(species(s).name)))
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
    case 'between':
      return `between two ${plural(species(c.species).name)} on opposite sides, with nothing on its other two sides`
    case 'corner':
      return 'alone in a corner of the field, with no other flower within two patches'
    case 'sky':
      return `in the top row, on top of a column of ${family(c.family).name.toLowerCase()} reaching down to the bottom edge`
    case 'shore':
      return `next to an edge of the field that is ${plural(species(c.species).name)} along its whole length`
    case 'mountain':
      return `at the peak of a mountain of ${plural(species(c.species).name)}: 3 on the patches below it, 5 below those, and a ${species(c.sky).name} on either side of it`
    case 'surrounded':
      return `with one each of ${either(c.species.map((s) => species(s).name)).replace(' or ', ' and ')} on the 8 patches around it, corners too`
    case 'light':
      return 'in sunlight'
    case 'beam':
      return c.colours.length > 1 ? `in a single beam of ${hues(c.colours)} light` : `in ${hues(c.colours)} light`
    case 'cross': {
      const [a, b] = c.beams.map(hues)
      return a === b ? `where two beams cross, both ${a}` : `where a ${a} beam and a ${b} beam cross`
    }
    case 'facing':
      return `where two beams meet from opposite sides, both ${hues(c.colours)}`
    case 'bees':
      return `visited by ${either(c.colours.map((x) => `a ${x} bee`)).replace(' or ', ' and ')}, coloured by the light they fly through`
    case 'tune':
      return {
        echo: 'as a bee visits it whose last two notes are the same',
        answer: 'visited by two bees whose last notes are the same two bells, one in one order and one in the other',
        chequer: 'visited by two bees whose last three notes take turns between the same two bells, each starting on the other one',
        mirror: 'visited by two bees whose last notes are the same three bells, one forwards and one backwards',
        round: 'visited by three bees singing a round on the same three bells: the same order, each starting on another bell',
        changes: 'visited by six bees whose last notes are the same three bells, in all six orders there are',
      }[c.how]
    case 'flight':
      return {
        door: 'as a bee visits it straight out of a lily',
        straight: 'on the path of a bee that flies out and home again without ever turning',
        corners: 'in a corner of the field, on the path of a bee that visits the opposite corner too',
        court: 'between four lilies of different kinds, with a bee coming to it out of each',
        tour: 'visited by a bee that has touched all four corners of the field in the same flight',
      }[c.how]
    case 'ring':
      return `with one ${either(c.species.map((s) => species(s).name)).replace(/ or ([^,]*)$/, ' and one $1').replace(/, /g, ', one ')} right beside it`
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
      const parents = sport.bred && (sport.bred[0] === sport.bred[1] ? `two ${plural(species(sport.bred[0]).name)}` : either(sport.bred.map((p) => species(p).name)).replace(' or ', ' and '))
      const bred = parents ? `, grown from a seed bred from ${parents},` : ''
      const entry = sports.get(key) ?? { from: [], text: `${bred} that blooms ${when(sport.when)}` }
      entry.from.push(s.name)
      sports.set(key, entry)
    }
  }
  // Every sport and hybrid always happens once its condition holds.
  for (const { from, text } of sports.values()) lines.push(`Every ${either(from)}${text}.`)
  for (const h of HYBRIDS.filter((x) => x.result === id)) {
    // A broken tulip never sets seed: it can only be the pollen's side.
    if (isBroken(h.a) !== isBroken(h.b)) {
      const [pollen, flower] = isBroken(h.a) ? [h.a, h.b] : [h.b, h.a]
      lines.push(`Carry rich ${species(pollen).name} pollen, from a bed, to a ${species(flower).name}.`)
      continue
    }
    const pair = h.a === h.b ? `two ${species(h.a).name}s` : `${species(h.a).name} with ${species(h.b).name}`
    lines.push(`Cross ${pair}${needsRich(h) ? ', with rich pollen from a bed' : ''}.`)
  }
  // The break flows from tulip to tulip (game.ts, spreadBreaks).
  if (id === 'rembrandt-tulip') lines.push(`The break spreads: a grown tulip touching a broken one breaks ${BREAK_SECONDS} seconds later, and passes it on.`)
  if (id === 'zomerschoon') lines.push('A tulip that two broken tulips touch when its break comes becomes a Zomerschoon.')
  if (id === 'bizarre-tulip') lines.push(`A tulip the break reaches ${BIZARRE_ROAD} tulips from where it began becomes a Bizarre Tulip, and a Bizarre's break makes Bizarres. A broken tulip you move starts its road over.`)
  if (id === 'viceroy-tulip') lines.push('A tulip that a Bizarre Tulip and a red-flamed tulip both touch when its break comes becomes a Viceroy.')
  if (id === 'semper-augustus') lines.push('A Viceroy breaks a second time, into Semper Augustus, when the fire of another break reaches it: one that began somewhere none of the fires that made it did.')
  // Roses come out of fights (game.ts, fightRoses).
  if (id === 'red-rose') lines.push('A Dog Rose that brings down another rose turns red.')
  if (id === 'white-rose') lines.push('A Dog Rose bitten down to its last petal turns white once bees have healed it all the way back.')
  if (id === 'tudor-rose') lines.push('Plant a seed bred from a Red Rose and a White Rose on the ground where a Red Rose on one side and a White Rose on the other brought down a Dog Rose.')
  if (id === 'black-baccara') lines.push('A Red Rose ringed by four Dog Roses turns black once it has brought down all four.')
  if (id === 'blue-rose') lines.push(`A Dog Rose with a Red Rose, a White Rose, a Tudor Rose and a Black Baccara on its four sides turns blue if it holds out for ${ROSE_HOLD} seconds.`)
  // Wild seeds: every family's Common species drifts in from the meadow.
  if (species(id).tier === 1) {
    const k = FAMILIES.findIndex((f) => f.id === familyOf(id))
    lines.push(k === 0
      ? 'Its seeds drift in from the meadow from the start: catch one and plant it.'
      : `Its seeds start to drift in from the meadow once you have found every flower of the ${FAMILIES[k - 1].one.toLowerCase()} family.`)
  }
  return lines
}
