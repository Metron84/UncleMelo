export const phoneHeaderRows = [48, 40, 40] as const
export const phoneMiniPlayer = 64
export const phoneTileGap = 10
export const phoneTilePaddingX = 24
export const phoneTileMinHeight = 76
export const phoneRowMinHeight = 46
export const phoneGenreCount = 12

export function phoneGenreFit(width: number, height: number, safeTop = 0, safeBottom = 0) {
  const header = phoneHeaderRows.reduce((sum, row) => sum + row, 0) + safeTop
  const mini = phoneMiniPlayer + safeBottom
  const grid = phoneGenreCount * phoneRowMinHeight
  const used = header + grid + mini
  return { header, grid, mini, used, fits: used <= height && width >= 320 }
}
