// The roses' thorns (the rose chapter): the hearts a bee flies out with, and what each rose in bloom
// does to them as the bee passes over it, out and back.
import type { SpeciesId } from './species'

/** Hearts a bee leaves home with, and the most it can have. With none left it turns straight home. */
export const HEARTS = 4

/** Hearts each rose costs a bee at every pass (below 0) or gives it back. The Blue Rose has no thorns. */
export const THORNS: Partial<Record<SpeciesId, number>> = {
  'dog-rose': -1,
  'red-rose': -2,
  'white-rose': 1,
  'tudor-rose': 2,
  'black-baccara': -3,
}

/** How a bee fares on a flight: the hearts it has, how many it has lost in all, and the roses it has passed. */
export interface Wounds {
  hearts: number
  lost: number
  met: SpeciesId[]
}
export const UNHURT: Wounds = { hearts: HEARTS, lost: 0, met: [] }

/** A bee passes over a rose in bloom. */
export function passRose(w: Wounds, id: SpeciesId): Wounds {
  const hearts = Math.max(0, Math.min(HEARTS, w.hearts + (THORNS[id] ?? 0)))
  return { hearts, lost: w.lost + Math.max(0, w.hearts - hearts), met: [...w.met, id] }
}

/** How a bee fares as it arrives at each stop of a flight, before what stands there; `roseAt` is the rose in bloom on a patch. */
export function woundsAlong(stops: { at: number }[], roseAt: (at: number) => SpeciesId | undefined): Wounds[] {
  let w = UNHURT
  return stops.map(({ at }) => {
    const arriving = w
    const id = roseAt(at)
    if (id) w = passRose(w, id)
    return arriving
  })
}

/**
 * What a growing rose waits for, judged by how each bee fares at each of its visits:
 * blood: a wounded bee; pale: the same bee unhurt, and later on its last heart; mended: an unhurt bee
 * that has passed a Red Rose; bled: a bee that has lost more than its hearts, 6 in all; all: an
 * unhurt bee that has passed every other rose.
 */
export type ThornTale = 'blood' | 'pale' | 'mended' | 'bled' | 'all'
export const BLED = 6
export function thornTale(how: ThornTale, visits: Wounds[][]): boolean {
  const whole = (w: Wounds) => w.hearts === HEARTS
  const some = (ok: (w: Wounds) => boolean) => visits.some((v) => v.some(ok))
  switch (how) {
    case 'blood':
      return some((w) => !whole(w))
    case 'pale':
      return visits.some((v) => v.some((w, k) => whole(w) && v.slice(k + 1).some((x) => x.hearts === 1)))
    case 'mended':
      return some((w) => whole(w) && w.met.includes('red-rose'))
    case 'bled':
      return some((w) => w.lost >= BLED)
    case 'all':
      return some((w) => whole(w) && (Object.keys(THORNS) as SpeciesId[]).every((id) => w.met.includes(id)))
  }
}
