export const phoneHeaderTop = 14
export const phoneHeaderRows = [44, 48, 48] as const
export const phoneMiniPlayer = 64
export const phoneNav = 58
export const phoneTileGap = 10
export const phoneTilePaddingX = 20
export const phoneTileMinHeight = 150
export const phoneRowHeight = 76

/** One labelled button in the phone's bottom bar. */
export const navButton = "flex h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[12px] font-semibold"

/** How many whole genre rows show before scrolling. */
export function phoneGenreRows(height: number, safeTop = 0, safeBottom = 0) {
  const header = phoneHeaderTop + phoneHeaderRows.reduce((sum, row) => sum + row, 0) + safeTop
  return Math.floor((height - header - phoneMiniPlayer - phoneNav - safeBottom) / phoneRowHeight)
}
