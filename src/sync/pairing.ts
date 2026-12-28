// Connection codes never leave the two devices. The URL fragment is not sent to Vercel.
export const prefix = "UM1:"
const maxEncoded = 100000
export async function encodePairing(code: string) {
  const compressed = await new Response(new Blob([code]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()
  const bytes = new Uint8Array(compressed)
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return prefix + btoa(binary).replaceAll("+","-").replaceAll("/","_").replace(/=+$/, "")
}
export async function decodePairing(value: string) {
  let encoded = value.trim()
  if (encoded.startsWith("https://")) {
    const u = new URL(encoded)
    if (u.origin !== window.location.origin || u.pathname !== "/sync") throw new Error("This code is not from this UncleMelo site.")
    encoded = decodeURIComponent(u.hash.slice(1))
  }
  if (!encoded.startsWith(prefix)) return encoded
  const payload = encoded.slice(prefix.length)
  if (!payload || payload.length > maxEncoded || !/^[A-Za-z0-9_-]+$/.test(payload)) throw new Error("Invalid QR pairing code.")
  const bytes = Uint8Array.from(atob(payload.replaceAll("-","+").replaceAll("_","/")), c=>c.charCodeAt(0))
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader()
  const chunks: Uint8Array[] = []
  let size=0
  try {
    while(true){
      const {done,value:chunk}=await reader.read()
      if(done)break
      size+=chunk.byteLength
      if(size>100000)throw new Error("Pairing code is too large.")
      chunks.push(chunk)
    }
  } finally { await reader.cancel().catch(()=>undefined); reader.releaseLock() }
  const combined=new Uint8Array(size)
  let offset=0
  for(const chunk of chunks){combined.set(chunk,offset);offset+=chunk.byteLength}
  return new TextDecoder().decode(combined)
}
