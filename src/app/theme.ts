export type ThemeName = "night" | "day"

export const THEME_STORAGE_KEY = "unclemelo-theme"

export function readTheme(): ThemeName {
  const saved = localStorage.getItem(THEME_STORAGE_KEY)
  if (saved === "night" || saved === "day") return saved
  return "night"
}

export function applyTheme(theme: ThemeName) {
  document.documentElement.dataset.theme = theme
}

export function saveTheme(theme: ThemeName) {
  localStorage.setItem(THEME_STORAGE_KEY, theme)
  applyTheme(theme)
}
