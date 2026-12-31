/** The picture behind a song. The listener picks a theme, and each new song brings its next picture. */
export type ThemeId = "all" | "football" | "cinema" | "basketball"
export type StageShot = { src: string; scale: number; origin: string; light: string | null }

type PictureSet = { id: string; theme: Exclude<ThemeId, "all">; light: string; count: number }

const microphone = "/stage/soul-01.webp"

/**
 * Raise `count` once a set's finished pictures are in /public/stage, named id-01.webp, id-02.webp and so on.
 * A set with no pictures yet shows the microphone in that set's light.
 */
export const pictureSets: readonly PictureSet[] = [
  { id: "football-blue", theme: "football", light: "#2f7bff", count: 5 },
  { id: "epic-quest", theme: "cinema", light: "#7fae8c", count: 5 },
  { id: "new-york", theme: "basketball", light: "#ff7a1f", count: 5 },
  { id: "football-red", theme: "football", light: "#e8242c", count: 5 },
  { id: "time-travel", theme: "cinema", light: "#35c9ff", count: 5 },
  { id: "boston", theme: "basketball", light: "#16a34a", count: 5 },
  { id: "football-black", theme: "football", light: "#8f959c", count: 5 },
  { id: "school-of-magic", theme: "cinema", light: "#b07cff", count: 5 },
  { id: "san-antonio", theme: "basketball", light: "#b9c0c8", count: 5 },
  { id: "crime-family", theme: "cinema", light: "#c8802f", count: 5 },
  { id: "chicago", theme: "basketball", light: "#d5163a", count: 5 },
  { id: "los-angeles", theme: "basketball", light: "#8a3ffc", count: 5 },
]

export const themes: readonly { id: ThemeId; name: string }[] = [
  { id: "all", name: "All themes" },
  { id: "football", name: "Football" },
  { id: "cinema", name: "Cinema" },
  { id: "basketball", name: "Basketball" },
]

const views = [
  { scale: 1, origin: "50% 0%" },
  { scale: 1.9, origin: "52% 8%" },
  { scale: 2.5, origin: "100% 5%" },
  { scale: 1.6, origin: "78% 90%" },
] as const

/** Newest pictures first. Goes round the sets one picture at a time, so two songs in a row never come from the same set. */
export function stageShots(theme: ThemeId): StageShot[] {
  const sets = pictureSets.filter((set) => theme === "all" || set.theme === theme)
  const rounds = Math.max(1, ...sets.map((set) => set.count))
  const shots: StageShot[] = []
  for (let round = rounds - 1; round >= 0; round -= 1) {
    sets.forEach((set, index) => {
      if (round < set.count) shots.push({ src: `/stage/${set.id}-${String(round + 1).padStart(2, "0")}.webp`, scale: 1, origin: "50% 0%", light: null })
      else if (set.count === 0 && round === 0) shots.push({ src: microphone, ...views[index % views.length], light: set.light })
    })
  }
  return shots
}

const themeKey = "unclemelo-pictures"

export function readPictureTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(themeKey)
    return themes.find((theme) => theme.id === saved)?.id ?? "all"
  } catch {
    return "all"
  }
}

export function savePictureTheme(theme: ThemeId) {
  try {
    localStorage.setItem(themeKey, theme)
  } catch {
    // The choice still holds until the app is closed.
  }
}

const genreLights: Record<string, string> = {
  "Hip-Hop": "#f08a2c",
  "Electronic & Dance": "#12d6c4",
  Rock: "#ee3b22",
  Pop: "#ff4d92",
  "Indie & Alternative": "#f0cf3d",
  Folk: "#f0782c",
  "Indie Folk": "#9fd07a",
  "Singer-Songwriter": "#f0b85a",
  "Country & Bluegrass": "#e6a03c",
  "Soundtrack & Score": "#f2e6c4",
  Unsorted: "#d9ad62",
}

/** Null means the microphone keeps its own blue. */
export function genreLight(genre: string) {
  return genreLights[genre] ?? null
}
