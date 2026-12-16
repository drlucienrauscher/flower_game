const UNITS = ['', 'K', 'M', 'B', 'T', 'Q', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd']

/** A number as shown to the player: whole below 1000, then three digits and a unit. */
export function formatNumber(n: number): string {
  if (n < 1000) return Math.floor(n).toString()
  let i = 0
  while (n >= 999.5 && i < UNITS.length - 1) {
    n /= 1000
    i++
  }
  return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + UNITS[i]
}

/** A multiplier: "1.25", "12.5", "340", "1.20K". */
export const formatTimes = (n: number): string => (n < 10 ? String(+n.toFixed(2)) : n < 100 ? n.toFixed(1) : formatNumber(n))

/** A length of time in its two largest units: "45s", "3m 20s", "2h 5m". */
export function formatDuration(s: number): string {
  if (s < 60) return `${Math.round(s)}s`
  const [big, small, b, l] = s < 3600 ? [Math.floor(s / 60), Math.floor(s % 60), 'm', 's'] : [Math.floor(s / 3600), Math.floor((s % 3600) / 60), 'h', 'm']
  return small ? `${big}${b} ${small}${l}` : `${big}${b}`
}
