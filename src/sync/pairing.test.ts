import { describe, expect, it } from "vitest"
import { encodePairing, decodePairing } from "./pairing.ts"
describe("private QR pairing",()=>{
  it("round trips compressed SDP",async()=>{
    const code=JSON.stringify({type:"offer",sdp:"v=0\r\n"+"a=candidate:private.local\r\n".repeat(80)})
    const encoded=await encodePairing(code)
    expect(encoded.startsWith("UM1:")).toBe(true)
    expect(encoded.length).toBeLessThan(code.length)
    expect(await decodePairing(encoded)).toBe(code)
  })
  it("rejects malformed QR payload",async()=>{await expect(decodePairing("UM1:???")).rejects.toThrow()})
  it("supports manual fallback",async()=>{expect(await decodePairing('{"type":"answer","sdp":"a"}')).toBe('{"type":"answer","sdp":"a"}')})
})
