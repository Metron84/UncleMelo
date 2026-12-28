import { describe, expect, it } from "vitest"
import type { FileEntry } from "../library/builder.ts"
import { decision, libraryPath, safePath } from "./direct.ts"
import { newSecret, pairLink, sealer, secretFrom } from "./relay.ts"

const entry = (path: string) => ({ path, name: path, size: 1, lastModified: 0, collection: null }) as unknown as FileEntry

describe("song paths", () => {
  it("keeps good paths, including names that start with three dots", () => {
    expect(safePath("Jazz/Track.mp3")).toBe("Jazz/Track.mp3")
    expect(safePath("Metallica/...And Justice for All.mp3")).toBe("Metallica/...And Justice for All.mp3")
  })
  it("refuses unsafe and non-audio paths", () => {
    for (const path of ["../a.mp3", "a/../b.mp3", "./a.mp3", "/a.mp3", "a//b.mp3", "a.txt", "a\\b.mp3", "._a.mp3", "a\u0000.mp3", "_duplicates/a.mp3"]) expect(() => safePath(path)).toThrow()
  })
  it("never overwrites, and knows a song by its name and size in any folder", () => {
    const have = new Map([["Radiohead/Creep.mp3", 10]])
    const names = new Set(["Creep.mp3|10"])
    expect(decision(have, names, "Radiohead/Creep.mp3", 10)).toBe("skip")
    expect(decision(have, names, "Creep.mp3", 10)).toBe("skip")
    expect(decision(have, names, "Radiohead/Creep.mp3", 9)).toBe("conflict")
    expect(decision(have, names, "New.mp3", 5)).toBe("ready")
  })
  it("keeps an artist folder's name but drops the library's", () => {
    expect(libraryPath([entry("a.mp3")], "Radiohead")[0].path).toBe("Radiohead/a.mp3")
    expect(libraryPath([entry("Radiohead/a.mp3"), entry("b.mp3")], "UncleMelo Music")[0].path).toBe("Radiohead/a.mp3")
  })
})

describe("pairing", () => {
  it("reads the secret back from the QR link and nothing else", () => {
    const secret = newSecret()
    expect(secretFrom(pairLink("https://music.example", secret))).toBe(secret)
    expect(secretFrom("https://example.com/menu")).toBeNull()
  })
  it("only opens messages sealed with the same secret", async () => {
    const [one, two, other] = [await sealer("a"), await sealer("a"), await sealer("b")]
    expect(one.room).toBe(two.room)
    expect(one.room).not.toBe(other.room)
    const sealed = await one.seal({ kind: "hello", id: "1" })
    expect(sealed).not.toContain("hello")
    expect(await two.open(sealed)).toEqual({ kind: "hello", id: "1" })
    expect(await other.open(sealed)).toBeNull()
    expect(await two.open("junk")).toBeNull()
  })
})
