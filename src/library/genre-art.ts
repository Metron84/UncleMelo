/**
 * The drawn scene for each genre. In /public/genres, every drawing comes in three rooms (name-1.webp to name-3.webp),
 * plus name.jpg for the lock screen.
 */
type Scene = { art: string; room: 1 | 2 | 3 }

const known: Record<string, Scene> = {
  Folk: { art: "folk", room: 1 },
  "Singer-Songwriter": { art: "singer-songwriter", room: 2 },
  "Indie Folk": { art: "indie-folk", room: 3 },
  "Indie & Alternative": { art: "indie-alternative", room: 1 },
  Rock: { art: "rock", room: 2 },
  Pop: { art: "pop", room: 3 },
  "Hip-Hop": { art: "hip-hop", room: 1 },
  "R&B & Soul": { art: "rnb-soul", room: 2 },
  "Electronic & Dance": { art: "electronic-dance", room: 3 },
  "Country & Bluegrass": { art: "country-bluegrass", room: 1 },
  "Soundtrack & Score": { art: "soundtrack-score", room: 2 },
  Unsorted: { art: "unsorted", room: 3 },
}

const alike: readonly [RegExp, Scene][] = [
  [/classic|orchestra|opera|piano|chamber/i, { art: "classical", room: 1 }],
  [/jazz|blues|swing|brass|ska/i, { art: "jazz", room: 2 }],
]

const other: Scene = { art: "other", room: 3 }

function sceneFor(genre: string) {
  return known[genre] ?? alike.find(([pattern]) => pattern.test(genre))?.[1] ?? other
}

export function genreScene(genre: string) {
  const { art, room } = sceneFor(genre)
  return `/genres/${art}-${room}.webp`
}

/** The genre's drawing in a room picked by the title, so a long list of one genre still looks varied. */
export function songScene(genre: string, title: string) {
  return `/genres/${sceneFor(genre).art}-${(spread(title) % 3) + 1}.webp`
}

export function lockScreenScene(genre: string) {
  return `/genres/${sceneFor(genre).art}.jpg`
}

const lamplight = ["#dba851", "#9cb8ba", "#e2d8bd", "#cf9168"] as const

/** A colour from the drawings for an artist's initial. The same name always gets the same one. */
export function nameColour(name: string) {
  return lamplight[spread(name) % lamplight.length]
}

function spread(text: string) {
  let sum = 7
  for (const char of text) sum = (sum * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  return (sum ^ (sum >>> 13)) >>> 0
}
