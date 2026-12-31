import { describe, expect, it } from "vitest"
import { phoneGenreRows } from "./phone-layout.ts"

describe("phone genre layout", () => {
  it("shows at least six genres before scrolling on an iPhone with safe areas", () => {
    expect(phoneGenreRows(852, 59, 34)).toBeGreaterThanOrEqual(6)
  })

  it("still shows a few on a small phone", () => {
    expect(phoneGenreRows(667, 20)).toBeGreaterThanOrEqual(4)
  })
})
