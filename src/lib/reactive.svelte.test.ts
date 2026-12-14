import { it, expect } from 'vitest'
import { newGame, newHive, resetBees, tick } from './game'

// In the page the game is reactive state (a deep proxy): arrays the rules create must be filled
// through the state, not through a copy, or nothing reaches the page.
it('a reactive game still fills bee baskets, makes pollen at home, and musters gatherers', () => {
  const raw = newGame()
  raw.puffs = []
  raw.nextPuff = Infinity
  raw.nextSeed = Infinity
  raw.plots[25] = { id: 1, species: 'common-daisy', growth: 1e9, idle: 1e9 }
  raw.hives = [newHive(24, 'right')]
  raw.hives[0].skills = { 'worker-bee': 1, gatherers: 1 }
  resetBees(raw.hives[0])
  const s = $state(raw)
  tick(s, 3, Infinity, () => 0.5) // to the daisy
  expect(s.hives[0].bees[0].bag).toHaveLength(1)
  tick(s, 3, Infinity, () => 0.5) // home
  expect(s.hives[0].made).toBeGreaterThan(0)
  expect(s.hives[0].gatherers).toHaveLength(1)
})
