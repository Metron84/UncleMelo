import { expect, test } from "vitest"
import { quoteFor, quotes } from "./quotes.ts"

test("a song keeps its quote", () => {
  expect(quoteFor({ id: "abc123", artist: "Someone" })).toBe(quoteFor({ id: "abc123", artist: "Someone" }))
})

test("an artist on the list speaks for their own song", () => {
  expect(quoteFor({ id: "abc123", artist: "Bob Marley & The Wailers" })[1]).toBe("Bob Marley")
  expect(quoteFor({ id: "x9", artist: "Prince" })[1]).toBe("Prince")
})

test("no quote appears twice and all fit on a phone", () => {
  expect(new Set(quotes.map(([text]) => text)).size).toBe(quotes.length)
  expect(quotes.every(([text]) => text.length <= 110)).toBe(true)
})

test("the roll goes through every quote before repeating", () => {
  const song = { id: "abc123", artist: "Someone" }
  const rolled = quotes.map((_, turn) => quoteFor(song, turn)[0])
  expect(new Set(rolled).size).toBe(quotes.length)
})
