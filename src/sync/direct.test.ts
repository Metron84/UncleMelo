import { describe, expect, it } from "vitest"
import { safePath, decision, readCode } from "./direct.ts"
describe("direct sync",()=>{
 it("preserves normalized audio paths",()=>expect(safePath("Jazz/Track.mp3")).toBe("Jazz/Track.mp3"))
 it("rejects unsafe and non-audio paths",()=>{for(const p of ["../a.mp3","/a.mp3","a//b.mp3","a.txt","a\\b.mp3"])expect(()=>safePath(p)).toThrow()})
 it("never overwrites a known path",()=>{expect(decision(undefined,10)).toBe("ready");expect(decision(10,10)).toBe("skip");expect(decision(9,10)).toBe("conflict")})
 it("checks connection code role",()=>{expect(readCode('{"type":"offer","sdp":"test"}',"offer").sdp).toBe("test");expect(()=>readCode('{"type":"offer","sdp":"test"}',"answer")).toThrow()})
})
