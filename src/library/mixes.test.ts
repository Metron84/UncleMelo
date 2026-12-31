import { describe, expect, it } from "vitest"
import { mixLimit } from "../share/mix.ts"
import { genreScene, songScene } from "./genre-art.ts"
import { freeName, toggleInMix } from "./mixes.ts"

const mix = (id: string, name: string) => ({ id, name, trackIds: [], updatedAt: 0 })

describe("saved mixes", () => {
  it("adds a song once and takes it out on the second tap", () => {
    expect(toggleInMix(["a"], "b")).toEqual(["a", "b"])
    expect(toggleInMix(["a", "b"], "b")).toEqual(["a"])
  })

  it("does not go past the limit", () => {
    const full = Array.from({ length: mixLimit }, (_, index) => String(index))
    expect(toggleInMix(full, "extra")).toEqual(full)
  })

  it("keeps names apart, and lets a mix keep its own", () => {
    const mixes = [mix("1", "Road trip"), mix("2", "Road trip 2")]
    expect(freeName("road trip", mixes)).toBe("road trip 3")
    expect(freeName("Road trip", mixes, "1")).toBe("Road trip")
    expect(freeName("  ", [])).toBe("My mix")
  })
})

describe("genre art", () => {
  it("has a drawing for genres outside the usual list", () => {
    expect(genreScene("Classical")).toContain("classical")
    expect(genreScene("Something new")).toContain("other")
  })

  it("gives a song the same scene every time, and different songs different ones", () => {
    expect(songScene("Folk", "Ala")).toBe(songScene("Folk", "Ala"))
    const scenes = new Set(["Ala", "Hallelujah", "Lemon Tree", "Cambridge, 1963", "Angel"].map((title) => songScene("Folk", title)))
    expect(scenes.size).toBeGreaterThan(1)
  })
})
