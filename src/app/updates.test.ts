import { expect, test } from "vitest"
import { safeToReload } from "./updates.ts"

const calm = { working: false, playing: false, path: "/", hidden: false, openFor: 3000 }

test("an update waits for music, imports, transfers and anyone in the middle of something", () => {
  expect(safeToReload(calm)).toBe(true)
  expect(safeToReload({ ...calm, playing: true })).toBe(false)
  expect(safeToReload({ ...calm, working: true })).toBe(false)
  expect(safeToReload({ ...calm, path: "/sync" })).toBe(false)
  expect(safeToReload({ ...calm, openFor: 60_000 })).toBe(false)
  expect(safeToReload({ ...calm, openFor: 60_000, hidden: true })).toBe(true)
})
