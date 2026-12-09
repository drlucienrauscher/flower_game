// Reactive wrapper around the game rules: holds state, runs the loop, saves and loads.
import { MAX_OFFLINE_SECONDS, formatNumber } from './economy'
import { discoveryMessage, migrateSave, newGame, tick, type SaveV2, type SaveV3, type SaveV4, type SaveV5, type SaveV6, type SaveV7, type Discovery, type GameState, type Outcome } from './game'

const SAVE_KEY = 'flower-game-save-v1'
/** Saves the game did not load as-is (migrated, unreadable, or reset), newest first. */
const BACKUP_KEY = 'flower-game-save-backups'
const MAX_BACKUPS = 5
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

/**
 * Keep a copy of a raw save before it gets migrated, replaced or reset, so a bug can never
 * lose progress for good. Read them from the browser console with:
 *   JSON.parse(localStorage.getItem('flower-game-save-backups'))
 */
function backupSave(raw: string, reason: string) {
  try {
    const list: { at: string; reason: string; save: string }[] = JSON.parse(localStorage.getItem(BACKUP_KEY) ?? '[]')
    if (list[0]?.save === raw) return
    list.unshift({ at: new Date().toISOString(), reason, save: raw })
    localStorage.setItem(BACKUP_KEY, JSON.stringify(list.slice(0, MAX_BACKUPS)))
  } catch (e) {
    console.warn('Could not back up the save.', e)
  }
}

function loadOrNew(): GameState {
  const raw = localStorage.getItem(SAVE_KEY)
  if (!raw) return newGame()
  try {
    const saved = JSON.parse(raw) as GameState | SaveV2 | SaveV3 | SaveV4 | SaveV5 | SaveV6 | SaveV7 | { version: number }
    if (saved.version === 8) return saved as GameState
    if (saved.version === 2 || saved.version === 3 || saved.version === 4 || saved.version === 5 || saved.version === 6 || saved.version === 7) {
      backupSave(raw, `migrated from version ${saved.version}`)
      return migrateSave(saved as SaveV2 | SaveV3 | SaveV4 | SaveV5 | SaveV6 | SaveV7)
    }
    // Version 1 (an old color system) or a version this code doesn't know.
    backupSave(raw, `unknown version ${saved.version}`)
  } catch (e) {
    console.warn('Could not load save, starting fresh.', e)
    backupSave(raw, 'could not be read')
  }
  replacedOldSave = true
  return newGame()
}

export function save() {
  game.savedAt = Date.now()
  localStorage.setItem(SAVE_KEY, JSON.stringify(game))
}

export function resetGame() {
  const raw = localStorage.getItem(SAVE_KEY)
  if (raw) backupSave(raw, 'reset by the player')
  localStorage.removeItem(SAVE_KEY)
  Object.assign(game, newGame())
  notices.length = 0
  discoveries.length = 0
  notify('Started a new garden.')
}

/** Starts the game loop and autosave; returns a cleanup function. */
/** Stops the running loop, if any; only one loop may run and autosave at a time. */
let stopLoop: (() => void) | null = null

export function startLoop(): () => void {
  stopLoop?.()
  if (replacedOldSave) {
    replacedOldSave = false
    notify('Your saved garden could not be loaded, so a new one was started. The old save was backed up.', false)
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
  const stop = () => {
    cancelAnimationFrame(frame)
    clearInterval(interval)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('beforeunload', save)
    if (stopLoop === stop) stopLoop = null
  }
  stopLoop = stop
  return stop
}

// The game loop and autosave live in this module. Hot-swapping it (or anything it imports, like
// the game rules) would leave the old copy running and autosaving next to the new one, which can
// overwrite progress. Instead the old copy stops its loop and saves once, then the page reloads.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    stopLoop?.()
    save()
  })
  import.meta.hot.accept(() => location.reload())
}
