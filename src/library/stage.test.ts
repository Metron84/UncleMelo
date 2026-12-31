import { describe, expect, it } from "vitest"
import { pictureSets, stageShots, themes } from "./stage.ts"

describe("stage pictures", () => {
  it("gives every theme something to show", () => {
    for (const theme of themes) expect(stageShots(theme.id).length).toBeGreaterThan(0)
  })

  it("covers every set when all themes are on", () => {
    expect(stageShots("all").length).toBeGreaterThanOrEqual(pictureSets.length)
  })

  it("never shows the same picture and light twice in one round", () => {
    const shots = stageShots("all").map((shot) => `${shot.src} ${shot.light}`)
    expect(new Set(shots).size).toBe(shots.length)
  })
})
