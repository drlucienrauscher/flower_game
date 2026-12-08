// Tiny pixel-art toolkit: sprites are grids of colors rendered as crisp SVG rectangles.

/** A grid of hex colors; null is transparent. grid[y][x]. */
export type PixelGrid = (string | null)[][]

export function createGrid(w: number, h: number): PixelGrid {
  return Array.from({ length: h }, () => Array<string | null>(w).fill(null))
}

export function setPixel(grid: PixelGrid, x: number, y: number, color: string | null) {
  if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) grid[y][x] = color
}

/** Build a grid from text rows; each character maps to a palette color ('.' or unknown = transparent). */
export function sprite(rows: string[], palette: Record<string, string>): PixelGrid {
  return rows.map((row) => [...row].map((ch) => palette[ch] ?? null))
}

/** Draw `src` onto `dst` with its top-left at (ox, oy), skipping transparent pixels. */
export function stamp(dst: PixelGrid, src: PixelGrid, ox: number, oy: number) {
  src.forEach((row, y) => row.forEach((c, x) => c && setPixel(dst, ox + x, oy + y, c)))
}

export function mirror(grid: PixelGrid): PixelGrid {
  return grid.map((row) => [...row].reverse())
}

export interface Run {
  x: number
  y: number
  w: number
  color: string
}

/** Merge horizontal runs of equal color so the SVG stays small. */
export function toRuns(grid: PixelGrid): Run[] {
  const runs: Run[] = []
  grid.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const color = row[x]
      if (!color) {
        x++
        continue
      }
      let w = 1
      while (row[x + w] === color) w++
      runs.push({ x, y, w, color })
      x += w
    }
  })
  return runs
}

export function toSvg(grid: PixelGrid, scale = 1): string {
  const h = grid.length
  const w = grid[0]?.length ?? 0
  const rects = toRuns(grid)
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.color}"/>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`
}

export function toDataUri(grid: PixelGrid, scale = 1): string {
  return `data:image/svg+xml,${encodeURIComponent(toSvg(grid, scale))}`
}
