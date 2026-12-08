// Reactive wrapper around the game rules: holds state, runs the loop, saves and loads.
import { MAX_OFFLINE_SECONDS, formatNumber } from './economy'
import { discoveryMessage, migrateSave, newGame, tick, type SaveV2, type SaveV3, type SaveV4, type Discovery, type GameState, type Outcome } from './game'

const SAVE_KEY = 'flower-game-save-v1'
const AUTOSAVE_MS = 10_000

/** Set when a save from an older version had to be replaced; announced once the loop starts. */
let replacedOldSave = false // declared before `game` so loadOrNew() can set it

export const game = $state<GameState>(loadOrNew())

export interface Notice {
  id: number
  text: string
  ok: boolean
}
export const notices = $state<Notice[]>([])
let noticeId = 0

export function notify(text: string, ok = true) {
  notices.unshift({ id: noticeId++, text, ok })
  notices.length = Math.min(notices.length, 6)
}

export interface QueuedDiscovery extends Discovery {
  id: number
}
/** Discoveries waiting to be shown in the pop-up, oldest first. */
export const discoveries = $state<QueuedDiscovery[]>([])
let discoveryId = 0

function announce(found: Discovery[]) {
  for (const d of found) {
    notify(discoveryMessage(d))
    discoveries.push({ ...d, id: discoveryId++ })
  }
}

export function dismissDiscovery() {
  discoveries.shift()
}

/** Run a game action against the reactive state and show its message. */
export function act(fn: (s: GameState) => Outcome): boolean {
  const out = fn(game)
  notify(out.message, out.ok)
  if (out.discoveries) announce(out.discoveries)
  return out.ok
}

function loadOrNew(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as GameState | SaveV2 | SaveV3 | SaveV4 | { version: 1 }
      if (saved.version === 5) return saved
      if (saved.version === 2 || saved.version === 3 || saved.version === 4) return migrateSave(saved)
      // Version 1 used a different color system (white/violet/midnight alleles) that doesn't map over.
      replacedOldSave = true
    }
  } catch (e) {
    console.warn('Could not load save, starting fresh.', e)
  }
  return newGame()
}

export function save() {
  game.savedAt = Date.now()
  localStorage.setItem(SAVE_KEY, JSON.stringify(game))
}

export function resetGame() {
  localStorage.removeItem(SAVE_KEY)
  Object.assign(game, newGame())
  notices.length = 0
  discoveries.length = 0
  notify('Started a new garden.')
}

/** Starts the game loop and autosave; returns a cleanup function. */
export function startLoop(): () => void {
  if (replacedOldSave) {
    replacedOldSave = false
    notify('Flower colors were reworked, so your garden started fresh.')
  }
  // Catch up on time passed while the game was closed: flowers grow for the full time,
  // but pollen is only earned for up to MAX_OFFLINE_SECONDS.
  const away = Math.max(0, (Date.now() - game.savedAt) / 1000)
  if (away > 5) {
    const pollenBefore = game.pollen
    announce(tick(game, away, MAX_OFFLINE_SECONDS))
    notify(`While you were away your garden made ${formatNumber(game.pollen - pollenBefore)} pollen.`)
  }

  let last = performance.now()
  let frame = 0
  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1) // big gaps (hidden tab) are handled by the visibility catch-up
    last = now
    announce(tick(game, dt))
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)

  // Background tabs pause requestAnimationFrame; catch up when the tab returns.
  let hiddenAt = 0
  const onVisibility = () => {
    if (document.hidden) {
      hiddenAt = performance.now()
      save()
    } else if (hiddenAt) {
      const gap = (performance.now() - hiddenAt) / 1000
      announce(tick(game, gap, MAX_OFFLINE_SECONDS))
      last = performance.now()
    }
  }

  const interval = setInterval(save, AUTOSAVE_MS)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('beforeunload', save)
  return () => {
    cancelAnimationFrame(frame)
    clearInterval(interval)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('beforeunload', save)
  }
}
