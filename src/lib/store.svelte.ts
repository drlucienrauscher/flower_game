// Reactive wrapper around the game rules: holds state, runs the loop, saves and loads.
import { MAX_OFFLINE_SECONDS, formatNumber } from './economy'
import { discoveryMessage, placeHiveForOldSave, hiveFull, newGame, tick, type Discovery, type GameState, type Outcome } from './game'

const SAVE_KEY = 'flower-game-save-v1'
/** Saves the game did not load as-is (migrated, unreadable, or reset), newest first. */
const BACKUP_KEY = 'flower-game-save-backups'
const MAX_BACKUPS = 5
const AUTOSAVE_MS = 10_000

/** Set when a save could not be kept (too old or unreadable); announced once the loop starts. */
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

/** A save from versions 10 to 14: pollen instead of honey, and maybe no hive on the field. */
type OldSave = Omit<GameState, 'version' | 'honey' | 'hive' | 'hiveAt' | 'hiveFacing' | 'bee'> & {
  version: number
  pollen: number
  hive?: number
  hiveAt?: number
  hiveFacing?: GameState['hiveFacing']
  bee?: GameState['bee'] | unknown
  bees?: unknown
}

/**
 * Bring a version 10 to 14 save up to date, keeping everything it can.
 * - Versions 10 to 13 had no hive on the field (10 had no hive at all; 12 was a test build with a
 *   visiting bee; 13 had roaming bees and seed pods on flowers that stayed): the old bees and
 *   their pods go, and the hive is put on a free patch.
 * - Up to version 14 the counter was pollen; it becomes the same amount of honey.
 */
function migrate(old: OldSave): GameState {
  const { pollen, bees: _bees, version, ...rest } = old
  const base = { ...rest, version: 15 as const, honey: pollen, hive: old.hive ?? 0 }
  if (version === 14) return base as GameState
  const { bee: _bee, hiveAt: _at, hiveFacing: _facing, ...noHive } = base
  for (const f of noHive.plots) if (f) delete f.pod
  return { ...noHive, ...placeHiveForOldSave(noHive) }
}

function loadOrNew(): GameState {
  const raw = localStorage.getItem(SAVE_KEY)
  if (!raw) return newGame()
  try {
    const saved = JSON.parse(raw) as GameState | { version: number }
    if (saved.version === 15) return saved as GameState
    if (saved.version >= 10 && saved.version <= 14) {
      backupSave(raw, `version ${saved.version}, before honey`)
      return migrate(saved as unknown as OldSave)
    }
    // Versions up to 9 grew colors instead of species; they can't be carried over.
    backupSave(raw, `version ${saved.version}, from before flower families`)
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
    notify('Bloomcraft now grows flower families instead of colors, so a new garden was started. Your old save was backed up.', false)
  }
  // Catch up on time passed while the game was closed: flowers grow for the full time,
  // but honey is only earned for up to MAX_OFFLINE_SECONDS.
  const away = Math.max(0, (Date.now() - game.savedAt) / 1000)
  if (away > 5) {
    const honeyBefore = game.honey
    announce(tick(game, away, MAX_OFFLINE_SECONDS))
    const made = formatNumber(Math.max(0, game.honey - honeyBefore))
    notify(`While you were away your garden made ${made} honey${hiveFull(game) ? ' and filled your hive' : ''}.`)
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
