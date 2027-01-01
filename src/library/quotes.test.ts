import { expect, test } from "vitest"
import { matchedQuote, quoteFor, quotes } from "./quotes.ts"
import { libraryQuotes } from "./library-quotes.ts"
import { songList } from "./song-list.ts"
import { songQuotes } from "./song-quotes.ts"
import type { TrackRecord } from "./types.ts"

const song = (title: string, artist: string, album = "", id = "abc123") => ({ id, title, artist, album })

test("every matched song finds its own quote", () => {
  for (const [title, artists, text] of songQuotes) expect(matchedQuote(song(title, artists))?.[0]).toBe(text)
})

test("matches survive remix names, guests and accents", () => {
  expect(matchedQuote(song("What You Want - Fcukers Remix", "Angèle"))).not.toBeNull()
  expect(matchedQuote(song("I Love Life (feat. RANI)", "Bakermat"))).not.toBeNull()
  expect(matchedQuote(song("Calla - Montoya Remix", "Rubio"))).not.toBeNull()
  expect(matchedQuote(song("Metamorphose", "Unknown", "EA SPORTS FC 27 - Official Soundtrack"))).not.toBeNull()
})

test("another artist's song of the same name is not matched", () => {
  expect(matchedQuote(song("Starlight", "Nobody"))).toBeNull()
  expect(matchedQuote(song("Freedom", "George Michael"))).toBeNull()
})

test("an artist on the list speaks for their own song", () => {
  expect(quoteFor(song("Jamming", "Bob Marley & The Wailers"))[1]).toBe("Bob Marley")
})

test("a song keeps its quote, and asking for more goes through them all", () => {
  const track = song("Any", "Someone")
  expect(quoteFor(track)).toBe(quoteFor(track))
  expect(new Set(quotes.map((_, turn) => quoteFor(track, turn)[0])).size).toBe(quotes.length)
})

test("no quote appears twice and all fit on a phone", () => {
  expect(new Set(quotes.map(([text]) => text)).size).toBe(quotes.length)
  expect(quotes.every(([text]) => text.length <= 130)).toBe(true)
})

test("the song list has a line for each song", () => {
  const track = { id: "1", title: "B", artist: "A", album: "C", year: 1999, duration: 1, genre: "Pop", decade: "1990s", collections: [], path: "x" } satisfies TrackRecord
  expect(songList([track]).split("\n")[1]).toBe("A | B | C | 1999 | Pop")
})

test("library songs find their own quote, by full or lead artist", () => {
  expect(matchedQuote(song("Mrs. Robinson", "Simon & Garfunkel"))?.[1]).toBe("Marilyn Monroe")
  expect(matchedQuote(song("Africa", "Toto"))?.[1]).toBe("Pelé")
  expect(matchedQuote(song("It Wasn't Me", "Shaggy"))?.[1]).toBe("Diego Maradona")
  const texts = new Set(quotes.map(([text]) => text))
  expect(libraryQuotes.every(([text]) => texts.has(text))).toBe(true)
})
